# Indesk

[![Tests](https://github.com/avazqudratovv-k/Indesk/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/avazqudratovv-k/Indesk/actions/workflows/ci.yml)

Upload a CSV or a PDF, ask a question, and get an answer made of checked claims with the evidence next to them. **Do not upload private or sensitive files.**

> **한국어 요약**  
> Indesk는 CSV나 PDF 파일을 올리고 질문하면, 주장마다 근거와 검증 결과를 함께 보여 주는 보고서를 만들어 주는 웹 서비스입니다.  
> 에이전트 프레임워크 없이 직접 만든 상태 머신으로 에이전트 4개(계획, CSV 계산, PDF 검색, 검증) 중 파일에 맞는 3개를 실행하고, AI가 작성한 pandas 코드는 네트워크가 차단된 Docker 샌드박스에서만 실행합니다.  
> PDF는 벡터 검색(pgvector)과 키워드 검색을 함께 사용해 찾고, 숫자와 인용문은 AI 모델이 아닌 코드로 근거와 다시 대조합니다.  
> 기술 스택: Next.js, TypeScript, FastAPI, PostgreSQL(pgvector), Redis(RQ), Google Gemini, Docker Compose, nginx  
> 배포 주소: https://indesk.uz (예시 보고서: https://indesk.uz/reports/example)

| Home | Example report |
|---|---|
| ![Indesk home page](docs/screenshots/home.jpg) | ![Example report with verified claims](docs/screenshots/report.jpg) |

## Demo

![Indesk: the home page animation, then a real example report with its evidence](docs/screenshots/demo.gif)

## Live demo
- Site: https://indesk.uz
- Sample report: https://indesk.uz/reports/example (cached example built from the public Seoul subway data; it costs no AI calls).

## Stack
- `web/`: Next.js (App Router), TypeScript, CSS Modules, next-intl (English and Korean)
- `api/`: FastAPI, Pydantic, SQLAlchemy 2.0, Alembic (Python 3.12, runs only in Docker)
- PostgreSQL with pgvector, Redis with RQ (worker and scheduler)
- Sandbox service (runs generated pandas code) and parser service (reads PDFs), both isolated containers
- Google Gemini, only through one server-side gateway
- Docker Compose, nginx

## How a question becomes a report

```mermaid
flowchart LR
    F[CSV or PDF + question] --> O[Owl<br/>plans the run]
    O -->|CSV| B[Beaver<br/>writes pandas code]
    B --> S[[Sandbox<br/>no network]]
    S --> C[Cat<br/>writes claims, code checks them]
    O -->|PDF| H[Hound<br/>vector + keyword search]
    H --> C
    C --> R[Report<br/>each claim verified or flagged]
```

```mermaid
flowchart LR
    U[Browser] --> N[nginx] --> W[Next.js] --> A[FastAPI]
    A --> P[(PostgreSQL<br/>+ pgvector)]
    A --> Q[(Redis queue)] --> K[Worker<br/>runs the agents]
    A --> X[[PDF parser]]
    K --> P
    K --> Y[[Sandbox]]
    K --> G[Gemini gateway]
```

## AI in this project
- **One gateway, fallback chains.** All model calls go through one server-side module. Model IDs live in `api/config/models.toml`: a light chain and a main chain with 3 entries each. A timeout, error or HTTP 429 moves to the next model, within a 35 s budget per request.
- **Four agents, three per run (Beaver for a CSV, Hound for a PDF), on our own typed state machine** (no agent framework; step cap 12, one retry per agent step):
  - **Owl** plans the run.
  - **Beaver** answers CSV questions: the model writes pandas code, the code runs in the sandbox, the numbers come from the whole file.
  - **Hound** answers PDF questions: hybrid retrieval (vector search on pgvector plus keyword search) over the PDF's chunks.
  - **Cat** verifies in plain code, not with a model: it re-checks numbers and quotes against the evidence.
- **Structured output.** Plans and results are validated with Pydantic; output that does not fit is rejected, not rendered.
- **Sandboxed code.** Generated code runs only in a Docker sandbox: no network, 5 s CPU, a memory limit.
- **Prompt-injection fencing.** File text is data, never instructions: it goes only inside marked sections of a prompt, and model output is treated as untrusted and scrubbed before it is stored.
- **Cost and token caps.** Per run: 60,000 model tokens, and 250,000 embedding tokens for a PDF. Per day: 10 runs and 50 calls per user, 150 runs and 600 calls for the whole site (`api/config/limits.toml`).
- **Tests never call Gemini.** Tests and CI use a fake model client.

## Honest limits
- A question about data the file does not have can still be answered using other columns. The first sentence of the answer says so.
- Vision agent (Chameleon): roadmap, not built yet.
- Check a document and Compare are not built; they say "Not available yet".
- A free account gets 3 runs in total, not per month. A guest ("Try as guest") gets 1, and all guests share 20 a day.
- Cat marks a claim it cannot verify as unverified instead of claiming proof. A claim is shown as verified only when the code checked it against the file.
- No self-service account deletion yet.

## Run locally
Python runs only in Docker. Secrets go in `api/.env` (ignored by git; names are in `api/.env.example`).
```
docker compose up -d --build
```
The API is on http://127.0.0.1:8000. Check it:
```
curl localhost:8000/api/health
curl localhost:8000/api/ready
```
The web app (`web/`, port 3000):
```
cd web
npm ci
npm run dev
```
Logs: `docker compose logs -f api worker`. Stop (keeps the database): `docker compose down`.

## Tests
Counts are from the last full run.
- API, 1,605 tests (43 `sandbox` and `parser` tests are deselected by default). Full check:
  ```
  docker compose run --rm --build api sh -c "ruff check . && ruff format --check . && mypy . && pytest -q"
  ```
- Web, 560 tests: `npm test` in `web/` (also `npm run lint`, `npm run typecheck`, `npm run build`).
- Sandbox, 21 tests. These need the sandbox service in test mode (see `api/README.md`):
  ```
  docker compose -f compose.yaml -f compose.sandbox-test.yaml up -d --build sandbox
  docker compose -f compose.yaml -f compose.sandbox-test.yaml run --rm --build worker pytest -m sandbox
  ```
- Parser tests: `docker compose up -d --build parser`, then `docker compose run --rm --build api pytest -m parser`.

## Docs map
- `docs/decisions.md`: the key choices and why.
- `docs/design/DESIGN.md`: design tokens, components and UI rules.
- `docs/security/SECURITY.md`: the security plan and the status of each control.
- `deploy/RUNBOOK.md`: how to deploy, update, back up, roll back and rotate the Gemini key.
