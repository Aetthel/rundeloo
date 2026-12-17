import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** One line of the settings screen: icon, name and detail on the left, its control on the right. */
export function SettingsRow({
  icon: Icon,
  title,
  detail,
  children,
}: {
  icon: LucideIcon;
  title: ReactNode;
  detail?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div className="flex min-w-0 items-center gap-3 text-sm">
        <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <div className="min-w-0">
          <div className="font-medium">{title}</div>
          {detail && (
            <div className="text-xs wrap-anywhere text-muted-foreground">
              {detail}
            </div>
          )}
        </div>
      </div>
      {children}
    </div>
  );
}
