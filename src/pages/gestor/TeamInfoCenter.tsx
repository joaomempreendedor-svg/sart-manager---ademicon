import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  BellOff,
  Cake,
  Check,
  ChevronDown,
  CircleDollarSign,
  Crown,
  ExternalLink,
  History,
  Loader2,
  Mail,
  MapPin,
  Network,
  Pencil,
  Phone,
  Plus,
  Search,
  Shield,
  Target,
  Trash2,
  TrendingUp,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { JOAO_GESTOR_AUTH_ID, useApp } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';
import { TeamConfig } from '@/pages/TeamConfig';
import {
  buildEnteredTeamUpdate,
  getCandidateEnteredTeamName,
  getCandidateTeamOptions,
} from '@/lib/candidateTeam';
import { buildCandidateTimeline, getCandidateStageKey, getHiringStageLabel } from '@/lib/hiringPipeline';
import { normalizeImportKey } from '@/lib/commissionImport';
import { formatCpf } from '@/utils/authUtils';
import {
  formatDateOfBirth as formatBirthDate,
  getHierarchyLevel as getLevel,
  hasRole,
  HIERARCHY_LEVEL_LABELS as LEVEL_LABELS,
  HIERARCHY_LEVELS as LEVEL_ORDER,
  HierarchyLevel,
} from '@/lib/teamMember';
import { Candidate, TeamMember, TeamStructure } from '@/types';

type TabId = 'info' | 'production' | 'structure' | 'candidates' | 'admin';

const getRoleCounts = (members: TeamMember[]) => ({
  autorizados: members.filter(member => hasRole(member, 'AUTORIZADO')).length,
  previas: members.filter(member => hasRole(member, 'PRÉVIA')).length,
  supervisores: members.filter(member => getLevel(member) === 'SUPERVISOR').length,
});

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number.isFinite(value) ? value : 0);

const formatInteger = (value: number) =>
  new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 }).format(value);

const formatPhone = (value: string) => {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 10) {
    return digits.replace(/^(\d{2})(\d)/, '($1) $2').replace(/(\d{4})(\d)/, '$1-$2');
  }
  return digits.replace(/^(\d{2})(\d)/, '($1) $2').replace(/(\d{5})(\d)/, '$1-$2');
};

const getCommissionMonth = (date?: string) => {
  const value = (date || '').trim();
  if (/^\d{4}-\d{2}/.test(value)) return value.slice(0, 7);
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '';
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}`;
};

const getCommissionDate = (date?: string) => {
  const value = (date || '').trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10);
  if (/^\d{4}-\d{2}/.test(value)) return `${value.slice(0, 7)}-01`;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '';
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
};

const formatMonthLabel = (month: string) => {
  const [year, monthNumber] = month.split('-');
  if (!year || !monthNumber) return month;
  const label = new Date(Number(year), Number(monthNumber) - 1, 1).toLocaleString('pt-BR', { month: 'long' });
  return `${label.charAt(0).toUpperCase()}${label.slice(1)}/${year}`;
};

const formatCandidateDate = (value?: string) => {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleDateString('pt-BR');
};

const formatCandidateDateTime = (value?: string) => {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
};

const normalizeTeamKey = (name: string) => name.trim().toLowerCase();

const getEnteredTeamChipClass = (teamName: string) => {
  const key = normalizeTeamKey(teamName);
  if (key.includes('kaio')) return 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300';
  if (key.includes('israel')) return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300';
  if (key.includes('joao') || key.includes('joão')) return 'bg-brand-100 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300';
  return 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300';
};

const getEnteredTeamDotClass = (teamName: string) => {
  const key = normalizeTeamKey(teamName);
  if (key.includes('kaio')) return 'bg-purple-500';
  if (key.includes('israel')) return 'bg-emerald-500';
  if (key.includes('joao') || key.includes('joão')) return 'bg-brand-500';
  return 'bg-slate-400';
};

const findMemberByConsultant = (consultant: string, members: TeamMember[]) => {
  const key = normalizeImportKey(consultant);
  if (!key) return undefined;

  const exact = members.find(member => normalizeImportKey(member.name) === key);
  if (exact) return exact;

  const keyTokens = key.split(' ').filter(Boolean);
  return members.find(member => {
    const nameTokens = normalizeImportKey(member.name).split(' ').filter(Boolean);
    if (nameTokens.length === 0) return false;
    return (
      nameTokens.every(token => keyTokens.includes(token)) ||
      keyTokens.every(token => nameTokens.includes(token))
    );
  });
};

const LEVEL_CHIP_CLASSES: Record<HierarchyLevel, string> = {
  GESTOR: 'bg-brand-100 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300',
  SUPERVISOR: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300',
  AUTORIZADO: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  PRÉVIA: 'bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300',
  INDICADOR: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300',
  SECRETARIA: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300',
};

const TEAM_ACCENTS = [
  'bg-brand-500',
  'bg-purple-500',
  'bg-emerald-500',
  'bg-amber-500',
  'bg-sky-500',
  'bg-fuchsia-500',
];

const TEAM_SEGMENT_COLORS = [
  'bg-white/90',
  'bg-sky-300',
  'bg-emerald-300',
  'bg-amber-300',
  'bg-fuchsia-300',
  'bg-teal-300',
];

const ORG_CHART_STYLES = `
.sart-org, .sart-org ul { list-style: none; margin: 0; padding: 0; }
.sart-org ul { position: relative; display: flex; flex-wrap: wrap; justify-content: center; gap: 1.25rem; padding-top: 2.5rem; }
.sart-org li { position: relative; text-align: center; }
.sart-org li::before, .sart-org li::after {
  content: ''; position: absolute; top: 0; right: 50%; width: 50%; height: 2.5rem;
  border-top: 2px solid #a5b4fc; box-sizing: border-box;
}
.sart-org li::after { right: auto; left: 50%; border-left: 2px solid #a5b4fc; }
.sart-org li:only-child::before, .sart-org li:only-child::after { display: none; }
.sart-org li:first-child::before, .sart-org li:last-child::after { border: 0 none; }
.sart-org li:last-child::before { border-right: 2px solid #a5b4fc; border-radius: 0 12px 0 0; }
.sart-org li:first-child::after { border-radius: 12px 0 0 0; }
.sart-org ul ul::before {
  content: ''; position: absolute; top: 0; left: 50%; height: 2.5rem;
  border-left: 2px solid #a5b4fc; transform: translateX(-50%);
}
.sart-org > ul::before { display: none; }
@media (max-width: 640px) {
  .sart-org ul { flex-direction: column; align-items: flex-start; padding: 0 0 0 1.75rem; gap: 1rem; }
  .sart-org ul ul::before { left: 0; height: 100%; transform: none; }
  .sart-org li { text-align: left; width: 100%; }
  .sart-org li::before, .sart-org li::after { display: none; }
  .sart-org li:not(:only-child)::before {
    display: block; top: 2rem; left: -1.75rem; right: auto; width: 1.75rem; height: 2px;
    border-top: 2px solid #a5b4fc; border-radius: 0;
  }
}
`;

const getInitials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part[0] || '')
    .join('')
    .toUpperCase() || '—';

const createId = () =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `team-${Date.now()}-${Math.random().toString(36).slice(2)}`;

type MemberEditDialogProps = {
  member: TeamMember;
  members: TeamMember[];
  onClose: () => void;
  onSave: (id: string, updates: Partial<TeamMember>) => Promise<void>;
};

const MemberEditDialog: React.FC<MemberEditDialogProps> = ({ member, members, onClose, onSave }) => {
  const [name, setName] = useState(member.name);
  const [cpf, setCpf] = useState(formatCpf(member.cpf || ''));
  const [phone, setPhone] = useState(member.phone || '');
  const [email, setEmail] = useState(member.email || '');
  const [address, setAddress] = useState(member.address || '');
  const [dateOfBirth, setDateOfBirth] = useState(member.dateOfBirth || '');
  const [notifyBirthday, setNotifyBirthday] = useState(member.notifyBirthday !== false);
  const [hierarchyLevel, setHierarchyLevel] = useState<HierarchyLevel>(getLevel(member));
  const [parentId, setParentId] = useState(member.parentId || '');
  const [isSaving, setIsSaving] = useState(false);

  const parentOptions = members.filter(option => option.id !== member.id);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      toast.error('Informe o nome do membro.');
      return;
    }
    if (parentId === member.id) {
      toast.error('Um membro não pode ser superior de si mesmo.');
      return;
    }

    setIsSaving(true);
    try {
      await onSave(member.id, {
        name: name.trim(),
        cpf: cpf.replace(/\D/g, ''),
        phone,
        email: email.trim(),
        address: address.trim(),
        dateOfBirth,
        notifyBirthday,
        roles: [hierarchyLevel],
        hierarchyLevel,
        parentId,
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Editar informações do membro</DialogTitle>
          <DialogDescription>
            Atualize os dados de contato, o cargo/nível e a posição deste membro na equipe.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="team-info-name">Nome *</Label>
              <Input id="team-info-name" value={name} onChange={event => setName(event.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="team-info-cpf">CPF</Label>
              <Input
                id="team-info-cpf"
                value={cpf}
                onChange={event => setCpf(formatCpf(event.target.value))}
                maxLength={14}
                placeholder="000.000.000-00"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="team-info-phone">Telefone</Label>
              <Input
                id="team-info-phone"
                value={phone}
                onChange={event => setPhone(formatPhone(event.target.value))}
                placeholder="(00) 00000-0000"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="team-info-email">E-mail</Label>
              <Input id="team-info-email" type="email" value={email} onChange={event => setEmail(event.target.value)} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="team-info-address">Endereço</Label>
              <Textarea
                id="team-info-address"
                value={address}
                onChange={event => setAddress(event.target.value)}
                rows={2}
                placeholder="Rua, número, bairro, cidade/UF"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="team-info-birth">Data de nascimento</Label>
              <Input id="team-info-birth" type="date" value={dateOfBirth} onChange={event => setDateOfBirth(event.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="team-info-level">Cargo / Nível</Label>
              <select
                id="team-info-level"
                value={hierarchyLevel}
                onChange={event => setHierarchyLevel(event.target.value as HierarchyLevel)}
                className="h-10 w-full rounded-md border border-gray-300 bg-white px-3 text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-white"
              >
                {LEVEL_ORDER.map(level => (
                  <option key={level} value={level}>{LEVEL_LABELS[level]}</option>
                ))}
              </select>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                Cargo e nível são o mesmo campo. Alterá-lo não modifica o acesso de quem já possui login.
              </p>
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="team-info-parent">Superior imediato</Label>
              <select
                id="team-info-parent"
                value={parentId}
                onChange={event => setParentId(event.target.value)}
                className="h-10 w-full rounded-md border border-gray-300 bg-white px-3 text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-white"
              >
                <option value="">Nenhum (topo da hierarquia)</option>
                {parentOptions.map(option => (
                  <option key={option.id} value={option.id}>
                    {option.name} — {LEVEL_LABELS[getLevel(option)]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-900/20 dark:text-amber-200">
            <input
              type="checkbox"
              checked={notifyBirthday}
              onChange={event => setNotifyBirthday(event.target.checked)}
              className="h-4 w-4 rounded border-gray-300"
            />
            Notificar aniversário deste membro
          </label>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={isSaving}>{isSaving ? 'Salvando...' : 'Salvar informações'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

type TeamDialogProps = {
  initial: TeamStructure | null;
  initialName?: string;
  members: TeamMember[];
  onClose: () => void;
  onSave: (team: TeamStructure) => void;
};

const TeamDialog: React.FC<TeamDialogProps> = ({ initial, initialName = '', members, onClose, onSave }) => {
  const [name, setName] = useState(initial?.name || initialName);
  const [leaderId, setLeaderId] = useState(initial?.leaderId || '');
  const [memberIds, setMemberIds] = useState<string[]>(initial?.memberIds || []);
  const [searchTerm, setSearchTerm] = useState('');

  const filteredMembers = members.filter(member =>
    member.name.toLowerCase().includes(searchTerm.trim().toLowerCase()),
  );

  const toggleMember = (id: string) => {
    setMemberIds(prev => (prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]));
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      toast.error('Informe o nome da equipe.');
      return;
    }
    onSave({
      id: initial?.id || createId(),
      name: name.trim(),
      leaderId: leaderId || undefined,
      memberIds: Array.from(new Set([...memberIds, leaderId].filter(Boolean))),
    });
  };

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{initial ? 'Editar equipe' : 'Criar nova equipe'}</DialogTitle>
          <DialogDescription>
            Defina o nome da equipe, o líder e quais membros fazem parte dela.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="team-structure-name">Nome da equipe *</Label>
            <Input
              id="team-structure-name"
              value={name}
              onChange={event => setName(event.target.value)}
              placeholder="Ex.: Equipe Direta, Equipe Kaio, Equipe Interior"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="team-structure-leader">Líder da equipe</Label>
            <select
              id="team-structure-leader"
              value={leaderId}
              onChange={event => setLeaderId(event.target.value)}
              className="h-10 w-full rounded-md border border-gray-300 bg-white px-3 text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-white"
            >
              <option value="">Sem líder definido</option>
              {members.map(member => (
                <option key={member.id} value={member.id}>
                  {member.name} — {LEVEL_LABELS[getLevel(member)]}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <Label>Membros da equipe</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                value={searchTerm}
                onChange={event => setSearchTerm(event.target.value)}
                placeholder="Buscar membro..."
                className="pl-9"
              />
            </div>
            <div className="max-h-56 space-y-1 overflow-y-auto rounded-lg border border-gray-200 p-2 dark:border-slate-700">
              {filteredMembers.map(member => {
                const checked = memberIds.includes(member.id) || leaderId === member.id;
                return (
                  <label
                    key={member.id}
                    className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 text-sm hover:bg-gray-50 dark:hover:bg-slate-800"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={leaderId === member.id}
                      onChange={() => toggleMember(member.id)}
                      className="h-4 w-4 rounded border-gray-300"
                    />
                    <span className="flex-1 text-gray-800 dark:text-gray-100">{member.name}</span>
                    {leaderId === member.id && (
                      <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-bold text-brand-700 dark:bg-brand-900/30 dark:text-brand-300">
                        Líder
                      </span>
                    )}
                    <span className="text-[11px] text-gray-400">{LEVEL_LABELS[getLevel(member)]}</span>
                  </label>
                );
              })}
              {filteredMembers.length === 0 && (
                <p className="px-2 py-4 text-center text-sm text-gray-500">Nenhum membro encontrado.</p>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit">Salvar equipe</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export const TeamInfoCenter = () => {
  const { user } = useAuth();
  const {
    teamMembers,
    candidates,
    commissions,
    teamStructures,
    updateTeamMember,
    updateCandidate,
    saveTeamStructure,
    deleteTeamStructure,
    isDataLoading,
  } = useApp();

  const [activeTab, setActiveTab] = useState<TabId>('info');
  const [searchTerm, setSearchTerm] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [commissionFrom, setCommissionFrom] = useState('');
  const [commissionTo, setCommissionTo] = useState('');
  const [teamDialogOpen, setTeamDialogOpen] = useState(false);
  const [editingTeam, setEditingTeam] = useState<TeamStructure | null>(null);
  const [newTeamName, setNewTeamName] = useState('');
  const [candidateSearchTerm, setCandidateSearchTerm] = useState('');
  const [candidateTeamFilter, setCandidateTeamFilter] = useState<'ALL' | 'UNASSIGNED' | string>('ALL');
  const [expandedCandidateId, setExpandedCandidateId] = useState<string | null>(null);
  const [savingCandidateTeamId, setSavingCandidateTeamId] = useState<string | null>(null);
  const [selectedTeamCard, setSelectedTeamCard] = useState<string | null>(null);

  const canEdit = user?.role === 'GESTOR' || user?.role === 'ADMIN';

  const members = useMemo(
    () => teamMembers.filter(member => showInactive || member.isActive !== false),
    [teamMembers, showInactive],
  );

  const editingMember = members.find(member => member.id === editingId) || null;
  const currentMonth = new Date().getMonth() + 1;
  const hasCommissionRange = Boolean(commissionFrom || commissionTo);

  const statistics = useMemo(() => {
    const counts = getRoleCounts(members);
    return {
      total: members.length,
      gestores: members.filter(member => getLevel(member) === 'GESTOR').length,
      supervisores: counts.supervisores,
      indicadores: members.filter(member => getLevel(member) === 'INDICADOR').length,
      autorizados: counts.autorizados,
      previas: counts.previas,
      secretarias: members.filter(member => getLevel(member) === 'SECRETARIA').length,
      aniversariosNoMes: members.filter(member => {
        const birth = member.dateOfBirth?.trim();
        return member.notifyBirthday !== false && birth && Number(birth.slice(5, 7)) === currentMonth;
      }).length,
    };
  }, [members, currentMonth]);

  const { roots, childrenByParent } = useMemo(() => {
    const ids = new Set(members.map(member => member.id));
    const children = new Map<string, TeamMember[]>();
    const rootMembers: TeamMember[] = [];
    const parentById = new Map<string, string | null>();

    members.forEach(member => {
      const parentId = member.parentId && ids.has(member.parentId) && member.parentId !== member.id
        ? member.parentId
        : null;
      parentById.set(member.id, parentId);
      if (!parentId) {
        rootMembers.push(member);
        return;
      }
      children.set(parentId, [...(children.get(parentId) || []), member]);
    });

    const cycleIds = new Set<string>();
    members.forEach(member => {
      const seen = new Set<string>();
      let current: string | null = member.id;
      while (current && !seen.has(current)) {
        seen.add(current);
        current = parentById.get(current) || null;
      }
      if (!current) return;
      let node: string | null = current;
      do {
        if (!node) break;
        cycleIds.add(node);
        node = parentById.get(node) || null;
      } while (node && node !== current);
    });

    cycleIds.forEach(id => {
      const member = members.find(item => item.id === id);
      if (member && !rootMembers.some(item => item.id === id)) rootMembers.push(member);
    });

    const sortMembers = (list: TeamMember[]) =>
      [...list].sort((a, b) =>
        LEVEL_ORDER.indexOf(getLevel(a)) - LEVEL_ORDER.indexOf(getLevel(b)) ||
        a.name.localeCompare(b.name, 'pt-BR'),
      );

    rootMembers.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    children.forEach((list, parentId) => children.set(parentId, sortMembers(list)));

    return { roots: rootMembers, childrenByParent: children };
  }, [members]);

  const visibleIds = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return null;
    return new Set(
      members
        .filter(member =>
          [member.name, member.email, member.phone, member.address, LEVEL_LABELS[getLevel(member)]]
            .some(value => (value || '').toLowerCase().includes(term)),
        )
        .map(member => member.id),
    );
  }, [members, searchTerm]);

  const monthCommissions = useMemo(
    () => commissions.filter(commission => {
      // Mesmo critério do histórico de comissões: todas as comissões do
      // período entram na soma, inclusive as canceladas.
      if (!hasCommissionRange) return getCommissionMonth(commission.date) === selectedMonth;
      const date = getCommissionDate(commission.date);
      if (!date) return false;
      return (!commissionFrom || date >= commissionFrom) && (!commissionTo || date <= commissionTo);
    }),
    [commissions, selectedMonth, hasCommissionRange, commissionFrom, commissionTo],
  );

  const productionTotals = useMemo(() => {
    const total = monthCommissions.reduce((sum, commission) => sum + (Number(commission.value) || 0), 0);
    const quotas = monthCommissions.length;
    const cancelled = monthCommissions.filter(commission => commission.status === 'Cancelado');
    const cancelledValue = cancelled.reduce((sum, commission) => sum + (Number(commission.value) || 0), 0);
    return {
      total,
      quotas,
      averageTicket: quotas > 0 ? total / quotas : 0,
      cancelledValue,
      cancelledCount: cancelled.length,
    };
  }, [monthCommissions]);

  // Inativos continuam produzindo: o vínculo da comissão usa todos os membros cadastrados.
  const productionByMember = useMemo(() => {
    const map = new Map<string, { value: number; quotas: number }>();
    monthCommissions.forEach(commission => {
      const member = findMemberByConsultant(commission.consultant, teamMembers);
      if (!member) return;
      const current = map.get(member.id) || { value: 0, quotas: 0 };
      current.value += Number(commission.value) || 0;
      current.quotas += 1;
      map.set(member.id, current);
    });
    return map;
  }, [monthCommissions, teamMembers]);

  const unlinkedProduction = useMemo(() => {
    const items = monthCommissions.filter(commission => !findMemberByConsultant(commission.consultant, teamMembers));
    return {
      quotas: items.length,
      value: items.reduce((sum, commission) => sum + (Number(commission.value) || 0), 0),
    };
  }, [monthCommissions, teamMembers]);

  const getTeamProduction = (team: TeamStructure) => {
    const ids = Array.from(new Set([...team.memberIds, team.leaderId].filter(Boolean))) as string[];
    return ids.reduce(
      (acc, id) => {
        const current = productionByMember.get(id);
        return {
          value: acc.value + (current?.value || 0),
          quotas: acc.quotas + (current?.quotas || 0),
        };
      },
      { value: 0, quotas: 0 },
    );
  };

  const sartAdmin =
    teamMembers.find(member => member.authUserId === JOAO_GESTOR_AUTH_ID)
    || teamMembers.find(member => getLevel(member) === 'GESTOR')
    || teamMembers[0]
    || null;

  const teamCards = [...teamStructures]
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    .map((team, index) => {
      const teamMembersList = teamMembers.filter(member =>
        team.memberIds.includes(member.id) || team.leaderId === member.id,
      );
      return {
        team,
        index,
        members: teamMembersList,
        leader: teamMembersList.find(member => member.id === team.leaderId) || null,
        counts: getRoleCounts(teamMembersList),
        production: getTeamProduction(team),
      };
    });

  const assignedIds = new Set(
    teamCards.flatMap(card => [card.team.leaderId, ...card.team.memberIds].filter(Boolean)) as string[],
  );
  const unassignedMembers = teamMembers.filter(member => !assignedIds.has(member.id));
  const unassignedProduction = unassignedMembers.reduce(
    (acc, member) => {
      const current = productionByMember.get(member.id);
      return {
        value: acc.value + (current?.value || 0),
        quotas: acc.quotas + (current?.quotas || 0),
      };
    },
    { value: 0, quotas: 0 },
  );
  const structuredProduction = teamCards.reduce(
    (acc, card) => ({ value: acc.value + card.production.value, quotas: acc.quotas + card.production.quotas }),
    { value: 0, quotas: 0 },
  );

  const productionSegments = [
    ...teamCards.map(card => ({
      label: card.team.name,
      value: card.production.value,
      color: TEAM_SEGMENT_COLORS[card.index % TEAM_SEGMENT_COLORS.length],
    })),
    ...(unassignedProduction.value > 0
      ? [{ label: 'Sem equipe', value: unassignedProduction.value, color: 'bg-slate-400' }]
      : []),
    ...(unlinkedProduction.value > 0
      ? [{ label: 'Sem vínculo', value: unlinkedProduction.value, color: 'bg-rose-300' }]
      : []),
  ].filter(segment => segment.value > 0);

  const getSegmentPercent = (value: number) =>
    productionTotals.total > 0 ? Math.round((value / productionTotals.total) * 100) : 0;

  const candidateTeamOptions = useMemo(
    () => getCandidateTeamOptions(teamStructures),
    [teamStructures],
  );

  const candidateHistory = useMemo(
    () => [...candidates].sort((a, b) => {
      const dateA = new Date(a.createdAt || a.lastUpdatedAt || '').getTime() || 0;
      const dateB = new Date(b.createdAt || b.lastUpdatedAt || '').getTime() || 0;
      return dateB - dateA;
    }),
    [candidates],
  );

  const candidateTeamCounts = useMemo(() => {
    const counts = new Map<string, number>();
    let unassigned = 0;
    candidateHistory.forEach(candidate => {
      const teamName = getCandidateEnteredTeamName(candidate);
      if (!teamName) {
        unassigned += 1;
        return;
      }
      const key = normalizeTeamKey(teamName);
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return { counts, unassigned };
  }, [candidateHistory]);

  const filteredCandidates = useMemo(() => {
    const term = candidateSearchTerm.trim().toLowerCase();
    return candidateHistory.filter(candidate => {
      const teamName = getCandidateEnteredTeamName(candidate);
      if (candidateTeamFilter === 'UNASSIGNED' && teamName) return false;
      if (
        candidateTeamFilter !== 'ALL' &&
        candidateTeamFilter !== 'UNASSIGNED' &&
        normalizeTeamKey(teamName) !== normalizeTeamKey(candidateTeamFilter)
      ) return false;
      if (!term) return true;
      return [
        candidate.name,
        candidate.phone,
        candidate.email,
        candidate.origin,
        candidate.interviewer,
        getHiringStageLabel(getCandidateStageKey(candidate)),
        candidate.status,
        teamName,
      ].some(value => (value || '').toLowerCase().includes(term));
    });
  }, [candidateHistory, candidateSearchTerm, candidateTeamFilter]);

  const candidateStats = useMemo(() => ({
    total: candidateHistory.length,
    unassigned: candidateTeamCounts.unassigned,
  }), [candidateHistory, candidateTeamCounts]);

  // Quantos candidatos de cada equipe estão em prévia e quantos estão autorizados.
  const candidateTeamStageCounts = useMemo(() => {
    const byTeam = new Map<string, { previas: number; authorized: number }>();
    const unassigned = { previas: 0, authorized: 0 };

    candidateHistory.forEach(candidate => {
      const isAuthorized = candidate.status === 'Autorizado' || !!candidate.authorizedDate;
      const stageKey = getCandidateStageKey(candidate) as string;
      const isPrevia = !isAuthorized && (
        stageKey === 'candidato-em-previa' ||
        stageKey === 'previa-cadastrada' ||
        stageKey === 'previa-retificada' ||
        stageKey === 'termo-nao-assinado' ||
        stageKey === 'termo-assinado' ||
        stageKey === 'acesso-ava'
      );
      if (!isAuthorized && !isPrevia) return;

      const teamName = getCandidateEnteredTeamName(candidate);
      if (!teamName) {
        if (isAuthorized) unassigned.authorized += 1;
        else unassigned.previas += 1;
        return;
      }

      const key = normalizeTeamKey(teamName);
      const bucket = byTeam.get(key) || { previas: 0, authorized: 0 };
      if (isAuthorized) bucket.authorized += 1;
      else bucket.previas += 1;
      byTeam.set(key, bucket);
    });

    return { byTeam, unassigned };
  }, [candidateHistory]);

  const selectedTeamOption = selectedTeamCard && selectedTeamCard !== 'UNASSIGNED'
    ? candidateTeamOptions.find(option => normalizeTeamKey(option.name) === normalizeTeamKey(selectedTeamCard))
    : null;

  const selectedTeamStructure = selectedTeamOption
    ? teamStructures.find(team => normalizeTeamKey(team.name) === normalizeTeamKey(selectedTeamOption.name)) || null
    : null;

  const selectedTeamMembers = useMemo(
    () => {
      if (!selectedTeamStructure) return [];
      return teamMembers
        .filter(member => selectedTeamStructure.memberIds.includes(member.id) || selectedTeamStructure.leaderId === member.id)
        .sort((a, b) => {
          if (a.id === selectedTeamStructure.leaderId) return -1;
          if (b.id === selectedTeamStructure.leaderId) return 1;
          return a.name.localeCompare(b.name, 'pt-BR');
        });
    },
    [selectedTeamStructure, teamMembers],
  );

  const selectedTeamCandidates = useMemo(() => {
    if (!selectedTeamCard) return [];
    if (selectedTeamCard === 'UNASSIGNED') {
      return candidateHistory.filter(candidate => !getCandidateEnteredTeamName(candidate));
    }
    return candidateHistory.filter(
      candidate => normalizeTeamKey(getCandidateEnteredTeamName(candidate)) === normalizeTeamKey(selectedTeamCard),
    );
  }, [selectedTeamCard, candidateHistory]);

  const handleTeamCardClick = (teamKey: string) => {
    if (selectedTeamCard === teamKey) {
      setSelectedTeamCard(null);
      setCandidateTeamFilter('ALL');
      return;
    }
    setSelectedTeamCard(teamKey);
    setCandidateTeamFilter(teamKey);
  };

  const handleCandidateTeamFilterChange = (value: string) => {
    setCandidateTeamFilter(value);
    setSelectedTeamCard(value === 'ALL' ? null : value);
  };

  const suggestedTeams = ['Equipe Kaio', 'Equipe Israel', 'Equipe João'];

  const handleSaveMember = async (id: string, updates: Partial<TeamMember>) => {
    try {
      await updateTeamMember(id, updates);
      toast.success('Informações do membro salvas!');
      setEditingId(null);
    } catch {
      toast.error('Erro ao salvar as informações.');
    }
  };

  const handleSaveTeam = (team: TeamStructure) => {
    saveTeamStructure(team);
    toast.success('Equipe salva!');
    setTeamDialogOpen(false);
    setEditingTeam(null);
    setNewTeamName('');
  };

  const handleDeleteTeam = (team: TeamStructure) => {
    if (!window.confirm(`Excluir a equipe "${team.name}"?`)) return;
    deleteTeamStructure(team.id);
    toast.success('Equipe excluída!');
  };

  const handleCandidateTeamChange = async (candidate: Candidate, teamName: string) => {
    setSavingCandidateTeamId(candidate.id);
    try {
      await updateCandidate(candidate.id, buildEnteredTeamUpdate(teamName, teamStructures));
      toast.success(
        teamName.trim()
          ? `${candidate.name} entrou na ${teamName.trim()}!`
          : `Equipe de ${candidate.name} removida.`,
      );
    } catch {
      toast.error('Erro ao salvar a equipe do candidato.');
    } finally {
      setSavingCandidateTeamId(null);
    }
  };

  const openTeamDialog = (team: TeamStructure | null, suggestedName = '') => {
    setEditingTeam(team);
    setNewTeamName(team ? '' : suggestedName);
    setTeamDialogOpen(true);
  };

  const renderMember = (member: TeamMember, depth: number, visited: Set<string>): React.ReactNode => {
    if (visited.has(member.id)) return null;
    if (visibleIds && !visibleIds.has(member.id)) return null;

    const nextVisited = new Set(visited).add(member.id);
    const level = getLevel(member);
    const parentName = members.find(option => option.id === member.parentId)?.name;
    const children = childrenByParent.get(member.id) || [];

    return (
      <React.Fragment key={member.id}>
        <div style={{ marginLeft: depth * 28 }}>
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition hover:shadow-md dark:border-slate-700 dark:bg-slate-800">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-700 dark:bg-brand-900/30 dark:text-brand-300">
                  {member.name.split(' ').slice(0, 2).map(part => part[0]).join('').toUpperCase()}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white">{member.name}</h3>
                    <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[11px] font-bold text-brand-700 dark:bg-brand-900/30 dark:text-brand-300">
                      {LEVEL_LABELS[level]}
                    </span>
                    {member.isActive === false && (
                      <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-700 dark:bg-red-900/30 dark:text-red-300">
                        Inativo
                      </span>
                    )}
                    {parentName && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                        <Network className="h-3 w-3" /> Abaixo de {parentName}
                      </span>
                    )}
                  </div>
                  <div className="mt-2 grid grid-cols-1 gap-x-6 gap-y-1 text-sm text-gray-600 dark:text-gray-300 sm:grid-cols-2">
                    <span className="inline-flex items-center gap-2"><Phone className="h-4 w-4 text-gray-400" />{member.phone || 'Telefone não informado'}</span>
                    <span className="inline-flex items-center gap-2"><Mail className="h-4 w-4 text-gray-400" />{member.email || 'E-mail não informado'}</span>
                    <span className="inline-flex items-center gap-2"><MapPin className="h-4 w-4 text-gray-400" />{member.address || 'Endereço não informado'}</span>
                    <span className="inline-flex items-center gap-2"><Cake className="h-4 w-4 text-gray-400" />{formatBirthDate(member.dateOfBirth)}</span>
                    <span className="inline-flex items-center gap-2"><UserRound className="h-4 w-4 text-gray-400" />CPF: {member.cpf ? formatCpf(member.cpf) : 'Não informado'}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      member.notifyBirthday !== false
                        ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'
                        : 'bg-gray-100 text-gray-500 dark:bg-slate-700 dark:text-gray-400'
                    }`}>
                      {member.notifyBirthday !== false ? <Bell className="h-3 w-3" /> : <BellOff className="h-3 w-3" />}
                      {member.notifyBirthday !== false ? 'Notificar aniversário' : 'Sem aviso de aniversário'}
                    </span>
                    {member.roles.length > 0 && (
                      <span className="text-[11px] text-gray-400">Perfis: {member.roles.join(', ')}</span>
                    )}
                  </div>
                </div>
              </div>

              {canEdit && (
                <Button variant="outline" size="sm" onClick={() => setEditingId(member.id)}>
                  <Pencil className="mr-2 h-4 w-4" />
                  Editar
                </Button>
              )}
            </div>
          </div>
        </div>

        {children.map(child => renderMember(child, depth + 1, nextVisited))}
      </React.Fragment>
    );
  };

  if (isDataLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-brand-500" />
      </div>
    );
  }

  const tabs: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'info', label: 'Informações', icon: Users },
    { id: 'production', label: 'Produção', icon: BarChart3 },
    { id: 'structure', label: 'Estrutura', icon: Network },
    { id: 'candidates', label: 'Histórico de Candidatos', icon: History },
    { id: 'admin', label: 'Administração', icon: Shield },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 pb-20 sm:p-8">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900 dark:text-white">
          <Users className="h-7 w-7 text-brand-500" />
          Central das Informações da Equipe
        </h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Dados de contato, produção e estrutura de todos os membros da equipe.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-gray-200 dark:border-slate-700">
        {(canEdit ? tabs : tabs.filter(tab => tab.id !== 'admin')).map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition ${
                isActive
                  ? 'border-brand-500 text-brand-600 dark:text-brand-300'
                  : 'border-transparent text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200'
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'info' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-8">
            {[
              { label: 'Membros ativos', value: statistics.total, icon: Users },
              { label: 'Gestores', value: statistics.gestores, icon: UserRound },
              { label: 'Supervisores', value: statistics.supervisores, icon: Network },
              { label: 'Secretaria', value: statistics.secretarias, icon: UserRound },
              { label: 'Indicadores', value: statistics.indicadores, icon: Network },
              { label: 'Autorizados', value: statistics.autorizados, icon: Check },
              { label: 'Prévias', value: statistics.previas, icon: Target },
              { label: 'Aniversários no mês', value: statistics.aniversariosNoMes, icon: Cake },
            ].map(card => (
              <div key={card.label} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                <div className="flex items-center gap-2 text-xs font-medium uppercase text-gray-500 dark:text-gray-400">
                  <card.icon className="h-4 w-4 text-brand-500" />
                  {card.label}
                </div>
                <p className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">{card.value}</p>
              </div>
            ))}
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <Input
              value={searchTerm}
              onChange={event => setSearchTerm(event.target.value)}
              placeholder="Buscar por nome, telefone, e-mail, endereço ou cargo/nível..."
              className="pl-9"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={event => setShowInactive(event.target.checked)}
              className="h-4 w-4 rounded border-gray-300"
            />
            Mostrar membros inativos
          </label>

          <div className="space-y-4">
            {roots.length === 0 ? (
              <div className="rounded-xl border border-dashed border-gray-300 bg-white px-6 py-12 text-center text-sm text-gray-500 dark:border-slate-700 dark:bg-slate-800">
                Nenhum membro ativo encontrado.
              </div>
            ) : (
              roots.map(root => renderMember(root, 0, new Set<string>()))
            )}
          </div>
        </div>
      )}

      {activeTab === 'production' && (
        <div className="space-y-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">Produção da equipe</h2>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Dados das comissões importadas, com o mesmo critério do histórico de comissões
                {productionTotals.cancelledCount > 0 && (
                  <> — inclui {formatCurrency(productionTotals.cancelledValue)} em {formatInteger(productionTotals.cancelledCount)} comiss{productionTotals.cancelledCount === 1 ? 'ão' : 'ões'} cancelada{productionTotals.cancelledCount === 1 ? '' : 's'}</>
                )}
                .
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Label htmlFor="production-month">Mês</Label>
              <Input
                id="production-month"
                type="month"
                value={selectedMonth}
                onChange={event => setSelectedMonth(event.target.value)}
                disabled={hasCommissionRange}
                className="w-40"
              />
              <span className="text-xs text-gray-400">ou período</span>
              <Label htmlFor="production-from">De</Label>
              <Input
                id="production-from"
                type="date"
                value={commissionFrom}
                onChange={event => setCommissionFrom(event.target.value)}
                className="w-40"
              />
              <Label htmlFor="production-to">Até</Label>
              <Input
                id="production-to"
                type="date"
                value={commissionTo}
                onChange={event => setCommissionTo(event.target.value)}
                className="w-40"
              />
              {hasCommissionRange && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => { setCommissionFrom(''); setCommissionTo(''); }}
                >
                  Limpar
                </Button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: hasCommissionRange ? 'Produção no período' : `Produção em ${formatMonthLabel(selectedMonth)}`,
                value: formatCurrency(productionTotals.total),
                icon: CircleDollarSign,
              },
              { label: 'Cotas vendidas', value: formatInteger(productionTotals.quotas), icon: Target },
              { label: 'Ticket médio por cota', value: formatCurrency(productionTotals.averageTicket), icon: TrendingUp },
              {
                label: 'Sem vínculo com membro',
                value: `${formatInteger(unlinkedProduction.quotas)} cotas`,
                icon: Users,
              },
            ].map(card => (
              <div key={card.label} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                <div className="flex items-center gap-2 text-xs font-medium uppercase text-gray-500 dark:text-gray-400">
                  <card.icon className="h-4 w-4 text-brand-500" />
                  {card.label}
                </div>
                <p className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">{card.value}</p>
              </div>
            ))}
          </div>

          <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <div className="border-b border-gray-200 px-5 py-4 dark:border-slate-700">
              <h3 className="font-bold text-gray-900 dark:text-white">Produção por membro</h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                O vínculo é feito pelo nome do consultor na comissão.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 text-xs uppercase text-gray-500 dark:bg-slate-900 dark:text-gray-400">
                  <tr>
                    <th className="px-5 py-3">Membro</th>
                    <th className="px-5 py-3">Cargo / Nível</th>
                    <th className="px-5 py-3 text-right">Cotas</th>
                    <th className="px-5 py-3 text-right">Produção</th>
                    <th className="px-5 py-3 text-right">Ticket médio</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-slate-700">
                  {teamMembers
                    .map(member => ({ member, production: productionByMember.get(member.id) }))
                    .filter(row => row.production && row.production.quotas > 0)
                    .sort((a, b) => (b.production?.value || 0) - (a.production?.value || 0))
                    .map(({ member, production }) => (
                      <tr key={member.id} className="text-gray-700 dark:text-gray-200">
                        <td className="px-5 py-3 font-medium">
                          {member.name}
                          {member.isActive === false && (
                            <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700 dark:bg-red-900/30 dark:text-red-300">
                              Inativo
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3">{LEVEL_LABELS[getLevel(member)]}</td>
                        <td className="px-5 py-3 text-right">{formatInteger(production?.quotas || 0)}</td>
                        <td className="px-5 py-3 text-right font-semibold">{formatCurrency(production?.value || 0)}</td>
                        <td className="px-5 py-3 text-right">
                          {formatCurrency((production?.value || 0) / Math.max(production?.quotas || 1, 1))}
                        </td>
                      </tr>
                    ))}
                  {unlinkedProduction.quotas > 0 && (
                    <tr className="text-amber-700 dark:text-amber-300">
                      <td className="px-5 py-3 font-medium">Comissões sem membro vinculado</td>
                      <td className="px-5 py-3">—</td>
                      <td className="px-5 py-3 text-right">{formatInteger(unlinkedProduction.quotas)}</td>
                      <td className="px-5 py-3 text-right font-semibold">{formatCurrency(unlinkedProduction.value)}</td>
                      <td className="px-5 py-3 text-right">—</td>
                    </tr>
                  )}
                  {productionTotals.quotas === 0 && (
                    <tr>
                      <td colSpan={5} className="px-5 py-10 text-center text-gray-500 dark:text-gray-400">
                        Nenhuma comissão encontrada {hasCommissionRange ? 'no período selecionado' : `para ${formatMonthLabel(selectedMonth)}`}.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'candidates' && (
        <div className="space-y-6">
          <div>
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">Histórico de candidatos</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Acompanhe a trajetória de cada candidato e indique em qual equipe ele entrou:
              Equipe João, Equipe Kaio ou Equipe Israel.
              {canEdit ? '' : ' Apenas gestores podem alterar a equipe.'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            <button
              type="button"
              onClick={() => { setSelectedTeamCard(null); setCandidateTeamFilter('ALL'); }}
              title="Mostrar todos os candidatos"
              className="rounded-xl border border-gray-200 bg-white p-4 text-left shadow-sm transition hover:shadow-md focus:outline-none focus:ring-2 focus:ring-brand-500 dark:border-slate-700 dark:bg-slate-800"
            >
              <p className="text-xs font-medium uppercase text-gray-500 dark:text-gray-400">Total de candidatos</p>
              <p className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">{candidateStats.total}</p>
            </button>
            <button
              type="button"
              onClick={() => handleTeamCardClick('UNASSIGNED')}
              title="Clique para ver os candidatos sem equipe definida"
              aria-pressed={selectedTeamCard === 'UNASSIGNED'}
              className={`rounded-xl border p-4 text-left shadow-sm transition hover:shadow-md focus:outline-none focus:ring-2 focus:ring-brand-500 dark:bg-amber-900/10 ${
                selectedTeamCard === 'UNASSIGNED'
                  ? 'border-amber-400 ring-2 ring-amber-400 dark:border-amber-500 dark:ring-amber-500'
                  : 'border-amber-200 bg-amber-50 dark:border-amber-900/40'
              }`}
            >
              <p className="text-xs font-medium uppercase text-amber-600 dark:text-amber-300">Sem equipe definida</p>
              <p className="mt-2 text-2xl font-bold text-amber-700 dark:text-amber-200">{candidateStats.unassigned}</p>
              <p className="mt-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                Prévias: {candidateTeamStageCounts.unassigned.previas} · Autorizados: {candidateTeamStageCounts.unassigned.authorized}
              </p>
              <p className="mt-1 text-[11px] text-amber-600/80 dark:text-amber-300/80">Clique para ver os candidatos</p>
            </button>
            {candidateTeamOptions.map(option => {
              const isSelected = selectedTeamCard !== null && normalizeTeamKey(selectedTeamCard) === normalizeTeamKey(option.name);
              const stageCounts = candidateTeamStageCounts.byTeam.get(normalizeTeamKey(option.name)) || { previas: 0, authorized: 0 };
              return (
                <button
                  key={option.name}
                  type="button"
                  onClick={() => handleTeamCardClick(option.name)}
                  title={`Clique para ver os membros da ${option.name}`}
                  aria-pressed={isSelected}
                  className={`rounded-xl border bg-white p-4 text-left shadow-sm transition hover:shadow-md focus:outline-none focus:ring-2 focus:ring-brand-500 dark:bg-slate-800 ${
                    isSelected
                      ? 'border-brand-500 ring-2 ring-brand-500 dark:border-brand-400 dark:ring-brand-400'
                      : 'border-gray-200 dark:border-slate-700'
                  }`}
                >
                  <p className="flex items-center gap-1.5 text-xs font-medium uppercase text-gray-500 dark:text-gray-400">
                    <span className={`h-2.5 w-2.5 rounded-full ${getEnteredTeamDotClass(option.name)}`} />
                    {option.name}
                  </p>
                  <p className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">
                    {candidateTeamCounts.counts.get(normalizeTeamKey(option.name)) || 0}
                  </p>
                  <p className="mt-1 text-[11px] font-semibold text-gray-500 dark:text-gray-400">
                    Prévias: {stageCounts.previas} · Autorizados: {stageCounts.authorized}
                  </p>
                  <p className="mt-1 text-[11px] text-gray-400">Clique para ver os membros</p>
                </button>
              );
            })}
          </div>

          {selectedTeamCard && (
            <div className="rounded-xl border border-brand-200 bg-white p-5 shadow-sm dark:border-brand-900/40 dark:bg-slate-800">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="flex items-center gap-2 text-base font-bold text-gray-900 dark:text-white">
                    {selectedTeamCard !== 'UNASSIGNED' && (
                      <span className={`h-3 w-3 rounded-full ${getEnteredTeamDotClass(selectedTeamOption?.name || selectedTeamCard)}`} />
                    )}
                    {selectedTeamCard === 'UNASSIGNED'
                      ? 'Candidatos sem equipe definida'
                      : selectedTeamOption?.name || selectedTeamCard}
                  </h3>
                  <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">
                    {selectedTeamCandidates.length} candidato{selectedTeamCandidates.length === 1 ? '' : 's'} nesta equipe
                    {selectedTeamCard !== 'UNASSIGNED' && (
                      <> · {selectedTeamMembers.length} membro{selectedTeamMembers.length === 1 ? '' : 's'} da equipe</>
                    )}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => { setSelectedTeamCard(null); setCandidateTeamFilter('ALL'); }}
                  title="Fechar"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <div className={`mt-4 grid gap-6 ${selectedTeamCard === 'UNASSIGNED' ? '' : 'lg:grid-cols-2'}`}>
                {selectedTeamCard !== 'UNASSIGNED' && (
                  <div>
                    <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-gray-400">
                      Membros da equipe ({selectedTeamMembers.length})
                    </p>
                    {selectedTeamStructure ? (
                      selectedTeamMembers.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {selectedTeamMembers.map(member => {
                            const level = getLevel(member);
                            const isLeader = selectedTeamStructure.leaderId === member.id;
                            return (
                              <span
                                key={member.id}
                                className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[11px] font-semibold ${LEVEL_CHIP_CLASSES[level]}`}
                                title={`${member.name} — ${LEVEL_LABELS[level]}${member.isActive === false ? ' (Inativo)' : ''}`}
                              >
                                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white/60 text-[8px] font-black">
                                  {getInitials(member.name)}
                                </span>
                                {member.name}
                                {isLeader && <span className="text-[9px] font-bold">· Líder</span>}
                                {member.isActive === false && <span className="text-[9px] font-bold text-red-500">· Inativo</span>}
                              </span>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-sm text-gray-500 dark:text-gray-400">Nenhum membro vinculado a esta equipe ainda.</p>
                      )
                    ) : (
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        Nenhuma equipe com este nome foi criada na aba Estrutura. Crie-a lá para vincular
                        o líder e os membros desta equipe.
                      </p>
                    )}
                  </div>
                )}

                <div>
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-gray-400">
                    Candidatos que entraram ({selectedTeamCandidates.length})
                  </p>
                  {selectedTeamCandidates.length === 0 ? (
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      {selectedTeamCard === 'UNASSIGNED'
                        ? 'Todos os candidatos já têm uma equipe definida.'
                        : 'Nenhum candidato entrou nesta equipe ainda.'}
                    </p>
                  ) : (
                    <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
                      {selectedTeamCandidates.map(candidate => (
                        <li
                          key={candidate.id}
                          className="flex items-center justify-between gap-3 rounded-lg border border-gray-100 bg-gray-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-900/50"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-brand-100 text-[11px] font-bold text-brand-700 dark:bg-brand-900/30 dark:text-brand-300">
                              {getInitials(candidate.name)}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-gray-800 dark:text-gray-100">{candidate.name}</p>
                              <p className="text-xs text-gray-400">
                                {getHiringStageLabel(getCandidateStageKey(candidate))}
                                {' · '}Entrou em {formatCandidateDate(candidate.enteredTeamAt || candidate.createdAt)}
                              </p>
                            </div>
                          </div>
                          {canEdit && (
                            <Link
                              to={`/gestor/candidate/${candidate.id}`}
                              className="inline-flex flex-shrink-0 items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-300"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              Abrir ficha
                            </Link>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                value={candidateSearchTerm}
                onChange={event => setCandidateSearchTerm(event.target.value)}
                placeholder="Buscar por nome, telefone, e-mail, origem, entrevistador ou etapa..."
                className="pl-9"
              />
            </div>
            <select
              value={candidateTeamFilter}
              onChange={event => handleCandidateTeamFilterChange(event.target.value)}
              className="h-10 w-full rounded-md border border-gray-300 bg-white px-3 text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-white sm:w-64"
              aria-label="Filtrar por equipe"
            >
              <option value="ALL">Todas as equipes</option>
              <option value="UNASSIGNED">Sem equipe definida</option>
              {candidateTeamOptions.map(option => (
                <option key={option.name} value={option.name}>{option.name}</option>
              ))}
            </select>
          </div>

          {candidateHistory.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-300 bg-white px-6 py-12 text-center text-sm text-gray-500 dark:border-slate-700 dark:bg-slate-800">
              <History className="mx-auto h-10 w-10 text-gray-300 dark:text-slate-600" />
              <p className="mt-3 font-bold text-gray-700 dark:text-gray-200">Nenhum candidato cadastrado ainda.</p>
              <p className="mt-1">
                Quando um candidato for cadastrado na Contratação, ele aparecerá aqui e você poderá
                indicar em qual equipe ele entrou.
              </p>
            </div>
          ) : filteredCandidates.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-300 bg-white px-6 py-12 text-center text-sm text-gray-500 dark:border-slate-700 dark:bg-slate-800">
              <p className="font-bold text-gray-700 dark:text-gray-200">Nenhum candidato encontrado com os filtros aplicados.</p>
              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => { setCandidateSearchTerm(''); setCandidateTeamFilter('ALL'); setSelectedTeamCard(null); }}
              >
                Limpar filtros
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredCandidates.map(candidate => {
                const teamName = getCandidateEnteredTeamName(candidate);
                const teamOptionExists = candidateTeamOptions.some(
                  option => normalizeTeamKey(option.name) === normalizeTeamKey(teamName),
                );
                const isExpanded = expandedCandidateId === candidate.id;
                const isSavingTeam = savingCandidateTeamId === candidate.id;
                const timeline = buildCandidateTimeline(candidate);

                return (
                  <div
                    key={candidate.id}
                    className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800"
                  >
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      <div className="flex items-start gap-3">
                        <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-700 dark:bg-brand-900/30 dark:text-brand-300">
                          {getInitials(candidate.name)}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-lg font-bold text-gray-900 dark:text-white">{candidate.name}</h3>
                            <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[11px] font-bold text-brand-700 dark:bg-brand-900/30 dark:text-brand-300">
                              {getHiringStageLabel(getCandidateStageKey(candidate))}
                            </span>
                            {candidate.status && candidate.status !== 'Triagem' && (
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                                {candidate.status}
                              </span>
                            )}
                            {candidate.origin && (
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                                Origem: {candidate.origin}
                              </span>
                            )}
                          </div>
                          <div className="mt-2 grid grid-cols-1 gap-x-6 gap-y-1 text-sm text-gray-600 dark:text-gray-300 sm:grid-cols-2">
                            <span className="inline-flex items-center gap-2"><Phone className="h-4 w-4 text-gray-400" />{candidate.phone || 'Telefone não informado'}</span>
                            <span className="inline-flex items-center gap-2"><Mail className="h-4 w-4 text-gray-400" />{candidate.email || 'E-mail não informado'}</span>
                            <span>Cadastrado em {formatCandidateDate(candidate.createdAt)}</span>
                            <span>{candidate.interviewer ? `Entrevistador: ${candidate.interviewer}` : 'Entrevistador não informado'}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col gap-2 lg:items-end">
                        <div className="w-full lg:w-64">
                          <Label htmlFor={`candidate-team-${candidate.id}`}>Equipe que entrou</Label>
                          {canEdit ? (
                            <select
                              id={`candidate-team-${candidate.id}`}
                              value={teamName}
                              disabled={isSavingTeam}
                              onChange={event => handleCandidateTeamChange(candidate, event.target.value)}
                              className="mt-1 h-10 w-full rounded-md border border-gray-300 bg-white px-3 text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                            >
                              <option value="">Selecione a equipe</option>
                              {teamName && !teamOptionExists && (
                                <option value={teamName}>{teamName}</option>
                              )}
                              {candidateTeamOptions.map(option => (
                                <option key={option.name} value={option.name}>{option.name}</option>
                              ))}
                            </select>
                          ) : teamName ? (
                            <span className={`mt-1 inline-block rounded-full px-3 py-1 text-xs font-bold ${getEnteredTeamChipClass(teamName)}`}>
                              {teamName}
                            </span>
                          ) : (
                            <span className="mt-1 inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
                              Sem equipe definida
                            </span>
                          )}
                          {isSavingTeam ? (
                            <p className="mt-1 flex items-center gap-1 text-xs text-gray-500">
                              <Loader2 className="h-3 w-3 animate-spin" /> Salvando...
                            </p>
                          ) : candidate.enteredTeamAt && teamName ? (
                            <p className="mt-1 text-xs text-gray-400">Definida em {formatCandidateDate(candidate.enteredTeamAt)}</p>
                          ) : null}
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setExpandedCandidateId(isExpanded ? null : candidate.id)}
                          >
                            <History className="mr-1.5 h-4 w-4" />
                            {isExpanded ? 'Ocultar histórico' : 'Ver histórico'}
                            <ChevronDown className={`ml-1 h-4 w-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                          </Button>
                          {canEdit && (
                            <Link
                              to={`/gestor/candidate/${candidate.id}`}
                              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 text-sm font-medium text-gray-700 transition hover:bg-gray-50 dark:border-slate-600 dark:bg-slate-800 dark:text-gray-200 dark:hover:bg-slate-700"
                            >
                              <ExternalLink className="h-4 w-4" />
                              Abrir ficha
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="mt-5 border-t border-gray-100 pt-4 dark:border-slate-700">
                        <p className="mb-3 text-xs font-bold uppercase tracking-wider text-gray-400">
                          Linha do tempo do candidato
                        </p>
                        {timeline.length === 0 ? (
                          <p className="text-sm text-gray-500 dark:text-gray-400">Sem eventos registrados.</p>
                        ) : (
                          <ol className="space-y-3">
                            {timeline.map(event => (
                              <li key={event.key} className="flex items-start gap-3">
                                <span className={`mt-1.5 h-2.5 w-2.5 flex-shrink-0 rounded-full ${event.isNegative ? 'bg-red-400' : 'bg-brand-500'}`} />
                                <div className="flex flex-wrap items-baseline gap-x-3">
                                  <span className="text-sm font-medium text-gray-800 dark:text-gray-100">{event.label}</span>
                                  <span className="text-xs text-gray-400">{formatCandidateDateTime(event.date)}</span>
                                </div>
                              </li>
                            ))}
                          </ol>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'structure' && (
        <div className="space-y-6">
          <style>{ORG_CHART_STYLES}</style>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-black text-gray-900 dark:text-white">Estrutura da Equipe SART</h2>
              <p className="mt-1 max-w-3xl text-sm text-gray-500 dark:text-gray-400">
                Todas as equipes abaixo compõem a produção da Equipe SART, administrada por João. O cargo e o nível são o mesmo campo: Gestor, Supervisor, Autorizado, Prévia, Indicador ou Secretaria.
              </p>
            </div>
            {canEdit && (
              <div className="flex flex-wrap gap-2">
                {suggestedTeams.map(name => {
                  const exists = teamStructures.some(team => team.name.trim().toLowerCase() === name.toLowerCase());
                  return (
                    <Button
                      key={name}
                      variant="outline"
                      size="sm"
                      disabled={exists}
                      onClick={() => openTeamDialog(null, name)}
                      title={exists ? 'Essa equipe já existe' : `Criar ${name}`}
                    >
                      <Plus className="mr-1 h-3.5 w-3.5" />
                      {name}
                    </Button>
                  );
                })}
                <Button size="sm" onClick={() => openTeamDialog(null)}>
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  Nova equipe
                </Button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            {[
              { label: 'Equipes na SART', value: teamCards.length },
              { label: 'Membros vinculados', value: assignedIds.size },
              { label: 'Produção das equipes', value: formatCurrency(structuredProduction.value) },
              { label: 'Cotas das equipes', value: formatInteger(structuredProduction.quotas) },
              { label: 'Cobertura da produção', value: `${getSegmentPercent(structuredProduction.value + unassignedProduction.value)}%` },
            ].map(card => (
              <div key={card.label} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                <p className="text-xs font-medium uppercase text-gray-500 dark:text-gray-400">{card.label}</p>
                <p className="mt-2 text-xl font-black text-gray-900 dark:text-white">{card.value}</p>
              </div>
            ))}
          </div>

          {isDataLoading ? (
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-gray-200 bg-white py-16 text-gray-500 dark:border-slate-700 dark:bg-slate-800">
              <Loader2 className="h-5 w-5 animate-spin" />
              Carregando estrutura...
            </div>
          ) : (
            <div className="sart-org overflow-x-auto rounded-3xl border border-indigo-100 bg-gradient-to-b from-slate-50 to-white p-4 shadow-inner dark:border-slate-700 dark:from-slate-900 dark:to-slate-800 sm:p-8">
              <ul>
                <li>
                  <div className="relative mx-auto w-full max-w-3xl overflow-hidden rounded-3xl border border-brand-400/40 bg-gradient-to-br from-brand-700 via-brand-600 to-indigo-700 p-6 text-white shadow-2xl ring-4 ring-brand-100 dark:ring-brand-900/40">
                    <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
                    <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-4">
                        <div className="relative">
                          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 text-xl font-black ring-2 ring-white/30 backdrop-blur">
                            {sartAdmin ? getInitials(sartAdmin.name) : 'SART'}
                          </div>
                          <span className="absolute -bottom-2 -right-2 flex h-7 w-7 items-center justify-center rounded-full bg-amber-400 text-amber-950 shadow-lg">
                            <Crown className="h-4 w-4" />
                          </span>
                        </div>
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-brand-100">Matriz · Administração</p>
                          <h3 className="text-2xl font-black tracking-tight sm:text-3xl">Equipe SART</h3>
                          <p className="text-sm text-brand-50">
                            {sartAdmin?.name || 'João'} administra toda a produção
                          </p>
                        </div>
                      </div>
                      <div className="rounded-2xl border border-white/20 bg-white/10 px-5 py-3 backdrop-blur sm:text-right">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-brand-100">
                          Produção SART · {hasCommissionRange ? 'período selecionado' : formatMonthLabel(selectedMonth)}
                        </p>
                        <p className="mt-1 text-3xl font-black">{formatCurrency(productionTotals.total)}</p>
                        <p className="text-xs text-brand-100">
                          {formatInteger(productionTotals.quotas)} cotas · ticket médio {formatCurrency(productionTotals.averageTicket)}
                        </p>
                      </div>
                    </div>

                    <div className="relative mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {[
                        { label: 'Equipes', value: teamCards.length, icon: Network },
                        { label: 'Membros', value: members.length, icon: Users },
                        { label: 'Supervisores', value: statistics.supervisores, icon: Shield },
                        { label: 'Indicadores', value: statistics.indicadores, icon: Target },
                      ].map(card => {
                        const Icon = card.icon;
                        return (
                          <div key={card.label} className="rounded-xl border border-white/15 bg-white/10 px-3 py-2.5 backdrop-blur">
                            <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-brand-100">
                              <Icon className="h-3.5 w-3.5" /> {card.label}
                            </p>
                            <p className="mt-1 text-xl font-black">{card.value}</p>
                          </div>
                        );
                      })}
                    </div>

                    <div className="relative mt-5 rounded-2xl bg-black/15 p-4">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-brand-50">
                        <span>Participação das equipes na produção SART</span>
                        <span>
                          {formatCurrency(structuredProduction.value + unassignedProduction.value)} de {formatCurrency(productionTotals.total)}
                        </span>
                      </div>
                      {productionSegments.length > 0 ? (
                        <>
                          <div className="flex h-3.5 overflow-hidden rounded-full bg-white/20">
                            {productionSegments.map(segment => (
                              <div
                                key={segment.label}
                                className={`h-full ${segment.color}`}
                                style={{ width: `${Math.max(getSegmentPercent(segment.value), 1)}%` }}
                                title={`${segment.label}: ${formatCurrency(segment.value)}`}
                              />
                            ))}
                          </div>
                          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
                            {productionSegments.map(segment => (
                              <span key={segment.label} className="inline-flex items-center gap-1.5 text-[11px] text-brand-50">
                                <span className={`h-2.5 w-2.5 rounded-full ${segment.color}`} />
                                {segment.label} · {formatCurrency(segment.value)} ({getSegmentPercent(segment.value)}%)
                              </span>
                            ))}
                          </div>
                        </>
                      ) : (
                        <p className="text-xs text-brand-100">Nenhuma comissão encontrada {hasCommissionRange ? 'no período selecionado' : `para ${formatMonthLabel(selectedMonth)}`}.</p>
                      )}
                    </div>
                  </div>

                  <ul>
                    {teamCards.map(card => {
                      const leaderLevel = card.leader ? getLevel(card.leader) : null;
                      const accent = TEAM_ACCENTS[card.index % TEAM_ACCENTS.length];
                      return (
                        <li key={card.team.id}>
                          <div className="relative flex h-full w-[340px] max-w-full flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white p-5 text-left shadow-lg transition hover:-translate-y-1 hover:shadow-2xl dark:border-slate-700 dark:bg-slate-800">
                            <div className={`absolute inset-x-0 top-0 h-1.5 ${accent}`} />
                            <div className="flex items-start justify-between gap-2 pt-1">
                              <div className="min-w-0">
                                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gray-400">Equipe {card.index + 1}</p>
                                <h4 className="truncate text-lg font-black text-gray-900 dark:text-white">{card.team.name}</h4>
                              </div>
                              {canEdit && (
                                <div className="flex shrink-0 gap-1">
                                  <Button variant="ghost" size="icon" onClick={() => openTeamDialog(card.team)} title="Editar equipe">
                                    <Pencil className="h-4 w-4" />
                                  </Button>
                                  <Button variant="ghost" size="icon" onClick={() => handleDeleteTeam(card.team)} title="Excluir equipe">
                                    <Trash2 className="h-4 w-4 text-red-500" />
                                  </Button>
                                </div>
                              )}
                            </div>

                            <div className="mt-4 flex items-center gap-3 rounded-xl border border-brand-100 bg-brand-50/70 p-3 dark:border-brand-900/40 dark:bg-brand-900/10">
                              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-sm font-black text-white shadow">
                                {card.leader ? getInitials(card.leader.name) : '?'}
                              </div>
                              <div className="min-w-0">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-brand-600 dark:text-brand-300">Líder direto</p>
                                <p className="truncate font-bold text-gray-900 dark:text-white">{card.leader?.name || 'Não definido'}</p>
                                {leaderLevel && (
                                  <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${LEVEL_CHIP_CLASSES[leaderLevel]}`}>
                                    {LEVEL_LABELS[leaderLevel]}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="mt-4 grid grid-cols-2 gap-2">
                              <div className="rounded-xl bg-green-50 p-3 dark:bg-green-900/20">
                                <p className="text-[10px] font-bold uppercase text-green-600 dark:text-green-300">Produção</p>
                                <p className="text-sm font-black text-green-700 dark:text-green-200">{formatCurrency(card.production.value)}</p>
                              </div>
                              <div className="rounded-xl bg-emerald-50 p-3 dark:bg-emerald-900/20">
                                <p className="text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-300">Cotas</p>
                                <p className="text-base font-black text-emerald-700 dark:text-emerald-200">{formatInteger(card.production.quotas)}</p>
                              </div>
                              <div className="rounded-xl bg-blue-50 p-3 dark:bg-blue-900/20">
                                <p className="text-[10px] font-bold uppercase text-blue-600 dark:text-blue-300">Autorizados</p>
                                <p className="text-base font-black text-blue-700 dark:text-blue-200">{card.counts.autorizados}</p>
                              </div>
                              <div className="rounded-xl bg-amber-50 p-3 dark:bg-amber-900/20">
                                <p className="text-[10px] font-bold uppercase text-amber-600 dark:text-amber-300">Prévias</p>
                                <p className="text-base font-black text-amber-700 dark:text-amber-200">{card.counts.previas}</p>
                              </div>
                            </div>

                            <div className="mt-4 min-h-[64px] flex-1">
                              <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                                Integrantes ({card.members.length}) · {card.counts.supervisores} supervisores · {card.members.filter(member => getLevel(member) === 'INDICADOR').length} indicadores
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                {card.members.map(member => {
                                  const level = getLevel(member);
                                  return (
                                    <span
                                      key={member.id}
                                      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[11px] font-semibold ${LEVEL_CHIP_CLASSES[level]}`}
                                      title={`${member.name} — ${LEVEL_LABELS[level]}${member.isActive === false ? ' (Inativo)' : ''}`}
                                    >
                                      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white/60 text-[8px] font-black">
                                        {getInitials(member.name)}
                                      </span>
                                      {member.name}
                                      {member.isActive === false && <span className="text-[9px] font-bold text-red-500">· Inativo</span>}
                                    </span>
                                  );
                                })}
                                {card.members.length === 0 && (
                                  <span className="text-xs text-gray-500 dark:text-gray-400">Nenhum membro vinculado.</span>
                                )}
                              </div>
                            </div>

                            <div className="mt-4 border-t border-gray-100 pt-3 dark:border-slate-700">
                              <div className="mb-1.5 flex items-center justify-between text-[11px] text-gray-500 dark:text-gray-400">
                                <span>Participação na SART</span>
                                <span className="font-bold">{getSegmentPercent(card.production.value)}%</span>
                              </div>
                              <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-slate-700">
                                <div
                                  className={`h-full rounded-full ${accent}`}
                                  style={{ width: `${getSegmentPercent(card.production.value)}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        </li>
                      );
                    })}

                    {unassignedMembers.length > 0 && (
                      <li>
                        <div className="relative flex h-full w-[340px] max-w-full flex-col overflow-hidden rounded-2xl border border-dashed border-slate-300 bg-white p-5 text-left shadow-sm dark:border-slate-600 dark:bg-slate-800">
                          <div className="absolute inset-x-0 top-0 h-1.5 bg-slate-400" />
                          <div className="flex items-center gap-3 pt-1">
                            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-200">
                              <Users className="h-5 w-5" />
                            </div>
                            <div>
                              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gray-400">Sem vínculo</p>
                              <h4 className="text-lg font-black text-gray-900 dark:text-white">Membros sem equipe</h4>
                            </div>
                          </div>
                          <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
                            {unassignedMembers.length} membro(s) ainda não foram vinculados. A produção deles também faz parte da SART.
                          </p>
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {unassignedMembers.map(member => (
                              <span
                                key={member.id}
                                className={`rounded-full px-2 py-1 text-[11px] font-semibold ${LEVEL_CHIP_CLASSES[getLevel(member)]}`}
                              >
                                {member.name}
                                {member.isActive === false && <span className="ml-1 text-[9px] font-bold text-red-500">· Inativo</span>}
                              </span>
                            ))}
                          </div>
                          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-gray-100 pt-3 dark:border-slate-700">
                            <div>
                              <p className="text-[10px] font-bold uppercase text-gray-400">Produção</p>
                              <p className="text-sm font-black text-gray-700 dark:text-gray-200">{formatCurrency(unassignedProduction.value)}</p>
                            </div>
                            <div>
                              <p className="text-[10px] font-bold uppercase text-gray-400">Cotas</p>
                              <p className="text-base font-black text-gray-700 dark:text-gray-200">{formatInteger(unassignedProduction.quotas)}</p>
                            </div>
                          </div>
                        </div>
                      </li>
                    )}

                    {teamCards.length === 0 && unassignedMembers.length === 0 && (
                      <li>
                        <div className="w-[340px] max-w-full rounded-2xl border-2 border-dashed border-gray-300 bg-white px-6 py-10 text-center dark:border-slate-600 dark:bg-slate-800">
                          <Network className="mx-auto h-10 w-10 text-gray-300 dark:text-slate-600" />
                          <p className="mt-3 font-bold text-gray-700 dark:text-gray-200">Nenhuma equipe montada ainda.</p>
                          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                            Crie Equipe Kaio, Equipe Israel e Equipe João para desenhar a estrutura.
                          </p>
                          {canEdit && (
                            <Button className="mt-4" onClick={() => openTeamDialog(null)}>
                              <Plus className="mr-2 h-4 w-4" />
                              Criar primeira equipe
                            </Button>
                          )}
                        </div>
                      </li>
                    )}
                  </ul>
                </li>
              </ul>
            </div>
          )}
        </div>
      )}

      {activeTab === 'admin' && canEdit && <TeamConfig embedded />}

      {editingMember && (
        <MemberEditDialog
          key={`${editingMember.id}-${editingMember.name}-${editingMember.email}`}
          member={editingMember}
          members={members}
          onClose={() => setEditingId(null)}
          onSave={handleSaveMember}
        />
      )}

      {teamDialogOpen && (
        <TeamDialog
          key={editingTeam?.id || newTeamName || 'new-team'}
          initial={editingTeam}
          initialName={newTeamName}
          members={members}
          onClose={() => { setTeamDialogOpen(false); setEditingTeam(null); setNewTeamName(''); }}
          onSave={handleSaveTeam}
        />
      )}
    </div>
  );
};

export default TeamInfoCenter;
