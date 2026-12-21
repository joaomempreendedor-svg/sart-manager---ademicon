-- Programa de Indicadores: tabela de indicações
-- Execute no Supabase SQL Editor (idempotente, pode rodar mais de uma vez)
--
-- O payload completo da indicação fica na coluna `data` (jsonb), no mesmo
-- padrão das tabelas candidates/team_members/crm_leads do sistema:
--   indicadorId, indicadorNome, nomeIndicado, telefone, conversa,
--   consentimento, crmLeadId, commissionId, coeficienteAplicado

CREATE TABLE IF NOT EXISTS indicacoes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS indicacoes_user_idx ON indicacoes (user_id);
CREATE INDEX IF NOT EXISTS indicacoes_created_idx ON indicacoes (created_at DESC);

-- Mesmo padrão de acesso do restante do app (chave publishable no client)
ALTER TABLE indicacoes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "indicacoes_select_all" ON indicacoes;
CREATE POLICY "indicacoes_select_all" ON indicacoes
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "indicacoes_insert_all" ON indicacoes;
CREATE POLICY "indicacoes_insert_all" ON indicacoes
  FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "indicacoes_update_all" ON indicacoes;
CREATE POLICY "indicacoes_update_all" ON indicacoes
  FOR UPDATE USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "indicacoes_delete_all" ON indicacoes;
CREATE POLICY "indicacoes_delete_all" ON indicacoes
  FOR DELETE USING (true);

-- Confere o resultado
SELECT id, user_id, created_at, data->>'indicadorNome' AS indicador, data->>'nomeIndicado' AS indicado
FROM indicacoes
ORDER BY created_at DESC
LIMIT 20;
