"use client";

import { CalendarIcon } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { enUS } from "react-day-picker/locale/en-US";
import { es } from "react-day-picker/locale/es";

import { FieldShell } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { toIsoDay } from "@/lib/dates";
import { cn } from "@/lib/utils";

/** Local midday, so no time zone shifts the day. */
const toDate = (iso: string) => new Date(`${iso}T12:00:00`);

/** Labelled date with a calendar popover. Submits YYYY-MM-DD, or "" when empty. */
export function DatePicker({
  name,
  label,
  error,
  required,
  value,
  onChange,
}: {
  name: string;
  label: string;
  error?: string;
  required?: boolean;
  /** YYYY-MM-DD, or "" when empty. */
  value: string;
  onChange: (value: string) => void;
}) {
  const t = useTranslations("common");
  const locale = useLocale();
  const format = useFormatter();
  const [open, setOpen] = useState(false);
  const selected = value ? toDate(value) : undefined;

  const choose = (next: string) => {
    onChange(next);
    setOpen(false);
  };

  return (
    <FieldShell {...{ name, label, error, required }}>
      {({ name: fieldName, ...control }) => (
        <>
          <input type="hidden" name={fieldName} value={value} />
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <Button
                {...control}
                type="button"
                variant="outline"
                className={cn(
                  "w-full justify-between font-normal",
                  !selected && "text-muted-foreground",
                )}
              >
                {selected
                  ? format.dateTime(selected, { dateStyle: "medium" })
                  : t("pickDate")}
                <CalendarIcon className="text-muted-foreground" aria-hidden />
              </Button>
            </PopoverTrigger>
            <PopoverContent
              align="start"
              aria-label={label}
              className="w-auto gap-0 p-1"
            >
              <Calendar
                mode="single"
                required
                selected={selected}
                defaultMonth={selected}
                onSelect={(date: Date) => choose(toIsoDay(date))}
                // Month names and the first day of the week follow the language.
                locale={locale === "es" ? es : enUS}
                autoFocus
              />
              {selected && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="m-1"
                  onClick={() => choose("")}
                >
                  {t("clearDate")}
                </Button>
              )}
            </PopoverContent>
          </Popover>
        </>
      )}
    </FieldShell>
  );
}
