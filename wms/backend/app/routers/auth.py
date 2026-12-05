from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User, Role
from app.schemas import LoginIn, TokenOut, ThemeIn, PasswordChangeIn
from app.security import verify_password, create_access_token, hash_password
from app.deps import get_current_user

router = APIRouter(prefix="/auth", tags=["auth"])

@router.post("/login", response_model=TokenOut)
def login(data: LoginIn, db: Session = Depends(get_db)):
    # проверяем логин и пароль, выдаём jwt с кодом роли
    user = db.query(User).filter_by(login=data.login).first()
    if not user or not user.is_active or not verify_password(data.password, user.password_hash):
        raise HTTPException(status_code=401, detail="неверный логин или пароль")
    role = db.get(Role, user.role_id)
    token = create_access_token(subject=str(user.id), role=role.code)
    return TokenOut(access_token=token, role=role.code, full_name=user.full_name, login=user.login, name=user.full_name)

@router.get("/me")
def me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    role = db.get(Role, user.role_id)
    perms = [p.permission for p in role.permissions]
    return {
        "id": str(user.id),
        "login": user.login,
        "full_name": user.full_name,
        "name": user.full_name,
        "role": role.code,
        "theme": user.theme,
        "permissions": perms,
    }

@router.put("/theme")
def set_theme(data: ThemeIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    # сохраняем тему, чтобы она держалась между сессиями
    user.theme = data.theme
    db.commit()
    return {"theme": user.theme}

@router.post("/change-password")
def change_password(
    data: PasswordChangeIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(data.old_password, user.password_hash):
        raise HTTPException(status_code=400, detail="старый пароль неверен")
    user.password_hash = hash_password(data.new_password)
    db.commit()
    return {"ok": True}