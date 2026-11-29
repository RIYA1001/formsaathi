import os
import re
from typing import Literal

import httpx
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

app = FastAPI()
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
        async with httpx.AsyncClient(timeout=4) as client:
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
        async with httpx.AsyncClient(timeout=300) as client:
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
