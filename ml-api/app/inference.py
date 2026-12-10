from __future__ import annotations

import io
import warnings
from pathlib import Path
from typing import Any

import torch
from PIL import Image, ImageOps, UnidentifiedImageError
from torchvision import transforms
from torchvision.models import efficientnet_b0
from torch import nn

CLASS_NAMES = ["Normal", "Pneumonia", "Tuberculosis", "COVID-19"]
IMAGE_SIZE = 224
IMAGENET_MEAN = (0.485, 0.456, 0.406)
IMAGENET_STD = (0.229, 0.224, 0.225)

INFERENCE_TRANSFORM = transforms.Compose(
    [
        transforms.Resize(256),
        transforms.CenterCrop(IMAGE_SIZE),
        transforms.ToTensor(),
        transforms.Normalize(IMAGENET_MEAN, IMAGENET_STD),
    ]
)


class InvalidImageError(ValueError):
    """Raised when an uploaded image is not an acceptable single-frame X-ray file."""


def decode_image_in_memory(image_bytes: bytes) -> Image.Image:
    """Decode JPEG/PNG bytes into RGB without writing the upload to a filesystem."""
    if not image_bytes:
        raise InvalidImageError("Empty image.")

    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(io.BytesIO(image_bytes)) as probe:
                if probe.format not in {"JPEG", "PNG"}:
                    raise InvalidImageError("Only JPEG and PNG images are accepted.")
                if getattr(probe, "n_frames", 1) != 1:
                    raise InvalidImageError("Animated or multi-frame images are not accepted.")
                width, height = probe.size
                if width <= 0 or height <= 0:
                    raise InvalidImageError("Image dimensions are invalid.")
                # Pillow's built-in decompression-bomb threshold remains enabled;
                # no project-specific pixel ceiling is invented here.
                probe.verify()

            with Image.open(io.BytesIO(image_bytes)) as source:
                image = ImageOps.exif_transpose(source).convert("RGB")
                # Force a detached in-memory copy before the BytesIO closes.
                return image.copy()
    except InvalidImageError:
        raise
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError, Image.DecompressionBombWarning) as exc:
        raise InvalidImageError("The uploaded file is not a valid JPEG or PNG image.") from exc


def build_model(num_classes: int = len(CLASS_NAMES)) -> nn.Module:
    """Construct the same EfficientNet-B0 architecture used by the training notebook."""
    model = efficientnet_b0(weights=None)
    in_features = model.classifier[1].in_features
    model.classifier[1] = nn.Linear(in_features, num_classes)
    return model


def load_model_checkpoint(checkpoint_path: str | Path) -> tuple[nn.Module, list[str], torch.device]:
    """Load a trusted project checkpoint from the configured model path."""
    path = Path(checkpoint_path)
    if not path.is_file():
        raise FileNotFoundError("Model checkpoint is not installed.")

    checkpoint: dict[str, Any] = torch.load(path, map_location="cpu", weights_only=True)
    labels = checkpoint.get("class_names")
    if labels != CLASS_NAMES:
        raise ValueError("Checkpoint class labels do not match the configured four-class order.")
    if checkpoint.get("architecture") != "efficientnet_b0":
        raise ValueError("Checkpoint architecture is unsupported.")
    if int(checkpoint.get("image_size", 0)) != IMAGE_SIZE:
        raise ValueError("Checkpoint image size is unsupported.")

    model = build_model(num_classes=len(labels))
    model.load_state_dict(checkpoint["model_state_dict"], strict=True)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model.to(device)
    model.eval()
    return model, list(labels), device


def predict_image(model: nn.Module, image_bytes: bytes, device: torch.device) -> list[dict[str, float | str]]:
    """Return a probability for each class. The upload is decoded and consumed in memory only."""
    image = decode_image_in_memory(image_bytes)
    tensor = INFERENCE_TRANSFORM(image).unsqueeze(0).to(device)
    with torch.inference_mode():
        logits = model(tensor)
        probabilities = torch.softmax(logits, dim=1)[0].detach().cpu().tolist()

    if len(probabilities) != len(CLASS_NAMES):
        raise RuntimeError("Model output class count is invalid.")
    if any(not isinstance(value, (int, float)) or not torch.isfinite(torch.tensor(value)).item() for value in probabilities):
        raise RuntimeError("Model output contains invalid values.")

    total = float(sum(probabilities))
    if total <= 0:
        raise RuntimeError("Model output probabilities are invalid.")

    return [
        {"label": label, "probability": float(value / total)}
        for label, value in zip(CLASS_NAMES, probabilities, strict=True)
    ]
