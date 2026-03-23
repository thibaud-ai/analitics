import { z } from "zod";

/** Champs de cadrage chantier — alignés sur `Project` Prisma / `ProjectFinancialFrame`. */
export const createProjectSchema = z.object({
  name: z.string().trim().min(1, "Nom obligatoire").max(200),
  clientName: z.string().trim().min(1, "Client obligatoire").max(200),
  startDateIso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format AAAA-MM-JJ"),
  forecastMonthCount: z.coerce.number().int().min(1).max(48),
  monthlyClientBillingEuro: z.coerce.number().finite().nonnegative(),
  additionalWorksEuro: z.coerce.number().finite().nonnegative(),
  totalMarketEuro: z.coerce.number().finite().positive(),
  startingAdvanceEuro: z.coerce.number().finite().nonnegative(),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
