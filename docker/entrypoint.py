"""Docker entry point — handles DB migrations, seeding, and starts uvicorn.

Runs in the parent/supervisor process before uvicorn spawns workers.
"""

# ruff: noqa: E402
import os
import sys
import asyncio

_SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
_PROJECT_ROOT = (
    _SCRIPT_DIR
    if os.path.isfile(os.path.join(_SCRIPT_DIR, "alembic.ini"))
    else os.path.dirname(_SCRIPT_DIR)
)

sys.path.insert(0, os.path.join(_PROJECT_ROOT, "src"))

import alembic.command
import alembic.config
import uvicorn

from app.config import settings
from seed import seed

ALEMBIC_INI = os.path.join(_PROJECT_ROOT, "alembic.ini")


def run_migrations() -> None:
    print("[entrypoint] Running database migrations...")
    cfg = alembic.config.Config(ALEMBIC_INI)
    alembic.command.upgrade(cfg, "head")
    print("[entrypoint] Migrations complete.")


def run_seeding() -> None:
    print("[entrypoint] Seeding database assets...")
    asyncio.run(seed())
    print("[entrypoint] Seeding complete.")


def main() -> None:
    run_migrations()
    run_seeding()

    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=8000,
        workers=settings.workers,
        log_level="debug" if settings.debug else "info",
    )


if __name__ == "__main__":
    main()
