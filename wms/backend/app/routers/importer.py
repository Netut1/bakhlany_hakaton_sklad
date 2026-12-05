from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.database import get_db
from app.deps import require_permission
from app.models import Product, Location, Stock
from app.services.barcodes import canonicalize_ean13
from app.services.sync import bump_version, hub

router = APIRouter(prefix='/admin/import', tags=['admin-import'])

@router.post('')
async def import_data(payload: dict, db: Session = Depends(get_db), user=Depends(require_permission('admin.upload'))):
    kind = payload.get('type')
    rows = payload.get('rows') or []
    imported = skipped = 0
    try:
        for row in rows:
            try:
                if kind == 'products':
                    pid = row.get('product_id') or row.get('id')
                    if not pid: raise ValueError()
                    obj = db.get(Product, pid) or Product(id=pid, sku=row['sku'], name=row.get('product_name') or row.get('name') or row['sku'], barcode='TEMP-'+pid)
                    obj.sku = row['sku']; obj.name = row.get('product_name') or row.get('name') or row['sku']
                    obj.category = row.get('category'); obj.unit = row.get('unit') or 'шт.'
                    obj.barcode = canonicalize_ean13(row.get('barcode') or '')
                    obj.barcode_type = row.get('barcode_type') or 'EAN-13'; obj.barcode_scope = row.get('barcode_scope') or 'INTERNAL_TEST_ONLY'
                    obj.description = row.get('description') or ''; db.add(obj)
                elif kind == 'locations':
                    lid = row.get('location_id') or row.get('id')
                    obj = db.get(Location, lid) or Location(id=lid)
                    obj.zone = row.get('zone') or ''; obj.aisle = int(row.get('aisle') or 0); obj.rack = int(row.get('rack') or 0); obj.level = int(row.get('level') or 0)
                    obj.capacity = int(row.get('capacity_units') or row.get('capacity') or 100); obj.type = row.get('location_type') or row.get('type') or 'STORAGE'; obj.initial_status = row.get('initial_status') or 'EMPTY'; db.add(obj)
                elif kind == 'inventory':
                    pid = row.get('product_id'); lid = row.get('location_id'); qty = int(row.get('quantity') or row.get('qty') or 0)
                    if qty < 0 or not db.get(Product, pid) or not db.get(Location, lid): raise ValueError()
                    lot = row.get('lot') or ''
                    obj = db.query(Stock).filter_by(product_id=pid, location_id=lid, lot=lot).first()
                    if obj: obj.qty = qty
                    else: db.add(Stock(product_id=pid, location_id=lid, qty=qty, lot=lot))
                else:
                    return {'ok': False, 'error': 'Неизвестный тип импорта'}
                imported += 1
            except Exception:
                skipped += 1
        bump_version(db); db.commit(); await hub.publish()
        return {'ok': True, 'data': {'imported': imported, 'skipped': skipped}}
    except Exception:
        db.rollback(); return {'ok': False, 'error': 'Не удалось импортировать данные'}
