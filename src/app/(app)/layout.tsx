import { redirect } from "next/navigation";
import { auth } from "@/auth";
import TopBar from "@/components/TopBar";
import GameSelector from "@/components/GameSelector";
import BottomNav from "@/components/BottomNav";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session) redirect("/login");

  return (
    <div className="flex-1 flex flex-col pb-20">
      <TopBar userName={session.user.name ?? session.user.email ?? ""} />
      <GameSelector />
      <main className="flex-1">{children}</main>
      <BottomNav />
    </div>
  );
}
