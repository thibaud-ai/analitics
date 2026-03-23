import { NextResponse } from "next/server";

/**
 * Cron HTTP (ex. Vercel Cron le 5 à 06:00 UTC) — vérifier `CRON_SECRET` en production.
 * @example curl -H "Authorization: Bearer $CRON_SECRET" https://.../api/cron/monthly-sync
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = request.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }
  }

  // En prod : lister les projets actifs, appeler syncMonthlyProjectData pour la période YYYY-MM précédente.
  return NextResponse.json({
    ok: true,
    ranAt: new Date().toISOString(),
    note: "Brancher énumération Project + syncMonthlyProjectData + idempotencyKey",
  });
}
