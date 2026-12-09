# ROADRESQ × CHARGEHOP — Roadside Assistance & EV Rescue OS

Unified roadside assistance and mobile EV charging dispatch operating system built with Next.js 15 App Router, TypeScript, Tailwind CSS, Leaflet + OpenStreetMap, WebRTC, and optional Supabase + Gemini Vision triage.

## Architecture Overview

- **ROADRESQ Division:** Breakdown assistance, mechanical repair, emergency towing, flat tyre assistance, battery jump-start, fuel delivery, and vehicle recovery.
- **CHARGEHOP Division:** Mobile EV charging, emergency low-battery rescue, compatible EV connector matching (`CCS2`, `TYPE_2`, `CHADEMO`, `GBT`), and live ChargeHop charging station port discovery.
- **Multi-Service Incidents:** A single customer incident coordinates independent child `ServiceDispatch` workflows simultaneously under one parent `Incident` (e.g., flat tyre technician + ChargeHop mobile EV charging van).
- **Server-Authoritative Priority Dispatch:**
  - Multi-factor scoring across distance, ETA, operating hours, service radius, workload, reliability, EV connector compatibility, and urgency.
  - Exclusive configurable priority offer window (default `30000 ms`, configurable via `DISPATCH_PRIORITY_WINDOW_MS` or Admin Console).
  - Per-incident async mutex (`withDispatchLock`) prevents duplicate assignments and race conditions; rejected or expired offers are excluded and advance sequentially.
- **12-State Incident Lifecycle:** `CREATED` → `MATCHING` → `OFFERED` → `ACCEPTED` → `PROVIDER_EN_ROUTE` → `ARRIVED` → `IN_PROGRESS` → `COMPLETED` (plus `CUSTOMER_CANCELLED`, `PROVIDER_CANCELLED`, `NO_PROVIDER_AVAILABLE`, `FAILED`) with auditable `IncidentEvent` history.

## Environment Setup

Copy [`.env.example`](.env.example) to `.env.local` and configure secrets as needed. In production (`NODE_ENV=production`), `ROADRESQ_SESSION_SECRET` is strictly required.

### Optional Supabase Setup

1. Run [`supabase/schema.sql`](supabase/schema.sql) in the Supabase SQL Editor.
2. Optionally create the `roadresq-media` Storage bucket for 10 MB photo/video attachments.

## Commands

```bash
npm ci
npm run typecheck
npm run test:engine
npm run lint
npm run build
npm run dev
```

For multi-device HTTPS WebRTC testing over LAN: `npm run dev:https`.
Check health at `GET /api/health`.
