# Catchy Finote-hig — System Design and Architecture

**Document type:** Architecture and codebase guide  
**Repository version:** Backend package declares `3.0.0.3`  
**Reviewed:** 4 December 2026  
**Audience:** Engineers, technical leads, maintainers, and operators

This document describes the architecture visible in this repository snapshot. It is based on the Flask application, React frontend, models, services, jobs, integrations, configuration, and migrations. Where a runtime or deployment detail is not represented in the repository, it is called out instead of assumed.

## 1. System at a glance

Catchy Finote-hig is a bilingual legal services marketplace and practice platform. It supports public discovery and education, customer and lawyer workflows, platform administration, and payment-related functions. The web client is a React single-page application. The backend is a Flask modular monolith exposing JSON APIs and Socket.IO events. MongoDB is the primary application data store; Redis supports caching, feature flags, rate limiting, and Celery transport/result storage. Celery workers execute scheduled and longer-running tasks.

### Main capabilities

- Public website, lawyer discovery, public lawyer profiles, contact, events, media, podcasts, courses, and certificate verification.
- Account registration and login, profiles, role-based dashboards, and permissions.
- Lawyer onboarding, KYC and credential review, service offerings, and public profiles.
- Case work, appointments, document management and sharing, and real-time consultations.
- Invoices, payment initiation and callbacks, wallets, transfers, refunds, withdrawals, loyalty, and ratings.
- Notifications and settings, support tickets, legal library, audit logs, and administrative tools.
- AI-assisted legal research, document analysis, translation, drafting, case summaries, intake, and lawyer tools; the repository contains Gemini and local/RAG-related service modules.

These are codebase capabilities; availability in a specific environment depends on configuration and external services.

## 2. Architecture diagrams

### 2.1 System context

```mermaid
flowchart LR
  Customer[Customer / citizen]
  Lawyer[Lawyer / advocate]
  Staff[Admin, support, finance, moderator]
  Public[Unauthenticated visitor]
  System[Catchy Finote-hig platform]
  Gateway[Payment providers]
  Comms[Email / SMS / Telegram]
  AIProvider[Hosted or local AI services]

  Customer -->|Find counsel, manage cases, pay, learn| System
  Lawyer -->|Manage profile, cases, schedule and services| System
  Staff -->|Review, configure, moderate and reconcile| System
  Public -->|Discover, contact and view public content| System
  System <-->|Intent, callback and payment status| Gateway
  System -->|Messages and alerts| Comms
  System <-->|Prompts, retrieval and generation| AIProvider
```

### 2.2 Container view

```mermaid
flowchart LR
  Browser[Browser]
  SPA[React SPA<br/>Vite, React Router]
  API[Flask API<br/>REST / JSON]
  WS[Socket.IO<br/>consultation + notifications]
  Mongo[(MongoDB<br/>primary records)]
  Redis[(Redis<br/>cache, flags, broker, results)]
  Beat[Celery Beat<br/>periodic scheduler]
  Worker[Celery workers<br/>async jobs]
  Files[Local / object storage<br/>uploaded files and media]
  Pay[Payment providers<br/>AddisPay, Chapa, Stripe, Telebirr]
  Msg[Email / SMS / Telegram providers]
  AI[Gemini / local AI and retrieval]

  Browser --> SPA
  SPA -->|HTTP + bearer JWT| API
  SPA <-->|Socket.IO| WS
  API --> Mongo
  API --> Redis
  API --> Files
  API --> Pay
  API --> Msg
  API --> AI
  API -->|enqueue tasks| Redis
  Beat -->|schedule tasks| Redis
  Redis --> Worker
  Worker --> Mongo
  Worker --> Files
  Worker --> Msg
  Worker --> AI
```

The diagram describes logical responsibilities, not a guaranteed production topology. The app and Socket.IO are initialized in the same Flask process in `backend/app.py`; separate processes/hosts are deployment choices. Celery uses configured broker and result backend URLs, which default to separate Redis database numbers.

### 2.2 Backend request path

```mermaid
flowchart TD
  Req[HTTP request] --> Proxy[ProxyFix / CORS / security headers]
  Proxy --> MW[Request middleware<br/>JWT context, request context]
  MW --> Guard[Role / permission decorator]
  Guard --> Route[Flask Blueprint route]
  Route --> Schema[Schema / input validation where used]
  Schema --> Service[Domain service]
  Service --> Model[Model helpers and/or direct collection access]
  Model --> DB[(MongoDB)]
  Service --> Ext[External integration or Redis]
  Route --> Resp[Standard JSON response]
  MW -. exceptions .-> Err[Global error handler]
  Err --> Resp
```

The service/model separation is not uniform: many route groups call a service, while some routes access MongoDB collections directly. Treat the diagram as the common path, not a strict rule enforced in every module.

## 3. Technology and runtime components

| Area | Implementation in this repository |
|---|---|
| Web frontend | React 19, Vite, React Router, Tailwind CSS, lucide-react |
| Client state/data | Zustand persisted stores; TanStack Query; Axios API client |
| Localization | i18next / react-i18next; English (`en`) and Amharic (`am`) locale JSON |
| Backend | Python 3.11+, Flask, Flask blueprints, Marshmallow schemas in applicable routes |
| Database | MongoDB via synchronous PyMongo helpers; ObjectId identifiers and document records |
| Cache / coordination | Redis client; feature-flag state; Flask-Limiter storage; Celery broker/backend configuration |
| Realtime | Flask-SocketIO / python-socketio; consultation and notification channels |
| Background work | Celery workers and Celery Beat periodic schedule |
| Payments | Adapter interface supports Chapa, Stripe, and Telebirr; AddisPay has a separate service/config integration |
| Communications | Email, SMS, and Telegram integrations |
| AI/document processing | Gemini client, local/RAG service modules, PDF/DOCX/image extraction libraries |
| File storage | Configurable local storage and S3/MinIO-related configuration/dependencies |

The dependency manifests are `backend/requirements.txt`, `backend/pyproject.toml`, and `frontend/package.json`. The requirements file is broad and not fully pinned; the `pyproject.toml` declares a smaller core dependency set. Verify the actual installed environment separately when reproducible builds are required.

## 4. Repository map

```text
backend/
  app.py                       Flask application factory and component registration
  api/v1/                      REST blueprints, including public and AI routes
  config/                      base, development, production, and testing settings
  core/                        database, auth, RBAC, middleware, errors, audit, cache,
                               files, money, validation, pagination, and security helpers
  integrations/                gateways, email, SMS, Telegram
  jobs/                        Celery task modules, beat schedule, worker bootstrap
  migrations/                  index creation, seeds, and data backfills
  models/                      MongoDB collection/domain persistence helpers
  realtime_ws/                 Socket.IO setup and event channels
  schemas/                     request/response validation schemas
  services/                    domain logic; includes ai/, rag/, and public/ subpackages
  tests/                       unit and integration test directories
  static/, storage/            local static/upload and file areas in this checkout
frontend/
  src/App.jsx                  app shell, router lifecycle, global UI providers/hooks
  src/api/                     Axios client, endpoint modules, query keys and types
  src/hooks/                   auth, permission, socket, upload, notification, query hooks
  src/lib/                     shared formatting, validation, i18n, SEO, diagnostics helpers
  src/locales/                 English and Amharic locale resources
  src/platform/                authenticated application routes, layouts, and role modules
  src/public-site/             public routes, layouts, and visitor-facing pages
  src/shared/                  shared UI, forms, tables, feedback, maps, and utilities
  src/socket/                  client socket and consultation event channels
  src/store/                   auth, UI, notification, impersonation, payment-toggle stores
docs/
  README.md                    documentation entry point
  SYSTEM_DESIGN_ARCHITECTURE.md this document
```

`backend/api.bak.*`, `backend/services.bak.*`, `backend/venv/`, logs, and local storage are present in the working tree. They are not treated here as canonical source modules. Avoid using backups or generated/runtime files as the basis for production design decisions.

## 5. Frontend architecture and user modules

### 5.1 Application composition

`frontend/src/main.jsx` mounts the React application and installs TanStack Query. `frontend/src/App.jsx` owns the browser router, error boundary, global toast/tooltips, language/theme synchronization, Socket.IO lifecycle, and payment-toggle synchronization. Routes are split between `/` public pages and `/app/*` platform pages. Many platform pages are lazy-loaded; public route pages are also selectively lazy-loaded.

The Axios client (`frontend/src/api/client.js`) adds the bearer access token from the Zustand auth store, the selected language, and a request ID. It normalizes API failures and clears client auth on an application 401. Feature-level endpoint modules under `frontend/src/api/endpoints/` keep resource calls organized. Query hooks/cache keys live in `frontend/src/hooks/queries/` and `frontend/src/api/queryKeys.js`.

### 5.2 Public site

The public route tree includes home/about, features, pricing, services, how-it-works, customer/lawyer information, trust, FAQ, contact, terms/privacy, learning, lawyer search and profiles, events, media/podcasts, courses, and public certificate verification. Login, registration, forgot-password, and reset-password are also routed from the public site layout. Anonymous course catalog, course detail, and certificate verification reads use `/api/v1/public/courses`; authenticated authoring and learner operations use `/api/v1/courses`.

### 5.3 Authenticated platform modules

| Module | Primary user-facing capabilities |
|---|---|
| Dashboards | Admin, customer, lawyer, support, finance, and moderator summaries |
| Identity and profiles | Login/session, profile editing, MFA/password pages, role-aware navigation |
| Cases | Create, browse, and manage case records and related events/notes |
| Appointments | Booking, availability, calendar/list/detail, rescheduling and reminders |
| Documents | Upload, organize, view, version/share and access-control workflows |
| Consultations | Consultation requests and real-time room experience |
| Lawyer services | Offerings, service requests, request management and detail |
| KYC / credentials | User submission and lawyer credential workflows/queues |
| Financial | Invoices, payment initiation/history, wallet, transfers, refunds, withdrawals |
| Discovery and reputation | Search, favorites, ratings and moderation surfaces |
| Learning and media | Courses, lessons, quizzes, enrollments/certificates, events, podcasts/media |
| Engagement | Notifications, loyalty points/tiers, support workflows |
| Administration | Users, RBAC, settings, payment toggle, wallets, audit logs, templates, AI controls, legal library, contact messages |
| AI workspace | Ask/research, document analysis, case summaries, drafts, intake and specialized tools |

Route access is guarded by `ProtectedRoute`, `RoleRoute`, and `PermissionRoute`. Frontend route guards improve navigation and user feedback; backend route decorators remain the authorization boundary.

## 6. Backend modules and API surface

Flask's `create_app()` in `backend/app.py` configures dependencies and registers blueprints. The normal REST prefix is `/api/v1`. Health endpoints are `/health`, `/ready`, and `/live` at the root. Public blueprints are registered from `backend/api/v1/public/`; the rest of the routes are registered explicitly in the app factory.

| API area / prefix | Domain responsibility |
|---|---|
| `/api/v1/auth` | Registration/login/session and password/MFA-related endpoints |
| `/api/v1/users`, `/roles`, `/permissions`, `/settings`, `/admin` | Accounts, roles, permissions, configuration, administration and analytics |
| `/api/v1/kyc`, `/credentials` | Identity and professional credential workflows |
| `/api/v1/cases`, `/appointments`, `/documents`, `/consultations` | Core legal matter and client-service workflows |
| `/api/v1/lawyers`, `/search`, `/service-offerings` | Lawyer discovery, search and service commerce |
| `/api/v1/invoices`, `/payments`, `/wallets`, `/withdrawals` | Billing, collection, balances, payouts and related operations |
| `/api/v1/loyalty`, `/ratings`, `/notifications`, `/notifications_temp` | Retention, feedback, notifications and message templates |
| `/api/v1/events`, `/media`, `/courses` | Education and content products |
| `/api/v1/ai` plus AI blueprints under `/api/v1` | AI workspace and specialized public/admin/research/consultation/translation/lawyer/prediction endpoints |
| `/api/v1/lawyer/dashboard`, `/customer/profile` | Role-specific dashboard/profile endpoints |
| `/api/v1/telegram`, `/legal-documents` | Telegram integration and legal document library |
| Public blueprints | `/api/v1/public/...` endpoints for public lawyers/services/courses/events/media/metadata/contact; course catalog/detail/verification are under `/api/v1/public/courses` |

Individual endpoint paths, HTTP methods, schemas, authorization decorators, and response shapes are defined in each blueprint. The table intentionally summarizes route families rather than duplicating a generated OpenAPI specification.

### 6.1 Request and response conventions

- Most JSON responses use `core.response.success()` and have `{ "success": true, "data": ... }`, with optional `message` and `meta` fields.
- Error responses generally have `{ "success": false, "error": { "code", "message", "details" } }` and are produced by global handlers in `core/error_handlers.py`.
- `core.pagination` and response helpers provide page-based metadata, although not every route is paginated uniformly.
- IDs are commonly MongoDB ObjectIds serialized as strings; timestamps are generally UTC-aware datetimes serialized as ISO strings.
- Marshmallow schemas exist for several domains; validation is not guaranteed to use one shared mechanism in every route.

## 7. Domain modules and persistence map

MongoDB collection names are centralized in `backend/core/collections.py`; persistence helpers live under `backend/models/`. MongoDB is schemaless at the database level, with domain validation implemented in routes, schemas, models, and services. Some collections embed small child records (for example, replies or payment/provider details) while other relationships use IDs.

| Domain | Representative collections / model files |
|---|---|
| Identity and access | `users`, `roles`, `permissions`, `role_permissions`, `user_roles`; `user.py`, `role.py`, `permission.py` |
| Profiles and verification | `lawyer_profiles`, `customer_profiles`, `kyc_verifications`, `lawyer_credentials`, `credential_verifications`, `lawyer_publications` |
| Legal work | `cases`, `case_categories`, `case_notes`, `case_timeline_events`, `appointments`, `availability_slots`, `consultations`, `consultation_messages`, `consultation_transcripts` |
| Files and library | `documents`, `document_folders`, `document_versions`, `document_shares`, `document_access_logs`, `legal_documents`, `legal_categories` |
| Money | `invoices`, `payments`, `refunds`, `wallets`, `wallet_transactions`, `withdrawal_requests`, `ledger_balances`, `payment_toggle_logs`, payment/audit logs |
| Marketplace and engagement | `service_offerings`, `service_requests`, `ratings`, rating responses/moderation/reports, `favorite_lawyers`, `search_history`, `support_tickets`, `contact_messages` |
| Notifications | `notifications`, `notification_templates` |
| Learning and media | `courses` and course modules/lessons/enrollments/progress/quizzes/attempts/certificates/ratings; events/registrations/certificates; media content/categories/bookmarks/playlists; podcasts/episodes |
| Loyalty | `loyalty_profiles`, `loyalty_tiers`, `loyalty_rules`, `loyalty_transactions`, processed event records |
| AI and retrieval | `ai_document_analysis`, `ai_case_summaries`, `ai_drafts`, `ai_match_scores`, `ai_embeddings`, `ai_query_logs`, `ai_module_configs`, `ai_usage_events`, `shared_legal_corpus`, `ai_predictions` |
| Platform operations | `settings`, `audit_logs` |

The collection list is broader than any one deployment's active use. No relational ER diagram is implied; inspect the relevant model/service before relying on a specific field or relationship.

### 7.1 Indexes and migrations

`backend/core/database.py` contains an `ensure_indexes()` helper; `backend/migrations/create_indexes.py` invokes it. Other migrations seed roles, permissions, settings, categories, notification templates, AI modules and loyalty rules/tiers, and backfill credential storage modes. These are explicit scripts; this repository does not show a migration runner automatically applying every script on deploy. Run the appropriate migration/seed process deliberately for each environment.

## 8. Important workflows and data flows

### 8.1 Authentication and authorization

1. The frontend stores session/token state in the persisted Zustand auth store (`cfh-auth`).
2. The Axios client sends the access token as `Authorization: Bearer ...`.
3. Backend middleware decodes the JWT and attaches user ID, roles, permissions and user type to Flask request context.
4. Route decorators such as `require_role` and `require_permission` enforce backend access.
5. Frontend route guards use role/permission state to render or redirect; they do not replace server enforcement.

JWT creation and decoding are in `backend/core/security.py`. The permission helper currently reads permission codes from the decoded JWT. This means permission changes may not take effect in an already-issued token until token renewal/expiration unless a route uses another check.

### 8.2 Legal case and service delivery

Customers discover a lawyer or offering, create a case/request, and can book an appointment or consultation. The backend routes delegate domain operations to relevant services, which write MongoDB records and may emit notifications/audit events. Document upload and sharing connect case work to file records and access controls. Consultations can use Socket.IO for presence and realtime messages; persisted consultation data is represented by consultation/message/transcript models.

### 8.3 Payment and wallet

1. A payment request is validated against the invoice, payer, outstanding amount, and global payment feature flag.
2. Wallet payments debit internally and then finalize the payment/invoice state.
3. Gateway payments create an intent through the selected adapter, persist a pending payment, and return the gateway handoff information.
4. Provider callback/webhook or a periodic poller passes payment status to the payment service.
5. Successful settlement updates payment and invoice records; wallet reconciliation runs as a Celery job.

Payment amounts use minor currency units in service APIs (`amount_minor`). The current payment adapter factory maps card to Stripe or Chapa, mobile money to Telebirr or Chapa, and bank to Chapa; AddisPay code/configuration is separate. Payment toggle state is cached/propagated through Redis and a Socket.IO broadcast path. Provider callback/signature and production behavior depend on deployment configuration and the active route/service path.

### 8.4 Notifications and realtime

The client connects to Socket.IO with an auth payload and listens via hooks/stores. The server authenticates the socket JWT and joins the user's `user:<id>` room. Notification delivery can be queued for Celery; consultation events use consultation-specific realtime channels. Socket.IO is initialized with the app's configured CORS origins.

### 8.5 AI and document workflows

The AI API surface is divided among general AI routes and dedicated public/admin/research/consultation/translation/lawyer/predictive blueprints. `backend/services/ai/` and `backend/services/rag/` contain orchestration, module configuration, guardrails, ingestion, chunking/embedding, retrieval, generation and domain-specific workflows. Document/transcript work can be delegated to Celery. Providers and local models are selected through configuration/service code; availability is environment-dependent. AI output should be treated as assistance and reviewed by a qualified human before use in legal decisions.

## 9. Background processing

Celery is configured in `backend/jobs/celery_app.py`. Redis is configured as broker and result backend; workers bootstrap MongoDB, Redis/feature flags and optional local AI services in `jobs/_bootstrap.py`. JSON is the accepted task/result serializer, task execution has time limits, and task routing separates notifications, finance, AI and media queues.

| Task family | Purpose |
|---|---|
| Scheduled toggle | Apply scheduled payment toggle changes |
| Appointment reminder | Find upcoming appointments and send reminders |
| Notification dispatcher | Deliver queued notifications |
| Wallet reconciliation | Reconcile wallet/accounting state |
| Payment status poller | Poll pending gateway payments |
| Document/transcript analysis | Process analysis/transcription tasks asynchronously |
| Loyalty sync / tier recalculation | Award/recompute loyalty data |
| Rating aggregation | Refresh aggregate rating values |
| Audit archiver | Archive older audit records |
| Media transcoding | Process media assets |
| Event status updater | Complete expired events |

Celery Beat schedule intervals are defined in code. Run a worker and a single Beat scheduler in the target environment; the repository does not include a deployment supervisor definition that enforces this topology.

## 10. Security and privacy boundaries

Implemented controls include bearer JWT authentication, role/permission decorators, input schemas in applicable endpoints, CORS configuration, Flask-Talisman headers, rate-limiter setup, payment feature gates, audit helpers, document access/share records, and webhook verification support in provider integrations.

Security-sensitive behavior that operators should verify against their actual environment:

- `frontend/src/store/authStore.js` persists access and refresh tokens in browser local storage. This is the current client implementation and affects the threat model for cross-site scripting.
- `frontend/src/api/client.js` currently sets the API origin to `http://localhost:5000/api/v1`; it does not use a Vite API-base environment variable. The socket client does read `VITE_WS_URL` / `VITE_API_BASE_URL`. A deployed browser build therefore needs an explicit client configuration change before it can target a non-local API.
- Backend permission checks consume permission claims from JWTs. Define token lifetime/revocation expectations when changing roles or permissions.
- `WEBHOOK_VERIFY_SIGNATURE` defaults to false in base config. Enable and validate the applicable provider signature settings in production before accepting callbacks.
- `install_debug_trace(app)` is installed by the app factory. Review what request bodies/headers are recorded, retention, and access controls before processing sensitive personal or legal data in production.
- The Socket.IO singleton is initially constructed with permissive origins, then `init_socketio()` reinitializes it from app CORS configuration. Confirm the effective origins for the deployed Flask app and avoid wildcard origins where credentials or sensitive events are involved.
- No production container, reverse-proxy, TLS termination, secret-management, backup, or infrastructure-as-code files are present in this repository snapshot. Those responsibilities need a separately maintained deployment runbook.

Do not put real credentials in documentation or commit `.env` files. Configure secrets through the environment/secret manager and rotate any credential that has been exposed.

## 11. Configuration and environment

Configuration classes are in `backend/config/`; values are read from environment variables and `.env` files. Do not copy local `.env` contents into docs. Major setting families include:

| Family | Examples / purpose |
|---|---|
| App | `APP_NAME`, version constants, Flask secret key |
| MongoDB | `MONGO_URI`, `MONGO_DB_NAME`, connection pool sizing |
| Redis/Celery | `REDIS_URL`, `CACHE_REDIS_URL`, `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND` |
| JWT | `JWT_SECRET_KEY`, access and refresh token durations |
| Payments | AddisPay base URL/API key/webhook secret/callback URLs; provider credentials; payment toggle default |
| Browser/API | `CORS_ORIGINS`, frontend redirect URLs; frontend currently has hardcoded REST base as noted above |
| Storage | `STORAGE_BACKEND`, local root/path, and provider credentials for object storage |
| AI | Gemini credentials/model options and local model paths/flags used by AI services |
| Messaging | SMTP/email, SMS provider and Telegram configuration |
| Operations | log level/format, audit, rate limits, pagination defaults |

`DevelopmentConfig`, `ProductionConfig`, and `TestingConfig` exist. The production class enables secure session cookie settings and sets production logging; the API's token transport is bearer-header based. Base configuration includes development-oriented fallback secrets, so those must be overridden in a real deployment.

## 12. Running and validating locally

The repository has no root-level compose file or deployment launcher. A local developer generally needs Python 3.11+, Node/npm, MongoDB, and Redis; external payment, email, AI, and storage features need their corresponding credentials or local substitutes.

Typical commands (run from the named directory):

```bash
# Backend
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python app.py

# Celery worker (separate terminal, backend directory and same environment)
celery -A jobs.celery_app.celery worker --loglevel=info

# Celery Beat (one scheduler process)
celery -A jobs.celery_app.celery beat --loglevel=info

# Frontend (separate terminal)
cd frontend
npm install
npm run dev
```

The backend app runs on port `5000` in its direct `__main__` path; Vite commonly serves port `5173`. Verify `.env` values, MongoDB connectivity, Redis connectivity, and frontend API origin before exercising workflows. Backend tests are under `backend/tests/`; frontend scripts include `npm run lint` and `npm run build`. These commands are documented, not executed as part of this architecture review.

## 13. Health, observability, and operations

- `/live` reports process liveness; `/ready` checks MongoDB readiness; `/health` reports MongoDB status.
- Structured/log formatting is selected by `LOG_FORMAT`; logging setup is in `backend/core/logger.py`.
- Request IDs and debug traces are attached by middleware/debug trace setup.
- Audit records are supported by `core/audit.py` and domain services.
- Celery worker/beat logs and application logs are written under `backend/logs/` in this checkout; production log shipping/retention is not defined here.
- Redis health is not included in the shown `/health` check; external integrations have their own runtime failure behavior.

Operational runbooks should define MongoDB backup/restore and index rollout, Redis persistence/availability, Celery queue monitoring/retry handling, media/file backup, log retention, secret rotation, payment reconciliation, and incident response.

## 14. Architecture boundaries and follow-up items

These items are visible in code and should be considered during maintenance; they are not claims that the application is unavailable:

1. **Deployment configuration:** browser REST API origin is hardcoded to localhost while the socket supports Vite environment variables. Introduce one documented deployment-time API base before deploying the SPA to another origin.
2. **Authorization freshness:** permissions are carried in access JWTs. Document token expiry/refresh and permission-change behavior, or add a revocation/freshness strategy if immediate revocation is required.
3. **Persistence patterns:** PyMongo is the active connection helper, while requirements also include MongoEngine, Beanie and Motor. Standardize the persistence path and schemas over time to reduce ambiguity.
4. **Application composition:** `main.jsx` and `App.jsx` each instantiate/provide a TanStack Query client. Review which provider should own the canonical cache so cache invalidation and debug tracing use the same client.
5. **API consistency:** route authorization, validation, pagination and service-layer use vary by blueprint. Keep an endpoint inventory/OpenAPI description aligned with the implementation.
6. **Production topology:** deployment manifests and infrastructure configuration are absent. Define process counts, reverse proxy, Socket.IO scaling/message queue, worker queues, secrets, backups, and monitoring outside this repository or add them here.
7. **Sensitive tracing:** inspect request-body logging and retention before production use with legal documents, identity data or payment metadata.

## 15. Key source files

| Concern | Source |
|---|---|
| Flask factory and registration | `backend/app.py` |
| Configuration | `backend/config/` |
| MongoDB and collections | `backend/core/database.py`, `backend/core/collections.py` |
| JWT, request middleware, RBAC | `backend/core/security.py`, `backend/core/middleware.py`, `backend/core/permissions.py` |
| Common API responses/errors | `backend/core/response.py`, `backend/core/error_handlers.py` |
| Domain persistence and business logic | `backend/models/`, `backend/services/` |
| REST blueprints | `backend/api/v1/` |
| Workers and schedule | `backend/jobs/` |
| Providers | `backend/integrations/` |
| Socket server | `backend/realtime_ws/` |
| Frontend entry and router | `frontend/src/main.jsx`, `frontend/src/App.jsx`, `frontend/src/routes/` |
| Frontend API and state | `frontend/src/api/`, `frontend/src/store/`, `frontend/src/hooks/` |
| Frontend translations | `frontend/src/locales/en.json`, `frontend/src/locales/am.json` |

## 16. Glossary

| Term | Meaning |
|---|---|
| RBAC | Role-based access control; the code also supports per-permission guards |
| KYC | Identity verification workflow |
| Minor currency unit | Integer amount unit used in payment APIs to avoid floating-point money arithmetic |
| RAG | Retrieval-augmented generation over indexed legal/document content |
| Socket.IO room | Server-side event group used to target a user or consultation participants |
| Feature flag | Runtime switch, including the global payment enable/disable toggle |
| Blueprint | Flask's route-registration unit, used to group API endpoints by domain |
