# Running Crypto Opportunities App with Docker

This project can be run using Docker and Docker Compose. The compose file starts two services:

- `mongo` - MongoDB server (data persisted in a named volume)
- `app` - Node.js application

Prerequisites
- Docker Engine (Desktop or Engine)
- Docker Compose (v2 integrated in Docker Desktop or standalone)

Quick start (from project root)

PowerShell:

```powershell
# Build images and start services in foreground
docker compose up --build

# Or run in detached mode
docker compose up --build -d

# View logs
docker compose logs -f app

# Stop
docker compose down
```

Notes
- The app service is configured to connect to MongoDB using the URI: `mongodb://mongo:27017/cryptoapp`.
- To change the MongoDB connection string, edit `docker-compose.yml` environment `MONGODB_URI` or set it in your environment and pass via `docker compose run -e MONGODB_URI=...`.
- For local development with live reload, consider uncommenting the `volumes` section in `docker-compose.yml` and use `nodemon` (install devDependencies and run npm run dev).

Security
- This compose file is intended for local development/testing. For production, secure MongoDB with authentication, TLS, and proper backups.
