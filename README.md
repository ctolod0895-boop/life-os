# Life OS — Personal Life Operating System

A full-stack personal productivity app designed and built end-to-end with Claude Code as an AI pair-programmer — schema design, OAuth integration, and UI all built through iterative AI-assisted development. Replaces six different apps and spreadsheets with one place to track habits, workouts, tasks, and deal work.

**Stack:** Next.js 14 (App Router, TypeScript) · Supabase (Postgres, Auth, Row-Level Security) · Tailwind CSS · Recharts · PWA

## Features

| Tab | Feature |
|-----|---------|
| **Today** | Daily scorecard: WHOOP/manual metrics, protein & calorie bars, habit snapshot, top priorities |
| **Habits** | Customizable habit list, weekly/monthly grid, streak tracking |
| **Lift** | Set-by-set workout logging, 1RM tracking (Epley formula), session history |
| **Metrics** | Body metrics, subjective ratings, WHOOP data display, 7/30-day Recharts trend charts |
| **Tasks** | Full task CRUD with optimistic updates, priority filters, overdue highlighting |
| **Calendar** | Month view with colored dots per day (tasks/habits/lift/journal), day detail panel |
| **Journal** | Structured daily prompts + free notes, past entry browsing |
| **Work** | Deal pipeline, research log, meeting tracker with follow-up flagging |

## Technical highlights

- Full OAuth 2.0 integration with the WHOOP API — authorization, callback handling, token refresh, and background sync
- Multi-tenant Postgres schema with Row-Level Security, so every user can only ever read or write their own data
- Nine authenticated pages behind Supabase Auth and middleware-based route protection
- Installable as a PWA on iOS and Android
- Built through an iterative AI-assisted workflow with Claude Code: schema design, API routes, and UI components all written, tested, and debugged in collaboration with AI rather than by hand alone

## Setup

### 1. Install dependencies
```bash
npm install
```

### 2. Create environment file
```bash
cp .env.example .env.local
```

Fill in:
- `NEXT_PUBLIC_SUPABASE_URL` — from Supabase project Settings → API
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — from Supabase project Settings → API

### 3. Run database schema
In Supabase SQL Editor, paste and run `supabase/schema.sql`.

This creates all tables with RLS — each user can only access their own data.

### 4. Start dev server
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and sign in.

## WHOOP Integration

1. Create a WHOOP developer app at [developer.whoop.com](https://developer.whoop.com)
2. Set redirect URI: `http://localhost:3000/api/whoop/callback`
3. Add to `.env.local`:
   ```
   WHOOP_CLIENT_ID=your_client_id
   WHOOP_CLIENT_SECRET=your_client_secret
   WHOOP_REDIRECT_URI=http://localhost:3000/api/whoop/callback
   ```
4. In the app: Settings → Connect WHOOP → Sync Now

## PWA Install

- **iOS Safari**: Share → Add to Home Screen
- **Android Chrome**: Menu → Install App

## Design System

```
Background:  #0a0a0a    Surface:  #111111
Border:      #1e1e1e    Accent:   #00ff87
Danger:      #ff3b3b    Warning:  #ffd700
Font:        Inter      Max width: 480px
```

## Tech Stack

Next.js 14 · Supabase · Tailwind CSS · Recharts · date-fns · lucide-react
