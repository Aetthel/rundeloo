"use client";

import { Check, ChevronDown, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { type KeyboardEvent, type ReactNode, useId, useState } from "react";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { matchesQuery } from "@/lib/search";
import { cn } from "@/lib/utils";

/**
 * Searchable field: a button that opens a search box over the list, filtered
 * as the user types. Keyboard: arrows move, Enter picks, Escape closes. With
 * `name`, the value travels in a hidden input, like a native field.
 */
export function SearchPicker<Option extends { id: string }>({
  id,
  name,
  options,
  value,
  onChange,
  onOpen,
  searchText,
  renderOption,
  selectedLabel,
  labels,
  invalid,
  describedBy,
}: {
  id: string;
  name?: string;
  options: Option[];
  value: string;
  onChange: (value: string) => void;
  /** Runs as the list opens, e.g. to build options that are costly. */
  onOpen?: () => void;
  searchText: (option: Option) => string;
  renderOption: (option: Option) => ReactNode;
  /** The button's content: the chosen option, or a placeholder. */
  selectedLabel: ReactNode;
  labels: { list: string; search: string; noMatches: string };
  invalid?: boolean;
  describedBy?: string;
}) {
  const t = useTranslations("common");
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  // null until the user moves: the chosen option is the active one.
  const [moved, setMoved] = useState<number | null>(null);

  const matches = options.filter((option) =>
    matchesQuery(searchText(option), query),
  );
  const active =
    moved ??
    Math.max(
      0,
      matches.findIndex((option) => option.id === value),
    );
  const optionId = (index: number) => `${listId}-${index}`;
  const showOption = (index: number) =>
    document
      .getElementById(optionId(index))
      ?.scrollIntoView({ block: "nearest" });

  const openChange = (next: boolean) => {
    setOpen(next);
    if (next) {
      setQuery("");
      setMoved(null);
      onOpen?.();
    }
  };
  const pick = (option: Option) => {
    onChange(option.id);
    setOpen(false);
  };
  const move = (step: number) => {
    const next = (active + step + matches.length) % matches.length;
    setMoved(next);
    showOption(next);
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
      {name && <input type="hidden" name={name} value={value} />}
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
            className="flex h-8 w-full items-center gap-2 rounded-lg border border-input bg-transparent pr-2 pl-2.5 text-left text-sm transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:bg-steel/30 dark:hover:bg-steel/50 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 pointer-coarse:h-11"
          >
            {selectedLabel}
            <ChevronDown
              className="size-4 shrink-0 text-muted-foreground"
              aria-hidden
            />
          </button>
        </PopoverTrigger>
        {/* Always below the field; the list gets shorter if room runs out. */}
        <PopoverContent
          aria-label={labels.list}
          side="bottom"
          align="start"
          avoidCollisions={false}
          collisionPadding={16}
          // Long lists open at the chosen option.
          onOpenAutoFocus={() => showOption(active)}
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
              aria-label={labels.search}
              placeholder={labels.search}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setMoved(0);
              }}
              onKeyDown={onKeyDown}
              className="h-10 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>
          <ul
            id={listId}
            role="listbox"
            aria-label={labels.list}
            className="max-h-64 min-h-0 scrollbar-none overflow-y-auto overscroll-contain p-1"
          >
            {matches.map((option, index) => (
              <li
                key={option.id}
                id={optionId(index)}
                role="option"
                aria-selected={option.id === value}
                onClick={() => pick(option)}
                onMouseMove={() => setMoved(index)}
                className={cn(
                  "flex cursor-default items-center gap-2.5 rounded-md px-2 py-1.5 text-sm",
                  index === active &&
                    "bg-accent text-accent-foreground outline-2 -outline-offset-2 outline-ring forced-colors:outline-[Highlight]",
                )}
              >
                {renderOption(option)}
                {option.id === value && (
                  <Check className="size-4 shrink-0" aria-hidden />
                )}
              </li>
            ))}
          </ul>
          {matches.length === 0 && (
            <p
              aria-hidden
              className="px-2 pt-5 pb-6 text-center text-sm text-muted-foreground"
            >
              {labels.noMatches}
            </p>
          )}
          {/* Always there, so screen readers hear each change. */}
          <p role="status" className="sr-only">
            {query &&
              (matches.length > 0
                ? t("results", { count: matches.length })
                : labels.noMatches)}
          </p>
        </PopoverContent>
      </Popover>
    </>
  );
}
