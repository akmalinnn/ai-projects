import os
import torch
import torch.nn as nn
import torchvision.models.segmentation as segmentation
from torchvision.transforms import Compose, ToTensor, Normalize
from torchvision.io.image import read_image
from torchvision.models.segmentation import deeplabv3_resnet101, DeepLabV3_ResNet101_Weights
from torchvision.transforms.functional import to_pil_image
from PIL import Image

def segmentation(image_path, save_dir="propainter_inputs/object_removal/mask"):
    # Ensure save directory exists
    os.makedirs(save_dir, exist_ok=True)
    
    # Check for GPU availability
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    im1 = read_image(image_path).to(device)
   
    weights = DeepLabV3_ResNet101_Weights.DEFAULT
    model = deeplabv3_resnet101(weights=weights).to(device)
    model.eval()
    
    preprocess = weights.transforms()
    batch = preprocess(im1).unsqueeze(0).to(device)
    
    with torch.no_grad():
        prediction = model(batch)["out"]
    
    # Normalize and extract masks
    normalized_masks = prediction.softmax(dim=1).cpu()
    class_to_idx = {cls: idx for idx, cls in enumerate(weights.meta["categories"])}
    
    # Define the classes to extract
    target_classes = ("car", "bicycle", "bus", "motorbike", "person")
    
    # Initialize an empty mask
    combined_mask = torch.zeros_like(normalized_masks[0, 0])
    
    # Extract and combine masks for each class
    for class_name in target_classes:
        if class_name in class_to_idx:
            class_mask = normalized_masks[0, class_to_idx[class_name]]
            combined_mask = torch.logical_or(combined_mask, class_mask > 0.5)
        else:
            print(f"Warning: Class '{class_name}' not found in categories.")

    # Convert to PIL image and save
    mask_img = to_pil_image(combined_mask.float())
    mask_filename = os.path.join(save_dir, f"{os.path.basename(image_path).split('.')[0]}_mask.png")
    mask_img.save(mask_filename)
    print(f"Mask saved at {mask_filename}")