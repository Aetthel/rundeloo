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
  const [t, tNav, tStates] = await Promise.all([
    getTranslations("questions"),
    getTranslations("nav"),
    getTranslations("states"),
  ]);

  return (
    <>
      <PageHeader
        title={tNav("items.questions")}
        description={t("description")}
      />
      <Suspense fallback={<BankSkeleton label={tStates("loading")} />}>
        <Bank />
      </Suspense>
    </>
  );
}

async function Bank() {
  const [t, { questions, targets, applications }, { timeZone }] =
    await Promise.all([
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
    <QuestionBank
      questions={questions}
      targets={targets}
      applications={applications}
      timeZone={timeZone}
    />
  );
}

function BankSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-busy className="grid gap-4">
      <span className="sr-only">{label}</span>
      <Skeleton className="h-9 w-full max-w-2xl" />
      <Skeleton className="h-96 rounded-xl" />
    </div>
  );
}
