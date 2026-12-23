import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { email, name, tempPassword, login: consultantLogin, role: userRole } = await req.json();

    console.log("[create-or-link-consultant] Received request:", { email, name, consultantLogin, userRole });

    if (!email || !name || !tempPassword || !userRole) {
      console.error("[create-or-link-consultant] Missing required fields. Email, name, temporary password, and role are required.");
      return new Response(JSON.stringify({ error: 'Email, name, temporary password, and role are required.' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      });
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // 1. VERIFICAR SE USUÁRIO JÁ EXISTE COM ESTE EMAIL (todas as páginas!)
    // Sem paginar, quem está além da 1ª página é tratado como novo e a criação
    // falha com "Database error creating new user" (e-mail já cadastrado).
    const findUserByEmail = async () => {
      const target = email.toLowerCase();
      let page = 1;
      while (true) {
        const { data: pageData, error: pageError } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 1000 });
        if (pageError) throw pageError;
        const users = pageData?.users || [];
        const found = users.find((user) => user.email?.toLowerCase() === target);
        if (found) return found;
        if (users.length < 1000) return null;
        page += 1;
      }
    };

    let existingUser: any = null;
    try {
      console.log(`[create-or-link-consultant] Buscando usuário existente: ${email}`);
      existingUser = await findUserByEmail();
    } catch (listError: any) {
      console.error(`[create-or-link-consultant] Error listing users: ${listError.message}`, { listError });
      return new Response(JSON.stringify({ error: `Falha ao verificar usuários: ${listError.message}` }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      });
    }

    let authUserId: string;
    let userExists = false;

    const firstName = name.split(' ')[0];
    const lastName = name.split(' ').slice(1).join(' ');

    if (existingUser) {
      // 2A. USUÁRIO EXISTE - APENAS RESETAR SENHA E ATUALIZAR METADADOS
      console.log(`[create-or-link-consultant] User ${email} already exists. Resetting password and updating metadata.`);
      authUserId = existingUser.id;
      userExists = true;

      const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
        authUserId,
        {
          password: tempPassword,
          user_metadata: {
            first_name: firstName,
            last_name: lastName,
            login: consultantLogin,
            role: userRole,
            needs_password_change: userRole !== 'INDICADOR', // Força a troca de senha após reset
          },
        }
      );

      if (updateError) {
        console.error(`[create-or-link-consultant] Error updating existing user ${email}: ${updateError.message}`, { updateError });
        if ((updateError as any).details) console.error("Update Error Details:", (updateError as any).details);
        if ((updateError as any).cause) console.error("Update Error Cause:", (updateError as any).cause);
        return new Response(JSON.stringify({ error: `Falha ao resetar senha: ${updateError.message}` }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 400,
        });
      }
      console.log(`[create-or-link-consultant] Password and metadata for existing user ${email} updated successfully.`);
    } else {
      // 2B. USUÁRIO NÃO EXISTE - CRIAR NOVO
      console.log(`[create-or-link-consultant] Creating new user: ${email}`);
      
      // A trigger que cria o perfil inicial rejeita role='INDICADOR' na criação
      // (check constraint de profiles.role) e derruba o insert com
      // "Database error creating new user". Para criação nova, usa CONSULTOR
      // no metadata do Auth; o papel real vale pelo cadastro em team_members
      // (e pelo upsert de perfil abaixo, que falha silenciosamente até a
      // constraint ser corrigida — ver supabase/fix_profiles_role_indicador.sql).
      const createRole = userRole === 'INDICADOR' ? 'CONSULTOR' : userRole;
      const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
        email: email,
        password: tempPassword,
        email_confirm: true,
        user_metadata: {
          first_name: firstName,
          last_name: lastName,
          login: consultantLogin,
          role: createRole,
          needs_password_change: userRole !== 'INDICADOR', // Força a troca de senha no primeiro login
        },
      });

      if (createError) {
        console.error(`[create-or-link-consultant] Error creating user ${email}: ${createError.message}`, { createError });

        // Última tentativa: o e-mail já existia (corrida/paginação) — localiza e usa o fluxo de reset.
        const racedUser = await findUserByEmail().catch(() => null);
        if (racedUser) {
          authUserId = racedUser.id;
          userExists = true;
          const { error: racedUpdateError } = await supabaseAdmin.auth.admin.updateUserById(authUserId, {
            password: tempPassword,
            user_metadata: {
              first_name: firstName,
              last_name: lastName,
              login: consultantLogin,
              role: userRole,
              needs_password_change: userRole !== 'INDICADOR',
            },
          });
          if (!racedUpdateError) {
            console.log(`[create-or-link-consultant] Usuário existente localizado no retry para ${email}, senha redefinida.`);
          } else {
            return new Response(JSON.stringify({ error: `Falha ao resetar senha do usuário existente: ${racedUpdateError.message}` }), {
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
              status: 400,
            });
          }
        } else {
          return new Response(JSON.stringify({
            error: `Falha ao criar usuário: ${createError.message}`,
            code: (createError as any).code || (createError as any).status || null,
          }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            status: 400,
          });
        }
      }

      if (!createError) {
        authUserId = newUser.user.id;
        userExists = false;
        console.log(`[create-or-link-consultant] New user ${email} created successfully. Auth ID: ${authUserId}`);
      }
    }

    console.log(`[create-or-link-consultant] Success! AuthUserId: ${authUserId}, UserExists: ${userExists}`);

    // Sincroniza o perfil no public.profiles com role/login/nomes/flag de troca de senha
    const { error: profileUpsertError } = await supabaseAdmin
      .from('profiles')
      .upsert({
        id: authUserId,
        first_name: firstName,
        last_name: lastName,
        role: userRole,
        is_active: true,
        login: consultantLogin,
        needs_password_change: userRole !== 'INDICADOR',
      });
    if (profileUpsertError) {
      console.error(`[create-or-link-consultant] Erro ao atualizar perfil em public.profiles: ${profileUpsertError.message}`, { profileUpsertError });
    }

    return new Response(JSON.stringify({
      authUserId,
      userExists,
      message: userExists ? 'Usuário existente atualizado' : 'Novo usuário criado'
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    });

  } catch (error) {
    console.error('[create-or-link-consultant] Critical error in Edge Function:', error.message || error, { error });
    return new Response(JSON.stringify({ error: error.message || 'Falha ao processar solicitação' }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 500,
    });
  }
});