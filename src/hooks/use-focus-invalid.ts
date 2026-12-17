"use client";

import { type RefObject, useEffect } from "react";

import type { FormState } from "@/lib/form-state";

/** After a failed submit, moves the focus to the first field to correct. */
export function useFocusInvalid(
  form: RefObject<HTMLFormElement | null>,
  state: FormState,
) {
  useEffect(() => {
    if (state.status !== "error") return;
    form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [form, state]);
}
