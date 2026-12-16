import { Candidate, CandidateStatus, HiringPipelineColumn, HiringPipelineStageKey, Notification } from '@/types';

export const DEFAULT_HIRING_PIPELINE_STAGE_KEY: HiringPipelineStageKey = 'candidatos';

export const DEFAULT_HIRING_PIPELINE_COLUMNS: HiringPipelineColumn[] = [
  { id: 'candidatos', stageKey: 'candidatos', title: 'Candidatos', color: 'gray', ownerRole: 'SECRETARIA',
    description: 'Entrada inicial dos candidatos no processo.',
    suggestedMessage: 'Olá! Vi seu currículo/perfil e gostaria de conversar sobre uma oportunidade na nossa equipe comercial. Você teria disponibilidade para um breve bate-papo?' },
  { id: 'contatados', stageKey: 'contatados', title: 'Contatados', color: 'blue', ownerRole: 'SECRETARIA',
    description: 'Candidato recebeu o primeiro contato e aguardamos retorno.',
    suggestedMessage: 'Oi! Passando para saber se você recebeu minha mensagem anterior sobre a oportunidade na nossa equipe. Posso te passar mais detalhes?' },
  { id: 'respondeu', stageKey: 'respondeu', title: 'Respondeu', color: 'green', ownerRole: 'SECRETARIA',
    description: 'Candidato respondeu e demonstrou interesse, seguir para agendamento de entrevista.',
    suggestedMessage: 'Que ótimo que você tem interesse! Vamos agendar uma entrevista? Me diga quais dias e horários funcionam melhor para você.' },
  { id: 'entrevista-agendada', stageKey: 'entrevista-agendada', title: 'Entrevista Agendada', color: 'blue', ownerRole: 'SECRETARIA',
    description: 'Entrevista marcada com data e horário definidos. Confirmar presença com o candidato.',
    suggestedMessage: 'Sua entrevista está confirmada! Vou te enviar os detalhes de data, horário e local (ou link, se for online). Qualquer imprevisto, me avise com antecedência.' },
  { id: 'compareceu-entrevista', stageKey: 'compareceu-entrevista', title: 'Compareceu na Entrevista', color: 'purple', ownerRole: 'GESTOR',
    description: 'Candidato compareceu à entrevista. Gestor deve avaliar e decidir aprovação.',
    suggestedMessage: 'Foi um prazer te conhecer na entrevista! Em breve retornamos com o resultado da avaliação.' },
  { id: 'faltou-entrevista', stageKey: 'faltou-entrevista', title: 'Faltou na Entrevista', color: 'red', ownerRole: 'SECRETARIA',
    description: 'Candidato não compareceu. Tentar reagendar ou encerrar o contato.',
    suggestedMessage: 'Notei que você não pôde comparecer à entrevista. Gostaria de reagendar para outro dia/horário?' },
  { id: 'aprovado-gestor', stageKey: 'aprovado-gestor', title: 'Aprovado pelo Gestor', color: 'green', ownerRole: 'SECRETARIA',
    description: 'Gestor já aprovou o candidato. A secretaria inicia a validação D+1 e a coleta da documentação.',
    suggestedMessage: 'Parabéns! Você foi aprovado(a) na entrevista. Agora vamos seguir com os próximos passos da documentação.' },
  { id: 'reprovado-gestor', stageKey: 'reprovado-gestor', title: 'Reprovado pelo Gestor', color: 'red', ownerRole: 'GESTOR',
    description: 'Gestor reprovou o candidato nesta etapa do processo.',
    suggestedMessage: 'Agradecemos sua participação no processo. Neste momento optamos por seguir com outro perfil, mas ficaremos com seu contato para futuras oportunidades.' },
  { id: 'aprovacao-d1', stageKey: 'aprovacao-d1', title: 'Aprovação D+1', color: 'yellow', ownerRole: 'SECRETARIA',
    description: 'Candidato em validação de D+1 antes de avançar para documentação.',
    suggestedMessage: 'Estamos finalizando a validação do seu processo. Em breve te passamos os próximos passos!' },
  { id: 'documentacao-enviada', stageKey: 'documentacao-enviada', title: 'Enviou a Documentação', color: 'green', ownerRole: 'SECRETARIA',
    description: 'Documentação recebida pelo time. Seguir para cadastro da prévia.',
    suggestedMessage: 'Recebemos sua documentação, muito obrigado! Vamos seguir com o cadastro da sua prévia.' },
  { id: 'documentacao-nao-enviada', stageKey: 'documentacao-nao-enviada', title: 'Não Enviou a Documentação', color: 'orange', ownerRole: 'SECRETARIA',
    description: 'Documentação pendente. Cobrar o envio com o candidato.',
    suggestedMessage: 'Notamos que ainda está pendente o envio da sua documentação. Pode nos enviar o quanto antes para seguirmos com seu processo?' },
  { id: 'previa-cadastrada', stageKey: 'previa-cadastrada', title: 'Prévia Cadastrada', color: 'yellow', ownerRole: 'SECRETARIA',
    description: 'Prévia cadastrada no sistema. Aguardar liberação do onboarding.',
    suggestedMessage: 'Sua prévia já foi cadastrada em nosso sistema! Em breve liberamos o acesso ao onboarding.' },
  { id: 'previa-retificada', stageKey: 'previa-retificada', title: 'Prévia Retificada', color: 'orange', ownerRole: 'SECRETARIA',
    description: 'Houve um problema na prévia cadastrada e ela precisa ser corrigida/recadastrada.',
    suggestedMessage: 'Identificamos um ajuste necessário na sua prévia. Estamos corrigindo e te atualizamos em breve.' },
  { id: 'onboarding-liberado', stageKey: 'onboarding-liberado', title: 'Onboarding Liberado', color: 'blue', ownerRole: 'SECRETARIA',
    description: 'Onboarding liberado para o candidato iniciar a trilha de integração.',
    suggestedMessage: 'Seu onboarding já está liberado! Você pode começar a trilha de integração pelo nosso sistema.' },
  { id: 'onboarding-finalizado', stageKey: 'onboarding-finalizado', title: 'Onboarding Finalizado', color: 'green', ownerRole: 'SECRETARIA',
    description: 'Onboarding concluído com sucesso. Seguir para agendamento da integração presencial.',
    suggestedMessage: 'Parabéns por concluir o onboarding! Agora vamos agendar sua integração presencial.' },
  { id: 'onboarding-nao-finalizado', stageKey: 'onboarding-nao-finalizado', title: 'Onboarding Não Finalizado', color: 'orange', ownerRole: 'SECRETARIA',
    description: 'Onboarding ainda não foi concluído. Fazer follow-up com o candidato.',
    suggestedMessage: 'Notamos que seu onboarding ainda não foi concluído. Precisa de alguma ajuda para finalizar?' },
  { id: 'integracao-agendada', stageKey: 'integracao-agendada', title: 'Integração Agendada', color: 'blue', ownerRole: 'SECRETARIA',
    description: 'Integração presencial agendada. Confirmar presença com o candidato.',
    suggestedMessage: 'Sua integração presencial está agendada! Vou te confirmar a data, horário e endereço.' },
  { id: 'integracao-nao-compareceu', stageKey: 'integracao-nao-compareceu', title: 'Não Compareceu à Integração', color: 'red', ownerRole: 'SECRETARIA',
    description: 'Candidato não compareceu à integração presencial.',
    suggestedMessage: 'Notei que você não pôde comparecer à integração. Vamos reagendar para outra data?' },
  { id: 'integracao-compareceu', stageKey: 'integracao-compareceu', title: 'Compareceu à Integração', color: 'purple', ownerRole: 'SECRETARIA',
    description: 'Candidato compareceu à integração presencial.',
    suggestedMessage: 'Foi ótimo te receber na integração! Seguimos agora para a finalização do processo.' },
  { id: 'integracao-finalizada', stageKey: 'integracao-finalizada', title: 'Integração Finalizada', color: 'green', ownerRole: 'SECRETARIA',
    description: 'Integração presencial concluída. Seguir para assinatura do contrato.',
    suggestedMessage: 'Sua integração foi concluída com sucesso! Agora vamos para a etapa de assinatura do contrato.' },
  { id: 'assinatura-contrato', stageKey: 'assinatura-contrato', title: 'Assinatura do Contrato', color: 'blue', ownerRole: 'GESTOR',
    description: 'Contrato enviado para assinatura do candidato.',
    suggestedMessage: 'Seu contrato já está disponível para assinatura. Pode revisar e assinar pelo link que vou te enviar.' },
  { id: 'contrato-assinado', stageKey: 'contrato-assinado', title: 'Contrato Assinado', color: 'green', ownerRole: 'GESTOR',
    description: 'Contrato assinado pelo candidato. Processo de contratação concluído.',
    suggestedMessage: 'Recebemos seu contrato assinado! Seja muito bem-vindo(a) à equipe.' },
  { id: 'contrato-nao-assinado', stageKey: 'contrato-nao-assinado', title: 'Contrato Não Assinado', color: 'red', ownerRole: 'GESTOR',
    description: 'Contrato ainda não foi assinado pelo candidato.',
    suggestedMessage: 'Notamos que o contrato ainda não foi assinado. Posso te ajudar com alguma dúvida sobre ele?' },
  { id: 'termo-nao-assinado', stageKey: 'termo-nao-assinado', title: 'Termo Não Assinado', color: 'orange', ownerRole: 'SECRETARIA',
    description: 'Termo de confidencialidade ainda não assinado. Secretaria deve cobrar a assinatura (WhatSign) e o gestor deve orientar o candidato.',
    suggestedMessage: 'Olá! Notei que o termo de confidencialidade ainda está pendente de assinatura. Pode assiná-lo pelo link que te enviei? Assim que estiver assinado, liberamos seu acesso ao AVA.' },
  { id: 'termo-assinado', stageKey: 'termo-assinado', title: 'Termo Assinado', color: 'green', ownerRole: 'SECRETARIA',
    description: 'Termo de confidencialidade assinado. Secretaria deve confirmar a assinatura e liberar o acesso ao AVA.',
    suggestedMessage: 'Recebemos seu termo de confidencialidade assinado! Agora vou liberar seu acesso ao AVA para você iniciar os cursos.' },
  { id: 'acesso-ava', stageKey: 'acesso-ava', title: 'Acesso ao AVA', color: 'blue', ownerRole: 'SECRETARIA',
    description: 'Acesso ao AVA liberado/enviado ao candidato. Confirmar que ele conseguiu acessar antes de seguir para Candidato em Prévia.',
    suggestedMessage: 'Seu acesso ao AVA já foi liberado! Verifique seu e-mail/WhatsApp com o login e me confirme quando conseguir acessar para iniciarmos os cursos.' },
  { id: 'candidato-em-previa', stageKey: 'candidato-em-previa', title: 'Candidato em Prévia', color: 'yellow', ownerRole: 'SECRETARIA',
    description: 'Candidato na etapa final de acompanhamento de prévia.',
    suggestedMessage: 'Você está na etapa final do processo! Em breve finalizamos sua autorização.' },
  { id: 'autorizado', stageKey: 'autorizado', title: 'Autorizado', color: 'green', ownerRole: 'GESTOR',
    description: 'Candidato autorizado e ativo na equipe comercial.',
    suggestedMessage: 'Você está autorizado(a) e oficialmente ativo na equipe! Qualquer dúvida, estou à disposição.' },
];

const HIRING_STAGE_KEY_SET = new Set<HiringPipelineStageKey>(
  DEFAULT_HIRING_PIPELINE_COLUMNS.map((column) => column.stageKey),
);

export const getHiringStageLabel = (stageKey: HiringPipelineStageKey) => {
  return DEFAULT_HIRING_PIPELINE_COLUMNS.find((column) => column.stageKey === stageKey)?.title || 'Etapa';
};

export const isValidHiringPipelineStageKey = (value: unknown): value is HiringPipelineStageKey => {
  return typeof value === 'string' && HIRING_STAGE_KEY_SET.has(value as HiringPipelineStageKey);
};

export const getCandidateStageKey = (candidate: Candidate): HiringPipelineStageKey => {
  if (isValidHiringPipelineStageKey(candidate.pipelineStageKey)) {
    return candidate.pipelineStageKey;
  }

  // Fallback legado
  if (candidate.status === 'Faltou') return 'faltou-entrevista';
  if (candidate.status === 'Desqualificado' || candidate.status === 'Reprovado') return 'reprovado-gestor';
  if (candidate.status === 'Autorizado' || candidate.authorizedDate) return 'autorizado';
  if (candidate.avaAccessDate) return 'acesso-ava';
  if (candidate.confidentialitySignedDate) return 'termo-assinado';
  if (candidate.confidentialityNotSignedDate) return 'termo-nao-assinado';
  if (candidate.contractSignedDate) return 'contrato-assinado';
  if (candidate.contractNotSignedDate) return 'contrato-nao-assinado';
  if (candidate.contractSignatureDate) return 'assinatura-contrato';
  if (candidate.integrationFinishedDate) return 'integracao-finalizada';
  if (candidate.integrationAttendedDate) return 'integracao-compareceu';
  if (candidate.integrationNoShowDate) return 'integracao-nao-compareceu';
  if (candidate.integrationScheduledDate || candidate.integrationPresencialDate) return 'integracao-agendada';
  if (candidate.onboardingFinishedDate) return 'onboarding-finalizado';
  if (candidate.onboardingNotFinishedDate) return 'onboarding-nao-finalizado';
  if (candidate.onboardingReleasedDate || candidate.onboardingOnlineDate) return 'onboarding-liberado';
  if (candidate.previewRectifiedDate) return 'previa-retificada';
  if (candidate.previewRegisteredDate) return 'previa-cadastrada';
  if (candidate.documentationNotSentDate) return 'documentacao-nao-enviada';
  if (candidate.documentationSentDate) return 'documentacao-enviada';
  if (candidate.d1ApprovalDate) return 'aprovacao-d1';
  if (candidate.managerApprovedDate) return 'aprovado-gestor';
  if (candidate.interviewNoShowDate || candidate.faltouDate) return 'faltou-entrevista';
  if (candidate.interviewAttendedDate || candidate.interviewConductedDate || candidate.interviewConducted) return 'compareceu-entrevista';
  if (candidate.interviewScheduledDate || candidate.status === 'Entrevista') return 'entrevista-agendada';
  if (candidate.respondedDate) return 'respondeu';
  if (candidate.contactedDate || candidate.screeningStatus === 'Contacted' || candidate.screeningStatus === 'No Response') return 'contatados';

  return DEFAULT_HIRING_PIPELINE_STAGE_KEY;
};

export const normalizeHiringPipelineColumns = (columns?: HiringPipelineColumn[]) => {
  if (!Array.isArray(columns) || columns.length === 0) {
    return DEFAULT_HIRING_PIPELINE_COLUMNS;
  }

  const validColumns = columns.filter((column): column is HiringPipelineColumn => isValidHiringPipelineStageKey(column?.stageKey));

  if (validColumns.length === 0) {
    return DEFAULT_HIRING_PIPELINE_COLUMNS;
  }

  const defaultsByKey = new Map(DEFAULT_HIRING_PIPELINE_COLUMNS.map((column) => [column.stageKey, column]));
  const normalized: HiringPipelineColumn[] = [];
  const usedKeys = new Set<HiringPipelineStageKey>();

  validColumns.forEach((column) => {
    const fallback = defaultsByKey.get(column.stageKey);
    if (!fallback || usedKeys.has(column.stageKey)) return;
    usedKeys.add(column.stageKey);
    normalized.push({
      ...fallback,
      id: column.id || fallback.id,
      title: column.title || fallback.title,
      color: column.color || fallback.color,
      ownerRole: column.ownerRole || fallback.ownerRole,
      description: column.description !== undefined ? column.description : fallback.description,
      suggestedMessage: column.suggestedMessage !== undefined ? column.suggestedMessage : fallback.suggestedMessage,
    });
  });

  DEFAULT_HIRING_PIPELINE_COLUMNS.forEach((column) => {
    if (usedKeys.has(column.stageKey)) return;
    // Insere a etapa que faltava na configuração salva na posição correta do
    // fluxo (antes da próxima etapa padrão já existente), e não no final.
    // É isso que coloca as etapas novas antes de "Candidato em Prévia" mesmo
    // para pipelines já salvos no banco sem essas etapas.
    const defaultIndex = DEFAULT_HIRING_PIPELINE_COLUMNS.findIndex((item) => item.stageKey === column.stageKey);
    let insertAt = normalized.length;
    for (let i = defaultIndex + 1; i < DEFAULT_HIRING_PIPELINE_COLUMNS.length; i += 1) {
      const successorIndex = normalized.findIndex((item) => item.stageKey === DEFAULT_HIRING_PIPELINE_COLUMNS[i].stageKey);
      if (successorIndex >= 0) {
        insertAt = successorIndex;
        break;
      }
    }
    normalized.splice(insertAt, 0, column);
    usedKeys.add(column.stageKey);
  });

  return normalized;
};

export const getLegacyStatusForStage = (stageKey: HiringPipelineStageKey): CandidateStatus => {
  switch (stageKey) {
    case 'candidatos':
    case 'contatados':
    case 'respondeu':
      return 'Triagem';
    case 'entrevista-agendada':
    case 'compareceu-entrevista':
      return 'Entrevista';
    case 'faltou-entrevista':
      return 'Faltou';
    case 'aprovado-gestor':
    case 'aprovacao-d1':
    case 'documentacao-enviada':
    case 'documentacao-nao-enviada':
    case 'previa-cadastrada':
    case 'previa-retificada':
    case 'termo-nao-assinado':
    case 'termo-assinado':
    case 'acesso-ava':
    case 'candidato-em-previa':
      return 'Aguardando Prévia';
    case 'onboarding-liberado':
    case 'onboarding-finalizado':
    case 'onboarding-nao-finalizado':
      return 'Onboarding Online';
    case 'integracao-agendada':
    case 'integracao-nao-compareceu':
    case 'integracao-compareceu':
    case 'integracao-finalizada':
      return 'Integração Presencial';
    case 'assinatura-contrato':
    case 'contrato-assinado':
    case 'contrato-nao-assinado':
      return 'Integração Presencial';
    case 'autorizado':
      return 'Autorizado';
    case 'reprovado-gestor':
      return 'Desqualificado';
    default:
      return 'Triagem';
  }
};

export const buildCandidateStageUpdates = (
  candidate: Candidate,
  stageKey: HiringPipelineStageKey,
  reason?: string,
): Partial<Candidate> => {
  const now = new Date().toISOString();
  const status = getLegacyStatusForStage(stageKey);

  const updates: Partial<Candidate> = {
    pipelineStageKey: stageKey,
    status,
    lastUpdatedAt: now,
    // Mudar de etapa limpa a baixa de pendência anterior: a pendência da
    // nova etapa nasce ativa novamente.
    pendencyDismissedStageKey: undefined,
    pendencyDismissedAt: undefined,
    pendencyDismissedBy: undefined,
    // Idem para a marcação pontual: vale só para aquela pendência/etapa.
    pendencyPontualStageKey: undefined,
    pendencyPontualAt: undefined,
    pendencyPontualBy: undefined,
    // E para a pendência pontual manual registrada na etapa anterior.
    customPendencyText: undefined,
    customPendencyStageKey: undefined,
    customPendencyAudience: undefined,
    customPendencyBy: undefined,
    customPendencyAt: undefined,
  };

  switch (stageKey) {
    case 'candidatos':
      updates.screeningStatus = 'Pending Contact';
      updates.interviewConducted = false;
      break;
    case 'contatados':
      updates.screeningStatus = 'Contacted';
      updates.contactedDate = candidate.contactedDate || now;
      break;
    case 'respondeu':
      updates.screeningStatus = 'Contacted';
      updates.contactedDate = candidate.contactedDate || now;
      updates.respondedDate = candidate.respondedDate || now;
      break;
    case 'entrevista-agendada':
      updates.interviewConducted = false;
      updates.interviewScheduledDate = candidate.interviewScheduledDate || now;
      break;
    case 'compareceu-entrevista':
      updates.interviewConducted = true;
      updates.interviewScheduledDate = candidate.interviewScheduledDate || now;
      updates.interviewConductedDate = candidate.interviewConductedDate || now;
      updates.interviewAttendedDate = candidate.interviewAttendedDate || now;
      break;
    case 'faltou-entrevista':
      updates.interviewConducted = false;
      updates.interviewNoShowDate = candidate.interviewNoShowDate || now;
      updates.faltouDate = candidate.faltouDate || now;
      break;
    case 'aprovado-gestor':
      updates.managerApprovedDate = candidate.managerApprovedDate || now;
      break;
    case 'reprovado-gestor':
      updates.managerRejectedDate = candidate.managerRejectedDate || now;
      updates.disqualifiedDate = candidate.disqualifiedDate || now;
      updates.withdrawalReason = reason || candidate.withdrawalReason;
      break;
    case 'aprovacao-d1':
      updates.d1ApprovalDate = candidate.d1ApprovalDate || now;
      break;
    case 'documentacao-enviada':
      updates.documentationSentDate = candidate.documentationSentDate || now;
      break;
    case 'documentacao-nao-enviada':
      updates.documentationNotSentDate = candidate.documentationNotSentDate || now;
      break;
    case 'previa-cadastrada':
      updates.previewRegisteredDate = candidate.previewRegisteredDate || now;
      break;
    case 'previa-retificada':
      updates.previewRectifiedDate = candidate.previewRectifiedDate || now;
      break;
    case 'onboarding-liberado':
      updates.onboardingReleasedDate = candidate.onboardingReleasedDate || now;
      updates.onboardingOnlineDate = candidate.onboardingOnlineDate || now;
      break;
    case 'onboarding-finalizado':
      updates.onboardingReleasedDate = candidate.onboardingReleasedDate || now;
      updates.onboardingFinishedDate = candidate.onboardingFinishedDate || now;
      updates.onboardingOnlineDate = candidate.onboardingOnlineDate || now;
      break;
    case 'onboarding-nao-finalizado':
      updates.onboardingReleasedDate = candidate.onboardingReleasedDate || now;
      updates.onboardingNotFinishedDate = candidate.onboardingNotFinishedDate || now;
      updates.onboardingOnlineDate = candidate.onboardingOnlineDate || now;
      break;
    case 'integracao-agendada':
      updates.integrationScheduledDate = candidate.integrationScheduledDate || now;
      updates.integrationPresencialDate = candidate.integrationPresencialDate || now;
      break;
    case 'integracao-nao-compareceu':
      updates.integrationNoShowDate = candidate.integrationNoShowDate || now;
      updates.integrationPresencialDate = candidate.integrationPresencialDate || now;
      break;
    case 'integracao-compareceu':
      updates.integrationAttendedDate = candidate.integrationAttendedDate || now;
      updates.integrationPresencialDate = candidate.integrationPresencialDate || now;
      break;
    case 'integracao-finalizada':
      updates.integrationFinishedDate = candidate.integrationFinishedDate || now;
      updates.integrationPresencialDate = candidate.integrationPresencialDate || now;
      break;
    case 'assinatura-contrato':
      updates.contractSignatureDate = candidate.contractSignatureDate || now;
      break;
    case 'contrato-assinado':
      updates.contractSignatureDate = candidate.contractSignatureDate || now;
      updates.contractSignedDate = candidate.contractSignedDate || now;
      break;
    case 'contrato-nao-assinado':
      updates.contractSignatureDate = candidate.contractSignatureDate || now;
      updates.contractNotSignedDate = candidate.contractNotSignedDate || now;
      break;
    case 'termo-nao-assinado':
      updates.confidentialityNotSignedDate = candidate.confidentialityNotSignedDate || now;
      break;
    case 'termo-assinado':
      updates.confidentialitySignedDate = candidate.confidentialitySignedDate || now;
      break;
    case 'acesso-ava':
      updates.avaAccessDate = candidate.avaAccessDate || now;
      break;
    case 'candidato-em-previa':
      updates.awaitingPreviewDate = candidate.awaitingPreviewDate || now;
      break;
    case 'autorizado':
      updates.authorizedDate = candidate.authorizedDate || now;
      break;
  }

  return updates;
};

export interface CandidateTimelineEvent {
  key: string;
  label: string;
  date?: string;
  isNegative?: boolean;
}

/**
 * Monta a lista cronológica de eventos de um candidato (somente os que têm data preenchida),
 * ordenada da mais antiga para a mais recente.
 */
export const buildCandidateTimeline = (candidate: Candidate): CandidateTimelineEvent[] => {
  const rawEvents: CandidateTimelineEvent[] = [
    { key: 'created', label: 'Cadastro do candidato', date: candidate.createdAt },
    { key: 'contacted', label: 'Contatado', date: candidate.contactedDate },
    { key: 'responded', label: 'Respondeu', date: candidate.respondedDate },
    { key: 'interviewScheduled', label: 'Entrevista agendada', date: candidate.interviewScheduledDate },
    { key: 'interviewAttended', label: 'Compareceu à entrevista', date: candidate.interviewAttendedDate || candidate.interviewConductedDate },
    { key: 'interviewNoShow', label: 'Faltou à entrevista', date: candidate.interviewNoShowDate || candidate.faltouDate, isNegative: true },
    { key: 'managerApproved', label: 'Aprovado pelo gestor', date: candidate.managerApprovedDate },
    { key: 'managerRejected', label: 'Reprovado pelo gestor', date: candidate.managerRejectedDate, isNegative: true },
    { key: 'd1Approval', label: 'Aprovação D+1', date: candidate.d1ApprovalDate },
    { key: 'docSent', label: 'Documentação enviada', date: candidate.documentationSentDate },
    { key: 'docNotSent', label: 'Documentação não enviada', date: candidate.documentationNotSentDate, isNegative: true },
    { key: 'previewRegistered', label: 'Prévia cadastrada', date: candidate.previewRegisteredDate },
    { key: 'previewRectified', label: 'Prévia retificada', date: candidate.previewRectifiedDate, isNegative: true },
    { key: 'onboardingReleased', label: 'Onboarding liberado', date: candidate.onboardingReleasedDate || candidate.onboardingOnlineDate },
    { key: 'onboardingFinished', label: 'Onboarding finalizado', date: candidate.onboardingFinishedDate },
    { key: 'onboardingNotFinished', label: 'Onboarding não finalizado', date: candidate.onboardingNotFinishedDate, isNegative: true },
    { key: 'integrationScheduled', label: 'Integração agendada', date: candidate.integrationScheduledDate || candidate.integrationPresencialDate },
    { key: 'integrationAttended', label: 'Compareceu à integração', date: candidate.integrationAttendedDate },
    { key: 'integrationNoShow', label: 'Não compareceu à integração', date: candidate.integrationNoShowDate, isNegative: true },
    { key: 'integrationFinished', label: 'Integração finalizada', date: candidate.integrationFinishedDate },
    { key: 'contractSignature', label: 'Contrato enviado para assinatura', date: candidate.contractSignatureDate },
    { key: 'contractSigned', label: 'Contrato assinado', date: candidate.contractSignedDate },
    { key: 'contractNotSigned', label: 'Contrato não assinado', date: candidate.contractNotSignedDate, isNegative: true },
    { key: 'confidentialityNotSigned', label: 'Termo de confidencialidade não assinado', date: candidate.confidentialityNotSignedDate, isNegative: true },
    { key: 'confidentialitySigned', label: 'Termo de confidencialidade assinado', date: candidate.confidentialitySignedDate },
    { key: 'avaAccess', label: 'Acesso ao AVA liberado', date: candidate.avaAccessDate },
    { key: 'awaitingPreview', label: 'Em prévia', date: candidate.awaitingPreviewDate },
    { key: 'authorized', label: 'Autorizado', date: candidate.authorizedDate },
    { key: 'reprovado', label: 'Desistência registrada', date: candidate.reprovadoDate, isNegative: true },
    { key: 'rescheduled', label: `Entrevista reagendada${(candidate.rescheduledCount || 0) > 1 ? ` (${candidate.rescheduledCount}x)` : ''}`, date: (candidate.rescheduledCount || 0) > 0 ? candidate.lastUpdatedAt : undefined },
  ];

  return rawEvents
    .filter((event) => !!event.date)
    .sort((a, b) => new Date(a.date as string).getTime() - new Date(b.date as string).getTime());
};

/**
 * O que precisa ser feito AGORA em cada etapa do processo, e por quem.
 * É o texto exibido no cartão de status do processo (estilo "Pendência
 * sinalizada" da foto) e na dica do card do pipeline: quem é o responsável
 * (Secretaria ou Gestor), qual é a ação e o que precisa acontecer para o
 * candidato avançar para a próxima etapa.
 */
export type CandidateStageActionTone = 'pending' | 'attention' | 'done';

export interface CandidateStageAction {
  stageKey: HiringPipelineStageKey;
  ownerRole: 'GESTOR' | 'SECRETARIA';
  title: string;
  description: string;
  /** Quem mais participa desta etapa, quando houver os dois lados. */
  alsoInvolved?: string;
  /** O que precisa acontecer para avançar. */
  requirement?: string;
  /** Rótulo do botão principal de avanço (padrão: "Avançar para {próxima etapa}"). */
  advanceCtaLabel?: string;
  tone: CandidateStageActionTone;
  badgeLabel: string;
}

const STAGE_ACTIONS: Record<HiringPipelineStageKey, Omit<CandidateStageAction, 'stageKey'>> = {
  candidatos: {
    ownerRole: 'SECRETARIA', tone: 'pending', badgeLabel: 'Ação necessária',
    title: 'Fazer o primeiro contato',
    description: 'Enviar a mensagem de abordagem para o candidato e registrar o contato. Se ele não responder, fazer uma nova tentativa antes de seguir.',
    requirement: 'Só avança quando o candidato for contatado.',
  },
  contatados: {
    ownerRole: 'SECRETARIA', tone: 'pending', badgeLabel: 'Aguardando retorno',
    title: 'Aguardar e cobrar o retorno do candidato',
    description: 'O candidato já recebeu o primeiro contato. Fazer follow-up até ele responder demonstrando interesse.',
    requirement: 'Só avança quando o candidato responder.',
  },
  respondeu: {
    ownerRole: 'SECRETARIA', tone: 'pending', badgeLabel: 'Ação necessária',
    title: 'Agendar a entrevista',
    description: 'Propor dias e horários, confirmar a data com o candidato e avisá-lo dos detalhes (local ou link).',
    requirement: 'Só avança quando a entrevista estiver agendada, com data e horário definidos.',
  },
  'entrevista-agendada': {
    ownerRole: 'SECRETARIA', tone: 'pending', badgeLabel: 'Aguardando entrevista',
    title: 'Confirmar a presença na entrevista',
    description: 'Confirmar com o candidato o dia, o horário e o local da entrevista e lembrá-lo no dia anterior.',
    requirement: 'Só avança quando o candidato comparecer à entrevista.',
  },
  'compareceu-entrevista': {
    ownerRole: 'GESTOR', tone: 'pending', badgeLabel: 'Ação necessária — Gestor',
    title: 'Avaliar e decidir a aprovação',
    description: 'O gestor conduz/avalia a entrevista e registra a decisão: aprovado ou reprovado pelo gestor.',
    alsoInvolved: 'Secretaria aguarda a decisão para dar os próximos passos.',
    requirement: 'Só avança quando o gestor aprovar ou reprovar o candidato.',
    advanceCtaLabel: 'Aprovar pelo gestor',
  },
  'faltou-entrevista': {
    ownerRole: 'SECRETARIA', tone: 'attention', badgeLabel: 'Pendência sinalizada',
    title: 'Entrar em contato após a falta na entrevista',
    description: 'O candidato não compareceu. Entrar em contato para entender o motivo e oferecer um novo horário; o reagendamento em si é feito pelo card/processo.',
    requirement: 'Só avança quando a entrevista for reagendada.',
    advanceCtaLabel: 'Reagendar entrevista',
  },
  'aprovado-gestor': {
    ownerRole: 'SECRETARIA', tone: 'pending', badgeLabel: 'Ação necessária',
    title: 'Iniciar a validação D+1 do candidato aprovado',
    description: 'O gestor já aprovou o candidato na entrevista. A secretaria inicia agora a validação de D+1 e a coleta da documentação.',
    alsoInvolved: 'Gestor já concluiu a decisão ao aprovar o candidato.',
    requirement: 'Só avança quando a validação D+1 for iniciada.',
    advanceCtaLabel: 'Iniciar validação D+1',
  },
  'reprovado-gestor': {
    ownerRole: 'GESTOR', tone: 'attention', badgeLabel: 'Processo encerrado',
    title: 'Candidato reprovado pelo gestor',
    description: 'Processo encerrado nesta etapa. Se necessário, a secretaria envia a mensagem de agradecimento e encerramento ao candidato.',
    alsoInvolved: 'Secretaria envia a mensagem de encerramento ao candidato.',
  },
  'aprovacao-d1': {
    ownerRole: 'SECRETARIA', tone: 'pending', badgeLabel: 'Ação necessária',
    title: 'Validar o D+1 e pedir a documentação',
    description: 'Concluir a validação de D+1 e solicitar ao candidato o envio da documentação completa.',
    requirement: 'Só avança quando a validação D+1 estiver concluída.',
  },
  'documentacao-enviada': {
    ownerRole: 'SECRETARIA', tone: 'pending', badgeLabel: 'Ação necessária',
    title: 'Conferir a documentação e cadastrar a prévia',
    description: 'Conferir se todos os documentos foram enviados corretamente e cadastrar a prévia no sistema.',
    requirement: 'Só avança quando a prévia estiver cadastrada.',
  },
  'documentacao-nao-enviada': {
    ownerRole: 'SECRETARIA', tone: 'attention', badgeLabel: 'Pendência sinalizada',
    title: 'Cobrar o envio da documentação',
    description: 'A documentação ainda está pendente. Enviar o link de envio novamente e cobrar o candidato até receber tudo.',
    requirement: 'Só avança quando o candidato enviar a documentação.',
    advanceCtaLabel: 'Marcar documentação como enviada',
  },
  'previa-cadastrada': {
    ownerRole: 'SECRETARIA', tone: 'pending', badgeLabel: 'Aguardando prévia',
    title: 'Acompanhar o retorno da prévia',
    description: 'Prévia cadastrada. Acompanhar a análise e, se houver apontamento, retificar e recadastrar a prévia.',
    requirement: 'Só avança quando a prévia estiver válida e o onboarding for liberado.',
  },
  'previa-retificada': {
    ownerRole: 'SECRETARIA', tone: 'attention', badgeLabel: 'Pendência sinalizada',
    title: 'Corrigir e recadastrar a prévia',
    description: 'Houve um problema na prévia cadastrada. Corrigir o que foi apontado e recadastrar a prévia.',
    requirement: 'Só avança quando a prévia corrigida estiver cadastrada.',
    advanceCtaLabel: 'Recadastrar a prévia',
  },
  'onboarding-liberado': {
    ownerRole: 'SECRETARIA', tone: 'pending', badgeLabel: 'Ação necessária',
    title: 'Liberar o onboarding e cobrar a conclusão dos cursos',
    description: 'Liberar o acesso ao onboarding/cursos e acompanhar até o candidato finalizar 100% da trilha.',
    requirement: 'Só avança quando o onboarding for finalizado.',
  },
  'onboarding-finalizado': {
    ownerRole: 'SECRETARIA', tone: 'pending', badgeLabel: 'Ação necessária',
    title: 'Conferir os cursos finalizados e agendar a integração',
    description: 'Confirmar no sistema que o candidato concluiu os cursos e agendar a integração presencial.',
    requirement: 'Só avança quando a integração presencial estiver agendada.',
  },
  'onboarding-nao-finalizado': {
    ownerRole: 'SECRETARIA', tone: 'attention', badgeLabel: 'Pendência sinalizada',
    title: 'Cobrar a finalização do onboarding/cursos',
    description: 'O candidato ainda não concluiu a trilha. Ajudar com dúvidas de acesso e cobrar a finalização.',
    requirement: 'Só avança quando o onboarding for finalizado.',
    advanceCtaLabel: 'Marcar onboarding como finalizado',
  },
  'integracao-agendada': {
    ownerRole: 'SECRETARIA', tone: 'pending', badgeLabel: 'Aguardando integração',
    title: 'Confirmar a presença na integração presencial',
    description: 'Confirmar data, horário, endereço e orientações (ex.: levar notebook) com o candidato.',
    requirement: 'Só avança quando o candidato comparecer à integração.',
  },
  'integracao-nao-compareceu': {
    ownerRole: 'SECRETARIA', tone: 'attention', badgeLabel: 'Pendência sinalizada',
    title: 'Entrar em contato após a falta na integração',
    description: 'O candidato não compareceu à integração. Entrar em contato para entender o motivo e combinar uma nova data; o reagendamento é feito pelo card/processo.',
    requirement: 'Só avança quando a integração for reagendada.',
    advanceCtaLabel: 'Reagendar integração',
  },
  'integracao-compareceu': {
    ownerRole: 'SECRETARIA', tone: 'pending', badgeLabel: 'Ação necessária',
    title: 'Concluir a integração presencial',
    description: 'Registrar a participação do candidato na integração e concluir esta etapa do processo.',
    requirement: 'Só avança quando a integração for finalizada.',
  },
  'integracao-finalizada': {
    ownerRole: 'SECRETARIA', tone: 'pending', badgeLabel: 'Ação necessária',
    title: 'Seguir para a assinatura do contrato',
    description: 'Integração concluída. Enviar o contrato para assinatura do candidato e acompanhar o retorno.',
    alsoInvolved: 'Gestor acompanha a assinatura do contrato.',
    requirement: 'Só avança quando o contrato for enviado para assinatura.',
  },
  'assinatura-contrato': {
    ownerRole: 'GESTOR', tone: 'pending', badgeLabel: 'Aguardando assinatura',
    title: 'Acompanhar a assinatura do contrato',
    description: 'O contrato já foi enviado. Cobrar o candidato até que ele assine e conferir a assinatura recebida.',
    alsoInvolved: 'Secretaria ajuda com o envio do link e tira dúvidas do candidato.',
    requirement: 'Só avança quando o contrato estiver assinado.',
  },
  'contrato-assinado': {
    ownerRole: 'GESTOR', tone: 'pending', badgeLabel: 'Ação necessária',
    title: 'Contrato assinado — seguir para o termo de confidencialidade',
    description: 'Contrato assinado pelo candidato. Conferir a assinatura e seguir para a etapa do termo de confidencialidade.',
    alsoInvolved: 'Secretaria envia/cobra o termo de confidencialidade e libera o AVA depois da assinatura.',
    requirement: 'Só avança quando o termo de confidencialidade estiver assinado.',
  },
  'contrato-nao-assinado': {
    ownerRole: 'GESTOR', tone: 'attention', badgeLabel: 'Pendência sinalizada',
    title: 'Cobrar a assinatura do contrato',
    description: 'O contrato ainda não foi assinado. Reenviar o link, tirar dúvidas do candidato e cobrar a assinatura.',
    alsoInvolved: 'Secretaria apoia no envio do link e no follow-up com o candidato.',
    requirement: 'Só avança quando o contrato estiver assinado.',
    advanceCtaLabel: 'Marcar contrato como assinado',
  },
  'termo-nao-assinado': {
    ownerRole: 'SECRETARIA', tone: 'attention', badgeLabel: 'Pendência sinalizada',
    title: 'Cobrar a assinatura do termo de confidencialidade',
    description: 'O termo de confidencialidade ainda não foi assinado. Verificar no WhatSign quem falta assinar, reenviar o link e cobrar o candidato.',
    alsoInvolved: 'Gestor orienta o candidato sobre a importância do termo de confidencialidade.',
    requirement: 'O acesso ao AVA só é liberado depois que o termo estiver assinado.',
    advanceCtaLabel: 'Marcar termo como assinado',
  },
  'termo-assinado': {
    ownerRole: 'SECRETARIA', tone: 'pending', badgeLabel: 'Ação necessária',
    title: 'Confirmar a assinatura e liberar o acesso ao AVA',
    description: 'Termo de confidencialidade assinado. Conferir a assinatura no WhatSign e liberar o acesso do candidato ao AVA.',
    requirement: 'Só avança quando o acesso ao AVA tiver sido liberado/enviado ao candidato.',
    advanceCtaLabel: 'Liberar acesso ao AVA',
  },
  'acesso-ava': {
    ownerRole: 'SECRETARIA', tone: 'pending', badgeLabel: 'Ação necessária',
    title: 'Liberar e enviar o acesso ao AVA ao candidato',
    description: 'Enviar o acesso ao AVA (login/link) ao candidato e confirmar que ele conseguiu acessar e iniciar os cursos.',
    requirement: 'Só então o candidato pode ir para "Candidato em Prévia".',
    advanceCtaLabel: 'Mover para Candidato em Prévia',
  },
  'candidato-em-previa': {
    ownerRole: 'SECRETARIA', tone: 'pending', badgeLabel: 'Acompanhando prévia',
    title: 'Acompanhar a prévia até a autorização',
    description: 'Candidato em prévia, já com termo assinado e acesso ao AVA liberado. Acompanhar a análise final até a autorização.',
    requirement: 'Só avança quando o candidato for autorizado.',
  },
  autorizado: {
    ownerRole: 'GESTOR', tone: 'done', badgeLabel: 'Processo concluído',
    title: 'Candidato autorizado e ativo na equipe',
    description: 'Processo de contratação concluído. O candidato está autorizado e ativo na equipe comercial.',
    alsoInvolved: 'Secretaria mantém o cadastro atualizado.',
  },
};

export const getCandidateStageAction = (
  stageKey: HiringPipelineStageKey,
  ownerRoleOverride?: 'GESTOR' | 'SECRETARIA',
): CandidateStageAction => {
  const base = STAGE_ACTIONS[stageKey] || STAGE_ACTIONS.candidatos;
  // Regra do processo: aprovado pelo gestor, quem toca o próximo passo é a
  // secretaria (o gestor já decidiu ao aprovar) — vale mesmo se a coluna
  // salva no banco ainda estiver com o responsável antigo.
  const ownerRole = stageKey === 'aprovado-gestor' ? 'SECRETARIA' : (ownerRoleOverride || base.ownerRole);
  return {
    ...base,
    stageKey,
    ownerRole,
  };
};

/** Etapas de pendência/encerramento: não são o avanço principal do processo. */
export const NEGATIVE_HIRING_STAGE_KEYS: HiringPipelineStageKey[] = [
  'faltou-entrevista',
  'reprovado-gestor',
  'documentacao-nao-enviada',
  'previa-retificada',
  'termo-nao-assinado',
  'onboarding-nao-finalizado',
  'integracao-nao-compareceu',
  'contrato-nao-assinado',
];

const PRIMARY_ADVANCE_STAGE_BY_KEY: Partial<Record<HiringPipelineStageKey, HiringPipelineStageKey>> = {
  'faltou-entrevista': 'entrevista-agendada',
  'compareceu-entrevista': 'aprovado-gestor',
  'documentacao-nao-enviada': 'documentacao-enviada',
  'previa-retificada': 'previa-cadastrada',
  'termo-nao-assinado': 'termo-assinado',
  'termo-assinado': 'acesso-ava',
  'acesso-ava': 'candidato-em-previa',
  'onboarding-nao-finalizado': 'onboarding-finalizado',
  'integracao-nao-compareceu': 'integracao-agendada',
  'contrato-nao-assinado': 'contrato-assinado',
  'contrato-assinado': 'termo-nao-assinado',
};

/**
 * Etapa principal de avanço a partir da etapa atual (botão principal do
 * cartão de status). Usa o mapa explícito para os ramos (ex.: faltou →
 * reagendar; termo não assinado → termo assinado) e, para o fluxo linear,
 * pula as etapas-irmãs de pendência logo à frente.
 */
/**
 * O que o botão "Já fiz" do popup de pendências faz em cada etapa — definido
 * etapa por etapa com o gestor/secretaria:
 * - 'advance': a ação interna conclui a etapa (agendar, cadastrar prévia,
 *   liberar AVA...) → avança para a próxima etapa;
 * - 'dismiss': a etapa aguarda um fato do candidato (responder, enviar,
 *   assinar, comparecer, concluir...) → "Já fiz" só baixa a pendência
 *   (gravada no candidato até mudar de etapa), sem avançar;
 * - 'approve-or-reject': decisão do gestor na entrevista, com dois botões.
 */
export type HiringPendencyAction =
  | { kind: 'advance'; targetStageKey: HiringPipelineStageKey }
  | { kind: 'dismiss' }
  | { kind: 'approve-or-reject' };

export const HIRING_PENDENCY_DISMISS_STAGE_KEYS: HiringPipelineStageKey[] = [
  'contatados',
  'entrevista-agendada',
  'faltou-entrevista',
  'aprovacao-d1',
  'documentacao-nao-enviada',
  'previa-cadastrada',
  'onboarding-liberado',
  'onboarding-nao-finalizado',
  'integracao-agendada',
  'integracao-nao-compareceu',
  'assinatura-contrato',
  'contrato-nao-assinado',
  'termo-nao-assinado',
  'candidato-em-previa',
];

/** A pendência atual do candidato foi marcada pelo gestor como pontual? */
export const isPendencyPontual = (candidate: Candidate): boolean => {
  return !!candidate.pendencyPontualStageKey
    && candidate.pendencyPontualStageKey === getCandidateStageKey(candidate);
};

/**
 * Pendência pontual manual (registrada pelo gestor) visível para o papel do
 * usuário logado? Vale só enquanto o candidato estiver na etapa do registro.
 */
export const isCustomPendencyVisibleForRole = (candidate: Candidate, role: string | undefined): boolean => {
  if (!candidate.customPendencyText?.trim() || !candidate.customPendencyStageKey) return false;
  if (candidate.customPendencyStageKey !== getCandidateStageKey(candidate)) return false;
  const normalizedRole = (role || '').toUpperCase();
  if (normalizedRole !== 'GESTOR' && normalizedRole !== 'ADMIN' && normalizedRole !== 'SECRETARIA') return false;
  const audience = candidate.customPendencyAudience || 'AMBOS';
  if (audience === 'AMBOS') return true;
  return normalizedRole === 'SECRETARIA' ? audience === 'SECRETARIA' : audience === 'GESTOR';
};

export const getHiringPendencyAction = (
  stageKey: HiringPipelineStageKey,
  columns: HiringPipelineColumn[],
): HiringPendencyAction | undefined => {
  if (stageKey === 'autorizado' || stageKey === 'reprovado-gestor') return undefined;
  if (stageKey === 'compareceu-entrevista') return { kind: 'approve-or-reject' };
  if (HIRING_PENDENCY_DISMISS_STAGE_KEYS.includes(stageKey)) return { kind: 'dismiss' };
  if (stageKey === 'contrato-assinado') return { kind: 'advance', targetStageKey: 'termo-nao-assinado' };
  const targetStageKey = getPrimaryAdvanceStageKey(stageKey, columns);
  return targetStageKey ? { kind: 'advance', targetStageKey } : undefined;
};

/**
 * Pendências notificáveis de contratação para o papel do usuário logado.
 *
 * São DERIVADAS da etapa atual de cada candidato: enquanto o candidato está
 * numa etapa cuja ação é do Gestor, ela aparece no sino do gestor (e some
 * sozinha quando ele avança); idem para a Secretaria. Nada é gravado no
 * banco — não fica notificação desatualizada nem duplicada. Desistências,
 * reprovado pelo gestor (processo encerrado) e autorizado não geram
 * pendência. Ordenação: pendências de atenção primeiro; depois, as mais
 * antigas aguardando (FIFO operacional).
 */
export const buildHiringPendingNotifications = (
  candidates: Candidate[],
  columns: HiringPipelineColumn[],
  role: string | undefined,
  userId: string,
): Notification[] => {
  const normalizedRole = (role || '').toUpperCase();
  if (normalizedRole !== 'GESTOR' && normalizedRole !== 'ADMIN' && normalizedRole !== 'SECRETARIA') return [];

  const baseRoute = normalizedRole === 'SECRETARIA' ? '/secretaria' : '/gestor';
  const columnsByKey = new Map(columns.map((column) => [column.stageKey, column]));

  type PendingItem = { notification: Notification; tone: CandidateStageActionTone; sortDate: number };
  const items: PendingItem[] = [];

  candidates.forEach((candidate) => {
    if (!candidate || candidate.reprovadoDate) return;

    const stageKey = getCandidateStageKey(candidate);
    // Processo encerrado/concluído: nada pendente para ninguém.
    if (stageKey === 'autorizado' || stageKey === 'reprovado-gestor') return;

    // Pendência já baixada com "Já fiz" nesta etapa: não volta até mudar de etapa.
    if (candidate.pendencyDismissedStageKey === stageKey) return;

    const column = columnsByKey.get(stageKey);
    const action = getCandidateStageAction(stageKey, column?.ownerRole);
    if (action.tone === 'done') return;

    // Por papel: secretaria vê as pendências da secretaria; gestor/admin, as do gestor.
    const expectedRole = normalizedRole === 'SECRETARIA' ? 'SECRETARIA' : 'GESTOR';
    if (action.ownerRole !== expectedRole) return;

    const rawDate = candidate.lastUpdatedAt || candidate.createdAt || new Date().toISOString();
    const parsedDate = new Date(rawDate);
    const date = isNaN(parsedDate.getTime()) ? new Date().toISOString().split('T')[0] : rawDate;

    items.push({
      tone: action.tone,
      sortDate: isNaN(parsedDate.getTime()) ? 0 : parsedDate.getTime(),
      notification: {
        id: `hiring-pending-${candidate.id}-${stageKey}`,
        user_id: userId,
        type: 'hiring_pending',
        title: candidate.name,
        description: `${column?.title || getHiringStageLabel(stageKey)} — ${action.title}`,
        date,
        link: `${baseRoute}/hiring-pipeline?processo=${encodeURIComponent(candidate.id)}`,
        isRead: false,
      },
    });
  });

  items.sort((a, b) => {
    const toneScore = (tone: CandidateStageActionTone) => (tone === 'attention' ? 0 : 1);
    const toneDiff = toneScore(a.tone) - toneScore(b.tone);
    if (toneDiff !== 0) return toneDiff;
    return a.sortDate - b.sortDate;
  });

  return items.map((item) => item.notification);
};

export const getPrimaryAdvanceStageKey = (
  stageKey: HiringPipelineStageKey,
  columns: HiringPipelineColumn[],
): HiringPipelineStageKey | undefined => {
  if (stageKey === 'autorizado' || stageKey === 'reprovado-gestor') return undefined;
  const explicit = PRIMARY_ADVANCE_STAGE_BY_KEY[stageKey];
  if (explicit && columns.some((column) => column.stageKey === explicit)) return explicit;
  const currentIndex = columns.findIndex((column) => column.stageKey === stageKey);
  if (currentIndex < 0) return explicit;
  for (let i = currentIndex + 1; i < columns.length; i += 1) {
    if (!NEGATIVE_HIRING_STAGE_KEYS.includes(columns[i].stageKey)) return columns[i].stageKey;
  }
  return undefined;
};

/** Pré-requisitos de avanço entre etapas do pipeline (compartilhado entre pipeline e popup de pendências). */
export const HIRING_STAGE_PREREQUISITES: Partial<Record<HiringPipelineStageKey, HiringPipelineStageKey[]>> = {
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


export const candidateHasPassedHiringStage = (candidate: Candidate, stageKey: HiringPipelineStageKey): boolean => {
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


export const getHiringStageBlockedReason = (candidate: Candidate, targetStageKey: HiringPipelineStageKey): string | null => {
  const prerequisites = HIRING_STAGE_PREREQUISITES[targetStageKey];
  if (!prerequisites) return null;
  const passed = prerequisites.some((req) => candidateHasPassedHiringStage(candidate, req));
  if (passed) return null;
  const labels = prerequisites.map((req) => getHiringStageLabel(req));
  if (labels.length === 1) return `Candidato precisa passar por "${labels[0]}" antes.`;
  return `Candidato precisa passar por uma das etapas: ${labels.map((l) => `"${l}"`).join(' ou ')}.`;
};

