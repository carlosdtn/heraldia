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
- Use Supabase only for durable rate-limit counters; never persist surname research, family context, prompts, or images on the server.

## Verification

```bash
bun test
bun run check
bun run typecheck
bun run build
```

Use `HERALDIA_USE_FIXTURES=true` for network-free local development and API verification.
