import { NotebookPen } from "lucide-react";
import { getTranslations } from "next-intl/server";

/** No note open: on wide screens, a hint beside the list. */
export default async function NotesPage() {
  const t = await getTranslations("notes.pick");

  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 p-10 text-center">
      <span className="flex size-10 items-center justify-center rounded-full bg-muted">
        <NotebookPen className="size-5 text-muted-foreground" aria-hidden />
      </span>
      <div className="grid max-w-sm gap-1">
        <p className="font-medium">{t("title")}</p>
        <p className="text-sm text-muted-foreground">{t("body")}</p>
      </div>
    </div>
  );
}
