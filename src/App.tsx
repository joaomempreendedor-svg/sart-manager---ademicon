import React from 'react';
import { HashRouter, Navigate, Routes, Route } from 'react-router-dom';
import { AppProvider } from '@/context/AppContext';
import { AuthProvider } from '@/context/AuthContext';
import { Toaster } from '@/components/ui/sonner';
import ToastProvider from '@/components/ToastProvider';
import { BirthdayReminderModal } from '@/components/BirthdayReminderModal';

import { GestorLayout } from '@/components/GestorLayout';
import { ProtectedLayout } from '@/layouts/ProtectedLayout';
import { SecretariaLayout } from '@/layouts/SecretariaLayout';
import { ConsultorLayout } from '@/components/ConsultorLayout';

import { Login } from '@/pages/Login';
import { Register } from '@/pages/Register';
import { Profile } from '@/pages/Profile';
import { UpdatePassword } from '@/pages/UpdatePassword';
import { PublicOnboarding } from '@/pages/PublicOnboarding';
import { Home } from '@/pages/Home';
import { PendingApproval } from '@/pages/PendingApproval';
import { PublicForm } from '@/pages/PublicForm';
import { PublicProcessView } from '@/pages/PublicProcessView';
import PublicDailyMetrics from '@/pages/PublicDailyMetrics';
import PublicCommissionConference from '@/pages/PublicCommissionConference';
import PublicColdCall from '@/pages/PublicColdCall';
import PublicColdCallTV from '@/pages/PublicColdCallTV';

import { Dashboard } from '@/pages/Dashboard';
import { CandidateDetail } from '@/pages/CandidateDetail';
import { Commissions } from '@/pages/Commissions';
import { WalletClients } from '@/pages/WalletClients';
import { Feedbacks } from '@/pages/Feedbacks';
import { OnlineOnboarding } from '@/pages/OnlineOnboarding';
import { FinancialPanel } from '@/pages/FinancialPanel';
import { FormCadastros } from '@/pages/gestor/FormSubmissions';
import { DailyChecklistConfig } from '@/pages/gestor/DailyChecklistConfig';
import HiringMetrics from '@/pages/gestor/HiringMetrics';
import HiringPipeline from '@/pages/gestor/HiringPipeline';
import HiringPipelineConfig from '@/pages/gestor/HiringPipelineConfig';
import { Processos } from '@/pages/gestor/Processos';
import { TeamConfig } from '@/pages/TeamConfig';
import { TeamInfoCenter } from '@/pages/gestor/TeamInfoCenter';
import GestorTasksPage from '@/pages/gestor/GestorTasksPage';
import SecretariaTasksConfig from '@/pages/gestor/SecretariaTasksConfig';
import Contratos from '@/pages/gestor/Contratos';
import DailyMetricsConfig from '@/pages/gestor/MetricsConfig';
import ColdCallMetricsPage from '@/pages/gestor/ColdCallMetricsPage';

import { SecretariaDashboard } from '@/pages/secretaria/SecretariaDashboard';
import { SecretariaDailyChecklist } from '@/pages/secretaria/SecretariaDailyChecklist';
import { SecretariaAgenda } from '@/pages/secretaria/SecretariaAgenda';

import ConsultorDashboard from '@/pages/consultor/Dashboard';
import ConsultorCrm from '@/pages/consultor/Crm';
import ConsultorColdCall from '@/pages/consultor/ColdCallPage';
import ConsultorDailyChecklist from '@/pages/consultor/DailyChecklist';
import ConsultorMaterials from '@/pages/Materials';
import ConsultorSalesReports from '@/pages/consultor/ConsultorSalesReports';
import DailyMetricsPage from '@/pages/consultor/DailyMetrics';

const AppRoutes = () => {
  return (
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
          <Route path="team-config" element={<TeamConfig />} />
          <Route path="team-info" element={<TeamInfoCenter />} />
          <Route path="commissions" element={<Commissions />} />
          <Route path="wallet-clients" element={<WalletClients />} />
          <Route path="financial-panel" element={<FinancialPanel />} />
          <Route path="feedbacks" element={<Feedbacks />} />
          <Route path="onboarding-admin" element={<OnlineOnboarding />} />
          <Route path="daily-checklists" element={<DailyChecklistConfig />} />
          <Route path="daily-metrics-config" element={<DailyMetricsConfig />} />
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

      <Route element={<ProtectedLayout allowedRoles={['GESTOR', 'ADMIN', 'SECRETARIA', 'CONSULTOR']} />}>
        <Route path="/profile" element={<Profile />} />
      </Route>
    </Routes>
  );
};

const App = () => {
  return (
    <HashRouter>
      <AuthProvider>
        <AppProvider>
          <Toaster />
          <ToastProvider />
          <BirthdayReminderModal />
          <AppRoutes />
        </AppProvider>
      </AuthProvider>
    </HashRouter>
  );
};

export default App;