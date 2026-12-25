from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models import (
    Product,
    StockMovement,
)
from app.schemas.product import (
    StockAdjustment,
    StockMovementRead,
)

router = APIRouter()


@router.post(
    "/inventory/products/{product_id}/adjustments",
    response_model=StockMovementRead,
    status_code=status.HTTP_201_CREATED,
)
def adjust_stock(product_id: int, payload: StockAdjustment, db: Session = Depends(get_db)):
    product = db.get(Product, product_id)
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found")
    new_quantity = Decimal(product.stock_quantity) + payload.quantity_delta
    if new_quantity < 0:
        raise HTTPException(status_code=409, detail="Adjustment would make stock negative")
    movement = StockMovement(
        product_id=product_id,
        quantity_delta=payload.quantity_delta,
        stock_unit=product.stock_unit,
        movement_type=payload.movement_type,
        reference_type="manual",
        note=payload.note.strip(),
    )
    product.stock_quantity = new_quantity
    db.add(movement)
    db.commit()
    db.refresh(movement)
    return movement


@router.get("/inventory/movements", response_model=list[StockMovementRead])
def list_stock_movements(
    product_id: int | None = Query(default=None, gt=0),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    statement = select(StockMovement)
    if product_id is not None:
        statement = statement.where(StockMovement.product_id == product_id)
    return db.scalars(statement.order_by(StockMovement.id.desc()).limit(limit)).all()


@router.get("/inventory/summary")
def inventory_summary(db: Session = Depends(get_db)):
    products = db.scalars(
        select(Product).where(Product.is_active.is_(True)).order_by(Product.name)
    ).all()
    return {
        "product_count": len(products),
        "low_stock_count": sum(
            1 for p in products if Decimal(p.stock_quantity) <= Decimal(p.reorder_level)
        ),
        "products": products,
    }
