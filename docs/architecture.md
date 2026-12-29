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

Record your plan here before editing code.

- Presentation tier decision: Keep each capability route focused in `src/components`; use the shared API client module for relative `/api` requests and the shared capability card pattern for accessible loading, empty, and error states.
- Logic tier decision: Keep Express routes as thin HTTP adapters and implement validation, linking, aggregation, and recommendation behavior in `src/services/octofitService.ts`.
- Data tier decision: Define required fields and relationships in Mongoose models under `src/models`; seed representative, idempotent fixtures through `src/scripts/seed.ts` without removing unrelated records.
- Activity tracking approach: Validate body fields before querying; require existing well-formed user and team IDs, create the activity with submitted links and type/minutes, and compute positive points plus `occurredAt` in the service.
- Team management approach: Require a name and mascot, default `members` to an empty array, validate member ObjectIds, and return/aggregate the team name, mascot, and member IDs.
- Leaderboard approach: Aggregate `Activity` points by team, sort descending, attach team names, and assign a 1-based rank to each returned entry.
- Workout suggestions approach: Resolve the user by email, derive the primary focus from their recent activity type or fitness goal, select matching workouts, and include a reason based on that activity or goal; return a deliberate `4xx` for unknown users.

## Test plan

Record the commands you run and what each failure means.

- Data-tier command: `npm run test:data --prefix octofit-tracker/backend`
  - Start here. Failures mean required Mongoose fields, relationships, defaults, or idempotent seed behavior are incomplete.
- API command: `npm run test:api --prefix octofit-tracker/backend`
  - Run after data contracts pass. Failures mean activity/team validation, leaderboard aggregation, or personalized workout logic is incomplete; invalid IDs must produce `4xx`, never cast-error `500`s.
- Frontend command: `npm test --prefix octofit-tracker/frontend`
  - Run after API contracts pass. Failures mean route rendering, API loading states, empty states, accessible errors, or the seeded-user workout request is incomplete.
- Backend build command: `npm run build --prefix octofit-tracker/backend`
  - Run after API implementation to catch TypeScript and Express typing errors.
- Frontend build command: `npm run build --prefix octofit-tracker/frontend`
  - Run after presentation implementation to verify React and Vite compilation and production bundling.

Smallest implementation order: add or complete data schemas and seed behavior, implement API validation and aggregation, then replace frontend placeholders with API-backed accessible states. Rerun each tier test before moving to the next tier.
