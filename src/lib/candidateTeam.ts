import { Candidate, TeamStructure } from '@/types';

/** Equipes em que um candidato pode ter entrado, na ordem exibida nos seletores. */
export const SUGGESTED_CANDIDATE_TEAMS = ['Equipe João', 'Equipe Kaio', 'Equipe Israel'] as const;

export interface CandidateTeamOption {
  /** ID da equipe na aba Estrutura, quando ela já foi criada. */
  id?: string;
  name: string;
}

const normalizeTeamNameKey = (name: string) => name.trim().toLowerCase();

/**
 * Monta as opções de equipe para o candidato: primeiro as equipes fixas
 * (João, Kaio e Israel) e depois qualquer outra equipe criada na aba
 * Estrutura, sem duplicar nomes. Funciona mesmo se nenhuma equipe
 * tiver sido criada na Estrutura ainda.
 */
export const getCandidateTeamOptions = (teamStructures: TeamStructure[] = []): CandidateTeamOption[] => {
  const structuresByName = new Map<string, TeamStructure>();
  teamStructures.forEach((team) => {
    const key = normalizeTeamNameKey(team.name || '');
    if (key && !structuresByName.has(key)) structuresByName.set(key, team);
  });

  const options: CandidateTeamOption[] = [];
  const usedKeys = new Set<string>();

  SUGGESTED_CANDIDATE_TEAMS.forEach((name) => {
    const key = normalizeTeamNameKey(name);
    usedKeys.add(key);
    options.push({ id: structuresByName.get(key)?.id, name });
  });

  [...teamStructures]
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    .forEach((team) => {
      const name = (team.name || '').trim();
      const key = normalizeTeamNameKey(name);
      if (!name || usedKeys.has(key)) return;
      usedKeys.add(key);
      options.push({ id: team.id, name });
    });

  return options;
};

/**
 * Monta a atualização que grava a equipe de entrada do candidato.
 * Passar uma string vazia limpa a seleção. Quando a equipe já existe
 * na aba Estrutura, o ID dela é gravado junto com o nome.
 */
export const buildEnteredTeamUpdate = (
  teamName: string,
  teamStructures: TeamStructure[] = [],
): Pick<Candidate, 'enteredTeamName' | 'enteredTeamId' | 'enteredTeamAt'> => {
  const name = teamName.trim();
  if (!name) {
    return { enteredTeamName: undefined, enteredTeamId: undefined, enteredTeamAt: undefined };
  }

  const key = normalizeTeamNameKey(name);
  const matchingTeam = teamStructures.find((team) => normalizeTeamNameKey(team.name || '') === key);

  return {
    enteredTeamName: matchingTeam?.name.trim() || name,
    enteredTeamId: matchingTeam?.id,
    enteredTeamAt: new Date().toISOString(),
  };
};

/** Nome normalizado da equipe de entrada do candidato ('' quando não definida). */
export const getCandidateEnteredTeamName = (candidate?: Pick<Candidate, 'enteredTeamName'> | null) =>
  candidate?.enteredTeamName?.trim() || '';
