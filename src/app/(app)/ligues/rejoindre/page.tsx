import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { joinLeague } from "@/app/actions/leagues";

export default async function RejoindreLiguePage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  return (
    <div className="p-4 space-y-6 max-w-2xl mx-auto">
      <h1 className="text-xl font-bold">Rejoindre une ligue</h1>
      <p className="text-sm text-neutral-400">
        Demande le code d&apos;invitation à la personne qui a créé la ligue.
      </p>

      <form action={joinLeague} className="space-y-4">
        <div className="space-y-1">
          <label className="text-sm text-neutral-300">Code d&apos;invitation</label>
          <input
            name="inviteCode"
            type="text"
            required
            placeholder="A1B2C3D4"
            className="w-full rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2 uppercase tracking-widest"
          />
        </div>

        <button
          type="submit"
          className="w-full bg-yellow-500 text-black font-semibold rounded-lg py-2"
        >
          Rejoindre
        </button>
      </form>
    </div>
  );
}
