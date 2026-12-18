'use client';

import { useCallback, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import * as api from './invoice-api';
import * as invoice from './invoices';
import type { InvoicePageData } from './load';
import { manualInputsFromDraft, type ManualDraft } from './manual-draft';

// Same-origin session cookies authenticate the proxy. No token is serialized
// into client props, state, requests or document URLs.
const context = (): api.ApiContext => ({
  baseUrl: '/api/zinc',
  accessToken: '',
  // Keep the native browser receiver: the injected client invokes c.fetch().
  fetch: (url, init) => fetch(url, init),
});

export function useInvoices(data: InvoicePageData, month: invoice.Month) {
  const t = useTranslations();
  const router = useRouter();
  const [inputs, setInputs] = useState(data.inputs);
  const [settings, setSettingsState] = useState(data.settings);
  const [stored, setStored] = useState(data.stored);
  const [fareRows, setFareRows] = useState(data.fares);
  const [errors, setErrors] = useState(data.errors);
  const [manual, setManual] = useState<ManualDraft>(() => invoice.emptyManualInputs(data.inputs));
  const [issueDate, setIssueDate] = useState(() => invoice.defaultIssueDate(month));
  const [dueDate, setDueDate] = useState(() => invoice.defaultDueDate(invoice.defaultIssueDate(month)));
  const [seq, setSeq] = useState(() => invoice.defaultSeq(month));
  const [computed, setComputed] = useState<invoice.InvoiceComputedRes | null>(null);
  const [computedFor, setComputedFor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [listLoading, setListLoading] = useState(false);
  const [reloading, setReloading] = useState(false);
  const reloadingRef = useRef(false);
  const [previewing, setPreviewing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [issuing, setIssuing] = useState(false);
  const [issueOpen, setIssueOpen] = useState(false);
  const [voidTarget, setVoidTarget] = useState<invoice.InvoiceSummaryRes | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [voiding, setVoiding] = useState(false);
  const [documentBusy, setDocumentBusy] = useState('');
  const [configurationBusy, setConfigurationBusy] = useState(false);
  const loadToken = useRef(0);
  const operation = useRef(false);
  const documentLock = useRef(false);
  const reauthing = useRef(false);

  const call = useCallback(
    async <T>(fn: (c: api.ApiContext) => Promise<api.ApiResult<T>>): Promise<T | null> => {
      const result = await fn(context());
      if (!result.ok) {
        if (result.reauth) {
          if (!reauthing.current) {
            reauthing.current = true;
            const signIn = new URL('/sign-in', window.location.origin);
            signIn.searchParams.set('returnTo', `/partners/invoices?month=${invoice.monthParam(month)}`);
            window.location.assign(signIn.href);
          }
        } else toast.error(result.message);
        return null;
      }
      return result.value;
    },
    [month],
  );

  function applySettings(value: invoice.InvoiceSettingsRes) {
    setSettingsState(value);
    setErrors(e => ({ ...e, settings: null }));
  }

  async function refreshSettings() {
    const value = await call(c => api.getSettings(c, t('invoices.errors.settings')));
    if (value) applySettings(value);
    else setErrors(e => ({ ...e, settings: t('invoices.errors.settings') }));
    return value;
  }

  async function loadList() {
    setListLoading(true);
    try {
      const result = await call(c => api.list(c, t('invoices.errors.list')));
      setErrors(e => ({ ...e, stored: result === null ? t('invoices.errors.list') : null }));
      if (result) setStored([...result].sort(invoice.byMonthDescending));
    } finally {
      setListLoading(false);
    }
  }

  async function loadFares() {
    const result = await call(c => api.getKtmbFareHistory(c, t('invoices.fare.errors.history')));
    setErrors(e => ({ ...e, fares: result === null ? t('invoices.fare.errors.history') : null }));
    if (result) setFareRows(result);
  }

  async function load(keepManual = false) {
    const token = ++loadToken.current;
    setLoading(true);
    setInputs(null);
    setSettingsState(null);
    setComputed(null);
    setComputedFor(null);
    try {
      const [gathered, terms] = await Promise.all([
        call(c => api.getInputs(c, invoice.monthParam(month), t('invoices.errors.inputs'))),
        call(c => api.getSettings(c, t('invoices.errors.settings'))),
      ]);
      if (token !== loadToken.current) return;
      setInputs(gathered);
      setSettingsState(terms);
      setErrors(e => ({
        ...e,
        inputs: gathered ? null : t('invoices.errors.inputs'),
        settings: terms ? null : t('invoices.errors.settings'),
      }));
      if (gathered && !keepManual) setManual(invoice.emptyManualInputs(gathered));
    } finally {
      if (token === loadToken.current) setLoading(false);
    }
  }

  /** The header Reload: inputs + settings, the stored list and the fares. Busy until ALL settle (errors included); a second press while busy starts nothing. */
  async function reloadAll() {
    if (reloadingRef.current) return;
    reloadingRef.current = true;
    setReloading(true);
    try {
      await Promise.allSettled([load(), loadList(), loadFares()]);
    } finally {
      reloadingRef.current = false;
      setReloading(false);
    }
  }

  const terms = settings?.current ?? null;
  const fares = invoice.faresFromInputs(inputs);
  const blocked = invoice.blockingReasons(inputs, terms, fares, settings);
  const req =
    inputs && terms
      ? invoice.assemblePreviewRequest({
          month,
          inputs,
          terms,
          fares,
          manual: manualInputsFromDraft(manual),
          issueDate,
          dueDate,
          seq,
        })
      : null;
  const requestKey = req ? JSON.stringify(req) : null;
  const stale = computed !== null && computedFor !== requestKey;
  const usable = computed !== null && !stale && !loading && blocked.length === 0;

  async function runPreview() {
    if (operation.current || loading || blocked.length || !req) return;
    operation.current = true;
    setPreviewing(true);
    const token = loadToken.current;
    try {
      const result = await call(c => api.preview(c, req, t('invoices.errors.preview')));
      if (result && token === loadToken.current) {
        setComputed(result);
        setComputedFor(JSON.stringify(req));
      }
    } finally {
      operation.current = false;
      setPreviewing(false);
    }
  }

  async function saveRequest(request: invoice.PreviewInvoiceReq) {
    const draft = await call(c =>
      api.saveDraft(
        c,
        {
          periodMonth: invoice.periodMonthParam(month),
          seq: request.period.seq,
          ticketBasis: 'status_today',
          issueDate: request.issueDate,
          dueDate: request.dueDate,
          inputs: request,
        },
        t('invoices.errors.save'),
      ),
    );
    if (draft) {
      toast.success(t('invoices.saved'));
      await loadList();
      router.refresh();
    }
    return draft;
  }

  async function save() {
    if (operation.current || !usable || !req) return;
    operation.current = true;
    setSaving(true);
    try {
      await saveRequest(req);
    } finally {
      operation.current = false;
      setSaving(false);
    }
  }

  async function confirmIssue() {
    if (operation.current || !usable || !req) return;
    operation.current = true;
    setIssuing(true);
    try {
      const draft = await saveRequest(req);
      if (!draft) return;
      const result = await call(c => api.issue(c, draft.id, t('invoices.errors.issue')));
      if (result) {
        toast.success(t('invoices.issued'));
        setIssueOpen(false);
        await loadList();
        router.refresh();
      }
    } finally {
      operation.current = false;
      setIssuing(false);
    }
  }

  async function confirmVoid() {
    if (operation.current || !voidTarget || !voidReason.trim()) return;
    operation.current = true;
    setVoiding(true);
    try {
      const result = await call(c => api.voidInvoice(c, voidTarget.id, voidReason.trim(), t('invoices.errors.void')));
      if (result) {
        toast.success(t('invoices.voided'));
        setVoidTarget(null);
        await loadList();
        router.refresh();
      }
    } finally {
      operation.current = false;
      setVoiding(false);
    }
  }

  function present(blob: Blob) {
    const url = URL.createObjectURL(blob);
    const opened = window.open(url, '_blank');
    if (opened === null) {
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `invoice-${invoice.monthParam(month)}.html`;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
    } else {
      opened.opener = null;
    }
    // A blocked popup downloads the same blob; revoke only after the browser
    // has consumed it. The tab also needs time to load before revocation.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  async function openPreviewFor(suffix: string) {
    if (documentLock.current || !usable || !req) return;
    documentLock.current = true;
    setDocumentBusy(suffix);
    try {
      await call(c => api.openPreviewDocument(c, req, suffix, t('invoices.errors.document'), present));
    } finally {
      documentLock.current = false;
      setDocumentBusy('');
    }
  }

  async function openStoredFor(id: string, suffix: string) {
    if (documentLock.current) return;
    documentLock.current = true;
    setDocumentBusy(`${id}:${suffix}`);
    try {
      await call(c => api.openStoredDocument(c, id, suffix, t('invoices.errors.document'), present));
    } finally {
      documentLock.current = false;
      setDocumentBusy('');
    }
  }

  return {
    inputs,
    settings,
    terms,
    fares,
    stored,
    fareRows,
    errors,
    manual,
    setManual,
    issueDate,
    setIssueDate,
    dueDate,
    setDueDate,
    seq,
    setSeq,
    computed,
    stale,
    usable,
    blocked,
    loading,
    reloading,
    reloadAll,
    previewing,
    saving,
    issuing,
    voiding,
    listLoading,
    documentBusy,
    issueOpen,
    setIssueOpen,
    voidTarget,
    setVoidTarget,
    voidReason,
    setVoidReason,
    busy: loading || previewing || saving || issuing || voiding || configurationBusy,
    setConfigurationBusy,
    call,
    load,
    loadList,
    loadFares,
    refreshSettings,
    runPreview,
    save,
    confirmIssue,
    confirmVoid,
    openPreviewFor,
    openStoredFor,
  };
}

export type InvoiceController = ReturnType<typeof useInvoices>;
