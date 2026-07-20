"use client";

import { useRouter } from "next/navigation";
import type { CompetitionOption } from "@/lib/competitions";

export default function CompetitionSelector({
  competitions,
  activeSlug,
  basePath,
}: {
  competitions: CompetitionOption[];
  activeSlug: string;
  basePath: string;
}) {
  const router = useRouter();

  if (competitions.length <= 1) return null;

  return (
    <select
      value={activeSlug}
      onChange={(event) => router.push(`${basePath}/${event.target.value}`)}
      className="w-full rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2 text-sm text-white"
    >
      {competitions.map((competition) => (
        <option key={competition.slug} value={competition.slug}>
          {competition.name}
        </option>
      ))}
    </select>
  );
}
