"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { APP_ROLE_HINTS, APP_ROLE_LABELS, APP_ROLES, type AppRole } from "@/lib/auth/app-role";

type InviteUserFormProps = {
  onSuccess: () => void;
};

export function InviteUserForm({ onSuccess }: InviteUserFormProps) {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [appRole, setAppRole] = useState<AppRole>("charge_affaires");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [debugInviteUrl, setDebugInviteUrl] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccessMessage(null);
    setDebugInviteUrl(null);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName,
          lastName,
          email,
          imageUrl: imageUrl.trim() || undefined,
          appRole,
        }),
      });
      const data = (await res.json()) as {
        error?: unknown;
        message?: string;
        debugInviteUrl?: string;
      };
      if (!res.ok) {
        const msg =
          typeof data.error === "string"
            ? data.error
            : "Impossible d’inviter l’utilisateur.";
        setError(msg);
        return;
      }
      setSuccessMessage(typeof data.message === "string" ? data.message : "Invitation envoyée.");
      if (typeof data.debugInviteUrl === "string") {
        setDebugInviteUrl(data.debugInviteUrl);
      }
      setFirstName("");
      setLastName("");
      setEmail("");
      setImageUrl("");
      setAppRole("charge_affaires");
      onSuccess();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <h2 className="text-base font-semibold text-slate-900">Inviter un utilisateur</h2>
      <p className="mt-1 text-sm text-slate-500">
        Un email d’invitation (Resend) est envoyé : la personne définit son mot de passe puis accède à la plateforme. Choisissez son rôle ci-dessous.
      </p>

      <form onSubmit={handleSubmit} className="mt-5 grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="inv-first">Prénom</Label>
            <Input
              id="inv-first"
              required
              autoComplete="given-name"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="Camille"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="inv-last">Nom</Label>
            <Input
              id="inv-last"
              required
              autoComplete="family-name"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="Dupont"
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="inv-email">Adresse email</Label>
          <Input
            id="inv-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="camille.dupont@entreprise.fr"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="inv-photo">Photo (URL, optionnel)</Label>
          <Input
            id="inv-photo"
            type="url"
            inputMode="url"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="https://…"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="inv-role">Rôle sur la plateforme</Label>
          <select
            id="inv-role"
            className="flex h-9 w-full max-w-md rounded-md border border-slate-200 bg-white px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30"
            value={appRole}
            onChange={(e) => setAppRole(e.target.value as AppRole)}
          >
            {APP_ROLES.map((r) => (
              <option key={r} value={r}>
                {APP_ROLE_LABELS[r]}
              </option>
            ))}
          </select>
          <p className="text-xs text-slate-500">{APP_ROLE_HINTS[appRole]}</p>
        </div>

        {successMessage ? (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950">
            <p className="font-medium">{successMessage}</p>
            {debugInviteUrl ? (
              <p className="mt-2 break-all font-mono text-xs text-emerald-900">
                Dev (sans RESEND) :{" "}
                <a href={debugInviteUrl} className="underline">
                  {debugInviteUrl}
                </a>
              </p>
            ) : null}
          </div>
        ) : null}
        {error ? <p className="text-sm text-red-600">{error}</p> : null}

        <div className="flex flex-wrap gap-3 pt-1">
          <Button type="submit" disabled={submitting}>
            {submitting ? "Envoi…" : "Envoyer l’invitation"}
          </Button>
        </div>
      </form>
    </section>
  );
}
