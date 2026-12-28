"""GET /api/admin/visitors: who may read it, what it counts, and what it never shows."""

import json
from datetime import timedelta
from pathlib import Path

import pytest
from sqlalchemy import Connection, update

from app.core import clock
from app.core.config import Settings
from app.core.enums import RunOutcome
from app.db.models import RefreshToken, User
from tests.conftest import TEST_AUTH_SECRET, _test_redis_url
from tests.quota_helpers import Rig, make_rig_for
from tests.test_auth import MakeClient, signup
from tests.test_runs_api import db_of
from tests.test_uploads import settings_for

URL = "/api/admin/visitors"
NOT_FOUND = {"error": {"code": "NOT_FOUND"}}


def verify(connection: Connection, email: str) -> None:
    with db_of(connection) as db:
        db.execute(update(User).where(User.email == email).values(email_verified_at=clock.utcnow()))
        db.commit()


@pytest.fixture
def rig(
    make_client: MakeClient,
    db_connection: Connection,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> Rig:
    """Alice is the owner; Bob is a member."""
    from tests import quota_helpers  # noqa: PLC0415

    def with_admin(path: Path, **limits: object) -> Settings:
        settings = settings_for(path, **limits)
        return settings.model_copy(update={"admin_emails": ["alice@example.com"]})

    monkeypatch.setattr(quota_helpers, "settings_for", with_admin)
    return make_rig_for(make_client, db_connection, tmp_path)


def test_the_setting_is_a_comma_list_in_lower_case_and_empty_by_default(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def load() -> list[str]:
        return Settings(
            app_env="test", auth_secret=TEST_AUTH_SECRET, redis_url=_test_redis_url()
        ).admin_emails

    monkeypatch.delenv("ADMIN_EMAILS", raising=False)
    assert load() == []
    monkeypatch.setenv("ADMIN_EMAILS", "")
    assert load() == []
    monkeypatch.setenv("ADMIN_EMAILS", " Me@Example.com, b@example.com ")
    assert load() == ["me@example.com", "b@example.com"]


def test_only_a_verified_admin_can_read_it(rig: Rig) -> None:
    assert rig.bob.get(URL).status_code == 404
    unverified = rig.alice.get(URL)
    assert (unverified.status_code, unverified.json()) == (404, NOT_FOUND)
    verify(rig.connection, "alice@example.com")
    verify(rig.connection, "bob@example.com")
    assert rig.alice.get(URL).status_code == 200
    assert rig.bob.get(URL).json() == NOT_FOUND
    rig.bob.cookies.clear()
    assert rig.bob.get(URL).status_code == 401


def test_it_shows_who_came_when_and_how_much_they_used(rig: Rig) -> None:
    verify(rig.connection, "alice@example.com")
    rig.start_and_finish(RunOutcome.ANSWERED, client=rig.bob)
    bob = rig.user_id(rig.bob)
    now = clock.utcnow()
    with db_of(rig.connection) as db:
        db.execute(update(User).where(User.id == bob).values(created_at=now - timedelta(days=30)))
        db.execute(
            update(RefreshToken)
            .where(RefreshToken.user_id == bob)
            .values(created_at=now - timedelta(days=2))
        )
        db.commit()
    rig.bob.cookies.clear()
    assert rig.bob.post("/api/auth/guest", json={"lang": "ko"}).status_code == 201

    data = rig.alice.get(URL).json()
    assert data["guests"] == {"day": 1, "week": 1, "total": 1}
    assert data["members"] == {"day": 0, "week": 0, "total": 1}  # the owner is not a visitor
    assert data["runs_total"] == 1
    guest, member = data["items"]  # the latest visit first
    assert (guest["kind"], guest["email"], guest["files"], guest["runs"]) == ("guest", None, 0, 0)
    assert (member["kind"], member["email"]) == ("member", "bob@example.com")
    assert (member["files"], member["runs"]) == (1, 1)
    assert member["first_seen"] < member["last_seen"] < guest["last_seen"]


def test_it_never_shows_questions_files_or_addresses(rig: Rig) -> None:
    verify(rig.connection, "alice@example.com")
    rig.start_ok(rig.bob)
    data = rig.alice.get(URL).json()
    assert set(data) == {"guests", "members", "runs_total", "items"}
    assert set(data["items"][0]) == {
        "id", "kind", "name", "email", "first_seen", "last_seen", "files", "runs",
    }  # fmt: skip
    text = json.dumps(data).lower()
    assert not any(
        word in text for word in ("question", "ip_hash", "password", "203.0.113", ".csv")
    )


def test_signing_up_with_the_owners_address_opens_nothing(
    make_client: MakeClient, auth_settings: Settings
) -> None:
    settings = auth_settings.model_copy(update={"admin_emails": ["owner@example.com"]})
    client = make_client(settings)
    assert signup(client, "owner@example.com").status_code == 201
    assert client.get(URL).status_code == 404
