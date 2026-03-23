import { z } from "zod";

/** Schéma création chantier — prêt pour Server Action + formulaire. */
export const createProjectSchema = z.object({
  name: z.string().min(1),
  clientName: z.string().min(1),
  startDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
  forecastMonthCount: z.number().int().min(1).max(120),
  monthlyClientBillingEuro: z.number().nonnegative(),
  additionalWorksEuro: z.number().nonnegative(),
  totalMarketEuro: z.number().nonnegative(),
  startingAdvanceEuro: z.number().nonnegative(),
  organizationId: z.string().min(1),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
