# PTFlow — Trainer-First Workout Logging

A minimal MVP to replace paper logs used by personal trainers during live sessions.

## Quick Start (Docker — Recommended)

```bash
# 1. Clone / enter the project
cd PTFlow

# 2. Start everything (DB + backend + frontend)
docker-compose up --build

# 3. Open in browser
open http://localhost       # frontend
open http://localhost:8000  # backend API
```

Seed data is loaded automatically on first run.

### Login Credentials (seed data)
| Role    | Username | Password   |
|---------|----------|------------|
| Trainer | trainer  | trainer123 |
| Client  | alice    | client123  |
| Client  | bob      | client123  |
| Client  | carol    | client123  |

---

## Local Development (Without Docker)

### Prerequisites
- Python 3.11+
- Node.js 20+
- PostgreSQL 14+

### Backend

```bash
cd backend

# Create and activate virtual environment
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env — set DB_HOST=localhost and your DB credentials

# Run migrations
python manage.py migrate

# Seed sample data
python manage.py seed

# Start dev server
python manage.py runserver
# API available at http://localhost:8000
```

### Frontend

```bash
cd frontend

# Install dependencies
npm install

# Start dev server (proxies /api → localhost:8000)
npm run dev
# App available at http://localhost:3000
```

---

## Project Structure

```
PTFlow/
├── backend/
│   ├── ptflow/          # Django project (settings, urls, wsgi)
│   ├── api/             # Main app
│   │   ├── models.py    # User, Session, SessionExercise, Set
│   │   ├── views.py     # All API endpoints
│   │   ├── serializers.py
│   │   ├── urls.py
│   │   └── management/commands/seed.py
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── api/         # axios client + endpoint helpers
│   │   ├── context/     # AuthContext (JWT)
│   │   ├── pages/       # LoginPage, TrainerDashboard, SessionPage, ClientDashboard, ClientProgressPage
│   │   ├── components/  # Layout, Spinner
│   │   └── types/       # TypeScript interfaces
│   ├── nginx.conf
│   └── Dockerfile
└── docker-compose.yml
```

---

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/login/` | Login → JWT tokens |
| POST | `/api/auth/refresh/` | Refresh access token |
| GET | `/api/auth/me/` | Current user info |
| GET | `/api/clients/` | Trainer's client list |
| POST | `/api/clients/create/` | Create new client |
| GET/POST | `/api/sessions/` | List / create sessions |
| GET/PATCH | `/api/sessions/<id>/` | Session detail / update |
| POST | `/api/sessions/<id>/end/` | End session |
| GET/POST | `/api/sessions/<id>/exercises/` | List / add exercises |
| DELETE | `/api/exercises/<id>/` | Remove exercise |
| GET/POST | `/api/exercises/<id>/sets/` | List / add sets |
| PATCH/DELETE | `/api/sets/<id>/` | Update / delete set |
| GET | `/api/analytics/client/<id>/` | Client analytics |
| GET | `/api/exercises/suggestions/?q=` | Exercise autocomplete |

---

## Features

- **Trainer Dashboard** — client list, start session, recent sessions
- **Session Logging** — add exercises (with autocomplete), log sets with weight/reps, auto-fill last session data, PR detection (trophy icon)
- **Client Progress** — volume chart, max weight trend, personal records, session history
- **JWT Auth** — 8h access token, 7d refresh, role-based routing
- **PR Detection** — highlights sets that beat the client's previous best for that exercise
- **Mobile-first** — touch-friendly inputs, single-column layout, no zoom on iOS inputs

---

## Extending Beyond MVP

Things deliberately left out that you might add next:

- Push notifications (session reminders)
- Exercise library / video links
- Program templates
- Export to PDF / CSV
- Multi-trainer gym accounts
- Payment integration
