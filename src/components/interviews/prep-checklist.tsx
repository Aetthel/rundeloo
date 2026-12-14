"use client";

import { Check, Plus, Sparkles, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { type FormEvent, useRef, useState, useTransition } from "react";

import { PrepBar } from "@/components/dashboard/dashboard-card";
import { ConfirmDelete } from "@/components/shared/confirm-delete";
import { FormMessage } from "@/components/shared/form-message";
import { IconButton } from "@/components/shared/icon-button";
import { useErrorText } from "@/components/shared/use-error-text";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CHECKLIST_LABEL_MAX, prepProgress } from "@/lib/interview-prep";
import { cn } from "@/lib/utils";
import {
  addChecklistItem,
  deleteChecklistItem,
  setChecklistItemDone,
} from "@/server/interviews/actions";
import type { ChecklistItem } from "@/server/interviews/queries";

/**
 * Prep checklist of an interview (screen 15). Ticks and adds show at once
 * and roll back if the server refuses them; removing asks first.
 */
export function PrepChecklist({
  interviewId,
  items: initial,
}: {
  interviewId: string;
  items: ChecklistItem[];
}) {
  const t = useTranslations("interviews.prep");
  const errorText = useErrorText("interviews.errors");
  const inputRef = useRef<HTMLInputElement>(null);
  // The remove button that opened the confirmation, to get focus back.
  const removeRef = useRef<HTMLElement>(null);

  // Local copy so a change shows at once; a fresh server list replaces it.
  const [items, setItems] = useState(initial);
  const [source, setSource] = useState(initial);
  if (initial !== source) {
    setSource(initial);
    setItems(initial);
  }
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string>();
  // Kept after closing, so the text doesn't blank while the dialog fades.
  const [toRemove, setToRemove] = useState<ChecklistItem | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [adding, startAdding] = useTransition();
  const [, startTransition] = useTransition();

  const { done, total } = prepProgress(items);

  const setDone = (id: string, done: boolean) =>
    setItems((list) =>
      list.map((other) => (other.id === id ? { ...other, done } : other)),
    );

  const toggle = (item: ChecklistItem) => {
    setError(undefined);
    setDone(item.id, !item.done);
    startTransition(async () => {
      const result = await setChecklistItemDone(item.id, !item.done);
      // Undo only this item: others ticked meanwhile keep their change.
      if (!result.ok) {
        setDone(item.id, item.done);
        setError(errorText(result.error));
      }
    });
  };

  /** Confirmed in the dialog: the error stays there if it fails. */
  const remove = async (item: ChecklistItem) => {
    const result = await deleteChecklistItem(item.id);
    if (!result.ok) return errorText(result.error);
    setItems((list) => list.filter((other) => other.id !== item.id));
    // Its button is gone: focus goes to the add field.
    removeRef.current = inputRef.current;
    return undefined;
  };

  const add = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (adding || !label.trim()) return;
    setError(undefined);
    startAdding(async () => {
      const result = await addChecklistItem(interviewId, label);
      if (!result.ok) return setError(errorText(result.error));
      setItems((list) => [...list, result.data]);
      setLabel("");
    });
  };

  return (
    <section className="grid gap-4 p-4">
      <div className="grid gap-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-medium">{t("checklist")}</h2>
          {total > 0 && (
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              {t("progress", { done, total })}
            </span>
          )}
        </div>
        {total > 0 && (
          <PrepBar done={done} total={total} label={t("progressLabel")} />
        )}
      </div>

      {total === 0 ? (
        <p className="text-sm text-muted-foreground">{t("checklistEmpty")}</p>
      ) : (
        <ul className="grid gap-0.5">
          {items.map((item) => (
            <li
              key={item.id}
              className="group flex items-center gap-1 rounded-lg pr-1 hover:bg-foreground/[0.03]"
            >
              <button
                type="button"
                role="checkbox"
                aria-checked={item.done}
                onClick={() => toggle(item)}
                className="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring"
              >
                <span
                  className={cn(
                    "flex size-4 shrink-0 items-center justify-center rounded border",
                    item.done
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-muted-foreground",
                  )}
                  aria-hidden
                >
                  {item.done && <Check className="size-3" />}
                </span>
                <span
                  className={cn(
                    "min-w-0 flex-1 break-words",
                    item.done && "text-muted-foreground line-through",
                  )}
                >
                  {item.label}
                </span>
                {item.generatedByAi && (
                  <span className="inline-flex items-center gap-1 font-mono text-2xs tracking-wide text-muted-foreground uppercase">
                    <Sparkles className="size-3" aria-hidden />
                    {t("aiTag")}
                  </span>
                )}
              </button>
              <IconButton
                label={t("removeItem", { label: item.label })}
                // Always shown on touch screens, where there is no hover.
                className="opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100"
                onClick={(event) => {
                  removeRef.current = event.currentTarget;
                  setError(undefined);
                  setToRemove(item);
                  setConfirmOpen(true);
                }}
              >
                <X aria-hidden />
              </IconButton>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={add} className="flex gap-2">
        <Input
          ref={inputRef}
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          placeholder={t("addPlaceholder")}
          aria-label={t("addLabel")}
          maxLength={CHECKLIST_LABEL_MAX}
        />
        <Button
          type="submit"
          variant="outline"
          className="surface"
          aria-disabled={adding || !label.trim() || undefined}
          aria-busy={adding || undefined}
        >
          <Plus aria-hidden />
          {adding ? t("adding") : t("add")}
        </Button>
      </form>
      <FormMessage message={error} />

      <ConfirmDelete
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        returnFocusTo={removeRef}
        title={t("removeTitle")}
        description={t("removeBody", { label: toRemove?.label ?? "" })}
        confirmLabel={t("removeConfirm")}
        pendingLabel={t("removing")}
        cancelLabel={t("removeCancel")}
        onConfirm={() =>
          toRemove ? remove(toRemove) : Promise.resolve(undefined)
        }
      />
    </section>
  );
}
