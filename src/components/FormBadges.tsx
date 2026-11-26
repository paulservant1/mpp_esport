import type { FormResult } from "@/lib/teamForm";

export default function FormBadges({ form }: { form: FormResult[] | undefined }) {
  if (!form || form.length === 0) return null;

  return (
    <div className="flex gap-0.5">
      {form.map((result, index) => (
        <span
          key={index}
          title={result === "W" ? "Victoire" : "Défaite"}
          className={`h-2.5 w-2.5 rounded-sm ${result === "W" ? "bg-green-500" : "bg-red-500"}`}
        />
      ))}
    </div>
  );
}
