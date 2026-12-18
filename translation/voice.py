import asyncio
import os
import io
import hashlib
import shutil
import sys
from pathlib import Path
from urllib.request import urlopen
import subprocess
from threading import Lock
from typing import Literal

import httpx
from fastapi import APIRouter, HTTPException, Request, Response
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field

router = APIRouter()
inference_lock = asyncio.Lock()
Language = Literal["en", "hi", "gu", "es", "fr", "bn", "mr", "ta", "te", "kn", "ml", "pa", "ur", "ne", "ar", "de", "it", "pt", "nl", "ru", "tr", "id", "vi", "ja", "zh"]
lock = Lock()
model_path = Path("/models/small")


class Speech(BaseModel):
    language: Language
    text: str = Field(min_length=1, max_length=20000)


@router.post("/speech")
def speech(data: Speech):
    if data.language == "gu":
        if not Path("/models/gujarati-tts/onnx/vocoder.onnx").is_file():
            raise HTTPException(503, "Gujarati voice model is not installed. Run the Gujarati model setup.")
        try:
            with lock:
                result = subprocess.run([sys.executable, "/app/gujarati.py"],
                    input=data.text.encode("utf-8"), capture_output=True, timeout=90)
            if result.returncode:
                raise HTTPException(503, "Gujarati voice could not load or synthesize. Check its model files and ONNX runtime.")
            return Response(result.stdout, media_type="audio/wav", headers={"Cache-Control":"no-store"})
        except subprocess.TimeoutExpired:
            raise HTTPException(504, "Gujarati audio generation timed out. Try a shorter passage.") from None
    result = subprocess.run(["espeak-ng", "-v", data.language, "--stdout", "--stdin"],
                            input=data.text.encode(), capture_output=True, timeout=45)
    if result.returncode or not result.stdout:
        raise HTTPException(503, "Speech unavailable")
    return Response(result.stdout, media_type="audio/wav", headers={"Cache-Control": "no-store"})


def recognize(audio, language):
    # Release the native model allocations between recordings on small WSL machines.
    with lock:
        process = subprocess.run([sys.executable, __file__, "recognize", language],
                                 input=audio, capture_output=True, timeout=180)
        if process.returncode:
            raise RuntimeError("Recognition failed")
        return process.stdout.decode().strip()


def install():
    revision = "536b0662742c02347bc0e980a01041f333bce120"
    base = f"https://huggingface.co/Systran/faster-whisper-small/resolve/{revision}/"
    model_path.mkdir(exist_ok=True, parents=True)
    for name in ("config.json", "tokenizer.json", "vocabulary.txt", "model.bin"):
        target = model_path / name
        if target.is_file():
            continue
        partial = target.with_suffix(".download")
        with urlopen(base + name + "?download=true", timeout=120) as response, partial.open("wb") as out:
            shutil.copyfileobj(response, out)
        if name == "model.bin":
            with partial.open("rb") as data:
                digest = hashlib.file_digest(data, "sha256").hexdigest()
            if digest != "3e305921506d8872816023e4c273e75d2419fb89b24da97b4fe7bce14170d671":
                raise RuntimeError("Incomplete speech model download. Run setup again.")
        partial.replace(target)


@router.post("/transcribe")
async def transcribe(request: Request, language: Language):
    audio = bytearray()
    async for chunk in request.stream():
        if len(audio) + len(chunk) > 8 * 1024 * 1024:
            raise HTTPException(413, "Recording too long")
        audio.extend(chunk)
    try:
        async with inference_lock:
            if await request.is_disconnected():
                raise HTTPException(499, "Recording discarded")
            # Both CPU models can exceed the memory available to a desktop WSL instance.
            base = os.getenv("OLLAMA_URL", "http://127.0.0.1:11434").rstrip("/")
            async with httpx.AsyncClient(trust_env=False, timeout=10) as client:
                try:
                    loaded = await client.get(base + "/api/ps")
                    if any(m["name"] == "translategemma:4b" for m in loaded.json()["models"]):
                        await client.post(base + "/api/generate", json={"model": "translategemma:4b", "keep_alive": 0})
                except (httpx.HTTPError, ValueError, KeyError):
                    pass
            text = await run_in_threadpool(recognize, audio, language)
    except Exception:
        raise HTTPException(503, "Speech model unavailable") from None
    if not text:
        raise HTTPException(422, "No speech detected")
    return {"text": text}


if __name__ == "__main__":
    if sys.argv[1:2] == ["recognize"]:
        from faster_whisper import WhisperModel
        model = WhisperModel(str(model_path), device="cpu", compute_type="int8", cpu_threads=2)
        segments, _ = model.transcribe(io.BytesIO(sys.stdin.buffer.read()), language=sys.argv[2],
                                       task="transcribe", condition_on_previous_text=False,
                                       beam_size=1, vad_filter=True)
        sys.stdout.write(" ".join(s.text.strip() for s in segments).strip())
    else:
        install()
