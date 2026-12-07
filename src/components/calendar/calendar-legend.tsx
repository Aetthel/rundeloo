"use client";

import { BellRing, CalendarClock, Info } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";

import { CHIP, chipOf, TEXT, textOf } from "@/components/calendar/event-style";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { CalendarView } from "@/lib/calendar";
import { cn } from "@/lib/utils";

/**
 * "i" next to the calendar search: hovering, tapping or pressing it shows
 * what every mark of the grid means, drawn with the same chips the grid
 * uses. A popover rather than a tooltip, so touch screens can open it too.
 */
export function CalendarLegend({ view }: { view: CalendarView }) {
  const t = useTranslations("calendar.legend");
  const [open, setOpen] = useState(false);
  // While the mouse is over the "i", a click doesn't close what hover opened.
  const [hovered, setHovered] = useState(false);
  const hover = (next: boolean) => (event: { pointerType: string }) => {
    if (event.pointerType !== "mouse") return; // touch opens on tap
    setHovered(next);
    setOpen(next);
  };
  const chip = "flex h-5 w-14 items-center gap-1 rounded-sm border-l-2 px-1.5";
  const past = { kind: "interview", past: true } as const;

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
        <span className={cn(chip, chipOf(past))}>
          <span className={cn("font-mono text-2xs", textOf(past))}>09:00</span>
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
    <Popover open={open} onOpenChange={(next) => setOpen(next || hovered)}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={t("label")}
          onPointerEnter={hover(true)}
          onPointerLeave={hover(false)}
          className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground outline-none hover:bg-foreground/[0.06] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Info className="size-4" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        sideOffset={6}
        className="grid w-auto gap-2 p-3 text-xs"
        // Opened by hover: keep the focus on the page, not in the legend.
        onOpenAutoFocus={(event) => event.preventDefault()}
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
      </PopoverContent>
    </Popover>
  );
}
