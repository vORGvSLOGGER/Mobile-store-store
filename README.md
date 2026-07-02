# استوديو الصيانة — Repair Studio

منصة سحابية لإدارة محل صيانة الجوالات: تتبّع الصيانة بالألوان، إدارة مخزون قطع الغيار،
بيانات العملاء، ورابط تتبع عام لكل جهاز. متعددة الفروع وثنائية اللغة (عربي/إنجليزي).

A cloud platform for managing a mobile-phone repair shop: color-coded repair tracking,
spare-parts inventory, customer records, and a public per-device tracking link.
Multi-branch and bilingual (Arabic/English, RTL/LTR).

## Tech stack

- **Next.js 16** (App Router, TypeScript) + **Tailwind CSS v4**
- **Supabase** — Postgres + Auth + Row Level Security (tenant + branch isolation)
- **Vercel** for hosting
- Lightweight i18n via `[locale]` segment + dictionaries (`src/i18n`)

## Getting started

```bash
npm install
cp .env.example .env.local   # fill in your Supabase project keys
npm run dev
```

Open http://localhost:3000 — the root redirects to your preferred locale (`/ar` or `/en`).

## Project structure

```
src/
  app/[locale]/            # locale-scoped routes (RTL/LTR)
    (public)/track/[token] # public customer tracking page (no login)
    (auth)/                # login / signup
    (app)/                 # authenticated shell: dashboard, tickets, inventory, ...
  components/              # UI primitives + shared components
  i18n/                    # locales config + ar/en message catalogs
  lib/
    supabase/              # server / browser / admin clients
    status.ts              # ticket status -> color single source of truth
  proxy.ts                 # locale routing + Supabase session refresh (Next 16 proxy)
supabase/
  migrations/              # SQL schema, RLS policies, triggers, RPCs
```

## Repair status colors

🟡 **yellow** = in repair / awaiting a part &nbsp;·&nbsp; 🟢 **green** = ready for pickup.
Full lifecycle: received -> diagnosing -> awaiting approval -> awaiting parts -> in repair ->
ready -> delivered (plus cancelled). See `src/lib/status.ts`.
