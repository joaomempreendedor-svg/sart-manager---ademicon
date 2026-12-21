import { normalizeImportKey } from '@/lib/commissionImport';
import { TeamMember, TeamRole } from '@/types';

export type HierarchyLevel =
  | 'GESTOR'
  | 'SUPERVISOR'
  | 'AUTORIZADO'
  | 'PRÉVIA'
  | 'INDICADOR'
  | 'SECRETARIA';

export const HIERARCHY_LEVELS: HierarchyLevel[] = [
  'GESTOR',
  'SUPERVISOR',
  'AUTORIZADO',
  'PRÉVIA',
  'INDICADOR',
  'SECRETARIA',
];

export const HIERARCHY_LEVEL_LABELS: Record<HierarchyLevel, string> = {
  GESTOR: 'Gestor',
  SUPERVISOR: 'Supervisor',
  AUTORIZADO: 'Autorizado',
  PRÉVIA: 'Prévia',
  INDICADOR: 'Indicador',
  SECRETARIA: 'Secretaria',
};

/** Cargo e nível são o mesmo campo: a lista de níveis é a lista de cargos. */
export const ALL_TEAM_ROLES: TeamRole[] = [...HIERARCHY_LEVELS];

const ROLE_ALIASES: Record<string, TeamRole> = {
  gestor: 'GESTOR',
  admin: 'GESTOR',
  supervisor: 'SUPERVISOR',
  anjo: 'SUPERVISOR',
  autorizado: 'AUTORIZADO',
  previa: 'PRÉVIA',
  indicador: 'INDICADOR',
  secretaria: 'SECRETARIA',
  // Legado: consultor passa a ser Autorizado.
  consultor: 'AUTORIZADO',
};

export const normalizeRole = (role: unknown): TeamRole | null =>
  ROLE_ALIASES[normalizeImportKey(String(role ?? ''))] || null;

export const normalizeRoles = (roles: unknown): TeamRole[] => {
  if (!Array.isArray(roles)) return [];
  const normalized = new Set<TeamRole>();
  roles.forEach(role => {
    const value = normalizeRole(role);
    if (value) normalized.add(value);
  });
  return Array.from(normalized);
};

export const hasRole = (member: Pick<TeamMember, 'roles'>, role: string) =>
  normalizeRoles(member.roles).includes(normalizeRole(role) as TeamRole);

export const getHierarchyLevel = (member: Pick<TeamMember, 'hierarchyLevel' | 'roles'>): HierarchyLevel => {
  const roles = normalizeRoles(member.roles);
  const fromRoles = HIERARCHY_LEVELS.find(level => roles.includes(level as TeamRole));
  if (fromRoles) return fromRoles;
  if (member.hierarchyLevel && HIERARCHY_LEVELS.includes(member.hierarchyLevel)) return member.hierarchyLevel;
  return 'AUTORIZADO';
};

/** Valor único de cargo/nível, já no tipo usado por `roles`. */
export const getUnifiedRole = (member: Pick<TeamMember, 'hierarchyLevel' | 'roles'>): TeamRole =>
  getHierarchyLevel(member) as TeamRole;

export const canonicalizeDate = (value?: string) => {
  const match = String(value ?? '').trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : '';
};

export const formatDateOfBirth = (value?: string) => {
  const date = canonicalizeDate(value);
  if (!date) return 'Não informado';
  const [year, month, day] = date.split('-');
  return `${day}/${month}/${year}`;
};

export type TeamMemberRecord = {
  id: string;
  cpf?: string;
  user_id?: string;
  data: any;
};

/** Normaliza uma linha de team_members para o formato usado pelas duas telas. */
export const normalizeTeamMemberRecord = (record: TeamMemberRecord): TeamMember => {
  const data = record.data || {};
  const rowId = record.id;
  const storedAuthId = data.authUserId || (typeof data.id === 'string' && data.id !== rowId ? data.id : null);
  const roles = normalizeRoles(data.roles);
  const unifiedRole = getUnifiedRole({ hierarchyLevel: data.hierarchyLevel, roles });

  return {
    id: rowId,
    db_id: rowId,
    authUserId: storedAuthId || null,
    name: String(data.name || ''),
    email: data.email || '',
    roles: roles.length > 0 ? roles : [unifiedRole],
    isActive: data.isActive !== false,
    cpf: record.cpf || data.cpf || '',
    dateOfBirth: canonicalizeDate(data.dateOfBirth),
    phone: data.phone || '',
    address: data.address || '',
    hierarchyLevel: unifiedRole,
    parentId: data.parentId || '',
    notifyBirthday: data.notifyBirthday !== false,
    indicadorResponsavelId: data.indicadorResponsavelId || '',
    commissionCoefficient: typeof data.commissionCoefficient === 'number' ? data.commissionCoefficient : undefined,
    indicadorRates: sanitizeIndicadorRates(data.indicadorRates),
    user_id: record.user_id,
    feedbacks: Array.isArray(data.feedbacks) ? data.feedbacks : [],
  };
};

export const sanitizeIndicadorRates = (value: unknown) => {
  if (!value || typeof value !== 'object') return undefined;
  const raw = value as Record<string, unknown>;
  const num = (v: unknown) => {
    const parsed = Number(v);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  };
  const rates = { p1_10: num(raw.p1_10), p11_13: num(raw.p11_13), p14_mais: num(raw.p14_mais) };
  return rates.p1_10 > 0 || rates.p11_13 > 0 || rates.p14_mais > 0 ? rates : undefined;
};

/** Dados persistidos em team_members.data, sem campos derivados do banco. */
export const buildTeamMemberData = (member: TeamMember) => {
  const roles = normalizeRoles(member.roles);
  const unifiedRole = getUnifiedRole(member);

  return {
    name: member.name,
    email: member.email || '',
    roles: roles.length > 0 ? roles : [unifiedRole],
    isActive: member.isActive !== false,
    cpf: member.cpf || '',
    dateOfBirth: canonicalizeDate(member.dateOfBirth),
    phone: member.phone || '',
    address: member.address || '',
    hierarchyLevel: unifiedRole,
    parentId: member.parentId || '',
    notifyBirthday: member.notifyBirthday !== false,
    indicadorResponsavelId: member.indicadorResponsavelId || '',
    commissionCoefficient: typeof member.commissionCoefficient === 'number' ? member.commissionCoefficient : undefined,
    indicadorRates: sanitizeIndicadorRates(member.indicadorRates),
    authUserId: member.authUserId || null,
    feedbacks: Array.isArray(member.feedbacks) ? member.feedbacks : [],
  };
};
