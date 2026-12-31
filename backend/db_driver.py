"""One transaction per operation. Only an absent DATABASE_URL selects SQLite."""
import os
import re
import sqlite3
from contextlib import closing, contextmanager
from datetime import date, datetime
from decimal import Decimal
from functools import lru_cache


class DatabaseUnavailable(RuntimeError):
    """Safe to return to the client. Driver messages may contain private data."""


def using_postgres():
    return "DATABASE_URL" in os.environ


def _api_value(value):
    # Match the SQLite response types expected by the dashboard and PDF generator.
    if isinstance(value, datetime):
        return value.isoformat(sep=" ")
    if isinstance(value, date):
        return value.isoformat()
    if isinstance(value, Decimal):
        return float(value)
    return value


def _dict_row(cursor):
    names = [col.name for col in cursor.description or ()]
    return lambda values: {key: _api_value(v) for key, v in zip(names, values)}


@lru_cache(maxsize=1)
def _pool():
    from psycopg.conninfo import conninfo_to_dict
    from psycopg_pool import ConnectionPool

    url = os.environ["DATABASE_URL"].strip()
    try:
        if not url.startswith(("postgres://", "postgresql://")):
            raise ValueError()
        config = conninfo_to_dict(url)
        host = config.get("host", "")
        if not host or not config.get("dbname"):
            raise ValueError()
    except Exception:
        raise DatabaseUnavailable("Invalid DATABASE_URL. Check the PostgreSQL connection settings.") from None

    if host.endswith(".neon.tech"):
        # The bundled libpq can have a different CA search path from the host.
        import certifi
        config.update(sslmode="verify-full", sslrootcert=certifi.where())
    elif host not in ("localhost", "127.0.0.1", "::1") and not host.startswith("/"):
        if config.get("sslmode") not in ("verify-ca", "verify-full"):
            config["sslmode"] = "require"
    return ConnectionPool(
        kwargs={**config, "row_factory": _dict_row, "prepare_threshold": None, "connect_timeout": 10},
        min_size=0, max_size=6, max_idle=45, timeout=15, open=True,
        check=ConnectionPool.check_connection,
    )


class _Postgres:
    """Adapt placeholders in the application's fixed SQL. Values stay driver-bound."""
    def __init__(self, conn):
        self.conn = conn

    def execute(self, sql, params=None):
        if isinstance(params, dict):
            sql = re.sub(r":([a-z_]+)", r"%(\1)s", sql)
        elif params is not None:
            sql = sql.replace("?", "%s")
        return self.conn.execute(sql, params)

    def executemany(self, sql, rows):
        with self.conn.cursor() as cur:
            cur.executemany(sql.replace("?", "%s"), rows)


@contextmanager
def transaction(sqlite_path):
    if not using_postgres():
        with closing(sqlite3.connect(sqlite_path)) as conn, conn:
            conn.row_factory = sqlite3.Row
            yield conn
        return

    import psycopg
    try:
        with _pool().connection() as conn:
            # Both settings expire at commit, including on a pooled Neon endpoint.
            conn.execute("SELECT set_config('search_path', 'jointsense', true), "
                         "set_config('TimeZone', 'UTC', true)")
            yield _Postgres(conn)
    except psycopg.Error as exc:
        raise DatabaseUnavailable(
            f"PostgreSQL operation failed ({type(exc).__name__}). Check connectivity and schema."
        ) from None
