from datetime import datetime
from app.models import Stock

def get_qty(db, product_id, location_id):
    return sum(x[0] for x in db.query(Stock.qty).filter_by(product_id=product_id, location_id=location_id).all())

def take_stock(db, product_id, location_id, qty):
    """Deduct qty across one or more lots and return [(lot, taken_qty), ...]."""
    remaining = int(qty)
    rows = (db.query(Stock).filter_by(product_id=product_id, location_id=location_id)
            .order_by(Stock.id).with_for_update().all())
    taken = []
    for row in rows:
        if remaining <= 0: break
        amount = min(row.qty, remaining)
        if amount <= 0: continue
        lot = row.lot or ''
        row.qty -= amount
        row.updated_at = datetime.utcnow()
        remaining -= amount
        taken.append((lot, amount))
        if row.qty == 0: db.delete(row)
    if remaining > 0:
        raise ValueError(f'Недостаточно остатка: не хватает {remaining} шт.')
    db.flush()
    return taken

def add_stock(db, product_id, location_id, qty, lot=''):
    row = (db.query(Stock).filter_by(product_id=product_id, location_id=location_id, lot=lot)
           .with_for_update().first())
    if row is None:
        row = Stock(product_id=product_id, location_id=location_id, lot=lot or '', qty=0)
        db.add(row)
    row.qty += int(qty)
    row.updated_at = datetime.utcnow()
    db.flush()
    return row

def change_qty(db, product_id, location_id, delta, lot=''):
    if delta < 0:
        take_stock(db, product_id, location_id, -delta)
    elif delta > 0:
        add_stock(db, product_id, location_id, delta, lot)
