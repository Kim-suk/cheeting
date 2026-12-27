"""Read-only startup checks. Keep schema changes in app.db.migrate."""

from sqlalchemy import Connection, Enum, inspect

from app import models  # noqa: F401  Register all mapped tables.
from app.db.database import Base


def schema_columns(connection: Connection) -> dict:
    columns = inspect(connection).get_multi_columns(filter_names=list(Base.metadata.tables))
    return {
        name: {column["name"]: column for column in table_columns}
        for (_, name), table_columns in columns.items()
    }


def validate_schema(connection: Connection) -> None:
    actual = schema_columns(connection)
    issues = []
    for name, table in Base.metadata.tables.items():
        if name not in actual:
            issues.append(f"missing table {name}")
            continue
        for column in table.columns:
            found = actual[name].get(column.name)
            label = f"{name}.{column.name}"
            if found is None:
                issues.append(f"missing column {label}")
                continue
            if column.nullable != found["nullable"]:
                issues.append(f"{label} must be {'nullable' if column.nullable else 'NOT NULL'}")
            if connection.dialect.name == "postgresql" and isinstance(column.type, Enum):
                missing = set(column.type.enums) - set(getattr(found["type"], "enums", ()))
                if missing:
                    issues.append(f"{label} missing enum labels {', '.join(sorted(missing))}")

    if issues:
        raise RuntimeError(
            "Database schema check failed: " + "; ".join(issues)
            + ". Review migrations before starting the API (python -m app.db.migrate --check)."
        )
