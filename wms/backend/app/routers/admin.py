from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import text, inspect
from app.database import get_db, engine
from app.models import DatabaseConfig, Operation
from app.schemas import DbConfigOut
from app.deps import require_permission

router = APIRouter(tags=['admin'])

@router.get('/admin/databases', response_model=list[DbConfigOut])
def list_databases(db: Session = Depends(get_db), _=Depends(require_permission('admin.databases'))):
    return db.query(DatabaseConfig).order_by(DatabaseConfig.id).all()

@router.post('/admin/databases', response_model=DbConfigOut)
def create_database_config(payload: dict, db: Session = Depends(get_db), _=Depends(require_permission('admin.databases'))):
    name = str(payload.get('name', '')).strip()
    if not name: raise HTTPException(400, 'Укажите название конфигурации')
    if db.query(DatabaseConfig).filter_by(name=name).first(): raise HTTPException(400, 'Такая конфигурация уже существует')
    row = DatabaseConfig(name=name, description=payload.get('description', ''), is_active=bool(payload.get('isActive', True)))
    db.add(row); db.commit(); db.refresh(row); return row

@router.patch('/admin/databases/{config_id}', response_model=DbConfigOut)
def update_database_config(config_id: int, payload: dict, db: Session = Depends(get_db), _=Depends(require_permission('admin.databases'))):
    row = db.get(DatabaseConfig, config_id)
    if not row: raise HTTPException(404, 'Конфигурация не найдена')
    if 'name' in payload: row.name = str(payload['name']).strip()
    if 'description' in payload: row.description = payload['description']
    if 'isActive' in payload: row.is_active = bool(payload['isActive'])
    db.commit(); db.refresh(row); return row

@router.delete('/admin/databases/{config_id}')
def delete_database_config(config_id: int, db: Session = Depends(get_db), _=Depends(require_permission('admin.databases'))):
    row = db.get(DatabaseConfig, config_id)
    if not row: raise HTTPException(404, 'Конфигурация не найдена')
    db.delete(row); db.commit(); return {'ok': True}

@router.get('/admin/database/info')
def database_info(db: Session = Depends(get_db), _=Depends(require_permission('admin.databases'))):
    inspector = inspect(engine)
    return {'engine': engine.dialect.name, 'database': str(engine.url.database or 'memory'),
            'tables': inspector.get_table_names(), 'status': 'connected'}

@router.post('/admin/database/query')
def readonly_query(payload: dict, db: Session = Depends(get_db), _=Depends(require_permission('admin.databases'))):
    query = str(payload.get('query', '')).strip()
    normalized = query.lstrip().lower()
    if not (normalized.startswith('select ') or normalized.startswith('select\n') or normalized.startswith('pragma table_info')):
        raise HTTPException(400, 'Разрешены только SELECT и PRAGMA table_info')
    if ';' in query.rstrip(';'):
        raise HTTPException(400, 'Разрешён только один SQL-запрос')
    try:
        result = db.execute(text(query))
        rows = [dict(row._mapping) for row in result.fetchall()]
        # Convert datetime and other non-JSON values to strings.
        for row in rows:
            for key, value in row.items():
                if hasattr(value, 'isoformat'): row[key] = value.isoformat()
        return {'ok': True, 'data': rows, 'count': len(rows)}
    except Exception as exc:
        db.rollback(); return {'ok': False, 'error': f'Ошибка SQL-запроса: {exc}'}

@router.get('/admin/operations')
def operations(db: Session = Depends(get_db), _=Depends(require_permission('admin.databases'))):
    rows = db.query(Operation).order_by(Operation.time.desc()).limit(500).all()
    return [{'id': x.id, 'time': x.time.isoformat(), 'taskId': x.task_id, 'type': x.type,
             'productId': x.product_id, 'source': x.source, 'target': x.target,
             'qty': x.qty, 'status': x.status, 'message': x.message, 'operator': x.operator, 'operatorId': x.operator_id} for x in rows]
