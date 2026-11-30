"use client";

import { Lock } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

import { cn } from "@/lib/utils";

export type DetailTab = {
  href: string;
  label: string;
  count?: number;
  /** Pro feature: shown with a lock, still reachable (it opens the paywall). */
  locked?: boolean;
};

/**
 * Detail tabs are nested routes (shareable URLs, back button works).
 * usePathname sits behind Suspense; the fallback highlights nothing.
 */
export function DetailTabs(props: {
  label: string;
  lockedLabel?: string;
  tabs: DetailTab[];
}) {
  return (
    <Suspense fallback={<TabsView {...props} pathname={null} />}>
      <TabsWithPath {...props} />
    </Suspense>
  );
}

function TabsWithPath(props: {
  label: string;
  lockedLabel?: string;
  tabs: DetailTab[];
}) {
  return <TabsView {...props} pathname={usePathname()} />;
}

function TabsView({
  label,
  lockedLabel,
  tabs,
  pathname,
}: {
  label: string;
  lockedLabel?: string;
  tabs: DetailTab[];
  pathname: string | null;
}) {
  return (
    <nav aria-label={label} className="flex gap-1 overflow-x-auto border-b">
      {tabs.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "-mb-px inline-flex shrink-0 items-center border-b-2 border-transparent px-3 py-3 text-sm text-muted-foreground hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:py-2",
              active && "border-foreground font-medium text-foreground",
            )}
          >
            {tab.label}
            {tab.count !== undefined && (
              <span className="ml-1.5 font-mono text-xs text-muted-foreground">
                {tab.count}
              </span>
            )}
            {tab.locked && (
              <>
                <Lock className="ml-1.5 size-3" aria-hidden />
                <span className="sr-only">{lockedLabel}</span>
              </>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
