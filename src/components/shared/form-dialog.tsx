"use client";

import { XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, type RefObject, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/**
 * Centered popup that hosts a create/edit form. Opens from
 * its own `trigger`, or is controlled with `open`/`onOpenChange`, with
 * `returnFocusTo` when the opener unmounts. The form renders only while open,
 * so each opening starts with fresh state.
 */
export function FormDialog({
  trigger,
  open: openProp,
  onOpenChange,
  returnFocusTo,
  title,
  description,
  size = "default",
  children,
}: {
  trigger?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  returnFocusTo?: RefObject<HTMLElement | null>;
  title: string;
  description?: string;
  /** compact: a few fields; wide: room for two columns of fields. */
  size?: "compact" | "default" | "wide";
  /** `lock(true)` keeps the popup open while something can no longer be stopped. */
  children: (close: () => void, lock: (locked: boolean) => void) => ReactNode;
}) {
  const t = useTranslations("common");
  const [openState, setOpenState] = useState(false);
  const open = openProp ?? openState;
  const [locked, lock] = useState(false);
  const setOpen = (next: boolean) => {
    if (!next && locked) return;
    (onOpenChange ?? setOpenState)(next);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent
        // Anchored near the top, not centered: it doesn't jump as fields
        // appear, and dropdowns have room to open downwards. Scrolls on very
        // short screens only, and never shows the bar.
        className={cn(
          "top-24 max-h-[calc(100svh-8rem)] translate-y-0 scrollbar-none gap-6 overflow-y-auto p-6",
          {
            compact: "sm:max-w-md",
            default: "sm:max-w-lg",
            wide: "sm:max-w-2xl",
          }[size],
        )}
        // shadcn's close button has a hardcoded English label; ours is translated.
        showCloseButton={false}
        onCloseAutoFocus={(event) => {
          if (returnFocusTo?.current) {
            event.preventDefault();
            returnFocusTo.current.focus();
          }
        }}
      >
        <DialogHeader className="pr-10">
          <DialogTitle className="text-lg">{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <DialogClose asChild>
          <Button
            variant="ghost"
            size="icon-lg"
            className="absolute top-3.5 right-3.5"
            aria-label={t("close")}
          >
            <XIcon aria-hidden className="size-5" />
          </Button>
        </DialogClose>
        {open && children(() => setOpen(false), lock)}
      </DialogContent>
    </Dialog>
  );
}
