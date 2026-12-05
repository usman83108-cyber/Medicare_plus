import { createFileRoute } from "@tanstack/react-router";

import { RefillPage } from "@/components/medicare/medicare-pages";
import { medicinesQueryOptions } from "@/lib/medicare-data";
import { pageMeta } from "@/lib/route-meta";

export const Route = createFileRoute("/_authenticated/refill")({
  head: () => ({ meta: pageMeta("Medicine refill watch | Medicare+", "Review medicines at or below your saved stock threshold.") }),
  loader: ({ context }) => context.queryClient.ensureQueryData(medicinesQueryOptions()),
  component: RefillPage,
});