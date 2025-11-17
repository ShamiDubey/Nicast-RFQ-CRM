import { redirect } from "next/navigation";
import { getAuthSession } from "@/lib/auth/session";
import { DashboardShell } from "@/components/layout/dashboard-shell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getAuthSession();

  if (!session) {
    redirect("/login");
  }

  const user = {
    name: session.user.name,
    email: session.user.email,
    role: session.user.role,
    avatarUrl: null as string | null,
  };

  return <DashboardShell user={user}>{children}</DashboardShell>;
}
