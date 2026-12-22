import hmac
from fastapi import Header, HTTPException, status
from app.core.config import settings


def verify_internal_key(x_internal_service_key: str = Header(..., alias="X-Internal-Service-Key")) -> None:
    if not hmac.compare_digest(x_internal_service_key, settings.internal_service_key):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid internal service key",
        )
