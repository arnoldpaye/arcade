# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project

Arcade Vault — an online gaming platform where users play canvas games and compete for points on per-game leaderboards stored in Supabase. Uses **Spec Driven Design**: every feature starts as a spec in `specs/` (`NN-kebab-name.md`) and is implemented from it.

## Stack

- **Next.js 16.2.6** with App Router (`app/` directory) — read `node_modules/next/dist/docs/` before writing Next.js code; APIs differ from training data
- **React 19.2.4**
- **Tailwind CSS v4** (PostCSS plugin via `@tailwindcss/postcss`) + custom retro classes in `app/globals.css` (`av-*`, `btn`, `hud-stat`, …)
- **TypeScript**
- **Supabase** (`@supabase/ssr`, `@supabase/supabase-js`) — tables `games` and `scores`
- **Resend** — contact form email (`app/api/contact/route.ts`)
- **Prettier + ESLint** (`eslint-config-next`)

No test runner is configured yet.

## Commands

```bash
npm run dev           # dev server (port 3000)
npm run build         # production build
npm run start         # serve production build
npm run lint          # ESLint
npm run format        # Prettier write
npm run format:check  # Prettier check
```

## Environment

Copy `.env.template` to `.env`:

- `RESEND_API_KEY` — contact form
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — Supabase clients
- `SUPABASE_DB_PASSWORD`

## Skills

Usa siempre /frontend-design para diseñar la interfaz de usuario.

- `/spec` and `/spec-impl` — from `Klerith/fernando-skills` (`npx skills@latest add Klerith/fernando-skills`). Source lives in `.agents/skills/`; `.claude/skills/spec` and `.claude/skills/spec-impl` point to it. Versions pinned in `skills-lock.json`.
- `/add-game <game-id> [reference-folder]` — project skill (`.claude/skills/add-game/`). Creates or ports a canvas game end to end: spec, `components/games/<Pascal>Game.tsx`, `app/games/<id>/play/page.tsx`, row in `games`, score saving into `scores`. Uses `component-template.tsx.template`, `play-page-template.tsx.template` and `porting-guide.md`. Use it for any new game instead of building by hand.

## Agents

- `game-planner` — project subagent (`.claude/agents/game-planner.md`). Plans and decides which new game fits Arcade Vault: balances the catalog (categories, colors, mechanics), scores 3–5 candidates and recommends one, ending with a ready `/add-game <id>` command. Read-only on code; its only write target is `references/game-suggestions-todo.md`, its persistent memory of past suggestions, states (`sugerido|aceptado|rechazado|implementado`) and user preferences. Use it before `/add-game` when choosing the next game.
- `game-jam` — project subagent (`.claude/agents/game-jam.md`). Receives a theme, evaluates 3 ideas internally and designs **one** game for it. Writes only `specs/game-jam/<game-id>/game-design.md` (GDD) and `specs/game-jam/<game-id>/spec.md` (same format as `specs/07`–`09`, status `Borrador`, no number). Reads `references/game-suggestions-todo.md` but never writes it. After review, move the spec to `specs/NN-<id>-game.md` and run `/add-game <id>`.
- `skin-designer` — project subagent (`.claude/agents/skin-designer.md`). Audits and implements the 3 required skins per game — `classic` (default), `neon`, `retro` — and checks each one meets dark-mode contrast rules (WCAG: text ≥ 4.5:1, entities ≥ 3:1). Owns the shared contract `lib/skins.ts` (`SkinId`, `useGameSkin`, `localStorage` key `av_skin_<gameId>`) and `components/SkinSelector.tsx`; writes per-game palettes in `components/games/<id>/skins.ts`, the drawing code, and the selector + `skin` prop in each `app/games/<id>/play/page.tsx`. Never changes game logic. Persistent memory: `references/skins-registry.md`. Run it after every `/add-game`.

## Tooling

- **Hook** (`.claude/settings.json`): after every `Write|Edit|MultiEdit`, `.claude/hooks/format-and-lint.sh` runs Prettier (ts/tsx/js/json/css/md) and `eslint --fix` (ts/tsx/js) on the edited file.
- **MCP** (`.mcp.json`): Supabase MCP server bound to the project — use it to inspect tables, run SQL and apply migrations (e.g. inserting a new `games` row).

## Architecture

Uses Next.js **App Router** exclusively — no `pages/` directory. Server Components are the default; mark client components with `"use client"` only when needed.

### Routes

- `app/layout.tsx` — root layout: Geist fonts, `UserProvider`, `<Nav />`, global CSS
- `app/page.tsx` — home / landing (`/`)
- `app/about/page.tsx` — about + contact form (posts to `app/api/contact/route.ts`, Resend)
- `app/auth/page.tsx` — sign in / guest (local only, see User below)
- `app/games/page.tsx` — game library, reads `games` from Supabase (`GamesGrid.tsx` client grid)
- `app/games/[id]/page.tsx` — game detail + top scores from Supabase
- `app/games/[id]/play/page.tsx` — generic placeholder player; **do not modify**
- `app/games/<id>/play/page.tsx` — static play-page per real game (asteroides, tetris, arkanoid, snake); takes priority over the generic `[id]/play`
- `app/hall-of-fame/page.tsx` — server fetch of games + first leaderboard; `HallOfFameClient.tsx` switches tabs and queries `scores` from the browser

### Shared code

- `components/Nav.tsx` — top navigation
- `components/games/<Pascal>Game.tsx` — canvas game components (`AsteroidsGame`, `TetrisGame`, `ArkanoidGame`, `SnakeGame`); helpers in subfolders (`arkanoid/levels.ts`, `arkanoid/spritesheet.ts`, `snake/sprites.ts`)
- `lib/supabase/client.ts` — browser client (`createClient()`)
- `lib/supabase/server.ts` — server client (`await createClient()`, uses `cookies()`)
- `lib/supabase/types.ts` — `GameRow`, `ScoreRow`
- `app/context/UserContext.tsx` — `useUser()`: player name in `localStorage` (`av_user`); not Supabase Auth
- `app/RevealObserver.tsx` — scroll reveal animations
- `public/games/` — game assets (sprites, covers)

### Data model (Supabase)

- `games`: `id`, `title`, `short`, `long`, `cat` (`ARCADE|PUZZLE|SHOOTER`), `cover`, `color` (`cyan|magenta|yellow|green`), `created_at`
- `scores`: `id`, `game_id`, `player_name`, `score`, `user_id` (nullable), `created_at`

**Game list:** whenever you need to look up the existing games (ids, titles, categories, short descriptions, colors), read `references/implemented-games.md` first. Keep it in sync when a game is added or changed in `games`.

A new game appears in `/games`, `/games/[id]` and `/hall-of-fame` just by inserting its row in `games` — do not touch those pages. Play-pages save on game over with `supabase.from('scores').insert(...)` via the browser client.

### Adding a game

Run `/add-game`, then the `skin-designer` agent so the new game gets its `classic`/`neon`/`retro` skins. Reference implementation: Asteroids (`specs/05`, `specs/06`). Source games to port live in `references/started-games/`; UI mockups in `references/templates/`; extra assets in `references/source-assets/`.

## Specs

`specs/01`–`09`: MVP screens, home landing, about + Resend contact, Supabase integration, Asteroids, games/scores tables + leaderboard, Tetris, Arkanoid, Snake. Next spec number: `10`.

## Git workflow

One branch per spec (`spec-NN-<name>`), merged into `master` via PR. Commit style: Conventional Commits, e.g. `feat(snake): add Snake game with Supabase leaderboard (spec 09)`.
