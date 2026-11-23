# Runbook — ecomut

How to run, deploy, check and roll back the system. Commands run from the repository root unless noted.

## 1. What runs where

| Container | Port | Role |
|---|---|---|
| `ecommerce-mongo` | 27017 (local only) | MongoDB database, data stored in the `mongo-data` volume |
| `ecommerce-backend` | 5000 | Express API, `GET /health` for health checks |
| `ecommerce-frontend` | 3000 locally, 80 on the server | Nginx serves the web app and forwards `/api` and `/health` to the backend |

## 2. Environment variables

Set them in a `.env` file next to the compose file. Template: `.env.example`.

| Variable | Required | Meaning |
|---|---|---|
| `JWT_SECRET` | Yes (Docker) | Secret that signs login tokens. Use a new random value on a server: `openssl rand -hex 32` |
| `PAYMENT_MOCK_MODE` | No | Mock payment mode, default `success` |
| `PORT` | No | Backend port without Docker, default `5000` |
| `MONGO_URI` | No | MongoDB address without Docker |
| `DOCKER_MONGO_URI` | No | MongoDB address inside Docker, default `mongodb://mongo:27017/ecommerce` |

## 3. Run locally

With Docker:

```bash
cp .env.example .env
docker compose up --build -d
```

Open `http://localhost:3000`. Admin portal: `http://localhost:3000/#/admin`.

Without Docker: see Option A and Option B in `README.md`.

Stop the containers: `docker compose down`.
Stop and delete all data: `docker compose down -v`.

## 4. Deploy to the cloud (virtual machine with Docker)

The cloud provider is not fixed. Any Linux VM that can run Docker works (AWS EC2, GCP Compute Engine, Azure VM).

### 4.1 First-time server setup

1. Create a Linux VM and install Docker with the Compose plugin.
2. Open ports 22 (SSH) and 80 (web) in the firewall or security group.
3. Create the deploy folder, for example `/opt/ecomut`.
4. In that folder create `.env` with at least `JWT_SECRET=<random value>`.
5. Add an SSH key for the deploy user and keep the private key for GitHub.

### 4.2 GitHub setup

Create the environment `production` (Settings → Environments), then add these secrets:

| Secret | Value |
|---|---|
| `DEPLOY_HOST` | Server IP or domain |
| `DEPLOY_USER` | SSH user on the server |
| `DEPLOY_SSH_KEY` | Private SSH key of that user |
| `DEPLOY_PATH` | Deploy folder, for example `/opt/ecomut` |
| `GHCR_PULL_USER` | GitHub username that owns the token |
| `GHCR_PULL_TOKEN` | Personal access token with `read:packages` |

### 4.3 How a deploy happens

1. A push to `main` runs the CI workflow (`ci.yml`): lint, type check, tests, build.
2. If CI passes, the CD workflow (`cd.yml`) starts. If CI fails, nothing is deployed.
3. CD builds the backend and frontend images and pushes them to GitHub Container Registry. Each image gets two tags: the commit SHA and `latest`.
4. CD copies `docker-compose.prod.yml` to the server, pulls the new images and runs `docker compose up -d`.
5. CD calls `http://<DEPLOY_HOST>/health`. The job fails if there is no healthy answer after about 1 minute.

CD can also be started by hand: GitHub → Actions → CD → Run workflow.

### 4.4 Manual deploy on the server

```bash
cd /opt/ecomut
export IMAGE_PREFIX=ghcr.io/<owner>/<repository>   # all lowercase
export IMAGE_TAG=<commit sha or latest>
docker compose -f docker-compose.prod.yml pull
docker compose -f docker-compose.prod.yml up -d
```

## 5. Check that the system is healthy

```bash
curl -i http://<host>/health                      # expect 200 and {"status":"ok"...}
docker compose -f docker-compose.prod.yml ps      # backend should be "healthy"
docker compose -f docker-compose.prod.yml logs --tail=100 backend
```

Use `-f docker-compose.yml` instead when running locally. The backend writes logs to the container output, so `docker compose logs` shows them.

## 6. Roll back

Every deploy keeps an image tagged with its commit SHA, so an older version can be started again.

1. Find the SHA of the last good deploy: GitHub → Actions → CD → the last green run, or `git log`.
2. On the server:

```bash
cd /opt/ecomut
export IMAGE_PREFIX=ghcr.io/<owner>/<repository>
export IMAGE_TAG=<good commit sha>
docker compose -f docker-compose.prod.yml pull
docker compose -f docker-compose.prod.yml up -d
curl -i http://localhost/health
```

3. The next push to `main` deploys the newest code again, so fix or revert the bad commit on `main` too.

A rollback changes the code only. Database data stays as it is. To back up or restore data, see [`docs/DEPLOYMENT-RUN-GUIDE.md`](docs/DEPLOYMENT-RUN-GUIDE.md) and the cross-platform scripts in `scripts/backup-db.*` and `scripts/restore-db.*` (`npm run backup`).

## 7. Common problems

| Problem | Cause and fix |
|---|---|
| `JWT_SECRET is not set` when starting compose | No `.env` file. Run `cp .env.example .env` |
| Backend stays `unhealthy` | Run `docker compose logs backend`. Usually MongoDB is not reachable or `MONGO_URI` is wrong |
| Web page opens but API calls fail with 502 | Backend is not running or not healthy yet. Wait 30 seconds, then check logs |
| CD fails at "Pull new images" with `denied` | `GHCR_PULL_USER` / `GHCR_PULL_TOKEN` are wrong or the token has no `read:packages` |
| CD fails at the health check | App did not start in time. Open the server and check `ps` and `logs`, port 80 must be open |
| Products or orders disappear after a restart | On start the backend reloads the demo data when the database has fewer than 70 products, and this reload deletes existing data |