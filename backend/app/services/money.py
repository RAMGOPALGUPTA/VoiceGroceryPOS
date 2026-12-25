from decimal import ROUND_HALF_UP, Decimal

_MONEY = Decimal("0.01")


def money(value: Decimal) -> Decimal:
    return value.quantize(_MONEY, rounding=ROUND_HALF_UP)
