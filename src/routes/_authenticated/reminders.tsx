import { createFileRoute } from "@tanstack/react-router";

import { RemindersPage } from "@/components/medicare/medicare-pages";
import { medicinesQueryOptions, recentDosesQueryOptions } from "@/lib/medicare-data";
import { pageMeta } from "@/lib/route-meta";

export const Route = createFileRoute("/_authenticated/reminders")({
  head: () => ({ meta: pageMeta("Medication reminders | Medicare+", "See saved medicine times and record doses in your personal schedule.") }),
  loader: async ({ context }) => Promise.all([
    context.queryClient.ensureQueryData(medicinesQueryOptions()),
    context.queryClient.ensureQueryData(recentDosesQueryOptions(100)),
  ]),
  component: RemindersPage,
});