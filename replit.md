# SolarFlow CRM

## Overview

Full-stack solar sales CRM for a setter/closer model. Built on a pnpm monorepo with TypeScript.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Frontend**: React + Vite + Tailwind CSS v4 + shadcn/ui
- **UI Style**: Dark glassmorphism (backdrop-blur, semi-transparent panels)
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Auth**: JWT (jsonwebtoken + bcryptjs)
- **Maps**: OpenStreetMap + Leaflet + react-leaflet
- **Calendar**: react-big-calendar
- **Charts**: Recharts
- **Animation**: framer-motion

## Structure

```text
artifacts-monorepo/
├── artifacts/
│   ├── api-server/         # Express API server (port 8080)
│   └── solarflow-crm/     # React frontend (port 19882)
├── lib/
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
└── scripts/                # Utility scripts (seed.ts)
```

## User Roles

- **setter** — creates appointments, canvasses map
- **closer** — views assigned appointments, checks in, updates dispositions
- **team_lead** — views team performance
- **manager** — full access, user management

## Demo Credentials

- Manager: `manager@solarflow.com` / `password123`
- Team Lead: `teamlead@solarflow.com` / `password123`
- Closer 1: `marcus@solarflow.com` / `password123`
- Closer 2: `priya@solarflow.com` / `password123`
- Closer 3: `derek@solarflow.com` / `password123`
- Setter 1: `setter@solarflow.com` / `password123`
- Setter 2: `maria@solarflow.com` / `password123`

## Key Features

1. **JWT Auth** with role-based access control
2. **Contact/Lead Management** — card grid with search, dispositions, image support
3. **Appointment Scheduling** — 11 fixed time slots, auto round-robin closer assignment
4. **Calendar** — day/week/month views, color-coded by status/disposition
5. **Geo Check-In** — browser geolocation, 50-foot radius enforcement
6. **Canvassing Map** — OpenStreetMap, click-to-pin, status tracking
7. **Availability** — closers set working days and available time slots
8. **Dashboard** — KPI cards, closer/setter standings, activity feed

## DB Schema

- `users` — roles: setter, closer, team_lead, manager
- `contacts` — leads with geolocation support
- `appointments` — scheduling with round-robin assignment
- `closer_availability` — per-closer day/slot availability
- `map_pins` — canvassing map interactions
- `activity` — audit log for all actions

## Running Locally

```bash
pnpm install
# Requires DATABASE_URL env var
pnpm --filter @workspace/db run push-force
pnpm --filter @workspace/scripts run seed
# Start API server
pnpm --filter @workspace/api-server run dev
# Start frontend
pnpm --filter @workspace/solarflow-crm run dev
```

## API Routes

All at `/api/`:
- `POST /auth/login`, `GET /auth/me`
- `GET/POST /users`, `GET/PATCH /users/:id`
- `GET/POST /contacts`, `GET/PATCH/DELETE /contacts/:id`
- `GET/POST /appointments`, `GET/PATCH /appointments/:id`
- `POST /appointments/:id/check-in`
- `POST /appointments/:id/swap`
- `POST /appointments/:id/return-to-pool`
- `POST /appointments/blocked` — block time slots (closer/team_lead/manager)
- `DELETE /appointments/blocked/:id`
- `GET /availability`, `GET/PUT /availability/my`
- `GET /calendar`
- `GET/POST /map/pins`, `PATCH /map/pins/:id`
- `GET /dashboard/stats`, `GET /dashboard/standings`, `GET /dashboard/activity`

## Important Implementation Notes

### Body Parsing (Critical)
`express.json()` in `app.ts` is configured with `type: ["application/json", "text/plain", "*/json", "*/*"]` and `limit: "50mb"`. This is required because the **Replit proxy strips the `Content-Type: application/json` header** from forwarded POST requests — without accepting `*/*`, `req.body` would be `undefined` for all browser-originated API calls.

### Appointment Type Column
The `appointments` table has an `appointment_type` column (text, default `"appointment"`, not null) added via DB migration. This is reflected in the Drizzle schema. Values: `"appointment"` (normal) or `"blocked"` (time-off blocks). The `contact_id` and `created_by_setter_id` columns are nullable to support blocked slots.

### Availability: `day_slots` JSON
The `closer_availability` table has a `day_slots` JSON column that maps day-of-week numbers (0=Sun, 6=Sat) to arrays of available slot strings. This takes precedence over legacy `working_days`/`available_slots` fields in the round-robin logic.

### Time Slots
All 11 fixed time slots: `"9:00 AM"` through `"7:00 PM"` (hourly). Used across appointment forms, availability grids, and round-robin logic.
