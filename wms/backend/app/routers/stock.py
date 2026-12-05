from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.database import get_db
from app.deps import require_permission
from app.services.rules import RuleError, normalize_zone
from app.services.stock_queries import cell_stock, product_stock

router = APIRouter(prefix='/stock', tags=['stock'])


@router.get('/cells/{location_id}')
def stock_of_cell(location_id: str, db: Session = Depends(get_db), _=Depends(require_permission('inventory.read'))):
    """Содержимое ячейки — основа голосового запроса «Остатки в ячейке А-1-1» (кириллица в адресе допускается)."""
    addr = location_id.strip().upper()
    head, sep, tail = addr.partition('-')
    addr = normalize_zone(head) + sep + tail
    try:
        return {'ok': True, 'data': cell_stock(db, addr)}
    except RuleError as exc:
        return {'ok': False, 'error': str(exc)}


@router.get('/products/{product_id}')
def stock_of_product(product_id: str, db: Session = Depends(get_db), _=Depends(require_permission('inventory.read'))):
    try:
        return {'ok': True, 'data': product_stock(db, product_id)}
    except RuleError as exc:
        return {'ok': False, 'error': str(exc)}
