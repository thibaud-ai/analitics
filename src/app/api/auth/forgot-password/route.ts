import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { sendInvitationEmail } from "@/lib/email/send-invitation-email";
import { sendPasswordResetEmail } from "@/lib/email/send-password-reset-email";

const INVITE_EXPIRY_MS = 48 * 60 * 60 * 1000;

const MSG_OK = "Si un compte correspond à cette adresse, un email de réinitialisation vient d’être envoyé.";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }
  const email =
    typeof body === "object" && body !== null && "email" in body ? String((body as { email?: unknown }).email ?? "").trim().toLowerCase() : "";
  if (!email) {
    return NextResponse.json({ error: "Email requis." }, { status: 400 });
  }

  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, firstName: true, passwordHash: true },
    });
    if (!user) {
      return NextResponse.json({ ok: true, message: MSG_OK });
    }

    const raw = randomBytes(32).toString("hex");
    const tokenHash = createHash("sha256").update(raw).digest("hex");
    const pendingInvite = user.passwordHash == null;
    const expiresAt = new Date(Date.now() + (pendingInvite ? INVITE_EXPIRY_MS : 60 * 60 * 1000));

    await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });
    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });
    const resetUrl = `${baseUrl}/reset-password?token=${raw}`;

    try {
      const sendResult = pendingInvite
        ? await sendInvitationEmail({
            to: user.email,
            firstName: user.firstName?.trim() || "Bonjour",
            setPasswordUrl: resetUrl,
          })
        : await sendPasswordResetEmail({ to: user.email, resetUrl });

      if (!sendResult.sent && sendResult.skippedReason === "missing_resend_key") {
        return NextResponse.json({
          ok: true,
          message: MSG_OK,
          debugResetUrl: resetUrl,
        });
      }
    } catch (e) {
      console.error(e);
      await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });
      return NextResponse.json({ error: "Impossible d’envoyer l’email. Réessayez plus tard." }, { status: 503 });
    }
    return NextResponse.json({ ok: true, message: MSG_OK });
  } catch {
    /* pas de base : message générique */
  }

  return NextResponse.json({ ok: true, message: MSG_OK });
}
