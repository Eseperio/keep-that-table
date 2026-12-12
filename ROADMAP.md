# BetterMobileTable improvement roadmap

## Product goal

Make an existing HTML table comfortable to use on a phone. Keep its desktop markup, formatting, forms, actions and data source intact. A developer should be able to load one stylesheet and one script, mark a table with `data-mobile-table` and call `BetterMobileTable.init()`. Each extra annotation should solve one visible problem.

The runtime is plain JavaScript with no required dependencies. Bootstrap 3 and Bootstrap 5 are optional CSS targets. The native theme must work on its own. Additional styling systems can use scoped CSS variables and renderer hooks. Add another preset only when there is an example, a reproducible build and a local compatibility check.

This is the delivery plan. The README describes the API that is actually available. No application details, credentials, real records or private integration instructions belong in these files or examples.

## 1. Make enhancement reversible

- Register one instance per table. Support repeated initialization, lookup, a scoped root, explicit refresh, reconfiguration and complete destruction before replacing a fragment.
- Build the mobile view only when needed. Preserve the existing viewport breakpoint and offer container sizing for narrow panes, initially hidden content and dialogs. Avoid repeated work while the active layout stays the same.
- Resolve each table's controls, summary and pager locally. Support an explicit owner when several tables share a parent. Never guess which of two ambiguous pagers to take.
- Keep original controls usable and restore their position, state, IDs and listeners. In copy mode synchronize ordinary fields with the originals and avoid duplicate form values. Preserve link destinations, modifiers and application actions. Document the limits of delegated events and complex controls.
- Honor stable row keys, visible fallback titles, hidden and auxiliary rows, empty results and filter rows before or after headings. Leave the source available if headers or spans cannot be mapped reliably, or if rendering fails.
- Treat text placeholders as text. Make trusted markup explicit. Avoid duplicate IDs and nested interactive controls. Preserve original actions in the standard detail view.

**Acceptance.** Initializing twice, replacing rows, switching layouts repeatedly and destroying an instance must never duplicate UI, submit a value twice, lose a field or change another table. A failed enhancement leaves a usable table.

## 2. Make mobile reading and navigation predictable

- Offer title, subtitle, status badges, compact metadata and actions through header annotations or stable column keys. Respect localization and long, unbroken content. Exclude hidden values from generated summaries, titles and accessible names.
- Expose one titled filter or sort panel at a time, show active filters and sort direction, and offer a way to clear filters. Keep data operations under the page's control. Empty results must let the reader recover.
- Show only the selected record in detail, with its identity, top close control, previous and next within the current page, a separator and a full-width return button. Restore focus and position. Escape should respect a nested control that handled the event.
- Preserve the selected record across a refresh by key. If it disappears, return to the list. Offer original-table comparison on demand. Provide events for pages that coordinate navigation, without taking ownership of browser history by default.
- Maintain readable contrast, logical reading order, visible focus, generous touch targets, wrapping, right-to-left layout and reduced motion. Provide English and Spanish defaults with per-instance overrides for every generated label.

**Acceptance.** A keyboard or touch user can go from a filtered list to the next record and back without losing context. At 320 px the page fits, actions remain reachable and full values remain available in detail.

## 3. Ship styling with the component

- Support native, Bootstrap 3 and Bootstrap 5 styling without loading CSS or scripts at runtime. Pick the theme explicitly per table or in the initializer. Inherit typography, use compatible button and badge styles, and honor host color variables where available.
- Keep component CSS scoped. Handle a responsive scrolling wrapper without changing overflow for the whole page. Keep the table in its original form. Document the style tokens and a utility-class renderer recipe.
- Provide equivalent, navigable examples for both Bootstrap generations. Put the table first on phones. Include a working example of page-owned filtering, sorting, paging, empty results, original actions, refresh, long text and live option changes.

**Acceptance.** Compare native, 3.4 and 5.x at desktop and mobile widths. Check scrolling wrappers, labels, buttons, forms, menus and narrow containers. Verify actual result changes as well as appearance.

## 4. Make integration easy to reproduce

- Keep script-tag and module entry points, default and named exports and a repeatable dependency-free build. Document source and distribution files.
- Provide copyable minimal and advanced recipes, a single option reference, types for editor completion, and concise integration guidance for humans and coding agents. Include migration notes for changed behavior.
- Add diagnostics for layout, theme, column resolution, unsupported markup and missing configuration without dumping row contents. Document lifecycle hooks, the data boundary and the refresh contract.
- Check the examples locally with sample data. Cover duplicate mounting, two tables, both filter modes, pager ownership, action listeners, keys, localization, templates, resizing, keyboard navigation and teardown. Check both distribution formats.

**Acceptance.** A fresh integration can be completed from the README without editing generated files. All examples link back to the index. Document unsupported cases explicitly.

## Next milestones

1. Make the local regression matrix repeatable across browser engines, add distribution drift checks and measure initial render, refresh and teardown on large pages. Include manual screen reader, zoom and physical touch checks before claiming full accessibility.
2. Extend column configuration with detail groups and optional quick actions outside the row button. Design selection and bulk actions around the source form, including mixed selection and page changes.
3. Explore opt-in browser Back/Forward integration, deep links, swipe navigation with visible alternatives, and an explicit adapter interface for complex widgets. Require multiple-instance and nested-dialog checks before enabling them.
4. Evaluate multi-level headings, spanning cells, editable grids and very large lists separately. Keep the original table as the fallback until the mapping is unambiguous. Add a machine-readable options schema and versioned release guidance as the public API settles.
