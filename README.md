# ParentEase

Mobile-first school safety and care app for Nigerian private schools covering Crèche, Nursery, Primary, and Secondary.

ParentEase is a role-based PWA-style desk for:

- Staff PIN login and parent WhatsApp OTP login
- End-to-end child custody handover across bus, gate, class, and pickup
- Crèche care logs and daily WhatsApp digests
- Parent-generated pickup assistant QR passes
- Student QR ID badges and Admin-only ParentEase subscription billing
- CSV / Excel bulk student import and batch QR badge printing

## Views

| Route | Who it is for |
| --- | --- |
| `/` | Role login portal |
| `/admin` | Proprietor control center |
| `/admin/billing` | Admin-only ParentEase term subscription billing |
| `/admin/cron` | Manual test panel for the daily Vercel Cron jobs |
| `/parent/profile` | Child tier and authorized pickup guardians |
| `/security` | Gate security |
| `/driver` | School bus driver |
| `/teacher` | Crèche and class teacher |
| `/parent` | Parent portal |

## Staff logins

| Role | Email | PIN |
| --- | --- | --- |
| School Admin | `admin@parentease.ng` | `1111` |
| Gate Security | `gate@parentease.ng` | `2222` |
| Bus Driver | `driver@parentease.ng` | `3333` |
| Crèche Teacher | `creche@parentease.ng` | `4444` |

Parents sign in with the WhatsApp number stored on the student record, then enter the 4-digit login code shown in the WhatsApp preview. Demo Fill buttons still populate the form, then submit through `POST /api/auth/login` so the server creates a real session cookie.

## Quick start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Supabase setup

1. Create a Supabase project.
2. Copy `.env.local.example` to `.env.local` and paste the project URL, anon key, service role key, and a long random `AUTH_SECRET`.
3. Run `schema.sql` in the Supabase SQL editor so `school_id`, `staff_accounts`, `bus_trips`, subscription columns, log retention, and the custody columns exist.
4. Restart `npm run dev`.

The browser never talks to Supabase directly. Authenticated Next.js API routes use the server-only service role client, read the signed `parentease_session` cookie, and filter every query by `school_id`. Parent routes only return children, logs, and bus trips that match the logged-in WhatsApp number.

On Vercel, set `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `AUTH_SECRET`, `CRON_SECRET`, `PAYSTACK_SECRET_KEY`, and `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY`. Keep `SUPABASE_SERVICE_ROLE_KEY`, `AUTH_SECRET`, `CRON_SECRET`, and `PAYSTACK_SECRET_KEY` server-only. `/admin/billing` starts Paystack checkout for the school’s unpaid termly ParentEase bill.

## Daily cron jobs

`vercel.json` schedules three production jobs in UTC, matching West Africa Time:

| Job | WAT | UTC cron | Path |
| --- | --- | --- | --- |
| Morning bus sweep | 08:30, Monday–Friday | `30 7 * * 1-5` | `/api/cron/bus-sweep` |
| Daily parent digests | 15:00, Monday–Friday | `0 14 * * 1-5` | `/api/cron/daily-digests` |
| Midnight custody reset | 23:59 daily | `59 22 * * *` | `/api/cron/midnight-reset` |

Vercel calls those routes with `Authorization: Bearer CRON_SECRET`. Admins can run a live test for their school from the Automated Safety Schedulers card on `/admin/staff`, or from `/admin/cron`.

## Stack

- Next.js App Router
- Tailwind CSS
- Supabase (`@supabase/supabase-js`) on the server
- `jose` signed HttpOnly session cookies
- `qrcode.react` for student badges and pickup passes
- `papaparse` and `xlsx` for CSV / Excel student bulk import
- `html5-qrcode` for rear-camera scanning
- Leaflet and OpenStreetMap for custody-locked live bus tracking
