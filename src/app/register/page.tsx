"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function RegisterPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    const formData = new FormData(event.currentTarget);
    const payload = {
      name: formData.get("name"),
      email: formData.get("email"),
      password: formData.get("password"),
    };

    const response = await fetch("/api/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      setError(data.error ?? "Une erreur est survenue");
      setLoading(false);
      return;
    }

    const result = await signIn("credentials", {
      email: payload.email,
      password: payload.password,
      redirect: false,
    });

    setLoading(false);
    if (result?.error) {
      setError("Inscription réussie, mais la connexion a échoué. Réessaie de te connecter.");
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <div className="flex-1 flex items-center justify-center px-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm space-y-4 bg-neutral-900 border border-neutral-800 rounded-xl p-6"
      >
        <h1 className="text-2xl font-black text-center text-yellow-400">MPP ESPORT</h1>
        <p className="text-center text-neutral-400 text-sm">Crée ton compte pronostiqueur</p>

        {error && <p className="text-red-400 text-sm text-center">{error}</p>}

        <div className="space-y-1">
          <label className="text-sm text-neutral-300">Pseudo</label>
          <input
            name="name"
            type="text"
            required
            minLength={2}
            className="w-full rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2"
          />
        </div>
        <div className="space-y-1">
          <label className="text-sm text-neutral-300">Email</label>
          <input
            name="email"
            type="email"
            required
            className="w-full rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2"
          />
        </div>
        <div className="space-y-1">
          <label className="text-sm text-neutral-300">Mot de passe</label>
          <input
            name="password"
            type="password"
            required
            minLength={6}
            className="w-full rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-yellow-500 text-black font-semibold rounded-lg py-2 disabled:opacity-50"
        >
          {loading ? "Création..." : "Créer mon compte"}
        </button>
        <p className="text-center text-sm text-neutral-400">
          Déjà inscrit ?{" "}
          <Link href="/login" className="text-yellow-400 underline">
            Connecte-toi
          </Link>
        </p>
      </form>
    </div>
  );
}
