# Glenmark Live 2 — Next.js + TypeScript Full-Stack Application

Converted from the `glenmark-live-2` Laravel 12 monolith into a full-stack **Next.js 15 App Router + TypeScript + Prisma + MySQL + Bootstrap 5** repository.

## Tech Stack
- **Framework**: Next.js 15 (App Router, Route Handlers)
- **Language**: TypeScript (`strict: true`)
- **Database / ORM**: MySQL (`glenmark_live_3_0_db`) via Prisma (`205` introspected models in `prisma/schema.prisma`)
- **Auth**: Signed HTTP-only JWT (`jose`) with Laravel `$2y$` bcrypt compatibility (`bcryptjs`), division switching, role-based access (`Admin`, `Division`, `Field`, `Support`, `Vendor`)
- **UI**: Bootstrap 5 + Bootstrap Icons matching the Glenmark Live portal design
- **Exports**: Excel `.xlsx` report generation via `xlsx`

## Module Coverage
| Laravel Route File(s) | Next.js App Routes | Next.js API Routes |
|---|---|---|
| `web.php` (Auth, Dashboard, WhatsApp, Mail, Poster, Reports) | `/login`, `/forgot-password`, `/`, `/profile`, `/whatsapp/*`, `/mail/*`, `/poster/*`, `/reports` | `/api/auth/*`, `/api/dashboard`, `/api/campaigns/*`, `/api/posters/*`, `/api/reports` |
| `webinar_web.php` (eCME, Attendee, Consent) | `/ecme/*`, `/webinar/attendee/[webinarId]`, `/consent/[id]` | `/api/webinars`, `/api/webinars/[id]`, `/api/ecme/[section]`, `/api/public/webinar/[webinarId]` |
| `marketing_activity_web.php` | `/marketing/*` | `/api/marketing/[section]` |
| `fb_live.php` (Meta Live) | `/metalive/*` | `/api/metalive/[section]` |
| `glenmark_web.php` (Users, Doctors, Masters, Logs) | `/users/*`, `/doctor/*`, `/masters/*` | `/api/users/[section]`, `/api/doctors/[section]`, `/api/masters/[resource]` |
| `contentrepository.php` | `/content-repo/*`, `/vendor/login` | `/api/content-repository/[section]` |
| `qms_web.php` | `/qms/*` | `/api/qms/[section]` |
| `doctor_landing_page.php` | `/doctor/landing-pages` | `/api/doctors/landing-pages` |
| `fireai_web.php` | `/insights` | `/api/masters/fireai-settings` |

## Setup & Commands
```bash
npm install
npx prisma generate
npm run typecheck
npm run build
npm run dev
```
