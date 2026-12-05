from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    database_url: str = 'sqlite:///./wms.db'
    secret_key: str = 'change-this-development-secret-key'
    algorithm: str = 'HS256'
    access_token_expire_minutes: int = 480
    data_dir: str = 'data'
    model_config = SettingsConfigDict(env_file='.env', env_file_encoding='utf-8-sig', extra='ignore')

settings = Settings()
