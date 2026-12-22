export type CandidateStatus =
  | 'Entrevista'
  | 'Aguardando Prévia'
  | 'Onboarding Online'
  | 'Integração Presencial'
  | 'Acompanhamento 90 Dias'
  | 'Autorizado'
  | 'Reprovado'
  | 'Triagem'
  | 'Desqualificado'
  | 'Faltou';

export type HiringPipelineStageKey =
  | 'candidatos'
  | 'contatados'
  | 'respondeu'
  | 'entrevista-agendada'
  | 'compareceu-entrevista'
  | 'faltou-entrevista'
  | 'aprovado-gestor'
  | 'reprovado-gestor'
  | 'aprovacao-d1'
  | 'documentacao-enviada'
  | 'documentacao-nao-enviada'
  | 'previa-cadastrada'
  | 'previa-retificada'
  | 'onboarding-liberado'
  | 'onboarding-finalizado'
  | 'onboarding-nao-finalizado'
  | 'integracao-agendada'
  | 'integracao-nao-compareceu'
  | 'integracao-compareceu'
  | 'integracao-finalizada'
  | 'assinatura-contrato'
  | 'contrato-assinado'
  | 'contrato-nao-assinado'
  | 'termo-nao-assinado'
  | 'termo-assinado'
  | 'acesso-ava'
  | 'candidato-em-previa'
  | 'autorizado';

export interface InterviewScores {
  basicProfile: number;
  commercialSkills: number;
  behavioralProfile: number;
  jobFit: number;
  notes: string;
  [key: string]: number | string;
}

export interface InterviewQuestion {
  id: string;
  text: string;
  points: number;
}

export interface InterviewSection {
  id: string;
  title: string;
  maxPoints: number;
  questions: InterviewQuestion[];
}

export interface ChecklistTaskState {
  completed: boolean;
  dueDate?: string;
}

export interface Feedback {
  id: string;
  date: string;
  title: string;
  notes: string;
}

export interface HiringPipelineColumn {
  id: string;
  stageKey: HiringPipelineStageKey;
  title: string;
  color:
    | 'gray'
    | 'blue'
    | 'purple'
    | 'yellow'
    | 'green'
    | 'red'
    | 'orange';
  ownerRole: 'GESTOR' | 'SECRETARIA';
  description?: string;
  suggestedMessage?: string;
}

export interface Candidate {
  id: string;
  db_id?: string;
  name: string;
  phone: string;
  email?: string;
  interviewDate: string;
  interviewStartTime?: string;
  interviewEndTime?: string;
  interviewer: string;
  origin?: string;
  status: CandidateStatus;
  pipelineStageKey?: HiringPipelineStageKey;
  screeningStatus?: 'Pending Contact' | 'Contacted' | 'No Fit' | 'No Response';
  interviewConducted?: boolean;
  interviewScores: InterviewScores;
  checkedQuestions?: Record<string, boolean>;
  checklistProgress?: Record<string, ChecklistTaskState>;
  consultantGoalsProgress?: Record<string, boolean>;
  feedbacks?: Feedback[];
  createdAt: string;
  lastUpdatedAt?: string;
  responsibleUserId?: string;
  /** Equipe em que o candidato entrou (ex.: Equipe João, Equipe Kaio, Equipe Israel), definida no Histórico de Candidatos da Central de Informações da Equipe. */
  enteredTeamName?: string;
  /** ID da equipe (aba Estrutura) correspondente a `enteredTeamName`, quando ela já existe. */
  enteredTeamId?: string;
  /** Data/hora em que equipe de entrada foi definida ou alterada. */
  enteredTeamAt?: string;
  createdBy?: string;
  notes?: string;
  withdrawalReason?: string;
  withdrawalReasonOption?: string;
  withdrawalStageKey?: HiringPipelineStageKey;
  contactedDate?: string;
  respondedDate?: string;
  noResponseDate?: string;
  interviewScheduledDate?: string;
  interviewConductedDate?: string;
  interviewAttendedDate?: string;
  interviewNoShowDate?: string;
  managerApprovedDate?: string;
  managerRejectedDate?: string;
  d1ApprovalDate?: string;
  documentationSentDate?: string;
  documentationNotSentDate?: string;
  previewRegisteredDate?: string;
  previewRectifiedDate?: string;
  awaitingPreviewDate?: string;
  onboardingReleasedDate?: string;
  onboardingFinishedDate?: string;
  onboardingNotFinishedDate?: string;
  onboardingOnlineDate?: string;
  integrationScheduledDate?: string;
  integrationNoShowDate?: string;
  integrationAttendedDate?: string;
  integrationFinishedDate?: string;
  integrationPresencialDate?: string;
  contractSignatureDate?: string;
  contractSignedDate?: string;
  contractNotSignedDate?: string;
  /** Termo de confidencialidade ainda não assinado (cobrança registrada). */
  confidentialityNotSignedDate?: string;
  /** Termo de confidencialidade assinado. */
  confidentialitySignedDate?: string;
  /** Acesso ao AVA liberado/enviado ao candidato. */
  avaAccessDate?: string;
  /** Etapa cuja pendência foi baixada com "Já fiz" sem avançar (vale até mudar de etapa). */
  pendencyDismissedStageKey?: HiringPipelineStageKey;
  pendencyDismissedAt?: string;
  pendencyDismissedBy?: string;
  /** Etapa marcada pelo gestor como pontual (aparece no popup fixo até concluir/mudar de etapa). */
  pendencyPontualStageKey?: HiringPipelineStageKey;
  pendencyPontualAt?: string;
  pendencyPontualBy?: string;
  /** Pendência pontual registrada manualmente pelo gestor (texto livre) para o popup fixo. */
  customPendencyText?: string;
  customPendencyStageKey?: HiringPipelineStageKey;
  /** Para quem a pendência manual aparece no popup: Gestor, Secretaria ou ambos. */
  customPendencyAudience?: 'GESTOR' | 'SECRETARIA' | 'AMBOS';
  customPendencyBy?: string;
  customPendencyAt?: string;
  acompanhamento90DiasDate?: string;
  authorizedDate?: string;
  reprovadoDate?: string;
  disqualifiedDate?: string;
  faltouDate?: string;
  rescheduledCount?: number;
}

export interface ChecklistResource {
  type: 'pdf' | 'image' | 'link';
  name: string;
  url?: string;
}

export interface CommunicationTemplate {
  id: string;
  label: string;
  text?: string;
  resource?: ChecklistResource;
}

export interface ChecklistItem {
  id: string;
  label: string;
  isHeader?: boolean;
  whatsappTemplate?: string;
  resource?: ChecklistResource;
  responsibleRole?: 'GESTOR' | 'SECRETARIA';
}

export interface ChecklistStage {
  id: string;
  title: string;
  description?: string;
  items: ChecklistItem[];
}

export interface GoalItem {
  id: string;
  label: string;
}

export interface GoalStage {
  id: string;
  title: string;
  objective: string;
  color: 'blue' | 'green' | 'orange' | 'brown';
  items: GoalItem[];
}

export type CommissionStatus = 'Em Andamento' | 'Atraso' | 'Concluído' | 'Cancelado';
export type InstallmentStatus = 'Pendente' | 'Pago' | 'Atraso' | 'Cancelado';

export interface InstallmentInfo {
  status: InstallmentStatus;
  paidDate?: string;
  competenceMonth?: string;
}

export interface CommissionRule {
  id: string;
  startInstallment: number;
  endInstallment: number;
  consultantRate: number;
  managerRate: number;
  angelRate: number;
}

/** Condição global da Black Friday, configurada no simulador e reutilizada no histórico. */
export interface BlackFridayCondition {
  installments: number;
  rules: CommissionRule[];
  planCondition: string;
}

export interface Commission {
  id: string;
  db_id?: string;
  date: string;
  clientName: string;
  type: 'Imóvel' | 'Veículo';
  group: string;
  quota: string;
  consultant: string;
  managerName: string;
  angelName?: string;
  /** Ponto de venda real (empresa da coluna "Consultor" da planilha). */
  pointOfSale?: string;
  /** Venda do tipo Indicador: sem consultor e sem anjo; só gestor + indicador. */
  isIndicadorSale?: boolean;
  /** Estado anterior da comissão (consultor/anjo/valores) para desfazer o tipo Indicador. */
  indicadorPrevState?: {
    angelName?: string;
    customRules?: CommissionRule[];
    consultantValue?: number;
    managerValue?: number;
    angelValue?: number;
    netValue?: number;
  };
  /** Vínculo com o Programa de Indicadores (preenchido pelo gestor ao vincular a venda). */
  indicacaoId?: string;
  indicadorAuthId?: string;
  /** Nome do indicador desta venda (separado do campo anjo, que é outra figura). */
  indicadorNome?: string;
  /** Coeficiente aplicado a esta venda (% do crédito vendido, líquido de 20%). */
  indicadorCoefficient?: number;
  /** Coeficientes por faixa de parcela aplicados a esta venda (snapshot do vínculo). */
  indicadorRates?: IndicadorRates;
  /** Percentuais do gestor por faixa definidos nesta venda (condição gestor×indicador). */
  indicadorGestorRates?: IndicadorRates;
  /** Condição/plano de venda exportado pela planilha (ex.: PLANO BLACKFRIDAY2026). */
  planCondition?: string;
  /** Campos opcionais que ficaram em branco na importação e podem ser preenchidos depois. */
  missingInfo?: string[];
  pv: string;
  value: number;
  taxRate: number;
  netValue: number;
  installments: number;
  status: CommissionStatus;
  installmentDetails: Record<string, InstallmentInfo>;
  consultantValue: number;
  managerValue: number;
  angelValue: number;
  receivedValue: 0;
  customRules?: CommissionRule[];
  criado_em?: string;
  _synced?: boolean;
}

export type SupportMaterialContentType = 'link' | 'text' | 'image' | 'pdf';

export interface SupportMaterial {
  id: string;
  title: string;
  url: string;
  type: string;
  category?: string;
}

export interface SupportMaterialV2 {
  id: string;
  db_id?: string;
  user_id: string;
  title: string;
  description?: string;
  category?: string;
  content_type: SupportMaterialContentType;
  content: string;
  is_active: boolean;
  created_at: string;
}

export interface SupportMaterialAssignment {
  id: string;
  db_id?: string;
  material_id: string;
  consultant_id: string;
  created_at: string;
}

export type TeamRole = 'GESTOR' | 'SUPERVISOR' | 'AUTORIZADO' | 'PRÉVIA' | 'INDICADOR' | 'SECRETARIA';

export interface TeamMember {
  id: string;
  db_id?: string;
  authUserId?: string | null;
  name: string;
  email?: string;
  roles: TeamRole[];
  isActive: boolean;
  cpf?: string;
  phone?: string;
  address?: string;
  dateOfBirth?: string;
  /** Cargo/nível único da Central; sempre espelha o cargo principal em `roles`. */
  hierarchyLevel?: 'GESTOR' | 'SUPERVISOR' | 'AUTORIZADO' | 'PRÉVIA' | 'INDICADOR' | 'SECRETARIA';
  /** ID do membro imediatamente acima na hierarquia. */
  parentId?: string;
  /** Define se o aniversário deste membro deve gerar aviso. */
  notifyBirthday?: boolean;
  /** (Indicador) authUserId do gestor responsável pelo indicador. */
  indicadorResponsavelId?: string;
  /** (Indicador) coeficiente padrão de comissão (% do crédito vendido, líquido de 20%). */
  commissionCoefficient?: number;
  /** (Indicador) coeficientes por faixa de parcela (% do crédito por parcela, igual ao cadastro de venda). */
  indicadorRates?: IndicadorRates;
  feedbacks?: Feedback[];
  hasLogin?: boolean;
  isLegacy?: boolean;
  tempPassword?: string;
  user_id?: string;
}

/** Equipe nomeada montada na Central de Informações da Equipe. */
export interface TeamStructure {
  id: string;
  name: string;
  leaderId?: string;
  memberIds: string[];
}

export type UserRole = 'GESTOR' | 'CONSULTOR' | 'ADMIN' | 'SECRETARIA' | 'INDICADOR';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive?: boolean;
  login?: string;
  hasLogin?: boolean;
  needs_password_change?: boolean;
}

export interface CommissionReport {
  month: string;
  totalSold: number;
  totalCommissions: {
    consultant: number;
    manager: number;
    angel: number;
    total: number;
  };
  commissions: Commission[];
}

/** Cliente da carteira de pós-venda do João Müller, originado do histórico de comissões. */
export interface WalletClient {
  /** Chave estável: nome + grupo + cota (normalizados). */
  key: string;
  clientName: string;
  group: string;
  quota: string;
  cpf?: string;
  email?: string;
  phone?: string;
  birthDate?: string;
  updatedAt?: string;
  lastSaleDate?: string;
  /** Origem do cadastro: histórico de comissões ou inclusão manual. */
  source?: 'commission' | 'manual';
}

export interface CutoffPeriod {
  id: string;
  db_id?: string;
  name: string;
  startDate: string;
  endDate: string;
  competenceMonth: string;
}

export interface OnboardingVideoTemplate {
  id: string;
  user_id: string;
  title: string;
  video_url: string;
  order: number;
  created_at: string;
}

export interface OnboardingVideo {
  id: string;
  session_id: string;
  title: string;
  video_url: string;
  order: number;
  is_completed: boolean;
}

export interface OnboardingSession {
  id: string;
  user_id: string;
  consultant_name: string;
  created_at: string;
  videos: OnboardingVideo[];
}

export interface CrmPipeline {
  id: string;
  user_id: string;
  name: string;
  is_active: boolean;
  created_at: string;
}

export interface CrmStage {
  id: string;
  pipeline_id: string;
  user_id: string;
  name: string;
  order_index: number;
  is_active: boolean;
  is_won: boolean;
  is_lost: boolean;
  is_no_show: boolean;
  created_at: string;
}

export interface CrmField {
  id: string;
  user_id: string;
  key: string;
  label: string;
  type: 'text' | 'number' | 'select' | 'longtext';
  is_required: boolean;
  is_active: boolean;
  options?: string[];
  created_at: string;
}

export interface CrmLead {
  id: string;
  consultant_id: string | null;
  stage_id: string;
  user_id: string;
  name?: string;
  data: Record<string, any>;
  proposal_value?: number;
  proposal_closing_date?: string;
  sold_credit_value?: number;
  sold_group?: string;
  sold_quota?: string;
  sale_date?: string;
  created_at: string;
  updated_at: string;
}

export interface LeadTask {
  id: string;
  db_id?: string;
  lead_id: string;
  user_id: string;
  title: string;
  description?: string;
  due_date?: string;
  is_completed: boolean;
  completed_at?: string;
  created_at: string;
  type: 'task' | 'meeting';
  meeting_start_time?: string;
  meeting_end_time?: string;
  manager_id?: string;
  manager_invitation_status?: 'pending' | 'accepted' | 'declined';
  updated_at?: string;
}

export interface GestorTask {
  id: string;
  user_id: string;
  title: string;
  description?: string;
  due_date?: string;
  scheduled_time?: string;
  is_completed: boolean;
  created_at: string;
  recurrence_pattern?: {
    type: 'none' | 'daily' | 'every_x_days';
    interval?: number;
  };
}

export interface GestorTaskCompletion {
  id: string;
  gestor_task_id: string;
  user_id: string;
  date: string;
  done: boolean;
  updated_at: string;
}

export type DailyChecklistItemResourceType = 'link' | 'text' | 'image' | 'pdf' | 'video' | 'audio' | 'text_audio' | 'text_audio_image' | 'none';

export interface DailyChecklistItemRecurrence {
  type: 'daily' | 'weekly' | 'monthly' | 'every_x_days' | 'specific_date';
  dayOfWeek?: number;
  dayOfMonth?: number;
  intervalDays?: number;
  startDate?: string;
  specificDate?: string;
  time?: string;
}

export interface DailyChecklistItemResource {
  type: DailyChecklistItemResourceType;
  content: string | { text: string; audioUrl: string; imageUrl?: string; };
  name?: string;
  recurrence?: DailyChecklistItemRecurrence;
}

export interface DailyChecklist {
  id: string;
  user_id: string;
  title: string;
  is_active: boolean;
  created_at: string;
}

export interface DailyChecklistItem {
  id: string;
  daily_checklist_id: string;
  text: string;
  order_index: number;
  is_active: boolean;
  created_at: string;
  resource?: DailyChecklistItemResource;
  responsibleRole?: 'GESTOR' | 'SECRETARIA';
}

export interface DailyChecklistAssignment {
  id: string;
  daily_checklist_id: string;
  consultant_id: string;
  created_at: string;
}

export interface DailyChecklistCompletion {
  id: string;
  daily_checklist_item_id: string;
  consultant_id: string;
  date: string;
  done: boolean;
  updated_at: string;
}

export interface WeeklyTarget {
  id: string;
  user_id: string;
  title: string;
  week_start: string;
  week_end: string;
  is_active: boolean;
  created_at: string;
}

export interface WeeklyTargetItem {
  id: string;
  weekly_target_id: string;
  metric_key: string;
  label: string;
  target_value: number;
  order_index: number;
  is_active: boolean;
  created_at: string;
}

export interface WeeklyTargetAssignment {
  id: string;
  weekly_target_id: string;
  consultant_id: string;
  created_at: string;
}

export interface MetricLog {
  id: string;
  consultant_id: string;
  metric_key: string;
  date: string;
  value: number;
  created_at: string;
}

/** Modelo de meta do consultor (configuração): Ouro, Prata ou Bronze. */
export type MetricGoalTier = 'ouro' | 'prata' | 'bronze';

/** Valores do modelo para uma métrica, como texto canônico (R$ sem máscara). */
export interface MetricGoalModelMetric {
  daily: string;
  weekly: string;
  monthly: string;
}

/** Modelos por tier × métrica (chave: daily_metrics_config.id). */
export type MetricGoalModels = Record<MetricGoalTier, Record<string, MetricGoalModelMetric>>;

/** Consultor do link público (public_metric_consultants.id) → modelo aplicado. */
export type ConsultantGoalTiers = Record<string, MetricGoalTier>;

export interface DailyMetricConfig {
  id: string;
  user_id: string;
  metric_key: string;
  label: string;
  type: 'number' | 'currency';
  target_value: number;
  weekly_target_value: number;
  is_active: boolean;
  order_index: number;
  created_at: string;
}

export interface FinancialEntry {
  id: string;
  db_id?: string;
  user_id: string;
  entry_date: string;
  type: 'income' | 'expense';
  description?: string;
  amount: number;
  created_at: string;
}

export interface FormCadastro {
  id: string;
  user_id: string;
  submission_date: string;
  data: Record<string, any>;
  internal_notes?: string;
  is_complete: boolean;
}

export interface FormFile {
  id: string;
  submission_id: string;
  field_name: string;
  file_name: string;
  file_url: string;
  uploaded_at: string;
}

export type NotificationType = 'birthday' | 'form_submission' | 'new_sale' | 'onboarding_complete' | 'hiring_pending';

export interface Notification {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  description: string;
  date: string;
  link?: string;
  isRead: boolean;
}

export interface TeamProductionGoal {
  id: string;
  user_id: string;
  target_team_size: number;
  target_production_value: number;
  start_date: string;
  end_date: string;
  created_at: string;
  updated_at: string;
}

export type ColdCallStage = 'Base Fria' | 'Tentativa de Contato' | 'Conversou' | 'Reunião Agendada';
export type ColdCallResult = 'Não atendeu' | 'Número inválido' | 'Sem interesse' | 'Pedir retorno' | 'Conversou' | 'Demonstrou Interesse' | 'Agendar Reunião' | 'Foi para o WhatsApp' | 'Não chamou' | 'Ligou';

export interface ColdCallLead {
  id: string;
  db_id?: string;
  user_id: string;
  name?: string;
  phone: string;
  email?: string;
  current_stage: ColdCallStage;
  notes?: string;
  city?: string;
  address?: string;
  company_name?: string;
  opening_date?: string;
  crm_lead_id?: string;
  created_at: string;
  updated_at: string;
}

export interface ColdCallLog {
  id: string;
  db_id?: string;
  cold_call_lead_id: string;
  user_id: string;
  start_time: string;
  end_time: string;
  duration_seconds: number;
  result: ColdCallResult;
  meeting_date?: string;
  meeting_time?: string;
  meeting_modality?: string;
  meeting_notes?: string;
  created_at: string;
}

export interface ColdCallGoals {
  calls: number;
  contacts: number;
  interested: number;
  meetings: number;
}

export interface ColdCallConsultant {
  id: string;
  user_id: string;
  name: string;
  email?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProcessAttachment {
  id: string;
  process_id: string;
  file_url: string;
  file_type: 'image' | 'pdf' | 'video' | 'audio' | 'link' | 'doc';
  file_name?: string;
  created_at: string;
}

export interface Process {
  id: string;
  user_id: string;
  title: string;
  description?: string;
  content?: string;
  type: string;
  cover_url?: string | null;
  file_url?: string;
  file_type?: 'image' | 'pdf' | 'video' | 'audio' | 'link' | 'doc';
  created_at: string;
  updated_at: string;
  attachments?: ProcessAttachment[];
}

export interface Contrato {
  id: string;
  file_name: string;
  display_name: string;
  file_path: string;
  file_type: string;
  uploaded_by?: string;
  created_at: string;
}

/** Coeficientes do indicador por faixa de parcela (% do crédito por parcela, como no cadastro de venda). */
export interface IndicadorRates {
  p1_10: number;
  p11_13: number;
  p14_mais: number;
}

/** Indicação do Programa de Indicadores (tabela `indicacoes`, payload em `data`). */
export interface Indicacao {
  id: string;
  /** authUserId do indicador autor (imutável). */
  indicadorId: string;
  indicadorNome?: string;
  nomeIndicado: string;
  telefone: string;
  /** "O que foi conversado?" — contexto livre da oportunidade. */
  conversa?: string;
  consentimento: boolean;
  /** Lead criado automaticamente no CRM. */
  crmLeadId?: string;
  /** Comissão vinculada pelo gestor quando a indicação vira venda. */
  commissionId?: string;
  /** Coeficiente aplicado na venda vinculada (% do crédito, líquido de 20%). */
  coeficienteAplicado?: number;
  /** Coeficientes por faixa aplicados na venda vinculada (snapshot do vínculo). */
  indicadorRates?: IndicadorRates;
  /** Percentuais do gestor por faixa definidos nesta venda. */
  indicadorGestorRates?: IndicadorRates;
  created_at: string;
  updated_at?: string;
}

export type IndicacaoStatus =
  | 'Indicação cadastrada'
  | 'Aguardando atendimento'
  | 'Contato realizado'
  | 'Reunião agendada'
  | 'Reunião realizada'
  | 'Proposta enviada'
  | 'Venda realizada'
  | 'Sem interesse'
  | 'Não localizado';

export interface AppContextType {
  isDataLoading: boolean;
  candidates: Candidate[];
  setCandidates: React.Dispatch<React.SetStateAction<Candidate[]>>;
  teamMembers: TeamMember[];
  commissions: Commission[];
  blackFridayCondition: BlackFridayCondition | null;
  updateBlackFridayCondition: (condition: BlackFridayCondition | null) => void;
  metricGoalModels: MetricGoalModels;
  consultantGoalTiers: ConsultantGoalTiers;
  updateMetricGoalModels: (models: MetricGoalModels, consultantTiers: ConsultantGoalTiers) => void;
  walletClients: WalletClient[];
  updateWalletClient: (client: WalletClient) => void;
  teamStructures: TeamStructure[];
  saveTeamStructure: (team: TeamStructure) => void;
  deleteTeamStructure: (id: string) => void;
  supportMaterials: SupportMaterial[];
  cutoffPeriods: CutoffPeriod[];
  onboardingSessions: OnboardingSession[];
  onboardingTemplateVideos: OnboardingVideoTemplate[];
  checklistStructure: ChecklistStage[];
  setChecklistStructure: React.Dispatch<React.SetStateAction<ChecklistStage[]>>;
  consultantGoalsStructure: GoalStage[];
  interviewStructure: InterviewSection[];
  templates: Record<string, CommunicationTemplate>;
  hiringOrigins: string[];
  salesOrigins: string[];
  interviewers: string[];
  pvs: string[];
  crmPipelines: CrmPipeline[];
  crmStages: CrmStage[];
  crmFields: CrmField[];
  crmLeads: CrmLead[];
  crmOwnerUserId: string | null;
  dailyChecklists: DailyChecklist[];
  dailyChecklistItems: DailyChecklistItem[];
  dailyChecklistAssignments: DailyChecklistAssignment[];
  dailyChecklistCompletions: DailyChecklistCompletion[];
  weeklyTargets: WeeklyTarget[];
  weeklyTargetItems: WeeklyTargetItem[];
  weeklyTargetAssignments: WeeklyTargetAssignment[];
  metricLogs: MetricLog[];
  dailyMetricsConfig: DailyMetricConfig[];
  supportMaterialsV2: SupportMaterialV2[];
  supportMaterialAssignments: SupportMaterialAssignment[];
  leadTasks: LeadTask[];
  gestorTasks: GestorTask[];
  gestorTaskCompletions: GestorTaskCompletion[];
  financialEntries: FinancialEntry[];
  formCadastros: FormCadastro[];
  formFiles: FormFile[];
  notifications: Notification[];
  teamProductionGoals: TeamProductionGoal[];
  coldCallLeads: ColdCallLead[];
  coldCallLogs: ColdCallLog[];
  coldCallConsultants: ColdCallConsultant[];
  addColdCallConsultant: (consultant: { name: string; email: string }) => Promise<{ success: boolean; tempPassword: string; wasExistingUser: boolean }>;
  updateColdCallConsultant: (id: string, updates: Partial<Pick<ColdCallConsultant, 'name' | 'email' | 'is_active'>>) => Promise<{ success: boolean }>;
  deleteColdCallConsultant: (id: string) => Promise<void>;
  coldCallGoals: ColdCallGoals;
  updateColdCallGoals: (goals: Partial<ColdCallGoals>) => void;
  coldCallConsultantGoals: Record<string, ColdCallGoals>;
  updateColdCallConsultantGoals: (consultantKey: string, goals: Partial<ColdCallGoals>) => void;
  updateAllColdCallConsultantGoals: (goals: Record<string, ColdCallGoals>) => void;
  updateColdCallGoalsAndConsultants: (teamGoals: ColdCallGoals, consultantGoals: Record<string, ColdCallGoals>) => void;
  coldCallTutorial: string;
  updateColdCallTutorial: (tutorial: string) => void;
  addColdCallLeadsWithAssignments: (items: {
    lead: Omit<ColdCallLead, 'id' | 'user_id' | 'created_at' | 'updated_at' | 'current_stage'>;
    consultantId: string;
  }[]) => Promise<ColdCallLead[]>;
  addColdCallLogForConsultant: (
    log: Omit<ColdCallLog, 'id' | 'user_id' | 'created_at' | 'duration_seconds'> & { start_time: string; end_time: string },
    consultantId: string
  ) => Promise<ColdCallLog>;
  processes: Process[];
  contratos: Contrato[];
  theme: 'light' | 'dark';
  hiringPipelineColumns: HiringPipelineColumn[];
  toggleTheme: () => void;
  addCandidate: (candidate: Omit<Candidate, 'id' | 'createdAt' | 'db_id'>) => Promise<Candidate>;
  getCandidate: (id: string) => Candidate | undefined;
  updateCandidate: (id: string, updates: Partial<Candidate>) => Promise<void>;
  deleteCandidate: (id: string) => Promise<void>;
  resetHiringPipelineColumnsToDefault: () => void;
  toggleChecklistItem: (candidateId: string, itemId: string) => Promise<void>;
  setChecklistDueDate: (candidateId: string, itemId: string, dueDate: string) => Promise<void>;
  toggleConsultantGoal: (candidateId: string, goalId: string) => Promise<void>;
  addChecklistItem: (stageId: string, label: string, responsibleRole?: 'GESTOR' | 'SECRETARIA') => void;
  updateChecklistItem: (stageId: string, itemId: string, updates: Partial<ChecklistItem>) => Promise<void>;
  deleteChecklistItem: (stageId: string, itemId: string) => void;
  moveChecklistItem: (stageId: string, itemId: string, direction: 'up' | 'down') => void;
  resetChecklistToDefault: () => void;
  addGoalItem: (stageId: string, label: string) => void;
  updateGoalItem: (stageId: string, itemId: string, newLabel: string) => void;
  deleteGoalItem: (stageId: string, itemId: string) => void;
  moveGoalItem: (stageId: string, itemId: string, direction: 'up' | 'down') => void;
  resetGoalsToDefault: () => void;
  updateInterviewSection: (sectionId: string, updates: Partial<InterviewSection>) => void;
  addInterviewQuestion: (sectionId: string, text: string, points: number) => void;
  updateInterviewQuestion: (sectionId: string, questionId: string, updates: Partial<InterviewQuestion>) => void;
  deleteInterviewQuestion: (sectionId: string, questionId: string) => void;
  moveInterviewQuestion: (sectionId: string, questionId: string, direction: 'up' | 'down') => void;
  resetInterviewToDefault: () => void;
  saveTemplate: (itemId: string, updates: Partial<CommunicationTemplate>) => void;
  addOrigin: (newOrigin: string, type: 'sales' | 'hiring') => void;
  deleteOrigin: (originToDelete: string, type: 'sales' | 'hiring') => void;
  resetOriginsToDefault: () => void;
  addPV: (newPV: string) => void;
  addCommission: (commission: Omit<Commission, 'id' | 'db_id' | 'criado_em'>) => Promise<{ success: boolean }>;
  addCommissions: (commissions: Omit<Commission, 'id' | 'db_id' | 'criado_em'>[]) => Promise<{ success: boolean; count: number }>;
  updateCommission: (id: string, updates: Partial<Commission>) => Promise<void>;
  deleteCommission: (id: string) => Promise<void>;
  updateInstallmentStatus: (commissionId: string, installmentNumber: number, newStatus: InstallmentStatus, paidDate?: string, saleType?: 'Imóvel' | 'Veículo') => Promise<void>;
  markInstallmentsAsPaid: (payments: Array<{ commissionId: string; installmentNumber: number; paidDate?: string }>) => Promise<void>;
  setInstallmentsStatus: (updates: Array<{ commissionId: string; installmentNumber: number; status: InstallmentStatus; paidDate?: string; competenceMonth?: string }>) => Promise<void>;
  addCutoffPeriod: (period: Omit<CutoffPeriod, 'id' | 'db_id'>) => Promise<void>;
  updateCutoffPeriod: (id: string, updates: Partial<CutoffPeriod>) => Promise<void>;
  deleteCutoffPeriod: (id: string) => Promise<void>;
  addOnlineOnboardingSession: (consultantName: string) => Promise<void>;
  deleteOnlineOnboardingSession: (sessionId: string) => Promise<void>;
  addVideoToTemplate: (title: string, video_url: string) => Promise<void>;
  deleteVideoFromTemplate: (videoId: string) => Promise<void>;
  addCrmPipeline: (name: string) => Promise<CrmPipeline>;
  updateCrmPipeline: (id: string, updates: Partial<CrmPipeline>) => Promise<CrmPipeline>;
  deleteCrmPipeline: (id: string) => Promise<void>;
  addCrmStage: (stage: Omit<CrmStage, 'id' | 'user_id' | 'created_at'>) => Promise<CrmStage>;
  updateCrmStage: (id: string, updates: Partial<CrmStage>) => Promise<CrmStage>;
  updateCrmStageOrder: (orderedStages: CrmStage[]) => Promise<void>;
  deleteCrmStage: (id: string) => Promise<void>;
  addCrmField: (field: Omit<CrmField, 'id' | 'user_id' | 'created_at'>) => Promise<CrmField>;
  updateCrmField: (id: string, updates: Partial<CrmField>) => Promise<CrmField>;
  addCrmLead: (lead: Omit<CrmLead, 'id' | 'created_at' | 'updated_at' | 'user_id' | 'created_by' | 'updated_by'>) => Promise<CrmLead>;
  updateCrmLead: (id: string, updates: Partial<CrmLead>) => Promise<CrmLead>;
  deleteCrmLead: (id: string) => Promise<void>;
  addDailyChecklist: (title: string) => Promise<DailyChecklist>;
  updateDailyChecklist: (id: string, updates: Partial<DailyChecklist>) => Promise<DailyChecklist>;
  deleteDailyChecklist: (id: string) => Promise<void>;
  addDailyChecklistItem: (daily_checklist_id: string, text: string, order_index: number, resource?: DailyChecklistItemResource, audioFile?: File, imageFile?: File) => Promise<DailyChecklistItem>;
  updateDailyChecklistItem: (id: string, updates: Partial<DailyChecklistItem>, audioFile?: File, imageFile?: File) => Promise<DailyChecklistItem>;
  deleteDailyChecklistItem: (id: string) => Promise<void>;
  moveDailyChecklistItem: (checklistId: string, itemId: string, direction: 'up' | 'down') => Promise<void>;
  assignDailyChecklistToConsultant: (daily_checklist_id: string, consultant_id: string) => Promise<DailyChecklistAssignment>;
  unassignDailyChecklistFromConsultant: (daily_checklist_id: string, consultant_id: string) => Promise<void>;
  toggleDailyChecklistCompletion: (daily_checklist_item_id: string, date: string, done: boolean, consultant_id: string) => Promise<void>;
  addWeeklyTarget: (target: Omit<WeeklyTarget, 'id' | 'user_id' | 'created_at'>) => Promise<WeeklyTarget>;
  updateWeeklyTarget: (id: string, updates: Partial<WeeklyTarget>) => Promise<WeeklyTarget>;
  deleteWeeklyTarget: (id: string) => Promise<void>;
  addWeeklyTargetItem: (item: Omit<WeeklyTargetItem, 'id' | 'created_at'>) => Promise<WeeklyTargetItem>;
  updateWeeklyTargetItem: (id: string, updates: Partial<WeeklyTargetItem>) => Promise<WeeklyTargetItem>;
  deleteWeeklyTargetItem: (id: string) => Promise<void>;
  updateWeeklyTargetItemOrder: (orderedItems: WeeklyTargetItem[]) => Promise<void>;
  assignWeeklyTargetToConsultant: (weekly_target_id: string, consultant_id: string) => Promise<WeeklyTargetAssignment>;
  unassignWeeklyTargetFromConsultant: (weekly_target_id: string, consultant_id: string) => Promise<void>;
  addMetricLog: (log: Omit<MetricLog, 'id' | 'created_at'>) => Promise<MetricLog>;
  updateMetricLog: (id: string, updates: Partial<MetricLog>) => Promise<MetricLog>;
  deleteMetricLog: (id: string) => Promise<void>;
  addDailyMetricConfig: (config: Omit<DailyMetricConfig, 'id' | 'user_id' | 'created_at'>) => Promise<DailyMetricConfig>;
  updateDailyMetricConfig: (id: string, updates: Partial<DailyMetricConfig>) => Promise<DailyMetricConfig>;
  deleteDailyMetricConfig: (id: string) => Promise<void>;
  updateDailyMetricConfigOrder: (orderedConfigs: DailyMetricConfig[]) => Promise<void>;
  addSupportMaterialV2: (material: Omit<SupportMaterialV2, 'id' | 'user_id' | 'created_at'>, file?: File) => Promise<SupportMaterialV2>;
  updateSupportMaterialV2: (id: string, updates: Partial<SupportMaterialV2>, file?: File) => Promise<SupportMaterialV2>;
  deleteSupportMaterialV2: (id: string) => Promise<void>;
  assignSupportMaterialToConsultant: (material_id: string, consultant_id: string) => Promise<SupportMaterialAssignment>;
  unassignSupportMaterialFromConsultant: (material_id: string, consultant_id: string) => Promise<void>;
  addLeadTask: (task: Omit<LeadTask, 'id' | 'created_at' | 'completed_at' | 'updated_at'> & { user_id: string; manager_id?: string | null; }) => Promise<LeadTask>;
  updateLeadTask: (id: string, updates: Partial<LeadTask>) => Promise<LeadTask>;
  deleteLeadTask: (id: string) => Promise<void>;
  toggleLeadTaskCompletion: (id: string, is_completed: boolean) => Promise<LeadTask>;
  updateLeadMeetingInvitationStatus: (taskId: string, status: 'accepted' | 'declined') => Promise<LeadTask>;
  addGestorTask: (task: Omit<GestorTask, 'id' | 'user_id' | 'created_at' | 'is_completed'>, targetUserId?: string) => Promise<GestorTask>;
  updateGestorTask: (id: string, updates: Partial<GestorTask>) => Promise<GestorTask>;
  deleteGestorTask: (id: string) => Promise<void>;
  toggleGestorTaskCompletion: (gestor_task_id: string, done: boolean, date: string) => Promise<void>;
  isGestorTaskDueOnDate: (task: GestorTask, checkDate: string) => boolean;
  addFinancialEntry: (entry: Omit<FinancialEntry, 'id' | 'user_id' | 'created_at'>) => Promise<FinancialEntry>;
  updateFinancialEntry: (id: string, updates: Partial<FinancialEntry>) => Promise<FinancialEntry>;
  deleteFinancialEntry: (id: string) => Promise<void>;
  getFormFilesForSubmission: (submissionId: string) => FormFile[];
  updateFormCadastro: (id: string, updates: Partial<FormCadastro>) => Promise<FormCadastro>;
  deleteFormCadastro: (id: string) => Promise<void>;
  addFeedback: (personId: string, feedback: Omit<Feedback, 'id'>) => Promise<Feedback>;
  updateFeedback: (personId: string, feedback: Feedback) => Promise<Feedback>;
  deleteFeedback: (personId: string, feedbackId: string) => Promise<void>;
  addTeamMemberFeedback: (teamMemberId: string, feedback: Omit<Feedback, 'id'>) => Promise<Feedback>;
  updateTeamMemberFeedback: (teamMemberId: string, feedback: Feedback) => Promise<Feedback>;
  deleteTeamMemberFeedback: (teamMemberId: string, feedbackId: string) => Promise<void>;
  addTeamMember: (member: Omit<TeamMember, 'id'> & { email: string }) => Promise<{ success: boolean; member: TeamMember; tempPassword: string; wasExistingUser: boolean; message?: string }>;
  indicadorDefaultCommission?: { indicadorRates?: IndicadorRates; gestorRates?: IndicadorRates };
  updateIndicadorDefaultCommission: (config: { indicadorRates?: IndicadorRates; gestorRates?: IndicadorRates }) => void;
  createIndicador: (input: {
    name: string;
    phone: string;
    dateOfBirth: string;
    cpf: string;
    email: string;
    responsavelGestorId?: string;
    commissionCoefficient?: number;
    indicadorRates?: IndicadorRates;
  }) => Promise<{ member: TeamMember; tempPassword: string; authUserId: string; passwordMode: 'cpf3' | 'cpf6' | 'gerada' }>;
  updateTeamMember: (id: string, updates: Partial<TeamMember>) => Promise<{ success: boolean; message?: string }>;
  deleteTeamMember: (id: string) => Promise<void>;
  addTeamProductionGoal: (goal: Omit<TeamProductionGoal, 'id' | 'user_id' | 'created_at' | 'updated_at'>) => Promise<TeamProductionGoal>;
  updateTeamProductionGoal: (id: string, updates: Partial<TeamProductionGoal>) => Promise<TeamProductionGoal>;
  deleteTeamProductionGoal: (id: string) => Promise<void>;
  hasPendingSecretariaTasks: (candidate: Candidate) => boolean;
  addColdCallLead: (lead: Omit<ColdCallLead, 'id' | 'user_id' | 'created_at' | 'updated_at' | 'current_stage'>) => Promise<ColdCallLead>;
  updateColdCallLead: (id: string, updates: Partial<ColdCallLead>) => Promise<ColdCallLead>;
  deleteColdCallLead: (id: string) => Promise<void>;
  addColdCallLog: (log: Omit<ColdCallLog, 'id' | 'user_id' | 'created_at' | 'duration_seconds'> & { start_time: string; end_time: string; }) => Promise<ColdCallLog>;
  getColdCallMetrics: (consultantId: string) => { totalCalls: number; totalConversations: number; totalMeetingsScheduled: number; conversationToMeetingRate: number; };
  createCrmLeadFromColdCall: (coldCallLeadId: string, meeting?: { date?: string; time?: string; modality?: string; notes?: string }) => Promise<{ crmLeadId: string }>;
  addChecklistStage: (title: string, description: string) => void;
  updateChecklistStage: (stageId: string, updates: Partial<ChecklistStage>) => void;
  deleteChecklistStage: (stageId: string) => void;
  moveChecklistStage: (stageId: string, direction: 'up' | 'down') => void;
  addProcess: (process: Omit<Process, 'id' | 'user_id' | 'created_at' | 'updated_at'>, files?: { file: File, type: string }[], links?: { url: string, type: string }[], coverFile?: File) => Promise<Process>;
  updateProcess: (id: string, updates: Partial<Process>, filesToAdd?: { file: File, type: string }[], linksToAdd?: { url: string, type: string }[], coverFile?: File) => Promise<Process>;
  deleteProcess: (id: string) => Promise<void>;
  deleteProcessAttachment: (attachmentId: string) => Promise<void>;
  addHiringPipelineColumn: (column: Omit<HiringPipelineColumn, 'id'>) => void;
  updateHiringPipelineColumn: (columnId: string, updates: Partial<HiringPipelineColumn>) => void;
  deleteHiringPipelineColumn: (columnId: string) => void;
  moveHiringPipelineColumn: (columnId: string, direction: 'left' | 'right') => void;
  addContrato: (file: File, displayName: string) => Promise<Contrato>;
  deleteContrato: (id: string, filePath: string) => Promise<void>;
  calculateNotifications: () => void;
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
  refetchCommissions: () => Promise<void>;
  resetLocalState: () => void;
  calculateCompetenceMonth: (paidDate: string) => string;
}

export interface ColdCallMetrics {
  totalCalls: number;
  totalConversations: number;
  totalMeetingsScheduled: number;
  conversationToMeetingRate: number;
}

export type ColdCallDetailType = 'all' | 'calls' | 'conversations' | 'meetings' | 'interest' | 'answered';