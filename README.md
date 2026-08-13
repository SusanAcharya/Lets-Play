# Let's Play

A mobile-friendly **website + PWA** for real-time two-player games.

The first game on the shelf is **River Crossing: Sinking Stones** — a mind-game race across a 4×5 river of stones, where every step might sink.

---

## Stack

| Layer | Choice |
| --- | --- |
| App | Next.js 16 (App Router) + React 19 + TypeScript |
| UI | Tailwind CSS v4 + Framer Motion |
| Backend | Supabase (Postgres, RLS, Realtime, anonymous auth) |
| Sync | Postgres Changes on `rooms` |
| PWA | Web app manifest + service worker (production) |

---

## Quick start

```bash
npm install
cp .env.example .env.local   # if you don't already have .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Environment

`.env.local` needs:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxx
```

This repo is already wired to the **Let's Play** Supabase project. Keep secrets out of git (`.env*` is ignored; `.env.example` is safe to commit).

### Required: enable anonymous auth

Rooms use anonymous Supabase sessions (no email/password).

1. Open [Authentication → Providers](https://supabase.com/dashboard/project/tbliznrulbtrhlfbwwcq/auth/providers)
2. Enable **Anonymous** and save

Without this, create/join will fail.

### Production

```bash
npm run build
npm start
```

The service worker registers only in production builds.

---

## Play a match

1. **Browser A** → Let's Play → River Crossing → enter a username → **Create room** → copy the 6-character code.
2. **Browser B** must be a *different* browser/profile (Incognito, Safari, or a phone). Same-browser tabs share the anonymous login, so you can't sit in both seats.
3. **Browser B** → username + room code → **Join room**.
4. **Gold** (Player A, west bank) walks right. **Teal** (Player B, east bank) walks left.
5. Refresh is safe: session is restored from Supabase auth + `localStorage` (`player_id`, `username`, `room_code`, `role`, `room_id`).
6. Rooms expire after **60 minutes**.

---

## River Crossing rules

Board: **4 rows × 5 columns**.

### Turn loop

Play alternates **trap → step → trap → step**:

1. One player secretly picks **one** stone on the **column** the rival is about to enter, then confirms.
   - **Last column exception:** if the rival is already on their 4th stone (one step from winning), you may sink **1 or 2** stones. The stepper sees the count (not which stones).
2. The rival picks a stone on that column.
   - **Safe** — they stay on that stone.
   - **Hit** — they wash back to their starting bank.
3. After either outcome, the player who just stepped (or sank) then **hides a sinking stone for the other player**.
4. First to stand safely through all 5 columns and reach the far bank wins.

**Gold** starts on the **west** bank and walks right. **Teal** starts on the **east** bank and walks left.

Traps are never written into public `game_state` — they live in a private `room_traps` table so Realtime can't leak them.

---

## Project layout

```text
src/
  app/                          # routes, layout, PWA manifest
    games/river-crossing/       # game page
  components/
    home/                       # landing shelf
    river-crossing/             # lobby, board, characters, stones
    pwa/                        # service worker registration
  lib/
    game/                       # types, localStorage session, RPCs
    supabase/                   # browser client + generated DB types
supabase/migrations/            # rooms schema, RLS, game RPCs
public/                         # icons + sw.js
```

### Key RPCs

| Function | Purpose |
| --- | --- |
| `create_room` | Host creates a 6-char room as Gold |
| `join_room` | Guest joins as Teal and starts the match |
| `place_trap` | Secretly set 1 (or up to 2 on last column) sinking stone(s) |
| `step_on_stone` | Attempt a step; resolve hit / safe / win |
| `get_my_trap` | Return only *your* hidden trap(s) (if any) |

Clients subscribe to Realtime `postgres_changes` on `public.rooms` for live sync.

---

## Database

Schema, RLS, Realtime publication, and RPCs live in:

`supabase/migrations/20260813100000_rooms_and_river_crossing.sql`

They are already applied on the Let's Play project. To recreate from scratch, run that file in the [SQL Editor](https://supabase.com/dashboard/project/tbliznrulbtrhlfbwwcq/sql/new).

Notable pieces:

- `public.rooms` — lobby + public `game_state` JSON (positions, turn, messages)
- `private.room_traps` — secret trap columns (not exposed via Data API)
- RLS: players can only `SELECT` their own unexpired rooms
- Game mutations go through `SECURITY DEFINER` helpers in `private`, wrapped by invoker RPCs in `public`

---

## PWA install

| Platform | How |
| --- | --- |
| Desktop Chrome / Edge | Install icon in the address bar |
| iPhone | Share → Add to Home Screen |
| Android | Browser menu → Install app / Add to Home screen |

---

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Local development (Turbopack) |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint |

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| Create/join fails with auth errors | Enable **Anonymous** provider in Supabase Auth |
| Two tabs can't play each other | Use two different browsers/profiles (shared anonymous session) |
| Room not found / expired | Rooms older than 60 minutes are rejected |
| UI stale after a big change | Hard refresh, or restart `npm run dev` |
| Missing env vars | Copy `.env.example` → `.env.local` and fill URL + publishable key |

---

## What's next

The home page is built as a **game shelf**. River Crossing is the first open seat — more two-player tables can plug in beside it later.
# Let-s-Play
