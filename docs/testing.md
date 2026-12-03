# Local testing

Start the Docker stack first using [the quick start](README.md). All commands below run Node tooling inside containers.

## Existing automated tests

Create a separate test database once per fresh Docker volume:

```sh
docker compose -f compose.local.yaml exec postgres createdb -U kraken_local kraken_test
```

If it already exists, skip that command. Run the backend suite:

```sh
docker compose -f compose.local.yaml exec -e TEST_DATABASE_URL=postgres://kraken_local:local-only-password@postgres:5432/kraken_test api npm test
```

The workflow tests create a unique schema, migrate it, create role accounts, exercise the API, capture SMTP locally, and remove the schema afterward. They do not use your manually seeded demo projects. Supplying TEST_DATABASE_URL is necessary; otherwise the database integration suite skips.

Build and check the combined landing/portal output in a disposable container:

```sh
docker compose -f compose.local.yaml run --rm --no-deps web sh -c 'npm run build:pages && npm run test:pages'
```

This container holds its generated output; no host dependencies or output folders are written. Rebuild images after editing `scripts` or `landing`, which are copied into the image rather than mounted.

## Manual end-to-end checks

1. Log in as admin and create a project, assign members, and create a ticket.
2. In a separate browser session, log in as the assigned developer and move the ticket.
3. Log in as the client and verify the change, add a comment, and upload a file.
4. Send an estimate as admin, inspect Mailpit, and approve as the intended recipient.
5. Create and accept an invitation through Mailpit.
6. Verify an unrelated client cannot access the project.

To repeat consumed invitations or approvals, create fresh records or reset the sandbox using the documented reset. Refreshing a browser does not reset persisted data. Database reset invalidates existing sessions, so sign in again afterward.

## Browser end-to-end tests (Playwright)

The [E2E project](../e2e/README.md) uses the Screenplay pattern. Its first test logs
in as admin, creates a project for a new client, creates and sends an estimate,
and verifies the email and PDF attachment in Mailpit. Screenshots, video, trace,
and an HTML report are retained on both passing and failing runs.

Run in a separate disposable Docker environment from the repository root:

```sh
docker compose -f compose.e2e.yaml down --volumes --remove-orphans
docker compose -f compose.e2e.yaml up --build -d --wait web
docker compose -f compose.e2e.yaml run --build --rm --no-deps e2e
# Clean up after either success or failure; artifacts remain on the host:
docker compose -f compose.e2e.yaml down --volumes --remove-orphans
```

This automatically seeds its own temporary database and uses its own Mailpit;
it does not reset the manual sandbox. Artifacts are in `e2e/artifacts/`.
See the E2E README for viewing the report and optionally testing your existing
localhost sandbox with host-installed Playwright.

The existing `landing/tests/browser_checks.py` remains a separate landing-page check.

## Estimate deletion coverage

- Unit tests in `server/test/delete-estimate.test.js` isolate deletion with database and audit test doubles. They cover audit details, missing estimates, and dependency failures.
- Integration cases in `server/test/workflow.test.js` use the real Express routes, authentication, PostgreSQL queries, constraints, and transactions. They cover admin-only deletion of draft/sent/approved estimates, persistence, revoked approval/PDF access, preserved project history, and rollback on an audit failure. Run the backend command above with `TEST_DATABASE_URL`; no database cases should be skipped.
- `e2e/tests/estimates/delete-estimate.spec.ts` checks the confirmation dialog at desktop/mobile sizes, cancellation, Escape, error recovery, and deletion after reload. Only the deliberate error response is stubbed; successful deletion uses the real API and database.

Run just the isolated unit tests:

```sh
docker compose -f compose.local.yaml exec api node --test server/test/delete-estimate.test.js
```

## Pre-push E2E check

Run `npm run hooks:install` once in each clone to enable automatic E2E verification
before `git push`. Failures block the push. The hook tests committed snapshots;
`npm run test:e2e:verify` tests your current working tree manually. Reports and
container logs remain in separate `e2e/artifacts/checks/` folders. See the
[E2E hook setup](../e2e/README.md#automatic-verification-before-pushing) for details.
