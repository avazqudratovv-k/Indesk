"""Guest accounts: an ordinary Free account made by one click, with its own small limits. It is
recognised by its address, which is on a reserved domain (RFC 2606) and can never receive mail."""

import secrets

GUEST_DOMAIN = "guest.indesk.invalid"
GUEST_EMAIL_LIKE = f"%@{GUEST_DOMAIN}"


def new_guest_email() -> str:
    return f"guest-{secrets.token_hex(8)}@{GUEST_DOMAIN}"


def is_guest(email: str) -> bool:
    return email.endswith(f"@{GUEST_DOMAIN}")
