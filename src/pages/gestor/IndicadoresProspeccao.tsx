import React, { useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { KanbanSquare, Loader2, Mail, Phone, Plus, Trash2, UserPlus, X } from 'lucide-react';

import { useApp } from '@/context/AppContext';
import {
  createProspeccaoPipelineWithDefaults,
  DEFAULT_PROSPECCAO_STAGES,
  getProspeccaoPipeline,
} from '@/lib/indicacoes';
import { CrmLead } from '@/types';

const formatDateBR = (value?: string) => {
  if (!value) return '—';
  const date = new Date(value);
  return isNaN(date.getTime()) ? '—' : date.toLocaleDateString('pt-BR');
};

export interface ProspectConversionInput {
  leadId: string;
  nome: string;
  telefone: string;
  email: string;
}

interface IndicadoresProspeccaoProps {
  onConvertProspect: (prospect: ProspectConversionInput) => void;
}

/**
 * CRM de Prospecção de Indicadores: funil simples
 * Prospect → Contato feito → Reunião marcada → Proposta apresentada → Indicador.
 * Ao chegar na última coluna, abre o cadastro do indicador já preenchido.
 */
export const IndicadoresProspeccao: React.FC<IndicadoresProspeccaoProps> = ({ onConvertProspect }) => {
  const { crmPipelines, crmStages, crmLeads, addCrmPipeline, addCrmStage, addCrmLead, updateCrmLead, deleteCrmLead } = useApp();
  const [isCreatingPipeline, setIsCreatingPipeline] = useState(false);
  const [dragOverStageId, setDragOverStageId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [email, setEmail] = useState('');
  const [notas, setNotas] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const pipelineCreationAttemptedRef = useRef(false);

  const pipeline = useMemo(() => getProspeccaoPipeline(crmPipelines), [crmPipelines]);

  const pipelineStages = useMemo(() => {
    if (!pipeline) return [];
    return crmStages
      .filter((stage) => stage.pipeline_id === pipeline.id && stage.is_active)
      .sort((a, b) => a.order_index - b.order_index);
  }, [pipeline, crmStages]);

  const lastStage = pipelineStages[pipelineStages.length - 1];

  useEffect(() => {
    if (pipeline || pipelineCreationAttemptedRef.current) return;
    pipelineCreationAttemptedRef.current = true;
    setIsCreatingPipeline(true);
    createProspeccaoPipelineWithDefaults(addCrmPipeline, addCrmStage)
      .then(() => toast.success('Pipeline de Prospecção de Indicadores criada!'))
      .catch(() => toast.error('Erro ao criar a pipeline de prospecção.'))
      .finally(() => setIsCreatingPipeline(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pipeline]);

  const columns = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const prospects = crmLeads.filter((lead) => {
      if (lead.data?.indicacaoId) return false;
      const stage = crmStages.find((item) => item.id === lead.stage_id);
      if (!pipeline || !stage || stage.pipeline_id !== pipeline.id) return false;
      if (!term) return true;
      return (
        String(lead.name || '').toLowerCase().includes(term) ||
        String(lead.data?.telefone || '').toLowerCase().includes(term) ||
        String(lead.data?.email || '').toLowerCase().includes(term)
      );
    });
    return pipelineStages.map((stage) => ({
      stage,
      items: prospects.filter((lead) => lead.stage_id === stage.id),
    }));
  }, [crmLeads, crmStages, pipeline, pipelineStages, searchTerm]);

  const handleAddProspect = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!nome.trim()) {
      toast.error('Informe o nome do prospect.');
      return;
    }
    if (!pipeline || pipelineStages.length === 0) return;
    setIsAdding(true);
    try {
      await addCrmLead({
        consultant_id: null,
        stage_id: pipelineStages[0].id,
        name: nome.trim(),
        data: {
          telefone: telefone.trim() || undefined,
          origem: 'Prospecção de Indicadores',
        },
      });
      toast.success('Prospect adicionado!');
      setNome('');
      setTelefone('');
      setEmail('');
      setNotas('');
      setIsAddModalOpen(false);
    } catch {
      toast.error('Erro ao adicionar o prospect.');
    } finally {
      setIsAdding(false);
    }
  };

  const handleMoveLead = async (lead: CrmLead, stageId: string) => {
    try {
      await updateCrmLead(lead.id, { stage_id: stageId });
      const targetStage = pipelineStages.find((stage) => stage.id === stageId);
      if (targetStage && lastStage && targetStage.id === lastStage.id && !lead.data?.convertidoIndicadorId) {
        onConvertProspect({
          leadId: lead.id,
          nome: lead.name || '',
          telefone: String(lead.data?.telefone || ''),
          email: String(lead.data?.email || ''),
        });
      }
    } catch {
      toast.error('Erro ao mover o prospect.');
    }
  };

  const handleDeleteProspect = async (lead: CrmLead) => {
    if (!window.confirm(`Remover o prospect "${lead.name || ''}"? Esta ação não pode ser desfeita.`)) return;
    try {
      await deleteCrmLead(lead.id);
      toast.success('Prospect removido.');
    } catch {
      toast.error('Erro ao remover o prospect.');
    }
  };

  const renderCard = (lead: CrmLead) => {
    const isConverted = !!lead.data?.convertidoIndicadorId;
    const isLastStage = !!lastStage && lead.stage_id === lastStage.id;
    return (
      <div
        key={lead.id}
        draggable
        onDragStart={(event) => event.dataTransfer.setData('text/plain', lead.id)}
        className="cursor-grab rounded-xl border-l-4 border-l-violet-400 border border-gray-200 bg-white p-3 shadow-sm transition hover:shadow-md active:cursor-grabbing dark:border-slate-600 dark:bg-slate-800"
      >
        <div className="flex items-start gap-2.5">
          <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-violet-100 text-xs font-black text-violet-700 dark:bg-violet-900/40 dark:text-violet-300">
            {String(lead.name || '?').trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || '?'}
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-bold leading-tight text-gray-900 dark:text-white">{lead.name}</p>
            <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-gray-500 dark:text-gray-400">
              <Phone className="h-3 w-3 flex-shrink-0" /> {String(lead.data?.telefone || '—')}
            </p>
            {lead.data?.email ? (
              <p className="flex items-center gap-1 truncate text-xs text-gray-400">
                <Mail className="h-3 w-3 flex-shrink-0" /> {String(lead.data.email)}
              </p>
            ) : null}
            <p className="mt-0.5 text-[11px] text-gray-400">{formatDateBR(lead.created_at)}</p>
          </div>
          <button
            onClick={() => void handleDeleteProspect(lead)}
            title="Remover prospect"
            className="flex-shrink-0 rounded-lg p-1.5 text-gray-300 transition hover:bg-red-50 hover:text-red-500 dark:text-gray-500 dark:hover:bg-red-900/20"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
        {lead.data?.conversa ? (
          <p className="mt-1 line-clamp-2 text-xs italic text-gray-500 dark:text-gray-400">“{String(lead.data.conversa)}”</p>
        ) : null}

        <select
          value={lead.stage_id}
          onChange={(event) => void handleMoveLead(lead, event.target.value)}
          className="mt-3 w-full rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs font-semibold text-gray-700 dark:border-slate-600 dark:bg-slate-700 dark:text-gray-200"
          title="Etapa da prospecção"
        >
          {pipelineStages.map((stage) => (
            <option key={stage.id} value={stage.id}>
              {stage.name}
            </option>
          ))}
        </select>

        {isConverted ? (
          <span className="mt-2 inline-block rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-bold text-green-700 dark:bg-green-900/40 dark:text-green-300">
            Já é indicador cadastrado
          </span>
        ) : isLastStage ? (
          <button
            onClick={() =>
              onConvertProspect({
                leadId: lead.id,
                nome: lead.name || '',
                telefone: String(lead.data?.telefone || ''),
                email: String(lead.data?.email || ''),
              })
            }
            className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-black text-white transition hover:bg-emerald-700"
          >
            <UserPlus className="h-3.5 w-3.5" /> Cadastrar como indicador
          </button>
        ) : null}
      </div>
    );
  };

  if (!pipeline || pipelineStages.length === 0) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center dark:border-slate-600 dark:bg-slate-800">
        {isCreatingPipeline ? (
          <>
            <Loader2 className="mb-3 h-10 w-10 animate-spin text-brand-500" />
            <p className="font-bold text-gray-700 dark:text-gray-200">Criando a pipeline de prospecção…</p>
          </>
        ) : (
          <>
            <KanbanSquare className="mb-3 h-10 w-10 text-gray-300" />
            <p className="font-bold text-gray-700 dark:text-gray-200">Pipeline de prospecção não encontrada</p>
            <p className="mt-1 max-w-md text-sm text-gray-400">
              Etapas padrão: {DEFAULT_PROSPECCAO_STAGES.map((stage) => stage.name).join(' → ')}
            </p>
          </>
        )}
      </div>
    );
  }

  return (
    <div>
      <div className="relative mb-4 overflow-hidden rounded-3xl bg-gradient-to-r from-indigo-700 via-violet-600 to-purple-600 px-6 py-5 text-white shadow-lg shadow-indigo-600/20">
        <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/10" />
        <div className="relative">
          <h3 className="flex items-center gap-2 text-xl font-black">
            <KanbanSquare className="h-6 w-6" /> CRM de Prospecção
          </h3>
          <p className="mt-1 text-sm text-white/85">
            Recrutamento de novos indicadores — funil separado do CRM de Indicações
            {pipeline ? <> (pipeline <strong>{pipeline.name}</strong>)</> : ''}:
            Prospect → Contato feito → Reunião marcada → Proposta apresentada → Indicador.
          </p>
        </div>
      </div>


      <div className="mb-4 flex flex-wrap items-center gap-3">
        <button
          onClick={() => setIsAddModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-black text-white shadow-lg shadow-violet-600/20 transition hover:bg-violet-700"
        >
          <Plus className="h-4 w-4" /> Novo Prospect
        </button>
        <span className="text-xs font-semibold text-gray-400">Nome e telefone bastam — o resto você completa no cadastro do indicador.</span>
      </div>

      <div className="mb-4 max-w-sm">
        <input
          type="text"
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
          placeholder="Buscar prospect por nome, telefone ou e-mail..."
          className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-base text-gray-900 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 dark:border-slate-600 dark:bg-slate-800 dark:text-white sm:text-sm"
        />
      </div>

      <div className="custom-scrollbar flex gap-3 overflow-x-auto pb-4">
        {columns.map(({ stage, items }, columnIndex) => { const isLastColumn = columnIndex === pipelineStages.length - 1; return (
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
              const lead = crmLeads.find((item) => item.id === leadId);
              if (lead) void handleMoveLead(lead, stage.id);
            }}
            className={`w-72 flex-shrink-0 rounded-2xl border p-3 ${
              isLastColumn
                ? 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-700/60 dark:bg-emerald-900/10'
                : 'bg-gray-100/70 dark:bg-slate-800/60'
            } ${
              dragOverStageId === stage.id ? 'border-brand-500 ring-2 ring-brand-500/40' : isLastColumn ? '' : 'border-gray-200 dark:border-slate-700'
            }`}
          >
            <div className="mb-3 flex items-center justify-between gap-2 px-1">
              <h3 className="flex items-center gap-1.5 truncate text-sm font-black uppercase tracking-wide text-gray-700 dark:text-gray-200">
                <span className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-violet-600 text-[10px] font-black text-white">{columnIndex + 1}</span>
                {stage.name}
              </h3>
              <span className="rounded bg-white px-2 py-0.5 text-xs font-bold text-gray-600 shadow-sm dark:bg-slate-700 dark:text-gray-300">
                {items.length}
              </span>
            </div>
            <div className="space-y-3">
              {items.map((lead) => renderCard(lead))}
              {items.length === 0 && <p className="py-6 text-center text-xs text-gray-400">Nenhum prospect</p>}
            </div>
          </div>
        ); })}
      </div>

      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 sm:items-center sm:p-4" onClick={() => setIsAddModalOpen(false)}>
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl dark:bg-slate-800" onClick={(event) => event.stopPropagation()}>
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h3 className="flex items-center gap-2 text-lg font-black text-gray-900 dark:text-white">
                  <UserPlus className="h-5 w-5 text-violet-600" /> Novo Prospect
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">Só o nome é obrigatório — telefone e o resto vão depois, no cadastro do indicador.</p>
              </div>
              <button onClick={() => setIsAddModalOpen(false)} className="rounded-md p-1.5 text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-700" title="Fechar">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddProspect} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-gray-500 dark:text-gray-400" htmlFor="prosp-novo-nome">Nome *</label>
                <input autoFocus id="prosp-novo-nome" required value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome do prospect" className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-base text-gray-900 focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500 dark:border-slate-600 dark:bg-slate-700 dark:text-white sm:text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-gray-500 dark:text-gray-400" htmlFor="prosp-novo-telefone">Telefone (opcional)</label>
                <input id="prosp-novo-telefone" type="tel" value={telefone} onChange={(e) => setTelefone(e.target.value)} placeholder="(44) 99999-0000" className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-base text-gray-900 focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500 dark:border-slate-600 dark:bg-slate-700 dark:text-white sm:text-sm" />
              </div>
              <div className="flex gap-2 pt-1">
                <button type="button" onClick={() => setIsAddModalOpen(false)} className="flex-1 rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-bold text-gray-700 transition hover:bg-gray-50 dark:border-slate-600 dark:text-gray-200 dark:hover:bg-slate-700">
                  Cancelar
                </button>
                <button type="submit" disabled={isAdding || !nome.trim()} className="inline-flex flex-[2] items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-black text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50">
                  {isAdding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  Adicionar prospect
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
