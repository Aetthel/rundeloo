"use client";

import { Check, Link2, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  type KeyboardEvent,
  type RefObject,
  useId,
  useRef,
  useState,
} from "react";

import { CompanyLogo } from "@/components/companies/company-logo";
import { type LinkTarget, useLinkLabels } from "@/components/notes/link-labels";
import { useNotes } from "@/components/notes/notes-context";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { type LinkLevel, type NoteLinks } from "@/lib/notes";
import { matchesQuery } from "@/lib/search";
import { cn } from "@/lib/utils";

const LEVELS: LinkLevel[] = ["company", "application", "interview"];

/**
 * "Linked to" row of the editor: one chip per link (company, application,
 * interview) with a button to remove it, and "Link" to pick a new target.
 */
export function NoteLinksBar({
  links,
  onLink,
  onUnlink,
  disabled,
  locked,
}: {
  links: NoteLinks;
  onLink: (level: LinkLevel, id: string) => void;
  onUnlink: (level: LinkLevel) => void;
  disabled?: boolean;
  /** Chips only, no remove or "Link": the short note of an interview. */
  locked?: boolean;
}) {
  const t = useTranslations("notes.links");
  const { options } = useNotes();
  const { chipsOf } = useLinkLabels(options);
  const chips = chipsOf(links);
  // Removing a chip unmounts its button: focus moves on to "Link".
  const linkButton = useRef<HTMLButtonElement>(null);

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="mr-1 font-mono text-2xs tracking-wide whitespace-nowrap text-muted-foreground uppercase">
        {t("label")}
      </span>
      {chips.length === 0 && (
        <span className="text-xs text-muted-foreground">{t("none")}</span>
      )}
      {chips.map((chip) => (
        <span
          key={chip.level}
          className={cn(
            "flex h-7 max-w-64 items-center gap-1.5 rounded-md border pl-2 text-xs",
            locked ? "pr-2" : "pr-0.5",
          )}
        >
          {chip.level === "company" && chip.logo && (
            <CompanyLogo
              name={chip.logo.name}
              logo={chip.logo.logo}
              size="xs"
            />
          )}
          <span className="truncate">{chip.label}</span>
          {!locked && (
            <button
              type="button"
              onClick={() => {
                if (disabled) return;
                onUnlink(chip.level);
                linkButton.current?.focus();
              }}
              // Not `disabled`: that would drop focus while a change saves.
              aria-disabled={disabled}
              aria-label={t("remove", { name: chip.label })}
              className="flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground outline-none hover:bg-foreground/[0.06] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-disabled:opacity-50"
            >
              <X className="size-3" aria-hidden />
            </button>
          )}
        </span>
      ))}
      {!locked && (
        <LinkPicker
          links={links}
          onPick={onLink}
          disabled={disabled}
          trigger={linkButton}
        />
      )}
    </div>
  );
}

/** Searchable list of everything a note can link to, grouped by kind. */
function LinkPicker({
  links,
  onPick,
  disabled,
  trigger,
}: {
  links: NoteLinks;
  onPick: (level: LinkLevel, id: string) => void;
  disabled?: boolean;
  trigger: RefObject<HTMLButtonElement | null>;
}) {
  const t = useTranslations("notes.links");
  const listId = useId();
  const { options } = useNotes();
  const { all } = useLinkLabels(options);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const matches = all().filter((target) =>
    matchesQuery([target.label, target.detail].join(" "), query),
  );
  const linkedId = (level: LinkLevel) =>
    level === "company"
      ? links.companyId
      : level === "application"
        ? links.applicationId
        : links.interviewId;
  const optionId = (index: number) => `${listId}-${index}`;

  const pick = (target: LinkTarget) => {
    onPick(target.level, target.id);
    setOpen(false);
  };
  const goTo = (next: number) => {
    setActive(next);
    document
      .getElementById(optionId(next))
      ?.scrollIntoView({ block: "nearest" });
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (matches.length === 0) return;
    if (event.key === "ArrowDown") goTo((active + 1) % matches.length);
    else if (event.key === "ArrowUp")
      goTo((active - 1 + matches.length) % matches.length);
    else if (event.key === "Home") goTo(0);
    else if (event.key === "End") goTo(matches.length - 1);
    else if (event.key === "Enter") pick(matches[active]);
    else return;
    event.preventDefault();
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next && disabled) return;
        setOpen(next);
        if (next) {
          setQuery("");
          setActive(0);
        }
      }}
    >
      <PopoverTrigger asChild>
        <button
          ref={trigger}
          type="button"
          // Not `disabled`: focus returns here after a pick, while it saves.
          aria-disabled={disabled}
          className="flex h-7 items-center gap-1.5 rounded-md px-2 text-xs text-muted-foreground outline-none hover:bg-foreground/[0.06] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-disabled:opacity-50"
        >
          <Link2 className="size-3.5" aria-hidden />
          {t("add")}
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="start"
        collisionPadding={16}
        className="max-h-(--radix-popover-content-available-height) w-80 max-w-[calc(100vw-2rem)] gap-0 p-0"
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
            aria-label={t("search")}
            placeholder={t("search")}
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
          aria-label={t("label")}
          className="max-h-72 min-h-0 scrollbar-none overflow-y-auto overscroll-contain p-1"
        >
          {LEVELS.map((level) => {
            const group = matches.filter((target) => target.level === level);
            if (group.length === 0) return null;
            return (
              <li key={level} role="presentation">
                <span
                  aria-hidden
                  className="block px-2 pt-2 pb-1 font-mono text-2xs tracking-wide text-muted-foreground uppercase"
                >
                  {t(`groups.${level}`)}
                </span>
                <ul role="group" aria-label={t(`groups.${level}`)}>
                  {group.map((target) => {
                    const index = matches.indexOf(target);
                    const selected = linkedId(level) === target.id;
                    return (
                      <li
                        key={target.id}
                        id={optionId(index)}
                        role="option"
                        aria-selected={index === active}
                        onClick={() => pick(target)}
                        onMouseMove={() => setActive(index)}
                        className={cn(
                          "flex cursor-default items-center gap-2.5 rounded-md px-2 py-1.5",
                          index === active &&
                            "bg-accent text-accent-foreground",
                        )}
                      >
                        {target.logo && (
                          <CompanyLogo
                            name={target.logo.name}
                            logo={target.logo.logo}
                            size="xs"
                          />
                        )}
                        <span className="grid min-w-0 flex-1">
                          <span className="truncate text-sm">
                            {target.label}
                          </span>
                          {selected && (
                            <span className="sr-only">{t("linked")}</span>
                          )}
                          {target.detail && (
                            <span className="truncate text-xs text-muted-foreground">
                              {target.detail}
                            </span>
                          )}
                        </span>
                        {selected && (
                          <Check className="size-4 shrink-0" aria-hidden />
                        )}
                      </li>
                    );
                  })}
                </ul>
              </li>
            );
          })}
        </ul>
        {/* Always mounted, so screen readers hear it when it fills. */}
        <p
          role="status"
          className={cn(
            "text-center text-sm text-muted-foreground",
            matches.length === 0 ? "px-2 pt-5 pb-6" : "sr-only",
          )}
        >
          {matches.length === 0 ? t("noMatches") : ""}
        </p>
      </PopoverContent>
    </Popover>
  );
}
