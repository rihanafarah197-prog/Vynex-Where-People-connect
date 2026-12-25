# VYNEX Scaling & Load-Balancing Architecture

This guide documents what is **built into the codebase today** and the **infrastructure steps** required to scale VYNEX to **1M+ users**.

## 1. Already Implemented in Code
- **Stateless JWT API**: No server-side in-memory sessions, so any replica behind a load balancer can serve any request.
- **Multi-Core Worker Cluster**: Run `npm run start:cluster` in `backend/` to fork workers across CPU cores via `WEB_CONCURRENCY`, with auto-restart and forwarded graceful shutdown.
- **Load-Balancer Probes**:
  - `GET /api/health` (liveness)
  - `GET /api/ready` (readiness — returns `503` if MongoDB is disconnected so LBs drain unhealthy nodes)
- **Zero-Downtime Shutdown**: Handles `SIGTERM`/`SIGINT` by draining HTTP connections and closing Mongoose cleanly, with `keepAliveTimeout = 65s` tuned for AWS ALB / Nginx.
- **Request Correlation**: Propagates/generates `X-Request-Id` on every response for distributed log tracing.
- **Tuned MongoDB Pool & Indexes**: Configurable `MONGO_MAX_POOL_SIZE` / `MONGO_MIN_POOL_SIZE`, compound indexes across `Meetings`, `Messages`, `Tasks`, `Files`, `Users`, and `AccessRequests`, and bounded subdocument caps (`MAX_CHAT_MESSAGES = 500`, `MAX_NOTES = 200`) to avoid the 16MB BSON limit.
- **Lean Queries & Smart Client Polling**: Projected `.lean()` reads on the backend; frontend polling uses `AbortController` and pauses automatically while `document.hidden` is true.
- **Strict Permission Gate**: Leaving a meeting removes the user from active participants and resets admission, so rejoining always requires the pre-join device check (and host approval when `requiresApproval` is enabled).

## 2. External Infrastructure Needed for 1M+ Concurrent Users
1. **Edge & Load Balancing**
   - Put Cloudflare/CDN in front of the built React static bundle (`frontend/dist`).
   - Run multiple stateless API containers behind Nginx / AWS ALB / Kubernetes Ingress using `/api/ready` health checks.
2. **Real-Time Signaling & Presence**
   - Replace HTTP polling with WebSockets / Socket.IO backed by a **Redis Pub/Sub adapter** so hand-raises, chat, and lobby admissions propagate in milliseconds across every API node.
3. **Distributed Rate Limiting & Caching**
   - Back `express-rate-limit` with **Redis** so limits are shared across all replicas.
   - Cache hot read summaries (e.g., workspace overview counts) in Redis for 5–30 seconds with event-based invalidation.
4. **Live Video & Audio Media**
   - Route real audio/video streams through a dedicated **WebRTC SFU** (e.g., LiveKit, mediasoup, or Agora) with TURN/STUN relays — never route media streams through the Express API.
5. **Database Scaling**
   - Move MongoDB to a **Replica Set** (read preference `secondaryPreferred` for dashboard analytics) and shard `Meetings` / `Messages` on `workspaceId` or `meetingId` when write throughput grows.
6. **File Storage**
   - Move binary uploads in `File` off MongoDB `Buffer` fields into **S3 / Cloudflare R2 / GCS** using pre-signed URLs and CDN delivery.
7. **Observability**
   - Export structured logs (using `X-Request-Id`), Prometheus/OpenTelemetry metrics (p95 latency, event-loop lag, active DB pool), and autoscaling triggers (HPA on CPU + request queue depth).
