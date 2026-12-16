"""Detect jobs/*.py files missing @celery.task decorators."""

import pathlib
import re

JOBS_DIR = pathlib.Path("jobs")
EXCLUDE = {"__init__.py", "celery_app.py"}

print("Celery decorator audit:\n")
problems = []

for f in sorted(JOBS_DIR.glob("*.py")):
    if f.name in EXCLUDE or f.name.startswith("_"):
        continue

    src = f.read_text()
    has_import = "from jobs.celery_app import celery" in src or "from celery import shared_task" in src
    has_decorator = "@celery.task(" in src or "@shared_task(" in src

    status = "✅" if (has_import and has_decorator) else "❌"
    print(f"{status} {f.name}")
    print(f"    import celery:   {has_import}")
    print(f"    task decorator:  {has_decorator}")

    # List function defs and check if each has a decorator above
    lines = src.splitlines()
    for i, line in enumerate(lines):
        if re.match(r"^def \w+", line):
            func_name = line.split("(")[0].replace("def ", "")
            above = lines[max(0, i - 3):i]
            decorated = any("@celery.task" in l or "@shared_task" in l for l in above)
            if not decorated:
                print(f"    ⚠️  {func_name}() missing decorator")
                problems.append(f"{f.name}::{func_name}")

    print()

if problems:
    print("❌ Files needing fixes:")
    for p in problems:
        print(f"   - {p}")
else:
    print("✅ All functions decorated correctly.")