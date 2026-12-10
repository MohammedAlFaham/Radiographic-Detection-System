from __future__ import annotations

import io
import os
from pathlib import Path

# Test-only configuration: these values exercise the API guardrails and are not
# defaults for deployed projects or reported model results.
os.environ.setdefault("MAX_UPLOAD_BYTES", "1048576")

import pytest
import torch
from fastapi.testclient import TestClient
from PIL import Image
from torch import nn

from app import main


class DummyClassifier(nn.Module):
    def forward(self, batch: torch.Tensor) -> torch.Tensor:
        logits = torch.tensor([[0.0, 1.0, 2.0, 3.0]], dtype=torch.float32, device=batch.device)
        return logits.repeat(batch.shape[0], 1)


def png_bytes() -> bytes:
    output = io.BytesIO()
    Image.new("RGB", (128, 128), color=(125, 125, 125)).save(output, format="PNG")
    return output.getvalue()


@pytest.fixture()
def client(monkeypatch: pytest.MonkeyPatch):
    with TestClient(main.app) as test_client:
        main.app.state.model = DummyClassifier().eval()
        main.app.state.labels = list(main.CLASS_NAMES)
        main.app.state.device = torch.device("cpu")
        yield test_client


def test_health_reports_model_state_and_labels(client: TestClient) -> None:
    response = client.get("/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["model_loaded"] is True
    assert payload["class_labels"] == main.CLASS_NAMES


def test_predict_accepts_valid_png_and_returns_probabilities(client: TestClient) -> None:
    response = client.post(
        "/predict",
        headers={"Origin": "http://localhost:3000"},
        files={"file": ("xray.png", png_bytes(), "image/png")},
    )
    assert response.status_code == 200, response.text
    rows = response.json()["predictions"]
    assert [row["label"] for row in rows] == main.CLASS_NAMES
    assert sum(row["probability"] for row in rows) == pytest.approx(1.0, abs=1e-6)
    assert all(0 <= row["probability"] <= 1 for row in rows)


def test_predict_rejects_unapproved_origin(client: TestClient) -> None:
    response = client.post(
        "/predict",
        headers={"Origin": "https://not-neuroforge.example"},
        files={"file": ("xray.png", png_bytes(), "image/png")},
    )
    assert response.status_code == 403
    assert "not allowed" in response.json()["detail"].lower()


def test_predict_rejects_missing_origin(client: TestClient) -> None:
    response = client.post("/predict", files={"file": ("xray.png", png_bytes(), "image/png")})
    assert response.status_code == 403


def test_predict_rejects_invalid_image_bytes(client: TestClient) -> None:
    response = client.post(
        "/predict",
        headers={"Origin": "http://localhost:3000"},
        files={"file": ("not-an-image.png", b"not png data", "image/png")},
    )
    assert response.status_code == 400


def test_predict_rejects_upload_over_limit(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(main, "MAX_UPLOAD_BYTES", 1024)
    response = client.post(
        "/predict",
        headers={"Origin": "http://localhost:3000"},
        files={"file": ("large.png", b"x" * 2048, "image/png")},
    )
    assert response.status_code == 413


def test_service_does_not_create_upload_files(client: TestClient, tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.chdir(tmp_path)
    response = client.post(
        "/predict",
        headers={"Origin": "http://localhost:3000"},
        files={"file": ("xray.png", png_bytes(), "image/png")},
    )
    assert response.status_code == 200
    assert list(tmp_path.iterdir()) == []


def test_multipart_must_be_used(client: TestClient) -> None:
    response = client.post(
        "/predict",
        headers={"Origin": "http://localhost:3000", "Content-Type": "application/octet-stream"},
        content=png_bytes(),
    )
    assert response.status_code == 415


def test_missing_checkpoint_keeps_service_fail_closed(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    monkeypatch.setattr(main, "MODEL_PATH", str(tmp_path / "does-not-exist.pt"))
    with TestClient(main.app) as test_client:
        health = test_client.get("/health")
        assert health.status_code == 200
        assert health.json()["model_loaded"] is False
        blocked = test_client.post(
            "/predict",
            headers={"Origin": "http://localhost:3000"},
            files={"file": ("xray.png", png_bytes(), "image/png")},
        )
        assert blocked.status_code == 503
        assert blocked.json()["detail"] == "Model not connected yet."
