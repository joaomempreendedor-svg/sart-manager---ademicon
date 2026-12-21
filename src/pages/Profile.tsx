import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { User, Mail, Lock, Save, Loader2, AlertTriangle, CheckCircle2, ShieldCheck } from 'lucide-react';

export const Profile = () => {
  const { user, updateUserPassword } = useAuth();
  const [firstName, setFirstName] = useState(user?.name.split(' ')[0] || '');
  const [lastName, setLastName] = useState(user?.name.split(' ').slice(1).join(' ') || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [loadingPassword, setLoadingPassword] = useState(false);
  const [profileMessage, setProfileMessage] = useState('');
  const [passwordMessage, setPasswordMessage] = useState('');
  const [profileError, setProfileError] = useState('');
  const [passwordError, setPasswordError] = useState('');

  useEffect(() => {
    if (user) {
      setFirstName(user.name.split(' ')[0] || '');
      setLastName(user.name.split(' ').slice(1).join(' ') || '');
    }
  }, [user]);

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingProfile(true);
    setProfileMessage('');
    setProfileError('');

    if (!user) return;

    try {
      const { error } = await supabase
        .from('profiles')
        .update({ first_name: firstName, last_name: lastName })
        .eq('id', user.id);

      if (error) throw error;
      
      setProfileMessage('Perfil atualizado com sucesso!');
    } catch (error: any) {
      setProfileError(error.message || 'Erro ao atualizar o perfil.');
    } finally {
      setLoadingProfile(false);
      setTimeout(() => {
        setProfileMessage('');
        setProfileError('');
      }, 3000);
    }
  };

  const handlePasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingPassword(true);
    setPasswordMessage('');
    setPasswordError('');

    if (password !== confirmPassword) {
      setPasswordError('As senhas não coincidem.');
      setLoadingPassword(false);
      return;
    }
    if (password.length < 6) {
      setPasswordError('A senha deve ter no mínimo 6 caracteres.');
      setLoadingPassword(false);
      return;
    }

    try {
      await updateUserPassword(password);
      setPasswordMessage('Senha atualizada com sucesso!');
      setPassword('');
      setConfirmPassword('');
    } catch (error: any) {
      setPasswordError(error.message || 'Erro ao atualizar a senha.');
    } finally {
      setLoadingPassword(false);
      setTimeout(() => {
        setPasswordMessage('');
        setPasswordError('');
      }, 3000);
    }
  };

  return (
    <div className="p-4 sm:p-8 max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Meu Perfil</h1>
        <p className="text-gray-500 dark:text-gray-400">Gerencie suas informações de conta.</p>
      </div>

      {/* EXIBIÇÃO DO CARGO ATUAL */}
      <div className="bg-brand-50 dark:bg-brand-900/20 border border-brand-200 dark:border-brand-800 p-4 rounded-xl mb-6 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <ShieldCheck className="w-6 h-6 text-brand-600 dark:text-brand-400" />
          <div>
            <p className="text-xs font-bold text-brand-600 dark:text-brand-400 uppercase tracking-wider">Seu Cargo Atual</p>
            <p className="text-lg font-bold text-gray-900 dark:text-white">{user?.role || 'Carregando...'}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-xs text-gray-500 dark:text-gray-400">ID do Usuário:</p>
          <p className="text-[10px] font-mono text-gray-400">{user?.id}</p>
        </div>
      </div>

      {user?.needs_password_change && (
        <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 p-4 rounded-xl mb-6 flex items-start space-x-3">
          <AlertTriangle className="w-5 h-5 text-yellow-600 dark:text-yellow-400 mt-0.5" />
          <div>
            <h3 className="font-semibold text-yellow-800 dark:text-yellow-200">Atenção: Troca de Senha Obrigatória!</h3>
            <p className="text-sm text-yellow-700 dark:text-yellow-300">
              Esta é sua primeira vez acessando com a senha temporária. Por favor, defina uma nova senha abaixo para continuar.
            </p>
          </div>
        </div>
      )}

      <div className="mb-6">
        <Link
          to={
            user?.role === 'ADMIN' || user?.role === 'GESTOR'
              ? '/gestor/dashboard'
              : user?.role === 'SECRETARIA'
                ? '/secretaria/dashboard'
                : user?.role === 'INDICADOR'
                  ? '/indicador/dashboard'
                  : '/consultor/dashboard'
          }
          className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-brand-700"
        >
          Ir para o meu painel
        </Link>
        {user?.needs_password_change && (
          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
            Troque a senha abaixo antes de continuar para o painel.
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Profile Info */}
        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl border border-gray-200 dark:border-slate-700 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Informações Pessoais</h2>
          <form onSubmit={handleProfileUpdate} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">E-mail</label>
              <div className="mt-1 flex items-center space-x-2 p-2 bg-gray-100 dark:bg-slate-700 rounded-md">
                <Mail className="w-4 h-4 text-gray-400" />
                <span className="text-gray-600 dark:text-gray-300">{user?.email}</span>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Nome</label>
              <input type="text" value={firstName} onChange={e => setFirstName(e.target.value)} className="mt-1 w-full border-gray-300 dark:border-slate-600 rounded-md p-2 border bg-white dark:bg-slate-700" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Sobrenome</label>
              <input type="text" value={lastName} onChange={e => setLastName(e.target.value)} className="mt-1 w-full border-gray-300 dark:border-slate-600 rounded-md p-2 border bg-white dark:bg-slate-700" />
            </div>
            {profileMessage && <p className="text-sm text-green-600 dark:text-green-400 flex items-center"><CheckCircle2 className="w-4 h-4 mr-1" />{profileMessage}</p>}
            {profileError && <p className="text-sm text-red-600 dark:text-red-400 flex items-center"><AlertTriangle className="w-4 h-4 mr-1" />{profileError}</p>}
            <button type="submit" disabled={loadingProfile} className="w-full flex justify-center items-center space-x-2 bg-brand-600 text-white py-2 rounded-lg hover:bg-brand-700 disabled:opacity-50">
              {loadingProfile ? <Loader2 className="animate-spin" /> : <Save className="w-4 h-4" />}
              <span>Salvar Alterações</span>
            </button>
          </form>
        </div>

        {/* Change Password */}
        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl border border-gray-200 dark:border-slate-700 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Alterar Senha</h2>
          <form onSubmit={handlePasswordUpdate} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Nova Senha</label>
              <input type="password" value={password} onChange={e => setPassword(e.target.value)} className="mt-1 w-full border-gray-300 dark:border-slate-600 rounded-md p-2 border bg-white dark:bg-slate-700" placeholder="Mínimo 6 caracteres" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Confirmar Nova Senha</label>
              <input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} className="mt-1 w-full border-gray-300 dark:border-slate-600 rounded-md p-2 border bg-white dark:bg-slate-700" />
            </div>
            {passwordMessage && <p className="text-sm text-green-600 dark:text-green-400 flex items-center"><CheckCircle2 className="w-4 h-4 mr-1" />{passwordMessage}</p>}
            {passwordError && <p className="text-sm text-red-600 dark:text-red-400 flex items-center"><AlertTriangle className="w-4 h-4 mr-1" />{passwordError}</p>}
            <button type="submit" disabled={loadingPassword} className="w-full flex justify-center items-center space-x-2 bg-gray-700 text-white py-2 rounded-lg hover:bg-gray-800 disabled:opacity-50">
              {loadingPassword ? <Loader2 className="animate-spin" /> : <Lock className="w-4 h-4" />}
              <span>Atualizar Senha</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};