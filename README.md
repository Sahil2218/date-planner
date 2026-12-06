# Date Planner

A mobile-friendly, multi-page static demo. Pick a mood or browse a catalog, filter by mood/budget/time/location, compare two options, and make a date with a browser-local draft and calendar export.

- **Home** introduces the flow.
- **Note** offers an editable, generic example letter.
- **Moods** reveals a quick idea and links to the planner.
- **Studio** lets you filter ideas and copy a two-option shortlist.
- **Date Night** turns a saved plan into a timeline with directions, a checklist, a Plan B, and a 15-minute shift that can be undone. A sample date is available without entering anything.
- **Plan** saves a local draft, copies or shares an invite, and downloads an `.ics` file.

No account, backend, tracking, remote assets, or dependencies. Nothing is sent automatically. The letter, shortlist, and draft are stored in the current browser; users choose separately what to copy, share, or add to their calendar.

## Preview

From this directory: `python3 -m http.server 8000`, then open `http://localhost:8000/`.

## GitHub Pages

Publish the repository root from the desired branch. All internal paths are relative, so the site works at a repository subpath without configuration.
