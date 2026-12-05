import { createFileRoute } from "@tanstack/react-router";

import { SettingsPage } from "@/components/medicare/medicare-pages";
import { profileQueryOptions } from "@/lib/medicare-data";
import { pageMeta } from "@/lib/route-meta";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: pageMeta("Account settings | Medicare+", "Review your account profile and saved language preference.") }),
  loader: ({ context }) => context.queryClient.ensureQueryData(profileQueryOptions()),
  component: SettingsPage,
});