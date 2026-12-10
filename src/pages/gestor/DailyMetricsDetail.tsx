import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BarChart3, CalendarDays, ChevronRight, ClipboardList, Loader2,PhoneCall, RefreshCw, Target, TrendingUp, Users } from 'lucide-react';
import toast from 'react-hot-toast';

import { useApp } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { DailyMetricConfig } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface PublicMetricConsultant {
  id: string;
  name: string;
  is_active: boolean;
  order_index: number;
}

interface MetricEntry {
  id: string;
  consultant_id: string;
  metric_config_id: string;
  entry_date: string;
  value: number;
}

interface ConsultantTarget {
  consultant_id: string;
  metric_config_id: string;
  target_value: number | null;
  daily_target_value?: number | null;
  weekly_target_value?: number | null;
}

interface MetricIndication {
  id: string;
  consultant_id: string;
  name: string;
  phone: string | null;
  entry_date: string;
}

interface MetricProposal {
  id: string;
  consultant_id: string;
  name: string;
  description: string | null;
  value: number | null;
  return_date: string | null;
  status: string;
  entry_date: string;
}

const formatMetricValue = (config: DailyMetricConfig, rawValue: number) => {
  if (config.type === 'currency') {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(rawValue / 100);
  }
  return new Intl.NumberFormat('pt-BR').format(rawValue);
};

/** Valor do modelo (texto canônico da configuração) na mesma unidade dos lançamentos. */
const modelValueToStored = (metricType: DailyMetricConfig['type'], rawValue: string) => {
  const text = String(rawValue || '').trim();
  if (!text || !/\d/.test(text)) return 0;
  if (metricType !== 'currency') return Math.round(Number(text));
  const numericValue = Number(text.includes(',') ? text.replace(/\./g, '').replace(',', '.') : text);
  return Number.isFinite(numericValue) ? Math.round(numericValue * 100) : 0;
};

const formatDateBR = (isoDate: string) =>
  new Date(`${isoDate}T12:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', weekday: 'short' });

const formatDateShort = (isoDate: string) =>
  new Date(`${isoDate}T12:00:00`).toLocaleDateString('pt-BR');

type PeriodMode = 'monthly' | 'weekly' | 'daily';

const toLocalISODate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const shiftISODate = (isoDate: string, days: number) => {
  const date = new Date(`${isoDate}T12:00:00`);
  date.setDate(date.getDate() + days);
  return toLocalISODate(date);
};

/** Segunda-feira da semana que contém a data informada. */
const getWeekStart = (isoDate: string) => {
  const date = new Date(`${isoDate}T12:00:00`);
  const mondayOffset = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - mondayOffset);
  return toLocalISODate(date);
};

const formatPhone = (phone?: string | null) => {
  const digits = (phone || '').replace(/\D/g, '');
  if (digits.length === 11) return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  if (digits.length === 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return phone || '';
};

const proposalStatusClass = (status: string) => {
  if (status === 'Deu negócio') return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300';
  if (status === 'Perdido') return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300';
  return 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300';
};

/**
 * Detalhe das Métricas Diárias por consultor para o gestor.
 * Lê as mesmas tabelas do link público (/metricas): lançamentos, metas
 * individuais, indicações e propostas.
 */
const DailyMetricsDetail = () => {
  const { user } = useAuth();
  const { dailyMetricsConfig, metricGoalModels, consultantGoalTiers } = useApp();

  const todayMonth = useMemo(() => new Date().toISOString().slice(0, 7), []);
  const todayISO = useMemo(() => toLocalISODate(new Date()), []);
  const [periodMode, setPeriodMode] = useState<PeriodMode>('monthly');
  const [selectedMonth, setSelectedMonth] = useState(todayMonth);
  const [selectedWeekRef, setSelectedWeekRef] = useState(todayISO);
  const [selectedDay, setSelectedDay] = useState(todayISO);
  const [selectedConsultantId, setSelectedConsultantId] = useState('all');

  const [consultants, setConsultants] = useState<PublicMetricConsultant[]>([]);
  const [entries, setEntries] = useState<MetricEntry[]>([]);
  const [targets, setTargets] = useState<ConsultantTarget[]>([]);
  const [indications, setIndications] = useState<MetricIndication[]>([]);
  const [proposals, setProposals] = useState<MetricProposal[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const configs = useMemo(
    () => [...dailyMetricsConfig]
      .filter(config => config.is_active !== false)
      .sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0)),
    [dailyMetricsConfig],
  );
  const configIds = useMemo(() => configs.map(config => config.id), [configs]);

  const { periodStart, periodEnd, rangeLabel } = useMemo(() => {
    if (periodMode === 'weekly') {
      const start = getWeekStart(selectedWeekRef);
      const end = shiftISODate(start, 6);
      return {
        periodStart: start,
        periodEnd: end,
        rangeLabel: `Semana de ${formatDateShort(start)} a ${formatDateShort(end)}`,
      };
    }
    if (periodMode === 'daily') {
      return {
        periodStart: selectedDay,
        periodEnd: selectedDay,
        rangeLabel: formatDateBR(selectedDay),
      };
    }
    const [year, month] = selectedMonth.split('-').map(Number);
    const lastDay = new Date(year, month, 0).getDate();
    return {
      periodStart: `${selectedMonth}-01`,
      periodEnd: `${selectedMonth}-${String(lastDay).padStart(2, '0')}`,
      rangeLabel: new Date(`${selectedMonth}-02T12:00:00`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }),
    };
  }, [periodMode, selectedMonth, selectedWeekRef, selectedDay]);

  const loadData = useCallback(async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      const consultantsPromise = supabase
        .from('public_metric_consultants')
        .select('id, name, is_active, order_index')
        .eq('user_id', user.id)
        .order('order_index');

      const [consultantsResult, targetsResult, indicationsResult, proposalsResult] = await Promise.all([
        consultantsPromise,
        supabase
          .from('public_metric_consultant_targets')
          .select('consultant_id, metric_config_id, target_value, daily_target_value, weekly_target_value')
          .eq('user_id', user.id),
        supabase
          .from('public_metric_indications')
          .select('*')
          .eq('user_id', user.id)
          .gte('entry_date', periodStart)
          .lte('entry_date', periodEnd)
          .order('entry_date', { ascending: false }),
        supabase
          .from('public_metric_proposals')
          .select('*')
          .eq('user_id', user.id)
          .gte('entry_date', periodStart)
          .lte('entry_date', periodEnd)
          .order('entry_date', { ascending: false }),
      ]);

      if (consultantsResult.error) throw consultantsResult.error;
      setConsultants(consultantsResult.data || []);
      setTargets(targetsResult.error ? [] : (targetsResult.data || []) as ConsultantTarget[]);
      setIndications(indicationsResult.error ? [] : (indicationsResult.data || []) as MetricIndication[]);
      setProposals(proposalsResult.error ? [] : (proposalsResult.data || []) as MetricProposal[]);

      if (configIds.length > 0) {
        const { data, error } = await supabase
          .from('public_metric_entries')
          .select('*')
          .in('metric_config_id', configIds)
          .gte('entry_date', periodStart)
          .lte('entry_date', periodEnd)
          .order('entry_date', { ascending: false });
        if (error) throw error;
        setEntries(data || []);
      } else {
        setEntries([]);
      }
    } catch (error: any) {
      console.error(error);
      toast.error('Não foi possível carregar o detalhe das métricas.');
    } finally {
      setIsLoading(false);
    }
  }, [user, configIds, periodStart, periodEnd]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const consultantName = useCallback(
    (consultantId: string) => consultants.find(c => c.id === consultantId)?.name || 'Consultor',
    [consultants],
  );

  /** Soma por consultor × métrica e dias distintos com lançamento. */
  const summaryByConsultant = useMemo(() => {
    const map = new Map<string, { totals: Record<string, number>; days: Set<string> }>();
    consultants.forEach(consultant => map.set(consultant.id, { totals: {}, days: new Set() }));
    entries.forEach(entry => {
      const bucket = map.get(entry.consultant_id) || { totals: {}, days: new Set<string>() };
      bucket.totals[entry.metric_config_id] = (bucket.totals[entry.metric_config_id] || 0) + (Number(entry.value) || 0);
      bucket.days.add(entry.entry_date);
      map.set(entry.consultant_id, bucket);
    });
    return map;
  }, [consultants, entries]);

  const indicationsCountByConsultant = useMemo(() => {
    const counts = new Map<string, number>();
    indications.forEach(item => counts.set(item.consultant_id, (counts.get(item.consultant_id) || 0) + 1));
    return counts;
  }, [indications]);

  const proposalsByConsultant = useMemo(() => {
    const map = new Map<string, { total: number; won: number }>();
    proposals.forEach(item => {
      const bucket = map.get(item.consultant_id) || { total: 0, won: 0 };
      bucket.total += 1;
      if (item.status === 'Deu negócio') bucket.won += 1;
      map.set(item.consultant_id, bucket);
    });
    return map;
  }, [proposals]);

  const teamTotals = useMemo(() => {
    const totals: Record<string, number> = {};
    entries.forEach(entry => {
      totals[entry.metric_config_id] = (totals[entry.metric_config_id] || 0) + (Number(entry.value) || 0);
    });
    return totals;
  }, [entries]);

  const selectedConsultant = consultants.find(c => c.id === selectedConsultantId);

  /** Ficha do consultor selecionado: total × meta de cada métrica no período. */
  const consultantMetricCards = useMemo(() => {
    if (!selectedConsultant) return [];
    return configs.map(config => {
      const consultantEntries = entries.filter(
        e => e.consultant_id === selectedConsultant.id && e.metric_config_id === config.id,
      );
      const total = consultantEntries.reduce((sum, e) => sum + (Number(e.value) || 0), 0);
      const targetRow = targets.find(t => t.consultant_id === selectedConsultant.id && t.metric_config_id === config.id);
      // A meta do consultor segue o modelo (Ouro/Prata/Bronze) atribuído a ele.
      // A meta geral da métrica é da equipe e NÃO é aplicada ao indivíduo:
      // sem modelo, vale apenas a meta individual gravada para ele.
      const tier = consultantGoalTiers[selectedConsultant.id];
      const modelValues = tier ? metricGoalModels[tier]?.[config.id] : undefined;
      const modelTarget = modelValues
        ? modelValueToStored(config.type, periodMode === 'weekly' ? modelValues.weekly : periodMode === 'daily' ? modelValues.daily : modelValues.monthly)
        : 0;
      const individualTarget = periodMode === 'weekly'
        ? Number(targetRow?.weekly_target_value || 0)
        : periodMode === 'daily'
          ? Number(targetRow?.daily_target_value || 0)
          : Number(targetRow?.target_value || 0);
      const target = modelTarget > 0 ? modelTarget : individualTarget;
      const daysWithEntry = new Set(consultantEntries.map(e => e.entry_date)).size;
      const bestDay = consultantEntries.reduce((max, e) => Math.max(max, Number(e.value) || 0), 0);
      return {
        config,
        tierLabel: tier ? { ouro: 'Ouro', prata: 'Prata', bronze: 'Bronze' }[tier] : null,
        total,
        target,
        percent: target > 0 ? Math.round((total / target) * 100) : null,
        daysWithEntry,
        averagePerDay: daysWithEntry > 0 ? total / daysWithEntry : 0,
        bestDay,
      };
    });
  }, [selectedConsultant, configs, entries, targets, periodMode, metricGoalModels, consultantGoalTiers]);

  /** Dia a dia do consultor selecionado no período. */
  const consultantDailyRows = useMemo(() => {
    if (!selectedConsultant) return [];
    const consultantEntries = entries.filter(e => e.consultant_id === selectedConsultant.id);
    const consultantIndications = indications.filter(i => i.consultant_id === selectedConsultant.id);
    const consultantProposals = proposals.filter(p => p.consultant_id === selectedConsultant.id);

    const dates = Array.from(new Set([
      ...consultantEntries.map(e => e.entry_date),
      ...consultantIndications.map(i => i.entry_date),
      ...consultantProposals.map(p => p.entry_date),
    ])).sort((a, b) => b.localeCompare(a));

    return dates.map(date => ({
      date,
      values: configs.map(config => consultantEntries
        .filter(e => e.entry_date === date && e.metric_config_id === config.id)
        .reduce((sum, e) => sum + (Number(e.value) || 0), 0)),
      indicationsCount: consultantIndications.filter(i => i.entry_date === date).length,
      proposalsCount: consultantProposals.filter(p => p.entry_date === date).length,
    }));
  }, [selectedConsultant, configs, entries, indications, proposals]);

  const consultantIndications = useMemo(
    () => (selectedConsultant ? indications.filter(i => i.consultant_id === selectedConsultant.id) : []),
    [selectedConsultant, indications],
  );
  const consultantProposals = useMemo(
    () => (selectedConsultant ? proposals.filter(p => p.consultant_id === selectedConsultant.id) : []),
    [selectedConsultant, proposals],
  );

  return (
    <div className="container mx-auto space-y-6 p-4 md:p-6 lg:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900 dark:text-white">
            <BarChart3 className="h-6 w-6 text-brand-600" />
            Métricas Diárias — detalhe por consultor
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Totais, metas, dia a dia, indicações e propostas de cada consultor no período selecionado.
          </p>
        </div>
        <Button variant="outline" onClick={loadData} disabled={isLoading} className="shrink-0">
          <RefreshCw className={`mr-2 h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          Atualizar
        </Button>
      </div>

      <Card>
        <CardContent className="space-y-4 pt-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-gray-500 dark:text-gray-400">Período:</span>
            <div className="flex rounded-lg bg-gray-100 p-1 dark:bg-slate-700">
              {([
                { mode: 'monthly', label: 'Mês' },
                { mode: 'weekly', label: 'Semana' },
                { mode: 'daily', label: 'Dia' },
              ] as { mode: PeriodMode; label: string }[]).map(option => (
                <button
                  key={option.mode}
                  type="button"
                  onClick={() => setPeriodMode(option.mode)}
                  className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                    periodMode === option.mode
                      ? 'bg-white text-brand-700 shadow-sm dark:bg-slate-900 dark:text-brand-300'
                      : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <span className="text-sm font-medium capitalize text-gray-700 dark:text-gray-200">{rangeLabel}</span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:max-w-2xl">
          {periodMode === 'monthly' && (
            <div className="space-y-2">
              <Label htmlFor="detailMonth" className="flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4" /> Mês
              </Label>
              <Input
                id="detailMonth"
                type="month"
                value={selectedMonth}
                onChange={e => setSelectedMonth(e.target.value || todayMonth)}
              />
            </div>
          )}
          {periodMode === 'weekly' && (
            <div className="space-y-2">
              <Label htmlFor="detailWeek" className="flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4" /> Semana (escolha qualquer dia dela)
              </Label>
              <Input
                id="detailWeek"
                type="date"
                value={selectedWeekRef}
                onChange={e => setSelectedWeekRef(e.target.value || todayISO)}
              />
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {formatDateShort(periodStart)} a {formatDateShort(periodEnd)}
              </p>
            </div>
          )}
          {periodMode === 'daily' && (
            <div className="space-y-2">
              <Label htmlFor="detailDay" className="flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4" /> Dia
              </Label>
              <Input
                id="detailDay"
                type="date"
                value={selectedDay}
                onChange={e => setSelectedDay(e.target.value || todayISO)}
              />
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="detailConsultant" className="flex items-center gap-1.5">
              <Users className="h-4 w-4" /> Consultor
            </Label>
            <Select value={selectedConsultantId} onValueChange={setSelectedConsultantId}>
              <SelectTrigger id="detailConsultant" className="w-full">
                <SelectValue placeholder="Todos os consultores" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os consultores</SelectItem>
                {consultants.map(consultant => (
                  <SelectItem key={consultant.id} value={consultant.id}>
                    {consultant.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
        </div>
      ) : consultants.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">
            Nenhum consultor cadastrado no link público de métricas. Cadastre em
            “Métricas Diárias” (configuração) para ver o detalhe aqui.
          </CardContent>
        </Card>
      ) : configs.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">
            Nenhuma métrica configurada. Configure as métricas diárias antes de ver o detalhe.
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5 text-brand-600" />
                Resumo por consultor — <span className="capitalize">{rangeLabel}</span>
              </CardTitle>
              <CardDescription>
                Clique em um consultor para abrir a ficha detalhada. Os valores seguem as mesmas unidades do lançamento.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">
                      <th className="px-3 py-2">Consultor</th>
                      <th className="px-3 py-2 text-center">Dias c/ lançamento</th>
                      {configs.map(config => (
                        <th key={config.id} className="px-3 py-2 text-right">{config.label}</th>
                      ))}
                      <th className="px-3 py-2 text-center">Indicações</th>
                      <th className="px-3 py-2 text-center">Propostas</th>
                      <th className="px-3 py-2" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-slate-700">
                    {consultants
                      .filter(c => selectedConsultantId === 'all' || c.id === selectedConsultantId)
                      .map(consultant => {
                        const summary = summaryByConsultant.get(consultant.id);
                        const proposalsBucket = proposalsByConsultant.get(consultant.id) || { total: 0, won: 0 };
                        return (
                          <tr
                            key={consultant.id}
                            onClick={() => setSelectedConsultantId(consultant.id)}
                            className="cursor-pointer hover:bg-brand-50/60 dark:hover:bg-brand-900/20"
                          >
                            <td className="px-3 py-2.5 font-medium text-gray-900 dark:text-white">
                              {consultant.name}
                              {consultant.is_active === false && (
                                <span className="ml-2 rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-500">inativo</span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-center">{summary?.days.size || 0}</td>
                            {configs.map(config => (
                              <td key={config.id} className="px-3 py-2.5 text-right font-medium">
                                {formatMetricValue(config, summary?.totals[config.id] || 0)}
                              </td>
                            ))}
                            <td className="px-3 py-2.5 text-center">{indicationsCountByConsultant.get(consultant.id) || 0}</td>
                            <td className="px-3 py-2.5 text-center">
                              {proposalsBucket.total > 0 ? `${proposalsBucket.total} (${proposalsBucket.won} negócio)` : 0}
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              <ChevronRight className="inline h-4 w-4 text-gray-400" />
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-brand-100 font-bold text-gray-900 dark:border-brand-900 dark:text-white">
                      <td className="px-3 py-2.5">Total da equipe</td>
                      <td className="px-3 py-2.5 text-center" />
                      {configs.map(config => (
                        <td key={config.id} className="px-3 py-2.5 text-right">
                          {formatMetricValue(config, teamTotals[config.id] || 0)}
                        </td>
                      ))}
                      <td className="px-3 py-2.5 text-center">{indications.length}</td>
                      <td className="px-3 py-2.5 text-center">{proposals.length}</td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </CardContent>
          </Card>

          {selectedConsultant && (
            <>
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Target className="h-5 w-5 text-brand-600" />
                    Ficha de {selectedConsultant.name}
                  </CardTitle>
                  <CardDescription>Total no período × meta do nível do consultor (Ouro/Prata/Bronze). A meta geral da métrica vale só para a equipe.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {consultantMetricCards.map(({ config, tierLabel, total, target, percent, daysWithEntry, averagePerDay, bestDay }) => (
                    <div key={config.id} className="rounded-xl border border-gray-200 p-4 dark:border-slate-700">
                      <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">{config.label}</p>
                      <p className="mt-1 text-xl font-bold text-gray-900 dark:text-white">{formatMetricValue(config, total)}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        Meta: {target > 0 ? formatMetricValue(config, target) : 'não definida'}{tierLabel && <> · modelo {tierLabel}</>}
                        {percent !== null && <> · <span className="font-semibold text-brand-600">{percent}%</span></>}
                      </p>
                      {percent !== null && (
                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-slate-700">
                          <div
                            className={`h-full rounded-full ${percent >= 100 ? 'bg-emerald-500' : 'bg-brand-500'}`}
                            style={{ width: `${Math.min(percent, 100)}%` }}
                          />
                        </div>
                      )}
                      <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                        {daysWithEntry} dia(s) com lançamento · média de {formatMetricValue(config, Math.round(averagePerDay))}/dia · melhor dia {formatMetricValue(config, bestDay)}
                      </p>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <CalendarDays className="h-5 w-5 text-brand-600" />
                    Dia a dia
                  </CardTitle>
                  <CardDescription>Lançamentos de {selectedConsultant.name} no período, do mais recente para o mais antigo.</CardDescription>
                </CardHeader>
                <CardContent>
                  {consultantDailyRows.length === 0 ? (
                    <p className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">
                      Nenhum lançamento deste consultor no período selecionado.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[640px] text-sm">
                        <thead>
                          <tr className="border-b text-left text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">
                            <th className="px-3 py-2">Data</th>
                            {configs.map(config => (
                              <th key={config.id} className="px-3 py-2 text-right">{config.label}</th>
                            ))}
                            <th className="px-3 py-2 text-center">Indicações</th>
                            <th className="px-3 py-2 text-center">Propostas</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-slate-700">
                          {consultantDailyRows.map(row => (
                            <tr key={row.date} className="hover:bg-brand-50/60 dark:hover:bg-brand-900/20">
                              <td className="px-3 py-2 font-medium capitalize text-gray-900 dark:text-white">{formatDateBR(row.date)}</td>
                              {row.values.map((value, index) => (
                                <td key={configs[index].id} className="px-3 py-2 text-right">
                                  {value > 0 ? formatMetricValue(configs[index], value) : '—'}
                                </td>
                              ))}
                              <td className="px-3 py-2 text-center">{row.indicationsCount || '—'}</td>
                              <td className="px-3 py-2 text-center">{row.proposalsCount || '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>

              <div className="grid gap-6 lg:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <PhoneCall className="h-5 w-5 text-indigo-600" />
                      Indicações ({consultantIndications.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {consultantIndications.length === 0 ? (
                      <p className="py-4 text-sm text-gray-500 dark:text-gray-400">Nenhuma indicação lançada no período.</p>
                    ) : (
                      <ul className="space-y-2.5">
                        {consultantIndications.map(item => (
                          <li key={item.id} className="flex items-start justify-between gap-3 rounded-lg border border-gray-100 px-3 py-2 dark:border-slate-700">
                            <div>
                              <p className="text-sm font-medium text-gray-900 dark:text-white">{item.name}</p>
                              {item.phone && <p className="text-xs text-gray-500 dark:text-gray-400">{formatPhone(item.phone)}</p>}
                            </div>
                            <span className="shrink-0 text-xs text-gray-500 dark:text-gray-400">{formatDateShort(item.entry_date)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <ClipboardList className="h-5 w-5 text-amber-600" />
                      Propostas ({consultantProposals.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {consultantProposals.length === 0 ? (
                      <p className="py-4 text-sm text-gray-500 dark:text-gray-400">Nenhuma proposta lançada no período.</p>
                    ) : (
                      <ul className="space-y-2.5">
                        {consultantProposals.map(item => (
                          <li key={item.id} className="rounded-lg border border-gray-100 px-3 py-2 dark:border-slate-700">
                            <div className="flex items-start justify-between gap-3">
                              <p className="text-sm font-medium text-gray-900 dark:text-white">{item.name}</p>
                              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${proposalStatusClass(item.status)}`}>
                                {item.status}
                              </span>
                            </div>
                            {item.description && (
                              <p className="mt-0.5 line-clamp-2 text-xs text-gray-500 dark:text-gray-400">{item.description}</p>
                            )}
                            <p className="mt-1 flex flex-wrap items-center gap-x-3 text-xs text-gray-500 dark:text-gray-400">
                              <span>Lançada em {formatDateShort(item.entry_date)}</span>
                              {item.return_date && <span>Retorno: {formatDateShort(item.return_date)}</span>}
                              {item.value != null && (
                                <span className="font-semibold text-gray-700 dark:text-gray-200">
                                  {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(item.value) / 100)}
                                </span>
                              )}
                            </p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </CardContent>
                </Card>
              </div>

              <p className="flex items-center gap-1.5 text-xs text-gray-400">
                <TrendingUp className="h-3.5 w-3.5" />
                Valores idênticos ao dashboard do link público de métricas — aqui com acesso direto do gestor, sem senha do link.
              </p>
            </>
          )}
        </>
      )}
    </div>
  );
};

export default DailyMetricsDetail;
