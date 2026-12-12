import BetterMobileTable from '../dist/better-mobile-table.esm.js';

const byId = id => document.getElementById(id);
const table = byId('directory-table');
const settings = byId('demo-settings');
const pager = document.querySelector('[data-mobile-pagination]');
const controls = Array.from(table.querySelectorAll('input, select'));
const modern = document.body.dataset.bootstrapVersion === '5';
const profile = byId('profile');
const pageSize = 4;
let page = 1;
let order = '';
let direction = 1;
let instance;

// These data operations belong to the example page. The library reads the DOM.
const people = [
  ['Jordan Lee', 'Support', 'Team lead', 'Active', 'Madrid'],
  ['Samira Khan', 'Platform', 'Software engineer', 'Active', 'Remote'],
  ['Alex Morgan', 'Operations', 'Service coordinator', 'On leave', 'Barcelona'],
  ['Taylor Chen', 'Support', 'Customer specialist', 'Active', 'Valencia'],
  ['María Fernanda Rodríguez de la Fuente', 'Operations', 'Regional logistics coordinator', 'Active', 'Lisbon'],
  ['Ari Williams', 'Platform', 'Product designer', 'Active', 'Remote'],
  ['Hugo Martin', 'Support', 'Technical specialist', 'On leave', 'Paris'],
  ['Kai Patel', 'Operations', 'Regional lead', 'Active', 'Madrid'],
  ['Carmen Flores', 'Platform', 'Software engineer', 'On leave', 'Barcelona'],
  ['Robin Grey', 'Support', 'Service manager', 'Active', 'Remote'],
].map(([name, team, role, status, office], id) => ({ id, name, team, role, status, office }));

function create(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function renderPerson(person) {
  const row = table.tBodies[0].insertRow();
  row.dataset.key = String(person.id);
  for (const key of ['name', 'team', 'role']) row.insertCell().textContent = person[key];
  const active = person.status === 'Active';
  const classes = modern
    ? 'badge ' + (active ? 'text-bg-success' : 'text-bg-warning')
    : 'label ' + (active ? 'label-success' : 'label-warning');
  row.insertCell().append(create('span', classes, person.status));
  row.insertCell().textContent = person.office;
  const action = create('button', modern ? 'btn btn-sm btn-outline-primary' : 'btn btn-sm btn-default', 'Profile');
  action.type = 'button';
  action.addEventListener('click', () => {
    byId('profile-title').textContent = person.name;
    profile.querySelector('p').textContent = [person.role, person.team, person.office].join(' · ');
    profile.showModal();
  });
  row.insertCell().append(action);
}

function renderPager(total) {
  const pages = Math.ceil(total / pageSize);
  const links = create('ul', 'pagination');
  function add(text, target) {
    const current = target === page;
    const disabled = target < 1 || target > pages;
    const item = create('li', [modern ? 'page-item' : '', current ? 'active' : '', disabled ? 'disabled' : ''].join(' '));
    const link = create(current || disabled ? 'span' : 'a', modern ? 'page-link' : '', text);
    if (current) link.setAttribute('aria-current', 'page');
    else if (!disabled) {
      link.href = '?page=' + target;
      link.addEventListener('click', event => {
        event.preventDefault();
        page = target;
        render();
        const first = document.querySelector('.bmt-list-item') || table.querySelector('a');
        first.focus();
      });
    }
    item.append(link);
    links.append(item);
  }
  add('‹', page - 1);
  for (let i = 1; i <= pages; i++) add(i, i);
  add('›', page + 1);
  links.firstElementChild.firstElementChild.setAttribute('aria-label', 'Previous page');
  links.lastElementChild.firstElementChild.setAttribute('aria-label', 'Next page');
  pager.replaceChildren(...(pages > 1 ? [links] : []));
}

function render({ rowsOnly = false } = {}) {
  const results = people.filter(person => controls.every(control =>
    person[control.name].toLowerCase().includes(control.value.trim().toLowerCase())));
  if (order) results.sort((a, b) => direction * a[order].localeCompare(b[order]));
  table.tBodies[0].replaceChildren();
  const start = (page - 1) * pageSize;
  const visible = results.slice(start, start + pageSize);
  visible.forEach(renderPerson);
  if (!visible.length) {
    const row = table.tBodies[0].insertRow();
    row.dataset.mobileEmpty = '';
    const cell = row.insertCell();
    cell.colSpan = 6;
    cell.textContent = 'No matching people';
  }
  byId('visible-count').textContent = results.length ? `${start + 1}–${start + visible.length} of ${results.length}` : '0';
  const active = byId('active-count');
  const label = create('span', 'table-label', 'Active ');
  active.replaceChildren(label, String(results.filter(person => person.status === 'Active').length));
  renderPager(results.length);
  if (rowsOnly) instance.refreshRows();
  else instance?.refresh();
}

function filter() {
  page = 1;
  render({ rowsOnly: true });
}

for (const control of controls) {
  control.addEventListener(control.type === 'search' ? 'input' : 'change', filter);
}
table.addEventListener('bmt:clear', filter);
for (const link of table.querySelectorAll('th[data-mobile-sort] a')) {
  link.addEventListener('click', event => {
    event.preventDefault();
    const key = link.parentElement.dataset.mobileKey;
    direction = order === key ? -direction : 1;
    order = key;
    table.querySelector('[aria-sort]')?.removeAttribute('aria-sort');
    link.parentElement.setAttribute('aria-sort', direction > 0 ? 'ascending' : 'descending');
    page = 1;
    render();
  });
}

function customItem({ title, cellsByKey }) {
  const row = create('span', 'demo-person');
  const initials = title.split(' ').slice(0, 2).map(word => word[0]).join('');
  const avatar = create('span', 'demo-avatar', initials);
  avatar.setAttribute('aria-hidden', 'true');
  row.append(avatar, create('strong', '', title), create('small', '', cellsByKey.role.text));
  return row;
}

function customDetail({ cells }) {
  const list = create('div', 'list-group');
  for (const cell of cells.filter(cell => !cell.hidden)) {
    const item = create('div', 'list-group-item');
    item.append(create('strong', 'demo-label', cell.label));
    if (cell.role === 'actions') {
      const button = create('button', 'btn btn-primary', 'Profile');
      button.type = 'button';
      button.addEventListener('click', () => cell.element.querySelector('button').click());
      item.append(button);
    } else item.append(cell.text);
    list.append(item);
  }
  return list;
}

function updateOptions() {
  const options = {
    breakpointMode: byId('measure').value,
    mobileBreakpoint: Number(byId('mobile-breakpoint').value),
    truncateListText: byId('truncate-list-text').checked,
    moveFilters: byId('move-filters').checked,
    movePagination: byId('move-pagination').checked,
    showTableToggle: byId('table-toggle').checked,
    detailNavigation: byId('detail-navigation').checked,
    language: byId('demo-language').value,
    texts: byId('custom-labels').checked
      ? { filterButton: 'Refine', sortButton: 'Order', detailTitle: 'Team member', backButton: 'Return to directory' }
      : {},
    itemRenderer: byId('custom-item-renderer').checked ? customItem : null,
    detailRenderer: byId('custom-detail-renderer').checked ? customDetail : null,
  };
  byId('breakpoint-value').textContent = options.mobileBreakpoint + ' px';
  byId('truncate-list-text').disabled = Boolean(options.itemRenderer);
  if (instance) instance.setOptions(options);
  else instance = new BetterMobileTable(table, options);
}

const toggle = document.querySelector('.settings-toggle');
const preview = document.querySelector('.demo-preview');
const content = document.querySelector('.demo-content');
function togglePreview(active) {
  content.classList.toggle('is-narrow', active);
  preview.setAttribute('aria-pressed', String(active));
  preview.textContent = active ? 'Exit preview' : 'Mobile preview';
}
let previousMeasure;
preview.addEventListener('click', () => {
  const active = !content.classList.contains('is-narrow');
  if (active) previousMeasure = byId('measure').value;
  byId('measure').value = active ? 'container' : previousMeasure;
  togglePreview(active);
  updateOptions();
});
byId('measure').addEventListener('change', () => togglePreview(false));
toggle.addEventListener('click', () => {
  const open = byId('settings').classList.toggle('is-open');
  toggle.setAttribute('aria-expanded', String(open));
});
settings.addEventListener('change', updateOptions);
settings.addEventListener('reset', () => {
  togglePreview(false);
  queueMicrotask(updateOptions);
});
byId('mobile-breakpoint').addEventListener('input', event => {
  byId('breakpoint-value').textContent = event.target.value + ' px';
});
render();
updateOptions();
