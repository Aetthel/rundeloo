"use client";

import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";

export function SubmitButton({
  pending,
  label,
  pendingLabel,
  variant,
}: {
  pending: boolean;
  label: string;
  pendingLabel: string;
  variant?: "default" | "destructive";
}) {
  return (
    <Button
      type="submit"
      variant={variant}
      className="w-full aria-disabled:opacity-50"
      // Not `disabled`: the keyboard focus would be lost while it saves.
      aria-disabled={pending || undefined}
      aria-busy={pending || undefined}
      onClick={(event) => {
        if (pending) event.preventDefault();
      }}
    >
      {pending && <Loader2 className="animate-spin" aria-hidden />}
      {pending ? pendingLabel : label}
    </Button>
  );
}
