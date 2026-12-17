"use client";

import { useTranslations } from "next-intl";

import { CompanyLogo } from "@/components/companies/company-logo";
import { SearchPicker } from "@/components/shared/search-picker";
import type { ApplicationStatus } from "@/lib/constants";

export type ApplicationOption = {
  id: string;
  roleTitle: string;
  company: { name: string; logo: string | null };
  status: ApplicationStatus;
};

/** Application field: searches by company or role, with the company's logo on every row. */
export function ApplicationPicker({
  applications,
  ...field
}: {
  id: string;
  name: string;
  applications: ApplicationOption[];
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  describedBy?: string;
}) {
  const t = useTranslations("calendar.add");
  const selected = applications.find((app) => app.id === field.value);

  return (
    <SearchPicker
      {...field}
      options={applications}
      searchText={(app) => `${app.company.name} ${app.roleTitle}`}
      labels={{
        list: t("application"),
        search: t("searchApplication"),
        noMatches: t("noMatches"),
      }}
      selectedLabel={
        selected ? (
          <>
            <CompanyLogo
              name={selected.company.name}
              logo={selected.company.logo}
              size="xs"
            />
            <span className="min-w-0 flex-1 truncate">
              <span className="font-medium">{selected.company.name}</span>
              <span className="text-muted-foreground">
                {" "}
                · {selected.roleTitle}
              </span>
            </span>
          </>
        ) : (
          <span className="flex-1 truncate text-muted-foreground">
            {t("applicationPlaceholder")}
          </span>
        )
      }
      renderOption={(app) => (
        <>
          <CompanyLogo
            name={app.company.name}
            logo={app.company.logo}
            size="xs"
          />
          <span className="grid min-w-0 flex-1">
            <span className="truncate font-medium">{app.company.name}</span>
            <span className="truncate text-xs text-muted-foreground">
              {app.roleTitle}
            </span>
          </span>
        </>
      )}
    />
  );
}
