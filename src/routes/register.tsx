import { createFileRoute, redirect } from "@tanstack/react-router";

import { ensureGuestSession } from "@/lib/medicare-data";

export const Route = createFileRoute("/register")({
  ssr: false,
  beforeLoad: async () => {
    await ensureGuestSession();
    throw redirect({ to: "/dashboard", replace: true });
  },
});
