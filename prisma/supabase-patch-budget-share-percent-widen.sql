-- Élargit `budgetShareOfMarketPercent` (anciennes bases en DECIMAL(9,4) → Prisma DECIMAL(18,6)).
-- À exécuter dans l’éditeur SQL Supabase si la sauvegarde du budget ligne échoue encore.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'WorkItem'
      AND column_name = 'budgetShareOfMarketPercent'
  ) THEN
    ALTER TABLE "WorkItem"
      ALTER COLUMN "budgetShareOfMarketPercent" TYPE DECIMAL(18, 6);
  END IF;
END $$;
