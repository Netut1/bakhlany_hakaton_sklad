"""Каталог товаров: создание, изменение и удаление карточек. Каждая операция — одна транзакция + bump версии."""
from sqlalchemy import func
from app.models import Product, Stock, Task, Operation
from app.services.rules import RuleError, next_product_id, validate_product
from app.services.sync import bump_version


def _others(db, exclude_id: str | None = None) -> list[dict]:
    q = db.query(Product.sku, Product.barcode)
    if exclude_id:
        q = q.filter(Product.id != exclude_id)
    return [{'sku': s, 'barcode': b} for s, b in q.all()]


def create_product(db, data: dict) -> Product:
    new_id = next_product_id([i for (i,) in db.query(Product.id).all()])
    v = validate_product(data, _others(db), new_id=new_id)
    p = Product(id=new_id, sku=v['sku'], name=v['name'], category=v['category'], unit=v['unit'], barcode=v['barcode'],
                barcode_type='EAN-13', barcode_scope='INTERNAL_TEST_ONLY', description='')
    db.add(p)
    bump_version(db)
    db.commit()
    db.refresh(p)
    return p


def update_product(db, product_id: str, data: dict) -> Product:
    p = db.get(Product, product_id)
    if not p:
        raise RuleError('Товар не найден')
    merged = {'sku': p.sku, 'name': p.name, 'category': p.category or '', 'unit': p.unit, 'barcode': p.barcode, **data}
    v = validate_product(merged, _others(db, product_id), editing={'barcode': p.barcode})
    p.sku, p.name, p.category, p.unit, p.barcode = v['sku'], v['name'], v['category'], v['unit'], v['barcode']
    bump_version(db)
    db.commit()
    db.refresh(p)
    return p


def product_delete_blockers(db, product_id: str) -> list[str]:
    out = []
    qty = db.query(func.coalesce(func.sum(Stock.qty), 0)).filter(Stock.product_id == product_id).scalar()
    if qty > 0:
        out.append(f'Товар есть на складе: {qty} шт.')
    tasks = db.query(Task).filter(Task.product_id == product_id).count()
    if tasks:
        out.append(f'Товар указан в заданиях: {tasks}')
    ops = db.query(Operation).filter(Operation.product_id == product_id).count()
    if ops:
        out.append(f'Товар есть в журнале операций: {ops}')
    return out


def delete_product(db, product_id: str) -> None:
    p = db.get(Product, product_id)
    if not p:
        raise RuleError('Товар не найден')
    why = product_delete_blockers(db, product_id)
    if why:
        raise RuleError('Нельзя удалить товар. ' + '. '.join(why))
    db.query(Stock).filter(Stock.product_id == product_id).delete()
    db.delete(p)
    bump_version(db)
    db.commit()
