import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { appToPrismaRole, prismaRoleToApp } from "@/lib/auth/app-role-map";
import { requireSuperAdmin } from "@/lib/auth/require-super-admin";
import { createUserSchema } from "@/lib/users/create-user-schema";
import { sendInvitationEmail } from "@/lib/email/send-invitation-email";

const INVITE_EXPIRY_MS = 48 * 60 * 60 * 1000;

export async function GET() {
  const gate = await requireSuperAdmin();
  if (gate instanceof NextResponse) return gate;

  try {
    const rows = await prisma.user.findMany({
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        name: true,
        imageUrl: true,
        appRole: true,
        createdAt: true,
        passwordHash: true,
      },
    });
    const users = rows.map((u) => ({
      id: u.id,
      email: u.email,
      firstName: u.firstName,
      lastName: u.lastName,
      name: u.name,
      imageUrl: u.imageUrl,
      appRole: prismaRoleToApp(u.appRole),
      createdAt: u.createdAt.toISOString(),
      passwordSet: u.passwordHash != null,
    }));
    return NextResponse.json({ users });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Impossible de charger les utilisateurs." }, { status: 503 });
  }
}

export async function POST(req: Request) {
  const gate = await requireSuperAdmin();
  if (gate instanceof NextResponse) return gate;

  if (process.env.NODE_ENV === "production" && !process.env.RESEND_API_KEY?.trim()) {
    return NextResponse.json(
      { error: "Configuration email manquante : définissez RESEND_API_KEY (Resend) pour envoyer les invitations." },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }

  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { email, firstName, lastName, appRole } = parsed.data;
  let imageUrl: string | undefined = parsed.data.imageUrl?.trim();
  if (imageUrl === "") imageUrl = undefined;
  if (imageUrl) {
    try {
      void new URL(imageUrl);
    } catch {
      return NextResponse.json({ error: "URL de photo invalide." }, { status: 400 });
    }
  }

  const displayName = `${firstName} ${lastName}`.trim();
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const raw = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(raw).digest("hex");
  const setPasswordUrl = `${baseUrl}/reset-password?token=${raw}`;

  let createdUserId: string | null = null;

  try {
    const user = await prisma.user.create({
      data: {
        email: email.toLowerCase(),
        firstName,
        lastName,
        name: displayName,
        imageUrl: imageUrl ?? null,
        appRole: appToPrismaRole(appRole),
        passwordHash: null,
      },
      select: { id: true, email: true },
    });
    createdUserId = user.id;

    await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });
    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt: new Date(Date.now() + INVITE_EXPIRY_MS),
      },
    });

    const sendResult = await sendInvitationEmail({
      to: user.email,
      firstName,
      setPasswordUrl,
    });

    if (!sendResult.sent && sendResult.skippedReason === "missing_resend_key") {
      return NextResponse.json(
        {
          id: user.id,
          email: user.email,
          message:
            "Utilisateur créé. En local sans RESEND_API_KEY, utilisez le lien ci-dessous pour tester la création de mot de passe.",
          debugInviteUrl: setPasswordUrl,
        },
        { status: 201 },
      );
    }

    return NextResponse.json(
      {
        id: user.id,
        email: user.email,
        message: "Invitation envoyée par email. Le destinataire pourra définir son mot de passe via le lien (48 h).",
      },
      { status: 201 },
    );
  } catch (e: unknown) {
    if (createdUserId) {
      try {
        await prisma.user.delete({ where: { id: createdUserId } });
      } catch {
        /* ignore */
      }
    }

    const code = typeof e === "object" && e !== null && "code" in e ? (e as { code?: string }).code : undefined;
    if (code === "P2002") {
      return NextResponse.json({ error: "Un compte existe déjà avec cet email." }, { status: 409 });
    }

    console.error(e);
    const msg =
      e instanceof Error && e.message.includes("RESEND")
        ? "Configuration email invalide ou envoi refusé."
        : "Impossible de créer l’utilisateur ou d’envoyer l’invitation.";
    return NextResponse.json({ error: msg }, { status: 503 });
  }
}
