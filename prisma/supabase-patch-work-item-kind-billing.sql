-- Ajoute la valeur d’enum WorkItemKind pour les lignes « information de facturation ».
-- Sur une base existante : exécuter une fois dans l’éditeur SQL Supabase (ou `npm run db:push`).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_enum e
    JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'WorkItemKind'
      AND e.enumlabel = 'BILLING_INFO'
  ) THEN
    ALTER TYPE "WorkItemKind" ADD VALUE 'BILLING_INFO';
  END IF;
END $$;
