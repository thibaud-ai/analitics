# BuildTracker

SaaS de **suivi de coûts chantier** (prévisionnel vs réel, acompte, reste à facturer, marge, coefficient).

## Stack

- Next.js 16 (App Router) + TypeScript strict
- Tailwind CSS 4 + composants UI type shadcn (Radix + CVA)
- Prisma 5 + PostgreSQL (schéma prêt ; écran MVP alimenté par **données démo**)
- Zod (`src/lib/validation/project.ts`)
- Calculs purs : `src/lib/calculations/`

> Le tableau MVP utilise un **`<table>` natif** (sticky multi-colonnes + groupes par mois). Une migration vers **TanStack Table** reste pertinente pour l’édition inline et la virtualisation.

## Démarrage

```bash
npm install
cp .env.example .env.local
# Renseigner NEXT_PUBLIC_SUPABASE_URL + SUPABASE_DB_PASSWORD (mot de passe PostgreSQL Supabase), voir .env.example
npx prisma generate
npm run dev
```

Ouvrir [http://localhost:3000](http://localhost:3000) — démo **Résidence Chevin**.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Formules métier](docs/FORMULAS.md)
- [Cron sync](docs/CRON.md)

## Scripts utiles

| Script | Rôle |
|--------|------|
| `npm run dev` | Serveur de dev |
| `npm run build` | Build production |
| `npm run db:migrate` | Migrations (après config base Supabase) |

## API

- `POST /api/sync/demo` — synchro **simulée** (met à jour l’horodatage côté client démo)
- `GET /api/cron/monthly-sync` — point d’entrée cron (option `CRON_SECRET`)

## Arborescence (principale)

```
src/
  app/                 # routes, layout, API
  components/ui/       # primitives réutilisables
  features/projects/   # écran chantier
  lib/
    calculations/      # formules métier
    dates/               # génération des mois
    domain/              # types métier
    formatters/
    sync/                # client API abstrait + orchestration
    validation/
    db/                  # client Prisma
  data/                  # jeux de démo
prisma/schema.prisma
docs/
```
