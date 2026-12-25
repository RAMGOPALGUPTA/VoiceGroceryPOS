import re
import unicodedata


def normalize_alias(value: str) -> str:
    value = unicodedata.normalize("NFKC", value).casefold().strip()
    return re.sub(r"\s+", " ", value)


def split_aliases(value: str | None) -> dict[str, str]:
    """Keep the display spelling but deduplicate on normalized text."""
    result = {}
    for alias in (value or "").split("|"):
        alias = alias.strip()
        if not alias:
            continue
        normalized = normalize_alias(alias)
        if len(alias) > 180 or len(normalized) > 180:
            raise ValueError("Each product alias must be at most 180 characters")
        result.setdefault(normalized, alias)
    return result
