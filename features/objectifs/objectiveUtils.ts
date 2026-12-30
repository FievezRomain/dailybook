import type { Objectif } from '../../models/Objectif';
import type { CreateObjectifPayload, UpdateObjectifPayload } from './types';

const doneStates = ['done', 'completed', 'termine', 'terminé', 'true'];
export const isObjectiveStepDone = (state: string | boolean) => doneStates.includes(String(state).trim().toLowerCase());
const apiDate = (value: Date) => new Date(value).toISOString().slice(0, 10);

function localDateKey(value: Date) {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
}

function incompleteObjectiveDeadline(steps: Objectif['sousetapes'], deadline: Date | string | null | undefined) {
  if (!deadline || !steps.some((step) => !isObjectiveStepDone(step.state))) return undefined;
  const parsed = new Date(deadline);
  if (!Number.isFinite(parsed.getTime())) return undefined;

  // L'échéance reste le jour civil de l'API, même si un cache ajoute une heure et un fuseau.
  return typeof deadline === 'string' && /^\d{4}-\d{2}-\d{2}(?:$|T)/.test(deadline)
    ? deadline.slice(0, 10)
    : apiDate(parsed);
}

export function isObjectiveInProgress(objective: Objectif, today = new Date()) {
  const deadline = incompleteObjectiveDeadline(objective.sousetapes, objective.datefin);
  return deadline !== undefined && deadline >= localDateKey(today);
}

export function isObjectiveExpired(objective: Objectif, today = new Date()) {
  const deadline = incompleteObjectiveDeadline(objective.sousetapes, objective.datefin);
  return deadline !== undefined && deadline < localDateKey(today);
}

export function objectiveToPayload(objective: Objectif): UpdateObjectifPayload {
  return { id: objective.id, title: objective.title, datedebut: apiDate(objective.datedebut), datefin: apiDate(objective.datefin), animaux: [...objective.animaux], sousetapes: objective.sousetapes.map((step) => ({ id: step.id, etape: step.etape, state: step.state, order: step.order })) };
}

export function toggleObjectiveStepPayload(objective: Objectif, stepId: number): UpdateObjectifPayload {
  const payload = objectiveToPayload(objective);
  return { ...payload, sousetapes: payload.sousetapes?.map((step) => step.id === stepId ? { ...step, state: isObjectiveStepDone(step.state) ? 'todo' : 'done' } : step) };
}

export function duplicateObjectivePayload(objective: Objectif): CreateObjectifPayload {
  const { id: _id, ...payload } = objectiveToPayload(objective);
  return { ...payload, title: `${objective.title} — copie`, sousetapes: payload.sousetapes?.map(({ id: _stepId, ...step }) => ({ ...step, state: 'todo' })) };
}
