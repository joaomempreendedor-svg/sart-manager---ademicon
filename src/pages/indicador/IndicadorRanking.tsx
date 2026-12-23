import React, { useEffect, useMemo, useState } from 'react';
import { DollarSign, Loader2, Target, TrendingUp, Trophy } from 'lucide-react';

import { useApp } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';
import { buildRankingGeral, fetchIndicacoes, fetchIndicadoresConfig, RankingFakeProfile, RankingGeralRow } from '@/lib/indicacoes';
import { Indicacao } from '@/types';

const formatCurrency = (value: number) =>
  (Number.isFinite(value) ? value : 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const medalFor = (position: number) => (position === 1 ? '🥇' : position === 2 ? '🥈' : position === 3 ? '🥉' : `${position}º`);

/** Crédito vendido abreviado p/ caber no celular: 100 mil, 1,5 mi... */
const formatCompactCurrency = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1 }).format(
    Number.isFinite(value) ? value : 0,
  );

const podiumStyles = [
  { ring: 'border-yellow-300 bg-gradient-to-b from-yellow-50 to-amber-100 dark:from-yellow-900/30 dark:to-amber-900/20', medal: '🥇', height: 'pb-8 pt-6 sm:pb-10 sm:pt-8' },
  { ring: 'border-gray-300 bg-gradient-to-b from-gray-50 to-slate-100 dark:from-slate-800 dark:to-slate-700/60', medal: '🥈', height: 'pb-5 pt-4 sm:pb-6 sm:pt-5' },
  { ring: 'border-orange-300 bg-gradient-to-b from-orange-50 to-amber-50 dark:from-orange-900/20 dark:to-amber-900/10', medal: '🥉', height: 'pb-4 pt-3 sm:pb-5 sm:pt-4' },
];

export const IndicadorRanking = () => {
  const { user } = useAuth();
  const { commissions, teamMembers, indicadorDefaultCommission } = useApp();
  const [indicacoes, setIndicacoes] = useState<Indicacao[]>([]);
  const [fakeProfiles, setFakeProfiles] = useState<RankingFakeProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [allIndicacoes, config] = await Promise.all([fetchIndicacoes(), fetchIndicadoresConfig()]);
      if (!cancelled) {
        setIndicacoes(allIndicacoes);
        setFakeProfiles(config.fakeProfiles);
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
    () => buildRankingGeral({ indicadores, indicacoes, commissions, fakeProfiles, defaultCommission: indicadorDefaultCommission }),
    [indicadores, indicacoes, commissions, fakeProfiles, indicadorDefaultCommission],
  );

  const myPosition = ranking.findIndex((row) => row.id === user?.id);
  const leaderCommission = ranking[0]?.comissaoGerada || 0;
  const totals = useMemo(
    () => ({
      vendas: ranking.reduce((sum, row) => sum + row.vendas, 0),
      volume: ranking.reduce((sum, row) => sum + row.volume, 0),
      comissao: ranking.reduce((sum, row) => sum + row.comissaoGerada, 0),
    }),
    [ranking],
  );

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-10 w-10 animate-spin text-brand-500" />
      </div>
    );
  }

  const podiumRows = ranking.slice(0, 3);
  const podiumOrder: Array<{ row: RankingGeralRow; position: number }> = [];
  if (podiumRows[1]) podiumOrder.push({ row: podiumRows[1], position: 2 });
  if (podiumRows[0]) podiumOrder.push({ row: podiumRows[0], position: 1 });
  if (podiumRows[2]) podiumOrder.push({ row: podiumRows[2], position: 3 });

  return (
    <div className="mx-auto w-full max-w-6xl p-4 sm:p-8">
      <div className="relative mb-6 overflow-hidden rounded-3xl bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-600 px-6 py-7 text-white shadow-xl shadow-emerald-600/20 sm:px-8">
        <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/10" />
        <div className="relative">
          <h1 className="flex items-center gap-2 text-2xl font-black sm:text-3xl">
            <Trophy className="h-7 w-7" /> Ranking Geral
          </h1>
          <p className="mt-1 text-sm text-white/80">
            Indicações, vendas, crédito vendido e comissão gerada de todos os indicadores do programa.
            {myPosition >= 0 && (
              <>
                {' '}Sua posição: <strong className="text-white">{myPosition + 1}º</strong>
              </>
            )}
          </p>
          <div className="mt-5 flex flex-wrap gap-x-6 gap-y-1 text-sm font-semibold text-white/90">
            <span className="inline-flex items-center gap-1.5"><Target className="h-4 w-4" /> {totals.vendas} vendas no programa</span>
            <span className="inline-flex items-center gap-1.5"><TrendingUp className="h-4 w-4" /> {formatCurrency(totals.volume)} em crédito vendido</span>
            <span className="inline-flex items-center gap-1.5"><DollarSign className="h-4 w-4" /> {formatCurrency(totals.comissao)} em comissões geradas</span>
          </div>
        </div>
      </div>

      {ranking.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center dark:border-slate-600 dark:bg-slate-800">
          <p className="font-bold text-gray-700 dark:text-gray-200">Nenhum indicador no ranking ainda</p>
          <p className="mt-1 text-sm text-gray-400">Quando as primeiras indicações e vendas entrarem, o ranking aparece aqui.</p>
        </div>
      ) : (
        <>
          {podiumRows.length > 0 && (
            <div className="mb-6 flex flex-col gap-2 sm:grid sm:grid-cols-3 sm:items-end sm:gap-4">
              {podiumOrder.map(({ row, position }) => {
                const style = podiumStyles[position - 1];
                const isMe = row.id === user?.id;
                return (
                  <div
                    key={row.id}
                    className={`rounded-t-3xl border-2 ${style.ring} ${style.height} px-2 py-3 text-center shadow-sm sm:px-4 ${position === 1 ? 'order-1 sm:order-2 sm:-translate-y-3' : position === 2 ? 'order-2 sm:order-1' : 'order-3 sm:order-3'}`}
                  >
                    <div className="text-3xl sm:text-4xl">{style.medal}</div>
                    <p className={`mt-1 truncate font-black text-gray-900 dark:text-white ${position === 1 ? 'text-base sm:text-xl' : 'text-sm sm:text-base'}`}>
                      {row.nome} {isMe && <span className="ml-1 rounded-full bg-brand-600 px-2 py-0.5 align-middle text-[10px] font-bold text-white">VOCÊ</span>}
                    </p>
                    <p className={`break-all font-black leading-tight text-emerald-700 dark:text-emerald-300 ${position === 1 ? 'text-base sm:text-2xl' : 'text-sm sm:text-lg'}`}>
                      {formatCurrency(row.comissaoGerada)}
                    </p>
                    <p className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">
                      {row.vendas} {row.vendas === 1 ? 'venda' : 'vendas'} • {row.indicacoes} indicações
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <div className="space-y-2 p-3 sm:hidden">
              {ranking.map((row, index) => {
                const isMe = row.id === user?.id;
                const barPercent = leaderCommission > 0 ? Math.max(4, Math.round((row.comissaoGerada / leaderCommission) * 100)) : 0;
                return (
                  <div key={row.id} className={`rounded-2xl border p-4 ${isMe ? 'border-brand-300 bg-brand-50 dark:border-brand-800 dark:bg-brand-900/20' : index < 3 ? 'border-amber-200 bg-amber-50/60 dark:border-amber-800/40 dark:bg-amber-900/10' : 'border-gray-200 bg-gray-50 dark:border-slate-700 dark:bg-slate-900/40'}`}>
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-white text-lg font-black shadow-sm dark:bg-slate-800 dark:text-white">{medalFor(index + 1)}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-black text-gray-900 dark:text-white">
                          {row.nome}
                          {isMe && <span className="ml-2 rounded-full bg-brand-600 px-2 py-0.5 align-middle text-[10px] font-bold text-white">VOCÊ</span>}
                        </p>
                        <p className="text-[11px] font-bold uppercase tracking-wide text-gray-400">{index + 1}º lugar no programa</p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-gray-400">Comissão</p>
                        <p className="text-lg font-black leading-tight text-emerald-700 dark:text-emerald-300">{formatCurrency(row.comissaoGerada)}</p>
                      </div>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white dark:bg-slate-700">
                      <div className="h-1.5 rounded-full bg-emerald-500" style={{ width: `${barPercent}%` }} />
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-xl bg-white px-2 py-2 dark:bg-slate-800">
                        <p className="text-base font-black text-gray-900 dark:text-white">{row.indicacoes}</p>
                        <p className="text-[10px] font-bold uppercase text-gray-400">Indicações</p>
                      </div>
                      <div className="rounded-xl bg-white px-2 py-2 dark:bg-slate-800">
                        <p className="text-base font-black text-gray-900 dark:text-white">{row.vendas}</p>
                        <p className="text-[10px] font-bold uppercase text-gray-400">Vendas</p>
                      </div>
                      <div className="rounded-xl bg-white px-2 py-2 dark:bg-slate-800">
                        <p className="break-all text-base font-black text-gray-900 dark:text-white">{formatCompactCurrency(row.volume)}</p>
                        <p className="text-[10px] font-bold uppercase text-gray-400">Crédito vendido</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr className="border-b border-gray-100 text-left text-xs uppercase tracking-wide text-gray-400 dark:border-slate-700">
                    <th className="px-4 py-3">#</th>
                    <th className="px-4 py-3">Indicador</th>
                    <th className="px-4 py-3 text-right">Indicações</th>
                    <th className="px-4 py-3 text-right">Vendas</th>
                    <th className="px-4 py-3 text-right">Crédito vendido</th>
                    <th className="px-4 py-3 text-right">Comissão gerada</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-slate-700">
                  {ranking.map((row, index) => {
                    const isMe = row.id === user?.id;
                    const barPercent = leaderCommission > 0 ? Math.max(4, Math.round((row.comissaoGerada / leaderCommission) * 100)) : 0;
                    return (
                      <tr key={row.id} className={isMe ? 'bg-brand-50 dark:bg-brand-900/20' : index < 3 ? 'bg-amber-50/60 dark:bg-amber-900/10' : ''}>
                        <td className="px-4 py-3 text-base">{medalFor(index + 1)}</td>
                        <td className="px-4 py-3 font-bold text-gray-900 dark:text-white">
                          {row.nome}
                          {isMe && <span className="ml-2 rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-bold text-white">VOCÊ</span>}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-600 dark:text-gray-300">{row.indicacoes}</td>
                        <td className="px-4 py-3 text-right font-bold text-gray-900 dark:text-white">{row.vendas}</td>
                        <td className="px-4 py-3 text-right text-gray-600 dark:text-gray-300">{formatCompactCurrency(row.volume)}</td>
                        <td className="px-4 py-3 text-right">
                          <span className="font-black text-emerald-700 dark:text-emerald-300">{formatCurrency(row.comissaoGerada)}</span>
                          <div className="ml-auto mt-1 h-1.5 w-28 rounded-full bg-gray-100 dark:bg-slate-700">
                            <div className="h-1.5 rounded-full bg-emerald-500" style={{ width: `${barPercent}%` }} />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
