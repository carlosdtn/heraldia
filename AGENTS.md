# Heraldia project rules

- Use Bun for dependency management and scripts.
- Keep TypeScript strict and do not use `any`.
- Use Biome for formatting and linting.
- Preserve the existing Heraldia visual language unless a functional requirement makes a change necessary.
- Keep all UI copy, code, errors, and documentation in English.
- Never expose OpenAI keys to client components.
- Never present surname research as proof of ancestry, nobility, lineage membership, or heraldic rights.
- Keep etymological origin, historical place, earliest reference, modern distribution, user-declared family branch, lineage-specific heraldry, and generated artistic emblem separate.
- Do not add authentication or payments to the MVP.
- Keep the image model and quality in the environment, never as code constants; they are the dominant cost driver and must be tunable without a code change.
- Keep `MAX_CONCURRENT_IMAGE_REQUESTS` at 1, otherwise the image cooldown can be bypassed by that many parallel requests.

## Server-side persistence

Supabase is the durable store for rate-limit counters, cached research, and generated emblems. Persistence exists to cut cost and latency and to make emblems shareable; it is not a user-data warehouse.

- Keep two separate tiers. **Shared cache**: research keyed by normalized surname, which is public-record material and may be reused across every visitor. **User submission**: the specific surname, family context, style, and emblem a person generated. Never let a user submission leak into an answer served to someone else.
- Never key the shared research cache on family context. Family context is user-declared, is not evidence, and must not alter what another visitor receives.
- Treat family context as personal data: store only what a feature actually needs, and never expose it on a public share page.
- Store emblems as files in Supabase Storage and keep only the object path in Postgres. Never store base64 image payloads in a table column.
- Anything reachable without authentication must be explicitly marked shareable by the person who generated it. Public by default is a bug.
- Keep row-level security enabled and deny direct client access. All writes go through the server with the service key.
- Persisting research does not weaken any research rule: cached findings still separate evidence from inference and still carry their sources and disclaimers.

## Provider portability

- Reach for the AI SDK's portable options first (`reasoning`, `temperature`, `maxOutputTokens`). Use `providerOptions` only for behavior with no portable equivalent.
- Never call a provider factory such as `createOpenAI` from a feature module. Model and web-search construction belongs in `lib/ai/research-provider.ts` so a provider swap touches one file.
- Provider-executed web search is the only genuinely non-portable part of the research pipeline. Each provider exposes its own tool, so it stays behind the adapter and keeps the local tool name `web_search` regardless of provider.

## Verification

```bash
bun test
bun run check
bun run typecheck
bun run build
```

Use `HERALDIA_USE_FIXTURES=true` for network-free local development and API verification.
