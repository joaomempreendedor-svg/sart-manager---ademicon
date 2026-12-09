import type { WorkBook } from 'xlsx';
import type { Commission, InstallmentStatus } from '@/types';
import { normalizeImportKey, parseImportDate, parseImportMoney } from '@/lib/commissionImport';
import { getOverallStatus } from '@/utils/commissionUtils';

const COLUMN_SYNONYMS: Record<string, string[]> = {
  group: ['grupo', 'grupo cota', 'numero do grupo', 'n do grupo', 'codigo do grupo'],
  quota: ['cota', 'cota controle', 'controle', 'numero da cota', 'n da cota', 'codigo da cota'],
  installment: ['parcela', 'numero da parcela', 'n parcela', 'num parcela', 'parcela paga', 'n da parcela', 'parcela comissao'],
  status: ['status', 'situacao', 'situacao da comissao', 'status comissao'],
  clientName: ['nome do cliente', 'cliente', 'nome cliente', 'cliente nome'],
  contract: ['contrato', 'numero do contrato', 'n contrato', 'id contrato'],
  paymentDate: ['data do pagamento', 'data pagamento', 'data de pagamento', 'data da baixa', 'data baixa', 'pago em', 'data creditamento', 'data de credito', 'data credito'],
  value: ['valor bruto', 'valor', 'valor comissao', 'valor da comissao'],
};

const findHeader = (headers: string[], aliases: string[]) => {
  for (const alias of aliases) {
    const match = headers.find(header => normalizeImportKey(header) === alias);
    if (match) return match;
  }
  return undefined;
};

const normalizeDigits = (value: unknown) => String(value ?? '').replace(/\D/g, '');

/** Grupo e cota podem vir com zeros à esquerda na planilha; o app grava sem. */
export const normalizePaymentNumber = (value: unknown): string => {
  const text = String(value ?? '').trim();
  const digits = normalizeDigits(text);
  if (digits) return digits.replace(/^0+(?=\d)/, '');
  return normalizeImportKey(text);
};

const parseInstallmentNumber = (value: unknown): number | null => {
  const digits = normalizeDigits(value);
  if (!digits) return null;
  const parsed = parseInt(digits, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};

const isIgnoredPayment = (status: string, value: number) => {
  if (value < 0) return true;
  const normalized = normalizeImportKey(status);
  if (!normalized) return false;
  return ['desconto', 'descontos', 'cancelad', 'estorn', 'a pagar', 'em aberto', 'pendente', 'aguardando', 'nao pago', 'sem pagamento'].some(token =>
    normalized.includes(token),
  );
};

export type CommissionPaymentReportRow = {
  id: string;
  group: string;
  quota: string;
  installment: number | null;
  clientName: string;
  contract: string;
  status: string;
  paymentDate: string;
  value: number;
  sourceRows: number;
};

export type ParseCommissionPaymentResult = {
  rows: CommissionPaymentReportRow[];
  ignoredRows: number;
};

/** Lê o relatório de pagamentos do outro sistema e agrupa linhas repetidas da mesma venda/parcela. */
export const parseCommissionPaymentWorkbook = async (workbook: WorkBook): Promise<ParseCommissionPaymentResult> => {
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const empty: ParseCommissionPaymentResult = { rows: [], ignoredRows: 0 };
  if (!sheet) return empty;

  // xlsx sob demanda: só baixa quando um relatório é realmente importado.
  const XLSX = await import('xlsx');
  const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '', raw: true });
  if (!json.length) return empty;

  const headers = Object.keys(json[0] || {});
  const map = {
    group: findHeader(headers, COLUMN_SYNONYMS.group),
    quota: findHeader(headers, COLUMN_SYNONYMS.quota),
    installment: findHeader(headers, COLUMN_SYNONYMS.installment),
    status: findHeader(headers, COLUMN_SYNONYMS.status),
    clientName: findHeader(headers, COLUMN_SYNONYMS.clientName),
    contract: findHeader(headers, COLUMN_SYNONYMS.contract),
    paymentDate: findHeader(headers, COLUMN_SYNONYMS.paymentDate),
    value: findHeader(headers, COLUMN_SYNONYMS.value),
  };

  const grouped = new Map<string, CommissionPaymentReportRow & { statuses: Set<string> }>();
  let ignoredRows = 0;

  json.forEach(rawRow => {
    let group = normalizePaymentNumber(map.group ? rawRow[map.group] : '');
    let quota = normalizePaymentNumber(map.quota ? rawRow[map.quota] : '');
    const clientName = map.clientName ? String(rawRow[map.clientName] ?? '').trim() : '';
    const contract = map.contract ? String(rawRow[map.contract] ?? '').trim() : '';
    const status = map.status ? String(rawRow[map.status] ?? '').trim() : '';
    const paymentDate = map.paymentDate ? parseImportDate(rawRow[map.paymentDate]) : '';
    const value = map.value ? parseImportMoney(rawRow[map.value]) : 0;
    const installment = parseInstallmentNumber(map.installment ? rawRow[map.installment] : '');

    // Alguns relatórios juntam grupo e cota em uma única coluna: "012200;1838".
    const rawQuota = map.quota ? String(rawRow[map.quota] ?? '').trim() : '';
    if ((!group || !quota) && rawQuota.includes(';')) {
      const parts = rawQuota.split(';').map(part => part.trim());
      if (parts[0]) group = normalizePaymentNumber(parts[0]);
      if (parts[1]) quota = normalizePaymentNumber(parts[1]);
    }

    if (!group || !quota || !installment || isIgnoredPayment(status, value)) {
      ignoredRows += 1;
      return;
    }

    const key = `${group}|${quota}|${installment}`;
    const existing = grouped.get(key);
    if (existing) {
      existing.sourceRows += 1;
      if (!existing.clientName && clientName) existing.clientName = clientName;
      if (!existing.contract && contract) existing.contract = contract;
      if (!existing.paymentDate && paymentDate) existing.paymentDate = paymentDate;
      if (status) existing.statuses.add(status);
      return;
    }

    grouped.set(key, {
      id: `${key}-${Math.random().toString(36).slice(2)}`,
      group,
      quota,
      installment,
      clientName,
      contract,
      status,
      paymentDate,
      value,
      sourceRows: 1,
      statuses: new Set(status ? [status] : []),
    });
  });

  return {
    rows: Array.from(grouped.values()).map(({ statuses, ...row }) => ({
      ...row,
      status: Array.from(statuses).join(' + '),
    })),
    ignoredRows,
  };
};

export type CommissionPaymentLookup = {
  exact: Map<string, Commission[]>;
  byQuota: Map<string, Commission[]>;
};

const pushMap = (map: Map<string, Commission[]>, key: string, commission: Commission) => {
  if (!key) return;
  const list = map.get(key) || [];
  list.push(commission);
  map.set(key, list);
};

export const buildCommissionPaymentLookup = (commissions: Commission[]): CommissionPaymentLookup => {
  const exact = new Map<string, Commission[]>();
  const byQuota = new Map<string, Commission[]>();

  commissions.forEach(commission => {
    const group = normalizePaymentNumber(commission.group);
    const quota = normalizePaymentNumber(commission.quota);
    if (group && quota) pushMap(exact, `${group}|${quota}`, commission);
    if (quota) pushMap(byQuota, quota, commission);
  });

  return { exact, byQuota };
};

export type CommissionPaymentMatchStatus =
  | 'ready'
  | 'alreadyPaid'
  | 'notFound'
  | 'ambiguous'
  | 'invalidInstallment'
  | 'blocked';

export type CommissionPaymentPreviewRow = CommissionPaymentReportRow & {
  matchStatus: CommissionPaymentMatchStatus;
  commission?: Commission;
  currentStatus?: InstallmentStatus;
  reason?: string;
};

const normalizeClient = (value: string) => normalizeImportKey(value);

const resolveCommission = (
  row: CommissionPaymentReportRow,
  lookup: CommissionPaymentLookup,
): { commission?: Commission; ambiguous?: boolean } => {
  const exactMatches = lookup.exact.get(`${row.group}|${row.quota}`) || [];
  if (exactMatches.length === 1) return { commission: exactMatches[0] };
  if (exactMatches.length > 1) {
    const byClient = exactMatches.filter(c => normalizeClient(c.clientName) === normalizeClient(row.clientName));
    if (byClient.length === 1) return { commission: byClient[0] };
    return { ambiguous: true };
  }

  const quotaMatches = lookup.byQuota.get(row.quota) || [];
  if (quotaMatches.length === 1) return { commission: quotaMatches[0] };
  if (quotaMatches.length > 1) {
    const byClient = quotaMatches.filter(c => normalizeClient(c.clientName) === normalizeClient(row.clientName));
    if (byClient.length === 1) return { commission: byClient[0] };
    return { ambiguous: true };
  }

  return {};
};

export const matchCommissionPaymentRows = (
  rows: CommissionPaymentReportRow[],
  lookup: CommissionPaymentLookup,
): CommissionPaymentPreviewRow[] =>
  rows.map(row => {
    const { commission, ambiguous } = resolveCommission(row, lookup);
    if (!commission) {
      return {
        ...row,
        matchStatus: ambiguous ? 'ambiguous' : 'notFound',
        reason: ambiguous ? 'Mais de uma venda encontrada para esta cota.' : 'Cota não encontrada no histórico.',
      };
    }

    const installment = row.installment;
    if (!installment) {
      return { ...row, commission, matchStatus: 'invalidInstallment', reason: 'Parcela inválida no relatório.' };
    }

    const totalInstallments = commission.installments || 15;
    if (installment < 1 || installment > totalInstallments) {
      return {
        ...row,
        commission,
        matchStatus: 'invalidInstallment',
        reason: `A venda tem ${totalInstallments} parcelas.`,
      };
    }

    const currentStatus = commission.installmentDetails?.[String(installment)]?.status || 'Pendente';
    if (currentStatus === 'Pago') {
      return { ...row, commission, matchStatus: 'alreadyPaid', currentStatus, reason: 'Esta parcela já está paga.' };
    }
    if (currentStatus === 'Cancelado') {
      return { ...row, commission, matchStatus: 'blocked', currentStatus, reason: 'Esta parcela está cancelada.' };
    }

    return { ...row, commission, matchStatus: 'ready', currentStatus };
  });

export type PendingInstallmentOutsideReport = {
  commission: Commission;
  installmentNumber: number;
  status: InstallmentStatus;
};

/**
 * Lista as parcelas ainda não pagas do sistema que NÃO foram cobertas pelo relatório.
 * Serve apenas para conferência: nada nelas é alterado pela importação.
 */
export const findPendingInstallmentsOutsideReport = (
  commissions: Commission[],
  reportRows: CommissionPaymentReportRow[],
): PendingInstallmentOutsideReport[] => {
  const covered = new Set<string>();
  reportRows.forEach(row => {
    if (!row.installment) return;
    covered.add(`${normalizePaymentNumber(row.group)}|${normalizePaymentNumber(row.quota)}|${row.installment}`);
  });

  const pending: PendingInstallmentOutsideReport[] = [];

  commissions.forEach(commission => {
    // Comissão cancelada já está encerrada: não entra como pendência do relatório.
    if (getOverallStatus(commission.installmentDetails || {}) === 'Cancelado') return;

    const group = normalizePaymentNumber(commission.group);
    const quota = normalizePaymentNumber(commission.quota);
    const totalInstallments = commission.installments || 15;

    for (let installment = 1; installment <= totalInstallments; installment++) {
      const details = commission.installmentDetails?.[String(installment)];
      const status = details?.status || 'Pendente';
      if (status === 'Pago' || status === 'Cancelado') continue;
      if (group && quota && covered.has(`${group}|${quota}|${installment}`)) continue;

      pending.push({ commission, installmentNumber: installment, status });
    }
  });

  return pending.sort((a, b) => {
    const byClient = (a.commission.clientName || '').localeCompare(b.commission.clientName || '', 'pt-BR');
    if (byClient !== 0) return byClient;
    return a.installmentNumber - b.installmentNumber;
  });
};
