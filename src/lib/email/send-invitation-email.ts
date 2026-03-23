import { getEmailFrom, getResend } from "./resend-client";
import { escapeHtml } from "./html-escape";

export async function sendInvitationEmail(params: {
  to: string;
  firstName: string;
  setPasswordUrl: string;
}): Promise<{ sent: boolean; skippedReason?: string }> {
  const resend = getResend();
  const { to, firstName, setPasswordUrl } = params;
  const safeName = escapeHtml(firstName.trim() || "Bonjour");

  const html = `
<!DOCTYPE html>
<html>
<body style="font-family: system-ui, sans-serif; line-height: 1.5; color: #0f172a;">
  <p>Bonjour ${safeName},</p>
  <p>Vous avez été invité·e à rejoindre <strong>BuildTracker</strong>. Cliquez sur le bouton ci-dessous pour <strong>définir votre mot de passe</strong> et accéder à la plateforme.</p>
  <p style="margin: 24px 0;">
    <a href="${setPasswordUrl}" style="display: inline-block; background: #2563eb; color: white; text-decoration: none; padding: 12px 20px; border-radius: 8px; font-weight: 600;">Créer mon mot de passe</a>
  </p>
  <p style="font-size: 13px; color: #64748b;">Ce lien expire sous 48 heures. Si vous n’êtes pas à l’origine de cette demande, ignorez ce message.</p>
  <p style="font-size: 12px; color: #94a3b8; word-break: break-all;">${escapeHtml(setPasswordUrl)}</p>
</body>
</html>`;

  const text = `Bonjour ${firstName.trim() || ""},

Vous avez été invité·e à rejoindre BuildTracker. Définissez votre mot de passe en ouvrant ce lien (valide 48 h) :
${setPasswordUrl}

Si vous n’êtes pas à l’origine de cette demande, ignorez ce message.`;

  if (!resend) {
    if (process.env.NODE_ENV === "development") {
      console.warn("[email] RESEND_API_KEY manquant — invitation non envoyée. URL:", setPasswordUrl);
      return { sent: false, skippedReason: "missing_resend_key" };
    }
    throw new Error("RESEND_API_KEY est requis pour envoyer les invitations.");
  }

  const result = await resend.emails.send({
    from: getEmailFrom(),
    to: [to],
    subject: "Invitation BuildTracker — créez votre compte",
    html,
    text,
  });

  if (result.error) {
    console.error("[email] Resend invitation error:", result.error);
    const msg =
      "message" in result.error && typeof result.error.message === "string"
        ? result.error.message
        : "Envoi email impossible.";
    throw new Error(msg);
  }

  return { sent: true };
}
