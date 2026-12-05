import { createFileRoute } from "@tanstack/react-router";

import { FamilyPage } from "@/components/medicare/medicare-pages";
import { medicinesQueryOptions, recentDosesQueryOptions } from "@/lib/medicare-data";
import { pageMeta } from "@/lib/route-meta";

export const Route = createFileRoute("/_authenticated/family")({
  head: () => ({ meta: pageMeta("Family view | Medicare+", "View the medicine schedule and dose records in your personal account.") }),
  loader: async ({ context }) => Promise.all([
    context.queryClient.ensureQueryData(medicinesQueryOptions()),
    context.queryClient.ensureQueryData(recentDosesQueryOptions(20)),
  ]),
  component: FamilyPage,
});