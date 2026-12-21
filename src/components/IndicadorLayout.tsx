import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { IndicadorSidebar } from '@/components/IndicadorSidebar';
import { Header } from '@/components/Header';
import { useAuth } from '@/context/AuthContext';

export const IndicadorLayout = () => {
  const { user } = useAuth();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);
  const toggleSidebarCollapse = () => setIsSidebarCollapsed(!isSidebarCollapsed);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-900 flex font-sans text-gray-900 dark:text-gray-100 transition-colors duration-200">
      <IndicadorSidebar
        isSidebarOpen={isSidebarOpen}
        toggleSidebar={toggleSidebar}
        isSidebarCollapsed={isSidebarCollapsed}
        toggleSidebarCollapse={toggleSidebarCollapse}
      />
      <div className={`flex-1 flex flex-col transition-all duration-300 ml-0 ${isSidebarCollapsed ? 'md:ml-20' : 'md:ml-64'}`}>
        <Header isSidebarOpen={isSidebarOpen} toggleSidebar={toggleSidebar} user={user} />
        <main className="flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
