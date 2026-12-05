import { Outlet, createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/medicare/app-shell";
import { ensureGuestSession, profileQueryOptions } from "@/lib/medicare-data";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    await ensureGuestSession();
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(profileQueryOptions()),
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  return <AppShell><Outlet /></AppShell>;
}
