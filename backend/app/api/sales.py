import uuid
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.clock import utc_now
from app.database.session import get_db
from app.models import (
    Payment,
    Product,
    Refund,
    Sale,
    SaleItem,
    StockMovement,
)
from app.schemas.sale import CheckoutRequest, SaleRead
from app.services.money import money

router = APIRouter()


@router.post("/sales/checkout", response_model=SaleRead, status_code=status.HTTP_201_CREATED)
def checkout(payload: CheckoutRequest, db: Session = Depends(get_db)):
    prior = db.scalar(select(Sale).where(Sale.idempotency_key == payload.idempotency_key))
    if prior is not None:
        return prior
    # Combine repeated product lines before validating stock and calculating totals.
    quantities: dict[int, Decimal] = {}
    for line in payload.items:
        quantities[line.product_id] = (
            quantities.get(line.product_id, Decimal("0")) + line.quantity
        )
    subtotal = Decimal("0")
    calculated = []
    try:
        for product_id, quantity in quantities.items():
            product = db.scalar(
                select(Product).where(Product.id == product_id).with_for_update()
            )
            if product is None or not product.is_active:
                raise HTTPException(
                    status_code=409, detail=f"Product {product_id} is unavailable"
                )
            stock_delta = quantity * Decimal(product.conversion_to_stock_unit)
            if Decimal(product.stock_quantity) < stock_delta:
                raise HTTPException(
                    status_code=409, detail=f"Insufficient stock for {product.name}"
                )
            line_subtotal = money(Decimal(product.selling_price) * quantity)
            subtotal += line_subtotal
            calculated.append((product, quantity, stock_delta, line_subtotal))
        subtotal = money(subtotal)
        if payload.discount > subtotal:
            raise HTTPException(status_code=422, detail="Discount cannot exceed subtotal")
        # Allocate the discount proportionally to line bases, then calculate tax.
        allocated = Decimal("0")
        running_base = Decimal("0")
        tax_total = Decimal("0")
        sale = Sale(
            receipt_number=f"SV-{utc_now():%Y%m%d}-{uuid.uuid4().hex[:8].upper()}",
            idempotency_key=payload.idempotency_key,
            status="completed",
            subtotal=subtotal,
            discount_total=payload.discount,
            grand_total=Decimal("0"),
            tax_total=Decimal("0"),
            payment_method=payload.payment_method,
        )
        db.add(sale)
        db.flush()
        for product, quantity, stock_delta, line_subtotal in calculated:
            # Round cumulative allocations so many small lines cannot produce
            # a negative final discount or a mismatch with the receipt total.
            running_base += line_subtotal
            target = (
                money(payload.discount * running_base / subtotal) if subtotal else Decimal("0")
            )
            line_discount = target - allocated
            allocated = target
            taxable = line_subtotal - line_discount
            rate = Decimal(product.tax_rate or 0)
            line_tax = money(taxable * rate / Decimal("100"))
            line_total = taxable + line_tax
            tax_total += line_tax
            db.add(
                SaleItem(
                    sale_id=sale.id,
                    product_id=product.id,
                    sku_snapshot=product.sku,
                    name_snapshot=product.name,
                    unit_snapshot=product.sale_unit,
                    quantity=quantity,
                    unit_price=product.selling_price,
                    tax_rate=rate,
                    line_subtotal=taxable,
                    unit_cost_snapshot=product.cost_price,
                    line_cost_snapshot=(
                        money(
                            Decimal(product.cost_price)
                            * quantity
                            * Decimal(product.conversion_to_stock_unit)
                        )
                        if product.cost_price is not None
                        else None
                    ),
                    line_tax=line_tax,
                    line_total=line_total,
                )
            )
            product.stock_quantity = Decimal(product.stock_quantity) - stock_delta
            db.add(
                StockMovement(
                    product_id=product.id,
                    quantity_delta=-stock_delta,
                    stock_unit=product.stock_unit,
                    movement_type="sale",
                    reference_type="sale",
                    reference_id=str(sale.id),
                    note=f"Sold on receipt {sale.receipt_number}",
                )
            )
        sale.tax_total = money(tax_total)
        sale.grand_total = money(subtotal - payload.discount + sale.tax_total)
        db.add(Payment(sale_id=sale.id, method=payload.payment_method, amount=sale.grand_total))
        db.commit()
        return db.scalar(select(Sale).where(Sale.id == sale.id))
    except HTTPException:
        db.rollback()
        raise
    except IntegrityError as exc:
        db.rollback()
        prior = db.scalar(select(Sale).where(Sale.idempotency_key == payload.idempotency_key))
        if prior is not None:
            return prior
        raise HTTPException(
            status_code=409, detail="Checkout conflicted with another transaction; retry safely"
        ) from exc
    except Exception:
        db.rollback()
        raise


@router.get("/sales", response_model=list[SaleRead])
def list_sales(limit: int = Query(default=100, ge=1, le=500), db: Session = Depends(get_db)):
    return db.scalars(select(Sale).order_by(Sale.created_at.desc()).limit(limit)).unique().all()


@router.get("/sales/{sale_id}", response_model=SaleRead)
def get_sale(sale_id: int, db: Session = Depends(get_db)):
    sale = db.scalar(select(Sale).where(Sale.id == sale_id))
    if sale is None:
        raise HTTPException(status_code=404, detail="Sale not found")
    return sale


class RefundRequest(BaseModel):
    idempotency_key: str = Field(min_length=8, max_length=80)
    reason: str = Field(min_length=3, max_length=300)
    method: str = Field(default="cash", pattern="^(cash|upi|card|other)$")


@router.post("/sales/{sale_id}/refund")
def refund_sale(sale_id: int, payload: RefundRequest, db: Session = Depends(get_db)):
    existing = db.scalar(
        select(Refund).where(Refund.idempotency_key == payload.idempotency_key)
    )
    if existing is not None:
        return {
            "refund_id": existing.id,
            "sale_id": existing.sale_id,
            "amount": str(existing.amount),
            "status": "refunded",
        }
    sale = db.scalar(select(Sale).where(Sale.id == sale_id).with_for_update())
    if sale is None:
        raise HTTPException(status_code=404, detail="Sale not found")
    if sale.status != "completed":
        raise HTTPException(status_code=409, detail="Only completed sales can be refunded")
    try:
        for item in sale.items:
            product = db.scalar(
                select(Product).where(Product.id == item.product_id).with_for_update()
            )
            if product is None:
                raise HTTPException(
                    status_code=409, detail=f"Product {item.name_snapshot} no longer exists"
                )
            restored = Decimal(item.quantity) * Decimal(product.conversion_to_stock_unit)
            product.stock_quantity = Decimal(product.stock_quantity) + restored
            db.add(
                StockMovement(
                    product_id=product.id,
                    quantity_delta=restored,
                    stock_unit=product.stock_unit,
                    movement_type="refund",
                    reference_type="sale",
                    reference_id=str(sale.id),
                    note=f"Stock restored for refund {sale.receipt_number}",
                )
            )
        refund = Refund(
            sale_id=sale.id,
            idempotency_key=payload.idempotency_key,
            amount=sale.grand_total,
            reason=payload.reason.strip(),
            method=payload.method,
        )
        db.add(refund)
        sale.status = "refunded"
        db.commit()
        return {
            "refund_id": refund.id,
            "sale_id": sale.id,
            "amount": str(refund.amount),
            "status": "refunded",
        }
    except HTTPException:
        db.rollback()
        raise
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=409, detail="Refund was already processed or conflicted"
        ) from exc
