import { CHECKPOINT, PROJECT_FILES } from './checkpoint.js';
import { loadSave, resetSave } from './saves.js';
import { WEAPON_CATALOG } from './weapon-system.js';
import { MAP_SELECT_OPTIONS } from './map-system.js';
import { GUNSMITH_OPTIONS, getWeaponBuild, saveWeaponBuild, getEquippedWeapon, setEquippedWeapon, getBuildEffect } from './gunsmith.js';
import { PRIMARY_WEAPON_IDS, SECONDARY_WEAPON_IDS, TACTICAL_EQUIPMENT, LETHAL_EQUIPMENT, PERKS, getLoadouts, getActiveLoadout, saveLoadout, setActiveLoadout } from './loadout-system.js';

const $ = id => document.getElementById(id);
let audioCtx = null;
let playHandler = null;
let controllerInput = null;

function blip(freq) {
  try {
    audioCtx = audioCtx || new AudioContext();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.035, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.075);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.09);
  } catch {}
}

function toast(text) {
  const element = $('toast');
  element.textContent = text;
  element.style.opacity = 1;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { element.style.opacity = 0; }, 2600);
}

function stageNotice(stage, what) {
  return `<p class="note">ARRIVES IN STAGE ${stage}</p><p>${what}</p><p>This section opens now, and it will become fully usable when that stage is built.</p>`;
}

function profileHtml() {
  const save = loadSave();
  const profile = save.profile;
  const accuracy = profile.shots ? Math.round((profile.hits / profile.shots) * 100) : 0;
  const rows = [['Level', profile.level], ['Eliminations', profile.kills], ['Deaths', profile.deaths || 0], ['Matches', profile.matches], ['Wins', profile.wins], ['Losses', profile.losses], ['Team Matches', profile.teamMatches || 0], ['Team Wins', profile.teamWins || 0], ['Team Losses', profile.teamLosses || 0], ['Team Draws', profile.teamDraws || 0], ['Objective Matches', profile.objectiveMatches || 0], ['Objective Wins', profile.objectiveWins || 0], ['Objective Losses', profile.objectiveLosses || 0], ['Objective Draws', profile.objectiveDraws || 0], ['Search & Destroy Matches', profile.searchDestroyMatches || 0], ['Search & Destroy Wins', profile.searchDestroyWins || 0], ['Gun Game Matches', profile.gunGameMatches || 0], ['Gun Game Wins', profile.gunGameWins || 0], ['Accuracy', `${accuracy}%`], ['Headshots', profile.headshots], ['Zombies eliminated', profile.zombieKills], ['Highest zombie wave', profile.highestWave], ['Zombies matches', profile.zombieMatches || 0], ['Zombies deaths', profile.zombieDeaths || 0], ['Zombies points earned', profile.zombiePointsEarned || 0], ['Zombies weapons purchased', profile.zombieWeaponsPurchased || 0], ['Zombies routes unlocked', profile.zombieDoorsUnlocked || 0], ['Zombies barricade repairs', profile.zombieBarricadesRepaired || 0], ['Special Zombies eliminated', profile.zombieSpecialKills || 0], ['Warden bosses defeated', profile.zombieBossesDefeated || 0], ['Unlocked weapons', save.unlockedWeapons.length], ['Achievements', save.achievements.length]];
  return `<table>${rows.map(row => `<tr><td>${row[0]}</td><td><b>${row[1]}</b></td></tr>`).join('')}</table><br><button class="btn" id="reset-save" type="button">RESET SAVE DATA</button>`;
}

const INFO = `<b>CONTROLS:</b> WASD move · Mouse look · Shift sprint · Space jump · Esc pause. Xbox-compatible Gamepad API input is available in this build.<br><br>
<b>MODES:</b> Free-for-All, Team Deathmatch, Domination, Hardpoint, Kill Confirmed, King of the Hill, Search and Destroy, Gun Game, Zombies.<br><br>
<b>WEAPON CATEGORIES:</b> Assault rifles, SMGs, Shotguns, LMGs, Marksman rifles, Snipers, Pistols, Launchers, Melee.<br><br>
<b>AI DIFFICULTY:</b> Recruit, Regular, Hardened, Veteran and Elite are planned for later stages.<br><br>
<b>PROGRESSION:</b> Player XP, weapon levels, attachment unlocks and achievements are planned for later stages.<br><br>
<b>VERSION:</b> ${CHECKPOINT.version} · <b>STAGE:</b> 14 implementation · <b>VERIFICATION:</b> final QA deferred to Stage 22`;

const REMAP_LABELS = {
  fire: 'FIRE / RT', aim: 'AIM / LT', jump: 'JUMP / A', crouch: 'CROUCH / B',
  reload: 'RELOAD / X', switchWeapon: 'SWITCH WEAPON / Y', tactical: 'TACTICAL / LB',
  lethal: 'LETHAL / RB', sprint: 'SPRINT / L3', melee: 'MELEE / R3', pause: 'PAUSE / MENU',
};
const BUTTON_NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', 'D-pad Up', 'D-pad Down', 'D-pad Left', 'D-pad Right', 'Guide', 'Share'];

function settingsHtml() {
  const settings = controllerInput.getSettings();
  const mappings = Object.entries(REMAP_LABELS).map(([action, label]) => {
    const index = settings.mapping[action];
    return `<button class="remap-btn" type="button" data-remap="${action}">${label}: ${BUTTON_NAMES[index] || `BUTTON ${index}`} · REMAP</button>`;
  }).join('');
  return `<div class="controller-settings">
    <p class="note">STAGE 03 · CONTROLLER CONFIGURATION</p>
    <p id="controller-settings-status">${controllerInput.getStatus()}</p>
    <p>Connect an Xbox-compatible controller by USB or Bluetooth. Menu focus remains available with keyboard and mouse.</p>
    <div class="setting-row"><label for="controller-sensitivity">LOOK SENSITIVITY</label><input id="controller-sensitivity" type="range" min="0.35" max="2.5" step="0.05" value="${settings.sensitivity}"><output id="controller-sensitivity-value" class="setting-value">${settings.sensitivity.toFixed(2)}×</output></div>
    <div class="setting-row"><label for="controller-deadzone">STICK DEAD ZONE</label><input id="controller-deadzone" type="range" min="0.05" max="0.4" step="0.01" value="${settings.deadZone}"><output id="controller-deadzone-value" class="setting-value">${Math.round(settings.deadZone * 100)}%</output></div>
    <div class="setting-row"><label for="controller-vibration">VIBRATION</label><input id="controller-vibration" type="checkbox" ${settings.vibration ? 'checked' : ''}><span class="setting-value">${settings.vibration ? 'ON' : 'OFF'}</span></div>
    <h3>BUTTON MAPPING</h3><p>Choose a remap action, then press the controller button you want to assign.</p>
    <div class="remap-list">${mappings}</div>
    <p id="remap-hint" class="range-note">Default Xbox-compatible layout is active.</p>
  </div>`;
}

function loadoutEditorHtml() {
  const active = getActiveLoadout();
  const loadouts = getLoadouts();
  const weaponOptions = ids => ids.map(id => {
    const weapon = WEAPON_CATALOG.find(item=>item.id===id);
    return `<option value="${id}">${weapon?.name || id.toUpperCase()}</option>`;
  }).join('');
  const equipmentOptions = items => items.map(item=>`<option value="${item.id}">${item.name}</option>`).join('');
  const perkOptions = PERKS.map(perk=>`<option value="${perk.id}">${perk.name}</option>`).join('');
  return `<section class="loadout-editor">
    <p class="note">STAGE 12 · OPERATOR LOADOUTS</p>
    <p>Build three saved combat configurations. Select one as active before deploying. Changes save automatically to this browser profile.</p>
    <div class="loadout-grid">
      <div class="gunsmith-field"><label for="loadout-profile">LOADOUT PROFILE</label><select id="loadout-profile">${loadouts.map(item=>`<option value="${item.id}" ${item.id===active.id?'selected':''}>${item.name} LOADOUT${item.id===active.id?' · ACTIVE':''}</option>`).join('')}</select></div>
      <div class="gunsmith-field"><label for="loadout-primary">PRIMARY WEAPON</label><select id="loadout-primary">${weaponOptions(PRIMARY_WEAPON_IDS)}</select><small>Primary weapon slot · Y / Q switches to secondary.</small></div>
      <div class="gunsmith-field"><label for="loadout-secondary">SECONDARY WEAPON</label><select id="loadout-secondary">${weaponOptions(SECONDARY_WEAPON_IDS)}</select><small>Sidearm or close-range backup slot.</small></div>
      <div class="gunsmith-field"><label for="loadout-tactical">TACTICAL EQUIPMENT</label><select id="loadout-tactical">${equipmentOptions(TACTICAL_EQUIPMENT)}</select><small>LB on controller · G on keyboard.</small></div>
      <div class="gunsmith-field"><label for="loadout-lethal">LETHAL EQUIPMENT</label><select id="loadout-lethal">${equipmentOptions(LETHAL_EQUIPMENT)}</select><small>RB on controller · F on keyboard.</small></div>
      <div class="gunsmith-field"><label for="loadout-perk-0">PERK SLOT 1</label><select id="loadout-perk-0">${perkOptions}</select><small id="loadout-perk-0-effect"></small></div>
      <div class="gunsmith-field"><label for="loadout-perk-1">PERK SLOT 2</label><select id="loadout-perk-1">${perkOptions}</select><small id="loadout-perk-1-effect"></small></div>
      <div class="gunsmith-field"><label for="loadout-perk-2">PERK SLOT 3</label><select id="loadout-perk-2">${perkOptions}</select><small id="loadout-perk-2-effect"></small></div>
    </div>
    <div class="gunsmith-summary" id="loadout-summary" aria-live="polite"></div>
    <button class="btn" id="loadout-activate" type="button">SET THIS LOADOUT ACTIVE</button>
    <p class="range-note" id="loadout-status">Three independent configurations are saved locally.</p>
  </section>`;
}

function bindLoadoutEditor() {
  const profile = $('loadout-profile');
  if (!profile) return;
  const fields = ['primary','secondary','tactical','lethal'];
  function refresh() {
    const loadouts = getLoadouts();
    const current = loadouts.find(item=>item.id===profile.value) || loadouts[0];
    const active = getActiveLoadout();
    for(const field of fields) $(`loadout-${field}`).value=current[field];
    for(let index=0;index<3;index++){
      const id=current.perks[index];
      $(`loadout-perk-${index}`).value=id;
      $(`loadout-perk-${index}-effect`).textContent=PERKS.find(perk=>perk.id===id)?.description || '';
    }
    $('loadout-summary').innerHTML=`<b>${current.name} LOADOUT</b><span>PRIMARY ${WEAPON_CATALOG.find(item=>item.id===current.primary)?.name}</span><span>SECONDARY ${WEAPON_CATALOG.find(item=>item.id===current.secondary)?.name}</span><span>TACTICAL ${TACTICAL_EQUIPMENT.find(item=>item.id===current.tactical)?.name}</span><span>LETHAL ${LETHAL_EQUIPMENT.find(item=>item.id===current.lethal)?.name}</span><span>PERKS ${current.perks.map(id=>PERKS.find(perk=>perk.id===id)?.name).join(' · ')}</span>`;
    $('loadout-status').textContent=current.id===active.id?'ACTIVE LOADOUT · CHANGES APPLY ON NEXT DEPLOYMENT':'EDITING SAVED PROFILE · ACTIVATE TO USE IT';
    $('loadout-activate').textContent=current.id===active.id?'LOADOUT ALREADY ACTIVE':'SET THIS LOADOUT ACTIVE';
    $('loadout-activate').disabled=current.id===active.id;
  }
  profile.addEventListener('change',refresh);
  for(const field of fields){
    $(`loadout-${field}`).addEventListener('change',()=>{
      saveLoadout(profile.value,{[field]:$(`loadout-${field}`).value});
      refresh();
      toast('Loadout configuration saved');
    });
  }
  for(let index=0;index<3;index++){
    $(`loadout-perk-${index}`).addEventListener('change',()=>{
      const current=getLoadouts().find(item=>item.id===profile.value);
      const perks=[...current.perks];
      perks[index]=$(`loadout-perk-${index}`).value;
      saveLoadout(profile.value,{perks});
      refresh();
      toast('Perk configuration saved');
    });
  }
  $('loadout-activate').addEventListener('click',()=>{
    if(setActiveLoadout(profile.value)){
      refresh();
      toast('Active combat loadout updated');
    }
  });
  refresh();
}

function weaponsHtml() {
  const equipped = getEquippedWeapon();
  const options = WEAPON_CATALOG.map(item => `<option value="${item.id}" ${item.id === equipped ? 'selected' : ''}>${item.name}</option>`).join('');
  return `<div class="gunsmith">
    ${loadoutEditorHtml()}
    <p class="note">STAGE 05 · GUNSMITH WORKBENCH</p>
    <p>Configure original fictional energy equipment. Builds are saved to this browser profile and applied in the training range.</p>
    <div class="gunsmith-field"><label for="gunsmith-weapon">WEAPON PLATFORM</label><select id="gunsmith-weapon">${options}</select></div>
    <div class="gunsmith-grid">
      <div class="gunsmith-field"><label for="gunsmith-optic">TARGETING DISPLAY</label><select id="gunsmith-optic"></select><small id="gunsmith-optic-effect"></small></div>
      <div class="gunsmith-field"><label for="gunsmith-cell">ENERGY CELL</label><select id="gunsmith-cell"></select><small id="gunsmith-cell-effect"></small></div>
      <div class="gunsmith-field"><label for="gunsmith-module">SYSTEM MODULE</label><select id="gunsmith-module"></select><small id="gunsmith-module-effect"></small></div>
    </div>
    <div class="gunsmith-summary" id="gunsmith-summary" aria-live="polite"></div>
    <button class="btn" id="gunsmith-equip" type="button">EQUIP THIS BUILD</button>
    <p class="range-note" id="gunsmith-status">Changes save automatically. Equip selects the weapon for the next range deployment.</p>
  </div>`;
}

function bindGunsmith() {
  const weaponSelect = $('gunsmith-weapon');
  if (!weaponSelect) return;
  const slots = ['optic', 'cell', 'module'];
  function refresh() {
    const weaponId = weaponSelect.value;
    const weapon = WEAPON_CATALOG.find(item => item.id === weaponId);
    const build = getWeaponBuild(weaponId);
    for (const slot of slots) {
      const select = $(`gunsmith-${slot}`);
      select.innerHTML = GUNSMITH_OPTIONS[slot].map(option =>
        `<option value="${option.id}" ${option.id === build[slot] ? 'selected' : ''}>${option.name}</option>`
      ).join('');
      $(`gunsmith-${slot}-effect`).textContent = getBuildEffect(slot, build[slot]).description + ' · ' + getBuildEffect(slot, build[slot]).effect;
    }
    const magazine = weapon.magazineSize + (build.cell === 'expanded' ? 6 : 0);
    const interval = weapon.fireInterval * (build.module === 'pulse' ? 0.92 : 1);
    const reload = weapon.reloadDuration * (build.module === 'cycle' ? 0.85 : 1);
    const fov = build.optic === 'flux' ? weapon.aimFov - 4 : weapon.aimFov;
    $('gunsmith-summary').innerHTML = `<b>${weapon.name}</b><span>MAGAZINE ${magazine}</span><span>ENERGY CYCLE ${interval.toFixed(2)}s</span><span>RELOAD ${reload.toFixed(2)}s</span><span>AIM VIEW ${fov}°</span>`;
    $('gunsmith-status').textContent = weaponId === getEquippedWeapon()
      ? 'CURRENTLY EQUIPPED · BUILD SAVED AUTOMATICALLY'
      : 'BUILD SAVED · SELECT EQUIP THIS BUILD TO USE IT';
  }
  weaponSelect.addEventListener('change', refresh);
  for (const slot of slots) {
    const select = $(`gunsmith-${slot}`);
    select.addEventListener('change', () => {
      saveWeaponBuild(weaponSelect.value, slot, select.value);
      refresh();
      toast('Gunsmith configuration saved');
    });
  }
  $('gunsmith-equip').addEventListener('click', () => {
    if (setEquippedWeapon(weaponSelect.value, WEAPON_CATALOG.map(item => item.id))) {
      toast('Weapon equipped for next deployment');
      refresh();
    }
  });
  refresh();
}

const mapOptionsHtml = MAP_SELECT_OPTIONS.map(map => `<option value="${map.id}">${map.name} · ${map.theme || map.type}</option>`).join('');
const playHtml = () => `<p class="note">SELECT DEPLOYMENT</p><label class="map-picker-label" for="map-select">COMBAT MAP</label><select class="map-picker" id="map-select">${mapOptionsHtml}</select><p>Every combat mode is a solo match against computer-controlled opponents. Objective modes are BLUE team (you plus two AI teammates) against three RED AI opponents. Zombies is a separate endless survival arena with escalating waves.</p><button class="btn" id="enter-training" data-deploy-mode="training" type="button">TRAINING COMPOUND</button><button class="btn" id="enter-ffa" data-deploy-mode="ffa" type="button">FREE-FOR-ALL · 4 RIVALS</button><button class="btn" id="enter-tdm" data-deploy-mode="tdm" type="button">TEAM DEATHMATCH · 3v3</button><button class="btn" data-deploy-mode="domination" type="button">DOMINATION · 3 ZONES</button><button class="btn" data-deploy-mode="hardpoint" type="button">HARDPOINT · ROTATING ZONE</button><button class="btn" data-deploy-mode="kill-confirmed" type="button">KILL CONFIRMED · DOG TAGS</button><button class="btn" data-deploy-mode="king-of-hill" type="button">KING OF THE HILL · CENTRAL HOLD</button><button class="btn" data-deploy-mode="search-destroy" type="button">SEARCH AND DESTROY · 4 ROUND WINS</button><button class="btn" data-deploy-mode="gun-game" type="button">GUN GAME · 8 WEAPON TIERS</button><button class="btn" data-deploy-mode="zombies" type="button">ZOMBIES · ENDLESS SURVIVAL</button><p class="range-note">Capture and hold objectives to score. Search and Destroy has alternating attack/defend rounds, planting and defusing. Gun Game advances your weapon after each elimination. Zombies sends escalating enemy waves into the Quarantine Yard; survive as long as possible. WASD / LEFT STICK move · Mouse / RIGHT STICK look · RT / LEFT CLICK fire · LT / RIGHT CLICK aim · X reload / interact · R reload · E interact · Y / Q switch · LB / G tactical · RB / F lethal · MENU / ESC pause.</p>`;
const ITEMS = [
  ['PLAY', playHtml],
  ['WEAPONS', weaponsHtml],
  ['OPERATORS', () => stageNotice('16', 'Operator selection and appearance customization.')],
  ['SETTINGS', settingsHtml],
  ['PLAYER PROFILE', profileHtml],
  ['GAME INFORMATION', () => INFO],
  ['COPY ALL GAME CODE', null],
];

let index = 0;
let inPanel = false;
let panelFocus = 0;
let menuButtons = [];
let confirmOpen = false;
let confirmFocus = 0;
let settingsUnsubscribers = [];

export function setPlayHandler(handler) {
  playHandler = handler;
}

export function returnToMainMenu() {
  $('panel').classList.remove('active');
  $('menu').classList.add('active');
  $('range-pause').classList.remove('visible');
  document.body.classList.remove('playing');
  inPanel = false;
  focusMenu();
}

function render() {
  menuButtons.forEach((button, buttonIndex) => button.classList.toggle('sel', buttonIndex === index));
}

function focusMenu() {
  render();
  menuButtons[index]?.focus({ preventScroll: true });
}

function updateNavigationPrompts() {
  const gamepadActive = controllerInput?.connected && controllerInput.inputSource === 'controller';
  $('foot').textContent = gamepadActive
    ? 'v1.5.0 · STAGE 15 · D-PAD / LEFT STICK NAVIGATE · A SELECT · B BACK'
    : 'v1.2.0 · STAGE 12 · ↑↓ / W S NAVIGATE · ENTER SELECT · ESC BACK';
}

function panelFocusables() {
  const elements = [...$('panel-body').querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])')];
  elements.push($('back-btn'));
  return elements;
}

function focusPanel() {
  const items = panelFocusables();
  panelFocus = Math.max(0, Math.min(panelFocus, items.length - 1));
  items.forEach((element, i) => element.classList.toggle('controller-focus', i === panelFocus));
  const active = items[panelFocus];
  active?.focus({ preventScroll: true });
  active?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function adjustPanelFocus(delta) {
  const items = panelFocusables();
  const active = items[panelFocus];
  if (active?.tagName === 'SELECT') {
    const count = active.options.length;
    if (count) {
      active.selectedIndex = (active.selectedIndex + delta + count) % count;
      active.dispatchEvent(new Event('change', { bubbles: true }));
    }
    return;
  }
  if (active?.type === 'range') {
    const step = Number(active.step) || 1;
    active.value = String(Number(active.value) + delta * step);
    active.dispatchEvent(new Event('input', { bubbles: true }));
    return;
  }
  if (active?.type === 'checkbox') {
    active.checked = !active.checked;
    active.dispatchEvent(new Event('change', { bubbles: true }));
  }
}

function bindResetButton() {
  const reset = $('reset-save');
  if (reset) reset.onclick = openResetConfirmation;
}

function openResetConfirmation() {
  confirmOpen = true;
  confirmFocus = 0;
  const overlay = $('confirm-overlay');
  const buttons = [$('confirm-yes'), $('confirm-no')];
  overlay.classList.add('visible');
  buttons[0].onclick = () => closeResetConfirmation(true);
  buttons[1].onclick = () => closeResetConfirmation(false);
  buttons[confirmFocus].focus({ preventScroll: true });
}

function closeResetConfirmation(confirmed) {
  if (!confirmOpen) return;
  confirmOpen = false;
  $('confirm-overlay').classList.remove('visible');
  if (confirmed) {
    resetSave();
    $('panel-body').innerHTML = profileHtml();
    bindResetButton();
    toast('Save data reset');
  }
  focusPanel();
}

async function buildExport() {
  const c = CHECKPOINT;
  let out = `========== OPERATION ZERO PROJECT EXPORT ==========\n\nPROJECT VERSION: ${c.version}\nCURRENT_STAGE: ${c.currentStage}\nLAST_COMPLETED_STAGE: ${c.lastCompletedStage}\nLAST_COMPLETED_TASK: ${c.lastCompletedTask}\nNEXT_UNFINISHED_TASK: ${c.nextRequiredTask}\nNEXT_STAGE: ${c.nextStage}\n\nREBUILD: Serve from a static web server; no build step. Three.js is loaded from the import map. The menu backdrop and music are optional because those files were absent from the supplied export.\n\nSTRUCTURE:\n${PROJECT_FILES.join('\n')}\n\n========== PROJECT FILES ==========\n`;
  for (const file of PROJECT_FILES) {
    const response = await fetch(file, { cache: 'no-store' });
    if (!response.ok) throw new Error(`Could not read ${file} (${response.status})`);
    out += `\nFILE: ${file}\n${await response.text()}\n`;
  }
  out += `\n========== CHECKPOINT ==========\n\nCOMPLETED_FEATURES:\n- ${c.completed.join('\n- ')}\n\nINCOMPLETE_FEATURES:\n- ${c.incomplete.join('\n- ')}\n\nKNOWN_ISSUES:\n- ${c.knownIssues.join('\n- ')}\n\nLAST_VERIFIED_BUILD:\n- ${c.tests}\n\n========== END EXPORT ==========\n`;
  return out;
}

async function copyAllCode() {
  try {
    const text = await buildExport();
    try {
      await navigator.clipboard.writeText(text);
      toast(`Copied ${text.length.toLocaleString()} characters to the clipboard ✔`);
    } catch {
      const blob = new Blob([text], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'operation-zero-export.txt';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast('Clipboard unavailable: complete export downloaded as a file.');
    }
  } catch (error) {
    toast(`Export failed: ${error.message}`);
  }
}

function bindSettings() {
  for (const unsubscribe of settingsUnsubscribers) unsubscribe();
  settingsUnsubscribers = [];
  const sensitivity = $('controller-sensitivity');
  const deadZone = $('controller-deadzone');
  const vibration = $('controller-vibration');
  if (!sensitivity) return;
  sensitivity.addEventListener('input', () => {
    const value = Number(sensitivity.value);
    controllerInput.setSetting('sensitivity', value);
    $('controller-sensitivity-value').textContent = `${value.toFixed(2)}×`;
  });
  deadZone.addEventListener('input', () => {
    const value = Number(deadZone.value);
    controllerInput.setSetting('deadZone', value);
    $('controller-deadzone-value').textContent = `${Math.round(value * 100)}%`;
  });
  vibration.addEventListener('change', () => {
    controllerInput.setSetting('vibration', vibration.checked);
    vibration.nextElementSibling.textContent = vibration.checked ? 'ON' : 'OFF';
    if (vibration.checked) controllerInput.rumble(0.35, 90);
  });
  $('panel-body').querySelectorAll('[data-remap]').forEach(button => {
    button.addEventListener('click', () => {
      const action = button.dataset.remap;
      $('remap-hint').textContent = `PRESS A CONTROLLER BUTTON FOR ${REMAP_LABELS[action]}`;
      controllerInput.beginRemap(action);
    });
  });
  settingsUnsubscribers.push(controllerInput.on('remapping', ({ action }) => {
    const hint = $('remap-hint');
    if (hint) hint.textContent = `PRESS A CONTROLLER BUTTON FOR ${REMAP_LABELS[action]}`;
  }));
  settingsUnsubscribers.push(controllerInput.on('remapped', ({ action, index: buttonIndex, cancelled }) => {
    const hint = $('remap-hint');
    if (hint) hint.textContent = cancelled ? 'REMAP CANCELLED' : `${REMAP_LABELS[action]} ASSIGNED TO ${BUTTON_NAMES[buttonIndex] || `BUTTON ${buttonIndex}`}`;
    $('panel-body').querySelectorAll('[data-remap]').forEach(button => {
      const actionName = button.dataset.remap;
      const assigned = controllerInput.getSettings().mapping[actionName];
      button.textContent = `${REMAP_LABELS[actionName]}: ${BUTTON_NAMES[assigned] || `BUTTON ${assigned}`} · REMAP`;
    });
  }));
  settingsUnsubscribers.push(controllerInput.on('connection', () => {
    const status = $('controller-settings-status');
    if (status && $('panel-title').textContent === 'SETTINGS') status.textContent = controllerInput.getStatus();
  }));
}

function select(i) {
  index = i;
  blip(660);
  const [label, html] = ITEMS[i];
  if (!html) {
    copyAllCode();
    return;
  }
  $('panel-title').textContent = label;
  $('panel-body').innerHTML = html();
  if (label === 'SETTINGS') bindSettings();
  if (label === 'WEAPONS') { bindLoadoutEditor(); bindGunsmith(); }
  const deployButtons = [...$('panel-body').querySelectorAll('[data-deploy-mode]')];
  for (const deployButton of deployButtons) deployButton.onclick = () => {
    if (!playHandler) {
      toast('Game is still loading. Please try again.');
      return;
    }
    $('panel').classList.remove('active');
    $('menu').classList.remove('active');
    inPanel = false;
    playHandler(deployButton.dataset.deployMode, $('map-select')?.value || 'training');
  };
  bindResetButton();
  $('menu').classList.remove('active');
  $('panel').classList.add('active');
  inPanel = true;
  panelFocus = 0;
  focusPanel();
}

function back() {
  if (confirmOpen) {
    closeResetConfirmation(false);
    return;
  }
  if (controllerInput?.remappingAction) {
    controllerInput.cancelRemap();
    return;
  }
  blip(330);
  $('panel').classList.remove('active');
  $('menu').classList.add('active');
  inPanel = false;
  focusMenu();
}

export function initMenu(controller) {
  controllerInput = controller;
  menuButtons = ITEMS.map(([label], i) => {
    const button = document.createElement('button');
    button.className = 'btn';
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('mouseenter', () => { index = i; render(); });
    button.addEventListener('focus', () => { index = i; render(); });
    button.addEventListener('click', () => select(i));
    $('menu-list').appendChild(button);
    return button;
  });
  $('back-btn').onclick = back;
  $('panel-body').addEventListener('focusin', event => {
    const indexOfFocused = panelFocusables().indexOf(event.target);
    if (indexOfFocused >= 0) panelFocus = indexOfFocused;
  });
  $('back-btn').addEventListener('focus', () => {
    const items = panelFocusables();
    const backIndex = items.indexOf($('back-btn'));
    if (backIndex >= 0) panelFocus = backIndex;
  });
  render();

  addEventListener('keydown', event => {
    if (confirmOpen) {
      const buttons = [$('confirm-yes'), $('confirm-no')];
      if (event.key === 'Escape' || event.key === 'Backspace') { event.preventDefault(); closeResetConfirmation(false); }
      else if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Tab') {
        event.preventDefault();
        confirmFocus = (confirmFocus + (event.shiftKey || event.key === 'ArrowUp' ? -1 : 1) + buttons.length) % buttons.length;
        buttons[confirmFocus].focus({ preventScroll: true });
      } else if (event.key === 'Enter') { event.preventDefault(); buttons[confirmFocus].click(); }
      return;
    }
    if (inPanel) {
      if (event.key === 'Escape' || event.key === 'Backspace') { event.preventDefault(); back(); }
      if (event.key === 'ArrowDown' || event.key === 'Tab' && !event.shiftKey) { event.preventDefault(); panelFocus = (panelFocus + 1) % panelFocusables().length; focusPanel(); }
      if (event.key === 'ArrowUp' || event.key === 'Tab' && event.shiftKey) { event.preventDefault(); panelFocus = (panelFocus + panelFocusables().length - 1) % panelFocusables().length; focusPanel(); }
      if (event.key === 'ArrowLeft') adjustPanelFocus(-1);
      if (event.key === 'ArrowRight') adjustPanelFocus(1);
      if (event.key === 'Enter' && document.activeElement?.tagName === 'BUTTON') document.activeElement.click();
      return;
    }
    if (!$('menu').classList.contains('active')) return;
    if (['ArrowDown', 's', 'S'].includes(event.key)) { index = (index + 1) % ITEMS.length; blip(440); focusMenu(); }
    if (['ArrowUp', 'w', 'W'].includes(event.key)) { index = (index + ITEMS.length - 1) % ITEMS.length; blip(440); focusMenu(); }
    if (event.key === 'Enter') select(index);
  });

  controller.on('inputsource', updateNavigationPrompts);
  controller.on('connection', updateNavigationPrompts);
  updateNavigationPrompts();
  controller.on('navigate', delta => {
    if (confirmOpen) {
      const buttons = [$('confirm-yes'), $('confirm-no')];
      confirmFocus = (confirmFocus + delta + buttons.length) % buttons.length;
      buttons[confirmFocus].focus({ preventScroll: true });
      return;
    }
    if (inPanel && $('panel').classList.contains('active')) {
      const count = panelFocusables().length;
      panelFocus = (panelFocus + delta + count) % count;
      focusPanel();
      blip(440);
      return;
    }
    if ($('menu').classList.contains('active')) {
      index = (index + delta + ITEMS.length) % ITEMS.length;
      focusMenu();
      blip(440);
    }
  });
  controller.on('navigateHorizontal', delta => {
    if (inPanel && $('panel').classList.contains('active')) adjustPanelFocus(delta);
  });
  controller.on('buttonpress', ({ action }) => {
    if (confirmOpen) {
      if (action === 'jump') [$('confirm-yes'), $('confirm-no')][confirmFocus].click();
      if (action === 'crouch' || action === 'pause') closeResetConfirmation(false);
      return;
    }
    if (inPanel && $('panel').classList.contains('active')) {
      if (action === 'jump') {
        const active = panelFocusables()[panelFocus];
        if (active?.tagName === 'BUTTON') active.click();
        else if (active?.type === 'checkbox') {
          active.checked = !active.checked;
          active.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }
      if (action === 'crouch' || action === 'pause') back();
    } else if ($('menu').classList.contains('active') && action === 'jump') {
      select(index);
    }
  });
  focusMenu();
}
