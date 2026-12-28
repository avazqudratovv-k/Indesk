"""Try as guest: the account, its limits, and that it stays apart from other accounts."""

from collections.abc import Callable, Iterator
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from redis import Redis
from sqlalchemy import Connection, Engine, func, select
from sqlalchemy.orm import Session

from app.core import ratelimit
from app.core.config import Settings
from app.core.enums import RunOutcome
from app.core.guests import GUEST_EMAIL_LIKE, is_guest, new_guest_email
from app.db.models import EmailToken, User
from tests import test_run_concurrency as base
from tests.ai_helpers import limits_with
from tests.conftest import _test_redis_url
from tests.quota_helpers import Rig, make_rig_for
from tests.test_auth import MakeClient, audit_actions, cookie_headers, signup
from tests.test_quota_concurrency import counters, engine_  # noqa: F401
from tests.test_run_concurrency import committed_user, race
from tests.test_runs_api import db_of

URL = "/api/auth/guest"


def enter(client: TestClient, lang: str | None = None) -> Any:
    return client.post(URL, json={} if lang is None else {"lang": lang})


def code(response: Any, status: int, expected: str) -> None:
    assert (response.status_code, response.json()) == (status, {"error": {"code": expected}})


@pytest.fixture
def build(make_client: MakeClient, db_connection: Connection, tmp_path: Path) -> Callable[..., Rig]:
    def _build(**limits: Any) -> Rig:
        rig = make_rig_for(make_client, db_connection, tmp_path, **limits)
        rig.alice.cookies.clear()
        rig.bob.cookies.clear()
        assert enter(rig.alice).status_code == 201
        assert enter(rig.bob).status_code == 201
        return rig

    return _build


def test_a_guest_is_signed_in_with_a_verified_free_account(auth_client: TestClient) -> None:
    response = enter(auth_client, "en")
    assert response.status_code == 201
    assert set(cookie_headers(response)) == {"indesk_access", "indesk_refresh"}
    user = response.json()
    assert is_guest(user["email"]) and user["display_name"].startswith("Guest ")
    assert (user["plan"], user["lang"], user["email_verified"]) == ("free", "en", True)
    assert auth_client.get("/api/me").json() == user


def test_the_name_and_language_follow_the_page(auth_client: TestClient) -> None:
    user = enter(auth_client, "ko").json()
    assert user["lang"] == "ko" and user["display_name"].startswith("게스트 ")
    assert enter(auth_client, "fr").json()["lang"] == "en"


def test_every_guest_gets_a_separate_account(build: Callable[..., Rig]) -> None:
    rig = build()
    ids = {c.get("/api/me").json()["id"] for c in (rig.alice, rig.bob)}
    assert len(ids) == 2
    run_id = rig.start_ok(rig.alice)
    assert rig.alice.get(f"/api/runs/{run_id}").status_code == 200
    assert rig.bob.get(f"/api/runs/{run_id}").status_code == 404
    assert len(rig.alice.get("/api/uploads").json()) == 1
    assert rig.bob.get("/api/uploads").json() == []


def test_refresh_and_logout_work_like_any_login(auth_client: TestClient) -> None:
    enter(auth_client)
    assert auth_client.post("/api/auth/refresh").status_code == 204
    assert auth_client.get("/api/me").status_code == 200
    assert auth_client.post("/api/auth/logout").status_code == 204
    assert auth_client.get("/api/me").status_code == 401


def test_no_email_is_ever_made_for_a_guest(
    auth_client: TestClient, db_connection: Connection
) -> None:
    address = enter(auth_client).json()["email"]
    assert auth_client.post("/api/auth/password/forgot", json={"email": address}).status_code == 202
    assert auth_client.post("/api/auth/verify/resend").status_code == 204
    with Session(bind=db_connection) as db:
        assert db.scalar(select(func.count()).select_from(EmailToken)) == 0
    assert audit_actions(db_connection) == ["guest"]


def test_one_address_can_make_only_a_few_guests(auth_client: TestClient) -> None:
    for _ in range(ratelimit.GUEST_LIMIT):
        assert enter(auth_client).status_code == 201
    response = enter(auth_client)
    code(response, 429, "RATE_LIMITED")
    assert int(response.headers["Retry-After"]) > 0


def test_the_whole_site_has_a_daily_number_of_guests(
    auth_client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(ratelimit, "GUEST_SITE_LIMIT", 1)
    assert enter(auth_client).status_code == 201
    code(enter(auth_client), 429, "RATE_LIMITED")


def test_it_needs_the_right_origin_and_body(
    make_client: MakeClient, auth_settings: Settings, auth_client: TestClient
) -> None:
    assert auth_client.post(URL, json={"plan": "pro"}).status_code == 422
    code(enter(make_client(auth_settings, origin=None)), 403, "ORIGIN_NOT_ALLOWED")


def test_a_guest_gets_one_run_in_total(build: Callable[..., Rig]) -> None:
    rig = build()
    assert rig.alice.get("/api/usage").json()["free_runs_total"] == 1
    run_id = rig.start_ok()
    rig.finish(run_id, RunOutcome.ANSWERED)
    code(rig.start(), 403, "GUEST_LIMIT")
    assert rig.alice.get("/api/usage").json()["free_runs_left"] == 0


def test_all_guests_share_a_daily_number_of_runs(build: Callable[..., Rig]) -> None:
    rig = build(guest_daily_runs=1)
    rig.start_ok(rig.alice)
    before = rig.snapshot()
    code(rig.start(rig.bob), 429, "GUEST_LIMIT")
    assert rig.snapshot()[0] == before[0] and rig.counter("global") == 1


def test_a_member_is_not_held_back_by_the_guest_number(build: Callable[..., Rig]) -> None:
    rig = build(guest_daily_runs=1)
    rig.start_ok(rig.alice)
    rig.bob.cookies.clear()
    assert signup(rig.bob, "carol@example.com").status_code == 201
    assert rig.bob.get("/api/usage").json()["free_runs_total"] == 3
    rig.start_ok(rig.bob)


def test_the_guest_number_holds_when_guests_start_at_once(
    engine_: Engine,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(base, "LIMITS", limits_with(guest_daily_runs=2))
    people = [committed_user(engine_) for _ in range(5)]
    with Session(engine_) as db, db.begin():
        for user_id, _ in people:
            found = db.get(User, user_id)
            assert found is not None
            found.email = new_guest_email()
    waiting = list(people)

    def work() -> str:
        user_id, uploads = waiting.pop()
        return base.attempt(engine_, user_id, uploads[0], None)

    results = race(5, work)
    assert sorted(r.split(":")[0] for r in results) == ["GUEST_LIMIT"] * 3 + ["new"] * 2
    assert counters(engine_)["global"] == 2


def test_guests_are_found_in_the_database_by_the_same_rule(
    auth_client: TestClient, db_connection: Connection
) -> None:
    enter(auth_client)
    signup(auth_client, "guest.indesk.invalid@example.com")
    with db_of(db_connection) as db:
        found = db.scalars(select(User.email).where(User.email.like(GUEST_EMAIL_LIKE))).all()
    assert len(found) == 1 and is_guest(found[0])


@pytest.fixture(autouse=True)
def _fresh_site_counter() -> Iterator[None]:
    client = Redis.from_url(_test_redis_url())
    client.delete("rl:guest-site")
    yield
    client.delete("rl:guest-site")
