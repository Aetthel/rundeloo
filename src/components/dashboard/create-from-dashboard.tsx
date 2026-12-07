"use client";

import { useRouter } from "next/navigation";

import type { CompanyOption } from "@/components/applications/application-form";
import {
  CreateApplicationButton,
  CreateApplicationDialog,
  CreateApplicationProvider,
} from "@/components/applications/create-application";

/**
 * "Add application" from the dashboard (popup M1). After saving, the page
 * reloads its data so the metrics count the new application.
 */
export function CreateFromDashboard({
  companies,
}: {
  companies: CompanyOption[];
}) {
  const router = useRouter();

  return (
    <CreateApplicationProvider>
      <CreateApplicationButton />
      <CreateApplicationDialog
        companies={companies}
        onCreated={() => router.refresh()}
      />
    </CreateApplicationProvider>
  );
}
