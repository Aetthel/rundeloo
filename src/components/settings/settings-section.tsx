import type { ReactNode } from "react";

/** One block of the settings screen, divided by a rule from the next one. */
export function SettingsSection({
  title,
  body,
  children,
}: {
  title: string;
  body?: string;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-5 p-5 sm:p-6">
      <div className="grid gap-1">
        <h2 className="font-medium">{title}</h2>
        {body && <p className="text-sm text-muted-foreground">{body}</p>}
      </div>
      {children}
    </section>
  );
}

/** A label with its value on the left and one action on the right. */
export function SettingsRow({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div className="grid min-w-0 gap-0.5 text-sm">
        <h3 className="font-medium">{title}</h3>
        <div className="wrap-anywhere text-muted-foreground">{children}</div>
      </div>
      {action}
    </div>
  );
}
