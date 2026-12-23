import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback, useRef, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/context/AuthContext';
import { Candidate, CommunicationTemplate, AppContextType, ChecklistStage, InterviewSection, Commission, BlackFridayCondition, MetricGoalModels, ConsultantGoalTiers, SupportMaterial, GoalStage, TeamMember, InstallmentStatus, InstallmentInfo, CutoffPeriod, OnboardingSession, OnboardingVideoTemplate, CrmPipeline, CrmStage, CrmField, CrmLead, DailyChecklist, DailyChecklistItem, DailyChecklistAssignment, DailyChecklistCompletion, WeeklyTarget, WeeklyTargetItem, WeeklyTargetAssignment, MetricLog, SupportMaterialV2, SupportMaterialAssignment, LeadTask, DailyChecklistItemResource, GestorTask, GestorTaskCompletion, FinancialEntry, FormCadastro, FormFile, Notification, TeamProductionGoal, ColdCallLead, ColdCallLog, ColdCallConsultant, ChecklistItem, Process, ProcessAttachment, Feedback, InterviewQuestion, HiringPipelineColumn, Contrato, DailyMetricConfig, ColdCallGoals, WalletClient, TeamStructure, IndicadorRates } from '@/types';
import { CHECKLIST_STAGES as DEFAULT_STAGES } from '@/data/checklistData';
import { CONSULTANT_GOALS as DEFAULT_GOALS } from '@/data/consultantGoals';
import { useDebouncedCallback } from '@/hooks/useDebouncedCallback';
import { generateRandomPassword } from '@/utils/authUtils';
import { sanitizeFilename } from '@/utils/fileUtils';
import toast from 'react-hot-toast';
import { getOverallStatus } from '@/utils/commissionUtils';
import { canonicalizePointOfSale } from '@/lib/pointOfSale';
import { standardizeCommissionTaxRate } from '@/lib/commissionTax';
import { getAllFromTable } from '@/lib/supabase';
import { buildTeamMemberData, canonicalizeDate, normalizeRoles, normalizeTeamMemberRecord, sanitizeIndicadorRates } from '@/lib/teamMember';
import { DEFAULT_HIRING_PIPELINE_COLUMNS, buildHiringPendingNotifications, getCandidateStageKey, normalizeHiringPipelineColumns } from '@/lib/hiringPipeline';

const AppContext = createContext<AppContextType | undefined>(undefined);

const INITIAL_INTERVIEW_STRUCTURE: InterviewSection[] = [
  { id: 'basicProfile', title: '2. Perfil Básico', maxPoints: 20, questions: [ { id: 'bp_1', text: 'Já trabalhou no modelo PJ? Se não, teria algum impeditivo?', points: 5 }, { id: 'bp_2', text: 'Como você se organizaria para trabalhar nesse modelo?', points: 10 }, { id: 'bp_3', text: 'Tem disponibilidade para começar de imediato?', points: 5 } ] },
  { id: 'commercialSkills', title: '3. Habilidade Comercial', maxPoints: 30, questions: [ { id: 'cs_1', text: 'Já trabalhou com metas? Como foi quando não bateu?', points: 10 }, { id: 'cs_2', text: 'Já teve contato com consórcio/investimentos?', points: 5 }, { id: 'cs_3', text: 'Já trabalhou com CRM?', points: 5 }, { id: 'cs_4', text: 'Demonstra vivência comercial e resiliência?', points: 10 } ] },
  { id: 'behavioralProfile', title: '4. Perfil Comportamental', maxPoints: 30, questions: [ { id: 'bh_1', text: 'Maior desafio até hoje (Exemplo real)?', points: 10 }, { id: 'bh_2', text: 'Metas de vida/carreira definidas?', points: 10 }, { id: 'bh_3', text: 'Clareza na comunicação e nível de energia?', points: 10 } ] },
  { id: 'jobFit', title: '6. Fit com a Vaga', maxPoints: 20, questions: [ { id: 'jf_1', text: 'Perfil empreendedor?', points: 5 }, { id: 'jf_2', text: 'Interesse real pela oportunidade?', points: 5 }, { id: 'jf_3', text: 'Alinhamento com modelo comissionado?', points: 10 } ] }
];

const DEFAULT_APP_CONFIG_DATA = {
  checklistStructure: DEFAULT_STAGES,
  consultantGoalsStructure: DEFAULT_GOALS,
  interviewStructure: INITIAL_INTERVIEW_STRUCTURE,
  templates: {},
  hiringOrigins: ['Indicação', 'Prospecção', 'Tráfego Linkedin'],
  salesOrigins: ['WhatsApp', 'Instagram', 'Networking', 'Tráfego Pago', 'Indicação'],
  interviewers: ['João Müller'],
  pvs: ['SOARES E MORAES', 'SART INVESTIMENTOS', 'KR CONSÓRCIOS', 'SOLOM INVESTIMENTOS'],
  hiringPipelineColumns: DEFAULT_HIRING_PIPELINE_COLUMNS,
};

export const DEFAULT_BLACK_FRIDAY_CONDITION: BlackFridayCondition = {
  installments: 18,
  rules: [{
    id: 'black-friday-default',
    startInstallment: 1,
    endInstallment: 18,
    consultantRate: 0,
    managerRate: 0,
    angelRate: 0,
  }],
  planCondition: 'PLANO BLACKFRIDAY2026',
};

const MONTHLY_CUTOFF_DAYS: Record<number, number> = {
  1: 19, 2: 18, 3: 19, 4: 19, 5: 19, 6: 17, 7: 19, 8: 19, 9: 19, 10: 19, 11: 19, 12: 19,
};

export const JOAO_GESTOR_AUTH_ID = "0c6d71b7-daeb-4dde-8eec-0e7a8ffef658";

const DEFAULT_COLD_CALL_GOALS = {
  calls: 80,
  contacts: 30,
  interested: 5,
  meetings: 3,
};

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const fetchedUserIdRef = useRef<string | null>(null);
  const isFetchingRef = useRef(false);

  const [isDataLoading, setIsDataLoading] = useState(true);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [blackFridayCondition, setBlackFridayCondition] = useState<BlackFridayCondition | null>(null);
  const [metricGoalModels, setMetricGoalModels] = useState<MetricGoalModels>({ ouro: {}, prata: {}, bronze: {} });
  const [consultantGoalTiers, setConsultantGoalTiers] = useState<ConsultantGoalTiers>({});
  const [walletClients, setWalletClients] = useState<WalletClient[]>([]);
  const [teamStructures, setTeamStructures] = useState<TeamStructure[]>([]);
  const [supportMaterials, setSupportMaterials] = useState<SupportMaterial[]>([]);
  const [cutoffPeriods, setCutoffPeriods] = useState<CutoffPeriod[]>([]);
  const [onboardingSessions, setOnboardingSessions] = useState<OnboardingSession[]>([]);
  const [onboardingTemplateVideos, setOnboardingTemplateVideos] = useState<OnboardingVideoTemplate[]>([]);
  
  const [checklistStructure, setChecklistStructure] = useState<ChecklistStage[]>(DEFAULT_STAGES);
  const [consultantGoalsStructure, setConsultantGoalsStructure] = useState<GoalStage[]>(DEFAULT_GOALS);
  const [interviewStructure, setInterviewStructure] = useState<InterviewSection[]>(INITIAL_INTERVIEW_STRUCTURE);
  const [templates, setTemplates] = useState<Record<string, CommunicationTemplate>>({});
  const [hiringOrigins, setHiringOrigins] = useState<string[]>(DEFAULT_APP_CONFIG_DATA.hiringOrigins);
  const [salesOrigins, setSalesOrigins] = useState<string[]>(DEFAULT_APP_CONFIG_DATA.salesOrigins);
  const [interviewers, setInterviewers] = useState<string[]>(DEFAULT_APP_CONFIG_DATA.interviewers);
  const [pvs, setPvs] = useState<string[]>(DEFAULT_APP_CONFIG_DATA.pvs);
  const [hiringPipelineColumns, setHiringPipelineColumns] = useState<HiringPipelineColumn[]>(DEFAULT_HIRING_PIPELINE_COLUMNS);
  const [indicadorDefaultCommission, setIndicadorDefaultCommission] = useState<{ indicadorRates?: IndicadorRates; gestorRates?: IndicadorRates } | undefined>(undefined);
  
  const [crmPipelines, setCrmPipelines] = useState<CrmPipeline[]>([]);
  const [crmStages, setCrmStages] = useState<CrmStage[]>([]);
  const [crmFields, setCrmFields] = useState<CrmField[]>([]);
  const [crmLeads, setCrmLeads] = useState<CrmLead[]>([]);
  const [crmOwnerUserId, setCrmOwnerUserId] = useState<string | null>(null);

  const [dailyChecklists, setDailyChecklists] = useState<DailyChecklist[]>([]);
  const [dailyChecklistItems, setDailyChecklistItem] = useState<DailyChecklistItem[]>([]);
  const [dailyChecklistAssignments, setDailyChecklistAssignments] = useState<DailyChecklistAssignment[]>([]);
  const [dailyChecklistCompletions, setDailyChecklistCompletions] = useState<DailyChecklistCompletion[]>([]);

  const [weeklyTargets, setWeeklyTargets] = useState<WeeklyTarget[]>([]);
  const [weeklyTargetItems, setWeeklyTargetItems] = useState<WeeklyTargetItem[]>([]);
  const [weeklyTargetAssignments, setWeeklyTargetAssignments] = useState<WeeklyTargetAssignment[]>([]);
  const [metricLogs, setMetricLogs] = useState<MetricLog[]>([]);
  const [dailyMetricsConfig, setDailyMetricsConfig] = useState<DailyMetricConfig[]>([]);

  const [supportMaterialsV2, setSupportMaterialsV2] = useState<SupportMaterialV2[]>([]);
  const [supportMaterialAssignments, setSupportMaterialAssignments] = useState<SupportMaterialAssignment[]>([]);

  const [leadTasks, setLeadTasks] = useState<LeadTask[]>([]);
  const [gestorTasks, setGestorTasks] = useState<GestorTask[]>([]);
  const [gestorTaskCompletions, setGestorTaskCompletions] = useState<GestorTaskCompletion[]>([]);
  const [financialEntries, setFinancialEntries] = useState<FinancialEntry[]>([]);
  const [formCadastros, setFormCadastros] = useState<FormCadastro[]>([]);
  const [formFiles, setFormFiles] = useState<FormFile[]>([]);
  // Notificações gravadas no banco (ex.: formulário público). As derivadas
  // (aniversários e pendências de contratação) são calculadas por useMemo.
  const [dbNotifications, setDbNotifications] = useState<Notification[]>([]);
  const [teamProductionGoals, setTeamProductionGoals] = useState<TeamProductionGoal[]>([]);

  const [coldCallLeads, setColdCallLeads] = useState<ColdCallLead[]>([]);
  const [coldCallLogs, setColdCallLogs] = useState<ColdCallLog[]>([]);
  const [coldCallConsultants, setColdCallConsultants] = useState<ColdCallConsultant[]>([]);
  const [coldCallGoals, setColdCallGoals] = useState(DEFAULT_COLD_CALL_GOALS);
  const [coldCallConsultantGoals, setColdCallConsultantGoals] = useState<Record<string, ColdCallGoals>>({});
  const [coldCallTutorial, setColdCallTutorial] = useState('');
  const [processes, setProcesses] = useState<Process[]>([]);
  const [contratos, setContratos] = useState<Contrato[]>([]);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => (localStorage.getItem('sart_theme') as 'light' | 'dark') || 'light');

  const toggleTheme = useCallback(() => {
    setTheme(prev => {
      const newTheme = prev === 'light' ? 'dark' : 'light';
      localStorage.setItem('sart_theme', newTheme);
      return newTheme;
    });
  }, []);

  useEffect(() => {
    if (theme === 'dark') document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
  }, [theme]);

  const parseDbCurrency = useCallback((value: any): number | null => {
    if (typeof value === 'number') return value;
    if (typeof value === 'string') {
      const cleaned = value.replace(/[^0-9,-]+/g, '').replace(/\./g, '').replace(',', '.');
      const parsed = parseFloat(cleaned);
      return isNaN(parsed) ? null : parsed;
    }
    return null;
  }, []);

  const calculateCompetenceMonth = useCallback((paidDate: string): string => {
    const date = new Date(paidDate + 'T00:00:00');
    const period = cutoffPeriods.find(p => {
      const start = new Date(p.startDate + 'T00:00:00');
      const end = new Date(p.endDate + 'T00:00:00');
      return date >= start && date <= end;
    });
    if (period) return period.competenceMonth;
    const month = date.getMonth() + 1;
    const day = date.getDate();
    const cutoffDay = MONTHLY_CUTOFF_DAYS[month] || 19;
    const competenceDate = new Date(date);
    competenceDate.setMonth(competenceDate.getMonth() + (day <= cutoffDay ? 1 : 2));
    const compYear = competenceDate.getFullYear();
    const compMonth = String(competenceDate.getMonth() + 1).padStart(2, '0');
    return `${compYear}-${compMonth}`;
  }, [cutoffPeriods]);

  const debouncedUpdateConfig = useDebouncedCallback(async (newConfig: any) => {
    if (!user) return;
    const { error } = await supabase.from('app_config').upsert({ user_id: JOAO_GESTOR_AUTH_ID, data: newConfig }, { onConflict: 'user_id' });
    if (error) {
      toast.error(`Erro ao salvar configurações: ${error.message}`);
      return;
    }
    toast.success("Configurações salvas com sucesso!");
  }, 1500);

  const updateConfig = useCallback((updates: any) => {
    if (!user) return;
    const currentConfig = { checklistStructure, consultantGoalsStructure, interviewStructure, templates, hiringOrigins, salesOrigins, interviewers, pvs, hiringPipelineColumns, coldCallGoals, coldCallConsultantGoals, coldCallTutorial, walletClients, teamStructures, blackFridayCondition, metricGoalModels, consultantGoalTiers, indicadorDefaultCommission };
    debouncedUpdateConfig({ ...currentConfig, ...updates });
  }, [user, checklistStructure, consultantGoalsStructure, interviewStructure, templates, hiringOrigins, salesOrigins, interviewers, pvs, hiringPipelineColumns, coldCallGoals, coldCallConsultantGoals, coldCallTutorial, walletClients, teamStructures, blackFridayCondition, metricGoalModels, consultantGoalTiers, indicadorDefaultCommission, debouncedUpdateConfig]);

  const updateIndicadorDefaultCommission = useCallback((config: { indicadorRates?: IndicadorRates; gestorRates?: IndicadorRates }) => {
    const sanitized = {
      indicadorRates: sanitizeIndicadorRates(config.indicadorRates),
      gestorRates: sanitizeIndicadorRates(config.gestorRates),
    };
    setIndicadorDefaultCommission(sanitized);
    updateConfig({ indicadorDefaultCommission: sanitized });
  }, [updateConfig]);

  const updateBlackFridayCondition = useCallback((condition: BlackFridayCondition | null) => {
    setBlackFridayCondition(condition);
    updateConfig({ blackFridayCondition: condition });
  }, [updateConfig]);

  /** Modelos de meta Ouro/Prata/Bronze das métricas diárias e o modelo de cada consultor. */
  const updateMetricGoalModels = useCallback((models: MetricGoalModels, consultantTiers: ConsultantGoalTiers) => {
    setMetricGoalModels(models);
    setConsultantGoalTiers(consultantTiers);
    updateConfig({ metricGoalModels: models, consultantGoalTiers: consultantTiers });
  }, [updateConfig]);

  const resetLocalState = useCallback(() => {
    setCandidates([]); setTeamMembers([]); setCommissions([]); setBlackFridayCondition(null); setMetricGoalModels({ ouro: {}, prata: {}, bronze: {} }); setConsultantGoalTiers({}); setWalletClients([]); setTeamStructures([]); setSupportMaterials([]); setCutoffPeriods([]); setOnboardingSessions([]); setOnboardingTemplateVideos([]);
    setChecklistStructure(DEFAULT_STAGES); setConsultantGoalsStructure(DEFAULT_GOALS); setInterviewStructure(INITIAL_INTERVIEW_STRUCTURE); setTemplates({});
    setHiringOrigins(DEFAULT_APP_CONFIG_DATA.hiringOrigins); setSalesOrigins(DEFAULT_APP_CONFIG_DATA.salesOrigins); setInterviewers(DEFAULT_APP_CONFIG_DATA.interviewers); setPvs(DEFAULT_APP_CONFIG_DATA.pvs);
    setHiringPipelineColumns(DEFAULT_HIRING_PIPELINE_COLUMNS);
    setCrmPipelines([]); setCrmStages([]); setCrmFields([]); setCrmLeads([]); setCrmOwnerUserId(null);
    setDailyChecklists([]); setDailyChecklistItem([]); setDailyChecklistAssignments([]); setDailyChecklistCompletions([]);
    setWeeklyTargets([]); setWeeklyTargetItems([]); setWeeklyTargetAssignments([]); setMetricLogs([]);
    setDailyMetricsConfig([]);
    setSupportMaterialsV2([]); setSupportMaterialAssignments([]); setLeadTasks([]); setGestorTasks([]); setGestorTaskCompletions([]); setFinancialEntries([]);
    setFormCadastros([]); setFormFiles([]); setDbNotifications([]); setTeamProductionGoals([]);
    setColdCallLeads([]); setColdCallLogs([]); setColdCallConsultants([]); setColdCallGoals(DEFAULT_COLD_CALL_GOALS); setColdCallConsultantGoals({}); setColdCallTutorial(''); setProcesses([]); setContratos([]);
    setIsDataLoading(false);
  }, []);

  const refetchCommissions = useCallback(async () => {
    if (!user || isFetchingRef.current) return;
    const allowedRoles = ['GESTOR', 'ADMIN', 'SECRETARIA', 'INDICADOR'];
    if (!allowedRoles.includes(user.role)) {
      setCommissions([]);
      return;
    }

    isFetchingRef.current = true;
    try {
      const { data, error } = await getAllFromTable('commissions', {
        select: 'id, data, created_at',
        filters: { user_id: JOAO_GESTOR_AUTH_ID },
        orderBy: 'created_at',
        ascending: false,
      });
      if (error) {
        const errorMessage = (error as any)?.message || 'Erro desconhecido';
        console.warn(`Erro ao carregar comissões: ${errorMessage}`);
        setCommissions([]);
        return;
      }

      const normalized: Commission[] = (data || []).map(item => {
        const commission = item.data as Commission;
        if (!commission.installmentDetails) {
          const details: Record<string, InstallmentInfo> = {};
          for (let i = 1; i <= 15; i++) details[i.toString()] = { status: "Pendente" };
          commission.installmentDetails = details;
        }
        // Unifica grafias da mesma empresa (ex.: SART INVESTIMENTOS UNIFIQUE)
        // para não aparecerem como PVs diferentes no histórico e filtros.
        if (commission.pointOfSale) {
          commission.pointOfSale = canonicalizePointOfSale(commission.pointOfSale);
        }
        // Padroniza todas as vendas já lançadas em 20% de imposto (e recalcula
        // o líquido). Na próxima gravação dessa comissão, os 20% persistem.
        const standardized = standardizeCommissionTaxRate(commission);
        return { ...standardized, db_id: item.id, criado_em: item.created_at };
      });
      setCommissions(normalized);
    } finally {
      setTimeout(() => { isFetchingRef.current = false; }, 100);
    }
  }, [user]);

  const isGestorTaskDueOnDate = useCallback((task: GestorTask, checkDate: string): boolean => {
    if (!task.recurrence_pattern || task.recurrence_pattern.type === 'none') return task.due_date === checkDate;
    const taskCreationDate = new Date(task.created_at);
    const targetDate = new Date(checkDate);
    if (task.recurrence_pattern.type === 'daily') return targetDate >= taskCreationDate;
    if (task.recurrence_pattern.type === 'every_x_days' && task.recurrence_pattern.interval) {
      const interval = task.recurrence_pattern.interval;
      const diffDays = Math.ceil(Math.abs(targetDate.getTime() - taskCreationDate.getTime()) / (1000 * 60 * 60 * 24));
      return targetDate >= taskCreationDate && diffDays % interval === 0;
    }
    return false;
  }, []);

  // Notificações derivadas: aniversários do dia + pendências de contratação
  // da etapa atual de cada candidato, filtradas pelo papel do usuário logado
  // (gestor/admin veem as pendências do Gestor; secretaria, as da Secretaria).
  // Como são calculadas dos candidatos, somem sozinhas quando a etapa avança.
  const derivedNotifications = useMemo<Notification[]>(() => {
    if (!user || (user.role !== 'GESTOR' && user.role !== 'ADMIN' && user.role !== 'SECRETARIA')) {
      return [];
    }
    const derived: Notification[] = [];
    const today = new Date();
    const todaySuffix = `${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const todayIso = `${today.getFullYear()}-${todaySuffix}`;
    const teamInfoRoute = user.role === 'SECRETARIA' ? '/secretaria/team-info' : '/gestor/team-info';

    teamMembers.forEach(member => {
      if (member.isActive !== false && member.dateOfBirth?.trim() && member.notifyBirthday !== false && member.dateOfBirth.trim().slice(-5) === todaySuffix) {
        derived.push({
          id: `birthday-${member.id}-${todayIso}`,
          user_id: user.id,
          type: 'birthday',
          title: `Aniversário de ${member.name}!`,
          description: `Hoje é o aniversário de ${member.name}. Mande parabéns!`,
          date: todayIso,
          link: teamInfoRoute,
          isRead: false,
        });
      }
    });

    derived.push(...buildHiringPendingNotifications(candidates, hiringPipelineColumns, user.role, user.id));

    return derived;
  }, [user, teamMembers, candidates, hiringPipelineColumns]);

  const notifications = useMemo<Notification[]>(
    () => [...derivedNotifications, ...dbNotifications],
    [derivedNotifications, dbNotifications],
  );

  // Mantido para compatibilidade com a interface: as notificações derivadas
  // são recalculadas automaticamente a cada mudança de candidatos/equipe.
  const calculateNotifications = useCallback(() => undefined, []);

  const onMarkAsRead = useCallback((id: string) => {
    // Derivadas (pendências/aniversários) não são gravadas: somem quando a
    // pendência é resolvida, então marcar como lida não se aplica a elas.
    if (id.startsWith('hiring-pending-') || id.startsWith('birthday-')) return;
    setDbNotifications(prev => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    void supabase.from('notifications').update({ is_read: true }).eq('id', id);
  }, []);

  const onMarkAllAsRead = useCallback(() => {
    setDbNotifications(prev => prev.map((n) => ({ ...n, isRead: true })));
    if (user) {
      void supabase.from('notifications').update({ is_read: true }).eq('user_id', user.id).eq('is_read', false);
    }
  }, [user]);

  const fetchAppConfig = useCallback(async (effectiveGestorId: string) => {
    const { data: configRow, error: configError } = await supabase.from('app_config').select('data').eq('user_id', effectiveGestorId).maybeSingle();
    if (configError) throw configError;
    if (configRow && configRow.data) {
      const appConfigData = configRow.data;
      setChecklistStructure(appConfigData.checklistStructure || DEFAULT_STAGES);
      setConsultantGoalsStructure(appConfigData.consultantGoalsStructure || DEFAULT_GOALS);
      setInterviewStructure(appConfigData.interviewStructure || INITIAL_INTERVIEW_STRUCTURE);
      setTemplates(appConfigData.templates || {});
      setSalesOrigins(appConfigData.salesOrigins || DEFAULT_APP_CONFIG_DATA.salesOrigins);
      setHiringOrigins(appConfigData.hiringOrigins !== undefined ? appConfigData.hiringOrigins : DEFAULT_APP_CONFIG_DATA.hiringOrigins);
      setPvs(appConfigData.pvs || []);
      setBlackFridayCondition(appConfigData.blackFridayCondition || null);
      setMetricGoalModels({
        ouro: appConfigData.metricGoalModels?.ouro || {},
        prata: appConfigData.metricGoalModels?.prata || {},
        bronze: appConfigData.metricGoalModels?.bronze || {},
      });
      setConsultantGoalTiers(appConfigData.consultantGoalTiers || {});
      setHiringPipelineColumns(normalizeHiringPipelineColumns(appConfigData.hiringPipelineColumns));
      if (appConfigData.indicadorDefaultCommission) {
        setIndicadorDefaultCommission({
          indicadorRates: sanitizeIndicadorRates(appConfigData.indicadorDefaultCommission.indicadorRates),
          gestorRates: sanitizeIndicadorRates(appConfigData.indicadorDefaultCommission.gestorRates),
        });
      }
      setColdCallGoals(appConfigData.coldCallGoals || DEFAULT_COLD_CALL_GOALS);
      setColdCallConsultantGoals(appConfigData.coldCallConsultantGoals || {});
      setColdCallTutorial(appConfigData.coldCallTutorial || '');
      setWalletClients(Array.isArray(appConfigData.walletClients) ? appConfigData.walletClients : []);
      setTeamStructures(Array.isArray(appConfigData.teamStructures) ? appConfigData.teamStructures : []);
    }
  }, []);

  useEffect(() => {
    const fetchData = async (userId: string) => {
      setIsDataLoading(true);
      try {
        const effectiveGestorId = JOAO_GESTOR_AUTH_ID;
        setCrmOwnerUserId(effectiveGestorId);

        // Configuração e comissões em paralelo com as demais tabelas (antes eram
        // buscadas em sequência, segurando a liberação das telas).
        const configPromise = fetchAppConfig(effectiveGestorId);
        const commissionsPromise = refetchCommissions();
        // Evita rejeição não tratada caso uma das tabelas abaixo falhe antes do await final.
        configPromise.catch(() => undefined);
        commissionsPromise.catch(() => undefined);

        const safeFetch = async (table: string, options: any = {}) => {
          try {
            return await getAllFromTable(table, options);
          } catch (e: any) {
            if (e.code === 'PGRST116' || e.message?.includes('schema cache') || e.message?.includes('does not exist')) {
              console.warn(`Tabela ${table} não encontrada. Ignorando.`);
              return { data: [], error: null };
            }
            throw e;
          }
        };

        const [
          candidatesRes, materialsRes, cutoffRes,
          dailyChecklistsRes, dailyChecklistItemRes, dailyChecklistAssignmentsRes, dailyChecklistCompletionsRes,
          supportMaterialsV2Res, supportMaterialAssignmentsV2Res,
          gestorTasksRes, gestorTaskCompletionsRes, financialEntriesRes,
          formCadastrosRes, formFilesRes, notificationsRes, teamProductionGoalsRes, teamMembersRes,
          processesRes, processAttachmentsRes, contratosRes, dailyMetricsConfigRes,
          coldCallConsultantsRes,
          crmPipelinesRes, crmStagesRes, crmFieldsRes, crmLeadsRes
        ] = await Promise.all([
          safeFetch('candidates', { select: 'id, data, created_at, last_updated_at', filters: { user_id: effectiveGestorId } }),
          safeFetch('support_materials', { select: 'id, data', filters: { user_id: effectiveGestorId } }),
          safeFetch('cutoff_periods', { select: 'id, data', filters: { user_id: effectiveGestorId } }),
          safeFetch('daily_checklists', { filters: { user_id: effectiveGestorId } }),
          safeFetch('daily_checklist_items'),
          safeFetch('daily_checklist_assignments'),
          safeFetch('daily_checklist_completions'),
          safeFetch('support_materials_v2', { filters: { user_id: effectiveGestorId } }),
          safeFetch('support_material_assignments'),
          // Tarefas do gestor e das secretarias precisam ser carregadas juntas:
          // cada tela filtra apenas as tarefas do usuário correspondente.
          safeFetch('gestor_tasks'),
          safeFetch('gestor_task_completions', { filters: { user_id: effectiveGestorId } }),
          safeFetch('financial_entries', { filters: { user_id: userId } }),
          safeFetch('form_submissions', { select: 'id, submission_date, data, internal_notes, is_complete', filters: { user_id: effectiveGestorId }, orderBy: 'submission_date', ascending: false }),
          safeFetch('form_files'),
          safeFetch('notifications', { filters: { user_id: userId, is_read: false }, orderBy: 'created_at', ascending: false }),
          safeFetch('team_production_goals', { filters: { user_id: effectiveGestorId }, orderBy: 'start_date', ascending: false }),
          safeFetch('team_members', { select: 'id, data, cpf, user_id', filters: { user_id: effectiveGestorId } }),
          safeFetch('processes', { filters: { user_id: effectiveGestorId } }),
          safeFetch('process_attachments'),
          safeFetch('contratos', { orderBy: 'created_at', ascending: false }),
          safeFetch('daily_metrics_config', { orderBy: 'order_index' }),
          safeFetch('cold_call_consultants', { orderBy: 'name', ascending: true }),
          safeFetch('crm_pipelines', { filters: { user_id: effectiveGestorId } }),
          safeFetch('crm_stages', { filters: { user_id: effectiveGestorId }, orderBy: 'order_index' }),
          safeFetch('crm_fields', { filters: { user_id: effectiveGestorId } }),
          safeFetch('crm_leads', { filters: { user_id: effectiveGestorId } })
        ]);

        if (!candidatesRes.error) {
          const normalizedCandidates = (candidatesRes.data || []).map(item => {
            const candidateData = item.data as Candidate;
            return {
              ...candidateData,
              id: (item.data as any).id || crypto.randomUUID(),
              db_id: item.id,
              createdAt: item.created_at,
              lastUpdatedAt: item.last_updated_at,
              pipelineStageKey: getCandidateStageKey(candidateData),
            };
          });
          setCandidates(normalizedCandidates);
        }

        if (!teamMembersRes.error) {
          const normalizedTeamMembers = (teamMembersRes.data || []).map(item =>
            normalizeTeamMemberRecord(item as { id: string; cpf?: string; user_id?: string; data: any }),
          );
          setTeamMembers(normalizedTeamMembers);
        }

        if (!materialsRes.error) setSupportMaterials(materialsRes.data?.map(item => ({ ...(item.data as SupportMaterial), db_id: item.id })) || []);
        if (!cutoffRes.error) setCutoffPeriods(cutoffRes.data?.map(item => ({ ...(item.data as CutoffPeriod), db_id: item.id })) || []);
        if (!dailyChecklistsRes.error) setDailyChecklists(dailyChecklistsRes.data || []);
        if (!dailyChecklistItemRes.error) setDailyChecklistItem(dailyChecklistItemRes.data || []);
        if (!dailyChecklistAssignmentsRes.error) setDailyChecklistAssignments(dailyChecklistAssignmentsRes.data || []);
        if (!dailyChecklistCompletionsRes.error) setDailyChecklistCompletions(dailyChecklistCompletionsRes.data || []);
        if (!supportMaterialsV2Res.error) setSupportMaterialsV2(supportMaterialsV2Res.data || []);
        if (!supportMaterialAssignmentsV2Res.error) setSupportMaterialAssignments(supportMaterialAssignmentsV2Res.data || []);
        if (!gestorTasksRes.error) setGestorTasks(gestorTasksRes.data || []);
        if (!gestorTaskCompletionsRes.error) setGestorTaskCompletions(gestorTaskCompletionsRes.data || []);
        if (!financialEntriesRes.error) setFinancialEntries(financialEntriesRes.data?.map((entry: any) => ({ id: entry.id, db_id: entry.id, user_id: entry.user_id, entry_date: entry.entry_date, type: entry.type, description: entry.description, amount: parseFloat(entry.amount), created_at: entry.created_at })) || []);
        if (!formCadastrosRes.error) setFormCadastros(formCadastrosRes.data || []);
        if (!formFilesRes.error) setFormFiles(formFilesRes.data || []);
        if (!notificationsRes.error) setDbNotifications((notificationsRes.data || []).map((n: any) => ({
          id: n.id,
          user_id: n.user_id,
          type: n.type,
          title: n.title,
          description: n.description,
          date: n.date,
          link: n.link || undefined,
          isRead: n.is_read ?? n.isRead ?? false,
        })));
        if (!teamProductionGoalsRes.error) setTeamProductionGoals(teamProductionGoalsRes.data || []);
        
        if (!processesRes.error) {
          const allAttachments = processAttachmentsRes.data || [];
          const normalizedProcesses = (processesRes.data || []).map(p => ({
            ...p,
            attachments: allAttachments.filter(a => a.process_id === p.id)
          }));
          setProcesses(normalizedProcesses);
        }

        if (!contratosRes.error) setContratos(contratosRes.data || []);
        if (!dailyMetricsConfigRes.error) setDailyMetricsConfig(dailyMetricsConfigRes.data || []);
        if (!coldCallConsultantsRes.error) setColdCallConsultants((coldCallConsultantsRes.data || []) as ColdCallConsultant[]);

        // CRM (pipelines/etapas/campos/leads): sem isto o estado voltava vazio
        // a cada abertura e o kanban pedia para "refazer" o pipeline.
        if (!crmPipelinesRes.error) setCrmPipelines((crmPipelinesRes.data || []) as any);
        if (!crmStagesRes.error) setCrmStages((crmStagesRes.data || []) as any);
        if (!crmFieldsRes.error) setCrmFields((crmFieldsRes.data || []) as any);
        if (!crmLeadsRes.error) setCrmLeads((crmLeadsRes.data || []) as any);

        await Promise.all([configPromise, commissionsPromise]);

        // Carregamento adiado em segundo plano: tabelas grandes que não são
        // necessárias para abrir o app (Cold Call tem 18 mil+ linhas e era o
        // maior custo do login). As telas dessas áreas recebem os dados
        // assim que chegam, sem bloquear a abertura.
        void (async () => {
          try {
            const [onboardingRes, templateVideosRes, coldCallLeadsRes, coldCallLogsRes] = await Promise.all([
              safeFetch('onboarding_sessions', { select: '*, videos:onboarding_videos(*)' }),
              safeFetch('onboarding_video_templates', { orderBy: 'order', ascending: true }),
              safeFetch('cold_call_leads'),
              safeFetch('cold_call_logs', { orderBy: 'created_at', ascending: false }),
            ]);
            if (!onboardingRes.error) setOnboardingSessions((onboardingRes.data as any[])?.map(s => ({ ...s, videos: [...(s.videos || [])].sort((a: any, b: any) => a.order - b.order) })) || []);
            if (!templateVideosRes.error) setOnboardingTemplateVideos(templateVideosRes.data || []);
            if (!coldCallLeadsRes.error) setColdCallLeads((coldCallLeadsRes.data || []) as ColdCallLead[]);
            if (!coldCallLogsRes.error) setColdCallLogs((coldCallLogsRes.data || []) as ColdCallLog[]);
          } catch (deferredError) {
            console.warn('[AppContext] Erro no carregamento adiado (Cold Call/Onboarding):', deferredError);
          }
        })();
      } catch (error: any) {
        console.error(`Erro crítico ao carregar dados: ${error.message}`);
        resetLocalState();
      } finally {
        setIsDataLoading(false);
      }
    };

    if (user && user.id !== fetchedUserIdRef.current) {
      fetchedUserIdRef.current = user.id;
      fetchData(user.id);
    } else if (!user) {
      fetchedUserIdRef.current = null;
      resetLocalState();
    }
  }, [user?.id, refetchCommissions, fetchAppConfig, resetLocalState, parseDbCurrency]);

  const addCandidate = useCallback(async (candidate: Omit<Candidate, 'id' | 'createdAt' | 'db_id'>) => {
    if (!user) throw new Error("Usuário não autenticado.");
    const candidateDataWithCreator = { ...candidate, createdBy: user.id };
    const { data, error } = await supabase.from('candidates').insert({ user_id: JOAO_GESTOR_AUTH_ID, data: candidateDataWithCreator }).select().single();
    if (error) throw error;
    const newCandidate = { ...candidateDataWithCreator, id: (data.data as any).id || crypto.randomUUID(), db_id: data.id, createdAt: data.created_at } as Candidate;
    setCandidates(prev => [newCandidate, ...prev]);
    return newCandidate;
  }, [user]);

  const updateCandidate = useCallback(async (id: string, updates: Partial<Candidate>) => {
    const candidate = candidates.find(c => c.id === id || c.db_id === id);
    if (!candidate) return;
    const dbId = candidate.db_id || id;
    const updatedData = { ...candidate, ...updates };
    const now = new Date().toISOString();
    setCandidates(prev => prev.map(c => (c.id === id || c.db_id === id) ? { ...c, ...updatedData, lastUpdatedAt: now } : c));
    const dataToSave = { ...updatedData };
    delete (dataToSave as any).db_id;
    delete (dataToSave as any).createdAt;
    const { error } = await supabase.from('candidates').update({ data: dataToSave }).eq('id', dbId);
    if (error) {
      toast.error(`Erro ao atualizar checklist: ${error.message}`);
      setCandidates(prev => prev.map(c => (c.id === id || c.db_id === id) ? candidate : c));
    }
  }, [candidates]);

  const deleteCandidate = useCallback(async (id: string) => {
    const candidate = candidates.find(c => c.id === id || c.db_id === id);
    if (!candidate) return;
    const dbId = candidate.db_id || id;
    const localId = candidate.id;
    const { error } = await supabase.from('candidates').delete().eq('id', dbId);
    if (error) throw error;
    setCandidates(prev => prev.filter(c => c.db_id !== dbId && c.id !== localId));
  }, [candidates]);

  const toggleChecklistItem = useCallback(async (candidateId: string, itemId: string) => {
    const candidate = candidates.find(c => c.id === candidateId);
    if (!candidate) return;
    const currentProgress = candidate.checklistProgress || {};
    const currentState = currentProgress[itemId] || { completed: false };
    const newProgress = { ...currentProgress, [itemId]: { ...currentState, completed: !currentState.completed } };
    setCandidates(prev => prev.map(c => (c.id === candidateId || c.db_id === candidateId) ? { ...c, checklistProgress: newProgress } : c));
    const dbId = candidate.db_id || candidate.id;
    const { error } = await supabase.from('candidates').update({ data: { ...candidate, checklistProgress: newProgress } }).eq('id', dbId);
    if (error) {
      toast.error(`Erro ao atualizar checklist: ${error.message}`);
      setCandidates(prev => prev.map(c => (c.id === candidateId || c.db_id === candidateId) ? { ...c, checklistProgress: currentProgress } : c));
    }
  }, [candidates]);

  const addHiringPipelineColumn = useCallback((column: Omit<HiringPipelineColumn, 'id'>) => {
    const newColumns = [...hiringPipelineColumns, { ...column, id: crypto.randomUUID() }];
    setHiringPipelineColumns(newColumns);
    updateConfig({ hiringPipelineColumns: newColumns });
  }, [hiringPipelineColumns, updateConfig]);

  const updateHiringPipelineColumn = useCallback((columnId: string, updates: Partial<HiringPipelineColumn>) => {
    const newColumns = hiringPipelineColumns.map(column => column.id === columnId ? { ...column, ...updates } : column);
    setHiringPipelineColumns(newColumns);
    updateConfig({ hiringPipelineColumns: newColumns });
  }, [hiringPipelineColumns, updateConfig]);

  const deleteHiringPipelineColumn = useCallback((columnId: string) => {
    const newColumns = hiringPipelineColumns.filter(column => column.id !== columnId);
    setHiringPipelineColumns(newColumns);
    updateConfig({ hiringPipelineColumns: newColumns });
  }, [hiringPipelineColumns, updateConfig]);

  const moveHiringPipelineColumn = useCallback((columnId: string, direction: 'left' | 'right') => {
    const index = hiringPipelineColumns.findIndex(column => column.id === columnId);
    if (index === -1) return;
    const targetIndex = direction === 'left' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= hiringPipelineColumns.length) return;
    const newColumns = [...hiringPipelineColumns];
    [newColumns[index], newColumns[targetIndex]] = [newColumns[targetIndex], newColumns[index]];
    setHiringPipelineColumns(newColumns);
    updateConfig({ hiringPipelineColumns: newColumns });
  }, [hiringPipelineColumns, updateConfig]);

  const resetHiringPipelineColumnsToDefault = useCallback(() => {
    setHiringPipelineColumns(DEFAULT_HIRING_PIPELINE_COLUMNS);
    updateConfig({ hiringPipelineColumns: DEFAULT_HIRING_PIPELINE_COLUMNS });
  }, [updateConfig]);

  const addCrmLead = useCallback(async (lead: Omit<CrmLead, 'id' | 'created_at' | 'updated_at' | 'user_id' | 'created_by' | 'updated_by'>) => {
    if (!user || !crmOwnerUserId) throw new Error("User not authenticated or CRM Owner not set.");
    const { data, error } = await supabase.from('crm_leads').insert({ ...lead, user_id: crmOwnerUserId, created_by: user.id }).select().single();
    if (error) throw error;
    const newLead = {
      id: data.id, consultant_id: data.consultant_id, stage_id: data.stage_id, user_id: data.user_id, name: data.name, data: data.data,
      created_at: data.created_at, updated_at: data.updated_at, created_by: data.created_by, updated_by: data.updated_by,
      proposal_value: parseDbCurrency(data.proposal_value) || undefined, proposal_closing_date: data.proposal_closing_date,
      sold_credit_value: parseDbCurrency(data.sold_credit_value) || undefined, sold_group: data.sold_group, sold_quota: data.sold_quota, sale_date: data.sale_date
    };
    setCrmLeads(prev => [newLead, ...prev]);
    return newLead;
  }, [user, crmOwnerUserId, parseDbCurrency]);

  const updateCrmLead = useCallback(async (id: string, updates: Partial<CrmLead>) => {
    const { data, error } = await supabase.from('crm_leads').update({ ...updates, updated_by: user!.id }).eq('id', id).select().single();
    if (error) throw error;
    const updatedLead = {
      id: data.id, consultant_id: data.consultant_id, stage_id: data.stage_id, user_id: data.user_id, name: data.name, data: data.data,
      created_at: data.created_at, updated_at: data.updated_at, created_by: data.created_by, updated_by: data.updated_by,
      proposal_value: parseDbCurrency(data.proposal_value) || undefined, proposal_closing_date: data.proposal_closing_date,
      sold_credit_value: parseDbCurrency(data.sold_credit_value) || undefined, sold_group: data.sold_group, sold_quota: data.sold_quota, sale_date: data.sale_date
    };
    setCrmLeads(prev => prev.map(l => l.id === id ? updatedLead : l));
    return updatedLead;
  }, [user, parseDbCurrency]);

  const deleteCrmLead = useCallback(async (id: string) => {
    const { error } = await supabase.from('crm_leads').delete().eq('id', id).eq('user_id', JOAO_GESTOR_AUTH_ID);
    if (error) throw error;
    setCrmLeads(prev => prev.filter(l => l.id !== id));
  }, []);

  const addProcess = useCallback(async (processData: Omit<Process, 'id' | 'user_id' | 'created_at' | 'updated_at'>, filesToAdd?: { file: File, type: string }[], linksToAdd?: { url: string, type: string }[], coverFile?: File) => {
    if (!user) throw new Error("User not authenticated.");
    const { attachments: _, ...cleanData } = processData as any;
    const dataToInsert = { ...cleanData, user_id: user.id };
    const { data: process, error } = await supabase.from('processes').insert(dataToInsert).select().single();
    if (error) throw error;
    const attachments: ProcessAttachment[] = [];
    if (coverFile) {
      const formData = new FormData();
      formData.append('file', coverFile);
      formData.append('processId', process.id);
      formData.append('assetType', 'cover');
      const { data: coverResult, error: coverError } = await supabase.functions.invoke('upload-process-assets', { body: formData });
      if (coverError || coverResult.error) {
        console.error("Cover upload via Edge Function failed:", coverError || coverResult.error);
      } else {
        const { error: updateCoverError } = await supabase.from('processes').update({ cover_url: coverResult.publicUrl }).eq('id', process.id);
        if (updateCoverError) console.error("Failed to update process with cover URL:", updateCoverError);
        else process.cover_url = coverResult.publicUrl;
      }
    }
    if (filesToAdd && filesToAdd.length > 0) {
      for (const item of filesToAdd) {
        const formData = new FormData();
        formData.append('file', item.file);
        formData.append('processId', process.id);
        formData.append('assetType', 'attachment');
        formData.append('attachmentType', item.type);
        const { data: attachResult, error: attachError } = await supabase.functions.invoke('upload-process-assets', { body: formData });
        if (attachError || attachResult.error) {
          console.error(`Attachment upload failed for ${item.file.name}:`, attachError || attachResult.error);
        } else if (attachResult.attachment) {
          attachments.push(attachResult.attachment);
        }
      }
    }
    if (linksToAdd && linksToAdd.length > 0) {
      for (const item of linksToAdd) {
        const { data: attachment, error: attachError } = await supabase.from('process_attachments').insert({ process_id: process.id, file_url: item.url, file_type: 'link', file_name: 'Link Externo' }).select().single();
        if (!attachError && attachment) attachments.push(attachment);
      }
    }
    const newProcess = { ...process, attachments };
    setProcesses(prev => [newProcess, ...prev].sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()));
    return newProcess;
  }, [user]);

const updateProcess = useCallback(async (id: string, updates: Partial<Process>, filesToAdd?: { file: File, type: string }[], linksToAdd?: { url: string, type: string }[], coverFile?: File) => {
    if (!user) throw new Error("User not authenticated.");
    const updatesPayload: Partial<Process> = {
      title: updates.title,
      description: updates.description,
      content: updates.content,
      type: updates.type,
    };
    if (coverFile) {
      const formData = new FormData();
      formData.append('file', coverFile);
      formData.append('processId', id);
      formData.append('assetType', 'cover');
      const { data: coverResult, error: coverError } = await supabase.functions.invoke('upload-process-assets', { body: formData });
      if (coverError || coverResult.error) {
        throw new Error(`Falha no upload da imagem de capa: ${coverError?.message || coverResult.error}`);
      }
      updatesPayload.cover_url = coverResult.publicUrl;
    } else if (updates.cover_url === null) {
      updatesPayload.cover_url = null;
    }
    const { data: process, error } = await supabase.from('processes').update(updatesPayload).eq('id', id).select().single();
    if (error) {
      console.error("Process update error:", error);
      throw new Error(`Falha ao atualizar o processo: ${error.message}`);
    }
    if (filesToAdd && filesToAdd.length > 0) {
      for (const item of filesToAdd) {
        const formData = new FormData();
        formData.append('file', item.file);
        formData.append('processId', id);
        formData.append('assetType', 'attachment');
        formData.append('attachmentType', item.type);
        const { error: attachError } = await supabase.functions.invoke('upload-process-assets', { body: formData });
        if (attachError) console.error(`Attachment upload failed for ${item.file.name}:`, attachError);
      }
    }
    if (linksToAdd && linksToAdd.length > 0) {
      for (const item of linksToAdd) {
        await supabase.from('process_attachments').insert({ process_id: id, file_url: item.url, file_type: 'link', file_name: 'Link Externo' });
      }
    }
    const { data: allAttachments } = await supabase.from('process_attachments').select('*').eq('process_id', id);
    const updatedProcess = { ...process, attachments: allAttachments || [] };
    setProcesses(prev => prev.map(p => p.id === id ? updatedProcess : p).sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()));
    return updatedProcess;
  }, [user]);

  const deleteProcess = useCallback(async (id: string) => {
    const { error } = await supabase.from('processes').delete().eq('id', id);
    if (error) throw error;
    setProcesses(prev => prev.filter(p => p.id !== id));
  }, []);

  const deleteProcessAttachment = useCallback(async (attachmentId: string) => {
    const { error } = await supabase.from('process_attachments').delete().eq('id', attachmentId);
    if (error) throw error;
    setProcesses(prev => prev.map(p => ({
      ...p,
      attachments: p.attachments?.filter(a => a.id !== attachmentId)
    })));
  }, []);

  const addContrato = useCallback(async (file: File, displayName: string) => {
    if (!user) throw new Error("Usuário não autenticado.");
    const sanitized = sanitizeFilename(file.name);
    const path = `${Date.now()}-${sanitized}`;
    const { error: uploadError } = await supabase.storage.from('contratos').upload(path, file);
    if (uploadError) throw uploadError;
    const { data, error } = await supabase.from('contratos').insert({
      file_name: file.name,
      display_name: displayName,
      file_path: path,
      file_type: file.type,
      uploaded_by: user.id,
    }).select().single();
    if (error) throw error;
    setContratos(prev => [data, ...prev]);
    return data;
  }, [user]);

  const deleteContrato = useCallback(async (id: string, filePath: string) => {
    const { error: storageError } = await supabase.storage.from('contratos').remove([filePath]);
    if (storageError) console.error("Erro ao remover arquivo do storage:", storageError);
    const { error } = await supabase.from('contratos').delete().eq('id', id);
    if (error) throw error;
    setContratos(prev => prev.filter(c => c.id !== id));
  }, []);

  const addChecklistStage = useCallback((title: string, description: string) => {
    const newStructure = [...checklistStructure, { id: crypto.randomUUID(), title, description, items: [] }];
    setChecklistStructure(newStructure); updateConfig({ checklistStructure: newStructure });
  }, [checklistStructure, updateConfig]);

  const updateChecklistStage = useCallback((stageId: string, updates: Partial<ChecklistStage>) => {
    const newStructure = checklistStructure.map(stage => stage.id === stageId ? { ...stage, ...updates } : stage);
    setChecklistStructure(newStructure); updateConfig({ checklistStructure: newStructure });
  }, [checklistStructure, updateConfig]);

  const deleteChecklistStage = useCallback((stageId: string) => {
    const newStructure = checklistStructure.filter(stage => stage.id !== stageId);
    setChecklistStructure(newStructure); updateConfig({ checklistStructure: newStructure });
  }, [checklistStructure, updateConfig]);

  const moveChecklistStage = useCallback((stageId: string, direction: 'up' | 'down') => {
    const index = checklistStructure.findIndex(s => s.id === stageId);
    if (index === -1) return;
    const newStructure = [...checklistStructure];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex >= 0 && targetIndex < newStructure.length) {
      [newStructure[index], newStructure[targetIndex]] = [newStructure[targetIndex], newStructure[index]];
      setChecklistStructure(newStructure); updateConfig({ checklistStructure: newStructure });
    }
  }, [checklistStructure, updateConfig]);

  const addChecklistItem = useCallback((stageId: string, label: string, responsibleRole?: 'GESTOR' | 'SECRETARIA') => {
    const newStructure = checklistStructure.map(stage => stage.id === stageId ? { ...stage, items: [...stage.items, { id: crypto.randomUUID(), label, responsibleRole }] } : stage);
    setChecklistStructure(newStructure); updateConfig({ checklistStructure: newStructure });
  }, [checklistStructure, updateConfig]);

  const updateChecklistItem = useCallback((stageId: string, itemId: string, updates: Partial<ChecklistItem>) => {
    const newStructure = checklistStructure.map(stage => stage.id !== stageId ? stage : { ...stage, items: stage.items.map(item => (item.id === itemId ? { ...item, ...updates } : item)) });
    setChecklistStructure(newStructure); updateConfig({ checklistStructure: newStructure });
    return Promise.resolve({} as any);
  }, [checklistStructure, updateConfig]);

  const deleteChecklistItem = useCallback((stageId: string, itemId: string) => {
    const newStructure = checklistStructure.map(stage => stage.id === stageId ? { ...stage, items: stage.items.filter(item => item.id !== itemId) } : stage);
    setChecklistStructure(newStructure); updateConfig({ checklistStructure: newStructure });
  }, [checklistStructure, updateConfig]);

  const moveChecklistItem = useCallback((stageId: string, itemId: string, direction: 'up' | 'down') => {
    const newStructure = checklistStructure.map(stage => {
      if (stage.id === stageId) {
        const index = stage.items.findIndex(i => i.id === itemId);
        if (index === -1) return stage;
        const newItems = [...stage.items];
        const targetIndex = direction === 'up' ? index - 1 : index + 1;
        if (targetIndex >= 0 && targetIndex < newItems.length) [newItems[index], newItems[targetIndex]] = [newItems[targetIndex], newItems[index]];
        return { ...stage, items: newItems };
      }
      return stage;
    });
    setChecklistStructure(newStructure); updateConfig({ checklistStructure: newStructure });
  }, [checklistStructure, updateConfig]);

  const resetChecklistToDefault = useCallback(() => { setChecklistStructure(DEFAULT_STAGES); updateConfig({ checklistStructure: DEFAULT_STAGES }); }, [updateConfig]);

  const addCutoffPeriod = useCallback(async (period: Omit<CutoffPeriod, 'id' | 'db_id'>) => {
    const { data, error } = await supabase.from('cutoff_periods').insert({ user_id: JOAO_GESTOR_AUTH_ID, data: period }).select().single();
    if (error) throw error;
    setCutoffPeriods(prev => [...prev, { ...period, id: (period as any).id || crypto.randomUUID(), db_id: data.id }]);
  }, []);

  const updateCutoffPeriod = useCallback(async (id: string, updates: Partial<CutoffPeriod>) => {
    const { error } = await supabase.from('cutoff_periods').update({ data: updates }).eq('id', id);
    if (error) throw error;
    setCutoffPeriods(prev => prev.map(p => p.db_id === id ? { ...p, ...updates } : p));
  }, []);

  const deleteCutoffPeriod = useCallback(async (id: string) => {
    const { error } = await supabase.from('cutoff_periods').delete().eq('id', id);
    if (error) throw error;
    setCutoffPeriods(prev => prev.filter(p => p.db_id !== id));
  }, []);

  const addOnlineOnboardingSession = useCallback(async (consultantName: string) => {
    const { data: session, error: sessionError } = await supabase.from('onboarding_sessions').insert({ user_id: JOAO_GESTOR_AUTH_ID, consultant_name: consultantName }).select().single();
    if (sessionError) throw sessionError;
    const videosToInsert = onboardingTemplateVideos.map(v => ({ session_id: session.id, title: v.title, video_url: v.video_url, order: v.order, is_completed: false }));
    const { data: videos, error: videosError } = await supabase.from('onboarding_videos').insert(videosToInsert).select();
    if (videosError) throw videosError;
    setOnboardingSessions(prev => [...prev, { ...session, videos: videos || [] }]);
  }, [onboardingTemplateVideos]);

  const deleteOnlineOnboardingSession = useCallback(async (sessionId: string) => {
    const { error } = await supabase.from('onboarding_sessions').delete().eq('id', sessionId);
    if (error) throw error;
    setOnboardingSessions(prev => prev.filter(s => s.id !== sessionId));
  }, []);

  const addVideoToTemplate = useCallback(async (title: string, video_url: string) => {
    const order = onboardingTemplateVideos.length > 0 ? Math.max(...onboardingTemplateVideos.map(v => v.order)) + 1 : 1;
    const { data, error } = await supabase.from('onboarding_video_templates').insert({ user_id: JOAO_GESTOR_AUTH_ID, title, video_url, order }).select().single();
    if (error) throw error;
    setOnboardingTemplateVideos(prev => [...prev, data]);
  }, [onboardingTemplateVideos]);

  const deleteVideoFromTemplate = useCallback(async (videoId: string) => {
    const { error } = await supabase.from('onboarding_video_templates').delete().eq('id', videoId);
    if (error) throw error;
    setOnboardingTemplateVideos(prev => prev.filter(v => v.id !== videoId));
  }, []);

  const addDailyChecklist = useCallback(async (title: string) => {
    const { data, error } = await supabase.from('daily_checklists').insert({ user_id: JOAO_GESTOR_AUTH_ID, title }).select().single();
    if (error) throw error; setDailyChecklists(prev => [...prev, data]); return data;
  }, []);

  const updateDailyChecklist = useCallback(async (id: string, updates: Partial<DailyChecklist>) => {
    const { data, error } = await supabase.from('daily_checklists').update(updates).eq('id', id).select().single();
    if (error) throw error; setDailyChecklists(prev => prev.map(c => c.id === id ? data : c)); return data;
  }, []);

  const deleteDailyChecklist = useCallback(async (id: string) => {
    const { error } = await supabase.from('daily_checklists').delete().eq('id', id);
    if (error) throw error; setDailyChecklists(prev => prev.filter(c => c.id !== id));
  }, []);

  const addDailyChecklistItem = useCallback(async (daily_checklist_id: string, text: string, order_index: number, resource?: DailyChecklistItemResource, audioFile?: File, imageFile?: File) => {
    let finalResource = resource;
    if (audioFile || imageFile) {
      const uploadFile = async (file: File, prefix: string) => {
        const sanitized = sanitizeFilename(file.name);
        const path = `checklist_resources/${Date.now()}-${prefix}-${sanitized}`;
        const { error: uploadError } = await supabase.storage.from('form_uploads').upload(path, file);
        if (uploadError) throw uploadError;
        return supabase.storage.from('form_uploads').getPublicUrl(path).data.publicUrl;
      };
      if (resource?.type === 'text_audio' && audioFile) {
        const url = await uploadFile(audioFile, 'audio');
        finalResource = { ...resource, content: { ...(resource.content as any), audioUrl: url } };
      } else if (resource?.type === 'text_audio_image') {
        let audioUrl = (resource.content as any).audioUrl;
        let imageUrl = (resource.content as any).imageUrl;
        if (audioFile) audioUrl = await uploadFile(audioFile, 'audio');
        if (imageFile) imageUrl = await uploadFile(imageFile, 'image');
        finalResource = { ...resource, content: { ...(resource.content as any), audioUrl, imageUrl } };
      } else if ((resource?.type === 'image' || resource?.type === 'pdf' || resource?.type === 'audio') && imageFile) {
        const url = await uploadFile(imageFile, resource.type);
        finalResource = { ...resource, content: url };
      }
    }
    const { data, error } = await supabase.from('daily_checklist_items').insert({ daily_checklist_id, text, order_index, resource: finalResource }).select().single();
    if (error) throw error; setDailyChecklistItem(prev => [...prev, data]); return data;
  }, []);

  const updateDailyChecklistItem = useCallback(async (id: string, updates: Partial<DailyChecklistItem>, audioFile?: File, imageFile?: File) => {
    let finalResource = updates.resource;
    if (audioFile || imageFile) {
      const uploadFile = async (file: File, prefix: string) => {
        const sanitized = sanitizeFilename(file.name);
        const path = `checklist_resources/${Date.now()}-${prefix}-${sanitized}`;
        const { error: uploadError } = await supabase.storage.from('form_uploads').upload(path, file);
        if (uploadError) throw uploadError;
        return supabase.storage.from('form_uploads').getPublicUrl(path).data.publicUrl;
      };
      if (updates.resource?.type === 'text_audio' && audioFile) {
        const url = await uploadFile(audioFile, 'audio');
        finalResource = { ...updates.resource, content: { ...(updates.resource.content as any), audioUrl: url } };
      } else if (updates.resource?.type === 'text_audio_image') {
        let audioUrl = (updates.resource.content as any).audioUrl;
        let imageUrl = (updates.resource.content as any).imageUrl;
        if (audioFile) audioUrl = await uploadFile(audioFile, 'audio');
        if (imageFile) imageUrl = await uploadFile(imageFile, 'image');
        finalResource = { ...updates.resource, content: { ...(updates.resource.content as any), audioUrl, imageUrl } };
      } else if ((updates.resource?.type === 'image' || updates.resource?.type === 'pdf' || updates.resource?.type === 'audio') && imageFile) {
        const url = await uploadFile(imageFile, updates.resource.type);
        finalResource = { ...updates.resource, content: url };
      }
    }
    const { data, error } = await supabase.from('daily_checklist_items').update({ ...updates, resource: finalResource }).eq('id', id).select().single();
    if (error) throw error; setDailyChecklistItem(prev => prev.map(i => i.id === id ? data : i)); return data;
  }, []);

  const deleteDailyChecklistItem = useCallback(async (id: string) => {
    const { error } = await supabase.from('daily_checklist_items').delete().eq('id', id);
    if (error) throw error; setDailyChecklistItem(prev => prev.filter(i => i.id !== id));
  }, []);

  const moveDailyChecklistItem = useCallback(async (checklistId: string, itemId: string, direction: 'up' | 'down') => {
    const items = dailyChecklistItems.filter(i => i.daily_checklist_id === checklistId).sort((a, b) => a.order_index - b.order_index);
    const index = items.findIndex(i => i.id === itemId);
    if (index === -1) return;
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= items.length) return;
    const itemA = items[index]; const itemB = items[targetIndex];
    const { error } = await supabase.from('daily_checklist_items').update({ order_index: itemB.order_index }).eq('id', itemA.id);
    if (error) throw error;
    const { error: error2 } = await supabase.from('daily_checklist_items').update({ order_index: itemA.order_index }).eq('id', itemB.id);
    if (error2) throw error2;
    setDailyChecklistItem(prev => prev.map(i => i.id === itemA.id ? { ...i, order_index: itemB.order_index } : i.id === itemB.id ? { ...i, order_index: itemA.order_index } : i));
  }, [dailyChecklistItems]);

  const assignDailyChecklistToConsultant = useCallback(async (daily_checklist_id: string, consultant_id: string) => {
    const { data, error } = await supabase.from('daily_checklist_assignments').insert({ daily_checklist_id, consultant_id }).select().single();
    if (error) throw error; setDailyChecklistAssignments(prev => [...prev, data]); return data;
  }, []);

  const unassignDailyChecklistFromConsultant = useCallback(async (daily_checklist_id: string, consultant_id: string) => {
    const { error } = await supabase.from('daily_checklist_assignments').delete().eq('daily_checklist_id', daily_checklist_id).eq('consultant_id', consultant_id);
    if (error) throw error; setDailyChecklistAssignments(prev => prev.filter(a => !(a.daily_checklist_id === daily_checklist_id && a.consultant_id === consultant_id)));
  }, []);

  const toggleDailyChecklistCompletion = useCallback(async (daily_checklist_item_id: string, date: string, done: boolean, consultant_id: string) => {
    if (done) {
      const { data, error } = await supabase.from('daily_checklist_completions').insert({ daily_checklist_item_id, consultant_id, date, done: true }).select().single();
      if (error) throw error; setDailyChecklistCompletions(prev => [...prev, data]);
    } else {
      const { error } = await supabase.from('daily_checklist_completions').delete().eq('daily_checklist_item_id', daily_checklist_item_id).eq('consultant_id', consultant_id).eq('date', date);
      if (error) throw error; setDailyChecklistCompletions(prev => prev.filter(c => !(c.daily_checklist_item_id === daily_checklist_item_id && c.consultant_id === consultant_id && c.date === date)));
    }
  }, []);

  const addWeeklyTarget = useCallback(async (target: Omit<WeeklyTarget, 'id' | 'user_id' | 'created_at'>) => {
    const { data, error } = await supabase.from('weekly_targets').insert({ ...target, user_id: JOAO_GESTOR_AUTH_ID }).select().single();
    if (error) throw error; setWeeklyTargets(prev => [...prev, data]); return data;
  }, []);

  const updateWeeklyTarget = useCallback(async (id: string, updates: Partial<WeeklyTarget>) => {
    const { data, error } = await supabase.from('weekly_targets').update(updates).eq('id', id).select().single();
    if (error) throw error; setWeeklyTargets(prev => prev.map(t => t.id === id ? data : t)); return data;
  }, []);

  const deleteWeeklyTarget = useCallback(async (id: string) => {
    const { error } = await supabase.from('weekly_targets').delete().eq('id', id);
    if (error) throw error; setWeeklyTargets(prev => prev.filter(t => t.id !== id));
  }, []);

  const addWeeklyTargetItem = useCallback(async (item: Omit<WeeklyTargetItem, 'id' | 'created_at'>) => {
    const { data, error } = await supabase.from('weekly_target_items').insert(item).select().single();
    if (error) throw error; setWeeklyTargetItems(prev => [...prev, data]); return data;
  }, []);

  const updateWeeklyTargetItem = useCallback(async (id: string, updates: Partial<WeeklyTargetItem>) => {
    const { data, error } = await supabase.from('weekly_target_items').update(updates).eq('id', id).select().single();
    if (error) throw error; setWeeklyTargetItems(prev => prev.map(i => i.id === id ? data : i)); return data;
  }, []);

  const deleteWeeklyTargetItem = useCallback(async (id: string) => {
    const { error } = await supabase.from('weekly_target_items').delete().eq('id', id);
    if (error) throw error; setWeeklyTargetItems(prev => prev.filter(i => i.id !== id));
  }, []);

  const updateWeeklyTargetItemOrder = useCallback(async (orderedItems: WeeklyTargetItem[]) => {
    const updates = orderedItems.map((item, index) => supabase.from('weekly_target_items').update({ order_index: index }).eq('id', item.id));
    await Promise.all(updates);
    const { data } = await supabase.from('weekly_target_items').select('*').order('order_index');
    setWeeklyTargetItems(data || []);
  }, []);

  const assignWeeklyTargetToConsultant = useCallback(async (weekly_target_id: string, consultant_id: string) => {
    const { data, error } = await supabase.from('weekly_target_assignments').insert({ weekly_target_id, consultant_id }).select().single();
    if (error) throw error; setWeeklyTargetAssignments(prev => [...prev, data]); return data;
  }, []);

  const unassignWeeklyTargetFromConsultant = useCallback(async (weekly_target_id: string, consultant_id: string) => {
    const { error } = await supabase.from('weekly_target_assignments').delete().eq('weekly_target_id', weekly_target_id).eq('consultant_id', consultant_id);
    if (error) throw error; setWeeklyTargetAssignments(prev => prev.filter(a => !(a.weekly_target_id === weekly_target_id && a.consultant_id === consultant_id)));
  }, []);

  const addMetricLog = useCallback(async (log: Omit<MetricLog, 'id' | 'created_at'>) => {
    const { data, error } = await supabase.from('metric_logs').insert(log).select().single();
    if (error) throw error; setMetricLogs(prev => [...prev, data]); return data;
  }, []);

  const updateMetricLog = useCallback(async (id: string, updates: Partial<MetricLog>) => {
    const { data, error } = await supabase.from('metric_logs').update(updates).eq('id', id).select().single();
    if (error) throw error; setMetricLogs(prev => prev.map(l => l.id === id ? data : l)); return data;
  }, []);

  const deleteMetricLog = useCallback(async (id: string) => {
    const { error } = await supabase.from('metric_logs').delete().eq('id', id);
    if (error) throw error; setMetricLogs(prev => prev.filter(l => l.id !== id));
  }, []);

  const addDailyMetricConfig = useCallback(async (config: Omit<DailyMetricConfig, 'id' | 'user_id' | 'created_at'>) => {
    if (!user) throw new Error("Usuário não autenticado.");
    const { data, error } = await supabase.from('daily_metrics_config').insert({ ...config, user_id: JOAO_GESTOR_AUTH_ID }).select().single();
    if (error) throw error;
    setDailyMetricsConfig(prev => [...prev, data].sort((a, b) => a.order_index - b.order_index));
    return data;
  }, [user]);

  const updateDailyMetricConfig = useCallback(async (id: string, updates: Partial<DailyMetricConfig>) => {
    const { data, error } = await supabase.from('daily_metrics_config').update(updates).eq('id', id).select().single();
    if (error) throw error;
    setDailyMetricsConfig(prev => prev.map(config => config.id === id ? data : config).sort((a, b) => a.order_index - b.order_index));
    return data;
  }, []);

  const deleteDailyMetricConfig = useCallback(async (id: string) => {
    const { error } = await supabase.from('daily_metrics_config').delete().eq('id', id);
    if (error) throw error;
    setDailyMetricsConfig(prev => prev.filter(config => config.id !== id));
  }, []);

  const updateDailyMetricConfigOrder = useCallback(async (orderedConfigs: DailyMetricConfig[]) => {
    const results = await Promise.all(
      orderedConfigs.map((config, index) =>
        supabase.from('daily_metrics_config').update({ order_index: index }).eq('id', config.id)
      )
    );

    if (results.some(result => result.error)) {
      toast.error("Erro ao reordenar métricas.");
      const { data } = await supabase.from('daily_metrics_config').select('*').order('order_index');
      setDailyMetricsConfig(data || []);
      return;
    }

    setDailyMetricsConfig(orderedConfigs.map((config, index) => ({ ...config, order_index: index })));
  }, []);

  const addSupportMaterialV2 = useCallback(async (material: Omit<SupportMaterialV2, 'id' | 'user_id' | 'created_at'>, file?: File) => {
    let content = material.content;
    if (file) {
      const sanitized = sanitizeFilename(file.name);
      const path = `support_materials/${Date.now()}-${sanitized}`;
      const { error: uploadError } = await supabase.storage.from('form_uploads').upload(path, file);
      if (uploadError) throw uploadError;
      content = supabase.storage.from('form_uploads').getPublicUrl(path).data.publicUrl;
    }
    const { data, error } = await supabase.from('support_materials_v2').insert({ ...material, user_id: JOAO_GESTOR_AUTH_ID, content }).select().single();
    if (error) throw error; setSupportMaterialsV2(prev => [...prev, data]); return data;
  }, []);

  const updateSupportMaterialV2 = useCallback(async (id: string, updates: Partial<SupportMaterialV2>, file?: File) => {
    let content = updates.content;
    if (file) {
      const sanitized = sanitizeFilename(file.name);
      const path = `support_materials/${Date.now()}-${sanitized}`;
      const { error: uploadError } = await supabase.storage.from('form_uploads').upload(path, file);
      if (uploadError) throw uploadError;
      content = supabase.storage.from('form_uploads').getPublicUrl(path).data.publicUrl;
    }
    const { data, error } = await supabase.from('support_materials_v2').update({ ...updates, content }).eq('id', id).select().single();
    if (error) throw error; setSupportMaterialsV2(prev => prev.map(m => m.id === id ? data : m)); return data;
  }, []);

  const deleteSupportMaterialV2 = useCallback(async (id: string) => {
    const { error } = await supabase.from('support_materials_v2').delete().eq('id', id);
    if (error) throw error; setSupportMaterialsV2(prev => prev.filter(m => m.id !== id));
  }, []);

  const assignSupportMaterialToConsultant = useCallback(async (material_id: string, consultant_id: string) => {
    const { data, error } = await supabase.from('support_material_assignments').insert({ material_id, consultant_id }).select().single();
    if (error) throw error; setSupportMaterialAssignments(prev => [...prev, data]); return data;
  }, []);

  const unassignSupportMaterialFromConsultant = useCallback(async (material_id: string, consultant_id: string) => {
    const { error } = await supabase.from('support_material_assignments').delete().eq('material_id', material_id).eq('consultant_id', consultant_id);
    if (error) throw error; setSupportMaterialAssignments(prev => prev.filter(a => !(a.material_id === material_id && a.consultant_id === consultant_id)));
  }, []);

  const addLeadTask = useCallback(async (task: Omit<LeadTask, 'id' | 'created_at' | 'completed_at' | 'updated_at'> & { user_id: string; manager_id?: string | null; }) => {
    const { data, error } = await supabase.from('lead_tasks').insert(task).select().single();
    if (error) throw error; setLeadTasks(prev => [...prev, data]); return data;
  }, []);

  const updateLeadTask = useCallback(async (id: string, updates: Partial<LeadTask>) => {
    const { data, error } = await supabase.from('lead_tasks').update(updates).eq('id', id).select().single();
    if (error) throw error; setLeadTasks(prev => prev.map(t => t.id === id ? data : t)); return data;
  }, []);

  const deleteLeadTask = useCallback(async (id: string) => {
    const { error } = await supabase.from('lead_tasks').delete().eq('id', id);
    if (error) throw error; setLeadTasks(prev => prev.filter(t => t.id !== id));
  }, []);

  const toggleLeadTaskCompletion = useCallback(async (id: string, is_completed: boolean) => {
    const completed_at = is_completed ? new Date().toISOString() : null;
    const { data, error } = await supabase.from('lead_tasks').update({ is_completed, completed_at }).eq('id', id).select().single();
    if (error) throw error; setLeadTasks(prev => prev.map(t => t.id === id ? data : t)); return data;
  }, []);

  const updateLeadMeetingInvitationStatus = useCallback(async (taskId: string, status: 'accepted' | 'declined') => {
    const { data, error } = await supabase.from('lead_tasks').update({ manager_invitation_status: status }).eq('id', taskId).select().single();
    if (error) throw error; setLeadTasks(prev => prev.map(t => t.id === taskId ? data : t)); return data;
  }, []);

  const addGestorTask = useCallback(async (task: Omit<GestorTask, 'id' | 'user_id' | 'created_at' | 'is_completed'>, targetUserId?: string) => {
    if (!user) throw new Error("Usuário não autenticado.");
    const { data, error } = await supabase.from('gestor_tasks').insert({ ...task, user_id: targetUserId || user.id }).select().single();
    if (error) throw error; setGestorTasks(prev => [...prev, data]); return data;
  }, [user]);

  const updateGestorTask = useCallback(async (id: string, updates: Partial<GestorTask>) => {
    const { data, error } = await supabase.from('gestor_tasks').update(updates).eq('id', id).select().single();
    if (error) throw error; setGestorTasks(prev => prev.map(t => t.id === id ? data : t)); return data;
  }, []);

  const deleteGestorTask = useCallback(async (id: string) => {
    const { error } = await supabase.from('gestor_tasks').delete().eq('id', id);
    if (error) throw error; setGestorTasks(prev => prev.filter(t => t.id !== id));
  }, []);

  const toggleGestorTaskCompletion = useCallback(async (gestor_task_id: string, done: boolean, date: string) => {
    const task = gestorTasks.find(t => t.id === gestor_task_id);
    if (!task) return;
    const isRecurring = task.recurrence_pattern && task.recurrence_pattern.type !== 'none';
    if (isRecurring) {
      if (done) {
        const { data, error } = await supabase.from('gestor_task_completions').insert({ gestor_task_id, user_id: JOAO_GESTOR_AUTH_ID, date, done: true }).select().single();
        if (error) throw error; setGestorTaskCompletions(prev => [...prev, data]);
      } else {
        const { error } = await supabase.from('gestor_task_completions').delete().eq('gestor_task_id', gestor_task_id).eq('user_id', JOAO_GESTOR_AUTH_ID).eq('date', date);
        if (error) throw error; setGestorTaskCompletions(prev => prev.filter(c => !(c.gestor_task_id === gestor_task_id && c.date === date)));
      }
    } else {
      await updateGestorTask(gestor_task_id, { is_completed: done });
    }
  }, [gestorTasks, updateGestorTask]);

  const addFinancialEntry = useCallback(async (entry: Omit<FinancialEntry, 'id' | 'user_id' | 'created_at'>) => {
    if (!user) throw new Error('Usuário não autenticado.');
    const { data, error } = await supabase.from('financial_entries').insert({ ...entry, user_id: user.id }).select().single();
    if (error) throw error; setFinancialEntries(prev => [...prev, { ...data, amount: parseFloat(data.amount) }]); return data;
  }, [user]);

  const updateFinancialEntry = useCallback(async (id: string, updates: Partial<FinancialEntry>) => {
    const cleanUpdates: any = { ...updates };
    delete cleanUpdates.id; delete cleanUpdates.db_id; delete cleanUpdates.user_id; delete cleanUpdates.created_at;
    const { data, error } = await supabase.from('financial_entries').update(cleanUpdates).eq('id', id).select().single();
    if (error) throw error; setFinancialEntries(prev => prev.map(e => e.id === id ? { ...data, amount: parseFloat(data.amount) } : e)); return data;
  }, []);

  const deleteFinancialEntry = useCallback(async (id: string) => {
    const { error } = await supabase.from('financial_entries').delete().eq('id', id);
    if (error) throw error; setFinancialEntries(prev => prev.filter(e => e.id !== id));
  }, []);

  const updateFormCadastro = useCallback(async (id: string, updates: Partial<FormCadastro>) => {
    const { data, error } = await supabase.from('form_submissions').update(updates).eq('id', id).select().single();
    if (error) throw error; setFormCadastros(prev => prev.map(f => f.id === id ? data : f)); return data;
  }, []);

  const deleteFormCadastro = useCallback(async (id: string) => {
    const { error } = await supabase.from('form_submissions').delete().eq('id', id);
    if (error) throw error; setFormCadastros(prev => prev.filter(f => f.id !== id));
  }, []);

  const addFeedback = useCallback(async (personId: string, feedback: Omit<Feedback, 'id'>) => {
    const candidate = candidates.find(c => c.id === personId || c.db_id === personId);
    if (!candidate) throw new Error("Candidato não encontrado.");
    const newFeedback = { ...feedback, id: crypto.randomUUID() };
    const updatedFeedbacks = [...(candidate.feedbacks || []), newFeedback];
    await updateCandidate(candidate.id, { feedbacks: updatedFeedbacks });
    return newFeedback;
  }, [candidates, updateCandidate]);

  const updateFeedback = useCallback(async (personId: string, feedback: Feedback) => {
    const candidate = candidates.find(c => c.id === personId || c.db_id === personId);
    if (!candidate) throw new Error("Candidato não encontrado.");
    const updatedFeedbacks = (candidate.feedbacks || []).map(f => f.id === feedback.id ? feedback : f);
    await updateCandidate(candidate.id, { feedbacks: updatedFeedbacks });
    return feedback;
  }, [candidates, updateCandidate]);

  const deleteFeedback = useCallback(async (personId: string, feedbackId: string) => {
    const candidate = candidates.find(c => c.id === personId || c.db_id === personId);
    if (!candidate) throw new Error("Candidato não encontrado.");
    const updatedFeedbacks = (candidate.feedbacks || []).filter(f => f.id !== feedbackId);
    await updateCandidate(candidate.id, { feedbacks: updatedFeedbacks });
  }, [candidates, updateCandidate]);

  const addTeamMemberFeedback = useCallback(async (teamMemberId: string, feedback: Omit<Feedback, 'id'>) => {
    const member = teamMembers.find(m => m.id === teamMemberId);
    if (!member) throw new Error("Membro da equipe não encontrado.");
    const newFeedback = { ...feedback, id: crypto.randomUUID() };
    const updatedFeedbacks = [...(member.feedbacks || []), newFeedback];
    await updateTeamMember(teamMemberId, { feedbacks: updatedFeedbacks });
    return newFeedback;
  }, [teamMembers]);

  const updateTeamMemberFeedback = useCallback(async (teamMemberId: string, feedback: Feedback) => {
    const member = teamMembers.find(m => m.id === teamMemberId);
    if (!member) throw new Error("Membro da equipe não encontrado.");
    const updatedFeedbacks = (member.feedbacks || []).map(f => f.id === feedback.id ? feedback : f);
    await updateTeamMember(teamMemberId, { feedbacks: updatedFeedbacks });
    return feedback;
  }, [teamMembers]);

  const deleteTeamMemberFeedback = useCallback(async (teamMemberId: string, feedbackId: string) => {
    const member = teamMembers.find(m => m.id === teamMemberId);
    if (!member) throw new Error("Membro da equipe não encontrado.");
    const updatedFeedbacks = (member.feedbacks || []).filter(f => f.id !== feedbackId);
    await updateTeamMember(teamMemberId, { feedbacks: updatedFeedbacks });
  }, [teamMembers]);

  const addTeamMember = useCallback(async (member: Omit<TeamMember, 'id'> & { email: string }) => {
    const tempPassword = generateRandomPassword();
    const roles = normalizeRoles(member.roles);
    const roleForAuth = roles.includes('SECRETARIA') ? 'SECRETARIA' : roles.includes('GESTOR') ? 'GESTOR' : 'CONSULTOR';
    const { data: edgeData, error: edgeError } = await supabase.functions.invoke('create-or-link-consultant', {
      body: { email: member.email, name: member.name, tempPassword, login: member.cpf, role: roleForAuth }
    });
    if (edgeError) throw edgeError;
    const authUserId = edgeData.authUserId as string;

    const memberData = buildTeamMemberData({
      ...member,
      id: '',
      roles,
      authUserId,
    } as TeamMember);

    const { data: existingRow } = await supabase
      .from('team_members')
      .select('id')
      .eq('data->>authUserId', authUserId)
      .limit(1)
      .maybeSingle();

    let rowId: string;
    if (existingRow?.id) {
      rowId = existingRow.id;
      const { error } = await supabase
        .from('team_members')
        .update({ cpf: member.cpf, data: memberData })
        .eq('id', rowId);
      if (error) throw error;
    } else {
      const { data, error } = await supabase
        .from('team_members')
        .insert({ user_id: JOAO_GESTOR_AUTH_ID, cpf: member.cpf, data: memberData })
        .select()
        .single();
      if (error) throw error;
      rowId = data.id;
    }

    const newMember: TeamMember = normalizeTeamMemberRecord({
      id: rowId,
      cpf: member.cpf,
      data: memberData,
    });
    setTeamMembers(prev => [...prev.filter(item => item.id !== rowId), newMember]);
    return { success: true, member: newMember, tempPassword, wasExistingUser: !!edgeData.userExists || !!existingRow };
  }, []);

  // Programa de Indicadores: cria o acesso do indicador (login por CPF,
  // senha inicial = 3 primeiros dígitos do CPF, troca obrigatória no 1º acesso).
  // Se o Supabase recusar pela política de senha mínima, tenta automaticamente
  // com 6 dígitos do CPF (3 primeiros + 3 últimos) e informa qual foi usada.
  const createIndicador = useCallback(async (input: {
    name: string;
    phone: string;
    dateOfBirth: string;
    cpf: string;
    email: string;
    responsavelGestorId?: string;
    commissionCoefficient?: number;
    indicadorRates?: IndicadorRates;
  }) => {
    const cpfDigits = String(input.cpf || '').replace(/\D/g, '');
    if (cpfDigits.length !== 11) throw new Error('Informe um CPF válido com 11 dígitos.');

    const invokeCreateIndicador = async (tempPassword: string) => {
      // ATENÇÃO: a trigger de criação de perfil no Auth rejeita role='INDICADOR'
      // (check constraint de profiles.role) e derruba a criação com
      // "Database error creating new user". Criamos com role CONSULTOR no Auth
      // e o papel INDICADOR vale pelo cadastro em team_members (precedência no
      // AuthContext). Quando a constraint for corrigida no banco (SQL
      // supabase/fix_profiles_role_indicador.sql), pode voltar para INDICADOR.
      const { data, error } = await supabase.functions.invoke('create-or-link-consultant', {
        body: { email: input.email, name: input.name, tempPassword, login: cpfDigits, role: 'CONSULTOR' },
      });
      if (error) {
        // FunctionsHttpError esconde o corpo: tenta ler a mensagem real da edge.
        let realMessage = (error as any)?.message || 'Erro ao criar o acesso do indicador.';
        try {
          const ctx: any = (error as any)?.context;
          if (ctx?.json) {
            const payload = await ctx.json();
            if (payload?.error) realMessage = String(payload.error);
          }
        } catch { /* mantém a mensagem genérica */ }
        throw new Error(realMessage);
      }
      if ((data as any)?.error) throw new Error(String((data as any).error));
      return data as any;
    };

    // Cascata: 3 dígitos (spec) -> 6 dígitos do CPF -> senha forte gerada.
    // O modal de credenciais mostra exatamente qual senha foi usada.
    const passwordAttempts: Array<{ password: string; mode: 'cpf3' | 'cpf6' | 'gerada' }> = [
      { password: cpfDigits.slice(0, 3), mode: 'cpf3' },
      { password: `${cpfDigits.slice(0, 3)}${cpfDigits.slice(-3)}`, mode: 'cpf6' },
      { password: generateRandomPassword(12), mode: 'gerada' },
    ];
    let tempPassword = passwordAttempts[0].password;
    let passwordMode: 'cpf3' | 'cpf6' | 'gerada' = 'cpf3';
    let edgeData: any;
    let lastError: any = null;
    for (const attempt of passwordAttempts) {
      try {
        edgeData = await invokeCreateIndicador(attempt.password);
        tempPassword = attempt.password;
        passwordMode = attempt.mode;
        lastError = null;
        break;
      } catch (error: any) {
        lastError = error;
      }
    }
    if (!edgeData) {
      // Plano B (edge antiga ainda publicada): se o e-mail já tem conta no Auth,
      // a criação falha com "Database error creating new user". Localizamos o
      // usuário existente (membro pelo e-mail ou perfil pelo CPF), resetamos a
      // senha pela Edge de reset (já publicada) e reaproveitamos a conta.
      const invokeResetPassword = async (authUserId: string, newPassword: string) => {
        const { data, error } = await supabase.functions.invoke('reset-consultant-password', {
          body: { userId: authUserId, newPassword },
        });
        if (error) {
          let realMessage = (error as any)?.message || 'Erro ao redefinir a senha do usuário existente.';
          try {
            const ctx: any = (error as any)?.context;
            if (ctx?.json) {
              const payload = await ctx.json();
              if (payload?.error) realMessage = String(payload.error);
            }
          } catch { /* mantém a mensagem genérica */ }
          throw new Error(realMessage);
        }
        if ((data as any)?.error) throw new Error(String((data as any).error));
        return data as any;
      };

      const existingAuthIds: string[] = [];

      const { data: memberByEmail } = await supabase
        .from('team_members')
        .select('id, data')
        .eq('data->>email', input.email.toLowerCase())
        .limit(1)
        .maybeSingle();
      const memberAuthId = (memberByEmail?.data as any)?.authUserId;
      if (memberAuthId) existingAuthIds.push(memberAuthId);

      const formattedCpf = `${cpfDigits.slice(0, 3)}.${cpfDigits.slice(3, 6)}.${cpfDigits.slice(6, 9)}-${cpfDigits.slice(9)}`;
      for (const loginValue of [cpfDigits, formattedCpf]) {
        const { data: profileByLogin } = await supabase
          .from('profiles')
          .select('id')
          .eq('login', loginValue)
          .limit(1)
          .maybeSingle();
        if (profileByLogin?.id && !existingAuthIds.includes(profileByLogin.id)) {
          existingAuthIds.push(profileByLogin.id);
        }
      }

      let resetDone = false;
      for (const authId of existingAuthIds) {
        for (const attempt of passwordAttempts) {
          try {
            await invokeResetPassword(authId, attempt.password);
            edgeData = { authUserId: authId };
            tempPassword = attempt.password;
            passwordMode = attempt.mode;
            resetDone = true;
            break;
          } catch { /* tenta a próxima senha/usuário */ }
        }
        if (resetDone) break;
      }

      if (!edgeData) throw lastError || new Error('Não foi possível criar o acesso do indicador.');
    }

    const authUserId = edgeData.authUserId as string;
    if (!authUserId) throw new Error('Não foi possível criar o acesso do indicador.');

    // Indicador NÃO troca a senha no 1º acesso: fica com a senha criada.
    // (A troca do role do perfil para INDICADOR pode ser rejeitada pela
    // constraint antiga — se falhar, o papel vale pelo cadastro em
    // team_members, ver AuthContext.)
    try {
      await supabase.from('profiles').update({ needs_password_change: false }).eq('id', authUserId);
      await supabase.from('profiles').update({ role: 'INDICADOR' }).eq('id', authUserId);
    } catch { /* ignorado: papel INDICADOR vem do team_members */ }

    const memberData = buildTeamMemberData({
      id: '',
      name: input.name,
      email: input.email,
      phone: input.phone,
      dateOfBirth: input.dateOfBirth,
      cpf: cpfDigits,
      roles: ['INDICADOR'],
      hierarchyLevel: 'INDICADOR',
      isActive: true,
      authUserId,
      indicadorResponsavelId: input.responsavelGestorId || '',
      commissionCoefficient: input.commissionCoefficient,
      indicadorRates: input.indicadorRates,
    } as TeamMember);

    const { data: existingRow } = await supabase
      .from('team_members')
      .select('id')
      .eq('data->>authUserId', authUserId)
      .limit(1)
      .maybeSingle();

    let rowId: string;
    if (existingRow?.id) {
      rowId = existingRow.id;
      const { error } = await supabase
        .from('team_members')
        .update({ cpf: cpfDigits, data: memberData })
        .eq('id', rowId);
      if (error) throw error;
    } else {
      const { data, error } = await supabase
        .from('team_members')
        .insert({ user_id: JOAO_GESTOR_AUTH_ID, cpf: cpfDigits, data: memberData })
        .select()
        .single();
      if (error) throw error;
      rowId = data.id;
    }

    const newMember = normalizeTeamMemberRecord({ id: rowId, cpf: cpfDigits, data: memberData });
    setTeamMembers(prev => [...prev.filter(item => item.id !== rowId), newMember]);
    return { member: newMember, tempPassword, authUserId, passwordMode };
  }, []);

  const updateTeamMember = useCallback(async (id: string, updates: Partial<TeamMember>) => {
    const member = teamMembers.find(m => m.id === id);
    if (!member) throw new Error("Membro não encontrado.");
    const updated: TeamMember = {
      ...member,
      ...updates,
      roles: updates.roles !== undefined ? normalizeRoles(updates.roles) : normalizeRoles(member.roles),
      dateOfBirth: updates.dateOfBirth !== undefined ? canonicalizeDate(updates.dateOfBirth) : canonicalizeDate(member.dateOfBirth),
    };
    const nextCpf = updates.cpf !== undefined ? updates.cpf || '' : member.cpf || '';
    const { error } = await supabase
      .from('team_members')
      .update({ cpf: nextCpf || null, data: buildTeamMemberData(updated) })
      .eq('id', id);
    if (error) throw error;
    setTeamMembers(prev => prev.map(m => m.id === id ? { ...updated, cpf: nextCpf } : m));
    return { success: true };
  }, [teamMembers]);

  const deleteTeamMember = useCallback(async (id: string) => {
    const { error } = await supabase.from('team_members').delete().eq('id', id);
    if (error) throw error;
    setTeamMembers(prev => prev.filter(m => m.id !== id));
  }, []);

  const addTeamProductionGoal = useCallback(async (goal: Omit<TeamProductionGoal, 'id' | 'user_id' | 'created_at' | 'updated_at'>) => {
    const { data, error } = await supabase.from('team_production_goals').insert({ ...goal, user_id: JOAO_GESTOR_AUTH_ID }).select().single();
    if (error) throw error; setTeamProductionGoals(prev => [data, ...prev]); return data;
  }, []);

  const updateTeamProductionGoal = useCallback(async (id: string, updates: Partial<TeamProductionGoal>) => {
    const { data, error } = await supabase.from('team_production_goals').update(updates).eq('id', id).select().single();
    if (error) throw error; setTeamProductionGoals(prev => prev.map(g => g.id === id ? data : g)); return data;
  }, []);

  const deleteTeamProductionGoal = useCallback(async (id: string) => {
    const { error } = await supabase.from('team_production_goals').delete().eq('id', id);
    if (error) throw error; setTeamProductionGoals(prev => prev.filter(g => g.id !== id));
  }, []);

  const addColdCallLead = useCallback(async (lead: Omit<ColdCallLead, 'id' | 'user_id' | 'created_at' | 'updated_at' | 'current_stage'>) => {
    const { data, error } = await supabase.from('cold_call_leads').insert({ ...lead, user_id: user!.id, current_stage: 'Base Fria' }).select().single();
    if (error) throw error; setColdCallLeads(prev => [data, ...prev]); return data;
  }, [user]);

  const addColdCallLeadsWithAssignments = useCallback(async (items: {
    lead: Omit<ColdCallLead, 'id' | 'user_id' | 'created_at' | 'updated_at' | 'current_stage'>;
    consultantId: string;
  }[]) => {
    if (items.length === 0) return [];
    const payload = items.map(item => ({ ...item.lead, user_id: item.consultantId, current_stage: 'Base Fria' as const }));
    const { data, error } = await supabase.from('cold_call_leads').insert(payload).select();
    if (error) throw error;
    const inserted = data as ColdCallLead[];
    setColdCallLeads(prev => [...inserted, ...prev]);
    return inserted;
  }, []);

  const updateColdCallLead = useCallback(async (id: string, updates: Partial<ColdCallLead>) => {
    const { data, error } = await supabase.from('cold_call_leads').update(updates).eq('id', id).select().single();
    if (error) throw error; setColdCallLeads(prev => prev.map(l => l.id === id ? data : l)); return data;
  }, []);

  const deleteColdCallLead = useCallback(async (id: string) => {
    const { error } = await supabase.from('cold_call_leads').delete().eq('id', id);
    if (error) throw error; setColdCallLeads(prev => prev.filter(l => l.id !== id));
  }, []);

  const addColdCallLog = useCallback(async (log: Omit<ColdCallLog, 'id' | 'user_id' | 'created_at' | 'duration_seconds'> & { start_time: string; end_time: string; }) => {
    const duration_seconds = Math.round((new Date(log.end_time).getTime() - new Date(log.start_time).getTime()) / 1000);
    const { data, error } = await supabase.from('cold_call_logs').insert({ ...log, user_id: user!.id, duration_seconds }).select().single();
    if (error) throw error; setColdCallLogs(prev => [data, ...prev]); return data;
  }, [user]);

  const addColdCallLogForConsultant = useCallback(async (log: Omit<ColdCallLog, 'id' | 'user_id' | 'created_at' | 'duration_seconds'> & { start_time: string; end_time: string; }, consultantId: string) => {
    const duration_seconds = Math.round((new Date(log.end_time).getTime() - new Date(log.start_time).getTime()) / 1000);
    const { data, error } = await supabase.from('cold_call_logs').insert({ ...log, user_id: consultantId, duration_seconds }).select().single();
    if (error) throw error; setColdCallLogs(prev => [data, ...prev]); return data;
  }, []);

  const addColdCallConsultant = useCallback(async (consultant: { name: string; email: string }) => {
    const tempPassword = generateRandomPassword();
    const { data: edgeData, error: edgeError } = await supabase.functions.invoke('create-or-link-consultant', {
      body: { email: consultant.email, name: consultant.name, tempPassword, login: consultant.email, role: 'CONSULTOR' }
    });
    if (edgeError) throw edgeError;
    const authUserId = edgeData.authUserId;
    const { data, error } = await supabase.from('cold_call_consultants').insert({ user_id: authUserId, name: consultant.name, email: consultant.email, is_active: true }).select().single();
    if (error) throw error;
    setColdCallConsultants(prev => [...prev, data]);
    return { success: true, tempPassword, wasExistingUser: edgeData.userExists };
  }, []);

  const updateColdCallConsultant = useCallback(async (id: string, updates: Partial<Pick<ColdCallConsultant, 'name' | 'email' | 'is_active'>>) => {
    const { data, error } = await supabase.from('cold_call_consultants').update(updates).eq('id', id).select().single();
    if (error) throw error;
    setColdCallConsultants(prev => prev.map(c => c.id === id ? data : c));
    return { success: true };
  }, []);

  const deleteColdCallConsultant = useCallback(async (id: string) => {
    const { error } = await supabase.from('cold_call_consultants').delete().eq('id', id);
    if (error) throw error;
    setColdCallConsultants(prev => prev.filter(c => c.id !== id));
  }, []);

  const getColdCallMetrics = useCallback((consultantId: string) => {
    const logs = coldCallLogs.filter(l => l.user_id === consultantId);
    const totalCalls = logs.length;
    const totalConversations = logs.filter(l => l.result === 'Conversou' || l.result === 'Demonstrou Interesse' || l.result === 'Foi para o WhatsApp' || l.result === 'Agendar Reunião').length;
    const totalMeetingsScheduled = logs.filter(l => l.result === 'Agendar Reunião').length;
    const conversationToMeetingRate = totalConversations > 0 ? (totalMeetingsScheduled / totalConversations) * 100 : 0;
    return { totalCalls, totalConversations, totalMeetingsScheduled, conversationToMeetingRate };
  }, [coldCallLogs]);

  const updateColdCallGoals = useCallback((updates: Partial<typeof DEFAULT_COLD_CALL_GOALS>) => {
    const next = { ...coldCallGoals, ...updates };
    setColdCallGoals(next);
    updateConfig({ coldCallGoals: next });
  }, [coldCallGoals, updateConfig]);

  const updateColdCallConsultantGoals = useCallback((consultantKey: string, updates: Partial<ColdCallGoals>) => {
    setColdCallConsultantGoals(prev => {
      const next = { ...prev, [consultantKey]: { ...(prev[consultantKey] || DEFAULT_COLD_CALL_GOALS), ...updates } };
      updateConfig({ coldCallConsultantGoals: next });
      return next;
    });
  }, [updateConfig]);

  const updateAllColdCallConsultantGoals = useCallback((goals: Record<string, ColdCallGoals>) => {
    setColdCallConsultantGoals(goals);
    updateConfig({ coldCallConsultantGoals: goals });
  }, [updateConfig]);

  const updateColdCallGoalsAndConsultants = useCallback((teamGoals: ColdCallGoals, consultantGoals: Record<string, ColdCallGoals>) => {
    setColdCallGoals(teamGoals);
    setColdCallConsultantGoals(consultantGoals);
    updateConfig({ coldCallGoals: teamGoals, coldCallConsultantGoals: consultantGoals });
  }, [updateConfig]);

  const updateColdCallTutorial = useCallback((tutorial: string) => {
    setColdCallTutorial(tutorial);
    updateConfig({ coldCallTutorial: tutorial });
  }, [updateConfig]);

  const createCrmLeadFromColdCall = useCallback(async (coldCallLeadId: string, meeting?: { date?: string; time?: string; modality?: string; notes?: string }) => {
    const { data, error } = await supabase.functions.invoke('create-crm-lead-from-cold-call', {
      body: { coldCallLeadId, meetingDate: meeting?.date, meetingTime: meeting?.time, meetingModality: meeting?.modality, meetingNotes: meeting?.notes }
    });
    if (error) throw error;
    if (data?.error) throw new Error(data.error);
    const { data: updatedLead } = await supabase.from('cold_call_leads').select('*').eq('id', coldCallLeadId).single();
    if (updatedLead) setColdCallLeads(prev => prev.map(l => l.id === coldCallLeadId ? updatedLead : l));
    const { data: newCrmLead } = await supabase.from('crm_leads').select('*').eq('id', data.crmLeadId).single();
    if (newCrmLead) setCrmLeads(prev => [newCrmLead, ...prev]);
    return { crmLeadId: data.crmLeadId };
  }, []);

  const hasPendingSecretariaTasks = useCallback((candidate: Candidate) => {
    const progress = candidate.checklistProgress || {};
    const secretariaItems = checklistStructure.flatMap(s => s.items).filter(i => i.responsibleRole === 'SECRETARIA');
    return secretariaItems.some(item => progress[item.id] && !progress[item.id].completed);
  }, [checklistStructure]);

  /**
   * Aplica status em várias parcelas de uma vez, agrupando por comissão para
   * gravar tudo em uma única atualização por venda.
   * Quando o status é "Pago", a competência informada tem prioridade; se não
   * houver, é calculada pela data de pagamento (mesma regra do Quick Pay).
   */
  const applyInstallmentStatusUpdates = useCallback(
    async (
      updates: Array<{
        commissionId: string;
        installmentNumber: number;
        status: InstallmentStatus;
        paidDate?: string;
        competenceMonth?: string;
      }>,
    ) => {
      if (!updates.length) return;

      const grouped = new Map<string, typeof updates>();
      updates.forEach(update => {
        const list = grouped.get(update.commissionId) || [];
        list.push(update);
        grouped.set(update.commissionId, list);
      });

      const updatedCommissions: Commission[] = [];
      for (const [commissionId, installments] of grouped) {
        const current = commissions.find(c => c.db_id === commissionId);
        if (!current) continue;

        const details = { ...(current.installmentDetails || {}) };
        installments.forEach(({ installmentNumber, status, paidDate, competenceMonth }) => {
          const key = installmentNumber.toString();
          const prev = details[key] || { status: 'Pendente' as InstallmentStatus };

          if (status === 'Pago') {
            const effectiveDate = paidDate || new Date().toISOString().split('T')[0];
            details[key] = {
              ...prev,
              status: 'Pago',
              paidDate: effectiveDate,
              competenceMonth: competenceMonth || calculateCompetenceMonth(effectiveDate),
            };
          } else {
            details[key] = { status };
          }
        });

        const updatedCommission: Commission = standardizeCommissionTaxRate({
          ...current,
          installmentDetails: details,
          status: getOverallStatus(details),
        });
        const { db_id, criado_em, ...dataToSave } = updatedCommission as any;
        const { error } = await supabase.from('commissions').update({ data: dataToSave }).eq('id', commissionId);
        if (error) throw error;
        updatedCommissions.push(updatedCommission);
      }

      if (updatedCommissions.length > 0) {
        const updatedById = new Map(updatedCommissions.map(c => [c.db_id!, c]));
        setCommissions(prev => prev.map(c => updatedById.get(c.db_id!) ?? c));
      }
    },
    [commissions, calculateCompetenceMonth],
  );

  const value: AppContextType = useMemo(() => ({
    isDataLoading, candidates, teamMembers, commissions, blackFridayCondition, updateBlackFridayCondition, metricGoalModels, consultantGoalTiers, updateMetricGoalModels, walletClients, teamStructures, supportMaterials, cutoffPeriods, onboardingSessions, onboardingTemplateVideos,
    checklistStructure, setChecklistStructure, consultantGoalsStructure, interviewStructure, templates, hiringOrigins, salesOrigins, interviewers, pvs,
    crmPipelines, crmStages, crmFields, crmLeads, crmOwnerUserId,
    dailyChecklists, dailyChecklistItems, dailyChecklistAssignments, dailyChecklistCompletions,
    weeklyTargets, weeklyTargetItems, weeklyTargetAssignments, metricLogs, dailyMetricsConfig, supportMaterialsV2, supportMaterialAssignments,
    leadTasks, gestorTasks, gestorTaskCompletions, financialEntries, formCadastros, formFiles, notifications, teamProductionGoals,
    coldCallLeads, coldCallLogs, coldCallConsultants, coldCallGoals, updateColdCallGoals, coldCallConsultantGoals, updateColdCallConsultantGoals, updateAllColdCallConsultantGoals, updateColdCallGoalsAndConsultants, coldCallTutorial, updateColdCallTutorial, processes, contratos, theme, hiringPipelineColumns,
    toggleTheme, updateConfig, resetLocalState, refetchCommissions, calculateCompetenceMonth, isGestorTaskDueOnDate, calculateNotifications, onMarkAsRead, onMarkAllAsRead,
    addCandidate, updateCandidate, deleteCandidate, getCandidate: (id: string) => candidates.find(c => c.id === id), setCandidates,
    toggleChecklistItem, setChecklistDueDate: async (candidateId: string, itemId: string, dueDate: string) => {
      const candidate = candidates.find(c => c.id === candidateId);
      if (!candidate) return;
      const currentProgress = candidate.checklistProgress || {};
      const currentState = currentProgress[itemId] || { completed: false };
      const newProgress = { ...currentProgress, [itemId]: { ...currentState, dueDate } };
      await updateCandidate(candidateId, { checklistProgress: newProgress });
    },
    toggleConsultantGoal: (candidateId: string, goalId: string) => Promise.resolve(),
    addChecklistStage, updateChecklistStage, deleteChecklistStage, moveChecklistStage,
    addChecklistItem, updateChecklistItem, deleteChecklistItem, moveChecklistItem,
    resetChecklistToDefault,
    addGoalItem: (stageId: string, label: string) => {
      const newStructure = consultantGoalsStructure.map(stage => stage.id === stageId ? { ...stage, items: [...stage.items, { id: crypto.randomUUID(), label }] } : stage);
      setConsultantGoalsStructure(newStructure); updateConfig({ consultantGoalsStructure: newStructure });
    },
    updateGoalItem: (stageId: string, itemId: string, newLabel: string) => {
      const newStructure = consultantGoalsStructure.map(stage => stage.id === stageId ? { ...stage, items: stage.items.map(item => item.id === itemId ? { ...item, label: newLabel } : item) } : stage);
      setConsultantGoalsStructure(newStructure); updateConfig({ consultantGoalsStructure: newStructure });
    },
    deleteGoalItem: (stageId: string, itemId: string) => {
      const newStructure = consultantGoalsStructure.map(stage => stage.id === stageId ? { ...stage, items: stage.items.filter(item => item.id !== itemId) } : stage);
      setConsultantGoalsStructure(newStructure); updateConfig({ consultantGoalsStructure: newStructure });
    },
    moveGoalItem: (stageId: string, itemId: string, direction: 'up' | 'down') => {
      const newStructure = consultantGoalsStructure.map(stage => {
        if (stage.id === stageId) {
          const index = stage.items.findIndex(i => i.id === itemId);
          if (index === -1) return stage;
          const newItems = [...stage.items];
          const targetIndex = direction === 'up' ? index - 1 : index + 1;
          if (targetIndex >= 0 && targetIndex < newItems.length) [newItems[index], newItems[targetIndex]] = [newItems[targetIndex], newItems[index]];
          return { ...stage, items: newItems };
        }
        return stage;
      });
      setConsultantGoalsStructure(newStructure); updateConfig({ consultantGoalsStructure: newStructure });
    },
    resetGoalsToDefault: () => { setConsultantGoalsStructure(DEFAULT_GOALS); updateConfig({ consultantGoalsStructure: DEFAULT_GOALS }); },
    updateInterviewSection: (sectionId: string, updates: Partial<InterviewSection>) => {
      const newStructure = interviewStructure.map(s => s.id === sectionId ? { ...s, ...updates } : s);
      setInterviewStructure(newStructure); updateConfig({ interviewStructure: newStructure });
    },
    addInterviewQuestion: (sectionId: string, text: string, points: number) => {
      const newStructure = interviewStructure.map(s => s.id === sectionId ? { ...s, questions: [...s.questions, { id: crypto.randomUUID(), text, points }] } : s);
      setInterviewStructure(newStructure); updateConfig({ interviewStructure: newStructure });
    },
    updateInterviewQuestion: (sectionId: string, questionId: string, updates: Partial<InterviewQuestion>) => {
      const newStructure = interviewStructure.map(s => s.id === sectionId ? { ...s, questions: s.questions.map(q => q.id === questionId ? { ...q, ...updates } : q) } : s);
      setInterviewStructure(newStructure); updateConfig({ interviewStructure: newStructure });
    },
    deleteInterviewQuestion: (sectionId: string, questionId: string) => {
      const newStructure = interviewStructure.map(s => s.id === sectionId ? { ...s, questions: s.questions.filter(q => q.id !== questionId) } : s);
      setInterviewStructure(newStructure); updateConfig({ interviewStructure: newStructure });
    },
    moveInterviewQuestion: (sectionId: string, questionId: string, direction: 'up' | 'down') => {
      const newStructure = interviewStructure.map(s => {
        if (s.id === sectionId) {
          const index = s.questions.findIndex(i => i.id === questionId);
          if (index === -1) return s;
          const newQuestions = [...s.questions];
          const targetIndex = direction === 'up' ? index - 1 : index + 1;
          if (targetIndex >= 0 && targetIndex < newQuestions.length) [newQuestions[index], newQuestions[targetIndex]] = [newQuestions[targetIndex], newQuestions[index]];
          return { ...s, questions: newQuestions };
        }
        return s;
      });
      setInterviewStructure(newStructure); updateConfig({ interviewStructure: newStructure });
    },
    resetInterviewToDefault: () => { setInterviewStructure(INITIAL_INTERVIEW_STRUCTURE); updateConfig({ interviewStructure: INITIAL_INTERVIEW_STRUCTURE }); },
    saveTemplate: (itemId: string, updates: Partial<CommunicationTemplate>) => {
      const newTemplates = { ...templates, [itemId]: { ...templates[itemId], ...updates } };
      setTemplates(newTemplates); updateConfig({ templates: newTemplates });
    },
    addOrigin: (newOrigin: string, type: 'sales' | 'hiring') => {
      if (type === 'sales') { const newOrigins = [...salesOrigins, newOrigin]; setSalesOrigins(newOrigins); updateConfig({ salesOrigins: newOrigins }); }
      else { const newOrigins = [...hiringOrigins, newOrigin]; setHiringOrigins(newOrigins); updateConfig({ hiringOrigins: newOrigins }); }
    },
    deleteOrigin: (originToDelete: string, type: 'sales' | 'hiring') => {
      if (type === 'sales') { const newOrigins = salesOrigins.filter(o => o !== originToDelete); setSalesOrigins(newOrigins); updateConfig({ salesOrigins: newOrigins }); }
      else { const newOrigins = hiringOrigins.filter(o => o !== originToDelete); setHiringOrigins(newOrigins); updateConfig({ hiringOrigins: newOrigins }); }
    },
    resetOriginsToDefault: () => { setSalesOrigins(DEFAULT_APP_CONFIG_DATA.salesOrigins); setHiringOrigins(DEFAULT_APP_CONFIG_DATA.hiringOrigins); updateConfig({ salesOrigins: DEFAULT_APP_CONFIG_DATA.salesOrigins, hiringOrigins: DEFAULT_APP_CONFIG_DATA.hiringOrigins }); },
    addPV: (newPV: string) => { const newPvsList = [...pvs, newPV]; setPvs(newPvsList); updateConfig({ pvs: newPvsList }); },
    updateWalletClient: (client: WalletClient) => {
      const next = [...walletClients.filter(item => item.key !== client.key), client];
      setWalletClients(next);
      updateConfig({ walletClients: next });
    },
    saveTeamStructure: (team: TeamStructure) => {
      const next = [...teamStructures.filter(item => item.id !== team.id), team];
      setTeamStructures(next);
      updateConfig({ teamStructures: next });
    },
    deleteTeamStructure: (id: string) => {
      const next = teamStructures.filter(item => item.id !== id);
      setTeamStructures(next);
      updateConfig({ teamStructures: next });
    },
    addCommission: async (commission: any) => {
      const standardized = standardizeCommissionTaxRate(commission);
      const { error } = await supabase.from('commissions').insert({ user_id: JOAO_GESTOR_AUTH_ID, data: standardized }).select().single();
      if (error) throw error; refetchCommissions(); return { success: true };
    },
    addCommissions: async (commissionList: any[]) => {
      if (!commissionList.length) return { success: true, count: 0 };
      const rows = commissionList.map(commission => ({ user_id: JOAO_GESTOR_AUTH_ID, data: standardizeCommissionTaxRate(commission) }));
      const { error } = await supabase.from('commissions').insert(rows);
      if (error) throw error; refetchCommissions(); return { success: true, count: commissionList.length };
    },
    updateCommission: async (id: string, updates: Partial<Commission>) => {
      // Mescla com o registro atual: um update parcial nunca deve apagar
      // cliente, data, valor, gestor ou consultor já salvos na comissão.
      const { data: currentRow, error: fetchError } = await supabase
        .from('commissions')
        .select('data')
        .eq('id', id)
        .maybeSingle();
      if (fetchError) throw fetchError;

      const nextData: Record<string, any> = { ...(currentRow?.data ?? {}), ...updates };
      delete nextData.db_id;
      delete nextData.criado_em;
      // Imposto fixo de 20% em qualquer gravação (inclusive nas vendas já lançadas).
      Object.assign(nextData, standardizeCommissionTaxRate(nextData as Commission));

      const { error } = await supabase.from('commissions').update({ data: nextData }).eq('id', id);
      if (error) throw error; refetchCommissions();
    },
    deleteCommission: async (id: string) => { const { error } = await supabase.from('commissions').delete().eq('id', id); if (error) throw error; refetchCommissions(); },
    updateInstallmentStatus: async (commissionDbId: string, installmentNumber: number, newStatus: InstallmentStatus, paidDate?: string, saleType?: 'Imóvel' | 'Veículo') => {
      const current = commissions.find(c => c.db_id === commissionDbId);
      if (!current) throw new Error('Comissão não encontrada');
      const key = installmentNumber.toString();
      const details = { ...(current.installmentDetails || {}) };
      const prev = details[key] || { status: 'Pendente' as InstallmentStatus };
      const updatedInfo: InstallmentInfo = { ...prev, status: newStatus };
      if (newStatus === 'Pago') {
        const effectiveDate = paidDate || new Date().toISOString().split('T')[0];
        updatedInfo.paidDate = effectiveDate;
        updatedInfo.competenceMonth = calculateCompetenceMonth(effectiveDate);
      } else {
        delete updatedInfo.paidDate;
        delete updatedInfo.competenceMonth;
      }
      const newDetails = { ...details, [key]: updatedInfo };
      const updatedCommission: Commission = standardizeCommissionTaxRate({ ...current, installmentDetails: newDetails, status: getOverallStatus(newDetails) });
      const { db_id, criado_em, ...dataToSave } = updatedCommission as any;
      const { error } = await supabase.from('commissions').update({ data: dataToSave }).eq('id', commissionDbId);
      if (error) throw error;
      setCommissions(prev => prev.map(c => (c.db_id === commissionDbId ? { ...updatedCommission } : c)));
      toast.success(`Parcela ${installmentNumber} marcada como ${newStatus}.`);
    },
    markInstallmentsAsPaid: async payments =>
      applyInstallmentStatusUpdates(
        payments.map(payment => ({ ...payment, status: 'Pago' as InstallmentStatus })),
      ),
    setInstallmentsStatus: applyInstallmentStatusUpdates,
    addCutoffPeriod, updateCutoffPeriod, deleteCutoffPeriod,
    addOnlineOnboardingSession, deleteOnlineOnboardingSession, addVideoToTemplate, deleteVideoFromTemplate,
    addCrmPipeline: async (name: string) => {
      const { data, error } = await supabase.from('crm_pipelines').insert({ user_id: JOAO_GESTOR_AUTH_ID, name }).select().single();
      if (error) throw error; setCrmPipelines(prev => [...prev, data]); return data;
    },
    updateCrmPipeline: async (id: string, updates: Partial<CrmPipeline>) => {
      const { data, error } = await supabase.from('crm_pipelines').update(updates).eq('id', id).select().single();
      if (error) throw error; setCrmPipelines(prev => prev.map(p => p.id === id ? data : p)); return data;
    },
    deleteCrmPipeline: async (id: string) => {
      const { error } = await supabase.from('crm_pipelines').delete().eq('id', id);
      if (error) throw error; setCrmPipelines(prev => prev.filter(p => p.id !== id));
    },
    addCrmStage: async (stage: Omit<CrmStage, 'id' | 'user_id' | 'created_at'>) => {
      const { data, error } = await supabase.from('crm_stages').insert({ ...stage, user_id: JOAO_GESTOR_AUTH_ID }).select().single();
      if (error) throw error; setCrmStages(prev => [...prev, data]); return data;
    },
    updateCrmStage: async (id: string, updates: Partial<CrmStage>) => {
      const { data, error } = await supabase.from('crm_stages').update(updates).eq('id', id).select().single();
      if (error) throw error; setCrmStages(prev => prev.map(s => s.id === id ? data : s)); return data;
    },
    updateCrmStageOrder: async (orderedStages: CrmStage[]) => {
      const updates = orderedStages.map((stage, index) => supabase.from('crm_stages').update({ order_index: index }).eq('id', stage.id));
      await Promise.all(updates);
      const { data } = await supabase.from('crm_stages').select('*').eq('user_id', JOAO_GESTOR_AUTH_ID).order('order_index');
      setCrmStages(data || []);
    },
    deleteCrmStage: async (id: string) => {
      const { error } = await supabase.from('crm_stages').delete().eq('id', id);
      if (error) throw error; setCrmStages(prev => prev.filter(s => s.id !== id));
    },
    addCrmField: async (field: Omit<CrmField, 'id' | 'user_id' | 'created_at'>) => {
      const { data, error } = await supabase.from('crm_fields').insert({ ...field, user_id: JOAO_GESTOR_AUTH_ID }).select().single();
      if (error) throw error; setCrmFields(prev => [...prev, data]); return data;
    },
    updateCrmField: async (id: string, updates: Partial<CrmField>) => {
      const { data, error } = await supabase.from('crm_fields').update(updates).eq('id', id).select().single();
      if (error) throw error; setCrmFields(prev => prev.map(f => f.id === id ? data : f)); return data;
    },
    addCrmLead, updateCrmLead, deleteCrmLead,
    addDailyChecklist, updateDailyChecklist, deleteDailyChecklist,
    addDailyChecklistItem, updateDailyChecklistItem, deleteDailyChecklistItem, moveDailyChecklistItem,
    assignDailyChecklistToConsultant, unassignDailyChecklistFromConsultant, toggleDailyChecklistCompletion,
    addWeeklyTarget, updateWeeklyTarget, deleteWeeklyTarget,
    addWeeklyTargetItem, updateWeeklyTargetItem, deleteWeeklyTargetItem, updateWeeklyTargetItemOrder,
    assignWeeklyTargetToConsultant, unassignWeeklyTargetFromConsultant,
    addMetricLog, updateMetricLog, deleteMetricLog,
    addDailyMetricConfig, updateDailyMetricConfig, deleteDailyMetricConfig, updateDailyMetricConfigOrder,
    addSupportMaterialV2, updateSupportMaterialV2, deleteSupportMaterialV2, assignSupportMaterialToConsultant, unassignSupportMaterialFromConsultant,
    addLeadTask, updateLeadTask, deleteLeadTask, toggleLeadTaskCompletion, updateLeadMeetingInvitationStatus,
    addGestorTask, updateGestorTask, deleteGestorTask, toggleGestorTaskCompletion,
    addFinancialEntry, updateFinancialEntry, deleteFinancialEntry,
    updateFormCadastro, deleteFormCadastro, getFormFilesForSubmission: (submissionId: string) => formFiles.filter(f => f.submission_id === submissionId),
    addFeedback, updateFeedback, deleteFeedback, addTeamMemberFeedback, updateTeamMemberFeedback, deleteTeamMemberFeedback,
    addTeamMember, createIndicador, updateTeamMember, deleteTeamMember,
    indicadorDefaultCommission, updateIndicadorDefaultCommission,
    addTeamProductionGoal, updateTeamProductionGoal, deleteTeamProductionGoal,
    hasPendingSecretariaTasks,
    addColdCallLead, updateColdCallLead, deleteColdCallLead, addColdCallLog, getColdCallMetrics, addColdCallLeadsWithAssignments, addColdCallLogForConsultant,
    addColdCallConsultant, updateColdCallConsultant, deleteColdCallConsultant,
    createCrmLeadFromColdCall,
    addProcess, updateProcess, deleteProcess, deleteProcessAttachment,
    addContrato, deleteContrato,
    addHiringPipelineColumn, updateHiringPipelineColumn, deleteHiringPipelineColumn, moveHiringPipelineColumn,
    resetHiringPipelineColumnsToDefault,
  }), [
    isDataLoading, candidates, teamMembers, commissions, blackFridayCondition, updateBlackFridayCondition, metricGoalModels, consultantGoalTiers, updateMetricGoalModels, walletClients, teamStructures, supportMaterials, cutoffPeriods, onboardingSessions, onboardingTemplateVideos,
    checklistStructure, consultantGoalsStructure, interviewStructure, templates, hiringOrigins, salesOrigins, interviewers, pvs,
    crmPipelines, crmStages, crmFields, crmLeads, crmOwnerUserId,
    dailyChecklists, dailyChecklistItems, dailyChecklistAssignments, dailyChecklistCompletions,
    weeklyTargets, weeklyTargetItems, weeklyTargetAssignments, metricLogs, dailyMetricsConfig, supportMaterialsV2, supportMaterialAssignments,
    leadTasks, gestorTasks, gestorTaskCompletions, financialEntries, formCadastros, formFiles, notifications, teamProductionGoals,
    coldCallLeads, coldCallLogs, coldCallConsultants, coldCallGoals, updateColdCallGoals, coldCallConsultantGoals, updateColdCallConsultantGoals, updateAllColdCallConsultantGoals, updateColdCallGoalsAndConsultants, coldCallTutorial, updateColdCallTutorial, processes, contratos, theme, hiringPipelineColumns,
    toggleTheme, updateConfig, resetLocalState, refetchCommissions, calculateCompetenceMonth, isGestorTaskDueOnDate, calculateNotifications, onMarkAsRead, onMarkAllAsRead,
    addCandidate, updateCandidate, deleteCandidate, toggleChecklistItem,
    addChecklistStage, updateChecklistStage, deleteChecklistStage, moveChecklistStage,
    addChecklistItem, updateChecklistItem, deleteChecklistItem, moveChecklistItem,
    resetChecklistToDefault,
    addDailyChecklist, updateDailyChecklist, deleteDailyChecklist,
    addDailyChecklistItem, updateDailyChecklistItem, deleteDailyChecklistItem, moveDailyChecklistItem,
    addWeeklyTarget, updateWeeklyTarget, deleteWeeklyTarget,
    addWeeklyTargetItem, updateWeeklyTargetItem, deleteWeeklyTargetItem, updateWeeklyTargetItemOrder,
    assignWeeklyTargetToConsultant, unassignWeeklyTargetFromConsultant,
    addMetricLog, updateMetricLog, deleteMetricLog,
    addDailyMetricConfig, updateDailyMetricConfig, deleteDailyMetricConfig, updateDailyMetricConfigOrder,
    addSupportMaterialV2, updateSupportMaterialV2, deleteSupportMaterialV2, assignSupportMaterialToConsultant, unassignSupportMaterialFromConsultant,
    addLeadTask, updateLeadTask, deleteLeadTask, toggleLeadTaskCompletion, updateLeadMeetingInvitationStatus,
    addGestorTask, updateGestorTask, deleteGestorTask, toggleGestorTaskCompletion,
    addFinancialEntry, updateFinancialEntry, deleteFinancialEntry,
    updateFormCadastro, deleteFormCadastro,
    addFeedback, updateFeedback, deleteFeedback, addTeamMemberFeedback, updateTeamMemberFeedback, deleteTeamMemberFeedback,
    addTeamMember, createIndicador, updateTeamMember, deleteTeamMember,
    indicadorDefaultCommission, updateIndicadorDefaultCommission,
    addTeamProductionGoal, updateTeamProductionGoal, deleteTeamProductionGoal,
    addCutoffPeriod, updateCutoffPeriod, deleteCutoffPeriod,
    hasPendingSecretariaTasks,
    addColdCallLead, updateColdCallLead, deleteColdCallLead, addColdCallLog, getColdCallMetrics, addColdCallLeadsWithAssignments, addColdCallLogForConsultant,
    addColdCallConsultant, updateColdCallConsultant, deleteColdCallConsultant,
    createCrmLeadFromColdCall,
    addProcess, updateProcess, deleteProcess, deleteProcessAttachment,
    addContrato, deleteContrato,
    addHiringPipelineColumn, updateHiringPipelineColumn, deleteHiringPipelineColumn, moveHiringPipelineColumn,
    resetHiringPipelineColumnsToDefault,
    applyInstallmentStatusUpdates,
  ]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useAppContext = () => {
  const context = useContext(AppContext);
  if (context === undefined) throw new Error('useAppContext must be usado dentro de um AppProvider');
  return context;
};

export const useApp = useAppContext;