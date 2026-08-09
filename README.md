<p align="center">
  <img src="./public/heraldia-logo.svg" width="92" alt="Heraldia logo" />
</p>

<h1 align="center">Heraldia</h1>

<p align="center">
  Research the probable context of a surname and turn the evidence into an original artistic emblem.
</p>

![Heraldia home screen](./docs/heraldia-home.png)

## Purpose

Heraldia helps people explore the probable historical, linguistic, and geographic context of a surname. It organizes sourced findings, shows the researched place on an interactive map, and creates an original AI-generated emblem inspired by the evidence.

Heraldia does not prove ancestry, nobility, membership in a historical lineage, ownership of a coat of arms, or heraldic rights.

## How it works

1. Enter one surname and, optionally, family geographic context or an approximate period.
2. Heraldia searches public sources and separates documented evidence from inference.
3. The application presents probable origin, etymology, earliest references, modern distribution, confidence levels, sources, and an interactive origin map.
4. A server-owned visual brief turns the supported findings into an original artistic emblem.

## Sources and evidence

Heraldia prioritizes institutional archives, dictionaries, academic publications, libraries, statistical institutes, and independent corroboration. It uses [Forebears](https://forebears.io/) as a secondary signal for modern surname distribution, not as proof of historical origin or family descent. Material claims require corroboration, and uncertain findings are labeled accordingly.

Modern distribution, etymological origin, historical place, earliest documented reference, user-provided family context, lineage-specific heraldry, and generated artwork remain separate throughout the experience.

## Stack

- Next.js App Router and strict TypeScript
- Bun
- Biome
- Vercel AI SDK with OpenAI web search
- Official OpenAI SDK with `gpt-image-1`
- Zod validation
- React Leaflet with OpenStreetMap and CARTO tiles
- Supabase Postgres for durable distributed rate limits
- Browser-only `localStorage` persistence

## Local development

```bash
bun install
cp .env.example .env.local
bun dev
```

Set `OPENAI_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and a random `RATE_LIMIT_HASH_SECRET` of at least 32 characters in `.env.local`. `RESEARCH_API_KEY` is optional and falls back to the same OpenAI key. Generate the hash secret with:

```bash
openssl rand -hex 32
```

`SUPABASE_SERVICE_ROLE_KEY` accepts either Supabase's recommended `sb_secret_...` server key or the legacy `service_role` key. Apply `supabase/migrations/20260808000000_create_rate_limits.sql` before starting the production application. Elevated Supabase keys are server-only and must never use a `NEXT_PUBLIC_` prefix.

For network-free development, set `HERALDIA_USE_FIXTURES=true` and `RATE_LIMIT_BACKEND=memory`. Fixture content is synthetic and is never presented as real historical research.

## Commands

```bash
bun dev
bun test
bun run check
bun run typecheck
bun run build
```

## Rate limits

Research and image routes enforce separate daily limits per HMAC-anonymized IP. Image requests also enforce a cooldown and a concurrent-request cap. Supabase executes acquisition atomically inside Postgres, so limits remain consistent across server instances and restarts. The API fails closed when the rate-limit service is unavailable. Only short-lived HMAC identifiers and counters are retained, and rows older than seven days are deleted automatically.

## Privacy

- The surname and optional family context are sent to the configured research provider.
- Visual briefs are sent to OpenAI for image generation.
- API keys remain on the server.
- The server does not persist research, family context, prompts, or images.
- Supabase stores only HMAC-anonymized rate-limit identifiers and counters.
- Drafts remain in the user's browser and can be cleared from the interface.
