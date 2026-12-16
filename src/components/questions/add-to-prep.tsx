"use client";

import { Check, ListPlus } from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import { CompanyLogo } from "@/components/companies/company-logo";
import { useErrorText } from "@/components/shared/use-error-text";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { addQuestionToPrep } from "@/server/questions/actions";
import type { PrepTarget } from "@/server/questions/queries";

/**
 * "Add to prep" (screen 17): a menu with the interviews ahead. Choosing one
 * adds the question to its checklist; those that have it already are ticked.
 */
export function AddToPrep({
  questionId,
  targets,
  timeZone,
}: {
  questionId: string;
  targets: PrepTarget[];
  timeZone: string;
}) {
  const t = useTranslations("questions");
  const tType = useTranslations("enums.interviewType");
  const errorText = useErrorText("questions.errors");
  const format = useFormatter();
  const [pending, startTransition] = useTransition();
  // Added here, until the server's list brings them.
  const [added, setAdded] = useState<string[]>([]);
  const [last, setLast] = useState<PrepTarget>();
  const [error, setError] = useState<string>();

  const add = (target: PrepTarget) => {
    if (pending) return;
    setError(undefined);
    setLast(undefined);
    startTransition(async () => {
      const result = await addQuestionToPrep(questionId, target.id);
      if (!result.ok) return setError(errorText(result.error));
      setAdded((list) => [...list, target.id]);
      setLast(target);
    });
  };

  if (targets.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        {t("noInterviews")}{" "}
        <Link
          href="/calendar"
          className="rounded-sm text-foreground underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          {t("schedule")}
        </Link>
      </p>
    );
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className="surface"
            aria-disabled={pending || undefined}
            aria-busy={pending || undefined}
          >
            <ListPlus aria-hidden />
            {pending ? t("adding") : t("addToPrep")}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          collisionPadding={8}
          className="max-h-72 w-72"
        >
          <DropdownMenuLabel className="font-mono text-2xs tracking-wide text-muted-foreground uppercase">
            {t("yourInterviews")}
          </DropdownMenuLabel>
          {targets.map((target) => {
            const has =
              target.questionIds.includes(questionId) ||
              added.includes(target.id);
            const meta = [
              target.type && tType(target.type),
              target.scheduledAt
                ? format.dateTime(new Date(target.scheduledAt), {
                    day: "numeric",
                    month: "short",
                    timeZone,
                  })
                : t("noDate"),
            ]
              .filter(Boolean)
              .join(" · ");
            return (
              <DropdownMenuItem
                key={target.id}
                disabled={has}
                onSelect={() => add(target)}
              >
                <CompanyLogo
                  name={target.company.name}
                  logo={target.company.logo}
                  size="xs"
                />
                <span className="grid min-w-0 flex-1">
                  <span className="truncate">{target.company.name}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {meta}
                  </span>
                </span>
                {has && (
                  <>
                    <Check aria-hidden />
                    <span className="sr-only">{t("alreadyAdded")}</span>
                  </>
                )}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
      <p role="status" className="order-last text-sm text-muted-foreground">
        {last && t("added", { company: last.company.name })}
        {last && (
          <>
            {" "}
            <Link
              href={`/interviews/${last.id}/prep`}
              className="rounded-sm text-foreground underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring"
            >
              {t("openPrep")}
            </Link>
          </>
        )}
      </p>
      {error && (
        <p role="alert" className="order-last text-sm text-destructive">
          {error}
        </p>
      )}
    </>
  );
}
