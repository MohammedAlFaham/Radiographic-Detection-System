from __future__ import annotations

import os
from contextlib import asynccontextmanager
from email import policy
from email.parser import BytesParser
from pathlib import Path
from threading import Lock
from typing import Any
from urllib.parse import urlsplit

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from starlette.concurrency import run_in_threadpool

from .inference import CLASS_NAMES, InvalidImageError, load_model_checkpoint, predict_image


def _parse_allowed_origins(raw: str) -> list[str]:
    values = [item.strip() for item in raw.split(",") if item.strip()]
    if not values:
        values = ["http://localhost:3000"]
    origins: list[str] = []
    for value in values:
        parsed = urlsplit(value)
        if parsed.scheme not in {"http", "https"} or not parsed.netloc or parsed.path not in {"", "/"} or parsed.query or parsed.fragment:
            raise RuntimeError("ALLOWED_ORIGINS must contain exact http(s) origins, without paths or wildcards.")
        if value == "*":
            raise RuntimeError("Wildcard CORS origins are not allowed.")
        origin = f"{parsed.scheme}://{parsed.netloc}"
        if origin not in origins:
            origins.append(origin)
    return origins


def _required_positive_int(name: str) -> int:
    raw = os.getenv(name, "").strip()
    if not raw:
        raise RuntimeError(f"{name} must be configured before starting the inference API.")
    try:
        value = int(raw)
    except ValueError as exc:
        raise RuntimeError(f"{name} must be a positive integer.") from exc
    if value < 1:
        raise RuntimeError(f"{name} must be a positive integer.")
    return value


ALLOWED_ORIGINS = _parse_allowed_origins(os.getenv("ALLOWED_ORIGINS", "http://localhost:3000"))
# Both numeric limits are owner-selected configuration, not assumed project facts.
MAX_UPLOAD_BYTES = _required_positive_int("MAX_UPLOAD_BYTES")
MODEL_PATH = os.getenv("MODEL_PATH", str(Path(__file__).resolve().parents[1] / "model" / "best_model.pt"))


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.model = None
    app.state.labels = list(CLASS_NAMES)
    app.state.device = None
    app.state.model_error = None
    try:
        model, labels, device = load_model_checkpoint(MODEL_PATH)
        app.state.model = model
        app.state.labels = labels
        app.state.device = device
    except Exception:
        # Do not expose filesystem paths, checkpoint contents, or stack details to API callers.
        app.state.model_error = "Model checkpoint is unavailable or invalid."
    yield
    app.state.model = None


app = FastAPI(
    title="NeuroForge X-ray Screening Model API",
    version="1.0.0",
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
    max_age=600,
)

_model_lock = Lock()


def _predict_locked(model: Any, image_bytes: bytes, device: Any) -> list[dict[str, float | str]]:
    """Run inference under a model lock from a worker thread, never the event loop."""
    with _model_lock:
        return predict_image(model, image_bytes, device)


def _extract_multipart_file(content_type: str, body: bytes) -> bytes:
    if not content_type.lower().startswith("multipart/form-data"):
        raise HTTPException(status_code=415, detail="Upload must use multipart/form-data.")
    try:
        message_bytes = (
            f"Content-Type: {content_type}\r\nMIME-Version: 1.0\r\n\r\n".encode("ascii") + body
        )
        message = BytesParser(policy=policy.default).parsebytes(message_bytes)
        if not message.is_multipart():
            raise ValueError("Not multipart.")
        file_payload: bytes | None = None
        for part in message.iter_parts():
            field_name = part.get_param("name", header="content-disposition")
            if field_name in {"file", "image"} and part.get_filename():
                if file_payload is not None:
                    raise ValueError("Only one image is permitted.")
                file_payload = part.get_payload(decode=True)
        if not file_payload:
            raise ValueError("Missing image field.")
        return file_payload
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail="A valid multipart image field is required.") from exc


@app.get("/health")
async def health(request: Request) -> dict[str, Any]:
    is_loaded = request.app.state.model is not None
    return {
        "status": "ok" if is_loaded else "model_not_loaded",
        "model_loaded": is_loaded,
        "class_labels": list(request.app.state.labels),
    }


@app.post("/predict")
async def predict(request: Request) -> dict[str, list[dict[str, float | str]]]:
    origin = request.headers.get("origin")
    if origin not in ALLOWED_ORIGINS:
        raise HTTPException(status_code=403, detail="Origin is not allowed.")

    if request.app.state.model is None or request.app.state.device is None:
        raise HTTPException(status_code=503, detail="Model not connected yet.")

    content_length = request.headers.get("content-length")
    if content_length:
        try:
            declared_length = int(content_length)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail="Invalid request length.") from exc
        if declared_length > MAX_UPLOAD_BYTES + 64 * 1024:
            raise HTTPException(status_code=413, detail="Image exceeds the upload limit.")

    body = bytearray()
    max_body_bytes = MAX_UPLOAD_BYTES + 64 * 1024
    async for chunk in request.stream():
        body.extend(chunk)
        if len(body) > max_body_bytes:
            raise HTTPException(status_code=413, detail="Image exceeds the upload limit.")

    image_bytes = _extract_multipart_file(request.headers.get("content-type", ""), bytes(body))
    if len(image_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Image exceeds the upload limit.")

    try:
        # The image bytes are never written to disk or included in logs. A lock protects
        # the single in-memory model instance from concurrent mutation by callers.
        predictions = await run_in_threadpool(
            _predict_locked,
            request.app.state.model,
            image_bytes,
            request.app.state.device,
        )
        return {"predictions": predictions}
    except InvalidImageError as exc:
        raise HTTPException(status_code=400, detail="The uploaded file is not a valid supported image.") from exc
    except HTTPException:
        raise
    except Exception as exc:
        # Keep internal exception details out of public responses.
        raise HTTPException(status_code=500, detail="The model could not complete the request.") from exc
