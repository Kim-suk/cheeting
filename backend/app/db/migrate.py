"""Explicit PostgreSQL bootstrap and legacy schema upgrades. Never run on API startup."""

import argparse

from sqlalchemy import Connection

from app.db.database import Base
from app.db.schema import schema_columns, validate_schema


def migrate(connection: Connection) -> None:
    if connection.dialect.name != "postgresql":
        raise RuntimeError("This migration requires PostgreSQL")

    # Fail quickly rather than queueing a write lock behind active readers.
    connection.exec_driver_sql("SET LOCAL lock_timeout = '5s'")
    Base.metadata.create_all(connection, checkfirst=True)
    columns = schema_columns(connection)
    users = columns["users"]
    messages = columns["messages"]
    if "password_hash" not in users:
        connection.exec_driver_sql("ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255)")
    if "is_active" not in users:
        connection.exec_driver_sql("ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE")
    if "email" in users and not users["email"]["nullable"]:
        connection.exec_driver_sql("ALTER TABLE users ALTER COLUMN email DROP NOT NULL")
    if "file_url" not in messages:
        connection.exec_driver_sql("ALTER TABLE messages ADD COLUMN IF NOT EXISTS file_url VARCHAR(500)")
    if "file_name" not in messages:
        connection.exec_driver_sql("ALTER TABLE messages ADD COLUMN IF NOT EXISTS file_name VARCHAR(255)")
    message_type = messages.get("message_type", {}).get("type")
    if getattr(message_type, "name", None) == "messagetype" and "FILE" not in message_type.enums:
        connection.exec_driver_sql("ALTER TYPE messagetype ADD VALUE IF NOT EXISTS 'FILE'")
    validate_schema(connection)


def main() -> None:
    from app.db.session import engine

    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--check", action="store_true", help="Inspect the schema without changing it")
    mode.add_argument("--apply", action="store_true", help="Apply reviewed changes in one transaction")
    args = parser.parse_args()
    with engine.begin() as connection:
        if args.apply:
            migrate(connection)
        else:
            connection.exec_driver_sql("SET TRANSACTION READ ONLY")
            validate_schema(connection)
    print("Database schema check passed.")


if __name__ == "__main__":
    main()
