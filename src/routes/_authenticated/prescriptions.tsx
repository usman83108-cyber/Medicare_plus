import { createFileRoute } from "@tanstack/react-router";

import { PrescriptionsPage } from "@/components/medicare/medicare-pages";
import { prescriptionsQueryOptions, profileQueryOptions } from "@/lib/medicare-data";
import { pageMeta } from "@/lib/route-meta";

export const Route = createFileRoute("/_authenticated/prescriptions")({
  head: () => ({ meta: pageMeta("Prescription records | Medicare+", "Keep your prescription documents private and review recognized text against the original.") }),
  loader: async ({ context }) => Promise.all([
    context.queryClient.ensureQueryData(profileQueryOptions()),
    context.queryClient.ensureQueryData(prescriptionsQueryOptions()),
  ]),
  component: PrescriptionsPage,
});