# M.M Stitching Backend Foundation

FastAPI + synchronous SQLAlchemy 2.0 + PostgreSQL 17 development foundation. This phase contains health endpoints and an empty Alembic baseline only; no business tables, authentication, or domain APIs.

## Requirements

- Python 3.11+
- Docker Desktop with Docker Compose v2
- Repository root is the current working directory for the commands below.

## Configure the database

Do not overwrite an existing root `.env`. If there is no `.env`, copy the template and replace `DB_PASSWORD` with a strong random local password:

```powershell
Copy-Item .\backend\.env.example .\.env
```

The root `.env` is ignored by Git. It configures both Compose and the API. Preserve the named volume `mm_stitching_data`; do not run `docker compose down -v`.

Validate Compose configuration and start PostgreSQL:

```powershell
docker compose config --quiet
docker compose up -d postgres
docker compose ps
docker compose exec postgres pg_isready -U mm_admin -d mm_stitching
```

PostgreSQL listens on host port `5433` and container port `5432`.

## Set up the Python environment

```powershell
py -3.11 -m venv .\backend\.venv
.\backend\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r .\backend\requirements.txt
```

If PowerShell blocks activation, invoke the environment interpreter directly:

```powershell
.\backend\.venv\Scripts\python.exe -m pip install -r .\backend\requirements.txt
```

## Run the API

From the repository root, with the virtual environment active:

```powershell
python -m uvicorn app.main:app --app-dir .\backend --reload --host 127.0.0.1 --port 8000
```

In another PowerShell window:

```powershell
Invoke-RestMethod http://127.0.0.1:8000/health
Invoke-RestMethod http://127.0.0.1:8000/health/db
```

`/health/db` executes `SELECT 1` against PostgreSQL. Database errors return HTTP 503 with a generic message; connection details are not returned.

## Migrations

Apply the empty foundation revision:

```powershell
python -m alembic -c .\backend\alembic.ini upgrade head
```

This only initializes Alembic's version tracking; business tables belong to a later approved phase.

## Tests

Tests use isolated in-memory SQLite sessions for database health success and a simulated connection failure for unavailable behavior. They do not connect to, migrate, or modify the development PostgreSQL database.

```powershell
python -m pytest .\backend\tests -q
```
