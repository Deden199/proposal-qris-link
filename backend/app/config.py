"""
Configuration Management - Environment-based settings
Investor Note: Centralized config ensures easy deployment across environments
"""
import os
from typing import List, Optional
from pydantic_settings import BaseSettings
from functools import lru_cache

class Settings(BaseSettings):
    # Database
    MONGO_URL: str = "mongodb://localhost:27017"
    DB_NAME: str = "qris_saas"
    
    # Security
    JWT_SECRET: str = "your-super-secret-key-change-in-production"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 60 * 24  # 24 hours
    ENCRYPTION_KEY: str = "your-32-byte-encryption-key-here"  # For API keys
    
    # CORS
    CORS_ORIGINS: str = "*"
    
    # Queue Settings
    REDIS_URL: str = "redis://localhost:6379"
    BOT_QUEUE_NAME: str = "bot_jobs"
    
    # Bot Settings
    BOT_MAX_CONCURRENCY: int = 5
    BOT_RETRY_ATTEMPTS: int = 6
    BOT_RETRY_DELAY_MS: int = 3000
    BOT_SESSION_PATH: str = "./bot_sessions"
    
    # Launcx Defaults
    LAUNCX_BASE_URL: str = "https://live.launcx.com/api/v1"
    
    # Rate Limiting
    RATE_LIMIT_PER_MINUTE: int = 100
    
    class Config:
        env_file = ".env"
        extra = "allow"

@lru_cache()
def get_settings() -> Settings:
    return Settings()

settings = get_settings()
