from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User, Role
from app.security import decode_token

bearer = HTTPBearer(auto_error=False)

def get_current_user(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> User:
    if creds is None:
        raise HTTPException(status_code=401, detail="требуется авторизация")
    data = decode_token(creds.credentials)
    if data is None:
        raise HTTPException(status_code=401, detail="неверный токен")
    user = db.get(User, data.get("sub"))
    if user is None or not user.is_active:
        raise HTTPException(status_code=401, detail="пользователь не найден или отключён")
    return user

def require_permission(permission: str):
    # фабрика зависимостей: проверяет, что у роли есть нужное право
    def checker(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> User:
        role = db.get(Role, user.role_id)
        if role is None:
            raise HTTPException(status_code=403, detail="роль не найдена")
        has = any(p.permission == permission for p in role.permissions)
        if not has:
            raise HTTPException(status_code=403, detail=f"нет права: {permission}")
        return user
    return checker