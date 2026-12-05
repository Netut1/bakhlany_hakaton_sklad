import uuid
from datetime import datetime
from sqlalchemy import (
    String, Integer, ForeignKey, DateTime, UniqueConstraint, Boolean, Text
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

class Base(DeclarativeBase):
    pass

# ---------- пользователи и доступ ----------

class Role(Base):
    __tablename__ = "roles"
    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(32), unique=True)  # admin, operator, storekeeper
    name: Mapped[str] = mapped_column(String(64))

    users: Mapped[list["User"]] = relationship(back_populates="role")
    permissions: Mapped[list["RolePermission"]] = relationship(back_populates="role")

class User(Base):
    __tablename__ = "users"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    login: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    full_name: Mapped[str] = mapped_column(String(128))
    role_id: Mapped[int] = mapped_column(ForeignKey("roles.id"))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    theme: Mapped[str] = mapped_column(String(16), default="light")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    role: Mapped[Role] = relationship(back_populates="users")

class RolePermission(Base):
    __tablename__ = "role_permissions"
    __table_args__ = (UniqueConstraint("role_id", "permission"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    role_id: Mapped[int] = mapped_column(ForeignKey("roles.id"))
    permission: Mapped[str] = mapped_column(String(64))  # tasks.create, admin.users и т.п.

    role: Mapped[Role] = relationship(back_populates="permissions")

# ---------- склад (общие таблицы с другими модулями) ----------

class Product(Base):
    __tablename__ = "products"
    product_id: Mapped[str] = mapped_column(String(16), primary_key=True)
    sku: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    product_name: Mapped[str] = mapped_column(String(128))
    category: Mapped[str] = mapped_column(String(64))
    unit: Mapped[str] = mapped_column(String(16))
    barcode: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    barcode_type: Mapped[str] = mapped_column(String(16), default="ean-13")
    barcode_scope: Mapped[str] = mapped_column(String(32), default="internal_test_only")
    description: Mapped[str] = mapped_column(Text, default="")

class Location(Base):
    __tablename__ = "locations"
    location_id: Mapped[str] = mapped_column(String(16), primary_key=True)
    zone: Mapped[str] = mapped_column(String(8))
    aisle: Mapped[int]
    rack: Mapped[int]
    level: Mapped[int]
    capacity_units: Mapped[int] = mapped_column(default=100)
    location_type: Mapped[str] = mapped_column(String(16))
    initial_status: Mapped[str] = mapped_column(String(16), default="available")

class Inventory(Base):
    __tablename__ = "inventory"
    __table_args__ = (UniqueConstraint("product_id", "location_id", "lot"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    product_id: Mapped[str] = mapped_column(ForeignKey("products.product_id"))
    location_id: Mapped[str] = mapped_column(ForeignKey("locations.location_id"))
    quantity: Mapped[int] = mapped_column(default=0)
    lot: Mapped[str] = mapped_column(String(32), default="")
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )

class Task(Base):
    __tablename__ = "tasks"
    task_id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    task_type: Mapped[str] = mapped_column(String(16))  # place / move / pick
    product_id: Mapped[str] = mapped_column(ForeignKey("products.product_id"))
    source_location_id: Mapped[str | None] = mapped_column(
        ForeignKey("locations.location_id"), nullable=True
    )
    target_location_id: Mapped[str | None] = mapped_column(
        ForeignKey("locations.location_id"), nullable=True
    )
    planned_quantity: Mapped[int]
    status: Mapped[str] = mapped_column(String(16), default="pending")
    assigned_to: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

class Operation(Base):
    # журнал операций, idempotency_key защищает от повторного применения
    __tablename__ = "operations"
    operation_id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    task_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("tasks.task_id"))
    operation_type: Mapped[str] = mapped_column(String(16))
    product_id: Mapped[str] = mapped_column(ForeignKey("products.product_id"))
    source_location_id: Mapped[str | None] = mapped_column(
        ForeignKey("locations.location_id"), nullable=True
    )
    target_location_id: Mapped[str | None] = mapped_column(
        ForeignKey("locations.location_id"), nullable=True
    )
    planned_quantity: Mapped[int]
    actual_quantity: Mapped[int]
    operator_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"))
    confirmed_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    idempotency_key: Mapped[str] = mapped_column(String(64), unique=True)
    result: Mapped[str] = mapped_column(String(32))  # ok / rejected

# ---------- администрирование ----------

class UserRequest(Base):
    # мини-чат: запросы пользователей на изменение конфигураций
    __tablename__ = "user_requests"
    request_id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    author_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"))
    subject: Mapped[str] = mapped_column(String(128))
    body: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(16), default="open")  # open / approved / rejected
    admin_comment: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

class DatabaseConfig(Base):
    # список баз/конфигураций для раздела "база данных" в админке
    __tablename__ = "database_configs"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(64), unique=True)
    description: Mapped[str] = mapped_column(Text, default="")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)