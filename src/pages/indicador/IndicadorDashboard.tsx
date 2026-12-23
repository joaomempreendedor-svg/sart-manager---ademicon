import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  CalendarDays,
  CheckCircle2,
  Clock3,
  DollarSign,
  ListChecks,
  Loader2,
  Phone,
  Plus,
  ShieldCheck,
  TrendingUp,
  UserPlus,
  X,
} from 'lucide-react';

import { useApp } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';
import {
  createIndicacao,
  deriveIndicacaoStatus,
  ensureIndicacaoLead,
  fetchIndicacoes,
  findDuplicatePhone,
  getIndicadorCommissionTotals,
  getIndicadorMonthlyAmounts,
  findCommissionForIndicacao,
  getEffectiveIndicadorRates,
  getLeadForIndicacao,
  getStageForLead,
  resolveMemberName,
} from '@/lib/indicacoes';
import { Indicacao } from '@/types';
import { IndicadorRanking } from '@/pages/indicador/IndicadorRanking';

const formatCurrency = (value: number) =>
  (Number.isFinite(value) ? value : 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const formatDateBR = (value?: string) => {
  if (!value) return '—';
  const date = new Date(value);
  return isNaN(date.getTime()) ? '—' : date.toLocaleDateString('pt-BR');
};

const statusClasses: Record<string, string> = {
  'Indicação cadastrada': 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300',
  'Aguardando atendimento': 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
  'Contato realizado': 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
  'Reunião agendada': 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300',
  'Reunião realizada': 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300',
  'Proposta enviada': 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300',
  'Venda realizada': 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
  'Sem interesse': 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
  'Não localizado': 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300',
};

export const IndicadorDashboard = () => {
  const { user } = useAuth();
  const { commissions, crmLeads, crmStages, crmPipelines, teamMembers, addCrmLead, indicadorDefaultCommission } = useApp();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [indicacoes, setIndicacoes] = useState<Indicacao[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'painel' | 'ranking'>('painel');

  useEffect(() => {
    if (isModalOpen) return;
    const timer = setTimeout(() => {
      setViewMode((prev) => (prev === 'painel' ? 'ranking' : 'painel'));
    }, 10000);
    return () => clearTimeout(timer);
  }, [viewMode, isModalOpen]);
  const [isSaving, setIsSaving] = useState(false);

  const [nomeIndicado, setNomeIndicado] = useState('');
  const [telefone, setTelefone] = useState('');
  const [conversa, setConversa] = useState('');
  const [consentimento, setConsentimento] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);

  const myUserId = user?.id || '';
  const myMember = useMemo(
    () => teamMembers.find((member) => member.authUserId === myUserId || member.id === myUserId),
    [teamMembers, myUserId],
  );
  const defaultCoefficientInput = {
    rates: myMember?.indicadorRates,
    coefficient: myMember?.commissionCoefficient,
  };

  const loadIndicacoes = async () => {
    setIsLoading(true);
    try {
      const all = await fetchIndicacoes();
      setIndicacoes(all.filter((item) => item.indicadorId === myUserId));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (myUserId) loadIndicacoes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myUserId]);

  useEffect(() => {
    if (searchParams.get('nova') === '1') {
      setIsModalOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('nova');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const commissionsById = useMemo(
    () => new Map(commissions.map((commission) => [String(commission.id), commission])),
    [commissions],
  );

  const totals = useMemo(() => {
    let recebidas = 0;
    let aReceber = 0;
    let volume = 0;
    let vendas = 0;

    indicacoes.forEach((indicacao) => {
      if (!indicacao.commissionId) return;
      const commission = findCommissionForIndicacao(indicacao, commissions);
      if (!commission) return;
      const result = getIndicadorCommissionTotals(commission, {
        rates: getEffectiveIndicadorRates(commission, indicacao, myMember, indicadorDefaultCommission),
      }, { until13: true });
      recebidas += result.recebidas;
      aReceber += result.aReceber;
      volume += Number(commission.value) || 0;
      vendas += 1;
    });

    return { recebidas, aReceber, volume, vendas };
  }, [indicacoes, commissionsById, myMember]);

  const handlePhoneBlur = () => {
    if (!telefone.trim()) {
      setDuplicateWarning(null);
      return;
    }
    const duplicate = findDuplicatePhone(telefone, indicacoes, crmLeads);
    if (duplicate.indicacao) {
      setDuplicateWarning(`Este telefone já existe nas suas indicações (${duplicate.indicacao.nomeIndicado}). Confira antes de salvar.`);
    } else if (duplicate.lead) {
      setDuplicateWarning(`Este telefone já existe na base de clientes (lead${duplicate.lead.name ? ` de ${duplicate.lead.name}` : ''}). Confira antes de salvar.`);
    } else {
      setDuplicateWarning(null);
    }
  };

  const resetForm = () => {
    setNomeIndicado('');
    setTelefone('');
    setConversa('');
    setConsentimento(false);
    setDuplicateWarning(null);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!nomeIndicado.trim() || !telefone.trim()) {
      toast.error('Informe o nome completo e o telefone do indicado.');
      return;
    }
    if (!consentimento) {
      toast.error('Confirme que a pessoa indicada autorizou o compartilhamento dos dados e o contato comercial.');
      return;
    }

    setIsSaving(true);
    try {
      const created = await createIndicacao({
        indicadorId: myUserId,
        indicadorNome: user?.name,
        nomeIndicado: nomeIndicado.trim(),
        telefone: telefone.trim(),
        conversa: conversa.trim() || undefined,
        consentimento: true,
      });

      // Entra automaticamente na coluna "Novas Indicações" do CRM de Indicações
      // (pipeline própria configurada na aba Indicadores pelo gestor).
      try {
        await ensureIndicacaoLead(created, crmPipelines, crmStages, addCrmLead as any);
      } catch (leadError) {
        console.warn('[indicacoes] Indicação salva, mas falha ao criar lead no CRM:', leadError);
      }

      toast.success('Indicação cadastrada com sucesso!');
      resetForm();
      setIsModalOpen(false);
      await loadIndicacoes();
    } catch (error: any) {
      toast.error(`Erro ao salvar indicação: ${error?.message || 'tente novamente'}`);
    } finally {
      setIsSaving(false);
    }
  };

  const monthlyAmounts = useMemo(
    () => getIndicadorMonthlyAmounts(indicacoes, commissions, myMember, indicadorDefaultCommission),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [indicacoes, commissions, myMember],
  );
  const upcomingMonths = monthlyAmounts.byMonth.filter((row) => row.month >= monthlyAmounts.currentMonth && row.pendingTotal > 0).slice(0, 6);
  const formatMonthLabel = (month: string) => {
    const parsed = new Date(`${month}-01T00:00:00`);
    if (isNaN(parsed.getTime())) return month;
    const label = parsed.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    return label.charAt(0).toUpperCase() + label.slice(1);
  };

  const recentIndicacoes = indicacoes.slice(0, 5);

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-10 w-10 animate-spin text-brand-500" />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl p-4 sm:p-8">
      <div className="mb-3 flex items-center justify-end gap-1 rounded-full bg-gray-100 p-1 dark:bg-slate-800 sm:w-fit sm:rounded-xl">
        <button
          onClick={() => setViewMode('painel')}
          className={`flex-1 rounded-full px-4 py-1.5 text-xs font-black uppercase tracking-wide transition sm:flex-none ${viewMode === 'painel' ? 'bg-white text-emerald-700 shadow-sm dark:bg-slate-700 dark:text-emerald-300' : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'}`}
        >
          Painel
        </button>
        <button
          onClick={() => setViewMode('ranking')}
          className={`flex-1 rounded-full px-4 py-1.5 text-xs font-black uppercase tracking-wide transition sm:flex-none ${viewMode === 'ranking' ? 'bg-white text-emerald-700 shadow-sm dark:bg-slate-700 dark:text-emerald-300' : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'}`}
        >
          Ranking
        </button>
      </div>

      {viewMode === 'ranking' ? (
        <div className="-mx-4 -my-4 sm:-mx-8 sm:-my-8">
          <IndicadorRanking />
        </div>
      ) : (
      <>
      <div className="relative mb-6 overflow-hidden rounded-3xl bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-600 px-6 py-7 text-white shadow-xl shadow-emerald-600/20 sm:px-8 sm:py-8">
        <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/10" />
        <div className="absolute -bottom-16 right-28 h-40 w-40 rounded-full bg-white/5" />
        <div className="relative">
          <h1 className="text-2xl font-black sm:text-3xl">
            Olá, {user?.name?.split(' ')[0] || 'indicador'}! Seja bem-vindo ao Programa de Indicadores.
          </h1>
          <p className="mt-1 text-sm text-white/80">
            Cadastre novas oportunidades e acompanhe suas comissões em tempo real.
          </p>

          <button
            onClick={() => setIsModalOpen(true)}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-8 py-4 text-lg font-black text-emerald-800 shadow-lg transition hover:bg-emerald-50 sm:w-auto"
          >
            <Plus className="h-6 w-6" />
            ADICIONAR INDICAÇÃO
          </button>

          <div className="mt-6">
            <p className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-white/85">
              <DollarSign className="h-4 w-4" /> Total de Comissões Geradas
            </p>
            <p className="mt-1 break-all text-3xl font-black leading-tight sm:text-5xl">
              {formatCurrency(totals.recebidas + totals.aReceber)}
            </p>
            <p className="mt-2 text-sm text-white/75">
              {totals.vendas} {totals.vendas === 1 ? 'venda vinculada' : 'vendas vinculadas'} • Recebido {formatCurrency(totals.recebidas)} • A receber {formatCurrency(totals.aReceber)}
            </p>
          </div>


        </div>
      </div>

      <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-yellow-200 bg-yellow-50 p-5 dark:border-yellow-800/50 dark:bg-yellow-900/20">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-yellow-800 dark:text-yellow-300">
            <Clock3 className="h-4 w-4" /> A receber
          </p>
          <p className="mt-2 text-2xl font-black text-yellow-900 dark:text-yellow-200 sm:text-3xl">{formatCurrency(totals.aReceber)}</p>
          <p className="mt-1 text-xs text-yellow-700 dark:text-yellow-400">Parcelas pendentes das suas vendas vinculadas</p>
        </div>
        <div className="rounded-2xl border border-green-200 bg-green-50 p-5 dark:border-green-800/50 dark:bg-green-900/20">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-green-800 dark:text-green-300">
            <CheckCircle2 className="h-4 w-4" /> Recebidas
          </p>
          <p className="mt-2 text-2xl font-black text-green-900 dark:text-green-200 sm:text-3xl">{formatCurrency(totals.recebidas)}</p>
          <p className="mt-1 text-xs text-green-700 dark:text-green-400">Parcelas já pagas a você</p>
        </div>
      </div>

      <div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-800/50 dark:bg-emerald-900/20">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-sm font-bold text-emerald-900 dark:text-emerald-200">
            <CalendarDays className="h-5 w-5" />
            Para receber em {formatMonthLabel(monthlyAmounts.currentMonth)}: {formatCurrency(monthlyAmounts.toReceiveThisMonth)}
          </p>
          <p className="text-xs text-emerald-700 dark:text-emerald-300">Parcelas pagas com competência neste mês — mesmo fluxo do consultor (receber até dia 05)</p>
        </div>
        {upcomingMonths.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {upcomingMonths.map((row) => (
              <span key={row.month} className="rounded-full bg-white px-3 py-1 text-xs font-bold text-emerald-800 shadow-sm dark:bg-slate-800 dark:text-emerald-300">
                {formatMonthLabel(row.month)}: {formatCurrency(row.pendingTotal)} ({row.count} {row.count === 1 ? 'parcela' : 'parcelas'})
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-900/30 dark:text-brand-400">
            <ListChecks className="h-5 w-5" />
          </span>
          <div>
            <p className="text-2xl font-black text-gray-900 dark:text-white">{indicacoes.length}</p>
            <p className="text-xs font-bold uppercase tracking-wide text-gray-400">Indicações realizadas</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-green-50 text-green-600 dark:bg-green-900/30 dark:text-green-400">
            <Banknote className="h-5 w-5" />
          </span>
          <div>
            <p className="text-2xl font-black text-gray-900 dark:text-white">{totals.vendas}</p>
            <p className="text-xs font-bold uppercase tracking-wide text-gray-400">Vendas geradas</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-purple-50 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400">
            <DollarSign className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-2xl font-black text-gray-900 dark:text-white">{formatCurrency(totals.volume)}</p>
            <p className="text-xs font-bold uppercase tracking-wide text-gray-400">Crédito vendido</p>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-base font-bold text-gray-900 dark:text-white">
            <TrendingUp className="h-5 w-5 text-brand-500" />
            Indicações recentes
          </h2>
          <button
            onClick={() => navigate('/indicador/minhas-indicacoes')}
            className="inline-flex items-center gap-1 text-sm font-bold text-brand-600 hover:text-brand-700 dark:text-brand-400"
          >
            Ver todas <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {recentIndicacoes.length === 0 ? (
          <p className="py-6 text-center text-sm text-gray-400">
            Nenhuma indicação ainda. Toque em <strong>Adicionar Indicação</strong> para começar.
          </p>
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-slate-700">
            {recentIndicacoes.map((indicacao) => {
              const lead = getLeadForIndicacao(indicacao, crmLeads);
              const status = deriveIndicacaoStatus(indicacao, lead, getStageForLead(lead, crmStages));
              return (
                <li key={indicacao.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div className="min-w-0">
                    <p className="font-bold text-gray-900 dark:text-white">{indicacao.nomeIndicado}</p>
                    <p className="text-xs text-gray-400">
                      {formatDateBR(indicacao.created_at)}
                      {lead ? ` • Consultor: ${resolveMemberName(teamMembers, lead.consultant_id) || 'aguardando atribuição'}` : ''}
                    </p>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${statusClasses[status]}`}>{status}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      </>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 sm:items-center sm:p-4" onClick={() => setIsModalOpen(false)}>
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-xl dark:bg-slate-800" onClick={(event) => event.stopPropagation()}>
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h3 className="flex items-center gap-2 text-lg font-black text-gray-900 dark:text-white">
                  <UserPlus className="h-5 w-5 text-brand-500" />
                  Nova indicação
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">Preencha nome e telefone da pessoa indicada.</p>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="rounded-md p-1.5 text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="indicado-nome" className="mb-1 block text-xs font-bold uppercase text-gray-500 dark:text-gray-400">
                  Nome completo do indicado *
                </label>
                <input
                  id="indicado-nome"
                  type="text"
                  required
                  value={nomeIndicado}
                  onChange={(event) => setNomeIndicado(event.target.value)}
                  placeholder="Ex.: Maria Silva"
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-base text-gray-900 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 dark:border-slate-600 dark:bg-slate-700 dark:text-white sm:text-sm"
                />
              </div>

              <div>
                <label htmlFor="indicado-telefone" className="mb-1 block text-xs font-bold uppercase text-gray-500 dark:text-gray-400">
                  Telefone *
                </label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    id="indicado-telefone"
                    type="tel"
                    required
                    value={telefone}
                    onChange={(event) => setTelefone(event.target.value)}
                    onBlur={handlePhoneBlur}
                    placeholder="(44) 99999-0000"
                    className="w-full rounded-lg border border-gray-300 bg-white py-2.5 pl-10 pr-3 text-base text-gray-900 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 dark:border-slate-600 dark:bg-slate-700 dark:text-white sm:text-sm"
                  />
                </div>
                {duplicateWarning && (
                  <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700 dark:bg-amber-900/20 dark:text-amber-300">
                    <AlertTriangle className="mt-px h-3.5 w-3.5 flex-shrink-0" />
                    {duplicateWarning}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="indicado-conversa" className="mb-1 block text-xs font-bold uppercase text-gray-500 dark:text-gray-400">
                  O que foi conversado? <span className="normal-case text-gray-400">(opcional)</span>
                </label>
                <textarea
                  id="indicado-conversa"
                  rows={3}
                  value={conversa}
                  onChange={(event) => setConversa(event.target.value)}
                  placeholder="Ex.: Tem interesse em comprar um imóvel e quer receber uma proposta."
                  className="w-full resize-y rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-base text-gray-900 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 dark:border-slate-600 dark:bg-slate-700 dark:text-white sm:text-sm"
                />
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-lg bg-gray-50 px-3 py-2.5 text-sm text-gray-600 dark:bg-slate-900/50 dark:text-gray-300">
                <input
                  type="checkbox"
                  checked={consentimento}
                  onChange={(event) => setConsentimento(event.target.checked)}
                  className="mt-0.5 h-4 w-4 flex-shrink-0 rounded border-gray-300 text-brand-600 focus:ring-brand-500"
                />
                <span className="flex items-start gap-1.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 flex-shrink-0 text-green-600" />
                  Confirmo que a pessoa indicada autorizou o compartilhamento dos seus dados e o contato comercial. *
                </span>
              </label>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 rounded-xl border border-gray-300 px-4 py-3 text-sm font-bold text-gray-700 transition hover:bg-gray-50 dark:border-slate-600 dark:text-gray-200 dark:hover:bg-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex flex-[2] items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-black text-white transition hover:bg-brand-700 disabled:opacity-60"
                >
                  {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                  Salvar indicação
                </button>
              </div>

              <p className="flex items-center gap-1.5 text-[11px] text-gray-400">
                <CalendarDays className="h-3.5 w-3.5" />
                Data e hora são registradas automaticamente.
              </p>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
