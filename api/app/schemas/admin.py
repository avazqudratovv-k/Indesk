from typing import Literal

from pydantic import AwareDatetime

from app.schemas.common import ApiModel, Id


class VisitorCount(ApiModel):
    """How many accounts were made in the last 24 hours, the last 7 days and in total."""

    day: int
    week: int
    total: int


class Visitor(ApiModel):
    """One account. No IP address, question, file name or answer is ever part of this."""

    id: Id
    kind: Literal["guest", "member"]
    name: str
    email: str | None  # null for a guest
    first_seen: AwareDatetime
    last_seen: AwareDatetime
    files: int
    runs: int


class Visitors(ApiModel):
    guests: VisitorCount
    members: VisitorCount
    runs_total: int
    items: list[Visitor]
