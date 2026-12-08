import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Frame of every dashboard block (screen 07): title row, a body that grows
 * to fill the row it shares with its neighbour, and an optional link at the
 * foot. Cards of one row end at the same height, with no blank gap below.
 */
export function DashboardCard({
  id,
  title,
  aside,
  footer,
  children,
}: {
  id: string;
  title: string;
  aside?: ReactNode;
  footer?: { href: string; label: string };
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="flex min-w-0 flex-col overflow-hidden rounded-xl border surface"
    >
      <div className="flex items-baseline justify-between gap-3 border-b px-5 py-3.5">
        <h2 id={id} className="text-sm font-medium">
          {title}
        </h2>
        {aside && (
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {aside}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col">{children}</div>
      {footer && (
        <Link
          href={footer.href}
          className="group flex items-center justify-between gap-2 border-t px-5 py-3 text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
          {footer.label}
          <ArrowRight
            className="size-3.5 transition-transform group-hover:translate-x-0.5"
            aria-hidden
          />
        </Link>
      )}
    </section>
  );
}

/** What a card shows when it has nothing: centred, filling the card. */
export function CardEmpty({
  icon,
  title,
  body,
}: {
  icon: ReactNode;
  title: string;
  body: string;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-1.5 px-6 py-10 text-center">
      {icon}
      <p className="text-sm font-medium">{title}</p>
      <p className="max-w-xs text-sm text-pretty text-muted-foreground">
        {body}
      </p>
    </div>
  );
}

/** Thin prep bar: checklist items done out of the total. */
export function PrepBar({
  done,
  total,
  label,
}: {
  done: number;
  total: number;
  label: string;
}) {
  return (
    <span
      className="block h-1 w-full overflow-hidden rounded-full bg-muted"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
    >
      <span
        className="block h-full rounded-full bg-status-interview"
        style={{ width: `${total > 0 ? (done / total) * 100 : 0}%` }}
      />
    </span>
  );
}
