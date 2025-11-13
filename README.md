# Crypto Opportunities App

This is a small Node.js + Express app that analyzes cryptocurrencies and displays trading opportunities. It fetches price data (via CCXT/Indodax), calculates technical indicators (SMA/EMA/RSI/MACD/Bollinger/Ichimoku), and provides an interactive frontend.

## Requirements
- Node.js 18+ (recommended)
- npm
- Docker & Docker Compose (optional, for containerized run)
- MongoDB (if not using Docker Compose)

## Quick start (local node)
1. Install dependencies

```powershell
npm install
```

2. Start MongoDB (if you have a local instance) or set `MONGODB_URI` env var.

3. Run the server

```powershell
# Windows PowerShell
$env:MONGODB_URI='mongodb://127.0.0.1:27017/cryptoapp'
node server.js
```

4. Open the app

- http://localhost:3001
- Health check: http://localhost:3001/api/health
- Opportunities: http://localhost:3001/api/opportunities

## Docker Compose (recommended for quick setup)
This repository includes a `docker-compose.yml` that runs the app and a MongoDB service.

From the project root run:

```powershell
docker-compose up --build
```

Docker Compose will:
- Build the app image
- Start a `mongo` service
- Seed the database on first run with default cryptocurrencies
- Expose the app on port `3001`

Health check URL (container):
- `http://localhost:3001/api/health` (used by docker-compose healthcheck)

## Debug endpoint
A debug endpoint is available to return raw technical arrays and scoring details (useful for tuning indicators):

```
GET /api/technical-debug/:symbol
```

Example:
```
http://localhost:3001/api/technical-debug/BTC/IDR
```

This returns `technicals` (including `ichimoku` arrays), `signals`, `opportunityScore`, `category`, and recent `priceData`.

## Frontend
- The frontend is served from `public/`.
- Use the Indodax search to prefill the add form, then add to MongoDB.
- Cards are keyboard accessible (tab to card, press Enter or Space to open details).

## Notes
- The debug endpoint may return large JSON payloads; avoid using in production unless necessary.
- If Indodax or MongoDB is unreachable, the server falls back to simulated/dummy data to keep the UI functional.

If you want I can also add more docs (example curl calls, env examples) or a small CONTRIBUTING section.