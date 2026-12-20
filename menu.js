import { CHECKPOINT, PROJECT_FILES } from './checkpoint.js';
import { formatReleaseDiagnostics } from './release-diagnostics.js';
import { loadSave, resetSave, writeSave, getSaveRecoveryStatus, getSaveRecoveryData, getSavePersistenceStatus } from './saves.js';
import { normalizeReplaySettings, getReplayStorageReport, previewReplayCleanup, applyReplayCleanup, setReplayPinned, deleteReplayRecord, clearReplayHistory } from './replay-system.js';
import { normalizeMatchHistory } from './match-history.js';
import { buildCareerAnalytics } from './career-analytics.js';
import { PROGRESSION_REWARDS, getProgressionSnapshot, getUpcomingRewards, normalizeProgression, isWeaponUnlocked, isAttachmentUnlocked } from './progression-system.js';
import { WEAPON_CATALOG } from './weapon-system.js';
import { MAP_SELECT_OPTIONS } from './map-system.js';
import { getMapDiscoveries, normalizeMapDiscoveries } from './map-discovery-system.js';
import { GUNSMITH_OPTIONS, getWeaponBuild, saveWeaponBuild, getEquippedWeapon, setEquippedWeapon, getBuildEffect } from './gunsmith.js';
import { PRIMARY_WEAPON_IDS, SECONDARY_WEAPON_IDS, TACTICAL_EQUIPMENT, LETHAL_EQUIPMENT, PERKS, getLoadouts, getActiveLoadout, saveLoadout, setActiveLoadout } from './loadout-system.js';
import { audioSystem } from './audio-system.js';
import { getGraphicsSettings, setGraphicsSetting, applyHudScale, getAccessibilitySettings, getAccessibilitySaveStatus, setAccessibilitySetting, applyAccessibilitySettings } from './settings-system.js';
import { getAIDifficultySettings, setAIDifficulty } from './ai-settings.js';
import { KEYBOARD_ACTIONS, getKeyboardBindings, setKeyboardBinding, resetKeyboardBindings, beginKeyboardRemap, cancelKeyboardRemap, getKeyboardRemapping, formatKeyCode } from './keyboard-settings.js';
import { createZipArchive, loadProjectFiles } from './project-export.js';
import { OPERATORS, getSelectedOperator, setSelectedOperator } from './operator-system.js';
import { getZombieCareerMilestones, getZombieAnnexCampaignChapters, ZOMBIE_MATCH_MODIFIERS } from './zombie-progression.js';

const $ = id => document.getElementById(id);
let playHandler = null;
let replayHandler = null;
let controllerInput = null;

function blip(freq) {
  audioSystem.unlock();
  audioSystem.play(freq < 400 ? 'ui-back' : freq < 600 ? 'ui-move' : 'ui-select');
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
  const normalized = normalizeProgression(save);
  if (normalized.changed) writeSave(save);
  const profile = save.profile;
  const selectedOperator = getSelectedOperator(save);
  const mapIntel = normalizeMapDiscoveries(profile.mapIntelFound);
  const mapIntelRecords = getMapDiscoveries();
  const mapIntelRows = mapIntelRecords.map(item => {
    const recovered = mapIntel.includes(item.id);
    const status = recovered ? 'RECOVERED' : 'SEALED';
    return '<article class="map-intel-record ' + (recovered ? 'recovered' : 'sealed') + '" role="listitem" aria-label="' + item.mapId.toUpperCase() + ' intel, ' + status + '">' +
      '<header><strong>' + (recovered ? item.title : item.mapId.toUpperCase() + ' · UNRECOVERED FILE') + '</strong><span>' + status + '</span></header>' +
      '<small>' + item.name + '</small>' +
      (recovered ? '<p>' + item.text + '</p>' : '<p>Explore ' + item.mapId.toUpperCase() + ' and locate its hidden terminal to recover this record.</p>') +
      '</article>';
  }).join('');
  const progression = getProgressionSnapshot(save);
  const accuracy = profile.shots ? Math.round((profile.hits / profile.shots) * 100) : 0;
  const upcoming = getUpcomingRewards(save, 5);
  const rewardRows = upcoming.map(item => `<article class="progression-reward" role="listitem" aria-label="${item.name}, locked until player level ${item.level}"><span>LOCKED · LEVEL ${item.level}</span><b>${item.name}</b><small>${item.type.toUpperCase()} · ${item.description}</small></article>`).join('');
  const weapons = save.unlockedWeapons.map(id => WEAPON_CATALOG.find(item => item.id === id)?.name || id.toUpperCase()).join(' · ');
  const attachments = save.unlockedAttachments.map(id => ({flux:'FLUX OPTIC',expanded:'EXPANDED CELL',pulse:'PULSE CAPACITOR',cycle:'QUICK-CYCLE MODULE'}[id] || id.toUpperCase())).join(' · ');
  const achievementItems = PROGRESSION_REWARDS.filter(item => item.type === 'achievement').map(item => ({ ...item, unlocked: save.achievements.includes(item.id) }));
  const achievementRows = achievementItems.map(item => { const current = Math.min(item.level, progression.level); const percent = Math.round(current / item.level * 100); const state = item.unlocked ? 'UNLOCKED · AUTO-AWARDED' : 'LOCKED · REACH LEVEL ' + item.level; return `<article class="achievement-item ${item.unlocked ? 'unlocked' : 'locked'}" role="listitem" aria-label="${item.name}, ${state}"><header><strong>${item.name}</strong><span>${state}</span></header><small>${item.description}</small><div class="achievement-progress" role="progressbar" aria-label="${item.name} unlock progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}" aria-valuetext="${current} of ${item.level} player levels">${current} / ${item.level} LEVELS</div></article>`; }).join('');
  const rows = [['Eliminations', profile.kills], ['Deaths', profile.deaths || 0], ['Matches', profile.matches], ['Incomplete matches', profile.incompleteMatches || 0], ['Wins', profile.wins], ['Losses', profile.losses], ['Team Matches', profile.teamMatches || 0], ['Team Wins', profile.teamWins || 0], ['Team Losses', profile.teamLosses || 0], ['Team Draws', profile.teamDraws || 0], ['Objective Matches', profile.objectiveMatches || 0], ['Objective Wins', profile.objectiveWins || 0], ['Objective Losses', profile.objectiveLosses || 0], ['Objective Draws', profile.objectiveDraws || 0], ['Search & Destroy Matches', profile.searchDestroyMatches || 0], ['Search & Destroy Wins', profile.searchDestroyWins || 0], ['Gun Game Matches', profile.gunGameMatches || 0], ['Gun Game Wins', profile.gunGameWins || 0], ['Accuracy', `${accuracy}%`], ['Headshots', profile.headshots], ['Zombies eliminated', profile.zombieKills], ['Highest zombie wave', profile.highestWave], ['Zombies matches', profile.zombieMatches || 0], ['Zombies deaths', profile.zombieDeaths || 0], ['Zombies points earned', profile.zombiePointsEarned || 0], ['Zombies weapons purchased', profile.zombieWeaponsPurchased || 0], ['Zombies routes unlocked', profile.zombieDoorsUnlocked || 0], ['Zombies barricade repairs', profile.zombieBarricadesRepaired || 0], ['Special Zombies eliminated', profile.zombieSpecialKills || 0], ['Warden bosses defeated', profile.zombieBossesDefeated || 0], ['Achievements', save.achievements.length]];
  return `<section class="operator-profile-summary" aria-label="Selected operator profile" style="--operator-accent:${selectedOperator.accent}"><span>SELECTED OPERATOR</span><strong>${selectedOperator.name}</strong><small>${selectedOperator.callsign} · ${selectedOperator.role}</small></section>
  <section class="progression-card" role="region" aria-label="Player progression">
    <div class="progression-heading"><div><span>OPERATOR RANK</span><strong>${progression.rank}</strong></div><div class="progression-level"><span>LEVEL</span><strong>${progression.level}<small> / 50</small></strong></div></div>
    <div class="progression-xp-label"><span>${progression.maxLevel ? 'MAXIMUM RANK REACHED' : progression.levelXP.toLocaleString() + ' / ' + progression.nextLevelXP.toLocaleString() + ' XP'}</span><b>${progression.maxLevel ? 'MAX' : progression.remainingXP.toLocaleString() + ' XP TO NEXT LEVEL'}</b></div>
    <div class="progression-track" role="progressbar" aria-label="Player level progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(progression.progress*100)}" aria-valuetext="${progression.maxLevel ? 'Maximum level 50 reached' : progression.levelXP.toLocaleString() + ' of ' + progression.nextLevelXP.toLocaleString() + ' XP toward level ' + (progression.level + 1)}"><i aria-hidden="true" style="width:${Math.round(progression.progress*100)}%"></i></div>
    <p class="range-note">TOTAL XP: ${progression.xp.toLocaleString()} · NEXT RANK: ${progression.level >= 50 ? 'MAXIMUM' : (['FIELD OPERATIVE','SPECIALIST','VETERAN','ELITE','VANGUARD','COMMANDER','APEX'].find((rank,i)=>[5,10,15,20,30,40,50][i]>progression.level) || 'MAXIMUM')}</p>
  </section>
  <section class="progression-reward-list" role="region" aria-label="Upcoming progression rewards"><h3>NEXT UNLOCKS</h3>${rewardRows ? '<div class="progression-reward-items" role="list" aria-label="Locked upcoming rewards">' + rewardRows + '</div>' : '<p class="range-note" role="status">All progression rewards have been earned.</p>'}</section>
  <section class="progression-inventory" aria-label="Unlocked player collection"><h3>UNLOCKED ARSENAL</h3><p>${weapons || 'No weapons unlocked'}</p><h3>GUNSMITH OPTIONS</h3><p>${attachments || 'Standard configurations available'}</p></section>
  <section class="map-intel-collection" role="region" aria-label="Recovered map intelligence">
     <header><h3>MAP INTEL ARCHIVE</h3><strong>${mapIntel.length} / ${mapIntelRecords.length} FILES RECOVERED</strong></header>
     <div class="map-intel-records" role="list" aria-label="Map intelligence recovery records">${mapIntelRows}</div>
   </section>
   <section class="achievement-collection" role="region" aria-label="Player achievements"><h3>ACHIEVEMENTS</h3><p class="range-note" role="status" aria-live="polite" aria-atomic="true">${achievementItems.filter(item => item.unlocked).length} / ${achievementItems.length} ACHIEVEMENTS UNLOCKED</p>${achievementRows ? '<div class="achievement-list" role="list" aria-label="Achievement unlock states">' + achievementRows + '</div>' : '<p class="range-note">NO ACHIEVEMENTS ARE DEFINED IN THIS PROFILE VERSION.</p>'}</section>
  <h3 id="career-record-heading">COMBAT RECORD</h3><table class="career-statistics" aria-labelledby="career-record-heading"><caption class="sr-only">Career statistics across all supported game modes</caption><tbody>${rows.map(row => `<tr><th scope="row">${row[0]}</th><td><b>${row[1]}</b></td></tr>`).join('')}</tbody></table><br><p id="reset-save-warning" class="sr-only">Resetting replaces the current profile, career statistics, unlocks, saved settings and replay library with a new profile. This cannot be undone.</p><button class="btn" id="reset-save" type="button" aria-describedby="reset-save-warning">RESET SAVE DATA</button>`;
}
const INFO = `<b>CONTROLS:</b> WASD move · Mouse look · Shift sprint · Space jump · Esc pause · keyboard keys remappable in Settings. Xbox-compatible Gamepad API input is available in this build.<br><br>
<b>MODES:</b> Free-for-All, Team Deathmatch, Domination, Hardpoint, Kill Confirmed, King of the Hill, Search and Destroy, Gun Game, Zombies.<br><br>
<b>WEAPON CATEGORIES:</b> Assault rifles, SMGs, Shotguns, LMGs, Marksman rifles, Snipers, Pistols, Launchers, Melee.<br><br>
<b>AI:</b> Match agents are computer-controlled. Easy, Normal and Hard difficulty is selectable in Settings and applies to the next match; advanced tactics remain in development.<br><br>
<b>PROGRESSION:</b> Earn XP in every match and in Zombies. Reach up to Level 50, earn operator ranks, unlock weapon platforms and Gunsmith options, and collect milestone achievements.<br><br>
<b>VERSION:</b> ${CHECKPOINT.version} · <b>COMPLETED:</b> ${CHECKPOINT.lastCompletedStage} · <b>NEXT:</b> ${CHECKPOINT.nextStage}<br><b>DEPLOYMENT:</b> ${CHECKPOINT.deploymentStatus}<br><b>RELEASE STATUS:</b> ${CHECKPOINT.finalReleaseStatus}<br><br><h3>LOCAL DEVICE AND BROWSER CHECKS</h3><p>Run a non-destructive capability check for this browser. Physical controller, GPU, screen-reader and cross-device checks still require real hardware and human review.</p><button type="button" class="remap-btn" data-run-release-diagnostics>RUN LOCAL DIAGNOSTICS</button><pre id="release-diagnostics-output" role="status" aria-live="polite">Diagnostics have not been run in this session.</pre>`;

const REMAP_LABELS = {
  fire: 'FIRE / RT', aim: 'AIM / LT', jump: 'JUMP / A', crouch: 'CROUCH / B',
  reload: 'RELOAD / X', switchWeapon: 'SWITCH WEAPON / Y', tactical: 'TACTICAL / LB',
  lethal: 'LETHAL / RB', sprint: 'SPRINT / L3', melee: 'MELEE / R3', pause: 'PAUSE / MENU',
};
const BUTTON_NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', 'D-pad Up', 'D-pad Down', 'D-pad Left', 'D-pad Right', 'Guide', 'Share'];

function settingsHtml() {
  const settings = controllerInput.getSettings();
  const audio = audioSystem.getSettings();
  const graphics = getGraphicsSettings();
  const accessibility = getAccessibilitySettings();
  const aiSettings = getAIDifficultySettings();
  const keyboardBindings = getKeyboardBindings();
  const recoveryStatus = getSaveRecoveryStatus();
  const persistenceStatus = getSavePersistenceStatus();
  const persistenceText = persistenceStatus === 'saved' ? ' · LAST SAVE WRITE SUCCEEDED' : persistenceStatus === 'loaded' ? ' · LAST SAVE LOADED SUCCESSFULLY' : persistenceStatus === 'storage-unavailable' ? ' · BROWSER STORAGE UNAVAILABLE' : persistenceStatus === 'save-failed' ? ' · LAST SAVE FAILED' : persistenceStatus === 'verification-failed' ? ' · SAVE WRITE COULD NOT BE VERIFIED' : persistenceStatus === 'invalid-data' ? ' · SAVE DATA INVALID' : '';
  const recoveryText = (recoveryStatus === 'backup-restored' ? 'LAST VALID BACKUP RESTORED · ORIGINAL SOURCE PRESERVED' : recoveryStatus === 'source-preserved-new-profile' ? 'UNRECOGNIZED SAVE PRESERVED · A NEW PROFILE WAS CREATED' : recoveryStatus === 'storage-unavailable' ? 'BROWSER STORAGE UNAVAILABLE · PROGRESS MAY NOT PERSIST' : getSaveRecoveryData() ? 'ORIGINAL SAVE SOURCE PRESERVED · CURRENT PROFILE ACTIVE' : 'SAVE SYSTEM READY · AUTOMATIC BACKUPS ENABLED') + persistenceText;
  const recoveryButton = getSaveRecoveryData() ? '<p id="save-recovery-export-warning" class="sr-only">Downloads a copy of the preserved original save data. This does not replace or reset the current profile.</p><button class="remap-btn" id="save-recovery-export" type="button" aria-label="Download preserved original save data" aria-describedby="save-recovery-export-warning">DOWNLOAD PRESERVED ORIGINAL SAVE DATA</button>' : '';
  const mappings = Object.entries(REMAP_LABELS).map(([action, label]) => {
    const index = settings.mapping[action];
    return `<button class="remap-btn" type="button" data-remap="${action}">${label}: ${BUTTON_NAMES[index] || `BUTTON ${index}`} · REMAP</button>`;
  }).join('');
  const keyboardMappings = Object.entries(KEYBOARD_ACTIONS).map(([action, label]) => `<button class="remap-btn" type="button" data-key-remap="${action}">${label}: ${formatKeyCode(keyboardBindings[action])} · REMAP</button>`).join('');
  return `<div class="controller-settings">
    <p class="note">STAGE 20 · SAVING AND SETTINGS · COMPLETE</p>
    <h3>GRAPHICS</h3>
    <div class="setting-row"><label for="graphics-quality">RENDER QUALITY</label><select id="graphics-quality"><option value="low" ${graphics.quality === "low" ? "selected" : ""}>LOW · PERFORMANCE</option><option value="balanced" ${graphics.quality === "balanced" ? "selected" : ""}>BALANCED</option><option value="high" ${graphics.quality === "high" ? "selected" : ""}>HIGH · VISUAL QUALITY</option></select></div>
    <div class="setting-row"><label for="hud-scale">HUD SIZE</label><input id="hud-scale" type="range" min="0.8" max="1.2" step="0.05" value="${graphics.hudScale}"><output id="hud-scale-value" class="setting-value">${Math.round(graphics.hudScale * 100)}%</output></div>
    <div class="setting-row"><label for="weather-effects">DYNAMIC WEATHER EFFECTS</label><input id="weather-effects" type="checkbox" ${graphics.weatherEffects ? "checked" : ""}><output id="weather-effects-value" class="setting-value">${graphics.weatherEffects ? "ON" : "OFF"}</output></div>
    <div class="setting-row"><label for="weather-intensity">WEATHER INTENSITY</label><input id="weather-intensity" type="range" min="0" max="1.5" step="0.1" value="${graphics.weatherIntensity}"><output id="weather-intensity-value" class="setting-value">${Math.round(graphics.weatherIntensity * 100)}%</output></div>
    <div class="setting-row"><label for="ai-difficulty">AI DIFFICULTY</label><select id="ai-difficulty"><option value="easy" ${aiSettings.difficulty === "easy" ? "selected" : ""}>EASY</option><option value="normal" ${aiSettings.difficulty === "normal" ? "selected" : ""}>NORMAL</option><option value="hard" ${aiSettings.difficulty === "hard" ? "selected" : ""}>HARD</option></select></div><p class="range-note">Difficulty applies to computer-controlled match agents in the next match. Zombies keep their wave-defined archetype stats.</p>
    <h3>PLAYER SAVE</h3><p id="save-recovery-status" role="status" aria-live="polite" aria-atomic="true">${recoveryText}</p>${recoveryButton}
    <h3>AUDIO MIXER</h3>
    <p>Procedural gameplay sounds and low-level environmental ambience. Audio begins after your first click or key press.</p>
    <div class="setting-row"><label for="audio-master">MASTER VOLUME</label><input id="audio-master" type="range" min="0" max="1" step="0.05" value="${audio.master}"><output id="audio-master-value" class="setting-value">${Math.round(audio.master * 100)}%</output></div>
    <div class="setting-row"><label for="audio-effects">SOUND EFFECTS</label><input id="audio-effects" type="range" min="0" max="1" step="0.05" value="${audio.effects}"><output id="audio-effects-value" class="setting-value">${Math.round(audio.effects * 100)}%</output></div>
    <div class="setting-row"><label for="audio-ambience">ENVIRONMENT AMBIENCE</label><input id="audio-ambience" type="range" min="0" max="1" step="0.05" value="${audio.ambience}"><output id="audio-ambience-value" class="setting-value">${Math.round(audio.ambience * 100)}%</output></div>
    <div class="setting-row"><label for="audio-music">MUSIC CHANNEL</label><input id="audio-music" type="range" min="0" max="1" step="0.05" value="${audio.music}"><output id="audio-music-value" class="setting-value">${Math.round(audio.music * 100)}%</output></div>
    <div class="setting-row"><label for="audio-dialogue">DIALOGUE CHANNEL</label><input id="audio-dialogue" type="range" min="0" max="1" step="0.05" value="${audio.dialogue}"><output id="audio-dialogue-value" class="setting-value">${Math.round(audio.dialogue * 100)}%</output></div>
    <p class="range-note">Original looping menu, standard-match and Zombies soundtracks crossfade between scenes. Dialogue has a separate volume channel; recorded voice acting is not included.</p>
    <div class="setting-row"><label for="audio-muted">MUTE ALL AUDIO</label><input id="audio-muted" type="checkbox" ${audio.muted ? 'checked' : ''}><span class="setting-value">${audio.muted ? 'ON' : 'OFF'}</span></div>
    <button class="remap-btn" id="audio-preview" type="button">PREVIEW WEAPON SOUND</button>
    <p id="audio-settings-status" class="range-note" role="status" aria-live="polite" aria-atomic="true">Audio changes apply immediately. Important cue captions remain visible when audio is muted.</p>
    <h3>ACCESSIBILITY</h3>
    <p>These preferences are saved locally and applied across the menu, HUD, and cinematic interface.</p>
    <p id="accessibility-settings-status" class="range-note" role="status" aria-live="polite" aria-atomic="true">Subtitle and display preferences apply immediately and are saved locally when browser storage is available.</p>
    <div class="setting-row"><label for="access-color-vision">COLOR-VISION FILTER</label><select id="access-color-vision"><option value="normal" ${accessibility.colorVision === 'normal' ? 'selected' : ''}>STANDARD</option><option value="protanopia" ${accessibility.colorVision === 'protanopia' ? 'selected' : ''}>PROTANOPIA FILTER</option><option value="deuteranopia" ${accessibility.colorVision === 'deuteranopia' ? 'selected' : ''}>DEUTERANOPIA FILTER</option><option value="tritanopia" ${accessibility.colorVision === 'tritanopia' ? 'selected' : ''}>TRITANOPIA FILTER</option></select></div>
    <div class="setting-row"><label for="access-high-contrast">HIGH-CONTRAST INTERFACE</label><input id="access-high-contrast" type="checkbox" ${accessibility.highContrast ? 'checked' : ''}><span class="setting-value">${accessibility.highContrast ? 'ON' : 'OFF'}</span></div>
    <div class="setting-row"><label for="access-text-scale">INTERFACE TEXT SIZE</label><input id="access-text-scale" type="range" min="0.85" max="1.5" step="0.05" value="${accessibility.textScale}"><output id="access-text-scale-value" class="setting-value">${Math.round(accessibility.textScale * 100)}%</output></div>
    <div class="setting-row"><label for="access-subtitle-scale">SUBTITLE SIZE</label><input id="access-subtitle-scale" type="range" min="0.8" max="1.8" step="0.05" value="${accessibility.subtitleScale}"><output id="access-subtitle-scale-value" class="setting-value">${Math.round(accessibility.subtitleScale * 100)}%</output></div>
    <div class="setting-row"><label for="access-subtitle-background">SUBTITLE BACKGROUND</label><input id="access-subtitle-background" type="checkbox" ${accessibility.subtitleBackground ? 'checked' : ''}><span class="setting-value">${accessibility.subtitleBackground ? 'ON' : 'OFF'}</span></div>
    <div class="setting-row"><label for="access-subtitle-contrast">SUBTITLE CONTRAST</label><select id="access-subtitle-contrast"><option value="standard" ${accessibility.subtitleContrast === 'standard' ? 'selected' : ''}>STANDARD</option><option value="high" ${accessibility.subtitleContrast === 'high' ? 'selected' : ''}>HIGH</option></select></div>
    <div class="setting-row"><label for="access-reduced-motion">REDUCE INTERFACE MOTION</label><input id="access-reduced-motion" type="checkbox" ${accessibility.reducedMotion ? 'checked' : ''}><span class="setting-value">${accessibility.reducedMotion ? 'ON' : 'OFF'}</span></div>
    <div class="setting-row"><label for="access-reduced-camera">REDUCE CAMERA MOTION</label><input id="access-reduced-camera" type="checkbox" ${accessibility.reducedCameraMotion ? 'checked' : ''}><span class="setting-value">${accessibility.reducedCameraMotion ? 'ON' : 'OFF'}</span></div>
    <div class="setting-row"><label for="access-reduced-shake">REDUCE SCREEN SHAKE</label><input id="access-reduced-shake" type="checkbox" ${accessibility.reducedScreenShake ? 'checked' : ''}><span class="setting-value">${accessibility.reducedScreenShake ? 'ON' : 'OFF'}</span></div>
    <p class="range-note">Color-vision filters are visual approximations applied to the 3D view. No camera-shake effect is currently used; the reduction preference disables any marked interface shake effect.</p>
    <h3>KEYBOARD CONFIGURATION</h3>
    <p>Choose REMAP, then press the key you want to use. Duplicate assignments are blocked. Press Escape to cancel a remap.</p>
    <div class="remap-list">${keyboardMappings}</div>
    <button class="remap-btn" id="keyboard-reset" type="button">RESTORE DEFAULT KEYBOARD CONTROLS</button>
    <p id="keyboard-remap-hint" class="range-note">Default keyboard layout is active.</p>
    <h3>CONTROLLER CONFIGURATION</h3>
    <p id="controller-settings-status">${controllerInput.getStatus()}</p>
    <p>Connect an Xbox-compatible controller by USB or Bluetooth. Menu focus remains available with keyboard and mouse.</p>
    <div class="setting-row"><label for="controller-sensitivity">LOOK SENSITIVITY</label><input id="controller-sensitivity" type="range" min="0.35" max="2.5" step="0.05" value="${settings.sensitivity}"><output id="controller-sensitivity-value" class="setting-value">${settings.sensitivity.toFixed(2)}×</output></div>
    <div class="setting-row"><label for="controller-deadzone">STICK DEAD ZONE</label><input id="controller-deadzone" type="range" min="0.05" max="0.4" step="0.01" value="${settings.deadZone}"><output id="controller-deadzone-value" class="setting-value">${Math.round(settings.deadZone * 100)}%</output></div>
    <div class="setting-row"><label for="controller-vibration">VIBRATION</label><input id="controller-vibration" type="checkbox" ${settings.vibration ? 'checked' : ''}><span class="setting-value">${settings.vibration ? 'ON' : 'OFF'}</span></div>
    <div class="setting-row"><label for="controller-invert-y">INVERT VERTICAL LOOK</label><input id="controller-invert-y" type="checkbox" ${settings.invertY ? 'checked' : ''}><span class="setting-value">${settings.invertY ? 'ON' : 'OFF'}</span></div>
    <h3>BUTTON MAPPING</h3><p>Choose a remap action, then press the controller button you want to assign.</p>
    <div class="remap-list">${mappings}</div>
    <p id="remap-hint" class="range-note">Default Xbox-compatible layout is active.</p>
  </div>`;
}

function loadoutEditorHtml() {
  const active = getActiveLoadout();
  const loadouts = getLoadouts();
  const save = loadSave();
  const progression = normalizeProgression(save);
  if (progression.changed) writeSave(save);
  const weaponOptions = ids => ids.filter(id => isWeaponUnlocked(save, id)).map(id => {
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
  const save = loadSave();
  const progression = normalizeProgression(save);
  if (progression.changed) writeSave(save);
  const options = WEAPON_CATALOG.filter(item => isWeaponUnlocked(save, item.id)).map(item => `<option value="${item.id}" ${item.id === equipped ? 'selected' : ''}>${item.name}</option>`).join('');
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

function operatorHtml() {
  const selected = getSelectedOperator();
  const filters = ['ALL', 'COMMAND', 'RECON', 'SUPPORT', 'STEALTH', 'MOBILITY'];
  const filterButtons = filters.map((filter, index) => '<button class="operator-filter' + (index === 0 ? ' selected' : '') + '" type="button" data-operator-filter="' + filter.toLowerCase() + '" aria-pressed="' + String(index === 0) + '">' + filter + '</button>').join('');
  const cards = OPERATORS.map(operator => {
    const active = operator.id === selected.id;
    return '<button class="operator-card ' + (active ? 'selected' : '') + '" type="button" data-operator-id="' + operator.id + '" data-operator-role="' + operator.role.toLowerCase() + '" aria-pressed="' + String(active) + '" style="--operator-accent:' + operator.accent + '">' +
      '<span class="operator-sigil" aria-hidden="true">' + operator.name.slice(0, 1) + '</span>' +
      '<span class="operator-card-copy"><strong>' + operator.name + '</strong><small>' + operator.callsign + ' · ' + operator.role + '</small><em>' + operator.description + '</em></span>' +
      '<span class="operator-selected-mark" aria-hidden="true">✓</span></button>';
  }).join('');
  return '<section class="operator-customization" aria-labelledby="operator-section-title"><p class="note">SELECT YOUR OPERATOR</p>' +
    '<h2 id="operator-section-title">OPERATOR ROSTER</h2><p>Choose an original Operation Zero operator identity. Selection is cosmetic and is saved to this browser profile.</p>' +
    '<div class="operator-filter-bar" role="group" aria-label="Filter operators by role" aria-controls="operator-roster-list">' + filterButtons + '</div>' +
    '<div class="operator-grid" id="operator-roster-list" role="group" aria-label="Available operators">' + cards + '</div>' +
    '<p id="operator-selection-status" class="range-note" role="status" aria-live="polite" aria-atomic="true"></p></section>';
}

function bindOperators() {
  const root = $('panel-body');
  const cards = [...root.querySelectorAll('[data-operator-id]')];
  const filters = [...root.querySelectorAll('[data-operator-filter]')];
  const status = $('operator-selection-status');
  let activeFilter = 'all';
  const refresh = (announce = true) => {
    const selected = getSelectedOperator();
    document.documentElement.style.setProperty('--operator-accent', selected.accent);
    let visible = 0;
    for (const card of cards) {
      const active = card.dataset.operatorId === selected.id;
      const shown = activeFilter === 'all' || card.dataset.operatorRole === activeFilter;
      card.classList.toggle('selected', active);
      card.setAttribute('aria-pressed', String(active));
      card.hidden = !shown;
      if (shown) visible++;
    }
    for (const filter of filters) {
      const active = filter.dataset.operatorFilter === activeFilter;
      filter.classList.toggle('selected', active);
      filter.setAttribute('aria-pressed', String(active));
    }
    if (status && announce) status.textContent = (activeFilter === 'all' ? 'ALL ROLES' : activeFilter.toUpperCase()) + ' · ' + visible + ' OPERATORS SHOWN · SELECTED: ' + selected.name + ' · ' + selected.callsign;
  };
  for (const card of cards) {
    card.addEventListener('click', () => {
      if (!setSelectedOperator(card.dataset.operatorId)) return;
      refresh();
      toast(getSelectedOperator().name + ' selected');
    });
  }
  for (const filter of filters) {
    filter.addEventListener('click', () => {
      activeFilter = filter.dataset.operatorFilter;
      refresh();
    });
  }
  refresh();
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
      const save = loadSave();
      select.innerHTML = GUNSMITH_OPTIONS[slot].filter(option => isAttachmentUnlocked(save, option.id)).map(option =>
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

const DEPLOY_MODE_OPTIONS = Object.freeze([
  { id: 'training', label: 'TRAINING COMPOUND', description: 'Open the guided practice compound to learn controls, movement and the interface.' },
  { id: 'ffa', label: 'FREE-FOR-ALL · 4 RIVALS', description: 'Solo match against four AI rivals; each participant competes for the highest individual score.' },
  { id: 'tdm', label: 'TEAM DEATHMATCH · 3v3', description: 'Blue and Red AI teams compete for the highest team score.' },
  { id: 'domination', label: 'DOMINATION · 3 ZONES', description: 'Capture and hold three marked zones to build team score.' },
  { id: 'hardpoint', label: 'HARDPOINT · ROTATING ZONE', description: 'Compete to control a single active zone as its location rotates.' },
  { id: 'kill-confirmed', label: 'KILL CONFIRMED · DOG TAGS', description: 'Collect confirmation tags after eliminations and deny the opposing team its tags.' },
  { id: 'king-of-hill', label: 'KING OF THE HILL · CENTRAL HOLD', description: 'Hold the central control area to accumulate team score.' },
  { id: 'search-destroy', label: 'SEARCH AND DESTROY · 4 ROUND WINS', description: 'Round-based objective mode with alternating objectives and a match decided by round wins.' },
  { id: 'gun-game', label: 'GUN GAME · 8 WEAPON TIERS', description: 'Advance through eight fictional equipment tiers as match score is earned.' },
  { id: 'zombies', label: 'ZOMBIES · ENDLESS SURVIVAL', description: 'Survive escalating hostile waves in the Quarantine Yard; the selected modifier changes run conditions.' },
]);
const mapOptionsHtml = MAP_SELECT_OPTIONS.map(map => `<option value="${map.id}">${map.name} · ${map.type}</option>`).join('');
const deployModeButtonsHtml = DEPLOY_MODE_OPTIONS.map(mode => `<button class="btn" data-deploy-mode="${mode.id}" type="button" aria-label="Launch ${mode.label.toLowerCase()}" aria-describedby="mode-description-${mode.id}">${mode.label}</button><span class="sr-only" id="mode-description-${mode.id}">${mode.description}</span>`).join('');
const playHtml = () => `<section class="deployment-selection" aria-labelledby="deployment-selection-title"><h2 id="deployment-selection-title" class="sr-only">Match deployment selection</h2><p class="note">SELECT DEPLOYMENT</p><label class="map-picker-label" for="map-select">COMBAT MAP</label><select class="map-picker" id="map-select" aria-describedby="map-selection-status">${mapOptionsHtml}</select><p class="map-selection-status" id="map-selection-status" role="status" aria-live="polite" aria-atomic="true">${MAP_SELECT_OPTIONS[0].name} · ${MAP_SELECT_OPTIONS[0].description}</p><p>Every combat mode is a solo match against computer-controlled opponents. Objective modes are BLUE team (you plus two AI teammates) against three RED AI opponents. Zombies is a separate endless survival arena with escalating waves.</p><div class="deployment-mode-group" role="group" aria-label="Available game modes">${deployModeButtonsHtml}</div><label class="map-picker-label" for="zombie-modifier">ZOMBIES MATCH MODIFIER</label><select class="map-picker" id="zombie-modifier" aria-describedby="zombie-modifier-description">${ZOMBIE_MATCH_MODIFIERS.map(item => `<option value="${item.id}">${item.name}</option>`).join('')}</select><p class="modifier-description" id="zombie-modifier-description" role="status" aria-live="polite" aria-atomic="true">${ZOMBIE_MATCH_MODIFIERS[0].description}</p><p class="range-note">Capture and hold objectives to score. Search and Destroy uses alternating objective rounds. Gun Game advances through weapon tiers. Zombies sends escalating enemy waves into the Quarantine Yard; survive as long as possible. WASD / LEFT STICK move · Mouse / RIGHT STICK look · RT / LEFT CLICK fire · LT / RIGHT CLICK aim · X reload / interact · R reload · E interact · Y / Q switch · LB / G tactical · RB / F lethal · MENU / ESC pause.</p></section>`;


function zombiesCareerHtml() {
  const save = loadSave();
  const profile = save.profile || {};
  const history = (Array.isArray(save.zombieMatchHistory) ? save.zombieMatchHistory : [])
    .map((record, index) => ({ record, index, timestamp: Date.parse(record?.playedAt) || 0 }))
    .sort((a, b) => b.timestamp - a.timestamp || b.index - a.index);
  const number = value => Math.max(0, Math.floor(Number(value) || 0));
  const duration = value => {
    const seconds = number(value);
    return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  };
  const dateLabel = timestamp => {
    if (!timestamp) return 'DATE UNAVAILABLE';
    try { return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(timestamp); }
    catch { return new Date(timestamp).toISOString(); }
  };
  const annexChapters = getZombieAnnexCampaignChapters(save);
  const annexChapterTotals = profile.zombieCareerTotals || {};
  const completedChapterIds = new Set(Array.isArray(profile.zombieAnnexCampaignChapters) ? profile.zombieAnnexCampaignChapters : []);
  const chapterRows = annexChapters.map(chapter => {
    const ready = Object.entries(chapter.requirements).every(([key, target]) => number(annexChapterTotals[key]) >= target);
    const prerequisiteMet = !chapter.requiresChapter || completedChapterIds.has(chapter.requiresChapter);
    const state = chapter.completed ? 'COMPLETE · XP AWARDED' : !prerequisiteMet ? 'LOCKED · PREVIOUS CHAPTER REQUIRED' : ready ? 'READY · AUTO-AWARD ON CAREER RECORD' : 'IN PROGRESS';
    const progressItems = Object.entries(chapter.requirements).map(([key, target]) => {
      const label = key.replace(/([A-Z])/g, ' $1').replaceAll('_', ' ').toUpperCase();
      const current = Math.min(target, number(annexChapterTotals[key]));
      const percent = Math.round(current / target * 100);
      return '<div><dt>' + label + '</dt><dd><span>' + current + ' / ' + target + '</span><div class="zombie-chapter-progress" role="progressbar" aria-label="' + chapter.title + ' ' + label + ' requirement" aria-valuemin="0" aria-valuemax="' + target + '" aria-valuenow="' + current + '" aria-valuetext="' + current + ' of ' + target + ' required"><i aria-hidden="true" style="width:' + percent + '%"></i></div></dd></div>';
    }).join('');
    const chapterPercent = Object.entries(chapter.requirements).length ? Math.min(...Object.entries(chapter.requirements).map(([key, target]) => Math.round(Math.min(target, number(annexChapterTotals[key])) / target * 100))) : 0;
    return '<article role="listitem" class="zombie-campaign-chapter ' + (chapter.completed ? 'complete' : 'locked') + '" aria-label="' + chapter.title + ', ' + state + '"><header><span>' + state + '</span><b>+' + chapter.rewardXP.toLocaleString() + ' XP</b></header><h4>' + chapter.title + '</h4><p>' + chapter.description + '</p><div class="zombie-chapter-overall" role="progressbar" aria-label="' + chapter.title + ' overall requirements" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + chapterPercent + '" aria-valuetext="' + chapterPercent + ' percent of chapter requirements complete">' + chapterPercent + '% REQUIREMENTS COMPLETE</div><dl>' + progressItems + '</dl><blockquote>' + (chapter.intelRecovered ? chapter.intel : 'STORY INTEL SEALED · COMPLETE THIS CHAPTER TO RECOVER ITS RECORD.') + '</blockquote></article>';
  }).join('');
  const milestones = getZombieCareerMilestones(save);
  const unlockedMilestones = milestones.filter(item => item.unlocked);
  const annexCosmeticNames = { 'annex-command-patch': 'ANNEX COMMAND PATCH', 'vent-warden-emblem': 'VENT WARDEN EMBLEM', 'annex-strategist-crest': 'ANNEX STRATEGIST CREST', 'quarantine-legend-banner': 'QUARANTINE LEGEND BANNER' };
  const annexCosmetics = (Array.isArray(profile.zombieAnnexCampaignCosmetics) ? profile.zombieAnnexCampaignCosmetics : []).filter(id => Object.hasOwn(annexCosmeticNames, id));
  const bests = [
    ['HIGHEST WAVE', number(profile.highestWave)],
    ['MOST KILLS', number(profile.zombieBestKills)],
    ['LONGEST SURVIVAL', duration(profile.zombieBestSurvivalSeconds)],
    ['MOST POINTS EARNED', number(profile.zombieBestPoints).toLocaleString()],
  ];
  const modifierStats = ZOMBIE_MATCH_MODIFIERS.map(modifier => {
    const stats = profile.zombieModifierStats?.[modifier.id] || {};
    return { modifier, matches: number(stats.matches), highestWave: number(stats.highestWave), bestKills: number(stats.bestKills), bestSurvivalSeconds: number(stats.bestSurvivalSeconds), totalKills: number(stats.totalKills), totalXP: number(stats.totalXP), secretsFound: number(stats.secretsFound), secretPointsEarned: number(stats.secretPointsEarned), sectorsUnlocked: number(stats.sectorsUnlocked), sectorObjectivesCompleted: number(stats.sectorObjectivesCompleted), annexUpgradesPurchased: number(stats.annexUpgradesPurchased), annexContractsCompleted: number(stats.annexContractsCompleted), annexContractPoints: number(stats.annexContractPoints), annexMissionsCompleted: number(stats.annexMissionsCompleted), annexMissionVariants: stats.annexMissionVariants || {}, annexOperationsStarted: number(stats.annexOperationsStarted), annexOperationsCompleted: number(stats.annexOperationsCompleted), annexOperationPoints: number(stats.annexOperationPoints), annexOperationVariants: stats.annexOperationVariants || {}, annexSurgesCompleted: number(stats.annexSurgesCompleted), annexSurgeExposureDamage: number(stats.annexSurgeExposureDamage), annexSurgePoints: number(stats.annexSurgePoints), annexFormationsTriggered: number(stats.annexFormationsTriggered), annexFormationsCleared: number(stats.annexFormationsCleared), annexFormationHostilesEliminated: number(stats.annexFormationHostilesEliminated), annexFormationBonusPoints: number(stats.annexFormationBonusPoints), annexAdaptiveEvents: number(stats.annexAdaptiveEvents), annexAdaptiveHostiles: number(stats.annexAdaptiveHostiles), annexAdaptiveChallengesCompleted: number(stats.annexAdaptiveChallengesCompleted), annexAdaptiveChallengesExpired: number(stats.annexAdaptiveChallengesExpired), annexAdaptiveRewardPoints: number(stats.annexAdaptiveRewardPoints), annexEventContractsAccepted: number(stats.annexEventContractsAccepted), annexEventContractsCompleted: number(stats.annexEventContractsCompleted), annexEventContractPoints: number(stats.annexEventContractPoints), annexEventContractCompletions: stats.annexEventContractCompletions || {}, annexTacticalOperationsStarted: number(stats.annexTacticalOperationsStarted), annexTacticalOperationsCompleted: number(stats.annexTacticalOperationsCompleted), annexTacticalOperationPoints: number(stats.annexTacticalOperationPoints), annexTacticalOperationCompletions: stats.annexTacticalOperationCompletions || {}, annexMissionPoints: number(stats.annexMissionPoints), annexMasteryRewards: number(stats.annexMasteryRewards), annexEliteCycles: number(stats.annexEliteCycles), annexElitePoints: number(stats.annexElitePoints), annexMasteryCosmetics: number(stats.annexMasteryCosmetics), sectorDefenseWins: number(stats.sectorDefenseWins), sectorsControlled: number(stats.sectorsControlled), sectorControlPoints: number(stats.sectorControlPoints) };
  });
  const modifierRows = modifierStats.map(({ modifier, matches, highestWave, bestKills, bestSurvivalSeconds, totalKills, totalXP, secretsFound, secretPointsEarned, sectorsUnlocked, sectorObjectivesCompleted, annexUpgradesPurchased, annexContractsCompleted, annexContractPoints, annexMissionsCompleted, annexMissionVariants, annexOperationsStarted, annexOperationsCompleted, annexOperationPoints, annexOperationVariants, annexSurgesCompleted, annexSurgeExposureDamage, annexSurgePoints, annexFormationsTriggered, annexFormationsCleared, annexFormationHostilesEliminated, annexFormationBonusPoints, annexAdaptiveEvents, annexAdaptiveHostiles, annexAdaptiveChallengesCompleted, annexAdaptiveChallengesExpired, annexAdaptiveRewardPoints, annexEventContractsAccepted, annexEventContractsCompleted, annexEventContractPoints, annexEventContractCompletions, annexTacticalOperationsStarted, annexTacticalOperationsCompleted, annexTacticalOperationPoints, annexTacticalOperationCompletions, annexMissionPoints, annexMasteryRewards, annexEliteCycles, annexElitePoints, annexMasteryCosmetics, sectorDefenseWins, sectorsControlled, sectorControlPoints }) => `
    <article class="zombie-modifier-stat" role="listitem">
      <header><strong>${modifier.name}</strong><span>${matches} RUN${matches === 1 ? '' : 'S'}</span></header>
      <div><span>BEST WAVE</span><b>${highestWave}</b></div>
      <div><span>BEST KILLS</span><b>${bestKills}</b></div>
      <div><span>LONGEST RUN</span><b>${duration(bestSurvivalSeconds)}</b></div>
      <div><span>TOTAL KILLS</span><b>${totalKills.toLocaleString()}</b></div>
      <div><span>CAREER XP</span><b>${totalXP.toLocaleString()}</b></div>
      <div><span>SECRETS FOUND</span><b>${secretsFound}</b></div>
      <div><span>SECRET POINTS</span><b>${secretPointsEarned.toLocaleString()}</b></div>
      <div><span>SECTORS OPENED</span><b>${sectorsUnlocked}</b></div>
      <div><span>OBJECTIVES COMPLETE</span><b>${sectorObjectivesCompleted}</b></div>
      <div><span>DEFENSE WINS</span><b>${sectorDefenseWins}</b></div>
      <div><span>SECTORS CONTROLLED</span><b>${sectorsControlled}</b></div>
      <div><span>CONTROL POINTS</span><b>${sectorControlPoints.toLocaleString()}</b></div>
      <div><span>ANNEX UPGRADES</span><b>${annexUpgradesPurchased}</b></div>
      <div><span>RECOVERY CONTRACTS</span><b>${annexContractsCompleted}</b></div>
      <div><span>ANNEX MISSIONS</span><b>${annexMissionsCompleted}</b></div>
      <div><span>VARIANT RUNS</span><b>${Object.values(annexMissionVariants || {}).reduce((total, count) => total + number(count), 0)}</b></div>
      <div><span>OPERATION CHAINS</span><b>${annexOperationsCompleted} / ${annexOperationsStarted}</b></div>
      <div><span>CHAIN POINTS</span><b>${annexOperationPoints.toLocaleString()}</b></div>
      <div><span>CHAIN VARIANTS</span><b>${Object.values(annexOperationVariants || {}).reduce((total, count) => total + number(count), 0)}</b></div>
      <div><span>CONTAINMENT SURGES</span><b>${annexSurgesCompleted}</b></div>
      <div><span>SURGE EXPOSURE</span><b>${annexSurgeExposureDamage}</b></div>
      <div><span>SURGE REWARDS</span><b>${annexSurgePoints.toLocaleString()}</b></div>
      <div><span>FORMATIONS CLEARED</span><b>${annexFormationsCleared} / ${annexFormationsTriggered}</b></div>
      <div><span>FORMATION HOSTILES</span><b>${annexFormationHostilesEliminated}</b></div>
      <div><span>FORMATION BONUS</span><b>${annexFormationBonusPoints.toLocaleString()}</b></div>
      <div><span>ADAPTIVE EVENTS</span><b>${annexAdaptiveEvents}</b></div>
      <div><span>ADAPTIVE HOSTILES</span><b>${annexAdaptiveHostiles}</b></div>
      <div><span>ADAPTIVE CHALLENGES</span><b>${annexAdaptiveChallengesCompleted} / ${annexAdaptiveEvents}</b></div>
      <div><span>ADAPTIVE CHALLENGE POINTS</span><b>${annexAdaptiveRewardPoints.toLocaleString()}</b></div>
      <div><span>EVENT CONTRACTS</span><b>${annexEventContractsCompleted} / ${annexEventContractsAccepted}</b></div>
      <div><span>EVENT CONTRACT POINTS</span><b>${annexEventContractPoints.toLocaleString()}</b></div>
      <div><span>CONTRACT TYPES</span><b>${Object.values(annexEventContractCompletions || {}).reduce((total, count) => total + number(count), 0)}</b></div>
      <div><span>TACTICAL OPERATIONS</span><b>${annexTacticalOperationsCompleted} / ${annexTacticalOperationsStarted}</b></div>
      <div><span>TACTICAL OPERATION POINTS</span><b>${annexTacticalOperationPoints.toLocaleString()}</b></div>
      <div><span>TACTICAL OPERATION TYPES</span><b>${Object.values(annexTacticalOperationCompletions || {}).reduce((total, count) => total + number(count), 0)}</b></div>
      <div><span>MISSION POINTS</span><b>${annexMissionPoints.toLocaleString()}</b></div>
      <div><span>MASTERY REWARDS</span><b>${annexMasteryRewards.toLocaleString()}</b></div>
      <div><span>ELITE ROTATIONS</span><b>${annexEliteCycles}</b></div>
      <div><span>ELITE POINTS</span><b>${annexElitePoints.toLocaleString()}</b></div>
      <div><span>CONTAINMENT CRESTS</span><b>${annexMasteryCosmetics}</b></div>
      <div><span>CONTRACT POINTS</span><b>${annexContractPoints.toLocaleString()}</b></div>
    </article>`).join('');
  const runRows = history.map(({ record, timestamp }, index) => {
    const wave = Math.max(1, number(record.wave));
    const kills = number(record.kills);
    const survival = duration(record.survivalSeconds);
    return `<article class="zombie-career-run" role="listitem">
      <div class="zombie-career-run-heading"><div><span>RUN ${history.length - index} · ${dateLabel(timestamp)}</span><strong>WAVE ${wave}</strong></div><div class="zombie-career-run-kills"><span>HOSTILES</span><strong>${kills}</strong></div></div>
      <p class="zombie-career-run-summary">SURVIVED ${survival} · ${number(record.pointsEarned).toLocaleString()} POINTS EARNED</p>
      <details><summary>VIEW FULL RUN DETAILS</summary>
        <dl class="zombie-career-details">
          <div><dt>Points spent</dt><dd>${number(record.pointsSpent).toLocaleString()}</dd></div>
          <div><dt>Weapons purchased</dt><dd>${number(record.weaponsPurchased)}</dd></div>
          <div><dt>Routes unlocked</dt><dd>${number(record.routesUnlocked)}</dd></div>
          <div><dt>Barricades repaired</dt><dd>${number(record.barricadesRepaired)}</dd></div>
          <div><dt>Special kills</dt><dd>${number(record.specialKills)}</dd></div>
          <div><dt>Warden bosses defeated</dt><dd>${number(record.bossesDefeated)}</dd></div>
          <div><dt>Challenges completed</dt><dd>${number(record.challengesCompleted)}</dd></div>
          <div><dt>Challenge XP earned</dt><dd>${number(record.challengeXP)}</dd></div>
          <div><dt>Career XP awarded</dt><dd>${number(record.xpEarned).toLocaleString()}</dd></div>
          <div><dt>Annex chapters unlocked</dt><dd>${Array.isArray(record.newChapters) && record.newChapters.length ? record.newChapters.map(item => item.title).join(' · ') : 'None this run'}</dd></div>
          <div><dt>Hidden secrets recovered</dt><dd>${number(record.secretsFound)}</dd></div>
          <div><dt>Secret bonus points</dt><dd>${number(record.secretPointsEarned).toLocaleString()}</dd></div>
          <div><dt>New sectors opened</dt><dd>${number(record.sectorsUnlocked)}</dd></div>
          <div><dt>Sector objectives completed</dt><dd>${number(record.sectorObjectivesCompleted)}</dd></div>
          <div><dt>Relay defense wins</dt><dd>${number(record.sectorDefenseWins)}</dd></div>
          <div><dt>Sectors controlled</dt><dd>${number(record.sectorsControlled)}</dd></div>
          <div><dt>Sector control points</dt><dd>${number(record.sectorControlPoints).toLocaleString()}</dd></div>
          <div><dt>Annex security upgrades</dt><dd>${number(record.annexUpgradesPurchased)}</dd></div>
          <div><dt>Recovery contracts completed</dt><dd>${number(record.annexContractsCompleted)}</dd></div>
          <div><dt>Recovery contract points</dt><dd>${number(record.annexContractPoints).toLocaleString()}</dd></div>
          <div><dt>Annex missions completed</dt><dd>${number(record.annexMissionsCompleted)}</dd></div>
          <div><dt>Operation variants</dt><dd>${Object.entries(record.annexMissionVariants || {}).map(([id, count]) => id.toUpperCase().replaceAll("-", " ") + ": " + number(count)).join(" · ") || "None"}</dd></div>
          <div><dt>Annex operation chains started / completed</dt><dd>${number(record.annexOperationsStarted)} / ${number(record.annexOperationsCompleted)}</dd></div>
          <div><dt>Annex operation chain points</dt><dd>${number(record.annexOperationPoints).toLocaleString()}</dd></div>
          <div><dt>Chain variant</dt><dd>${String(record.annexOperationVariantId || "standard").replaceAll("-", " ").toUpperCase()}</dd></div>
          <div><dt>Containment surges survived</dt><dd>${number(record.annexSurgesCompleted)}</dd></div>
          <div><dt>Surge exposure damage</dt><dd>${number(record.annexSurgeExposureDamage)}</dd></div>
          <div><dt>Surge reward points</dt><dd>${number(record.annexSurgePoints).toLocaleString()}</dd></div>
          <div><dt>Annex formations cleared / triggered</dt><dd>${number(record.annexFormationsCleared)} / ${number(record.annexFormationsTriggered)}</dd></div>
          <div><dt>Formation hostiles eliminated</dt><dd>${number(record.annexFormationHostilesEliminated)}</dd></div>
          <div><dt>Formation bonus points</dt><dd>${number(record.annexFormationBonusPoints).toLocaleString()}</dd></div>
          <div><dt>Adaptive events / hostiles</dt><dd>${number(record.annexAdaptiveEvents)} / ${number(record.annexAdaptiveHostiles)}</dd></div>
          <div><dt>Adaptive challenges completed / expired</dt><dd>${number(record.annexAdaptiveChallengesCompleted)} / ${number(record.annexAdaptiveChallengesExpired)}</dd></div>
          <div><dt>Adaptive challenge points</dt><dd>${number(record.annexAdaptiveRewardPoints).toLocaleString()}</dd></div>
          <div><dt>Event contracts accepted / completed</dt><dd>${number(record.annexEventContractsAccepted)} / ${number(record.annexEventContractsCompleted)}</dd></div>
          <div><dt>Event contract points</dt><dd>${number(record.annexEventContractPoints).toLocaleString()}</dd></div>
          <div><dt>Contract completions</dt><dd>${Object.entries(record.annexEventContractCompletions || {}).map(([id, count]) => id.toUpperCase().replaceAll("-", " ") + ": " + number(count)).join(" · ") || "None"}</dd></div>
          <div><dt>Tactical operations started / completed</dt><dd>${number(record.annexTacticalOperationsStarted)} / ${number(record.annexTacticalOperationsCompleted)}</dd></div>
          <div><dt>Tactical operation points</dt><dd>${number(record.annexTacticalOperationPoints).toLocaleString()}</dd></div>
          <div><dt>Tactical operation completions</dt><dd>${Object.entries(record.annexTacticalOperationCompletions || {}).map(([id, count]) => id.toUpperCase().replaceAll("-", " ") + ": " + number(count)).join(" · ") || "None"}</dd></div>
          <div><dt>Annex mission points</dt><dd>${number(record.annexMissionPoints).toLocaleString()}</dd></div>
          <div><dt>Annex mastery rewards</dt><dd>${number(record.annexMasteryRewards).toLocaleString()}</dd></div>
          <div><dt>Elite rotations</dt><dd>${number(record.annexEliteCycles)}</dd></div>
          <div><dt>Elite operation points</dt><dd>${number(record.annexElitePoints).toLocaleString()}</dd></div>
          <div><dt>Containment crests unlocked</dt><dd>${number(record.annexMasteryCosmetics)}</dd></div>
          <div><dt>Match modifier</dt><dd>${String(record.modifierId || 'standard').replaceAll('-', ' ').toUpperCase()}</dd></div>
          ${Array.isArray(record.challenges) ? record.challenges.map(item => `<div><dt>${item.title || 'Challenge'}</dt><dd>${item.completed ? 'COMPLETE' : number(item.progress) + ' / ' + number(item.target)}</dd></div>`).join('') : ''}
        </dl>
      </details>
    </article>`;
  }).join('');
  return `<section class="zombie-career" aria-label="Zombies career dashboard">
    <header class="zombie-career-header"><span>QUARANTINE PROTOCOL</span><h3>ZOMBIES CAREER RECORD</h3><p>Review your personal bests and the latest completed survival runs saved on this device.</p></header>
    <section class="zombie-career-bests" role="list" aria-label="Zombies personal bests">${bests.map(([label, value]) => `<div role="listitem"><span>${label}</span><strong>${value}</strong></div>`).join('')}</section>
    <section class="zombie-modifier-stats" role="region" aria-label="Career records by match modifier"><div class="zombie-career-history-heading"><h3>MODIFIER CAREER RECORDS</h3><span>TRACKED SEPARATELY</span></div><div class="zombie-modifier-stats-list" role="list">${modifierRows}</div></section>
    <section class="zombie-career-runs" role="region" aria-label="Recent completed Zombies runs"><div class="zombie-career-history-heading"><h3>RECENT RUNS</h3><span>${history.length} / 20 SAVED</span></div>${runRows ? '<div class="zombie-career-run-list" role="list">' + runRows + '</div>' : '<p class="zombie-career-empty">NO COMPLETED ZOMBIES RUNS YET. DEPLOY INTO QUARANTINE YARD TO START YOUR CAREER RECORD.</p>'}</section>
    <section class="zombie-career-milestone-region" role="region" aria-label="Career milestones"><div class="zombie-career-history-heading"><h3>CAREER MILESTONES</h3><span>${unlockedMilestones.length} / ${milestones.length} UNLOCKED</span></div>
    ${milestones.length ? '<div class="zombie-career-milestones" role="list" aria-label="Unlocked and locked Zombies career milestones">' + milestones.map(item => { const state = item.unlocked ? 'UNLOCKED · XP AWARDED' : item.ready ? 'READY · AUTO-AWARD ON CAREER RECORD' : 'IN PROGRESS · LOCKED'; const detail = item.requirements.map(requirement => requirement.key.replace(/([A-Z])/g, ' $1').replaceAll('_', ' ').toUpperCase() + ' ' + requirement.current + ' / ' + requirement.target).join(' · '); return `<article class="zombie-career-milestone ${item.unlocked ? 'unlocked' : 'locked'}" role="listitem" aria-label="${item.name}, ${state}"><header><strong>${item.name}</strong><span>${state} · +${item.xp} XP</span></header><small>${item.description}${item.cosmeticId ? ' · COSMETIC REWARD: ' + annexCosmeticNames[item.cosmeticId] : ''}</small><div class="zombie-milestone-progress" role="progressbar" aria-label="${item.name} lifetime requirements" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${item.unlocked ? 100 : item.progressPercent}" aria-valuetext="${detail}"><span>${detail}</span></div></article>`; }).join('') + '</div>' : '<p class="zombie-career-empty">NO CAREER MILESTONES AVAILABLE.</p>'}</section>
    <section class="zombie-career-cosmetic-region" role="region" aria-labelledby="annex-cosmetic-heading"><div class="zombie-career-history-heading"><h3 id="annex-cosmetic-heading">ANNEX CAMPAIGN COSMETICS</h3><span aria-label="${annexCosmetics.length} of ${Object.keys(annexCosmeticNames).length} cosmetics unlocked">${annexCosmetics.length} / ${Object.keys(annexCosmeticNames).length} UNLOCKED</span></div>
    <p class="zombie-career-empty" role="status">${annexCosmetics.length === Object.keys(annexCosmeticNames).length ? 'COLLECTION COMPLETE · ALL COSMETICS UNLOCKED' : annexCosmetics.length ? 'COLLECTION PROGRESS · ' + annexCosmetics.length + ' OF ' + Object.keys(annexCosmeticNames).length + ' UNLOCKED' : 'NO ANNEX CAMPAIGN COSMETICS UNLOCKED YET · COMPLETE ANNEX CAREER MILESTONES TO EARN REWARDS'}</p>
    <div class="zombie-career-milestones" role="list" aria-label="Unlocked and locked Annex cosmetic rewards">${Object.entries(annexCosmeticNames).map(([id, name]) => { const unlocked = annexCosmetics.includes(id); return `<article class="zombie-career-milestone ${unlocked ? 'unlocked' : 'locked'}" role="listitem" aria-label="${name}, ${unlocked ? 'unlocked cosmetic reward' : 'locked cosmetic reward'}"><span>${unlocked ? 'UNLOCKED · COSMETIC ONLY' : 'LOCKED · COSMETIC ONLY'}</span><strong>${name}</strong><small>${unlocked ? 'Permanent Annex campaign collection reward.' : 'Earn through Zombies Annex campaign progression and mastery.'}</small></article>`; }).join('')}</div></section>
    <section class="zombie-campaign-chapters-region" role="region" aria-label="Annex campaign story timeline"><div class="zombie-career-history-heading"><h3>ANNEX CAMPAIGN TIMELINE</h3><span>${annexChapters.filter(item => item.completed).length} / ${annexChapters.length} CHAPTERS COMPLETE</span></div>
    <div class="zombie-campaign-chapters" role="list">${chapterRows}</div></section>
  </section>`;
}

function escapeReplayText(value) {
  return String(value ?? '').replace(/[&<>\"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', "'": '&#39;' }[character]));
}

function replayDuration(milliseconds) {
  const seconds = Math.max(0, Math.floor((Number(milliseconds) || 0) / 1000));
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

function applyReplayLibraryFilter() {
  const records = $('replay-library-records');
  if (!records) return;
  const cards = [...records.querySelectorAll('[data-replay-card]')];
  const query = ($('replay-search')?.value || '').trim().toLowerCase();
  const mode = $('replay-mode-filter')?.value || 'all';
  let visible = 0;
  for (const card of cards) {
    const matchesMode = mode === 'all' || card.dataset.replayMode === mode;
    const matchesSearch = !query || (card.dataset.replaySearch || '').includes(query);
    card.hidden = !(matchesMode && matchesSearch);
    if (!card.hidden) visible++;
  }
  const empty = $('replay-filter-empty');
  if (empty) empty.hidden = cards.length === 0 || visible > 0;
  const status = $('replay-filter-status');
  if (status) status.textContent = !cards.length ? '' : visible ? 'Showing ' + visible + ' of ' + cards.length + ' saved replays.' : 'No saved replays match these filters.';
}

function applyMatchHistoryFilter() {
  const records = $('match-history-records');
  if (!records) return;
  const cards = [...records.querySelectorAll('[data-match-history-card]')];
  const query = ($('match-history-search')?.value || '').trim().toLowerCase();
  const mode = $('match-history-mode-filter')?.value || 'all';
  let visible = 0;
  for (const card of cards) {
    const matchesMode = mode === 'all' || card.dataset.matchHistoryMode === mode;
    const matchesSearch = !query || (card.dataset.matchHistorySearch || '').includes(query);
    card.hidden = !(matchesMode && matchesSearch);
    if (!card.hidden) visible++;
  }
  const empty = $('match-history-filter-empty');
  if (empty) empty.hidden = cards.length === 0 || visible > 0;
  const status = $('match-history-filter-status');
  if (status) status.textContent = !cards.length ? '' : visible ? 'Showing ' + visible + ' of ' + cards.length + ' completed matches.' : 'No completed matches match these filters.';
}

function applyCareerAnalyticsFilter() {
  const mode = $('career-mode-filter')?.value || 'all';
  const rows = [...document.querySelectorAll('[data-career-mode-row]')];
  const columns = [...document.querySelectorAll('[data-career-mode-column]')];
  let visibleRows = 0;
  for (const row of rows) {
    row.hidden = mode !== 'all' && row.dataset.careerModeRow !== mode;
    if (!row.hidden) visibleRows++;
  }
  for (const column of columns) column.hidden = mode !== 'all' && column.dataset.careerModeColumn !== mode;
  const trendRows = [...document.querySelectorAll('.career-trend-table [data-career-mode-row]')];
  const visibleTrends = trendRows.filter(row => !row.hidden).length;
  const status = $('career-analytics-filter-status');
  if (status) status.textContent = mode === 'all' ? 'Showing all recorded modes and recent matches.' : visibleTrends ? 'Showing ' + mode.replaceAll('-', ' ').toUpperCase() + ' career statistics and recent matches.' : 'Showing ' + mode.replaceAll('-', ' ').toUpperCase() + ' career totals; no matches for this mode appear in the latest five-match trend.';

}

function matchHistoryHtml() {
  const save = loadSave();
  const history = normalizeMatchHistory(save.matchHistory, save.replayHistory);
  const analytics = buildCareerAnalytics(history, save.replayHistory, save.profile);
  const replayMap = new Map((Array.isArray(save.replayHistory) ? save.replayHistory : []).map(record => [record.id, record]));
  const outcomeLabels = { win: 'VICTORY', loss: 'DEFEAT', draw: 'DRAW', 'containment-lost': 'CONTAINMENT LOST' };
  const cards = [...history].reverse().map(record => {
    const mode = escapeReplayText(record.mode.replaceAll('-', ' ').toUpperCase());
    const modeId = escapeReplayText(record.mode);
    const map = escapeReplayText(record.mapId.replaceAll('-', ' ').toUpperCase());
    const date = escapeReplayText(new Date(record.endedAt).toLocaleString());
    const outcome = outcomeLabels[record.outcome] || 'RECORDED';
    const score = escapeReplayText(record.scoreLabel);
    const replay = record.replayId ? replayMap.get(record.replayId) : null;
    const search = escapeReplayText([mode, map, date, outcome, score, record.kills, record.deaths, record.xpEarned, record.modifierId || ''].join(' ').toLowerCase());
    const replayAction = replay
      ? '<button type="button" class="remap-btn" data-match-history-replay="' + escapeReplayText(replay.id) + '" aria-label="Open saved replay for ' + mode + ' on ' + map + '">OPEN SAVED REPLAY</button>'
      : '<span class="match-history-no-replay">NO REPLAY SAVED OR RETAINED</span>';
    return '<article class="match-history-card" role="listitem" data-match-history-card data-match-history-mode="' + modeId + '" data-match-history-search="' + search + '" aria-label="' + outcome + ', ' + mode + ', ' + map + ', ' + date + '">' +
      '<header><div><span class="match-history-outcome">' + outcome + '</span><h3>' + mode + '</h3></div><time datetime="' + escapeReplayText(record.endedAt) + '">' + date + '</time></header>' +
      '<p class="match-history-score">' + score + '</p>' +
      '<dl><div><dt>ELIMINATIONS</dt><dd>' + record.kills + '</dd></div><div><dt>DEATHS</dt><dd>' + record.deaths + '</dd></div><div><dt>XP EARNED</dt><dd>' + record.xpEarned + '</dd></div>' +
      (record.wave != null ? '<div><dt>WAVE</dt><dd>' + record.wave + '</dd></div><div><dt>SURVIVAL</dt><dd>' + record.survivalSeconds + ' SEC</dd></div>' : '') +
      '</dl><div class="match-history-footer"><span>' + map + (record.modifierId ? ' · ' + escapeReplayText(record.modifierId.toUpperCase()) : '') + '</span>' + replayAction + '</div></article>';
  }).join('');
  const modes = [...new Set(history.map(record => record.mode))].sort();
  const modeOptions = modes.map(mode => '<option value="' + escapeReplayText(mode) + '">' + escapeReplayText(mode.replaceAll('-', ' ').toUpperCase()) + '</option>').join('');
  const filters = history.length ? '<div class="match-history-filters"><label for="match-history-search">SEARCH MATCH HISTORY<input id="match-history-search" type="search" data-match-history-search autocomplete="off" placeholder="Search mode, map, outcome or score"></label><label for="match-history-mode-filter">FILTER BY MODE<select id="match-history-mode-filter" data-match-history-mode-filter><option value="all">ALL MODES</option>' + modeOptions + '</select></label></div>' : '';
  const percent = value => value == null ? 'N/A' : Math.round(value * 100) + '%';
  const decimal = value => value == null ? 'N/A' : value.toFixed(2);
  const lifetime = analytics.lifetime;
  const modeOptionsAnalytics = analytics.modes.map(item => '<option value="' + escapeReplayText(item.mode) + '">' + escapeReplayText(item.mode.replaceAll('-', ' ').toUpperCase()) + '</option>').join('');
  const analyticsRows = analytics.modes.map(item => '<tr data-career-mode-row="' + escapeReplayText(item.mode) + '"><th scope="row">' + escapeReplayText(item.mode.replaceAll('-', ' ').toUpperCase()) + '</th><td>' + item.matches + '</td><td>' + item.wins + '</td><td>' + item.losses + '</td><td>' + item.draws + '</td><td>' + item.kills + '</td><td>' + item.deaths + '</td><td>' + item.xp.toLocaleString() + '</td><td>' + percent(item.winRate) + '</td><td>' + decimal(item.killDeath) + '</td><td>' + (item.xpPerMatch == null ? 'N/A' : Math.round(item.xpPerMatch).toLocaleString()) + '</td></tr>').join('');
  const trendRows = analytics.trends.map(item => { const replay = item.replayId ? replayMap.get(item.replayId) : null; const replayCell = replay ? '<button type="button" class="remap-btn" data-match-history-replay="' + escapeReplayText(replay.id) + '" aria-label="Open replay for recent ' + escapeReplayText(item.mode) + ' match">OPEN REPLAY</button>' : 'NOT RETAINED'; return '<tr data-career-mode-row="' + escapeReplayText(item.mode) + '"><td><time datetime="' + escapeReplayText(item.endedAt) + '">' + escapeReplayText(new Date(item.endedAt).toLocaleDateString()) + '</time></td><th scope="row">' + escapeReplayText(item.mode.replaceAll('-', ' ').toUpperCase()) + '</th><td>' + (item.outcome === 'win' ? 'WIN' : item.outcome === 'draw' ? 'DRAW' : item.outcome === 'containment-lost' ? 'CONTAINMENT LOST' : 'LOSS') + '</td><td>' + item.kills + '</td><td>' + item.deaths + '</td><td>' + item.xpEarned + '</td><td>' + replayCell + '</td></tr>'; }).join('');
  const maxKills = Math.max(1, ...analytics.trends.map(item => item.kills));
  const maxXP = Math.max(1, ...analytics.trends.map(item => item.xpEarned));
  const killBars = analytics.trends.map((item, index) => '<span class="career-chart-column" data-career-mode-column="' + escapeReplayText(item.mode) + '" style="height:' + Math.round(item.kills / maxKills * 100) + '%" title="Match ' + (index + 1) + ': ' + item.kills + ' eliminations" aria-hidden="true"></span>').join('');
  const xpBars = analytics.trends.map((item, index) => '<span class="career-chart-column career-chart-xp" data-career-mode-column="' + escapeReplayText(item.mode) + '" style="height:' + Math.round(item.xpEarned / maxXP * 100) + '%" title="Match ' + (index + 1) + ': ' + item.xpEarned + ' XP" aria-hidden="true"></span>').join('');
  const analyticsSection = '<section class="career-analytics" aria-labelledby="career-analytics-title"><h3 id="career-analytics-title">CAREER ANALYTICS</h3><p class="range-note">Lifetime figures use saved career counters. Mode breakdown and trends use only the latest 20 validated completed match records. Incomplete exits are excluded.</p>' +
    '<div class="career-analytics-summary" role="list" aria-label="Lifetime career statistics">' +
    '<div role="listitem"><span>STANDARD MATCHES</span><strong>' + lifetime.matches.toLocaleString() + '</strong></div>' +
    '<div role="listitem"><span>WIN RATE</span><strong>' + percent(lifetime.winRate) + '</strong></div>' +
    '<div role="listitem"><span>K / D RATIO</span><strong>' + decimal(lifetime.killDeath) + '</strong></div>' +
    '<div role="listitem"><span>ACCURACY</span><strong>' + percent(lifetime.accuracy) + '</strong></div>' +
    '<div role="listitem"><span>CAREER XP</span><strong>' + lifetime.xp.toLocaleString() + '</strong></div>' +
    '<div role="listitem"><span>HEADSHOTS</span><strong>' + lifetime.headshots.toLocaleString() + '</strong></div><div role="listitem"><span>AVG XP / RETAINED MATCH</span><strong>' + (analytics.ratios.xpPerMatch == null ? 'N/A' : Math.round(analytics.ratios.xpPerMatch).toLocaleString()) + '</strong></div><div role="listitem"><span>RETAINED REPLAYS</span><strong>' + analytics.replayLinkedCount + '</strong></div></div>' +
    '<p class="range-note">LIFETIME: ' + lifetime.wins + ' WINS · ' + lifetime.losses + ' LOSSES · ' + lifetime.draws + ' DRAWS · ' + lifetime.kills + ' ELIMINATIONS · ' + lifetime.deaths + ' DEATHS · ' + lifetime.hits + ' / ' + lifetime.shots + ' HITS / SHOTS · ' + (lifetime.headshotRate == null ? 'HEADSHOT RATE N/A' : percent(lifetime.headshotRate) + ' HEADSHOT RATE') + ' · ' + (save.profile.incompleteMatches || 0) + ' INCOMPLETE EXITS</p>' +
    '<h4>MODE BREAKDOWN · RETAINED MATCH HISTORY</h4>' +
    (analytics.modes.length ? '<label class="career-mode-filter" for="career-mode-filter">FILTER ANALYTICS BY MODE<select id="career-mode-filter" data-career-mode-filter><option value="all">ALL RECORDED MODES</option>' + modeOptionsAnalytics + '</select></label>' +
    '<div class="career-analytics-table-wrap"><table class="career-analytics-table"><caption>Completed match totals by mode</caption><thead><tr><th scope="col">MODE</th><th scope="col">MATCHES</th><th scope="col">W</th><th scope="col">L</th><th scope="col">D</th><th scope="col">K</th><th scope="col">DEATHS</th><th scope="col">XP</th><th scope="col">WIN %</th><th scope="col">K/D</th><th scope="col">AVG XP</th></tr></thead><tbody>' + analyticsRows + '</tbody></table></div>' :
    '<p class="match-history-empty">NO ANALYTICS AVAILABLE UNTIL A COMPLETED MATCH IS SAVED.</p>') +
    '<section class="career-trend-section" aria-labelledby="career-trend-title"><h4 id="career-trend-title">RECENT PERFORMANCE · LAST FIVE COMPLETED MATCHES</h4><p class="career-recent-form">RECENT FORM: ' + escapeReplayText(analytics.recentForm || 'N/A') + '</p>' +
    (analytics.trends.length ? '<div class="career-chart-grid" aria-hidden="true"><div class="career-chart-panel"><span>ELIMINATIONS</span><div class="career-chart-bars">' + killBars + '</div></div><div class="career-chart-panel"><span>XP EARNED</span><div class="career-chart-bars">' + xpBars + '</div></div></div><div class="career-analytics-table-wrap"><table class="career-trend-table"><caption>Exact values for recent performance charts</caption><thead><tr><th scope="col">DATE</th><th scope="col">MODE</th><th scope="col">OUTCOME</th><th scope="col">ELIMINATIONS</th><th scope="col">DEATHS</th><th scope="col">XP</th><th scope="col">REPLAY</th></tr></thead><tbody>' + trendRows + '</tbody></table></div>' : '<p class="match-history-empty">NO RECENT PERFORMANCE TREND IS AVAILABLE.</p>') +
    '<p id="career-analytics-filter-empty" class="match-history-empty" role="status" hidden>NO MATCHES FOR THIS MODE.</p>' +'</section><section aria-label="Zombies career bests"><h4>ZOMBIES PERSONAL BESTS · SAVED CAREER RECORDS</h4><p>' + analytics.zombies.runs + ' RUNS · BEST WAVE ' + analytics.zombies.bestWave + ' · BEST SURVIVAL ' + analytics.zombies.bestSurvivalSeconds + ' SECONDS · BEST KILLS ' + analytics.zombies.bestKills + ' · BEST POINTS ' + analytics.zombies.bestPoints + ' · ' + analytics.zombies.totalKills + ' LIFETIME ELIMINATIONS</p></section>' +
    '<p id="career-analytics-filter-status" role="status" aria-live="polite" aria-atomic="true">' + analytics.modes.length + ' MODES WITH SAVED COMPLETED MATCH RECORDS.</p></section>';
  return '<section class="match-history" aria-labelledby="match-history-title"><h2 id="match-history-title">MATCH HISTORY</h2>' +
    '<p id="match-history-summary" class="range-note" role="status" aria-live="polite" aria-atomic="true">' + history.length + ' / 20 COMPLETED MATCHES SAVED · ' + (save.profile.incompleteMatches || 0) + ' INCOMPLETE EXITS TRACKED SEPARATELY</p>' +
    '<p class="match-history-note">Only completed match results appear here. Incomplete exits are tracked separately and never counted as wins or losses.</p>' +
    analyticsSection + filters + '<div id="match-history-records" role="list" aria-label="Completed match history">' +
    (cards || '<p class="match-history-empty" role="status">NO COMPLETED MATCHES RECORDED YET. FINISH A MATCH TO CREATE A CAREER RECORD.</p>') +
    '</div><p id="match-history-filter-empty" class="match-history-empty" role="status" hidden>NO MATCHES MATCH THE SELECTED FILTERS.</p>' +
    '<p id="match-history-filter-status" role="status" aria-live="polite" aria-atomic="true">' + (history.length ? 'Showing ' + history.length + ' of ' + history.length + ' completed matches.' : '') + '</p></section>';
}

function replayLibraryHtml() {
  const save = loadSave();
  const replays = Array.isArray(save.replayHistory) ? save.replayHistory : [];
  const settings = normalizeReplaySettings(save.replaySettings);
  const report = getReplayStorageReport(save);
  const storageBytes = report.bytes;
  const cards = [...replays].reverse().map(record => {
    const id = escapeReplayText(record.id);
    const modeId = escapeReplayText(String(record.mode || 'unknown').toLowerCase());
    const mode = escapeReplayText((record.mode || 'unknown').replaceAll('-', ' ').toUpperCase());
    const map = escapeReplayText((record.mapId || 'unknown').replaceAll('-', ' ').toUpperCase());
    const date = escapeReplayText(record.startedAt && Number.isFinite(Date.parse(record.startedAt)) ? new Date(record.startedAt).toLocaleString() : 'DATE UNAVAILABLE');
    const result = escapeReplayText(record.result?.outcome || 'RECORDED');
    const stats = [record.result?.kills != null ? 'KILLS ' + record.result.kills : '', record.result?.deaths != null ? 'DEATHS ' + record.result.deaths : ''].filter(Boolean).join(' · ');
    const search = escapeReplayText([mode, map, date, result, stats].join(' ').toLowerCase());
    const pinLabel = record.pinned ? 'UNPIN' : 'PIN';
    return '<article class="replay-library-card" role="listitem" data-replay-card data-replay-mode="' + modeId + '" data-replay-search="' + search + '" aria-label="Saved replay ' + mode + ' on ' + map + ', ' + date + ', ' + result + '">' +
      '<div class="replay-library-meta"><span>' + mode + '</span><span>' + map + '</span><span>' + date + '</span>' + (record.pinned ? '<span>PINNED</span>' : '') + '</div>' +
      '<h3>' + mode + ' · ' + map + '</h3><p>' + replayDuration(record.durationMs) + ' · ' + (record.events?.length || 0) + ' EVENTS · ' + (record.samples?.length || 0) + ' SAMPLES · ' + result + (stats ? ' · ' + escapeReplayText(stats) : '') + '</p>' +
      '<small>' + (record.truncated ? 'LATEST 150-SECOND WINDOW' : 'RECORDED MATCH') + '</small><div class="replay-library-actions">' +
      '<button type="button" class="btn" data-replay-play="' + id + '" aria-label="Play replay ' + mode + ' on ' + map + '">PLAY REPLAY</button>' +
      '<button type="button" class="remap-btn" data-replay-pin="' + id + '" aria-label="' + pinLabel + ' replay ' + mode + ' on ' + map + '">' + pinLabel + '</button>' +
      '<button type="button" class="remap-btn" data-replay-delete="' + id + '" aria-label="Delete replay ' + mode + ' on ' + map + '">DELETE</button></div></article>';
  }).join('');
  const modeOptions = [...new Set(replays.map(record => String(record.mode || 'unknown').toLowerCase()))].sort().map(mode =>
    '<option value="' + escapeReplayText(mode) + '">' + escapeReplayText(mode.replaceAll('-', ' ').toUpperCase()) + '</option>'
  ).join('');
  const filters = replays.length ? '<div class="replay-library-filters"><label for="replay-search">SEARCH SAVED REPLAYS<input id="replay-search" data-replay-search type="search" autocomplete="off" placeholder="Search mode, map or result"></label><label for="replay-mode-filter">FILTER BY MODE<select id="replay-mode-filter" data-replay-mode-filter><option value="all">ALL MODES</option>' + modeOptions + '</select></label></div>' : '';
  const settingsHtml = '<div class="replay-library-settings"><label>KEEP RECORDS<select data-replay-retention aria-describedby="replay-retention-description"><option value="1"' + (settings.retentionCount === 1 ? ' selected' : '') + '>1</option><option value="2"' + (settings.retentionCount === 2 ? ' selected' : '') + '>2</option><option value="4"' + (settings.retentionCount === 4 ? ' selected' : '') + '>4</option></select></label><label>STORAGE BUDGET<select data-replay-budget aria-describedby="replay-budget-description"><option value="256"' + (settings.maxStorageKB === 256 ? ' selected' : '') + '>256 KB</option><option value="512"' + (settings.maxStorageKB === 512 ? ' selected' : '') + '>512 KB</option><option value="850"' + (settings.maxStorageKB === 850 ? ' selected' : '') + '>850 KB</option></select></label><label class="replay-auto-cleanup"><input type="checkbox" data-replay-auto-cleanup aria-describedby="replay-auto-cleanup-description"' + (settings.autoCleanup ? ' checked' : '') + '> AUTO CLEANUP</label><button type="button" class="remap-btn" data-replay-preview-cleanup aria-label="Preview which unpinned replay records cleanup would delete">PREVIEW CLEANUP</button></div><p id="replay-retention-description" class="sr-only">Changing the retention limit can remove older unpinned replays when automatic cleanup is enabled.</p><p id="replay-budget-description" class="sr-only">The storage budget limits replay data saved in browser storage. Pinned records are kept where possible.</p><p id="replay-auto-cleanup-description" class="sr-only">When enabled, automatic cleanup removes older unpinned replay records to respect the retention and storage limits.</p>';
  return '<section class="replay-library" aria-labelledby="replay-library-title"><h2 id="replay-library-title">REPLAY LIBRARY</h2><p class="range-note" id="replay-library-summary" role="status" aria-live="polite" aria-atomic="true" aria-label="Replay storage usage estimate and saved record count">' + replays.length + ' / 4 SAVED REPLAYS · ' + Math.round(storageBytes / 1024) + ' / ' + settings.maxStorageKB + ' KiB ESTIMATED · ' + report.pinnedCount + ' PINNED · AUTO CLEANUP ' + (settings.autoCleanup ? 'ON' : 'OFF') + '</p>' +
    settingsHtml + filters + '<div id="replay-cleanup-preview" role="status" aria-live="polite" aria-atomic="true" tabindex="-1"></div><div id="replay-library-records" role="list" aria-label="Saved match replays">' +
    (cards || '<p class="replay-library-empty" role="listitem" aria-label="No saved match replays">NO SAVED MATCH REPLAYS. COMPLETE A MATCH TO CREATE A REPLAY.</p>') +
    '<p id="replay-filter-empty" class="replay-library-empty" role="status" hidden>NO REPLAYS MATCH THE SELECTED FILTERS.</p></div>' +
    '<p id="replay-filter-status" role="status" aria-live="polite" aria-atomic="true">' + (replays.length ? 'Showing ' + replays.length + ' of ' + replays.length + ' saved replays.' : '') + '</p>' +
    '<div id="replay-cleanup-confirmation" class="replay-delete-confirmation" role="alertdialog" aria-modal="false" aria-labelledby="replay-cleanup-confirm-title" aria-describedby="replay-cleanup-confirm-description" hidden><h3 id="replay-cleanup-confirm-title">APPLY REPLAY CLEANUP?</h3><p id="replay-cleanup-confirm-description">This permanently deletes the unpinned replay records identified by the cleanup preview. Pinned records are protected.</p><button type="button" class="remap-btn" data-replay-cleanup-confirm>CONFIRM CLEANUP</button><button type="button" class="btn" data-replay-cleanup-cancel>CANCEL</button></div>' +
    '<p id="replay-delete-warning" class="sr-only">Deleting a replay permanently removes its saved recording and cannot be undone.</p>' +
    '<div id="replay-delete-confirmation" class="replay-delete-confirmation" role="alertdialog" aria-modal="false" aria-labelledby="replay-delete-confirm-title" aria-describedby="replay-delete-confirm-description" hidden><h3 id="replay-delete-confirm-title">DELETE SAVED REPLAY?</h3><p id="replay-delete-confirm-description">This permanently removes the selected replay. This action cannot be undone.</p><button type="button" class="remap-btn" data-replay-delete-confirm>DELETE REPLAY</button><button type="button" class="btn" data-replay-delete-cancel>CANCEL</button></div>' +
    (replays.length ? '<button type="button" class="remap-btn replay-clear-all" data-replay-clear-all aria-label="Delete all saved replays permanently" aria-describedby="replay-delete-warning">DELETE ALL REPLAYS</button>' : '') + '</section>';
}

const ITEMS = [
  ['PLAY', playHtml],
  ['WEAPONS', weaponsHtml],
  ['OPERATORS', operatorHtml],
  ['SETTINGS', settingsHtml],
  ['PLAYER PROFILE', profileHtml],
  ['MATCH HISTORY', matchHistoryHtml],
  ['REPLAYS', replayLibraryHtml],
  ['ZOMBIES CAREER', zombiesCareerHtml],
  ['GAME INFORMATION', () => INFO],
  ['GAME CODE', projectCodeHtml],
];

let index = 0;
let inPanel = false;
let panelFocus = 0;
let menuButtons = [];
let confirmOpen = false;
let confirmFocus = 0;
let settingsUnsubscribers = [];
let pendingReplayDelete = null;

export function setPlayHandler(handler) {
  playHandler = handler;
}

export function setReplayHandler(handler) {
  replayHandler = handler;
}

export function returnToMainMenu() {
  audioSystem.setScene('menu');
  $('panel').classList.remove('active');
  $('menu').classList.add('active');
  $('range-pause').classList.remove('visible');
  document.body.classList.remove('playing');
  inPanel = false;
  focusMenu();
}

function render() {
  menuButtons.forEach((button, buttonIndex) => {
    const selected = buttonIndex === index;
    button.classList.toggle('sel', selected);
    button.setAttribute('aria-current', selected ? 'page' : 'false');
  });
}

function focusMenu() {
  render();
  menuButtons[index]?.focus({ preventScroll: true });
}

function updateNavigationPrompts() {
  const gamepadActive = controllerInput?.connected && controllerInput.inputSource === 'controller';
  $('foot').textContent = gamepadActive
    ? `v${CHECKPOINT.version} · STAGE ${CHECKPOINT.currentStage.split(' — ')[0]} · D-PAD / LEFT STICK NAVIGATE · A SELECT · B BACK`
    : `v${CHECKPOINT.version} · STAGE ${CHECKPOINT.currentStage.split(' — ')[0]} · ↑↓ / W S NAVIGATE · ENTER SELECT · ESC BACK`;
}

function ensurePanelControlNames() {
  for (const element of $('panel-body').querySelectorAll('button, input, select, textarea')) {
    if (element.getAttribute('aria-label') || element.labels?.length || element.closest('label')) continue;
    const visibleText = element.tagName === 'BUTTON' ? element.textContent.trim() : '';
    const fallback = visibleText || element.getAttribute('placeholder') || element.getAttribute('title') || element.name || element.id;
    if (fallback) element.setAttribute('aria-label', fallback.replace(/[-_]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim());
  }
}

function panelFocusables() {
  ensurePanelControlNames();
  const candidates = [...$('panel-body').querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')];
  const elements = candidates.filter(element =>
    !element.disabled &&
    !element.hidden &&
    !element.closest('[hidden], [inert], [aria-hidden="true"]') &&
    element.getAttribute('aria-disabled') !== 'true' &&
    element.tabIndex >= 0 &&
    element.getClientRects().length > 0
  );
  const backButton = $('back-btn');
  if (backButton && !backButton.disabled && !backButton.hidden && backButton.getClientRects().length > 0) elements.push(backButton);
  return elements;
}

function reducedMotionRequested() {
  const systemPrefersReducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  return getAccessibilitySettings().reducedMotion || systemPrefersReducedMotion;
}

function focusPanel() {
  const items = panelFocusables();
  panelFocus = Math.max(0, Math.min(panelFocus, items.length - 1));
  items.forEach((element, i) => element.classList.toggle('controller-focus', i === panelFocus));
  const active = items[panelFocus];
  active?.focus({ preventScroll: true });
  active?.scrollIntoView({ block: 'nearest', behavior: reducedMotionRequested() ? 'auto' : 'smooth' });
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
    const min = Number.isFinite(Number(active.min)) ? Number(active.min) : 0;
    const max = Number.isFinite(Number(active.max)) ? Number(active.max) : 100;
    const precision = Math.min(6, (String(step).split('.')[1] || '').length);
    const nextValue = Math.max(min, Math.min(max, Number(active.value) + delta * step));
    active.value = nextValue.toFixed(precision);
    active.dispatchEvent(new Event('input', { bubbles: true }));
    active.dispatchEvent(new Event('change', { bubbles: true }));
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
    const persisted = getSavePersistenceStatus() === 'saved';
    $('panel-body').innerHTML = profileHtml();
    bindResetButton();
    toast(persisted ? 'SAVE DATA RESET AND SAVED LOCALLY' : 'SAVE RESET COULD NOT BE SAVED · EXISTING BROWSER DATA MAY REMAIN');
  }
  focusPanel();
}

function projectCodeHtml() {
  return `<section class="project-code" aria-labelledby="project-code-heading">
    <h2 id="project-code-heading">GAME CODE VIEWER</h2>
    <p>Browse, copy, or download individual source files. Export the complete source tree as a ZIP archive or as one text file.</p>
    <div class="project-code-file-picker" role="group" aria-label="Project source file selection">
      <label for="project-file-select">PROJECT FILE</label>
      <select id="project-file-select" aria-label="Choose a project source file">
        ${PROJECT_FILES.map(file => `<option value="${file}">${file}</option>`).join('')}
      </select>
    </div>
    <label class="sr-only" for="project-file-content">Selected source file contents</label>
    <textarea id="project-file-content" rows="18" spellcheck="false" readonly aria-label="Selected source file contents" aria-describedby="project-export-status">Loading project source…</textarea>
    <div class="project-code-actions" role="group" aria-label="Source code copy and export actions">
      <button class="btn" id="project-copy-file" type="button">COPY SELECTED FILE</button>
      <button class="btn" id="project-download-file" type="button">DOWNLOAD SELECTED FILE</button>
      <button class="btn" id="project-download-zip" type="button">DOWNLOAD COMPLETE PROJECT ZIP</button>
      <button class="btn" id="project-copy-all" type="button">COPY ALL GAME CODE</button>
    </div>
    <p id="project-export-status" role="status" aria-live="polite" aria-atomic="true">Preparing source files…</p>
  </section>`;
}

function downloadProjectFile(filename, content, type = 'text/plain;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function setProjectExportStatus(message) {
  const status = $('project-export-status');
  if (status) status.textContent = message;
}

let projectFilesCache = null;
let projectFilesPromise = null;

async function getProjectFiles() {
  if (projectFilesCache) return projectFilesCache;
  if (!projectFilesPromise) {
    projectFilesPromise = loadProjectFiles(PROJECT_FILES).then(files => {
      projectFilesCache = files;
      return files;
    }).finally(() => { projectFilesPromise = null; });
  }
  return projectFilesPromise;
}

async function buildExport() {
  const c = CHECKPOINT;
  const files = await getProjectFiles();
  let out = `========== OPERATION ZERO PROJECT EXPORT ==========\n\nPROJECT VERSION: ${c.version}\nCURRENT_STAGE: ${c.currentStage}\nLAST_COMPLETED_STAGE: ${c.lastCompletedStage}\nLAST_COMPLETED_TASK: ${c.lastCompletedTask}\nNEXT_UNFINISHED_TASK: ${c.nextRequiredTask}\nNEXT_STAGE: ${c.nextStage}\n\nREBUILD: Serve from a static web server; no build step. Three.js is loaded from the import map.\n\nSTRUCTURE:\n${PROJECT_FILES.join('\n')}\n\n========== PROJECT FILES ==========\n`;
  for (const file of files) out += `\nFILE: ${file.path}\n${file.content}\n`;
  out += `\n========== CHECKPOINT ==========\n\nCOMPLETED_FEATURES:\n- ${c.completed.join('\n- ')}\n\nINCOMPLETE_FEATURES:\n- ${c.incomplete.join('\n- ')}\n\nKNOWN_ISSUES:\n- ${c.knownIssues.join('\n- ')}\n\nLAST_VERIFIED_BUILD:\n- ${c.tests}\n\n========== END EXPORT ==========\n`;
  return out;
}

async function bindProjectCode() {
  const select = $('project-file-select');
  const preview = $('project-file-content');
  const copyFile = $('project-copy-file');
  const downloadFile = $('project-download-file');
  const zip = $('project-download-zip');
  const copyAll = $('project-copy-all');
  if (!select || !preview) return;
  try {
    const files = await getProjectFiles();
    const byPath = new Map(files.map(file => [file.path, file]));
    const showSelected = () => {
      const file = byPath.get(select.value);
      preview.value = file?.content ?? '';
      setProjectExportStatus(file ? `Loaded ${file.path} (${file.content.length.toLocaleString()} characters).` : 'Selected file is unavailable.');
    };
    select.addEventListener('change', showSelected);
    showSelected();
    copyFile?.addEventListener('click', async () => {
      const file = byPath.get(select.value);
      if (!file) return;
      try {
        await navigator.clipboard.writeText(file.content);
        setProjectExportStatus(`Copied ${file.path}.`);
      } catch {
        preview.focus();
        preview.select();
        setProjectExportStatus('Clipboard unavailable. The selected source is highlighted; use Copy from your browser.');
      }
    });
    downloadFile?.addEventListener('click', () => {
      const file = byPath.get(select.value);
      if (!file) return;
      downloadProjectFile(file.path.split('/').pop(), file.content);
      setProjectExportStatus(`Downloaded ${file.path.split('/').pop()}.`);
    });
    zip?.addEventListener('click', () => {
      try {
        const archive = createZipArchive(files);
        downloadProjectFile('operation-zero-project.zip', archive, 'application/zip');
        setProjectExportStatus(`Downloaded complete project ZIP (${files.length} files).`);
      } catch (error) {
        setProjectExportStatus(`ZIP export failed: ${error.message}`);
      }
    });
    copyAll?.addEventListener('click', async () => {
      try {
        const content = await buildExport();
        try {
          await navigator.clipboard.writeText(content);
          setProjectExportStatus(`Copied complete project export (${content.length.toLocaleString()} characters).`);
        } catch {
          downloadProjectFile('operation-zero-export.txt', content);
          setProjectExportStatus('Clipboard unavailable; downloaded the complete text export instead.');
        }
      } catch (error) {
        setProjectExportStatus(`Full export failed: ${error.message}`);
      }
    });
  } catch (error) {
    preview.value = '';
    setProjectExportStatus(`Could not load project files: ${error.message}`);
  }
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
  const invertY = $('controller-invert-y');
  const graphicsQuality = $('graphics-quality');
  const hudScale = $('hud-scale');
  const weatherEffects = $('weather-effects');
  const weatherIntensity = $('weather-intensity');
  const aiDifficulty = $('ai-difficulty');
  const keyboardReset = $('keyboard-reset');
  const recoveryExport = $('save-recovery-export');
  const audioControls = ['master', 'effects', 'ambience', 'music', 'dialogue'].map(name => ({
    name,
    input: $('audio-' + name),
    output: $('audio-' + name + '-value'),
  }));
  const muted = $('audio-muted');
  const audioStatus = $('audio-settings-status');
  const accessibilityStatus = $('accessibility-settings-status');
  const accessibilityControls = [
    ['colorVision', 'access-color-vision'], ['highContrast', 'access-high-contrast'], ['textScale', 'access-text-scale'],
    ['subtitleScale', 'access-subtitle-scale'], ['subtitleBackground', 'access-subtitle-background'],
    ['subtitleContrast', 'access-subtitle-contrast'], ['reducedMotion', 'access-reduced-motion'],
    ['reducedCameraMotion', 'access-reduced-camera'], ['reducedScreenShake', 'access-reduced-shake'],
  ];
  if (!sensitivity) return;
  recoveryExport?.addEventListener('click', () => {
    const status = $('save-recovery-status');
    const raw = getSaveRecoveryData();
    if (!raw) { if (status) status.textContent = 'NO PRESERVED RECOVERY DATA FOUND · CURRENT PROFILE UNCHANGED'; toast('NO PRESERVED RECOVERY DATA FOUND'); return; }
    try {
      const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
      const link = document.createElement('a'); link.href = url; link.download = 'operation-zero-original-save-recovery.json'; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      if (status) status.textContent = 'PRESERVED SAVE EXPORT REQUESTED · CHECK BROWSER DOWNLOADS · CURRENT PROFILE UNCHANGED';
      toast('PRESERVED SAVE EXPORT REQUESTED · CHECK BROWSER DOWNLOADS');
    } catch {
      if (status) status.textContent = 'SAVE EXPORT FAILED · CURRENT PROFILE UNCHANGED';
      toast('SAVE EXPORT FAILED · CURRENT PROFILE UNCHANGED');
    }
  });
  aiDifficulty?.addEventListener('change', () => {
    const value = setAIDifficulty(aiDifficulty.value).difficulty;
    toast('AI DIFFICULTY: ' + value.toUpperCase() + ' · APPLIES NEXT MATCH');
  });
  hudScale?.addEventListener('input', () => {
    const value = setGraphicsSetting('hudScale', Number(hudScale.value)).hudScale;
    applyHudScale(value);
    $('hud-scale-value').textContent = Math.round(value * 100) + '%';
  });
  hudScale?.addEventListener('change', () => toast('HUD SCALE: ' + Math.round(Number(hudScale.value) * 100) + '%'));
  weatherEffects?.addEventListener('change', () => { const value = setGraphicsSetting('weatherEffects', weatherEffects.checked).weatherEffects; $('weather-effects-value').textContent = value ? 'ON' : 'OFF'; toast('WEATHER EFFECTS: ' + (value ? 'ON' : 'OFF')); });
  weatherIntensity?.addEventListener('input', () => { const value = setGraphicsSetting('weatherIntensity', Number(weatherIntensity.value)).weatherIntensity; $('weather-intensity-value').textContent = Math.round(value * 100) + '%'; });
  weatherIntensity?.addEventListener('change', () => toast('WEATHER INTENSITY: ' + Math.round(Number(weatherIntensity.value) * 100) + '%'));
  graphicsQuality?.addEventListener('change', () => {
    const quality = setGraphicsSetting('quality', graphicsQuality.value).quality;
    applyGraphicsQuality?.(quality);
    toast('GRAPHICS QUALITY: ' + quality.toUpperCase());
  });
  for (const control of audioControls) {
    control.input?.addEventListener('input', () => {
      const value = Number(control.input.value);
      audioSystem.setSetting(control.name, value);
      if (control.output) control.output.textContent = Math.round(value * 100) + '%';
    });
    control.input?.addEventListener('change', () => { const value = Math.round(Number(control.input.value) * 100); const message = control.name.toUpperCase() + ' VOLUME: ' + value + '% APPLIED · ' + (audioSystem.getSaveStatus() ? 'SAVED LOCALLY' : 'LOCAL SAVE UNAVAILABLE'); if (audioStatus) audioStatus.textContent = message; toast(message); });
  }
  for (const [name, id] of accessibilityControls) {
    const input = $(id);
    if (!input) continue;
    const update = () => {
      const value = input.type === 'checkbox' ? input.checked : input.type === 'range' ? Number(input.value) : input.value;
      const settings = setAccessibilitySetting(name, value);
      if (input.type === 'checkbox' && input.nextElementSibling) input.nextElementSibling.textContent = value ? 'ON' : 'OFF';
      const output = $(id + '-value');
      if (output) output.textContent = Math.round((name === 'textScale' || name === 'subtitleScale' ? settings[name] : 0) * 100) + '%';
    };
    if (input.type === 'range') {
      input.addEventListener('input', update);
      input.addEventListener('change', () => { const value = Math.round(getAccessibilitySettings()[name] * 100); const message = (name === 'textScale' ? 'INTERFACE TEXT SIZE: ' : 'SUBTITLE TEXT SIZE: ') + value + '% · ' + (getAccessibilitySaveStatus() ? 'SAVED LOCALLY' : 'LOCAL SAVE UNAVAILABLE'); if (accessibilityStatus) accessibilityStatus.textContent = message; toast(message); });
    } else {
      input.addEventListener('change', () => {
        update();
        const current = getAccessibilitySettings()[name];
        const labels = { colorVision: 'COLOR-VISION PALETTE', highContrast: 'HIGH CONTRAST', subtitleBackground: 'SUBTITLE BACKGROUND', subtitleContrast: 'SUBTITLE CONTRAST', reducedMotion: 'REDUCED MOTION', reducedCameraMotion: 'REDUCED CAMERA MOTION', reducedScreenShake: 'REDUCED SCREEN SHAKE' };
        const message = (labels[name] || name.toUpperCase()) + ': ' + (typeof current === 'boolean' ? current ? 'ON' : 'OFF' : String(current).toUpperCase()) + ' · ' + (getAccessibilitySaveStatus() ? 'SAVED LOCALLY' : 'LOCAL SAVE UNAVAILABLE');
        if (accessibilityStatus) accessibilityStatus.textContent = message;
        toast(message);
      });
    }
  }
  applyAccessibilitySettings(getAccessibilitySettings());
    muted?.addEventListener('change', () => {
    audioSystem.setSetting('muted', muted.checked);
    muted.nextElementSibling.textContent = muted.checked ? 'ON' : 'OFF';
    const message = 'AUDIO MUTE: ' + (muted.checked ? 'ON' : 'OFF') + ' · VISUAL CUE CAPTIONS REMAIN AVAILABLE · ' + (audioSystem.getSaveStatus() ? 'SAVED LOCALLY' : 'LOCAL SAVE UNAVAILABLE');
    if (audioStatus) audioStatus.textContent = message;
    toast(message);
  });
  $('audio-preview')?.addEventListener('click', () => {
    const unlocked = audioSystem.unlock();
    const played = unlocked && audioSystem.play('weapon-fire', { weaponId: 'arc-carbine', intensity: .8 });
    if (audioStatus) audioStatus.textContent = played ? 'AUDIO PREVIEW PLAYED' : 'AUDIO PREVIEW UNAVAILABLE · CHECK BROWSER AUDIO PERMISSION';
  });
  sensitivity.addEventListener('input', () => {
    const value = Number(sensitivity.value);
    controllerInput.setSetting('sensitivity', value);
    $('controller-sensitivity-value').textContent = `${value.toFixed(2)}×`;
  });
  sensitivity.addEventListener('change', () => toast('CONTROLLER SENSITIVITY: ' + Number(sensitivity.value).toFixed(2) + '×'));
  deadZone.addEventListener('input', () => {
    const value = Number(deadZone.value);
    controllerInput.setSetting('deadZone', value);
    $('controller-deadzone-value').textContent = `${Math.round(value * 100)}%`;
  });
  deadZone.addEventListener('change', () => toast('CONTROLLER DEAD ZONE: ' + Math.round(Number(deadZone.value) * 100) + '%'));
  vibration.addEventListener('change', () => {
    controllerInput.setSetting('vibration', vibration.checked);
    vibration.nextElementSibling.textContent = vibration.checked ? 'ON' : 'OFF';
    toast('CONTROLLER VIBRATION: ' + (vibration.checked ? 'ON' : 'OFF'));
    if (vibration.checked) controllerInput.rumble(0.35, 90);
  });
  invertY?.addEventListener('change', () => {
    controllerInput.setSetting('invertY', invertY.checked);
    invertY.nextElementSibling.textContent = invertY.checked ? 'ON' : 'OFF';
    toast('INVERT CONTROLLER Y: ' + (invertY.checked ? 'ON' : 'OFF'));
  });
  const updateKeyboardButtons = () => {
    $('panel-body').querySelectorAll('[data-key-remap]').forEach(button => {
      const action = button.dataset.keyRemap;
      button.textContent = `${KEYBOARD_ACTIONS[action]}: ${formatKeyCode(getKeyboardBindings()[action])} · REMAP`;
    });
  };
  $('panel-body').querySelectorAll('[data-key-remap]').forEach(button => {
    button.addEventListener('click', () => {
      const action = button.dataset.keyRemap;
      if (controllerInput.remappingAction) controllerInput.cancelRemap();
      beginKeyboardRemap(action);
      $('keyboard-remap-hint').textContent = `PRESS A KEY FOR ${KEYBOARD_ACTIONS[action]} · ESC TO CANCEL`;
    });
  });
  const onKeyboardRemap = event => {
    const action = getKeyboardRemapping();
    if (!action) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.code === 'Escape') {
      cancelKeyboardRemap();
      $('keyboard-remap-hint').textContent = 'KEYBOARD REMAP CANCELLED';
      return;
    }
    if (['ShiftLeft','ShiftRight','ControlLeft','ControlRight','AltLeft','AltRight','MetaLeft','MetaRight','CapsLock','NumLock','ScrollLock'].includes(event.code)) {
      $('keyboard-remap-hint').textContent = 'THAT KEY CANNOT BE ASSIGNED · PRESS A DIFFERENT KEY';
      return;
    }
    const result = setKeyboardBinding(action, event.code);
    if (!result.ok) {
      $('keyboard-remap-hint').textContent = `${formatKeyCode(event.code)} IS ALREADY ASSIGNED TO ${KEYBOARD_ACTIONS[result.conflict]} · CHOOSE ANOTHER KEY`;
      return;
    }
    $('keyboard-remap-hint').textContent = `${KEYBOARD_ACTIONS[action]} ASSIGNED TO ${formatKeyCode(event.code)}`;
    updateKeyboardButtons();
  };
  addEventListener('keydown', onKeyboardRemap, true);
  settingsUnsubscribers.push(() => removeEventListener('keydown', onKeyboardRemap, true));
  keyboardReset?.addEventListener('click', () => {
    if (getKeyboardRemapping()) cancelKeyboardRemap();
    resetKeyboardBindings();
    updateKeyboardButtons();
    $('keyboard-remap-hint').textContent = 'DEFAULT KEYBOARD CONTROLS RESTORED';
    toast('DEFAULT KEYBOARD CONTROLS RESTORED');
  });
  $('panel-body').querySelectorAll('[data-remap]').forEach(button => {
    button.addEventListener('click', () => {
      const action = button.dataset.remap;
      if (getKeyboardRemapping()) cancelKeyboardRemap();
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
  if (label === 'GAME CODE') bindProjectCode();
  if (label === 'OPERATORS') bindOperators();
  if (label === 'WEAPONS') { bindLoadoutEditor(); bindGunsmith(); }
  const mapSelect = $('map-select');
  if (mapSelect) {
    const updateMapDescription = () => {
      const selected = MAP_SELECT_OPTIONS.find(item => item.id === mapSelect.value) || MAP_SELECT_OPTIONS[0];
      $('map-selection-status').textContent = selected.name + ' · ' + selected.description;
    };
    mapSelect.addEventListener('change', updateMapDescription);
    updateMapDescription();
  }
  const modifierSelect = $('zombie-modifier');
  if (modifierSelect) modifierSelect.addEventListener('change', () => {
    const selected = ZOMBIE_MATCH_MODIFIERS.find(item => item.id === modifierSelect.value) || ZOMBIE_MATCH_MODIFIERS[0];
    $('zombie-modifier-description').textContent = selected.description;
  });
  const deployButtons = [...$('panel-body').querySelectorAll('[data-deploy-mode]')];
  for (const deployButton of deployButtons) deployButton.onclick = () => {
    if (!playHandler) {
      toast('Game is still loading. Please try again.');
      return;
    }
    $('panel').classList.remove('active');
    $('menu').classList.remove('active');
    inPanel = false;
    const mode = deployButton.dataset.deployMode;
    const selectedMap = mode === 'training' ? 'training' : ($('map-select')?.value || 'harbor');
    playHandler(mode, selectedMap, mode === 'zombies' ? ($('zombie-modifier')?.value || 'standard') : 'standard');
  };
  bindResetButton();
  $('menu').classList.remove('active');
  $('panel').classList.add('active');
  inPanel = true;
  panelFocus = 0;
  focusPanel();
}

function cancelReplayDeleteConfirmation() {
  const pending = pendingReplayDelete;
  if (!pending) return false;
  pendingReplayDelete = null;
  const confirmation = $('replay-delete-confirmation');
  if (confirmation) confirmation.hidden = true;
  const target = [...$('panel-body').querySelectorAll('[data-replay-delete], [data-replay-clear-all]')].find(button => button === pending.trigger);
  (target || $('replay-filter-status'))?.focus({ preventScroll: true });
  return true;
}

function back() {
  if (pendingReplayDelete) { cancelReplayDeleteConfirmation(); return; }
  if (confirmOpen) {
    closeResetConfirmation(false);
    return;
  }
  if (getKeyboardRemapping() || controllerInput?.remappingAction) {
    cancelKeyboardRemap();
    controllerInput?.cancelRemap();
    $('keyboard-remap-hint') && ($('keyboard-remap-hint').textContent = 'REMAP CANCELLED');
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

let applyGraphicsQuality = null;
export function initMenu(controller, options = {}) {
  controllerInput = controller;
  applyGraphicsQuality = typeof options.applyGraphicsQuality === 'function' ? options.applyGraphicsQuality : null;
  audioSystem.setScene('menu');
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
  $('panel-body').addEventListener('click', event => {
    const diagnosticsButton = event.target.closest('[data-run-release-diagnostics]');
    if (diagnosticsButton) {
      const output = $('release-diagnostics-output');
      const run = globalThis.operationZeroDiagnostics?.runReleaseDiagnostics;
      if (output) output.textContent = typeof run === 'function' ? formatReleaseDiagnostics(run()) : 'Local diagnostics are unavailable until the renderer has initialized.';
      return;
    }
    const historyReplayButton = event.target.closest('[data-match-history-replay]');
    if (historyReplayButton) {
      const replay = loadSave().replayHistory?.find(item => item.id === historyReplayButton.dataset.matchHistoryReplay);
      if (!replay || typeof replayHandler !== 'function') {
        const status = $('match-history-filter-status');
        if (status) { status.textContent = 'THIS REPLAY IS NO LONGER AVAILABLE.'; status.tabIndex = -1; status.focus({ preventScroll: true }); }
        toast('Saved replay is no longer available.');
        return;
      }
      replayHandler(replay);
      return;
    }
    const play = event.target.closest('[data-replay-play]');
    if (play) {
      const replay = loadSave().replayHistory?.find(item => item.id === play.dataset.replayPlay);
      if (!replay || typeof replayHandler !== 'function') { toast('Replay unavailable.'); return; }
      replayHandler(replay);
      return;
    }
    const pin = event.target.closest('[data-replay-pin]');
    if (pin) {
      const replayId = pin.dataset.replayPin;
      const save = loadSave(); const record = save.replayHistory?.find(item => item.id === replayId);
      let message = 'REPLAY NOT FOUND · NO CHANGE MADE';
      if (record) {
        const pinned = !record.pinned;
        const changed = setReplayPinned(save, record.id, pinned);
        const cleanupPreview = changed && save.replaySettings?.autoCleanup !== false ? previewReplayCleanup(save) : null;
        const persisted = changed && writeSave(save);
        message = (pinned ? 'REPLAY PINNED' : 'REPLAY UNPINNED') + (cleanupPreview?.removeCount ? ' · ' + cleanupPreview.removeCount + ' RECORDS NEED CLEANUP · PREVIEW BEFORE DELETING' : '') + (persisted ? ' · SAVED LOCALLY' : ' · SAVE FAILED · CHANGE MAY NOT PERSIST');
      }
      $('panel-body').innerHTML = replayLibraryHtml();
      const status = $('replay-filter-status');
      if (status) { status.textContent = message; status.tabIndex = -1; }
      const pinTarget = [...$('panel-body').querySelectorAll('[data-replay-pin]')].find(button => button.dataset.replayPin === replayId);
      (pinTarget || status)?.focus({ preventScroll: true });
      toast(message);
      return;
    }
    const previewButton = event.target.closest('[data-replay-preview-cleanup]');
    if (previewButton) {
      const preview = previewReplayCleanup(loadSave());
      $('replay-cleanup-preview').innerHTML = preview.removeCount || preview.overBudget ? '<p class="replay-cleanup-preview">CLEANUP WILL REMOVE ' + preview.removeCount + ' RECORDS · FREE ' + Math.round(preview.bytesFreed / 1024) + ' KB · KEEP ' + preview.remainingCount + (preview.overBudget ? ' · PINNED RECORDS STILL EXCEED BUDGET' : '') + '</p><button type="button" class="btn" data-replay-apply-cleanup aria-label="Apply replay cleanup and delete the unpinned records listed above">APPLY CLEANUP</button>' : '<p class="replay-cleanup-preview">NO CLEANUP REQUIRED.</p>';
      const previewStatus = $('replay-cleanup-preview');
      previewStatus.focus?.({ preventScroll: true });
      return;
    }
    const applyButton = event.target.closest('[data-replay-apply-cleanup]');
    if (applyButton) {
      const preview = previewReplayCleanup(loadSave());
      if (!preview.removeCount) { $('replay-cleanup-preview').textContent = 'NO RECORDS NEED CLEANUP.'; return; }
      const confirmation = $('replay-cleanup-confirmation');
      const description = $('replay-cleanup-confirm-description');
      if (description) description.textContent = 'This permanently deletes ' + preview.removeCount + ' unpinned replay record(s), freeing approximately ' + Math.round(preview.bytesFreed / 1024) + ' KiB. Pinned records are protected. This action cannot be undone.';
      if (confirmation) { confirmation.hidden = false; confirmation.querySelector('[data-replay-cleanup-cancel]')?.focus({ preventScroll: true }); }
      return;
    }
    const cleanupConfirm = event.target.closest('[data-replay-cleanup-confirm]');
    if (cleanupConfirm) {
      const confirmation = $('replay-cleanup-confirmation');
      if (confirmation) confirmation.hidden = true;
      const save = loadSave();
      const result = applyReplayCleanup(save);
      const persisted = result.applied && writeSave(save);
      const message = 'REPLAY CLEANUP REMOVED ' + result.removeCount + ' RECORDS · ' + (persisted ? 'SAVED LOCALLY' : 'SAVE FAILED · CHANGE MAY NOT PERSIST');
      $('panel-body').innerHTML = replayLibraryHtml();
      const status = $('replay-filter-status') || $('replay-library-summary');
      if (status) { status.textContent = message; status.tabIndex = -1; status.focus({ preventScroll: true }); }
      toast(message);
      return;
    }
    const cleanupCancel = event.target.closest('[data-replay-cleanup-cancel]');
    if (cleanupCancel) {
      const confirmation = $('replay-cleanup-confirmation');
      if (confirmation) confirmation.hidden = true;
      const apply = $('panel-body').querySelector('[data-replay-apply-cleanup]');
      const preview = $('panel-body').querySelector('[data-replay-preview-cleanup]');
      (apply || preview || $('replay-cleanup-preview'))?.focus({ preventScroll: true });
      return;
    }
    const confirmButton = event.target.closest('[data-replay-delete-confirm]');
    if (confirmButton && pendingReplayDelete) {
      const pending = pendingReplayDelete;
      pendingReplayDelete = null;
      const save = loadSave();
      const changed = pending.all ? clearReplayHistory(save) : deleteReplayRecord(save, pending.id);
      const persisted = changed && writeSave(save);
      const message = !changed ? 'REPLAY NOT FOUND · NO CHANGE MADE' : (pending.all ? 'ALL SAVED REPLAYS DELETED' : 'SAVED REPLAY DELETED') + (persisted ? ' · SAVED LOCALLY' : ' · SAVE FAILED · CHANGE MAY NOT PERSIST');
      $('panel-body').innerHTML = replayLibraryHtml();
      const status = $('replay-filter-status') || $('replay-library-summary');
      if (status) { status.textContent = message; status.tabIndex = -1; status.focus({ preventScroll: true }); }
      toast(message);
      return;
    }
    const cancelButton = event.target.closest('[data-replay-delete-cancel]');
    if (cancelButton && pendingReplayDelete) {
      cancelReplayDeleteConfirmation();
      return;
    }
    const remove = event.target.closest('[data-replay-delete]');
    const clearAll = event.target.closest('[data-replay-clear-all]');
    if (remove || clearAll) {
      pendingReplayDelete = { all: Boolean(clearAll), id: remove?.dataset.replayDelete || null, trigger: clearAll || remove };
      const confirmation = $('replay-delete-confirmation');
      const title = $('replay-delete-confirm-title');
      const description = $('replay-delete-confirm-description');
      const confirmAction = $('panel-body').querySelector('[data-replay-delete-confirm]');
      if (title) title.textContent = clearAll ? 'DELETE ALL SAVED REPLAYS?' : 'DELETE THIS SAVED REPLAY?';
      if (description) description.textContent = clearAll ? 'This permanently deletes every saved replay. Pinned and unpinned records will be removed. This action cannot be undone.' : 'This permanently deletes the selected replay recording. This action cannot be undone.';
      if (confirmAction) { confirmAction.textContent = clearAll ? 'DELETE ALL REPLAYS' : 'DELETE REPLAY'; confirmAction.setAttribute('aria-label', clearAll ? 'Confirm permanent deletion of all saved replays' : 'Confirm permanent deletion of this saved replay'); }
      if (confirmation) { confirmation.hidden = false; confirmation.querySelector('[data-replay-delete-cancel]')?.focus({ preventScroll: true }); }
      return;
    }
  });
    $('panel-body').addEventListener('input', event => {
    if (event.target.matches('[data-replay-search]')) applyReplayLibraryFilter();
    if (event.target.matches('[data-match-history-search]')) applyMatchHistoryFilter();
  });
  $('panel-body').addEventListener('change', event => {
    if (event.target.matches('[data-career-mode-filter]')) { applyCareerAnalyticsFilter(); return; }
    if (event.target.matches('[data-match-history-mode-filter]')) { applyMatchHistoryFilter(); return; }
    if (event.target.matches('[data-replay-mode-filter]')) { applyReplayLibraryFilter(); return; }
    if (!event.target.matches('[data-replay-retention], [data-replay-budget], [data-replay-auto-cleanup]')) return;
    const changedControl = event.target.matches('[data-replay-retention]') ? 'retention' : event.target.matches('[data-replay-budget]') ? 'budget' : 'auto-cleanup';
    const save = loadSave(); save.replaySettings = normalizeReplaySettings(save.replaySettings);
    if (changedControl === 'retention') save.replaySettings.retentionCount = Number(event.target.value);
    if (changedControl === 'budget') save.replaySettings.maxStorageKB = Number(event.target.value);
    if (changedControl === 'auto-cleanup') save.replaySettings.autoCleanup = event.target.checked;
    const cleanup = save.replaySettings.autoCleanup ? applyReplayCleanup(save) : null;
    const persisted = writeSave(save);
    const message = 'REPLAY STORAGE SETTINGS UPDATED' + (cleanup?.removeCount ? ' · CLEANUP REMOVED ' + cleanup.removeCount + ' RECORDS' : '') + (persisted ? ' · SAVED LOCALLY' : ' · SAVE FAILED · SETTINGS MAY NOT PERSIST');
    $('panel-body').innerHTML = replayLibraryHtml();
    const selector = changedControl === 'retention' ? '[data-replay-retention]' : changedControl === 'budget' ? '[data-replay-budget]' : '[data-replay-auto-cleanup]';
    const target = $('panel-body').querySelector(selector);
    const status = $('replay-filter-status');
    if (status) { status.textContent = message; status.tabIndex = -1; }
    (target || status)?.focus({ preventScroll: true });
    toast(message);
  });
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

  // Capture Escape before native select controls or embedded widgets can consume it.
  addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !inPanel) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    back();
  }, true);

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
      if (event.key === 'Escape' || event.key === 'Backspace') { event.preventDefault(); back(); return; }
      const active = document.activeElement;
      const editingText = active?.matches?.('textarea, input:not([type="range"]):not([type="checkbox"]):not([type="radio"])') || active?.isContentEditable;
      if (event.key === 'ArrowDown' && !editingText || event.key === 'Tab' && !event.shiftKey) {
        event.preventDefault();
        const count = panelFocusables().length;
        panelFocus = (panelFocus + 1) % count;
        focusPanel();
      } else if (event.key === 'ArrowUp' && !editingText || event.key === 'Tab' && event.shiftKey) {
        event.preventDefault();
        const count = panelFocusables().length;
        panelFocus = (panelFocus + count - 1) % count;
        focusPanel();
      }
      if (!editingText && event.key === 'ArrowLeft') { event.preventDefault(); adjustPanelFocus(-1); }
      if (!editingText && event.key === 'ArrowRight') { event.preventDefault(); adjustPanelFocus(1); }
      if (event.key === 'Enter' && active?.tagName === 'BUTTON') { event.preventDefault(); active.click(); }
      return;
    }
    if (!$('menu').classList.contains('active')) return;
    if (['ArrowDown', 's', 'S'].includes(event.key)) {
      event.preventDefault();
      index = (index + 1) % ITEMS.length;
      blip(440);
      focusMenu();
    }
    if (['ArrowUp', 'w', 'W'].includes(event.key)) {
      event.preventDefault();
      index = (index + ITEMS.length - 1) % ITEMS.length;
      blip(440);
      focusMenu();
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      select(index);
    }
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
        if (active?.tagName === 'BUTTON' || active?.tagName === 'SELECT') active.click();
        else if (active?.type === 'checkbox' || active?.type === 'radio') {
          active.checked = active.type === 'radio' ? true : !active.checked;
          active.dispatchEvent(new Event('change', { bubbles: true }));
        } else if (active?.type === 'range') adjustPanelFocus(1);
      }
      if (action === 'crouch' || action === 'pause') back();
    } else if ($('menu').classList.contains('active') && action === 'jump') {
      select(index);
    }
  });
  focusMenu();
}
