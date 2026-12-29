# ParentEase

Mobile-first school safety and care app for Nigerian private schools covering Crèche, Nursery, Primary, and Secondary.

ParentEase helps proprietors, gate guards, bus minders, crèche caregivers, and parents manage:

- Student QR ID badges and gate / bus scans
- Afternoon pickup with an authorized adult or a 4-digit parent OTP
- Crèche and lower-class daily care logs
- Term fee tracking with WhatsApp fee reminders
- Instant WhatsApp parent alert previews

## Views

| Route | Who it is for |
| --- | --- |
| `/` | Landing / role cards |
| `/admin` | Proprietor and admin dashboard |
| `/scanner` | Gate guard and bus minder |
| `/teacher` | Crèche and lower-class caregiver |
| `/parent` | Parent portal (WhatsApp number lookup) |

## Quick start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Supabase setup

1. Create a Supabase project.
2. Copy `.env.local.example` to `.env.local` and paste your project URL and anon/publishable key.
3. Confirm the live tables are `students`, `scan_logs`, and `care_logs`.
4. Restart `npm run dev`.

The app reads and writes those tables through `@supabase/supabase-js`. Student badges encode the student `id`, pickup adults are stored in `authorized_pickups`, and parent OTPs are stored in `pickup_otp`.

## Stack

- Next.js App Router
- Tailwind CSS
- Supabase (`@supabase/supabase-js`)
- `qrcode.react` for student badges
- `html5-qrcode` for rear-camera scanning
