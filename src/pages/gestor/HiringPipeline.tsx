import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  BarChart3,
  Calendar,
  Copy,
  Edit2,
  Eye,
  Filter,
  Info,
  Loader2,
  MessageSquare,
  Plus,
  RotateCcw,
  Search,
  Settings2,
  ShieldCheck,
  Trash2,
  UserMinus,
  UserPlus,
  UserRound,
  Lock,
  X,
} from 'lucide-react';

import { Textarea } from '@/components/ui/textarea';
import { useApp } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';
import { EditScreeningCandidateModal } from '@/components/gestor/EditScreeningCandidateModal';
import { UpdateInterviewDateModal } from '@/components/gestor/UpdateInterviewDateModal';
import { ImportCandidatesModal } from '@/components/gestor/ImportCandidatesModal';
import { WithdrawalReasonModal, WithdrawalReasonSelection } from '@/components/gestor/WithdrawalReasonModal';
import { useDebouncedCallback } from '@/hooks/useDebouncedCallback';
import { highlightText } from '@/lib/utils';
import { Candidate, HiringPipelineColumn, HiringPipelineStageKey } from '@/types';
import { hasRole } from '@/lib/teamMember';
import { CandidateProcessModal } from '@/components/gestor/CandidateProcessModal';
import { buildCandidateStageUpdates, getCandidateStageAction, getCandidateStageKey, getHiringStageLabel, normalizeHiringPipelineColumns } from '@/lib/hiringPipeline';

const STAGE_PREREQUISITES: Partial<Record<HiringPipelineStageKey, HiringPipelineStageKey[]>> = {
  'contatados': ['candidatos'],
  'respondeu': ['contatados'],
  'entrevista-agendada': ['respondeu'],
  'compareceu-entrevista': ['entrevista-agendada'],
  'faltou-entrevista': ['entrevista-agendada'],
  'aprovado-gestor': ['compareceu-entrevista'],
  'reprovado-gestor': ['compareceu-entrevista'],
  'aprovacao-d1': ['aprovado-gestor'],
  'documentacao-enviada': ['aprovacao-d1'],
  'documentacao-nao-enviada': ['aprovacao-d1'],
  'previa-cadastrada': ['documentacao-enviada', 'documentacao-nao-enviada'],
  'previa-retificada': ['previa-cadastrada'],
  'onboarding-liberado': ['previa-cadastrada'],
  'onboarding-finalizado': ['onboarding-liberado'],
  'onboarding-nao-finalizado': ['onboarding-liberado'],
  'integracao-agendada': ['onboarding-finalizado', 'onboarding-nao-finalizado'],
  'integracao-compareceu': ['integracao-agendada'],
  'integracao-nao-compareceu': ['integracao-agendada'],
  'integracao-finalizada': ['integracao-compareceu'],
  'assinatura-contrato': ['integracao-finalizada'],
  'contrato-assinado': ['assinatura-contrato'],
  'contrato-nao-assinado': ['assinatura-contrato'],
  'termo-nao-assinado': ['contrato-assinado', 'contrato-nao-assinado', 'assinatura-contrato'],
  'termo-assinado': ['contrato-assinado', 'contrato-nao-assinado', 'assinatura-contrato', 'termo-nao-assinado'],
  'acesso-ava': ['termo-assinado'],
  'candidato-em-previa': ['acesso-ava'],
  'autorizado': ['contrato-assinado'],
};

const WITHDRAWAL_ALLOWED_STAGE_KEYS: HiringPipelineStageKey[] = [
  'aprovado-gestor',
  'aprovacao-d1',
  'documentacao-enviada',
  'previa-cadastrada',
  'previa-retificada',
  'onboarding-liberado',
  'onboarding-finalizado',
  'onboarding-nao-finalizado',
  'integracao-agendada',
  'integracao-compareceu',
  'integracao-nao-compareceu',
  'integracao-finalizada',
  'assinatura-contrato',
  'contrato-assinado',
  'contrato-nao-assinado',
  'termo-nao-assinado',
  'termo-assinado',
  'acesso-ava',
  'candidato-em-previa',
  'autorizado',
];

const candidatePassedStage = (candidate: Candidate, stageKey: HiringPipelineStageKey): boolean => {
  switch (stageKey) {
    case 'candidatos': return true;
    case 'contatados': return !!candidate.contactedDate;
    case 'respondeu': return !!candidate.respondedDate;
    case 'entrevista-agendada': return !!candidate.interviewScheduledDate;
    case 'compareceu-entrevista': return !!candidate.interviewAttendedDate || !!candidate.interviewConductedDate;
    case 'faltou-entrevista': return !!candidate.interviewNoShowDate || !!candidate.faltouDate;
    case 'aprovado-gestor': return !!candidate.managerApprovedDate;
    case 'reprovado-gestor': return !!candidate.managerRejectedDate;
    case 'aprovacao-d1': return !!candidate.d1ApprovalDate;
    case 'documentacao-enviada': return !!candidate.documentationSentDate;
    case 'documentacao-nao-enviada': return !!candidate.documentationNotSentDate;
    case 'previa-cadastrada': return !!candidate.previewRegisteredDate;
    case 'previa-retificada': return !!candidate.previewRectifiedDate;
    case 'onboarding-liberado': return !!candidate.onboardingReleasedDate || !!candidate.onboardingOnlineDate;
    case 'onboarding-finalizado': return !!candidate.onboardingFinishedDate;
    case 'onboarding-nao-finalizado': return !!candidate.onboardingNotFinishedDate;
    case 'integracao-agendada': return !!candidate.integrationScheduledDate || !!candidate.integrationPresencialDate;
    case 'integracao-compareceu': return !!candidate.integrationAttendedDate;
    case 'integracao-nao-compareceu': return !!candidate.integrationNoShowDate;
    case 'integracao-finalizada': return !!candidate.integrationFinishedDate;
    case 'assinatura-contrato': return !!candidate.contractSignatureDate;
    case 'contrato-assinado': return !!candidate.contractSignedDate;
    case 'contrato-nao-assinado': return !!candidate.contractNotSignedDate;
    case 'termo-nao-assinado': return !!candidate.confidentialityNotSignedDate;
    case 'termo-assinado': return !!candidate.confidentialitySignedDate;
    case 'acesso-ava': return !!candidate.avaAccessDate;
    case 'candidato-em-previa': return !!candidate.awaitingPreviewDate;
    case 'autorizado': return !!candidate.authorizedDate;
    default: return true;
  }
};

const canRegisterWithdrawal = (candidate: Candidate) => {
  const stageKey = getCandidateStageKey(candidate);
  return WITHDRAWAL_ALLOWED_STAGE_KEYS.includes(stageKey);
};

const getBlockedReason = (candidate: Candidate, targetStageKey: HiringPipelineStageKey): string | null => {
  const prerequisites = STAGE_PREREQUISITES[targetStageKey];
  if (!prerequisites) return null;
  const passed = prerequisites.some((req) => candidatePassedStage(candidate, req));
  if (passed) return null;
  const labels = prerequisites.map((req) => getHiringStageLabel(req));
  if (labels.length === 1) return `Candidato precisa passar por "${labels[0]}" antes.`;
  return `Candidato precisa passar por uma das etapas: ${labels.map((l) => `"${l}"`).join(' ou ')}.`;
};

interface SuggestedMessageModalProps {
  isOpen: boolean;
  onClose: () => void;
  stage: HiringPipelineColumn | null;
  onSaveMessage: (columnId: string, message: string) => void;
}

const SuggestedMessageModal: React.FC<SuggestedMessageModalProps> = ({ isOpen, onClose, stage, onSaveMessage }) => {
  const [draft, setDraft] = useState('');

  useEffect(() => {
    if (isOpen) setDraft(stage?.suggestedMessage || '');
  }, [isOpen, stage?.id, stage?.suggestedMessage]);

  if (!isOpen || !stage) return null;

  const isDirty = draft !== (stage.suggestedMessage || '');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(draft);
      toast.success('Mensagem copiada!');
    } catch {
      toast.error('Não foi possível copiar. Selecione o texto manualmente.');
    }
  };

  const handleSave = () => {
    onSaveMessage(stage.id, draft);
    toast.success(`Mensagem de "${stage.title}" salva!`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl dark:bg-slate-800" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-gray-900 dark:text-white">
              <MessageSquare className="h-4 w-4 text-brand-500" />
              Mensagem para "{stage.title}"
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">Edite a mensagem usada nesta etapa, salve e copie para enviar ao candidato.</p>
          </div>
          <button onClick={onClose} className="rounded-md p-1 text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-700">
            <X className="h-4 w-4" />
          </button>
        </div>
        <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-gray-400">
          Mensagem sugerida da etapa
        </label>
        <textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          rows={5}
          placeholder="Escreva a mensagem enviada ao candidato nesta etapa..."
          className="mb-4 w-full resize-y rounded-lg border border-gray-200 bg-gray-50 p-3 text-sm text-gray-700 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 dark:border-slate-600 dark:bg-slate-900 dark:text-gray-200"
        />
        <div className="flex flex-wrap justify-end gap-2">
          <button onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-semibold text-gray-500 hover:bg-gray-100 dark:hover:bg-slate-700">
            Fechar
          </button>
          {draft.trim() && (
            <button onClick={handleCopy} className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-bold text-gray-700 transition hover:bg-gray-50 dark:border-slate-600 dark:text-gray-200 dark:hover:bg-slate-700">
              <Copy className="h-4 w-4" />Copiar mensagem
            </button>
          )}
          <button
            onClick={handleSave}
            disabled={!isDirty}
            className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Salvar mensagem
          </button>
        </div>
      </div>
    </div>
  );
};

interface RevertWithdrawalModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidate: Candidate | null;
  columns: HiringPipelineColumn[];
  onConfirm: (candidate: Candidate, targetStageKey: HiringPipelineStageKey) => Promise<void>;
}

const RevertWithdrawalModal: React.FC<RevertWithdrawalModalProps> = ({ isOpen, onClose, candidate, columns, onConfirm }) => {
  const [selectedStageKey, setSelectedStageKey] = useState<HiringPipelineStageKey | ''>('');
  const [isSaving, setIsSaving] = useState(false);

  if (!isOpen || !candidate) return null;

  const handleConfirm = async () => {
    if (!selectedStageKey) {
      toast.error('Selecione uma etapa para o candidato retornar.');
      return;
    }
    setIsSaving(true);
    try {
      await onConfirm(candidate, selectedStageKey as HiringPipelineStageKey);
      toast.success(`Desistência revertida! ${candidate.name} voltou para "${getHiringStageLabel(selectedStageKey as HiringPipelineStageKey)}".`);
      onClose();
    } catch {
      toast.error('Erro ao reverter desistência.');
    } finally {
      setIsSaving(false);
      setSelectedStageKey('');
    }
  };

  const handleClose = () => {
    setSelectedStageKey('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={handleClose}>
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl dark:bg-slate-800" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-gray-900 dark:text-white">
              <RotateCcw className="h-4 w-4 text-brand-500" />
              Reverter desistência — {candidate.name}
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Escolha para qual etapa o candidato deve retornar. Os dados de desistência serão apagados.
            </p>
          </div>
          <button onClick={handleClose} className="rounded-md p-1 text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-700">
            <X className="h-4 w-4" />
          </button>
        </div>

        {candidate.withdrawalStageKey && (
          <div className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-900/20 dark:text-red-300">
            Desistência registrada em: <strong>{getHiringStageLabel(candidate.withdrawalStageKey)}</strong>
            {candidate.withdrawalReasonOption && <> — motivo: {candidate.withdrawalReasonOption}</>}
          </div>
        )}

        <div className="mb-4">
          <label className="mb-1.5 block text-xs font-bold uppercase text-gray-500 dark:text-gray-400">
            Retornar para qual etapa?
          </label>
          <select
            value={selectedStageKey}
            onChange={(e) => setSelectedStageKey(e.target.value as HiringPipelineStageKey)}
            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 dark:border-slate-600 dark:bg-slate-700 dark:text-white"
          >
            <option value="">Selecione uma etapa...</option>
            {columns.map((column) => (
              <option key={column.id} value={column.stageKey}>
                {column.title}
              </option>
            ))}
          </select>
        </div>

        <div className="flex justify-end gap-2">
          <button onClick={handleClose} className="rounded-lg px-4 py-2 text-sm font-semibold text-gray-500 hover:bg-gray-100 dark:hover:bg-slate-700">
            Cancelar
          </button>
          <button
            onClick={handleConfirm}
            disabled={!selectedStageKey || isSaving}
            className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-bold text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
            Confirmar
          </button>
        </div>
      </div>
    </div>
  );
};

const HiringPipeline = () => {
  const navigate = useNavigate();
  const { user, isLoading: isAuthLoading } = useAuth();
  const {
    candidates, setCandidates, teamMembers, isDataLoading,
    updateCandidate, deleteCandidate, hasPendingSecretariaTasks,
    addCandidate, hiringOrigins, hiringPipelineColumns, updateHiringPipelineColumn,
  } = useApp();

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditCandidateModalOpen, setIsEditCandidateModalOpen] = useState(false);
  const [selectedCandidateToEdit, setSelectedCandidateToEdit] = useState<Candidate | null>(null);
  const [isUpdateDateModalOpen, setIsUpdateDateModalOpen] = useState(false);
  const [selectedCandidateForDate, setSelectedCandidateForDate] = useState<Candidate | null>(null);
  const [isWithdrawalModalOpen, setIsWithdrawalModalOpen] = useState(false);
  const [selectedCandidateForWithdrawal, setSelectedCandidateForWithdrawal] = useState<Candidate | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [showWithdrawn, setShowWithdrawn] = useState(true);
  const [messageModalStage, setMessageModalStage] = useState<HiringPipelineColumn | null>(null);
  const [processCandidateId, setProcessCandidateId] = useState<string | null>(null);
  const [revertCandidate, setRevertCandidate] = useState<Candidate | null>(null);

  const todayStr = new Date().toISOString().split('T')[0];
  const baseRoute = user?.role === 'SECRETARIA' ? '/secretaria' : '/gestor';
  const normalizedColumns = useMemo(() => normalizeHiringPipelineColumns(hiringPipelineColumns), [hiringPipelineColumns]);

  const sortByRecentUpdate = (a: Candidate, b: Candidate) => {
    const dateA = new Date(a.lastUpdatedAt || a.createdAt).getTime();
    const dateB = new Date(b.lastUpdatedAt || b.createdAt).getTime();
    return dateB - dateA;
  };

  const getResponsibleName = (responsibleUserId?: string) => {
    if (!responsibleUserId) return 'Não atribuído';
    const member = teamMembers.find((item) => item.id === responsibleUserId || item.authUserId === responsibleUserId);
    return member?.name || 'Desconhecido';
  };

  const getCreatorName = (creatorId?: string) => {
    if (!creatorId) return 'Desconhecido';
    const member = teamMembers.find((item) => item.authUserId === creatorId);
    if (member) return member.name;
    if (user && creatorId === user.id) return user.name;
    return 'Desconhecido';
  };

  const filteredCandidates = useMemo(() => {
    let current = candidates.filter(Boolean);
    if (searchTerm) {
      const lower = searchTerm.toLowerCase();
      current = current.filter((c) =>
        String(c.name || '').toLowerCase().includes(lower) ||
        String(c.phone || '').toLowerCase().includes(lower) ||
        String(c.email || '').toLowerCase().includes(lower) ||
        String(c.notes || '').toLowerCase().includes(lower),
      );
    }
    if (filterStartDate) {
      const start = new Date(`${filterStartDate}T00:00:00`);
      current = current.filter((c) => new Date(c.createdAt) >= start);
    }
    if (filterEndDate) {
      const end = new Date(`${filterEndDate}T23:59:59`);
      current = current.filter((c) => new Date(c.createdAt) <= end);
    }
    if (!showWithdrawn) return current.filter((c) => !c.reprovadoDate);
    return current;
  }, [candidates, filterEndDate, filterStartDate, searchTerm, showWithdrawn]);

  const pipelineStages = useMemo(() => {
    return normalizedColumns.map((column) => ({
      ...column,
      list: filteredCandidates
        .filter((candidate) => {
          const stageKey = candidate.withdrawalStageKey || getCandidateStageKey(candidate);
          return stageKey === column.stageKey;
        })
        .sort(sortByRecentUpdate),
    }));
  }, [filteredCandidates, normalizedColumns]);

  const withdrawnCount = useMemo(() => candidates.filter((c) => c.reprovadoDate).length, [candidates]);

  const getColumnColorClasses = (color: HiringPipelineColumn['color']) => {
    switch (color) {
      case 'blue': return 'bg-blue-50 border-blue-200 dark:bg-blue-900/20 dark:border-blue-800 text-blue-700 dark:text-blue-300';
      case 'purple': return 'bg-purple-50 border-purple-200 dark:bg-purple-900/20 dark:border-purple-800 text-purple-700 dark:text-purple-300';
      case 'yellow': return 'bg-yellow-50 border-yellow-200 dark:bg-yellow-900/20 dark:border-yellow-800 text-yellow-700 dark:text-yellow-300';
      case 'green': return 'bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800 text-green-700 dark:text-green-300';
      case 'red': return 'bg-red-50 border-red-200 dark:bg-red-900/20 dark:border-red-800 text-red-700 dark:text-red-300';
      case 'orange': return 'bg-orange-50 border-orange-200 dark:bg-orange-900/20 dark:border-orange-800 text-orange-700 dark:text-orange-300';
      default: return 'bg-gray-50 border-gray-200 dark:bg-slate-800 dark:border-slate-700 text-gray-700 dark:text-gray-300';
    }
  };

  const moveCandidateToStage = async (candidate: Candidate, column: HiringPipelineColumn, reason?: string) => {
    const blockedReason = getBlockedReason(candidate, column.stageKey);
    if (blockedReason) {
      toast.error(`🔒 ${blockedReason}`, { duration: 4000 });
      return;
    }
    await updateCandidate(candidate.id, buildCandidateStageUpdates(candidate, column.stageKey, reason));
  };

  const openWithdrawalFlow = (event: React.MouseEvent, candidate: Candidate) => {
    event.preventDefault();
    event.stopPropagation();

    if (!canRegisterWithdrawal(candidate)) {
      toast.error('Desistência só pode ser registrada para candidatos aprovados que não seguiram o processo.');
      return;
    }

    setSelectedCandidateForWithdrawal(candidate);
    setIsWithdrawalModalOpen(true);
  };

  // Avanço de etapa a partir do modal de processo (sem evento de clique).
  const handleMoveStageFromProcess = async (candidate: Candidate, column: HiringPipelineColumn) => {
    const blockedReason = getBlockedReason(candidate, column.stageKey);
    if (blockedReason) {
      toast.error(`🔒 ${blockedReason}`, { duration: 4000 });
      return;
    }
    try {
      await moveCandidateToStage(candidate, column);
      toast.success(`Candidato movido para ${column.title}`);
      if (column.stageKey === 'entrevista-agendada') {
        setProcessCandidateId(null);
        setSelectedCandidateForDate(candidate);
        setIsUpdateDateModalOpen(true);
      }
    } catch {
      toast.error('Erro ao atualizar status.');
    }
  };

  const handleMoveToColumn = async (event: React.MouseEvent, candidate: Candidate, column: HiringPipelineColumn) => {
    event.preventDefault();
    event.stopPropagation();
    const blockedReason = getBlockedReason(candidate, column.stageKey);
    if (blockedReason) {
      toast.error(`🔒 ${blockedReason}`, { duration: 4000 });
      return;
    }
    try {
      await moveCandidateToStage(candidate, column);
      toast.success(`Candidato movido para ${column.title}`);
      if (column.stageKey === 'entrevista-agendada') {
        setSelectedCandidateForDate(candidate);
        setIsUpdateDateModalOpen(true);
      }
    } catch {
      toast.error('Erro ao atualizar status.');
    }
  };

  const handleConfirmWithdrawal = async (selection: WithdrawalReasonSelection) => {
    if (!selectedCandidateForWithdrawal) return;

    if (!canRegisterWithdrawal(selectedCandidateForWithdrawal)) {
      toast.error('Desistência só pode ser registrada para candidatos aprovados que não seguiram o processo.');
      return;
    }

    const withdrawalStageKey = getCandidateStageKey(selectedCandidateForWithdrawal);
    const now = new Date().toISOString();

    try {
      await updateCandidate(selectedCandidateForWithdrawal.id, {
        pipelineStageKey: withdrawalStageKey,
        withdrawalStageKey,
        withdrawalReasonOption: selection.reasonOption,
        withdrawalReason: selection.reasonText,
        reprovadoDate: now,
        lastUpdatedAt: now,
      });
      toast.success(`Desistência registrada em ${getHiringStageLabel(withdrawalStageKey)}`);
    } catch {
      toast.error('Erro ao registrar desistência.');
    }
  };

  const handleRevertWithdrawal = async (candidate: Candidate, targetStageKey: HiringPipelineStageKey) => {
    const now = new Date().toISOString();
    const stageUpdates = buildCandidateStageUpdates(candidate, targetStageKey);
    await updateCandidate(candidate.id, {
      ...stageUpdates,
      reprovadoDate: undefined,
      withdrawalStageKey: undefined,
      withdrawalReasonOption: undefined,
      withdrawalReason: undefined,
      lastUpdatedAt: now,
    });
  };

  const handleOpenUpdateDate = async (event: React.MouseEvent, candidate: Candidate) => {
    event.preventDefault();
    event.stopPropagation();
    if (getCandidateStageKey(candidate) === 'faltou-entrevista') {
      await updateCandidate(candidate.id, { rescheduledCount: (candidate.rescheduledCount || 0) + 1 });
    }
    setSelectedCandidateForDate(candidate);
    setIsUpdateDateModalOpen(true);
  };

  const debouncedUpdateCandidateNotes = useDebouncedCallback(async (candidateId: string, notes: string) => {
    try {
      await updateCandidate(candidateId, { notes });
      toast.success('Observações salvas!');
    } catch {
      toast.error('Erro ao salvar observações.');
    }
  }, 1000);

  const handleNotesChange = (candidateId: string, newNotes: string) => {
    setCandidates((prev) => prev.map((c) => (c.id === candidateId ? { ...c, notes: newNotes } : c)));
    debouncedUpdateCandidateNotes(candidateId, newNotes);
  };

  const handleDeleteCandidatePermanently = async (event: React.MouseEvent, candidateDbId: string, candidateName: string) => {
    event.preventDefault();
    event.stopPropagation();
    if (!window.confirm(`Tem certeza que deseja excluir permanentemente "${candidateName}"?`)) return;
    try {
      await deleteCandidate(candidateDbId);
      toast.success(`Candidato "${candidateName}" excluído.`);
    } catch (error: any) {
      toast.error(`Erro ao excluir candidato: ${error.message}`);
    }
  };

  const responsibleMembersForModal = useMemo(() => {
    return teamMembers.filter((member) =>
      member.isActive && (
        hasRole(member, 'GESTOR') ||
        hasRole(member, 'AUTORIZADO') ||
        hasRole(member, 'SUPERVISOR') ||
        hasRole(member, 'SECRETARIA')
      ),
    );
  }, [teamMembers]);

  const handleImportCandidates = async (newCandidates: Omit<Candidate, 'id' | 'createdAt' | 'db_id'>[]) => {
    for (const candidateData of newCandidates) await addCandidate(candidateData);
  };

  const handleOpenEditCandidateModal = (event: React.MouseEvent, candidate: Candidate) => {
    event.stopPropagation();
    setSelectedCandidateToEdit(candidate);
    setIsEditCandidateModalOpen(true);
  };

  const handleOpenProcess = (event: React.MouseEvent, candidate: Candidate) => {
    event.preventDefault();
    event.stopPropagation();
    setProcessCandidateId(candidate.id);
  };

  // Candidato do modal de processo sempre fresco a partir do estado, para o
  // status/linha do tempo atualizarem ao avançar de etapa dentro do modal.
  const processCandidate = processCandidateId
    ? candidates.find((candidate) => candidate.id === processCandidateId) || null
    : null;

  // Deep-link vindo das notificações de pendência do sino:
  // /hiring-pipeline?processo=<candidateId> abre direto o processo.
  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    const processoId = searchParams.get('processo');
    if (!processoId || isDataLoading) return;
    if (candidates.some((candidate) => candidate.id === processoId)) {
      setProcessCandidateId(processoId);
    }
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('processo');
    setSearchParams(nextParams, { replace: true });
  }, [searchParams, isDataLoading, candidates, setSearchParams]);

  const getNextColumns = (currentColumnId: string) => {
    const currentIndex = normalizedColumns.findIndex((column) => column.id === currentColumnId);
    return normalizedColumns.slice(currentIndex + 1, currentIndex + 4);
  };

  if (isAuthLoading || isDataLoading) {
    return <div className="flex h-screen items-center justify-center"><Loader2 className="h-12 w-12 animate-spin text-brand-500" /></div>;
  }

  return (
    <div className="min-h-screen max-w-full bg-gray-50 p-4 dark:bg-slate-900 sm:p-8">
      <div className="mb-6 pt-1">
        <div className="w-full max-w-5xl rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800 sm:p-5 xl:inline-block xl:w-auto">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Pipeline de Contratação</h1>
              <p className="text-sm text-gray-500 dark:text-gray-400">Abra o pipeline e já tenha acesso imediato às ações principais e aos filtros.</p>
            </div>
            <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2 xl:w-auto xl:min-w-[520px]">
              <button onClick={() => setIsAddModalOpen(true)} className="order-1 flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 font-extrabold text-white shadow-lg shadow-brand-500/20 transition hover:bg-brand-700">
                <Plus className="h-5 w-5" /><span>Novo Candidato</span>
              </button>
              <button onClick={() => navigate(`${baseRoute}/hiring-metrics`)} className="order-2 flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 font-bold text-white transition hover:bg-indigo-700">
                <BarChart3 className="h-5 w-5" /><span>Ver Métricas</span>
              </button>
              <button onClick={() => navigate(`${baseRoute}/hiring-pipeline-config`)} className="order-3 flex items-center justify-center gap-2 rounded-xl bg-slate-700 px-4 py-3 font-bold text-white transition hover:bg-slate-800">
                <Settings2 className="h-5 w-5" /><span>Editar Pipeline</span>
              </button>
              <button onClick={() => setIsImportModalOpen(true)} className="order-4 flex items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white px-4 py-3 font-bold text-gray-700 transition hover:bg-gray-50 dark:border-slate-600 dark:bg-slate-900 dark:text-gray-200 dark:hover:bg-slate-700">
                <Plus className="h-5 w-5" /><span>Importar Planilha</span>
              </button>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-slate-700 dark:bg-slate-900/50">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="flex items-center text-sm font-bold uppercase tracking-wide text-gray-700 dark:text-gray-300">
                  <Filter className="mr-2 h-4 w-4" />Filtros do pipeline
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {pipelineStages.reduce((total, column) => total + column.list.length, 0)} candidatos visíveis nas etapas atuais.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setShowWithdrawn(!showWithdrawn)}
                  className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-bold transition ${showWithdrawn ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300' : 'bg-gray-100 text-gray-500 dark:bg-slate-700 dark:text-gray-400 hover:bg-red-50 hover:text-red-600'}`}
                >
                  <UserMinus className="h-3.5 w-3.5" />
                  {showWithdrawn ? 'Ocultar desistências' : `Ver desistências (${withdrawnCount})`}
                </button>
                {(searchTerm || filterStartDate || filterEndDate) && (
                  <button
                    onClick={() => { setSearchTerm(''); setFilterStartDate(''); setFilterEndDate(''); }}
                    className="inline-flex items-center text-xs font-bold text-red-500 transition hover:text-red-700"
                  >
                    <RotateCcw className="mr-1 h-3 w-3" />Limpar filtros
                  </button>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1.5fr)_minmax(180px,0.75fr)_minmax(180px,0.75fr)]">
              <div className="flex flex-col">
                <label className="mb-1 ml-1 text-[10px] font-bold uppercase text-gray-400">Busca</label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Nome, telefone ou email..."
                    className="w-full rounded-lg border border-gray-300 bg-white py-2.5 pl-9 pr-4 text-sm text-gray-900 focus:border-brand-500 focus:ring-brand-500 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                  />
                </div>
              </div>
              <div className="flex flex-col">
                <label className="mb-1 ml-1 text-[10px] font-bold uppercase text-gray-400">Criado de</label>
                <input
                  type="date"
                  value={filterStartDate}
                  onChange={(event) => setFilterStartDate(event.target.value)}
                  className="w-full rounded-lg border border-gray-300 bg-white p-2.5 text-sm text-gray-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div className="flex flex-col">
                <label className="mb-1 ml-1 text-[10px] font-bold uppercase text-gray-400">Criado até</label>
                <input
                  type="date"
                  value={filterEndDate}
                  onChange={(event) => setFilterEndDate(event.target.value)}
                  className="w-full rounded-lg border border-gray-300 bg-white p-2.5 text-sm text-gray-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="custom-scrollbar flex space-x-4 overflow-x-auto pb-6">
        {pipelineStages.map((stage) => {
          const nextColumns = getNextColumns(stage.id);
          return (
            <div key={stage.id} className="w-80 flex-shrink-0 rounded-xl border border-gray-200 bg-gray-100/50 shadow-sm dark:border-slate-700 dark:bg-slate-800/50">
              <div className={`rounded-t-xl border-b p-4 ${getColumnColorClasses(stage.color)}`}>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <UserRound className="h-4 w-4" />
                    <h3 className="text-sm font-bold uppercase tracking-wider">{stage.title}</h3>
                  </div>
                  <span className="rounded bg-white/50 px-2 py-0.5 text-xs font-bold dark:bg-black/20">{stage.list.length}</span>
                </div>
                {stage.description && (
                  <div className="mb-2 flex items-start gap-1.5 rounded-lg bg-white/40 px-2 py-1.5 text-[11px] leading-snug dark:bg-black/15">
                    <Info className="mt-0.5 h-3 w-3 flex-shrink-0 opacity-70" />
                    <span className="opacity-90">{stage.description}</span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-white/60 px-2 py-1 text-[10px] font-bold uppercase tracking-wide dark:bg-black/20">
                    {stage.ownerRole === 'GESTOR' ? 'Responsável: Gestor' : 'Responsável: Secretaria'}
                  </span>
                  <button
                    onClick={() => setMessageModalStage(stage)}
                    className="inline-flex items-center gap-1 rounded-full bg-white/70 px-2 py-1 text-[10px] font-bold uppercase tracking-wide transition hover:bg-white dark:bg-black/30 dark:hover:bg-black/50"
                    title="Ver mensagem sugerida para essa etapa"
                  >
                    <MessageSquare className="h-3 w-3" />Mensagem
                  </button>
                </div>
              </div>

              <div className="min-h-[500px] space-y-3 p-3">
                {stage.list.map((candidate) => {
                  const totalScore = candidate.interviewScores.basicProfile + candidate.interviewScores.commercialSkills + candidate.interviewScores.behavioralProfile + candidate.interviewScores.jobFit;
                  const isToday = candidate.interviewDate === todayStr;
                  const hasPendingSecretariaTasksForCandidate = hasPendingSecretariaTasks(candidate);
                  const hasWithdrawn = !!candidate.reprovadoDate;
                  const currentStage = getCandidateStageKey(candidate);
                  const showReagendar = currentStage === 'faltou-entrevista';
                  const wasRescheduled = (candidate.rescheduledCount || 0) > 0;
                  const canWithdraw = canRegisterWithdrawal(candidate);
                  const stageAction = getCandidateStageAction(currentStage, stage.ownerRole);

                  return (
                    <div
                      key={candidate.id}
                      onClick={() => setProcessCandidateId(candidate.id)}
                      title="Clique para ver o processo do candidato"
                      className={`group relative cursor-pointer overflow-hidden rounded-xl border p-4 shadow-sm transition-all hover:shadow-md ${
                        hasWithdrawn ? 'border-red-300 bg-red-50 dark:border-red-800 dark:bg-red-900/20' : 'border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-700'
                      } ${isToday && !hasWithdrawn ? 'ring-2 ring-brand-500' : ''}`}
                    >
                      {hasWithdrawn && <div className="absolute right-0 top-0 rounded-bl-lg bg-red-500 px-2 py-0.5 text-[10px] font-bold text-white">DESISTIU</div>}
                      {!hasWithdrawn && wasRescheduled && (
                        <div className="absolute right-0 top-0 rounded-bl-lg bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white">
                          REMARCADA {(candidate.rescheduledCount || 0) > 1 ? `(${candidate.rescheduledCount}x)` : ''}
                        </div>
                      )}
                      {!hasWithdrawn && !wasRescheduled && isToday && <div className="absolute right-0 top-0 rounded-bl-lg bg-brand-500 px-2 py-0.5 text-[10px] font-bold text-white">HOJE</div>}
                      {!hasWithdrawn && hasPendingSecretariaTasksForCandidate && (
                        <div className="absolute left-0 top-0 flex items-center rounded-br-lg bg-purple-500 px-2 py-0.5 text-[10px] font-bold text-white" title="Tarefas da Secretaria Pendentes">
                          <ShieldCheck className="mr-1 h-3 w-3" />SECRETARIA
                        </div>
                      )}

                      <div className="mb-2 flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="leading-tight text-gray-900 dark:text-white">
                            <span className="font-bold">{highlightText(candidate.name, searchTerm)}</span>
                          </p>
                          <div className="mt-1 flex flex-wrap gap-2 text-[10px] uppercase text-gray-400">
                            {candidate.origin && <span className="rounded bg-gray-100 px-2 py-0.5 dark:bg-slate-800">{candidate.origin}</span>}
                            <span className="rounded bg-gray-100 px-2 py-0.5 dark:bg-slate-800">{stage.title}</span>
                          </div>
                          {hasWithdrawn && (candidate.withdrawalReasonOption || candidate.withdrawalReason) && (
                            <p className="mt-1.5 text-[10px] italic text-red-600 dark:text-red-400">
                              Motivo: {candidate.withdrawalReasonOption || candidate.withdrawalReason}
                            </p>
                          )}
                          {!hasWithdrawn && (
                            <p
                              className={`mt-2 flex items-start gap-1.5 rounded-lg border px-2 py-1.5 text-[10px] font-semibold leading-snug ${
                                stageAction.tone === 'done'
                                  ? 'border-green-200 bg-green-50 text-green-800 dark:border-green-800 dark:bg-green-900/20 dark:text-green-300'
                                  : stageAction.tone === 'attention'
                                    ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-300'
                                    : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-300'
                              }`}
                              title={stageAction.description}
                            >
                              {stageAction.ownerRole === 'SECRETARIA'
                                ? <ShieldCheck className="mt-px h-3 w-3 flex-shrink-0" />
                                : <UserRound className="mt-px h-3 w-3 flex-shrink-0" />}
                              <span>
                                <strong className="uppercase">{stageAction.ownerRole === 'SECRETARIA' ? 'Secretaria' : 'Gestor'}:</strong>{' '}
                                {stageAction.title}
                              </span>
                            </p>
                          )}
                        </div>

                        <div className="flex items-center space-x-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
                          <button
                            onClick={(event) => handleOpenProcess(event, candidate)}
                            className="rounded-md p-1.5 text-gray-400 transition-colors hover:bg-indigo-50 hover:text-indigo-500 dark:text-gray-300 dark:hover:bg-slate-800"
                            title="Ver processo do candidato"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={(event) => handleOpenEditCandidateModal(event, candidate)}
                            className="rounded-md p-1.5 text-gray-400 transition-colors hover:bg-blue-50 hover:text-blue-500 dark:text-gray-300 dark:hover:bg-slate-800"
                            title="Editar Candidato"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={(event) => handleDeleteCandidatePermanently(event, candidate.db_id || candidate.id, candidate.name)}
                            className="rounded-md bg-red-50 p-1.5 text-red-500 transition-colors hover:bg-red-100 hover:text-red-600 dark:bg-red-900/20 dark:text-red-300 dark:hover:bg-red-900/30"
                            title="Excluir Candidato"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="flex items-center text-[10px] font-bold uppercase text-gray-400">
                            <UserRound className="mr-1 h-3 w-3" />{getResponsibleName(candidate.responsibleUserId)}
                          </span>
                          {totalScore > 0 && (
                            <span className={`rounded px-1.5 py-0.5 text-[10px] font-black ${totalScore >= 70 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                              {totalScore} pts
                            </span>
                          )}
                        </div>

                        {candidate.createdBy && (
                          <div className="flex items-center text-[10px] uppercase text-gray-400">
                            <UserPlus className="mr-1 h-3 w-3" />
                            Adicionado por: {getCreatorName(candidate.createdBy)}
                          </div>
                        )}

                        <div className="flex flex-col gap-1 border-t border-gray-50 pt-2 text-[10px] text-gray-400 dark:border-slate-600">
                          <span className="flex items-center">
                            <Calendar className="mr-1 h-3 w-3" />
                            Cadastro: {candidate.createdAt ? new Date(candidate.createdAt).toLocaleDateString('pt-BR') : 'Sem data'}
                          </span>
                          {candidate.interviewScheduledDate && (
                            <span className="flex items-center font-bold text-blue-500 dark:text-blue-400">
                              <Calendar className="mr-1 h-3 w-3" />
                              Entrevista: {new Date(candidate.interviewScheduledDate).toLocaleDateString('pt-BR')}
                            </span>
                          )}
                        </div>

                        <div className="mt-3">
                          <Textarea
                            value={candidate.notes || ''}
                            onChange={(event) => handleNotesChange(candidate.id, event.target.value)}
                            onClick={(event) => event.stopPropagation()}
                            placeholder="Adicionar observações rápidas..."
                            rows={2}
                            className="w-full resize-y rounded-md border border-gray-200 bg-gray-50 p-2 text-xs text-gray-700 focus:border-brand-500 focus:ring-brand-500 dark:border-slate-600 dark:bg-slate-800 dark:text-gray-200"
                          />
                        </div>

                        {hasWithdrawn ? (
                          <div className="mt-1 border-t border-red-100 pt-3 dark:border-red-900/30">
                            <button
                              onClick={(event) => { event.preventDefault(); event.stopPropagation(); setRevertCandidate(candidate); }}
                              className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-3 py-2 text-[11px] font-bold text-white transition hover:bg-amber-600"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              Reverter desistência
                            </button>
                          </div>
                        ) : (
                          <div className="mt-1 border-t border-gray-50 pt-3 dark:border-slate-600">
                            <div className="grid grid-cols-1 gap-2">
                              {getNextColumns(stage.id).map((column) => {
                                const blocked = getBlockedReason(candidate, column.stageKey);
                                return (
                                  <button
                                    key={column.id}
                                    onClick={(event) => handleMoveToColumn(event, candidate, column)}
                                    className={`min-h-[30px] w-full rounded-lg border px-2 py-1 text-left text-[10px] font-bold leading-snug transition ${
                                      blocked
                                        ? 'cursor-not-allowed border-gray-100 bg-gray-50 text-gray-300 dark:border-slate-700 dark:bg-slate-800/50 dark:text-gray-600'
                                        : 'border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100 dark:border-slate-600 dark:bg-slate-800 dark:text-gray-200 dark:hover:bg-slate-700'
                                    }`}
                                    title={blocked ? blocked : `Mover para ${column.title}`}
                                  >
                                    <span className="flex items-center gap-1">
                                      {blocked && <Lock className="h-2.5 w-2.5 flex-shrink-0" />}
                                      {column.title}
                                    </span>
                                  </button>
                                );
                              })}
                              {showReagendar && (
                                <button
                                  onClick={(event) => handleOpenUpdateDate(event, candidate)}
                                  className="min-h-[30px] w-full rounded-lg bg-amber-500 px-2 py-1 text-left text-[10px] font-bold leading-snug text-white transition hover:bg-amber-600"
                                >
                                  <span className="flex items-center gap-1">
                                    <RotateCcw className="h-3 w-3" />Reagendar entrevista
                                  </span>
                                </button>
                              )}
                              <button
                                onClick={(event) => openWithdrawalFlow(event, candidate)}
                                disabled={!canWithdraw}
                                className={`flex min-h-[30px] w-full items-center gap-1 rounded-lg px-2 py-1 text-left text-[10px] font-bold leading-snug transition ${
                                  canWithdraw
                                    ? 'bg-rose-600 text-white hover:bg-rose-700'
                                    : 'cursor-not-allowed bg-gray-200 text-gray-500 dark:bg-slate-700 dark:text-gray-400'
                                }`}
                                title={canWithdraw ? 'Registrar desistência nesta etapa' : 'Desistência só vale para candidatos aprovados que não seguiram o processo'}
                              >
                                <UserMinus className="h-3 w-3" />
                                {canWithdraw ? 'Desistiu nesta etapa' : 'Desistência não se aplica'}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {stage.list.length === 0 && (
                  <div className="flex flex-col items-center justify-center py-10 opacity-20">
                    <UserRound className="mb-2 h-8 w-8" />
                    <p className="text-xs font-medium">Vazio</p>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <EditScreeningCandidateModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        origins={hiringOrigins}
        responsibleMembers={responsibleMembersForModal}
      />
      <EditScreeningCandidateModal
        isOpen={isEditCandidateModalOpen}
        onClose={() => setIsEditCandidateModalOpen(false)}
        origins={hiringOrigins}
        responsibleMembers={responsibleMembersForModal}
        candidateToEdit={selectedCandidateToEdit}
      />
      <UpdateInterviewDateModal
        isOpen={isUpdateDateModalOpen}
        onClose={() => { setIsUpdateDateModalOpen(false); setSelectedCandidateForDate(null); }}
        candidate={selectedCandidateForDate}
      />
      <ImportCandidatesModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        origins={hiringOrigins}
        responsibleMembers={responsibleMembersForModal}
        onImport={handleImportCandidates}
      />
      <WithdrawalReasonModal
        isOpen={isWithdrawalModalOpen}
        onClose={() => { setIsWithdrawalModalOpen(false); setSelectedCandidateForWithdrawal(null); }}
        onConfirm={handleConfirmWithdrawal}
        candidateName={selectedCandidateForWithdrawal?.name || ''}
        stageName={selectedCandidateForWithdrawal ? getHiringStageLabel(getCandidateStageKey(selectedCandidateForWithdrawal)) : ''}
      />
      <SuggestedMessageModal
        isOpen={!!messageModalStage}
        onClose={() => setMessageModalStage(null)}
        stage={messageModalStage}
        onSaveMessage={(columnId, message) => updateHiringPipelineColumn(columnId, { suggestedMessage: message })}
      />
      <CandidateProcessModal
        isOpen={!!processCandidate}
        onClose={() => setProcessCandidateId(null)}
        candidate={processCandidate}
        columns={normalizedColumns}
        onMoveToStage={handleMoveStageFromProcess}
        getBlockedReason={(candidate, column) => getBlockedReason(candidate, column.stageKey)}
        canRegisterWithdrawal={processCandidate ? canRegisterWithdrawal(processCandidate) : false}
        onRequestWithdrawal={(candidate) => {
          setSelectedCandidateForWithdrawal(candidate);
          setIsWithdrawalModalOpen(true);
        }}
        onRevertWithdrawal={(candidate) => setRevertCandidate(candidate)}
        onOpenFullRecord={baseRoute === '/gestor' ? (candidate) => {
          setProcessCandidateId(null);
          navigate(`${baseRoute}/candidate/${candidate.id}`);
        } : undefined}
      />
      <RevertWithdrawalModal
        isOpen={!!revertCandidate}
        onClose={() => setRevertCandidate(null)}
        candidate={revertCandidate}
        columns={normalizedColumns}
        onConfirm={handleRevertWithdrawal}
      />
    </div>
  );
};

export default HiringPipeline;