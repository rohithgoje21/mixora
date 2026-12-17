"""Exceptions the routes turn into friendly JSON errors (see app/main.py).
`detail` is shown to users as is, so keep every message plain and short."""


class TranslationFailed(Exception):
    """The engine could not produce a usable reply (-> 502)."""


class TranslationTimedOut(Exception):
    """The engine did not reply within the time limit (-> 504)."""


class UserFacingError(Exception):
    """An error with its own status code and user-readable message."""

    def __init__(self, status_code: int, detail: str):
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


class FeatureUnavailable(UserFacingError):
    """The feature is switched off or not installed on this server (-> 503)."""

    def __init__(self, detail: str):
        super().__init__(503, detail)
