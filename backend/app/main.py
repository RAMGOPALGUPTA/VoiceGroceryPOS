from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.api.routes import router
from app.core.config import settings
from app.database.migrate import ensure_local_schema
from app.database.session import engine


@asynccontextmanager
async def lifespan(app: FastAPI):
    ensure_local_schema()
    yield


app = FastAPI(
    lifespan=lifespan,
    title=settings.app_name,
    version="0.1.0",
    description="Offline grocery POS backend",
)
# The Electron renderer runs on a different local origin in development and
# smartvoice://app in packaged builds. Other browser origins are not trusted.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5173", "http://localhost:5173", "smartvoice://app"],
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
    allow_credentials=False,
)
app.include_router(router, prefix="/api/v1")


@app.get("/health")
def health():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        state = "connected"
    except Exception:
        state = "unavailable"
    return {"status": "ok" if state == "connected" else "degraded", "database": state}
