import React, { useEffect, useMemo, useState } from 'react';
import { Banknote, CalendarDays, Loader2 } from 'lucide-react';

import { useApp } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';
import { fetchIndicacoes, formatIndicadorRates, getIndicadorCommissionTotals, getIndicadorPrevia } from '@/lib/indicacoes';
import { Indicacao } from '@/types';

const formatCurrency = (value: number) =>
  (Number.isFinite(value) ? value : 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const formatDateBR = (value?: string) => {
  if (!value) return '—';
  const date = new Date(value);
  return isNaN(date.getTime()) ? '—' : date.toLocaleDateString('pt-BR');
};

const formatCompetence = (competenceMonth?: string) => {
  if (!competenceMonth) return undefined;
  const parsed = new Date(`${competenceMonth}-01T00:00:00`);
  if (isNaN(parsed.getTime())) return competenceMonth;
  return parsed.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
};

export const IndicadorComissoes = () => {
  const { user } = useAuth();
  const { commissions, crmLeads, crmStages, teamMembers } = useApp();
  const [indicacoes, setIndicacoes] = useState<Indicacao[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const all = await fetchIndicacoes();
      if (!cancelled) {
        setIndicacoes(all.filter((item) => item.indicadorId === user?.id));
        setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const myMember = useMemo(
    () => teamMembers.find((item) => item.authUserId === user?.id || item.id === user?.id),
    [teamMembers, user?.id],
  );
  const defaultCoefficientInput = {
    rates: myMember?.indicadorRates,
    coefficient: myMember?.commissionCoefficient,
  };

  const commissionsById = useMemo(
    () => new Map(commissions.map((commission) => [String(commission.id), commission])),
    [commissions],
  );

  const linkedRows = useMemo(
    () =>
      indicacoes
        .filter((indicacao) => indicacao.commissionId)
        .map((indicacao) => {
          const commission = commissionsById.get(String(indicacao.commissionId));
          if (!commission) return null;
          const coefficientInput = {
            rates: indicacao.indicadorRates ?? commission.indicadorRates ?? myMember?.indicadorRates,
            coefficient: indicacao.coeficienteAplicado ?? commission.indicadorCoefficient ?? myMember?.commissionCoefficient,
          };
          return { indicacao, commission, coefficientInput, totals: getIndicadorCommissionTotals(commission, coefficientInput, { until13: true }) };
        })
        .filter(Boolean) as Array<{
        indicacao: Indicacao;
        commission: (typeof commissions)[number];
        coefficientInput: typeof defaultCoefficientInput;
        totals: ReturnType<typeof getIndicadorCommissionTotals>;
      }>,
    [indicacoes, commissionsById, myMember],
  );

  const summary = useMemo(() => {
    let recebidas = 0;
    let aReceber = 0;
    linkedRows.forEach((row) => {
      recebidas += row.totals.recebidas;
      aReceber += row.totals.aReceber;
    });
    return { recebidas, aReceber };
  }, [linkedRows]);

  const previa = useMemo(
    () => getIndicadorPrevia(indicacoes, crmLeads, crmStages, defaultCoefficientInput),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [indicacoes, crmLeads, crmStages, myMember],
  );

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-10 w-10 animate-spin text-brand-500" />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl p-4 sm:p-8">
      <h1 className="mb-1 flex items-center gap-2 text-2xl font-black text-gray-900 dark:text-white">
        <Banknote className="h-6 w-6 text-green-600" /> Minhas Comissões
      </h1>
      <p className="mb-5 text-sm text-gray-500 dark:text-gray-400">
        Suas comissões são calculadas sobre as vendas vinculadas às suas indicações, seguindo as parcelas do relatório de comissões.
      </p>

      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-yellow-200 bg-yellow-50 p-5 dark:border-yellow-800/50 dark:bg-yellow-900/20">
          <p className="text-xs font-bold uppercase tracking-wide text-yellow-800 dark:text-yellow-300">A receber</p>
          <p className="mt-2 text-2xl font-black text-yellow-900 dark:text-yellow-200">{formatCurrency(summary.aReceber)}</p>
        </div>
        <div className="rounded-2xl border border-blue-200 bg-blue-50 p-5 dark:border-blue-800/50 dark:bg-blue-900/20">
          <p className="text-xs font-bold uppercase tracking-wide text-blue-800 dark:text-blue-300">Prévia</p>
          <p className="mt-2 text-2xl font-black text-blue-900 dark:text-blue-200">{formatCurrency(previa)}</p>
          <p className="mt-1 text-xs text-blue-700 dark:text-blue-400">Estimado das oportunidades em andamento</p>
        </div>
        <div className="rounded-2xl border border-green-200 bg-green-50 p-5 dark:border-green-800/50 dark:bg-green-900/20">
          <p className="text-xs font-bold uppercase tracking-wide text-green-800 dark:text-green-300">Recebidas</p>
          <p className="mt-2 text-2xl font-black text-green-900 dark:text-green-200">{formatCurrency(summary.recebidas)}</p>
        </div>
      </div>

      {linkedRows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center dark:border-slate-600 dark:bg-slate-800">
          <p className="font-bold text-gray-700 dark:text-gray-200">Nenhuma comissão ainda</p>
          <p className="mt-1 text-sm text-gray-400">
            Quando uma indicação sua virar venda e a comissão for vinculada, os valores aparecem aqui.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {linkedRows.map(({ indicacao, commission, coefficientInput, totals }) => (
            <div key={indicacao.id} className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-bold text-gray-900 dark:text-white">{commission.clientName}</p>
                  <p className="text-xs text-gray-400">
                    Indicado: {indicacao.nomeIndicado} • Venda em {formatDateBR(commission.date)} • {commission.type} {commission.group}/{commission.quota}
                  </p>
                </div>
                <span className="rounded-full bg-gray-100 px-2.5 py-1 text-[11px] font-bold text-gray-600 dark:bg-slate-700 dark:text-gray-300">
                  {totals.paidCount}/{totals.paidCount + totals.pendingCount} parcelas pagas
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 text-sm lg:grid-cols-4">
                <div>
                  <p className="text-[11px] font-bold uppercase text-gray-400">Crédito vendido</p>
                  <p className="font-bold text-gray-900 dark:text-white">{formatCurrency(Number(commission.value) || 0)}</p>
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase text-gray-400">Comissão total da operação</p>
                  <p className="font-bold text-gray-900 dark:text-white">{formatCurrency(Number(commission.netValue) || 0)}</p>
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase text-gray-400">Seus coeficientes (1–10 / 11–13 / 14+)</p>
                  <p className="font-bold text-gray-900 dark:text-white">{formatIndicadorRates(coefficientInput, { until13: true })}% do crédito</p>
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase text-gray-400">Sua comissão total</p>
                  <p className="font-bold text-green-700 dark:text-green-300">{formatCurrency(totals.total)}</p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
                <span>Recebido: <strong className="text-green-600 dark:text-green-400">{formatCurrency(totals.recebidas)}</strong></span>
                <span>A receber: <strong className="text-yellow-700 dark:text-yellow-300">{formatCurrency(totals.aReceber)}</strong></span>
                <span>1ª parcela: <strong className="text-gray-700 dark:text-gray-200">{formatCurrency(totals.perInstallment)}</strong></span>
                {totals.nextCompetenceMonth && (
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="h-3.5 w-3.5" />
                    Próxima parcela: {formatCompetence(totals.nextCompetenceMonth)}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
