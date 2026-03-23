# BuildTracker — architecture cible

## Vue d’ensemble

Application **Next.js (App Router)** servie comme front + **API Routes** (ou Server Actions) pour les mutations. La logique métier **purement calculable** vit dans `src/lib/calculations` ; le mapping **API externe** dans `src/lib/sync` ; le **modèle relationnel** dans **PostgreSQL / Prisma**.

Multi-tenant SaaS : **`Organization` → `Project` → `WorkItem` / `ProjectMonth`**. Les utilisateurs sont reliés via **`OrganizationMember`** (rôles).

## Flux de données

1. **Saisie manuelle** : prévisionnel % (`WorkItemMonthlyPlan`), structure ouvrages, budgets ligne.
2. **Import mensuel** : job planifié (ex. cron le 5) ou bouton « Synchro » → `ProjectSyncRun` → client abstrait → écriture `WorkItemMonthlyActual` + **`ProjectSyncSnapshot`** (historique immuable).
3. **Affichage** : agrégation en mémoire (ou vues SQL plus tard) → tableau + KPI ; champs **calculés** jamais persistés comme source de vérité (reproductibles).

## Conventions métier (résumé)

- **Écart tableau (Diff €)** : `plannedBudgetEuro - actualClientInvoicedExVatEuro` (prévision vs facturation client du mois).
- **Écart charge (KPI cumul)** : `Σ prévi − Σ réel fournisseur` pour le bandeau « prévi. vs réel (charge) ».
- **Reste à facturer (ligne)** : `max(0, totalBudgetLineEuro - cumulativeClientInvoicedExVatEuro)` — convention MVP documentée dans `FORMULAS.md` ; à affiner par contrat réel.

## Sync & idempotence

- Chaque run a un **`idempotencyKey`** (ex. `projectId + période YYYY-MM`).
- Re-lancer le même mois : mise à jour des `Actual` **ou** skip selon statut — implémenté dans `syncMonthlyProjectData`.

## Dossiers clés

| Dossier | Rôle |
|--------|------|
| `src/lib/calculations` | Formules pures, tests unitaires possibles |
| `src/lib/sync` | `externalApiClient`, mapping, orchestration |
| `src/lib/formatters` | Monnaie, pourcentages |
| `src/features/projects` | UI chantier (tableau, KPI) |
| `prisma/` | Schéma et migrations |
