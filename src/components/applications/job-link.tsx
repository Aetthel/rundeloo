import { ExternalLink } from "lucide-react";
import { useTranslations } from "next-intl";

import { isLinkedinUrl, LinkedinIcon } from "@/components/shared/linkedin-icon";
import { cn } from "@/lib/utils";

/**
 * Icon link to the job posting, for board cards and table rows. Sits above
 * their stretched link, so it opens the posting, not the application.
 */
export function JobLink({
  url,
  role,
  className,
}: {
  url: string;
  role: string;
  className?: string;
}) {
  const t = useTranslations("applications.board");
  const linkedin = isLinkedinUrl(url);

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={linkedin ? t("jobLinkedin", { role }) : t("job", { role })}
      className={cn(
        "relative z-10 -m-1 shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground",
        className,
      )}
    >
      {linkedin ? (
        <LinkedinIcon className="size-3.5" />
      ) : (
        <ExternalLink className="size-3.5" aria-hidden />
      )}
    </a>
  );
}
