import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  ArrowDown,
  ArrowUp,
  Ban,
  KanbanSquare,
  Percent,
  CheckCircle2,
  Eye,
  KeyRound,
  Link2,
  Loader2,
  Pencil,
  Trash2,
  Plus,
  Power,
  Search,
  Target,
  Trophy,
  Unlink,
  UserPlus,
  Users,
  X,
} from 'lucide-react';

import { useApp } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';
import { formatCpf, generateRandomPassword } from '@/utils/authUtils';
import { hasRole } from '@/lib/teamMember';
import {
  buildRankingGeral,
  fetchIndicadoresConfig,
  saveRankingFakeProfiles,
  formatIndicadorRates,
  deriveIndicacaoStatus,
  fetchIndicacoes,
  getIndicadorCommissionTotals,
  getLeadForIndicacao,
  getStageForLead,
  resolveMemberName,
  suggestCommissionsForIndicacao,
  updateIndicacao,
  buildCommissionFromLead,
  applyIndicadorSaleConditionToCommission,
  findCommissionForIndicacao,
  getEffectiveIndicadorRates,
  undoIndicadorSaleCondition,
  createIndicacoesPipelineWithDefaults,
  getIndicacoesPipeline,
  RankingFakeProfile,
} from '@/lib/indicacoes';
import { IndicadoresCrm } from '@/pages/gestor/IndicadoresCrm';
import { IndicadoresProspeccao, ProspectConversionInput } from '@/pages/gestor/IndicadoresProspeccao';
import StageModal from '@/components/crm/StageModal';
import { Commission, CrmStage, Indicacao, IndicadorRates, TeamMember } from '@/types';

const formatCurrency = (value: number) =>
  (Number.isFinite(value) ? value : 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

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

const parseCoefficient = (value: string) => {
  const parsed = Number(String(value || '').replace(',', '.'));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
};

const inputClass =
  'w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 dark:border-slate-600 dark:bg-slate-700 dark:text-white';
const labelClass = 'mb-1 block text-xs font-bold uppercase text-gray-500 dark:text-gray-400';

export const Indicadores = () => {
  const { updateTeamMember, createIndicador, teamMembers, commissions, updateCommission, addCommission, crmLeads, crmStages, crmPipelines, updateCrmLead, pvs, indicadorDefaultCommission, updateIndicadorDefaultCommission, addCrmPipeline, addCrmStage, updateCrmStage, deleteCrmStage, updateCrmStageOrder } = useApp();
  const { resetConsultantPasswordViaEdge } = useAuth();

  const [indicacoes, setIndicacoes] = useState<Indicacao[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'gestao' | 'crm' | 'prospeccao'>('gestao');
  const [defInd1, setDefInd1] = useState('');
  const [defInd2, setDefInd2] = useState('');
  const [defGes1, setDefGes1] = useState('');
  const [defGes2, setDefGes2] = useState('');
  const [defGes3, setDefGes3] = useState('');
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [responsavelFilter, setResponsavelFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  const [isIndicadorModalOpen, setIsIndicadorModalOpen] = useState(false);
  const [convertingLeadId, setConvertingLeadId] = useState<string | null>(null);
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [isSavingIndicador, setIsSavingIndicador] = useState(false);
  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formBirthDate, setFormBirthDate] = useState('');
  const [formCpf, setFormCpf] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formResponsavelId, setFormResponsavelId] = useState('');
  const [formRate1, setFormRate1] = useState('');
  const [formRate2, setFormRate2] = useState('');

  const [credentialsModal, setCredentialsModal] = useState<{ title: string; email: string; password: string; hint?: string } | null>(null);
  const [linkingIndicacao, setLinkingIndicacao] = useState<Indicacao | null>(null);
  const [linkSearch, setLinkSearch] = useState('');
  const [selectedCommissionId, setSelectedCommissionId] = useState('');
  const [linkRate1, setLinkRate1] = useState('');
  const [linkRate2, setLinkRate2] = useState('');
  const [linkGestor1, setLinkGestor1] = useState('');
  const [linkGestor2, setLinkGestor2] = useState('');
  const [linkGestor3, setLinkGestor3] = useState('');
  const [linkMode, setLinkMode] = useState<'existente' | 'crm'>('crm');
  const [isStageModalOpen, setIsStageModalOpen] = useState(false);
  const [fakeProfiles, setFakeProfiles] = useState<RankingFakeProfile[]>([]);
  const [fakeNome, setFakeNome] = useState('');
  const [fakeIndicacoes, setFakeIndicacoes] = useState('');
  const [fakeVendas, setFakeVendas] = useState('');
  const [fakeCredito, setFakeCredito] = useState('');
  const [fakeComissao, setFakeComissao] = useState('');
  const [editingFakeId, setEditingFakeId] = useState<string | null>(null);
  const [editingStage, setEditingStage] = useState<CrmStage | null>(null);
  const [crmCliente, setCrmCliente] = useState('');
  const [crmCredito, setCrmCredito] = useState('');
  const [crmDataVenda, setCrmDataVenda] = useState('');
  const [crmTipo, setCrmTipo] = useState<'Imóvel' | 'Veículo'>('Imóvel');
  const [crmGrupo, setCrmGrupo] = useState('');
  const [crmCota, setCrmCota] = useState('');
  const [crmPv, setCrmPv] = useState('');
  const [crmConsultorId, setCrmConsultorId] = useState('');
  const [isLinking, setIsLinking] = useState(false);

  const loadIndicacoes = async () => {
    setIsLoading(true);
    try {
      const [allIndicacoes, config] = await Promise.all([fetchIndicacoes(), fetchIndicadoresConfig()]);
      setIndicacoes(allIndicacoes);
      setFakeProfiles(config.fakeProfiles);
    } finally {
      setIsLoading(false);
    }
  };

  const persistFakeProfiles = async (next: RankingFakeProfile[]) => {
    setFakeProfiles(next);
    try {
      await saveRankingFakeProfiles(next);
    } catch {
      toast.error('Erro ao salvar os perfis fictícios.');
    }
  };

  const formatPtNumber = (value: number) =>
    value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const handleFakeCreditoChange = (value: string) => {
    setFakeCredito(value);
    const credit = Number(String(value || '').replace(/\./g, '').replace(',', '.'));
    const rates = indicadorDefaultCommission?.indicadorRates;
    if (Number.isFinite(credit) && credit > 0 && rates) {
      const total = credit * ((rates.p1_10 * 10 + rates.p11_13 * 3) / 100) * 0.8;
      setFakeComissao(formatPtNumber(total));
    }
  };

  const handleSaveFakeProfile = () => {
    const nome = fakeNome.trim();
    if (!nome) {
      toast.error('Informe o nome do perfil fictício.');
      return;
    }
    const parsed = (value: string) => {
      const n = Number(String(value || '').replace(/\./g, '').replace(',', '.'));
      return Number.isFinite(n) && n > 0 ? n : 0;
    };
    const profile: RankingFakeProfile = {
      id: editingFakeId || crypto.randomUUID(),
      nome,
      indicacoes: Math.round(parsed(fakeIndicacoes)),
      vendas: Math.round(parsed(fakeVendas)),
      creditoVendido: parsed(fakeCredito),
      comissaoGerada: parsed(fakeComissao),
    };
    const next = editingFakeId
      ? fakeProfiles.map((item) => (item.id === editingFakeId ? profile : item))
      : [...fakeProfiles, profile];
    void persistFakeProfiles(next);
    setFakeNome(''); setFakeIndicacoes(''); setFakeVendas(''); setFakeCredito(''); setFakeComissao('');
    setEditingFakeId(null);
    toast.success(editingFakeId ? 'Perfil fictício atualizado!' : 'Perfil fictício adicionado ao ranking!');
  };

  useEffect(() => {
    loadIndicacoes();
  }, []);

  useEffect(() => {
    const ind = indicadorDefaultCommission?.indicadorRates;
    const ges = indicadorDefaultCommission?.gestorRates;
    setDefInd1(ind?.p1_10 ? String(ind.p1_10) : '');
    setDefInd2(ind?.p11_13 ? String(ind.p11_13) : '');
    setDefGes1(ges?.p1_10 ? String(ges.p1_10) : '');
    setDefGes2(ges?.p11_13 ? String(ges.p11_13) : '');
    setDefGes3(ges?.p14_mais ? String(ges.p14_mais) : '');
  }, [indicadorDefaultCommission]);

  const indicadores = useMemo(
    () => teamMembers.filter((member) => member.hierarchyLevel === 'INDICADOR' || member.roles.includes('INDICADOR')),
    [teamMembers],
  );

  const responsaveis = useMemo(
    () => teamMembers.filter((member) => member.isActive && (hasRole(member, 'GESTOR') || hasRole(member, 'SUPERVISOR'))),
    [teamMembers],
  );

  const consultores = useMemo(
    () =>
      teamMembers.filter(
        (member) =>
          member.isActive &&
          member.authUserId &&
          !hasRole(member, 'INDICADOR') &&
          !hasRole(member, 'SECRETARIA'),
      ),
    [teamMembers],
  );

  const memberByAuthId = useMemo(() => {
    const map = new Map<string, TeamMember>();
    indicadores.forEach((member) => {
      if (member.authUserId) map.set(member.authUserId, member);
      map.set(member.id, member);
    });
    return map;
  }, [indicadores]);

  const commissionsById = useMemo(
    () => new Map(commissions.map((commission) => [String(commission.id), commission])),
    [commissions],
  );

  const matchesPeriod = (dateValue?: string) => {
    if (!periodStart && !periodEnd) return true;
    if (!dateValue) return false;
    const key = String(dateValue).slice(0, 10);
    if (periodStart && key < periodStart) return false;
    if (periodEnd && key > periodEnd) return false;
    return true;
  };

  const reports = useMemo(() => {
    const activeIndicadores = indicadores.filter((member) => member.isActive).length;
    let indicacoesPeriodo = 0;
    let vendasPeriodo = 0;
    let volumePeriodo = 0;
    let comissaoGerada = 0;
    let comissaoPaga = 0;
    let comissaoPendente = 0;

    indicacoes.forEach((indicacao) => {
      if (matchesPeriod(indicacao.created_at)) indicacoesPeriodo += 1;
      if (!indicacao.commissionId) return;
      const commission = findCommissionForIndicacao(indicacao, commissions);
      if (!commission || !matchesPeriod(commission.date)) return;
      const member = memberByAuthId.get(indicacao.indicadorId);
      const totals = getIndicadorCommissionTotals(commission, {
        rates: getEffectiveIndicadorRates(commission, indicacao, member, indicadorDefaultCommission),
      }, { until13: true });
      vendasPeriodo += 1;
      volumePeriodo += Number(commission.value) || 0;
      comissaoGerada += totals.total;
      comissaoPaga += totals.recebidas;
      comissaoPendente += totals.aReceber;
    });

    return {
      cadastrados: indicadores.length,
      ativos: activeIndicadores,
      indicacoesPeriodo,
      vendasPeriodo,
      volumePeriodo,
      comissaoGerada,
      comissaoPaga,
      comissaoPendente,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [indicadores, indicacoes, commissionsById, memberByAuthId, periodStart, periodEnd]);

  const filteredIndicadores = useMemo(() => {
    if (responsavelFilter === 'all') return indicadores;
    return indicadores.filter((member) => member.indicadorResponsavelId === responsavelFilter);
  }, [indicadores, responsavelFilter]);

  const filteredIndicacoes = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return indicacoes.filter((indicacao) => {
      const member = memberByAuthId.get(indicacao.indicadorId);
      if (responsavelFilter !== 'all' && member?.indicadorResponsavelId !== responsavelFilter) return false;
      if (!term) return true;
      return (
        indicacao.nomeIndicado.toLowerCase().includes(term) ||
        String(indicacao.telefone || '').toLowerCase().includes(term) ||
        String(member?.name || '').toLowerCase().includes(term)
      );
    });
  }, [indicacoes, searchTerm, responsavelFilter, memberByAuthId]);

  const rankingGeral = useMemo(
    () => buildRankingGeral({ indicadores, indicacoes, commissions, fakeProfiles, defaultCommission: indicadorDefaultCommission }),
    [indicadores, indicacoes, commissions, fakeProfiles, indicadorDefaultCommission],
  );

  const indPipeline = useMemo(() => getIndicacoesPipeline(crmPipelines, crmStages), [crmPipelines, crmStages]);
  const indStages = useMemo(() => {
    if (!indPipeline) return [] as CrmStage[];
    return crmStages
      .filter((stage) => stage.pipeline_id === indPipeline.id)
      .sort((a, b) => a.order_index - b.order_index);
  }, [indPipeline, crmStages]);

  const handleCreateIndPipeline = async () => {
    try {
      await createIndicacoesPipelineWithDefaults(addCrmPipeline, addCrmStage);
      toast.success('Pipeline de Indicações criada! A primeira coluna é “Novas Indicações”.');
    } catch {
      toast.error('Erro ao criar o pipeline de indicações.');
    }
  };

  const handleMoveIndStage = async (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= indStages.length) return;
    const next = [...indStages];
    [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
    try {
      await updateCrmStageOrder(next);
    } catch {
      toast.error('Erro ao reordenar a etapa.');
    }
  };

  const handleDeleteIndStage = async (stage: CrmStage) => {
    if (!window.confirm(`Excluir a etapa "${stage.name}"? As indicações nela ficarão sem etapa definida.`)) return;
    try {
      await deleteCrmStage(stage.id);
      toast.success('Etapa excluída.');
    } catch {
      toast.error('Erro ao excluir a etapa.');
    }
  };

  const readFormRates = () => {
    const rates = {
      p1_10: parseCoefficient(formRate1),
      p11_13: parseCoefficient(formRate2),
      p14_mais: 0,
    };
    return rates.p1_10 > 0 || rates.p11_13 > 0 || rates.p14_mais > 0 ? rates : undefined;
  };

  const ratesFromMember = (member?: TeamMember | null) => {
    if (member?.indicadorRates) {
      return {
        r1: String(member.indicadorRates.p1_10),
        r2: String(member.indicadorRates.p11_13),
        r3: String(member.indicadorRates.p14_mais),
      };
    }
    if (!member && indicadorDefaultCommission?.indicadorRates) {
      const d = indicadorDefaultCommission.indicadorRates;
      return { r1: d.p1_10 ? String(d.p1_10) : '', r2: d.p11_13 ? String(d.p11_13) : '', r3: d.p14_mais ? String(d.p14_mais) : '' };
    }
    const legacy = member?.commissionCoefficient !== undefined ? String(member.commissionCoefficient) : '';
    return { r1: legacy, r2: legacy, r3: legacy };
  };

  const openCreateModal = (prefill?: ProspectConversionInput) => {
    setEditingMember(null);
    setConvertingLeadId(prefill?.leadId || null);
    setFormName(prefill?.nome || '');
    setFormPhone(prefill?.telefone || '');
    setFormBirthDate('');
    setFormCpf('');
    setFormEmail(prefill?.email || '');
    setFormResponsavelId('');
    { const r = ratesFromMember(null); setFormRate1(r.r1); setFormRate2(r.r2); }
    setIsIndicadorModalOpen(true);
  };

  const openEditModal = (member: TeamMember) => {
    setEditingMember(member);
    setFormName(member.name || '');
    setFormPhone(member.phone || '');
    setFormBirthDate(member.dateOfBirth || '');
    setFormCpf(member.cpf || '');
    setFormEmail(member.email || '');
    setFormResponsavelId(member.indicadorResponsavelId || '');
    { const r = ratesFromMember(member); setFormRate1(r.r1); setFormRate2(r.r2); }
    setIsIndicadorModalOpen(true);
  };

  const handleSaveIndicador = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSavingIndicador(true);
    try {
      if (editingMember) {
        await updateTeamMember(editingMember.id, {
          name: formName.trim(),
          phone: formPhone.trim(),
          dateOfBirth: formBirthDate || undefined,
          indicadorResponsavelId: formResponsavelId || undefined,
          indicadorRates: readFormRates(),
          commissionCoefficient: undefined,
        });
        toast.success('Indicador atualizado!');
      } else {
        const result = await createIndicador({
          name: formName.trim(),
          phone: formPhone.trim(),
          dateOfBirth: formBirthDate,
          cpf: formCpf,
          email: formEmail.trim(),
          responsavelGestorId: formResponsavelId || undefined,
          indicadorRates: readFormRates(),
        });
        if (convertingLeadId) {
          const lead = crmLeads.find((item) => item.id === convertingLeadId);
          if (lead) {
            await updateCrmLead(convertingLeadId, {
              data: { ...lead.data, convertidoIndicadorId: result.authUserId, email: formEmail.trim() || lead.data?.email },
            });
          }
          setConvertingLeadId(null);
        }
        setCredentialsModal({
          title: `Acesso de ${formName.trim()} criado!`,
          email: formEmail.trim(),
          password: result.tempPassword,
          hint: result.passwordMode === 'cpf6'
            ? 'O Supabase não aceita senha de só 3 dígitos: usamos 6 dígitos do CPF (3 primeiros + 3 últimos). Troca obrigatória no primeiro acesso.'
            : result.passwordMode === 'gerada'
              ? 'O Supabase recusou a senha derivada do CPF, então geramos uma senha temporária forte (acima). Troca obrigatória no primeiro acesso.'
              : 'Senha inicial = 3 primeiros dígitos do CPF. O indicador troca no primeiro acesso. Login pelo CPF completo.',
        });
      }
      setIsIndicadorModalOpen(false);
    } catch (error: any) {
      toast.error(`Erro ao salvar indicador: ${error?.message || 'tente novamente'}`);
    } finally {
      setIsSavingIndicador(false);
    }
  };

  const handleToggleActive = async (member: TeamMember) => {
    try {
      await updateTeamMember(member.id, { isActive: !member.isActive });
      toast.success(member.isActive ? `${member.name} bloqueado.` : `${member.name} ativado.`);
    } catch {
      toast.error('Erro ao atualizar o acesso.');
    }
  };

  const handleResetPassword = async (member: TeamMember) => {
    if (!member.authUserId) {
      toast.error('Este indicador ainda não tem acesso criado.');
      return;
    }
    if (!window.confirm(`Redefinir a senha de ${member.name}? A senha atual deixa de valer.`)) return;
    const tempPassword = generateRandomPassword(8);
    try {
      const { userEmail } = await resetConsultantPasswordViaEdge(member.authUserId, tempPassword);
      setCredentialsModal({
        title: `Senha de ${member.name} redefinida!`,
        email: userEmail || member.email || '',
        password: tempPassword,
        hint: 'Entregue esta senha ao indicador; ele troca no primeiro acesso.',
      });
    } catch (error: any) {
      toast.error(`Erro ao redefinir senha: ${error?.message || 'tente novamente'}`);
    }
  };

  const openLinkModal = (indicacao: Indicacao) => {
    const member = memberByAuthId.get(indicacao.indicadorId);
    setLinkingIndicacao(indicacao);
    setLinkSearch('');
    setSelectedCommissionId('');
    { const r = ratesFromMember(member); setLinkRate1(r.r1); setLinkRate2(r.r2); }
    const ges = indicadorDefaultCommission?.gestorRates;
    setLinkGestor1(ges?.p1_10 ? String(ges.p1_10) : '');
    setLinkGestor2(ges?.p11_13 ? String(ges.p11_13) : '');
    setLinkGestor3(ges?.p14_mais ? String(ges.p14_mais) : '');

    const lead = getLeadForIndicacao(indicacao, crmLeads);
    const leadCredit = Number(lead?.sold_credit_value) || Number(lead?.proposal_value) || 0;
    setLinkMode(lead && leadCredit > 0 ? 'crm' : 'existente');
    setCrmCliente(lead?.name || indicacao.nomeIndicado);
    setCrmCredito(leadCredit ? String(leadCredit) : '');
    setCrmDataVenda((lead?.sale_date || new Date().toISOString().split('T')[0]) as string);
    setCrmGrupo(String(lead?.sold_group || ''));
    setCrmCota(String(lead?.sold_quota || ''));
    setCrmPv(pvs[0] || '');
    setCrmConsultorId(lead?.consultant_id || '');
  };

  const readLinkGestorRates = () => {
    const rates = {
      p1_10: parseCoefficient(linkGestor1),
      p11_13: parseCoefficient(linkGestor2),
      p14_mais: parseCoefficient(linkGestor3),
    };
    return rates.p1_10 > 0 || rates.p11_13 > 0 || rates.p14_mais > 0 ? rates : undefined;
  };

  const linkCandidates = useMemo(() => {
    if (!linkingIndicacao) return [] as Commission[];
    const ownLinked = commissions.filter(
      (commission) => commission.indicacaoId && String(commission.indicacaoId) === String(linkingIndicacao.id),
    );
    const suggested = suggestCommissionsForIndicacao(linkingIndicacao, commissions);
    const suggestedIds = new Set(suggested.map((commission) => String(commission.id)));
    const term = linkSearch.trim().toLowerCase();
    const rest = commissions
      .filter((commission) => !commission.indicacaoId && !suggestedIds.has(String(commission.id)))
      .filter((commission) => !term || String(commission.clientName || '').toLowerCase().includes(term))
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const filteredSuggested = term
      ? suggested.filter((commission) => String(commission.clientName || '').toLowerCase().includes(term))
      : suggested;
    return [...ownLinked, ...filteredSuggested, ...rest];
  }, [linkingIndicacao, commissions, linkSearch]);

  const selectedLinkCommission = useMemo(
    () => commissions.find((commission) => String(commission.id) === selectedCommissionId),
    [commissions, selectedCommissionId],
  );

  const linkRates = useMemo(() => {
    const rates = {
      p1_10: parseCoefficient(linkRate1),
      p11_13: parseCoefficient(linkRate2),
      p14_mais: 0,
    };
    return rates.p1_10 > 0 || rates.p11_13 > 0 || rates.p14_mais > 0 ? rates : undefined;
  }, [linkRate1, linkRate2]);

  const linkPreview = useMemo(() => {
    if (!selectedLinkCommission) return null;
    return getIndicadorCommissionTotals(selectedLinkCommission, { rates: linkRates }, { until13: true });
  }, [selectedLinkCommission, linkRates]);

  const linkGestorPreview = useMemo(() => {
    if (!selectedLinkCommission) return null;
    return getIndicadorCommissionTotals(selectedLinkCommission, { rates: readLinkGestorRates() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedLinkCommission, linkGestor1, linkGestor2, linkGestor3]);

  const crmPreview = useMemo(() => {
    const credit = Number(String(crmCredito || '').replace(',', '.'));
    if (!Number.isFinite(credit) || credit <= 0) return null;
    const ind = linkRates;
    const ges = readLinkGestorRates();
    const sum = (r?: IndicadorRates, until13 = false) => (r ? r.p1_10 * 10 + r.p11_13 * 3 + (until13 ? 0 : r.p14_mais) : 0);
    return {
      indicadorTotal: credit * (sum(ind, true) / 100) * 0.8,
      gestorTotal: credit * (sum(ges) / 100) * 0.8,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [crmCredito, linkRate1, linkRate2, linkGestor1, linkGestor2, linkGestor3]);

  const handleConfirmLink = async (commission: Commission) => {
    if (!linkingIndicacao) return;
    setIsLinking(true);
    try {
      const member = memberByAuthId.get(linkingIndicacao.indicadorId);
      const applied = applyIndicadorSaleConditionToCommission(commission, {
        indicadorNome: member?.name || linkingIndicacao.indicadorNome || 'Indicador',
        indicadorAuthId: linkingIndicacao.indicadorId,
        indicacaoId: linkingIndicacao.id,
        indRates: linkRates,
        gestorRates: readLinkGestorRates(),
      });
      await updateCommission(commission.db_id || commission.id, applied);
      await updateIndicacao(linkingIndicacao.id, {
        commissionId: String(commission.id),
        indicadorRates: linkRates,
        indicadorGestorRates: readLinkGestorRates(),
      });
      toast.success(`Venda de ${commission.clientName} vinculada a ${linkingIndicacao.nomeIndicado}!`);
      setLinkingIndicacao(null);
      await loadIndicacoes();
    } catch (error: any) {
      toast.error(`Erro ao vincular comissão: ${error?.message || 'tente novamente'}`);
    } finally {
      setIsLinking(false);
    }
  };

  const handleCreateSaleFromCrm = async () => {
    if (!linkingIndicacao) return;
    const credit = Number(String(crmCredito || '').replace(',', '.'));
    if (!Number.isFinite(credit) || credit <= 0) {
      toast.error('Informe o valor do crédito vendido/proposto.');
      return;
    }
    if (!crmGrupo.trim() || !crmCota.trim() || !crmPv) {
      toast.error('Preencha grupo, cota e PV da venda.');
      return;
    }

    const member = memberByAuthId.get(linkingIndicacao.indicadorId);
    const consultor = teamMembers.find((item) => (item.authUserId || item.id) === crmConsultorId);
    const lead = getLeadForIndicacao(linkingIndicacao, crmLeads);
    if (lead && lead.consultant_id !== crmConsultorId) {
      await updateCrmLead(lead.id, { consultant_id: crmConsultorId });
    }

    const payload = buildCommissionFromLead({
      indicacao: linkingIndicacao,
      clienteNome: crmCliente.trim() || linkingIndicacao.nomeIndicado,
      credito: credit,
      dataVenda: crmDataVenda || new Date().toISOString().split('T')[0],
      tipo: crmTipo,
      grupo: crmGrupo.trim(),
      cota: crmCota.trim(),
      pv: crmPv,
      consultorNome: consultor?.name || '',
      gestorNome: resolveMemberName(teamMembers, member?.indicadorResponsavelId) || undefined,
      indicadorNome: member?.name || linkingIndicacao.indicadorNome || 'Indicador',
      indRates: linkRates,
      gestorRates: readLinkGestorRates(),
    });

    setIsLinking(true);
    try {
      await addCommission(payload);
      await updateIndicacao(linkingIndicacao.id, {
        commissionId: String(payload.id),
        indicadorRates: linkRates,
        indicadorGestorRates: readLinkGestorRates(),
      });
      toast.success('Venda registrada e vinculada à indicação!');
      setLinkingIndicacao(null);
      await loadIndicacoes();
    } catch (error: any) {
      toast.error(`Erro ao registrar a venda: ${error?.message || 'tente novamente'}`);
    } finally {
      setIsLinking(false);
    }
  };

  const handleUnlink = async (indicacao: Indicacao) => {
    if (!indicacao.commissionId) return;
    if (!window.confirm('Desvincular esta comissão da indicação? Os valores do indicador serão removidos.')) return;
    try {
      const linkedCommission = commissions.find(
        (commission) => String(commission.id) === String(indicacao.commissionId),
      );
      if (linkedCommission) {
        await updateCommission(linkedCommission.db_id || linkedCommission.id, undoIndicadorSaleCondition(linkedCommission));
      }
      await updateIndicacao(indicacao.id, { commissionId: undefined, coeficienteAplicado: undefined, indicadorRates: undefined, indicadorGestorRates: undefined });
      toast.success('Comissão desvinculada.');
      await loadIndicacoes();
    } catch {
      toast.error('Erro ao desvincular.');
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-10 w-10 animate-spin text-brand-500" />
      </div>
    );
  }

  const reportCards = [
    { label: 'Indicadores cadastrados', value: String(reports.cadastrados) },
    { label: 'Indicadores ativos', value: String(reports.ativos) },
    { label: 'Indicações no período', value: String(reports.indicacoesPeriodo) },
    { label: 'Vendas no período', value: String(reports.vendasPeriodo) },
    { label: 'Crédito vendido (período)', value: formatCurrency(reports.volumePeriodo) },
    { label: 'Comissões de indicadores', value: formatCurrency(reports.comissaoGerada) },
    { label: 'Já pagas', value: formatCurrency(reports.comissaoPaga) },
    { label: 'Pendentes', value: formatCurrency(reports.comissaoPendente) },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl p-4 sm:p-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-black text-gray-900 dark:text-white">
            <Target className="h-6 w-6 text-brand-500" /> Programa de Indicadores
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Cadastre indicadores, acompanhe indicações, atribua consultores e vincule vendas às comissões.
          </p>
        </div>
        <button
          onClick={() => openCreateModal()}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-black text-white shadow-lg shadow-brand-500/20 transition hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" /> Novo Indicador
        </button>
      </div>

      <div className="mb-5 flex w-fit flex-wrap gap-1 rounded-xl bg-gray-100 p-1 dark:bg-slate-800">
        <button
          onClick={() => setActiveTab('gestao')}
          className={`rounded-lg px-4 py-2 text-sm font-bold transition ${activeTab === 'gestao' ? 'bg-white text-brand-600 shadow-sm dark:bg-slate-700 dark:text-brand-400' : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'}`}
        >
          Indicadores e Indicações
        </button>
        <button
          onClick={() => setActiveTab('prospeccao')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-bold transition ${activeTab === 'prospeccao' ? 'bg-white text-brand-600 shadow-sm dark:bg-slate-700 dark:text-brand-400' : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'}`}
        >
          <UserPlus className="h-4 w-4" /> Prospecção
        </button>
        <button
          onClick={() => setActiveTab('crm')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-bold transition ${activeTab === 'crm' ? 'bg-white text-brand-600 shadow-sm dark:bg-slate-700 dark:text-brand-400' : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'}`}
        >
          <KanbanSquare className="h-4 w-4" /> CRM de Indicações
        </button>
      </div>

      {activeTab === 'gestao' ? (
      <>

      <div className="mb-6 rounded-2xl border border-brand-200 bg-brand-50 p-5 dark:border-brand-900/50 dark:bg-brand-900/10">
        <div className="mb-1 flex items-center gap-2">
          <Percent className="h-5 w-5 text-brand-600 dark:text-brand-400" />
          <h2 className="font-bold text-gray-900 dark:text-white">Comissão padrão do programa</h2>
        </div>
        <p className="mb-4 text-xs text-gray-500 dark:text-gray-400">
          Percentuais por parcela (igual ao cadastro de venda), aplicados a todos os indicadores e sugeridos em cada venda.
          Para mudar só de um indicador, use Editar no cadastro dele.
        </p>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl bg-white p-4 dark:bg-slate-800">
            <p className="mb-2 text-xs font-black uppercase tracking-wide text-green-700 dark:text-green-300">Indicador (% do crédito)</p>
            <div className="grid grid-cols-2 gap-2">
              <div><label className="mb-1 block text-[11px] font-bold text-gray-400" htmlFor="def-ind-1">1ª–10ª</label><input id="def-ind-1" inputMode="decimal" value={defInd1} onChange={(e) => setDefInd1(e.target.value)} className={inputClass} placeholder="0,05" /></div>
              <div><label className="mb-1 block text-[11px] font-bold text-gray-400" htmlFor="def-ind-2">11ª–13ª</label><input id="def-ind-2" inputMode="decimal" value={defInd2} onChange={(e) => setDefInd2(e.target.value)} className={inputClass} placeholder="0,08" /></div>
            </div>
          </div>
          <div className="rounded-xl bg-white p-4 dark:bg-slate-800">
            <p className="mb-2 text-xs font-black uppercase tracking-wide text-amber-700 dark:text-amber-300">Gestor (% do crédito)</p>
            <div className="grid grid-cols-3 gap-2">
              <div><label className="mb-1 block text-[11px] font-bold text-gray-400" htmlFor="def-ges-1">1ª–10ª</label><input id="def-ges-1" inputMode="decimal" value={defGes1} onChange={(e) => setDefGes1(e.target.value)} className={inputClass} placeholder="Ex.: 0,03" /></div>
              <div><label className="mb-1 block text-[11px] font-bold text-gray-400" htmlFor="def-ges-2">11ª–13ª</label><input id="def-ges-2" inputMode="decimal" value={defGes2} onChange={(e) => setDefGes2(e.target.value)} className={inputClass} placeholder="Ex.: 0,06" /></div>
              <div><label className="mb-1 block text-[11px] font-bold text-gray-400" htmlFor="def-ges-3">15ª</label><input id="def-ges-3" inputMode="decimal" value={defGes3} onChange={(e) => setDefGes3(e.target.value)} className={inputClass} placeholder="Ex.: 0,1" /></div>
            </div>
          </div>
        </div>
        <button
          onClick={() => {
            updateIndicadorDefaultCommission({
              indicadorRates: { p1_10: parseCoefficient(defInd1), p11_13: parseCoefficient(defInd2), p14_mais: 0 },
              gestorRates: { p1_10: parseCoefficient(defGes1), p11_13: parseCoefficient(defGes2), p14_mais: parseCoefficient(defGes3) },
            });
            toast.success('Comissão padrão do programa salva!');
          }}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-black text-white transition hover:bg-brand-700"
        >
          <Percent className="h-4 w-4" /> Salvar comissão padrão
        </button>
      </div>

      <div className="mb-6 rounded-2xl border border-gray-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-bold text-gray-900 dark:text-white">
            <KanbanSquare className="h-5 w-5 text-brand-500" /> Pipeline de Indicações
          </h2>
          {indPipeline ? (
            <button
              onClick={() => { setEditingStage(null); setIsStageModalOpen(true); }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-sm font-black text-white transition hover:bg-brand-700"
            >
              <Plus className="h-4 w-4" /> Nova etapa
            </button>
          ) : (
            <button
              onClick={() => void handleCreateIndPipeline()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-sm font-black text-white transition hover:bg-brand-700"
            >
              <KanbanSquare className="h-4 w-4" /> Criar pipeline de Indicações
            </button>
          )}
        </div>
        <p className="mb-4 text-xs text-gray-500 dark:text-gray-400">
          {indPipeline
            ? <>Pipeline <strong>{indPipeline.name}</strong> — estas são as colunas do CRM de Indicações. Toda indicação nova entra na primeira coluna (<strong>Novas Indicações</strong>). Renomeie, reordene, ative/desative e marque Ganha/Perdida/No-Show.</>
            : 'Ainda não há pipeline própria das indicações. Crie com as etapas padrão ou configure depois.'}
        </p>
        {indPipeline && (
          <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200 dark:divide-slate-700 dark:border-slate-700">
            {indStages.map((stage, index) => (
              <li key={stage.id} className={`flex flex-wrap items-center justify-between gap-2 px-4 py-3 ${!stage.is_active ? 'opacity-50' : ''}`}>
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gray-100 text-[11px] font-black text-gray-500 dark:bg-slate-700 dark:text-gray-300">{index + 1}</span>
                  <div>
                    <p className="font-bold text-gray-900 dark:text-white">{stage.name}</p>
                    <div className="flex gap-2 text-[11px] font-bold">
                      {stage.is_won && <span className="text-green-600">Ganha</span>}
                      {stage.is_lost && <span className="text-red-600">Perdida</span>}
                      {stage.is_no_show && <span className="text-rose-600">No-Show</span>}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => void handleMoveIndStage(index, 'up')} disabled={index === 0} title="Mover para cima" className="rounded-lg p-1.5 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700 disabled:opacity-30 dark:hover:bg-slate-700"><ArrowUp className="h-4 w-4" /></button>
                  <button onClick={() => void handleMoveIndStage(index, 'down')} disabled={index === indStages.length - 1} title="Mover para baixo" className="rounded-lg p-1.5 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700 disabled:opacity-30 dark:hover:bg-slate-700"><ArrowDown className="h-4 w-4" /></button>
                  <button
                    onClick={async () => { try { await updateCrmStage(stage.id, { is_active: !stage.is_active }); } catch { toast.error('Erro ao ativar/desativar a etapa.'); } }}
                    title={stage.is_active ? 'Desativar etapa' : 'Ativar etapa'}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${stage.is_active ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300' : 'bg-gray-100 text-gray-500 dark:bg-slate-700 dark:text-gray-300'}`}
                  >
                    {stage.is_active ? 'Ativa' : 'Inativa'}
                  </button>
                  <button onClick={() => { setEditingStage(stage); setIsStageModalOpen(true); }} title="Editar etapa" className="rounded-lg p-1.5 text-gray-400 transition hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-slate-700"><Pencil className="h-4 w-4" /></button>
                  <button onClick={() => void handleDeleteIndStage(stage)} title="Excluir etapa" className="rounded-lg p-1.5 text-gray-400 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-slate-700"><Trash2 className="h-4 w-4" /></button>
                </div>
              </li>
            ))}
            {indStages.length === 0 && (
              <li className="px-4 py-6 text-center text-sm text-gray-400">Nenhuma etapa ainda — clique em “Nova etapa”.</li>
            )}
          </ul>
        )}
      </div>

      <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 dark:border-amber-800/50 dark:bg-amber-900/10">
        <div className="mb-1 flex items-center gap-2">
          <Trophy className="h-5 w-5 text-amber-600" />
          <h2 className="font-bold text-gray-900 dark:text-white">Ranking — perfis fictícios</h2>
        </div>
        <p className="mb-4 text-xs text-gray-500 dark:text-gray-400">
          Nomes e números fictícios que aparecem no ranking dos indicadores para movimentar a competição.
          Eles não têm login, não recebem nada e não afetam vendas/comissões reais.
        </p>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
          <div className="col-span-2">
            <label className={labelClass} htmlFor="fake-nome">Nome do perfil</label>
            <input id="fake-nome" value={fakeNome} onChange={(e) => setFakeNome(e.target.value)} className={inputClass} placeholder="Ex.: Carlos Mendes" />
          </div>
          <div>
            <label className={labelClass} htmlFor="fake-ind">Indicações</label>
            <input id="fake-ind" inputMode="numeric" value={fakeIndicacoes} onChange={(e) => setFakeIndicacoes(e.target.value)} className={inputClass} placeholder="Ex.: 25" />
          </div>
          <div>
            <label className={labelClass} htmlFor="fake-vendas">Vendas</label>
            <input id="fake-vendas" inputMode="numeric" value={fakeVendas} onChange={(e) => setFakeVendas(e.target.value)} className={inputClass} placeholder="Ex.: 4" />
          </div>
          <div>
            <label className={labelClass} htmlFor="fake-credito">Crédito vendido (R$)</label>
            <input id="fake-credito" inputMode="decimal" value={fakeCredito} onChange={(e) => handleFakeCreditoChange(e.target.value)} onBlur={(e) => { const n = Number(e.target.value.replace(/\./g, '').replace(',', '.')); if (Number.isFinite(n) && n > 0) setFakeCredito(formatPtNumber(n)); }} className={inputClass} placeholder="Ex.: 450.000,00" />
          </div>
          <div>
            <label className={labelClass} htmlFor="fake-comissao">Comissão gerada (R$)</label>
            <input id="fake-comissao" inputMode="decimal" value={fakeComissao} onChange={(e) => setFakeComissao(e.target.value)} onBlur={(e) => { const n = Number(e.target.value.replace(/\./g, '').replace(',', '.')); if (Number.isFinite(n) && n > 0) setFakeComissao(formatPtNumber(n)); }} className={inputClass} placeholder="Calcula do crédito" />
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          <button onClick={handleSaveFakeProfile} className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-sm font-black text-white transition hover:bg-amber-600">
            <Plus className="h-4 w-4" /> {editingFakeId ? 'Salvar alteração' : 'Adicionar ao ranking'}
          </button>
          {editingFakeId && (
            <button
              onClick={() => { setEditingFakeId(null); setFakeNome(''); setFakeIndicacoes(''); setFakeVendas(''); setFakeCredito(''); setFakeComissao(''); }}
              className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-bold text-gray-700 dark:border-slate-600 dark:bg-slate-800 dark:text-gray-200"
            >
              Cancelar edição
            </button>
          )}
        </div>
        {fakeProfiles.length > 0 && (
          <ul className="mt-4 divide-y divide-amber-100 rounded-xl border border-amber-200 bg-white dark:divide-slate-700 dark:border-slate-700 dark:bg-slate-800">
            {fakeProfiles.map((profile) => (
              <li key={profile.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm">
                <span className="font-bold text-gray-900 dark:text-white">{profile.nome}</span>
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  {profile.indicacoes} ind. • {profile.vendas} vendas • {formatCurrency(profile.creditoVendido)} • comissão {formatCurrency(profile.comissaoGerada)}
                </span>
                <span className="flex gap-1">
                  <button
                    onClick={() => {
                      setEditingFakeId(profile.id);
                      setFakeNome(profile.nome);
                      setFakeIndicacoes(String(profile.indicacoes));
                      setFakeVendas(String(profile.vendas));
                      setFakeCredito(String(profile.creditoVendido));
                      setFakeComissao(String(profile.comissaoGerada));
                    }}
                    title="Editar perfil fictício"
                    className="rounded-lg p-1.5 text-gray-400 transition hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-slate-700"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => void persistFakeProfiles(fakeProfiles.filter((item) => item.id !== profile.id))}
                    title="Remover do ranking"
                    className="rounded-lg p-1.5 text-gray-400 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-slate-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {reportCards.map((card) => (
          <div key={card.label} className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
            <p className="text-[11px] font-bold uppercase tracking-wide text-gray-400">{card.label}</p>
            <p className="mt-1 truncate text-xl font-black text-gray-900 dark:text-white">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="mb-6 grid grid-cols-1 gap-3 rounded-2xl border border-gray-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800 md:grid-cols-[1fr_1fr_1.4fr]">
        <div>
          <label className={labelClass} htmlFor="indicadores-periodo-inicio">Período (início)</label>
          <input id="indicadores-periodo-inicio" type="date" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="indicadores-periodo-fim">Período (fim)</label>
          <input id="indicadores-periodo-fim" type="date" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="indicadores-responsavel">Gestor responsável</label>
          <select id="indicadores-responsavel" value={responsavelFilter} onChange={(e) => setResponsavelFilter(e.target.value)} className={inputClass}>
            <option value="all">Todos os responsáveis</option>
            {responsaveis.map((member) => (
              <option key={member.id} value={member.authUserId || member.id}>
                {member.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mb-8 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
        <div className="flex items-center gap-2 border-b border-gray-100 px-5 py-4 dark:border-slate-700">
          <Users className="h-5 w-5 text-brand-500" />
          <h2 className="font-bold text-gray-900 dark:text-white">Indicadores</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-left text-xs uppercase tracking-wide text-gray-400 dark:border-slate-700">
                <th className="px-4 py-3">Nome</th>
                <th className="px-4 py-3">Contato</th>
                <th className="px-4 py-3">Responsável</th>
                <th className="px-4 py-3 text-right">Coef. % (1–10 / 11–13)</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-slate-700">
              {filteredIndicadores.map((member) => (
                <tr key={member.id}>
                  <td className="px-4 py-3">
                    <p className="font-bold text-gray-900 dark:text-white">{member.name}</p>
                    <p className="text-xs text-gray-400">CPF {member.cpf ? formatCpf(member.cpf) : '—'}</p>
                  </td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                    {member.phone || '—'}
                    <br />
                    <span className="text-xs text-gray-400">{member.email || ''}</span>
                  </td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                    {resolveMemberName(teamMembers, member.indicadorResponsavelId) || '—'}
                  </td>
                  <td className="px-4 py-3 text-right text-xs font-bold text-gray-900 dark:text-white">
                    {formatIndicadorRates({ rates: member.indicadorRates, coefficient: member.commissionCoefficient }, { until13: true })}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                        member.isActive
                          ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'
                          : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'
                      }`}
                    >
                      {member.isActive ? 'Ativo' : 'Bloqueado'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <button onClick={() => openEditModal(member)} title="Editar" className="rounded-lg p-2 text-gray-400 transition hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-slate-700">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button onClick={() => handleResetPassword(member)} title="Redefinir senha" className="rounded-lg p-2 text-gray-400 transition hover:bg-amber-50 hover:text-amber-600 dark:hover:bg-slate-700">
                        <KeyRound className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleToggleActive(member)}
                        title={member.isActive ? 'Bloquear acesso' : 'Ativar acesso'}
                        className={`rounded-lg p-2 transition dark:hover:bg-slate-700 ${member.isActive ? 'text-red-500 hover:bg-red-50' : 'text-green-600 hover:bg-green-50'}`}
                      >
                        {member.isActive ? <Ban className="h-4 w-4" /> : <Power className="h-4 w-4" />}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredIndicadores.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-gray-400">
                    Nenhum indicador cadastrado para este filtro.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mb-8 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-4 dark:border-slate-700">
          <h2 className="flex items-center gap-2 font-bold text-gray-900 dark:text-white">
            <Eye className="h-5 w-5 text-brand-500" /> Indicações
          </h2>
          <div className="relative w-full max-w-xs">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Buscar indicado, telefone ou indicador..."
              className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-10 pr-3 text-sm text-gray-900 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 dark:border-slate-600 dark:bg-slate-700 dark:text-white"
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-left text-xs uppercase tracking-wide text-gray-400 dark:border-slate-700">
                <th className="px-4 py-3">Indicado</th>
                <th className="px-4 py-3">Indicador</th>
                <th className="px-4 py-3">Data</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Consultor (CRM)</th>
                <th className="px-4 py-3">Comissão</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-slate-700">
              {filteredIndicacoes.map((indicacao) => {
                const member = memberByAuthId.get(indicacao.indicadorId);
                const lead = getLeadForIndicacao(indicacao, crmLeads);
                const status = deriveIndicacaoStatus(indicacao, lead, getStageForLead(lead, crmStages));
                const commission = findCommissionForIndicacao(indicacao, commissions);
                return (
                  <tr key={indicacao.id}>
                    <td className="px-4 py-3">
                      <p className="font-bold text-gray-900 dark:text-white">{indicacao.nomeIndicado}</p>
                      <p className="text-xs text-gray-400">{indicacao.telefone}</p>
                      {indicacao.conversa && <p className="mt-0.5 max-w-xs truncate text-xs text-gray-400" title={indicacao.conversa}>“{indicacao.conversa}”</p>}
                    </td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{member?.name || indicacao.indicadorNome || '—'}</td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{formatDateBR(indicacao.created_at)}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-gray-100 px-2.5 py-1 text-[11px] font-bold text-gray-700 dark:bg-slate-700 dark:text-gray-300">{status}</span>
                    </td>
                    <td className="px-4 py-3">
                      {lead ? (
                        <select
                          value={lead.consultant_id || ''}
                          onChange={async (event) => {
                            try {
                              await updateCrmLead(lead.id, { consultant_id: event.target.value || null });
                              toast.success('Consultor atribuído à indicação!');
                            } catch {
                              toast.error('Erro ao atribuir consultor.');
                            }
                          }}
                          className="max-w-[190px] rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs font-semibold text-gray-700 dark:border-slate-600 dark:bg-slate-700 dark:text-gray-200"
                        >
                          <option value="">Aguardando atribuição</option>
                          {consultores.map((consultor) => (
                            <option key={consultor.id} value={consultor.authUserId || ''}>
                              {consultor.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-xs text-gray-400">sem lead no CRM</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                      {commission ? (
                        <span>
                          <strong className="text-gray-900 dark:text-white">{commission.clientName}</strong>
                          <br />
                          <span className="text-xs text-gray-400">{formatCurrency(Number(commission.value) || 0)} • coef. {formatIndicadorRates({ rates: indicacao.indicadorRates ?? commission.indicadorRates, coefficient: indicacao.coeficienteAplicado ?? commission.indicadorCoefficient }, { until13: true })}</span>
                        </span>
                      ) : (
                        <span className="text-xs text-gray-400">não vinculada</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="text-[11px] font-semibold text-gray-400">pelo CRM de Indicações</span>
                    </td>
                  </tr>
                );
              })}
              {filteredIndicacoes.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-sm text-gray-400">
                    Nenhuma indicação para este filtro.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
        <div className="flex items-center gap-2 border-b border-gray-100 px-5 py-4 dark:border-slate-700">
          <Trophy className="h-5 w-5 text-amber-500" />
          <h2 className="font-bold text-gray-900 dark:text-white">Ranking geral</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-left text-xs uppercase tracking-wide text-gray-400 dark:border-slate-700">
                <th className="px-4 py-3">#</th>
                <th className="px-4 py-3">Indicador</th>
                <th className="px-4 py-3 text-right">Indicações</th>
                <th className="px-4 py-3 text-right">Vendas</th>
                <th className="px-4 py-3 text-right">Crédito vendido</th>
                <th className="px-4 py-3 text-right">Comissão gerada</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-slate-700">
              {rankingGeral.map((row, index) => (
                <tr key={row.id}>
                  <td className="px-4 py-3 font-bold text-gray-900 dark:text-white">{index + 1}º</td>
                  <td className="px-4 py-3 font-bold text-gray-900 dark:text-white">
                    {row.nome}
                    {row.isFake && <span className="ml-2 rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-bold text-gray-500 dark:bg-slate-700 dark:text-gray-300">Fictício</span>}
                  </td>
                  <td className="px-4 py-3 text-right text-gray-600 dark:text-gray-300">{row.indicacoes}</td>
                  <td className="px-4 py-3 text-right font-bold text-gray-900 dark:text-white">{row.vendas}</td>
                  <td className="px-4 py-3 text-right text-gray-600 dark:text-gray-300">{formatCurrency(row.volume)}</td>
                  <td className="px-4 py-3 text-right font-bold text-emerald-700 dark:text-emerald-300">{formatCurrency(row.comissaoGerada)}</td>
                </tr>
              ))}
              {rankingGeral.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-gray-400">
                    Nenhum indicador cadastrado ainda.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      </>
      ) : activeTab === 'crm' ? (
        <IndicadoresCrm indicacoes={indicacoes} onReloadIndicacoes={loadIndicacoes} onLinkSale={openLinkModal} onUnlinkSale={(indicacao) => void handleUnlink(indicacao)} />
      ) : (
        <IndicadoresProspeccao onConvertProspect={(prospect) => openCreateModal(prospect)} />
      )}

      {isIndicadorModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setIsIndicadorModalOpen(false)}>
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-xl dark:bg-slate-800" onClick={(event) => event.stopPropagation()}>
            <div className="mb-4 flex items-start justify-between gap-3">
              <h3 className="flex items-center gap-2 text-lg font-black text-gray-900 dark:text-white">
                <UserPlus className="h-5 w-5 text-brand-500" />
                {editingMember ? 'Editar indicador' : 'Novo indicador'}
              </h3>
              <button onClick={() => setIsIndicadorModalOpen(false)} className="rounded-md p-1.5 text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveIndicador} className="space-y-4">
              <div>
                <label className={labelClass} htmlFor="ind-nome">Nome completo *</label>
                <input id="ind-nome" required value={formName} onChange={(e) => setFormName(e.target.value)} className={inputClass} placeholder="Nome do indicador" />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="ind-telefone">Telefone</label>
                  <input id="ind-telefone" value={formPhone} onChange={(e) => setFormPhone(e.target.value)} className={inputClass} placeholder="(44) 99999-0000" />
                </div>
                <div>
                  <label className={labelClass} htmlFor="ind-nascimento">Data de nascimento</label>
                  <input id="ind-nascimento" type="date" value={formBirthDate} onChange={(e) => setFormBirthDate(e.target.value)} className={inputClass} />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="ind-cpf">CPF *</label>
                  <input
                    id="ind-cpf"
                    required={!editingMember}
                    disabled={!!editingMember}
                    value={formCpf}
                    onChange={(e) => setFormCpf(e.target.value)}
                    className={`${inputClass} disabled:opacity-60`}
                    placeholder="000.000.000-00"
                  />
                  {!editingMember && <p className="mt-1 text-[11px] text-gray-400">Login será o CPF completo; senha inicial = 3 primeiros dígitos.</p>}
                </div>
                <div>
                  <label className={labelClass} htmlFor="ind-email">E-mail *</label>
                  <input
                    id="ind-email"
                    type="email"
                    required={!editingMember}
                    disabled={!!editingMember}
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    className={`${inputClass} disabled:opacity-60`}
                    placeholder="indicador@email.com"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="ind-responsavel">Gestor responsável</label>
                  <select id="ind-responsavel" value={formResponsavelId} onChange={(e) => setFormResponsavelId(e.target.value)} className={inputClass}>
                    <option value="">Selecionar gestor</option>
                    {responsaveis.map((member) => (
                      <option key={member.id} value={member.authUserId || member.id}>
                        {member.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <span className={labelClass}>Coeficientes por parcela (% do crédito)</span>
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <label className="w-28 text-xs font-semibold text-gray-500 dark:text-gray-400" htmlFor="ind-coef-1">1ª à 10ª</label>
                      <input id="ind-coef-1" inputMode="decimal" value={formRate1} onChange={(e) => setFormRate1(e.target.value)} className={inputClass} placeholder="Ex.: 0,05" />
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="w-28 text-xs font-semibold text-gray-500 dark:text-gray-400" htmlFor="ind-coef-2">11ª à 13ª</label>
                      <input id="ind-coef-2" inputMode="decimal" value={formRate2} onChange={(e) => setFormRate2(e.target.value)} className={inputClass} placeholder="Ex.: 0,08" />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const d = indicadorDefaultCommission?.indicadorRates;
                      setFormRate1(d?.p1_10 ? String(d.p1_10) : '');
                      setFormRate2(d?.p11_13 ? String(d.p11_13) : '');
                      toast.success('Coeficientes restaurados para o padrão global.');
                    }}
                    className="mt-2 rounded-lg border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700 transition hover:bg-brand-100 dark:border-brand-900/50 dark:bg-brand-900/20 dark:text-brand-300"
                  >
                    Restaurar padrão global
                  </button>
                  <p className="mt-1 text-[11px] text-gray-400">Igual ao cadastro de venda: % do crédito por parcela (líquido de 20%). Estes são só deste indicador.</p>
                </div>
              </div>

              <div className="flex gap-2 pt-1">
                <button type="button" onClick={() => setIsIndicadorModalOpen(false)} className="flex-1 rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-bold text-gray-700 transition hover:bg-gray-50 dark:border-slate-600 dark:text-gray-200 dark:hover:bg-slate-700">
                  Cancelar
                </button>
                <button type="submit" disabled={isSavingIndicador} className="inline-flex flex-[2] items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-black text-white transition hover:bg-brand-700 disabled:opacity-60">
                  {isSavingIndicador ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                  {editingMember ? 'Salvar alterações' : 'Cadastrar indicador'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {credentialsModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4" onClick={() => setCredentialsModal(null)}>
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl dark:bg-slate-800" onClick={(event) => event.stopPropagation()}>
            <div className="mb-3 flex items-start justify-between gap-3">
              <h3 className="flex items-center gap-2 text-base font-black text-gray-900 dark:text-white">
                <KeyRound className="h-5 w-5 text-amber-500" /> {credentialsModal.title}
              </h3>
              <button onClick={() => setCredentialsModal(null)} className="rounded-md p-1.5 text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-2 rounded-xl bg-amber-50 p-4 text-sm dark:bg-amber-900/20">
              <p><span className="font-bold text-gray-500 dark:text-gray-400">Login:</span> <strong className="text-gray-900 dark:text-white">CPF completo do indicador</strong></p>
              <p><span className="font-bold text-gray-500 dark:text-gray-400">E-mail:</span> {credentialsModal.email || '—'}</p>
              <p><span className="font-bold text-gray-500 dark:text-gray-400">Senha:</span> <strong className="break-all text-gray-900 dark:text-white">{credentialsModal.password}</strong></p>
              {credentialsModal.hint && <p className="text-xs text-gray-500 dark:text-gray-400">{credentialsModal.hint}</p>}
            </div>
            <button onClick={() => setCredentialsModal(null)} className="mt-4 w-full rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-black text-white transition hover:bg-brand-700">
              Entendi
            </button>
          </div>
        </div>
      )}

      {indPipeline && (
        <StageModal
          isOpen={isStageModalOpen}
          onClose={() => setIsStageModalOpen(false)}
          stage={editingStage}
          pipelineId={indPipeline.id}
          existingStagesCount={indStages.length}
        />
      )}

      {linkingIndicacao && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setLinkingIndicacao(null)}>
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl dark:bg-slate-800" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between gap-3 border-b border-gray-100 px-5 py-4 dark:border-slate-700">
              <div>
                <h3 className="flex items-center gap-2 text-base font-black text-gray-900 dark:text-white">
                  <Link2 className="h-5 w-5 text-brand-500" /> Vincular venda à indicação
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Indicado: <strong>{linkingIndicacao.nomeIndicado}</strong> • indicador: {memberByAuthId.get(linkingIndicacao.indicadorId)?.name || linkingIndicacao.indicadorNome || '—'}
                </p>
              </div>
              <button onClick={() => setLinkingIndicacao(null)} className="rounded-md p-1.5 text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex gap-1 border-b border-gray-100 px-5 pt-3 dark:border-slate-700">
              <button
                onClick={() => setLinkMode('crm')}
                className={`rounded-t-lg px-3 py-2 text-xs font-black uppercase tracking-wide transition ${linkMode === 'crm' ? 'bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300' : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'}`}
              >
                Registrar venda do CRM
              </button>
              <button
                onClick={() => setLinkMode('existente')}
                className={`rounded-t-lg px-3 py-2 text-xs font-black uppercase tracking-wide transition ${linkMode === 'existente' ? 'bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300' : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'}`}
              >
                Vincular comissão existente
              </button>
            </div>

            {linkMode === 'existente' ? (
              <>
                <div className="border-b border-gray-100 px-5 py-3 dark:border-slate-700">
                  <div className="relative mb-3">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                    <input
                      type="text"
                      value={linkSearch}
                      onChange={(event) => setLinkSearch(event.target.value)}
                      placeholder="Buscar comissão pelo cliente..."
                      className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-10 pr-3 text-sm text-gray-900 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 dark:border-slate-600 dark:bg-slate-700 dark:text-white"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl bg-green-50 p-3 dark:bg-green-900/20">
                      <p className="mb-2 text-[11px] font-black uppercase tracking-wide text-green-700 dark:text-green-300">Indicador (% do crédito/parcela)</p>
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="text-xs font-semibold text-gray-500 dark:text-gray-400" htmlFor="link-coef-1">1ª–10ª</label>
                        <input id="link-coef-1" inputMode="decimal" value={linkRate1} onChange={(e) => setLinkRate1(e.target.value)} className="w-20 rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm font-bold text-gray-900 focus:border-brand-500 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-white" placeholder="0,05" />
                        <label className="text-xs font-semibold text-gray-500 dark:text-gray-400" htmlFor="link-coef-2">11ª–13ª</label>
                        <input id="link-coef-2" inputMode="decimal" value={linkRate2} onChange={(e) => setLinkRate2(e.target.value)} className="w-20 rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm font-bold text-gray-900 focus:border-brand-500 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-white" placeholder="0,08" />
                      </div>
                    </div>
                    <div className="rounded-xl bg-amber-50 p-3 dark:bg-amber-900/20">
                      <p className="mb-2 text-[11px] font-black uppercase tracking-wide text-amber-700 dark:text-amber-300">Gestor (% do crédito/parcela)</p>
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="text-xs font-semibold text-gray-500 dark:text-gray-400" htmlFor="link-ges-1">1ª–10ª</label>
                        <input id="link-ges-1" inputMode="decimal" value={linkGestor1} onChange={(e) => setLinkGestor1(e.target.value)} className="w-20 rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm font-bold text-gray-900 focus:border-brand-500 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-white" placeholder="0,03" />
                        <label className="text-xs font-semibold text-gray-500 dark:text-gray-400" htmlFor="link-ges-2">11ª–13ª</label>
                        <input id="link-ges-2" inputMode="decimal" value={linkGestor2} onChange={(e) => setLinkGestor2(e.target.value)} className="w-20 rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm font-bold text-gray-900 focus:border-brand-500 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-white" placeholder="0,06" />
                        <label className="text-xs font-semibold text-gray-500 dark:text-gray-400" htmlFor="link-ges-3">15ª</label>
                        <input id="link-ges-3" inputMode="decimal" value={linkGestor3} onChange={(e) => setLinkGestor3(e.target.value)} className="w-20 rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm font-bold text-gray-900 focus:border-brand-500 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-white" placeholder="0,1" />
                      </div>
                    </div>
                  </div>
                  {selectedLinkCommission && normalizeKey(selectedLinkCommission.clientName) !== normalizeKey(linkingIndicacao.nomeIndicado) && (
                    <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700 dark:bg-amber-900/20 dark:text-amber-300">
                      Atenção: o cliente desta comissão ({selectedLinkCommission.clientName}) é diferente do nome indicado ({linkingIndicacao.nomeIndicado}). Confira se é a venda certa antes de confirmar.
                    </p>
                  )}
                  {selectedLinkCommission && linkPreview && (
                    <p className="mt-2 text-xs font-semibold text-gray-600 dark:text-gray-300">
                      Indicador recebe <strong className="text-green-700 dark:text-green-300">{formatCurrency(linkPreview.total)}</strong>
                      {linkGestorPreview && <> • Gestor fica <strong className="text-amber-700 dark:text-amber-300">{formatCurrency(linkGestorPreview.total)}</strong></>}
                      {' '}nesta venda (comissão total líquida da operação: {formatCurrency(Number(selectedLinkCommission.netValue) || 0)})
                    </p>
                  )}
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto p-3">
                  {linkCandidates.length === 0 ? (
                    <p className="py-8 text-center text-sm text-gray-400">Nenhuma comissão sem vínculo encontrada.</p>
                  ) : (
                    <div className="space-y-2">
                      {linkCandidates.map((commission) => {
                        const isSuggested = suggestCommissionsForIndicacao(linkingIndicacao, commissions).some(
                          (item) => String(item.id) === String(commission.id),
                        );
                        const isOwnLinked = commission.indicacaoId && String(commission.indicacaoId) === String(linkingIndicacao.id);
                        const isSelected = selectedCommissionId === String(commission.id);
                        return (
                          <button
                            key={commission.id}
                            onClick={() => setSelectedCommissionId(String(commission.id))}
                            className={`flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition ${
                              isSelected
                                ? 'border-brand-500 bg-brand-50 dark:bg-brand-900/20'
                                : 'border-gray-200 bg-white hover:border-brand-300 dark:border-slate-700 dark:bg-slate-800'
                            }`}
                          >
                            <span className="min-w-0">
                              <span className="flex flex-wrap items-center gap-2">
                                <strong className="text-sm text-gray-900 dark:text-white">{commission.clientName}</strong>
                                {isOwnLinked ? (
                                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
                                    Já vinculada a esta indicação
                                  </span>
                                ) : isSuggested && (
                                  <span className="rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-bold text-green-700 dark:bg-green-900/40 dark:text-green-300">
                                    Sugestão pelo nome
                                  </span>
                                )}
                              </span>
                              <span className="block text-xs text-gray-400">
                                {formatDateBR(commission.date)} • {commission.type} {commission.group}/{commission.quota} • consultor: {commission.consultant || '—'}
                              </span>
                            </span>
                            <strong className="flex-shrink-0 text-sm text-gray-900 dark:text-white">{formatCurrency(Number(commission.value) || 0)}</strong>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="min-h-0 flex-1 overflow-y-auto p-5">
                {getLeadForIndicacao(linkingIndicacao, crmLeads) ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className={labelClass} htmlFor="crm-cliente">Cliente</label>
                        <input id="crm-cliente" value={crmCliente} onChange={(e) => setCrmCliente(e.target.value)} className={inputClass} />
                      </div>
                      <div>
                        <label className={labelClass} htmlFor="crm-credito">Crédito vendido (R$) *</label>
                        <input id="crm-credito" inputMode="decimal" value={crmCredito} onChange={(e) => setCrmCredito(e.target.value)} className={inputClass} placeholder="Ex.: 800000" />
                      </div>
                      <div>
                        <label className={labelClass} htmlFor="crm-data">Data da venda</label>
                        <input id="crm-data" type="date" value={crmDataVenda} onChange={(e) => setCrmDataVenda(e.target.value)} className={inputClass} />
                      </div>
                      <div>
                        <label className={labelClass} htmlFor="crm-tipo">Tipo</label>
                        <select id="crm-tipo" value={crmTipo} onChange={(e) => setCrmTipo(e.target.value as 'Imóvel' | 'Veículo')} className={inputClass}>
                          <option value="Imóvel">Imóvel</option>
                          <option value="Veículo">Veículo</option>
                        </select>
                      </div>
                      <div>
                        <label className={labelClass} htmlFor="crm-grupo">Grupo *</label>
                        <input id="crm-grupo" value={crmGrupo} onChange={(e) => setCrmGrupo(e.target.value)} className={inputClass} placeholder="Ex.: 1234" />
                      </div>
                      <div>
                        <label className={labelClass} htmlFor="crm-cota">Cota *</label>
                        <input id="crm-cota" value={crmCota} onChange={(e) => setCrmCota(e.target.value)} className={inputClass} placeholder="Ex.: 0001" />
                      </div>
                      <div>
                        <label className={labelClass} htmlFor="crm-pv">PV *</label>
                        <select id="crm-pv" value={crmPv} onChange={(e) => setCrmPv(e.target.value)} className={inputClass}>
                          <option value="">Selecionar PV</option>
                          {pvs.map((pv) => (
                            <option key={pv} value={pv}>{pv}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className={labelClass} htmlFor="crm-consultor">Consultor (opcional)</label>
                        <select id="crm-consultor" value={crmConsultorId} onChange={(e) => setCrmConsultorId(e.target.value)} className={inputClass}>
                          <option value="">Sem consultor (venda de indicador)</option>
                          {consultores.map((consultor) => (
                            <option key={consultor.id} value={consultor.authUserId || ''}>
                              {consultor.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="rounded-xl bg-green-50 p-3 dark:bg-green-900/20">
                        <p className="mb-2 text-[11px] font-black uppercase tracking-wide text-green-700 dark:text-green-300">Indicador (%/parcela)</p>
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="text-xs font-semibold text-gray-500 dark:text-gray-400" htmlFor="crm-ind-1">1ª–10ª</label>
                          <input id="crm-ind-1" inputMode="decimal" value={linkRate1} onChange={(e) => setLinkRate1(e.target.value)} className="w-20 rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm font-bold text-gray-900 focus:border-brand-500 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-white" placeholder="0,05" />
                          <label className="text-xs font-semibold text-gray-500 dark:text-gray-400" htmlFor="crm-ind-2">11ª–13ª</label>
                          <input id="crm-ind-2" inputMode="decimal" value={linkRate2} onChange={(e) => setLinkRate2(e.target.value)} className="w-20 rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm font-bold text-gray-900 focus:border-brand-500 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-white" placeholder="0,08" />
                        </div>
                      </div>
                      <div className="rounded-xl bg-amber-50 p-3 dark:bg-amber-900/20">
                        <p className="mb-2 text-[11px] font-black uppercase tracking-wide text-amber-700 dark:text-amber-300">Gestor (%/parcela)</p>
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="text-xs font-semibold text-gray-500 dark:text-gray-400" htmlFor="crm-ges-1">1ª–10ª</label>
                          <input id="crm-ges-1" inputMode="decimal" value={linkGestor1} onChange={(e) => setLinkGestor1(e.target.value)} className="w-20 rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm font-bold text-gray-900 focus:border-brand-500 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-white" placeholder="0,03" />
                          <label className="text-xs font-semibold text-gray-500 dark:text-gray-400" htmlFor="crm-ges-2">11ª–13ª</label>
                          <input id="crm-ges-2" inputMode="decimal" value={linkGestor2} onChange={(e) => setLinkGestor2(e.target.value)} className="w-20 rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm font-bold text-gray-900 focus:border-brand-500 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-white" placeholder="0,06" />
                          <label className="text-xs font-semibold text-gray-500 dark:text-gray-400" htmlFor="crm-ges-3">15ª</label>
                          <input id="crm-ges-3" inputMode="decimal" value={linkGestor3} onChange={(e) => setLinkGestor3(e.target.value)} className="w-20 rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm font-bold text-gray-900 focus:border-brand-500 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-white" placeholder="0,1" />
                        </div>
                      </div>
                    </div>

                    {crmPreview && (
                      <p className="rounded-xl bg-gray-50 px-4 py-3 text-sm font-semibold text-gray-700 dark:bg-slate-900/50 dark:text-gray-200">
                        Indicador recebe <strong className="text-green-700 dark:text-green-300">{formatCurrency(crmPreview.indicadorTotal)}</strong>
                        {' '}• Gestor fica <strong className="text-amber-700 dark:text-amber-300">{formatCurrency(crmPreview.gestorTotal)}</strong> nesta venda
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="py-8 text-center text-sm text-gray-400">
                    Esta indicação ainda não tem lead no CRM. Sincronize pela aba <strong>CRM de Indicações</strong> e tente de novo.
                  </p>
                )}
              </div>
            )}

            <div className="flex gap-2 border-t border-gray-100 px-5 py-4 dark:border-slate-700">
              <button onClick={() => setLinkingIndicacao(null)} className="flex-1 rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-bold text-gray-700 transition hover:bg-gray-50 dark:border-slate-600 dark:text-gray-200 dark:hover:bg-slate-700">
                Cancelar
              </button>
              {linkMode === 'crm' ? (
                <button
                  onClick={() => void handleCreateSaleFromCrm()}
                  disabled={isLinking || !getLeadForIndicacao(linkingIndicacao, crmLeads)}
                  className="inline-flex flex-[2] items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-black text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isLinking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
                  Registrar venda e vincular
                </button>
              ) : (
                <button
                  onClick={() => selectedLinkCommission && handleConfirmLink(selectedLinkCommission)}
                  disabled={!selectedLinkCommission || isLinking}
                  className="inline-flex flex-[2] items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-black text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isLinking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
                  Confirmar vínculo
                </button>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
