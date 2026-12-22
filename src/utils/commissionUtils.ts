import { Commission, InstallmentInfo, CommissionStatus } from '@/types';

export const getOverallStatus = (details: Record<string, InstallmentInfo>): CommissionStatus => {
    const statuses = Object.values(details).map(info => info.status);
    if (statuses.some(s => s === 'Cancelado')) return 'Cancelado';
    if (statuses.some(s => s === 'Atraso')) return 'Atraso';
    if (statuses.every(s => s === 'Pago')) return 'Concluído';
    return 'Em Andamento';
};

type CommissionMissingInfoSource = Pick<
  Commission,
  'clientName' | 'date' | 'value' | 'managerName' | 'consultant' | 'angelName' | 'missingInfo' | 'isIndicadorSale'
>;

/**
 * Campos que ficaram em branco e devem aparecer sinalizados no histórico.
 * A lista gravada na importação é complementada com o estado atual da comissão,
 * para que a tarja desapareça quando o campo for preenchido depois.
 */
export const getCommissionMissingInfo = (commission: CommissionMissingInfoSource): string[] => {
  const missing = new Set<string>(commission.missingInfo ?? []);
  const hasText = (value?: string) => Boolean((value ?? '').trim());
  const setField = (label: string, filled: boolean) => {
    if (filled) missing.delete(label);
    else missing.add(label);
  };

  setField('Cliente', hasText(commission.clientName));
  setField('Data', hasText(commission.date));
  setField('Valor', (Number(commission.value) || 0) > 0);
  setField(
    'Gestor',
    hasText(commission.managerName) && commission.managerName.trim().toUpperCase() !== 'N/A',
  );
  // Venda do tipo Indicador não tem consultor por definição (só gestor + indicador).
  if (!commission.isIndicadorSale) setField('Consultor', hasText(commission.consultant));
  else missing.delete('Consultor');

  // "Anjo" só é pendência quando a venda foi marcada com anjo e o nome ficou vazio.
  if (hasText(commission.angelName)) missing.delete('Anjo');
  // Legacy: o imposto passou a ter sempre um valor padrão válido.
  missing.delete('Imposto');

  return Array.from(missing);
};
