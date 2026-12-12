export type Theme = 'native' | 'bootstrap3' | 'bootstrap5';
export type ColumnRole = 'title' | 'subtitle' | 'meta' | 'badge' | 'actions' | 'hidden';
export type TextKey =
  | 'filterButton' | 'filterTitle' | 'filterFallbackLabel' | 'clearFilters' | 'done' | 'rows'
  | 'sortButton' | 'sortTitle' | 'ascending' | 'descending'
  | 'detailTitle' | 'detailAriaLabelPrefix' | 'detailRowFallback' | 'previous' | 'next'
  | 'closeButton' | 'backButton' | 'showTable' | 'showList' | 'summaryTitle' | 'column' | 'empty';

export interface Header {
  index: number;
  key: string;
  role?: ColumnRole;
  label: string;
  element: HTMLTableCellElement | null;
  isHidden: boolean;
  isTitle: boolean;
  isSubtitle: boolean;
}

export interface Cell {
  index: number;
  key: string;
  role?: ColumnRole;
  label: string;
  text: string;
  html: string;
  hidden: boolean;
  element: HTMLTableCellElement;
  header: Header;
}

export interface Row {
  key: string | null;
  index: number;
  originalRow: HTMLTableRowElement;
  title: string;
  titleCell?: Cell;
  subtitleCell?: Cell;
  cells: Cell[];
}

export interface RendererContext {
  table: HTMLTableElement;
  row: Row;
  rowIndex: number;
  originalRow: HTMLTableRowElement;
  title: string;
  subtitle: string;
  cells: Cell[];
  cellsByKey: Record<string, Cell>;
  cellsByLabel: Record<string, Pick<Cell, 'text' | 'html'>>;
}

/** Return a new element, trusted HTML or null to use the built-in view. */
export type Renderer = (context: RendererContext) => HTMLElement | string | null | undefined;

export interface BetterMobileTableOptions {
  theme?: Theme;
  language?: string;
  texts?: Partial<Record<TextKey, string>>;
  /** Maximum width in CSS pixels, inclusive. Defaults to 768. */
  mobileBreakpoint?: number;
  breakpointMode?: 'viewport' | 'container';
  showTableToggle?: boolean;
  detailNavigation?: boolean;
  truncateListText?: boolean;
  listTitleFallbackColumn?: number;
  animation?: boolean;
  moveFilters?: boolean;
  movePagination?: boolean;
  /** Use data-mobile-key on headers, or the zero-based column index. */
  columns?: Record<string, ColumnRole | { role?: ColumnRole; label?: string }>;
  itemRenderer?: Renderer | null;
  detailRenderer?: Renderer | null;
}

export interface Diagnostics {
  layout: 'table' | 'list' | 'detail' | 'destroyed';
  theme: Theme;
  language: string;
  columns: Array<{ key: string; role?: ColumnRole; hidden: boolean }>;
  rows: number;
  filters: number;
  pagers: number;
  warnings: string[];
}

export interface BetterMobileTableEvent {
  instance: BetterMobileTable;
  key: string | null;
  index: number | null;
}

export class BetterMobileTable {
  static init(options?: BetterMobileTableOptions, root?: ParentNode): BetterMobileTable[];
  static getInstance(table: HTMLTableElement): BetterMobileTable | null;
  constructor(table: HTMLTableElement, options?: BetterMobileTableOptions);
  readonly table: HTMLTableElement;
  readonly root: HTMLDivElement;
  readonly isMobile: boolean;
  readonly language: string;
  readonly options: Readonly<Required<BetterMobileTableOptions>>;
  setOptions(settings: BetterMobileTableOptions): void;
  refresh(): void;
  /** Refresh results while keeping the active filter control attached. */
  refreshRows(): void;
  openDetail(index: number, options?: { focus?: boolean }): void;
  closeDetail(options?: { restoreFocus?: boolean }): void;
  diagnose(): Diagnostics;
  destroy(): void;
}

declare global {
  interface HTMLElementEventMap {
    'bmt:layout': CustomEvent<BetterMobileTableEvent>;
    'bmt:detail': CustomEvent<BetterMobileTableEvent>;
    'bmt:list': CustomEvent<BetterMobileTableEvent>;
    'bmt:clear': CustomEvent<BetterMobileTableEvent>;
    'bmt:error': CustomEvent<BetterMobileTableEvent>;
  }
}

export default BetterMobileTable;
