import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { SideSection } from "@/components/shared/detail-blocks";
import { LocalDateTime } from "@/components/shared/local-date-time";
import type { InterviewPrep } from "@/server/interviews/queries";

/** Side "Details" block of screens 15 and 16. */
export async function InterviewDetails({
  interview,
}: {
  interview: InterviewPrep;
}) {
  const [t, tType, tFormat, tStatus, tAppStatus] = await Promise.all([
    getTranslations("interviews.prep"),
    getTranslations("enums.interviewType"),
    getTranslations("enums.interviewFormat"),
    getTranslations("enums.interviewStatus"),
    getTranslations("enums.applicationStatus"),
  ]);
  const { application } = interview;

  return (
    <SideSection title={t("details")}>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
        <Row label={t("type")}>
          {interview.type ? (
            tType(interview.type)
          ) : (
            <NotSet label={t("notSetLabel")} />
          )}
        </Row>
        <Row label={t("format")}>
          {interview.format ? (
            tFormat(interview.format)
          ) : (
            <NotSet label={t("notSetLabel")} />
          )}
        </Row>
        <Row label={t("date")}>
          {interview.scheduledAt ? (
            <LocalDateTime
              value={interview.scheduledAt}
              options={{ dateStyle: "medium", timeStyle: "short" }}
            />
          ) : (
            <NotSet label={t("notSetLabel")} />
          )}
        </Row>
        <Row label={t("interviewer")}>
          {interview.interviewer ?? <NotSet label={t("notSetLabel")} />}
        </Row>
        <Row label={t("status")}>{tStatus(interview.status)}</Row>
        <Row label={t("application")}>
          <Link
            href={`/applications/${application.id}`}
            className="underline-offset-4 hover:underline"
          >
            {tAppStatus(application.status)}
          </Link>
        </Row>
      </dl>
    </SideSection>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 truncate">{children}</dd>
    </>
  );
}

/** "—" on screen, a word for screen readers. */
function NotSet({ label }: { label: string }) {
  return (
    <>
      <span aria-hidden>—</span>
      <span className="sr-only">{label}</span>
    </>
  );
}
