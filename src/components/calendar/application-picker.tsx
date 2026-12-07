"use client";

import { Check, ChevronDown, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { type KeyboardEvent, useId, useState } from "react";

import { CompanyLogo } from "@/components/companies/company-logo";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { matchesQuery } from "@/lib/calendar";
import type { ApplicationStatus } from "@/lib/constants";
import { cn } from "@/lib/utils";

export type ApplicationOption = {
  id: string;
  roleTitle: string;
  company: { name: string; logo: string | null };
  status: ApplicationStatus;
};

/**
 * Searchable application field: a button that opens a search box over the
 * list, filtered by company or role as the user types, with the company's
 * logo on every row. Keyboard: arrows move, Enter picks, Escape closes.
 * The value travels in a hidden input, like a native field.
 */
export function ApplicationPicker({
  id,
  name,
  applications,
  value,
  onChange,
  invalid,
  describedBy,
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
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const selected = applications.find((app) => app.id === value);
  const matches = applications.filter((app) =>
    matchesQuery(`${app.company.name} ${app.roleTitle}`, query),
  );
  const optionId = (index: number) => `${listId}-${index}`;

  const openChange = (next: boolean) => {
    setOpen(next);
    if (next) {
      setQuery("");
      setActive(Math.max(0, applications.indexOf(selected!)));
    }
  };
  const pick = (app: ApplicationOption) => {
    onChange(app.id);
    setOpen(false);
  };
  const move = (step: number) => {
    const next = (active + step + matches.length) % matches.length;
    setActive(next);
    document
      .getElementById(optionId(next))
      ?.scrollIntoView({ block: "nearest" });
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (matches.length === 0) return;
    if (event.key === "ArrowDown") move(1);
    else if (event.key === "ArrowUp") move(-1);
    else if (event.key === "Enter") pick(matches[active]);
    else return;
    event.preventDefault();
  };

  return (
    <>
      <input type="hidden" name={name} value={value} />
      <Popover open={open} onOpenChange={openChange}>
        <PopoverTrigger asChild>
          <button
            id={id}
            type="button"
            // Select-only combobox, like Radix Select: its text is read as
            // the value and it can be marked invalid.
            role="combobox"
            aria-controls={listId}
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            className="flex h-8 w-full items-center gap-2 rounded-lg border border-input bg-transparent pr-2 pl-2.5 text-left text-sm transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:bg-input/30 dark:hover:bg-input/50 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40"
          >
            {selected ? (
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
            )}
            <ChevronDown
              className="size-4 shrink-0 text-muted-foreground"
              aria-hidden
            />
          </button>
        </PopoverTrigger>
        {/* Always below the field; the list gets shorter if room runs out. */}
        <PopoverContent
          side="bottom"
          align="start"
          avoidCollisions={false}
          collisionPadding={16}
          className="max-h-(--radix-popover-content-available-height) w-(--radix-popover-trigger-width) gap-0 p-0"
        >
          <div className="flex items-center gap-2 border-b px-2.5">
            <Search
              className="size-4 shrink-0 text-muted-foreground"
              aria-hidden
            />
            <input
              role="combobox"
              aria-expanded
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={
                matches.length > 0 ? optionId(active) : undefined
              }
              aria-label={t("searchApplication")}
              placeholder={t("searchApplication")}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(0);
              }}
              onKeyDown={onKeyDown}
              className="h-10 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>
          <ul
            id={listId}
            role="listbox"
            aria-label={t("application")}
            className="max-h-64 min-h-0 scrollbar-none overflow-y-auto overscroll-contain p-1"
          >
            {matches.map((app, index) => (
              <li
                key={app.id}
                id={optionId(index)}
                role="option"
                aria-selected={app.id === value}
                onClick={() => pick(app)}
                onMouseMove={() => setActive(index)}
                className={cn(
                  "flex cursor-default items-center gap-2.5 rounded-md px-2 py-1.5",
                  index === active && "bg-accent text-accent-foreground",
                )}
              >
                <CompanyLogo
                  name={app.company.name}
                  logo={app.company.logo}
                  size="xs"
                />
                <span className="grid min-w-0 flex-1">
                  <span className="truncate font-medium">
                    {app.company.name}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {app.roleTitle}
                  </span>
                </span>
                {app.id === value && (
                  <Check className="size-4 shrink-0" aria-hidden />
                )}
              </li>
            ))}
          </ul>
          {matches.length === 0 && (
            <p
              role="status"
              className="px-2 pt-5 pb-6 text-center text-sm text-muted-foreground"
            >
              {t("noMatches")}
            </p>
          )}
        </PopoverContent>
      </Popover>
    </>
  );
}
