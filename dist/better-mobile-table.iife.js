(function (global) {
'use strict';
const DEFAULT_OPTIONS = {
  theme: 'native',
  language: 'auto',
  texts: {},
  mobileBreakpoint: 768,
  breakpointMode: 'viewport',
  showTableToggle: false,
  detailNavigation: true,
  truncateListText: true,
  listTitleFallbackColumn: 0,
  animation: true,
  moveFilters: true,
  movePagination: false,
  columns: {},
  itemRenderer: null,
  detailRenderer: null,
};

const TEXTS = {
  en: {
    filterButton: 'Filter', filterTitle: 'Filter by', filterFallbackLabel: 'Filter',
    sortButton: 'Sort by', sortTitle: 'Sort by', ascending: 'Ascending', descending: 'Descending',
    clearFilters: 'Clear filters', backButton: 'Back to list', closeButton: 'Close',
    detailTitle: 'Record details', detailAriaLabelPrefix: 'View details for', detailRowFallback: 'Row',
    previous: 'Previous', next: 'Next', showTable: 'Table view', showList: 'List view',
    summaryTitle: 'Summary', column: 'Column', empty: 'No results', done: 'Done', rows: 'Rows on page',
  },
  es: {
    filterButton: 'Filtrar', filterTitle: 'Filtrar por', filterFallbackLabel: 'Filtro',
    sortButton: 'Ordenar por', sortTitle: 'Ordenar por', ascending: 'Ascendente', descending: 'Descendente',
    clearFilters: 'Limpiar filtros', backButton: 'Volver al listado', closeButton: 'Cerrar',
    detailTitle: 'Detalle del registro', detailAriaLabelPrefix: 'Ver detalle de', detailRowFallback: 'Fila',
    previous: 'Anterior', next: 'Siguiente', showTable: 'Ver tabla', showList: 'Ver lista',
    summaryTitle: 'Resumen', column: 'Columna', empty: 'Sin resultados', done: 'Listo', rows: 'Filas en la página',
  },
};

const THEMES = {
  native: { button: '', primary: '', badge: '' },
  bootstrap3: { button: 'btn btn-default', primary: 'btn btn-primary', badge: 'label label-default' },
  bootstrap5: { button: 'btn btn-outline-secondary', primary: 'btn btn-primary', badge: 'badge bg-secondary' },
};

const instances = new WeakMap();
let nextId = 0;
function uid() {
  let id;
  do { id = `bmt-${++nextId}`; } while (document.getElementById(id));
  return id;
}
const textOf = node => (node?.textContent || '').replace(/\s+/g, ' ').trim();

function element(tag, classes, text) {
  const node = document.createElement(tag);
  if (classes) node.className = classes.trim();
  if (text != null) node.textContent = text;
  return node;
}

function resolveOptions(table, settings, warnings) {
  const options = { ...DEFAULT_OPTIONS, theme: table.dataset.mobileTheme || 'native', ...settings };
  for (const key of Object.keys(settings)) {
    if (!Object.hasOwn(DEFAULT_OPTIONS, key)) warnings.push(`Unknown option: ${key}`);
  }
  if (!Object.hasOwn(THEMES, options.theme)) {
    warnings.push('Unknown theme. Using native.');
    options.theme = 'native';
  }
  if (!Number.isFinite(options.mobileBreakpoint) || options.mobileBreakpoint < 0) {
    warnings.push('Invalid mobileBreakpoint. Using 768.');
    options.mobileBreakpoint = DEFAULT_OPTIONS.mobileBreakpoint;
  }
  if (!['container', 'viewport'].includes(options.breakpointMode)) {
    warnings.push('Unknown breakpointMode. Using viewport.');
    options.breakpointMode = DEFAULT_OPTIONS.breakpointMode;
  }
  const lang = options.language === 'auto'
    ? table.closest('[lang]')?.lang || document.documentElement.lang || navigator.language
    : options.language;
  const code = String(lang).trim().toLowerCase().split(/[-_]/)[0];
  const custom = Object.keys(options.texts || {}).length > 0;
  const language = Object.hasOwn(TEXTS, code) || (custom && /^[a-z]{2,3}$/.test(code)) ? code : 'en';
  options.texts = { ...(TEXTS[language] || TEXTS.en), ...options.texts };
  return { options, language };
}

// Use real nodes for controls and actions. A marker also tells us if the host
// replaced the source while the mobile view was open.
function move(node, target, cleanup) {
  const marker = document.createComment('bmt');
  node.replaceWith(marker);
  target.append(node);
  cleanup.push(() => {
    if (node.parentNode === target) marker.replaceWith(node);
    else marker.remove();
  });
}

function restore(cleanup) {
  while (cleanup.length) cleanup.pop()();
}

function hideSource(node, className, cleanup) {
  const hadClass = node.hasAttribute('class');
  node.classList.add(className);
  cleanup.push(() => {
    node.classList.remove(className);
    if (!hadClass && !node.className) node.removeAttribute('class');
  });
}

function withoutIds(node) {
  node.removeAttribute('id');
  node.querySelectorAll('[id]').forEach(child => child.removeAttribute('id'));
  return node;
}

function asElement(result) {
  if (result instanceof HTMLElement) return result;
  if (typeof result !== 'string') return null;
  const wrapper = element('div');
  wrapper.innerHTML = result; // Trusted renderer output only.
  return wrapper.childNodes.length === 1 && wrapper.firstElementChild
    ? wrapper.firstElementChild : wrapper;
}

// Templates substitute text nodes only. Values cannot create attributes or tags.
// An explicit .html token imports markup from an already trusted table cell.
function renderTemplate(template, context) {
  const fragment = template.content.cloneNode(true);
  const walker = document.createTreeWalker(fragment, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    const parts = node.data.split(/(\{\{[^{}]+\}\})/);
    if (parts.length === 1) continue;
    const values = parts.map((part, i) => {
      if (i % 2 === 0) return part;
      const path = part.slice(2, -2).trim();
      if (path === 'title' || path === 'subtitle') return context[path];
      const match = /^(cells|cellsByKey)\.([\w-]+)\.(text|label|html)$/.exec(path);
      if (!match) return '';
      const cell = match[1] === 'cells' ? context.cells[Number(match[2])] : context.cellsByKey[match[2]];
      if (!cell || cell.hidden) return '';
      if (match[3] !== 'html') return cell[match[3]];
      const html = element('span');
      html.innerHTML = cell.html;
      return withoutIds(html);
    });
    node.replaceWith(...values);
  }
  const container = element('span', 'bmt-template');
  container.append(fragment);
  return withoutIds(container);
}

const ROLES = ['title', 'subtitle', 'badge', 'meta', 'actions', 'hidden'];
class TableMarkupError extends Error {}

function readHeaders(table, options, warnings) {
  const headings = Array.from(table.tHead?.rows || []).filter(row =>
    !row.matches('[data-mobile-filter-row], [data-mobile-ignore], [hidden]'));
  if (headings.length > 1) throw new TableMarkupError('Multiple header rows. Mark filters or auxiliary rows separately.');
  const headers = Array.from(headings[0]?.cells || [], (cell, index) => {
    if (cell.colSpan !== 1 || cell.rowSpan !== 1) throw new TableMarkupError('Unsupported header span.');
    const key = cell.dataset.mobileKey || String(index);
    const setting = options.columns && Object.hasOwn(options.columns, key) ? options.columns[key] : undefined;
    const configured = typeof setting === 'string' ? setting : setting?.role;
    if (configured && !ROLES.includes(configured)) warnings.push(`Unknown role for column ${index}.`);
    const role = ROLES.includes(configured) ? configured
      : ROLES.find(name => cell.hasAttribute(`data-mobile-${name}`));
    const isHidden = cell.hidden || cell.hasAttribute('data-mobile-hidden') || role === 'hidden';
    return {
      index, key, role, element: cell, isHidden,
      isTitle: role === 'title', isSubtitle: role === 'subtitle',
      label: setting?.label || cell.dataset.mobileLabel || textOf(cell) || `${options.texts.column} ${index + 1}`,
    };
  });
  const keys = new Set(headers.map(header => header.key));
  if (keys.size < headers.length) warnings.push('Duplicate column keys.');
  for (const key of Object.keys(options.columns || {})) {
    if (!keys.has(key)) warnings.push(`Missing column: ${key}`);
  }
  return headers;
}

function readRows(table, headers, options, warnings) {
  const rows = [];
  const keys = new Set();
  let empty = options.texts.empty;
  for (const body of table.tBodies) {
    for (const row of body.rows) {
      if (row.matches('[hidden], [data-mobile-ignore], [data-mobile-filter-row]')) continue;
      const first = row.cells[0];
      if (row.hasAttribute('data-mobile-empty') ||
          (row.cells.length === 1 && first.querySelector('.empty, [data-mobile-empty]'))) {
        empty = textOf(row) || empty;
        continue;
      }
      if (!first) continue;
      if (headers.length && row.cells.length !== headers.length) {
        throw new TableMarkupError('Row width differs from the headings. Mark auxiliary rows with data-mobile-ignore.');
      }
      const cells = Array.from(row.cells, (cell, index) => {
        if (cell.colSpan !== 1 || cell.rowSpan !== 1) throw new TableMarkupError('Unsupported body span.');
        const header = headers[index] || {
          index, key: String(index), label: `${options.texts.column} ${index + 1}`,
          isHidden: false, isTitle: false, isSubtitle: false, element: null,
        };
        return {
          index, header, label: header.label, key: header.key, role: header.role,
          text: textOf(cell), html: cell.innerHTML, element: cell,
          hidden: cell.hidden || cell.hasAttribute('data-mobile-hidden') || header.isHidden,
        };
      });
      const visible = cells.filter(cell => !cell.hidden);
      const candidates = visible.filter(cell => cell.role !== 'actions' && cell.text &&
        !cell.element.querySelector('input[type="checkbox"], input[type="radio"]'));
      const titleCell = candidates.find(cell => cell.role === 'title')
        || candidates.find(cell => cell.index === options.listTitleFallbackColumn)
        || candidates[0];
      if (!titleCell && !visible.some(cell => cell.role !== 'actions')) {
        throw new TableMarkupError('No readable column in a data row.');
      }
      const subtitleCell = visible.find(cell => cell.role === 'subtitle' && cell !== titleCell);
      const key = row.dataset.mobileKey || row.dataset.key || null;
      if (key && keys.has(key)) warnings.push('Duplicate row keys. Use unique keys to restore detail.');
      if (key) keys.add(key);
      rows.push({ index: rows.length, key, originalRow: row, cells, titleCell, subtitleCell,
        title: titleCell?.text || `${options.texts.detailRowFallback} ${rows.length + 1}` });
    }
  }
  return { rows, empty };
}

function readFooter(table, headers, texts) {
  const foot = table.tFoot;
  if (!foot) return [];
  const fields = [];
  const marked = foot.querySelector('td[data-mobile-footer], th[data-mobile-footer]');
  for (const row of foot.rows) {
    if (row.matches('[hidden], [data-mobile-filter-row], [data-mobile-ignore]')) continue;
    if (!marked && !row.hasAttribute('data-mobile-footer') && !foot.hasAttribute('data-mobile-footer')) continue;
    let column = 0;
    for (const cell of row.cells) {
      const header = headers[column];
      column += cell.colSpan;
      if (marked && !cell.hasAttribute('data-mobile-footer')) continue;
      if (header?.isHidden || cell.hidden || cell.hasAttribute('data-mobile-hidden')) continue;
      fields.push({
        label: cell.dataset.mobileLabel || header?.label || `${texts.column} ${cell.cellIndex + 1}`,
        element: cell,
      });
    }
  }
  return fields;
}

function readControls(table, headers, texts) {
  const local = selector => Array.from(table.querySelectorAll(selector)).filter(node => {
    const hidden = node.closest('[data-mobile-ignore], [data-mobile-hidden], [hidden]');
    return node.closest('table') === table && !table.contains(hidden) &&
      !headers[node.closest('td,th')?.cellIndex]?.isHidden;
  });
  const filters = local('input, select, textarea')
    .filter(node => node.closest('[data-mobile-filter-row], [data-mobile-filter]') &&
      !node.matches('[type="hidden"], [hidden], [type="submit"], [type="reset"], [type="button"]'))
    .map(control => ({
      control,
      label: control.dataset.mobileLabel || control.getAttribute('aria-label')
        || headers[control.closest('td,th')?.cellIndex]?.label || control.name || texts.filterFallbackLabel,
    }));
  const sortLinks = local('a[data-mobile-sort-link], th[data-mobile-sort] a[href]');
  return { filters, sortLinks };
}

function readPagination(table, wrapper, warnings) {
  const ownerScope = table.closest('[data-mobile-scope]');
  const scope = ownerScope || wrapper?.parentElement || table.parentElement;
  const inScope = node => !node.closest('.bmt-root') && node.closest('[data-mobile-scope]') === ownerScope;
  const local = Array.from(scope.querySelectorAll('[data-mobile-pagination]'))
    .filter(node => inScope(node) && !node.closest('table'));
  if (!local.length) return [];
  const tables = Array.from(scope.querySelectorAll('table')).filter(inScope);
  return local.filter(node => {
    const owner = node.dataset.mobileFor;
    if (owner) return owner === table.id;
    if (wrapper?.contains(node) && wrapper.querySelectorAll('table').length === 1) return true;
    if (tables.length === 1) return true;
    warnings.push('Ambiguous pagination. Add data-mobile-for with the table ID.');
    return false;
  });
}

function contextFor(table, row) {
  const cellsByLabel = Object.create(null);
  const cellsByKey = Object.create(null);
  for (const cell of row.cells) {
    const key = cell.label.toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '');
    if (key) cellsByLabel[key] = { text: cell.text, html: cell.html };
    cellsByKey[cell.key] = cell;
  }
  return {
    table, row, rowIndex: row.index, originalRow: row.originalRow,
    title: row.title, subtitle: row.subtitleCell?.text || '',
    cells: row.cells, cellsByKey, cellsByLabel,
  };
}

function relayLink(source, copy) {
  copy.removeAttribute('onclick');
  copy.addEventListener('click', event => {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    event.stopPropagation();
    source.click();
  });
}

function copyValues(source, destination) {
  if (source instanceof HTMLSelectElement) {
    Array.from(source.options).forEach((option, i) => {
      destination.options[i].selected = option.selected;
    });
  } else if (source.type === 'checkbox' || source.type === 'radio') {
    destination.checked = source.checked;
  } else if (destination.value !== source.value) {
    destination.value = source.value;
  }
}

function activeFilter(control) {
  if (control.disabled) return false;
  if (control.type === 'checkbox' || control.type === 'radio') return control.checked;
  if (control instanceof HTMLSelectElement && control.multiple) {
    return Array.from(control.selectedOptions).some(option => option.value);
  }
  return Boolean(control.value);
}

function bindFilter(control, field, moveOriginal, update, cleanups) {
  const input = moveOriginal || control.type === 'file' ? control : control.cloneNode(true);
  if (input === control) {
    move(control, field, cleanups);
  } else {
    withoutIds(input);
    input.removeAttribute('name');
    // Keep copies out of form validation and serialization, even inside a form.
    input.setAttribute('form', uid());
    input.removeAttribute('oninput');
    input.removeAttribute('onchange');
    input.removeAttribute('required');
    field.append(input);
    copyValues(control, input);
  }
  const id = input.id || uid();
  if (!input.id) {
    input.id = id;
    cleanups.push(() => input.removeAttribute('id'));
  }
  for (const type of ['input', 'change']) {
    const sync = () => {
      if (input !== control) copyValues(control, input);
      update();
    };
    control.addEventListener(type, sync);
    cleanups.push(() => control.removeEventListener(type, sync));
    if (input !== control) {
      input.addEventListener(type, event => {
        event.stopPropagation();
        copyValues(input, control);
        control.dispatchEvent(new Event(type, { bubbles: true }));
      });
    }
  }
  return input;
}

function scrollPositions(element) {
  const parents = [];
  for (let node = element.parentElement; node; node = node.parentElement) {
    if (node.scrollHeight > node.clientHeight || node === document.scrollingElement) {
      parents.push([node, node.scrollTop, node.scrollLeft]);
    }
  }
  return () => {
    for (const [node, top, left] of parents) {
      node.scrollTo({ top, left, behavior: 'instant' });
    }
  };
}

class BetterMobileTable {
  static init(options = {}, root = document) {
    const selector = 'table[data-mobile-table]';
    const tables = root.matches?.(selector) ? [root] : Array.from(root.querySelectorAll(selector));
    return tables.map(table => new BetterMobileTable(table, options));
  }

  static getInstance(table) {
    return instances.get(table) || null;
  }

  constructor(table, options = {}) {
    if (!(table instanceof HTMLTableElement) || !table.parentElement) {
      throw new TypeError('BetterMobileTable requires an HTML table with a parent element.');
    }
    if (instances.has(table)) return instances.get(table);
    this.table = table;
    this._settings = {};
    this._cleanup = [];
    this._resultCleanup = [];
    this._detailCleanup = [];
    this._activeRow = null;
    this.isMobile = false;
    this.model = null;
    const parent = table.parentElement;
    this.wrapper = parent.parentElement && parent.tagName !== 'FORM'
      && Array.from(parent.classList).some(name => /^table-responsive(-sm|-md|-lg|-xl|-xxl)?$/.test(name))
      ? parent : null;
    const anchor = this.wrapper || table;
    this.container = anchor.parentElement || parent;
    this.root = element('div', 'bmt-root');
    this.root.hidden = true;
    anchor.after(this.root);
    this._resize = () => this._syncLayout();
    instances.set(table, this);
    window.addEventListener('resize', this._resize, { passive: true });
    this.setOptions(options);
  }

  setOptions(settings) {
    if (this._destroyed) return;
    this._settings = { ...this._settings, ...settings };
    this._observer?.disconnect();
    if (this._settings.breakpointMode === 'container' && typeof ResizeObserver !== 'undefined') {
      this._observer = new ResizeObserver(this._resize);
      this._observer.observe(this.container);
    }
    this.refresh();
  }

  refresh() {
    if (this._destroyed) return;
    this._configWarnings = [];
    const { options, language } = resolveOptions(this.table, this._settings, this._configWarnings);
    this.options = options;
    this.language = language;
    this._theme = THEMES[options.theme];
    this._syncLayout(true);
  }

  // Keep the search field attached during live input, including IME composition.
  // Changes to headings, controls or sort direction need a full refresh.
  refreshRows() {
    if (!this.isMobile || this._activeRow || !this.toolbar.contains(document.activeElement)) {
      this.refresh();
      return;
    }
    try {
      restore(this._resultCleanup);
      this.list.replaceChildren();
      while (this.list.nextElementSibling) this.list.nextElementSibling.remove();
      this._warnings = [...this._headerWarnings];
      this._renderResults();
    } catch (error) {
      this._fallback(error);
    }
    this._emit('layout');
  }

  _syncLayout(force = false) {
    if (this._destroyed) return;
    const width = this.options.breakpointMode === 'container' ? this.container.clientWidth : window.innerWidth;
    const narrow = width > 0 && width <= this.options.mobileBreakpoint;
    if (!force && narrow === this._narrow) return;
    this._narrow = narrow;
    const row = this._activeRow;
    const focused = document.activeElement;
    const focusedInside = this.root.contains(focused);
    const panel = this._panels?.find(entry => !entry.panel.hidden)?.key;
    const filter = this._filters?.find(entry => entry.input === focused)?.control
      || (this.table.contains(focused) ? focused : null);
    const selection = filter && focused.selectionStart != null ? [focused.selectionStart, focused.selectionEnd] : null;
    const restoreField = input => {
      input.focus({ preventScroll: true });
      if (selection) input.setSelectionRange(...selection);
    };
    const focusedRow = this.model?.rows.find(item => item.button === focused);
    this._unmount();
    this._warnings = [...this._configWarnings];
    if (!narrow || !this.options.showTableToggle) this._compare = false;
    if (narrow) {
      try {
        this._mount();
        if (this.isMobile) {
          const field = this._filters.find(entry => entry.control === filter);
          this._showPanel(field || panel === 'filter' ? 'filter' : null);
          const current = this._findRow(row);
          if (current) this.openDetail(current.index, { focus: focusedInside });
          else if (field) restoreField(field.input);
          else if (focusedInside) {
            const target = this._findRow(focusedRow)?.button
              || (panel === 'sort' && this.toolbar.querySelector('.bmt-sort-button'))
              || this.list.querySelector('button') || this.list;
            target.focus({ preventScroll: true });
          }
        }
      } catch (error) {
        this._fallback(error);
      }
    }
    if (!this.isMobile && focusedInside && filter && this.table.contains(filter)) restoreField(filter);
    if (!this._activeRow) this._restoreScroll = null;
    this._emit('layout');
  }

  _findRow(previous) {
    if (!previous) return null;
    const rows = this.model.rows;
    if (previous.key) {
      const matches = rows.filter(row => row.key === previous.key);
      if (matches.length === 1) return matches[0];
      return matches.find(row => row.originalRow === previous.originalRow);
    }
    return rows.find(row => row.originalRow === previous.originalRow);
  }

  _mount() {
    const { options, table, root } = this;
    if (table.hidden) return;
    const anchor = this.wrapper || table;
    if (this._compare) anchor.before(root);
    else anchor.after(root);
    root.dataset.bmtTheme = options.theme;
    root.lang = this.language;
    if (table.dir) root.dir = table.dir;
    else root.removeAttribute('dir');
    root.classList.toggle('bmt-animated', Boolean(options.animation));
    if (options.showTableToggle) {
      const toggle = this._button('bmt-view-toggle', this._compare ? options.texts.showList : options.texts.showTable);
      toggle.addEventListener('click', () => {
        this._compare = !this._compare;
        this.refresh();
        this.root.querySelector('.bmt-view-toggle')?.focus({ preventScroll: true });
      });
      if (this._compare) {
        root.append(toggle);
        root.hidden = false;
        return;
      }
      this._toggle = toggle;
    }
    const headers = readHeaders(table, options, this._warnings);
    this._headerWarnings = [...this._warnings];
    this.model = {
      headers, tableElement: table,
      ...readControls(table, headers, options.texts),
    };
    this.listPanel = element('div', 'bmt-list-panel');
    this.list = element('div', 'bmt-list');
    this.list.tabIndex = -1;
    this.toolbar = element('div', 'bmt-toolbar');
    this.detailPanel = element('section', 'bmt-detail');
    this.detailPanel.hidden = true;
    this.listPanel.append(this.toolbar, this.list);
    root.append(this.listPanel, this.detailPanel);
    this._renderResults();
    this._renderToolbar();
    hideSource(table, 'bmt-table-hidden', this._cleanup);
    if (this.wrapper && Array.from(this.wrapper.children).every(child =>
      child === table || child.matches('.bmt-source-hidden, [hidden]'))) {
      hideSource(this.wrapper, 'bmt-source-hidden', this._cleanup);
    }
    this.isMobile = true;
    root.hidden = false;
  }

  _renderResults() {
    const { table, options, model } = this;
    Object.assign(model, readRows(table, model.headers, options, this._warnings));
    model.footer = readFooter(table, model.headers, options.texts);
    model.pagination = readPagination(table, this.wrapper, this._warnings);
    this._renderList();
    this._renderFooter();
    this._renderPagination();
    this._updateFilters?.();
  }

  _unmount() {
    restore(this._detailCleanup);
    restore(this._resultCleanup);
    restore(this._cleanup);
    this.root.hidden = true;
    this.root.replaceChildren();
    this._filters = [];
    this._updateFilters = null;
    this._panels = [];
    this._toggle = null;
    this._activeRow = null;
    this.listPanel = this.list = this.toolbar = this.detailPanel = null;
    this.model = null;
    this.isMobile = false;
  }

  _fallback(error) {
    this._unmount();
    this._compare = false;
    this._warnings.push(error instanceof TableMarkupError ? error.message : 'Unable to render mobile view. Check templates and renderers.');
    this._emit('error');
  }

  destroy() {
    if (this._destroyed) return;
    this._destroyed = true;
    this._restoreScroll = null;
    window.removeEventListener('resize', this._resize);
    this._observer?.disconnect();
    this._unmount();
    this.root.remove();
    instances.delete(this.table);
  }

  diagnose() {
    return {
      layout: this._destroyed ? 'destroyed' : this._activeRow ? 'detail' : this.isMobile ? 'list' : 'table',
      theme: this.options.theme, language: this.language,
      columns: this.model?.headers.map(({ key, role, isHidden }) => ({ key, role, hidden: isHidden })) || [],
      rows: this.model?.rows.length || 0,
      filters: this.model?.filters.length || 0,
      pagers: this.model?.pagination.length || 0,
      warnings: [...new Set(this._warnings)],
    };
  }

  _emit(name) {
    this.table.dispatchEvent(new CustomEvent('bmt:' + name, {
      bubbles: true,
      detail: { instance: this, key: this._activeRow?.key ?? null, index: this._activeRow?.index ?? null },
    }));
  }

  _button(className, label, primary = false) {
    const button = element('button', `${className} ${primary ? this._theme.primary : this._theme.button}`, label);
    button.type = 'button';
    return button;
  }

  _header(panel, className, titleText, close) {
    const header = element('div', 'bmt-' + className + '-header');
    const title = element('h3', 'bmt-' + className + '-title', titleText);
    title.id = uid();
    panel.setAttribute('aria-labelledby', title.id);
    const button = this._button('bmt-close-button', '×');
    button.setAttribute('aria-label', this.options.texts.closeButton);
    button.addEventListener('click', close);
    panel.onkeydown = event => {
      if (event.key === 'Escape' && !event.defaultPrevented && !event.isComposing) {
        event.preventDefault();
        event.stopPropagation();
        close();
      }
    };
    header.append(title, button);
    panel.append(header);
    return button;
  }

  _createPanel(key, buttonText, title, className) {
    const button = this._button(`bmt-${key}-button`, buttonText);
    const panel = element('section', className);
    panel.id = uid();
    panel.hidden = true;
    button.setAttribute('aria-controls', panel.id);
    button.setAttribute('aria-expanded', 'false');
    const closeButton = this._header(panel, 'panel', title, () => {
      this._showPanel(null);
      button.focus();
    });
    button.addEventListener('click', () => {
      this._showPanel(key);
      (panel.querySelector('input:enabled, select:enabled, textarea:enabled, a[href]') || closeButton).focus();
    });
    this._panels.push({ key, button, panel });
    this.toolbar.append(button);
    return { button, panel };
  }

  _showPanel(key) {
    for (const entry of this._panels) {
      const open = entry.key === key;
      entry.panel.hidden = !open;
      entry.button.hidden = open;
      entry.button.setAttribute('aria-expanded', String(open));
    }
  }

  _renderToolbar() {
    const { texts } = this.options;
    if (this.model.filters.length) this._renderFilters();
    if (this.model.sortLinks.length) {
      const { panel, button } = this._createPanel('sort', texts.sortButton, texts.sortTitle, 'bmt-sort-menu');
      for (const link of this.model.sortLinks) {
        const copy = withoutIds(link.cloneNode(true));
        copy.classList.add('bmt-sort-link');
        const direction = link.closest('[aria-sort]')?.getAttribute('aria-sort');
        if (direction === 'ascending' || direction === 'descending') {
          const label = textOf(link);
          copy.append(element('span', 'bmt-sort-direction', texts[direction]));
          button.textContent = `${texts.sortButton} · ${label} ${direction === 'ascending' ? '↑' : '↓'}`;
          button.setAttribute('aria-label', `${texts.sortButton} · ${label} · ${texts[direction]}`);
        }
        relayLink(link, copy);
        panel.append(copy);
      }
    }
    if (this._toggle) this.toolbar.append(this._toggle);
    for (const { panel } of this._panels) this.toolbar.append(panel);
    this.toolbar.hidden = !this.toolbar.childElementCount;
  }

  _renderFilters() {
    const { moveFilters, texts } = this.options;
    const { button, panel } = this._createPanel('filter', texts.filterButton, texts.filterTitle, 'bmt-filter-panel');
    const fields = element('div', 'bmt-filter-form');
    const clear = this._button('bmt-clear-button', texts.clearFilters);
    const count = element('span', 'bmt-result-count');
    count.setAttribute('role', 'status');
    const update = () => {
      if (this._updateFilters !== update) return;
      const active = this._filters.filter(({ control }) => activeFilter(control));
      button.textContent = texts.filterButton + (active.length ? ` (${active.length})` : '');
      const message = `${texts.rows} · ${this.model.rows.length}`;
      if (count.textContent !== message) count.textContent = message;
      clear.disabled = !active.length;
      for (const { control, input } of this._filters) {
        if (input !== control) copyValues(control, input);
      }
    };
    this._updateFilters = update;
    const forms = new Set();
    for (const { control, label } of this.model.filters) {
      const field = element('div', 'bmt-field');
      const caption = element('label', 'bmt-field-label', label);
      field.append(caption);
      fields.append(field);
      if (control.form) forms.add(control.form);
      const input = bindFilter(control, field, moveFilters, update, this._cleanup);
      caption.htmlFor = input.id;
      this._filters.push({ input, control });
    }
    for (const form of forms) {
      const reset = () => queueMicrotask(update);
      form.addEventListener('reset', reset);
      this._cleanup.push(() => form.removeEventListener('reset', reset));
    }
    clear.addEventListener('click', () => {
      const changed = this._filters.filter(({ control }) => activeFilter(control));
      for (const { control } of changed) {
        if (control.type === 'checkbox' || control.type === 'radio') control.checked = false;
        else if (control instanceof HTMLSelectElement && control.multiple) control.selectedIndex = -1;
        else control.value = '';
      }
      update();
      if (changed.length) this._emit('clear');
      this.toolbar?.querySelector('.bmt-filter-panel .bmt-close-button')?.focus();
    });
    const actions = element('div', 'bmt-filter-actions');
    const done = this._button('bmt-done-button', texts.done, true);
    done.addEventListener('click', () => {
      this._showPanel(null);
      button.focus();
    });
    actions.append(clear, done);
    panel.append(fields, count, actions);
    update();
  }

  _renderList() {
    const { texts, itemRenderer } = this.options;
    const selector = this.table.dataset.mobileItemTemplate;
    const template = selector && document.querySelector(selector);
    if (selector && !template?.content) this._warnings.push('List template not found.');
    if (!this.model.rows.length) {
      const message = element('p', 'bmt-empty', this.model.empty);
      message.setAttribute('role', 'status');
      this.list.append(message);
      return;
    }
    for (const row of this.model.rows) {
      const context = itemRenderer || template?.content
        ? contextFor(this.table, row)
        : { row, cells: row.cells, title: row.title, subtitle: row.subtitleCell?.text || '' };
      let item = asElement(itemRenderer?.(context));
      if (!item && template?.content) item = renderTemplate(template, context);
      const interactive = 'a[href], button, input, select, textarea, [contenteditable], [tabindex]';
      if (item && (item.matches(interactive) || item.querySelector(interactive))) {
        this._warnings.push('Interactive list content skipped. Place actions in detail.');
        item = null;
      }
      const button = element('button', 'bmt-list-item');
      button.type = 'button';
      const content = item || this._defaultItem(context);
      const chevron = element('span', 'bmt-chevron', '›');
      chevron.setAttribute('aria-hidden', 'true');
      button.append(content, chevron);
      button.setAttribute('aria-label', `${texts.detailAriaLabelPrefix} ${context.title}`);
      if (!item) {
        const description = Array.from(content.querySelectorAll('.bmt-item-subtitle, .bmt-item-meta, .bmt-badge'));
        if (description.length) button.setAttribute('aria-describedby', description.map(node => node.id = uid()).join(' '));
      }
      button.addEventListener('click', () => this.openDetail(row.index));
      row.button = button;
      this.list.append(button);
    }
  }

  _defaultItem({ title, subtitle, cells, row }) {
    const wrap = !this.options.truncateListText;
    const content = element('span', 'bmt-item-content');
    const heading = element('span', 'bmt-item-heading');
    const name = element('span', 'bmt-item-title', title);
    name.classList.toggle('bmt-item-title-wrap', wrap);
    heading.append(name);
    content.append(heading);
    if (subtitle) {
      const description = element('span', 'bmt-item-subtitle', subtitle);
      description.classList.toggle('bmt-item-subtitle-wrap', wrap);
      content.append(description);
    }
    const meta = [];
    for (const cell of cells) {
      if (cell.hidden || !cell.text || cell === row.titleCell) continue;
      if (cell.role === 'badge') {
        const source = cell.element.querySelector('.badge, .label');
        heading.append(element('span', 'bmt-badge ' + (source?.className || this._theme.badge), cell.text));
      }
      if (cell.role === 'meta') meta.push(cell.text);
    }
    if (meta.length) content.append(element('span', 'bmt-item-meta', meta.join(' · ')));
    return content;
  }

  _renderFooter() {
    if (!this.model.footer.length) return;
    const footer = element('section', 'bmt-footer');
    const title = element('h4', 'bmt-footer-title', this.table.tFoot.dataset.mobileLabel || this.options.texts.summaryTitle);
    title.id = uid();
    footer.setAttribute('aria-labelledby', title.id);
    footer.append(title);
    for (const cell of this.model.footer) {
      footer.append(this._field(cell, this._resultCleanup));
    }
    this.listPanel.append(footer);
  }

  _renderPagination() {
    if (!this.model.pagination.length) return;
    const container = element('div', 'bmt-pagination');
    for (const source of this.model.pagination) {
      if (this.options.movePagination || source.querySelector('input, select, textarea, button')) {
        move(source, container, this._resultCleanup);
      } else {
        const copy = withoutIds(source.cloneNode(true));
        const links = source.querySelectorAll('a');
        copy.querySelectorAll('a').forEach((link, index) => relayLink(links[index], link));
        hideSource(source, 'bmt-source-hidden', this._resultCleanup);
        container.append(copy);
      }
    }
    this.listPanel.append(container);
  }

  _field(cell, cleanup) {
    const field = element('dl', 'bmt-field');
    const label = element('dt', 'bmt-field-label', cell.label);
    const value = element('dd', 'bmt-field-value');
    const source = cell.element;
    if (cell.role === 'actions' || source.querySelector('a, button, input, select, textarea, [tabindex], [contenteditable]')) {
      for (const node of Array.from(source.childNodes)) move(node, value, cleanup);
    } else {
      for (const node of source.childNodes) {
        const copy = node.cloneNode(true);
        value.append(copy.nodeType === Node.ELEMENT_NODE ? withoutIds(copy) : copy);
      }
    }
    field.append(label, value);
    return field;
  }

  openDetail(index, { focus = true } = {}) {
    const row = this.model?.rows[index];
    if (!row || !this.isMobile) return;
    if (!this._activeRow && !this._restoreScroll) this._restoreScroll = scrollPositions(this.root);
    restore(this._detailCleanup);
    this._activeRow = row;
    const { detailPanel, options: { texts, detailNavigation, detailRenderer } } = this;
    try {
      detailPanel.replaceChildren();
      const close = this._header(detailPanel, 'detail', texts.detailTitle, () => this.closeDetail());
      const identity = element('p', 'bmt-detail-identity', row.title);
      identity.id = uid();
      detailPanel.setAttribute('aria-describedby', identity.id);
      close.setAttribute('aria-describedby', identity.id);
      detailPanel.append(identity);
      const content = asElement(detailRenderer?.(contextFor(this.table, row)));
      if (content) {
        detailPanel.append(content);
      } else {
        const fields = element('div', 'bmt-detail-fields');
        for (const cell of row.cells) {
          // A plain title is already rendered in full above the fields.
          if (cell.hidden || (cell === row.titleCell && !cell.element.childElementCount)) continue;
          fields.append(this._field(cell, this._detailCleanup));
        }
        detailPanel.append(fields);
      }
      const footer = element('div', 'bmt-detail-footer');
      const count = this.model.rows.length;
      if (detailNavigation && count > 1) {
        const nav = element('div', 'bmt-detail-nav');
        const previous = this._button('bmt-previous-button', texts.previous);
        const next = this._button('bmt-next-button', texts.next);
        previous.disabled = index === 0;
        next.disabled = index === count - 1;
        previous.addEventListener('click', () => this.openDetail(index - 1));
        next.addEventListener('click', () => this.openDetail(index + 1));
        nav.append(previous, element('span', 'bmt-position', `${index + 1} / ${count}`), next);
        footer.append(nav);
      }
      const back = this._button('bmt-back-button', texts.backButton, true);
      back.addEventListener('click', () => this.closeDetail());
      footer.append(back);
      detailPanel.append(footer);
      this.listPanel.hidden = true;
      detailPanel.hidden = false;
      if (focus) {
        close.focus({ preventScroll: true });
        if (detailPanel.getBoundingClientRect().top < 0 ||
            close.getBoundingClientRect().bottom > window.innerHeight) {
          detailPanel.scrollIntoView({ block: 'start' });
        }
      }
      this._emit('detail');
    } catch (error) {
      this._fallback(error);
    }
  }

  closeDetail({ restoreFocus = true } = {}) {
    if (!this._activeRow) return;
    const { button } = this._activeRow;
    this._activeRow = null;
    restore(this._detailCleanup);
    this.detailPanel.hidden = true;
    this.detailPanel.replaceChildren();
    this.detailPanel.removeAttribute('aria-labelledby');
    this.detailPanel.removeAttribute('aria-describedby');
    this.listPanel.hidden = false;
    if (restoreFocus) {
      this._restoreScroll?.();
      button.focus({ preventScroll: true });
      button.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    this._restoreScroll = null;
    this._emit('list');
  }
}

global.BetterMobileTable = BetterMobileTable;
})(globalThis);
