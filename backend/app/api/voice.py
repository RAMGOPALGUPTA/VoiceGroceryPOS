from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models import (
    Product,
    ProductAlias,
)

router = APIRouter()


@router.get("/voice/status")
def voice_status():
    from app.services.voice import voice_status as get_voice_status

    return get_voice_status()


@router.post("/voice/transcribe")
async def voice_transcribe(file: UploadFile = File(...)):
    suffix = Path(file.filename or "speech.webm").suffix.lower()
    if suffix not in {".webm", ".wav", ".mp3", ".m4a", ".ogg"}:
        raise HTTPException(status_code=415, detail="Use WebM, WAV, MP3, M4A or OGG audio")
    audio = await file.read(20 * 1024 * 1024 + 1)
    if not audio or len(audio) > 20 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Audio must be non-empty and at most 20 MB")
    import tempfile

    from starlette.concurrency import run_in_threadpool

    from app.services.voice import transcribe_file

    temp_path = None
    try:
        with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as handle:
            handle.write(audio)
            temp_path = handle.name
        return await run_in_threadpool(transcribe_file, temp_path)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except ImportError as exc:
        raise HTTPException(
            status_code=503,
            detail="Install backend/requirements-voice.txt to enable offline speech recognition",
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=422, detail=f"Audio transcription failed: {exc}"
        ) from exc
    finally:
        if temp_path and Path(temp_path).exists():
            Path(temp_path).unlink(missing_ok=True)


class VoiceInterpretRequest(BaseModel):
    transcript: str = Field(min_length=1, max_length=1000)


@router.post("/voice/interpret")
def voice_interpret(payload: VoiceInterpretRequest, db: Session = Depends(get_db)):
    from app.services.voice_nlu import interpret

    products = db.scalars(select(Product).where(Product.is_active.is_(True))).all()
    aliases = db.scalars(select(ProductAlias)).all()
    return interpret(payload.transcript, products, aliases)
