"""Crash reporting to GlitchTip (Sentry-SDK compatible).

A no-op when GLITCHTIP_DSN is unset, so local development needs no account.
Never sends the user's text, translations, or stack-frame local variables --
only the exception type/message and which endpoint it happened on.
"""

import sentry_sdk

from app.config import settings


def _scrub_event(event: dict, hint: dict) -> dict:
    # The request body can contain the user's text -- never send it.
    request = event.get("request")
    if request:
        request.pop("data", None)
    return event


def init_observability() -> None:
    if not settings.glitchtip_dsn:
        return
    sentry_sdk.init(
        dsn=settings.glitchtip_dsn,
        # Stack-frame local variables would include the request body
        # (e.g. the `text` parameter) -- never capture them.
        include_local_variables=False,
        before_send=_scrub_event,
    )
