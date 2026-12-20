import sys
import os
import torch
import subprocess
from argparse import Namespace
import numpy as np
from PIL import Image
from tqdm import tqdm
from torchvision import transforms as T
import cv2

sys.path.append(os.path.abspath("DeepLabV3Plus"))
sys.path.append(os.path.abspath("Raft"))
sys.path.append(os.path.abspath("ProPainter"))
sys.path.append(os.path.abspath("Sernet-former"))

from rpredict import load_model as load_segmentation_model, get_prediction
from rdemo import demo as run_raft_demo
from inference_propainter import propainter_process as run_inpainting
from segmentation import segmentation as run_sernet_segmentation


INPUT_VIDEO = "00_0003.mp4"
OUTPUT_FRAMES_FOLDER = "extracted_frames"
OUTPUT_FLOW_FRAMES_FOLDER = "output_flow"
OUTPUT_FRAMES_PROPAINTER = "results/extracted_frames/frames"
MASK_FOLDER = "propainter_inputs/object_removal/mask"
FLOW_IMAGE = "flow"

OUTPUT_FLOW_VIDEO = f"{os.path.splitext(INPUT_VIDEO)[0]}_flow_video.mp4"
DEVICE = torch.device('cuda' if torch.cuda.is_available() else 'cpu')

# Frame Extraction using FFmpeg (removes duplicate frames)
def extract_frames(video_path, output_folder):
    os.makedirs(output_folder, exist_ok=True)

    video_name = os.path.splitext(os.path.basename(video_path))[0]

    ffmpeg_cmd = [
        "ffmpeg", "-i", video_path,
        "-vf", "decimate=cycle=6",
        os.path.join(output_folder, f"{video_name}_frame_%05d.png")
    ]
    subprocess.run(ffmpeg_cmd, check=True)
    print(f"Extracted frames to {output_folder}")

# Preprocess Frame for Segmentation
def preprocess_frame(frame, crop_val, crop_size):
    transform = T.Compose([
        T.Resize(crop_size) if crop_val else lambda x: x,
        T.CenterCrop(crop_size) if crop_val else lambda x: x,
        T.ToTensor(),
        T.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
    ])
    img = Image.fromarray(frame).convert('RGB')
    return transform(img).unsqueeze(0)

# Optical Flow Video Creation
def create_video_from_frames(input_folder, output_video_path, fps=30):
    images = sorted([os.path.join(input_folder, img) for img in os.listdir(input_folder) if img.endswith(".png")])
    if not images:
        print(f"No images found in {input_folder}")
        return

    frame = Image.open(images[0])
    width, height = frame.size

    fourcc = cv2.VideoWriter_fourcc(*'mp4v')
    video_writer = cv2.VideoWriter(output_video_path, fourcc, fps, (width, height))

    for i, img_path in enumerate(images):
        frame = cv2.imread(img_path)
        video_writer.write(frame)

        # Duplicate every 6th frame
        if (i + 1) % 6 == 0:
            video_writer.write(frame)  # Add duplicate frame

    video_writer.release()
    print(f"Created video: {output_video_path}")


def save_frames_with_duplicates(input_folder, output_folder):
    os.makedirs(output_folder, exist_ok=True)

    video_name = os.path.splitext(os.path.basename(INPUT_VIDEO))[0]

    images = sorted([img for img in os.listdir(input_folder) if img.endswith((".png", ".jpg"))])
    if not images:
        print(f"No images found in {input_folder}")
        return

    frame_index = 1  # Start from 1 for proper ordering

    for i, img_name in enumerate(images):
        img_path = os.path.join(input_folder, img_name)
        frame = cv2.imread(img_path)

        frame_output_path = os.path.join(output_folder, f"{video_name}_frame_{frame_index:05d}.jpg")
        cv2.imwrite(frame_output_path, frame)
        frame_index += 1  # Increment for next frame

        # Duplicate every sixth frame
        if (i + 1) % 5 == 0:
            duplicate_output_path = os.path.join(output_folder, f"{video_name}_frame_{frame_index:05d}.jpg")
            cv2.imwrite(duplicate_output_path, frame)
            frame_index += 1  # Increment for duplicated frame

    print(f"Saved frames with duplicates in: {output_folder}")




def clean_folder(folder_path):
    if os.path.exists(folder_path):
        for file in os.listdir(folder_path):
            file_path = os.path.join(folder_path, file)
            if os.path.isfile(file_path) or os.path.islink(file_path):
                os.remove(file_path)
            elif os.path.isdir(file_path):
                os.rmdir(file_path)
        print(f"Cleaned folder: {folder_path}")


# Main Pipeline
def main():
   

    seg_opts = Namespace(
        model="deeplabv3plus_mobilenet",
        separable_conv=False,
        output_stride=16,
        num_classes=19,
        ckpt="DeepLabV3Plus/checkpoints/best_deeplabv3plus_mobilenet_cityscapes_os16.pth",
        crop_val=False,
        crop_size=513,
    )

    
    opts = Namespace(
        video=OUTPUT_FRAMES_FOLDER,
        mask="propainter_inputs/object_removal/mask",
        output="results",
        resize_ratio=1.0,
        height=360,
        width=640,
        mask_dilation=4,
        ref_stride=10,
        neighbor_length=10,
        subvideo_length=80,
        raft_iter=20,
        mode="video_inpainting",
        scale_h=1.0,
        scale_w=1.2,
        save_fps=24,
        save_frames=True,
        fp16=False
    )

    raft_opts = Namespace(
        small=False,
        mixed_precision=False,
        alternate_corr=False,
        model="Raft/models/raft-kitti.pth",
        path=OUTPUT_FRAMES_FOLDER,
    )

    extract_frames(INPUT_VIDEO, OUTPUT_FRAMES_FOLDER)

    # seg_model = load_segmentation_model(seg_opts, DEVICE)
    os.makedirs(OUTPUT_FLOW_FRAMES_FOLDER, exist_ok=True)
    frames = sorted(os.listdir(OUTPUT_FRAMES_FOLDER))

    for frame_filename in frames:
        frame_path = os.path.join(OUTPUT_FRAMES_FOLDER, frame_filename)
        run_sernet_segmentation(frame_path)

        # frame = np.array(Image.open(frame_path))
        # img = preprocess_frame(frame, seg_opts.crop_val, seg_opts.crop_size)
        # get_prediction(seg_model, img, DEVICE, frame_filename)

    run_inpainting(opts)

    frame_files = sorted(os.listdir(OUTPUT_FRAMES_PROPAINTER))
    for i in range(len(frame_files) - 1):
        frame1_path = os.path.join(OUTPUT_FRAMES_PROPAINTER, frame_files[i])
        frame2_path = os.path.join(OUTPUT_FRAMES_PROPAINTER, frame_files[i + 1])
        run_raft_demo(raft_opts, frame1_path, frame2_path)

    create_video_from_frames(OUTPUT_FLOW_FRAMES_FOLDER, OUTPUT_FLOW_VIDEO)

    clean_folder(OUTPUT_FRAMES_FOLDER)
    # clean_folder(OUTPUT_FLOW_FRAMES_FOLDER)
    clean_folder(OUTPUT_FRAMES_PROPAINTER)
    clean_folder(MASK_FOLDER)
    
    save_frames_with_duplicates(OUTPUT_FLOW_FRAMES_FOLDER, FLOW_IMAGE)

if __name__ == "__main__":
    main()
