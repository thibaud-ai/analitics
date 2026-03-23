import { Prisma } from "@prisma/client";

/**
 * Bornes alignées sur le schéma Prisma (`@db.Decimal(18, 2)` / `(18, 6)`).
 * Les `number` IEEE ne doivent pas être la seule source pour les € ou % vers la base :
 * arrondis et comparaisons passent par `Prisma.Decimal` (decimal.js).
 */
const PCT_ABS_MAX = new Prisma.Decimal("99999.9999");
const EUR_ABS_MAX = new Prisma.Decimal("9999999999999999.99");

export function totalBudgetEuroToPrismaDecimal(euro: number): Prisma.Decimal {
  if (!Number.isFinite(euro)) return new Prisma.Decimal("0");
  let d = new Prisma.Decimal(euro).toDecimalPlaces(2);
  if (d.gt(EUR_ABS_MAX)) d = EUR_ABS_MAX;
  if (d.lt(EUR_ABS_MAX.neg())) d = EUR_ABS_MAX.neg();
  return d;
}

/**
 * Part % du marché : `(ligne € / total marché) × 100`, entièrement en Decimal.
 * `toDecimalPlaces(4)` reste valide pour une colonne `(18, 6)` et pour les anciennes bases `(9, 4)`.
 */
export function budgetSharePercentFromEuroDecimal(
  lineEuro: Prisma.Decimal,
  totalMarketEuro: Prisma.Decimal,
): Prisma.Decimal {
  if (totalMarketEuro.lte(0)) return new Prisma.Decimal("0");
  let d = lineEuro.mul(100).div(totalMarketEuro).toDecimalPlaces(4);
  if (d.gt(PCT_ABS_MAX)) d = PCT_ABS_MAX;
  if (d.lt(PCT_ABS_MAX.neg())) d = PCT_ABS_MAX.neg();
  return d;
}
