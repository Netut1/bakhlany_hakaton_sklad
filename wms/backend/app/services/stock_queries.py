"""Остатки: чтение по ячейке и по товару с резервом под активные задания.

Остатки здесь ТОЛЬКО читаются: пишут их исключительно подтверждённые операции (services/tasks.py).
Поля ответа совпадают с типами CellStock / ProductStock фронтенда (src/features/ports.ts).
"""
from app.models import Location, Product, Stock, Task
from app.services.rules import ACTIVE_TASK_STATUSES, RuleError


def _pct(part: int, whole: int) -> int:
    return min(100, round(part / whole * 100)) if whole > 0 else 0


def _active_tasks(db):
    return db.query(Task).filter(Task.status.in_(ACTIVE_TASK_STATUSES))


def cell_stock(db, location_id: str) -> dict:
    loc = db.get(Location, location_id)
    if not loc:
        raise RuleError('Ячейка не найдена')
    reserved: dict[str, int] = {}
    incoming = 0
    for t in _active_tasks(db).filter((Task.source == location_id) | (Task.target == location_id)).all():
        if t.source == location_id:
            reserved[t.product_id] = reserved.get(t.product_id, 0) + t.qty
        if t.target == location_id:
            incoming += t.qty
    items: dict[str, dict] = {}
    rows = (db.query(Stock, Product).join(Product, Product.id == Stock.product_id)
            .filter(Stock.location_id == location_id, Stock.qty > 0).order_by(Stock.id).all())
    for s, p in rows:
        it = items.setdefault(p.id, {'productId': p.id, 'sku': p.sku, 'name': p.name, 'unit': p.unit, 'qty': 0, 'lots': []})
        it['qty'] += s.qty
        if s.lot and s.lot not in it['lots']:
            it['lots'].append(s.lot)
    out = []
    for it in sorted(items.values(), key=lambda x: x['name']):
        res = min(it['qty'], reserved.get(it['productId'], 0))
        out.append({**it, 'reserved': res, 'available': it['qty'] - res})
    used = sum(i['qty'] for i in out)
    return {'locationId': loc.id, 'zone': loc.zone, 'capacity': loc.capacity, 'used': used, 'free': max(0, loc.capacity - used),
            'fillPct': _pct(used, loc.capacity), 'incoming': incoming, 'items': out}


def product_stock(db, product_id: str) -> dict:
    if not db.get(Product, product_id):
        raise RuleError('Товар не найден')
    reserved: dict[str, int] = {}
    for t in _active_tasks(db).filter(Task.product_id == product_id, Task.source.is_not(None)).all():
        reserved[t.source] = reserved.get(t.source, 0) + t.qty
    cells: dict[str, dict] = {}
    rows = (db.query(Stock, Location).join(Location, Location.id == Stock.location_id)
            .filter(Stock.product_id == product_id, Stock.qty > 0)
            .order_by(Location.zone, Location.aisle, Location.rack, Location.level).all())
    for s, l in rows:
        c = cells.setdefault(l.id, {'locationId': l.id, 'qty': 0, 'lots': []})
        c['qty'] += s.qty
        if s.lot and s.lot not in c['lots']:
            c['lots'].append(s.lot)
    out = []
    for c in cells.values():
        res = min(c['qty'], reserved.get(c['locationId'], 0))
        out.append({**c, 'reserved': res, 'available': c['qty'] - res})
    return {'productId': product_id, 'total': sum(c['qty'] for c in out), 'reserved': sum(c['reserved'] for c in out),
            'available': sum(c['available'] for c in out), 'cells': out}


def zones_summary(db) -> list[dict]:
    used: dict[str, int] = {}
    for loc_id, qty in db.query(Stock.location_id, Stock.qty).filter(Stock.qty > 0).all():
        used[loc_id] = used.get(loc_id, 0) + qty
    zones: dict[str, dict] = {}
    for l in db.query(Location).order_by(Location.zone, Location.aisle, Location.rack).all():
        z = zones.setdefault(l.zone, {'zone': l.zone, 'cells': 0, 'aisles': [], 'capacity': 0, 'used': 0, 'occupied': 0})
        u = used.get(l.id, 0)
        z['cells'] += 1
        z['capacity'] += l.capacity
        z['used'] += u
        z['occupied'] += 1 if u > 0 else 0
        if l.aisle not in z['aisles']:
            z['aisles'].append(l.aisle)
    return [{**z, 'fillPct': _pct(z['used'], z['capacity'])} for z in zones.values()]
