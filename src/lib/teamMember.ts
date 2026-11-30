import { normalizeImportKey } from '@/lib/commissionImport';
import { TeamMember, TeamRole } from '@/types';

export type HierarchyLevel = 'GESTOR' | 'SUPERVISOR' | 'CONSULTOR' | 'INDICADOR';

export const HIERARCHY_LEVELS: HierarchyLevel[] = ['GESTOR', 'SUPERVISOR', 'CONSULTOR', 'INDICADOR'];

export const HIERARCHY_LEVEL_LABELS: Record<HierarchyLevel, string> = {
  GESTOR: 'Gestor',
  SUPERVISOR: 'Supervisor',
  CONSULTOR: 'Consultor',
  INDICADOR: 'Indicador',
};

export const ALL_TEAM_ROLES: TeamRole[] = [
  'PRÉVIA',
  'AUTORIZADO',
  'GESTOR',
  'ANJO',
  'SECRETARIA',
  'SUPERVISOR',
  'INDICADOR',
];

const ROLE_ALIASES: Record<string, TeamRole> = {
  previa: 'PRÉVIA',
  autorizado: 'AUTORIZADO',
  gestor: 'GESTOR',
  anjo: 'ANJO',
  secretaria: 'SECRETARIA',
  consultor: 'CONSULTOR',
  supervisor: 'SUPERVISOR',
  indicador: 'INDICADOR',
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
  if (member.hierarchyLevel && HIERARCHY_LEVELS.includes(member.hierarchyLevel)) return member.hierarchyLevel;
  if (hasRole(member, 'SUPERVISOR')) return 'SUPERVISOR';
  if (hasRole(member, 'INDICADOR')) return 'INDICADOR';
  if (hasRole(member, 'GESTOR') || hasRole(member, 'ADMIN')) return 'GESTOR';
  return 'CONSULTOR';
};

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

  return {
    id: rowId,
    db_id: rowId,
    authUserId: storedAuthId || null,
    name: String(data.name || ''),
    email: data.email || '',
    roles: normalizeRoles(data.roles),
    isActive: data.isActive !== false,
    cpf: record.cpf || data.cpf || '',
    dateOfBirth: canonicalizeDate(data.dateOfBirth),
    phone: data.phone || '',
    address: data.address || '',
    hierarchyLevel: getHierarchyLevel({ hierarchyLevel: data.hierarchyLevel, roles: normalizeRoles(data.roles) }),
    parentId: data.parentId || '',
    notifyBirthday: data.notifyBirthday !== false,
    user_id: record.user_id,
    feedbacks: Array.isArray(data.feedbacks) ? data.feedbacks : [],
  };
};

/** Dados persistidos em team_members.data, sem campos derivados do banco. */
export const buildTeamMemberData = (member: TeamMember) => ({
  name: member.name,
  email: member.email || '',
  roles: normalizeRoles(member.roles),
  isActive: member.isActive !== false,
  cpf: member.cpf || '',
  dateOfBirth: canonicalizeDate(member.dateOfBirth),
  phone: member.phone || '',
  address: member.address || '',
  hierarchyLevel: getHierarchyLevel(member),
  parentId: member.parentId || '',
  notifyBirthday: member.notifyBirthday !== false,
  authUserId: member.authUserId || null,
  feedbacks: Array.isArray(member.feedbacks) ? member.feedbacks : [],
});
