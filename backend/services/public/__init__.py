"""
Public website services.

Every function in this package:
- reads only (never writes)
- returns PII-free projections
- never raises — returns empty lists / dicts on failure

These services are used exclusively by api/v1/public/* routes.
They do NOT replace or modify any existing platform service.
"""