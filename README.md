# Hotel Rate Comparator

A production-minded full-stack TypeScript assessment solution. The React frontend sends a hotel search to an Express API, which starts a durable Temporal workflow. The workflow queries two supplier activities concurrently, tolerates partial failure, and returns the cheapest valid rate.

## Architecture

```text
React/Vite (5173)
       │ POST /api/search-hotels
       ▼
Express API + mock suppliers (4000)
       │ starts workflow
       ▼
Temporal Server (7233) ◄── Temporal Worker
                              ├── Supplier A activity ──► /supplierA/hotels
                              └── Supplier B activity ──► /supplierB/hotels
```

The workflow owns orchestration and deterministic selection. Network I/O stays in activities. Each supplier activity has a five-second start-to-close timeout and retries up to three times with exponential backoff.

## Prerequisites

- Node.js 20 or newer
- npm 10 or newer
- Docker Desktop (for the local Temporal development server)

## Run locally

```bash
npm install
copy .env.example .env
```

Start Temporal in one terminal:

```bash
npm run temporal:start
```

Start the API, worker, and frontend in another terminal:

```bash
npm run dev
```

Open <http://localhost:5173>. Temporal's local UI is available at <http://localhost:8233>.

On macOS or Linux, replace the Windows `copy` command with `cp .env.example .env`.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Run the frontend, API, and Temporal worker |
| `npm run dev:web` | Run only the React frontend |
| `npm run dev:api` | Run the API and mock suppliers |
| `npm run dev:worker` | Run only the Temporal worker |
| `npm run temporal:start` | Start the local Temporal server in Docker |
| `npm run temporal:stop` | Stop the local Temporal server |
| `npm test` | Run unit and workflow tests |
| `npm run test:unit` | Run fast validation and selection tests |
| `npm run test:workflow` | Run Temporal integration tests |
| `npm run typecheck` | Run strict TypeScript checks |
| `npm run build` | Type-check and build the frontend |

## API contract

### `POST /api/search-hotels`

Request:

```json
{
  "city": "Goa",
  "checkIn": "2027-01-10",
  "checkOut": "2027-01-12"
}
```

Successful result:

```json
{
  "hotel": {
    "hotelId": "A-101",
    "name": "Goa Garden Hotel",
    "price": 168,
    "currency": "USD",
    "supplier": "A"
  }
}
```

No rates is a successful search with `{ "hotel": null, "message": "No hotels found" }`. Invalid input returns HTTP 400. If both suppliers fail after retries, the API returns HTTP 502.

## Supplier simulations

Set `SUPPLIER_A_BEHAVIOR` or `SUPPLIER_B_BEHAVIOR` in `.env` to one of:

- `normal` — returns deterministic sample rates
- `slow` — responds after 2.5 seconds
- `timeout` — responds after 6.5 seconds, exceeding the activity timeout
- `empty` — returns an empty hotel list
- `error` — returns HTTP 503
- `flaky` — fails twice and then succeeds, demonstrating retries

The mock endpoints can also be called directly with a `behavior` query parameter.

## Tests

The unit suite covers validation, cheapest-rate selection, empty results, and deterministic tie-breaking. The Temporal workflow suite runs against the Temporal test environment and covers both cheaper-supplier paths, partial failure, empty responses, complete failure, and retry recovery.

## Assumptions and trade-offs

- Both suppliers return prices in the same currency; currency conversion is outside this assessment's scope.
- Mock supplier state is in memory and resets when the API restarts.
- The API waits for the workflow result to keep the client contract simple. A production system could return a search ID and expose polling or WebSocket updates.
- Client disconnects request workflow cancellation; Temporal then cancels outstanding activities.
