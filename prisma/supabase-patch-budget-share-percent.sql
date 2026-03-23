-- Part du total marché par ligne ouvrage (saisie %) — aligné sur prisma/schema.prisma
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'WorkItem'
      AND column_name = 'budgetShareOfMarketPercent'
  ) THEN
    ALTER TABLE "WorkItem"
    ADD COLUMN "budgetShareOfMarketPercent" DECIMAL(18, 6) NOT NULL DEFAULT 0;
  END IF;
END $$;

-- Rétro-remplissage : % ≈ budget ligne / total marché chantier (lignes encore à 0 %)
UPDATE "WorkItem" w
SET "budgetShareOfMarketPercent" = ROUND(
  (CAST(w."totalBudgetEuro" AS DOUBLE PRECISION) / NULLIF(CAST(p."totalMarketEuro" AS DOUBLE PRECISION), 0)) * 10000
) / 100.0
FROM "Project" p
WHERE p.id = w."projectId"
  AND CAST(p."totalMarketEuro" AS DOUBLE PRECISION) > 0
  AND w."budgetShareOfMarketPercent" = 0
  AND CAST(w."totalBudgetEuro" AS DOUBLE PRECISION) <> 0;
