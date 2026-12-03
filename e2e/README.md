# Portal end-to-end tests

Playwright + TypeScript using the Screenplay pattern. The first journey logs in as
admin, creates a project for a new client, creates a USD estimate, sends it, and
checks Mailpit for the intended recipient, estimate details, approval link, and
PDF attachment. Creating a client here means entering a new client/company on a
project; it does not create or invite a client login.

## Scenario 1: first local run

Run all commands from the repository root unless a block explicitly changes
folders. You need Docker running with Compose v2, and Node.js 24 with npm on your
machine for Playwright. The entire application (frontend, API, PostgreSQL, and
Mailpit) runs in Docker; only the test runner and Chromium run on your machine.
The first setup needs internet access to download images, packages, and Chromium.

### Start the application and seed the database

```sh
docker compose -f compose.local.yaml up --build -d --wait
# Run only once, against a fresh local database:
docker compose -f compose.local.yaml exec -e ALLOW_DEMO_SEED=true -e DEMO_PASSWORD=Local-demo-password-123 api npm run db:seed
```

The portal is at http://localhost:4200 and Mailpit at http://localhost:8025.
The seed creates `admin@kraken.local` with password `Local-demo-password-123`,
which the tests use by default. The seed refuses to run if users already exist;
if you already seeded this sandbox, continue with Scenario 2.

### Install Playwright locally and run the tests

```sh
npm --prefix e2e ci
# The subshell returns you to the repository root when installation finishes.
(cd e2e && npx playwright install --with-deps chromium)
npm run test:e2e
npm run test:e2e:report
```

Open the report URL printed in the terminal, then stop the report server with
Ctrl+C. On Linux, installing browser system dependencies may request sudo.
No root application `npm install` or host Angular/API process is needed.

## Scenario 2: return to the app and check new tests locally

Start the existing sandbox, preserving its database. Skip dependency installation
and seeding when they have already been completed:

```sh
docker compose -f compose.local.yaml up -d --wait
npm run test:e2e
npm run test:e2e:report
```

For a shorter feedback loop, choose one of these commands instead of the full run.
Replace the example spec path with your new test file (paths are relative to
`e2e/`):

```sh
# Run one test file.
npm --prefix e2e test -- tests/estimates/send-estimate.spec.ts
# Run tests whose titles match a substring or regular expression.
npm --prefix e2e test -- --grep "estimate"
# Watch the browser while running one file.
npm --prefix e2e run test:headed -- tests/estimates/send-estimate.spec.ts
# Step through a test with the Playwright Inspector.
npm --prefix e2e test -- tests/estimates/send-estimate.spec.ts --debug
# Open the interactive test runner.
npm --prefix e2e test -- --ui
# Check TypeScript and list discovered tests without running the browser.
npm --prefix e2e run typecheck
npm --prefix e2e test -- --list
```

Local test edits are picked up on the next run. Frontend and backend source edits
are mounted into the application containers and watched automatically. If the API
does not reload, restart it:

```sh
docker compose -f compose.local.yaml restart api
```

After application dependencies or Docker build inputs change, rebuild the app:

```sh
docker compose -f compose.local.yaml up --build -d --wait
```

After `e2e/package.json` or its lockfile changes, refresh the local test dependencies
(and the matching browser):

```sh
npm --prefix e2e ci
(cd e2e && npx playwright install --with-deps chromium)
```

When finished, stop the app while keeping the database for your next session:

```sh
docker compose -f compose.local.yaml down
```

Each local run leaves a uniquely named `E2E` client/project/estimate and its email
in the sandbox. It does not reset or delete existing data. Do not add `--volumes`
to the local shutdown command unless you intend to delete the sandbox database.

## Before deployment: verify the tests in Docker

Use this isolated check after your local tests pass. It builds the app and test
runner from the current working tree and runs Playwright inside Docker. This is a
local verification step; it does not deploy the app or test a deployed environment.
Only Docker with Compose is required for this check.

```sh
# Remove any previous E2E run before seeding a fresh temporary database.
docker compose -f compose.e2e.yaml down --volumes --remove-orphans
docker compose -f compose.e2e.yaml up --build -d --wait web
docker compose -f compose.e2e.yaml run --build --rm --no-deps e2e
# After the run (including failures):
docker compose -f compose.e2e.yaml down --volumes --remove-orphans
```

The `kraken-e2e` project uses its own temporary PostgreSQL database and Mailpit
inbox, with no published ports. It can run alongside `kraken-local` and does not
modify that sandbox or use `.env`/cloud credentials. Seed runs automatically once
per fresh stack. Always use the explicit Compose filename; do not merge it with
`compose.local.yaml`. Rebuild the E2E image on each verification run as shown above
so it includes your latest tests.

Test failure returns a nonzero exit status from `compose run`. If scripting the
commands, preserve that status when cleaning up. Database data disappears when
PostgreSQL stops. Reports and recordings persist on the host.

## Automatic verification before pushing

Install the repository's Git hooks once per clone (requires Git, Bash, Node.js,
and Docker with Compose v2):

```sh
npm run hooks:install
```

Then use `git push` normally. The pre-push hook exports each distinct pushed
commit into a temporary directory, starts an isolated Docker stack, checks E2E
TypeScript, and runs all browser tests. Uncommitted edits are excluded. Commit
`compose.e2e.yaml`, the E2E files, and your application changes before pushing;
a commit without the E2E configuration is rejected. Remote branch deletions
skip verification. The hook never pushes or commits on your behalf.

A failed build, startup, type check, or test blocks the push. Each run cleans up
its own containers and temporary database, leaving the manual sandbox untouched.
Local hooks can be bypassed and are not installed automatically in other clones;
CI checks are still needed to enforce a shared deployment gate. GitHub Actions
has not been changed to upload E2E artifacts or wait for E2E in this update.

To run the same verification manually against your current working tree,
including uncommitted files:

```sh
npm run test:e2e:verify
# Or verify a committed snapshot explicitly:
npm run test:e2e:verify -- HEAD
```

These checks preserve separate run folders in `e2e/artifacts/checks/`, named with
a UTC timestamp and commit (or `working-tree`). The command prints the exact
folder. Each completed browser run includes `report/index.html` and `results/`;
`services.log` records container logs, and `run.txt` identifies the tested source.
If setup fails before Playwright starts, there is no new HTML report for that run.
Older runs are retained and can be removed when no longer needed.

With host Playwright installed, view a particular run using its printed path:

```sh
npm run test:e2e:report -- /absolute/path/to/run/report
```

`npm run test:hooks` checks snapshot isolation, multiple refs, failures, cleanup,
and push rejection using temporary Git repositories and a Docker test double.
It does not contact your GitHub remote.

## Artifacts

- `e2e/artifacts/report/index.html`: HTML report with named steps and attachments.
- `e2e/artifacts/results/`: four milestone screenshots, final screenshot, video
  (`video.webm`), trace (`trace.zip`), and delivered-email JSON.

Successful and failed tests both retain video and trace. Artifacts are ignored by
Git. Direct Playwright runs replace the default report/results on the next run;
the pre-push verification keeps separate runs under `artifacts/checks/`.

View the report without installing Node on the host:

```sh
docker compose -f compose.e2e.yaml run --rm --no-deps \
  -p 127.0.0.1:9323:9323 e2e \
  npx playwright show-report /artifacts/report --host 0.0.0.0 --port 9323
```

Open http://localhost:9323. Stop the report server with Ctrl+C.

## Local test configuration

Defaults: portal `http://localhost:4200`, Mailpit `http://localhost:8025`, admin
`admin@kraken.local`, password `Local-demo-password-123`. Override credentials via
`E2E_ADMIN_EMAIL` and `E2E_ADMIN_PASSWORD`. `E2E_BASE_URL` and `E2E_MAILPIT_URL`
override local service addresses. Tests refuse non-local hostnames.

For application setup and troubleshooting, see [Local Docker development](../docs/README.md).

## Screenplay structure

- `fixtures/test.ts`: test-scoped admin actor, credentials, automatic local-service
  validation, and an `actorFor(name)` factory for additional isolated sessions.
- `config/environment.ts`: local URLs and role credentials.
- `screenplay/actor.ts`: shared Actor, Task, and Question contracts.
- `screenplay/abilities/`: browser and local-mail abilities.
- `screenplay/tasks/take-screenshot.ts`: reusable milestone attachments.
- `features/auth/tasks/`: login, with a success check shared by all roles.
- `features/projects/`: project data factory and project creation tasks.
- `features/estimates/`: estimate data factory, shared locators, tasks, and questions.
- `support/mailpit-client.ts`: reusable email polling and message retrieval.
- `tests/estimates/send-estimate.spec.ts`: business journey and outcome assertions.

### Adding a journey

Import `test` and `expect` from `fixtures/test.ts` so every journey receives the
local-service guard. Create fresh records with `buildProjectData()` and
`buildEstimateData({ project, ...overrides })`; compose feature tasks in the spec
and keep business assertions there. Tasks check completion of their own action.
Do not make one spec depend on data created by another spec.

The `admin` fixture starts unauthenticated: call `new LogIn(adminCredentials)`
explicitly. For a second user, call `await actorFor('Client')` and log that actor
in with `credentialsFor('client')`. Each factory call creates a separate browser
context and closes it after the test. The default `admin` page retains configured
Playwright screenshots, video, and traces. Additional manually created contexts
can use `TakeScreenshot`; they do not automatically inherit those recording settings.
Developer and client credentials can be overridden with
`E2E_DEVELOPER_EMAIL` / `E2E_DEVELOPER_PASSWORD` and
`E2E_CLIENT_EMAIL` / `E2E_CLIENT_PASSWORD`.

Add new feature folders when needed, reusing existing tasks and the Mailpit client.
Keep project inputs independent of estimate inputs. Extract shared assertion
helpers only when multiple journeys need the same business contract.

Prefer accessible labels/roles, unique data, and Playwright assertions over fixed
sleeps. Extend tasks and questions for additional journeys. Keep the Playwright
version in `package.json`, `package-lock.json`, and the Docker image tag aligned.

```sh
npm --prefix e2e run typecheck
npm --prefix e2e test -- --list
```

The E2E project has its own lockfile and browser dependencies so the application
and production Docker images do not install browser tooling.
