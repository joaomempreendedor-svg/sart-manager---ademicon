import React, { useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { KanbanSquare, Link2, Loader2, MessageCircle, RefreshCw, X } from 'lucide-react';

import { useApp } from '@/context/AppContext';
import { COMMISSION_TAX_MULTIPLIER } from '@/lib/commissionTax';
import {
  createIndicacoesPipelineWithDefaults,
  DEFAULT_INDICACOES_STAGES,
  formatIndicadorRates,
  applyIndicadorSaleConditionToCommission,
  findCommissionForIndicacao,
  getEffectiveIndicadorRates,
  getIndicadorCommissionTotals,
  deriveIndicacaoStatus,
  ensureIndicacaoLead,
  getIndicacoesPipeline,
  getLeadForIndicacao,
  getStageForLead,
  updateIndicacao,
  resolveMemberName,
} from '@/lib/indicacoes';
import { Indicacao, TeamMember } from '@/types';

const normalizeKey = (value: string) =>
  String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

const formatDateBR = (value?: string) => {
  if (!value) return '—';
  const date = new Date(value);
  return isNaN(date.getTime()) ? '—' : date.toLocaleDateString('pt-BR');
};

interface IndicadoresCrmProps {
  indicacoes: Indicacao[];
  onReloadIndicacoes: () => Promise<void>;
  onLinkSale: (indicacao: Indicacao) => void;
  onUnlinkSale?: (indicacao: Indicacao) => void;
}

/**
 * CRM de Indicações: todas as indicações no pipeline comercial (kanban),
 * com sincronização automática das que ainda não têm lead no CRM.
 * Arrastar o card ou usar o seletor de etapa move a indicação no pipeline.
 */
export const IndicadoresCrm: React.FC<IndicadoresCrmProps> = ({ indicacoes, onReloadIndicacoes, onLinkSale, onUnlinkSale }) => {
  const { crmPipelines, crmStages, crmLeads, teamMembers, commissions, addCrmLead, updateCrmLead, updateCommission, addCrmPipeline, addCrmStage, indicadorDefaultCommission } = useApp();
  const [isSyncing, setIsSyncing] = useState(false);
  const [dragOverStageId, setDragOverStageId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedIndicacaoId, setSelectedIndicacaoId] = useState<string | null>(null);
  const syncAttemptedRef = useRef(false);

  // Pipeline própria das indicações (configurada na aba Indicadores).
  const activePipeline = useMemo(() => getIndicacoesPipeline(crmPipelines, crmStages), [crmPipelines, crmStages]);

  const pipelineStages = useMemo(() => {
    if (!activePipeline) return [];
    return crmStages
      .filter((stage) => stage.pipeline_id === activePipeline.id && stage.is_active)
      .sort((a, b) => a.order_index - b.order_index);
  }, [activePipeline, crmStages]);

  const memberByAuthId = useMemo(() => {
    const map = new Map<string, TeamMember>();
    teamMembers.forEach((member) => {
      if (member.authUserId) map.set(member.authUserId, member);
      map.set(member.id, member);
    });
    return map;
  }, [teamMembers]);

  const syncMissingLeads = async () => {
    if (!activePipeline || pipelineStages.length === 0) return;
    const firstStage = pipelineStages[0];
    setIsSyncing(true);
    let changed = 0;
    try {
      for (const indicacao of indicacoes) {
        const linkedCommission = commissions.find((c) => c.indicacaoId && String(c.indicacaoId) === String(indicacao.id))
          || commissions.find((c) => indicacao.commissionId && String(c.id) === String(indicacao.commissionId));
        if (linkedCommission && !linkedCommission.indicadorRates && linkedCommission.indicadorCoefficient === undefined) {
          const member = memberByAuthId.get(indicacao.indicadorId);
          const effectiveRates = getEffectiveIndicadorRates(linkedCommission, indicacao, member, indicadorDefaultCommission);
          if (effectiveRates) {
            try {
              await updateCommission(linkedCommission.db_id || linkedCommission.id, applyIndicadorSaleConditionToCommission(linkedCommission, {
                indicadorNome: linkedCommission.indicadorNome || indicacao.indicadorNome || member?.name || 'Indicador',
                indicadorAuthId: indicacao.indicadorId,
                indicacaoId: indicacao.id,
                indRates: effectiveRates,
                gestorRates: linkedCommission.indicadorGestorRates ?? indicadorDefaultCommission?.gestorRates,
              }));
              changed += 1;
            } catch { /* segue o sync */ }
          }
        }
        if (!indicacao.commissionId) {
          const linkedCommission = commissions.find((c) => c.indicacaoId && String(c.indicacaoId) === String(indicacao.id));
          if (linkedCommission) {
            try {
              await updateIndicacao(indicacao.id, { commissionId: String(linkedCommission.id) });
              changed += 1;
            } catch { /* segue */ }
          }
        }
        const lead = getLeadForIndicacao(indicacao, crmLeads);
        if (!lead) {
          try {
            const leadId = await ensureIndicacaoLead(indicacao, crmPipelines, crmStages, addCrmLead as any);
            if (leadId) changed += 1;
          } catch (error) {
            console.warn('[indicadores-crm] Falha ao sincronizar indicação no CRM:', indicacao.id, error);
          }
          continue;
        }
        const stage = getStageForLead(lead, crmStages);
        if (!stage || stage.pipeline_id !== activePipeline.id) {
          const match = stage
            ? pipelineStages.find((item) => normalizeKey(item.name) === normalizeKey(stage.name))
            : undefined;
          try {
            await updateCrmLead(lead.id, { stage_id: (match || firstStage).id });
            changed += 1;
          } catch (error) {
            console.warn('[indicadores-crm] Falha ao mover lead para a pipeline de indicações:', lead.id, error);
          }
        }
      }
      if (changed > 0) {
        toast.success(`${changed} ${changed === 1 ? 'indicação sincronizada' : 'indicações sincronizadas'} no CRM!`);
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

    visibleIndicacoes.forEach((indicacao) => {
      const lead = getLeadForIndicacao(indicacao, crmLeads);
      const stage = getStageForLead(lead, crmStages);
      if (lead && stage && stage.pipeline_id === activePipeline?.id) {
        const list = byStage.get(stage.id) || [];
        list.push(indicacao);
        byStage.set(stage.id, list);
      }
    });

    return pipelineStages.map((stage) => ({ stage, items: byStage.get(stage.id) || [] }));
  }, [indicacoes, crmLeads, crmStages, pipelineStages, activePipeline, searchTerm, memberByAuthId]);

  const selectedIndicacao = selectedIndicacaoId
    ? indicacoes.find((indicacao) => indicacao.id === selectedIndicacaoId)
    : undefined;
  const selectedLead = selectedIndicacao ? getLeadForIndicacao(selectedIndicacao, crmLeads) : undefined;
  const selectedStage = getStageForLead(selectedLead, crmStages);
  const selectedStatus = selectedIndicacao ? deriveIndicacaoStatus(selectedIndicacao, selectedLead, selectedStage) : null;
  const selectedIndicador = selectedIndicacao ? memberByAuthId.get(selectedIndicacao.indicadorId) : undefined;
  const selectedCommission = selectedIndicacao
    ? findCommissionForIndicacao(selectedIndicacao, commissions)
    : undefined;
  const selectedLeadCredit = Number(selectedLead?.sold_credit_value) || 0;
  const commissionCreditMismatch = !!(
    selectedCommission &&
    selectedLeadCredit > 0 &&
    Math.abs((Number(selectedCommission.value) || 0) - selectedLeadCredit) > 0.01
  );

  const handleSyncCommissionCredit = async () => {
    if (!selectedIndicacao || !selectedCommission || selectedLeadCredit <= 0) return;
    try {
      const applied = applyIndicadorSaleConditionToCommission(
        { ...selectedCommission, value: selectedLeadCredit },
        {
          indicadorNome: selectedCommission.indicadorNome || selectedIndicacao.indicadorNome || 'Indicador',
          indicadorAuthId: selectedIndicacao.indicadorId,
          indicacaoId: selectedIndicacao.id,
          indRates: selectedIndicacao.indicadorRates ?? selectedCommission.indicadorRates,
          gestorRates: selectedIndicacao.indicadorGestorRates ?? selectedCommission.indicadorGestorRates,
        },
      );
      await updateCommission(selectedCommission.db_id || selectedCommission.id, {
        ...applied,
        value: selectedLeadCredit,
      });
      toast.success('Crédito da comissão atualizado para o valor vendido no CRM!');
    } catch {
      toast.error('Erro ao atualizar o crédito da comissão.');
    }
  };
  const selectedEffectiveRates = selectedIndicacao && selectedCommission
    ? getEffectiveIndicadorRates(selectedCommission, selectedIndicacao, selectedIndicador, indicadorDefaultCommission)
    : undefined;
  const selectedCommissionTotals = selectedIndicacao && selectedCommission
    ? getIndicadorCommissionTotals(selectedCommission, { rates: selectedEffectiveRates }, { until13: true })
    : null;
  const selectedWhatsAppPhone = (() => {
    const digits = String(selectedIndicacao?.telefone || '').replace(/\D/g, '');
    if (!digits) return null;
    return digits.length <= 11 ? `55${digits}` : digits;
  })();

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
        onClick={() => setSelectedIndicacaoId(indicacao.id)}
        title="Clique para ver os detalhes da indicação"
        className="cursor-pointer rounded-xl border border-gray-200 bg-white p-3 shadow-sm transition hover:shadow-md dark:border-slate-600 dark:bg-slate-800"
      >
        <p className="font-bold leading-tight text-gray-900 dark:text-white">{indicacao.nomeIndicado}</p>
        <p className="mt-0.5 text-xs text-gray-400">
          {indicacao.telefone} • {formatDateBR(indicacao.created_at)}
        </p>
        <p className="mt-2">
          <span className="block text-[10px] font-black uppercase tracking-wide text-gray-400">Indicador</span>
          <span className="block truncate text-base font-black leading-tight text-brand-700 dark:text-brand-300">
            {indicador?.name || indicacao.indicadorNome || '—'}
          </span>
        </p>

        {lead ? (
          <div className="mt-3 space-y-2">
            <select
              value={stage?.id || lead.stage_id}
              onClick={(event) => event.stopPropagation()}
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
          {indicacao.commissionId && (
            <span className="rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-bold text-green-700 dark:bg-green-900/40 dark:text-green-300">
              Venda vinculada
            </span>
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
        {columns.map(({ stage, items }) => (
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

      </div>

      {selectedIndicacao && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4" onClick={() => setSelectedIndicacaoId(null)}>
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl dark:bg-slate-800" onClick={(event) => event.stopPropagation()}>
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-100 px-5 py-4 dark:border-slate-700">
              <div className="min-w-0">
                <h3 className="truncate text-lg font-black text-gray-900 dark:text-white">{selectedIndicacao.nomeIndicado}</h3>
                <p className="mt-0.5 text-xs text-gray-400">
                  Indicado em {formatDateBR(selectedIndicacao.created_at)}
                  {selectedStage ? ` • Etapa: ${selectedStage.name}` : ''}
                </p>
              </div>
              <div className="flex flex-shrink-0 items-center gap-2">
                {selectedStatus && (
                  <span className="rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-bold text-brand-700 dark:bg-brand-900/30 dark:text-brand-300">
                    {selectedStatus}
                  </span>
                )}
                <button onClick={() => setSelectedIndicacaoId(null)} className="rounded-md p-1.5 text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-700" title="Fechar">
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
              <section>
                <h4 className="mb-2 text-xs font-black uppercase tracking-wide text-gray-400">Pessoa indicada</h4>
                <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div><dt className="text-[11px] uppercase text-gray-400">Nome</dt><dd className="font-bold text-gray-900 dark:text-white">{selectedIndicacao.nomeIndicado}</dd></div>
                  <div><dt className="text-[11px] uppercase text-gray-400">Telefone</dt><dd className="font-bold text-gray-900 dark:text-white">{selectedIndicacao.telefone || '—'}</dd></div>
                  <div className="sm:col-span-2">
                    <dt className="text-[11px] uppercase text-gray-400">O que foi conversado</dt>
                    <dd className="whitespace-pre-wrap text-sm text-gray-700 dark:text-gray-200">{selectedIndicacao.conversa || '—'}</dd>
                  </div>
                  <div><dt className="text-[11px] uppercase text-gray-400">Consentimento para contato</dt><dd className="font-bold text-gray-900 dark:text-white">{selectedIndicacao.consentimento ? 'Autorizado' : 'Não registrado'}</dd></div>
                  <div><dt className="text-[11px] uppercase text-gray-400">Consultor responsável</dt><dd className="font-bold text-gray-900 dark:text-white">{resolveMemberName(teamMembers, selectedLead?.consultant_id) || 'Aguardando atribuição'}</dd></div>
                </dl>
              </section>

              <section className="rounded-xl bg-gray-50 p-4 dark:bg-slate-900/50">
                <h4 className="mb-2 text-xs font-black uppercase tracking-wide text-gray-400">Indicador</h4>
                <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div><dt className="text-[11px] uppercase text-gray-400">Nome</dt><dd className="font-bold text-brand-700 dark:text-brand-300">{selectedIndicador?.name || selectedIndicacao.indicadorNome || '—'}</dd></div>
                  <div><dt className="text-[11px] uppercase text-gray-400">Contato</dt><dd className="text-sm text-gray-700 dark:text-gray-200">{selectedIndicador?.phone || '—'}{selectedIndicador?.email ? ` • ${selectedIndicador.email}` : ''}</dd></div>
                  <div><dt className="text-[11px] uppercase text-gray-400">Gestor responsável</dt><dd className="text-sm text-gray-700 dark:text-gray-200">{resolveMemberName(teamMembers, selectedIndicador?.indicadorResponsavelId) || '—'}</dd></div>
                  <div><dt className="text-[11px] uppercase text-gray-400">Coeficiente dele (1–10 / 11–13 / 14+)</dt><dd className="text-sm font-bold text-gray-900 dark:text-white">{formatIndicadorRates({ rates: selectedIndicador?.indicadorRates, coefficient: selectedIndicador?.commissionCoefficient }, { until13: true })}</dd></div>
                </dl>
              </section>

              <section>
                <h4 className="mb-2 text-xs font-black uppercase tracking-wide text-gray-400">Andamento no pipeline</h4>
                {selectedLead ? (
                  <div className="space-y-3">
                    <select
                      value={selectedStage?.id || selectedLead.stage_id}
                      onChange={(event) => void handleMoveLead(selectedLead.id, event.target.value)}
                      className="w-full max-w-sm rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-semibold text-gray-700 dark:border-slate-600 dark:bg-slate-700 dark:text-gray-200"
                      title="Etapa atual no pipeline de indicações"
                    >
                      {pipelineStages.map((item) => (
                        <option key={item.id} value={item.id}>{item.name}</option>
                      ))}
                    </select>
                    {(selectedLead.proposal_value || selectedLead.sold_credit_value) ? (
                      <p className="text-sm text-gray-600 dark:text-gray-300">
                        {selectedLead.sold_credit_value
                          ? <>Crédito vendido: <strong className="text-green-700 dark:text-green-300">{formatDateBR(selectedLead.sale_date)} • vendido</strong></>
                          : <>Proposta: <strong>{Number(selectedLead.proposal_value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</strong></>}
                      </p>
                    ) : (
                      <p className="text-sm text-gray-400">Nenhuma proposta/venda registrada neste lead ainda.</p>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-gray-400">Lead ainda não sincronizado no CRM.</p>
                )}
              </section>

              <section>
                <h4 className="mb-2 text-xs font-black uppercase tracking-wide text-gray-400">Venda e comissão do indicador</h4>
                {selectedCommission && selectedCommissionTotals ? (
                  <div className="rounded-xl border border-green-200 bg-green-50 p-4 dark:border-green-800/50 dark:bg-green-900/20">
                    <p className="font-bold text-gray-900 dark:text-white">{selectedCommission.clientName}</p>
                    <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                      Venda em {formatDateBR(selectedCommission.date)} • {selectedCommission.type} {selectedCommission.group}/{selectedCommission.quota} • consultor: {selectedCommission.consultant || '—'}
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                      <div><p className="text-[11px] font-bold uppercase text-gray-400">Crédito</p><p className="font-bold text-gray-900 dark:text-white">{Number(selectedCommission.value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p></div>
                      <div><p className="text-[11px] font-bold uppercase text-gray-400">Comissão total (bruta)</p><p className="font-bold text-gray-900 dark:text-white">{(((Number(selectedCommission.consultantValue) || 0) + (Number(selectedCommission.managerValue) || 0) + (Number(selectedCommission.angelValue) || 0)) + (selectedCommissionTotals ? selectedCommissionTotals.total / COMMISSION_TAX_MULTIPLIER : 0)).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p></div>
                      <div><p className="text-[11px] font-bold uppercase text-gray-400">Do indicador (total)</p><p className="font-bold text-green-700 dark:text-green-300">{selectedCommissionTotals.total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p></div>
                      <div><p className="text-[11px] font-bold uppercase text-gray-400">Recebido / a receber</p><p className="font-bold text-gray-900 dark:text-white">{selectedCommissionTotals.recebidas.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} / {selectedCommissionTotals.aReceber.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p></div>
                    </div>
                    {commissionCreditMismatch && (
                      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 dark:border-amber-700/60 dark:bg-amber-900/20 dark:text-amber-200">
                        <span>
                          O lead foi vendido por {selectedLeadCredit.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}, mas a comissão vinculada está com crédito de {(Number(selectedCommission.value) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}.
                        </span>
                        <button
                          onClick={() => void handleSyncCommissionCredit()}
                          className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-black text-white transition hover:bg-amber-600"
                        >
                          Atualizar crédito da comissão
                        </button>
                      </div>
                    )}
                    <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                      Coeficiente aplicado: {formatIndicadorRates({ rates: selectedEffectiveRates }, { until13: true })}
                    </p>
                  </div>
                ) : (
                  <p className="text-sm text-gray-400">Nenhuma venda vinculada ainda.</p>
                )}
              </section>
            </div>

            <div className="flex flex-wrap gap-2 border-t border-gray-100 px-5 py-4 dark:border-slate-700">
              {selectedWhatsAppPhone && (
                <a
                  href={`https://wa.me/${selectedWhatsAppPhone}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-green-600 px-4 py-2.5 text-sm font-black text-white transition hover:bg-green-700 sm:flex-none sm:px-6"
                >
                  <MessageCircle className="h-4 w-4" /> Chamar no WhatsApp
                </a>
              )}
              {selectedCommission && onUnlinkSale && (
                <button
                  onClick={() => onUnlinkSale(selectedIndicacao)}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-bold text-red-600 transition hover:bg-red-100 dark:border-red-900/50 dark:bg-red-900/20 dark:text-red-300 sm:flex-none sm:px-6"
                >
                  Desvincular venda
                </button>
              )}
              {!selectedCommission && (
                <button
                  onClick={() => onLinkSale(selectedIndicacao)}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-black text-white transition hover:bg-brand-700 sm:flex-none sm:px-6"
                >
                  <Link2 className="h-4 w-4" /> Vincular venda
                </button>
              )}
              <button
                onClick={() => setSelectedIndicacaoId(null)}
                className="inline-flex flex-1 items-center justify-center rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-bold text-gray-700 transition hover:bg-gray-50 dark:border-slate-600 dark:text-gray-200 dark:hover:bg-slate-700 sm:flex-none sm:px-6"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
