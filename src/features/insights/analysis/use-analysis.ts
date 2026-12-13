'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { browserApi } from '@/lib/api/browser';
import { callApi, type ApiResult } from '@/lib/api/problem';
import type {
  BookingAnalysisRes,
  BookingAnalysisProfitBucketRes,
  BookingBoostPageRes,
  CapturedPaymentRes,
} from '@/lib/api/core/data-contracts';
import { terminalZeroFill, type TerminalPnlRow } from '../pnl/terminal';
import { clampBoostSkip } from './analysis';

export const BOOST_LIMIT = 50;
export function useAnalysis(from: string, to: string, skip: number, revision: number) {
  const t = useTranslations('analysis');
  const router = useRouter();
  const rangeKey = `${from}|${to}|${revision}`;
  const [primary, setPrimary] = useState<{
    key: string;
    result: ApiResult<BookingAnalysisRes>;
    captured: CapturedPaymentRes[];
  } | null>(null);
  const [profit, setProfit] = useState<ApiResult<BookingAnalysisProfitBucketRes[]> | null>(null);
  const [withdrawals, setWithdrawals] = useState<ApiResult<TerminalPnlRow[]> | null>(null);
  const [boosts, setBoosts] = useState<ApiResult<BookingBoostPageRes> | null>(null);
  const [boostLoading, setBoostLoading] = useState(true);
  const [profitLoading, setProfitLoading] = useState(true);
  const [withdrawalLoading, setWithdrawalLoading] = useState(true);
  const [boostRevision, setBoostRevision] = useState(0);
  const [profitRevision, setProfitRevision] = useState(0);
  const [withdrawalRevision, setWithdrawalRevision] = useState(0);
  useEffect(() => {
    let active = true;
    async function load() {
      const api = browserApi();
      const result = await callApi(() => api.vBookingAnalysisDetail('1', { After: from, Before: to }), t('loadError'));
      if (!active) return;
      const captured = await callApi(
        () => api.vPaymentCapturedDetail('1', { After: from, Before: to, Limit: 100 }),
        t('captured.loadError'),
      );
      if (!active) return;
      if (result.ok && !captured.ok) toast.error(t('captured.loadError'));
      setPrimary({ key: rangeKey, result, captured: captured.ok ? captured.data : [] });
    }
    void load();
    return () => {
      active = false;
    };
  }, [from, to, rangeKey, t]);
  const ready = primary?.key === rangeKey;
  useEffect(() => {
    if (!ready) return;
    let active = true;
    async function load() {
      setProfitLoading(true);
      const r = await callApi(
        () => browserApi().vBookingAnalysisProfitDetail('1', { After: from, Before: to }),
        t('profit.loadError'),
      );
      if (active) {
        setProfit(r);
        setProfitLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [ready, from, to, rangeKey, profitRevision, t]);
  useEffect(() => {
    if (!ready) return;
    let active = true;
    async function load() {
      setWithdrawalLoading(true);
      const r = await callApi(
        () => browserApi().vBookingPnlTerminalDetail('1', { After: from, Before: to }),
        t('withdrawals.loadError'),
      );
      if (!active) return;
      setWithdrawals(r.ok ? { ok: true, data: terminalZeroFill(r.data, from.slice(3), to.slice(3)) } : r);
      if (!r.ok) toast.error(t('withdrawals.loadError'));
      setWithdrawalLoading(false);
    }
    void load();
    return () => {
      active = false;
    };
  }, [ready, from, to, rangeKey, withdrawalRevision, t]);
  useEffect(() => {
    if (!ready) return;
    let active = true;
    async function load() {
      setBoostLoading(true);
      const r = await callApi(
        () =>
          browserApi().vBookingAnalysisBoostsDetail('1', { After: from, Before: to, Limit: BOOST_LIMIT, Skip: skip }),
        t('boosts.loadError'),
      );
      if (!active) return;
      if (r.ok) {
        const clamped = clampBoostSkip(skip, r.data.total, BOOST_LIMIT);
        if (clamped !== skip) {
          const q = new URLSearchParams(window.location.search);
          if (clamped) q.set('boost', String(clamped / BOOST_LIMIT + 1));
          else q.delete('boost');
          router.replace(`/analysis${q.size ? `?${q}` : ''}`, { scroll: false });
          return;
        }
      }
      setBoosts(r);
      setBoostLoading(false);
    }
    void load();
    return () => {
      active = false;
    };
  }, [ready, from, to, rangeKey, skip, boostRevision, router, t]);
  return {
    primary: ready ? primary : null,
    loading: !ready,
    profit,
    withdrawals,
    boosts,
    profitLoading: !ready || profitLoading,
    withdrawalLoading: !ready || withdrawalLoading,
    boostLoading: !ready || boostLoading,
    retryBoosts: () => setBoostRevision(r => r + 1),
    retryProfit: () => setProfitRevision(r => r + 1),
    retryWithdrawals: () => setWithdrawalRevision(r => r + 1),
  };
}
