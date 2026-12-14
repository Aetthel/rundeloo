# Screens

Specs come from the low-fi wireframes ([Figma "Rundeloo Design"](https://www.figma.com/design/ZN52qssDRIqIR2SP3B5qdv/Rundeloo-Design?node-id=0-1), page Wireframes, frames numbered as below). Screens marked *no wireframe* are built in code following the existing patterns. Sample data in the wireframes uses "today = Mon, Oct 26".

**Wireframe coverage (checked 2026-11-11).** Drawn, desktop only: 02–04 and 07–18 (including 14 · Contacts and 18 · Suggested links), 21, 22. Empty frames, so *no wireframe*: 01 landing, 05–06 onboarding, 19 settings, 20 billing, the Study path tab of 10, Reminders in 14, M1, M2, the shared states (empty, loading, error, 404) and every mobile frame. The "Design System" and "UI (Alta Fidelidad)" pages are empty. The Study path and Reminders specs below are text only.

## App shell (`(app)/layout.tsx`)

- **Sidebar (desktop):** groups Workspace (Dashboard, Applications, Companies, Calendar, Notes) and Prep (Question bank, Weekly summary · Pro), then Pinned notes (the 3 latest pinned, by `pinned_at`, plus "View all (n)" to `/notes` when there are more; hidden while collapsed to icons; follows pins, renames and deletes live), Recent (localStorage) and an Upgrade card at the bottom (Pro users see "Pro plan / Manage plan").
- **Top bar:** breadcrumb, alerts bell with badge, account menu (Settings, Plan and billing).
- **Mobile:** basic responsive. Bottom bar with Dashboard, Applications, Calendar, Notes and "More" (Companies, Question bank, Weekly summary, Settings). To revisit as the product grows.
- **Logo:** SVG files in `public/brand/` (`logo-on-light`, `logo-on-dark`, mark, wordmark and `icon` for the favicon).

## Routes

| # | Screen | Route | Notes |
|---|---|---|---|
| 01 | Landing | `/` | Designed by Alex. No wireframe |
| — | Privacy policy | `/privacy` | Added 2026-11-11. Text page in `(marketing)`. No wireframe |
| — | Terms of service | `/terms` | Added 2026-11-11. Text page in `(marketing)`. No wireframe |
| 02 | Register | `/register` | |
| 03 | Login | `/login` | |
| 04 | Forgot password | `/forgot-password` | |
| — | Reset password | `/reset-password` | Added 2026-11-09. No wireframe |
| 05 | AI onboarding | `/onboarding` | **Needs a written spec first** |
| 06 | Workspace generated | `/onboarding/ready` | No wireframe |
| 07 | Dashboard | `/dashboard` | |
| 08 | Applications · board | `/applications?view=board` | |
| 09 | Applications · table | `/applications?view=table` | |
| 10 | Application detail | `/applications/[id]` + `/interviews`, `/study-path`, `/notes` | |
| 11 | Calendar | `/calendar?view=month\|week` | |
| 12 | Alerts | — | Bell dropdown, not a page |
| 13 | Companies | `/companies` | |
| 14 | Company detail | `/companies/[id]` + `/contacts`, `/notes` | |
| 15 | Interview prep | `/interviews/[id]/prep` | |
| 16 | Post-interview log | `/interviews/[id]/log` | |
| 17 | Question bank | `/questions` | |
| 18 | Notes editor | `/notes/[id]?tab=write\|links` | |
| 19 | Settings | `/settings` | No wireframe |
| 20 | Plan and billing | `/settings/billing` | No wireframe |
| 21 | Mock interview · Pro | `/simulator/[id]` | |
| 22 | Weekly summary · Pro | `/weekly-summary` | |
| M1 | Create/edit application | — | Popup from Applications and Dashboard. No wireframe |
| M2 | Paywall | — | Dialog. No wireframe |

## Specs

**07 · Dashboard.** Today at a glance; weekly and longer views live in Calendar and Applications. **Today**: only what asks for the user today, one action per row (interviews later today with their prep, offers to answer, interviews to log, follow-ups due or overdue, saved applications closing today), up to 5 rows. **Next interviews**: at most 3 after today, with date, type, format and prep. **How your search is going**: four rates from real data (status history), each with its share and the change in points since 30 days ago: response rate, interview rate, interviews passed (a done interview followed by another round or an offer; unknown results stay out), offer rate. **Funnel** (sent → answered → interviews → offers) and **Where things stand** (the 6 statuses as one stacked bar). Cards of a row share their height; a short list ends with a note, an empty one with its empty state, never a blank gap. No horizontal scroll at any width. "+ New application" opens M1. The weekly summary lives in its own screen (sidebar).

**08 · Board.** Header with total and Board/Table toggle. Filters: search, Company, Work mode, Date applied. Six columns in funnel order (Saved, Applied, Interviewing, Offer, On hold, Rejected — last two dimmed), never collapsed. Cards: company, role, work mode, age, optional tag (deadline in Saved/Applied, next interview in Interviewing). Max 5 cards per column sorted by `status_changed_at desc`, then "Show N more". "+" on a column opens M1 with that status.

**09 · Table.** Same header and filters plus Status. Columns: Company, Role, Status, Work mode, Applied, Deadline, Next step (derived), actions menu. Sortable headers, 12 rows per page. Default sort "Pipeline stage" (Offer, Interviewing, Applied, Saved, On hold, Rejected; then `status_changed_at desc`) with a visible Sort control.

**10 · Application detail.** Header: role, link to company, status selector, Edit, more actions. Progress bar Saved → Applied → Interviewing → Offer. Tabs: Overview, Interviews, Study path (Pro), Notes. Overview main column: Next interview (Prepare button), Details, Upcoming, Application notes. Side column (sticky): Contacts, Activity (status history, 5–6 events + View all), Study path (locked). Interviews and Notes tabs have no wireframe. *Notes tab built (2026-12-08):* the application's notes, including those of its interviews, latest edited first (title, date, excerpt, linked interview); "New note" creates one linked to the application and its company and opens it in the editor; count on the tab.
*Study path (Pro):* plan card from `study_paths` (AI tag, "Generated … from the job posting · 2 of 5 done", % and bar), steps with number, title, topic, time, resource link and Done / In progress / To do, "Regenerate plan". Side: Built from (skills detected in the posting + link) and the company's `study_resources`.

**11 · Calendar.** Month navigation, Today, Month/Week toggle. Type filter: All, Interviews, Deadlines, Follow-ups, Reminders · Pro. Month grid; today circled, selected day outlined, past events dimmed, max 3 per day + "+N more". Side panel: selected day's events (Prepare, View application), prep checklist, "+ Add to this day" → menu Schedule interview / Add follow-up / Set deadline (always tied to an application). Derived events only. *Built (2026-12-07):* month grid always six weeks with equal cells; week view with an all-day row (deadlines, follow-ups) and an hourly grid (8:00–20:00, stretched to fit) where overlapping interviews sit side by side; month, week and selected day live in `?view=&date=`. Toolbar: an "i" button whose hover or focus shows the legend (event chips, past, today, and the current-time line in week view), keyword search (company, role, event, interview type, format, interviewer, checklist; accent- and case-insensitive) and a type select (All, Interviews, Deadlines, Follow-ups with counts, Reminders · Pro disabled). While searching, the side panel lists every matching event, upcoming first, each with its date and "Go to day". The side panel shares the grid's height without scrolling on its own in practice: events are an accordion (one-line rows, one open at a time, the next upcoming open by default) and "Coming up" (next 4 events) shows only when the day has 0 or 1 events. "+ Add to this day" dialogs are compact; the application field is a searchable picker with company logos, and the interview dialog widens once an application is chosen. Follow-ups: automatic (7 days after applying) unless the user added one by hand (`alerts`, type follow_up), which replaces it. The prep checklist shows read-only (3 items + "View all"); editing it belongs to screen 15.

**12 · Alerts panel.** "Mark all as done", tabs Pending/Done, groups Overdue/Today/Upcoming. Each alert: message, linked application, due date, Done, menu with Snooze and Dismiss. Clicking goes to the affected item. Badge = pending alerts overdue or due today.

**13 · Companies.** Table: Company, Industry, Best stage, Location, Apps, Contacts, Last activity (all but name/industry/location are derived). Default sort Best stage. "+ Add company".

**14 · Company detail.** Header: logo, name, website link, industry, location, Edit, more actions (no status selector or progress bar). Tabs: Applications · n, Contacts · n, Notes · n. *Notes tab built (2026-12-08):* the company's notes, including those of its applications and interviews, as a board of sticky notes (three per row, brand grays from the `postit` tokens (fog and paper in light, steel in dark), drop shadow, tape strip, folded corner and slight tilt): title, the start of the note in miniature keeping its shape (headings, bullets, numbers, checklist with its boxes, quote, code, divider; `notePreview`), linked role and interview, and date; clicking one opens it in the editor; "New note" creates one linked to the company. Main: Applications (role, status, next step), Next interview, Company notes. Side: About (Website, Industry, Location, Added), Contacts, Activity.
*Contacts tab:* list with avatar, role, email, LinkedIn, menu, "Remind · Pro" teaser.
*Reminders (Pro):* per contact, a panel from `contact_reminders` (message, remind_at, Pending/Sent) with "+ Add reminder" and an AI suggestion with "Add".

**15 · Interview prep.** Header: interview type, application link, date, format, countdown ("In 3 days"), "Log interview" (→ 16). Progress "Prep 4/7". Main: Prep checklist (`checklist_items`, AI tag when `generated_by_ai`), Practice questions (`question_bank` of the same type, with difficulty; `hr` → behavioral), Interview notes (`notes.interview_id`). Side: Details, Mock interview (locked, Pro), Resources (`study_resources`).
*Built (2026-12-14):* header with "Back to <role>" (the Interviews tab), company logo, title from the type, company · role link, date, format and the countdown as plain colored text (interview color ahead, destructive once the time passed without a log; done or cancelled once logged). "Log interview" becomes "Edit log" after logging. One main container: checklist with "Prep n/m" and its bar on top (ticks and adds show at once and roll back on error; at most 30 items of 120 characters, added at the end; removing one asks for confirmation first), practice questions (5 from the bank, each opens its answer hint; difficulty and topic as colored mono text; link to the question bank), interview notes (latest edited first, each opens in Notes; "New note" links it to the interview, application and company). Side (sticky): Details, Mock interview (locked, links to the simulator), Resources (opens in a new tab). Every "Prepare" (dashboard, calendar, application overview, interview cards) opens this screen.

**16 · Post-interview log.** Header like 15, title "Log interview", no actions. Form: Interview status (Done/Cancelled), Questions they asked, How I answered, What to improve, Update application status, checkbox "Remind me to send a thank-you note tomorrow" (creates a `follow_up` alert). Cancel / Save log. Side: interview details, tip "write it within 24 hours", prep recap.
*Built (2026-12-14):* the result is two radio options; "It happened" is disabled while the interview is still ahead (the server refuses it too, and the reason is read with the group). Nothing is preselected for an interview still ahead, so saving never cancels it by mistake. Choosing cancelled hides the three text fields without losing them, and the thank-you checkbox. Fields save into `interviews.questions_asked`, `my_answers` and `improvements` (4000 characters each). The status select starts on "Keep as <status>". The thank-you reminder is due at noon tomorrow in the user's time zone; saving again doesn't add a second one. Saving goes back to screen 15; if the log saved but the status change or the reminder failed, the form says so. Below the form, in its own container, "Interviews with <company>": the company's other interviews across its applications (this one left out), latest first, at most 5 with "View all (n)" to the company: date, type, role, "Logged" when it has a written log, and its state as colored text (done, cancelled, scheduled, not logged once its time passed). Each opens its log, or its prep while still ahead. Side: tip on top, Details, "Your prep" (n/m, bar and the checklist read-only, "View prep"). The dashboard's "Log interview" rows and the interview cards waiting for a result open this screen.

**17 · Question bank.** Table: Question, Topic, Type, Difficulty, Hint. Expanded row: answer hint, "Add to prep", "Practice with AI · Pro". No "Add question" (read-only table) and no "practiced" state (no table for it).

**18 · Notes editor.** Left list: search, Pinned · n (same as sidebar), All notes (title, excerpt, context, date). Editor: "Linked to" chips (company, application, interview), Pin/Unpin, menu, tabs Write / Suggested links · n, title, TipTap blocks, "Type / for commands". *Built (2026-12-08):* list and editor share one container that fits the viewport; each column scrolls on its own and the page doesn't. On mobile the list and the open note show one at a time, with "All notes" to go back. List: keyword search over the title, the text and what the note is linked to (company, role, interview type and date; accent- and case-insensitive), Pinned · n and Notes · n, each row with title or "Untitled", relative date, excerpt and what it's linked to (with logo). "New note" creates an empty note and opens it. Editor: "Linked to" chips with remove, and "Link" opens a searchable picker grouped by company, application and interview (an interview brings its application and company; removing one removes what hangs from it). Short notes of an interview (from the Interviews tab) show their full chain, and their links are fixed: the tab finds them by their interview. Once one gets formatting here (headings, lists, bold…) or passes 300 characters, the Interviews tab shows it read-only with "Open in Notes", and the server refuses to overwrite it from there. Pin/Unpin (no limit), menu with Delete (confirmation), save status (Saving…, Saved, Not saved + Try again). Title grows to fit; Enter jumps to the body. Body: TipTap with headings 2–3, lists, checklist, quote, code, divider and links, plus a "/" menu filtered by name. Saves 800 ms after the last change and on leaving; closing the tab with unsaved changes asks first. **Suggested links is hidden until the AI provider is connected.**
*Suggested links tab:* short explanation, Suggested (AI tag, target note, reason, quoted sentence, Link / Dismiss), Linked (accepted links, Unlink). Source: `note_links`.

**21 · Mock interview (Pro).** Header "Mock interview" + Pro tag, type, "Based on" (the application), "Question 2 of 5", timer, End session. Chat between "AI interviewer" and the user; answer box with Hint and Send. Side: Session (type, application, progress), Live feedback (not stored), Past sessions with score.

**22 · Weekly summary (Pro).** Header with period (`week_start – week_end`), "Previous week", "Generated Monday 8:00 AM". Main: Your week (`summary_text`), 4 metrics from `metrics_snapshot` (Applied, Responses, Interviews, Offers), Patterns we noticed (`detected_patterns`, AI tag). Side: Next step (`suggested_next_step`) with Start mock interview / Add to prep, Past summaries.

**Shared states:** empty, loading (`loading.tsx`, skeletons), error (`error.tsx`), 404 (`not-found.tsx`).
