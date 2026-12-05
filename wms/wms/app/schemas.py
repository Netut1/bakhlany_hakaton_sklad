import uuid
from datetime import datetime
from pydantic import BaseModel, Field

# ---------- авторизация ----------

class LoginIn(BaseModel):
    login: str
    password: str

class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    full_name: str

class ThemeIn(BaseModel):
    theme: str = Field(pattern="^(light|dark)$")

class PasswordChangeIn(BaseModel):
    old_password: str
    new_password: str = Field(min_length=6)

# ---------- пользователи (админ) ----------

class UserOut(BaseModel):
    id: uuid.UUID
    login: str
    full_name: str
    role: str
    is_active: bool
    class Config:
        from_attributes = True

class UserCreateIn(BaseModel):
    login: str
    password: str = Field(min_length=6)
    full_name: str
    role_code: str  # admin / operator / storekeeper

class UserUpdateIn(BaseModel):
    full_name: str | None = None
    role_code: str | None = None
    is_active: bool | None = None

# ---------- запросы пользователей ----------

class RequestCreateIn(BaseModel):
    subject: str
    body: str

class RequestOut(BaseModel):
    request_id: uuid.UUID
    subject: str
    body: str
    status: str
    admin_comment: str
    created_at: datetime
    class Config:
        from_attributes = True

class RequestResolveIn(BaseModel):
    status: str = Field(pattern="^(approved|rejected)$")
    admin_comment: str = ""

# ---------- базы данных (админ) ----------

class DbConfigOut(BaseModel):
    id: int
    name: str
    description: str
    is_active: bool
    class Config:
        from_attributes = True