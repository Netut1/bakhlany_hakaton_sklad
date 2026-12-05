from fastapi import APIRouter, Depends
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from app.database import get_db
from app.deps import require_permission
from app.routers.warehouse import _location
from app.services import warehouse_admin as wa
from app.services.rules import RuleError
from app.services.stock_queries import zones_summary
from app.services.sync import hub

router = APIRouter(prefix='/warehouse', tags=['warehouse-structure'])


def _ok(data): return {'ok': True, 'data': data}
def _fail(message): return {'ok': False, 'error': message}


async def _run(db: Session, action):
    """Выполняет действие; бизнес-ошибка — HTTP 200 и {ok: false}, успех — рассылка «данные изменились»."""
    try:
        result = action()
    except RuleError as exc:
        db.rollback()
        return _fail(str(exc))
    except IntegrityError:
        db.rollback()
        return _fail('Конфликт данных: объект уже изменён, обновите страницу')
    await hub.publish()
    return _ok(result)


@router.get('/zones')
def zones(db: Session = Depends(get_db), _=Depends(require_permission('warehouse.read'))):
    return _ok(zones_summary(db))


@router.post('/cells')
async def create_cell(payload: dict, db: Session = Depends(get_db), _=Depends(require_permission('warehouse.manage'))):
    return await _run(db, lambda: _location(wa.create_cell(db, payload)))


@router.post('/cells/batch')
async def create_cells(payload: dict, db: Session = Depends(get_db), _=Depends(require_permission('warehouse.manage'))):
    return await _run(db, lambda: wa.create_cells(db, payload))


@router.patch('/cells/{cell_id}')
async def update_cell(cell_id: str, payload: dict, db: Session = Depends(get_db), _=Depends(require_permission('warehouse.manage'))):
    return await _run(db, lambda: _location(wa.update_cell(db, cell_id, payload)))


@router.delete('/cells/{cell_id}')
async def delete_cell(cell_id: str, db: Session = Depends(get_db), _=Depends(require_permission('warehouse.manage'))):
    return await _run(db, lambda: wa.delete_cell(db, cell_id))
