-- Padroniza todas as comissoes ja lancadas em 20% de imposto.
-- Execute no Supabase SQL Editor.
-- O app ja normaliza para 20% ao carregar (src/lib/commissionTax.ts);
-- este script grava o valor no banco para as vendas ja existentes.

WITH base AS (
  SELECT
    id,
    data,
    COALESCE((data->>'consultantValue')::numeric, 0)
      + COALESCE((data->>'managerValue')::numeric, 0)
      + COALESCE((data->>'angelValue')::numeric, 0) AS gross,
    COALESCE((data->>'netValue')::numeric, 0) AS net_value,
    COALESCE((data->>'taxRate')::numeric, 0) AS old_tax_rate
  FROM commissions
)
UPDATE commissions c
SET data = jsonb_set(
  jsonb_set(c.data, '{taxRate}', '20'::jsonb),
  '{netValue}',
  to_jsonb(
    CASE
      WHEN b.gross > 0 THEN b.gross * 0.8
      WHEN b.net_value > 0 AND (1 - b.old_tax_rate / 100) > 0
        THEN (b.net_value / (1 - b.old_tax_rate / 100)) * 0.8
      ELSE b.net_value
    END
  )
)
FROM base b
WHERE c.id = b.id
  AND (
    COALESCE((c.data->>'taxRate')::numeric, 0) <> 20
    OR (
      b.gross > 0
      AND COALESCE((c.data->>'netValue')::numeric, 0) <> b.gross * 0.8
    )
  );
