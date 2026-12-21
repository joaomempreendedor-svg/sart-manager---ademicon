import React, { useEffect, useMemo, useState } from 'react';
import { Loader2, Trophy } from 'lucide-react';

import { useApp } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';
import { buildIndicadorRanking, fetchIndicacoes, RankingPeriod } from '@/lib/indicacoes';
import { Indicacao } from '@/types';

const formatCurrency = (value: number) =>
  (Number.isFinite(value) ? value : 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const PERIOD_OPTIONS: Array<{ key: RankingPeriod; label: string }> = [
  { key: 'current', label: 'Mês atual' },
  { key: 'previous', label: 'Mês anterior' },
  { key: 'all', label: 'Geral' },
];

const medalFor = (position: number) =>
  position === 1 ? '🥇' : position === 2 ? '🥈' : position === 3 ? '🥉' : `${position}º`;

export const IndicadorRanking = () => {
  const { user } = useAuth();
  const { commissions, teamMembers } = useApp();
  const [indicacoes, setIndicacoes] = useState<Indicacao[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [period, setPeriod] = useState<RankingPeriod>('current');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const all = await fetchIndicacoes();
      if (!cancelled) {
        setIndicacoes(all);
        setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const indicadores = useMemo(
    () => teamMembers.filter((member) => (member.hierarchyLevel === 'INDICADOR' || member.roles.includes('INDICADOR'))),
    [teamMembers],
  );

  const ranking = useMemo(
    () => buildIndicadorRanking(indicadores, indicacoes, commissions, period),
    [indicadores, indicacoes, commissions, period],
  );

  const totalVendasPrograma = useMemo(() => ranking.reduce((sum, row) => sum + row.vendas, 0), [ranking]);
  const myPosition = ranking.findIndex((row) => row.indicadorId === user?.id);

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
        <Trophy className="h-6 w-6 text-amber-500" /> Ranking de Indicadores
      </h1>
      <p className="mb-5 text-sm text-gray-500 dark:text-gray-400">
        Total de vendas do programa no período: <strong className="text-gray-900 dark:text-white">{totalVendasPrograma}</strong>
        {myPosition >= 0 && (
          <>
            {' '}• Sua posição: <strong className="text-brand-600 dark:text-brand-400">{myPosition + 1}º</strong>
          </>
        )}
      </p>

      <div className="mb-5 flex w-fit flex-wrap gap-1 rounded-xl bg-gray-100 p-1 dark:bg-slate-800">
        {PERIOD_OPTIONS.map((option) => (
          <button
            key={option.key}
            onClick={() => setPeriod(option.key)}
            className={`rounded-lg px-4 py-2 text-sm font-bold transition ${
              period === option.key
                ? 'bg-white text-brand-600 shadow-sm dark:bg-slate-700 dark:text-brand-400'
                : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-left text-xs uppercase tracking-wide text-gray-400 dark:border-slate-700">
                <th className="px-4 py-3">#</th>
                <th className="px-4 py-3">Indicador</th>
                <th className="px-4 py-3 text-right">Indicações</th>
                <th className="px-4 py-3 text-right">Vendas</th>
                <th className="px-4 py-3 text-right">Crédito vendido</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-slate-700">
              {ranking.map((row, index) => {
                const isMe = row.indicadorId === user?.id;
                return (
                  <tr key={row.indicadorId} className={isMe ? 'bg-brand-50 dark:bg-brand-900/20' : ''}>
                    <td className="px-4 py-3 text-base">{medalFor(index + 1)}</td>
                    <td className="px-4 py-3 font-bold text-gray-900 dark:text-white">
                      {row.nome} {isMe && <span className="ml-1 rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-bold text-white">VOCÊ</span>}
                    </td>
                    <td className="px-4 py-3 text-right text-gray-600 dark:text-gray-300">{row.indicacoes}</td>
                    <td className="px-4 py-3 text-right font-bold text-gray-900 dark:text-white">{row.vendas}</td>
                    <td className="px-4 py-3 text-right text-gray-600 dark:text-gray-300">{formatCurrency(row.volume)}</td>
                  </tr>
                );
              })}
              {ranking.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-sm text-gray-400">
                    Nenhum indicador cadastrado ainda.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
