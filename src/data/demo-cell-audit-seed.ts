import type { CellAuditMap } from "@/lib/audit/cell-audit-types";
import { makeAuditKey } from "@/lib/audit/cell-audit-types";

/** Données de démo : quelques cellules avec historique (IDs = jeu démo résidence Chevin). */
export const demoCellAuditSeed: CellAuditMap = {
  [makeAuditKey("wi-lot-a-1", 1, "prevEuro")]: [
    {
      id: "a1",
      atIso: "2026-03-18T09:15:00.000Z",
      firstName: "Marie",
      lastName: "Lefèvre",
      photoUrl: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=96&h=96&fit=crop",
      fieldLabel: "Prév. €",
      previousLabel: "19 000 €",
      newLabel: "20 000 €",
    },
    {
      id: "a2",
      atIso: "2026-03-19T14:32:00.000Z",
      firstName: "Thomas",
      lastName: "Bernard",
      photoUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=96&h=96&fit=crop",
      fieldLabel: "Prév. €",
      previousLabel: "20 000 €",
      newLabel: "20 000 €",
    },
  ],
  [makeAuditKey("wi-lot-b-1", 2, "actEuro")]: [
    {
      id: "b1",
      atIso: "2026-03-17T11:00:00.000Z",
      firstName: "Sophie",
      lastName: "Morel",
      photoUrl: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=96&h=96&fit=crop",
      fieldLabel: "Réel €",
      previousLabel: "20 000 €",
      newLabel: "21 000 €",
    },
  ],
  [makeAuditKey("wi-lot-b-2", 3, "prevPct")]: [
    {
      id: "c1",
      atIso: "2026-03-20T08:45:00.000Z",
      firstName: "Lucas",
      lastName: "Petit",
      photoUrl: null,
      fieldLabel: "Prév. %",
      previousLabel: "20,0 %",
      newLabel: "22,0 %",
    },
    {
      id: "c2",
      atIso: "2026-03-20T16:20:00.000Z",
      firstName: "Alice",
      lastName: "Martin",
      photoUrl: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=96&h=96&fit=crop",
      fieldLabel: "Prév. %",
      previousLabel: "22,0 %",
      newLabel: "28,0 %",
    },
  ],
};
