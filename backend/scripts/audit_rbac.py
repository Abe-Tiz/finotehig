"""
Scan api/v1/*.py for routes missing @require_* decorators.
Exits non-zero if any protected route is unguarded.

Usage:
    python -m scripts.audit_rbac

Whitelist strategies (in order of precedence):
    1. Inline marker `# no-rbac-audit` anywhere in the decorator+function body
    2. Route pattern matches PUBLIC_ROUTES set
    3. Route has an explicit @require_* decorator

Webhook routes (payment gateways, etc.) are authenticated via signature
verification, not JWT — they are whitelisted by pattern and by convention.
"""

import re
import sys
from pathlib import Path

# ------------------------------------------------------------------
# Public routes — have NO RBAC on purpose
# ------------------------------------------------------------------
# Tuple format: (blueprint_name, route_path_without_leading_slash)
PUBLIC_ROUTES = {
    # ---------- Health / probes ----------
    ("health", "health"),
    ("health", "ready"),
    ("health", "live"),

    # ---------- Auth (unauthenticated by design) ----------
    ("auth", "register"),
    ("auth", "login"),
    ("auth", "refresh"),
    ("auth", "password/forgot"),
    ("auth", "password/reset"),

    # ---------- Payment gateway webhooks (signature-verified) ----------
    ("payments", "webhook/<gateway_name>"),
    ("payments", "webhook/stripe"),
    ("payments", "webhook/chapa"),
    ("payments", "webhook/telebirr"),
    ("payments", "webhook/mpesa"),

    # ---------- Search (public discovery per business rule) ----------
    ("search", "lawyers"),
}


ROUTE_RE = re.compile(
    r'@bp\.(get|post|put|patch|delete)\(\s*[\'"]([^\'"]*)[\'"]',
    re.MULTILINE,
)

# How many characters after the decorator to look for the guard.
# Large enough to cover docstrings + decorators + function signature.
SNIPPET_WINDOW = 1200


def scan_file(path: Path) -> list[tuple[str, str]]:
    """
    Return list of (identifier, reason) for unguarded routes.
    identifier format: "file.py:func() [METHOD /path]"
    """
    src = path.read_text()
    problems: list[tuple[str, str]] = []

    # Skip entire file if explicitly opted out
    if "# no-rbac-audit-file" in src:
        return problems

    for match in ROUTE_RE.finditer(src):
        method = match.group(1).upper()
        route = match.group(2)
        bp = path.stem.replace("_routes", "")
        route_path = route.strip("/") or ""

        # Grab enough context after the decorator to inspect guards
        snippet = src[match.end():match.end() + SNIPPET_WINDOW]

        # Find nearest function name
        func_match = re.search(r"^\s*def\s+(\w+)", snippet, re.MULTILINE)
        func_name = func_match.group(1) if func_match else "?"

        identifier = f"{path.name}:{func_name}() [{method} /{route_path}]"

        # Rule 1 — inline marker wins (allows devs to justify exceptions)
        if "# no-rbac-audit" in snippet or "# signature-verified" in snippet:
            continue

        # Rule 2 — explicit whitelist
        if (bp, route_path) in PUBLIC_ROUTES:
            continue

        # Rule 3 — any @require_* decorator present
        if re.search(r"@require_(authentication|permission|role|any_permission)\b", snippet):
            continue

        # Fallback: bare "require_" string (covers aliased decorators)
        if "require_authentication" in snippet or "require_permission" in snippet:
            continue

        problems.append((identifier, "no @require_* decorator"))

    return problems


def main() -> int:
    base = Path("api/v1")
    if not base.exists():
        print("❌ api/v1 not found — run from backend root.")
        return 1

    all_problems: list[tuple[str, str]] = []
    for path in sorted(base.glob("*_routes.py")):
        all_problems.extend(scan_file(path))

    if not all_problems:
        print("✅ RBAC OK — every protected route has @require_*")
        return 0

    print(f"❌ Found {len(all_problems)} unguarded route(s):")
    for identifier, reason in all_problems:
        print(f"   • {identifier}  —  {reason}")
    print()
    print("To fix:")
    print("   • Add a @require_permission(\"...\") or @require_authentication decorator, OR")
    print("   • Mark the route with `# no-rbac-audit` if it's a webhook / public endpoint, OR")
    print("   • Add it to PUBLIC_ROUTES in scripts/audit_rbac.py")
    return 2


if __name__ == "__main__":
    sys.exit(main())