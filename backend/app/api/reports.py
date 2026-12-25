from datetime import datetime, timedelta, timezone
from decimal import Decimal
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.database.session import get_db
from app.models import Product, Sale
from app.services.money import money

router = APIRouter()


@router.get("/reports/summary")
def reports_summary(db: Session = Depends(get_db)):
    """Revenue is ex-tax sales; gross profit is ex-tax revenue minus recorded COGS.

    Do not manufacture a cost for items with no purchase price or for historical
    transactions predating cost snapshots. Report coverage explicitly.
    """
    today = datetime.now(ZoneInfo(settings.store_timezone)).date()
    sales = (
        db.scalars(
            select(Sale).where(Sale.status == "completed").order_by(Sale.created_at.desc())
        )
        .unique()
        .all()
    )
    today_sales = [
        s
        for s in sales
        if s.created_at.replace(tzinfo=timezone.utc)
        .astimezone(ZoneInfo(settings.store_timezone))
        .date()
        == today
    ]
    products = db.scalars(select(Product).where(Product.is_active.is_(True))).all()

    def totals(group):
        recognized_sales = Decimal("0")
        cogs = Decimal("0")
        unknown_lines = 0
        known_lines = 0
        for sale in group:
            recognized_sales += Decimal(sale.subtotal) - Decimal(sale.discount_total)
            for item in sale.items:
                if item.line_cost_snapshot is None:
                    unknown_lines += 1
                else:
                    known_lines += 1
                    cogs += Decimal(item.line_cost_snapshot)
        gross_profit = money(recognized_sales - cogs) if unknown_lines == 0 else None
        return {
            "net_sales_ex_tax": str(money(recognized_sales)),
            "cogs_recorded": str(money(cogs)),
            "gross_profit": str(gross_profit) if gross_profit is not None else None,
            "gross_margin_percent": str(money(gross_profit * 100 / recognized_sales))
            if gross_profit is not None and recognized_sales > 0
            else None,
            "costed_lines": known_lines,
            "uncosted_lines": unknown_lines,
            "profit_complete": unknown_lines == 0,
        }

    today_totals = totals(today_sales)
    all_totals = totals(sales)
    return {
        "today_sales_count": len(today_sales),
        "today_revenue": str(
            money(sum((Decimal(s.grand_total) for s in today_sales), Decimal("0")))
        ),
        "all_time_sales_count": len(sales),
        "all_time_revenue": str(
            money(sum((Decimal(s.grand_total) for s in sales), Decimal("0")))
        ),
        "low_stock_count": sum(
            1 for p in products if Decimal(p.stock_quantity) <= Decimal(p.reorder_level)
        ),
        "inventory_units": str(
            sum((Decimal(p.stock_quantity) for p in products), Decimal("0"))
        ),
        "today_financials": today_totals,
        "all_time_financials": all_totals,
        "inventory_cost_value": str(
            money(
                sum(
                    (
                        Decimal(p.stock_quantity) * Decimal(p.cost_price)
                        for p in products
                        if p.cost_price is not None
                    ),
                    Decimal("0"),
                )
            )
        ),
        "products_missing_cost": sum(1 for p in products if p.cost_price is None),
        "note": "Gross profit excludes operating expenses. Revenue excludes refunded sales; historical cost or items missing purchase price make profit incomplete.",
    }


@router.get("/reports/daily")
def daily_reports(days: int = Query(default=14, ge=1, le=90), db: Session = Depends(get_db)):
    tz = ZoneInfo(settings.store_timezone)
    today = datetime.now(tz).date()
    start = today - timedelta(days=days - 1)
    completed = db.scalars(select(Sale).where(Sale.status == "completed")).unique().all()
    grouped = {}
    for sale in completed:
        date = sale.created_at.replace(tzinfo=timezone.utc).astimezone(tz).date()
        if date < start or date > today:
            continue
        entry = grouped.setdefault(
            date,
            {
                "count": 0,
                "receipts": Decimal("0"),
                "net_sales": Decimal("0"),
                "cogs": Decimal("0"),
                "unknown": 0,
            },
        )
        entry["count"] += 1
        entry["receipts"] += Decimal(sale.grand_total)
        entry["net_sales"] += Decimal(sale.subtotal) - Decimal(sale.discount_total)
        for line in sale.items:
            if line.line_cost_snapshot is None:
                entry["unknown"] += 1
            else:
                entry["cogs"] += Decimal(line.line_cost_snapshot)
    rows = []
    for number in range(days):
        date = start + timedelta(days=number)
        entry = grouped.get(
            date,
            {
                "count": 0,
                "receipts": Decimal("0"),
                "net_sales": Decimal("0"),
                "cogs": Decimal("0"),
                "unknown": 0,
            },
        )
        rows.append(
            {
                "date": date.isoformat(),
                "sales_count": entry["count"],
                "receipts": str(money(entry["receipts"])),
                "net_sales_ex_tax": str(money(entry["net_sales"])),
                "recorded_cogs": str(money(entry["cogs"])),
                "gross_profit": str(money(entry["net_sales"] - entry["cogs"]))
                if not entry["unknown"]
                else None,
                "missing_cost_lines": entry["unknown"],
            }
        )
    return rows
