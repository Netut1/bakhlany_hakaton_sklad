import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User, Role
from app.schemas import UserOut, UserCreateIn, UserUpdateIn, AdminPasswordResetIn
from app.security import hash_password
from app.deps import require_permission

router = APIRouter(prefix="/admin/users", tags=["admin-users"])

def _to_out(user: User, db: Session) -> UserOut:
    role = db.get(Role, user.role_id)
    return UserOut(
        id=user.id, login=user.login, full_name=user.full_name,
        role=role.code, is_active=user.is_active,
    )

@router.get("", response_model=list[UserOut])
def list_users(
    db: Session = Depends(get_db),
    _=Depends(require_permission("admin.users")),
):
    users = db.query(User).order_by(User.login).all()
    return [_to_out(u, db) for u in users]

@router.post("", response_model=UserOut)
def create_user(
    data: UserCreateIn,
    db: Session = Depends(get_db),
    _=Depends(require_permission("admin.users")),
):
    if db.query(User).filter_by(login=data.login).first():
        raise HTTPException(status_code=400, detail="логин занят")
    role = db.query(Role).filter_by(code=data.role_code).first()
    if not role:
        raise HTTPException(status_code=400, detail="неизвестная роль")
    user = User(
        login=data.login,
        password_hash=hash_password(data.password),
        full_name=data.full_name,
        role_id=role.id,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return _to_out(user, db)

@router.patch("/{user_id}", response_model=UserOut)
def update_user(
    user_id: str,
    data: UserUpdateIn,
    db: Session = Depends(get_db),
    _=Depends(require_permission("admin.users")),
):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="не найден")
    if data.full_name is not None:
        user.full_name = data.full_name
    if data.is_active is not None:
        user.is_active = data.is_active
    if data.role_code is not None:
        role = db.query(Role).filter_by(code=data.role_code).first()
        if not role:
            raise HTTPException(status_code=400, detail="неизвестная роль")
        user.role_id = role.id
    db.commit()
    db.refresh(user)
    return _to_out(user, db)

@router.delete("/{user_id}")
def deactivate_user(
    user_id: str,
    db: Session = Depends(get_db),
    _=Depends(require_permission("admin.users")),
):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="не найден")
    # мягкое удаление — отключаем, чтобы не терять журнал
    user.is_active = False
    db.commit()
    return {"ok": True}

@router.post("/{user_id}/reset-password")
def admin_reset_password(
    user_id: str,
    data: AdminPasswordResetIn,
    db: Session = Depends(get_db),
    _=Depends(require_permission("admin.users")),
):
    # админ задаёт новый пароль пользователю без старого
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="не найден")
    user.password_hash = hash_password(data.new_password)
    db.commit()
    return {"ok": True, "user_id": str(user.id)}