"""Backward-compatible alias for the central seed manager."""

from migrations.seed_manager import main


if __name__ == "__main__":
    raise SystemExit(main())
