import { createFileRoute } from "@tanstack/react-router";

import { ReportsPage } from "@/components/medicare/medicare-pages";
import { medicinesQueryOptions, reportSummaryQueryOptions } from "@/lib/medicare-data";
import { pageMeta } from "@/lib/route-meta";

export const Route = createFileRoute("/_authenticated/reports")({
  head: () => ({ meta: pageMeta("Dose history reports | Medicare+", "Review totals and recent manually recorded dose history.") }),
  loader: async ({ context }) => Promise.all([
    context.queryClient.ensureQueryData(reportSummaryQueryOptions()),
    context.queryClient.ensureQueryData(medicinesQueryOptions()),
  ]),
  component: ReportsPage,
});