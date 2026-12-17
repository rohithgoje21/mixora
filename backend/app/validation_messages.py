"""Turns FastAPI/Pydantic validation errors into one short sentence a user
can read (the app shows `detail` as is)."""

from fastapi.exceptions import RequestValidationError

_PREFIX = "Value error, "


def friendly_validation_message(exc: RequestValidationError) -> str:
    errors = exc.errors()
    if not errors:
        return "That request is not valid."
    error = errors[0]
    message = str(error.get("msg", ""))
    if message.startswith(_PREFIX):
        return message[len(_PREFIX):]

    parts = [str(p) for p in error.get("loc", ()) if p not in ("body", "form", "query")]
    field = parts[0] if parts and not parts[0].isdigit() else "request"
    kind = error.get("type", "")
    context = error.get("ctx") or {}

    if kind == "missing":
        return f"Missing '{field}'."
    if kind == "string_too_short" and field == "text":
        return "Please enter some text to translate."
    if kind == "string_too_long":
        limit = context.get("max_length")
        limit_text = f"{limit:,}" if isinstance(limit, int) else "too many"
        return f"'{field}' is too long ({limit_text} characters at most)."
    if kind == "string_too_short":
        return f"'{field}' can't be empty."
    if kind == "too_long":
        return f"Too many items in '{field}' ({context.get('max_length', '?')} at most)."
    if kind == "too_short":
        return f"'{field}' needs at least {context.get('min_length', 1)} item."
    if kind == "literal_error":
        return f"'{field}' must be one of: {context.get('expected', '')}."
    if kind.startswith("json"):
        return "The request is not valid JSON."
    return f"'{field}' is not valid: {message}."
