import { supabase } from '@/integrations/supabase/client';
import { COMMISSION_TAX_MULTIPLIER } from '@/lib/commissionTax';
import { Commission, CrmLead, CrmStage, Indicacao, IndicacaoStatus, TeamMember } from '@/types';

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
 * do relatório atual: coeficiente (% do crédito vendido) × crédito × 0,8
 * (líquido dos 20%), dividido igualmente entre as parcelas não canceladas.
 * Pagas contam como recebidas; pendentes/atraso como a receber.
 */
export interface IndicadorCommissionTotals {
  total: number;
  recebidas: number;
  aReceber: number;
  perInstallment: number;
  paidCount: number;
  pendingCount: number;
  nextCompetenceMonth?: string;
}

export const getIndicadorCommissionTotals = (
  commission: Commission,
  coefficientPercent: number,
): IndicadorCommissionTotals => {
  const credit = Number(commission.value) || 0;
  const coefficient = Number(coefficientPercent) || 0;
  const total = credit * (coefficient / 100) * COMMISSION_TAX_MULTIPLIER;

  const entries = Object.entries(commission.installmentDetails || {});
  const eligible = entries.filter(([, info]) => info.status !== 'Cancelado');
  const paid = eligible.filter(([, info]) => info.status === 'Pago');
  const pending = eligible.filter(([, info]) => info.status !== 'Pago');

  const perInstallment = eligible.length > 0 ? total / eligible.length : 0;
  const pendingCompetences = pending
    .map(([, info]) => info.competenceMonth)
    .filter(Boolean)
    .sort() as string[];

  return {
    total,
    recebidas: perInstallment * paid.length,
    aReceber: perInstallment * pending.length,
    perInstallment,
    paidCount: paid.length,
    pendingCount: pending.length,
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
  coefficientPercent: number,
): number => {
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
    total += credit * ((Number(coefficientPercent) || 0) / 100) * COMMISSION_TAX_MULTIPLIER;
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
      if (!indicacao.commissionId) return;
      const commission = commissionsById.get(String(indicacao.commissionId));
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

export const normalizePhoneDigits = (value: string) => String(value || '').replace(/\D/g, '');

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
