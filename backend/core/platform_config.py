"""Safe runtime reads for administrator-managed platform settings."""


def value(key: str, default=None):
    try:
        from models.setting import get_setting
        return get_setting(key, default)
    except Exception:
        return default


def integer(key: str, default: int, *, minimum: int | None = None, maximum: int | None = None) -> int:
    result = value(key, default)
    if isinstance(result, bool) or not isinstance(result, int):
        return default
    if minimum is not None and result < minimum:
        return default
    if maximum is not None and result > maximum:
        return default
    return result


def number(key: str, default: float, *, minimum: float | None = None, maximum: float | None = None) -> float:
    result = value(key, default)
    if isinstance(result, bool) or not isinstance(result, (int, float)):
        return default
    result = float(result)
    if minimum is not None and result < minimum:
        return default
    if maximum is not None and result > maximum:
        return default
    return result


def boolean(key: str, default: bool = False) -> bool:
    result = value(key, default)
    return result if isinstance(result, bool) else default
