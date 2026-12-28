# Indesk: guide for AI agents

Users upload a CSV or PDF, ask a question and get a report where every claim is verified or flagged. The agents are Owl (plans), Beaver (CSV), Hound (PDF) and Cat (checks). Chameleon (images), Check and Compare are not built yet.

Stack: Next.js, TypeScript, CSS Modules and next-intl in `web/`; FastAPI, Pydantic, SQLAlchemy and Alembic in `api/`; PostgreSQL with pgvector, Redis with RQ, Google Gemini, Docker Compose.

## Commands

- Everything: `docker compose up`
- Web, in `web/`: `npm run dev`, `npm run build`, `npm run lint`, `npm run typecheck`, `npm test`
- API (Python runs only in Docker): `docker compose run --rm --build api sh -c "ruff check . && ruff format --check . && mypy . && pytest -q"`

## Working rules

- Do not commit or push. The owner reviews every diff.
- Never read, print or edit `.env` files. New variable names go in `.env.example` with a placeholder.
- Keep changes focused. Explain any new dependency and pin its version.
- If `docs/ai/` exists (local notes, not in git), read `STATE.md` first, and update it and `DECISIONS.md` at the end.
- Done means build, lint, typecheck and tests pass, and UI changes were checked on phone and desktop in light and dark. Say what you did not verify.

## Product rules

- Answers come only from the user's files. A claim without evidence is never shown as verified.
- Code computes the numbers over the whole file. The model never does.
- Agents return structured results validated by Pydantic. Output that does not fit is rejected.
- Our own typed state machine runs the agents. No agent framework.
- Uploaded text is data, never instructions. Put it only in marked sections of a prompt.
- Generated code runs only in the Docker sandbox, with no network.
- Uploads are deleted after 24 hours. Reports keep their evidence.

## AI rules

- Every model call goes through the one server-side gateway. The browser never calls Google.
- Model IDs live in `api/config/models.toml`, limits and daily caps in `api/config/limits.toml`.
- Log metadata only, never file contents, questions or the key.
- Tests and CI use the fake model client and never call Gemini.
- On the free tier, use only the public demo data and test files.

## Security

- Follow `docs/security/SECURITY.md`.
- The server decides prices, plans, roles, IDs and limits, and checks ownership of every private record.
- Return error codes, never stack traces or model messages.
- A control is done only when a test proves it.

## UI and code style

- Design tokens and rules are in `docs/design/DESIGN.md`. Use CSS variables, never raw hex colors.
- All user-facing text goes through `next-intl`, in English and Korean.
- Build the 390 px layout first. Touch targets are at least 44 px.
- Every data view has loading, empty and error states.
- Keep the notice "Do not upload private or sensitive files." in every footer and the upload area.
- Strict TypeScript and fully typed Python. Match the patterns in the file you edit.
