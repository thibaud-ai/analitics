import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { hashPassword } from "@/lib/auth/password";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }
  const token =
    typeof body === "object" && body !== null && "token" in body ? String((body as { token?: unknown }).token ?? "") : "";
  const password =
    typeof body === "object" && body !== null && "password" in body ? String((body as { password?: unknown }).password ?? "") : "";
  if (!token || !password) {
    return NextResponse.json({ error: "Jeton et mot de passe requis." }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json({ error: "Le mot de passe doit contenir au moins 8 caractères." }, { status: 400 });
  }

  const tokenHash = createHash("sha256").update(token).digest("hex");

  try {
    const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash } });
    if (!record || record.usedAt || record.expiresAt < new Date()) {
      return NextResponse.json({ error: "Lien invalide ou expiré. Demandez un nouveau lien." }, { status: 400 });
    }
    const hash = await hashPassword(password);
    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash: hash },
      }),
      prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
    ]);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Impossible de réinitialiser le mot de passe." }, { status: 503 });
  }
}
