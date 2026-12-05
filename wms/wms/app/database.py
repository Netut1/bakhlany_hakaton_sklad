from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.config import settings

# для sqlite нужен check_same_thread, для postgres не нужен
connect_args = {"check_same_thread": False} if settings.database_url.startswith("sqlite") else {}
engine = create_engine(settings.database_url, pool_pre_ping=True, connect_args=connect_args)
session_local = sessionmaker(bind=engine, autoflush=False, autocommit=False)

def get_db():
    db = session_local()
    try:
        yield db
    finally:
        db.close()