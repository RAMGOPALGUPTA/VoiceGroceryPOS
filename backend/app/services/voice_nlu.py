"""Conservative catalogue-aware voice parser for Hindi/Punjabi/English.

No fuzzy candidate or unmatched speech is allowed to make a sale automatically.
Only the operator can approve the returned draft. The cost/price always comes
from the database, never from the transcript.
"""

from __future__ import annotations

import re
import unicodedata
from collections import defaultdict
from decimal import Decimal

from rapidfuzz import fuzz, process

NUMBERS = {
    "one": 1,
    "two": 2,
    "three": 3,
    "four": 4,
    "five": 5,
    "six": 6,
    "seven": 7,
    "eight": 8,
    "nine": 9,
    "ten": 10,
    "ek": 1,
    "ik": 1,
    "ikk": 1,
    "do": 2,
    "teen": 3,
    "tin": 3,
    "tinn": 3,
    "char": 4,
    "chaar": 4,
    "paanch": 5,
    "panch": 5,
    "panj": 5,
    "chhe": 6,
    "che": 6,
    "saat": 7,
    "sat": 7,
    "aath": 8,
    "ath": 8,
    "nau": 9,
    "das": 10,
    "एक": 1,
    "दो": 2,
    "तीन": 3,
    "चार": 4,
    "पाँच": 5,
    "पांच": 5,
    "छह": 6,
    "सात": 7,
    "आठ": 8,
    "नौ": 9,
    "दस": 10,
    "ਇੱਕ": 1,
    "ਇਕ": 1,
    "ਦੋ": 2,
    "ਤਿੰਨ": 3,
    "ਚਾਰ": 4,
    "ਪੰਜ": 5,
    "ਛੇ": 6,
    "ਸੱਤ": 7,
    "ਅੱਠ": 8,
    "ਨੌਂ": 9,
    "ਦਸ": 10,
    "half": Decimal(".5"),
    "aadha": Decimal(".5"),
    "adha": Decimal(".5"),
    "आधा": Decimal(".5"),
    "ਅੱਧਾ": Decimal(".5"),
    "pao": Decimal(".25"),
    "ਪਾਓ": Decimal(".25"),
}
JOINERS = {
    "and",
    "of",
    "aur",
    "or",
    "और",
    "ਅਤੇ",
    "ते",
    "ਤੇ",
    "please",
    "add",
    "daal",
    "dalo",
    "डालो",
    "ਪਾਓ",
    "chahiye",
    "देना",
    "do",
}
# Do is deliberately also a number. Do not filter numeric words until after parsing.
UNITS = {
    "kg": "kg",
    "kilo": "kg",
    "kilos": "kg",
    "kilogram": "kg",
    "kilograms": "kg",
    "किलो": "kg",
    "ਕਿਲੋ": "kg",
    "g": "g",
    "gram": "g",
    "grams": "g",
    "ग्राम": "g",
    "ਗ੍ਰਾਮ": "g",
    "litre": "litre",
    "liter": "litre",
    "litres": "litre",
    "liters": "litre",
    "ltr": "litre",
    "l": "litre",
    "लीटर": "litre",
    "ਲੀਟਰ": "litre",
    "ml": "ml",
    "millilitre": "ml",
    "मिलीलीटर": "ml",
    "ਮਿਲੀਲੀਟਰ": "ml",
    "piece": "piece",
    "pieces": "piece",
    "pcs": "piece",
    "pc": "piece",
    "पीस": "piece",
    "ਪੀਸ": "piece",
    "packet": "packet",
    "packets": "packet",
    "pack": "packet",
    "pkt": "packet",
    "पैकेट": "packet",
    "ਪੈਕਟ": "packet",
}
HALVES = {"dedh": Decimal("1.5"), "डेढ़": Decimal("1.5"), "ਢਾਈ": Decimal("2.5")}
MAX_ITEMS = 40


def normalize(value: str) -> str:
    value = unicodedata.normalize("NFKC", value).casefold()
    value = value.replace("ਮਿ.ਲੀ.", "ml")
    # Vowel signs and other combining marks carry meaning in both scripts.
    value = "".join(
        c if c.isalnum() or unicodedata.category(c).startswith("M") or c in "_./-" else " "
        for c in value
    )
    value = re.sub(r"(?<!\d)\.|\.(?!\d)", " ", value)
    # Whisper may join numbers to units, e.g. 500g. Preserve other SKU digits.
    value = re.sub(r"(\d)(kg|ml|g|l|किलो|ग्राम|ਕਿਲੋ|ਗ੍ਰਾਮ)(?=\s|$)", r"\1 \2", value)
    return re.sub(r"\s+", " ", value).strip()


def quantity_and_unit(fragment: str, *, from_end: bool = False):
    """Find a quantity at a phrase boundary, rejecting arbitrary digits in names."""
    fragment = normalize(fragment)
    parts = fragment.split()
    if not parts:
        return None
    if from_end:
        tail = parts[-3:]
        options = [tail[-2:], tail[-1:]]
        if len(tail) >= 3:
            options.insert(0, tail[-3:])
    else:
        head = parts[:3]
        options = [head[:3], head[:2], head[:1]]
    for option in options:
        if not option:
            continue
        first = option[0]
        unit = None
        if first in HALVES:
            quantity = HALVES[first]
        elif first in NUMBERS:
            quantity = Decimal(str(NUMBERS[first]))
        else:
            try:
                if "/" in first:
                    numerator, denominator = first.split("/", 1)
                    quantity = Decimal(numerator) / Decimal(denominator)
                else:
                    quantity = Decimal(first)
            except (ArithmeticError, ValueError):
                continue
        if not quantity.is_finite() or quantity <= 0 or quantity > 10000:
            continue
        if len(option) > 1:
            if option[1] not in UNITS:
                continue
            unit = UNITS[option[1]]
            if len(option) > 2 and option[2] not in JOINERS:
                continue
        return quantity, unit
    return None


def convert_quantity(quantity: Decimal, spoken_unit: str | None, product_unit: str):
    unit = UNITS.get(normalize(product_unit), normalize(product_unit))
    if spoken_unit is None or spoken_unit == unit:
        return quantity
    if spoken_unit == "g" and unit == "kg":
        return quantity / Decimal("1000")
    if spoken_unit == "ml" and unit == "litre":
        return quantity / Decimal("1000")
    if spoken_unit == "kg" and unit == "g":
        return quantity * Decimal("1000")
    if spoken_unit == "litre" and unit == "ml":
        return quantity * Decimal("1000")
    return None


def interpret(transcript: str, products, aliases):
    text = normalize(transcript)
    if not text:
        return {
            "transcript": transcript,
            "items": [],
            "unmatched_text": "",
            "confirmation_required": True,
        }
    available = {p.id: p for p in products}
    alias_to_ids = defaultdict(set)
    for product in products:
        for candidate in (
            product.name,
            product.sku,
            f"{product.brand} {product.name}" if product.brand else "",
        ):
            key = normalize(candidate)
            if key and len(key) >= 2:
                alias_to_ids[key].add(product.id)
    for alias in aliases:
        if alias.product_id in available:
            key = normalize(alias.alias)
            if key and len(key) >= 2:
                alias_to_ids[key].add(alias.product_id)

    matched = []
    occupied = []
    # Prefer long aliases when overlapping; never silently choose ambiguous ones.
    for alias in sorted(alias_to_ids, key=len, reverse=True):
        for match in re.finditer(r"(?<!\S)" + re.escape(alias) + r"(?!\S)", text):
            if any(match.start() < end and match.end() > start for start, end in occupied):
                continue
            if len(alias_to_ids[alias]) != 1:
                continue
            occupied.append((match.start(), match.end()))
            matched.append((match.start(), match.end(), next(iter(alias_to_ids[alias])), alias))
    matched.sort()
    items = []
    consumed = []
    for index, (start, end, product_id, alias) in enumerate(matched[:MAX_ITEMS]):
        product = available[product_id]
        prev_end = matched[index - 1][1] if index else 0
        next_start = matched[index + 1][0] if index + 1 < len(matched) else len(text)
        before = text[prev_end:start].strip()
        after = text[end:next_start].strip()
        # A trailing conjunction separates the previous product's suffix
        # from this product, e.g. "rice two kilos and sugar three kilos".
        if before.split() and before.split()[-1] in {"and", "aur", "और", "ਅਤੇ", "ਤੇ"}:
            before = ""
        prefix = quantity_and_unit(before, from_end=True)
        suffix = quantity_and_unit(after, from_end=False) if not prefix else None
        quantity, spoken_unit = prefix or suffix or (Decimal("1"), None)
        converted = convert_quantity(quantity, spoken_unit, product.sale_unit)
        if converted is None or converted <= 0:
            # Unit mismatches are left for operator correction, never guessed.
            continue
        if converted.as_tuple().exponent < -3:
            continue
        consumed.append((start, end))
        items.append(
            {
                "product_id": product.id,
                "name": product.name,
                "quantity": str(converted),
                "unit": product.sale_unit,
                "selling_price": str(product.selling_price),
                "confidence": 0.99,
                "requires_confirmation": True,
            }
        )
        # Avoid stripping quantities from neighbouring product phrases.
        # Remaining speech is displayed to the cashier for review.

    if not items and not matched and alias_to_ids:
        # Fuzzy matching is limited to a short, single-item utterance.
        # Never invent a full cart from an unrelated sentence.
        candidates = list(alias_to_ids)
        if len(text.split()) <= 5:
            best = process.extractOne(text, candidates, scorer=fuzz.WRatio, score_cutoff=90)
            if best and len(alias_to_ids[best[0]]) == 1:
                product = available[next(iter(alias_to_ids[best[0]]))]
                items.append(
                    {
                        "product_id": product.id,
                        "name": product.name,
                        "quantity": "1",
                        "unit": product.sale_unit,
                        "selling_price": str(product.selling_price),
                        "confidence": round(best[1] / 100, 2),
                        "requires_confirmation": True,
                    }
                )
    # Do not imply that unparsed fragments are safe. Display them verbatim.
    remainder = text
    for start, end in sorted(consumed, reverse=True):
        remainder = remainder[:start] + " " * (end - start) + remainder[end:]
    remainder = re.sub(r"\s+", " ", remainder).strip()
    leftovers = []
    for token in remainder.split():
        if token in NUMBERS or token in UNITS or token in HALVES or token in JOINERS:
            continue
        if re.fullmatch(r"[0-9]+(?:\.[0-9]+)?", token):
            continue
        leftovers.append(token)
    return {
        "transcript": transcript,
        "items": items,
        "unmatched_text": " ".join(leftovers),
        "confirmation_required": True,
    }
