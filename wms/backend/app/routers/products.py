from fastapi import APIRouter, Depends
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from app.database import get_db
from app.deps import get_current_user, require_permission
from app.models import Product
from app.routers.warehouse import _product
from app.services import catalog_admin as ca
from app.services.rules import RuleError
from app.services.sync import hub

router = APIRouter(prefix='/catalog', tags=['catalog'])


def _ok(data): return {'ok': True, 'data': data}
def _fail(message): return {'ok': False, 'error': message}


async def _run(db: Session, action):
    try:
        result = action()
    except RuleError as exc:
        db.rollback()
        return _fail(str(exc))
    except IntegrityError:
        db.rollback()
        return _fail('Конфликт данных: SKU или штрихкод уже заняты, обновите страницу')
    await hub.publish()
    return _ok(result)


@router.get('/products')
def list_products(db: Session = Depends(get_db), _=Depends(get_current_user)):
    return _ok([_product(p) for p in db.query(Product).order_by(Product.sku).all()])


@router.post('/products')
async def create_product(payload: dict, db: Session = Depends(get_db), _=Depends(require_permission('catalog.manage'))):
    return await _run(db, lambda: _product(ca.create_product(db, payload)))


@router.patch('/products/{product_id}')
async def update_product(product_id: str, payload: dict, db: Session = Depends(get_db), _=Depends(require_permission('catalog.manage'))):
    return await _run(db, lambda: _product(ca.update_product(db, product_id, payload)))


@router.delete('/products/{product_id}')
async def delete_product(product_id: str, db: Session = Depends(get_db), _=Depends(require_permission('catalog.manage'))):
    return await _run(db, lambda: ca.delete_product(db, product_id))
