import React from 'react';

import { JOAO_GESTOR_AUTH_ID } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';
import PublicCommissionConference from '@/pages/PublicCommissionConference';

/**
 * Tela de comissões do indicador logado: é a MESMA página de conferência
 * pública que os consultores/anios usam (link de comissões), embutida na
 * área do indicador. Conforme o gestor baixa cada parcela como paga, os
 * valores aparecem aqui como Recebido/A Receber na competência — mesmo
 * fluxo do consultor.
 */
export const IndicadorComissoes = () => {
  const { user } = useAuth();

  return (
    <PublicCommissionConference
      embeddedOwnerId={JOAO_GESTOR_AUTH_ID}
      embeddedPersonName={user?.name || ''}
    />
  );
};
