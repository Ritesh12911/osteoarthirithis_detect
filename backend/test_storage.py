"""Run from the project root with python -m unittest backend.test_storage."""
import errno
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from backend import storage


class StorageTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)

    def test_blank_keeps_local_defaults(self):
        for value in ("", "  "):
            self.assertIsNone(storage.resolve_data_dir(value))

    def test_create_and_reuse_writable_directory(self):
        target = self.root / "nested" / "JointSense"
        self.assertEqual(storage.resolve_data_dir(str(target)), str(target))
        db = target / "oa_sessions.db"
        db.write_bytes(b"keep")
        self.assertEqual(storage.resolve_data_dir(str(target)), str(target))
        self.assertEqual(list(target.iterdir()), [db])
        self.assertEqual(db.read_bytes(), b"keep")

    def test_denied_creation_warns_and_uses_local_storage(self):
        for code in (errno.EACCES, errno.EPERM, errno.EROFS):
            with self.subTest(code=code), patch.object(Path, "mkdir", side_effect=OSError(code, "denied")):
                with self.assertLogs(storage.logger, "WARNING") as logs:
                    self.assertIsNone(storage.resolve_data_dir(str(self.root / "missing")))
                self.assertIn("JOINTSENSE_DATA_DIR", logs.output[0])

    def test_wrong_case_prefers_existing_mount(self):
        with (
            patch.object(Path, "stat", side_effect=FileNotFoundError),
            patch.object(Path, "mkdir", side_effect=PermissionError(errno.EACCES, "denied")),
            patch.object(Path, "is_dir", return_value=True),
            patch.object(storage, "NamedTemporaryFile") as probe,
            self.assertLogs(storage.logger, "WARNING"),
        ):
            self.assertEqual(storage.resolve_data_dir("/VAR/DATA"), str(Path("/var/data")))
            self.assertEqual(probe.call_args.kwargs["dir"], Path("/var/data"))

    def test_existing_store_is_never_bypassed(self):
        with patch.object(storage, "NamedTemporaryFile", side_effect=PermissionError):
            with self.assertRaises(PermissionError):
                storage.resolve_data_dir(str(self.root))

    def test_other_io_failures_propagate(self):
        with patch.object(Path, "mkdir", side_effect=OSError(errno.ENOSPC, "full")):
            with self.assertRaises(OSError) as error:
                storage.resolve_data_dir(str(self.root / "missing"))
            self.assertEqual(error.exception.errno, errno.ENOSPC)
