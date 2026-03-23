import { getEmailFrom, getResend } from "./resend-client";
import { escapeHtml } from "./html-escape";

export async function sendPasswordResetEmail(params: {
  to: string;
  resetUrl: string;
}): Promise<{ sent: boolean; skippedReason?: string }> {
  const resend = getResend();
  const { to, resetUrl } = params;

  const html = `
<!DOCTYPE html>
<html>
<body style="font-family: system-ui, sans-serif; line-height: 1.5; color: #0f172a;">
  <p>Bonjour,</p>
  <p>Vous avez demandé à réinitialiser votre mot de passe sur <strong>BuildTracker</strong>.</p>
  <p style="margin: 24px 0;">
    <a href="${resetUrl}" style="display: inline-block; background: #2563eb; color: white; text-decoration: none; padding: 12px 20px; border-radius: 8px; font-weight: 600;">Réinitialiser mon mot de passe</a>
  </p>
  <p style="font-size: 13px; color: #64748b;">Ce lien expire sous 1 heure. Si vous n’êtes pas à l’origine de cette demande, ignorez ce message.</p>
  <p style="font-size: 12px; color: #94a3b8; word-break: break-all;">${escapeHtml(resetUrl)}</p>
</body>
</html>`;

  const text = `Réinitialisation du mot de passe BuildTracker (lien valide 1 h) :
${resetUrl}`;

  if (!resend) {
    if (process.env.NODE_ENV === "development") {
      console.warn("[email] RESEND_API_KEY manquant — reset non envoyé. URL:", resetUrl);
      return { sent: false, skippedReason: "missing_resend_key" };
    }
    throw new Error("RESEND_API_KEY est requis pour envoyer les emails.");
  }

  const result = await resend.emails.send({
    from: getEmailFrom(),
    to: [to],
    subject: "Réinitialisation de votre mot de passe — BuildTracker",
    html,
    text,
  });

  if (result.error) {
    console.error("[email] Resend reset error:", result.error);
    const msg =
      "message" in result.error && typeof result.error.message === "string"
        ? result.error.message
        : "Envoi email impossible.";
    throw new Error(msg);
  }

  return { sent: true };
}
