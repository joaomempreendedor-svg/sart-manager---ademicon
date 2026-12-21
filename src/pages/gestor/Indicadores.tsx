import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Ban,
  CheckCircle2,
  Eye,
  KeyRound,
  Link2,
  Loader2,
  Pencil,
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
  buildIndicadorRanking,
  formatIndicadorRates,
  deriveIndicacaoStatus,
  fetchIndicacoes,
  getIndicadorCommissionTotals,
  getLeadForIndicacao,
  getStageForLead,
  resolveMemberName,
  suggestCommissionsForIndicacao,
  updateIndicacao,
} from '@/lib/indicacoes';
import { Commission, Indicacao, TeamMember } from '@/types';

const formatCurrency = (value: number) =>
  (Number.isFinite(value) ? value : 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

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
  const { updateTeamMember, createIndicador, teamMembers, commissions, updateCommission, crmLeads, crmStages, updateCrmLead } = useApp();
  const { resetConsultantPasswordViaEdge } = useAuth();

  const [indicacoes, setIndicacoes] = useState<Indicacao[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [responsavelFilter, setResponsavelFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  const [isIndicadorModalOpen, setIsIndicadorModalOpen] = useState(false);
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
  const [formRate3, setFormRate3] = useState('');

  const [credentialsModal, setCredentialsModal] = useState<{ title: string; email: string; password: string; hint?: string } | null>(null);
  const [linkingIndicacao, setLinkingIndicacao] = useState<Indicacao | null>(null);
  const [linkSearch, setLinkSearch] = useState('');
  const [selectedCommissionId, setSelectedCommissionId] = useState('');
  const [linkRate1, setLinkRate1] = useState('');
  const [linkRate2, setLinkRate2] = useState('');
  const [linkRate3, setLinkRate3] = useState('');
  const [isLinking, setIsLinking] = useState(false);

  const loadIndicacoes = async () => {
    setIsLoading(true);
    try {
      setIndicacoes(await fetchIndicacoes());
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadIndicacoes();
  }, []);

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
      const commission = commissionsById.get(String(indicacao.commissionId));
      if (!commission || !matchesPeriod(commission.date)) return;
      const member = memberByAuthId.get(indicacao.indicadorId);
      const totals = getIndicadorCommissionTotals(commission, {
        rates: indicacao.indicadorRates ?? commission.indicadorRates ?? member?.indicadorRates,
        coefficient: indicacao.coeficienteAplicado ?? commission.indicadorCoefficient ?? member?.commissionCoefficient,
      });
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

  const rankingAtual = useMemo(
    () => buildIndicadorRanking(indicadores, indicacoes, commissions, 'current'),
    [indicadores, indicacoes, commissions],
  );

  const readFormRates = () => {
    const rates = {
      p1_10: parseCoefficient(formRate1),
      p11_13: parseCoefficient(formRate2),
      p14_mais: parseCoefficient(formRate3),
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
    const legacy = member?.commissionCoefficient !== undefined ? String(member.commissionCoefficient) : '';
    return { r1: legacy, r2: legacy, r3: legacy };
  };

  const openCreateModal = () => {
    setEditingMember(null);
    setFormName('');
    setFormPhone('');
    setFormBirthDate('');
    setFormCpf('');
    setFormEmail('');
    setFormResponsavelId('');
    setFormRate1('');
    setFormRate2('');
    setFormRate3('');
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
    { const r = ratesFromMember(member); setFormRate1(r.r1); setFormRate2(r.r2); setFormRate3(r.r3); }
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
    { const r = ratesFromMember(member); setLinkRate1(r.r1); setLinkRate2(r.r2); setLinkRate3(r.r3); }
  };

  const linkCandidates = useMemo(() => {
    if (!linkingIndicacao) return [] as Commission[];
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
    return [...filteredSuggested, ...rest];
  }, [linkingIndicacao, commissions, linkSearch]);

  const selectedLinkCommission = useMemo(
    () => commissions.find((commission) => String(commission.id) === selectedCommissionId),
    [commissions, selectedCommissionId],
  );

  const linkRates = useMemo(() => {
    const rates = {
      p1_10: parseCoefficient(linkRate1),
      p11_13: parseCoefficient(linkRate2),
      p14_mais: parseCoefficient(linkRate3),
    };
    return rates.p1_10 > 0 || rates.p11_13 > 0 || rates.p14_mais > 0 ? rates : undefined;
  }, [linkRate1, linkRate2, linkRate3]);

  const linkPreview = useMemo(() => {
    if (!selectedLinkCommission) return null;
    return getIndicadorCommissionTotals(selectedLinkCommission, { rates: linkRates });
  }, [selectedLinkCommission, linkRates]);

  const handleConfirmLink = async (commission: Commission) => {
    if (!linkingIndicacao) return;
    const coefficient = undefined;
    setIsLinking(true);
    try {
      await updateCommission(commission.id, {
        indicacaoId: linkingIndicacao.id,
        indicadorAuthId: linkingIndicacao.indicadorId,
        indicadorCoefficient: coefficient,
        indicadorRates: linkRates,
      });
      await updateIndicacao(linkingIndicacao.id, {
        commissionId: String(commission.id),
        coeficienteAplicado: coefficient,
        indicadorRates: linkRates,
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

  const handleUnlink = async (indicacao: Indicacao) => {
    if (!indicacao.commissionId) return;
    if (!window.confirm('Desvincular esta comissão da indicação? Os valores do indicador serão removidos.')) return;
    try {
      await updateCommission(indicacao.commissionId, {
        indicacaoId: undefined,
        indicadorAuthId: undefined,
        indicadorCoefficient: undefined,
        indicadorRates: undefined,
      });
      await updateIndicacao(indicacao.id, { commissionId: undefined, coeficienteAplicado: undefined, indicadorRates: undefined });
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
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-black text-white shadow-lg shadow-brand-500/20 transition hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" /> Novo Indicador
        </button>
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
                <th className="px-4 py-3 text-right">Coef. % (1–10 / 11–13 / 14+)</th>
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
                    {formatIndicadorRates({ rates: member.indicadorRates, coefficient: member.commissionCoefficient })}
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
                const commission = indicacao.commissionId ? commissionsById.get(String(indicacao.commissionId)) : undefined;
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
                          <span className="text-xs text-gray-400">{formatCurrency(Number(commission.value) || 0)} • coef. {formatIndicadorRates({ rates: indicacao.indicadorRates ?? commission.indicadorRates, coefficient: indicacao.coeficienteAplicado ?? commission.indicadorCoefficient })}</span>
                        </span>
                      ) : (
                        <span className="text-xs text-gray-400">não vinculada</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        {commission ? (
                          <button onClick={() => handleUnlink(indicacao)} title="Desvincular comissão" className="rounded-lg p-2 text-red-500 transition hover:bg-red-50 dark:hover:bg-slate-700">
                            <Unlink className="h-4 w-4" />
                          </button>
                        ) : (
                          <button onClick={() => openLinkModal(indicacao)} title="Vincular comissão da venda" className="inline-flex items-center gap-1 rounded-lg bg-brand-50 px-2.5 py-1.5 text-xs font-bold text-brand-700 transition hover:bg-brand-100 dark:bg-brand-900/30 dark:text-brand-300">
                            <Link2 className="h-3.5 w-3.5" /> Vincular venda
                          </button>
                        )}
                      </div>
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
          <h2 className="font-bold text-gray-900 dark:text-white">Ranking do mês atual</h2>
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
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-slate-700">
              {rankingAtual.map((row, index) => (
                <tr key={row.indicadorId}>
                  <td className="px-4 py-3 font-bold text-gray-900 dark:text-white">{index + 1}º</td>
                  <td className="px-4 py-3 font-bold text-gray-900 dark:text-white">{row.nome}</td>
                  <td className="px-4 py-3 text-right text-gray-600 dark:text-gray-300">{row.indicacoes}</td>
                  <td className="px-4 py-3 text-right font-bold text-gray-900 dark:text-white">{row.vendas}</td>
                  <td className="px-4 py-3 text-right text-gray-600 dark:text-gray-300">{formatCurrency(row.volume)}</td>
                </tr>
              ))}
              {rankingAtual.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-sm text-gray-400">
                    Nenhum indicador cadastrado ainda.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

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
                    <div className="flex items-center gap-2">
                      <label className="w-28 text-xs font-semibold text-gray-500 dark:text-gray-400" htmlFor="ind-coef-3">14ª em diante</label>
                      <input id="ind-coef-3" inputMode="decimal" value={formRate3} onChange={(e) => setFormRate3(e.target.value)} className={inputClass} placeholder="Ex.: 0,1" />
                    </div>
                  </div>
                  <p className="mt-1 text-[11px] text-gray-400">Igual ao cadastro de venda: % do crédito por parcela (líquido de 20%), padrão deste indicador.</p>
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
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-gray-500 dark:text-gray-400">Coeficientes desta venda (% do crédito por parcela):</span>
                  <label className="text-xs font-semibold text-gray-500 dark:text-gray-400" htmlFor="link-coef-1">1ª–10ª</label>
                  <input id="link-coef-1" inputMode="decimal" value={linkRate1} onChange={(e) => setLinkRate1(e.target.value)} className="w-24 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-sm font-bold text-gray-900 focus:border-brand-500 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-white" placeholder="0,05" />
                  <label className="text-xs font-semibold text-gray-500 dark:text-gray-400" htmlFor="link-coef-2">11ª–13ª</label>
                  <input id="link-coef-2" inputMode="decimal" value={linkRate2} onChange={(e) => setLinkRate2(e.target.value)} className="w-24 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-sm font-bold text-gray-900 focus:border-brand-500 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-white" placeholder="0,08" />
                  <label className="text-xs font-semibold text-gray-500 dark:text-gray-400" htmlFor="link-coef-3">14ª+</label>
                  <input id="link-coef-3" inputMode="decimal" value={linkRate3} onChange={(e) => setLinkRate3(e.target.value)} className="w-24 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-sm font-bold text-gray-900 focus:border-brand-500 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-white" placeholder="0,1" />
                </div>
                {selectedLinkCommission && linkPreview && (
                  <p className="mt-2 text-xs font-semibold text-green-700 dark:text-green-300">
                    Indicador recebe {formatCurrency(linkPreview.total)} no total ({formatCurrency(linkPreview.perInstallment)} na 1ª parcela)
                  </p>
                )}
              </div>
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
                            {isSuggested && (
                              <span className="rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-bold text-green-700 dark:bg-green-900/40 dark:text-green-300">
                                Sugestão pelo nome
                              </span>
                            )}
                          </span>
                          <span className="block text-xs text-gray-400">
                            {formatDateBR(commission.date)} • {commission.type} {commission.group}/{commission.quota} • consultor: {commission.consultant}
                          </span>
                        </span>
                        <strong className="flex-shrink-0 text-sm text-gray-900 dark:text-white">{formatCurrency(Number(commission.value) || 0)}</strong>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex gap-2 border-t border-gray-100 px-5 py-4 dark:border-slate-700">
              <button onClick={() => setLinkingIndicacao(null)} className="flex-1 rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-bold text-gray-700 transition hover:bg-gray-50 dark:border-slate-600 dark:text-gray-200 dark:hover:bg-slate-700">
                Cancelar
              </button>
              <button
                onClick={() => selectedLinkCommission && handleConfirmLink(selectedLinkCommission)}
                disabled={!selectedLinkCommission || isLinking}
                className="inline-flex flex-[2] items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-black text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isLinking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
                Confirmar vínculo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
