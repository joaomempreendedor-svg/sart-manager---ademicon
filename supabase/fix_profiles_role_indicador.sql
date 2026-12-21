-- Correção definitiva: permitir role INDICADOR em public.profiles
-- Execute no Supabase SQL Editor, NA ORDEM ABAIXO.
--
-- Motivo: a trigger que cria o perfil na criação do usuário rejeita
-- role='INDICADOR' (o ENUM user_role não tem esse valor), derrubando a
-- criação com "Database error creating new user". O app já contorna
-- criando a conta com role CONSULTOR no Auth, mas o ideal é corrigir aqui.

-- PASSO 1 (rode SOMENTE esta linha primeiro, sozinha):
-- ALTER TYPE ... ADD VALUE não pode rodar dentro de bloco de transação.
-- Se o editor der erro de transação, selecione só esta linha e clique Run.
ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'INDICADOR';

-- PASSO 2 (depois do passo 1, pode rodar o restante junto):
-- Ajusta a constraint (se profiles.role for TEXT com CHECK em vez de ENUM,
-- pule o passo 1 e rode só este passo).
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('GESTOR', 'CONSULTOR', 'ADMIN', 'SECRETARIA', 'INDICADOR'));

-- Confere os valores do ENUM
SELECT enumlabel FROM pg_enum
WHERE enumtypid = 'public.user_role'::regtype
ORDER BY enumsortorder;
