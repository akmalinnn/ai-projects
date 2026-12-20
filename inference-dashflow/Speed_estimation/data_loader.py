import os
import torch
import torch.utils.data as data
import numpy as np

# === Dataset for Classification ===
class OFDatasetClf(torch.utils.data.Dataset):
    def __init__(self, root_dir, transform=None):
        self.root_dir = root_dir
        self.files = [f for f in os.listdir(root_dir) if f.endswith('.npy')]
        self.transform = transform

    def __getitem__(self, index):
        fname = self.files[index]
        data = np.load(os.path.join(self.root_dir, fname))
        tensor = torch.tensor(data, dtype=torch.float32).permute(2, 0, 1)
        if self.transform:
            tensor = self.transform(tensor)
        return tensor, fname

    def __len__(self):
        return len(self.files)

class OFDatasetRegression(torch.utils.data.Dataset):
    def __init__(self, root_dir, filenames, transform=None):
        self.root_dir = root_dir
        self.files = filenames
        self.transform = transform

    def __getitem__(self, index):
        fname = self.files[index]
        data = np.load(os.path.join(self.root_dir, fname))
        tensor = torch.tensor(data, dtype=torch.float32).permute(2, 0, 1)
        if self.transform:
            tensor = self.transform(tensor)
        return tensor, fname

    def __len__(self):
        return len(self.files)

