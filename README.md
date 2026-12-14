# BetterMobileTable

Keep your existing desktop table and turn it into a list of records on narrow screens. Tap a row to read all its fields, use its actions, move to the next record or return to the same place in the list.

BetterMobileTable is plain JavaScript with **zero runtime dependencies**. Your page owns the data, filtering, sorting, paging and network requests.

**Compatibility**

- **Native** — Plain HTML with the included stylesheet.
- **Bootstrap 3** — The `bootstrap3` theme uses your existing Bootstrap 3 stylesheet.
- **Bootstrap 5** — The `bootstrap5` theme uses your existing Bootstrap 5 stylesheet.

**Keywords** · desktop table · responsive HTML table · mobile list · record detail · Bootstrap 3 · Bootstrap 5

## Documentation

- [Installation and quick start](#quick-start) — Copy the built assets and enhance an existing table with a script tag or ES module.
- [Theme configuration](#choosing-a-theme) — Select the native theme or match the Bootstrap version on your page.
- [Usage example](#example-with-filters-sorting-and-pagination) — Configure a Bootstrap table with column roles, live search, sorting links and a pager.
- [API reference](#integration-and-lifecycle) — Look up methods, events and [configuration options](#options).
- [Run the demos locally](#build-and-run-locally) — Try all three themes and switch between desktop and mobile layouts.

[Native example](examples/basic.html) · [Bootstrap 5](examples/bootstrap-5.html) · [Bootstrap 3](examples/bootstrap-3.html) · [Type definitions](src/better-mobile-table.d.ts) · [Roadmap](ROADMAP.md)

## Bootstrap 5 preview

The same table appears as a list on mobile. Tap a row to open its details and browse records with **Previous** and **Next**.

**Desktop table**

![Bootstrap 5 table on desktop with filters, row actions, and pagination](https://github.com/Eseperio/keep-that-table/releases/download/v1.0.0/bootstrap5-desktop.jpg)

| Mobile list | Mobile record detail |
| --- | --- |
| ![The same table displayed as a list on mobile](https://github.com/Eseperio/keep-that-table/releases/download/v1.0.0/bootstrap5-mobile-list.jpg) | ![Record details on mobile with Previous, Next, and Back to list](https://github.com/Eseperio/keep-that-table/releases/download/v1.0.0/bootstrap5-mobile-detail.jpg) |

## Quick start

1. Copy `better-mobile-table.css` and **one** JavaScript build from [dist/](dist/) or the [release ZIP](https://github.com/Eseperio/keep-that-table/releases/download/v1.0.0/better-mobile-table-1.0.0-dist.zip). The examples below use `/assets/` as the destination.
2. Include the stylesheet and viewport meta tag in the document head.
3. Add `data-mobile-table` to your table. Load the script and call `BetterMobileTable.init()` after the table is in the document.

### Script tag example

```html
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="/assets/better-mobile-table.css">

<table id="people" data-mobile-table>
  <thead>
    <tr>
      <th scope="col" data-mobile-title>Name</th>
      <th scope="col" data-mobile-subtitle>Team</th>
      <th scope="col" data-mobile-badge>Status</th>
    </tr>
  </thead>
  <tbody>
    <tr data-mobile-key="42"><td>Samira Khan</td><td>Platform</td><td>Active</td></tr>
    <tr data-mobile-key="57"><td>Alex Morgan</td><td>Operations</td><td>On leave</td></tr>
  </tbody>
</table>

<script src="/assets/better-mobile-table.iife.js"></script>
<script>
  const [view] = BetterMobileTable.init();
</script>
```

At **768 CSS pixels or less** the two rows become buttons. The title is optional. The first readable, visible cell is a useful default. The script tag build exposes `window.BetterMobileTable`.

### ES modules and editor support

Keep the same stylesheet. Replace the two scripts above with the following module.

```html
<script type="module">
  import BetterMobileTable from '/assets/better-mobile-table.esm.js';
  const [view] = BetterMobileTable.init();
</script>
```

The module also exports the named class `BetterMobileTable`. Keep `better-mobile-table.esm.d.ts` beside the module for editor completion. A bundler using a local copy of this package can import `better-mobile-table` and `better-mobile-table/style.css`. The repository is marked private in package.json and requires no registry installation.

## Choosing a theme

Load the page's CSS first, then `better-mobile-table.css`. Use a single Bootstrap version per page. The library never downloads styles, scripts, fonts or icons.

| Page | Table attribute | Generated controls |
| --- | --- | --- |
| Plain HTML | Omit the attribute or use `data-mobile-theme="native"` | Built-in buttons and badges |
| Bootstrap 5 | `data-mobile-theme="bootstrap5"` | Outline and primary buttons, badges and available CSS variables |
| Bootstrap 3 | `data-mobile-theme="bootstrap3"` | Default and primary buttons and labels |

Keep existing classes on the table, inputs, selects and status elements. Put `.table-responsive` or its breakpoint variant directly around the table. The mobile view appears **outside** that scrolling wrapper, within the surrounding form. Set shared typography, direction and CSS variables on a common ancestor. Bootstrap JavaScript and jQuery are unnecessary.

### Example with filters, sorting and pagination

Load Bootstrap 5 CSS and the library assets as described above. Mark up the table with stable column keys and identify its pager with `data-mobile-for`. For a page with several tables, give each table its own wrapper and pager.

```html
<section id="directory" data-mobile-scope>
  <div class="table-responsive">
    <table id="team" class="table" data-mobile-table data-mobile-theme="bootstrap5">
      <thead>
        <tr>
          <th scope="col" data-mobile-key="name" data-mobile-sort><a href="?sort=name">Name</a></th>
          <th scope="col" data-mobile-key="team">Team</th>
          <th scope="col" data-mobile-key="status">Status</th>
        </tr>
        <tr data-mobile-filter-row>
          <td><input class="form-control" type="search" name="name" aria-label="Name"></td>
          <td></td><td></td>
        </tr>
      </thead>
      <tbody>
        <tr data-mobile-key="42"><td>Samira Khan</td><td>Platform</td><td>Active</td></tr>
      </tbody>
    </table>
  </div>
  <nav data-mobile-pagination data-mobile-for="team" aria-label="Pages">
    <a href="?page=2">Next page</a>
  </nav>
</section>
```

```js
const directory = document.querySelector('#directory');
const table = directory.querySelector('table');
const search = table.querySelector('[name="name"]');
const [view] = BetterMobileTable.init({
  breakpointMode: 'container',
  showTableToggle: true,
  columns: { name: 'title', team: { role: 'subtitle', label: 'Department' }, status: 'badge' }
}, directory);

// This page filters its current rows. Replace this function with your own data logic.
function applySearch() {
  const query = search.value.trim().toLowerCase();
  for (const row of table.tBodies[0].rows) {
    row.hidden = !row.cells[0].textContent.toLowerCase().includes(query);
  }
  view.refreshRows();
}

search.addEventListener('input', applySearch);
table.addEventListener('bmt:clear', applySearch);
```

Use real URLs or bind page handlers to sort and page links. See [the demo controller](examples/bootstrap-demo.js) for complete local examples of these operations.

## Columns and rows

Use a single heading row with one heading per field. Assign roles directly on the heading, or pass `columns` keyed by `data-mobile-key` or the zero-based index for unkeyed headings. Explicit options override the corresponding annotation. The `hidden` attribute and `data-mobile-hidden` always take precedence.

| Heading attribute | Column role | Mobile behavior |
| --- | --- | --- |
| `data-mobile-title` | `title` | Primary text and accessible row name |
| `data-mobile-subtitle` | `subtitle` | Second line |
| `data-mobile-badge` | `badge` | Status beside the title. Preserves existing badge or label classes |
| `data-mobile-meta` | `meta` | Compact values below the subtitle in source order |
| `data-mobile-actions` | `actions` | Original action nodes in the default detail view |
| `data-mobile-hidden` | `hidden` | Omit the column from generated content |
| No role | | Show in detail and consider for the fallback title |

- Set `data-mobile-label` on a heading to override its mobile label. Give each heading a unique, language-independent key when columns can move.
- Use `data-mobile-key` or `data-key` on each **row** to retain the selected record across data replacement. Keep keys unique. Without a key, restoration depends on the same row node surviving.
- Use `hidden` on filtered rows and `data-mobile-ignore` on auxiliary rows. A row marked `data-mobile-empty` supplies the empty message and may span columns. A single cell containing `.empty` is also recognized.
- Mark a `tfoot`, its rows or specific footer cells with `data-mobile-footer`. Marked cells take precedence. Set `data-mobile-label` on the footer for its title or on a cell for its field label.
- Use `hidden` or `data-mobile-hidden` on individual data cells to omit them in mobile views. CSS visibility alone does not define the column mapping. Hidden data remains in the source and renderer context. Keep sensitive data out of the HTML entirely.

## Options

| Option | Default | Meaning |
| --- | --- | --- |
| `theme` | Table attribute or `'native'` | `'native'`, `'bootstrap3'` or `'bootstrap5'` |
| `mobileBreakpoint` | `768` | Inclusive maximum width in CSS pixels. Use `0` to disable the list |
| `breakpointMode` | `'viewport'` | `'container'` measures the parent outside a responsive wrapper, or the direct parent |
| `showTableToggle` | `false` | Allow switching to the original table on mobile |
| `detailNavigation` | `true` | Previous and next within the current page |
| `truncateListText` | `true` | Ellipsize built-in titles and subtitles. Detail shows full values |
| `listTitleFallbackColumn` | `0` | Preferred index if the designated title is missing or empty |
| `animation` | `true` | Short transitions when the user allows motion |
| `moveFilters` | `true` | Move original inputs. Use `false` for synchronized copies |
| `movePagination` | `false` | Copy link-only pagers. Use `true` to move them |
| `columns` | `{}` | Map each key to a role or an object with `role` and/or `label` |
| `language` | `'auto'` | Infer the UI language or set a language tag |
| `texts` | `{}` | Override individual UI strings |
| `itemRenderer` | `null` | Customize list content inside the row button |
| `detailRenderer` | `null` | Customize the fields between the detail header and navigation |

## Integration and lifecycle

| Call | Effect |
| --- | --- |
| `BetterMobileTable.init(options?, root?)` | Return an array for marked tables in a document, element or fragment, including a marked root table. Defaults to the document |
| `new BetterMobileTable(table, options?)` | Enhance one table with a parent element, even without the marker |
| `BetterMobileTable.getInstance(table)` | Return its instance or `null` |
| `view.setOptions(patch)` | Merge top-level options and refresh. Pass the complete new `columns` or `texts` map when changing it |
| `view.refreshRows()` | Reread rows, summary and pagination. Keep the active toolbar attached during live input |
| `view.refresh()` | Reread headings, controls, data, sort direction, locale and layout |
| `view.openDetail(index)` | Open a zero-based visible row on the current mobile page. Pass `{ focus: false }` as a second argument to preserve external focus |
| `view.closeDetail()` | Return to the list. Pass `{ restoreFocus: false }` to handle focus yourself |
| `view.diagnose()` | Inspect layout, theme, language, column mapping, row/filter/pager counts and warnings |
| `view.destroy()` | Return moved nodes, disconnect observers and listeners, remove the generated view and unregister the instance |

Repeated initialization returns the **same instance** without applying new options. Use `setOptions()` to reconfigure it. After replacing a table body or updating a pager, refresh the existing instance. Before replacing the **whole table or its wrapper**, call `destroy()`, replace the markup, then call `init(options, container)` on the new subtree. There is no polling or automatic DOM mutation tracking.

In container mode a `ResizeObserver` handles layout changes, including a hidden pane becoming visible. Use a parent whose width comes from the surrounding layout. When the measured width is zero the original table remains in place. Call `refresh()` after showing a pane if the browser lacks this observer.

### Events and data handling

Events bubble from the original table. `event.detail` contains `instance`, `key` and `index`. The latter two describe the active detail row and are `null` outside detail. A row without a key has a null key.

| Event | When it fires |
| --- | --- |
| `bmt:layout` | After a refresh or layout transition |
| `bmt:detail` | After showing a record, including restoration after refresh |
| `bmt:list` | After explicitly closing detail |
| `bmt:clear` | Once after clearing active, enabled filters. Reapply the page query here |
| `bmt:error` | When mobile rendering fails and the source is restored. Check `event.detail.instance.diagnose()` |

**Filters.** Mark a filter row before or after the headings with `data-mobile-filter-row`. Alternatively add `data-mobile-filter` to an individual field or its container. Use a blank value for an unfiltered select. Name each field with a label or `aria-label`. Keep references to controls before initialization. With the default move mode a listener bound directly to the control stays attached. A listener delegated only to the table misses events while a control is outside it. Use a stable parent or set `moveFilters: false`.

Copy mode forwards `input` and `change` to the original, syncs native field values, and excludes copies from form submission. File inputs always move. Dispatch an event after programmatic field changes or call `refresh()`. **Done** closes the panel. **Clear filters** empties active controls and emits a single `bmt:clear` event so the page can issue one query.

**Sorting and pagination.** Mark a heading containing a link with `data-mobile-sort`, or the link itself with `data-mobile-sort-link`. Set `aria-sort="ascending"` or `"descending"` on the active heading and call `refresh()` after changing the order. Mark the pager wrapper with `data-mobile-pagination`. Place it in the same `data-mobile-scope` as its table, or next to the table or responsive wrapper. Use `data-mobile-for="table-id"` to disambiguate shared parents. Ambiguous pagers stay in place. Regular clicks on copied links are relayed to the originals. Modified clicks retain the link destination. Pagers with form controls always move.

**Detail.** Only the selected record is shown. Close with the top button, Back to list or Escape. Previous and Next move between visible records without leaving the page. A close returns keyboard focus to the selected row. The library leaves browser history to the page. Default detail fields use the original links and controls, restoring them on close. Bind actions directly or delegate to the common wrapper. Put action buttons inside forms only with the intended `type`.

## Localization and styling

English and Spanish are built in. Automatic detection checks the nearest `lang`, the document and the browser. Regional tags such as `es-MX` use the base language. Other languages fall back to English for missing strings. Supply a language tag and `texts` for additional translations. Translate your own header text, placeholder text, links and data in the page.

```js
view.setOptions({ language: 'es', texts: { detailTitle: 'Ficha', next: 'Siguiente' } });
```

All translation keys are defined in [TextKey](src/better-mobile-table.d.ts). Use `dir="rtl"` on the table or common ancestor for right-to-left layouts. For a custom theme set CSS variables on a common ancestor of the table and mobile view.

```css
#directory {
  --bmt-accent: #105941;
  --bmt-on-accent: #fff;
  --bmt-radius: 8px;
  --bmt-spacing: 12px;
}
```

Other public variables include `--bmt-bg`, `--bmt-text-color`, `--bmt-muted-color`, `--bmt-border-color`, `--bmt-font-size`, `--bmt-label-font-size`, `--bmt-item-padding` and `--bmt-chevron-color`. Bootstrap buttons also use the page's button styles.

## Templates and renderers

For a declarative list, put `data-mobile-item-template="#person-item"` on the table and add a template outside it.

```html
<template id="person-item">
  <span>
    <strong>{{title}}</strong>
    <small>{{subtitle}}</small>
    <span>{{cellsByKey.status.text}}</span>
  </span>
</template>
```

Placeholders work in **text nodes**. Use `{{title}}`, `{{subtitle}}`, `{{cells.0.label}}`, `{{cells.0.text}}` or the corresponding `cellsByKey` form. Hidden and missing cells produce an empty string. An explicit `.html` placeholder copies trusted cell markup. Keep markup static and safe.

For custom layouts use a renderer. This example uses utility classes that can come from your own CSS or a utility stylesheet. Include your renderer files in any class scanning used by that stylesheet.

```js
view.setOptions({
  itemRenderer({ title, cellsByKey }) {
    const content = document.createElement('span');
    content.className = 'flex flex-col gap-1';
    const name = document.createElement('strong');
    name.textContent = title;
    content.append(name);
    const team = cellsByKey.team;
    if (team && !team.hidden) content.append(document.createTextNode(team.text));
    return content;
  }
});
```

Both renderers receive `table`, `row`, `rowIndex`, `originalRow`, `title`, `subtitle`, `cells`, `cellsByKey` and the legacy `cellsByLabel` map. Prefer stable keys to translated labels. Return a new element, a trusted HTML string or `null` to fall back. Use `textContent` for untrusted text. Renderer strings are parsed as HTML.

The list renderer takes precedence over a template. The row itself is a button, so nested interactive content falls back to the default list item. A custom detail renderer owns its actions and must respect `cell.hidden`. The built-in header, close button and navigation remain available.

## Integration checklist for developers and coding agents

1. Inspect the existing table, form, column roles, responsive wrapper and pager. Start with the marker and a meaningful title. Use one script build and one initialization point.
2. Select the theme explicitly. Add stable keys, map only the necessary fields and use existing actions. Keep the data logic in the page.
3. Bind filter and clear handlers, refresh after updates and destroy before replacing the component. Use `diagnose()` in mobile mode to catch missing keys or ambiguous pagers. Counts reflect the mounted mobile model and are zero in desktop mode.
4. Check 320 px, the breakpoint on both sides, a narrow container, desktop, two instances, empty results and long labels. Check keyboard focus, form submission and return from detail. Verify the source is usable after teardown.

**Limits and migration.** Target modern browsers with ES2022 DOM support. Bootstrap compatibility concerns its CSS. Use a rectangular table with a single heading row. Multiple heading rows, mismatched widths and body or header spans fall back to the original table. Mark filter and auxiliary rows explicitly. Test complex widgets, editable grids and form validation separately. The library renders the rows already in the document and has no virtualization.

When upgrading, move attribute interpolation and arbitrary template paths into renderers. Replace repeated construction with `setOptions()`, add a `bmt:clear` handler and use `diagnose()` instead of depending on internal model fields. The mobile DOM is built only at narrow widths. A refresh can now retain detail by row key.

## Build and run locally

Use a current Node.js LTS installation with npm. All scripts use Node built-ins. Run the following commands from the repository root.

```sh
npm run build
npm run check
npm run demo
```

Open [the examples](http://127.0.0.1:8000/examples/) and choose **Mobile preview** on desktop or resize the window. To change the port, run `npm run demo -- 8080`. The native demo works offline. The themed demos load Bootstrap 3.4.1 or 5.3.8 CSS from a CDN and need an internet connection.

Edit [src/](src/) and rebuild before committing. The build copies the ES module, stylesheet and type declarations and creates the browser script in [dist/](dist/). Commit the generated files together with their sources. Run `npm run check` in a fresh checkout to check syntax and detect missing or outdated files without rewriting them.

## License

BetterMobileTable is available under the [MIT License](LICENSE).
