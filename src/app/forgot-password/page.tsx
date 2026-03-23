"use client";

import Link from "next/link";
import { useState } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [debugUrl, setDebugUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);
    setDebugUrl(null);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as { error?: string; message?: string; debugResetUrl?: string; ok?: boolean };
      if (!res.ok) {
        setError(data.error ?? "Une erreur est survenue.");
        return;
      }
      setMessage(data.message ?? "Si un compte correspond à cette adresse, vous recevrez un lien pour réinitialiser votre mot de passe.");
      if (typeof data.debugResetUrl === "string") {
        setDebugUrl(data.debugResetUrl);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Mot de passe oublié"
      subtitle="Indiquez votre adresse email. Si un compte existe, vous pourrez définir un nouveau mot de passe."
    >
      <form onSubmit={handleSubmit} className="grid gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="forgot-email">Email</Label>
          <Input
            id="forgot-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="vous@entreprise.fr"
          />
        </div>
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        {message ? <p className="text-sm text-slate-600">{message}</p> : null}
        {debugUrl ? (
          <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
            <p className="font-medium">Mode développement — lien de test :</p>
            <Link href={debugUrl} className="mt-1 break-all text-blue-700 underline">
              {debugUrl}
            </Link>
          </div>
        ) : null}
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? "Envoi…" : "Envoyer le lien"}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm">
        <Link href="/login" className="font-medium text-blue-600 hover:text-blue-700">
          ← Retour à la connexion
        </Link>
      </p>
    </AuthShell>
  );
}
