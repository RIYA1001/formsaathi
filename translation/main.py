import os
import re
import unicodedata
from typing import Literal

import httpx
from fastapi import FastAPI, HTTPException, Request
from pydantic import BaseModel, Field

from voice import router as voice_router, inference_lock

app = FastAPI()
app.include_router(voice_router)
MODEL = "translategemma:4b"
BASE = os.getenv("OLLAMA_URL", "http://127.0.0.1:11434").rstrip("/")
LANGUAGES = {"hi":"Hindi","gu":"Gujarati","es":"Spanish","fr":"French","bn":"Bengali","mr":"Marathi","ta":"Tamil","te":"Telugu","kn":"Kannada","ml":"Malayalam","pa":"Punjabi","ur":"Urdu","ne":"Nepali","ar":"Arabic","de":"German","it":"Italian","pt":"Portuguese","nl":"Dutch","ru":"Russian","tr":"Turkish","id":"Indonesian","vi":"Vietnamese","ja":"Japanese","zh":"Mandarin Chinese"}
PULL = "Run docker compose exec ollama ollama pull translategemma:4b."


class Translation(BaseModel):
    source: Literal["hi", "gu", "es", "fr", "bn", "mr", "ta", "te", "kn", "ml", "pa", "ur", "ne", "ar", "de", "it", "pt", "nl", "ru", "tr", "id", "vi", "ja", "zh"]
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


@app.get("/health")
def health():
    from voice import model_path
    return {"api": True, "transcription": (model_path / "model.bin").is_file(),
            "gujaratiVoice": (model_path.parent / "gujarati-tts/onnx/vocoder.onnx").is_file()}


@app.post("/translate")
async def translate(data: Translation):
    source = LANGUAGES[data.source]
    text = "".join(str(unicodedata.decimal(c)) if c.isdecimal() else c for c in data.text)
    if re.fullmatch(r"[0-9\s.,+()/₹%:-]+", text):
        return {"english": text}
    if re.search(r"\b(?:full|first|middle|last|given|family|sur)\s*name\b|^(?:name|.*(?:applicant|student|father|mother|guardian).*name.*)$|नाम|નામ", data.question, re.I):
        return {"english": re.sub(r"[\u0900-\u097f\u0a80-\u0aff]+", romanize_name, text)}
    prompt = (
        f"Prepare a {source} ({data.source}) answer in English ({data.target}). "
        f"The form field is {data.field_type}. Its label is {data.question!r}. "
        "Translate meaning for descriptions and occupations. For personal names and "
        "localities suggest Latin-script spelling. In addresses, transliterate locality and street names, "
        "translate descriptive directions, and retain house numbers, postal codes and their order. "
        "Preserve existing English spelling "
        "and digits. Never supply missing details. Return only the answer.\n\n\n"
        + text
    )
    if not re.search(r"address|street|locality|पता|સરનામ", data.question, re.I):
        prompt = f"Translate this {source} text into English. Output only the English translation:\n{text}"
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
    # Hindi/Gujarati transcripts can contain English identifiers. In Spanish
    # and French an ordinary word also uses Latin script and should translate.
    if data.source in ("hi", "gu"):
        protected = re.findall(r"[A-Za-z]+", data.text)
    else:
        protected = re.findall(r"\b[\w.+-]+@[\w.-]+\.\w+\b|\b(?=\w*\d)(?=\w*[A-Za-z])\w+\b", data.text)
    if (not result or re.search(r"[\u0900-\u097f\u0a80-\u0aff]", re.sub(r"\d", "", result))
            or re.findall(r"\d+", text) != re.findall(r"\d+", result)
            or any(token not in result for token in protected)):
        raise HTTPException(422, "Could not preserve the original details. Enter the English answer manually.")
    return {"english": result}


def romanize_name(match):
    # The two scripts share consonant and vowel offsets in Unicode.
    letters = {}
    for start, values in [(5, "a aa i ee u oo ri"), (15, "e ai"), (19, "o au"),
                          (21, "k kh g gh ng ch chh j jh ny t th d dh n t th d dh n"),
                          (42, "p ph b bh m y r"), (50, "l l"), (53, "v sh sh s h")]:
        letters.update(enumerate(values.split(), start))
    signs = {62:"a",63:"i",64:"ee",65:"u",66:"oo",67:"ri",69:"e",71:"e",72:"ai",73:"o",75:"o",76:"au",77:""}
    parts = []
    consonant = False
    for char in unicodedata.normalize("NFD", match.group()):
        offset = ord(char) - (0xA80 if ord(char) >= 0xA80 else 0x900)
        if offset == 60 and consonant:
            parts[-1] = {"k":"q","kh":"kh","g":"gh","j":"z","d":"r","dh":"rh","ph":"f"}.get(parts[-1],parts[-1])
        elif offset in signs:
            parts.append(signs[offset])
            consonant = False
        else:
            if consonant:
                parts.append("a")
            if offset not in letters and offset not in (1,2,3):
                raise HTTPException(422, "Please enter the preferred Latin spelling for this name.")
            parts.append(letters.get(offset, "h" if offset == 3 else "n"))
            consonant = 21 <= offset <= 57
    return "".join(parts).capitalize()



class Labels(BaseModel):
    language: Literal["hi", "gu", "es", "fr", "bn", "mr", "ta", "te", "kn", "ml", "pa", "ur", "ne", "ar", "de", "it", "pt", "nl", "ru", "tr", "id", "vi", "ja", "zh"]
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
