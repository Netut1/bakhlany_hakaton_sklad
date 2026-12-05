from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import DatabaseConfig
from app.schemas import DbConfigOut
from app.deps import require_permission

router = APIRouter(prefix="/admin/databases", tags=["admin-databases"])

@router.get("", response_model=list[DbConfigOut])
def list_databases(
    db: Session = Depends(get_db),
    _=Depends(require_permission("admin.databases")),
):
    # список баз для левой панели админа
    return db.query(DatabaseConfig).order_by(DatabaseConfig.id).all()