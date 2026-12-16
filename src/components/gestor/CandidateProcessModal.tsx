import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Copy,
  FileText,
  Flag,
  Loader2,
  MessageSquare,
  RotateCcw,
  Save,
  ShieldCheck,
  UserMinus,
  UserRound,
  X,
} from 'lucide-react';

import { useApp } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';
import {
  buildCandidateTimeline,
  getCandidateStageAction,
  getCandidateStageKey,
  getHiringStageLabel,
  getPrimaryAdvanceStageKey,
  isPendencyPontual,
} from '@/lib/hiringPipeline';
import { Candidate, HiringPipelineColumn } from '@/types';

const formatDateBR = (value?: string) => {
  if (!value) return 'Não informado';
  const date = new Date(value);
  if (isNaN(date.getTime())) return 'Não informado';
  return date.toLocaleDateString('pt-BR');
};

/** Chave do evento da linha do tempo -> etapa correspondente do pipeline. */
const TIMELINE_EVENT_STAGE_KEY: Record<string, HiringPipelineColumn['stageKey']> = {
  contacted: 'contatados',
  responded: 'respondeu',
  interviewScheduled: 'entrevista-agendada',
  interviewAttended: 'compareceu-entrevista',
  interviewNoShow: 'faltou-entrevista',
  managerApproved: 'aprovado-gestor',
  managerRejected: 'reprovado-gestor',
  d1Approval: 'aprovacao-d1',
  docSent: 'documentacao-enviada',
  docNotSent: 'documentacao-nao-enviada',
  previewRegistered: 'previa-cadastrada',
  previewRectified: 'previa-retificada',
  onboardingReleased: 'onboarding-liberado',
  onboardingFinished: 'onboarding-finalizado',
  onboardingNotFinished: 'onboarding-nao-finalizado',
  integrationScheduled: 'integracao-agendada',
  integrationAttended: 'integracao-compareceu',
  integrationNoShow: 'integracao-nao-compareceu',
  integrationFinished: 'integracao-finalizada',
  contractSignature: 'assinatura-contrato',
  contractSigned: 'contrato-assinado',
  contractNotSigned: 'contrato-nao-assinado',
  confidentialityNotSigned: 'termo-nao-assinado',
  confidentialitySigned: 'termo-assinado',
  avaAccess: 'acesso-ava',
  awaitingPreview: 'candidato-em-previa',
  authorized: 'autorizado',
};

interface CandidateProcessModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidate: Candidate | null;
  columns: HiringPipelineColumn[];
  onMoveToStage: (candidate: Candidate, column: HiringPipelineColumn) => Promise<void>;
  getBlockedReason?: (candidate: Candidate, column: HiringPipelineColumn) => string | null;
  canRegisterWithdrawal?: boolean;
  onRequestWithdrawal?: (candidate: Candidate) => void;
  onRevertWithdrawal?: (candidate: Candidate) => void;
  onOpenFullRecord?: (candidate: Candidate) => void;
}

/**
 * Processo do candidato no estilo do painel da Ademicon (foto de referência):
 * nome + etapa atual em destaque, informações da pessoa candidata à esquerda
 * e, à direita, o cartão de status — "quem faz o quê agora" (Secretaria ou
 * Gestor), a ação principal para avançar e a linha do tempo do processo.
 */
export const CandidateProcessModal: React.FC<CandidateProcessModalProps> = ({
  isOpen,
  onClose,
  candidate,
  columns,
  onMoveToStage,
  getBlockedReason,
  canRegisterWithdrawal,
  onRequestWithdrawal,
  onRevertWithdrawal,
  onOpenFullRecord,
}) => {
  const { teamMembers, updateHiringPipelineColumn, updateCandidate } = useApp();
  const { user } = useAuth();
  const canMarkPontual = (user?.role || '').toUpperCase() === 'GESTOR' || (user?.role || '').toUpperCase() === 'ADMIN';
  const [activeTab, setActiveTab] = useState<'acompanhamento' | 'dados'>('acompanhamento');
  const [showDetails, setShowDetails] = useState(false);
  const [isMoving, setIsMoving] = useState(false);
  const [messageDraft, setMessageDraft] = useState('');
  const [customPendencyText, setCustomPendencyText] = useState('');
  const [customPendencyAudience, setCustomPendencyAudience] = useState<'GESTOR' | 'SECRETARIA' | 'AMBOS'>('AMBOS');

  // Rascunho da mensagem sugerida da etapa atual (editável inline).
  useEffect(() => {
    if (isOpen && candidate) {
      const stageKey = getCandidateStageKey(candidate);
      const column = columns.find((item) => item.stageKey === stageKey);
      setMessageDraft(column?.suggestedMessage || '');
    }
  }, [isOpen, candidate?.id, columns]);

  if (!isOpen || !candidate) return null;

  const currentStageKey = getCandidateStageKey(candidate);
  const currentColumn = columns.find((column) => column.stageKey === currentStageKey);
  const action = getCandidateStageAction(currentStageKey, currentColumn?.ownerRole);
  const ownerLabel = action.ownerRole === 'SECRETARIA' ? 'Secretaria' : 'Gestor';
  const hasWithdrawn = !!candidate.reprovadoDate;
  const timeline = buildCandidateTimeline(candidate);

  const primaryAdvanceKey = !hasWithdrawn ? getPrimaryAdvanceStageKey(currentStageKey, columns) : undefined;
  const primaryAdvanceColumn = primaryAdvanceKey
    ? columns.find((column) => column.stageKey === primaryAdvanceKey)
    : undefined;
  const primaryAdvanceBlocked = primaryAdvanceColumn && getBlockedReason
    ? getBlockedReason(candidate, primaryAdvanceColumn)
    : null;

  const getResponsibleName = (responsibleUserId?: string) => {
    if (!responsibleUserId) return 'Não atribuído';
    const member = teamMembers.find((item) => item.id === responsibleUserId || item.authUserId === responsibleUserId);
    return member?.name || 'Desconhecido';
  };

  const totalScore = candidate.interviewScores
    ? candidate.interviewScores.basicProfile + candidate.interviewScores.commercialSkills +
      candidate.interviewScores.behavioralProfile + candidate.interviewScores.jobFit
    : 0;

  const scoreRows: Array<[string, number | undefined]> = candidate.interviewScores
    ? [
        ['Perfil básico', candidate.interviewScores.basicProfile],
        ['Habilidades comerciais', candidate.interviewScores.commercialSkills],
        ['Perfil comportamental', candidate.interviewScores.behavioralProfile],
        ['Fit com a vaga', candidate.interviewScores.jobFit],
      ]
    : [];

  const handleCopy = async (text: string, successMessage: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(successMessage);
    } catch {
      toast.error('Não foi possível copiar. Selecione o texto manualmente.');
    }
  };

  const handlePrimaryAdvance = async () => {
    if (!primaryAdvanceColumn || primaryAdvanceBlocked) return;
    setIsMoving(true);
    try {
      await onMoveToStage(candidate, primaryAdvanceColumn);
    } finally {
      setIsMoving(false);
    }
  };

  const shortId = String(candidate.db_id || candidate.id || '').slice(0, 8).toUpperCase();
  const suggestedMessage = currentColumn?.suggestedMessage?.trim() || '';
  const pontual = isPendencyPontual(candidate);

  const handleRegisterCustomPendency = async () => {
    const text = customPendencyText.trim();
    if (!text) return;
    const now = new Date().toISOString();
    try {
      await updateCandidate(candidate.id, {
        customPendencyText: text,
        customPendencyStageKey: currentStageKey,
        customPendencyAudience,
        customPendencyBy: user?.name || 'Gestor',
        customPendencyAt: now,
        lastUpdatedAt: now,
      });
      setCustomPendencyText('');
      toast.success('Pendência pontual registrada — aparecerá no popup de quem você escolheu.');
    } catch {
      toast.error('Erro ao registrar a pendência.');
    }
  };

  const handleRemoveCustomPendency = async () => {
    const now = new Date().toISOString();
    try {
      await updateCandidate(candidate.id, {
        customPendencyText: undefined,
        customPendencyStageKey: undefined,
        customPendencyAudience: undefined,
        customPendencyBy: undefined,
        customPendencyAt: undefined,
        lastUpdatedAt: now,
      });
      toast.success('Pendência pontual removida.');
    } catch {
      toast.error('Erro ao remover a pendência.');
    }
  };

  const handleTogglePontual = async () => {
    const now = new Date().toISOString();
    try {
      if (pontual) {
        await updateCandidate(candidate.id, {
          pendencyPontualStageKey: undefined,
          pendencyPontualAt: undefined,
          pendencyPontualBy: undefined,
          lastUpdatedAt: now,
        });
        toast.success('Marcação pontual removida.');
      } else {
        await updateCandidate(candidate.id, {
          pendencyPontualStageKey: currentStageKey,
          pendencyPontualAt: now,
          pendencyPontualBy: user?.name || 'Gestor',
          lastUpdatedAt: now,
        });
        toast.success('Pendência marcada como pontual — aparecerá no popup fixo.');
      }
    } catch {
      toast.error('Erro ao salvar marcação pontual.');
    }
  };

  const toneClasses = hasWithdrawn
    ? { card: 'bg-red-50 dark:bg-red-900/20', badge: 'bg-red-200 text-red-800 dark:bg-red-900/50 dark:text-red-200', title: 'text-red-700 dark:text-red-300' }
    : action.tone === 'done'
      ? { card: 'bg-green-50 dark:bg-green-900/20', badge: 'bg-green-200 text-green-800 dark:bg-green-900/50 dark:text-green-200', title: 'text-green-700 dark:text-green-300' }
      : action.tone === 'attention'
        ? { card: 'bg-amber-50 dark:bg-amber-900/20', badge: 'bg-yellow-200 text-yellow-800 dark:bg-yellow-900/50 dark:text-yellow-200', title: 'text-amber-700 dark:text-amber-300' }
        : { card: 'bg-yellow-50 dark:bg-yellow-900/20', badge: 'bg-yellow-200 text-yellow-800 dark:bg-yellow-900/50 dark:text-yellow-200', title: 'text-amber-700 dark:text-amber-300' };

  const infoRows: Array<[string, string]> = [
    ['Celular', candidate.phone || 'Não informado'],
    ['E-mail', candidate.email || 'Não informado'],
    ['Data de registro', formatDateBR(candidate.createdAt)],
    ['Origem', candidate.origin || 'Não informada'],
    ['Responsável', getResponsibleName(candidate.responsibleUserId)],
    ['Equipe que entrou', candidate.enteredTeamName || 'Não definida'],
    ['Entrevista', candidate.interviewDate ? formatDateBR(candidate.interviewDate) : 'Não agendada'],
    ['Última atualização', formatDateBR(candidate.lastUpdatedAt || candidate.createdAt)],
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4" onClick={onClose}>
      <div
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl dark:bg-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho: nome + etapa atual (badge verde, como na foto) */}
        <div className="flex flex-wrap items-center gap-3 border-b border-gray-100 px-5 py-4 dark:border-slate-700">
          <h3 className="text-lg font-black uppercase tracking-tight text-gray-900 dark:text-white sm:text-xl">
            {candidate.name}
          </h3>
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              hasWithdrawn ? 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300' : 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300'
            }`}
          >
            {hasWithdrawn
              ? `Desistência em ${getHiringStageLabel(currentStageKey)}`
              : currentColumn?.title || getHiringStageLabel(currentStageKey)}
          </span>
          {pontual && !hasWithdrawn && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-3 py-1 text-xs font-bold text-white">
              <Flag className="h-3 w-3" />
              Pontual
            </span>
          )}
          <button
            onClick={onClose}
            className="ml-auto rounded-md p-1.5 text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-700"
            title="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-[280px_minmax(0,1fr)] lg:overflow-hidden">
          {/* Esquerda: informações da pessoa candidata */}
          <aside className="border-b border-gray-100 p-5 dark:border-slate-700 lg:overflow-y-auto">
            <h4 className="mb-4 text-sm font-bold text-gray-900 dark:text-white">Informações da pessoa candidata</h4>
            <dl className="space-y-3">
              {infoRows.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-[11px] uppercase tracking-wide text-gray-400">{label}</dt>
                  <dd className="mt-0.5 break-words text-sm font-bold text-gray-800 dark:text-gray-100">{value}</dd>
                </div>
              ))}
              {candidate.notes && (
                <div>
                  <dt className="text-[11px] uppercase tracking-wide text-gray-400">Observações</dt>
                  <dd className="mt-0.5 whitespace-pre-wrap break-words text-sm text-gray-600 dark:text-gray-300">{candidate.notes}</dd>
                </div>
              )}
            </dl>

            <div className="mt-6 space-y-2">
              {onOpenFullRecord && (
                <button
                  onClick={() => onOpenFullRecord(candidate)}
                  className="flex w-full items-center justify-center gap-2 rounded-full border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50 dark:border-slate-600 dark:bg-slate-700 dark:text-gray-200 dark:hover:bg-slate-600"
                >
                  <FileText className="h-4 w-4" />
                  Abrir ficha completa
                </button>
              )}
              {hasWithdrawn && onRevertWithdrawal ? (
                <button
                  onClick={() => onRevertWithdrawal(candidate)}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-amber-500 px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-amber-600"
                >
                  <RotateCcw className="h-4 w-4" />
                  Reverter desistência
                </button>
              ) : canRegisterWithdrawal && onRequestWithdrawal ? (
                <button
                  onClick={() => onRequestWithdrawal(candidate)}
                  className="flex w-full items-center justify-center gap-2 rounded-full border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50 dark:border-slate-600 dark:bg-slate-700 dark:text-gray-200 dark:hover:bg-slate-600"
                >
                  <UserMinus className="h-4 w-4" />
                  Solicitar desistência
                </button>
              ) : null}
            </div>
          </aside>

          {/* Direita: abas + acompanhamento */}
          <section className="flex min-h-0 flex-col p-5 lg:overflow-y-auto">
            <div className="flex items-center gap-6 border-b border-gray-200 dark:border-slate-700">
              <button
                onClick={() => setActiveTab('acompanhamento')}
                className={`pb-2 text-sm font-semibold transition ${
                  activeTab === 'acompanhamento'
                    ? 'border-b-2 border-red-500 text-gray-900 dark:text-white'
                    : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
                }`}
              >
                Acompanhamento
              </button>
              <button
                onClick={() => setActiveTab('dados')}
                className={`pb-2 text-sm font-semibold transition ${
                  activeTab === 'dados'
                    ? 'border-b-2 border-red-500 text-gray-900 dark:text-white'
                    : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
                }`}
              >
                Dados da entrevista
              </button>
            </div>

            {activeTab === 'dados' ? (
              <div className="pt-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-slate-700 dark:bg-slate-900/50">
                    <h5 className="mb-2 text-sm font-bold text-gray-900 dark:text-white">Pontuação da entrevista</h5>
                    {totalScore > 0 ? (
                      <ul className="space-y-1.5 text-sm text-gray-600 dark:text-gray-300">
                        {scoreRows.map(([label, value]) => (
                          <li key={label} className="flex items-center justify-between">
                            <span>{label}</span>
                            <strong className="text-gray-900 dark:text-white">{value || 0} pts</strong>
                          </li>
                        ))}
                        <li className="flex items-center justify-between border-t border-gray-200 pt-1.5 dark:border-slate-700">
                          <span className="font-bold">Total</span>
                          <strong className={totalScore >= 70 ? 'text-green-600 dark:text-green-400' : 'text-red-500'}>{totalScore} pts</strong>
                        </li>
                      </ul>
                    ) : (
                      <p className="text-sm text-gray-400">Nenhuma pontuação registrada ainda. Abra a ficha completa para avaliar.</p>
                    )}
                  </div>
                  <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-slate-700 dark:bg-slate-900/50">
                    <h5 className="mb-2 text-sm font-bold text-gray-900 dark:text-white">Resumo</h5>
                    <ul className="space-y-1.5 text-sm text-gray-600 dark:text-gray-300">
                      <li className="flex justify-between gap-3"><span>Etapa atual</span><strong className="text-right text-gray-900 dark:text-white">{currentColumn?.title || getHiringStageLabel(currentStageKey)}</strong></li>
                      <li className="flex justify-between gap-3"><span>Responsável pela etapa</span><strong className="text-gray-900 dark:text-white">{ownerLabel}</strong></li>
                      <li className="flex justify-between gap-3"><span>Origem</span><strong className="text-gray-900 dark:text-white">{candidate.origin || 'Não informada'}</strong></li>
                      <li className="flex justify-between gap-3"><span>Entrevista</span><strong className="text-gray-900 dark:text-white">{candidate.interviewDate ? formatDateBR(candidate.interviewDate) : 'Não agendada'}</strong></li>
                    </ul>
                  </div>
                </div>
                {candidate.interviewScores?.notes && (
                  <div className="mt-4 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-slate-700 dark:bg-slate-900/50">
                    <h5 className="mb-1 text-sm font-bold text-gray-900 dark:text-white">Anotações da entrevista</h5>
                    <p className="whitespace-pre-wrap text-sm text-gray-600 dark:text-gray-300">{candidate.interviewScores.notes}</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="pt-4">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-base font-bold text-gray-900 dark:text-white">Acompanhamento do processo</h4>
                  <button
                    onClick={() => handleCopy(String(candidate.db_id || candidate.id), 'ID do processo copiado!')}
                    className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-xs font-bold text-red-600 transition hover:bg-red-100 dark:bg-red-900/20 dark:text-red-300"
                    title="Copiar ID interno do processo"
                  >
                    {shortId || '—'}
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Cartão de status: o que fazer agora e quem faz */}
                <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-slate-700 dark:bg-slate-900/40 sm:p-5">
                  <h5 className="mb-3 text-sm font-bold text-gray-900 dark:text-white">Status</h5>
                  <div className={`max-w-xl rounded-lg p-4 sm:p-5 ${toneClasses.card}`}>
                    <span className={`inline-block rounded-full px-2.5 py-1 text-[11px] font-bold ${toneClasses.badge}`}>
                      {hasWithdrawn ? 'Desistência registrada' : action.badgeLabel}
                    </span>
                    <p className={`mt-3 text-base font-bold sm:text-lg ${toneClasses.title}`}>
                      {hasWithdrawn
                        ? `Candidato desistiu em "${currentColumn?.title || getHiringStageLabel(currentStageKey)}"`
                        : action.title}
                    </p>
                    {!hasWithdrawn && (
                      <p className="mt-2 flex items-center gap-2 text-sm font-bold text-gray-900 dark:text-white">
                        {action.ownerRole === 'SECRETARIA' ? <ShieldCheck className="h-4 w-4 text-purple-600 dark:text-purple-300" /> : <UserRound className="h-4 w-4 text-blue-600 dark:text-blue-300" />}
                        Quem faz agora: {ownerLabel}
                      </p>
                    )}
                    <p className="mt-2 text-sm leading-snug text-gray-700 dark:text-gray-200">
                      {hasWithdrawn
                        ? (candidate.withdrawalReasonOption || candidate.withdrawalReason || 'A desistência foi registrada pelo responsável pelo processo.')
                        : action.description}
                    </p>
                    {!hasWithdrawn && action.alsoInvolved && (
                      <p className="mt-2 text-sm leading-snug text-gray-500 dark:text-gray-400">{action.alsoInvolved}</p>
                    )}
                    {!hasWithdrawn && action.requirement && (
                      <p className="mt-2 text-xs font-semibold text-gray-500 dark:text-gray-400">{action.requirement}</p>
                    )}

                    <div className="mt-4 space-y-2">
                      {!hasWithdrawn && primaryAdvanceColumn && (
                        <button
                          onClick={handlePrimaryAdvance}
                          disabled={isMoving || !!primaryAdvanceBlocked}
                          title={primaryAdvanceBlocked || `Avançar para ${primaryAdvanceColumn.title}`}
                          className="flex w-full items-center justify-center gap-2 rounded-full bg-red-500 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition enabled:hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {isMoving ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                          {action.advanceCtaLabel || `Avançar para ${primaryAdvanceColumn.title}`}
                        </button>
                      )}
                      {!hasWithdrawn && suggestedMessage && (
                        <button
                          onClick={() => handleCopy(suggestedMessage, 'Mensagem copiada!')}
                          className="flex w-full items-center justify-center gap-2 rounded-full border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50 dark:border-slate-600 dark:bg-slate-800 dark:text-gray-200 dark:hover:bg-slate-700"
                        >
                          <MessageSquare className="h-4 w-4" />
                          Copiar mensagem para o candidato
                        </button>
                      )}
                      <button
                        onClick={() => setShowDetails((prev) => !prev)}
                        className="flex w-full items-center justify-center gap-1 rounded-full border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50 dark:border-slate-600 dark:bg-slate-800 dark:text-gray-200 dark:hover:bg-slate-700"
                      >
                        {showDetails ? 'Ocultar detalhes' : 'Mostrar detalhes'}
                        <ChevronDown className={`h-4 w-4 transition-transform ${showDetails ? 'rotate-180' : ''}`} />
                      </button>
                      {canMarkPontual && !hasWithdrawn && (
                        <button
                          onClick={handleTogglePontual}
                          className={`flex w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold shadow-sm transition ${
                            pontual
                              ? 'border border-amber-300 bg-amber-100 text-amber-800 hover:bg-amber-200 dark:border-amber-700 dark:bg-amber-900/40 dark:text-amber-200 dark:hover:bg-amber-900/60'
                              : 'border border-dashed border-amber-300 bg-white text-amber-700 hover:bg-amber-50 dark:border-amber-700 dark:bg-slate-800 dark:text-amber-300 dark:hover:bg-slate-700'
                          }`}
                          title="Pontual aparece no popup fixo do gestor/secretaria até concluir esta pendência"
                        >
                          <Flag className="h-4 w-4" />
                          {pontual ? 'Remover marcação pontual' : 'Marcar como pontual'}
                        </button>
                      )}
                    </div>

                    {canMarkPontual && !hasWithdrawn && (
                      <div className="mt-4 rounded-lg border border-dashed border-amber-300 bg-white/70 p-3 dark:border-amber-700/60 dark:bg-slate-900/60">
                        <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                          Registrar pendência pontual manual
                        </p>
                        {candidate.customPendencyText && candidate.customPendencyStageKey === currentStageKey ? (
                          <div>
                            <p className="text-sm text-gray-700 dark:text-gray-200">{candidate.customPendencyText}</p>
                            <p className="mb-2 mt-0.5 text-xs text-gray-400">
                              Para: {candidate.customPendencyAudience === 'AMBOS' ? 'Gestor e Secretaria' : candidate.customPendencyAudience === 'SECRETARIA' ? 'Secretaria' : 'Gestor'}
                              {candidate.customPendencyBy ? ` • por ${candidate.customPendencyBy}` : ''}
                            </p>
                            <button
                              onClick={handleRemoveCustomPendency}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-bold text-red-600 transition hover:bg-red-50 dark:border-red-900/50 dark:bg-slate-800 dark:text-red-300 dark:hover:bg-slate-700"
                            >
                              Remover pendência registrada
                            </button>
                          </div>
                        ) : (
                          <div>
                            <textarea
                              value={customPendencyText}
                              onChange={(event) => setCustomPendencyText(event.target.value)}
                              rows={2}
                              placeholder="Ex.: Ligar para o candidato hoje e confirmar os documentos..."
                              className="w-full resize-y rounded-lg border border-gray-200 bg-white p-2.5 text-sm text-gray-700 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500 dark:border-slate-600 dark:bg-slate-800 dark:text-gray-200"
                            />
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              <label className="text-xs font-semibold text-gray-500 dark:text-gray-400" htmlFor="custom-pendency-audience">
                                Aparece no popup de:
                              </label>
                              <select
                                id="custom-pendency-audience"
                                value={customPendencyAudience}
                                onChange={(event) => setCustomPendencyAudience(event.target.value as 'GESTOR' | 'SECRETARIA' | 'AMBOS')}
                                className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs font-bold text-gray-700 dark:border-slate-600 dark:bg-slate-800 dark:text-gray-200"
                              >
                                <option value="AMBOS">Gestor e Secretaria</option>
                                <option value="GESTOR">Só Gestor</option>
                                <option value="SECRETARIA">Só Secretaria</option>
                              </select>
                              <button
                                onClick={handleRegisterCustomPendency}
                                disabled={!customPendencyText.trim()}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <Flag className="h-3.5 w-3.5" />
                                Registrar pendência
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {showDetails && (
                      <div className="mt-4 space-y-3 rounded-lg bg-white/70 p-3 text-sm text-gray-600 dark:bg-slate-900/60 dark:text-gray-300">
                        {currentColumn?.description && <p>{currentColumn.description}</p>}
                        {currentColumn && (
                          <div>
                            <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-gray-400">Mensagem sugerida para esta etapa (editável)</p>
                            <textarea
                              value={messageDraft}
                              onChange={(event) => setMessageDraft(event.target.value)}
                              rows={4}
                              placeholder="Escreva a mensagem enviada ao candidato nesta etapa..."
                              className="w-full resize-y rounded-lg border border-gray-200 bg-white p-2.5 text-sm text-gray-700 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 dark:border-slate-600 dark:bg-slate-800 dark:text-gray-200"
                            />
                            <button
                              onClick={() => {
                                updateHiringPipelineColumn(currentColumn.id, { suggestedMessage: messageDraft });
                                toast.success(`Mensagem de "${currentColumn.title}" salva!`);
                              }}
                              disabled={messageDraft === suggestedMessage}
                              className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <Save className="h-3.5 w-3.5" />
                              Salvar mensagem da etapa
                            </button>
                          </div>
                        )}
                        {!hasWithdrawn && action.requirement && <p className="font-semibold">{action.requirement}</p>}
                      </div>
                    )}
                  </div>
                </div>

                {/* Linha do tempo (histórico já concluído) */}
                <h5 className="mb-3 mt-6 text-sm font-bold text-gray-900 dark:text-white">Linha do tempo do processo</h5>
                {timeline.length === 0 ? (
                  <p className="text-sm text-gray-400">Nenhum evento registrado ainda.</p>
                ) : (
                  <ol className="relative ml-2 space-y-5">
                    {timeline.map((event, index) => {
                      const stageKey = TIMELINE_EVENT_STAGE_KEY[event.key];
                      const stageColumn = stageKey ? columns.find((column) => column.stageKey === stageKey) : undefined;
                      const isLast = index === timeline.length - 1;
                      return (
                        <li key={`${event.key}-${event.date}`} className="relative pl-8">
                          {!isLast && <span className="absolute bottom-[-20px] left-[9px] top-5 w-px bg-gray-200 dark:bg-slate-600" />}
                          <span
                            className={`absolute left-0 top-0.5 flex h-5 w-5 items-center justify-center rounded-full text-white ${
                              event.isNegative ? 'bg-red-500' : 'bg-green-500'
                            }`}
                          >
                            {event.isNegative ? <AlertTriangle className="h-3 w-3" /> : <CheckCircle2 className="h-3 w-3" />}
                          </span>
                          <p className="text-xs text-gray-400">{formatDateBR(event.date)}</p>
                          <p className={`text-sm font-bold ${event.isNegative ? 'text-red-600 dark:text-red-400' : 'text-gray-800 dark:text-gray-100'}`}>
                            {event.label}
                          </p>
                          {stageColumn?.description && (
                            <p className="mt-0.5 max-w-lg text-sm leading-snug text-gray-500 dark:text-gray-400">{stageColumn.description}</p>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
