import React from 'react';
import { Outlet, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useApp } from '@/context/AppContext';
import { UserRole } from '@/types';
import { Loader2 } from 'lucide-react';
import { PendencyPopup } from '@/components/PendencyPopup';

interface ProtectedLayoutProps {
  allowedRoles: UserRole[];
}

export const ProtectedLayout: React.FC<ProtectedLayoutProps> = ({ allowedRoles }) => {
  const { user, isLoading: isAuthLoading } = useAuth();
  const { isDataLoading } = useApp();
  const location = useLocation();

  if (isAuthLoading || isDataLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50 dark:bg-slate-900">
        <Loader2 className="w-12 h-12 text-brand-500 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Verifica a necessidade de troca de senha (indicador NÃO é obrigado a trocar:
  // ele fica com a senha criada no cadastro e entra direto no painel dele)
  if (user.needs_password_change && user.role !== 'INDICADOR' && location.pathname !== '/profile') {
    return <Navigate to="/profile" replace />;
  }

  // Verifica se o usuário consultor está ativo
  if (user.role === 'CONSULTOR' && user.isActive === false) {
    return <Navigate to="/pending-approval" replace />;
  }

  // Indicador bloqueado/desativado pelo gestor: não acessa a área dele.
  if (user.role === 'INDICADOR' && user.isActive === false) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4 dark:bg-slate-900">
        <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 text-center shadow-sm dark:border-slate-700 dark:bg-slate-800">
          <h1 className="text-lg font-bold text-gray-900 dark:text-white">Acesso bloqueado</h1>
          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
            Seu acesso ao Programa de Indicadores está bloqueado no momento. Fale com o gestor responsável para reativar.
          </p>
        </div>
      </div>
    );
  }

  // Verifica se o usuário tem a role permitida para a rota atual
  if (!allowedRoles.includes(user.role)) {
    // Redireciona para o dashboard padrão do usuário se não for permitido para esta rota
    if (user.role === 'SECRETARIA') return <Navigate to="/secretaria/dashboard" replace />;
    if (user.role === 'INDICADOR') return <Navigate to="/indicador/dashboard" replace />;
    if (user.role === 'CONSULTOR') return <Navigate to="/consultor/dashboard" replace />;
    return <Navigate to="/gestor/dashboard" replace />;
  }

  return (
    <>
      <Outlet />
      {/* Popup fixo de pendências de contratação (gestor/secretaria) */}
      <PendencyPopup />
    </>
  );
};