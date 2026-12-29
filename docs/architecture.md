# CivicFix architecture (foundation)

```mermaid
flowchart LR
  Citizen[Citizen] --> UI[React + TypeScript]
  UI -->|REST / JSON| API[Express API]
  API --> DB[(PostgreSQL)]
  Admin[Administrator] --> UI
  Staff[Department staff] --> UI
```

The browser is the presentation layer; it must not connect directly to PostgreSQL. Express is the trust boundary: it will validate inputs, authenticate callers, enforce role/ownership rules, apply workflow transitions, and call parameterized database queries. PostgreSQL stores normalized records and complaint history. Image bytes will use a file/object storage provider; PostgreSQL stores only attachment metadata and a storage key.

The API currently exposes liveness (`/api/health`) and database readiness (`/api/health/ready`) endpoints. The readiness check uses a shared PostgreSQL connection pool and runs `SELECT 1`; complaint and account workflows remain future milestones.
