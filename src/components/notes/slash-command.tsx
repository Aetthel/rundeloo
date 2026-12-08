"use client";

import {
  autoUpdate,
  computePosition,
  flip,
  offset,
  shift,
} from "@floating-ui/dom";
import { type Editor, Extension, type Range } from "@tiptap/core";
import { ReactRenderer } from "@tiptap/react";
import Suggestion, {
  type SuggestionKeyDownProps,
  type SuggestionProps,
} from "@tiptap/suggestion";
import {
  Code,
  Heading2,
  Heading3,
  List,
  ListChecks,
  ListOrdered,
  type LucideIcon,
  Minus,
  Pilcrow,
  Quote,
} from "lucide-react";
import { useEffect, useId, useImperativeHandle, useState } from "react";

import { matchesQuery } from "@/lib/search";
import { cn } from "@/lib/utils";

export type SlashItemId =
  | "paragraph"
  | "heading2"
  | "heading3"
  | "bulletList"
  | "orderedList"
  | "taskList"
  | "blockquote"
  | "codeBlock"
  | "divider";

type SlashItem = {
  id: SlashItemId;
  icon: LucideIcon;
  run: (editor: Editor, range: Range) => void;
};

/** Every block of the "/" menu, in order. */
const ITEMS: SlashItem[] = [
  {
    id: "paragraph",
    icon: Pilcrow,
    run: (e, r) => e.chain().focus().deleteRange(r).setParagraph().run(),
  },
  {
    id: "heading2",
    icon: Heading2,
    run: (e, r) =>
      e.chain().focus().deleteRange(r).setNode("heading", { level: 2 }).run(),
  },
  {
    id: "heading3",
    icon: Heading3,
    run: (e, r) =>
      e.chain().focus().deleteRange(r).setNode("heading", { level: 3 }).run(),
  },
  {
    id: "bulletList",
    icon: List,
    run: (e, r) => e.chain().focus().deleteRange(r).toggleBulletList().run(),
  },
  {
    id: "orderedList",
    icon: ListOrdered,
    run: (e, r) => e.chain().focus().deleteRange(r).toggleOrderedList().run(),
  },
  {
    id: "taskList",
    icon: ListChecks,
    run: (e, r) => e.chain().focus().deleteRange(r).toggleTaskList().run(),
  },
  {
    id: "blockquote",
    icon: Quote,
    run: (e, r) => e.chain().focus().deleteRange(r).toggleBlockquote().run(),
  },
  {
    id: "codeBlock",
    icon: Code,
    run: (e, r) => e.chain().focus().deleteRange(r).toggleCodeBlock().run(),
  },
  {
    id: "divider",
    icon: Minus,
    run: (e, r) => e.chain().focus().deleteRange(r).setHorizontalRule().run(),
  },
];

type Labels = Record<SlashItemId, string> & {
  label: string;
  noMatches: string;
  /** "{label}, {position} of {total}", read when the active block changes. */
  position: (label: string, position: number, total: number) => string;
};

type MenuHandle = { onKeyDown: (event: KeyboardEvent) => boolean };
type MenuProps = SuggestionProps<SlashItem, SlashItem> & {
  labels: Labels;
  ref?: React.Ref<MenuHandle>;
};

/**
 * The floating list of blocks. Focus stays in the editor, so the editor
 * points at the list and its active option, and a live region reads it.
 */
function SlashMenu({ items, command, labels, editor, ref }: MenuProps) {
  const menuId = useId();
  const optionId = (id: SlashItemId) => `${menuId}-${id}`;
  const [active, setActive] = useState(0);
  const [lastItems, setLastItems] = useState(items);
  if (lastItems !== items) {
    setLastItems(items);
    setActive(0);
  }

  const current = items[active] as SlashItem | undefined;
  useEffect(() => {
    const dom = editor.view.dom;
    dom.setAttribute("aria-expanded", "true");
    dom.setAttribute("aria-controls", menuId);
    if (current)
      dom.setAttribute("aria-activedescendant", optionId(current.id));
    else dom.removeAttribute("aria-activedescendant");
    return () => {
      dom.removeAttribute("aria-expanded");
      dom.removeAttribute("aria-controls");
      dom.removeAttribute("aria-activedescendant");
    };
  });

  useImperativeHandle(ref, () => ({
    onKeyDown: (event) => {
      if (items.length === 0) return false;
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        const step = event.key === "ArrowDown" ? 1 : -1;
        setActive((active + step + items.length) % items.length);
        return true;
      }
      if (event.key === "Enter") {
        command(items[active]);
        return true;
      }
      return false;
    },
  }));

  return (
    <div className="w-56 rounded-lg bg-popover p-1 text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10">
      <p aria-live="polite" className="sr-only">
        {current
          ? labels.position(labels[current.id], active + 1, items.length)
          : labels.noMatches}
      </p>
      {items.length === 0 ? (
        <p aria-hidden className="px-2 py-1.5 text-muted-foreground">
          {labels.noMatches}
        </p>
      ) : (
        <ul
          id={menuId}
          role="listbox"
          aria-label={labels.label}
          className="grid"
        >
          {items.map((item, index) => (
            <li
              key={item.id}
              id={optionId(item.id)}
              role="option"
              aria-selected={index === active}
              onMouseDown={(event) => {
                // Keep the editor's selection: pick without stealing focus.
                event.preventDefault();
                command(item);
              }}
              onMouseMove={() => setActive(index)}
              className={cn(
                "flex cursor-default items-center gap-2 rounded-md px-2 py-1.5",
                index === active && "bg-accent text-accent-foreground",
              )}
            >
              <item.icon
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden
              />
              {labels[item.id]}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Typing "/" opens a menu of blocks (headings, lists, checklist, quote,
 * code, divider), filtered by what follows the slash in the UI language.
 */
export function slashCommand(labels: Labels) {
  return Extension.create({
    name: "slashCommand",

    addProseMirrorPlugins() {
      return [
        Suggestion<SlashItem, SlashItem>({
          editor: this.editor,
          char: "/",
          // Not inside code, where a slash is just a slash.
          allow: ({ editor }) => !editor.isActive("codeBlock"),
          items: ({ query }) =>
            ITEMS.filter((item) => matchesQuery(labels[item.id], query)),
          command: ({ editor, range, props }) => props.run(editor, range),
          render: () => {
            let menu: ReactRenderer<MenuHandle, MenuProps> | null = null;
            let stop: (() => void) | null = null;

            const place = (props: SuggestionProps<SlashItem, SlashItem>) => {
              const rect = props.clientRect?.();
              if (!menu || !rect) return;
              const element = menu.element as HTMLElement;
              const anchor = {
                getBoundingClientRect: () => props.clientRect?.() ?? rect,
              };
              stop?.();
              stop = autoUpdate(anchor, element, () => {
                void computePosition(anchor, element, {
                  placement: "bottom-start",
                  strategy: "fixed",
                  middleware: [offset(6), flip(), shift({ padding: 8 })],
                }).then(({ x, y }) => {
                  element.style.left = `${x}px`;
                  element.style.top = `${y}px`;
                });
              });
            };

            return {
              onStart: (props) => {
                menu = new ReactRenderer(SlashMenu, {
                  props: { ...props, labels },
                  editor: props.editor,
                });
                const element = menu.element as HTMLElement;
                element.style.position = "fixed";
                element.style.zIndex = "50";
                document.body.appendChild(element);
                place(props);
              },
              onUpdate: (props) => {
                menu?.updateProps({ ...props, labels });
                place(props);
              },
              onKeyDown: ({ event }: SuggestionKeyDownProps) => {
                if (event.key === "Escape") {
                  menu?.element.remove();
                  return true;
                }
                return menu?.ref?.onKeyDown(event) ?? false;
              },
              onExit: () => {
                stop?.();
                menu?.element.remove();
                menu?.destroy();
                menu = null;
              },
            };
          },
        }),
      ];
    },
  });
}
