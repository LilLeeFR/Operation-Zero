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

const OPERATOR_VISUAL_PALETTES = Object.freeze({
  COMMAND: Object.freeze({ sleeve: '#46543a', panel: '#566347', armor: '#252e2c' }),
  RECON: Object.freeze({ sleeve: '#314a55', panel: '#4a6873', armor: '#24343a' }),
  SUPPORT: Object.freeze({ sleeve: '#5b4d35', panel: '#786648', armor: '#373126' }),
  STEALTH: Object.freeze({ sleeve: '#3a3545', panel: '#554b67', armor: '#2a2534' }),
  MOBILITY: Object.freeze({ sleeve: '#58404a', panel: '#775466', armor: '#342832' }),
});

export function getOperatorVisualPalette(operator) {
  const selected = OPERATORS.find(entry => entry.id === operator?.id) || OPERATORS[0];
  const rolePalette = OPERATOR_VISUAL_PALETTES[selected.role] || OPERATOR_VISUAL_PALETTES.COMMAND;
  return Object.freeze({
    id: selected.id,
    role: selected.role,
    accent: selected.accent,
    sleeve: rolePalette.sleeve,
    panel: rolePalette.panel,
    armor: rolePalette.armor,
  });
}
