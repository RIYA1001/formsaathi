import os
import re
from typing import Literal

import httpx
from fastapi import FastAPI, HTTPException, Request
from pydantic import BaseModel, Field

from voice import router as voice_router, inference_lock

app = FastAPI()
app.include_router(voice_router)
MODEL = "translategemma:4b"
BASE = os.getenv("OLLAMA_URL", "http://127.0.0.1:11434").rstrip("/")
LANGUAGES = {"gu": "Gujarati", "hi": "Hindi"}
PULL = "Run docker compose exec ollama ollama pull translategemma:4b."


class Translation(BaseModel):
    source: Literal["hi", "gu"]
    target: Literal["en"]
    question: str = Field(max_length=2000)
    field_type: str = Field(max_length=100)
    text: str = Field(min_length=1, max_length=8000)


@app.get("/ready")
async def ready():
    try:
        async with httpx.AsyncClient(trust_env=False, timeout=4) as client:
            response = await client.get(BASE + "/api/tags")
            response.raise_for_status()
            available = any(m["name"] == MODEL for m in response.json()["models"])
        return {"ready": available, "message": "Translation ready" if available else PULL}
    except (httpx.HTTPError, ValueError, KeyError, TypeError):
        return {"ready": False, "message": "Start Ollama with docker compose up -d."}


@app.post("/translate")
async def translate(data: Translation):
    source = LANGUAGES[data.source]
    prompt = (
        f"Prepare a {source} ({data.source}) answer in English ({data.target}). "
        f"The form field is {data.field_type}. Its label is {data.question!r}. "
        "Translate meaning for descriptions and occupations. For personal names and "
        "localities suggest Latin-script spelling. Preserve existing English spelling "
        "and digits. Never supply missing details. Return only the answer.\n\n\n"
        + data.text
    )
    try:
        async with inference_lock, httpx.AsyncClient(trust_env=False, timeout=300) as client:
            response = await client.post(BASE + "/api/chat", json={
                "model": MODEL, "stream": False, "options": {"temperature": 0, "num_ctx": 4096},
                "messages": [{"role": "user", "content": prompt}],
            })
            if response.status_code == 404:
                raise HTTPException(503, PULL)
            response.raise_for_status()
            result = response.json()["message"]["content"].strip()
    except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError):
        raise HTTPException(503, "Check docker compose logs api ollama, or enter English manually.")
    if (not result or re.search(r"[\u0900-\u097f\u0a80-\u0aff]", re.sub(r"\d", "", result))
            or re.findall(r"\d+", data.text) != re.findall(r"\d+", result)
            or any(word not in result for word in re.findall(r"[A-Za-z]+", data.text))):
        raise HTTPException(422, "Could not preserve the original details. Enter the English answer manually.")
    return {"english": result}



class Labels(BaseModel):
    language: Literal["hi", "gu"]
    texts: list[str] = Field(min_length=1, max_length=64)


@app.post("/localize")
async def localize(data: Labels, request: Request):
    import json
    if sum(map(len, data.texts)) > 16000:
        raise HTTPException(413, "Too many labels")
    prompt = ("Translate the following application-form labels and instructions into natural, everyday " + LANGUAGES[data.language]
              + ". Use administrative terminology: applicant means the person applying, never urgent or an agent. Distinguish applicant, guardian, household and occupation. Preserve conditions, negations, numbers, units and order. Return a JSON object with "
              "a translations array of strings, one translation per input. Input: "
              + json.dumps(data.texts, ensure_ascii=False))
    async with inference_lock, httpx.AsyncClient(trust_env=False, timeout=300) as client:
        try:
            import asyncio
            if await request.is_disconnected():
                raise HTTPException(499, "Request cancelled")
            job = asyncio.create_task(client.post(BASE + "/api/chat", json={
                "model": MODEL, "stream": False,
                "format": {"type": "object", "properties": {"translations": {
                    "type": "array", "items": {"type": "string"},
                    "minItems": len(data.texts), "maxItems": len(data.texts)}},
                    "required": ["translations"]},
                "options": {"temperature": 0, "num_ctx": 4096},
                "messages": [{"role": "user", "content": prompt}]}))
            try:
                while not job.done():
                    await asyncio.wait([job], timeout=0.5)
                    if await request.is_disconnected():
                        raise HTTPException(499, "Request cancelled")
                response = await job
            finally:
                if not job.done():
                    job.cancel()
                    await asyncio.gather(job, return_exceptions=True)
            response.raise_for_status()
            values = json.loads(response.json()["message"]["content"])["translations"]
            if not isinstance(values, list) or len(values) != len(data.texts) or not all(isinstance(v, str) and v.strip() for v in values):
                raise ValueError()
            return {"translations": values}
        except (ValueError, KeyError, TypeError, httpx.HTTPError):
            raise HTTPException(503, "Localization unavailable") from None
