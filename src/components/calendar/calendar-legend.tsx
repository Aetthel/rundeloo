"use client";

import { BellRing, CalendarClock, Info } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { CHIP, TEXT } from "@/components/calendar/event-style";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { CalendarView } from "@/lib/calendar";
import { cn } from "@/lib/utils";

/**
 * "i" next to the calendar search: on hover or focus it shows what every
 * mark of the grid means, drawn with the same chips the grid uses.
 */
export function CalendarLegend({ view }: { view: CalendarView }) {
  const t = useTranslations("calendar.legend");
  const chip = "flex h-5 w-14 items-center gap-1 rounded-sm border-l-2 px-1.5";

  const rows: { sample: ReactNode; label: string }[] = [
    {
      sample: (
        <span className={cn(chip, CHIP.interview)}>
          <span className={cn("font-mono text-2xs", TEXT.interview)}>
            10:00
          </span>
        </span>
      ),
      label: t("interview"),
    },
    {
      sample: (
        <span className={cn(chip, CHIP.deadline)}>
          <CalendarClock className={cn("size-3", TEXT.deadline)} />
        </span>
      ),
      label: t("deadline"),
    },
    {
      sample: (
        <span className={cn(chip, CHIP.followUp)}>
          <BellRing className={cn("size-3", TEXT.followUp)} />
        </span>
      ),
      label: t("followUp"),
    },
    {
      sample: (
        <span className={cn(chip, CHIP.interview, "opacity-50")}>
          <span className={cn("font-mono text-2xs", TEXT.interview)}>
            09:00
          </span>
        </span>
      ),
      label: t("past"),
    },
    {
      sample: (
        <span className="flex w-14">
          <span className="flex size-5 items-center justify-center rounded-md bg-primary font-mono text-2xs font-medium text-primary-foreground">
            7
          </span>
        </span>
      ),
      label: t("today"),
    },
    ...(view === "week"
      ? [
          {
            sample: (
              <span className="flex w-14 items-center">
                <span className="h-0.5 w-full bg-destructive" />
              </span>
            ),
            label: t("now"),
          },
        ]
      : []),
  ];

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={t("label")}
          className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground outline-none hover:bg-foreground/[0.06] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Info className="size-4" aria-hidden />
        </button>
      </TooltipTrigger>
      <TooltipContent
        side="bottom"
        sideOffset={6}
        className="grid gap-2 bg-popover p-3 text-popover-foreground shadow-md ring-1 ring-foreground/10 [&>span:last-child]:hidden"
      >
        <span className="font-mono text-2xs tracking-wide text-muted-foreground uppercase">
          {t("title")}
        </span>
        <ul className="grid gap-1.5">
          {rows.map(({ sample, label }) => (
            <li key={label} className="flex items-center gap-2.5">
              <span aria-hidden>{sample}</span>
              {label}
            </li>
          ))}
        </ul>
      </TooltipContent>
    </Tooltip>
  );
}
