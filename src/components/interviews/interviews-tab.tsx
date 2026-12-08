"use client";

import { Plus, Video } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useMemo, useState, useTransition } from "react";

import { InterviewCard } from "@/components/interviews/interview-card";
import { InterviewForm } from "@/components/interviews/interview-form";
import { EmptyState } from "@/components/shared/empty-state";
import { FormDialog } from "@/components/shared/form-dialog";
import { useErrorText } from "@/components/shared/use-error-text";
import { Button } from "@/components/ui/button";
import type { NoteMoment } from "@/lib/interview-notes";
import { groupInterviews } from "@/lib/interviews";
import type { InterviewInput } from "@/lib/validations/interview";
import type { InterviewSummary } from "@/server/applications/detail";
import { setInterviewResult } from "@/server/interviews/actions";

/**
 * Interviews tab of an application: what is left to do on the left, what is
 * already behind on the right. Giving a result moves the card across.
 */
export function InterviewsTab({
  applicationId,
  interviews,
  contacts,
  now: nowIso,
}: {
  applicationId: string;
  interviews: InterviewSummary[];
  contacts: string[];
  now: string;
}) {
  const t = useTranslations("interviews");
  const errorText = useErrorText("interviews.errors");
  const now = useMemo(() => new Date(nowIso), [nowIso]);

  // Local copy so a change shows at once; a fresh server list replaces it.
  const [items, setItems] = useState(interviews);
  const [source, setSource] = useState(interviews);
  if (interviews !== source) {
    setSource(interviews);
    setItems(interviews);
  }
  const [error, setError] = useState<string>();
  const [, startTransition] = useTransition();

  const { toConfirm, upcoming, done, cancelled } = groupInterviews(items, now);

  const save = (id: string, saved: InterviewInput) =>
    setItems((list) => [
      ...list.filter((item) => item.id !== id),
      {
        id,
        ...saved,
        // The form doesn't touch the notes.
        notes: list.find((item) => item.id === id)?.notes ?? {
          before: "",
          after: "",
        },
        formattedNotes:
          list.find((item) => item.id === id)?.formattedNotes ?? {},
      },
    ]);
  const setNote = (id: string, moment: NoteMoment, text: string) =>
    setItems((list) =>
      list.map((item) =>
        item.id === id
          ? { ...item, notes: { ...item.notes, [moment]: text } }
          : item,
      ),
    );
  const setResult = (id: string, result: "done" | "cancelled") => {
    const previous = items;
    setError(undefined);
    setItems(
      items.map((item) =>
        item.id === id ? { ...item, status: result } : item,
      ),
    );
    startTransition(async () => {
      const response = await setInterviewResult(id, result);
      if (response.status === "error") {
        setItems(previous);
        setError(errorText(response.error));
      }
    });
  };

  const schedule = (
    <FormDialog
      size="wide"
      title={t("form.createTitle")}
      trigger={
        <Button size="sm">
          <Plus aria-hidden />
          {t("form.create")}
        </Button>
      }
    >
      {(close) => (
        <InterviewForm
          applicationId={applicationId}
          contacts={contacts}
          onCancel={close}
          onSaved={(id, saved) => {
            save(id, saved);
            close();
          }}
        />
      )}
    </FormDialog>
  );

  if (items.length === 0) {
    return (
      <EmptyState
        icon={Video}
        title={t("empty.title")}
        description={t("empty.body")}
        action={schedule}
      />
    );
  }

  const cards = (
    list: InterviewSummary[],
    variant: "confirm" | "upcoming" | "past",
  ) =>
    list.map((interview, index) => (
      <InterviewCard
        key={interview.id}
        applicationId={applicationId}
        interview={interview}
        contacts={contacts}
        now={now}
        variant={variant}
        next={variant === "upcoming" && index === 0}
        onSaved={save}
        onNote={(moment, text) => setNote(interview.id, moment, text)}
        onResult={(result) => setResult(interview.id, result)}
        onDeleted={() =>
          setItems((all) => all.filter((item) => item.id !== interview.id))
        }
      />
    ));

  const todo = toConfirm.length + upcoming.length;
  const past = done.length + cancelled.length;

  return (
    <div className="grid gap-4">
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Block
          title={t("todo.title")}
          hint={t("todo.hint")}
          count={todo}
          action={schedule}
          empty={t("todo.empty")}
        >
          {cards(toConfirm, "confirm")}
          {cards(upcoming, "upcoming")}
        </Block>
        <Block
          title={t("past.title")}
          hint={t("past.hint")}
          count={past}
          empty={t("past.empty")}
        >
          {cards(done, "past")}
          {cards(cancelled, "past")}
        </Block>
      </div>
    </div>
  );
}

function Block({
  title,
  hint,
  count,
  action,
  empty,
  children,
}: {
  title: string;
  hint: string;
  count: number;
  action?: ReactNode;
  empty: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className="overflow-hidden rounded-xl border surface"
    >
      <div className="flex min-h-16 items-center justify-between gap-3 border-b px-4 py-3">
        <div className="grid gap-0.5">
          <h2 className="flex items-center gap-2 text-sm font-medium">
            {title}
            <span className="font-mono text-xs text-muted-foreground">
              {count}
            </span>
          </h2>
          <p className="text-xs text-muted-foreground">{hint}</p>
        </div>
        {action}
      </div>
      {count === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">
          {empty}
        </p>
      ) : (
        <ul className="divide-y">{children}</ul>
      )}
    </section>
  );
}
