# VYNEX Workspace & Live Meetings

A responsive React + Vite frontend and Node.js + Express + Mongoose API for VYNEX authentication, workspace dashboard, collaboration tools, and dynamic permission-gated live meetings.

## Included
- Sign in, forgot/reset password, request workspace access, and admin approval flows
- JWT-protected stateless API ready for horizontal scaling behind a load balancer
- 100% dynamic MongoDB-backed Home dashboard (metrics, activity feed, pinned channel counts, active members, live & scheduled meetings)
- **Dynamic Live Meeting Rooms** with **Pre-Join Permission Lobby**:
  - Create live or scheduled meetings from **Start meeting**
  - Leaving a meeting removes your active session & resets admission so rejoining always prompts the pre-join permission check
  - Real browser microphone/camera permission check & local video preview (with graceful fallback & automatic track cleanup on leave)
  - Optional host-approval waiting lobby (`requiresApproval`) — hosts/admins admit or deny guests inside the **People** tab
  - Persisted hand-raised indicators with hand-raised icons across tiles, meeting header, People tab, Chat tab, Home hero pill, sidebar `Meetings` badge, and Upcoming meetings
  - Persisted recording toggle, AI notes, one-click `Turn actions into tasks`, and chat (mirrored to workspace `Messages`)
- **Scaling & Load Balancing**:
  - Multi-core worker cluster (`npm run start:cluster`)
  - Liveness (`/api/health`) and readiness (`/api/ready`) probes
  - Graceful `SIGTERM`/`SIGINT` shutdown, `X-Request-Id` tracing, tuned Mongoose connection pool, compound MongoDB indexes, bounded subdocuments, and tab-aware frontend polling
  - See `SCALING.md` for the 1M+ user architecture roadmap

## Setup

### 1. Backend
```bash
cd backend
npm install
npm run dev           # single-process dev server
# or for multi-core load balancing:
npm run start:cluster
```
Configure `backend/.env` with `MONGODB_URI`, `JWT_SECRET`, and `CLIENT_URL=http://localhost:5173`.
Optional demo admin seed: `npm run seed` (`demo@vynex.local` / `Vynex123!`).

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```
Configure `frontend/.env` with `VITE_API_URL=http://localhost:5000/api`.

## Key API Endpoints
- `GET /api/health` · `GET /api/ready`
- `POST /api/auth/login` · `GET /api/auth/me` · `POST /api/auth/forgot-password` · `POST /api/auth/reset-password`
- `POST /api/access/request` · `POST /api/access/register`
- `GET /api/workspace/overview`
- `GET /api/workspace/meetings` · `POST /api/workspace/meetings`
- `GET /api/workspace/meetings/:slug`
- `POST /api/workspace/meetings/:slug/join-request`
- `POST /api/workspace/meetings/:slug/admit` (host/admin)
- `POST /api/workspace/meetings/:slug/leave` · `POST /api/workspace/meetings/:slug/end`
- `PATCH /api/workspace/meetings/:slug/recording`
- `PATCH /api/workspace/meetings/:slug/participants/me/media`
- `PATCH /api/workspace/meetings/:slug/participants/:participantId/hand`
- `POST /api/workspace/meetings/:slug/notes` · `POST /api/workspace/meetings/:slug/actions-to-tasks`
- `POST /api/workspace/meetings/:slug/chat`
