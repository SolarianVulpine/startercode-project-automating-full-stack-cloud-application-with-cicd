# Local Docker setup and quickstart

This repository now includes production-ready `Dockerfile`s for the frontend and backend, plus a `docker-compose.yml` for local testing with PostgreSQL.

Build images and run the stack locally:

```bash
# from repo root
docker compose build
docker compose up
```

Access the frontend at `http://localhost:3000` and the backend at `http://localhost:3001`.

Notes:

- The frontend image runs `nginx` and serves the React `build` on port 80 inside the container (mapped to host port 3000).
- The backend expects a compiled `dist/index.js` (TypeScript build). Ensure `package.json` contains a `build` script (e.g., `tsc`) and `start`/`dev` scripts for development.
- Environment variables for DB connection are set in `docker-compose.yml` for local testing; in production use Secrets Manager / SSM and a proper Pulumi/Cloud config.

If you want, I can:

- Add example `package.json` and minimal `src` files so the images build out-of-the-box.
- Create a `Makefile` or npm scripts to simplify local development commands.
