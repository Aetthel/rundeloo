import type { ComponentProps } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Quiet icon-only button for table rows; `label` is read out and shown on hover. */
export function IconButton({
  label,
  className,
  ...props
}: { label: string } & ComponentProps<typeof Button>) {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={label}
      title={label}
      className={cn(
        "text-muted-foreground hover:bg-foreground/10 hover:text-foreground",
        className,
      )}
      {...props}
    />
  );
}
