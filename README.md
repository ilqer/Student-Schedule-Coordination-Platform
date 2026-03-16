# Project Access

- **Frontend**: http://localhost:5173
- **Backend**: http://localhost:8000
- **Admin Panel**: http://localhost:8000/admin/
  - **User**: `admin`
  - **Password**: `admin`

## Database Initialization with Pure SQL (First Build)

- Put SQL files in `db/init/`.
- Files in this folder are mounted to PostgreSQL's `/docker-entrypoint-initdb.d` and run automatically **only when the DB is created for the first time** (empty volume).

### Run for first-time DB creation

```bash
docker compose down -v
docker compose up --build
```

> `-v` removes the old PostgreSQL volume so init SQL runs again.

### Verify tables were created

```bash
docker compose exec db psql -U postgres -d cs353 -c "\dt"
docker compose exec db psql -U postgres -d cs353 -c "\d section"
```
