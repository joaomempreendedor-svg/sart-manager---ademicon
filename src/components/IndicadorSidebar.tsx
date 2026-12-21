import React, { Fragment } from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, TrendingUp, LogOut, Sun, Moon, ListChecks, Trophy, Banknote, UserPlus } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';

interface IndicadorSidebarProps {
  isSidebarOpen: boolean;
  toggleSidebar: () => void;
  isSidebarCollapsed: boolean;
  toggleSidebarCollapse: () => void;
}

export const IndicadorSidebar: React.FC<IndicadorSidebarProps> = ({
  isSidebarOpen,
  toggleSidebar,
  isSidebarCollapsed,
  toggleSidebarCollapse,
}) => {
  const { theme, toggleTheme } = useApp();
  const { logout } = useAuth();

  const handleLogout = async () => {
    await logout();
  };

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors duration-200 ${
      isActive
        ? 'bg-brand-50 dark:bg-brand-900/20 text-brand-600 dark:text-brand-400 font-medium'
        : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-slate-800 hover:text-gray-900 dark:hover:text-gray-200'
    } ${isSidebarCollapsed ? 'justify-center space-x-0' : ''}`;

  return (
    <Fragment>
      {isSidebarOpen && (
        <div className="fixed inset-0 bg-black/50 z-40 md:hidden" onClick={toggleSidebar}></div>
      )}

      <div className={`bg-white dark:bg-slate-900 border-r border-gray-200 dark:border-slate-800 h-screen flex flex-col fixed left-0 top-0 transition-all duration-300 z-50 ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'} ${isSidebarCollapsed ? 'md:w-20' : 'md:w-64'} w-64`}>
        <div className={`p-6 border-b border-gray-100 dark:border-slate-800 flex justify-center items-center h-24 ${isSidebarCollapsed ? 'px-2' : ''}`}>
          <div className="flex items-center space-x-2">
            <div className="bg-brand-500 text-white p-2 rounded-lg shadow-lg shadow-brand-500/30">
              <TrendingUp className="w-6 h-6" strokeWidth={3} />
            </div>
            {!isSidebarCollapsed && (
              <div className="flex flex-col leading-none">
                <span className="text-sm font-bold text-gray-900 dark:text-white tracking-widest uppercase">Equipe</span>
                <span className="text-2xl font-black text-brand-500 tracking-tighter -mt-1">SART</span>
              </div>
            )}
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto custom-scrollbar">
          <NavLink to="/indicador/dashboard" className={linkClass} onClick={toggleSidebar}>
            <LayoutDashboard className="w-5 h-5 flex-shrink-0" />
            {!isSidebarCollapsed && <span>Painel</span>}
          </NavLink>
          <NavLink to="/indicador/minhas-indicacoes" className={linkClass} onClick={toggleSidebar}>
            <ListChecks className="w-5 h-5 flex-shrink-0" />
            {!isSidebarCollapsed && <span>Minhas Indicações</span>}
          </NavLink>
          <NavLink to="/indicador/ranking" className={linkClass} onClick={toggleSidebar}>
            <Trophy className="w-5 h-5 flex-shrink-0" />
            {!isSidebarCollapsed && <span>Ranking</span>}
          </NavLink>
          <NavLink to="/indicador/comissoes" className={linkClass} onClick={toggleSidebar}>
            <Banknote className="w-5 h-5 flex-shrink-0" />
            {!isSidebarCollapsed && <span>Comissões</span>}
          </NavLink>

          <div className="pt-4">
            <NavLink
              to="/indicador/dashboard?nova=1"
              className="flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-brand-500/20 transition hover:bg-brand-700"
              onClick={toggleSidebar}
            >
              <UserPlus className="w-5 h-5 flex-shrink-0" />
              {!isSidebarCollapsed && <span>+ Adicionar Indicação</span>}
            </NavLink>
          </div>
        </nav>

        <div className="p-4 border-t border-gray-100 dark:border-slate-800 space-y-1">
          <button
            onClick={toggleTheme}
            className={`w-full flex items-center space-x-3 px-4 py-2.5 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors ${isSidebarCollapsed ? 'justify-center space-x-0' : ''}`}
          >
            {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            {!isSidebarCollapsed && <span>{theme === 'dark' ? 'Modo Claro' : 'Modo Escuro'}</span>}
          </button>
          <button
            onClick={toggleSidebarCollapse}
            className={`w-full hidden md:flex items-center space-x-3 px-4 py-2.5 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors ${isSidebarCollapsed ? 'justify-center space-x-0' : ''}`}
          >
            <span className="text-sm">{isSidebarCollapsed ? '»' : '«'}</span>
            {!isSidebarCollapsed && <span>Recolher</span>}
          </button>
          <button
            onClick={handleLogout}
            className={`w-full flex items-center space-x-3 px-4 py-2.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors ${isSidebarCollapsed ? 'justify-center space-x-0' : ''}`}
          >
            <LogOut className="w-5 h-5" />
            {!isSidebarCollapsed && <span>Sair</span>}
          </button>
        </div>
      </div>
    </Fragment>
  );
};
