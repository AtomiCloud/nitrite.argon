# SnatcherSeal web (argon)

Next.js front end for SnatcherSeal: book KTMB Shuttle Tebrau tickets between Woodlands CIQ and JB Sentral,
track the queue, manage a wallet. Talks to the zinc API; signs users in with self-hosted Logto.

```bash
direnv allow
task setup        # deps + .env.local
task dev:mock     # http://localhost:3000 with mock data, no Logto/zinc needed
task check        # typecheck + lint + unit tests
```

Docs: [`docs/NEXTJS-PLAN.md`](docs/NEXTJS-PLAN.md) (stack, auth, page groups, design) ·
[`docs/ARGON-INVENTORY.md`](docs/ARGON-INVENTORY.md) (behaviour contract) · [`docs/screens`](docs/screens).

Configuration is environment only; see [`.env.example`](.env.example). Container: `Dockerfile` (standalone output, port 3000).
