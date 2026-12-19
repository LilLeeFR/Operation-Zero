import { loadSave, writeSave } from './saves.js';

export const DEFAULT_OPERATOR_ID = 'sentinel';

export const OPERATORS = Object.freeze([
  Object.freeze({ id: 'sentinel', name: 'SENTINEL', callsign: 'FIELD LEAD', role: 'COMMAND', accent: '#ff8b3d', description: 'A steady field leader built around clear battlefield awareness.' }),
  Object.freeze({ id: 'vesper', name: 'VESPER', callsign: 'RECON SPECIALIST', role: 'RECON', accent: '#59c7ee', description: 'A quiet observer focused on information and route awareness.' }),
  Object.freeze({ id: 'atlas', name: 'ATLAS', callsign: 'BREACH SUPPORT', role: 'SUPPORT', accent: '#d5ad62', description: 'A durable support specialist with a calm, methodical presence.' }),
  Object.freeze({ id: 'wraith', name: 'WRAITH', callsign: 'INFILTRATION', role: 'STEALTH', accent: '#b79aff', description: 'A low-profile operative known for patience and precision.' }),
  Object.freeze({ id: 'solace', name: 'SOLACE', callsign: 'FIELD MEDIC', role: 'SUPPORT', accent: '#63d5a7', description: 'A composed specialist dedicated to keeping a squad moving.' }),
  Object.freeze({ id: 'kestrel', name: 'KESTREL', callsign: 'MOBILITY', role: 'MOBILITY', accent: '#f17d98', description: 'A fast-moving scout who favors flexible approaches.' }),
]);

export function getSelectedOperator(save = loadSave()) {
  const selectedId = typeof save?.operatorId === 'string' ? save.operatorId : DEFAULT_OPERATOR_ID;
  return OPERATORS.find(operator => operator.id === selectedId) || OPERATORS[0];
}

export function setSelectedOperator(operatorId) {
  if (!OPERATORS.some(operator => operator.id === operatorId)) return false;
  const save = loadSave();
  if (save.operatorId === operatorId) return true;
  save.operatorId = operatorId;
  writeSave(save);
  return true;
}