import torch
from torch.utils.data import DataLoader
from torchvision import transforms
from data_loader import OFDatasetClf, OFDatasetRegression
from resnet import ResNet
from resnet_reg import ResNetReg
from tqdm import tqdm
import numpy as np
import pandas as pd
import json
import os
from sklearn.metrics import mean_squared_error, mean_absolute_error
import matplotlib.pyplot as plt

def convert_npy_to_gt_key(npy_filename):
    key = npy_filename.replace("diff_flow_", "")
    if key.endswith(".npy"):
        key = key[:-4]  # Remove last 4 chars ('.npy')
    return key

def run_inference(initial_speed=0, subfolder=None, gt_json_path=None):
    base_dir = 'flow_diff'
    of_dir = os.path.join(base_dir, subfolder) if subfolder else base_dir

    clf_model_path = 'Speed_estimation/model/model_CLF_epoch_0055.pt'
    reg_model_path = 'Speed_estimation/model/model_REG_epoch_0050.pt'
    output_dir = 'result'

    OF_MEAN = [0.5, 0.5]
    OF_STD = [0.5, 0.5]

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    transform = transforms.Normalize(mean=OF_MEAN, std=OF_STD)

    gt_data = {}
    if gt_json_path and os.path.exists(gt_json_path):
        with open(gt_json_path, 'r') as f:
            gt_data = json.load(f)
    else:
        print("Warning: No ground truth JSON file provided or file doesn't exist. Proceeding without GT data.")

    clf_model = ResNet(n=3, shortcuts=True)
    clf_model.load_state_dict(torch.load(clf_model_path, map_location=device))
    clf_model.eval().to(device)

    reg_model = ResNetReg(n=3, shortcuts=True)
    reg_model.load_state_dict(torch.load(reg_model_path, map_location=device))
    reg_model.eval().to(device)

    y_true = []
    y_pred = []
    cumulative_mse = []
    cumulative_mae = []
    cumulative_rmse = []
    frame_numbers = []
    prev_speed = initial_speed
    results = []
    has_gt = bool(gt_data)  # Flag to check if we have any GT data

    clf_dataset = OFDatasetClf(root_dir=of_dir, transform=transform)
    clf_loader = DataLoader(clf_dataset, shuffle=False)

    with torch.no_grad():
        for frame_idx, (inputs, filenames) in enumerate(tqdm(clf_loader, desc="Processing frames")):
            inputs = inputs.to(device)
            outputs = clf_model(inputs).squeeze()

            if outputs.dim() == 0:
                outputs = outputs.unsqueeze(0)

            pred_clf = ((outputs) > 0.5).float().item()
            fname = filenames[0]

            if pred_clf == 0:
                estimated_speed = prev_speed
            else:
                reg_dataset = OFDatasetRegression(root_dir=of_dir, filenames=[fname], transform=transform)
                reg_loader = DataLoader(reg_dataset, shuffle=False)
                for reg_inputs, _ in reg_loader:
                    reg_inputs = reg_inputs.to(device)
                    reg_output = reg_model(reg_inputs).squeeze().item()
                    estimated_speed = prev_speed + reg_output

            prev_speed = estimated_speed

            gt_key = convert_npy_to_gt_key(fname)
            gt_speed = gt_data.get(gt_key, {}).get("speed") if has_gt else None

            result = {
                'frame': frame_idx + 1,
                'estimated_speed': estimated_speed,
                'ground_truth': gt_speed if has_gt else None,
                'abs_error': None,
                'cumulative_mse': 0,
                'cumulative_mae': 0,
                'cumulative_rmse': 0
            }

            y_pred.append(estimated_speed)
            frame_numbers.append(frame_idx + 1)

            if has_gt and gt_speed is not None:
                y_true.append(gt_speed)
                error = estimated_speed - gt_speed 
                abs_error = abs(error)
                squared_error = error ** 2 

                result['abs_error'] = abs_error

                errors = [(yt - yp) for yt, yp in zip(y_true, y_pred[-len(y_true):])]
                squared_errors = [e ** 2 for e in errors]
                abs_errors = [abs(e) for e in errors]

                current_mse = sum(squared_errors) / len(squared_errors)
                current_mae = sum(abs_errors) / len(abs_errors)
                current_rmse = np.sqrt(current_mse)

                cumulative_mse.append(current_mse)
                cumulative_mae.append(current_mae)
                cumulative_rmse.append(current_rmse)

                result['cumulative_mse'] = current_mse
                result['cumulative_mae'] = current_mae
                result['cumulative_rmse'] = current_rmse

                print(f"Frame {frame_idx+1}: Est={estimated_speed:.2f} | GT={gt_speed} | "
                      f"MSE={current_mse:.4f} | MAE={current_mae:.4f} | RMSE={current_rmse:.4f}")
            else:
                print(f"Frame {frame_idx+1}: {fname}: Estimated={estimated_speed:.2f}")

            results.append(result)

    # Plotting
    plt.figure(figsize=(14, 6))

    if has_gt and y_true:
        final_mse = mean_squared_error(y_true, y_pred[-len(y_true):])
        final_mae = mean_absolute_error(y_true, y_pred[-len(y_true):])
        final_rmse = np.sqrt(final_mse)

        print("\nFinal Evaluation Metrics:")
        print(f"  MSE:  {final_mse:.4f}")
        print(f"  MAE:  {final_mae:.4f}")
        print(f"  RMSE: {final_rmse:.4f}")

        plt.subplot(1, 2, 1)
        plt.plot(frame_numbers[-len(cumulative_mse):], cumulative_mse, 'b-o', label='MSE', markersize=2)
        plt.plot(frame_numbers[-len(cumulative_mae):], cumulative_mae, 'r-o', label='MAE', markersize=2)
        plt.plot(frame_numbers[-len(cumulative_rmse):], cumulative_rmse, 'g-o', label='RMSE', markersize=2)
        plt.xlabel('Frame Number')
        plt.ylabel('Error')
        plt.title('Cumulative Error Metrics Over Frames')
        plt.legend()
        plt.grid(True)

        plt.subplot(1, 2, 2)
        plt.plot(frame_numbers, y_pred, 'r-', label='Estimated Speed')
        plt.plot(frame_numbers[-len(y_true):], y_true, 'g-', label='Ground Truth')
    else:
        print("\nNo ground truth data available. Skipping error metrics.")
        plt.figure(figsize=(10, 6))
        plt.plot(frame_numbers, y_pred, 'r-', label='Estimated Speed')
        plt.xlabel('Frame Number')
        plt.ylabel('Speed')
        plt.title('Estimated Speed Over Time')
        plt.legend()
        plt.grid(True)


    plt.xlabel('Frame Number')
    plt.ylabel('Speed')
    plt.title('Speed Comparison' if has_gt else 'Estimated Speed')
    plt.legend()
    plt.grid(True)

    os.makedirs(output_dir, exist_ok=True)
    plot_filename = os.path.join(output_dir, f'plot_results_{subfolder or "all"}.png')
    plt.tight_layout()
    plt.savefig(plot_filename, dpi=300)
    plt.show()

    # Save to CSV
    csv_filename = os.path.join(output_dir, f'speed_estimation_results_{subfolder or "all"}.csv')
    df = pd.DataFrame(results)
    df.to_csv(csv_filename, index=False)

    print(f"\nResults saved to {csv_filename}")

if __name__ == "__main__":
    run_inference(initial_speed=65.0, subfolder="07_1244")