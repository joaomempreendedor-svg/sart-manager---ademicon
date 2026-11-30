import React, { useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  Cake,
  Loader2,
  Mail,
  MapPin,
  Network,
  Pencil,
  Phone,
  Search,
  UserRound,
  Users,
} from 'lucide-react';
import toast from 'react-hot-toast';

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
import { useApp } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';
import { TeamMember } from '@/types';

type HierarchyLevel = 'GESTOR' | 'SUPERVISOR' | 'CONSULTOR';

const LEVEL_LABELS: Record<HierarchyLevel, string> = {
  GESTOR: 'Gestor',
  SUPERVISOR: 'Supervisor',
  CONSULTOR: 'Consultor',
};

const LEVEL_ORDER: HierarchyLevel[] = ['GESTOR', 'SUPERVISOR', 'CONSULTOR'];

const getLevel = (member: TeamMember): HierarchyLevel => {
  if (member.hierarchyLevel && LEVEL_ORDER.includes(member.hierarchyLevel)) return member.hierarchyLevel;
  const upperRoles = ['GESTOR', 'ADMIN'];
  return member.roles.some(role => upperRoles.includes(role.toUpperCase())) ? 'GESTOR' : 'CONSULTOR';
};

const formatPhone = (value: string) => {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 10) {
    return digits.replace(/^(\d{2})(\d)/, '($1) $2').replace(/(\d{4})(\d)/, '$1-$2');
  }
  return digits.replace(/^(\d{2})(\d)/, '($1) $2').replace(/(\d{5})(\d)/, '$1-$2');
};

const formatBirthDate = (value?: string) => {
  if (!value?.trim()) return 'Não informado';
  const [year, month, day] = value.split('-');
  if (!year || !month || !day) return value;
  return `${day}/${month}/${year}`;
};

type MemberEditDialogProps = {
  member: TeamMember;
  members: TeamMember[];
  onClose: () => void;
  onSave: (id: string, updates: Partial<TeamMember>) => Promise<void>;
};

const MemberEditDialog: React.FC<MemberEditDialogProps> = ({ member, members, onClose, onSave }) => {
  const [name, setName] = useState(member.name);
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
        phone,
        email: email.trim(),
        address: address.trim(),
        dateOfBirth,
        notifyBirthday,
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
            Atualize os dados de contato, o nível na hierarquia e a posição deste membro na equipe.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="team-info-name">Nome *</Label>
              <Input id="team-info-name" value={name} onChange={event => setName(event.target.value)} />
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
              <Label htmlFor="team-info-level">Nível do membro</Label>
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

export const TeamInfoCenter = () => {
  const { user } = useAuth();
  const { teamMembers, updateTeamMember, isDataLoading } = useApp();
  const [searchTerm, setSearchTerm] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const canEdit = user?.role === 'GESTOR' || user?.role === 'ADMIN';

  const members = useMemo(
    () => teamMembers.filter(member => member.isActive !== false),
    [teamMembers],
  );

  const editingMember = members.find(member => member.id === editingId) || null;
  const currentMonth = new Date().getMonth() + 1;

  const statistics = useMemo(() => ({
    total: members.length,
    gestores: members.filter(member => getLevel(member) === 'GESTOR').length,
    supervisores: members.filter(member => getLevel(member) === 'SUPERVISOR').length,
    aniversariosNoMes: members.filter(member => {
      const birth = member.dateOfBirth?.trim();
      return member.notifyBirthday !== false && birth && Number(birth.slice(5, 7)) === currentMonth;
    }).length,
  }), [members, currentMonth]);

  const { roots, childrenByParent } = useMemo(() => {
    const ids = new Set(members.map(member => member.id));
    const children = new Map<string, TeamMember[]>();
    const rootMembers: TeamMember[] = [];

    members.forEach(member => {
      const parentId = member.parentId && ids.has(member.parentId) && member.parentId !== member.id
        ? member.parentId
        : null;
      if (!parentId) {
        rootMembers.push(member);
        return;
      }
      children.set(parentId, [...(children.get(parentId) || []), member]);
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

  const handleSave = async (id: string, updates: Partial<TeamMember>) => {
    try {
      await updateTeamMember(id, updates);
      toast.success('Informações do membro salvas!');
      setEditingId(null);
    } catch {
      toast.error('Erro ao salvar as informações.');
    }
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

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 pb-20 sm:p-8">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900 dark:text-white">
          <Users className="h-7 w-7 text-brand-500" />
          Central de Informações da Equipe
        </h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Dados de contato, níveis e hierarquia de todos os membros da equipe.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: 'Membros ativos', value: statistics.total, icon: Users },
          { label: 'Gestores', value: statistics.gestores, icon: UserRound },
          { label: 'Supervisores', value: statistics.supervisores, icon: Network },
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
          placeholder="Buscar por nome, telefone, e-mail, endereço ou nível..."
          className="pl-9"
        />
      </div>

      <div className="space-y-4">
        {roots.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-300 bg-white px-6 py-12 text-center text-sm text-gray-500 dark:border-slate-700 dark:bg-slate-800">
            Nenhum membro ativo encontrado.
          </div>
        ) : (
          roots.map(root => renderMember(root, 0, new Set<string>()))
        )}
      </div>

      {editingMember && (
        <MemberEditDialog
          member={editingMember}
          members={members}
          onClose={() => setEditingId(null)}
          onSave={handleSave}
        />
      )}
    </div>
  );
};

export default TeamInfoCenter;
