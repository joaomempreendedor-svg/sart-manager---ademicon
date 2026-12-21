-- Correção definitiva: permitir role INDICADOR em public.profiles
-- Execute no Supabase SQL Editor.
--
-- Motivo: a trigger que cria o perfil na criação do usuário rejeita
-- role='INDICADOR' (check constraint antiga), derrubando a criação com
-- "Database error creating new user". O app já contorna isso criando a
-- conta com role CONSULTOR no Auth, mas o ideal é corrigir aqui.

-- Caso A: profiles.role é TEXT com CHECK (mais comum neste projeto)
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('GESTOR', 'CONSULTOR', 'ADMIN', 'SECRETARIA', 'INDICADOR'));

-- Caso B: se der erro acima dizendo que a coluna é de um ENUM, rode SEPARADO
-- (ALTER TYPE ... ADD VALUE não pode rodar dentro de transação):
-- ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'INDICADOR';

-- Confere os valores aceitos
SELECT conname, pg_get_constraintdef(oid) AS definicao
FROM pg_constraint
WHERE conrelid = 'public.profiles'::regclass AND contype = 'c';
