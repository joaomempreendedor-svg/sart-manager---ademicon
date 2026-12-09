import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, Check, Copy, Crown, Edit, ExternalLink, GripVertical, PlusCircle, ShieldCheck, Target, Trash2, UserPlus, Users } from 'lucide-react';
import { DragDropContext, Droppable, Draggable, DropResult } from 'react-beautiful-dnd';
import toast from 'react-hot-toast';

import { DailyMetricConfigModal } from '@/components/gestor/DailyMetricConfigModal';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CurrencyInput } from '@/components/metrics/CurrencyInput';
import { useApp } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { DailyMetricConfig, MetricGoalModels, MetricGoalTier, ConsultantGoalTiers } from '@/types';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Link } from 'react-router-dom';

interface PublicMetricConsultant {
  id: string;
  user_id: string;
  name: string;
  is_active: boolean;
  order_index: number;
  indication_token?: string | null;
}

const GOAL_TIERS: { id: MetricGoalTier; label: string; badgeClass: string; cardClass: string }[] = [
  { id: 'ouro', label: 'Ouro', badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300', cardClass: 'border-amber-300 dark:border-amber-800' },
  { id: 'prata', label: 'Prata', badgeClass: 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200', cardClass: 'border-slate-300 dark:border-slate-600' },
  { id: 'bronze', label: 'Bronze', badgeClass: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300', cardClass: 'border-orange-300 dark:border-orange-800' },
];

const emptyGoalModels = (): MetricGoalModels => ({ ouro: {}, prata: {}, bronze: {} });

const normalizeGoalModels = (models?: MetricGoalModels | null): MetricGoalModels => ({
  ouro: models?.ouro || {},
  prata: models?.prata || {},
  bronze: models?.bronze || {},
});

/** Converte o texto digitado para o valor gravado (R$ vai para centavos). */
const goalAmountToStored = (metricType: DailyMetricConfig['type'], rawValue: string) => {
  const raw = String(rawValue || '').trim();
  if (!raw || !/\d/.test(raw)) return 0;
  if (metricType !== 'currency') return Math.round(Number(raw));
  // Aceita tanto o canônico do CurrencyInput ("10000.5") quanto texto digitado ("10.000,50").
  const numericValue = Number(raw.includes(',') ? raw.replace(/\./g, '').replace(',', '.') : raw);
  return Number.isFinite(numericValue) ? Math.round(numericValue * 100) : 0;
};

/**
 * Meta diária e semanal derivadas da mensal: diária = mensal ÷ 20 (dias úteis),
 * semanal = diária × 5.
 */
const deriveDailyWeeklyFromMonthly = (metric: DailyMetricConfig, monthlyValue: string) => {
  const monthlyStored = goalAmountToStored(metric.type, monthlyValue);
  if (monthlyStored <= 0) return { daily: '', weekly: '' };
  const dailyStored = Math.round(monthlyStored / 20);
  const weeklyStored = dailyStored * 5;
  const toDraft = (stored: number) => (metric.type === 'currency' ? String(stored / 100) : String(stored));
  return { daily: toDraft(dailyStored), weekly: toDraft(weeklyStored) };
};

const formatTarget = (config: DailyMetricConfig) => {
  if (config.type === 'currency') {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(config.target_value / 100);
  }
  return String(config.target_value);
};

const MetricsConfig = () => {
  const { user } = useAuth();
  const { dailyMetricsConfig, updateDailyMetricConfigOrder, deleteDailyMetricConfig, metricGoalModels, consultantGoalTiers, updateMetricGoalModels } = useApp();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingConfig, setEditingConfig] = useState<DailyMetricConfig | null>(null);
  const [consultants, setConsultants] = useState<PublicMetricConsultant[]>([]);
  const [consultantName, setConsultantName] = useState('');
  const [isAddingConsultant, setIsAddingConsultant] = useState(false);
  const [savingTokenId, setSavingTokenId] = useState<string | null>(null);
  const [tokenDrafts, setTokenDrafts] = useState<Record<string, string>>({});
  const [managerPassword, setManagerPassword] = useState('');
  const [isSavingManagerPassword, setIsSavingManagerPassword] = useState(false);
  const [targetDrafts, setTargetDrafts] = useState<Record<string, Record<string, { weekly: string; daily: string; monthly: string }>>>({});
  const [isSavingTargets, setIsSavingTargets] = useState(false);
  const [goalModelDrafts, setGoalModelDrafts] = useState<MetricGoalModels>(emptyGoalModels);
  const [goalTierDrafts, setGoalTierDrafts] = useState<ConsultantGoalTiers>({});
  const [isApplyingGoalModel, setIsApplyingGoalModel] = useState<MetricGoalTier | null>(null);

  useEffect(() => {
    const normalized = normalizeGoalModels(metricGoalModels);
    // Modelos salvos só com a mensal: completa diária/semanal pela divisão por 20.
    (Object.keys(normalized) as MetricGoalTier[]).forEach(tier => {
      Object.entries(normalized[tier]).forEach(([metricId, values]) => {
        if (!values.monthly) return;
        const metric = dailyMetricsConfig.find(item => item.id === metricId);
        if (!metric) return;
        const derived = deriveDailyWeeklyFromMonthly(metric, values.monthly);
        normalized[tier][metricId] = {
          daily: values.daily || derived.daily,
          weekly: values.weekly || derived.weekly,
          monthly: values.monthly,
        };
      });
    });
    setGoalModelDrafts(normalized);
    setGoalTierDrafts(consultantGoalTiers || {});
  }, [metricGoalModels, consultantGoalTiers, dailyMetricsConfig]);

  const publicUrl = useMemo(() => {
    if (!user) return '';
    return `${window.location.origin}${window.location.pathname}#/metricas/${user.id}`;
  }, [user]);

  const personalLink = (consultant: PublicMetricConsultant) =>
    `${publicUrl}?consultor=${consultant.id}&token=${consultant.indication_token || ''}`;

  useEffect(() => {
    if (!user) return;

    const loadConsultants = async () => {
      const { data, error } = await supabase
        .from('public_metric_consultants')
        .select('*')
        .eq('user_id', user.id)
        .order('order_index');

      if (error) {
        toast.error('Não foi possível carregar os consultores do link público.');
        return;
      }
      setConsultants(data || []);
    };

    loadConsultants();
  }, [user]);

  useEffect(() => {
    const drafts: Record<string, string> = {};
    consultants.forEach(consultant => { drafts[consultant.id] = consultant.indication_token || ''; });
    setTokenDrafts(drafts);
  }, [consultants]);

  useEffect(() => {
    if (!user) return;
    const loadManagerPassword = async () => {
      try {
        const { data } = await supabase
          .from('public_metric_manager_password')
          .select('password')
          .eq('user_id', user.id)
          .maybeSingle();
        setManagerPassword(data?.password || '');
      } catch {
        setManagerPassword('');
      }
    };
    loadManagerPassword();
  }, [user]);

  const handleSaveManagerPassword = async () => {
    if (!user) return;
    const pwd = managerPassword.trim();
    if (pwd.length < 3) {
      toast.error('Informe uma senha de gestor de pelo menos 3 caracteres.');
      return;
    }
    setIsSavingManagerPassword(true);
    const { error } = await supabase
      .from('public_metric_manager_password')
      .upsert({ user_id: user.id, password: pwd, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
    setIsSavingManagerPassword(false);
    if (error) {
      toast.error('Erro ao salvar a senha de gestor.');
      return;
    }
    toast.success('Senha de gestor salva. Use-a no link público para acessar todas as telas.');
  };

  const handleOnDragEnd = (result: DropResult) => {
    if (!result.destination) return;

    const items = Array.from(dailyMetricsConfig);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);
    updateDailyMetricConfigOrder(items);
    toast.success('Ordem das métricas atualizada.');
  };

  const handleAddNew = () => {
    setEditingConfig(null);
    setIsModalOpen(true);
  };

  const handleEdit = (config: DailyMetricConfig) => {
    setEditingConfig(config);
    setIsModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Tem certeza que deseja excluir esta métrica? Os lançamentos relacionados também serão excluídos.')) return;

    try {
      await deleteDailyMetricConfig(id);
      toast.success('Métrica excluída com sucesso.');
    } catch (error) {
      toast.error('Erro ao excluir a métrica.');
      console.error(error);
    }
  };

  const handleAddConsultant = async () => {
    const name = consultantName.trim();
    if (!user || !name) return;

    setIsAddingConsultant(true);
    const { data, error } = await supabase
      .from('public_metric_consultants')
      .insert({ user_id: user.id, name, order_index: consultants.length })
      .select()
      .single();
    setIsAddingConsultant(false);

    if (error) {
      toast.error(error.code === '23505' ? 'Esse consultor já está na lista.' : 'Erro ao adicionar consultor.');
      return;
    }

    setConsultants(prev => [...prev, data]);
    setConsultantName('');
    toast.success('Consultor adicionado ao link público.');
  };

  const handleRemoveConsultant = async (consultant: PublicMetricConsultant) => {
    if (!window.confirm(`Remover ${consultant.name}? Os lançamentos desse consultor também serão excluídos.`)) return;

    const { error } = await supabase.from('public_metric_consultants').delete().eq('id', consultant.id);
    if (error) {
      toast.error('Erro ao remover consultor.');
      return;
    }

    setConsultants(prev => prev.filter(item => item.id !== consultant.id));
    toast.success('Consultor removido.');
  };

  const handleCopyLink = async () => {
    await navigator.clipboard.writeText(publicUrl);
    toast.success('Link público copiado!');
  };

  useEffect(() => {
    if (!user) return;
    const loadTargets = async () => {
      const { data } = await supabase
        .from('public_metric_consultant_targets')
        .select('consultant_id, metric_config_id, target_value, daily_target_value, weekly_target_value')
        .eq('user_id', user.id);
      const map: Record<string, Record<string, { weekly: string; daily: string; monthly: string }>> = {};
      (data || []).forEach(row => {
        const metric = dailyMetricsConfig.find(item => item.id === row.metric_config_id);
        const toCanonical = (stored: number) => {
          const canonicalValue = metric?.type === 'currency' ? Number(stored) / 100 : Number(stored);
          return canonicalValue > 0 ? String(canonicalValue) : '';
        };
        map[row.metric_config_id] = map[row.metric_config_id] || {};
        map[row.metric_config_id][row.consultant_id] = {
          weekly: toCanonical(row.weekly_target_value),
          daily: toCanonical(row.daily_target_value),
          monthly: toCanonical(row.target_value),
        };
      });
      setTargetDrafts(map);
    };
    loadTargets();
  }, [user, dailyMetricsConfig]);

  const setTargetDraft = (metricId: string, consultantId: string, value: string) => {
    setTargetDrafts(prev => {
      const current = prev[metricId]?.[consultantId] || { weekly: '', daily: '', monthly: '' };
      return {
        ...prev,
        [metricId]: {
          ...(prev[metricId] || {}),
          [consultantId]: { ...current, weekly: value },
        },
      };
    });
  };

  const handleSaveTargets = async () => {
    if (!user) return;
    setIsSavingTargets(true);

    const rowsToSave: Record<string, unknown>[] = [];
    const idsToRemove: { metricId: string; consultantId: string }[] = [];

    dailyMetricsConfig.forEach(metric => {
      Object.entries(targetDrafts[metric.id] || {}).forEach(([consultantId, draft]) => {
        // Diária/mensal vêm do modelo aplicado (ou do que já estava salvo):
        // esta tela edita só a semanal, então as outras são preservadas.
        const monthly = goalAmountToStored(metric.type, draft.monthly || '');
        const weekly = goalAmountToStored(metric.type, draft.weekly);
        const daily = goalAmountToStored(metric.type, draft.daily || '');
        if (monthly === 0 && weekly === 0 && daily === 0) {
          idsToRemove.push({ metricId: metric.id, consultantId });
          return;
        }
        rowsToSave.push({
          user_id: user.id,
          consultant_id: consultantId,
          metric_config_id: metric.id,
          target_value: monthly,
          weekly_target_value: weekly,
          daily_target_value: daily,
          updated_at: new Date().toISOString(),
        });
      });
    });

    if (rowsToSave.length > 0) {
      const { error } = await supabase
        .from('public_metric_consultant_targets')
        .upsert(rowsToSave, { onConflict: 'consultant_id,metric_config_id' });
      if (error) {
        setIsSavingTargets(false);
        toast.error('Erro ao salvar as metas. Rode o SQL da tabela antes de usar.');
        return;
      }
    }

    for (const item of idsToRemove) {
      await supabase
        .from('public_metric_consultant_targets')
        .delete()
        .eq('metric_config_id', item.metricId)
        .eq('consultant_id', item.consultantId);
    }

    setIsSavingTargets(false);
    toast.success('Metas por consultor salvas.');
  };

  const setGoalModelDraft = (
    tier: MetricGoalTier,
    metricId: string,
    field: 'daily' | 'weekly' | 'monthly',
    value: string,
  ) => {
    setGoalModelDrafts(prev => {
      const current = {
        daily: prev[tier]?.[metricId]?.daily || '',
        weekly: prev[tier]?.[metricId]?.weekly || '',
        monthly: prev[tier]?.[metricId]?.monthly || '',
      };
      const nextValues = { ...current, [field]: value };
      if (field === 'monthly') {
        // Diária = mensal ÷ 20; semanal = diária × 5 (sempre recalculado ao editar a mensal).
        const metric = dailyMetricsConfig.find(item => item.id === metricId);
        if (metric) {
          const derived = deriveDailyWeeklyFromMonthly(metric, value);
          nextValues.daily = derived.daily;
          nextValues.weekly = derived.weekly;
        }
      }
      return {
        ...prev,
        [tier]: {
          ...(prev[tier] || {}),
          [metricId]: nextValues,
        },
      };
    });
  };

  const setConsultantTier = (consultantId: string, tier: string) => {
    setGoalTierDrafts(prev => {
      const next = { ...prev };
      if (tier === 'none') delete next[consultantId];
      else next[consultantId] = tier as MetricGoalTier;
      return next;
    });
  };

  const handleSaveGoalModels = () => {
    updateMetricGoalModels(goalModelDrafts, goalTierDrafts);
    toast.success('Modelos de meta Ouro/Prata/Bronze salvos.');
  };

  /** Grava os valores do modelo nas metas individuais dos consultores daquele modelo. */
  const handleApplyGoalModel = async (tier: MetricGoalTier) => {
    if (!user) return;
    const tierInfo = GOAL_TIERS.find(item => item.id === tier);
    const assigned = consultants.filter(consultant => goalTierDrafts[consultant.id] === tier);
    if (assigned.length === 0) {
      toast.error(`Nenhum consultor está no modelo ${tierInfo?.label || tier}. Atribua o modelo a cada consultor e salve antes de aplicar.`);
      return;
    }

    setIsApplyingGoalModel(tier);
    try {
      const rowsToSave: Record<string, unknown>[] = [];
      const idsToRemove: { metricId: string; consultantId: string }[] = [];

      dailyMetricsConfig.forEach(metric => {
        const model = goalModelDrafts[tier]?.[metric.id];
        const daily = goalAmountToStored(metric.type, model?.daily || '');
        const weekly = goalAmountToStored(metric.type, model?.weekly || '');
        const monthly = goalAmountToStored(metric.type, model?.monthly || '');
        assigned.forEach(consultant => {
          if (daily === 0 && weekly === 0 && monthly === 0) {
            idsToRemove.push({ metricId: metric.id, consultantId: consultant.id });
            return;
          }
          rowsToSave.push({
            user_id: user.id,
            consultant_id: consultant.id,
            metric_config_id: metric.id,
            target_value: monthly,
            weekly_target_value: weekly,
            daily_target_value: daily,
            updated_at: new Date().toISOString(),
          });
        });
      });

      if (rowsToSave.length > 0) {
        const { error } = await supabase
          .from('public_metric_consultant_targets')
          .upsert(rowsToSave, { onConflict: 'consultant_id,metric_config_id' });
        if (error) throw error;
      }

      for (const item of idsToRemove) {
        await supabase
          .from('public_metric_consultant_targets')
          .delete()
          .eq('metric_config_id', item.metricId)
          .eq('consultant_id', item.consultantId);
      }

      // Reflete o modelo na grade de metas individuais abaixo.
      setTargetDrafts(prev => {
        const next = { ...prev };
        dailyMetricsConfig.forEach(metric => {
          const model = goalModelDrafts[tier]?.[metric.id];
          next[metric.id] = { ...(next[metric.id] || {}) };
          assigned.forEach(consultant => {
            next[metric.id][consultant.id] = {
              weekly: model?.weekly || '',
              daily: model?.daily || '',
              monthly: model?.monthly || '',
            };
          });
        });
        return next;
      });

      toast.success(`Modelo ${tierInfo?.label || tier} aplicado em ${assigned.length} consultor(es).`);
    } catch (error: any) {
      console.error(error);
      toast.error('Erro ao aplicar o modelo. Rode o SQL da tabela de metas antes de usar.');
    } finally {
      setIsApplyingGoalModel(null);
    }
  };

  const handleCopyIndicationLink = async (consultant: PublicMetricConsultant) => {
    if (!consultant.indication_token) return;
    await navigator.clipboard.writeText(personalLink(consultant));
    toast.success(`Link de indicações de ${consultant.name} copiado!`);
  };

  const handleSaveToken = async (consultant: PublicMetricConsultant) => {
    const tokenValue = (tokenDrafts[consultant.id] || '').trim().toUpperCase();
    setSavingTokenId(consultant.id);
    const { error } = await supabase
      .from('public_metric_consultants')
      .update({ indication_token: tokenValue || null })
      .eq('id', consultant.id);
    setSavingTokenId(null);
    if (error) {
      toast.error('Erro ao salvar o código.');
      return;
    }
    setConsultants(prev => prev.map(item => (item.id === consultant.id ? { ...item, indication_token: tokenValue || null } : item)));
    toast.success('Código de indicações salvo.');
  };

  return (
    <div className="container mx-auto space-y-6 p-4 md:p-6 lg:p-8">
      <Card className="border-brand-200 bg-gradient-to-br from-brand-50 to-white dark:border-brand-900 dark:from-brand-950/30 dark:to-slate-900">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <ExternalLink className="h-5 w-5 text-brand-600" />
            Link público de métricas
          </CardTitle>
          <CardDescription>
            Compartilhe este endereço. Não é necessário login: o consultor escolhe o próprio nome, informa os resultados e acompanha o dashboard.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row">
          <Input value={publicUrl} readOnly className="bg-white dark:bg-slate-900" />
          <Button onClick={handleCopyLink} disabled={!publicUrl} className="shrink-0">
            <Copy className="mr-2 h-4 w-4" /> Copiar link
          </Button>
          <Button variant="outline" asChild className="shrink-0">
            <a href={publicUrl} target="_blank" rel="noreferrer">
              <ExternalLink className="mr-2 h-4 w-4" /> Abrir
            </a>
          </Button>
          <Button variant="outline" asChild className="shrink-0">
            <Link to="/gestor/daily-metrics">
              <BarChart3 className="mr-2 h-4 w-4" /> Ver detalhe por consultor
            </Link>
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            Senha do gestor
          </CardTitle>
          <CardDescription>
            Uma única senha para acessar todas as telas do link público (Indicações, Propostas e dashboard da equipe). A gestão compartilha apenas com quem deve ver tudo.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row">
          <Input
            value={managerPassword}
            onChange={event => setManagerPassword(event.target.value)}
            placeholder="Ex: 1234"
            type="password"
            className="bg-white dark:bg-slate-900"
          />
          <Button onClick={handleSaveManagerPassword} disabled={isSavingManagerPassword} className="shrink-0">
            <ShieldCheck className="mr-2 h-4 w-4" />
            {isSavingManagerPassword ? 'Salvando...' : 'Salvar senha'}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <Users className="h-5 w-5" /> Consultores disponíveis
          </CardTitle>
          <CardDescription>Cadastre manualmente os nomes que aparecerão no link público.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              value={consultantName}
              onChange={event => setConsultantName(event.target.value)}
              onKeyDown={event => event.key === 'Enter' && handleAddConsultant()}
              placeholder="Nome do consultor, ex: Kaio"
            />
            <Button onClick={handleAddConsultant} disabled={!consultantName.trim() || isAddingConsultant} className="shrink-0">
              <UserPlus className="mr-2 h-4 w-4" />
              {isAddingConsultant ? 'Adicionando...' : 'Adicionar'}
            </Button>
          </div>

          {consultants.length === 0 ? (
            <p className="rounded-lg border border-dashed p-6 text-center text-sm text-gray-500">
              Nenhum consultor cadastrado para o link público.
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {consultants.map(consultant => (
                <div key={consultant.id} className="flex flex-col rounded-lg border bg-gray-50 px-4 py-3 dark:bg-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{consultant.name}</span>
                    <Button variant="ghost" size="icon" onClick={() => handleRemoveConsultant(consultant)} className="text-red-500 hover:text-red-600">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="mt-2 flex items-center gap-1.5">
                    <Input
                      value={tokenDrafts[consultant.id] ?? ''}
                      onChange={event => setTokenDrafts(prev => ({ ...prev, [consultant.id]: event.target.value }))}
                      placeholder="3 primeiros dígitos do CPF"
                      className="h-8 font-mono text-xs uppercase"
                    />
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8 shrink-0"
                      onClick={() => handleSaveToken(consultant)}
                      disabled={savingTokenId === consultant.id}
                      title="Salvar código"
                    >
                      <Check className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <p className="text-[11px] text-gray-400 dark:text-gray-500">
                      Digite os 3 primeiros dígitos do CPF do consultor e salve. Link pessoal: <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-300">{consultant.indication_token || '—'}</span>
                    </p>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs"
                      onClick={() => handleCopyIndicationLink(consultant)}
                      disabled={!consultant.indication_token}
                      title="Copiar link das indicações"
                    >
                      <Copy className="mr-1 h-3.5 w-3.5" /> Copiar link
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-xl">Métricas e metas da equipe</CardTitle>
            <CardDescription>Defina os campos que cada consultor preencherá e os objetivos totais da equipe.</CardDescription>
          </div>
          <Button onClick={handleAddNew}>
            <PlusCircle className="mr-2 h-4 w-4" /> Adicionar métrica
          </Button>
        </CardHeader>
        <CardContent>
          <DragDropContext onDragEnd={handleOnDragEnd}>
            <Droppable droppableId="metrics">
              {(provided) => (
                <div {...provided.droppableProps} ref={provided.innerRef} className="space-y-2">
                  {dailyMetricsConfig.map((config, index) => (
                    <Draggable key={config.id} draggableId={config.id} index={index}>
                      {(provided) => (
                        <div
                          ref={provided.innerRef}
                          {...provided.draggableProps}
                          {...provided.dragHandleProps}
                          className="flex items-center rounded-lg border border-gray-200 bg-gray-50 p-3 dark:border-slate-700 dark:bg-slate-800"
                        >
                          <GripVertical className="mr-3 h-5 w-5 text-gray-400" />
                          <div className="flex-grow">
                            <p className="font-medium text-gray-800 dark:text-gray-200">{config.label}</p>
                            <p className="text-xs text-gray-500 dark:text-gray-400">
                              {config.type === 'currency' ? 'Moeda' : 'Número'} · Meta diária: {formatTarget(config)} · Meta semanal: {formatTarget({ ...config, target_value: config.weekly_target_value })}
                            </p>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Button variant="ghost" size="icon" onClick={() => handleEdit(config)}>
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" className="text-red-500 hover:text-red-600" onClick={() => handleDelete(config.id)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      )}
                    </Draggable>
                  ))}
                  {provided.placeholder}
                </div>
              )}
            </Droppable>
          </DragDropContext>
        </CardContent>
      </Card>

      {dailyMetricsConfig.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl">
              <Crown className="h-5 w-5 text-amber-500" /> Modelos de meta do consultor — Ouro, Prata e Bronze
            </CardTitle>
            <CardDescription>
              Alimente cada modelo com as metas das métricas que você pede para serem preenchidas: basta preencher a
              mensal que a diária (mensal ÷ 20) e a semanal (diária × 5) são calculadas automaticamente — você ainda
              pode ajustar os três valores. Depois atribua o modelo a cada consultor e aplique: os valores são gravados
              nas metas individuais dele (ajustáveis na seção “Metas por consultor” abaixo).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-4 lg:grid-cols-3">
              {GOAL_TIERS.map(tier => {
                const assignedCount = consultants.filter(c => goalTierDrafts[c.id] === tier.id).length;
                return (
                  <div key={tier.id} className={`rounded-xl border-2 p-4 ${tier.cardClass}`}>
                    <div className="flex items-center justify-between">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${tier.badgeClass}`}>{tier.label}</span>
                      <span className="text-xs text-gray-500 dark:text-gray-400">{assignedCount} consultor(es)</span>
                    </div>
                    <div className="mt-3 space-y-3">
                      {dailyMetricsConfig.map(config => (
                        <div key={config.id}>
                          <p className="mb-1 text-sm font-medium text-gray-800 dark:text-gray-200">{config.label}</p>
                          <div className="grid grid-cols-3 gap-2">
                            {(['daily', 'weekly', 'monthly'] as const).map(field => (
                              <div key={field}>
                                <span className="mb-0.5 block text-[10px] font-medium uppercase tracking-wide text-slate-400">
                                  {field === 'daily' ? 'Diária' : field === 'weekly' ? 'Semanal' : 'Mensal'}
                                </span>
                                {config.type === 'currency' ? (
                                  <CurrencyInput
                                    value={goalModelDrafts[tier.id]?.[config.id]?.[field] || ''}
                                    onChange={canonical => setGoalModelDraft(tier.id, config.id, field, canonical)}
                                    placeholder="R$ 0"
                                    className="bg-white dark:bg-slate-900"
                                  />
                                ) : (
                                  <Input
                                    type="number"
                                    min="0"
                                    inputMode="numeric"
                                    value={goalModelDrafts[tier.id]?.[config.id]?.[field] || ''}
                                    onChange={event => setGoalModelDraft(tier.id, config.id, field, event.target.value)}
                                    placeholder="0"
                                    className="bg-white dark:bg-slate-900"
                                  />
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                    <Button
                      variant="outline"
                      className="mt-4 w-full"
                      onClick={() => handleApplyGoalModel(tier.id)}
                      disabled={isApplyingGoalModel === tier.id}
                    >
                      <Crown className="mr-2 h-4 w-4" />
                      {isApplyingGoalModel === tier.id ? 'Aplicando...' : `Aplicar modelo ${tier.label}`}
                    </Button>
                  </div>
                );
              })}
            </div>

            <div className="space-y-2 border-t border-gray-200 pt-4 dark:border-slate-700">
              <p className="flex items-center gap-2 font-medium text-gray-800 dark:text-gray-200">
                <Users className="h-4 w-4 text-brand-600" /> Modelo de cada consultor
              </p>
              {consultants.length === 0 ? (
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Cadastre consultores na seção acima para atribuir um modelo a cada um.
                </p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {consultants.map(consultant => (
                    <div key={consultant.id} className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 p-2.5 dark:border-slate-700">
                      <span className="text-sm font-medium text-gray-800 dark:text-gray-200">{consultant.name}</span>
                      <Select
                        value={goalTierDrafts[consultant.id] || 'none'}
                        onValueChange={value => setConsultantTier(consultant.id, value)}
                      >
                        <SelectTrigger className="w-[160px] shrink-0 bg-white dark:bg-slate-900">
                          <SelectValue placeholder="Sem modelo" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Sem modelo</SelectItem>
                          {GOAL_TIERS.map(tier => (
                            <SelectItem key={tier.id} value={tier.id}>{tier.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button onClick={handleSaveGoalModels}>
                <Crown className="mr-2 h-4 w-4" />
                Salvar modelos e atribuições
              </Button>
              <p className="max-w-xl text-xs text-gray-500 dark:text-gray-400">
                Salvar guarda os modelos e o modelo de cada consultor. “Aplicar modelo” grava os valores dele nas
                metas individuais — deixar uma métrica zerada no modelo remove a meta dela daquele consultor ao aplicar.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {dailyMetricsConfig.length > 0 && consultants.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl">
              <Target className="h-5 w-5 text-brand-600" /> Metas por consultor
            </CardTitle>
            <CardDescription>
              Defina a meta semanal de cada consultor por métrica. Deixe em branco o que não tiver meta.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-4">
              {dailyMetricsConfig.map(config => (
                <div key={config.id} className="rounded-lg border border-gray-200 p-3 dark:border-slate-700">
                  <p className="mb-2 font-medium text-gray-800 dark:text-gray-200">{config.label}</p>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {consultants.map(consultant => {
                      const draft = (targetDrafts[config.id] || {})[consultant.id] || { weekly: '', daily: '', monthly: '' };
                      return (
                        <div key={consultant.id} className="space-y-1.5 rounded-md border border-gray-200 p-2 dark:border-slate-700">
                          <Label className="text-xs font-semibold text-slate-600 dark:text-slate-300">{consultant.name}</Label>
                          <div>
                            <span className="mb-0.5 block text-[10px] font-medium uppercase tracking-wide text-slate-400">Semanal</span>
                            {config.type === 'currency' ? (
                              <CurrencyInput
                                value={draft.weekly}
                                onChange={canonical => setTargetDraft(config.id, consultant.id, canonical)}
                                placeholder="R$ 0"
                                className="bg-white dark:bg-slate-900"
                              />
                            ) : (
                              <Input
                                type="number"
                                min="0"
                                inputMode="numeric"
                                value={draft.weekly}
                                onChange={event => setTargetDraft(config.id, consultant.id, event.target.value)}
                                placeholder="0"
                                className="bg-white dark:bg-slate-900"
                              />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            <Button onClick={handleSaveTargets} disabled={isSavingTargets}>
              <Target className="mr-2 h-4 w-4" />
              {isSavingTargets ? 'Salvando...' : 'Salvar metas'}
            </Button>
          </CardContent>
        </Card>
      )}

      <DailyMetricConfigModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        config={editingConfig}
      />
    </div>
  );
};

export default MetricsConfig;
