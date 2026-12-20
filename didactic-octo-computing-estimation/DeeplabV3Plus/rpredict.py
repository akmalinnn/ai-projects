import os
import torch
import numpy as np
from torchvision import transforms as T
from PIL import Image
from tqdm import tqdm
import network
import utils
import matplotlib.pyplot as plt
from scipy.ndimage import binary_dilation
import cv2

from datasets import VOCSegmentation, Cityscapes, cityscapes

def get_argparser():
    pass


# Load the model
def load_model(opts, device):
    model = network.modeling.__dict__[opts.model](num_classes=opts.num_classes, output_stride=opts.output_stride)
    if opts.separable_conv and 'plus' in opts.model:
        network.convert_to_separable_conv(model.classifier)
    utils.set_bn_momentum(model.backbone, momentum=0.01)
    
    if opts.ckpt and os.path.isfile(opts.ckpt):
        checkpoint = torch.load(opts.ckpt, map_location=torch.device('cpu'))
        model.load_state_dict(checkpoint["model_state"])
        model = torch.nn.DataParallel(model)
        model.to(device)
        print(f"Model loaded from {opts.ckpt}")
    else:
        raise FileNotFoundError(f"Checkpoint not found: {opts.ckpt}")
    
    model.eval()
    return model

# Preprocess image
def preprocess_image(image_path, crop_val, crop_size):
    transform = T.Compose([
        T.Resize(crop_size) if crop_val else lambda x: x,
        T.CenterCrop(crop_size) if crop_val else lambda x: x,
        T.ToTensor(),
        T.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
    ])
    img = Image.open(image_path).convert('RGB')
    return transform(img).unsqueeze(0)  # Add batch dimension (NCHW)


def get_prediction(model, img, device, image_name, dilation_size=10, save_dir= "propainter_inputs/object_removal/mask"):
    with torch.no_grad():
        img = img.to(device)
        pred = model(img).max(1)[1].cpu().numpy()[0]  # HW format

        # Create an empty black image
        mask_image = np.zeros(pred.shape, dtype=np.uint8)

        # Generate dilated indices for each target class
        class_ids = [13, 14, 15, 11, 17]  # Target class IDs
        for class_id in class_ids:
            seg_mask = (pred == class_id).astype(np.uint8)
            dilated_mask = binary_dilation(seg_mask, structure=np.ones((dilation_size, dilation_size)))
            mask_image[dilated_mask] = 255  # White for segmented areas

        os.makedirs(save_dir, exist_ok=True)
        
        # Save the mask image with the original filename
        save_path = os.path.join(save_dir, os.path.basename(image_name))
        cv2.imwrite(save_path, mask_image)
        print(f"Saved mask image: {save_path}")

        return save_path


# Main function
def main():
    opts = get_argparser().parse_args()
    os.environ['CUDA_VISIBLE_DEVICES'] = opts.gpu_id
    device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
    
    model = load_model(opts, device)
    image_files = [opts.input] if os.path.isfile(opts.input) else [
        os.path.join(root, file) for root, _, files in os.walk(opts.input) for file in files
    ]
    
    for img_path in tqdm(image_files):
        img = preprocess_image(img_path, opts.crop_val, opts.crop_size)
        get_prediction(model, img, img_path, device)


if __name__ == '__main__':
    main()
