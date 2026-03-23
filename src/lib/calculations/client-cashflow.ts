/** TVA France — à ajuster si le contrat prévoit un autre taux. */
export const TVA_FR_TAUX = 0.2;

/** Retenue de garantie : 5 % du TTC (affichage et calculs de trésorerie). */
export const RG_SUR_TTC_TAUX = 0.05;

export function htVersTtc(ht: number): number {
  return ht * (1 + TVA_FR_TAUX);
}

export function rgSurTtc(ttc: number): number {
  return ttc * RG_SUR_TTC_TAUX;
}

/** TTC net de RG (ce qui reste à encaisser côté TTC après retenue). */
export function sommeEncaisserTtc(ttc: number): number {
  return ttc - rgSurTtc(ttc);
}
