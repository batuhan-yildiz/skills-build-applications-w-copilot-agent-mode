# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

- Presentation tier decision: Keep route components in `octofit-tracker/frontend/src/pages`, shared HTTP behavior in `octofit-tracker/frontend/src/api`, and reusable visual markup in `octofit-tracker/frontend/src/components`. Each page will own loading, empty, success, and accessible error presentation while consuming normalized responses from the shared client.
- Logic tier decision: Keep Express route handlers thin and place reusable validation, aggregation, and workout-selection behavior in `octofit-tracker/backend/src/services`. Routes will translate domain outcomes into JSON responses and deliberate 4xx statuses; they will not expose Mongoose cast errors.
- Data tier decision: Define Mongoose schemas for users, teams, activities, and workouts in `octofit-tracker/backend/src/models`, with required fields and ObjectId references. Preserve unrelated existing seed records and make seed fixture updates idempotent.
- Activity tracking approach: Validate body fields and ObjectId-shaped references before querying; require existing user and team records. Compute positive points and set `occurredAt` for server-created activities, then return the same JSON shape for create and list operations.
- Team management approach: Require `name` and `mascot`, default `members` to an empty array, accept existing member ObjectIds, and return team names, mascots, and member IDs consistently in create and list responses.
- Leaderboard approach: Aggregate activity `points` by team, sum them, sort highest first, and add a 1-based `rank` to each `{ teamName, totalPoints, rank }` entry.
- Workout suggestions approach: Resolve a case-normalized seeded user's email, derive the user's primary focus from recent activity or `fitnessGoal`, select matching workouts, and include a human-readable reason tied to the activity or goal. Return a deliberate 4xx for unknown users.

## Test plan

- Run data contracts first: `npm run test:data --prefix octofit-tracker/backend`
  - This verifies required Mongoose fields, references, defaults, and seed idempotency. Failures here mean the data tier is incomplete or has no representative seed fixtures.
- Implement only the data changes needed for the next failing assertion, then rerun this command before moving outward.
- Run API contracts second: `npm run test:api --prefix octofit-tracker/backend`
  - This verifies activity/team create/list behavior, deliberate 4xx input handling, leaderboard ranking, and workout lookup. Failures indicate missing routes/services or contract mismatches at the logic tier.
- Implement the thinnest route/service slice that makes a focused API test pass, then rerun this command.
- Run frontend contracts third: `npm test --prefix octofit-tracker/frontend`
  - This verifies route rendering, shared API requests, loading and empty states, accessible alerts, and seeded-user workout requests. Failures indicate presentation or API-client contract gaps.
- Implement one page or shared UI behavior at a time, rerunning the frontend suite after each coherent slice.
- Run backend compilation: `npm run build --prefix octofit-tracker/backend`
  - This validates TypeScript and catches route, service, model, or package integration errors that runtime tests may not expose.
- Run frontend compilation and bundling: `npm run build --prefix octofit-tracker/frontend`
  - This validates TypeScript, React/Vite integration, route imports, and production bundling.
- Finish with `npm run test:data --prefix octofit-tracker/backend`, `npm run test:api --prefix octofit-tracker/backend`, and `npm test --prefix octofit-tracker/frontend` in that order. Do not report the tier complete until all targeted suites and builds pass.
