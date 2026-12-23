import React, { useEffect, useMemo, useState } from 'react';
import { ListChecks, Loader2, Search } from 'lucide-react';

import { useApp } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';
import {
  deriveIndicacaoStatus,
  fetchIndicacoes,
  getLeadForIndicacao,
  getStageForLead,
  resolveMemberName,
} from '@/lib/indicacoes';
import { Indicacao } from '@/types';

const formatDateBR = (value?: string) => {
  if (!value) return '—';
  const date = new Date(value);
  return isNaN(date.getTime()) ? '—' : date.toLocaleDateString('pt-BR');
};

const formatCurrency = (value: number) =>
  (Number.isFinite(value) ? value : 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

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

export const IndicadorMinhasIndicacoes = () => {
  const { user } = useAuth();
  const { commissions, crmLeads, crmStages, teamMembers } = useApp();
  const [indicacoes, setIndicacoes] = useState<Indicacao[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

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

  const commissionsById = useMemo(
    () => new Map(commissions.map((commission) => [String(commission.id), commission])),
    [commissions],
  );

  const filtered = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return indicacoes;
    return indicacoes.filter(
      (indicacao) =>
        indicacao.nomeIndicado.toLowerCase().includes(term) ||
        String(indicacao.telefone || '').toLowerCase().includes(term),
    );
  }, [indicacoes, searchTerm]);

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
        <ListChecks className="h-6 w-6 text-brand-500" /> Minhas Indicações
      </h1>
      <p className="mb-5 text-sm text-gray-500 dark:text-gray-400">Acompanhe o andamento de cada oportunidade indicada por você.</p>

      <div className="relative mb-5 max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
          placeholder="Buscar por nome ou telefone..."
          className="w-full rounded-xl border border-gray-300 bg-white py-2.5 pl-10 pr-4 text-base text-gray-900 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 dark:border-slate-600 dark:bg-slate-800 dark:text-white sm:text-sm"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center dark:border-slate-600 dark:bg-slate-800">
          <p className="font-bold text-gray-700 dark:text-gray-200">Nenhuma indicação encontrada</p>
          <p className="mt-1 text-sm text-gray-400">Cadastre uma nova oportunidade pelo botão + Adicionar Indicação.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((indicacao) => {
            const lead = getLeadForIndicacao(indicacao, crmLeads);
            const status = deriveIndicacaoStatus(indicacao, lead, getStageForLead(lead, crmStages));
            const commission = indicacao.commissionId ? commissionsById.get(String(indicacao.commissionId)) : undefined;
            const soldCredit = commission?.value || lead?.sold_credit_value || lead?.proposal_value;
            return (
              <div key={indicacao.id} className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-gray-900 dark:text-white">{indicacao.nomeIndicado}</p>
                    <p className="text-xs text-gray-400">
                      {indicacao.telefone} • {formatDateBR(indicacao.created_at)}
                    </p>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${statusClasses[status]}`}>{status}</span>
                </div>
                {indicacao.conversa && (
                  <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">“{indicacao.conversa}”</p>
                )}
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
                  <span>
                    Consultor: <strong className="text-gray-700 dark:text-gray-200">{resolveMemberName(teamMembers, lead?.consultant_id) || 'aguardando atribuição'}</strong>
                  </span>
                  {status === 'Venda realizada' && soldCredit ? (
                    <span>
                      Resultado: <strong className="text-green-600 dark:text-green-400">Venda de {formatCurrency(Number(soldCredit))}</strong>
                    </span>
                  ) : (
                    <span>Resultado: em andamento</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
