import type { ReactNode } from "react";

/** One cell of a stat strip: mono label on top, value below. */
export function Stat({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-1 px-4 py-3 odd:border-r sm:border-r sm:last:border-r-0 [&:nth-child(-n+2)]:border-b sm:[&:nth-child(-n+2)]:border-b-0">
      <dt className="font-mono text-2xs tracking-wide text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className="text-lg font-medium">{children}</dd>
    </div>
  );
}

/** A section inside a container, divided from the next by a rule. */
export function SideSection({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-3 p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-medium">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
