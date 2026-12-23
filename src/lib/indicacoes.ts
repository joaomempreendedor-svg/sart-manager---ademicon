import { supabase } from '@/integrations/supabase/client';
import { COMMISSION_TAX_MULTIPLIER } from '@/lib/commissionTax';
import { buildCommissionPayload } from '@/lib/commissionImport';
import { Commission, CrmLead, CrmPipeline, CrmStage, Indicacao, IndicacaoStatus, IndicadorRates, TeamMember } from '@/types';

const GESTOR_USER_ID = '0c6d71b7-daeb-4dde-8eec-0e7a8ffef658';

type IndicacaoRow = { id: string; data: any; created_at: string };

const rowToIndicacao = (row: IndicacaoRow): Indicacao => ({
  id: row.id,
  ...(row.data || {}),
  created_at: row.created_at,
});

/** Busca todas as indicações. Se a tabela ainda não existir, retorna [] (rodar supabase/programa_indicacoes.sql). */
export const fetchIndicacoes = async (): Promise<Indicacao[]> => {
  const { data, error } = await supabase
    .from('indicacoes')
    .select('id, data, created_at')
    .eq('user_id', GESTOR_USER_ID)
    .order('created_at', { ascending: false });
  if (error) {
    console.warn('[indicacoes] Erro ao buscar (tabela criada pelo SQL do Programa de Indicadores?):', error.message);
    return [];
  }
  return (data || []).map((row: any) => rowToIndicacao(row));
};

export const createIndicacao = async (payload: Omit<Indicacao, 'id' | 'created_at'>): Promise<Indicacao> => {
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from('indicacoes')
    .insert({ user_id: GESTOR_USER_ID, data: { ...payload, updated_at: now } })
    .select('id, data, created_at')
    .single();
  if (error) throw error;
  return rowToIndicacao(data);
};

export const updateIndicacao = async (id: string, updates: Partial<Indicacao>): Promise<Indicacao> => {
  const { data: current, error: fetchError } = await supabase
    .from('indicacoes')
    .select('id, data, created_at')
    .eq('id', id)
    .eq('user_id', GESTOR_USER_ID)
    .single();
  if (fetchError) throw fetchError;

  const merged = { ...(current.data || {}), ...updates, updated_at: new Date().toISOString() };
  const { data, error } = await supabase
    .from('indicacoes')
    .update({ data: merged })
    .eq('id', id)
    .eq('user_id', GESTOR_USER_ID)
    .select('id, data, created_at')
    .single();
  if (error) throw error;
  return rowToIndicacao(data);
};

const normalizeKey = (value: string) =>
  String(value || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

/** Nome do estágio do CRM -> status exibido ao indicador (spec seção 5). */
export const deriveIndicacaoStatus = (
  indicacao: Indicacao,
  lead?: CrmLead,
  stage?: CrmStage,
): IndicacaoStatus => {
  if (!lead) return 'Indicação cadastrada';
  if (indicacao.commissionId || lead.sold_credit_value || lead.sale_date || stage?.is_won) {
    return 'Venda realizada';
  }
  if (stage?.is_lost || stage?.is_no_show) {
    const stageName = normalizeKey(stage?.name || '');
    if (stage?.is_no_show || stageName.includes('nao localizado') || stageName.includes('sem contato')) {
      return 'Não localizado';
    }
    return 'Sem interesse';
  }
  const stageName = normalizeKey(stage?.name || '');
  if (stageName.includes('proposta')) return 'Proposta enviada';
  if (stageName.includes('reuniao realizada') || stageName.includes('compareceu') || stageName.includes('realizada')) {
    return 'Reunião realizada';
  }
  if (stageName.includes('reuniao') || stageName.includes('agendad')) return 'Reunião agendada';
  if (stageName.includes('contato') || stageName.includes('atendimento realizado') || stageName.includes('em atendimento')) {
    return 'Contato realizado';
  }
  return 'Aguardando atendimento';
};

/** Comissão vinculada à indicação (pelo commissionId salvo ou pelo indicacaoId na comissão). */
export const findCommissionForIndicacao = (indicacao: Indicacao, commissions: Commission[]): Commission | undefined => {
  if (indicacao.commissionId) {
    const byId = commissions.find((commission) => String(commission.id) === String(indicacao.commissionId));
    if (byId) return byId;
  }
  return commissions.find((commission) => commission.indicacaoId && String(commission.indicacaoId) === String(indicacao.id));
};

export const getLeadForIndicacao = (indicacao: Indicacao, leads: CrmLead[]) =>
  indicacao.crmLeadId ? leads.find((lead) => lead.id === indicacao.crmLeadId) : undefined;

export const getStageForLead = (lead: CrmLead | undefined, stages: CrmStage[]) =>
  lead ? stages.find((stage) => stage.id === lead.stage_id) : undefined;

/** Resolve nome de usuário da equipe por authUserId (com fallback para id legado). */
export const resolveMemberName = (members: TeamMember[], authUserId?: string | null): string => {
  if (!authUserId) return '';
  const member = members.find((item) => item.authUserId === authUserId || item.id === authUserId);
  return member?.name || '';
};

/**
 * Comissão do indicador numa venda vinculada, pela mesma lógica das parcelas
 * do relatório atual: coeficiente por faixa de parcela (% do crédito por
 * parcela, igual ao cadastro de venda) × crédito × 0,8 (líquido dos 20%).
 * Pagas contam como recebidas; pendentes/atraso como a receber; canceladas,
 * fora. Aceita também o coeficiente único legado (mesma taxa em todas).
 */
export interface IndicadorCommissionTotals {
  total: number;
  recebidas: number;
  aReceber: number;
  /** Valor da parcela da faixa atual (1ª a 10ª), para exibição resumida. */
  perInstallment: number;
  paidCount: number;
  pendingCount: number;
  nextCompetenceMonth?: string;
}

export interface IndicadorCoefficientInput {
  rates?: IndicadorRates;
  /** Legado: percentual único aplicado a todas as parcelas. */
  coefficient?: number;
}

export const resolveIndicadorRates = (
  input?: IndicadorCoefficientInput | IndicadorRates | number,
): IndicadorRates | undefined => {
  if (input === undefined || input === null) return undefined;
  if (typeof input === 'number') {
    return input > 0 ? { p1_10: input, p11_13: input, p14_mais: input } : undefined;
  }
  if ('p1_10' in input || 'p11_13' in input || 'p14_mais' in input) {
    const r = input as IndicadorRates;
    const rates = {
      p1_10: Number(r.p1_10) || 0,
      p11_13: Number(r.p11_13) || 0,
      p14_mais: Number(r.p14_mais) || 0,
    };
    return rates.p1_10 > 0 || rates.p11_13 > 0 || rates.p14_mais > 0 ? rates : undefined;
  }
  const wrapper = input as IndicadorCoefficientInput;
  if (wrapper.rates) return resolveIndicadorRates(wrapper.rates);
  if (wrapper.coefficient && wrapper.coefficient > 0) {
    return { p1_10: wrapper.coefficient, p11_13: wrapper.coefficient, p14_mais: wrapper.coefficient };
  }
  return undefined;
};

export const formatIndicadorRates = (
  input?: IndicadorCoefficientInput | IndicadorRates | number,
  opts?: { until13?: boolean },
): string => {
  const rates = resolveIndicadorRates(input);
  if (!rates) return '—';
  const fmt = (value: number) => value.toLocaleString('pt-BR', { maximumFractionDigits: 4 });
  return opts?.until13
    ? `${fmt(rates.p1_10)} / ${fmt(rates.p11_13)}`
    : `${fmt(rates.p1_10)} / ${fmt(rates.p11_13)} / ${fmt(rates.p14_mais)}`;
};

export const getIndicadorRateForInstallment = (rates: IndicadorRates, installmentNumber: number, until13 = false): number => {
  // Terceira faixa vale só na 15ª parcela (a 14ª não tem taxa, como no padrão atual).
  if (installmentNumber >= 15) return until13 ? 0 : rates.p14_mais;
  if (installmentNumber === 14) return 0;
  if (installmentNumber >= 11) return rates.p11_13;
  return rates.p1_10;
};

/**
 * Percentuais efetivos do indicador para uma venda, em ordem de prioridade:
 * snapshot da comissão → snapshot da indicação → cadastro do indicador →
 * padrão global do programa → coeficiente único legado.
 * Cobre vendas vinculadas antes da configuração do padrão existir.
 */
export const getEffectiveIndicadorRates = (
  commission: Commission,
  indicacao?: Indicacao,
  member?: TeamMember | null,
  defaultCommission?: { indicadorRates?: IndicadorRates; gestorRates?: IndicadorRates },
): IndicadorRates | undefined => {
  return (
    resolveIndicadorRates(commission.indicadorRates) ||
    resolveIndicadorRates(indicacao?.indicadorRates) ||
    resolveIndicadorRates(member?.indicadorRates) ||
    resolveIndicadorRates(defaultCommission?.indicadorRates) ||
    resolveIndicadorRates(commission.indicadorCoefficient) ||
    resolveIndicadorRates(indicacao?.coeficienteAplicado) ||
    resolveIndicadorRates(member?.commissionCoefficient)
  );
};

export const getIndicadorCommissionTotals = (
  commission: Commission,
  coefficientInput?: IndicadorCoefficientInput | IndicadorRates | number,
  opts?: { until13?: boolean },
): IndicadorCommissionTotals => {
  const credit = Number(commission.value) || 0;
  const rates = resolveIndicadorRates(coefficientInput);

  let total = 0;
  let recebidas = 0;
  let aReceber = 0;
  let paidCount = 0;
  let pendingCount = 0;
  let perInstallment = 0;
  const pendingCompetences: string[] = [];

  if (rates) {
    Object.entries(commission.installmentDetails || {}).forEach(([num, info]) => {
      if (info.status === 'Cancelado') return;
      const installmentNumber = parseInt(num, 10) || 0;
      const value = credit * (getIndicadorRateForInstallment(rates, installmentNumber, opts?.until13) / 100) * COMMISSION_TAX_MULTIPLIER;
      total += value;
      if (installmentNumber === 1) perInstallment = value;
      if (info.status === 'Pago') {
        recebidas += value;
        paidCount += 1;
      } else {
        aReceber += value;
        pendingCount += 1;
        if (info.competenceMonth) pendingCompetences.push(info.competenceMonth);
      }
    });
  }

  pendingCompetences.sort();

  return {
    total,
    recebidas,
    aReceber,
    perInstallment,
    paidCount,
    pendingCount,
    nextCompetenceMonth: pendingCompetences[0],
  };
};

/**
 * Prévia (estimado ainda não confirmado): crédito proposto/vendido no CRM
 * das indicações do indicador que ainda NÃO têm comissão vinculada.
 * Nunca soma com "a receber" (essa indicação sai da prévia ao vincular).
 */
export const getIndicadorPrevia = (
  indicacoes: Indicacao[],
  leads: CrmLead[],
  stages: CrmStage[],
  coefficientInput?: IndicadorCoefficientInput | IndicadorRates | number,
): number => {
  const rates = resolveIndicadorRates(coefficientInput);
  if (!rates) return 0;
  // Estimado sobre o padrão atual de 15 parcelas (10 + 3 + 2).
  const rateSumPercentPoints = rates.p1_10 * 10 + rates.p11_13 * 3;

  const stagesById = new Map(stages.map((stage) => [stage.id, stage]));
  let total = 0;
  indicacoes.forEach((indicacao) => {
    if (indicacao.commissionId) return;
    const lead = getLeadForIndicacao(indicacao, leads);
    if (!lead) return;
    const stage = stagesById.get(lead.stage_id);
    if (stage?.is_lost || stage?.is_no_show) return;
    const soldCredit = Number(lead.sold_credit_value) || 0;
    const proposalCredit = Number(lead.proposal_value) || 0;
    const credit = soldCredit > 0 ? soldCredit : proposalCredit;
    total += credit * (rateSumPercentPoints / 100) * COMMISSION_TAX_MULTIPLIER;
  });
  return total;
};

export interface IndicadorRankingRow {
  indicadorId: string;
  nome: string;
  indicacoes: number;
  vendas: number;
  volume: number;
}

export type RankingPeriod = 'current' | 'previous' | 'all';

export const getRankingPeriodRange = (period: RankingPeriod, now = new Date()): { start?: string; end?: string } => {
  if (period === 'all') return {};
  const year = now.getFullYear();
  const month = period === 'current' ? now.getMonth() : now.getMonth() - 1;
  const start = new Date(year, month, 1);
  const end = new Date(year, month + 1, 0, 23, 59, 59, 999);
  return { start: start.toISOString().split('T')[0], end: end.toISOString().split('T')[0] };
};

const isInRange = (dateValue: string | undefined, start?: string, end?: string) => {
  if (!dateValue || !start || !end) return !start;
  const key = String(dateValue).slice(0, 10);
  return key >= start && key <= end;
};

/** Ranking: indicações pela data de cadastro; vendas/volume pela data da comissão vinculada. */
export const buildIndicadorRanking = (
  indicadores: TeamMember[],
  indicacoes: Indicacao[],
  commissions: Commission[],
  period: RankingPeriod,
): IndicadorRankingRow[] => {
  const { start, end } = getRankingPeriodRange(period);
  const commissionsById = new Map(commissions.map((commission) => [String(commission.id), commission]));

  const rows = indicadores.map((member) => {
    const authId = member.authUserId || member.id;
    const ownIndicacoes = indicacoes.filter((indicacao) => indicacao.indicadorId === authId);
    const indicacoesCount = ownIndicacoes.filter((indicacao) => isInRange(indicacao.created_at, start, end)).length;

    let vendas = 0;
    let volume = 0;
    ownIndicacoes.forEach((indicacao) => {
      const commission = findCommissionForIndicacao(indicacao, commissions);
      if (!commission) return;
      if (!isInRange(commission.date, start, end)) return;
      vendas += 1;
      volume += Number(commission.value) || 0;
    });

    return { indicadorId: authId, nome: member.name, indicacoes: indicacoesCount, vendas, volume };
  });

  return rows.sort((a, b) =>
    b.vendas - a.vendas || b.volume - a.volume || b.indicacoes - a.indicacoes || a.nome.localeCompare(b.nome),
  );
};

/** Sugestão de vínculo venda→indicação pelo nome do cliente (gestor confirma). */
export const suggestCommissionsForIndicacao = (indicacao: Indicacao, commissions: Commission[]): Commission[] => {
  const target = normalizeKey(indicacao.nomeIndicado);
  const targetTokens = target.split(/\s+/).filter((token) => token.length > 2);
  const firstToken = targetTokens[0] || '';
  const lastToken = targetTokens[targetTokens.length - 1] || '';

  const scored = commissions
    .filter((commission) => !commission.indicacaoId)
    .map((commission) => {
      const client = normalizeKey(commission.clientName);
      let score = 0;
      if (client === target) score = 3;
      else if (firstToken && lastToken && client.includes(firstToken) && client.includes(lastToken)) score = 2;
      else if (firstToken && client.includes(firstToken)) score = 1;
      return { commission, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || String(b.commission.date).localeCompare(String(a.commission.date)));

  return scored.map((item) => item.commission);
};

export interface IndicadorMonthAmount {
  month: string; // yyyy-mm
  total: number;
  paidTotal: number;
  pendingTotal: number;
  count: number;
}

/**
 * Valores do indicador por mês de competência, seguindo o fluxo do consultor:
 * parcela paga na competência entra como "a receber" daquele mês; pendentes
 * aparecem nos meses seguintes conforme a competência de cada parcela.
 */
export const getIndicadorMonthlyAmounts = (
  indicacoes: Indicacao[],
  commissions: Commission[],
  member?: TeamMember | null,
  defaultCommission?: { indicadorRates?: IndicadorRates; gestorRates?: IndicadorRates },
): { currentMonth: string; toReceiveThisMonth: number; byMonth: IndicadorMonthAmount[] } => {
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const byMonthMap = new Map<string, IndicadorMonthAmount>();

  indicacoes.forEach((indicacao) => {
    const base = findCommissionForIndicacao(indicacao, commissions);
    if (!base) return;
    const commission: Commission = {
      ...base,
      indicadorNome: base.indicadorNome || indicacao.indicadorNome,
      indicadorRates: getEffectiveIndicadorRates(base, indicacao, member, defaultCommission),
      indicadorCoefficient: undefined,
    };
    Object.entries(commission.installmentDetails || {}).forEach(([num, info]) => {
      if (info.status === 'Cancelado' || !info.competenceMonth) return;
      const installmentNumber = parseInt(num, 10);
      if (!Number.isFinite(installmentNumber) || installmentNumber >= 14) return;
      const value = getIndicadorInstallmentValue(commission, installmentNumber);
      if (value <= 0) return;
      const existing = byMonthMap.get(info.competenceMonth) || {
        month: info.competenceMonth,
        total: 0,
        paidTotal: 0,
        pendingTotal: 0,
        count: 0,
      };
      existing.total += value;
      existing.count += 1;
      if (info.status === 'Pago') existing.paidTotal += value;
      else existing.pendingTotal += value;
      byMonthMap.set(info.competenceMonth, existing);
    });
  });

  const byMonth = Array.from(byMonthMap.values()).sort((a, b) => a.month.localeCompare(b.month));
  return {
    currentMonth,
    toReceiveThisMonth: byMonthMap.get(currentMonth)?.paidTotal || 0,
    byMonth,
  };
};

export interface RankingFakeProfile {
  id: string;
  nome: string;
  indicacoes: number;
  vendas: number;
  creditoVendido: number;
  comissaoGerada: number;
}

const sanitizeFakeProfiles = (value: unknown): RankingFakeProfile[] => {
  if (!Array.isArray(value)) return [];
  const num = (v: unknown) => {
    const parsed = Number(v);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  };
  return value
    .filter((item) => item && typeof item === 'object' && String((item as any).nome || '').trim())
    .map((item: any) => ({
      id: String(item.id || crypto.randomUUID()),
      nome: String(item.nome).trim(),
      indicacoes: Math.round(num(item.indicacoes)),
      vendas: Math.round(num(item.vendas)),
      creditoVendido: num(item.creditoVendido),
      comissaoGerada: num(item.comissaoGerada),
    }));
};

/** Perfis fictícios + comissão padrão gravados na configuração do programa (app_config). */
export const fetchIndicadoresConfig = async (): Promise<{
  fakeProfiles: RankingFakeProfile[];
  defaultCommission?: { indicadorRates?: IndicadorRates; gestorRates?: IndicadorRates };
}> => {
  const { data, error } = await supabase
    .from('app_config')
    .select('data')
    .eq('user_id', GESTOR_USER_ID)
    .maybeSingle();
  if (error || !data?.data) return { fakeProfiles: [] };
  const configData = data.data as any;
  return {
    fakeProfiles: sanitizeFakeProfiles(configData.indicadorRankingFakeProfiles),
    defaultCommission: configData.indicadorDefaultCommission,
  };
};

export const saveRankingFakeProfiles = async (profiles: RankingFakeProfile[]): Promise<void> => {
  const { data: current, error: fetchError } = await supabase
    .from('app_config')
    .select('data')
    .eq('user_id', GESTOR_USER_ID)
    .maybeSingle();
  if (fetchError) throw fetchError;
  const merged = { ...((current?.data as any) || {}), indicadorRankingFakeProfiles: sanitizeFakeProfiles(profiles) };
  const { error } = await supabase
    .from('app_config')
    .upsert({ user_id: GESTOR_USER_ID, data: merged }, { onConflict: 'user_id' });
  if (error) throw error;
};

export interface RankingGeralRow {
  id: string;
  nome: string;
  indicacoes: number;
  vendas: number;
  volume: number;
  comissaoGerada: number;
  isFake?: boolean;
}

/**
 * Ranking geral (sem mês): indicadores reais + fictícios configurados,
 * ordenado pela comissão gerada (líquida, até a 13ª parcela).
 */
export const buildRankingGeral = (params: {
  indicadores: TeamMember[];
  indicacoes: Indicacao[];
  commissions: Commission[];
  fakeProfiles?: RankingFakeProfile[];
  defaultCommission?: { indicadorRates?: IndicadorRates; gestorRates?: IndicadorRates };
  memberByAuthId?: Map<string, TeamMember>;
}): RankingGeralRow[] => {
  const base = buildIndicadorRanking(params.indicadores, params.indicacoes, params.commissions, 'all');
  const commissionsById = new Map(params.commissions.map((commission) => [String(commission.id), commission]));

  const rows: RankingGeralRow[] = base.map((row) => {
    const member = params.memberByAuthId?.get(row.indicadorId) || params.indicadores.find((item) => (item.authUserId || item.id) === row.indicadorId);
    let comissaoGerada = 0;
    params.indicacoes
      .filter((indicacao) => indicacao.indicadorId === row.indicadorId)
      .forEach((indicacao) => {
        const commission = findCommissionForIndicacao(indicacao, params.commissions);
        if (!commission) return;
        const rates = getEffectiveIndicadorRates(commission, indicacao, member, params.defaultCommission);
        comissaoGerada += getIndicadorCommissionTotals(commission, { rates }, { until13: true }).total;
      });
    return { id: row.indicadorId, nome: row.nome, indicacoes: row.indicacoes, vendas: row.vendas, volume: row.volume, comissaoGerada, isFake: false };
  });

  (params.fakeProfiles || []).forEach((fake) => {
    rows.push({
      id: `fake-${fake.id}`,
      nome: fake.nome,
      indicacoes: fake.indicacoes,
      vendas: fake.vendas,
      volume: fake.creditoVendido,
      comissaoGerada: fake.comissaoGerada,
      isFake: true,
    });
  });

  return rows.sort((a, b) =>
    b.comissaoGerada - a.comissaoGerada || b.vendas - a.vendas || b.volume - a.volume || b.indicacoes - a.indicacoes || a.nome.localeCompare(b.nome),
  );
};

export const PROSPECCAO_PIPELINE_NAME = 'Prospecção de Indicadores';

export const DEFAULT_PROSPECCAO_STAGES: Array<{ name: string; is_won: boolean; is_lost: boolean; is_no_show: boolean }> = [
  { name: 'Prospect', is_won: false, is_lost: false, is_no_show: false },
  { name: 'Contato feito', is_won: false, is_lost: false, is_no_show: false },
  { name: 'Reunião marcada', is_won: false, is_lost: false, is_no_show: false },
  { name: 'Proposta apresentada', is_won: false, is_lost: false, is_no_show: false },
  { name: 'Indicador', is_won: true, is_lost: false, is_no_show: false },
];

export const getProspeccaoPipeline = (pipelines: CrmPipeline[]): CrmPipeline | null => {
  return pipelines.find((pipeline) => normalizeKey(pipeline.name).includes('prospec')) || null;
};

export const createProspeccaoPipelineWithDefaults = async (
  addPipeline: (name: string) => Promise<CrmPipeline>,
  addStage: (stage: Omit<CrmStage, 'id' | 'user_id' | 'created_at'>) => Promise<CrmStage>,
): Promise<CrmPipeline> => {
  const pipeline = await addPipeline(PROSPECCAO_PIPELINE_NAME);
  for (const [index, stage] of DEFAULT_PROSPECCAO_STAGES.entries()) {
    await addStage({
      pipeline_id: pipeline.id,
      name: stage.name,
      order_index: index,
      is_active: true,
      is_won: stage.is_won,
      is_lost: stage.is_lost,
      is_no_show: stage.is_no_show,
    });
  }
  return pipeline;
};

export const normalizePhoneDigits = (value: string) => String(value || '').replace(/\D/g, '');

/** Taxas padrão do consultor nas faixas (%), mesmas frações do cálculo atual de comissões. */
const CONSULTANT_DEFAULT_RATES_PCT = { p1_10: 0.1288, p11_13: 0.2374, p15: 0.3 };

export interface BuildCommissionFromLeadParams {
  indicacao: Indicacao;
  clienteNome: string;
  credito: number;
  dataVenda: string;
  tipo: Commission['type'];
  grupo: string;
  cota: string;
  pv: string;
  consultorNome: string;
  gestorNome?: string;
  indicadorNome: string;
  indRates?: IndicadorRates;
  gestorRates?: IndicadorRates;
}

/**
 * Monta a comissão de uma venda do CRM já vinculada à indicação, com a
 * condição gestor×indicador por faixa (percentuais por parcela, igual ao
 * cadastro de venda): customRules com consultor (padrão atual), gestor e
 * anjo/indicador definidos; valores brutos coerentes com o relatório atual.
 */
export const buildCommissionFromLead = (
  params: BuildCommissionFromLeadParams,
): Omit<Commission, 'db_id' | 'criado_em'> => {
  const { indicacao, indRates, gestorRates } = params;
  const credit = Number(params.credito) || 0;

  // Venda nova pelo fluxo normal (sem anjo): consultor/gestor padrão do sistema.
  const base = buildCommissionPayload({
    id: '',
    clientName: params.clienteNome,
    date: params.dataVenda,
    type: params.tipo,
    group: params.grupo,
    quota: params.cota,
    pv: params.pv,
    value: String(credit),
    consultant: params.consultorNome,
    manager: params.gestorNome || 'N/A',
    hasAngel: false,
    angel: '',
    code: '',
    company: '',
    planCondition: '',
    payment: '',
    contract: '',
    taxRate: 20,
  });

  const withId: Commission = { ...base, id: crypto.randomUUID() } as Commission;
  const applied = applyIndicadorSaleConditionToCommission(withId, {
    indicadorNome: params.indicadorNome,
    indicadorAuthId: indicacao.indicadorId,
    indicacaoId: indicacao.id,
    indRates,
    gestorRates,
  });

  return {
    ...withId,
    ...applied,
    date: params.dataVenda,
    clientName: params.clienteNome,
    consultant: params.consultorNome,
    managerName: params.gestorNome || 'N/A',
    value: credit,
  };
};


/**
 * Aplica a condição gestor×indicador DENTRO da comissão (mesmo mecanismo do
 * lançamento de venda): define o indicador como "anjo" da venda e grava os
 * percentuais por faixa (gestor e indicador) nas regras, recalculando os
 * valores brutos/líquido. Assim histórico e relatório de pagamento
 * (conferência por anjo) enxergam o indicador com o coeficiente definido,
 * sem cálculo paralelo. Taxas do consultor são preservadas.
 */
/**
 * Converte a venda para o tipo INDICADOR (sem consultor e sem anjo):
 * - consultor: taxa zerada nas regras e valor 0 (o nome fica só como referência);
 * - anjo: intocado/limpo — indicador NÃO usa o campo anjo (conceitos separados);
 * - gestor: percentual definido por faixa (padrão global ou o da operação);
 * - indicador: percentual por faixa em campos próprios (indicadorRates),
 *   calculado sobre o crédito (líquido de 20%) em getIndicadorCommissionTotals.
 * O estado anterior é guardado em indicadorPrevState para desfazer.
 */
export const applyIndicadorSaleConditionToCommission = (
  commission: Commission,
  params: {
    indicadorNome: string;
    indicadorAuthId?: string;
    indicacaoId?: string;
    indRates?: IndicadorRates;
    gestorRates?: IndicadorRates;
  },
): Partial<Commission> => {
  const credit = Number(commission.value) || 0;
  const indRates = resolveIndicadorRates(params.indRates);
  const gestorRates = resolveIndicadorRates(params.gestorRates);

  const rateForFaixa = (rates: IndicadorRates | undefined, installment: number): number => {
    if (!rates) return 0;
    if (installment >= 15) return rates.p14_mais;
    if (installment === 14) return 0;
    if (installment >= 11) return rates.p11_13;
    return rates.p1_10;
  };

  const prevState = commission.isIndicadorSale
    ? commission.indicadorPrevState
    : {
        angelName: commission.angelName,
        customRules: commission.customRules,
        consultantValue: commission.consultantValue,
        managerValue: commission.managerValue,
        angelValue: commission.angelValue,
        netValue: commission.netValue,
      };

  const rules = [
    { id: 'indicador-1-10', startInstallment: 1, endInstallment: 10, consultantRate: 0, managerRate: rateForFaixa(gestorRates, 1), angelRate: 0 },
    { id: 'indicador-11-13', startInstallment: 11, endInstallment: 13, consultantRate: 0, managerRate: rateForFaixa(gestorRates, 11), angelRate: 0 },
    { id: 'indicador-14-14', startInstallment: 14, endInstallment: 14, consultantRate: 0, managerRate: rateForFaixa(gestorRates, 14), angelRate: 0 },
    { id: 'indicador-15-15', startInstallment: 15, endInstallment: 15, consultantRate: 0, managerRate: rateForFaixa(gestorRates, 15), angelRate: 0 },
  ];

  const totalInstallments = Number(commission.installments) || 15;
  let managerGross = 0;
  let indicadorGross = 0;
  for (let installment = 1; installment <= totalInstallments; installment += 1) {
    const rule = rules.find((item) => installment >= item.startInstallment && installment <= item.endInstallment);
    if (!rule) continue;
    managerGross += credit * ((Number(rule.managerRate) || 0) / 100);
    indicadorGross += credit * ((installment >= 14 ? 0 : rateForFaixa(indRates, installment)) / 100);
  }

  return {
    isIndicadorSale: true,
    indicadorPrevState: prevState,
    angelName: undefined,
    customRules: rules,
    consultantValue: 0,
    managerValue: managerGross,
    angelValue: 0,
    netValue: (managerGross + indicadorGross) * COMMISSION_TAX_MULTIPLIER,
    indicacaoId: params.indicacaoId,
    indicadorAuthId: params.indicadorAuthId,
    indicadorNome: params.indicadorNome,
    indicadorCoefficient: undefined,
    indicadorRates: params.indRates,
    indicadorGestorRates: params.gestorRates,
  };
};

/** Desfaz o tipo Indicador: restaura consultor/anjo/valores anteriores e limpa o vínculo. */
export const undoIndicadorSaleCondition = (commission: Commission): Partial<Commission> => {
  const prev = commission.indicadorPrevState;
  return {
    isIndicadorSale: undefined,
    indicadorPrevState: undefined,
    indicacaoId: undefined,
    indicadorAuthId: undefined,
    indicadorNome: undefined,
    indicadorCoefficient: undefined,
    indicadorRates: undefined,
    indicadorGestorRates: undefined,
    ...(prev
      ? {
          angelName: prev.angelName,
          customRules: prev.customRules,
          consultantValue: prev.consultantValue,
          managerValue: prev.managerValue,
          angelValue: prev.angelValue,
          netValue: prev.netValue,
        }
      : {}),
  };
};

/** Valor líquido do indicador numa parcela (0 quando a venda não é de indicador). */
export const getIndicadorInstallmentValue = (commission: Commission, installmentNumber: number): number => {
  if (installmentNumber >= 14) return 0;
  if (!commission.indicadorNome && !commission.indicadorRates && commission.indicadorCoefficient === undefined) return 0;
  const rates = resolveIndicadorRates({ rates: commission.indicadorRates, coefficient: commission.indicadorCoefficient });
  if (!rates) return 0;
  const rate =
    installmentNumber >= 14 ? rates.p14_mais : installmentNumber >= 11 ? rates.p11_13 : rates.p1_10;
  return (Number(commission.value) || 0) * (rate / 100) * COMMISSION_TAX_MULTIPLIER;
};

/**
 * Garante que a indicação tenha lead no CRM (primeira etapa ativa da primeira
 * pipeline ativa). Retorna o id do lead criado ou o já existente.
 */
export const INDICACOES_PIPELINE_NAME = 'Indicações';

export const DEFAULT_INDICACOES_STAGES: Array<{ name: string; is_won: boolean; is_lost: boolean; is_no_show: boolean }> = [
  { name: 'Novas Indicações', is_won: false, is_lost: false, is_no_show: false },
  { name: 'Contato realizado', is_won: false, is_lost: false, is_no_show: false },
  { name: 'Reunião agendada', is_won: false, is_lost: false, is_no_show: false },
  { name: 'Reunião realizada', is_won: false, is_lost: false, is_no_show: false },
  { name: 'Proposta enviada', is_won: false, is_lost: false, is_no_show: false },
  { name: 'Venda realizada', is_won: true, is_lost: false, is_no_show: false },
  { name: 'Sem interesse', is_won: false, is_lost: true, is_no_show: false },
  { name: 'Não localizado', is_won: false, is_lost: true, is_no_show: true },
];

/** Pipeline própria das indicações (configurável na aba Indicadores), separada da de vendas.
 * Se houver duplicadas ("Indicações" criada mais de uma vez), vence a com
 * mais etapas; empate fica com a primeira da lista. */
export const getIndicacoesPipeline = (pipelines: CrmPipeline[], stages?: CrmStage[]): CrmPipeline | null => {
  // ATENÇÃO: "Prospecção de Indicadores" também contém "indicac" — é OUTRA
  // pipeline (recrutamento). Exclui qualquer nome com "prospec" daqui.
  const named = pipelines.filter((pipeline) => {
    const name = normalizeKey(pipeline.name);
    return name.includes('indicac') && !name.includes('prospec');
  });
  if (named.length === 0) return null;
  if (!stages || stages.length === 0) return named[0];
  const counts = new Map<string, number>();
  stages.forEach((stage) => counts.set(stage.pipeline_id, (counts.get(stage.pipeline_id) || 0) + 1));
  return [...named].sort((a, b) => {
    const byCount = (counts.get(b.id) || 0) - (counts.get(a.id) || 0);
    if (byCount !== 0) return byCount;
    return String((a as any).created_at || '').localeCompare(String((b as any).created_at || ''));
  })[0];
};

export const createIndicacoesPipelineWithDefaults = async (
  addPipeline: (name: string) => Promise<CrmPipeline>,
  addStage: (stage: Omit<CrmStage, 'id' | 'user_id' | 'created_at'>) => Promise<CrmStage>,
): Promise<CrmPipeline> => {
  const pipeline = await addPipeline(INDICACOES_PIPELINE_NAME);
  for (const [index, stage] of DEFAULT_INDICACOES_STAGES.entries()) {
    await addStage({
      pipeline_id: pipeline.id,
      name: stage.name,
      order_index: index,
      is_active: true,
      is_won: stage.is_won,
      is_lost: stage.is_lost,
      is_no_show: stage.is_no_show,
    });
  }
  return pipeline;
};

export const ensureIndicacaoLead = async (
  indicacao: Indicacao,
  pipelines: CrmPipeline[],
  stages: CrmStage[],
  addLead: (lead: {
    consultant_id: string | null;
    stage_id: string;
    name: string;
    data: Record<string, any>;
  }) => Promise<{ id: string }>,
): Promise<string | null> => {
  if (indicacao.crmLeadId) return indicacao.crmLeadId;
  // Pipeline PRÓPRIA das indicações (configurada na aba Indicadores).
  // Sem ela, a indicação fica cadastrada e o lead nasce quando ela for criada
  // (sincronização no CRM de Indicações) — nunca na pipeline de vendas.
  const pipeline = getIndicacoesPipeline(pipelines, stages);
  if (!pipeline) return null;
  if (!pipeline) return null;
  const firstStage = [...stages]
    .filter((stage) => stage.pipeline_id === pipeline.id && stage.is_active)
    .sort((a, b) => a.order_index - b.order_index)
    .find((stage) => !stage.is_won && !stage.is_lost);
  if (!firstStage) return null;

  const lead = await addLead({
    consultant_id: null,
    stage_id: firstStage.id,
    name: indicacao.nomeIndicado,
    data: {
      telefone: indicacao.telefone,
      conversa: indicacao.conversa,
      origem: 'Programa de Indicadores',
      indicadorId: indicacao.indicadorId,
      indicadorNome: indicacao.indicadorNome,
      indicacaoId: indicacao.id,
      consentimento: indicacao.consentimento,
    },
  });
  await updateIndicacao(indicacao.id, { crmLeadId: lead.id });
  return lead.id;
};

/** Telefone já existe em indicação ou lead do CRM? (sinaliza, não bloqueia) */
export const findDuplicatePhone = (
  phone: string,
  indicacoes: Indicacao[],
  leads: CrmLead[],
): { indicacao?: Indicacao; lead?: CrmLead } => {
  const digits = normalizePhoneDigits(phone);
  if (digits.length < 8) return {};
  const suffix = digits.slice(-9);

  const indicacao = indicacoes.find((item) => normalizePhoneDigits(item.telefone).slice(-9) === suffix && suffix.length >= 8);
  if (indicacao) return { indicacao };

  const lead = leads.find((item) => {
    const leadPhone = normalizePhoneDigits(String(item.data?.telefone || item.data?.phone || item.data?.celular || ''));
    return leadPhone && leadPhone.slice(-9) === suffix;
  });
  return { lead };
};
