from sqlalchemy import text

from app.core.config import settings
from app.database.session import engine


# Both development and packaged installations run the same versioned migrations.
# Existing databases without Alembic history are backed up before stamping the
# closest known baseline. This also upgrades earlier installer databases safely.
def ensure_local_schema():
    import sqlite3
    import sys
    from datetime import datetime, timezone
    from pathlib import Path

    from alembic import command
    from alembic.config import Config
    from alembic.script import ScriptDirectory
    from sqlalchemy import inspect
    from sqlalchemy.engine import make_url

    root = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parents[2]))
    config = Config(str(root / "alembic.ini"))
    config.set_main_option("script_location", str(root / "migrations"))
    config.attributes["configure_logger"] = False

    existing_tables = set(inspect(engine).get_table_names())
    current_revision = None
    if "alembic_version" in existing_tables:
        with engine.connect() as conn:
            current_revision = conn.execute(
                text("SELECT version_num FROM alembic_version")
            ).scalar_one_or_none()
    target_revision = ScriptDirectory.from_config(config).get_current_head()
    if current_revision == target_revision:
        return
    url = make_url(settings.database_url)
    if existing_tables and url.get_backend_name() == "sqlite":
        name = url.database
        if name and name != ":memory:":
            source_path = Path(name)
            if source_path.is_file() and source_path.stat().st_size:
                backup_path = source_path.with_name(
                    source_path.stem
                    + ".backup-"
                    + datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S")
                    + source_path.suffix
                )
                with sqlite3.connect(str(source_path)) as source_db:
                    with sqlite3.connect(str(backup_path)) as backup_db:
                        source_db.backup(backup_db)

    if "products" in existing_tables and "alembic_version" not in existing_tables:
        baseline = (
            "0004_refunds"
            if "refunds" in existing_tables
            else "0003_sales"
            if "sale_items" in existing_tables
            else "0002_inventory_imports"
            if "inventory_imports" in existing_tables
            else "0001_initial"
        )
        command.stamp(config, baseline)
    command.upgrade(config, "head")
