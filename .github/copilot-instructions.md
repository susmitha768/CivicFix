# CivicFix development guidelines

- Keep the React + TypeScript frontend in `client/` and the Express + TypeScript API in `server/`.
- Keep PostgreSQL migrations in `database/migrations/`; schema changes must be versioned.
- Validate untrusted input at the API boundary. Do not rely on frontend validation for security.
- Enforce role, record ownership/assignment, and allowed status transitions on the server.
- Store passwords as secure hashes; never commit secrets or real credentials. Read configuration from environment variables.
- Use parameterized SQL queries. Keep database access out of route handlers.
- Do not claim a feature is implemented unless it has code and tests. Explain setup and testing in beginner-friendly language.
