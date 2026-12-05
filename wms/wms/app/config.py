from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    # по умолчанию sqlite — чтобы запускалось у всех без настройки
    # для postgres задайте database_url в .env
    database_url: str = "sqlite:///./wms.db"
    secret_key: str = "dev_key"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 8
    data_dir: str = "data"

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8-sig"

settings = Settings()