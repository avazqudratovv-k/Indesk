from fastapi import APIRouter

from app.core import clock
from app.core.errors import AppError, ErrorCode
from app.routers.deps import AppSettings, CurrentUser, Db, ReadLimit
from app.schemas.admin import Visitors
from app.services.visitors import list_visitors

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/visitors", response_model=Visitors, dependencies=[ReadLimit])
def visitors(db: Db, settings: AppSettings, user: CurrentUser) -> Visitors:
    """Only for an account named in ADMIN_EMAILS whose address is verified (anyone can type any
    address at sign-up). Everyone else gets the same 404 as an unknown path."""
    if user.email not in settings.admin_emails or user.email_verified_at is None:
        raise AppError(404, ErrorCode.NOT_FOUND)
    return list_visitors(db, settings.admin_emails, clock.utcnow())
