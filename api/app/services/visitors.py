"""The owner's view of who used the site and when. Reads only; the admin accounts are left out."""

from collections.abc import Sequence
from datetime import datetime, timedelta

from sqlalchemy import ColumnElement, func, select
from sqlalchemy.orm import Session

from app.core.guests import GUEST_EMAIL_LIKE, is_guest
from app.db.models import RefreshToken, Upload, UsageDaily, User
from app.schemas.admin import Visitor, VisitorCount, Visitors

MAX_ITEMS = 100


def _count(db: Session, now: datetime, *where: ColumnElement[bool]) -> VisitorCount:
    day, week, total = db.execute(
        select(
            func.count().filter(User.created_at > now - timedelta(days=1)),
            func.count().filter(User.created_at > now - timedelta(days=7)),
            func.count(),
        ).where(*where)
    ).one()
    return VisitorCount(day=day, week=week, total=total)


def list_visitors(db: Session, admin_emails: Sequence[str], now: datetime) -> Visitors:
    not_admin = User.email.not_in(admin_emails)
    guest = User.email.like(GUEST_EMAIL_LIKE)
    # A page in use refreshes its session every few minutes, so the newest token is the last visit.
    last_token = (
        select(func.max(RefreshToken.created_at))
        .where(RefreshToken.user_id == User.id)
        .correlate(User)
        .scalar_subquery()
    )
    last_seen = func.greatest(User.created_at, last_token)  # greatest() skips NULL
    files = (
        select(func.count(Upload.id))
        .where(Upload.user_id == User.id)
        .correlate(User)
        .scalar_subquery()
    )
    # The daily counters outlive the runs themselves, which the purge deletes with their reports.
    runs = (
        select(func.coalesce(func.sum(UsageDaily.runs), 0))
        .where(UsageDaily.user_id == User.id)
        .correlate(User)
        .scalar_subquery()
    )
    rows = db.execute(
        select(User, last_seen, files, runs)
        .where(not_admin)
        .order_by(last_seen.desc(), User.id)
        .limit(MAX_ITEMS)
    )
    items = [
        Visitor(
            id=user.id,
            kind="guest" if is_guest(user.email) else "member",
            name=user.display_name,
            email=None if is_guest(user.email) else user.email,
            first_seen=user.created_at,
            last_seen=seen,
            files=file_count,
            runs=run_count,
        )
        for user, seen, file_count, run_count in rows
    ]
    runs_total = db.scalar(
        select(func.coalesce(func.sum(UsageDaily.runs), 0))
        .join(User, User.id == UsageDaily.user_id)
        .where(not_admin)
    )
    return Visitors(
        guests=_count(db, now, not_admin, guest),
        members=_count(db, now, not_admin, ~guest),
        runs_total=int(runs_total or 0),
        items=items,
    )
