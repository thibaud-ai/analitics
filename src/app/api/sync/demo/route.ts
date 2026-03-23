import { NextResponse } from "next/server";

/** Démo : simule une synchro réussie (brancher `syncMonthlyProjectData` + Prisma en prod). */
export async function POST() {
  return NextResponse.json({
    ok: true,
    lastSuccessAtIso: new Date().toISOString(),
    message: "Synchronisation simulée — remplacer par persistance Prisma + client API réel.",
  });
}
