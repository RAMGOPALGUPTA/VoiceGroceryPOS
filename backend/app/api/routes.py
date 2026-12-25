from fastapi import APIRouter

from app.api import imports, inventory, products, reports, sales, voice

router = APIRouter()
router.include_router(products.router)
router.include_router(inventory.router)
router.include_router(imports.router)
router.include_router(sales.router)
router.include_router(reports.router)
router.include_router(voice.router)
