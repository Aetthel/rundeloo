import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";

import { AlertsPanel } from "@/components/layout/alerts-panel";
import { type AlertsData, loadAlerts } from "@/server/alerts/queries";

/**
 * Alerts bell of the top bar (screen 12). The bell shows at once; its badge
 * and panel fill in when the alerts arrive.
 */
export function AlertsBell() {
  return (
    <Suspense fallback={<AlertsPanel data={null} />}>
      <LoadedAlerts />
    </Suspense>
  );
}

async function LoadedAlerts() {
  let data: AlertsData;
  try {
    data = await loadAlerts();
  } catch (error) {
    // Next.js signals (redirects, the end of a prerender) are not failures.
    unstable_rethrow(error);
    // A broken bell must not take the whole page down.
    console.error("Could not load alerts", error);
    return <AlertsPanel data={null} failed />;
  }
  return <AlertsPanel data={data} />;
}
