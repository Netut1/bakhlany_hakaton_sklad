from datetime import datetime
from sqlalchemy import func
from app.models import Task, Product, Location, Stock, Operation
from app.services.inventory import get_qty, take_stock, add_stock
from app.services.catalog import location_used
from app.services.sync import bump_version

class BusinessError(Exception):
    pass

def _task_type(value):
    aliases = {'размещение':'putaway', 'перемещение':'move', 'отбор':'pick', 'put-away':'putaway'}
    return aliases.get(str(value).lower(), str(value).lower())

def create_task(db, data, operator=''):
    product_id = data.get('productId') or data.get('product_id')
    source = data.get('source') or data.get('sourceLocationId') or data.get('source_location_id')
    target = data.get('target') or data.get('targetLocationId') or data.get('target_location_id')
    qty = data.get('qty', data.get('quantity'))
    kind = _task_type(data.get('type') or data.get('taskType') or 'move')
    if isinstance(qty, bool) or (isinstance(qty, float) and not qty.is_integer()):
        raise BusinessError('Количество должно быть целым числом')
    try: qty = int(qty)
    except (TypeError, ValueError): raise BusinessError('Количество должно быть целым числом')
    if qty <= 0: raise BusinessError('Количество должно быть больше нуля')
    if kind not in ('putaway', 'move', 'pick'): raise BusinessError('Неизвестный тип задания')
    if not db.get(Product, product_id): raise BusinessError('Товар не найден')
    if source and not db.get(Location, source): raise BusinessError('Ячейка-источник не найдена')
    if target and not db.get(Location, target): raise BusinessError('Ячейка назначения не найдена')
    if source and target and source == target: raise BusinessError('Источник и назначение не могут совпадать')
    if kind in ('move', 'pick') and not source: raise BusinessError('Для этого задания нужна ячейка-источник')
    if kind in ('move', 'putaway') and not target: raise BusinessError('Не указана ячейка назначения')
    if source:
        available = get_qty(db, product_id, source)
        if available < qty: raise BusinessError(f'Недостаточно остатка в {source}: есть {available} шт., требуется {qty} шт.')
    task = Task(type=kind, product_id=product_id, source=source, target=target, qty=qty,
                status='waiting', title=f'{kind}: {product_id}', assigned_to=operator or data.get('operator') or '')
    db.add(task); db.flush(); bump_version(db); db.commit(); db.refresh(task)
    return task

def start_task(db, task_id):
    task = db.get(Task, task_id)
    if not task: raise BusinessError('Задание не найдено')
    if task.status == 'done': return task, True
    if task.status in ('waiting', 'planned'):
        task.status = 'in_progress'; bump_version(db); db.commit(); db.refresh(task)
    return task, False

def confirm_task(db, task_id, qty, code, operator='', operator_id=None):
    task = db.query(Task).filter(Task.id == task_id).with_for_update().first()
    if not task: raise BusinessError('Задание не найдено')
    key = f'task-{task.id}'
    if task.status == 'done':
        return task, True
    if task.status not in ('waiting', 'planned', 'in_progress'):
        raise BusinessError('Задание нельзя подтвердить в текущем статусе')
    try: actual = int(qty)
    except (TypeError, ValueError): actual = 0
    if isinstance(qty, bool) or (isinstance(qty, float) and not qty.is_integer()): return _reject(db, task, operator, 'Количество должно быть целым числом', operator_id)
    if actual <= 0: return _reject(db, task, operator, 'Количество должно быть больше нуля', operator_id)
    product = db.get(Product, task.product_id)
    code = (code or '').strip()
    # SKU, product id or the canonical barcode must identify the expected product.
    if code not in (product.sku, product.id, product.barcode):
        return _reject(db, task, operator, 'Отсканирован не тот товар', operator_id)
    if actual > task.qty:
        return _reject(db, task, operator, f'Фактическое количество {actual} превышает заданное {task.qty}', operator_id)
    if task.source:
        available = get_qty(db, task.product_id, task.source)
        if available < actual:
            return _reject(db, task, operator, f'Недостаточно остатка в {task.source}: есть {available} шт., требуется {actual} шт.', operator_id)
    if task.target:
        loc = db.get(Location, task.target)
        used = location_used(db, task.target)
        if used + actual > loc.capacity:
            return _reject(db, task, operator, f'Недостаточно вместимости в {task.target}: свободно {max(0, loc.capacity-used)} шт.', operator_id)
    # One DB transaction: deduct source, add target, complete task and journal.
    lots = take_stock(db, task.product_id, task.source, actual) if task.source else [('', actual)]
    if task.target:
        for lot, amount in lots:
            add_stock(db, task.product_id, task.target, amount, lot)
    task.status = 'done'; task.actual_qty = actual; task.done_at = datetime.utcnow()
    db.add(Operation(task_id=task.id, type=task.type, product_id=task.product_id,
                     source=task.source, target=task.target, qty=actual, status='done',
                     message='Операция выполнена', operator=operator or '', operator_id=operator_id, idempotency_key=key))
    bump_version(db); db.commit(); db.refresh(task)
    return task, False

def _reject(db, task, operator, message, operator_id=None):
    db.add(Operation(task_id=task.id, type=task.type, product_id=task.product_id,
                     source=task.source, target=task.target, qty=0, status='error',
                     message=message, operator=operator or '', operator_id=operator_id, idempotency_key=None))
    bump_version(db); db.commit()
    raise BusinessError(message)
