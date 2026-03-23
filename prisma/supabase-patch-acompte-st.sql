-- Colonne ajoutée au modèle Prisma après création initiale de la base.
-- À exécuter dans Supabase → SQL Editor si vous ne pouvez pas lancer `npm run db:push`.

ALTER TABLE "WorkItemMonthlyActual"
  ADD COLUMN IF NOT EXISTS "acompteStEuro" DECIMAL(18,2) NOT NULL DEFAULT 0;
