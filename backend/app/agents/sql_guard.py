"""Hardened read-only SQL validator restricting Copilot queries to safe analytical views."""

from __future__ import annotations

import re

ALLOWED_VIEWS: set[str] = {
    "vw_copilot_orders",
    "vw_kpi_daily",
    "vw_sku_return_summary",
}

FORBIDDEN_KEYWORDS: set[str] = {
    "insert",
    "update",
    "delete",
    "drop",
    "alter",
    "create",
    "truncate",
    "replace",
    "attach",
    "detach",
    "pragma",
    "vacuum",
    "grant",
    "revoke",
    "copy",
    "exec",
    "execute",
    "into",
    "union",
}

SENSITIVE_TABLES: set[str] = {
    "users",
    "audit_logs",
    "customers",
    "customer_measurements",
    "sqlite_master",
    "sqlite_schema",
    "pg_catalog",
    "information_schema",
}

MAX_ROWS = 100


class SqlGuardError(ValueError):
    """Raised when a SQL statement fails read-only safety validation."""


def validate_readonly_sql(raw_sql: str) -> str:
    """Validate that SQL is a single safe SELECT/WITH query against allowed analytical views."""
    sql = raw_sql.strip()
    if not sql:
        raise SqlGuardError("Query cannot be empty.")

    # Reject SQL comments and stacked statements
    if "--" in sql or "/*" in sql or "*/" in sql:
        raise SqlGuardError("SQL comments are not allowed.")
    stripped_tail = sql.rstrip().rstrip(";")
    if ";" in stripped_tail:
        raise SqlGuardError("Multiple SQL statements are not allowed.")

    lowered = stripped_tail.lower()
    if not (lowered.startswith("select ") or lowered.startswith("with ")):
        raise SqlGuardError("Only SELECT or WITH ... SELECT queries are permitted.")

    tokens = set(re.findall(r"\b[a-z_][a-z0-9_]*\b", lowered))
    bad_kw = tokens & FORBIDDEN_KEYWORDS
    if bad_kw:
        raise SqlGuardError(f"Forbidden SQL keyword(s) detected: {', '.join(sorted(bad_kw))}.")

    bad_tbl = tokens & SENSITIVE_TABLES
    if bad_tbl:
        raise SqlGuardError(f"Access to restricted table(s) blocked: {', '.join(sorted(bad_tbl))}.")

    referenced_from = re.findall(r"\b(?:from|join)\s+([a-z_][a-z0-9_]*)\b", lowered)
    if not referenced_from:
        raise SqlGuardError("Query must read from an approved analytical view.")

    # Reject CTE aliases mismatch only if an actual FROM/JOIN is neither an allowed view nor a CTE
    cte_names = set(re.findall(r"\bwith\s+([a-z_][a-z0-9_]*)\s+as\b", lowered))
    cte_names |= set(re.findall(r",\s*([a-z_][a-z0-9_]*)\s+as\s*\(", lowered))
    disallowed = [t for t in referenced_from if t not in ALLOWED_VIEWS and t not in cte_names]
    if disallowed:
        raise SqlGuardError(
            f"Unapproved view/table: {', '.join(sorted(set(disallowed)))}. "
            f"Allowed views: {', '.join(sorted(ALLOWED_VIEWS))}."
        )

    limit_match = re.search(r"\blimit\s+(\d+)\b", lowered)
    if limit_match:
        requested = int(limit_match.group(1))
        if requested > MAX_ROWS:
            stripped_tail = re.sub(
                r"\blimit\s+\d+\b", f"LIMIT {MAX_ROWS}", stripped_tail, flags=re.IGNORECASE
            )
    else:
        stripped_tail = f"{stripped_tail} LIMIT {MAX_ROWS}"

    return stripped_tail
