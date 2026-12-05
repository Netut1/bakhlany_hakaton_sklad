import csv
import os
from app.database import session_local, engine
from app.models import (
    Base, Role, RolePermission, User, Product, Location, Inventory
)
from app.security import hash_password
from app.config import settings

# роли и их права
roles_data = {
    "admin": [
        "admin.users", "admin.requests", "admin.databases", "admin.upload",
        "warehouse.read",
    ],
    "operator": [
        "warehouse.read", "tasks.create", "tasks.read", "inventory.read",
        "map.read", "journal.read",
    ],
    "storekeeper": [
        "tasks.read", "tasks.execute", "inventory.read", "scan.use", "voice.use",
        "journal.read",
    ],
}

def seed_roles_and_users(db):
    for code, perms in roles_data.items():
        role = db.query(Role).filter_by(code=code).first()
        if not role:
            role = Role(code=code, name=code)
            db.add(role)
            db.flush()
        existing = {p.permission for p in role.permissions}
        for p in perms:
            if p not in existing:
                db.add(RolePermission(role_id=role.id, permission=p))
    db.flush()

    # демо-пользователи по одному на роль
    demo_users = [
        ("admin", "admin123", "Администратор", "admin"),
        ("operator", "operator123", "Оператор склада", "operator"),
        ("storekeeper", "store123", "Кладовщик", "storekeeper"),
    ]
    for login, pwd, name, role_code in demo_users:
        if not db.query(User).filter_by(login=login).first():
            role = db.query(Role).filter_by(code=role_code).first()
            db.add(User(
                login=login,
                password_hash=hash_password(pwd),
                full_name=name,
                role_id=role.id,
            ))
    db.commit()

def seed_warehouse(db):
    # грузим products.csv
    products_path = os.path.join(settings.data_dir, "products.csv")
    if os.path.exists(products_path):
        with open(products_path, encoding="utf-8-sig") as f:
            for row in csv.DictReader(f):
                if not db.get(Product, row["product_id"]):
                    db.add(Product(
                        product_id=row["product_id"],
                        sku=row["sku"],
                        product_name=row["product_name"],
                        category=row["category"],
                        unit=row["unit"],
                        barcode=row["barcode"],
                        barcode_type=row["barcode_type"].lower(),
                        barcode_scope=row["barcode_scope"].lower(),
                        description=row["description"],
                    ))
    # locations.csv
    loc_path = os.path.join(settings.data_dir, "locations.csv")
    if os.path.exists(loc_path):
        with open(loc_path, encoding="utf-8-sig") as f:
            for row in csv.DictReader(f):
                if not db.get(Location, row["location_id"]):
                    db.add(Location(
                        location_id=row["location_id"],
                        zone=row["zone"],
                        aisle=int(row["aisle"]),
                        rack=int(row["rack"]),
                        level=int(row["level"]),
                        capacity_units=int(row["capacity_units"]),
                        location_type=row["location_type"].lower(),
                        initial_status=row["initial_status"].lower(),
                    ))
    # inventory_initial.csv
    inv_path = os.path.join(settings.data_dir, "inventory_initial.csv")
    if os.path.exists(inv_path):
        with open(inv_path, encoding="utf-8-sig") as f:
            for row in csv.DictReader(f):
                exists = db.query(Inventory).filter_by(
                    product_id=row["product_id"],
                    location_id=row["location_id"],
                    lot=row["lot"],
                ).first()
                if not exists:
                    db.add(Inventory(
                        product_id=row["product_id"],
                        location_id=row["location_id"],
                        quantity=int(row["quantity"]),
                        lot=row["lot"],
                    ))
    db.commit()

if __name__ == "__main__":
    Base.metadata.create_all(engine)
    db = session_local()
    try:
        seed_roles_and_users(db)
        seed_warehouse(db)
        print("seed готов")
    finally:
        db.close()