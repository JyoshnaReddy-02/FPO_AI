import io
import asyncio
from typing import Optional
from fastapi import APIRouter, Query, HTTPException, Response
from pydantic import BaseModel

router = APIRouter()

VOICE_MAP = {
    "ta": "ta-IN-PallaviNeural",
    "te": "te-IN-MohanNeural",
    "hi": "hi-IN-MadhurNeural",
    "en": "en-IN-NeerjaNeural",
}

# In-memory audio cache: (lang, text) -> bytes
AUDIO_CACHE = {}

class TTSRequest(BaseModel):
    text: str
    lang: str = "en"

async def synthesize_audio(text: str, lang: str) -> bytes:
    clean_text = text.strip()
    if not clean_text:
        raise ValueError("Text cannot be empty")

    cache_key = (lang, clean_text)
    if cache_key in AUDIO_CACHE:
        return AUDIO_CACHE[cache_key]

    # Primary engine: edge-tts (Microsoft natural neural voice)
    voice = VOICE_MAP.get(lang, "en-IN-NeerjaNeural")
    try:
        import edge_tts
        communicate = edge_tts.Communicate(clean_text, voice)
        mp3_buffer = io.BytesIO()
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                mp3_buffer.write(chunk["data"])
        
        audio_bytes = mp3_buffer.getvalue()
        if len(audio_bytes) > 0:
            if len(AUDIO_CACHE) < 200:
                AUDIO_CACHE[cache_key] = audio_bytes
            return audio_bytes
    except Exception as e:
        print(f"edge-tts synthesis failed, trying gTTS fallback: {e}")

    # Secondary engine: gTTS fallback
    try:
        from gtts import gTTS
        gtts_lang = "ta" if lang == "ta" else "te" if lang == "te" else "hi" if lang == "hi" else "en"
        tts = gTTS(text=clean_text, lang=gtts_lang)
        mp3_buffer = io.BytesIO()
        tts.write_to_fp(mp3_buffer)
        audio_bytes = mp3_buffer.getvalue()
        if len(AUDIO_CACHE) < 200:
            AUDIO_CACHE[cache_key] = audio_bytes
        return audio_bytes
    except Exception as e2:
        print(f"gTTS fallback also failed: {e2}")
        raise RuntimeError(f"All TTS synthesis engines failed: {e2}")

@router.get("/synthesize")
async def get_synthesize(text: str = Query(..., description="Text to synthesize"), lang: str = Query("en", description="Language code: ta, hi, te, en")):
    """Streams synthesized MP3 audio for given text and Indic/English language."""
    try:
        audio_bytes = await synthesize_audio(text, lang)
        return Response(content=audio_bytes, media_type="audio/mpeg")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/synthesize")
async def post_synthesize(req: TTSRequest):
    """POST endpoint for longer speech texts."""
    try:
        audio_bytes = await synthesize_audio(req.text, req.lang)
        return Response(content=audio_bytes, media_type="audio/mpeg")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
