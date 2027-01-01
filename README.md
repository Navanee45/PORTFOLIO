# Navport

Navaneethan's HTML/CSS/JavaScript portfolio, served by Node.js and Express.

## Run locally

Requires Node.js 22 or newer (Node.js 24 is used in Docker).

```powershell
npm ci
npm start
```

Start PostgreSQL first with `docker compose up -d db`, then open http://localhost:3000.
The local server connects to `postgres://navport:navport_dev_password@127.0.0.1:5433/navport`
by default. Set `DATABASE_URL` to use another database. Use `npm run dev` to restart
the server automatically when files change. `PORT` and `HOST` can also be set through
environment variables. The health endpoint checks the database. Run `npm run check`
for JavaScript syntax checks.

## Run with Docker

Start Docker Desktop with its Linux engine, then:

```powershell
npm run docker:up
```

Open http://localhost:3000. If the local Node server already uses port 3000,
choose a different host port:

```powershell
$env:PORT = 3001
npm run docker:up
```

Then open http://localhost:3001. The container always listens on port 3000;
`PORT` in Compose changes the published host port. The published port is limited
to the local machine. Use `docker compose ps` to check health,
`docker compose logs web` for logs, and `npm run docker:down` to stop it.
PostgreSQL listens locally on port 5433. Set `DB_PASSWORD` before the first start
to replace the development default. Data persists in the `navport_data` Docker volume.
The SQL in `db/init.sql` creates the project and contact tables and seeds the
owner's four key projects plus three additional GitHub projects. Projects without
a supplied repository URL appear without a repository link. To apply revised seed
data to an existing database, run `docker compose exec -T db psql -v ON_ERROR_STOP=1
--single-transaction -U navport -d navport -f /docker-entrypoint-initdb.d/01-init.sql`.
This updates the four key project descriptions and ordering without removing messages.

`GET /api/projects` supplies the project cards. `POST /api/contact` validates and
stores a message; submitted messages have no public read endpoint. When SMTP is
configured, the server emails each saved message to `navaneethan4535@gmail.com`.
It retries unsent messages every 30 seconds and after new submissions. A successful
form response means the message was saved; mail delivery may follow shortly after.

For Docker Compose, copy `.env.example` to `.env` and fill in `SMTP_HOST`,
`SMTP_PORT`, `SMTP_USER`, and `SMTP_PASSWORD` for your mail provider. Compose
reads `.env` when it starts. For local `npm start`, set these environment variables
in the shell before starting Node. Do not commit `.env`. If using a Gmail account
for SMTP, use a Google app password with 2-Step Verification enabled
([Google instructions](https://support.google.com/accounts/answer/185833))
rather than the account password. Restart the web
service after configuring SMTP. To check pending messages, query
`contact_messages` where `emailed_at IS NULL`. Read messages
locally with `docker compose exec db psql -U navport -d navport -c 'SELECT id, name,
email, message, created_at FROM contact_messages ORDER BY created_at DESC;'`.

## Windows: Docker cannot start because WSL is missing

The Docker CLI can be installed while the engine is unavailable. In this case,
`wsl --version` reports WSL is missing and `docker version` cannot reach the server.

Open **PowerShell as Administrator**, change to this project directory, and run:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\repair-docker.ps1
```

The script enables Virtual Machine Platform if needed and installs the stable
Microsoft WSL MSI from the official Microsoft GitHub repository after verifying
its digital signature. It does not install Ubuntu, reset Docker, delete images
or volumes, or restart Windows automatically. If it reports a restart is needed,
restart Windows and run the script again. Logs are saved in `.runtime/`.

Once WSL is ready, return to a normal PowerShell, run `docker desktop restart`,
wait for the engine to run, and use the Docker commands above.

References: [Docker Windows setup](https://docs.docker.com/desktop/setup/install/windows-install/)
and [Microsoft WSL installation](https://learn.microsoft.com/windows/wsl/install).

## Portfolio content and layout

The page uses the owner-supplied profile for Navaneethan C D: B.Tech CSE at VIT
Chennai, aspiring software engineer and freelance video editor. It includes the
provided skills, key projects, NVIDIA DLI workshop certificate, CTF participation,
open-source and GSoC interests, and career interests. GitHub is @Navanee45.

The responsive layout uses a shared content width, a mobile navigation button,
keyboard focus styles, and reduced-motion support. Google Fonts are optional;
system fonts are used when the external font service is unavailable. Illustrations
combine CSS with a local Three.js module for a subtle particle background. Nearby
particles react to cursor movement. Content cards reveal on scroll and lift on
hover. The CSS background remains visible if WebGL is unavailable or motion is reduced.
