import React, { useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { KanbanSquare, Link2, Loader2, RefreshCw } from 'lucide-react';

import { useApp } from '@/context/AppContext';
import {
  createIndicacoesPipelineWithDefaults,
  DEFAULT_INDICACOES_STAGES,
  deriveIndicacaoStatus,
  ensureIndicacaoLead,
  getIndicacoesPipeline,
  getLeadForIndicacao,
  getStageForLead,
  resolveMemberName,
} from '@/lib/indicacoes';
import { Indicacao, TeamMember } from '@/types';

const formatDateBR = (value?: string) => {
  if (!value) return '—';
  const date = new Date(value);
  return isNaN(date.getTime()) ? '—' : date.toLocaleDateString('pt-BR');
};

interface IndicadoresCrmProps {
  indicacoes: Indicacao[];
  onReloadIndicacoes: () => Promise<void>;
  onLinkSale: (indicacao: Indicacao) => void;
}

/**
 * CRM de Indicações: todas as indicações no pipeline comercial (kanban),
 * com sincronização automática das que ainda não têm lead no CRM.
 * Arrastar o card ou usar o seletor de etapa move a indicação no pipeline.
 */
export const IndicadoresCrm: React.FC<IndicadoresCrmProps> = ({ indicacoes, onReloadIndicacoes, onLinkSale }) => {
  const { crmPipelines, crmStages, crmLeads, teamMembers, addCrmLead, updateCrmLead, addCrmPipeline, addCrmStage } = useApp();
  const [isSyncing, setIsSyncing] = useState(false);
  const [dragOverStageId, setDragOverStageId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const syncAttemptedRef = useRef(false);

  // Pipeline própria das indicações (configurada na aba Indicadores).
  const activePipeline = useMemo(() => getIndicacoesPipeline(crmPipelines), [crmPipelines]);

  const pipelineStages = useMemo(() => {
    if (!activePipeline) return [];
    return crmStages
      .filter((stage) => stage.pipeline_id === activePipeline.id && stage.is_active)
      .sort((a, b) => a.order_index - b.order_index);
  }, [activePipeline, crmStages]);

  const consultores = useMemo(
    () =>
      teamMembers.filter(
        (member: TeamMember) =>
          member.isActive &&
          member.authUserId &&
          !member.roles.includes('INDICADOR') &&
          !member.roles.includes('SECRETARIA'),
      ),
    [teamMembers],
  );

  const memberByAuthId = useMemo(() => {
    const map = new Map<string, TeamMember>();
    teamMembers.forEach((member) => {
      if (member.authUserId) map.set(member.authUserId, member);
      map.set(member.id, member);
    });
    return map;
  }, [teamMembers]);

  const syncMissingLeads = async () => {
    const missing = indicacoes.filter((indicacao) => !indicacao.crmLeadId);
    if (missing.length === 0) return;
    setIsSyncing(true);
    let created = 0;
    try {
      for (const indicacao of missing) {
        try {
          const leadId = await ensureIndicacaoLead(indicacao, crmPipelines, crmStages, addCrmLead as any);
          if (leadId) created += 1;
        } catch (error) {
          console.warn('[indicadores-crm] Falha ao sincronizar indicação no CRM:', indicacao.id, error);
        }
      }
      if (created > 0) {
        toast.success(`${created} ${created === 1 ? 'indicação sincronizada' : 'indicações sincronizadas'} no CRM!`);
        await onReloadIndicacoes();
      }
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    if (syncAttemptedRef.current) return;
    syncAttemptedRef.current = true;
    if (indicacoes.some((indicacao) => !indicacao.crmLeadId)) {
      void syncMissingLeads();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [indicacoes.length]);

  const handleMoveLead = async (leadId: string, stageId: string) => {
    try {
      await updateCrmLead(leadId, { stage_id: stageId });
      toast.success('Indicação movida no pipeline!');
    } catch {
      toast.error('Erro ao mover a indicação.');
    }
  };

  const handleAssignConsultor = async (leadId: string, consultantId: string) => {
    try {
      await updateCrmLead(leadId, { consultant_id: consultantId || null });
      toast.success(consultantId ? 'Consultor atribuído!' : 'Consultor removido.');
    } catch {
      toast.error('Erro ao atribuir consultor.');
    }
  };

  const columns = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const visibleIndicacoes = indicacoes.filter((indicacao) => {
      if (!term) return true;
      const member = memberByAuthId.get(indicacao.indicadorId);
      return (
        indicacao.nomeIndicado.toLowerCase().includes(term) ||
        String(indicacao.telefone || '').toLowerCase().includes(term) ||
        String(member?.name || '').toLowerCase().includes(term)
      );
    });

    const byStage = new Map<string, Indicacao[]>();
    const others: Indicacao[] = [];

    visibleIndicacoes.forEach((indicacao) => {
      const lead = getLeadForIndicacao(indicacao, crmLeads);
      const stage = getStageForLead(lead, crmStages);
      if (lead && stage && stage.pipeline_id === activePipeline?.id) {
        const list = byStage.get(stage.id) || [];
        list.push(indicacao);
        byStage.set(stage.id, list);
      } else {
        others.push(indicacao);
      }
    });

    return {
      staged: pipelineStages.map((stage) => ({ stage, items: byStage.get(stage.id) || [] })),
      others,
    };
  }, [indicacoes, crmLeads, crmStages, pipelineStages, activePipeline, searchTerm, memberByAuthId]);

  const renderCard = (indicacao: Indicacao) => {
    const lead = getLeadForIndicacao(indicacao, crmLeads);
    const stage = getStageForLead(lead, crmStages);
    const status = deriveIndicacaoStatus(indicacao, lead, stage);
    const indicador = memberByAuthId.get(indicacao.indicadorId);

    return (
      <div
        key={indicacao.id}
        draggable={!!lead}
        onDragStart={(event) => {
          if (lead) event.dataTransfer.setData('text/plain', lead.id);
        }}
        className="cursor-grab rounded-xl border border-gray-200 bg-white p-3 shadow-sm transition hover:shadow-md active:cursor-grabbing dark:border-slate-600 dark:bg-slate-800"
      >
        <p className="font-bold leading-tight text-gray-900 dark:text-white">{indicacao.nomeIndicado}</p>
        <p className="mt-0.5 text-xs text-gray-400">
          {indicacao.telefone} • {formatDateBR(indicacao.created_at)}
        </p>
        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
          Indicador: <strong className="text-gray-700 dark:text-gray-200">{indicador?.name || indicacao.indicadorNome || '—'}</strong>
        </p>
        {indicacao.conversa && (
          <p className="mt-1 line-clamp-2 text-xs italic text-gray-500 dark:text-gray-400">“{indicacao.conversa}”</p>
        )}

        {lead ? (
          <div className="mt-3 space-y-2">
            <select
              value={lead.consultant_id || ''}
              onChange={(event) => handleAssignConsultor(lead.id, event.target.value)}
              className="w-full rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs font-semibold text-gray-700 dark:border-slate-600 dark:bg-slate-700 dark:text-gray-200"
              title="Consultor responsável"
            >
              <option value="">Aguardando atribuição</option>
              {consultores.map((consultor) => (
                <option key={consultor.id} value={consultor.authUserId || ''}>
                  {consultor.name}
                </option>
              ))}
            </select>
            <select
              value={stage?.id || lead.stage_id}
              onChange={(event) => handleMoveLead(lead.id, event.target.value)}
              className="w-full rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs font-semibold text-gray-700 dark:border-slate-600 dark:bg-slate-700 dark:text-gray-200"
              title="Etapa do pipeline"
            >
              {pipelineStages.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <p className="mt-2 rounded-lg bg-gray-50 px-2 py-1.5 text-[11px] font-semibold text-gray-400 dark:bg-slate-900/50">
            Sincronizando no CRM…
          </p>
        )}

        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-bold text-gray-600 dark:bg-slate-700 dark:text-gray-300">
            {status}
          </span>
          {indicacao.commissionId ? (
            <span className="rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-bold text-green-700 dark:bg-green-900/40 dark:text-green-300">
              Venda vinculada
            </span>
          ) : (
            <button
              onClick={() => onLinkSale(indicacao)}
              className="inline-flex items-center gap-1 rounded-lg bg-brand-50 px-2 py-1 text-[11px] font-bold text-brand-700 transition hover:bg-brand-100 dark:bg-brand-900/30 dark:text-brand-300"
            >
              <Link2 className="h-3 w-3" /> Vincular venda
            </button>
          )}
        </div>
      </div>
    );
  };

  const handleCreatePipeline = async () => {
    try {
      if (activePipeline) {
        for (const [index, stage] of DEFAULT_INDICACOES_STAGES.entries()) {
          await addCrmStage({
            pipeline_id: activePipeline.id,
            name: stage.name,
            order_index: index,
            is_active: true,
            is_won: stage.is_won,
            is_lost: stage.is_lost,
            is_no_show: stage.is_no_show,
          });
        }
        toast.success('Etapas padrão criadas no CRM de Indicações!');
      } else {
        await createIndicacoesPipelineWithDefaults(addCrmPipeline, addCrmStage);
        toast.success('Pipeline de Indicações criada com as etapas padrão!');
      }
      await onReloadIndicacoes();
    } catch {
      toast.error('Erro ao criar o pipeline de indicações.');
    }
  };

  if (!activePipeline || pipelineStages.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center dark:border-slate-600 dark:bg-slate-800">
        <KanbanSquare className="mx-auto mb-3 h-10 w-10 text-gray-300" />
        <p className="font-bold text-gray-700 dark:text-gray-200">Pipeline de Indicações ainda não criada</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-gray-400">
          Crie a pipeline própria das indicações com as etapas padrão (começando em “Novas Indicações”).
          Você pode renomear, adicionar e reordenar depois, na própria aba Indicadores.
        </p>
        <button
          onClick={() => void handleCreatePipeline()}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-black text-white transition hover:bg-brand-700"
        >
          <KanbanSquare className="h-4 w-4" />
          Criar pipeline de Indicações
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
          <input
            type="text"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Buscar indicado, telefone ou indicador..."
            className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
          />
        </div>
        <button
          onClick={() => void syncMissingLeads()}
          disabled={isSyncing}
          className="inline-flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-bold text-gray-700 transition hover:bg-gray-50 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-800 dark:text-gray-200 dark:hover:bg-slate-700"
        >
          {isSyncing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          Sincronizar indicações no CRM
        </button>
        <span className="text-xs font-semibold text-gray-400">
          Pipeline: <strong className="text-gray-700 dark:text-gray-200">{activePipeline.name}</strong> • arraste os cards entre as etapas
        </span>
      </div>

      <div className="custom-scrollbar flex gap-3 overflow-x-auto pb-4">
        {columns.staged.map(({ stage, items }) => (
          <div
            key={stage.id}
            onDragOver={(event) => {
              event.preventDefault();
              setDragOverStageId(stage.id);
            }}
            onDragLeave={() => setDragOverStageId((current) => (current === stage.id ? null : current))}
            onDrop={(event) => {
              event.preventDefault();
              setDragOverStageId(null);
              const leadId = event.dataTransfer.getData('text/plain');
              if (leadId) void handleMoveLead(leadId, stage.id);
            }}
            className={`w-72 flex-shrink-0 rounded-2xl border bg-gray-100/70 p-3 dark:bg-slate-800/60 ${
              dragOverStageId === stage.id ? 'border-brand-500 ring-2 ring-brand-500/40' : 'border-gray-200 dark:border-slate-700'
            }`}
          >
            <div className="mb-3 flex items-center justify-between gap-2 px-1">
              <h3 className="truncate text-sm font-black uppercase tracking-wide text-gray-700 dark:text-gray-200">{stage.name}</h3>
              <span className="rounded bg-white px-2 py-0.5 text-xs font-bold text-gray-600 shadow-sm dark:bg-slate-700 dark:text-gray-300">
                {items.length}
              </span>
            </div>
            <div className="space-y-3">
              {items.map((indicacao) => renderCard(indicacao))}
              {items.length === 0 && <p className="py-6 text-center text-xs text-gray-400">Nenhuma indicação</p>}
            </div>
          </div>
        ))}

        {columns.others.length > 0 && (
          <div className="w-72 flex-shrink-0 rounded-2xl border border-dashed border-gray-300 bg-gray-50 p-3 dark:border-slate-600 dark:bg-slate-900/40">
            <div className="mb-3 flex items-center justify-between gap-2 px-1">
              <h3 className="text-sm font-black uppercase tracking-wide text-gray-500 dark:text-gray-400">Outras etapas</h3>
              <span className="rounded bg-white px-2 py-0.5 text-xs font-bold text-gray-600 shadow-sm dark:bg-slate-700 dark:text-gray-300">
                {columns.others.length}
              </span>
            </div>
            <div className="space-y-3">{columns.others.map((indicacao) => renderCard(indicacao))}</div>
          </div>
        )}
      </div>
    </div>
  );
};
