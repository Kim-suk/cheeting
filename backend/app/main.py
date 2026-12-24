from pathlib import Path

import redis
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text

from app import models  # noqa: F401
from app.api import auth, messages, notifications, rooms, upload
from app.core.config import get_settings
from app.db.database import Base
from app.db.session import engine
from app.websocket.chat_socket import router as websocket_router


settings = get_settings()
Path(settings.upload_dir).mkdir(parents=True, exist_ok=True)
app = FastAPI(title=settings.app_name)


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_frontend_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup() -> None:
    Base.metadata.create_all(bind=engine)
    with engine.begin() as connection:
        connection.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255)"))
        connection.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE"))
        connection.execute(text("ALTER TABLE users ALTER COLUMN email DROP NOT NULL"))
        connection.execute(text("ALTER TABLE messages ADD COLUMN IF NOT EXISTS file_url VARCHAR(500)"))
        connection.execute(text("ALTER TABLE messages ADD COLUMN IF NOT EXISTS file_name VARCHAR(255)"))
        connection.execute(
            text(
                """
                DO $$
                BEGIN
                    IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'messagetype') THEN
                        IF NOT EXISTS (
                            SELECT 1
                            FROM pg_enum e
                            JOIN pg_type t ON e.enumtypid = t.oid
                            WHERE t.typname = 'messagetype' AND e.enumlabel = 'file'
                        ) THEN
                            ALTER TYPE messagetype ADD VALUE 'file';
                        END IF;
                    END IF;
                END
                $$;
                """
            )
        )
    try:
        app.state.redis = redis.Redis.from_url(settings.redis_url, decode_responses=True)
        app.state.redis.ping()
    except redis.RedisError:
        app.state.redis = None


app.include_router(auth.router, prefix=settings.api_v1_prefix)
app.include_router(rooms.router, prefix=settings.api_v1_prefix)
app.include_router(messages.router, prefix=settings.api_v1_prefix)
app.include_router(upload.router, prefix=settings.api_v1_prefix)
app.include_router(notifications.router, prefix=settings.api_v1_prefix)
app.include_router(websocket_router)


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}


app.mount("/uploads", StaticFiles(directory=settings.upload_dir), name="uploads")
