import { CircleHelp } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { QuestionBank } from "@/components/questions/question-bank";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getUserClock } from "@/server/account/clock";
import { loadQuestionBank } from "@/server/questions/queries";

/** Screen 17. The header renders at once; the bank streams in behind Suspense. */
export default async function QuestionsPage() {
  const [t, tNav] = await Promise.all([
    getTranslations("questions"),
    getTranslations("nav"),
  ]);

  return (
    <>
      <PageHeader
        title={tNav("items.questions")}
        description={t("description")}
      />
      <Suspense fallback={<BankSkeleton />}>
        <Bank />
      </Suspense>
    </>
  );
}

async function Bank() {
  const [t, { questions, targets }, { timeZone }] = await Promise.all([
    getTranslations("questions"),
    loadQuestionBank(),
    getUserClock(),
  ]);

  if (questions.length === 0) {
    return (
      <EmptyState
        icon={CircleHelp}
        title={t("emptyTitle")}
        description={t("emptyBody")}
      />
    );
  }
  return (
    <QuestionBank questions={questions} targets={targets} timeZone={timeZone} />
  );
}

function BankSkeleton() {
  return (
    <div className="grid gap-4">
      <Skeleton className="h-9 w-full max-w-2xl" />
      <Skeleton className="h-96 rounded-xl" />
    </div>
  );
}
