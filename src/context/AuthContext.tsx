import React, { createContext, useContext, useState, useEffect, ReactNode, useMemo, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Session } from '@supabase/supabase-js';
import { User } from '@/types';
import { normalizeRoles } from '@/lib/teamMember';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  login: (identifier: string, password: string) => Promise<void>; // identifier pode ser email ou CPF (4 dígitos)
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  sendPasswordResetEmail: (email: string) => Promise<void>;
  updateUserPassword: (password: string) => Promise<void>; // Nova função para atualizar senha
  resetConsultantPasswordViaEdge: (userId: string, newPassword: string) => Promise<{ userEmail: string | null }>; // NOVO: Reset de senha via Edge Function
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const processedUserIdRef = useRef<string | null>(null);

  const fetchUserProfile = useCallback(async (session: Session): Promise<User | null> => {
    try {
      // Perfil e membro em paralelo (eram 2 viagens sequenciais no login).
      const [profileResult, memberResult] = await Promise.all([
        supabase
          .from('profiles')
          .select('first_name, last_name, role, login, needs_password_change')
          .eq('id', session.user.id)
          .maybeSingle(),
        supabase
          .from('team_members')
          .select('data')
          .eq('data->>authUserId', session.user.id)
          .limit(1)
          .maybeSingle(),
      ]);
      const { data: profile, error: profileError } = profileResult;
      if (profileError) throw profileError;
      const { data: memberByAuthId, error: teamMemberError } = memberResult;

      const { data: legacyMember } = memberByAuthId
        ? { data: null }
        : await supabase
            .from('team_members')
            .select('data')
            .eq('data->>id', session.user.id)
            .limit(1)
            .maybeSingle();

      if (teamMemberError) console.error("Error fetching team member status:", teamMemberError);

      const teamData = (memberByAuthId || legacyMember)?.data as any;
      const teamRoles = normalizeRoles(teamData?.roles);
      const profileName = profile && (profile.first_name || profile.last_name)
        ? `${profile.first_name || ''} ${profile.last_name || ''}`.trim()
        : '';

      const name = teamData?.name?.trim() || profileName || session.user.email?.split('@')[0] || 'Usuário';
      const isActive = teamData ? teamData.isActive !== false : true;
      const roleFromTeam = teamRoles.includes('GESTOR')
        ? 'GESTOR'
        : teamRoles.includes('SECRETARIA')
          ? 'SECRETARIA'
          : teamRoles.includes('INDICADOR')
            ? 'INDICADOR'
            : 'CONSULTOR';

      // Papel explícito do cadastro do time tem precedência quando não é o
      // padrão CONSULTOR (ex.: indicador criado com role CONSULTOR no Auth
      // por causa da constraint de profiles — ver createIndicador).
      const resolvedRole = teamData && roleFromTeam !== 'CONSULTOR'
        ? roleFromTeam
        : (profile?.role || roleFromTeam).toUpperCase();

      return {
        id: session.user.id,
        name,
        email: teamData?.email || session.user.email || '',
        role: resolvedRole as UserRole,
        isActive,
        login: profile?.login,
        hasLogin: !!profile?.login,
        needs_password_change: profile?.needs_password_change || false,
      };
    } catch (error: any) {
      console.error('Error fetching profile:', error.message);
      return {
        id: session.user.id,
        name: session.user.email?.split('@')[0] || 'Usuário',
        email: session.user.email || '',
        role: 'CONSULTOR', // Fallback role
        isActive: false, // Default to inactive on error for safety
        hasLogin: false,
        needs_password_change: false,
      };
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    const updateUserState = async (currentSession: Session | null) => {
      if (!isMounted) return;

      if (currentSession) {
        // Dedupe: getSession + listener disparam para a mesma sessão; busca o perfil uma vez só.
        if (processedUserIdRef.current === currentSession.user.id) {
          setSession(currentSession);
          setIsLoading(false);
          return;
        }
        processedUserIdRef.current = currentSession.user.id;
        const userProfile = await fetchUserProfile(currentSession);
        setUser(userProfile);
        setSession(currentSession);
      } else {
        processedUserIdRef.current = null;
        setUser(null);
        setSession(null);
      }
      setIsLoading(false);
    };

    // Check initial session on mount
    supabase.auth.getSession().then(({ data: { session } }) => {
      updateUserState(session);
    });

    // Set up the listener for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        updateUserState(newSession);
      }
    );

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [fetchUserProfile]);

  const login = useCallback(async (identifier: string, password: string) => {
    const id = (identifier || '').trim();
    const pwd = (password || '').trim();
    let authError: Error | null = null;

    if (/^\d{4}$/.test(id)) {
      console.log(`[AuthContext] Tentando login com CPF (últimos 4): ${id}`);
      const { data: rpcResult, error: rpcError } = await supabase.rpc('sign_in_with_login', {
        login_val: id,
      });

      if (rpcError) {
        console.error(`[AuthContext] Erro RPC ao buscar email por CPF (4 dígitos):`, rpcError);
        authError = rpcError;
      } else if (rpcResult && typeof rpcResult === 'object' && 'email' in rpcResult) {
        const userEmail = (rpcResult as { email: string }).email;
        const { error: emailSignInError } = await supabase.auth.signInWithPassword({ email: userEmail.toLowerCase(), password: pwd });
        authError = emailSignInError;
      } else {
        console.log(`[AuthContext] RPC não retornou email para CPF (4): ${id}`);
        authError = new Error("Usuário não encontrado com o login fornecido. Se você é SECRETARIA/GESTOR, use seu e-mail.");
      }
    } else if (/^\d{11}$/.test(id)) {
      console.log(`[AuthContext] Tentando login com CPF completo: ${id}`);
      const { data: rpcResult, error: rpcError } = await supabase.rpc('sign_in_with_login', {
        login_val: id,
      });
      if (rpcError) {
        console.error(`[AuthContext] Erro RPC ao buscar email por CPF completo:`, rpcError);
        authError = rpcError;
      } else if (rpcResult && typeof rpcResult === 'object' && 'email' in rpcResult) {
        const userEmail = (rpcResult as { email: string }).email;
        const { error: emailSignInError } = await supabase.auth.signInWithPassword({ email: userEmail.toLowerCase(), password: pwd });
        authError = emailSignInError;
      } else {
        authError = new Error("Usuário não encontrado com o CPF informado.");
      }
    } else {
      const email = id.toLowerCase();
      console.log(`[AuthContext] Tentando login com email: ${email}`);
      const { error: emailSignInError } = await supabase.auth.signInWithPassword({ email, password: pwd });
      authError = emailSignInError;
    }

    if (authError) throw authError;
  }, []);

  const register = useCallback(async (name, email, password) => {
    const cleanName = (name || '').trim();
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanPassword = (password || '').trim();
    const { error } = await supabase.auth.signUp({
      email: cleanEmail,
      password: cleanPassword,
      options: {
        data: {
          first_name: cleanName.split(' ')[0],
          last_name: cleanName.split(' ').slice(1).join(' '),
        }
      }
    });
    if (error) throw error;
  }, []);

  const logout = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error("Error logging out:", error);
    }
  }, []);

  const sendPasswordResetEmail = useCallback(async (email: string) => {
    const cleanEmail = (email || '').trim().toLowerCase();
    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: `${window.location.origin}${window.location.pathname}#/update-password`,
    });
    if (error) throw error;
  }, []);

  const updateUserPassword = useCallback(async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    // Após a troca de senha, marcar needs_password_change como false no perfil
    if (user?.id) {
      await supabase.from('profiles').update({ needs_password_change: false }).eq('id', user.id);
      setUser(prev => prev ? { ...prev, needs_password_change: false } : null);
    }
  }, [user]);

  const resetConsultantPasswordViaEdge = useCallback(async (userId: string, newPassword: string) => {
    const { data, error } = await supabase.functions.invoke('reset-consultant-password', {
      body: { userId, newPassword },
    });
    if (error) throw error;
    if (data?.error) throw new Error(data.error as string);
    return { userEmail: (data as any)?.userEmail ?? null };
  }, []);

  const value = useMemo(() => ({
    user,
    session,
    isLoading,
    login,
    register,
    logout,
    sendPasswordResetEmail,
    updateUserPassword,
    resetConsultantPasswordViaEdge, // Adicionado
  }), [user, session, isLoading, login, register, logout, sendPasswordResetEmail, updateUserPassword, resetConsultantPasswordViaEdge]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};