import { AppShell } from "@/components/shell/app-shell";
import { getFirmContext } from "@/lib/firm-clock";

export default async function AuthenticatedLayout({
  children
}: Readonly<{ children: React.ReactNode }>) {
  const { session, organisation } = await getFirmContext();

  return (
    <AppShell
      actor={{
        name: session.actor.name,
        email: session.actor.email,
        role: session.actor.role,
        permissions: session.actor.permissions
      }}
      organisation={{
        id: organisation.id,
        name: organisation.name
      }}
      memberships={session.memberships}
    >
      {children}
    </AppShell>
  );
}
