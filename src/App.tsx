import React, { Suspense, lazy } from 'react';
import { HashRouter, Navigate, Routes, Route } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AppProvider } from '@/context/AppContext';
import { AuthProvider } from '@/context/AuthContext';
import { Toaster } from '@/components/ui/sonner';
import ToastProvider from '@/components/ToastProvider';

import { GestorLayout } from '@/components/GestorLayout';
import { ProtectedLayout } from '@/layouts/ProtectedLayout';
import { SecretariaLayout } from '@/layouts/SecretariaLayout';
import { ConsultorLayout } from '@/components/ConsultorLayout';
import { IndicadorLayout } from '@/components/IndicadorLayout';

/**
 * Telas carregadas sob demanda (code splitting): o login e os links públicos
 * não baixam mais o sistema inteiro — cada página só carrega quando é aberta.
 * Nenhuma funcionalidade foi removida, só o carregamento foi dividido.
 */
const BirthdayReminderModal = lazy(() =>
  import('@/components/BirthdayReminderModal').then(m => ({ default: m.BirthdayReminderModal })),
);

const Login = lazy(() => import('@/pages/Login').then(m => ({ default: m.Login })));
const Register = lazy(() => import('@/pages/Register').then(m => ({ default: m.Register })));
const Profile = lazy(() => import('@/pages/Profile').then(m => ({ default: m.Profile })));
const UpdatePassword = lazy(() => import('@/pages/UpdatePassword').then(m => ({ default: m.UpdatePassword })));
const PublicOnboarding = lazy(() => import('@/pages/PublicOnboarding').then(m => ({ default: m.PublicOnboarding })));
const Home = lazy(() => import('@/pages/Home').then(m => ({ default: m.Home })));
const PendingApproval = lazy(() => import('@/pages/PendingApproval').then(m => ({ default: m.PendingApproval })));
const PublicForm = lazy(() => import('@/pages/PublicForm').then(m => ({ default: m.PublicForm })));
const PublicProcessView = lazy(() => import('@/pages/PublicProcessView').then(m => ({ default: m.PublicProcessView })));
const PublicDailyMetrics = lazy(() => import('@/pages/PublicDailyMetrics'));
const PublicCommissionConference = lazy(() => import('@/pages/PublicCommissionConference'));
const PublicColdCall = lazy(() => import('@/pages/PublicColdCall'));
const PublicColdCallTV = lazy(() => import('@/pages/PublicColdCallTV'));

const Dashboard = lazy(() => import('@/pages/Dashboard').then(m => ({ default: m.Dashboard })));
const CandidateDetail = lazy(() => import('@/pages/CandidateDetail').then(m => ({ default: m.CandidateDetail })));
const Commissions = lazy(() => import('@/pages/Commissions').then(m => ({ default: m.Commissions })));
const WalletClients = lazy(() => import('@/pages/WalletClients').then(m => ({ default: m.WalletClients })));
const Feedbacks = lazy(() => import('@/pages/Feedbacks').then(m => ({ default: m.Feedbacks })));
const OnlineOnboarding = lazy(() => import('@/pages/OnlineOnboarding').then(m => ({ default: m.OnlineOnboarding })));
const FinancialPanel = lazy(() => import('@/pages/FinancialPanel').then(m => ({ default: m.FinancialPanel })));
const FormCadastros = lazy(() => import('@/pages/gestor/FormSubmissions').then(m => ({ default: m.FormCadastros })));
const DailyChecklistConfig = lazy(() => import('@/pages/gestor/DailyChecklistConfig').then(m => ({ default: m.DailyChecklistConfig })));
const HiringMetrics = lazy(() => import('@/pages/gestor/HiringMetrics'));
const HiringPipeline = lazy(() => import('@/pages/gestor/HiringPipeline'));
const HiringPipelineConfig = lazy(() => import('@/pages/gestor/HiringPipelineConfig'));
const Processos = lazy(() => import('@/pages/gestor/Processos').then(m => ({ default: m.Processos })));
const TeamInfoCenter = lazy(() => import('@/pages/gestor/TeamInfoCenter').then(m => ({ default: m.TeamInfoCenter })));
const GestorTasksPage = lazy(() => import('@/pages/gestor/GestorTasksPage'));
const SecretariaTasksConfig = lazy(() => import('@/pages/gestor/SecretariaTasksConfig'));
const Contratos = lazy(() => import('@/pages/gestor/Contratos'));
const DailyMetricsConfig = lazy(() => import('@/pages/gestor/MetricsConfig'));
const DailyMetricsDetail = lazy(() => import('@/pages/gestor/DailyMetricsDetail'));
const ColdCallMetricsPage = lazy(() => import('@/pages/gestor/ColdCallMetricsPage'));
const Indicadores = lazy(() => import('@/pages/gestor/Indicadores').then(m => ({ default: m.Indicadores })));
const CrmConfig = lazy(() => import('@/pages/gestor/CrmConfig'));
const IndicadorDashboard = lazy(() => import('@/pages/indicador/IndicadorDashboard').then(m => ({ default: m.IndicadorDashboard })));
const IndicadorMinhasIndicacoes = lazy(() => import('@/pages/indicador/IndicadorMinhasIndicacoes').then(m => ({ default: m.IndicadorMinhasIndicacoes })));
const IndicadorRanking = lazy(() => import('@/pages/indicador/IndicadorRanking').then(m => ({ default: m.IndicadorRanking })));
const IndicadorComissoes = lazy(() => import('@/pages/indicador/IndicadorComissoes').then(m => ({ default: m.IndicadorComissoes })));

const SecretariaDashboard = lazy(() => import('@/pages/secretaria/SecretariaDashboard').then(m => ({ default: m.SecretariaDashboard })));
const SecretariaDailyChecklist = lazy(() => import('@/pages/secretaria/SecretariaDailyChecklist').then(m => ({ default: m.SecretariaDailyChecklist })));
const SecretariaAgenda = lazy(() => import('@/pages/secretaria/SecretariaAgenda').then(m => ({ default: m.SecretariaAgenda })));

const ConsultorDashboard = lazy(() => import('@/pages/consultor/Dashboard'));
const ConsultorCrm = lazy(() => import('@/pages/consultor/Crm'));
const ConsultorColdCall = lazy(() => import('@/pages/consultor/ColdCallPage'));
const ConsultorDailyChecklist = lazy(() => import('@/pages/consultor/DailyChecklist'));
const ConsultorMaterials = lazy(() => import('@/pages/Materials'));
const ConsultorSalesReports = lazy(() => import('@/pages/consultor/ConsultorSalesReports'));
const DailyMetricsPage = lazy(() => import('@/pages/consultor/DailyMetrics'));

const RouteFallback = () => (
  <div className="flex min-h-[50vh] items-center justify-center">
    <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
  </div>
);

const AppRoutes = () => {
  return (
    <Suspense fallback={<RouteFallback />}>
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/update-password" element={<UpdatePassword />} />
      <Route path="/onboarding/:sessionId" element={<PublicOnboarding />} />
      <Route path="/pending-approval" element={<PendingApproval />} />
      <Route path="/public-form" element={<PublicForm />} />
      <Route path="/public-process/:processId" element={<PublicProcessView />} />
      <Route path="/metricas/:ownerId" element={<PublicDailyMetrics />} />
      <Route path="/cold-call/:ownerId" element={<PublicColdCall />} />
      <Route path="/cold-call-tv/:ownerId" element={<PublicColdCallTV />} />
      <Route path="/comissoes/:ownerId/:consultantName" element={<PublicCommissionConference />} />

      <Route element={<ProtectedLayout allowedRoles={['GESTOR', 'ADMIN', 'SECRETARIA', 'CONSULTOR']} />}>
        <Route path="/" element={<Home />} />
      </Route>

      <Route element={<ProtectedLayout allowedRoles={['GESTOR', 'ADMIN']} />}>
        <Route path="/gestor" element={<GestorLayout />}>
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="candidate/:id" element={<CandidateDetail />} />
          <Route path="team-config" element={<Navigate to="team-info" replace />} />
          <Route path="team-info" element={<TeamInfoCenter />} />
          <Route path="commissions" element={<Commissions />} />
          <Route path="wallet-clients" element={<WalletClients />} />
          <Route path="financial-panel" element={<FinancialPanel />} />
          <Route path="feedbacks" element={<Feedbacks />} />
          <Route path="onboarding-admin" element={<OnlineOnboarding />} />
          <Route path="daily-checklists" element={<DailyChecklistConfig />} />
          <Route path="daily-metrics-config" element={<DailyMetricsConfig />} />
          <Route path="daily-metrics" element={<DailyMetricsDetail />} />
          <Route path="cold-call" element={<ColdCallMetricsPage />} />
          <Route path="tasks" element={<GestorTasksPage />} />
          <Route path="secretaria-tasks" element={<SecretariaTasksConfig />} />
          <Route path="hiring-dashboard" element={<Navigate to="../hiring-metrics" replace />} />
          <Route path="hiring-pipeline" element={<HiringPipeline />} />
          <Route path="hiring-metrics" element={<HiringMetrics />} />
          <Route path="hiring-pipeline-config" element={<HiringPipelineConfig />} />
          <Route path="form-cadastros" element={<FormCadastros />} />
          <Route path="processos" element={<Processos />} />
          <Route path="contratos" element={<Contratos />} />
          <Route path="indicadores" element={<Indicadores />} />
          <Route path="crm-config" element={<CrmConfig />} />
        </Route>
      </Route>

      <Route element={<ProtectedLayout allowedRoles={['SECRETARIA']} />}>
        <Route path="/secretaria" element={<SecretariaLayout />}>
          <Route path="dashboard" element={<SecretariaDashboard />} />
          <Route path="team-info" element={<TeamInfoCenter />} />
          <Route path="agenda" element={<SecretariaAgenda />} />
          <Route path="wallet-clients" element={<WalletClients />} />
          <Route path="checklists" element={<SecretariaDailyChecklist />} />
          <Route path="hiring-pipeline" element={<HiringPipeline />} />
          <Route path="hiring-metrics" element={<HiringMetrics />} />
          <Route path="onboarding-admin" element={<OnlineOnboarding />} />
          <Route path="form-cadastros" element={<FormCadastros />} />
        </Route>
      </Route>

      <Route element={<ProtectedLayout allowedRoles={['INDICADOR']} />}>
        <Route path="/indicador" element={<IndicadorLayout />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<IndicadorDashboard />} />
          <Route path="minhas-indicacoes" element={<IndicadorMinhasIndicacoes />} />
          <Route path="ranking" element={<IndicadorRanking />} />
          <Route path="comissoes" element={<IndicadorComissoes />} />
        </Route>
      </Route>

      <Route element={<ProtectedLayout allowedRoles={['CONSULTOR']} />}>
        <Route path="/consultor" element={<ConsultorLayout />}>
            <Route path="dashboard" element={<ConsultorDashboard />} />
            <Route path="crm" element={<ConsultorCrm />} />
            <Route path="cold-call" element={<ConsultorColdCall />} />
            <Route path="daily-checklist" element={<ConsultorDailyChecklist />} />
            <Route path="daily-metrics" element={<DailyMetricsPage />} />
            <Route path="materials" element={<ConsultorMaterials />} />
            <Route path="sales-reports" element={<ConsultorSalesReports />} />
        </Route>
      </Route>

      <Route element={<ProtectedLayout allowedRoles={['GESTOR', 'ADMIN', 'SECRETARIA', 'CONSULTOR', 'INDICADOR']} />}>
        <Route path="/profile" element={<Profile />} />
      </Route>
    </Routes>
    </Suspense>
  );
};

const App = () => {
  return (
    <HashRouter>
      <AuthProvider>
        <AppProvider>
          <Toaster />
          <ToastProvider />
          <Suspense fallback={null}>
            <BirthdayReminderModal />
          </Suspense>
          <AppRoutes />
        </AppProvider>
      </AuthProvider>
    </HashRouter>
  );
};

export default App;
