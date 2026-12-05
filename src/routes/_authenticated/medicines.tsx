import { createFileRoute } from "@tanstack/react-router";

import { MedicinesPage } from "@/components/medicare/medicare-pages";
import { medicinesQueryOptions, profileQueryOptions } from "@/lib/medicare-data";
import { pageMeta } from "@/lib/route-meta";

export const Route = createFileRoute("/_authenticated/medicines")({
  head: () => ({ meta: pageMeta("Medicine list | Medicare+", "Add medicines, record schedules, and update personal stock levels.") }),
  loader: async ({ context }) => Promise.all([
    context.queryClient.ensureQueryData(profileQueryOptions()),
    context.queryClient.ensureQueryData(medicinesQueryOptions()),
  ]),
  component: MedicinesPage,
});