# Planification synchronisation mensuelle

## Objectif

Le **5 de chaque mois**, déclencher `syncMonthlyProjectData` pour chaque chantier actif afin d’importer les réels (fournisseur / facturé client) et d’écrire :

- `ProjectSyncRun` (statut, erreurs, `idempotencyKey`)
- `WorkItemMonthlyActual` (upsert non destructif)
- `ProjectSyncSnapshot` (historique immuable par run)

## Vercel

Ajouter dans `vercel.json` :

```json
{
  "crons": [{ "path": "/api/cron/monthly-sync", "schedule": "0 6 5 * *" }]
}
```

La route `GET /api/cron/monthly-sync` vérifie `Authorization: Bearer $CRON_SECRET`.

## Autres hébergeurs

Utiliser **cron système**, **GitHub Actions** (`schedule`), ou **pg_cron** + `curl` vers la même URL protégée.

## Idempotence

Clé recommandée : `${projectId}:${periodYYYYMM}` — si un run `SUCCESS` existe déjà pour cette clé, ne pas réécraser les snapshots (option : marquer run comme `SKIPPED`).
