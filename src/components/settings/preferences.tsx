"use client";

import { useLocale, useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import {
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";

import { FieldShell } from "@/components/shared/form-field";
import { FormMessage } from "@/components/shared/form-message";
import { SearchPicker } from "@/components/shared/search-picker";
import { useErrorText } from "@/components/shared/use-error-text";
import { Button } from "@/components/ui/button";
import { LOCALES } from "@/i18n/config";
import {
  splitTimeZone,
  timeZoneOptions,
  type TimeZoneOption,
} from "@/lib/time-zones";
import { cn } from "@/lib/utils";
import { themeSchema } from "@/lib/validations/account";
import { saveThemePreference, saveTimeZone } from "@/server/account/actions";
import { setLocale } from "@/server/i18n/actions";

const noChanges = () => () => {};

/** Language, theme and time zone. Each one saves as soon as it is picked. */
export function Preferences({ timeZone }: { timeZone: string }) {
  const t = useTranslations();
  const locale = useLocale();
  const errorText = useErrorText();
  const { theme = "system", setTheme } = useTheme();
  // The stored theme is only known in the browser: nothing is marked until then.
  const mounted = useSyncExternalStore(
    noChanges,
    () => true,
    () => false,
  );
  const [zone, setZone] = useState(timeZone);
  const [error, setError] = useState<string>();
  const [, startTransition] = useTransition();

  const save = (action: () => Promise<{ ok: boolean }>, undo?: () => void) => {
    setError(undefined);
    startTransition(async () => {
      const result = await action();
      if (result.ok) return;
      undo?.();
      setError("saveFailed");
    });
  };

  return (
    <div className="grid gap-5">
      <FormMessage message={errorText(error)} />
      <Choice
        label={t("common.language")}
        value={locale}
        options={LOCALES.map((value) => ({
          value,
          label: t(`common.languages.${value}`),
        }))}
        onPick={(value) => save(() => setLocale(value))}
      />
      <Choice
        label={t("shell.theme")}
        value={mounted ? theme : undefined}
        options={themeSchema.options.map((value) => ({
          value,
          label: t(`shell.themes.${value}`),
        }))}
        onPick={(value) => {
          setTheme(value);
          save(
            () => saveThemePreference(value),
            () => setTheme(theme),
          );
        }}
      />
      <TimeZoneField
        value={zone}
        onChange={(next) => {
          if (next === zone) return;
          setZone(next);
          save(
            () => saveTimeZone(next),
            () => setZone(zone),
          );
        }}
      />
    </div>
  );
}

/** A few options side by side, one pressed. */
function Choice<Value extends string>({
  label,
  value,
  options,
  onPick,
}: {
  label: string;
  value: string | undefined;
  options: { value: Value; label: string }[];
  onPick: (value: Value) => void;
}) {
  const labelId = useId();
  return (
    <div className="grid gap-2">
      <p id={labelId} className="text-sm font-medium">
        {label}
      </p>
      <div
        role="group"
        aria-labelledby={labelId}
        className="flex gap-0.5 rounded-lg border p-0.5"
      >
        {options.map((option) => {
          const pressed = option.value === value;
          return (
            <Button
              key={option.value}
              type="button"
              variant="ghost"
              size="sm"
              aria-pressed={pressed}
              onClick={() => !pressed && onPick(option.value)}
              className={cn(
                "h-7 flex-1 text-muted-foreground pointer-coarse:h-11",
                pressed &&
                  "bg-foreground/10 text-foreground hover:bg-foreground/10 forced-colors:border-[Highlight]",
              )}
            >
              {option.label}
            </Button>
          );
        })}
      </div>
    </div>
  );
}

function TimeZoneField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const t = useTranslations("settings.preferences");
  const ref = useRef<HTMLDivElement>(null);
  // Around 400 zones: built when the list opens, not with the page.
  const [options, setOptions] = useState<TimeZoneOption[]>([]);
  const { city, region } = splitTimeZone(value);

  return (
    // The list always opens downwards: scroll first if there is no room below.
    <div ref={ref} className="scroll-mb-80">
      <FieldShell
        name="timeZone"
        label={t("timeZone")}
        hint={t("timeZoneHint")}
      >
        {({ id, "aria-describedby": describedBy }) => (
          <SearchPicker
            id={id}
            describedBy={describedBy}
            value={value}
            onChange={onChange}
            onOpen={() => {
              setOptions(timeZoneOptions(value, new Date()));
              ref.current?.scrollIntoView({ block: "nearest" });
            }}
            options={options}
            searchText={(zone) => `${zone.city} ${zone.region} ${zone.offset}`}
            labels={{
              list: t("timeZone"),
              search: t("searchTimeZone"),
              noMatches: t("noTimeZones"),
            }}
            selectedLabel={
              <span className="min-w-0 flex-1 truncate">
                <ZoneName city={city} region={region} />
              </span>
            }
            renderOption={(zone) => (
              <>
                <span className="min-w-0 flex-1 truncate">
                  <ZoneName city={zone.city} region={zone.region} />
                </span>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  {zone.offset}
                </span>
              </>
            )}
          />
        )}
      </FieldShell>
    </div>
  );
}

function ZoneName({ city, region }: { city: string; region: string }) {
  return (
    <>
      {city}
      {region && <span className="text-muted-foreground"> · {region}</span>}
    </>
  );
}
