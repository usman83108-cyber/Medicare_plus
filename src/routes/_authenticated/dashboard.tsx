import { createFileRoute } from "@tanstack/react-router";

import { DashboardPage } from "@/components/medicare/medicare-pages";
import { medicinesQueryOptions, prescriptionsQueryOptions, profileQueryOptions, recentDosesQueryOptions, todayTakenCountQueryOptions } from "@/lib/medicare-data";
import { pageMeta } from "@/lib/route-meta";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: pageMeta("Medication overview | Medicare+", "Review your medicine schedule, dose records, prescription files, and stock alerts.") }),
  loader: async ({ context }) => Promise.all([
    context.queryClient.ensureQueryData(profileQueryOptions()),
    context.queryClient.ensureQueryData(medicinesQueryOptions()),
    context.queryClient.ensureQueryData(recentDosesQueryOptions(30)),
    context.queryClient.ensureQueryData(prescriptionsQueryOptions()),
    context.queryClient.ensureQueryData(todayTakenCountQueryOptions()),
  ]),
  component: DashboardPage,
});