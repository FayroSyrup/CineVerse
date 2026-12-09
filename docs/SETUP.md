# Setup guide

## Tools to install (same on every computer)
Git, Node.js LTS, VS Code, Docker Desktop (with WSL2), DBeaver.

Windows PowerShell only: if npm says "running scripts is disabled", run this once:
    Set-ExecutionPolicy -Scope CurrentUser RemoteSigned

## First time on a new computer
1. Open Docker Desktop and wait until the engine is running.
2. Clone the repo and go inside it:
       git clone https://github.com/FayroSyrup/CineVerse.git
       cd CineVerse
3. Create the two settings files (they are not stored in git):
   Git Bash:
       cp .env.example .env
       cp server/.env.example server/.env
   PowerShell:
       Copy-Item .env.example .env
       Copy-Item server\.env.example server\.env
   Open server/.env and set JWT_SECRET to any long text.
   If you changed ORACLE_PORT in .env, set DB_PORT in server/.env to the same number.
4. Start Oracle (the first start downloads about 1.3 GB):
       docker compose up -d
       docker logs -f cineverse-oracle
   Wait for the line: DATABASE IS READY TO USE!   (then press Ctrl+C)
5. Build the database:
   Git Bash:    bash scripts/reset-db.sh
   PowerShell:  .\scripts\reset-db.ps1
   If PowerShell blocks the script, run:
       powershell -ExecutionPolicy Bypass -File .\scripts\reset-db.ps1
6. Install the packages (once):
       cd server
       npm install
       cd ../client
       npm install
       cd ..
7. Check everything:
   Git Bash:    bash scripts/check-tools.sh
   PowerShell:  .\scripts\check-tools.ps1

## Every time you run the project
Three parts must be running: Oracle (Docker), the API and the GUI.
- Terminal 1 (API):  cd server, then npm run dev
- Terminal 2 (GUI):  cd client, then npm run dev
- Open http://localhost:3000
Demo logins: admin@cineverse.com / Admin@1234 and ayan@example.com / Demo@1234

## Before a demo
1. Start Docker Desktop first (it needs a minute), then run: docker compose up -d
2. Run the reset script (step 5) so the data and audit history are clean.
3. Start the API and the GUI.

## Connect with DBeaver
Host: localhost, Port: the ORACLE_PORT from .env (1521 if not set), Service name: XEPDB1
User and password: APP_USER and APP_USER_PASSWORD from .env

## Moving work between computers
- Desktop: git add, git commit, git push
- Laptop: git pull, then run the reset script again
- The .env files and the database are not stored in git. Put demo data in the SQL files.
- Prepare the laptop at home. Do not download Docker images at university.

## Common problems
- "docker API ... cannot find the file": Docker Desktop is not running.
- "ports are not available": another program uses that port. Set ORACLE_PORT=1522 in .env and DB_PORT=1522 in server/.env.
- "Failed to fetch" in the browser: the API is not running, or DB_PORT is wrong.
- ORA-04068 after a database rebuild: stop the API (Ctrl+C) and start it again.