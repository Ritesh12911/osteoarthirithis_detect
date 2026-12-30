"""Resolve the optional shared storage directory once for both SQLite stores."""

import errno
import logging
import os
from pathlib import Path
from tempfile import NamedTemporaryFile


logger = logging.getLogger(__name__)
RENDER_DATA_DIR = Path("/var/data")


def resolve_data_dir(configured: str) -> str | None:
    """Return None to keep the original per-module storage locations."""
    configured = configured.strip()
    if not configured:
        return None

    directory = Path(configured)
    try:
        directory.stat()
    except FileNotFoundError:
        try:
            directory.mkdir(mode=0o700, parents=True, exist_ok=True)
        except OSError as exc:
            if exc.errno not in (errno.EACCES, errno.EPERM, errno.EROFS):
                raise
            # Prefer an existing Render disk when /VAR/DATA is miscapitalized.
            if str(directory).lower() == str(RENDER_DATA_DIR) and RENDER_DATA_DIR.is_dir():
                directory = RENDER_DATA_DIR
                logger.warning("Using existing /var/data. Correct the case of JOINTSENSE_DATA_DIR.")
            else:
                logger.warning(
                    "Cannot create JOINTSENSE_DATA_DIR %s (%s). Using local storage. "
                    "Data may be lost on restart or redeploy. Check the disk mount path.",
                    directory, exc,
                )
                return None

    # SQLite needs to create journal files. Never bypass an existing store
    # on a permissions error, which could split records across two databases.
    with NamedTemporaryFile(dir=directory, prefix=".jointsense-"):
        pass
    return str(directory)


DATA_DIR = resolve_data_dir(os.environ.get("JOINTSENSE_DATA_DIR", ""))
