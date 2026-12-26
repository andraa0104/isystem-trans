<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { fade, fly, scale } from 'svelte/transition';
  import { auth } from '#lib/stores/auth.svelte';
  import NumberTicker from '#lib/components/ui/NumberTicker.svelte';
  import RupiahInput from '#lib/components/ui/RupiahInput.svelte';
  import {
    FileSpreadsheet,
    Plus,
    Search,
    RefreshCw,
    LoaderCircle,
    TriangleAlert,
    CheckCircle2,
    Inbox,
    Pencil,
    Trash2,
    X,
    Save,
    Eye,
    Printer,
    Copy,
    Receipt,
    Wallet,
    Truck,
    Users,
    Check,
    BadgeCheck,
    ClipboardList,
    TrendingUp,
    History,
    User,
    Banknote,
    Landmark
  } from '@lucide/svelte';

  const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api/v1';

  type TabKey = 'list' | 'detail';
  type Status = 'DRAFT' | 'INVOICED' | 'PAID';
  type HistoryAction = 'CREATED' | 'UPDATED' | 'INVOICED' | 'PAID';
  type PaymentMethod = 'CASH' | 'TRANSFER';
  type PrintMode = 'rekap' | 'invoice' | 'receipt' | 'vendor-receipt';

  const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
    CASH: 'Cash',
    TRANSFER: 'Transfer'
  };

  const ROLE_LABEL: Record<string, string> = {
    SUPER_ADMIN: 'Super Admin',
    ADMIN_OPS: 'Admin Operasional',
    ACCOUNTING: 'Accounting',
    MANAGER: 'Manager',
    MANAGER_OPS: 'Manager Operasional',
    DRIVER: 'Driver',
    ASISTEN_DRIVER: 'Asisten Driver'
  };

  function getRoleLabel(role: string | undefined) {
    if (!role) return 'Admin';
    return ROLE_LABEL[role] ?? role.replace(/_/g, ' ');
  }

  const STATUS_ORDER: Status[] = ['DRAFT', 'INVOICED', 'PAID'];
  const STATUS_META: Record<Status, { label: string; badge: string; dot: string }> = {
    DRAFT: {
      label: 'Draft Rekap',
      badge:
        'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
      dot: 'bg-slate-400'
    },
    INVOICED: {
      label: 'Invoice Terbit',
      badge:
        'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300',
      dot: 'bg-sky-500'
    },
    PAID: {
      label: 'Lunas',
      badge:
        'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300',
      dot: 'bg-emerald-500'
    }
  };

  const MONTHS = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember'
  ];

  const COMPANY = {
    name: 'PT. SEMESTA JAYA TRANSPORT',
    address: 'Jln. Sentosa No. 91B Samarinda',
    phone: 'No. Hp 0852 4972 1123'
  };

  interface ItemRow {
    id: number;
    lineNo: number;
    departDate: string | null;
    arrivalDate: string | null;
    vehicleId: number | null;
    plateNumber: string | null;
    driverId: number | null;
    driverName: string | null;
    customerName: string;
    reference: string | null;
    destination: string;
    qty: number;
    unit: string;
    price: number;
    amountRp: number;
    shippingCostRp: number;
  }

  interface HistoryRow {
    id: number;
    action: HistoryAction;
    description: string;
    referenceNumber: string | null;
    actor: { id: number; name: string; username: string } | null;
    createdAt: string;
  }

  interface RequestRow {
    id: number;
    requestYear: number;
    requestNumber: number;
    requestCode: string;
    periodMonth: number;
    requestDate: string;
    status: Status;
    invoiceNumber: string | null;
    invoiceDate: string | null;
    paidDate: string | null;
    paymentNumber: string | null;
    paymentMethod: PaymentMethod | null;
    pphPercent?: number;
    notes: string | null;
    creator: { id: number; name: string; username: string };
    createdAt?: string;
    itemCount: number;
    customers: string[];
    totalAmountRp: number;
    totalShippingCostRp: number;
    marginRp: number;
    items: ItemRow[];
    histories?: HistoryRow[];
    payments?: Array<{
      id: number;
      customerName: string;
      paymentNumber: string;
      paymentMethod: PaymentMethod;
      paidDate: string | null;
      createdAt: string;
    }>;
    vendorPayments?: Array<{
      id: number;
      vendorName: string;
      paymentMethod: PaymentMethod;
      amountRp: number;
      bankName: string | null;
      accountNumber: string | null;
      accountHolder: string | null;
      paidDate: string | null;
      notes: string | null;
      createdAt: string;
    }>;
  }

  const HISTORY_META: Record<
    HistoryAction,
    { label: string; dot: string; badge: string }
  > = {
    CREATED: {
      label: 'Pembuatan Request',
      dot: 'bg-brand-500 text-white',
      badge:
        'border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300'
    },
    UPDATED: {
      label: 'Edit Data Jasa',
      dot: 'bg-amber-500 text-white',
      badge:
        'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300'
    },
    INVOICED: {
      label: 'Terbitkan Invoice',
      dot: 'bg-sky-500 text-white',
      badge:
        'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300'
    },
    PAID: {
      label: 'Pelunasan',
      dot: 'bg-emerald-500 text-white',
      badge:
        'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
    }
  };

  interface Options {
    nextCode: string;
    vehicles: { id: number; plateNumber: string; vehicleType: string }[];
    drivers: { id: number; name: string; position: string }[];
    customers: string[];
    units: string[];
  }

  interface LineDraft {
    key: number;
    departDate: string;
    arrivalDate: string;
    vehicleId: number | '' | 'OTHER';
    vehicleOtherType: string;
    driverText: string;
    customerName: string;
    reference: string;
    destination: string;
    qty: number;
    unit: string;
    price: number;
    shippingCostRp: number;
  }

  // ---------- State ----------
  let activeTab = $state<TabKey>('list');
  let requests = $state<RequestRow[]>([]);
  let options = $state<Options>({
    nextCode: '',
    vehicles: [],
    drivers: [],
    customers: [],
    units: ['RIT', 'KG', 'TON', 'UNIT', 'KOLI']
  });
  let activeDetail = $state<RequestRow | null>(null);
  let loading = $state(true);
  let loadingDetailId = $state<number | null>(null);
  let error = $state('');

  let statusFilter = $state<'ALL' | Status>('ALL');
  let yearFilter = $state<string>('ALL');
  let monthFilter = $state<string>('ALL');
  let query = $state('');

  let toast = $state<{ type: 'success' | 'error'; message: string } | null>(null);
  let toastTimer: ReturnType<typeof setTimeout> | null = null;
  function showToast(message: string, type: 'success' | 'error' = 'success') {
    toast = { type, message };
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toast = null), 3600);
  }

  // Cetak
  let printMode = $state<PrintMode>('rekap');
  let invoiceCustomer = $state('');

  // Modal form
  let formOpen = $state(false);
  let editingId = $state<number | null>(null);
  let saving = $state(false);
  let formError = $state('');
  let formDate = $state(new Date().toISOString().slice(0, 10));
  let formPphPercent = $state<number | ''>('');
  let formNotes = $state('');
  let lines = $state<LineDraft[]>([]);
  let lineSeq = 0;

  // Aksi status
  let deleteTarget = $state<RequestRow | null>(null);
  let deleting = $state(false);
  let actionBusy = $state(false);

  // Modal tandai lunas
  let payTarget = $state<RequestRow | null>(null);
  let payCustomer = $state('');

  // Modal Bayar Rekanan / Vendor Perorangan
  let vendorPayTarget = $state<RequestRow | null>(null);
  let vpMethod = $state<PaymentMethod>('CASH');
  let vpAmountRp = $state(0);
  let vpVendorName = $state('');
  let vpBankName = $state('');
  let vpAccountNumber = $state('');
  let vpAccountHolder = $state('');
  let vpPaidDate = $state(new Date().toISOString().slice(0, 10));
  let vpNotes = $state('');
  let vpError = $state('');
  let vpSaving = $state(false);
  let payNumber = $state('');
  let payMethod = $state<PaymentMethod>('TRANSFER');
  let payDate = $state(new Date().toISOString().slice(0, 10));
  let payError = $state('');
  let paying = $state(false);

  // ---------- Derived ----------
  const years = $derived(
    Array.from(new Set(requests.map((r) => r.requestYear))).sort((a, b) => b - a)
  );
  const destinations = $derived(
    Array.from(
      new Set(
        requests.flatMap((request) =>
          request.items.map((item) => item.destination.trim()).filter(Boolean)
        )
      )
    ).sort((a, b) => a.localeCompare(b, 'id'))
  );

  const filtered = $derived(
    requests.filter((r) => {
      const matchStatus = statusFilter === 'ALL' || r.status === statusFilter;
      const matchYear = yearFilter === 'ALL' || String(r.requestYear) === yearFilter;
      const matchMonth = monthFilter === 'ALL' || String(r.periodMonth) === monthFilter;
      const q = query.trim().toLowerCase();
      const matchQuery =
        !q ||
        r.requestCode.toLowerCase().includes(q) ||
        (r.invoiceNumber?.toLowerCase().includes(q) ?? false) ||
        r.customers.some((c) => c.toLowerCase().includes(q)) ||
        r.items.some(
          (i) =>
            i.destination.toLowerCase().includes(q) ||
            (i.plateNumber?.toLowerCase().includes(q) ?? false) ||
            (i.driverName?.toLowerCase().includes(q) ?? false)
        );
      return matchStatus && matchYear && matchMonth && matchQuery;
    })
  );

  const kpiCount = $derived(filtered.length);
  const kpiAmount = $derived(filtered.reduce((s, r) => s + r.totalAmountRp, 0));
  const kpiShipping = $derived(filtered.reduce((s, r) => s + r.totalShippingCostRp, 0));
  const kpiOutstanding = $derived(
    filtered.filter((r) => r.status === 'INVOICED').reduce((s, r) => s + r.totalAmountRp, 0)
  );

  const lineAmount = (l: LineDraft) =>
    Math.round((Number(l.qty) || 0) * (Number(l.price) || 0) * 100) / 100;
  const formTotalAmount = $derived(lines.reduce((s, l) => s + lineAmount(l), 0));
  const formTotalShipping = $derived(lines.reduce((s, l) => s + (Number(l.shippingCostRp) || 0), 0));

  const detailCustomers = $derived(activeDetail?.customers ?? []);
  const invoiceItems = $derived(
    activeDetail
      ? activeDetail.items.filter((i) => !invoiceCustomer || i.customerName === invoiceCustomer)
      : []
  );
  const invoiceTotal = $derived(invoiceItems.reduce((s, i) => s + i.amountRp, 0));
  const invoicePphPercent = $derived(Number(activeDetail?.pphPercent ?? 0));
  const invoicePphAmount = $derived(Math.round(invoiceTotal * (invoicePphPercent / 100)));
  const invoiceGrandTotal = $derived(invoiceTotal + invoicePphAmount);
  const receiptPayment = $derived(
    activeDetail?.payments?.find((p) => p.customerName === invoiceCustomer) ?? null
  );
  const receiptItems = $derived(
    activeDetail
      ? activeDetail.items.filter(
          (i) => activeDetail.customers.length <= 1 || !invoiceCustomer || i.customerName === invoiceCustomer
        )
      : []
  );
  const receiptSubtotal = $derived(receiptItems.reduce((s, i) => s + i.amountRp, 0));
  const receiptPphPercent = $derived(Number(activeDetail?.pphPercent ?? 0));
  const receiptPphAmount = $derived(Math.round(receiptSubtotal * (receiptPphPercent / 100)));
  const receiptGrandTotal = $derived(receiptSubtotal + receiptPphAmount);

  const vendorItems = $derived(
    (activeDetail?.items ?? []).filter(
      (i) => !i.vehicleId && (i.plateNumber?.startsWith('Unit Lainnya') ?? false)
    )
  );
  const hasVendorItems = $derived(vendorItems.length > 0);
  const activeVendorPayment = $derived(activeDetail?.vendorPayments?.[0] ?? null);
  const invoiceSuffix = $derived.by(() => {
    const idx = detailCustomers.indexOf(invoiceCustomer);
    return idx >= 0 && detailCustomers.length > 1 ? `-${idx + 1}` : '';
  });

  // ---------- Helpers ----------
  function getPaymentSummary(r: RequestRow) {
    const total = r.customers.length;
    const paidNames = new Set((r.payments ?? []).map((p) => p.customerName));
    const paid = r.customers.filter((c) => paidNames.has(c)).length;
    const unpaid = Math.max(0, total - paid);
    const isPartial =
      total > 1 && unpaid > 0 && (paid > 0 || r.status === 'PAID');
    const canMarkPaid =
      r.status === 'INVOICED' || (r.status === 'PAID' && total > 1 && unpaid > 0);
    return { total, paid, unpaid, isPartial, canMarkPaid, paidNames };
  }

  const fmtRp = (n: number) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0
    }).format(Number.isFinite(n) ? n : 0);

  const fmtNum = (n: number, dec = 2) =>
    new Intl.NumberFormat('id-ID', { maximumFractionDigits: dec }).format(
      Number.isFinite(n) ? n : 0
    );

  function fmtDate(iso: string | null | undefined, withYear = true) {
    if (!iso) return '—';
    const d = new Date(`${iso}T00:00:00`);
    if (Number.isNaN(d.getTime())) return iso;
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      ...(withYear ? { year: 'numeric' } : {})
    }).format(d);
  }

  function fmtLongDate(iso: string | null | undefined) {
    if (!iso) return '';
    const d = new Date(`${iso}T00:00:00`);
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).format(d);
  }

  function fmtDateTime(iso: string | null | undefined) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return fmtDate(iso);
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(d);
  }

  function getTimeline(r: RequestRow): HistoryRow[] {
    if (r.histories && r.histories.length > 0) return r.histories;
    const rows: HistoryRow[] = [];
    if (r.paidDate) {
      rows.push({
        id: -3,
        action: 'PAID',
        description: `Pelunasan invoice ${r.invoiceNumber ?? r.requestCode}${r.paymentNumber ? ` dengan no. pembayaran ${r.paymentNumber}` : ''}.`,
        referenceNumber: r.paymentNumber,
        actor: null,
        createdAt: `${r.paidDate}T00:00:00`
      });
    }
    if (r.invoiceDate || r.status === 'INVOICED' || r.status === 'PAID') {
      rows.push({
        id: -2,
        action: 'INVOICED',
        description: `Menerbitkan invoice ${r.invoiceNumber ?? r.requestCode}. Rekap dikunci.`,
        referenceNumber: r.invoiceNumber,
        actor: null,
        createdAt: `${r.invoiceDate ?? r.requestDate}T00:00:00`
      });
    }
    rows.push({
      id: -1,
      action: 'CREATED',
      description: `Membuat request jasa ${r.requestCode} dengan ${r.itemCount} baris data.`,
      referenceNumber: r.requestCode,
      actor: r.creator,
      createdAt: r.createdAt ?? `${r.requestDate}T00:00:00`
    });
    return rows;
  }

  const REFERENCE_TAGS = new Set([
    'b',
    'strong',
    'i',
    'em',
    'u',
    'br',
    'p',
    'div',
    'blockquote',
    'ul',
    'ol',
    'li'
  ]);

  function escapeReferenceText(value: string) {
    return value
      .replace(/&(?!(?:amp|lt|gt|quot|apos|nbsp|#\d+|#x[\da-f]+);)/gi, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sanitizeReferenceHtml(value: string) {
    const tagPattern = /<\/?([a-z][a-z0-9]*)(?:\s[^<>]*)?\s*\/?>/gi;
    let safe = '';
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = tagPattern.exec(value)) !== null) {
      safe += escapeReferenceText(value.slice(lastIndex, match.index)).replace(/\r?\n/g, '<br>');
      const tagName = match[1].toLowerCase();
      if (REFERENCE_TAGS.has(tagName)) {
        const isClosing = /^<\s*\//.test(match[0]);
        if (tagName === 'br') {
          safe += '<br>';
        } else if (isClosing) {
          safe += `</${tagName}>`;
        } else {
          const typeAttribute = /\btype\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(match[0]);
          const type = typeAttribute?.[1] ?? typeAttribute?.[2] ?? typeAttribute?.[3];
          const allowedTypes =
            tagName === 'ol'
              ? ['1', 'a', 'A', 'i', 'I']
              : tagName === 'ul'
                ? ['disc', 'circle', 'square', 'dash']
                : [];
          const safeType = type && allowedTypes.includes(type) ? ` type="${type}"` : '';
          const styleByType: Record<string, string> =
            tagName === 'ol'
              ? {
                  '1': 'decimal',
                  a: 'lower-alpha',
                  A: 'upper-alpha',
                  i: 'lower-roman',
                  I: 'upper-roman'
                }
              : tagName === 'ul'
                ? {
                    disc: 'disc',
                    circle: 'circle',
                    square: 'square',
                    dash: 'dash'
                  }
                : {};
          const listStyle = styleByType[type ?? (tagName === 'ol' ? '1' : 'disc')];
          const safeListStyle = listStyle ? ` data-list-style="${listStyle}"` : '';
          safe += `<${tagName}${safeType}${safeListStyle}>`;
        }
      } else {
        safe += escapeReferenceText(match[0]);
      }
      lastIndex = tagPattern.lastIndex;
    }

    return safe + escapeReferenceText(value.slice(lastIndex)).replace(/\r?\n/g, '<br>');
  }

  function hasReferenceText(value: string) {
    return value
      .replace(/<[^>]*>/g, '')
      .replace(/(?:&nbsp;|&#160;)/gi, ' ')
      .trim()
      .length > 0;
  }

  type SuggestionField = 'customerName' | 'destination' | 'unit';
  type ReferenceCommand =
    | 'bold'
    | 'italic'
    | 'underline'
    | 'indent'
    | 'outdent'
    | 'undo'
    | 'redo'
    | 'removeFormat';
  type ReferenceListStyle =
    | 'decimal'
    | 'lower-alpha'
    | 'upper-alpha'
    | 'lower-roman'
    | 'upper-roman'
    | 'disc'
    | 'circle'
    | 'square'
    | 'dash';

  const REFERENCE_LIST_STYLES = {
    decimal: { element: 'ol', type: '1' },
    'lower-alpha': { element: 'ol', type: 'a' },
    'upper-alpha': { element: 'ol', type: 'A' },
    'lower-roman': { element: 'ol', type: 'i' },
    'upper-roman': { element: 'ol', type: 'I' },
    disc: { element: 'ul', type: 'disc' },
    circle: { element: 'ul', type: 'circle' },
    square: { element: 'ul', type: 'square' },
    dash: { element: 'ul', type: 'dash' }
  } satisfies Record<ReferenceListStyle, { element: 'ol' | 'ul'; type: string }>;
  const referenceSelections = new Map<number, Range>();
  let activeReferenceToolbar = $state<{
    lineKey: number | null;
    bold: boolean;
    italic: boolean;
    underline: boolean;
    listStyle: ReferenceListStyle | null;
    indented: boolean;
  }>({
    lineKey: null,
    bold: false,
    italic: false,
    underline: false,
    listStyle: null,
    indented: false
  });

  function acceptSuggestionOnTab(
    event: KeyboardEvent,
    line: LineDraft,
    field: SuggestionField,
    suggestions: string[]
  ) {
    if (event.key !== 'Tab' || event.shiftKey) return;
    const typed = line[field].trim();
    if (!typed) return;
    const normalized = typed.toLocaleLowerCase('id-ID');
    const exact = suggestions.find((suggestion) => suggestion.toLocaleLowerCase('id-ID') === normalized);
    const prefixMatches = exact
      ? []
      : suggestions.filter((suggestion) =>
          suggestion.toLocaleLowerCase('id-ID').startsWith(normalized)
        );
    const suggestion = exact ?? (prefixMatches.length === 1 ? prefixMatches[0] : undefined);
    if (suggestion) line[field] = suggestion;
  }

  function formatReference(line: LineDraft, command: ReferenceCommand) {
    const editor = document.getElementById(`reference-editor-${line.key}`);
    if (!(editor instanceof HTMLElement)) return;
    restoreReferenceSelection(editor, line.key);
    const applied = document.execCommand(command, false);
    if (!applied) {
      showToast('Pilih teks atau letakkan kursor di area referensi terlebih dahulu.', 'error');
    }
    line.reference = editor.innerHTML;
    updateReferenceToolbarState(line);
  }

  function preserveReferenceSelection(event: MouseEvent, line: LineDraft) {
    event.preventDefault();
    const editor = document.getElementById(`reference-editor-${line.key}`);
    const selection = window.getSelection();
    if (!(editor instanceof HTMLElement) || !selection?.rangeCount) return;

    const range = selection.getRangeAt(0);
    if (editor.contains(range.commonAncestorContainer)) {
      referenceSelections.set(line.key, range.cloneRange());
    }
  }

  function restoreReferenceSelection(editor: HTMLElement, lineKey: number) {
    editor.focus();
    const range = referenceSelections.get(lineKey);
    if (!range || !editor.contains(range.commonAncestorContainer)) return;

    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  }

  function getActiveReferenceList(editor: HTMLElement) {
    const anchorNode = window.getSelection()?.anchorNode;
    const anchorElement =
      anchorNode instanceof Element
        ? anchorNode
        : anchorNode?.parentNode instanceof Element
          ? anchorNode.parentNode
          : null;
    const list = anchorElement?.closest('ol, ul') ?? null;
    return list && editor.contains(list) ? list : null;
  }

  function updateReferenceToolbarState(line: LineDraft) {
    const editor = document.getElementById(`reference-editor-${line.key}`);
    const selection = window.getSelection();
    const anchorNode = selection?.anchorNode;
    if (!(editor instanceof HTMLElement) || !anchorNode || !editor.contains(anchorNode)) return;

    const anchorElement =
      anchorNode instanceof Element
        ? anchorNode
        : anchorNode.parentNode instanceof Element
          ? anchorNode.parentNode
          : null;
    if (!anchorElement) return;

    const list = getActiveReferenceList(editor);
    const style = list?.getAttribute('data-list-style') ?? null;
    const listStyle =
      style && Object.prototype.hasOwnProperty.call(REFERENCE_LIST_STYLES, style)
        ? (style as ReferenceListStyle)
        : null;
    const isInside = (selector: string) => {
      const element = anchorElement.closest(selector);
      return !!element && editor.contains(element);
    };

    activeReferenceToolbar = {
      lineKey: line.key,
      bold: isInside('b, strong') || document.queryCommandState('bold'),
      italic: isInside('i, em') || document.queryCommandState('italic'),
      underline: isInside('u') || document.queryCommandState('underline'),
      listStyle,
      indented: isInside('blockquote') || !!list?.parentElement?.closest('li')
    };
  }

  function handleReferenceSelectionChange() {
    const anchorNode = window.getSelection()?.anchorNode;
    const anchorElement =
      anchorNode instanceof Element
        ? anchorNode
        : anchorNode?.parentNode instanceof Element
          ? anchorNode.parentNode
          : null;
    const editor = anchorElement?.closest<HTMLElement>('.reference-editor');
    const lineKey = Number(editor?.id.match(/^reference-editor-(\d+)$/)?.[1]);
    const line = Number.isInteger(lineKey)
      ? lines.find((candidate) => candidate.key === lineKey)
      : undefined;

    if (line) {
      updateReferenceToolbarState(line);
    } else if (activeReferenceToolbar.lineKey !== null) {
      clearReferenceToolbarState(activeReferenceToolbar.lineKey);
    }
  }

  function clearReferenceToolbarState(lineKey: number) {
    if (activeReferenceToolbar.lineKey !== lineKey) return;
    activeReferenceToolbar = {
      lineKey: null,
      bold: false,
      italic: false,
      underline: false,
      listStyle: null,
      indented: false
    };
  }

  function referenceToolbarStateClass(line: LineDraft, active: boolean) {
    return activeReferenceToolbar.lineKey === line.key && active
      ? 'bg-brand-100 text-brand-700 ring-1 ring-inset ring-brand-300 dark:bg-brand-500/25 dark:text-brand-200 dark:ring-brand-400/40'
      : 'text-slate-600 hover:bg-white hover:text-brand-700 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-brand-300';
  }

  function exitReferenceList(editor: HTMLElement, item: HTMLLIElement) {
    const list = item.closest('ol, ul');
    if (!list || !editor.contains(list)) return;

    const followingList = list.cloneNode(false) as HTMLElement;
    while (item.nextSibling) followingList.append(item.nextSibling);
    item.remove();

    const paragraph = document.createElement('div');
    paragraph.append(document.createElement('br'));
    if (list.children.length === 0) {
      list.replaceWith(paragraph);
    } else {
      list.after(paragraph);
    }
    if (followingList.children.length > 0) paragraph.after(followingList);

    const range = document.createRange();
    range.selectNodeContents(paragraph);
    range.collapse(true);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  }

  function handleReferenceKeydown(event: KeyboardEvent, line: LineDraft) {
    if (event.key !== 'Enter' || event.shiftKey) return;
    const editor = event.currentTarget;
    const selection = window.getSelection();
    const anchorNode = selection?.anchorNode;
    if (!(editor instanceof HTMLElement) || !anchorNode || !editor.contains(anchorNode)) return;

    const anchorElement =
      anchorNode instanceof Element
        ? anchorNode
        : anchorNode?.parentNode instanceof Element
          ? anchorNode.parentNode
          : null;
    const item = anchorElement?.closest('li');
    if (
      item &&
      editor.contains(item) &&
      !item.textContent?.trim() &&
      !item.querySelector('img, table, ol, ul')
    ) {
      event.preventDefault();
      exitReferenceList(editor, item);
      line.reference = editor.innerHTML;
      updateReferenceToolbarState(line);
      return;
    }

    const activeFormats = [
      ['bold', document.queryCommandState('bold')],
      ['italic', document.queryCommandState('italic')],
      ['underline', document.queryCommandState('underline')]
    ] as const;
    if (!activeFormats.some(([, active]) => active)) return;

    setTimeout(() => {
      const currentSelection = window.getSelection();
      if (
        !editor.isConnected ||
        !currentSelection?.anchorNode ||
        !editor.contains(currentSelection.anchorNode)
      ) {
        return;
      }

      for (const [command, wasActive] of activeFormats) {
        if (wasActive && !document.queryCommandState(command)) {
          document.execCommand(command, false);
        }
      }
      line.reference = editor.innerHTML;
      updateReferenceToolbarState(line);
    });
  }

  function applyReferenceListStyle(line: LineDraft, style: ReferenceListStyle) {
    const editor = document.getElementById(`reference-editor-${line.key}`);
    if (!(editor instanceof HTMLElement)) return;

    restoreReferenceSelection(editor, line.key);
    const listStyle = REFERENCE_LIST_STYLES[style];
    const currentList = getActiveReferenceList(editor);

    if (currentList?.tagName.toLowerCase() === listStyle.element) {
      currentList.setAttribute('type', listStyle.type);
      currentList.setAttribute('data-list-style', style);
    } else {
      const applied = document.execCommand(
        listStyle.element === 'ol' ? 'insertOrderedList' : 'insertUnorderedList',
        false
      );
      if (!applied) {
        showToast('Gagal menerapkan format daftar pada referensi.', 'error');
      }
      const activeList = getActiveReferenceList(editor);
      if (activeList?.tagName.toLowerCase() === listStyle.element) {
        activeList.setAttribute('type', listStyle.type);
        activeList.setAttribute('data-list-style', style);
      }
    }

    line.reference = editor.innerHTML;
    updateReferenceToolbarState(line);
  }

  function terbilang(value: number): string {
    const s = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
    const f = (n: number): string => {
      n = Math.floor(n);
      if (n < 12) return s[n];
      if (n < 20) return f(n - 10) + ' belas';
      if (n < 100) return f(Math.floor(n / 10)) + ' puluh' + (n % 10 ? ' ' + f(n % 10) : '');
      if (n < 200) return 'seratus' + (n - 100 ? ' ' + f(n - 100) : '');
      if (n < 1000) return f(Math.floor(n / 100)) + ' ratus' + (n % 100 ? ' ' + f(n % 100) : '');
      if (n < 2000) return 'seribu' + (n - 1000 ? ' ' + f(n - 1000) : '');
      if (n < 1e6) return f(Math.floor(n / 1000)) + ' ribu' + (n % 1000 ? ' ' + f(n % 1000) : '');
      if (n < 1e9) return f(Math.floor(n / 1e6)) + ' juta' + (n % 1e6 ? ' ' + f(n % 1e6) : '');
      if (n < 1e12) return f(Math.floor(n / 1e9)) + ' miliar' + (n % 1e9 ? ' ' + f(n % 1e9) : '');
      return f(Math.floor(n / 1e12)) + ' triliun' + (n % 1e12 ? ' ' + f(n % 1e12) : '');
    };
    const n = Math.round(value);
    if (n <= 0) return 'Nol rupiah';
    const t = f(n);
    return t.charAt(0).toUpperCase() + t.slice(1) + ' rupiah';
  }

  async function api<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${auth.token}`,
        ...(init?.headers ?? {})
      }
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      const msg = Array.isArray(body.message) ? body.message[0] : body.message;
      throw new Error(msg ?? `Permintaan gagal (${res.status})`);
    }
    return res.json() as Promise<T>;
  }

  // ---------- Data ----------
  async function loadAll() {
    loading = true;
    error = '';
    try {
      const [list, opt] = await Promise.all([
        api<RequestRow[]>('/service-requests'),
        api<Options>('/service-requests/options')
      ]);
      requests = list;
      options = opt;
      if (activeDetail) {
        activeDetail = list.find((r) => r.id === activeDetail!.id) ?? null;
      }
    } catch (err) {
      error = err instanceof Error ? err.message : 'Gagal terhubung ke server API.';
    } finally {
      loading = false;
    }
  }

  async function openDetail(id: number) {
    const loadingStartedAt = Date.now();
    loadingDetailId = id;
    try {
      const detail = await api<RequestRow>(`/service-requests/${id}`);
      const visibleFor = Date.now() - loadingStartedAt;
      if (visibleFor < 200) {
        await new Promise<void>((resolve) => setTimeout(resolve, 200 - visibleFor));
      }
      activeDetail = detail;
      invoiceCustomer = detail.customers[0] ?? '';
      printMode = 'rekap';
      activeTab = 'detail';
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat detail.', 'error');
    } finally {
      loadingDetailId = null;
    }
  }

  // ---------- Form ----------
  function newLine(seed?: Partial<LineDraft>): LineDraft {
    const key = ++lineSeq;
    return {
      departDate: '',
      arrivalDate: '',
      vehicleId: '',
      vehicleOtherType: '',
      driverText: '',
      customerName: '',
      reference: '',
      destination: '',
      qty: 1,
      unit: 'RIT',
      price: 0,
      shippingCostRp: 0,
      ...seed,
      key
    };
  }

  function openCreate() {
    editingId = null;
    formDate = new Date().toISOString().slice(0, 10);
    formPphPercent = '';
    formNotes = '';
    lines = [newLine()];
    formError = '';
    formOpen = true;
  }

  function openEdit(r: RequestRow) {
    editingId = r.id;
    formDate = r.requestDate ?? new Date().toISOString().slice(0, 10);
    formPphPercent = Number(r.pphPercent ?? 0) > 0 ? Number(r.pphPercent) : '';
    formNotes = r.notes ?? '';
    lines = r.items.map((i) =>
      newLine({
        departDate: i.departDate ?? '',
        arrivalDate: i.arrivalDate ?? '',
        vehicleId: i.vehicleId ?? (i.plateNumber?.startsWith('Unit Lainnya') ? 'OTHER' : ''),
        vehicleOtherType:
          !i.vehicleId && i.plateNumber?.startsWith('Unit Lainnya (') && i.plateNumber.endsWith(')')
            ? i.plateNumber.slice('Unit Lainnya ('.length, -1)
            : '',
        driverText: i.driverName ?? '',
        customerName: i.customerName,
        reference: sanitizeReferenceHtml(i.reference ?? ''),
        destination: i.destination,
        qty: i.qty,
        unit: i.unit,
        price: i.price,
        shippingCostRp: i.shippingCostRp
      })
    );
    if (lines.length === 0) lines = [newLine()];
    formError = '';
    formOpen = true;
  }

  function duplicateLine(idx: number) {
    const src = lines[idx];
    lines = [...lines.slice(0, idx + 1), newLine({ ...src }), ...lines.slice(idx + 1)];
  }

  function removeLine(idx: number) {
    if (lines.length === 1) {
      lines = [newLine()];
      return;
    }
    lines = lines.filter((_, i) => i !== idx);
  }

  async function handleSave(e: SubmitEvent) {
    e.preventDefault();
    formError = '';

    const filled = lines.filter((l) => l.customerName.trim() || l.destination.trim());
    if (filled.length === 0) {
      formError = 'Isi minimal satu baris permintaan jasa (customer dan tujuan).';
      return;
    }
    for (const [i, l] of filled.entries()) {
      if (!l.customerName.trim() || !l.destination.trim()) {
        formError = `Baris ${i + 1}: customer dan tujuan wajib diisi.`;
        return;
      }
      if (!(Number(l.qty) > 0)) {
        formError = `Baris ${i + 1}: qty harus lebih dari 0.`;
        return;
      }
      if (l.departDate && l.arrivalDate && l.arrivalDate < l.departDate) {
        formError = `Baris ${i + 1}: tanggal kedatangan tidak boleh sebelum keberangkatan.`;
        return;
      }
    }

    saving = true;
    try {
      const payload = {
        requestDate: formDate,
        pphPercent: Math.max(0, Math.min(100, Number(formPphPercent) || 0)),
        notes: formNotes.trim() || null,
        items: filled.map((l) => {
          const text = l.driverText.trim();
          const matched = options.drivers.find((d) => d.name.toLowerCase() === text.toLowerCase());
          const reference = sanitizeReferenceHtml(l.reference).trim();
          return {
            departDate: l.departDate || null,
            arrivalDate: l.arrivalDate || null,
            vehicleId:
              l.vehicleId === '' || l.vehicleId === 'OTHER' ? null : Number(l.vehicleId),
            vehicleName:
              l.vehicleId === 'OTHER'
                ? l.vehicleOtherType.trim()
                  ? `Unit Lainnya (${l.vehicleOtherType.trim()})`
                  : 'Unit Lainnya'
                : null,
            driverId: matched?.id ?? null,
            driverName: matched ? null : text || null,
            customerName: l.customerName.trim(),
            reference: hasReferenceText(reference) ? reference : null,
            destination: l.destination.trim(),
            qty: Number(l.qty),
            unit: l.unit,
            price: Number(l.price) || 0,
            shippingCostRp: Number(l.shippingCostRp) || 0
          };
        })
      };
      const isEdit = editingId !== null;
      const saved = await api<RequestRow>(isEdit ? `/service-requests/${editingId}` : '/service-requests', {
        method: isEdit ? 'PATCH' : 'POST',
        body: JSON.stringify(payload)
      });
      formOpen = false;
      if (activeDetail?.id === saved.id || activeTab === 'detail') {
        activeDetail = saved;
        invoiceCustomer = saved.customers.includes(invoiceCustomer)
          ? invoiceCustomer
          : (saved.customers[0] ?? '');
      }
      showToast(isEdit ? `${saved.requestCode} diperbarui.` : `${saved.requestCode} berhasil dibuat.`);
      await loadAll();
    } catch (err) {
      formError = err instanceof Error ? err.message : 'Gagal menyimpan.';
    } finally {
      saving = false;
    }
  }

  // ---------- Aksi ----------
  async function issueInvoice(r: RequestRow) {
    actionBusy = true;
    try {
      const updated = await api<RequestRow>(`/service-requests/${r.id}/invoice`, {
        method: 'POST',
        body: JSON.stringify({})
      });
      activeDetail = updated;
      await loadAll();
      showToast(`Invoice ${updated.invoiceNumber} diterbitkan. Rekap terkunci.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menerbitkan invoice.', 'error');
    } finally {
      actionBusy = false;
    }
  }

  function openPayModal(r: RequestRow) {
    payTarget = r;
    const paidSet = new Set((r.payments ?? []).map((p) => p.customerName));
    const firstUnpaid = r.customers.find((c) => !paidSet.has(c)) ?? '';
    payCustomer = r.customers.length === 1 ? r.customers[0] : firstUnpaid;
    payNumber = r.customers.length === 1 ? (r.paymentNumber ?? '') : '';
    payMethod = r.paymentMethod ?? 'TRANSFER';
    payDate = new Date().toISOString().slice(0, 10);
    payError = '';
  }

  async function submitMarkPaid(e: SubmitEvent) {
    e.preventDefault();
    if (!payTarget) return;
    if (payTarget.customers.length > 1 && !payCustomer) {
      payError = 'Pilih customer yang sudah membayar terlebih dahulu.';
      return;
    }
    const trimmed = payNumber.trim();
    if (!trimmed) {
      payError = 'Nomor pembayaran wajib diisi.';
      return;
    }
    payError = '';
    paying = true;
    actionBusy = true;
    try {
      const updated = await api<RequestRow>(`/service-requests/${payTarget.id}/mark-paid`, {
        method: 'POST',
        body: JSON.stringify({
          customerName: payCustomer || undefined,
          paymentNumber: trimmed,
          paymentMethod: payMethod,
          paidDate: payDate || undefined
        })
      });
      activeDetail = updated;
      if (payCustomer) invoiceCustomer = payCustomer;
      payTarget = null;
      payCustomer = '';
      payNumber = '';
      await loadAll();
      const methodLabel = PAYMENT_METHOD_LABEL[payMethod];
      showToast(
        `${payCustomer ? `${payCustomer} — ` : ''}${updated.invoiceNumber ?? updated.requestCode} ditandai lunas (${trimmed} • ${methodLabel}).`
      );
    } catch (err) {
      payError = err instanceof Error ? err.message : 'Gagal menandai lunas.';
    } finally {
      paying = false;
      actionBusy = false;
    }
  }

  function openVendorPayModal(r: RequestRow) {
    vendorPayTarget = r;
    const vItems = r.items.filter(
      (i) => !i.vehicleId && (i.plateNumber?.startsWith('Unit Lainnya') ?? false)
    );
    const totalOngkir = vItems.reduce((sum, i) => sum + (Number(i.shippingCostRp) || 0), 0);
    vpAmountRp = totalOngkir > 0 ? totalOngkir : r.totalShippingCostRp;
    vpMethod = 'CASH';
    vpVendorName = '';
    vpBankName = '';
    vpAccountNumber = '';
    vpAccountHolder = '';
    vpPaidDate = new Date().toISOString().slice(0, 10);
    vpNotes = '';
    vpError = '';
  }

  async function submitVendorPay(e: SubmitEvent) {
    e.preventDefault();
    if (!vendorPayTarget) return;
    if (!vpVendorName.trim()) {
      vpError = 'Nama rekanan wajib diisi.';
      return;
    }
    if (vpMethod === 'TRANSFER') {
      if (!vpBankName.trim() || !vpAccountNumber.trim() || !vpAccountHolder.trim()) {
        vpError = 'Nama bank, nomor rekening, dan atas nama wajib diisi untuk metode Transfer.';
        return;
      }
    }
    vpError = '';
    vpSaving = true;
    actionBusy = true;
    try {
      const updated = await api<RequestRow>(
        `/service-requests/${vendorPayTarget.id}/vendor-payment`,
        {
          method: 'POST',
          body: JSON.stringify({
            vendorName: vpVendorName.trim(),
            paymentMethod: vpMethod,
            amountRp: Number(vpAmountRp) || 0,
            bankName: vpMethod === 'TRANSFER' ? vpBankName.trim() : undefined,
            accountNumber: vpMethod === 'TRANSFER' ? vpAccountNumber.trim() : undefined,
            accountHolder: vpMethod === 'TRANSFER' ? vpAccountHolder.trim() : undefined,
            paidDate: vpPaidDate || undefined,
            notes: vpNotes.trim() || undefined
          })
        }
      );
      activeDetail = updated;
      vendorPayTarget = null;
      await loadAll();
      showToast(
        `Pembayaran ke rekanan ${vpVendorName.trim()} (${PAYMENT_METHOD_LABEL[vpMethod]}) berhasil dicatat.`
      );
    } catch (err) {
      vpError = err instanceof Error ? err.message : 'Gagal menyimpan pembayaran rekanan.';
    } finally {
      vpSaving = false;
      actionBusy = false;
    }
  }

  async function executeDelete() {
    if (!deleteTarget) return;
    deleting = true;
    try {
      await api(`/service-requests/${deleteTarget.id}`, { method: 'DELETE' });
      const code = deleteTarget.requestCode;
      if (activeDetail?.id === deleteTarget.id) {
        activeDetail = null;
        activeTab = 'list';
      }
      deleteTarget = null;
      await loadAll();
      showToast(`${code} dihapus.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus.', 'error');
      deleteTarget = null;
    } finally {
      deleting = false;
    }
  }

  async function printDoc(mode: PrintMode) {
    printMode = mode;
    await tick();
    window.print();
  }

  function onKeydown(e: KeyboardEvent) {
    if (e.key !== 'Escape') return;
    if (payTarget && !paying) payTarget = null;
    else if (deleteTarget && !deleting) deleteTarget = null;
    else if (formOpen && !saving) formOpen = false;
  }

  onMount(loadAll);
</script>

<svelte:window onkeydown={onKeydown} />
<svelte:document onselectionchange={handleReferenceSelectionChange} />
<svelte:head><title>Request Jasa — isystem trans</title></svelte:head>

{#if toast}
  <div
    transition:fly={{ y: -16, duration: 220 }}
    role={toast.type === 'success' ? 'status' : 'alert'}
    aria-live={toast.type === 'success' ? 'polite' : 'assertive'}
    class="no-print fixed top-20 right-6 z-[60] flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-medium shadow-2xl backdrop-blur-xl
      {toast.type === 'success'
        ? 'border-emerald-200/80 bg-white/95 text-emerald-700 dark:border-emerald-500/30 dark:bg-slate-900/95 dark:text-emerald-300'
        : 'border-red-200/80 bg-white/95 text-red-700 dark:border-red-500/30 dark:bg-slate-900/95 dark:text-red-300'}"
  >
    {#if toast.type === 'success'}
      <CheckCircle2 class="size-4 shrink-0 text-emerald-500" />
    {:else}
      <TriangleAlert class="size-4 shrink-0 text-red-500" />
    {/if}
    <span>{toast.message}</span>
    <button type="button" onclick={() => (toast = null)} class="ml-1 rounded-lg p-1 opacity-60 hover:opacity-100" aria-label="Tutup notifikasi">
      <X class="size-3.5" />
    </button>
  </div>
{/if}

<div class="space-y-6">
  <!-- Hero Header + Segmented Tabs (seragam dengan halaman lain) -->
  <div class="no-print relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
    <div class="pointer-events-none absolute -top-24 -right-20 size-72 rounded-full bg-brand-500/10 blur-3xl dark:bg-brand-500/15"></div>
    <div class="pointer-events-none absolute -bottom-24 left-1/3 size-64 rounded-full bg-indigo-500/10 blur-3xl dark:bg-indigo-500/15"></div>

    <div class="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
      <div class="flex items-start gap-4">
        <div class="flex size-13 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 via-brand-600 to-violet-600 text-white shadow-[0_8px_20px_-4px_rgba(37,99,235,0.5),inset_0_1px_1px_rgba(255,255,255,0.4)]">
          <FileSpreadsheet class="size-6" />
        </div>
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">Request Jasa</h2>
            <span class="hidden rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand-700 sm:inline-flex dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300">
              Rekap Permintaan Jasa Transportasi
            </span>
          </div>
          <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Catat pemakaian jasa SJT oleh customer, lalu terbitkan invoice tagihan per customer.
          </p>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2.5">
        <button type="button" onclick={loadAll} disabled={loading} title="Muat ulang data" class="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800">
          <RefreshCw class="size-4 {loading ? 'animate-spin' : ''}" />
          <span class="hidden sm:inline">Segarkan</span>
        </button>
        {#if auth.can('service_requests', 'create')}
          <button type="button" onclick={openCreate} class="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-brand-600/25 transition hover:-translate-y-0.5 hover:brightness-110">
            <Plus class="size-4" /> Buat Request Jasa
          </button>
        {/if}
      </div>
    </div>

    <div class="relative mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5 dark:border-slate-800/80">
      <div role="tablist" aria-label="Tab Request Jasa" class="inline-flex max-w-full overflow-x-auto rounded-2xl border border-slate-200/80 bg-slate-100/80 p-1.5 backdrop-blur dark:border-slate-800 dark:bg-slate-950/70">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'list'}
          onclick={() => (activeTab = 'list')}
          class="flex shrink-0 items-center gap-2.5 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200
            {activeTab === 'list'
              ? 'bg-white text-slate-900 shadow-[0_4px_12px_-2px_rgba(15,23,42,0.12)] dark:bg-gradient-to-r dark:from-brand-600/90 dark:to-violet-600/80 dark:text-white'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'}"
        >
          <ClipboardList class="size-4" />
          <span>Daftar Rekap</span>
          <span class="rounded-full px-2 py-0.5 text-xs font-bold {activeTab === 'list' ? 'bg-brand-50 text-brand-700 dark:bg-white/20 dark:text-white' : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400'}">
            {requests.length}
          </span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'detail'}
          onclick={() => {
            activeTab = 'detail';
            if (!activeDetail && requests.length > 0) void openDetail(requests[0].id);
          }}
          class="flex shrink-0 items-center gap-2.5 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200
            {activeTab === 'detail'
              ? 'bg-white text-slate-900 shadow-[0_4px_12px_-2px_rgba(15,23,42,0.12)] dark:bg-gradient-to-r dark:from-brand-600/90 dark:to-violet-600/80 dark:text-white'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'}"
        >
          <Receipt class="size-4" />
          <span>Detail, Invoice &amp; Cetak</span>
          {#if activeDetail}
            <span class="rounded-full px-2 py-0.5 font-mono text-xs font-bold {activeTab === 'detail' ? 'bg-violet-50 text-violet-700 dark:bg-white/20 dark:text-white' : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400'}">
              {activeDetail.requestCode}
            </span>
          {/if}
        </button>
      </div>
    </div>
  </div>

  {#if error}
    <div class="no-print flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
      <div class="flex items-center gap-2.5"><TriangleAlert class="size-4 shrink-0" /><span>{error}</span></div>
      <button type="button" onclick={loadAll} class="rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700">Coba lagi</button>
    </div>
  {/if}

  <!-- ============ TAB: DAFTAR ============ -->
  {#if activeTab === 'list'}
    <div in:fly={{ y: 10, duration: 220 }} class="no-print space-y-5">
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Jumlah Rekap</p>
              <p class="mt-1 text-2xl font-bold text-slate-900 dark:text-white"><NumberTicker value={kpiCount} suffix=" rekap" /></p>
            </div>
            <div class="flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><ClipboardList class="size-5" /></div>
          </div>
          <p class="mt-2 text-[11px] text-slate-400">Berikutnya: {options.nextCode || '—'}</p>
        </div>
        <div class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Total Tagihan</p>
              <p class="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400"><NumberTicker value={Math.round(kpiAmount)} prefix="Rp " /></p>
            </div>
            <div class="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"><Wallet class="size-5" /></div>
          </div>
          <p class="mt-2 text-[11px] text-slate-400">Akumulasi kolom JUMLAH</p>
        </div>
        <div class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Total Ongkir</p>
              <p class="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400"><NumberTicker value={Math.round(kpiShipping)} prefix="Rp " /></p>
            </div>
            <div class="flex size-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300"><Truck class="size-5" /></div>
          </div>
          <p class="mt-2 text-[11px] text-slate-400">Selisih tagihan − ongkir: {fmtRp(kpiAmount - kpiShipping)}</p>
        </div>
        <div class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Piutang Belum Lunas</p>
              <p class="mt-1 text-2xl font-bold text-violet-600 dark:text-violet-400"><NumberTicker value={Math.round(kpiOutstanding)} prefix="Rp " /></p>
            </div>
            <div class="flex size-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300"><TrendingUp class="size-5" /></div>
          </div>
          <p class="mt-2 text-[11px] text-slate-400">Invoice terbit, menunggu pembayaran</p>
        </div>
      </div>

      <div class="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div class="flex flex-col justify-between gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center dark:border-slate-800">
          <div class="flex flex-wrap items-center gap-1.5">
            {#each [{ k: 'ALL', l: 'Semua' }, ...STATUS_ORDER.map((s) => ({ k: s, l: STATUS_META[s].label }))] as f (f.k)}
              <button
                type="button"
                onclick={() => (statusFilter = f.k as 'ALL' | Status)}
                class="rounded-xl px-3 py-1.5 text-xs font-semibold transition
                  {statusFilter === f.k
                    ? f.k === 'ALL'
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'bg-brand-600 text-white shadow-xs shadow-brand-600/30'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'}"
              >
                {f.l}
              </button>
            {/each}
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <select bind:value={monthFilter} aria-label="Filter bulan" class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-brand-400 focus:outline-none dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200">
              <option value="ALL">Semua Bulan</option>
              {#each MONTHS as m, i (m)}<option value={String(i + 1)}>{m}</option>{/each}
            </select>
            <select bind:value={yearFilter} aria-label="Filter tahun" class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-brand-400 focus:outline-none dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200">
              <option value="ALL">Semua Tahun</option>
              {#each years as y (y)}<option value={String(y)}>{y}</option>{/each}
            </select>
            <div class="relative flex-1 sm:flex-initial">
              <Search class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
              <input bind:value={query} placeholder="Cari no. rekap, customer, tujuan, unit..." class="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-800 placeholder:text-slate-400 focus:border-brand-400 focus:bg-white focus:outline-none sm:w-72 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:focus:bg-slate-900" />
            </div>
          </div>
        </div>

        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <div tabindex="0" role="region" aria-label="Tabel daftar rekap permintaan jasa" class="max-h-[65vh] overflow-auto">
          <table class="w-full border-separate border-spacing-0 text-left text-sm">
            <thead class="sticky top-0 z-10 bg-slate-50/95 text-[11px] font-semibold tracking-wider text-slate-500 uppercase backdrop-blur dark:bg-slate-800/95 dark:text-slate-400">
              <tr>
                <th scope="col" class="border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">No. Rekap</th>
                <th scope="col" class="border-b border-slate-100 px-4 py-3.5 dark:border-slate-800">Periode</th>
                <th scope="col" class="border-b border-slate-100 px-4 py-3.5 dark:border-slate-800">Customer</th>
                <th scope="col" class="border-b border-slate-100 px-4 py-3.5 text-right dark:border-slate-800">Baris</th>
                <th scope="col" class="border-b border-slate-100 px-4 py-3.5 text-right dark:border-slate-800">Jumlah Tagihan</th>
                <th scope="col" class="border-b border-slate-100 px-4 py-3.5 text-right dark:border-slate-800">Ongkir</th>
                <th scope="col" class="border-b border-slate-100 px-4 py-3.5 dark:border-slate-800">Status</th>
                <th scope="col" class="border-b border-slate-100 px-5 py-3.5 text-right dark:border-slate-800">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800/80">
              {#if loading}
                <tr><td colspan="8" class="px-4 py-16 text-center text-slate-400"><LoaderCircle class="mx-auto mb-2.5 size-7 animate-spin text-brand-500" /><p class="text-sm font-medium">Memuat data...</p></td></tr>
              {:else if filtered.length === 0}
                <tr>
                  <td colspan="8" class="px-4 py-16 text-center">
                    <div class="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800"><Inbox class="size-6" /></div>
                    <p class="text-sm font-semibold text-slate-700 dark:text-slate-200">{requests.length === 0 ? 'Belum ada request jasa' : 'Tidak ada data yang cocok'}</p>
                    <p class="mt-1 text-xs text-slate-400">{requests.length === 0 ? 'Klik "Buat Request Jasa" untuk membuat rekap pertama.' : 'Ubah filter atau kata kunci pencarian.'}</p>
                  </td>
                </tr>
              {:else}
                {#each filtered as r (r.id)}
                  {@const st = STATUS_META[r.status]}
                  {@const ps = getPaymentSummary(r)}
                  <tr class="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td class="border-b border-slate-100 px-5 py-3.5 whitespace-nowrap dark:border-slate-800/80">
                      <button type="button" onclick={() => openDetail(r.id)} class="font-mono text-sm font-bold text-brand-600 hover:underline dark:text-brand-400">{r.requestCode}</button>
                      {#if r.invoiceNumber}<p class="font-mono text-[11px] text-slate-400">{r.invoiceNumber}</p>{/if}
                    </td>
                    <td class="border-b border-slate-100 px-4 py-3.5 whitespace-nowrap dark:border-slate-800/80">
                      <p class="font-medium text-slate-800 dark:text-slate-100">{MONTHS[r.periodMonth - 1]} {r.requestYear}</p>
                      <p class="text-[11px] text-slate-400">Tgl {fmtDate(r.requestDate)}</p>
                    </td>
                    <td class="border-b border-slate-100 px-4 py-3.5 dark:border-slate-800/80">
                      <p class="max-w-[260px] truncate font-medium text-slate-800 dark:text-slate-100" title={r.customers.join(', ')}>{r.customers[0] ?? '—'}</p>
                      {#if r.customers.length > 1}<p class="text-[11px] text-slate-400">+{r.customers.length - 1} customer lain</p>{/if}
                    </td>
                    <td class="border-b border-slate-100 px-4 py-3.5 text-right tabular-nums dark:border-slate-800/80">{r.itemCount}</td>
                    <td class="border-b border-slate-100 px-4 py-3.5 text-right font-semibold whitespace-nowrap tabular-nums text-slate-900 dark:border-slate-800/80 dark:text-white">{fmtRp(r.totalAmountRp)}</td>
                    <td class="border-b border-slate-100 px-4 py-3.5 text-right whitespace-nowrap tabular-nums text-slate-600 dark:border-slate-800/80 dark:text-slate-300">{fmtRp(r.totalShippingCostRp)}</td>
                    <td class="border-b border-slate-100 px-4 py-3.5 whitespace-nowrap dark:border-slate-800/80">
                      {#if ps.isPartial}
                        <span class="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
                          <span class="size-1.5 rounded-full bg-amber-500"></span>{ps.paid} Lunas, {ps.unpaid} Belum Lunas
                        </span>
                      {:else}
                        <span class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold {st.badge}"><span class="size-1.5 rounded-full {st.dot}"></span>{st.label}</span>
                      {/if}
                    </td>
                    <td class="border-b border-slate-100 px-5 py-3.5 text-right whitespace-nowrap dark:border-slate-800/80">
                      <div class="inline-flex items-center gap-1.5">
                        <button type="button" disabled={loadingDetailId !== null} aria-busy={loadingDetailId === r.id} onclick={() => openDetail(r.id)} title={loadingDetailId === r.id ? 'Memuat detail...' : 'Lihat detail, invoice & cetak'} aria-label={loadingDetailId === r.id ? 'Memuat detail' : 'Lihat detail'} class="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:-translate-y-0.5 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-600 disabled:cursor-wait disabled:opacity-80 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300">
                          {#if loadingDetailId === r.id}<LoaderCircle class="size-4 animate-spin text-brand-500" />{:else}<Eye class="size-4" />{/if}
                        </button>
                        {#if r.status === 'DRAFT' && auth.can('service_requests', 'edit')}
                          <button type="button" onclick={() => openEdit(r)} title="Edit rekap" aria-label="Edit rekap" class="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:-translate-y-0.5 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-600 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300"><Pencil class="size-4" /></button>
                        {/if}
                        {#if r.status === 'DRAFT' && auth.can('service_requests', 'delete')}
                          <button type="button" onclick={() => (deleteTarget = r)} title="Hapus draft" aria-label="Hapus draft" class="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-500 transition hover:-translate-y-0.5 hover:border-red-300 hover:bg-red-50 hover:text-red-600 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-400"><Trash2 class="size-4" /></button>
                        {/if}
                      </div>
                    </td>
                  </tr>
                {/each}
              {/if}
            </tbody>
          </table>
        </div>
        <div class="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <span>Menampilkan {filtered.length} dari {requests.length} rekap</span>
          <span>Klik no. rekap untuk membuka detail &amp; invoice</span>
        </div>
      </div>
    </div>

  <!-- ============ TAB: DETAIL ============ -->
  {:else}
    <div in:fly={{ y: 10, duration: 220 }} class="space-y-5">
      {#if !activeDetail}
        <div class="no-print flex flex-col items-center justify-center rounded-3xl border border-slate-200/80 bg-white py-20 text-center dark:border-slate-800 dark:bg-slate-900">
          <div class="mb-3 flex size-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800"><FileSpreadsheet class="size-7" /></div>
          <p class="text-base font-semibold text-slate-700 dark:text-slate-200">Pilih rekap untuk melihat detail</p>
          <button type="button" onclick={() => (activeTab = 'list')} class="mt-4 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700">Kembali ke Daftar Rekap</button>
        </div>
      {:else}
        {@const d = activeDetail}
        {@const st = STATUS_META[d.status]}
        {@const ps = getPaymentSummary(d)}
        {@const stepIdx = ps.isPartial ? 1 : STATUS_ORDER.indexOf(d.status)}

        <!-- Action strip -->
        <div class="no-print rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div class="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div class="flex flex-wrap items-center gap-3">
              <select value={String(d.id)} onchange={(e) => openDetail(Number(e.currentTarget.value))} aria-label="Pilih rekap aktif" class="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 font-mono text-sm font-bold text-slate-900 focus:border-brand-400 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white">
                {#each requests as item (item.id)}
                  <option value={String(item.id)}>{item.requestCode} — {MONTHS[item.periodMonth - 1]} {item.requestYear}</option>
                {/each}
              </select>
              {#if ps.isPartial}
                <span class="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
                  <span class="size-1.5 rounded-full bg-amber-500"></span>{ps.paid} Lunas, {ps.unpaid} Belum Lunas
                </span>
              {:else}
                <span class="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold {st.badge}"><span class="size-1.5 rounded-full {st.dot}"></span>{st.label}</span>
              {/if}
              {#if d.status === 'PAID' && d.paymentNumber}
                <span class="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-mono text-xs font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <BadgeCheck class="size-3.5" /> No. Bayar: {d.paymentNumber}{#if d.paymentMethod} • {PAYMENT_METHOD_LABEL[d.paymentMethod]}{/if}
                </span>
              {/if}
            </div>

            <div class="flex flex-wrap items-center gap-2">
              {#if d.status === 'DRAFT' && auth.can('service_requests', 'edit')}
                <button type="button" onclick={() => openEdit(d)} class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"><Pencil class="size-3.5" /> Edit</button>
              {/if}
              {#if d.status === 'DRAFT' && auth.can('service_requests', 'approve')}
                <button type="button" disabled={actionBusy} onclick={() => issueInvoice(d)} class="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-sky-700 disabled:opacity-60">
                  {#if actionBusy}<LoaderCircle class="size-3.5 animate-spin" />{:else}<Receipt class="size-3.5" />{/if} Terbitkan Invoice
                </button>
              {/if}
              {#if ps.canMarkPaid && auth.can('service_requests', 'approve')}
                <button type="button" disabled={actionBusy} onclick={() => openPayModal(d)} class="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60">
                  {#if actionBusy}<LoaderCircle class="size-3.5 animate-spin" />{:else}<BadgeCheck class="size-3.5" />{/if} Tandai Lunas
                </button>
              {/if}
              {#if d.status === 'PAID' || (d.payments?.length ?? 0) > 0}
                <button
                  type="button"
                  disabled={d.customers.length > 1 && !ps.paidNames.has(invoiceCustomer)}
                  title={d.customers.length > 1 && !ps.paidNames.has(invoiceCustomer) ? 'Customer ini belum lunas' : 'Cetak bukti pembayaran customer terpilih'}
                  onclick={() => printDoc('receipt')}
                  class="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                >
                  <Printer class="size-3.5" /> Cetak Bukti Pembayaran
                </button>
                {#if hasVendorItems && auth.can('service_requests', 'approve') && !activeVendorPayment}
                  <button type="button" disabled={actionBusy} onclick={() => openVendorPayModal(d)} class="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-amber-700 disabled:opacity-60">
                    <Wallet class="size-3.5" /> Bayar Rekanan
                  </button>
                {/if}
                {#if activeVendorPayment}
                  <button type="button" onclick={() => printDoc('vendor-receipt')} class="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
                    <Printer class="size-3.5" /> Bukti Bayar Rekanan
                  </button>
                {/if}
              {/if}
              <button type="button" onclick={() => printDoc('rekap')} class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"><Printer class="size-3.5 text-brand-600" /> Cetak Rekap</button>
            </div>
          </div>

          <!-- Stepper -->
          <div class="mt-5 grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            {#each STATUS_ORDER as step, idx (step)}
              {@const done = idx < stepIdx}
              {@const current = idx === stepIdx}
              <div class="flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold
                {current ? 'border-brand-300 bg-brand-50/80 text-brand-700 dark:border-brand-500/40 dark:bg-brand-500/15 dark:text-brand-300' : done ? 'border-emerald-200/80 bg-emerald-50/50 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300' : 'border-slate-100 bg-slate-50/60 text-slate-400 dark:border-slate-800 dark:bg-slate-800/40'}">
                <span class="flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold {current ? 'bg-brand-600 text-white' : done ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-400'}">
                  {#if done}<Check class="size-3" />{:else}{idx + 1}{/if}
                </span>
                <span class="truncate">{STATUS_META[step].label}</span>
              </div>
            {/each}
          </div>

          <!-- Invoice per customer -->
          <div class="mt-4 flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 sm:flex-row sm:items-end sm:justify-between dark:border-slate-800 dark:bg-slate-800/40">
            <div class="grow">
              <label for="inv-customer" class="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300"><Users class="size-3.5" /> Invoice untuk Customer</label>
              <select id="inv-customer" bind:value={invoiceCustomer} class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-400 focus:outline-none sm:max-w-md dark:border-slate-700 dark:bg-slate-900 dark:text-white">
                {#each detailCustomers as c (c)}
                  <option value={c}>
                    {c}{d.status !== 'DRAFT' && detailCustomers.length > 1 ? (ps.paidNames.has(c) ? ' (Lunas)' : ' (Belum Lunas)') : ''}
                  </option>
                {/each}
              </select>
              <p class="mt-1 text-[11px] text-slate-400">{invoiceItems.length} baris • Total {fmtRp(invoiceTotal)}</p>
            </div>
            <button
              type="button"
              disabled={d.status === 'DRAFT'}
              onclick={() => printDoc('invoice')}
              title={d.status === 'DRAFT' ? 'Terbitkan invoice terlebih dahulu' : 'Cetak invoice customer terpilih'}
              class="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-brand-600 dark:hover:bg-brand-700"
            >
              <Printer class="size-3.5" /> Cetak Invoice
            </button>
          </div>
        </div>

        <!-- Rekap table (mirror layout Excel) -->
        <div class="no-print overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div class="border-b border-slate-100 px-5 py-4 text-center dark:border-slate-800">
            <p class="text-[11px] font-bold tracking-widest text-slate-400 uppercase">Bulan {MONTHS[d.periodMonth - 1]} {d.requestYear}</p>
            <h3 class="text-base font-extrabold tracking-wide text-slate-900 uppercase dark:text-white">Rekap Permintaan Jasa Transportasi</h3>
            <p class="font-mono text-sm font-semibold text-brand-600 dark:text-brand-400">{d.requestCode}</p>
          </div>
          <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
          <div tabindex="0" role="region" aria-label="Rincian rekap permintaan jasa" class="overflow-x-auto">
            <table class="w-full min-w-[1100px] text-left text-xs">
              <thead class="bg-slate-50 text-[11px] font-bold tracking-wide text-slate-600 uppercase dark:bg-slate-800/60 dark:text-slate-300">
                <tr>
                  <th class="px-3 py-3 text-center">No</th>
                  <th class="px-3 py-3">Tgl. Pergi</th>
                  <th class="px-3 py-3">Tgl. Tiba</th>
                  <th class="px-3 py-3">Unit</th>
                  <th class="px-3 py-3">Driver</th>
                  <th class="px-3 py-3">Customer</th>
                  <th class="px-3 py-3">Referensi</th>
                  <th class="px-3 py-3">Tujuan</th>
                  <th class="px-3 py-3 text-right">Qty</th>
                  <th class="px-3 py-3">Satuan</th>
                  <th class="px-3 py-3 text-right">Harga</th>
                  <th class="px-3 py-3 text-right">Jumlah</th>
                  <th class="px-3 py-3 text-right">Ongkir</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                {#each d.items as it (it.id)}
                  <tr class="align-top hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td class="px-3 py-2.5 text-center text-slate-400">{it.lineNo}</td>
                    <td class="px-3 py-2.5 whitespace-nowrap">{fmtDate(it.departDate)}</td>
                    <td class="px-3 py-2.5 whitespace-nowrap">{fmtDate(it.arrivalDate)}</td>
                    <td class="px-3 py-2.5 font-mono font-semibold whitespace-nowrap">{it.plateNumber ?? '—'}</td>
                    <td class="px-3 py-2.5 whitespace-nowrap">{it.driverName ?? '—'}</td>
                    <td class="px-3 py-2.5 font-semibold text-slate-800 dark:text-slate-100">{it.customerName}</td>
                    <td class="max-w-[260px] px-3 py-2.5 text-slate-500 dark:text-slate-400">
                      {#if it.reference}<div class="reference-content">{@html sanitizeReferenceHtml(it.reference)}</div>{:else}—{/if}
                    </td>
                    <td class="px-3 py-2.5">{it.destination}</td>
                    <td class="px-3 py-2.5 text-right tabular-nums">{fmtNum(it.qty)}</td>
                    <td class="px-3 py-2.5">{it.unit}</td>
                    <td class="px-3 py-2.5 text-right whitespace-nowrap tabular-nums">{fmtRp(it.price)}</td>
                    <td class="px-3 py-2.5 text-right font-semibold whitespace-nowrap tabular-nums text-slate-900 dark:text-white">{fmtRp(it.amountRp)}</td>
                    <td class="px-3 py-2.5 text-right whitespace-nowrap tabular-nums text-slate-600 dark:text-slate-300">{fmtRp(it.shippingCostRp)}</td>
                  </tr>
                {/each}
              </tbody>
              <tfoot class="bg-slate-50 font-bold dark:bg-slate-800/60">
                <tr>
                  <td colspan="11" class="px-3 py-3 text-right tracking-wide uppercase">Total</td>
                  <td class="px-3 py-3 text-right whitespace-nowrap tabular-nums text-emerald-600 dark:text-emerald-400">{fmtRp(d.totalAmountRp)}</td>
                  <td class="px-3 py-3 text-right whitespace-nowrap tabular-nums text-amber-600 dark:text-amber-400">{fmtRp(d.totalShippingCostRp)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          {#if d.notes}
            <p class="border-t border-slate-100 px-5 py-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400"><span class="font-semibold">Catatan:</span> {d.notes}</p>
          {/if}
        </div>

        <!-- Riwayat Aktivitas -->
        {@const timeline = getTimeline(d)}
        <div class="no-print overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
            <div class="flex items-center gap-2.5">
              <div class="flex size-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                <History class="size-4" />
              </div>
              <div>
                <h3 class="text-sm font-bold text-slate-900 dark:text-white">Riwayat Aktivitas</h3>
                <p class="text-[11px] text-slate-400">Jejak pembuatan, perubahan data, penerbitan invoice, hingga pelunasan</p>
              </div>
            </div>
            <span class="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {timeline.length} aktivitas
            </span>
          </div>
          <div class="p-5">
            <ol class="relative space-y-5 border-l-2 border-slate-200 pl-6 dark:border-slate-700/80">
              {#each timeline as h (h.id)}
                {@const meta = HISTORY_META[h.action]}
                <li class="relative">
                  <span class="absolute -left-[35px] flex size-6 items-center justify-center rounded-full shadow-xs ring-4 ring-white dark:ring-slate-900 {meta.dot}">
                    {#if h.action === 'CREATED'}
                      <Plus class="size-3" />
                    {:else if h.action === 'UPDATED'}
                      <Pencil class="size-3" />
                    {:else if h.action === 'INVOICED'}
                      <Receipt class="size-3" />
                    {:else}
                      <BadgeCheck class="size-3" />
                    {/if}
                  </span>
                  <div class="flex flex-col gap-1.5 rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 sm:flex-row sm:items-start sm:justify-between dark:border-slate-800 dark:bg-slate-800/40">
                    <div class="min-w-0 space-y-1">
                      <div class="flex flex-wrap items-center gap-2">
                        <span class="inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold {meta.badge}">
                          {meta.label}
                        </span>
                        {#if h.referenceNumber}
                          <span class="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                            {h.referenceNumber}
                          </span>
                        {/if}
                      </div>
                      <p class="text-xs leading-relaxed text-slate-700 dark:text-slate-200">{h.description}</p>
                      <p class="inline-flex items-center gap-1 text-[11px] text-slate-400">
                        <User class="size-3" />
                        <span>{h.actor?.name ?? 'Sistem'}</span>
                      </p>
                    </div>
                    <time class="shrink-0 text-[11px] font-medium whitespace-nowrap text-slate-400">
                      {fmtDateTime(h.createdAt)}
                    </time>
                  </div>
                </li>
              {/each}
            </ol>
          </div>
        </div>

        <!-- ============ AREA CETAK (hanya tampil saat print) ============ -->
        <div class="hidden text-black print:block {printMode === 'rekap' ? 'print-rekap' : printMode === 'receipt' || printMode === 'vendor-receipt' ? 'print-receipt' : 'print-invoice'}">
          {#if printMode !== 'receipt' && printMode !== 'vendor-receipt'}
            <div class="border-b-2 border-black pb-2">
              <h1 class="text-base font-extrabold tracking-wide uppercase">{COMPANY.name}</h1>
              <p class="text-[11px]">{COMPANY.address}</p>
              <p class="text-[11px]">{COMPANY.phone}</p>
            </div>
          {/if}

          {#if printMode === 'rekap'}
            <div class="my-3 text-center">
              <h2 class="text-sm font-extrabold tracking-wide uppercase underline">Rekap Permintaan Jasa Transportasi</h2>
              <p class="font-mono text-xs font-semibold">{d.requestCode}</p>
            </div>
            <table class="w-full border-collapse border border-black text-[9.5px]">
              <thead>
                <tr class="bg-slate-100">
                  {#each ['No', 'Tgl. Pergi', 'Tgl. Tiba', 'Unit', 'Driver', 'Customer', 'Referensi', 'Tujuan', 'Qty', 'Satuan', 'Harga', 'Jumlah', 'Ongkir'] as h (h)}
                    <th class="border border-black px-1 py-1 text-left">{h}</th>
                  {/each}
                </tr>
              </thead>
              <tbody>
                {#each d.items as it (it.id)}
                  <tr class="align-top">
                    <td class="border border-black px-1 py-0.5 text-center">{it.lineNo}</td>
                    <td class="border border-black px-1 py-0.5 whitespace-nowrap">{fmtDate(it.departDate)}</td>
                    <td class="border border-black px-1 py-0.5 whitespace-nowrap">{fmtDate(it.arrivalDate)}</td>
                    <td class="border border-black px-1 py-0.5 whitespace-nowrap">{it.plateNumber ?? '-'}</td>
                    <td class="border border-black px-1 py-0.5">{it.driverName ?? '-'}</td>
                    <td class="border border-black px-1 py-0.5">{it.customerName}</td>
                    <td class="border border-black px-1 py-0.5">
                      {#if it.reference}<div class="reference-content">{@html sanitizeReferenceHtml(it.reference)}</div>{:else}-{/if}
                    </td>
                    <td class="border border-black px-1 py-0.5">{it.destination}</td>
                    <td class="border border-black px-1 py-0.5 text-right">{fmtNum(it.qty)}</td>
                    <td class="border border-black px-1 py-0.5">{it.unit}</td>
                    <td class="border border-black px-1 py-0.5 text-right whitespace-nowrap">{fmtRp(it.price)}</td>
                    <td class="border border-black px-1 py-0.5 text-right whitespace-nowrap">{fmtRp(it.amountRp)}</td>
                    <td class="border border-black px-1 py-0.5 text-right whitespace-nowrap">{fmtRp(it.shippingCostRp)}</td>
                  </tr>
                {/each}
              </tbody>
              <tfoot>
                <tr class="bg-slate-100 font-bold">
                  <td colspan="11" class="border border-black px-1 py-1 text-right">TOTAL</td>
                  <td class="border border-black px-1 py-1 text-right whitespace-nowrap">{fmtRp(d.totalAmountRp)}</td>
                  <td class="border border-black px-1 py-1 text-right whitespace-nowrap">{fmtRp(d.totalShippingCostRp)}</td>
                </tr>
              </tfoot>
            </table>
            <div class="mt-8 grid grid-cols-3 gap-8 text-center text-[10.5px]">
              <div><p>DI BUAT</p><div class="h-14"></div><p class="font-bold underline">KHAMIM TOHA</p></div>
              <div><p>DI SETUJUI</p><div class="h-14"></div><p class="font-bold underline">VICTOR P. S.</p></div>
              <div><p>DI KETAHUI</p><div class="h-14"></div><p class="font-bold underline">MAYA ASTUTI</p></div>
            </div>
          {:else if printMode === 'invoice'}
            <div class="my-3 flex items-start justify-between">
              <div>
                <h2 class="text-lg font-extrabold tracking-wide uppercase">Invoice</h2>
                <p class="font-mono text-xs font-semibold">No. {d.invoiceNumber ?? d.requestCode}{invoiceSuffix}</p>
              </div>
              <div class="text-right text-[11px]">
                <p>Tanggal: {fmtLongDate(d.invoiceDate ?? d.requestDate)}</p>
                <p>Ref. Rekap: {d.requestCode}</p>
              </div>
            </div>
            <div class="mb-3 text-[11px]">
              <p class="font-semibold">Kepada Yth.</p>
              <p class="text-xs font-bold uppercase">{invoiceCustomer}</p>
            </div>
            <table class="w-full border-collapse border border-black text-[10px]">
              <thead>
                <tr class="bg-slate-100">
                  <th class="w-px border border-black px-1.5 py-1 text-center whitespace-nowrap">No</th>
                  <th class="w-px border border-black px-1.5 py-1 text-left whitespace-nowrap">Tanggal</th>
                  <th class="border border-black px-1.5 py-1 text-left">Tujuan / Referensi</th>
                  <th class="w-px border border-black px-1.5 py-1 text-right whitespace-nowrap">Qty</th>
                  <th class="w-px border border-black px-1.5 py-1 text-right whitespace-nowrap">Harga Satuan</th>
                  <th class="w-px border border-black px-1.5 py-1 text-right whitespace-nowrap">Jumlah</th>
                </tr>
              </thead>
              <tbody>
                {#each invoiceItems as it, i (it.id)}
                  <tr class="align-top">
                    <td class="w-px border border-black px-1.5 py-1 text-center whitespace-nowrap">{i + 1}</td>
                    <td class="w-px border border-black px-1.5 py-1 whitespace-nowrap">{fmtDate(it.departDate)}</td>
                    <td class="border border-black px-1.5 py-1">
                      <p class="font-semibold">{it.destination}</p>
                      {#if it.reference}<div class="reference-content text-[9px] text-slate-600">{@html sanitizeReferenceHtml(it.reference)}</div>{/if}
                    </td>
                    <td class="w-px border border-black px-1.5 py-1 text-right whitespace-nowrap">{fmtNum(it.qty)} {it.unit}</td>
                    <td class="w-px border border-black px-1.5 py-1 text-right whitespace-nowrap">{fmtRp(it.price)}</td>
                    <td class="w-px border border-black px-1.5 py-1 text-right whitespace-nowrap">{fmtRp(it.amountRp)}</td>
                  </tr>
                {/each}
              </tbody>
              <tfoot>
                <tr class="font-semibold">
                  <td colspan="5" class="border border-black px-1.5 py-1 text-right">TOTAL JUMLAH</td>
                  <td class="w-px border border-black px-1.5 py-1 text-right whitespace-nowrap">{fmtRp(invoiceTotal)}</td>
                </tr>
                <tr class="font-semibold">
                  <td colspan="5" class="border border-black px-1.5 py-1 text-right">PPh - Pasal 4 ({fmtNum(invoicePphPercent)}%)</td>
                  <td class="w-px border border-black px-1.5 py-1 text-right whitespace-nowrap">{fmtRp(invoicePphAmount)}</td>
                </tr>
                <tr class="bg-slate-100 font-bold">
                  <td colspan="5" class="border border-black px-1.5 py-1 text-right">TOTAL TAGIHAN</td>
                  <td class="w-px border border-black px-1.5 py-1 text-right whitespace-nowrap">{fmtRp(invoiceGrandTotal)}</td>
                </tr>
              </tfoot>
            </table>
            <p class="mt-2 text-[11px] italic"><span class="font-semibold not-italic">Terbilang:</span> {terbilang(invoiceGrandTotal)}</p>
            <div class="mt-4 rounded border border-slate-400 p-2.5 text-[10px] leading-relaxed">
              <p class="font-bold uppercase">Metode Pembayaran:</p>
              <p class="mt-1"><span class="font-semibold">Cash:</span> Bisa datang langsung ke Office PT. SEMESTA JAYA TRANSPORT, Jalan. Sentosa No. 91B RT. 35 Kel. Sungai Pinang Dalam, Kec. Sungai Pinang Kota Samarinda Provinsi Kalimantan Timur.</p>
              <p class="mt-1"><span class="font-semibold">Transfer ke:</span> PT. SEMESTA JAYA TRANSPORT, Bank BCA Cabang Slamet Riyadi, Samarinda, No. Rekening <span class="font-mono font-bold">513-5309009</span>.</p>
              <p class="mt-1">Konfirmasi pembayaran harap menghubungi <span class="font-semibold">0821 5628 6588</span> a/n Maya Astuti atau <span class="font-semibold">0852 4972 1123</span> a/n Victor Prawira Siregar.</p>
              <p class="mt-2 border-t border-slate-300 pt-1.5">Untuk pertanyaan lebih lanjut dapat menghubungi: <span class="font-semibold">0821 5628 6588</span> a/n Maya Astuti.</p>
            </div>
            <div class="mt-10 grid grid-cols-2 text-center text-[10.5px]">
              <div></div>
              <div><p>Samarinda, {fmtLongDate(d.invoiceDate ?? d.requestDate)}</p><p>Hormat kami,</p><div class="h-16"></div><p class="font-bold underline">{COMPANY.name}</p></div>
            </div>
          {:else if printMode === 'receipt'}
            <!-- BUKTI PEMBAYARAN / OFFICIAL RECEIPT -->
            <div class="flex w-full flex-col bg-white text-slate-900 print:m-0 print:min-h-[250mm] print:rounded-none print:border-0 print:p-0">
              <!-- Kop Surat & Judul -->
              <div class="flex items-start justify-between border-b-2 border-slate-900 pb-4">
                <div>
                  <h1 class="text-base font-black tracking-wide text-slate-900 uppercase">{COMPANY.name}</h1>
                  <p class="mt-0.5 text-[10.5px] font-medium text-slate-600">Jasa Transportasi &amp; Logistik</p>
                  <p class="mt-1 text-[10px] text-slate-600">{COMPANY.address}</p>
                  <p class="text-[10px] text-slate-600">{COMPANY.phone}</p>
                </div>
                <div class="text-right">
                  <p class="text-lg font-black tracking-wider text-slate-900 uppercase">Bukti Pembayaran</p>
                  <p class="text-[9.5px] font-semibold tracking-[0.2em] text-slate-500 uppercase">Official Payment Receipt</p>
                  <div class="mt-2 inline-block rounded border-2 border-emerald-700 px-3 py-0.5 text-[11px] font-black tracking-[0.22em] text-emerald-700 uppercase">
                    LUNAS
                  </div>
                </div>
              </div>

              <!-- Info Transaksi -->
              <div class="mt-4 grid grid-cols-2 gap-4 rounded border border-slate-200 bg-slate-50 p-3.5 text-[10.5px]">
                <div class="space-y-1.5">
                  <div class="flex gap-2">
                    <span class="w-32 shrink-0 text-slate-500">No. Pembayaran</span>
                    <span class="font-mono font-bold text-slate-900">: {receiptPayment?.paymentNumber ?? (d.customers.length <= 1 ? d.paymentNumber : '—') ?? '—'}</span>
                  </div>
                  <div class="flex gap-2">
                    <span class="w-32 shrink-0 text-slate-500">Tanggal Bayar</span>
                    <span class="font-semibold text-slate-900">: {receiptPayment?.paidDate || d.customers.length <= 1 ? fmtLongDate(receiptPayment?.paidDate ?? d.paidDate ?? d.requestDate) : '—'}</span>
                  </div>
                  <div class="flex gap-2">
                    <span class="w-32 shrink-0 text-slate-500">Metode Pembayaran</span>
                    <span class="font-bold text-slate-900">: {receiptPayment?.paymentMethod ? PAYMENT_METHOD_LABEL[receiptPayment.paymentMethod] : d.customers.length <= 1 && d.paymentMethod ? PAYMENT_METHOD_LABEL[d.paymentMethod] : '—'}</span>
                  </div>
                </div>
                <div class="space-y-1.5">
                  <div class="flex gap-2">
                    <span class="w-32 shrink-0 text-slate-500">No. Invoice</span>
                    <span class="font-mono font-bold text-slate-900">: {d.invoiceNumber ?? d.requestCode}</span>
                  </div>
                  <div class="flex gap-2">
                    <span class="w-32 shrink-0 text-slate-500">Ref. Rekap</span>
                    <span class="font-mono font-semibold text-slate-900">: {d.requestCode}</span>
                  </div>
                  <div class="flex gap-2">
                    <span class="w-32 shrink-0 text-slate-500">Periode Layanan</span>
                    <span class="font-semibold text-slate-900">: {MONTHS[d.periodMonth - 1]} {d.requestYear}</span>
                  </div>
                </div>
              </div>

              <!-- Diterima Dari & Terbilang -->
              <div class="mt-4 space-y-2.5 text-[11px]">
                <div class="flex items-start border-b border-dashed border-slate-300 pb-2">
                  <span class="w-40 shrink-0 font-semibold text-slate-600">Telah diterima dari</span>
                  <span class="grow font-bold text-slate-900 uppercase">: {d.customers.length > 1 && invoiceCustomer ? invoiceCustomer : d.customers.join(', ')}</span>
                </div>
                <div class="flex items-start border-b border-dashed border-slate-300 pb-2">
                  <span class="w-40 shrink-0 font-semibold text-slate-600">Uang sejumlah</span>
                  <span class="grow font-semibold italic text-slate-800">: {terbilang(receiptGrandTotal)}</span>
                </div>
                <div class="flex items-center justify-between rounded border border-slate-900 bg-slate-900/5 px-4 py-2.5">
                  <span class="text-[11px] font-bold tracking-wider text-slate-700 uppercase">Jumlah Diterima</span>
                  <span class="font-mono text-lg font-black text-slate-900">{fmtRp(receiptGrandTotal)}</span>
                </div>
              </div>

              <!-- Rincian Pembayaran -->
              <div class="mt-4">
                <p class="mb-1.5 text-[10px] font-bold tracking-wider text-slate-600 uppercase">Untuk Pembayaran Jasa Transportasi:</p>
                <table class="w-full border-collapse border border-slate-400 text-[9.5px]">
                  <thead>
                    <tr class="bg-slate-100 text-slate-800">
                      <th class="border border-slate-400 px-1.5 py-1 text-center">No</th>
                      <th class="border border-slate-400 px-1.5 py-1 text-left">Tanggal</th>
                      <th class="border border-slate-400 px-1.5 py-1 text-left">Tujuan / Referensi</th>
                      <th class="border border-slate-400 px-1.5 py-1 text-right">Qty</th>
                      <th class="border border-slate-400 px-1.5 py-1 text-right">Harga Satuan</th>
                      <th class="border border-slate-400 px-1.5 py-1 text-right">Jumlah</th>
                    </tr>
                  </thead>
                  <tbody>
                    {#each receiptItems as it, i (it.id)}
                      <tr class="align-top">
                        <td class="border border-slate-400 px-1.5 py-1 text-center">{i + 1}</td>
                        <td class="border border-slate-400 px-1.5 py-1 whitespace-nowrap">{fmtDate(it.departDate)}</td>
                        <td class="border border-slate-400 px-1.5 py-1">
                          <p class="font-semibold">{it.destination}</p>
                          {#if it.reference}<div class="reference-content text-[9px] text-slate-600">{@html sanitizeReferenceHtml(it.reference)}</div>{/if}
                        </td>
                        <td class="border border-slate-400 px-1.5 py-1 text-right whitespace-nowrap">{fmtNum(it.qty)} {it.unit}</td>
                        <td class="border border-slate-400 px-1.5 py-1 text-right whitespace-nowrap">{fmtRp(it.price)}</td>
                        <td class="border border-slate-400 px-1.5 py-1 text-right whitespace-nowrap font-semibold">{fmtRp(it.amountRp)}</td>
                      </tr>
                    {/each}
                  </tbody>
                  <tfoot>
                    <tr class="font-semibold">
                      <td colspan="5" class="border border-slate-400 px-1.5 py-1 text-right uppercase">Total Jumlah</td>
                      <td class="border border-slate-400 px-1.5 py-1 text-right whitespace-nowrap">{fmtRp(receiptSubtotal)}</td>
                    </tr>
                    <tr class="font-semibold">
                      <td colspan="5" class="border border-slate-400 px-1.5 py-1 text-right">PPh - Pasal 4 ({fmtNum(receiptPphPercent)}%)</td>
                      <td class="border border-slate-400 px-1.5 py-1 text-right whitespace-nowrap">{fmtRp(receiptPphAmount)}</td>
                    </tr>
                    <tr class="bg-slate-100 font-bold">
                      <td colspan="5" class="border border-slate-400 px-1.5 py-1.5 text-right uppercase">Total Tagihan</td>
                      <td class="border border-slate-400 px-1.5 py-1.5 text-right whitespace-nowrap">{fmtRp(receiptGrandTotal)}</td>
                    </tr>
                    <tr class="bg-slate-200 font-black">
                      <td colspan="5" class="border border-slate-400 px-1.5 py-1.5 text-right uppercase">Total Dibayar</td>
                      <td class="border border-slate-400 px-1.5 py-1.5 text-right whitespace-nowrap">{fmtRp(receiptGrandTotal)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {#if d.notes}
                <div class="mt-3 rounded border border-slate-200 bg-slate-50 px-3 py-2 text-[9.5px] text-slate-700">
                  <span class="font-bold">Catatan:</span> {d.notes}
                </div>
              {/if}

              <!-- Tanda Tangan -->
              <div class="mt-8 grid grid-cols-2 gap-8 text-center text-[10.5px]">
                <div>
                  <p class="text-slate-600">Diserahkan oleh,</p>
                  <p class="font-semibold text-slate-800">Pihak Pembayar / Customer</p>
                  <div class="h-16"></div>
                  <p class="mx-auto w-48 border-t border-slate-800 pt-1 text-[10px] text-slate-500">( .......................................... )</p>
                </div>
                <div>
                  <p class="text-slate-600">Samarinda, {fmtLongDate(d.paidDate ?? d.requestDate)}</p>
                  <p class="font-semibold text-slate-800">Diterima oleh, {COMPANY.name}</p>
                  <div class="h-16"></div>
                  <p class="mx-auto w-52 border-t border-slate-800 pt-1 font-bold text-slate-900">{auth.user?.name ?? 'Admin'}</p>
                  <p class="text-[9.5px] font-medium text-slate-600">{getRoleLabel(auth.user?.role)}</p>
                </div>
              </div>

              <!-- Footer Dokumen -->
              <div class="mt-auto flex items-center justify-between border-t border-slate-200 pt-2 text-[8.5px] text-slate-400">
                <span>Dokumen ini merupakan bukti pembayaran resmi yang sah dari {COMPANY.name}.</span>
                <span class="font-mono">Dicetak: {fmtDateTime(new Date().toISOString())}</span>
              </div>
            </div>
          {:else if printMode === 'vendor-receipt' && activeVendorPayment}
            <!-- BUKTI PEMBAYARAN REKANAN / VENDOR PERORANGAN -->
            <div class="flex w-full flex-col bg-white text-slate-900 print:m-0 print:min-h-[250mm] print:rounded-none print:border-0 print:p-0">
              <div class="flex items-start justify-between border-b-2 border-slate-900 pb-4">
                <div>
                  <h1 class="text-base font-black tracking-wide text-slate-900 uppercase">{COMPANY.name}</h1>
                  <p class="mt-0.5 text-[10.5px] font-medium text-slate-600">Jasa Transportasi &amp; Logistik</p>
                  <p class="mt-1 text-[10px] text-slate-600">{COMPANY.address}</p>
                  <p class="text-[10px] text-slate-600">{COMPANY.phone}</p>
                </div>
                <div class="text-right">
                  <p class="text-base font-black tracking-wider text-slate-900 uppercase">Bukti Pembayaran Rekanan</p>
                  <p class="mt-0.5 text-[10px] font-semibold text-slate-500">Vendor / Rekanan Perorangan</p>
                  <p class="mt-1.5 inline-block rounded border border-emerald-700 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold tracking-widest text-emerald-800 uppercase">
                    DIBAYARKAN
                  </p>
                </div>
              </div>

              <div class="mt-4 grid grid-cols-2 gap-4 rounded border border-slate-200 bg-slate-50/70 p-3 text-[10.5px]">
                <div class="space-y-1.5">
                  <div class="flex gap-2">
                    <span class="w-32 shrink-0 text-slate-500">Tanggal Bayar</span>
                    <span class="font-semibold text-slate-900">: {fmtLongDate(activeVendorPayment.paidDate ?? d.requestDate)}</span>
                  </div>
                  <div class="flex gap-2">
                    <span class="w-32 shrink-0 text-slate-500">Metode Pembayaran</span>
                    <span class="font-bold text-slate-900">: {PAYMENT_METHOD_LABEL[activeVendorPayment.paymentMethod]}</span>
                  </div>
                  <div class="flex gap-2">
                    <span class="w-32 shrink-0 text-slate-500">Ref. Rekap</span>
                    <span class="font-mono font-semibold text-slate-900">: {d.requestCode}</span>
                  </div>
                </div>
                <div class="space-y-1.5">
                  <div class="flex gap-2">
                    <span class="w-32 shrink-0 text-slate-500">Nama Rekanan</span>
                    <span class="font-bold text-slate-900 uppercase">: {activeVendorPayment.vendorName}</span>
                  </div>
                  {#if activeVendorPayment.paymentMethod === 'TRANSFER'}
                    <div class="flex gap-2">
                      <span class="w-32 shrink-0 text-slate-500">Bank / Rekening</span>
                      <span class="font-mono font-semibold text-slate-900">: {activeVendorPayment.bankName} — {activeVendorPayment.accountNumber}</span>
                    </div>
                    <div class="flex gap-2">
                      <span class="w-32 shrink-0 text-slate-500">Atas Nama</span>
                      <span class="font-semibold text-slate-900">: {activeVendorPayment.accountHolder}</span>
                    </div>
                  {/if}
                </div>
              </div>

              <div class="mt-4 space-y-2.5 text-[11px]">
                <div class="flex items-start border-b border-dashed border-slate-300 pb-2">
                  <span class="w-40 shrink-0 font-semibold text-slate-600">Dibayarkan kepada</span>
                  <span class="grow font-bold text-slate-900 uppercase">: {activeVendorPayment.vendorName}</span>
                </div>
                <div class="flex items-start border-b border-dashed border-slate-300 pb-2">
                  <span class="w-40 shrink-0 font-semibold text-slate-600">Uang sejumlah</span>
                  <span class="grow font-semibold italic text-slate-800">: {terbilang(activeVendorPayment.amountRp)}</span>
                </div>
                <div class="flex items-center justify-between rounded border border-slate-900 bg-slate-900/5 px-4 py-2.5">
                  <span class="text-[11px] font-bold tracking-wider text-slate-700 uppercase">Total Ongkir Dibayarkan</span>
                  <span class="font-mono text-lg font-black text-slate-900">{fmtRp(activeVendorPayment.amountRp)}</span>
                </div>
              </div>

              <div class="mt-4">
                <p class="mb-1.5 text-[10px] font-bold tracking-wider text-slate-600 uppercase">Rincian Pengiriman Rekanan:</p>
                <table class="w-full border-collapse border border-slate-400 text-[9.5px]">
                  <thead>
                    <tr class="bg-slate-100 text-slate-800">
                      <th class="border border-slate-400 px-1.5 py-1 text-center">No</th>
                      <th class="border border-slate-400 px-1.5 py-1 text-left">Tanggal</th>
                      <th class="border border-slate-400 px-1.5 py-1 text-left">Unit / Kendaraan</th>
                      <th class="border border-slate-400 px-1.5 py-1 text-left">Tujuan / Referensi</th>
                      <th class="border border-slate-400 px-1.5 py-1 text-right">Qty</th>
                      <th class="border border-slate-400 px-1.5 py-1 text-right">Ongkir</th>
                    </tr>
                  </thead>
                  <tbody>
                    {#each vendorItems as it, i (it.id)}
                      <tr class="align-top">
                        <td class="border border-slate-400 px-1.5 py-1 text-center">{i + 1}</td>
                        <td class="border border-slate-400 px-1.5 py-1 whitespace-nowrap">{fmtDate(it.departDate)}</td>
                        <td class="border border-slate-400 px-1.5 py-1 whitespace-nowrap">{it.plateNumber ?? 'Unit Lainnya'}</td>
                        <td class="border border-slate-400 px-1.5 py-1">
                          <p class="font-semibold">{it.destination}</p>
                          {#if it.reference}<div class="reference-content text-[9px] text-slate-600">{@html sanitizeReferenceHtml(it.reference)}</div>{/if}
                        </td>
                        <td class="border border-slate-400 px-1.5 py-1 text-right whitespace-nowrap">{fmtNum(it.qty)} {it.unit}</td>
                        <td class="border border-slate-400 px-1.5 py-1 text-right whitespace-nowrap font-semibold">{fmtRp(it.shippingCostRp)}</td>
                      </tr>
                    {/each}
                  </tbody>
                  <tfoot>
                    <tr class="bg-slate-100 font-bold">
                      <td colspan="5" class="border border-slate-400 px-1.5 py-1.5 text-right uppercase">Total Ongkir Dibayarkan</td>
                      <td class="border border-slate-400 px-1.5 py-1.5 text-right whitespace-nowrap">{fmtRp(activeVendorPayment.amountRp)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {#if activeVendorPayment.notes}
                <div class="mt-3 rounded border border-slate-200 bg-slate-50 px-3 py-2 text-[9.5px] text-slate-700">
                  <span class="font-bold">Catatan:</span> {activeVendorPayment.notes}
                </div>
              {/if}

              <div class="mt-8 grid grid-cols-2 gap-8 text-center text-[10.5px]">
                <div>
                  <p class="text-slate-600">Samarinda, {fmtLongDate(activeVendorPayment.paidDate ?? d.requestDate)}</p>
                  <p class="font-semibold text-slate-800">Dibayarkan oleh, {COMPANY.name}</p>
                  <div class="h-16"></div>
                  <p class="mx-auto w-48 border-t border-slate-800 pt-1 font-bold text-slate-900">{auth.user?.name ?? COMPANY.name}</p>
                </div>
                <div>
                  <p class="text-slate-600">Diterima oleh,</p>
                  <p class="font-semibold text-slate-800">Rekanan / Vendor</p>
                  <div class="h-16"></div>
                  <p class="mx-auto w-48 border-t border-slate-800 pt-1 font-bold text-slate-900">{activeVendorPayment.vendorName}</p>
                </div>
              </div>

              <div class="mt-auto flex items-center justify-between border-t border-slate-200 pt-2 text-[8.5px] text-slate-400">
                <span>Dokumen ini merupakan bukti pembayaran ongkir rekanan yang sah dari {COMPANY.name}.</span>
                <span class="font-mono">Dicetak: {fmtDateTime(new Date().toISOString())}</span>
              </div>
            </div>
          {/if}

        </div>
      {/if}
    </div>
  {/if}

  <style>
    @page rekap-landscape {
      size: A4 landscape;
      margin: 8mm;
    }

    @page invoice-portrait {
      size: A4 portrait;
      margin: 10mm;
    }

    .print-rekap {
      page: rekap-landscape;
    }

    .print-invoice {
      page: invoice-portrait;
    }

    @page receipt-portrait {
      size: A4 portrait;
      margin: 8mm;
    }

    .print-receipt {
      page: receipt-portrait;
      width: 100%;
    }

    .reference-editor:empty::before {
      color: #94a3b8;
      content: attr(data-placeholder);
      pointer-events: none;
    }

  </style>
</div>

<!-- ============ MODAL FORM ============ -->
{#if formOpen}
  <div transition:fade={{ duration: 160 }} class="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:p-5" role="dialog" aria-modal="true" aria-label={editingId === null ? 'Buat Request Jasa' : 'Edit Request Jasa'}>
    <div transition:scale={{ start: 0.97, duration: 180 }} class="flex max-h-[95vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 shadow-2xl dark:border-slate-800 dark:bg-slate-950">
      <div class="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-900 sm:px-7">
        <div class="flex min-w-0 items-center gap-3">
          <div class="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><FileSpreadsheet class="size-5" /></div>
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <h3 class="text-base font-bold text-slate-900 dark:text-white">{editingId === null ? 'Buat Request Jasa' : 'Edit Request Jasa'}</h3>
              {#if editingId === null}<span class="rounded-lg bg-brand-50 px-2 py-1 font-mono text-[11px] font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">{options.nextCode}</span>{/if}
            </div>
            <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Lengkapi informasi rekap dan detail perjalanan di bawah ini.</p>
          </div>
        </div>
        <button type="button" disabled={saving} onclick={() => (formOpen = false)} class="ml-3 rounded-xl p-2 text-slate-400 hover:bg-slate-100 disabled:opacity-50 dark:hover:bg-slate-800" aria-label="Tutup"><X class="size-5" /></button>
      </div>

      <form onsubmit={handleSave} class="flex min-h-0 flex-1 flex-col" novalidate>
        <div class="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
          {#if formError}
            <div class="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"><TriangleAlert class="size-4 shrink-0" /><span>{formError}</span></div>
          {/if}

          <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-5" aria-labelledby="request-info-heading">
            <div class="mb-4">
              <h4 id="request-info-heading" class="text-sm font-bold text-slate-900 dark:text-white">Informasi Rekap</h4>
              <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Tanggal menentukan periode rekap dan nomor tahunannya.</p>
            </div>
            <div class="grid gap-4 md:grid-cols-2">
              <div>
                <label for="f-date" class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">Tanggal Rekap <span class="text-red-500">*</span></label>
                <input id="f-date" type="date" required bind:value={formDate} class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm focus:border-brand-400 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
              </div>
              <div>
                <label for="f-notes" class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">Catatan <span class="font-normal text-slate-400">(opsional)</span></label>
                <input id="f-notes" type="text" bind:value={formNotes} placeholder="Catatan internal rekap..." class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm focus:border-brand-400 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
              </div>
            </div>
          </section>

          <datalist id="dl-customers">{#each options.customers as c (c)}<option value={c}></option>{/each}</datalist>
          <datalist id="dl-destinations">{#each destinations as destination (destination)}<option value={destination}></option>{/each}</datalist>
          <datalist id="dl-units">{#each options.units as unit (unit)}<option value={unit}></option>{/each}</datalist>
          <datalist id="dl-drivers">{#each options.drivers as dr (dr.id)}<option value={dr.name}></option>{/each}</datalist>

          <section aria-labelledby="request-items-heading">
            <div class="mb-3 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h4 id="request-items-heading" class="text-sm font-bold text-slate-900 dark:text-white">Detail Perjalanan</h4>
                <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Pisahkan setiap tujuan atau customer menjadi satu kartu permintaan.</p>
              </div>
              <button type="button" onclick={() => (lines = [...lines, newLine()])} class="inline-flex items-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-3.5 py-2 text-xs font-semibold text-brand-700 transition hover:bg-brand-100 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-300 dark:hover:bg-brand-500/20">
                <Plus class="size-4" /> Tambah Permintaan
              </button>
            </div>

            <div class="space-y-4">
              {#each lines as line, idx (line.key)}
                <article class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
                  <div class="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/80 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/50 sm:px-5">
                    <div class="flex min-w-0 items-center gap-3">
                      <span class="flex size-8 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-xs font-bold text-white">{String(idx + 1).padStart(2, '0')}</span>
                      <div class="min-w-0">
                        <h5 class="text-sm font-bold text-slate-800 dark:text-slate-100">Permintaan {idx + 1}</h5>
                        <p class="truncate text-[11px] text-slate-500 dark:text-slate-400">{line.customerName || 'Customer belum diisi'}{line.destination ? ` · ${line.destination}` : ''}</p>
                      </div>
                    </div>
                    <div class="flex shrink-0 items-center gap-1">
                      <button type="button" onclick={() => duplicateLine(idx)} title="Duplikat permintaan" aria-label="Duplikat permintaan {idx + 1}" class="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-500 transition hover:bg-white hover:text-brand-600 dark:hover:bg-slate-700 dark:hover:text-brand-300">
                        <Copy class="size-3.5" /><span class="hidden sm:inline">Duplikat</span>
                      </button>
                      <button type="button" onclick={() => removeLine(idx)} title="Hapus permintaan" aria-label="Hapus permintaan {idx + 1}" class="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-500 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-400">
                        <Trash2 class="size-3.5" /><span class="hidden sm:inline">Hapus</span>
                      </button>
                    </div>
                  </div>

                  <div class="space-y-5 p-4 sm:p-5">
                    <div>
                      <p class="mb-3 text-[10px] font-bold tracking-[0.12em] text-slate-400 uppercase">Perjalanan</p>
                      <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                        <div>
                          <label for="depart-{line.key}" class="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">Tanggal Pergi</label>
                          <input id="depart-{line.key}" type="date" bind:value={line.departDate} class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm focus:border-brand-400 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
                        </div>
                        <div>
                          <label for="arrival-{line.key}" class="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">Tanggal Tiba</label>
                          <input id="arrival-{line.key}" type="date" min={line.departDate || undefined} bind:value={line.arrivalDate} class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm focus:border-brand-400 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
                        </div>
                        <div>
                          <label for="vehicle-{line.key}" class="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">Unit</label>
                          <select id="vehicle-{line.key}" bind:value={line.vehicleId} class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm focus:border-brand-400 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white">
                            <option value="">Pilih unit</option>
                            {#each options.vehicles as v (v.id)}<option value={v.id}>{v.plateNumber}</option>{/each}
                            <option value="OTHER">Unit Lainnya</option>
                          </select>
                        </div>
                        {#if line.vehicleId === 'OTHER'}
                          <div>
                            <label for="vehicle-other-{line.key}" class="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">Jenis Kendaraan</label>
                            <input id="vehicle-other-{line.key}" type="text" placeholder="Contoh: Pickup / Engkel" bind:value={line.vehicleOtherType} class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm focus:border-brand-400 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
                          </div>
                        {/if}
                        <div>
                          <label for="driver-{line.key}" class="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">Driver</label>
                          <input id="driver-{line.key}" type="text" list="dl-drivers" placeholder="Nama driver" bind:value={line.driverText} class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm focus:border-brand-400 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
                        </div>
                      </div>
                    </div>

                    <div class="border-t border-slate-100 pt-4 dark:border-slate-800">
                      <p class="mb-3 text-[10px] font-bold tracking-[0.12em] text-slate-400 uppercase">Customer &amp; Tujuan</p>
                      <div class="grid gap-3 md:grid-cols-2">
                        <div>
                          <label for="customer-{line.key}" class="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">Customer <span class="text-red-500">*</span></label>
                          <input id="customer-{line.key}" type="text" list="dl-customers" autocomplete="off" placeholder="Nama perusahaan/customer" bind:value={line.customerName} onkeydown={(event) => acceptSuggestionOnTab(event, line, 'customerName', options.customers)} class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm focus:border-brand-400 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
                        </div>
                        <div>
                          <label for="destination-{line.key}" class="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">Tujuan <span class="text-red-500">*</span></label>
                          <input id="destination-{line.key}" type="text" list="dl-destinations" autocomplete="off" placeholder="Contoh: Samarinda - Bakau" bind:value={line.destination} onkeydown={(event) => acceptSuggestionOnTab(event, line, 'destination', destinations)} class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm focus:border-brand-400 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
                        </div>
                        <div class="md:col-span-2">
                          <label for="reference-{line.key}" class="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">Referensi <span class="font-normal text-slate-400">(opsional)</span></label>
                          <div class="overflow-hidden rounded-xl border border-slate-200 bg-white focus-within:border-brand-400 focus-within:ring-2 focus-within:ring-brand-400/15 dark:border-slate-700 dark:bg-slate-800">
                            <div class="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-800/80" role="toolbar" aria-label="Formatting referensi">
                              <button type="button" title="Tebal" aria-label="Tebal" aria-pressed={activeReferenceToolbar.lineKey === line.key && activeReferenceToolbar.bold} onmousedown={(event) => preserveReferenceSelection(event, line)} onclick={() => formatReference(line, 'bold')} class="flex size-8 items-center justify-center rounded-lg text-sm {referenceToolbarStateClass(line, activeReferenceToolbar.bold)}"><strong>B</strong></button>
                              <button type="button" title="Miring" aria-label="Miring" aria-pressed={activeReferenceToolbar.lineKey === line.key && activeReferenceToolbar.italic} onmousedown={(event) => preserveReferenceSelection(event, line)} onclick={() => formatReference(line, 'italic')} class="flex size-8 items-center justify-center rounded-lg text-sm {referenceToolbarStateClass(line, activeReferenceToolbar.italic)}"><em>I</em></button>
                              <button type="button" title="Garis bawah" aria-label="Garis bawah" aria-pressed={activeReferenceToolbar.lineKey === line.key && activeReferenceToolbar.underline} onmousedown={(event) => preserveReferenceSelection(event, line)} onclick={() => formatReference(line, 'underline')} class="flex size-8 items-center justify-center rounded-lg text-sm {referenceToolbarStateClass(line, activeReferenceToolbar.underline)}"><u>U</u></button>
                              <span class="mx-1 h-5 w-px bg-slate-200 dark:bg-slate-700"></span>
                              <button type="button" title="Penomoran angka (1, 2, 3)" aria-label="Penomoran angka" aria-pressed={activeReferenceToolbar.lineKey === line.key && activeReferenceToolbar.listStyle === 'decimal'} onmousedown={(event) => preserveReferenceSelection(event, line)} onclick={() => applyReferenceListStyle(line, 'decimal')} class="flex h-8 items-center justify-center rounded-lg px-2 text-xs font-semibold {referenceToolbarStateClass(line, activeReferenceToolbar.listStyle === 'decimal')}">1.</button>
                              <button type="button" title="Penomoran huruf kecil (a, b, c)" aria-label="Penomoran huruf kecil" aria-pressed={activeReferenceToolbar.lineKey === line.key && activeReferenceToolbar.listStyle === 'lower-alpha'} onmousedown={(event) => preserveReferenceSelection(event, line)} onclick={() => applyReferenceListStyle(line, 'lower-alpha')} class="flex h-8 items-center justify-center rounded-lg px-2 text-xs font-semibold {referenceToolbarStateClass(line, activeReferenceToolbar.listStyle === 'lower-alpha')}">a.</button>
                              <button type="button" title="Penomoran huruf besar (A, B, C)" aria-label="Penomoran huruf besar" aria-pressed={activeReferenceToolbar.lineKey === line.key && activeReferenceToolbar.listStyle === 'upper-alpha'} onmousedown={(event) => preserveReferenceSelection(event, line)} onclick={() => applyReferenceListStyle(line, 'upper-alpha')} class="flex h-8 items-center justify-center rounded-lg px-2 text-xs font-semibold {referenceToolbarStateClass(line, activeReferenceToolbar.listStyle === 'upper-alpha')}">A.</button>
                              <button type="button" title="Penomoran angka Romawi kecil (i, ii, iii)" aria-label="Penomoran angka Romawi kecil" aria-pressed={activeReferenceToolbar.lineKey === line.key && activeReferenceToolbar.listStyle === 'lower-roman'} onmousedown={(event) => preserveReferenceSelection(event, line)} onclick={() => applyReferenceListStyle(line, 'lower-roman')} class="flex h-8 items-center justify-center rounded-lg px-2 text-xs font-semibold {referenceToolbarStateClass(line, activeReferenceToolbar.listStyle === 'lower-roman')}">i.</button>
                              <button type="button" title="Penomoran angka Romawi besar (I, II, III)" aria-label="Penomoran angka Romawi besar" aria-pressed={activeReferenceToolbar.lineKey === line.key && activeReferenceToolbar.listStyle === 'upper-roman'} onmousedown={(event) => preserveReferenceSelection(event, line)} onclick={() => applyReferenceListStyle(line, 'upper-roman')} class="flex h-8 items-center justify-center rounded-lg px-2 text-xs font-semibold {referenceToolbarStateClass(line, activeReferenceToolbar.listStyle === 'upper-roman')}">I.</button>
                              <span class="mx-1 h-5 w-px bg-slate-200 dark:bg-slate-700"></span>
                              <button type="button" title="Bullet titik" aria-label="Bullet titik" aria-pressed={activeReferenceToolbar.lineKey === line.key && activeReferenceToolbar.listStyle === 'disc'} onmousedown={(event) => preserveReferenceSelection(event, line)} onclick={() => applyReferenceListStyle(line, 'disc')} class="flex h-8 items-center justify-center rounded-lg px-2 text-sm {referenceToolbarStateClass(line, activeReferenceToolbar.listStyle === 'disc')}">•</button>
                              <button type="button" title="Bullet lingkaran" aria-label="Bullet lingkaran" aria-pressed={activeReferenceToolbar.lineKey === line.key && activeReferenceToolbar.listStyle === 'circle'} onmousedown={(event) => preserveReferenceSelection(event, line)} onclick={() => applyReferenceListStyle(line, 'circle')} class="flex h-8 items-center justify-center rounded-lg px-2 text-sm {referenceToolbarStateClass(line, activeReferenceToolbar.listStyle === 'circle')}">○</button>
                              <button type="button" title="Bullet kotak" aria-label="Bullet kotak" aria-pressed={activeReferenceToolbar.lineKey === line.key && activeReferenceToolbar.listStyle === 'square'} onmousedown={(event) => preserveReferenceSelection(event, line)} onclick={() => applyReferenceListStyle(line, 'square')} class="flex h-8 items-center justify-center rounded-lg px-2 text-sm {referenceToolbarStateClass(line, activeReferenceToolbar.listStyle === 'square')}">▪</button>
                              <button type="button" title="Bullet strip" aria-label="Bullet strip" aria-pressed={activeReferenceToolbar.lineKey === line.key && activeReferenceToolbar.listStyle === 'dash'} onmousedown={(event) => preserveReferenceSelection(event, line)} onclick={() => applyReferenceListStyle(line, 'dash')} class="flex h-8 items-center justify-center rounded-lg px-2 text-sm {referenceToolbarStateClass(line, activeReferenceToolbar.listStyle === 'dash')}">–</button>
                              <span class="mx-1 h-5 w-px bg-slate-200 dark:bg-slate-700"></span>
                              <button type="button" title="Kurangi inden" aria-label="Kurangi inden" onmousedown={(event) => preserveReferenceSelection(event, line)} onclick={() => formatReference(line, 'outdent')} class="flex h-8 items-center justify-center rounded-lg px-2 text-xs font-semibold text-slate-600 hover:bg-white hover:text-brand-700 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-brand-300">← Inden</button>
                              <button type="button" title="Tambah inden" aria-label="Tambah inden" aria-pressed={activeReferenceToolbar.lineKey === line.key && activeReferenceToolbar.indented} onmousedown={(event) => preserveReferenceSelection(event, line)} onclick={() => formatReference(line, 'indent')} class="flex h-8 items-center justify-center rounded-lg px-2 text-xs font-semibold {referenceToolbarStateClass(line, activeReferenceToolbar.indented)}">Inden →</button>
                              <button type="button" title="Urungkan" aria-label="Urungkan" onmousedown={(event) => preserveReferenceSelection(event, line)} onclick={() => formatReference(line, 'undo')} class="flex h-8 items-center justify-center rounded-lg px-2 text-xs font-semibold text-slate-600 hover:bg-white hover:text-brand-700 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-brand-300">↶</button>
                              <button type="button" title="Ulangi" aria-label="Ulangi" onmousedown={(event) => preserveReferenceSelection(event, line)} onclick={() => formatReference(line, 'redo')} class="flex h-8 items-center justify-center rounded-lg px-2 text-xs font-semibold text-slate-600 hover:bg-white hover:text-brand-700 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-brand-300">↷</button>
                              <button type="button" title="Hapus format" aria-label="Hapus format" onmousedown={(event) => preserveReferenceSelection(event, line)} onclick={() => formatReference(line, 'removeFormat')} class="ml-auto flex h-8 items-center justify-center rounded-lg px-2 text-xs font-semibold text-slate-500 hover:bg-white hover:text-red-600 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-red-400">Hapus format</button>
                            </div>
                            <p class="border-b border-slate-100 bg-slate-50/60 px-3 py-1.5 text-[11px] text-slate-400 dark:border-slate-700 dark:bg-slate-800/50">Tekan Enter untuk melanjutkan format; Enter dua kali untuk kembali ke teks normal.</p>
                            <div
                              id="reference-editor-{line.key}"
                              role="textbox"
                              aria-label="Referensi permintaan {idx + 1}"
                              aria-multiline="true"
                              tabindex="0"
                              contenteditable="true"
                              data-placeholder="Tulis referensi, nomor SPB/DO, atau surat jalan..."
                              bind:innerHTML={line.reference}
                              onkeydown={(event) => handleReferenceKeydown(event, line)}
                              onmouseup={() => updateReferenceToolbarState(line)}
                              onkeyup={() => updateReferenceToolbarState(line)}
                              oninput={() => updateReferenceToolbarState(line)}
                              onfocus={() => updateReferenceToolbarState(line)}
                              onblur={() => clearReferenceToolbarState(line.key)}
                              class="reference-editor min-h-48 max-h-[32rem] resize-y overflow-y-auto px-4 py-3 text-sm leading-6 text-slate-800 outline-none dark:text-slate-100"
                            ></div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div class="border-t border-slate-100 pt-4 dark:border-slate-800">
                      <p class="mb-3 text-[10px] font-bold tracking-[0.12em] text-slate-400 uppercase">Rincian Biaya</p>
                      <div class="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-6">
                        <div>
                          <label for="qty-{line.key}" class="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">Qty</label>
                          <input id="qty-{line.key}" type="number" min="0" step="any" bind:value={line.qty} onfocus={(e) => e.currentTarget.select()} class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-right text-sm tabular-nums focus:border-brand-400 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
                        </div>
                        <div>
                          <label for="unit-{line.key}" class="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">Satuan</label>
                          <input id="unit-{line.key}" type="text" list="dl-units" autocomplete="off" bind:value={line.unit} onkeydown={(event) => acceptSuggestionOnTab(event, line, 'unit', options.units)} class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm focus:border-brand-400 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
                        </div>
                        <div>
                          <p class="mb-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">Harga</p>
                          <RupiahInput ariaLabel="Harga permintaan {idx + 1}" bind:value={line.price} />
                        </div>
                        <div>
                          <p class="mb-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">Ongkir</p>
                          <RupiahInput ariaLabel="Ongkir permintaan {idx + 1}" bind:value={line.shippingCostRp} />
                        </div>
                        <div>
                          <label for="pph-{line.key}" class="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">PPh - Pasal 4 (%)</label>
                          <input id="pph-{line.key}" type="number" min="0" max="100" step="0.01" placeholder="0" bind:value={formPphPercent} class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-right text-sm tabular-nums focus:border-brand-400 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
                        </div>
                        <div class="rounded-xl bg-emerald-50 px-3 py-2.5 dark:bg-emerald-500/10">
                          <p class="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">Jumlah</p>
                          <p class="mt-0.5 truncate text-sm font-bold tabular-nums text-emerald-800 dark:text-emerald-200">{fmtRp(lineAmount(line))}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              {/each}
            </div>
          </section>
        </div>

        <div class="flex flex-col gap-3 border-t border-slate-200 bg-white px-4 py-4 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <p class="text-xs text-slate-500 dark:text-slate-400">{lines.length} permintaan</p>
            <p class="text-sm font-semibold text-slate-800 dark:text-slate-100">Total tagihan <strong class="ml-1 text-base text-emerald-700 dark:text-emerald-300">{fmtRp(formTotalAmount)}</strong></p>
          </div>
          <div class="flex justify-end gap-2.5">
            <button type="button" disabled={saving} onclick={() => (formOpen = false)} class="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">Batal</button>
            <button type="submit" disabled={saving} class="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm shadow-brand-600/25 transition hover:bg-brand-700 disabled:opacity-60">
              {#if saving}
                <LoaderCircle class="size-4 animate-spin" /> Menyimpan...
              {:else}
                <Save class="size-4" /> {editingId === null ? 'Simpan Rekap' : 'Simpan Perubahan'}
              {/if}
            </button>
          </div>
        </div>
      </form>
    </div>
  </div>
{/if}

<!-- ============ MODAL TANDAI LUNAS ============ -->
{#if payTarget}
  <div transition:fade={{ duration: 150 }} class="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Tandai lunas invoice">
    <form onsubmit={submitMarkPaid} transition:scale={{ start: 0.96, duration: 160 }} class="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
      <div class="flex items-start justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
        <div class="flex items-start gap-3">
          <div class="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
            <BadgeCheck class="size-5" />
          </div>
          <div>
            <h3 class="text-base font-bold text-slate-900 dark:text-white">Tandai Lunas</h3>
            <p class="mt-0.5 font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">{payTarget.invoiceNumber ?? payTarget.requestCode}</p>
          </div>
        </div>
        <button type="button" disabled={paying} onclick={() => (payTarget = null)} class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800" aria-label="Tutup modal">
          <X class="size-4" />
        </button>
      </div>

      <div class="space-y-4 px-6 py-5">
        <div class="rounded-2xl border border-emerald-200/70 bg-emerald-50/70 px-4 py-3 dark:border-emerald-500/20 dark:bg-emerald-500/10">
          <p class="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">Total Tagihan</p>
          <p class="mt-0.5 text-lg font-bold tabular-nums text-emerald-800 dark:text-emerald-200">{fmtRp(payTarget.totalAmountRp)}</p>
        </div>

        {#if payError}
          <div class="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
            <TriangleAlert class="size-3.5 shrink-0" />
            <span>{payError}</span>
          </div>
        {/if}

        {#if payTarget.customers.length > 1}
          <div>
            <label for="pay-customer" class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Pilih Customer <span class="text-red-500">*</span>
            </label>
            <select
              id="pay-customer"
              bind:value={payCustomer}
              required
              class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:bg-slate-900"
            >
              <option value="">-- Pilih customer yang sudah bayar --</option>
              {#each payTarget.customers as cust (cust)}
                {@const isPaid = (payTarget.payments ?? []).some((p) => p.customerName === cust)}
                <option value={cust} disabled={isPaid}>
                  {cust}{isPaid ? ' (Sudah Lunas)' : ''}
                </option>
              {/each}
            </select>
          </div>
        {/if}

        <div>
          <label for="payment-number" class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Nomor Pembayaran <span class="text-red-500">*</span>
          </label>
          <input
            id="payment-number"
            type="text"
            maxlength="100"
            required
            placeholder="Contoh: PAY/2026/001 atau no. referensi transfer"
            bind:value={payNumber}
            class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:bg-slate-900"
          />
        </div>

        <div>
          <span class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Metode Pembayaran <span class="text-red-500">*</span>
          </span>
          <div class="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Metode pembayaran">
            <button
              type="button"
              role="radio"
              aria-checked={payMethod === 'CASH'}
              onclick={() => (payMethod = 'CASH')}
              class="flex items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition
                {payMethod === 'CASH'
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-700 ring-1 ring-emerald-500/30 dark:border-emerald-400 dark:bg-emerald-500/15 dark:text-emerald-300'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'}"
            >
              <Banknote class="size-4" />
              <span>Cash</span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={payMethod === 'TRANSFER'}
              onclick={() => (payMethod = 'TRANSFER')}
              class="flex items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition
                {payMethod === 'TRANSFER'
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-700 ring-1 ring-emerald-500/30 dark:border-emerald-400 dark:bg-emerald-500/15 dark:text-emerald-300'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'}"
            >
              <Landmark class="size-4" />
              <span>Transfer</span>
            </button>
          </div>
        </div>

        <div>
          <label for="payment-date" class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Tanggal Pembayaran
          </label>
          <input
            id="payment-date"
            type="date"
            bind:value={payDate}
            class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:bg-slate-900"
          />
        </div>
      </div>

      <div class="flex justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-6 py-4 dark:border-slate-800 dark:bg-slate-900/60">
        <button type="button" disabled={paying} onclick={() => (payTarget = null)} class="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
          Batal
        </button>
        <button type="submit" disabled={paying} class="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60">
          {#if paying}<LoaderCircle class="size-4 animate-spin" />{:else}<BadgeCheck class="size-4" />{/if}
          Simpan Pelunasan
        </button>
      </div>
    </form>
  </div>
{/if}

<!-- ============ MODAL BAYAR REKANAN / VENDOR ============ -->
{#if vendorPayTarget}
  <div transition:fade={{ duration: 150 }} class="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Pembayaran ke Rekanan / Vendor">
    <form onsubmit={submitVendorPay} transition:scale={{ start: 0.96, duration: 160 }} class="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
      <div class="flex items-start justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
        <div class="flex items-start gap-3">
          <div class="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
            <Wallet class="size-5" />
          </div>
          <div>
            <h3 class="text-base font-bold text-slate-900 dark:text-white">Bayar Rekanan / Vendor</h3>
            <p class="mt-0.5 font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">{vendorPayTarget.requestCode}</p>
          </div>
        </div>
        <button type="button" disabled={vpSaving} onclick={() => (vendorPayTarget = null)} class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800" aria-label="Tutup modal">
          <X class="size-4" />
        </button>
      </div>

      <div class="max-h-[72vh] space-y-4 overflow-y-auto px-6 py-5">
        <div class="rounded-2xl border border-amber-200/70 bg-amber-50/70 px-4 py-3 dark:border-amber-500/20 dark:bg-amber-500/10">
          <p class="text-[11px] font-semibold text-amber-700 dark:text-amber-300">Total Ongkir (Otomatis)</p>
          <p class="mt-0.5 text-lg font-bold tabular-nums text-amber-800 dark:text-amber-200">{fmtRp(vpAmountRp)}</p>
        </div>

        {#if vpError}
          <div class="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
            <TriangleAlert class="size-3.5 shrink-0" />
            <span>{vpError}</span>
          </div>
        {/if}

        <div>
          <p class="mb-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
            Metode Pembayaran <span class="text-red-500">*</span>
          </p>
          <div class="grid grid-cols-2 gap-2">
            <button
              type="button"
              onclick={() => (vpMethod = 'CASH')}
              class="rounded-xl border px-3 py-2.5 text-sm font-semibold transition {vpMethod === 'CASH' ? 'border-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200' : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'}"
            >
              Cash
            </button>
            <button
              type="button"
              onclick={() => (vpMethod = 'TRANSFER')}
              class="rounded-xl border px-3 py-2.5 text-sm font-semibold transition {vpMethod === 'TRANSFER' ? 'border-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200' : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'}"
            >
              Transfer
            </button>
          </div>
        </div>

        <div>
          <label for="vp-vendor-name" class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Nama Rekanan <span class="text-red-500">*</span>
          </label>
          <input
            id="vp-vendor-name"
            type="text"
            required
            placeholder="Nama rekanan / vendor perorangan"
            bind:value={vpVendorName}
            class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-amber-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        {#if vpMethod === 'TRANSFER'}
          <div>
            <label for="vp-bank" class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Nama Bank <span class="text-red-500">*</span>
            </label>
            <input
              id="vp-bank"
              type="text"
              required
              placeholder="Contoh: BCA / BRI / Mandiri"
              bind:value={vpBankName}
              class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-amber-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label for="vp-rekening" class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Nomor Rekening <span class="text-red-500">*</span>
            </label>
            <input
              id="vp-rekening"
              type="text"
              required
              placeholder="Nomor rekening tujuan"
              bind:value={vpAccountNumber}
              class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-amber-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label for="vp-atas-nama" class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Atas Nama <span class="text-red-500">*</span>
            </label>
            <input
              id="vp-atas-nama"
              type="text"
              required
              placeholder="Nama pemilik rekening"
              bind:value={vpAccountHolder}
              class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-amber-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
        {/if}

        <div>
          <label for="vp-date" class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Tanggal Bayar
          </label>
          <input
            id="vp-date"
            type="date"
            bind:value={vpPaidDate}
            class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-amber-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        <div>
          <label for="vp-notes" class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Catatan (Opsional)
          </label>
          <input
            id="vp-notes"
            type="text"
            placeholder="Catatan tambahan pembayaran"
            bind:value={vpNotes}
            class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-amber-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>
      </div>

      <div class="flex justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-6 py-4 dark:border-slate-800 dark:bg-slate-900/60">
        <button type="button" disabled={vpSaving} onclick={() => (vendorPayTarget = null)} class="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
          Batal
        </button>
        <button type="submit" disabled={vpSaving} class="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-amber-700 disabled:opacity-60">
          {#if vpSaving}<LoaderCircle class="size-4 animate-spin" />{:else}<Wallet class="size-4" />{/if}
          Simpan Pembayaran
        </button>
      </div>
    </form>
  </div>
{/if}

<!-- ============ MODAL HAPUS ============ -->
{#if deleteTarget}
  <div transition:fade={{ duration: 150 }} class="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Konfirmasi hapus">
    <div transition:scale={{ start: 0.96, duration: 160 }} class="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
      <div class="flex items-start gap-3">
        <div class="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400"><Trash2 class="size-5" /></div>
        <div>
          <h3 class="text-base font-bold text-slate-900 dark:text-white">Hapus {deleteTarget.requestCode}?</h3>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">Draft rekap beserta {deleteTarget.itemCount} barisnya akan dihapus permanen.</p>
        </div>
      </div>
      <div class="mt-6 flex justify-end gap-2">
        <button type="button" disabled={deleting} onclick={() => (deleteTarget = null)} class="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300">Batal</button>
        <button type="button" disabled={deleting} onclick={executeDelete} class="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60">
          {#if deleting}<LoaderCircle class="size-4 animate-spin" />{/if} Hapus
        </button>
      </div>
    </div>
  </div>
{/if}
