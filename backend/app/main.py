from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from app.api.routes import router
from app.core.config import settings
from app.database.session import engine

app = FastAPI(title=settings.app_name, version='0.1.0', description='Offline grocery POS backend')
# The Electron renderer runs on a different local origin in development and
# smartvoice://app in packaged builds. Other browser origins are not trusted.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5173", "http://localhost:5173", "smartvoice://app"],
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
    allow_credentials=False,
)
app.include_router(router, prefix='/api/v1')

@app.get('/health')
def health():
    try:
        with engine.connect() as connection:
            connection.execute(text('SELECT 1'))
        state = 'connected'
    except Exception as exc:
        state = 'unavailable'
    return {'status': 'ok' if state == 'connected' else 'degraded', 'database': state}


# Both development and packaged installations run the same versioned migrations.
# Existing databases without Alembic history are backed up before stamping the
# closest known baseline. This also upgrades earlier installer databases safely.
@app.on_event("startup")
def ensure_local_schema():
    from datetime import datetime, timezone
    from pathlib import Path
    import sqlite3
    import sys
    from alembic import command
    from alembic.config import Config
    from alembic.script import ScriptDirectory
    from sqlalchemy import inspect
    from sqlalchemy.engine import make_url

    root = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parents[1]))
    config = Config(str(root / "alembic.ini"))
    config.set_main_option("script_location", str(root / "migrations"))
    config.set_main_option("sqlalchemy.url", settings.database_url)

    existing_tables = set(inspect(engine).get_table_names())
    current_revision = None
    if "alembic_version" in existing_tables:
        with engine.connect() as conn:
            current_revision = conn.execute(text("SELECT version_num FROM alembic_version")).scalar_one_or_none()
    target_revision = ScriptDirectory.from_config(config).get_current_head()
    migration_needed = current_revision != target_revision
    url = make_url(settings.database_url)
    if migration_needed and existing_tables and url.get_backend_name() == "sqlite":
        name = url.database
        if name and name != ":memory:":
            source_path = Path(name)
            if source_path.is_file() and source_path.stat().st_size:
                backup_path = source_path.with_name(
                    source_path.stem + ".backup-" + datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S") + source_path.suffix
                )
                with sqlite3.connect(str(source_path)) as source_db:
                    with sqlite3.connect(str(backup_path)) as backup_db:
                        source_db.backup(backup_db)

    if "products" in existing_tables and "alembic_version" not in existing_tables:
        baseline = (
            "0004_refunds" if "refunds" in existing_tables
            else "0003_sales" if "sale_items" in existing_tables
            else "0002_inventory_imports" if "inventory_imports" in existing_tables
            else "0001_initial"
        )
        command.stamp(config, baseline)
    command.upgrade(config, "head")
