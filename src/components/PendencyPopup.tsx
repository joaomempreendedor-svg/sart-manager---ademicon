import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AlertTriangle, ArrowRight, CheckCircle2, ChevronUp, Loader2, ShieldCheck, UserRound, X, XCircle } from 'lucide-react';

import { useApp } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';
import {
  buildCandidateStageUpdates,
  getCandidateStageAction,
  getCandidateStageKey,
  getHiringPendencyAction,
  getHiringStageBlockedReason,
  isCustomPendencyVisibleForRole,
  isPendencyPontual,
} from '@/lib/hiringPipeline';
import { Candidate, HiringPipelineStageKey, Notification } from '@/types';

const getCandidateIdFromNotification = (notification: Notification): string | null => {
  if (!notification.link) return null;
  try {
    const query = notification.link.split('?')[1] || '';
    return new URLSearchParams(query).get('processo');
  } catch {
    return null;
  }
};

const formatDateBR = (value?: string) => {
  if (!value) return '';
  const date = new Date(value);
  if (isNaN(date.getTime())) return '';
  return date.toLocaleDateString('pt-BR');
};

/**
 * Popup fixo de pendências do papel do usuário logado (Gestor ou Secretaria).
 *
 * Fica na tela enquanto houver pendência; o X minimiza para um selo
 * flutuante com a contagem (reabre sozinho se chegar pendência nova). O que cada
 * botão faz depende da etapa (definido com o gestor/secretaria):
 * - ação interna que conclui a etapa → "Já fiz" avança o candidato;
 * - etapa que aguarda fato do candidato → "Já fiz" só baixa a pendência
 *   (gravada no candidato até ele mudar de etapa);
 * - entrevista realizada → Aprovar / Reprovar direto no popup.
 * Na página do pipeline o popup some para não bloquear os cards — e volta
 * ao sair se ainda houver pendência.
 */
export const PendencyPopup: React.FC = () => {
  const { user } = useAuth();
  const { notifications, candidates, hiringPipelineColumns, updateCandidate } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [movingId, setMovingId] = useState<string | null>(null);
  const [isMinimized, setIsMinimized] = useState(false);
  const knownPendencyIdsRef = useRef<string[]>([]);

  const role = (user?.role || '').toUpperCase();
  const isManagerOrSecretary = role === 'GESTOR' || role === 'ADMIN' || role === 'SECRETARIA';
  const isOnHiringPipeline = location.pathname.endsWith('/hiring-pipeline');

  // Popup fixo só para pendências marcadas pelo gestor como pontuais.
  // As demais seguem apenas no card do pipeline e no sino.
  const pendencies = notifications
    .filter((notification) => notification.type === 'hiring_pending')
    .filter((notification) => {
      const candidateId = getCandidateIdFromNotification(notification);
      const candidate = candidateId ? candidates.find((item) => item.id === candidateId) : undefined;
      return candidate ? isPendencyPontual(candidate) : false;
    });

  // Pendências pontuais manuais registradas pelo gestor (texto livre),
  // visíveis para o papel escolhido no registro (gestor, secretaria ou ambos).
  const customPendencies = candidates.filter(
    (candidate) => !candidate.reprovadoDate && isCustomPendencyVisibleForRole(candidate, role),
  );

  const totalCount = pendencies.length + customPendencies.length;
  const allItemIds = [
    ...pendencies.map((notification) => notification.id),
    ...customPendencies.map((candidate) => `custom-${candidate.id}`),
  ];

  // Se chegar pendência nova enquanto minimizado, o card reabre sozinho.
  useEffect(() => {
    const hasNewPendency = allItemIds.some((id) => !knownPendencyIdsRef.current.includes(id));
    if (hasNewPendency) setIsMinimized(false);
    knownPendencyIdsRef.current = allItemIds;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allItemIds.join(',')]);

  if (!isManagerOrSecretary || isOnHiringPipeline || totalCount === 0) return null;

  // Minimizado: selo flutuante com a contagem, clicável para reabrir o card.
  if (isMinimized) {
    return (
      <button
        onClick={() => setIsMinimized(false)}
        className="fixed bottom-4 right-4 z-[70] inline-flex items-center gap-2 rounded-full bg-amber-500 px-4 py-2.5 text-sm font-bold text-white shadow-lg transition hover:bg-amber-600"
        title="Mostrar pendências"
      >
        <AlertTriangle className="h-4 w-4" />
        {totalCount} {totalCount === 1 ? 'pendência' : 'pendências'}
        <ChevronUp className="h-4 w-4" />
      </button>
    );
  }

  const roleLabel = role === 'SECRETARIA' ? 'Secretaria' : 'Gestor';

  const findNotificationCandidate = (notification: Notification): Candidate | undefined => {
    const candidateId = getCandidateIdFromNotification(notification);
    return candidateId ? candidates.find((item) => item.id === candidateId) : undefined;
  };

  const handleAdvance = async (notification: Notification, targetStageKey: HiringPipelineStageKey) => {
    const candidate = findNotificationCandidate(notification);
    if (!candidate) {
      toast.error('Candidato não encontrado. Atualize a página.');
      return;
    }

    const blockedReason = getHiringStageBlockedReason(candidate, targetStageKey);
    if (blockedReason) {
      toast.error(`🔒 ${blockedReason}`, { duration: 4000 });
      return;
    }

    const targetColumn = hiringPipelineColumns.find((column) => column.stageKey === targetStageKey);
    const movingKey = `${notification.id}:${targetStageKey}`;
    setMovingId(movingKey);
    try {
      await updateCandidate(candidate.id, buildCandidateStageUpdates(candidate, targetStageKey));
      toast.success(`"${candidate.name}" avançou para "${targetColumn?.title || targetStageKey}".`);
    } catch {
      toast.error('Erro ao avançar a etapa. Tente pelo pipeline.');
    } finally {
      setMovingId(null);
    }
  };

  const handleDismiss = async (notification: Notification) => {
    const candidate = findNotificationCandidate(notification);
    if (!candidate) {
      toast.error('Candidato não encontrado. Atualize a página.');
      return;
    }

    const currentStageKey = getCandidateStageKey(candidate);
    const now = new Date().toISOString();
    setMovingId(notification.id);
    try {
      await updateCandidate(candidate.id, {
        pendencyDismissedStageKey: currentStageKey,
        pendencyDismissedAt: now,
        pendencyDismissedBy: user?.name || roleLabel,
        lastUpdatedAt: now,
      });
      toast.success(`Pendência de "${candidate.name}" baixada nesta etapa.`);
    } catch {
      toast.error('Erro ao baixar a pendência. Tente pelo pipeline.');
    } finally {
      setMovingId(null);
    }
  };

  // "Já fiz" de pendência manual: conclui só a pendência registrada, sem mexer na etapa.
  const handleCompleteCustom = async (candidate: Candidate) => {
    const movingKey = `custom-${candidate.id}`;
    const now = new Date().toISOString();
    setMovingId(movingKey);
    try {
      await updateCandidate(candidate.id, {
        customPendencyText: undefined,
        customPendencyStageKey: undefined,
        customPendencyAudience: undefined,
        customPendencyBy: undefined,
        customPendencyAt: undefined,
        lastUpdatedAt: now,
      });
      toast.success(`Pendência de "${candidate.name}" concluída.`);
    } catch {
      toast.error('Erro ao concluir a pendência. Tente pelo pipeline.');
    } finally {
      setMovingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 p-3 sm:items-center sm:p-4" role="alertdialog" aria-label="Pendências aguardando sua ação">
      <div className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-slate-800">
        <div className="flex items-center gap-3 border-b border-amber-200 bg-amber-50 px-5 py-4 dark:border-amber-900/40 dark:bg-amber-900/20">
          <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-amber-500 text-white">
            <AlertTriangle className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h3 className="text-base font-black text-gray-900 dark:text-white">
              {totalCount} {totalCount === 1 ? 'pendência pontual para você' : 'pendências pontuais para você'}
            </h3>
            <p className="flex items-center gap-1.5 text-xs font-semibold text-gray-600 dark:text-gray-300">
              {role === 'SECRETARIA'
                ? <ShieldCheck className="h-3.5 w-3.5 text-purple-600 dark:text-purple-300" />
                : <UserRound className="h-3.5 w-3.5 text-blue-600 dark:text-blue-300" />}
              Marcadas pelo gestor como pontuais ({roleLabel}) — feche para minimizar ou conclua cada uma
            </p>
          </div>
          <button
            onClick={() => setIsMinimized(true)}
            className="ml-auto flex-shrink-0 rounded-full p-1.5 text-gray-500 transition hover:bg-amber-100 hover:text-gray-700 dark:text-gray-300 dark:hover:bg-amber-900/40"
            title="Fechar (minimizar para o canto da tela)"
            aria-label="Fechar pendências"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-4">
          {pendencies.map((notification) => {
            const candidate = findNotificationCandidate(notification);
            const currentStageKey = candidate ? getCandidateStageKey(candidate) : null;
            const currentColumn = currentStageKey
              ? hiringPipelineColumns.find((column) => column.stageKey === currentStageKey)
              : undefined;
            const action = currentStageKey
              ? getCandidateStageAction(currentStageKey, currentColumn?.ownerRole)
              : null;
            const pendencyAction = currentStageKey
              ? getHiringPendencyAction(currentStageKey, hiringPipelineColumns)
              : undefined;
            const advanceTarget = pendencyAction?.kind === 'advance' ? pendencyAction.targetStageKey : undefined;
            const advanceColumn = advanceTarget
              ? hiringPipelineColumns.find((column) => column.stageKey === advanceTarget)
              : undefined;

            return (
              <div
                key={notification.id}
                className="rounded-xl border border-gray-200 bg-gray-50 p-3.5 dark:border-slate-700 dark:bg-slate-900/50"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-bold leading-tight text-gray-900 dark:text-white">{notification.title}</p>
                  <span className="flex-shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
                    {formatDateBR(notification.date)}
                  </span>
                </div>
                <p className="mt-1 text-sm leading-snug text-gray-600 dark:text-gray-300">{notification.description}</p>
                {action?.requirement && (
                  <p className="mt-1 text-xs font-semibold text-gray-400 dark:text-gray-500">{action.requirement}</p>
                )}
                <div className="mt-3 flex gap-2">
                  {pendencyAction?.kind === 'approve-or-reject' ? (
                    <>
                      <button
                        onClick={() => handleAdvance(notification, 'aprovado-gestor')}
                        disabled={movingId !== null}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-green-600 px-3 py-2 text-sm font-bold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {movingId === `${notification.id}:aprovado-gestor`
                          ? <Loader2 className="h-4 w-4 animate-spin" />
                          : <CheckCircle2 className="h-4 w-4" />}
                        Aprovar
                      </button>
                      <button
                        onClick={() => handleAdvance(notification, 'reprovado-gestor')}
                        disabled={movingId !== null}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-red-600 px-3 py-2 text-sm font-bold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {movingId === `${notification.id}:reprovado-gestor`
                          ? <Loader2 className="h-4 w-4 animate-spin" />
                          : <XCircle className="h-4 w-4" />}
                        Reprovar
                      </button>
                    </>
                  ) : pendencyAction?.kind === 'dismiss' ? (
                    <button
                      onClick={() => handleDismiss(notification)}
                      disabled={movingId === notification.id}
                      title="Baixar a pendência nesta etapa (candidato continua aguardando o fato dele)"
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-green-600 px-3 py-2 text-sm font-bold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {movingId === notification.id
                        ? <Loader2 className="h-4 w-4 animate-spin" />
                        : <CheckCircle2 className="h-4 w-4" />}
                      Já fiz — baixar pendência
                    </button>
                  ) : (
                    <button
                      onClick={() => advanceTarget && handleAdvance(notification, advanceTarget)}
                      disabled={movingId !== null || !advanceColumn}
                      title={advanceColumn ? `Avançar para ${advanceColumn.title}` : 'Sem próxima etapa'}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-green-600 px-3 py-2 text-sm font-bold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {movingId?.startsWith(notification.id)
                        ? <Loader2 className="h-4 w-4 animate-spin" />
                        : <CheckCircle2 className="h-4 w-4" />}
                      {action?.advanceCtaLabel && pendencyAction?.kind === 'advance' && currentStageKey === 'aprovado-gestor'
                        ? action.advanceCtaLabel
                        : advanceColumn
                          ? `Já fiz — avançar p/ ${advanceColumn.title}`
                          : 'Já fiz'}
                    </button>
                  )}
                  {notification.link && (
                    <button
                      onClick={() => navigate(notification.link as string)}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-bold text-gray-700 transition hover:bg-gray-50 dark:border-slate-600 dark:bg-slate-700 dark:text-gray-200 dark:hover:bg-slate-600"
                      title="Abrir o processo do candidato no pipeline"
                    >
                      Ver
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {customPendencies.map((candidate) => {
            const movingKey = `custom-${candidate.id}`;
            const candidateColumn = hiringPipelineColumns.find(
              (column) => column.stageKey === getCandidateStageKey(candidate),
            );
            return (
              <div
                key={movingKey}
                className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 dark:border-amber-700/60 dark:bg-amber-900/20"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-bold leading-tight text-gray-900 dark:text-white">{candidate.name}</p>
                  <span className="flex-shrink-0 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                    Registrada pelo gestor
                  </span>
                </div>
                <p className="mt-1 text-sm leading-snug text-gray-700 dark:text-gray-200">{candidate.customPendencyText}</p>
                <p className="mt-1 text-xs font-semibold text-gray-400 dark:text-gray-500">
                  {candidateColumn?.title || ''}
                  {candidate.customPendencyBy ? ` • registrada por ${candidate.customPendencyBy}` : ''}
                  {candidate.customPendencyAt ? ` em ${formatDateBR(candidate.customPendencyAt)}` : ''}
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    onClick={() => handleCompleteCustom(candidate)}
                    disabled={movingId === movingKey}
                    title="Concluir esta pendência (não muda a etapa do candidato)"
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-green-600 px-3 py-2 text-sm font-bold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {movingId === movingKey
                      ? <Loader2 className="h-4 w-4 animate-spin" />
                      : <CheckCircle2 className="h-4 w-4" />}
                    Já fiz
                  </button>
                  <button
                    onClick={() => navigate(`${role === 'SECRETARIA' ? '/secretaria' : '/gestor'}/hiring-pipeline?processo=${encodeURIComponent(candidate.id)}`)}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-bold text-gray-700 transition hover:bg-gray-50 dark:border-slate-600 dark:bg-slate-700 dark:text-gray-200 dark:hover:bg-slate-600"
                    title="Abrir o processo do candidato no pipeline"
                  >
                    Ver
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="border-t border-gray-100 px-5 py-3 dark:border-slate-700">
          <p className="text-center text-xs text-gray-400">
            “Já fiz” avança a etapa quando a ação é sua; quando falta o candidato, só baixa a pendência. O aviso some quando tudo for concluído.
          </p>
        </div>
      </div>
    </div>
  );
};
