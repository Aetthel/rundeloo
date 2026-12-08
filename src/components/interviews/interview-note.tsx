"use client";

import { ArrowUpRight, NotebookPen } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useId, useRef, useState, useTransition } from "react";

import { useErrorText } from "@/components/shared/use-error-text";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { INTERVIEW_NOTE_MAX, type NoteMoment } from "@/lib/interview-notes";
import { cn } from "@/lib/utils";
import { saveInterviewNote } from "@/server/interviews/actions";

/**
 * Short note of an interview, edited in place: what will be covered (before)
 * or what was covered (after).
 */
export function InterviewNote({
  interviewId,
  moment,
  type,
  text,
  formattedId,
  onSaved,
}: {
  interviewId: string;
  moment: NoteMoment;
  /** Interview type, to tell the buttons apart when read out. */
  type: string;
  text: string;
  /** Set when the note got formatting in Notes: read-only here. */
  formattedId?: string;
  onSaved: (text: string) => void;
}) {
  const t = useTranslations("interviews.notes");
  const errorText = useErrorText("interviews.errors");
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const openRef = useRef<HTMLButtonElement>(null);

  const close = () => {
    setDraft(null);
    setError(undefined);
    // Back to the button that opened the field, once it is there again.
    requestAnimationFrame(() => openRef.current?.focus());
  };

  if (formattedId) {
    return (
      <div className="grid gap-1 rounded-lg border px-3 py-2 text-sm">
        <span className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <NotebookPen className="size-3.5" aria-hidden />
            {t(`label.${moment}`)}
            <span className="sr-only">: {type}</span>
          </span>
          <Link
            href={`/notes/${formattedId}`}
            className="inline-flex items-center gap-0.5 rounded-sm text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {t("openInNotes")}
            <ArrowUpRight className="size-3.5" aria-hidden />
          </Link>
        </span>
        <span className="line-clamp-4 wrap-break-word whitespace-pre-wrap">
          {text}
        </span>
        <span className="text-xs text-muted-foreground">{t("formatted")}</span>
      </div>
    );
  }

  if (draft === null) {
    return (
      <button
        ref={openRef}
        type="button"
        onClick={() => setDraft(text)}
        className={cn(
          "grid w-full gap-1 rounded-lg border px-3 py-2 text-left text-sm transition-colors hover:bg-foreground/5 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
          !text && "border-dashed text-muted-foreground",
        )}
      >
        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <NotebookPen className="size-3.5" aria-hidden />
          {text ? t(`label.${moment}`) : t(`add.${moment}`)}
          <span className="sr-only">: {type}</span>
        </span>
        {text && (
          <span className="wrap-break-word whitespace-pre-wrap">{text}</span>
        )}
      </button>
    );
  }

  const length = draft.trim().length;
  const tooLong = length > INTERVIEW_NOTE_MAX;
  const save = () => {
    if (pending || tooLong) return;
    startTransition(async () => {
      const result = await saveInterviewNote(interviewId, moment, draft);
      if (result.status === "error") return setError(errorText(result.error));
      onSaved(draft.trim());
      close();
    });
  };

  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs text-muted-foreground">
          {t(`label.${moment}`)}
        </label>
        <span
          className={cn(
            "font-mono text-xs text-muted-foreground",
            tooLong && "font-medium text-destructive",
          )}
        >
          <span aria-hidden>
            {length}/{INTERVIEW_NOTE_MAX}
          </span>
          {/* Always mounted, so going over the limit is announced. */}
          <span role="status" className="sr-only">
            {tooLong &&
              t("tooLong", { count: length, max: INTERVIEW_NOTE_MAX })}
          </span>
        </span>
      </div>
      <Textarea
        id={id}
        autoFocus
        rows={3}
        value={draft}
        placeholder={t(`placeholder.${moment}`)}
        aria-invalid={tooLong || undefined}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") close();
        }}
      />
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={close}>
          {t("cancel")}
        </Button>
        <Button
          size="sm"
          onClick={save}
          disabled={tooLong}
          aria-disabled={pending || undefined}
        >
          {pending ? t("saving") : t("save")}
        </Button>
      </div>
    </div>
  );
}
