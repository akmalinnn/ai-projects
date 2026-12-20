import sys
import os
import torch
import subprocess
from argparse import Namespace
import numpy as np
from PIL import Image
import cv2

sys.path.append(os.path.abspath("DeepLabV3Plus"))
sys.path.append(os.path.abspath("Raft"))
sys.path.append(os.path.abspath("ProPainter"))
sys.path.append(os.path.abspath("Sernet-former"))

from rpredict import load_model as load_segmentation_model, get_prediction
from rdemo import demo as run_raft_demo
from inference_propainter import propainter_process as run_inpainting
from segmentation import segmentation as run_sernet_segmentation

INPUT_FOLDER = "input_videos"
OUTPUT_FRAMES_FOLDER = "extracted_frames"
OUTPUT_FLOW_FRAMES_FOLDER = "output_flow"
OUTPUT_FRAMES_PROPAINTER = "results/extracted_frames/frames"
MASK_FOLDER = "propainter_inputs/object_removal/mask"
FLOW_IMAGE_FOLDER = "flow"
OUTPUT_FLOW_VIDEO = "flow_video.mp4"

DEVICE = torch.device('cuda' if torch.cuda.is_available() else 'cpu')

# Ensure necessary folders exist
os.makedirs(FLOW_IMAGE_FOLDER, exist_ok=True)

# Frame Extraction
def extract_frames(video_path, output_folder, width=640, height=360):
    os.makedirs(output_folder, exist_ok=True)
    
    video_name = os.path.splitext(os.path.basename(video_path))[0]
    ffmpeg_cmd = [
        "ffmpeg", "-i", video_path,
        "-vf", f"decimate=cycle=6,scale={width}:{height}",
        os.path.join(output_folder, f"{video_name}_frame_%05d.png")
    ]
    subprocess.run(ffmpeg_cmd, check=True)
    print(f"Extracted frames for {video_name} in {output_folder}")

# Save Frames with Duplicates
def save_frames_with_duplicates(input_folder, output_folder, video_name):
    os.makedirs(output_folder, exist_ok=True)
    
    # Get sorted image and npy file lists
    images = sorted([img for img in os.listdir(input_folder) if img.endswith(".png")])
    npy_files = sorted([npy for npy in os.listdir(input_folder) if npy.endswith(".npy")])

    if not images or not npy_files:
        print(f"No images or npy files found in {input_folder}")
        return

    frame_index = 1
    for i, (img_name, npy_name) in enumerate(zip(images, npy_files)):
        img_path = os.path.join(input_folder, img_name)
        npy_path = os.path.join(input_folder, npy_name)

        # Save image
        frame = cv2.imread(img_path)
        frame_output_path = os.path.join(output_folder, f"{video_name}_frame_{frame_index:05d}.jpg")
        cv2.imwrite(frame_output_path, frame)

        # Save npy file
        npy_data = np.load(npy_path)
        npy_output_path = os.path.join(output_folder, f"{video_name}_frame_{frame_index:05d}.npy")
        np.save(npy_output_path, npy_data)

        frame_index += 1

        # # Duplicate every 5th frame and npy
        if (i + 1) % 5 == 0:
            duplicate_output_path = os.path.join(output_folder, f"{video_name}_frame_{frame_index:05d}.jpg")
            cv2.imwrite(duplicate_output_path, frame)

            duplicate_npy_output_path = os.path.join(output_folder, f"{video_name}_frame_{frame_index:05d}.npy")
            np.save(duplicate_npy_output_path, npy_data)

            frame_index += 1

    print(f"Saved frames and npy duplicates in: {output_folder}")

# Clean Folder
def clean_folder(folder_path):
    if os.path.exists(folder_path):
        for file in os.listdir(folder_path):
            file_path = os.path.join(folder_path, file)
            if os.path.isfile(file_path) or os.path.islink(file_path):
                os.remove(file_path)
            elif os.path.isdir(file_path):
                os.rmdir(file_path)
        print(f"Cleaned folder: {folder_path}")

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

# Main Batch Processing
def main():
    video_files = [f for f in os.listdir(INPUT_FOLDER) if f.endswith(".mp4")]
    if not video_files:
        print("No videos found in input folder.")
        return

    for video in video_files:
        video_path = os.path.join(INPUT_FOLDER, video)
        video_name = os.path.splitext(video)[0]
        output_video_flow = f"{video_name}_flow_video.mp4"
        
        extract_frames(video_path, OUTPUT_FRAMES_FOLDER)
        

        
        opts = Namespace(
            video=OUTPUT_FRAMES_FOLDER,
            mask=MASK_FOLDER,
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

        os.makedirs(OUTPUT_FLOW_FRAMES_FOLDER, exist_ok=True)
        frames = sorted(os.listdir(OUTPUT_FRAMES_FOLDER))
        for frame_filename in frames:
            frame_path = os.path.join(OUTPUT_FRAMES_FOLDER, frame_filename)
            run_sernet_segmentation(frame_path)

        run_inpainting(opts)

        frame_files = sorted(os.listdir(OUTPUT_FRAMES_PROPAINTER))
        for i in range(len(frame_files) - 1):
            frame1_path = os.path.join(OUTPUT_FRAMES_PROPAINTER, frame_files[i])
            frame2_path = os.path.join(OUTPUT_FRAMES_PROPAINTER, frame_files[i + 1])
            run_raft_demo(raft_opts, frame1_path, frame2_path)

        # frame_files = sorted(os.listdir(OUTPUT_FRAMES_FOLDER))
        # for i in range(len(frame_files) - 1):
        #     frame1_path = os.path.join(OUTPUT_FRAMES_FOLDER, frame_files[i])
        #     frame2_path = os.path.join(OUTPUT_FRAMES_FOLDER, frame_files[i + 1])
        #     run_raft_demo(raft_opts, frame1_path, frame2_path)


        
        save_frames_with_duplicates(OUTPUT_FLOW_FRAMES_FOLDER, os.path.join(FLOW_IMAGE_FOLDER, video_name), video_name)
        clean_folder(OUTPUT_FRAMES_FOLDER)
        clean_folder(OUTPUT_FRAMES_PROPAINTER)
        clean_folder(MASK_FOLDER)
        
        create_video_from_frames(OUTPUT_FLOW_FRAMES_FOLDER, OUTPUT_FLOW_VIDEO)
        clean_folder(OUTPUT_FLOW_FRAMES_FOLDER)
    
if __name__ == "__main__":
    main()
