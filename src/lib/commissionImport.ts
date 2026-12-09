import type { WorkBook } from 'xlsx';
import { canonicalizePointOfSale } from '@/lib/pointOfSale';
import { COMMISSION_TAX_MULTIPLIER, COMMISSION_TAX_RATE } from '@/lib/commissionTax';
import type { Commission, InstallmentInfo } from '@/types';

/** Imposto fixo de 20% também na importação (alíquota única, não editável). */
export const COMMISSION_IMPORT_TAX_RATE = COMMISSION_TAX_RATE;

const DEFAULT_RULES = {
  consultant: { p1_10: 0.001288, p11_13: 0.002374, p15: 0.003 },
  manager: {
    noAngel: { p1_10: 0.000322, p11_13: 0.000593 },
    withAngel: { p1_10: 0.000194, p11_13: 0.000356 },
  },
  angel: { p1_10: 0.0001288, p11_13: 0.0002374 },
};

export type CommissionImportRow = {
  id: string;
  clientName: string;
  date: string;
  type: 'Imóvel' | 'Veículo';
  group: string;
  quota: string;
  pv: string;
  value: string;
  consultant: string;
  manager: string;
  hasAngel: boolean;
  angel: string;
  code: string;
  company: string;
  planCondition: string;
  payment: string;
  contract: string;
  taxRate: number;
};

export const formatCurrencyBRL = (value: number) =>
  (Number.isFinite(value) ? value : 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const createCommissionImportRowId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `row-${Math.random().toString(36).slice(2)}`;

export const normalizeImportKey = (value: string) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const COLUMN_SYNONYMS: Record<string, string[]> = {
  clientName: ['cliente', 'nome do cliente', 'nome cliente', 'nome', 'clientes', 'nome completo', 'titular'],
  date: ['data', 'data da venda', 'data venda', 'data de venda', 'data do cadastro', 'data cadastro', 'dt venda', 'data do contrato'],
  type: ['tipo', 'tipo de bem', 'tipo bem', 'bem', 'modalidade', 'segmento'],
  group: ['grupo', 'numero do grupo', 'n do grupo', 'codigo do grupo', 'grupo cota'],
  quota: ['cota', 'cota controle', 'controle', 'numero da cota', 'n da cota', 'codigo da cota'],
  pv: ['pv', 'ponto de venda', 'ponto venda', 'pdv', 'loja', 'unidade', 'unidade atual', 'unidade original'],
  value: ['valor', 'valor da venda', 'valor venda', 'valor total', 'valor do credito', 'valor credito', 'valor do bem', 'credito venda', 'credito', 'producao analitica', 'capital'],
  consultant: ['consultor', 'consultora', 'corretor', 'corretora', 'previa', 'autorizado', 'previa autorizado'],
  seller: ['vendedor', 'vendedora', 'matricula', 'matricula vendedor', 'cod vendedor', 'codigo vendedor', 'cod consultor', 'codigo consultor'],
  manager: ['gestor', 'gestora', 'gerente', 'supervisor'],
  angel: ['anjo', 'nome do anjo', 'anjo nome'],
  payment: ['tem pagamento', 'pagamento', 'pago'],
  contract: ['contrato', 'numero do contrato', 'id contrato', 'id bi'],
  planCondition: [
    'plano venda',
    'plano de venda',
    'condicao',
    'condicao de venda',
    'condicao da venda',
    'condicao comissao',
    'condicao de comissao',
    'plano',
  ],
};

const toIsoDate = (date: Date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const parseImportDate = (raw: unknown): string => {
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) return toIsoDate(raw);
  if (typeof raw === 'number' && raw > 0) {
    // Serial do Excel (dias desde 30/12/1899) — evita carregar o xlsx só por isto.
    const serialDate = new Date(Date.UTC(1899, 11, 30) + Math.floor(raw) * 86400000);
    if (!Number.isNaN(serialDate.getTime())) {
      const y = serialDate.getUTCFullYear();
      const m = String(serialDate.getUTCMonth() + 1).padStart(2, '0');
      const d = String(serialDate.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  }
  const text = String(raw ?? '').trim();
  if (!text) return '';
  const isoMatch = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  const brMatch = text.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
  if (brMatch) {
    const year = brMatch[3].length === 2 ? `20${brMatch[3]}` : brMatch[3];
    return `${year}-${brMatch[2].padStart(2, '0')}-${brMatch[1].padStart(2, '0')}`;
  }
  const fallback = new Date(text);
  return Number.isNaN(fallback.getTime()) ? '' : toIsoDate(fallback);
};

export const parseImportMoney = (raw: unknown): number => {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  let text = String(raw ?? '').replace(/[R$\s]/gi, '').trim();
  if (!text) return 0;
  const negative = text.startsWith('-');
  text = text.replace(/-/g, '');
  const lastComma = text.lastIndexOf(',');
  const lastDot = text.lastIndexOf('.');
  if (lastComma > lastDot) {
    text = text.replace(/\./g, '').replace(',', '.');
  } else if (lastDot > lastComma) {
    if (lastComma >= 0) {
      text = text.replace(/,/g, '');
    } else {
      const parts = text.split('.');
      if (parts.length > 1 && parts.slice(1).every(part => part.length === 3)) {
        text = parts.join('');
      }
    }
  }
  const parsed = Number(text);
  if (!Number.isFinite(parsed)) return 0;
  return negative ? -parsed : parsed;
};

const parseImportType = (raw: unknown): 'Imóvel' | 'Veículo' => {
  const normalized = normalizeImportKey(String(raw ?? ''));
  if (normalized.includes('veic') || normalized.includes('carro') || normalized.includes('moto') || normalized.includes('auto')) return 'Veículo';
  return 'Imóvel';
};

const parseImportAngelFlag = (raw: unknown): boolean => {
  const normalized = normalizeImportKey(String(raw ?? ''));
  if (!normalized) return false;
  if (['nao', 'n', '0', 'false', 'sem anjo', 'nao tem'].includes(normalized)) return false;
  return true;
};

const looksLikeCode = (value: string) => /^0*\d{3,}$/.test(value.trim());
const looksLikeCompany = (value: string) =>
  /\b(ltda|s\.?a\.?|eireli|me|mei|cia|companhia|investimentos|consorcios|consorcio|grupo|holding)\b/i.test(value);
const stripLeadingZeros = (value: string) => {
  const trimmed = value.trim();
  return /^\d+$/.test(trimmed) ? trimmed.replace(/^0+(?=\d)/, '') : trimmed;
};

const findHeader = (headers: string[], aliases: string[]): string | undefined => {
  for (const alias of aliases) {
    const match = headers.find(header => normalizeImportKey(header) === alias);
    if (match) return match;
  }
  return undefined;
};

/**
 * Campos em branco na importação. Nenhum impede a importação: a comissão é
 * gravada e o histórico passa a sinalizar o que falta para preenchimento depois.
 * O imposto não entra porque sempre recebe a taxa padrão quando inválido.
 */
export const getCommissionRowMissingInfo = (row: CommissionImportRow): string[] => {
  const missing: string[] = [];
  if (!row.clientName.trim()) missing.push('Cliente');
  if (!row.date.trim()) missing.push('Data');
  if (!(parseImportMoney(row.value) > 0)) missing.push('Valor');
  if (!row.manager.trim()) missing.push('Gestor');
  if (!row.consultant.trim()) missing.push('Consultor');
  if (row.hasAngel && !row.angel.trim()) missing.push('Anjo');
  return missing;
};

export const isCommissionRowUnpaid = (row: CommissionImportRow) =>
  ['nao', 'n', '0', 'false'].includes(normalizeImportKey(row.payment));

export type CommissionImportResult = {
  rows: CommissionImportRow[];
  skippedUnpaid: number;
};

export const parseCommissionWorkbook = async (
  workbook: WorkBook,
  savedCodeMap: Record<string, string> = {},
): Promise<CommissionImportResult> => {
  const empty: CommissionImportResult = { rows: [], skippedUnpaid: 0 };
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!sheet) return empty;
  // xlsx sob demanda: só baixa quando uma planilha é realmente importada.
  const XLSX = await import('xlsx');
  const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '', raw: true });
  if (!json.length) return empty;
  const headers = Object.keys(json[0] || {});

  const map = {
    clientName: findHeader(headers, COLUMN_SYNONYMS.clientName),
    date: findHeader(headers, COLUMN_SYNONYMS.date),
    type: findHeader(headers, COLUMN_SYNONYMS.type),
    group: findHeader(headers, COLUMN_SYNONYMS.group),
    quota: findHeader(headers, COLUMN_SYNONYMS.quota),
    pv: findHeader(headers, COLUMN_SYNONYMS.pv),
    value: findHeader(headers, COLUMN_SYNONYMS.value),
    consultant: findHeader(headers, COLUMN_SYNONYMS.consultant),
    seller: findHeader(headers, COLUMN_SYNONYMS.seller),
    manager: findHeader(headers, COLUMN_SYNONYMS.manager),
    angel: findHeader(headers, COLUMN_SYNONYMS.angel),
    payment: findHeader(headers, COLUMN_SYNONYMS.payment),
    contract: findHeader(headers, COLUMN_SYNONYMS.contract),
    planCondition: findHeader(headers, COLUMN_SYNONYMS.planCondition),
  };

  const compositeHeader = headers.find(header => {
    const key = normalizeImportKey(header);
    if (key !== 'cota' && key !== 'cota cliente') return false;
    const sample = json.find(row => String(row[header] ?? '').trim() !== '')?.[header];
    return typeof sample === 'string' && sample.includes(';');
  });

  const parsedRows = json
    .map(rawRow => {
      let clientName = map.clientName ? String(rawRow[map.clientName] ?? '').trim() : '';
      let groupValue = map.group ? String(rawRow[map.group] ?? '').trim() : '';
      let quotaValue = map.quota ? String(rawRow[map.quota] ?? '').trim() : '';
      let contractValue = map.contract ? String(rawRow[map.contract] ?? '').trim() : '';

      if (compositeHeader) {
        const rawCota = String(rawRow[compositeHeader] ?? '').trim();
        if (rawCota.includes(';')) {
          const parts = rawCota.split(';').map(part => part.trim());
          if (parts[0]) groupValue = stripLeadingZeros(parts[0]);
          if (parts[1]) quotaValue = stripLeadingZeros(parts[1]);
          if (parts[3]) clientName = parts[3];
          if (parts[4]) contractValue = parts[4];
        }
      }

      const sellerValue = map.seller ? String(rawRow[map.seller] ?? '').trim() : '';
      const consultantValue = map.consultant ? String(rawRow[map.consultant] ?? '').trim() : '';
      const companyValue =
        consultantValue && (looksLikeCompany(consultantValue) || looksLikeCode(consultantValue))
          ? canonicalizePointOfSale(consultantValue)
          : '';

      let consultant = '';
      let code = '';
      if (sellerValue) {
        if (looksLikeCode(sellerValue)) code = sellerValue;
        else consultant = sellerValue;
      }
      if (consultantValue && !companyValue) {
        if (looksLikeCode(consultantValue)) {
          if (!code) code = consultantValue;
        } else {
          consultant = consultantValue;
        }
      }
      if (!consultant && code) consultant = savedCodeMap[code] || '';

      const angelValue = map.angel ? String(rawRow[map.angel] ?? '').trim() : '';
      const hasAngel = angelValue ? parseImportAngelFlag(angelValue) : false;

      const payment = map.payment ? String(rawRow[map.payment] ?? '').trim() : '';
      const typeSource = [map.type ? rawRow[map.type] : '', map.pv ? rawRow[map.pv] : ''].join(' ');

      const row: CommissionImportRow = {
        id: createCommissionImportRowId(),
        clientName,
        date: map.date ? parseImportDate(rawRow[map.date]) : '',
        type: parseImportType(typeSource),
        group: groupValue,
        quota: quotaValue,
        pv: map.pv ? String(rawRow[map.pv] ?? '').trim() : '',
        value: map.value ? String(rawRow[map.value] ?? '').trim() : '',
        consultant,
        manager: map.manager ? String(rawRow[map.manager] ?? '').trim() : '',
        hasAngel,
        angel: hasAngel ? (angelValue && !['sim', 's', '1', 'true'].includes(normalizeImportKey(angelValue)) ? angelValue : '') : '',
        code,
        company: companyValue,
        planCondition: map.planCondition ? String(rawRow[map.planCondition] ?? '').trim() : '',
        payment,
        contract: contractValue,
        taxRate: COMMISSION_IMPORT_TAX_RATE,
      };
      return row;
    });

  const rows: CommissionImportRow[] = [];
  let skippedUnpaid = 0;

  parsedRows.forEach(row => {
    const hasIdentity = Boolean(row.clientName.trim() || row.contract.trim() || (row.group.trim() && row.quota.trim()));
    if (!hasIdentity) return;
    const junk = normalizeImportKey(`${row.clientName} ${row.contract}`);
    if (junk.includes('filtros aplicados') || junk === 'total') return;
    if (isCommissionRowUnpaid(row)) {
      skippedUnpaid += 1;
      return;
    }
    rows.push(row);
  });

  return { rows, skippedUnpaid };
};

type CommissionIdentitySource = Pick<Commission, 'clientName' | 'date' | 'value' | 'group' | 'quota' | 'consultant' | 'pv' | 'pointOfSale' | 'planCondition'>;

const normalizeIdentityNumber = (value: number | string) => {
  const parsed = typeof value === 'number' ? value : parseImportMoney(value);
  return Number.isFinite(parsed) ? parsed.toFixed(2) : '0.00';
};

/**
 * Chave de identidade para evitar importar a mesma comissão duas vezes.
 * Usa os campos que identificam a venda; se grupo/cota existem, eles dominam.
 */
export const getCommissionIdentityKey = (commission: CommissionIdentitySource): string => {
  const group = normalizeImportKey(commission.group || '');
  const quota = normalizeImportKey(commission.quota || '');
  const client = normalizeImportKey(commission.clientName || '');
  const date = String(commission.date || '').slice(0, 10);
  const value = normalizeIdentityNumber(commission.value);
  const consultant = normalizeImportKey(commission.consultant || '');

  if (group && quota) {
    return ['gq', group, quota, client, date, value].join('|');
  }

  return ['fallback', client, date, value, consultant, group, quota].join('|');
};

export const buildCommissionPayload = (row: CommissionImportRow): Omit<Commission, 'id' | 'db_id' | 'criado_em'> => {
  const credit = parseImportMoney(row.value);
  const angel = row.hasAngel && row.angel.trim() ? row.angel.trim() : undefined;
  // Imposto padronizado em 20%, independentemente do valor da linha.
  const taxRate = COMMISSION_TAX_RATE;
  const taxMultiplier = COMMISSION_TAX_MULTIPLIER;
  const manRules = angel ? DEFAULT_RULES.manager.withAngel : DEFAULT_RULES.manager.noAngel;

  const consultantGross = credit * (DEFAULT_RULES.consultant.p1_10 * 10 + DEFAULT_RULES.consultant.p11_13 * 3 + DEFAULT_RULES.consultant.p15);
  const managerGross = credit * (manRules.p1_10 * 10 + manRules.p11_13 * 3);
  const angelGross = angel ? credit * (DEFAULT_RULES.angel.p1_10 * 10 + DEFAULT_RULES.angel.p11_13 * 3) : 0;

  const installmentDetails: Record<string, InstallmentInfo> = {};
  for (let i = 1; i <= 15; i += 1) installmentDetails[i] = { status: 'Pendente' };

  return {
    date: row.date,
    clientName: row.clientName.trim(),
    type: row.type,
    group: row.group.trim(),
    quota: row.quota.trim(),
    consultant: row.consultant.trim(),
    managerName: row.manager.trim() || 'N/A',
    missingInfo: getCommissionRowMissingInfo(row),
    angelName: angel,
    // A planilha traz um PV genérico (mesmo valor para todas as linhas). O ponto de
    // venda real é a empresa que vem na coluna "Consultor" do export.
    pointOfSale: canonicalizePointOfSale(row.company.trim() || row.consultant.trim()),
    planCondition: row.planCondition.trim(),
    pv: row.pv.trim() || 'Não informado',
    value: credit,
    taxRate,
    netValue: (consultantGross + managerGross + angelGross) * taxMultiplier,
    installments: 15,
    status: 'Em Andamento',
    installmentDetails,
    consultantValue: consultantGross,
    managerValue: managerGross,
    angelValue: angelGross,
    receivedValue: 0,
  };
};
