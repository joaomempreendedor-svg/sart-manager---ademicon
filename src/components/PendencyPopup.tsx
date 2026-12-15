import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AlertTriangle, ArrowRight, CheckCircle2, Loader2, ShieldCheck, UserRound } from 'lucide-react';

import { useApp } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';
import {
  buildCandidateStageUpdates,
  getCandidateStageAction,
  getCandidateStageKey,
  getHiringStageBlockedReason,
  getPrimaryAdvanceStageKey,
} from '@/lib/hiringPipeline';
import { Notification } from '@/types';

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
 * Fica na tela enquanto houver pendência da etapa atual dos candidatos, sem
 * botão de fechar: cada item tem "Já fiz", que avança o candidato para a
 * próxima etapa do fluxo (respeitando os pré-requisitos do pipeline), e o
 * atalho para abrir o processo. Na página do pipeline o popup some para não
 * bloquear o trabalho nos cards — e volta se ainda houver pendência ao sair.
 */
export const PendencyPopup: React.FC = () => {
  const { user } = useAuth();
  const { notifications, candidates, hiringPipelineColumns, updateCandidate } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [movingId, setMovingId] = useState<string | null>(null);

  const role = (user?.role || '').toUpperCase();
  const isManagerOrSecretary = role === 'GESTOR' || role === 'ADMIN' || role === 'SECRETARIA';
  const isOnHiringPipeline = location.pathname.endsWith('/hiring-pipeline');

  const pendencies = notifications.filter((notification) => notification.type === 'hiring_pending');

  if (!isManagerOrSecretary || isOnHiringPipeline || pendencies.length === 0) return null;

  const roleLabel = role === 'SECRETARIA' ? 'Secretaria' : 'Gestor';

  const handleAlreadyDone = async (notification: Notification) => {
    const candidateId = getCandidateIdFromNotification(notification);
    const candidate = candidateId ? candidates.find((item) => item.id === candidateId) : undefined;
    if (!candidate) {
      toast.error('Candidato não encontrado. Atualize a página.');
      return;
    }

    const currentStageKey = getCandidateStageKey(candidate);
    const nextStageKey = getPrimaryAdvanceStageKey(currentStageKey, hiringPipelineColumns);
    const nextColumn = nextStageKey
      ? hiringPipelineColumns.find((column) => column.stageKey === nextStageKey)
      : undefined;

    if (!nextStageKey || !nextColumn) {
      toast.success('Nada mais a avançar para este candidato.');
      return;
    }

    const blockedReason = getHiringStageBlockedReason(candidate, nextStageKey);
    if (blockedReason) {
      toast.error(`🔒 ${blockedReason}`, { duration: 4000 });
      return;
    }

    setMovingId(notification.id);
    try {
      await updateCandidate(candidate.id, buildCandidateStageUpdates(candidate, nextStageKey));
      toast.success(`"${candidate.name}" avançou para "${nextColumn.title}".`);
    } catch {
      toast.error('Erro ao avançar a etapa. Tente pelo pipeline.');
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
              {pendencies.length} {pendencies.length === 1 ? 'pendência para você' : 'pendências para você'}
            </h3>
            <p className="flex items-center gap-1.5 text-xs font-semibold text-gray-600 dark:text-gray-300">
              {role === 'SECRETARIA'
                ? <ShieldCheck className="h-3.5 w-3.5 text-purple-600 dark:text-purple-300" />
                : <UserRound className="h-3.5 w-3.5 text-blue-600 dark:text-blue-300" />}
              Ações de {roleLabel} aguardando — este aviso fica até você concluir cada uma
            </p>
          </div>
        </div>

        <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-4">
          {pendencies.map((notification) => {
            const candidateId = getCandidateIdFromNotification(notification);
            const candidate = candidateId ? candidates.find((item) => item.id === candidateId) : undefined;
            const currentStageKey = candidate ? getCandidateStageKey(candidate) : null;
            const currentColumn = currentStageKey
              ? hiringPipelineColumns.find((column) => column.stageKey === currentStageKey)
              : undefined;
            const action = currentStageKey
              ? getCandidateStageAction(currentStageKey, currentColumn?.ownerRole)
              : null;
            const nextStageKey = currentStageKey
              ? getPrimaryAdvanceStageKey(currentStageKey, hiringPipelineColumns)
              : undefined;
            const nextColumn = nextStageKey
              ? hiringPipelineColumns.find((column) => column.stageKey === nextStageKey)
              : undefined;
            const isMoving = movingId === notification.id;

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
                  <button
                    onClick={() => handleAlreadyDone(notification)}
                    disabled={isMoving || !nextColumn}
                    title={nextColumn ? `Avançar para ${nextColumn.title}` : 'Sem próxima etapa'}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-green-600 px-3 py-2 text-sm font-bold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isMoving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                    Já fiz{nextColumn ? ` — avançar p/ ${nextColumn.title}` : ''}
                  </button>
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
        </div>

        <div className="border-t border-gray-100 px-5 py-3 dark:border-slate-700">
          <p className="text-center text-xs text-gray-400">
            Conclua cada pendência com “Já fiz” ou abra o processo em “Ver”. O aviso some quando tudo for concluído.
          </p>
        </div>
      </div>
    </div>
  );
};
