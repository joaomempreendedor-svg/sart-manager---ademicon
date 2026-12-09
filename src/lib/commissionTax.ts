import type { Commission } from '@/types';

/**
 * Imposto fixo de todas as comissões: 20%.
 * Vale para vendas já lançadas, lançamento manual, edição e importação —
 * a alíquota não é editável em nenhum fluxo.
 */
export const COMMISSION_TAX_RATE = 20;

/** Multiplicador líquido: valor bruto × 0,8. */
export const COMMISSION_TAX_MULTIPLIER = 1 - COMMISSION_TAX_RATE / 100;

/**
 * Padroniza uma comissão para 20% de imposto, recalculando o valor líquido
 * (netValue) a partir dos valores brutos já gravados. Usado ao carregar as
 * vendas já lançadas, para que nenhuma fique com alíquota antiga (ex.: 6% ou 0%).
 */
export const standardizeCommissionTaxRate = <T extends Commission>(commission: T): T => {
  const gross =
    (Number(commission.consultantValue) || 0) +
    (Number(commission.managerValue) || 0) +
    (Number(commission.angelValue) || 0);

  let netValue = Number(commission.netValue) || 0;
  if (gross > 0) {
    netValue = gross * COMMISSION_TAX_MULTIPLIER;
  } else if (netValue > 0) {
    // Sem bruto gravado: desfaz a alíquota antiga sobre o líquido e reaplica 20%.
    const previousRate = Number.isFinite(commission.taxRate) ? commission.taxRate : 0;
    const previousMultiplier = 1 - previousRate / 100;
    if (previousMultiplier > 0) {
      netValue = (netValue / previousMultiplier) * COMMISSION_TAX_MULTIPLIER;
    }
  }

  return { ...commission, taxRate: COMMISSION_TAX_RATE, netValue };
};
