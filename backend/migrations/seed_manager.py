"""Central, ordered, repeatable database seeding CLI."""

from __future__ import annotations

import argparse
import os
import subprocess
import sys
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parents[1]
STEPS = [
    ("seed_permissions", "Permissions", False),
    ("seed_roles", "System roles", False),
    ("seed_admin", "Primary system administrator", False),
    ("seed_settings", "Platform settings", False),
    ("seed_case_categories", "Case categories", False),
    ("seed_ai_modules", "AI module defaults", False),
    ("seed_loyalty_tiers", "Loyalty tiers", False),
    ("seed_notification_templates", "Notification templates", False),
    ("seed_course_categories", "Sample CLE courses (demo data)", True),
]
DEPENDENCIES = {
    "seed_roles": ["seed_permissions"],
    "seed_admin": ["seed_permissions", "seed_roles"],
}


def _selected_steps(only: list[str] | None, include_demo: bool) -> list[tuple[str, str, bool]]:
    if not only:
        return [step for step in STEPS if include_demo or not step[2]]

    requested = {name.strip() for group in only for name in group.split(",") if name.strip()}
    unknown = requested - {name for name, _, _ in STEPS}
    if unknown:
        raise SystemExit(f"Unknown seed step(s): {', '.join(sorted(unknown))}")
    pending = list(requested)
    while pending:
        name = pending.pop()
        for dependency in DEPENDENCIES.get(name, []):
            if dependency not in requested:
                requested.add(dependency)
                pending.append(dependency)
    return [step for step in STEPS if step[0] in requested and (include_demo or not step[2])]


def main(argv: list[str] | None = None) -> int:
    load_dotenv(BACKEND_DIR / ".env")
    load_dotenv(BACKEND_DIR.parent / ".env")

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--list", action="store_true", help="List available seed steps and exit.")
    parser.add_argument("--only", action="append", help="Run selected step names (comma-separated). Dependencies run first.")
    parser.add_argument("--include-demo", action="store_true", help="Also insert sample CLE course records.")
    parser.add_argument("--dry-run", action="store_true", help="Show the ordered plan without changing the database.")
    args = parser.parse_args(argv)

    if args.list:
        for name, label, demo in STEPS:
            suffix = " [demo data; opt-in]" if demo else ""
            print(f"{name}: {label}{suffix}")
        return 0

    try:
        selected = _selected_steps(args.only, args.include_demo)
    except SystemExit as exc:
        print(exc, file=sys.stderr)
        return 2

    print("Seed plan:")
    for name, label, _ in selected:
        print(f"  • {name}: {label}")
    if args.dry_run:
        return 0

    if not os.getenv("MONGO_URI"):
        print("MONGO_URI is not set. Configure it in backend/.env or the process environment.", file=sys.stderr)
        return 2

    env = os.environ.copy()
    for name, label, _ in selected:
        module = f"migrations.{name}"
        print(f"\nRunning {label} ({module})…", flush=True)
        result = subprocess.run([sys.executable, "-m", module], cwd=BACKEND_DIR, env=env)
        if result.returncode:
            print(f"Seed stopped at {name} (exit {result.returncode}).", file=sys.stderr)
            return result.returncode
        print(f"Completed {name}.")
    print("\nSeed manager completed successfully.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
