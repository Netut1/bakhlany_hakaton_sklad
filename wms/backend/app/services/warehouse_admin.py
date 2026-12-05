"""Управление складом: создание, изменение и удаление ячеек. Каждая операция — одна транзакция + bump версии."""
from sqlalchemy import func
from app.models import Location, Stock, Task, Operation
from app.services.catalog import location_used
from app.services.rules import RuleError, plan_batch, validate_cell, validate_cell_patch
from app.services.sync import bump_version


def create_cell(db, data: dict) -> Location:
    v = validate_cell(data)
    if db.get(Location, v['id']):
        raise RuleError(f"Ячейка {v['id']} уже существует")
    loc = Location(id=v['id'], zone=v['zone'], aisle=v['aisle'], rack=v['rack'], level=v['level'],
                   capacity=v['capacity'], type=v['type'], initial_status='EMPTY')
    db.add(loc)
    bump_version(db)
    db.commit()
    db.refresh(loc)
    return loc


def create_cells(db, data: dict) -> dict:
    """Ряд ячеек одной транзакцией; уже существующие пропускаются и не перезаписываются."""
    plan = plan_batch(data, [i for (i,) in db.query(Location.id).all()])
    for rack, cid in zip(plan['create_racks'], plan['create']):
        db.add(Location(id=cid, zone=plan['zone'], aisle=plan['aisle'], rack=rack, level=plan['level'],
                        capacity=plan['capacity'], type=plan['type'], initial_status='EMPTY'))
    if plan['create']:
        bump_version(db)
    db.commit()
    return {'created': plan['create'], 'skipped': plan['skipped']}


def update_cell(db, cell_id: str, data: dict) -> Location:
    loc = db.get(Location, cell_id)
    if not loc:
        raise RuleError('Ячейка не найдена')
    patch = validate_cell_patch(data, location_used(db, cell_id))
    for key, value in patch.items():
        setattr(loc, key, value)
    bump_version(db)
    db.commit()
    db.refresh(loc)
    return loc


def cell_delete_blockers(db, cell_id: str) -> list[str]:
    out = []
    qty = db.query(func.coalesce(func.sum(Stock.qty), 0)).filter(Stock.location_id == cell_id).scalar()
    if qty > 0:
        out.append(f'В ячейке есть товар: {qty} шт.')
    tasks = db.query(Task).filter((Task.source == cell_id) | (Task.target == cell_id)).count()
    if tasks:
        out.append(f'Ячейка указана в заданиях: {tasks}')
    ops = db.query(Operation).filter((Operation.source == cell_id) | (Operation.target == cell_id)).count()
    if ops:
        out.append(f'Ячейка есть в журнале операций: {ops}')
    return out


def delete_cell(db, cell_id: str) -> None:
    loc = db.get(Location, cell_id)
    if not loc:
        raise RuleError('Ячейка не найдена')
    why = cell_delete_blockers(db, cell_id)
    if why:
        raise RuleError(f'Нельзя удалить {cell_id}. ' + '. '.join(why))
    # строки Stock с нулём не хранятся, но на всякий случай чистим, чтобы не нарушить внешний ключ
    db.query(Stock).filter(Stock.location_id == cell_id).delete()
    db.delete(loc)
    bump_version(db)
    db.commit()
