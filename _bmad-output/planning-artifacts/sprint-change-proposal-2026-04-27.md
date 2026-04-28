---
date: 2026-04-27
project: bmad-todo
author: Alpw
trigger_type: new_requirement
scope_classification: moderate
status: pending-approval
---

# Sprint Change Proposal — Containerization & Local Orchestration

## 1. Issue Summary

A new operational requirement was introduced after MVP completion: the application must run as a Docker Compose stack with multi-stage Dockerfiles, non-root users, health checks, accessible logs, and dev/test environment profiles.

**Discovery:** Stakeholder requirement added on 2026-04-27, immediately after Epic 3 (Task Deletion & Edge States) closed and the original sprint plan was fully consumed.

**Evidence:**

- Architecture document explicitly defers Docker to post-MVP (`architecture.md` §"Deferred Decisions", §"Areas for Future Enhancement", and the placeholder `docker/` directory at line 115)
- No Docker assets currently exist in the repository
- User-provided requirement specifies four task areas: Dockerfiles, Docker Compose, Health Checks, Environment Config

**Nature of change:** **Expansionary, not corrective.** No prior story is broken; the MVP shipped as planned. This adds a new operational capability the architecture already anticipated.

## 2. Impact Analysis

### Epic Impact

- **Epics 1–3:** Done. Untouched. No re-work needed.
- **New Epic 4: Containerization & Local Orchestration** added, sequenced after Epic 3.

### Story Impact

- **Existing stories:** No modifications.
- **New stories:** 2 stories under Epic 4 (see §4 for full breakdown).

### Artifact Conflicts

| Artifact | Impact |
|---|---|
| **PRD** | Add operational requirement (containerized portability); add new FR for `/api/health`; extend NFR section with deployment/portability bullet |
| **Architecture** | Promote Docker from "Deferred" → active; add Containerization subsection under Infrastructure & Deployment; add `/api/health` to API endpoint table; expand `docker/` directory tree with concrete files; expand Environment Configuration; remove Docker from Gap Analysis "Deferred" list |
| **Epics** | Append Epic 4 with 2 stories |
| **UX Spec** | No impact — no user-visible change |
| **sprint-status.yaml** | Add `epic-4: backlog`, `4-1-health-endpoint: backlog`, `4-2-containerization-and-compose: backlog`, `epic-4-retrospective: optional` |

### Technical Impact

- **Backend code:** New `GET /api/health` route in `server/src/routes.ts` + handler logic + Zod schema + tests in `routes.test.ts`. Response shape: `{ status: 'ok', db: 'ok', timestamp: ISO8601 }`. Performs a lightweight DB liveness check (e.g., `SELECT 1`).
- **Frontend code:** None.
- **Infra (new):** Multi-stage `Dockerfile` at repo root, `docker-compose.yml`, `.dockerignore`(s), env profile config.
- **Test surface:** New `e2e/docker-stack.spec.ts` smoke; existing test suites unchanged.
- **Runtime architecture:** Preserved — Express serves the static client build; single runtime image; no nginx introduced.

## 3. Recommended Approach

**Option 1 — Direct Adjustment (selected).** Add Epic 4 with 2 stories. Update PRD, Architecture, and Epics docs to reflect the change.

**Rationale:**

- Architecture document explicitly anticipated Docker as a future addition — this is the path it pre-approved
- Additive only: zero regression risk to delivered MVP
- 2-story split keeps the application-code change (health endpoint) separately reviewable from pure infra work
- No CI/CD scope (per user direction) keeps the epic tightly bounded

**Effort estimate:** Medium (1 small backend story + 1 medium infra story).
**Risk:** Low — well-understood patterns; no impact on user-facing behavior.
**Timeline impact:** None on the prior sprint plan; this is post-MVP work.

**Alternatives considered & rejected:**

- **Rollback (Option 2):** N/A — nothing to revert.
- **PRD MVP review (Option 3):** N/A — MVP is delivered; this expands operational scope, not feature scope.
- **4-story breakdown:** Rejected per user direction — collapsed to 2.

## 4. Detailed Change Proposals

### 4.1 — New Epic 4 Story Breakdown

#### Story 4.1: Backend Health Endpoint

> **As a** Docker container orchestrator,
> **I want** a lightweight HTTP endpoint that reports application + database liveness,
> **So that** Compose can gate readiness, restart unhealthy containers, and surface failures via `docker compose ps`.

**Acceptance Criteria:**

**Given** the server is running with a healthy database connection
**When** any client issues `GET /api/health`
**Then** the server returns `200` with JSON `{ "status": "ok", "db": "ok", "timestamp": "<ISO 8601>" }`
**And** the response is produced without touching the `todos` table contents (e.g., via `SELECT 1`)

**Given** the database is unreachable or the liveness probe fails
**When** `GET /api/health` is processed
**Then** the server returns `503` with JSON `{ "status": "degraded", "db": "fail", "timestamp": "<ISO 8601>" }`
**And** the failure does not crash the server process

**Given** the `/api/health` endpoint exists
**When** the test suite runs
**Then** `routes.test.ts` covers the healthy-path (`200`), the DB-failure path (`503`), and that the response shape matches the Zod schema
**And** an integration test (supertest) verifies end-to-end behavior

**Given** the architecture and PRD are updated
**When** a developer reads either document
**Then** the new endpoint appears in the architecture's API endpoint table and is mentioned as FR19 in the PRD

**Implementation notes:** Add Zod schema `healthResponseSchema` to `schema.ts`. Add `getHealth()` query function to `db.ts` performing `SELECT 1`. Add `GET /api/health` to `routes.ts`. No request body, no path params. Response time target: < 50ms.

---

#### Story 4.2: Containerization & Local Compose Orchestration

> **As a** developer,
> **I want** to run the full bmad-todo stack with `docker compose up`,
> **So that** I can launch a portable, reproducible local environment with health-gated startup and dev/test profiles.

**Acceptance Criteria:**

**Given** the repository is freshly cloned
**When** a developer runs `docker compose up`
**Then** a single `app` container builds from a multi-stage `Dockerfile`, starts as a non-root user, and exposes the application on port 3001
**And** `docker compose ps` shows the container as `healthy` once `/api/health` returns `200`
**And** `docker compose logs app` streams structured log output to the developer's terminal

**Given** the multi-stage `Dockerfile` is used
**When** the image is built
**Then** stage 1 builds the client (`npm ci` + `vite build` → `client/dist`)
**And** stage 2 builds the server (`npm ci` + `tsc` → `server/dist`)
**And** stage 3 is a slim Node runtime that copies only production artifacts (server compiled output, client static build, production `node_modules`)
**And** the runtime stage runs as a non-root user (e.g., UID 1001)
**And** the runtime stage declares a `HEALTHCHECK` directive invoking `/api/health`

**Given** the `docker-compose.yml` defines services
**When** the stack runs
**Then** SQLite data persists in a named volume (e.g., `todo-data:/app/data`) so todos survive `docker compose down` (without `-v`)
**And** the `app` service has a `healthcheck:` block matching the Dockerfile's directive
**And** the `app` service uses a defined network for future multi-container expansion

**Given** Compose profiles are configured
**When** a developer runs `docker compose --profile dev up`
**Then** the stack starts with development environment values (e.g., `NODE_ENV=development`, dev `DATABASE_PATH`)
**And** when run as `docker compose --profile test up`
**Then** the stack starts with test values (`NODE_ENV=test`, isolated `DATABASE_PATH`, ephemeral or distinct volume)
**And** the default invocation (`docker compose up`) uses the `dev` profile

**Given** `.dockerignore` is present
**When** the image is built
**Then** `node_modules`, `client/dist`, `server/dist`, `data/`, `.env`, `.git`, test artifacts, and editor files are excluded from build context
**And** the build context size is under 5 MB

**Given** the E2E suite is extended
**When** `e2e/docker-stack.spec.ts` runs (against a running compose stack)
**Then** it asserts `/api/health` returns `200` with the expected JSON shape
**And** it performs a single CRUD round-trip (create → list → delete) to validate the running stack end-to-end

**Given** documentation is updated
**When** a developer reads the README or relevant docs
**Then** the Docker workflow is documented (`docker compose up`, profiles, volume management, log access)

**Implementation notes:** Single root-level `Dockerfile`. Single `docker-compose.yml` using profiles for dev/test (no separate `docker-compose.test.yml`). Use `node:20-alpine` (or current LTS) as base — confirm `better-sqlite3` prebuilt binary availability; if not, add a build stage with `python3` + `make` + `g++`. Healthcheck via `wget -qO- http://localhost:3001/api/health || exit 1`. The smoke E2E should be runnable independently of the local-dev Playwright suite (suggest a separate `docker:test` script).

---

### 4.2 — PRD Edits

**Section: Functional Requirements → API**

- **OLD:** ends at FR18.
- **NEW:** Add **FR19**: *Backend exposes a `GET /api/health` endpoint that returns application and database liveness status for orchestration health checks.*

**Section: Non-Functional Requirements → New subsection "Operational"**

- **OLD:** Performance, Security, Accessibility (no operational subsection).
- **NEW:** Append:

  > ### Operational
  >
  > - Application is runnable as a Docker Compose stack with `docker compose up`
  > - Container reports liveness via a health endpoint; orchestrator can gate readiness on health status
  > - Logs are accessible via `docker compose logs`
  > - Dev and test environments are differentiated via Compose profiles and environment variables

**Section: Project Classification / Technical Architecture Considerations**

- Add bullet: *"Containerized deployment: portable single-image runtime via Docker Compose for local dev/test"*

**Rationale:** PRD now reflects operational scope as a first-class requirement rather than an unstated assumption.

---

### 4.3 — Architecture Edits

**Section: Core Architectural Decisions → Decision Priority Analysis → Deferred Decisions**

- **OLD:**
  ```
  - CI/CD pipeline
  - Docker configuration
  - Monitoring and logging
  - Hosting strategy
  ```
- **NEW:**
  ```
  - CI/CD pipeline
  - Monitoring and logging
  - Hosting strategy
  ```
  *(Docker promoted to active — see Infrastructure & Deployment section.)*

**Section: API & Communication Patterns → Endpoint Design**

- **OLD:** Table with 4 rows (List, Create, Toggle, Delete).
- **NEW:** Add row:
  ```
  | Health    | GET    | `/api/health`    | —                 | `200: HealthStatus` / `503: HealthStatus` |
  ```

**Section: Infrastructure & Deployment**

- **OLD:**
  ```
  **Deferred:** CI/CD pipeline, Docker configuration, monitoring/logging, and hosting strategy are all deferred to post-MVP.
  ```
- **NEW:**
  ```
  **Containerization (Epic 4):** Single root-level multi-stage `Dockerfile` builds client, builds server, then assembles a slim Node runtime image running as a non-root user with a `HEALTHCHECK` directive against `/api/health`. `docker-compose.yml` orchestrates the `app` service with a named volume for SQLite persistence, a defined network, and Compose profiles (`dev`, `test`) selecting environment-specific values. Express continues to serve the static client build alongside the API on a single port.

  **Deferred:** CI/CD pipeline, monitoring/logging, hosting strategy.
  ```

**Section: Project Structure → Complete Project Directory Structure**

- **OLD:** Tree shows no Docker files at root; `docker/` referenced once as a future placeholder.
- **NEW:** Add at repo root:
  ```
  ├── Dockerfile                      # Multi-stage build (client → server → runtime)
  ├── docker-compose.yml              # Services, network, volumes, profiles (dev/test)
  ├── .dockerignore                   # Build-context exclusions
  ```
  Remove the `docker/` placeholder line if no per-service Dockerfiles are kept.

**Section: Architectural Boundaries → Data Boundary**

- Add note: *"SQLite database file path is mapped to a named Docker volume in the Compose runtime; `DATABASE_PATH` env var resolves to the in-container mount point."*

**Section: Gap Analysis → Deferred (Post-MVP)**

- **OLD:** lists `Docker configuration`.
- **NEW:** remove that entry.

**Section: Areas for Future Enhancement**

- **OLD:** lists `Docker setup for portable development environments`.
- **NEW:** remove that entry (now implemented in Epic 4).

---

### 4.4 — Epics File Edits (`epics.md`)

- Add **FR19** to Functional Requirements list under a new **API → Operational** subsection.
- Add **FR Coverage Map** entry: `FR19: Epic 4 — Health endpoint for orchestration`.
- Add **Epic 4: Containerization & Local Orchestration** section after Epic 3, containing both Story 4.1 and 4.2 (full Given/When/Then content from §4.1 above).
- Update **Epic List** overview table.

---

### 4.5 — Sprint Status Edits (`sprint-status.yaml`)

Append under `development_status:`:

```yaml
  # Epic 4: Containerization & Local Orchestration
  epic-4: backlog
  4-1-health-endpoint: backlog
  4-2-containerization-and-compose: backlog
  epic-4-retrospective: optional
```

Also stamp the change in the header comments:

```
# epic-4 added 2026-04-27 via correct-course (sprint-change-proposal-2026-04-27.md)
```

## 5. Implementation Handoff

**Scope classification:** **Moderate** — backlog reorganization (new epic + 2 stories) plus document updates across PRD, architecture, and epics. No fundamental replan.

**Recipients & responsibilities:**

| Role | Responsibility |
|---|---|
| **SM (`bmad-create-story`)** | Generate story files for 4.1 and 4.2 from the Epic 4 spec |
| **Dev (`bmad-dev-story`) + CR (`bmad-code-review`)** | Implement and review each story per the standard cycle |
| **Architect (manual edits or `bmad-edit-prd` equivalents)** | Apply the documented PRD/architecture/epics edits before story creation begins |

**Suggested sequence:**

1. Apply PRD/Architecture/Epics doc edits (this proposal supplies the precise text)
2. Update `sprint-status.yaml`
3. Run `bmad-create-story` for Story 4.1 → Dev → CR → done
4. Run `bmad-create-story` for Story 4.2 → Dev → CR → done
5. Optional `bmad-retrospective` for Epic 4

**Success criteria:**

- `docker compose up` launches the stack to a `healthy` state
- `/api/health` returns `200` with the contracted JSON shape
- All existing tests still pass (no regression)
- New tests (health-route unit + integration, Compose smoke E2E) all pass
- PRD, architecture, epics, and sprint-status reflect the change

---

## Appendix — Open Decisions

The following are confirmed by the user and locked:

- ✅ Single multi-stage Dockerfile, Express continues to serve static assets (no nginx)
- ✅ Local Compose only — no CI/CD in this epic
- ✅ 2-story breakdown (4.1 health, 4.2 containerization+compose)

The following are defaulted by this proposal but easy to revisit:

- Base image: `node:20-alpine` (LTS, small footprint) — flag if you prefer Debian slim
- Profile names: `dev` (default) and `test` — flag if you prefer `development`/`testing` or additional profiles
- Volume name: `todo-data` — flag if you have a naming convention
- Smoke E2E placement: `e2e/docker-stack.spec.ts` running against the live compose stack — flag if you'd rather skip the smoke or place it elsewhere
