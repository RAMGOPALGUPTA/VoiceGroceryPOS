from datetime import UTC, datetime


def utc_now() -> datetime:
    """Use UTC with the existing timezone-naive SQLite columns."""
    return datetime.now(UTC).replace(tzinfo=None)
