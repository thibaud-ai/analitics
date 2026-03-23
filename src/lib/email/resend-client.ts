import { Resend } from "resend";

export function getResend(): Resend | null {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) return null;
  return new Resend(key);
}

/** Expéditeur (domaine vérifié en prod ; onboarding@resend.dev pour tests Resend). */
export function getEmailFrom(): string {
  return process.env.EMAIL_FROM?.trim() ?? "BuildTracker <onboarding@resend.dev>";
}
