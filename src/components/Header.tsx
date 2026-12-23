"use client";

import React, { useState } from 'react';
import { Menu, TrendingUp, X } from 'lucide-react';
import { NotificationBell } from '@/components/NotificationBell';
import { NotificationCenter } from '@/components/NotificationCenter';
import { useApp } from '@/context/AppContext'; // Importar useApp para notificações
import { User as AuthUser } from '@/types'; // Importar o tipo User

interface HeaderProps {
  isSidebarOpen: boolean;
  toggleSidebar: () => void;
  user: AuthUser | null; // Reintroduzindo a prop user
}

export const Header: React.FC<HeaderProps> = ({ isSidebarOpen, toggleSidebar, user }) => {
  const { notifications, onMarkAsRead, onMarkAllAsRead } = useApp(); // Usar notificações do AppContext
  const [isNotificationCenterOpen, setIsNotificationCenterOpen] = useState(false);

  const handleOpenNotifications = () => {
    setIsNotificationCenterOpen(true);
  };

  const handleCloseNotifications = () => {
    setIsNotificationCenterOpen(false);
  };

  return (
    <header className="sticky top-0 z-30 bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm py-4 flex items-center px-4 justify-between md:hidden"> {/* Ajustado para justify-between */}
      <button onClick={toggleSidebar} className="text-gray-600 dark:text-gray-300">
        {isSidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
      </button>
      {user?.role === 'INDICADOR' && (
        <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2">
          <div className="rounded-lg bg-brand-500 p-1.5 text-white shadow-sm">
            <TrendingUp className="h-4 w-4" strokeWidth={3} />
          </div>
          <div className="flex flex-col leading-none">
            <span className="text-[10px] font-bold uppercase tracking-widest text-gray-900 dark:text-white">Equipe</span>
            <span className="-mt-0.5 text-lg font-black tracking-tighter text-brand-500">SART</span>
          </div>
        </div>
      )}
      {/* Renderizar sino de notificações apenas para Gestores/Admins/Secretaria */}
      {(user?.role === 'GESTOR' || user?.role === 'ADMIN' || user?.role === 'SECRETARIA') && (
        <div className="flex items-center space-x-4">
          <NotificationBell
            notificationCount={notifications.filter(n => !n.isRead).length} // Contar apenas não lidas
            onClick={handleOpenNotifications}
          />
          <NotificationCenter
            isOpen={isNotificationCenterOpen}
            onClose={handleCloseNotifications}
            notifications={notifications}
            onMarkAsRead={onMarkAsRead}
            onMarkAllAsRead={onMarkAllAsRead}
          />
        </div>
      )}
    </header>
  );
};