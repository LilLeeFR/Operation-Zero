export const ZOMBIE_WALL_BUYS = Object.freeze([
  Object.freeze({ id: 'vector-pulse', name: 'VECTOR PULSE', cost: 900, weaponId: 'vector-pulse', position: Object.freeze({ x: -9, z: 4 }) }),
  Object.freeze({ id: 'breaker-shot', name: 'BREAKER SHOT', cost: 1100, weaponId: 'breaker-shot', position: Object.freeze({ x: 9, z: 4 }) }),
  Object.freeze({ id: 'longwatch-dmr', name: 'LONGWATCH DMR', cost: 1400, weaponId: 'longwatch-dmr', position: Object.freeze({ x: -9, z: -11 }) }),
  Object.freeze({ id: 'sentinel-rail', name: 'SENTINEL RAIL', cost: 1800, weaponId: 'sentinel-rail', position: Object.freeze({ x: 9, z: -11 }) }),
]);

export const ZOMBIE_AMMO_STATION = Object.freeze({ id: 'ammo-resupply', name: 'AMMUNITION RESUPPLY', cost: 450, position: Object.freeze({ x: 0, z: 24 }) });
export const ZOMBIE_ROUTE_GATES = Object.freeze([
  Object.freeze({ id: 'south-gate', name: 'CENTRAL ACCESS GATE', cost: 1200, position: Object.freeze({ x: 0, z: 13 }) }),
  Object.freeze({ id: 'north-gate', name: 'RESEARCH WING GATE', cost: 1800, position: Object.freeze({ x: 0, z: -20 }) }),
]);
export const ZOMBIE_BARRICADES = Object.freeze([
  Object.freeze({ id: 'west-window', name: 'WEST WINDOW', costPerBoard: 100, maxBoards: 4, position: Object.freeze({ x: -30.5, z: 8 }) }),
  Object.freeze({ id: 'east-window', name: 'EAST WINDOW', costPerBoard: 100, maxBoards: 4, position: Object.freeze({ x: 30.5, z: 8 }) }),
  Object.freeze({ id: 'south-window', name: 'SOUTH WINDOW', costPerBoard: 100, maxBoards: 4, position: Object.freeze({ x: 0, z: 27 }) }),
]);

export const ZOMBIE_MAP_SECTORS = Object.freeze([
  Object.freeze({ id: 'records-annex', name: 'RECORDS ANNEX', routeId: 'north-gate', description: 'A sealed archive sector beyond the Research Wing gate.', position: Object.freeze({ x: 0, z: -26.5 }) }),
]);

export const ZOMBIE_SECTOR_ENCOUNTERS = Object.freeze([
  Object.freeze({
    sectorId: 'records-annex', routeId: 'north-gate', firstWave: 5,
    name: 'ARCHIVE BREACH', description: 'Containment gas leaks and tougher archive hostiles.',
    spawnPoints: Object.freeze([
      Object.freeze({ x: -8.2, z: -31.5 }), Object.freeze({ x: 8.2, z: -31.5 }),
      Object.freeze({ x: -5.8, z: -34.2 }), Object.freeze({ x: 5.8, z: -34.2 }),
    ]),
    healthMultiplier: 1.22, speedMultiplier: 1.08, damageMultiplier: 1.15,
    hazard: Object.freeze({ center: Object.freeze({ x: 0, z: -30 }), radius: 5.2, damage: 8, interval: 1.5 }),
  }),
]);

export function getZombieSectorEncounter(sectorId, wave, unlockedRoutes = []) {
  const encounter = ZOMBIE_SECTOR_ENCOUNTERS.find(item => item.sectorId === sectorId);
  if (!encounter || wave < encounter.firstWave || !unlockedRoutes.includes(encounter.routeId)) return null;
  return encounter;
}

export const ZOMBIE_SECTOR_OBJECTIVES = Object.freeze([
  Object.freeze({ id: 'restore-archive-relay', name: 'RESTORE ARCHIVE RELAY', description: 'Restore power to the Records Annex relay.', position: Object.freeze({ x: -4.2, z: -26.4 }), reward: 450 }),
  Object.freeze({ id: 'recover-archive-index', name: 'RECOVER ARCHIVE INDEX', description: 'Recover the encrypted archive index after the relay is secured.', position: Object.freeze({ x: 4.2, z: -26.4 }), reward: 650, requiresDefense: true }),
]);
export const ZOMBIE_SECTOR_DEFENSE = Object.freeze({ id: 'annex-relay-defense', name: 'DEFEND THE ARCHIVE RELAY', duration: 25, radius: 8, reward: 1200, controlReward: 1500 });

export const ZOMBIE_SECTOR_BOSS = Object.freeze({ id: 'annex-warden', name: 'ARCHIVE WARDEN', firstWave: 10, position: Object.freeze({ x: 0, z: -33.2 }), maxHealth: 1800, speed: 2.05, damage: 24, attackCooldown: 1.45, bonusPoints: 2500, lockdownSeconds: 35, lockdownRadius: 11, lockdownDamage: 12, lockdownDamageInterval: 5, reward: 3000 });

export class ZombieSectorBossEncounter {
  constructor() { this.status = 'locked'; this.remaining = ZOMBIE_SECTOR_BOSS.lockdownSeconds; this.damageCooldown = 0; this.rewardPaid = false; this.recoveryClaimed = false; }
  start({ wave = 1, sectorControlled = false } = {}) {
    if (!sectorControlled || wave < ZOMBIE_SECTOR_BOSS.firstWave || this.status !== 'locked') return false;
    this.status = 'active'; this.remaining = ZOMBIE_SECTOR_BOSS.lockdownSeconds; return this.snapshot();
  }
  update(deltaSeconds, { playerInSector = false, bossAlive = true } = {}) {
    if (this.status !== 'active') return this.snapshot();
    const dt = clamp(Number(deltaSeconds) || 0, 0, .25);
    this.remaining = Math.max(0, this.remaining - dt);
    this.damageCooldown = Math.max(0, this.damageCooldown - dt);
    const damage = !playerInSector && this.damageCooldown <= 0 ? ZOMBIE_SECTOR_BOSS.lockdownDamage : 0;
    if (damage) this.damageCooldown = ZOMBIE_SECTOR_BOSS.lockdownDamageInterval;
    if (!bossAlive) { this.status = 'secured'; this.remaining = 0; }
    else if (this.remaining <= 0) this.status = 'breached';
    return { ...this.snapshot(), damage };
  }
  defeatBoss() { if (!['active', 'breached'].includes(this.status) || this.rewardPaid) return false; this.status = 'secured'; this.remaining = 0; this.rewardPaid = true; return { reward: ZOMBIE_SECTOR_BOSS.reward, status: this.status }; }
  claimRecovery() {
    if (this.status !== 'secured' || this.recoveryClaimed) return false;
    this.recoveryClaimed = true;
    return { reward: 1800, status: 'recovered' };
  }
  snapshot() { return { status: this.status, remaining: this.remaining, rewardPaid: this.rewardPaid, recoveryClaimed: this.recoveryClaimed, radius: ZOMBIE_SECTOR_BOSS.lockdownRadius }; }
}

export const ZOMBIE_ANNEX_UPGRADES = Object.freeze([
  Object.freeze({ id: 'annex-gas-filtration', name: 'GAS FILTRATION ARRAY', description: 'Cuts Records Annex toxic-gas damage in half.', cost: 1200, gasDamageMultiplier: .5, killBonus: 0 }),
  Object.freeze({ id: 'annex-security-grid', name: 'SECURITY GRID', description: 'Awards 50 bonus points for each hostile eliminated inside the Annex.', cost: 1800, gasDamageMultiplier: 1, killBonus: 50 }),
]);

export class ZombieAnnexRecoverySystem {
  constructor() { this.upgrades = new Set(); this.contract = { accepted: false, progress: 0, completed: 0, rewardPoints: 0 }; }
  purchaseUpgrade(id, points) {
    const item = ZOMBIE_ANNEX_UPGRADES.find(entry => entry.id === id);
    if (!item || this.upgrades.has(id) || points < item.cost) return false;
    this.upgrades.add(id);
    return { ...item, pointsRemaining: points - item.cost };
  }
  get gasDamageMultiplier() { return this.upgrades.has('annex-gas-filtration') ? .5 : 1; }
  get annexKillBonus() { return this.upgrades.has('annex-security-grid') ? 50 : 0; }
  acceptContract() {
    if (this.contract.accepted || this.contract.completed >= 3) return false;
    this.contract.accepted = true; this.contract.progress = 0;
    return this.snapshot();
  }
  registerAnnexKill() {
    if (!this.contract.accepted || this.contract.completed >= 3) return false;
    this.contract.progress++;
    if (this.contract.progress < 8) return { completed: false, progress: this.contract.progress, target: 8 };
    this.contract.accepted = false; this.contract.completed++;
    this.contract.rewardPoints += 900;
    return { completed: true, progress: 8, target: 8, reward: 900, contractsCompleted: this.contract.completed };
  }
  snapshot() { return { upgrades: [...this.upgrades], contract: { ...this.contract }, gasDamageMultiplier: this.gasDamageMultiplier, annexKillBonus: this.annexKillBonus }; }
}

export const ZOMBIE_ANNEX_MISSIONS = Object.freeze([
  Object.freeze({ id: 'annex-breach-sweep', name: 'BREACH SWEEP', description: 'Eliminate 10 hostiles inside the Records Annex.', event: 'kill', target: 10, reward: 1200 }),
  Object.freeze({ id: 'annex-hold-line', name: 'HOLD THE LINE', description: 'Remain inside the Records Annex for 45 seconds while the mission is active.', event: 'hold', target: 45, reward: 1500 }),
  Object.freeze({ id: 'annex-systems-engineer', name: 'SYSTEMS ENGINEER', description: 'Install both Annex security upgrades.', event: 'upgrade', target: 2, reward: 1800 }),
]);

export const ZOMBIE_ANNEX_OPERATION_VARIANTS = Object.freeze([
  Object.freeze({ id: 'standard', name: 'STANDARD CONTAINMENT', description: 'Baseline Annex objectives and rewards.', targetMultiplier: 1, holdMultiplier: 1, rewardMultiplier: 1 }),
  Object.freeze({ id: 'rapid-response', name: 'RAPID RESPONSE', description: 'Shorter objectives with a reduced point payout.', targetMultiplier: .8, holdMultiplier: .8, rewardMultiplier: .9 }),
  Object.freeze({ id: 'high-pressure', name: 'HIGH PRESSURE', description: 'More demanding objectives with a larger point payout.', targetMultiplier: 1.35, holdMultiplier: 1.35, rewardMultiplier: 1.5 }),
  Object.freeze({ id: 'containment', name: 'CONTAINMENT HOLD', description: 'Longer hold objectives and moderately increased rewards.', targetMultiplier: 1.15, holdMultiplier: 1.5, rewardMultiplier: 1.25 }),
]);
export function getZombieAnnexOperationVariant(id = 'standard') {
  return ZOMBIE_ANNEX_OPERATION_VARIANTS.find(item => item.id === id) || ZOMBIE_ANNEX_OPERATION_VARIANTS[0];
}

export class ZombieAnnexMissionSystem {
 constructor(){this.completed=new Set();this.activeId=null;this.progress=0;this.totalReward=0;this.masteryClaimed=false;this.cyclesCompleted=0;this.cycleNumber=1;this.missionsCompleted=0;this.elitePoints=0;this.variantId='standard';this.variantRuns={};}
 get activeMission(){const base=ZOMBIE_ANNEX_MISSIONS.find(x=>x.id===this.activeId);if(!base)return null;const scale=this.cycleNumber-1;const variant=getZombieAnnexOperationVariant(this.variantId);const baseTarget=base.target+(base.event==='kill'?scale*2:base.event==='hold'?scale*5:0);const targetMultiplier=base.event==='hold'?variant.holdMultiplier:variant.targetMultiplier;return {...base,target:Math.max(1,Math.ceil(baseTarget*targetMultiplier)),reward:Math.max(0,Math.round(base.reward*(1+scale*.2)*variant.rewardMultiplier)),elite:scale>0,cycle:this.cycleNumber,variantId:variant.id,variantName:variant.name};}
 acceptNext(upgradeCount=0,variantId=this.variantId){if(this.activeId)return false;this.variantId=getZombieAnnexOperationVariant(variantId).id;if(this.completed.size>=ZOMBIE_ANNEX_MISSIONS.length){this.completed.clear();this.cycleNumber++;}const base=ZOMBIE_ANNEX_MISSIONS.find(x=>!this.completed.has(x.id));if(!base)return false;this.activeId=base.id;const mission=this.activeMission;this.progress=base.event==='upgrade'?Math.min(mission.target,Math.max(0,Math.floor(upgradeCount))):0;if(this.progress>=mission.target)return this.complete();return {accepted:true,mission,progress:this.progress,target:mission.target};}
 registerKill(){return this.advance('kill',1);} registerUpgrade(count){return this.advance('upgrade',Math.max(0,Math.floor(Number(count)||0))-this.progress);} update(dt,{insideAnnex=false}={}){return insideAnnex?this.advance('hold',Math.max(0,Number(dt)||0)):false;}
 advance(event,amount){const mission=this.activeMission;if(!mission||mission.event!==event||amount<=0)return false;this.progress=Math.min(mission.target,this.progress+amount);return this.progress>=mission.target?this.complete():{completed:false,missionId:mission.id,progress:Math.floor(this.progress),target:mission.target,cycle:mission.cycle};}
 complete(){const mission=this.activeMission;if(!mission||this.completed.has(mission.id))return false;this.completed.add(mission.id);this.totalReward+=mission.reward;this.elitePoints+=mission.elite?mission.reward:0;this.missionsCompleted++;this.variantRuns[mission.variantId]=(this.variantRuns[mission.variantId]||0)+1;this.activeId=null;this.progress=0;const cycleComplete=this.completed.size===ZOMBIE_ANNEX_MISSIONS.length;const mastery=cycleComplete&&!this.masteryClaimed;if(mastery)this.masteryClaimed=true;const eliteCycleComplete=cycleComplete&&mission.elite;if(eliteCycleComplete)this.cyclesCompleted++;return {completed:true,mission,reward:mission.reward,mastery,masteryReward:mastery?2500:0,cycleComplete,eliteCycleComplete,cycle:this.cycleNumber,completedCount:this.completed.size,total:ZOMBIE_ANNEX_MISSIONS.length};}
 snapshot(){const mission=this.activeMission;return {activeId:this.activeId,progress:this.progress,completedIds:[...this.completed],completedCount:this.completed.size,totalReward:this.totalReward,masteryClaimed:this.masteryClaimed,cyclesCompleted:this.cyclesCompleted,cycleNumber:this.cycleNumber,missionsCompleted:this.missionsCompleted,elitePoints:this.elitePoints,variantId:this.variantId,variantRuns:{...this.variantRuns},cosmeticUnlocked:this.masteryClaimed,activeMission:mission?{...mission}:null};}
}

export const ZOMBIE_ANNEX_OPERATION_CHAIN = Object.freeze({
  id: 'annex-containment-recovery',
  name: 'CONTAINMENT RECOVERY SEQUENCE',
  description: 'Stabilize Annex systems, complete a recovery contract, then clear the remaining hostiles.',
  phases: Object.freeze([
    Object.freeze({ id: 'systems', name: 'STABILIZE ANNEX SYSTEMS', description: 'Install both permanent Annex security upgrades.', event: 'upgrade', target: 2, reward: 600 }),
    Object.freeze({ id: 'contract', name: 'COMPLETE A RECOVERY CONTRACT', description: 'Finish one eight-hostile Annex recovery contract.', event: 'contract', target: 1, reward: 1000 }),
    Object.freeze({ id: 'sweep', name: 'CLEAR ANNEX HOSTILES', description: 'Eliminate the required number of hostiles inside the Records Annex.', event: 'kill', target: 12, reward: 1400 }),
  ]),
  completionReward: 2500,
});

export class ZombieAnnexOperationChainSystem {
  constructor() { this.status = 'ready'; this.phaseIndex = 0; this.progress = 0; this.runsStarted = 0; this.runsCompleted = 0; this.totalReward = 0; this.variantId = 'standard'; this.variantRuns = {}; this.currentTarget = 0; }
  get phase() {
    const base = ZOMBIE_ANNEX_OPERATION_CHAIN.phases[this.phaseIndex];
    if (!base || this.status !== 'active') return null;
    return { ...base, target: this.currentTarget, reward: Math.round(base.reward * (1 + (this.runsStarted - 1) * .15) * getZombieAnnexOperationVariant(this.variantId).rewardMultiplier), variantId: this.variantId };
  }
  accept(upgradeCount = 0, variantId = 'standard') {
    if (this.status === 'active') return false;
    this.status = 'active'; this.phaseIndex = 0; this.progress = 0; this.runsStarted++; this.variantId = getZombieAnnexOperationVariant(variantId).id;
    const scale = 1 + (this.runsStarted - 1) * .15;
    const variant = getZombieAnnexOperationVariant(this.variantId);
    this.currentTarget = ZOMBIE_ANNEX_OPERATION_CHAIN.phases[0].target;
    this.progress = Math.min(this.currentTarget, Math.max(0, Math.floor(upgradeCount)));
    const events = [];
    if (this.progress >= this.currentTarget) events.push(...this.advancePhase());
    return { accepted: true, snapshot: this.snapshot(), events };
  }
  registerUpgrade(count) {
    if (this.status !== 'active' || this.phase?.event !== 'upgrade') return false;
    this.progress = Math.min(this.currentTarget, Math.max(this.progress, Math.floor(Number(count) || 0)));
    return this.progress >= this.currentTarget ? this.advancePhase() : this.snapshot();
  }
  registerContract() { return this.advance('contract', 1); }
  registerKill() { return this.advance('kill', 1); }
  advance(event, amount) {
    const phase = this.phase;
    if (!phase || phase.event !== event || amount <= 0) return false;
    this.progress = Math.min(this.currentTarget, this.progress + amount);
    return this.progress >= this.currentTarget ? this.advancePhase() : this.snapshot();
  }
  advancePhase() {
    const completedPhase = this.phase;
    if (!completedPhase) return [];
    const reward = completedPhase.reward;
    this.totalReward += reward;
    const events = [{ type: 'phase-complete', phase: completedPhase, reward }];
    this.phaseIndex++;
    this.progress = 0;
    if (this.phaseIndex >= ZOMBIE_ANNEX_OPERATION_CHAIN.phases.length) {
      this.status = 'completed';
      this.runsCompleted++;
      this.variantRuns[this.variantId] = (this.variantRuns[this.variantId] || 0) + 1;
      const completionReward = Math.round(ZOMBIE_ANNEX_OPERATION_CHAIN.completionReward * (1 + (this.runsStarted - 1) * .15) * getZombieAnnexOperationVariant(this.variantId).rewardMultiplier);
      this.totalReward += completionReward;
      events.push({ type: 'operation-complete', reward: completionReward, variantId: this.variantId });
    } else {
      const next = ZOMBIE_ANNEX_OPERATION_CHAIN.phases[this.phaseIndex];
      const scale = 1 + (this.runsStarted - 1) * .15;
      const variant = getZombieAnnexOperationVariant(this.variantId);
      this.currentTarget = Math.max(1, Math.ceil(next.target * (next.event === 'kill' ? scale * variant.targetMultiplier : 1)));
    }
    return events;
  }
  snapshot() {
    const phase = this.phase;
    return { status: this.status, phaseIndex: this.phaseIndex, phase: phase ? { ...phase } : null, progress: this.progress, runsStarted: this.runsStarted, runsCompleted: this.runsCompleted, totalReward: this.totalReward, variantId: this.variantId, variantRuns: { ...this.variantRuns } };
  }
}

export const ZOMBIE_ANNEX_SURGE = Object.freeze({
  firstWave: 8,
  waveInterval: 3,
  warningDuration: 6,
  activeDuration: 18,
  cooldownDuration: 12,
  hazardCenter: Object.freeze({ x: 0, z: -26.4 }),
  hazardRadius: 6.2,
  damage: 7,
  damageInterval: 3.5,
  hostileSpeedMultiplier: 1.15,
  reward: 1000,
});

export class ZombieAnnexContainmentEventSystem {
  constructor() { this.status = 'idle'; this.remaining = 0; this.nextWave = ZOMBIE_ANNEX_SURGE.firstWave; this.damageCooldown = 0; this.surgesCompleted = 0; this.exposureDamage = 0; this.pointsEarned = 0; this.lastWave = 0; }
  get hostileSpeedMultiplier() { return this.status === 'active' ? ZOMBIE_ANNEX_SURGE.hostileSpeedMultiplier : 1; }
  update(dt, { wave = 1, sectorSecured = false, playerInHazardZone = false } = {}) {
    const delta = Math.max(0, Number(dt) || 0);
    let event = null;
    let damage = 0;
    this.damageCooldown = Math.max(0, this.damageCooldown - delta);
    if (!sectorSecured) return { ...this.snapshot(), event, damage };
    if (this.status === 'idle' && wave >= this.nextWave) {
      this.status = 'warning'; this.remaining = ZOMBIE_ANNEX_SURGE.warningDuration; this.lastWave = wave;
      event = 'warning';
    } else if (this.status === 'warning') {
      this.remaining = Math.max(0, this.remaining - delta);
      if (this.remaining <= 0) { this.status = 'active'; this.remaining = ZOMBIE_ANNEX_SURGE.activeDuration; this.damageCooldown = 0; event = 'active'; }
    } else if (this.status === 'active') {
      this.remaining = Math.max(0, this.remaining - delta);
      if (playerInHazardZone && this.damageCooldown <= 0) {
        damage = ZOMBIE_ANNEX_SURGE.damage;
        this.exposureDamage += damage;
        this.damageCooldown = ZOMBIE_ANNEX_SURGE.damageInterval;
      }
      if (this.remaining <= 0) {
        this.status = 'cooldown'; this.remaining = ZOMBIE_ANNEX_SURGE.cooldownDuration;
        this.surgesCompleted++; this.pointsEarned += ZOMBIE_ANNEX_SURGE.reward;
        this.nextWave = wave + ZOMBIE_ANNEX_SURGE.waveInterval;
        event = 'complete';
      }
    } else if (this.status === 'cooldown') {
      this.remaining = Math.max(0, this.remaining - delta);
      if (this.remaining <= 0) { this.status = 'idle'; event = 'cooled'; }
    }
    return { ...this.snapshot(), event, damage, reward: event === 'complete' ? ZOMBIE_ANNEX_SURGE.reward : 0 };
  }
  snapshot() { return { status: this.status, remaining: this.remaining, nextWave: this.nextWave, surgesCompleted: this.surgesCompleted, exposureDamage: this.exposureDamage, pointsEarned: this.pointsEarned, hostileSpeedMultiplier: this.hostileSpeedMultiplier }; }
}

export const ZOMBIE_ANNEX_FORMATIONS = Object.freeze({
  'surge-response': Object.freeze({ id: 'surge-response', name: 'SURGE RESPONSE FORMATION', count: 2, healthMultiplier: 1.08, speedMultiplier: 1.12, damageMultiplier: 1.05, rewardMultiplier: 1.15 }),
  'operation-sweep': Object.freeze({ id: 'operation-sweep', name: 'OPERATION SWEEP FORMATION', count: 2, healthMultiplier: 1.12, speedMultiplier: 1.08, damageMultiplier: 1.08, rewardMultiplier: 1.2 }),
});

export class ZombieAnnexFormationDirector {
  constructor() { this.triggered = new Set(); this.pending = new Map(); this.active = new Map(); this.sequence = 0; this.formationsTriggered = 0; this.formationsCleared = 0; this.formationHostilesEliminated = 0; this.bonusPoints = 0; }
  trigger(type, wave) {
    const definition = ZOMBIE_ANNEX_FORMATIONS[type];
    const key = String(type) + ':' + Math.max(1, Math.floor(Number(wave) || 1));
    if (!definition || this.triggered.has(key) || this.active.size || this.pending.size) return false;
    this.triggered.add(key);
    const id = 'annex-formation-' + type + '-' + wave + '-' + (++this.sequence);
    const formation = { ...definition, id, wave, remaining: definition.count, warningRemaining: 2.5 };
    this.pending.set(id, formation);
    this.formationsTriggered++;
    return { ...formation };
  }
  update(dt) {
    const delta = Math.max(0, Number(dt) || 0);
    const ready = [];
    for (const [id, formation] of this.pending) {
      formation.warningRemaining = Math.max(0, formation.warningRemaining - delta);
      if (formation.warningRemaining <= 0) {
        this.pending.delete(id);
        const active = { ...formation };
        delete active.warningRemaining;
        this.active.set(id, active);
        ready.push({ ...active });
      }
    }
    return ready;
  }
  registerElimination(id, bonus = 0) {
    const formation = this.active.get(id);
    if (!formation) return false;
    formation.remaining = Math.max(0, formation.remaining - 1);
    this.formationHostilesEliminated++;
    this.bonusPoints += Math.max(0, Math.floor(Number(bonus) || 0));
    if (formation.remaining > 0) return { completed: false, remaining: formation.remaining };
    this.active.delete(id);
    this.formationsCleared++;
    return { completed: true, formationId: id, bonusPoints: this.bonusPoints };
  }
  snapshot() { return { formationsTriggered: this.formationsTriggered, formationsCleared: this.formationsCleared, formationHostilesEliminated: this.formationHostilesEliminated, bonusPoints: this.bonusPoints, pending: [...this.pending.values()].map(item => ({ ...item })), active: [...this.active.values()].map(item => ({ ...item })) }; }
}

export class ZombieAnnexWaveDirector {
  constructor() {
    this.currentProfile = { wave: 0, extraHostiles: 0, spawnIntervalMultiplier: 1, aliveLimitBonus: 0, rewardMultiplier: 1, challenge: null };
    this.adaptiveEventsTriggered = 0;
    this.adaptiveHostilesAdded = 0;
    this.challengesCompleted = 0;
    this.challengesExpired = 0;
    this.challengeRewardPoints = 0;
  }
  get rewardMultiplier() { return this.currentProfile.rewardMultiplier || 1; }
  startWave({ wave = 1, surgeActive = false, operationSweep = false, formationsCleared = 0 } = {}) {
    if (this.currentProfile.challenge && !this.currentProfile.challenge.completed) this.challengesExpired++;
    const surge = Boolean(surgeActive);
    const sweep = Boolean(operationSweep);
    const cleared = Math.max(0, Math.floor(Number(formationsCleared) || 0));
    const extraHostiles = surge && sweep ? 3 : surge || sweep ? 2 : cleared > 0 && wave >= 10 ? 1 : 0;
    const profile = surge && sweep
      ? { spawnIntervalMultiplier: .82, aliveLimitBonus: 2, rewardMultiplier: 1.25 }
      : surge
        ? { spawnIntervalMultiplier: .88, aliveLimitBonus: 1, rewardMultiplier: 1.15 }
        : sweep
          ? { spawnIntervalMultiplier: .92, aliveLimitBonus: 1, rewardMultiplier: 1.2 }
          : extraHostiles
            ? { spawnIntervalMultiplier: .97, aliveLimitBonus: 0, rewardMultiplier: 1.05 }
            : { spawnIntervalMultiplier: 1, aliveLimitBonus: 0, rewardMultiplier: 1 };
    const challenge = extraHostiles ? {
      title: surge && sweep ? 'DUAL CONTAINMENT PRESSURE' : surge ? 'SURGE RESPONSE' : sweep ? 'OPERATION SWEEP' : 'FORMATION CLEANUP',
      target: extraHostiles,
      progress: 0,
      reward: 400 + extraHostiles * 175,
      completed: false,
    } : null;
    this.currentProfile = { wave, extraHostiles, ...profile, challenge };
    if (extraHostiles) {
      this.adaptiveEventsTriggered++;
      this.adaptiveHostilesAdded += extraHostiles;
    }
    return this.snapshot();
  }
  registerAnnexElimination() {
    const challenge = this.currentProfile.challenge;
    if (!challenge || challenge.completed) return false;
    challenge.progress = Math.min(challenge.target, challenge.progress + 1);
    if (challenge.progress < challenge.target) return { completed: false, progress: challenge.progress, target: challenge.target };
    challenge.completed = true;
    this.challengesCompleted++;
    this.challengeRewardPoints += challenge.reward;
    return { completed: true, reward: challenge.reward, title: challenge.title };
  }
  snapshot() {
    return {
      ...this.currentProfile,
      challenge: this.currentProfile.challenge ? { ...this.currentProfile.challenge } : null,
      adaptiveEventsTriggered: this.adaptiveEventsTriggered,
      adaptiveHostilesAdded: this.adaptiveHostilesAdded,
      challengesCompleted: this.challengesCompleted,
      challengesExpired: this.challengesExpired,
      challengeRewardPoints: this.challengeRewardPoints,
    };
  }
}

export const ZOMBIE_ANNEX_EVENT_CONTRACTS = Object.freeze([
  Object.freeze({ id: 'vent-stabilization', name: 'VENT STABILIZATION', description: 'Contain a vent surge and clear one Annex formation.', requirements: Object.freeze({ annexSurgesCompleted: 1, annexFormationsCleared: 1 }), reward: 1800 }),
  Object.freeze({ id: 'operation-sweep', name: 'OPERATION SWEEP', description: 'Complete an operation chain and one adaptive wave challenge.', requirements: Object.freeze({ annexOperationsCompleted: 1, annexAdaptiveChallengesCompleted: 1 }), reward: 2200 }),
  Object.freeze({ id: 'adaptive-containment', name: 'ADAPTIVE CONTAINMENT', description: 'Complete two adaptive challenges and clear two Annex formations.', requirements: Object.freeze({ annexAdaptiveChallengesCompleted: 2, annexFormationsCleared: 2 }), reward: 2600 }),
]);

export class ZombieAnnexEventContractSystem {
  constructor() { this.status = 'ready'; this.activeId = null; this.baseline = {}; this.progress = {}; this.accepted = 0; this.completed = 0; this.pointsEarned = 0; this.completedById = {}; }
  get activeContract() { return ZOMBIE_ANNEX_EVENT_CONTRACTS.find(item => item.id === this.activeId) || null; }
  accept(id, current = {}) {
    if (this.status === 'active' || !ZOMBIE_ANNEX_EVENT_CONTRACTS.some(item => item.id === id)) return false;
    const contract = ZOMBIE_ANNEX_EVENT_CONTRACTS.find(item => item.id === id);
    this.activeId = id; this.status = 'active'; this.accepted++;
    this.baseline = Object.fromEntries(Object.keys(contract.requirements).map(key => [key, Math.max(0, Number(current[key]) || 0)]));
    this.progress = Object.fromEntries(Object.keys(contract.requirements).map(key => [key, 0]));
    return { accepted: true, snapshot: this.snapshot() };
  }
  update(current = {}) {
    const contract = this.activeContract;
    if (this.status !== 'active' || !contract) return false;
    let complete = true;
    for (const [key, target] of Object.entries(contract.requirements)) {
      this.progress[key] = Math.min(target, Math.max(0, (Number(current[key]) || 0) - (this.baseline[key] || 0)));
      if (this.progress[key] < target) complete = false;
    }
    if (!complete) return { completed: false, snapshot: this.snapshot() };
    this.status = 'completed'; this.completed++;
    const reward = Math.round(contract.reward * (1 + (this.accepted - 1) * .1));
    this.pointsEarned += reward;
    this.completedById[contract.id] = (this.completedById[contract.id] || 0) + 1;
    return { completed: true, id: contract.id, name: contract.name, reward, snapshot: this.snapshot() };
  }
  snapshot() {
    const contract = this.activeContract;
    return { status: this.status, activeId: this.activeId, activeContract: contract ? { ...contract, requirements: { ...contract.requirements } } : null, baseline: { ...this.baseline }, progress: { ...this.progress }, accepted: this.accepted, completed: this.completed, pointsEarned: this.pointsEarned, completedById: { ...this.completedById } };
  }
}

export const ZOMBIE_ANNEX_TACTICAL_OPERATIONS = Object.freeze([
  Object.freeze({ id: 'containment-command', name: 'CONTAINMENT COMMAND', description: 'Complete a linked event contract, an operation chain, a surge and a formation clear.', requirements: Object.freeze({ annexEventContractsCompleted: 1, annexOperationsCompleted: 1, annexSurgesCompleted: 1, annexFormationsCleared: 1 }), reward: 3500 }),
  Object.freeze({ id: 'archive-purge', name: 'ARCHIVE PURGE', description: 'Complete an operation chain, two adaptive challenges and two formation clears.', requirements: Object.freeze({ annexOperationsCompleted: 1, annexAdaptiveChallengesCompleted: 2, annexFormationsCleared: 2 }), reward: 4200 }),
  Object.freeze({ id: 'full-annex-recovery', name: 'FULL ANNEX RECOVERY', description: 'Complete two event contracts, two operation chains and two containment surges.', requirements: Object.freeze({ annexEventContractsCompleted: 2, annexOperationsCompleted: 2, annexSurgesCompleted: 2 }), reward: 6000 }),
]);

export class ZombieAnnexTacticalOperationSystem {
  constructor() { this.status = 'ready'; this.activeId = null; this.baseline = {}; this.progress = {}; this.started = 0; this.completed = 0; this.pointsEarned = 0; this.completedById = {}; }
  get activeOperation() { return ZOMBIE_ANNEX_TACTICAL_OPERATIONS.find(item => item.id === this.activeId) || null; }
  accept(id, current = {}) {
    if (this.status === 'active' || !ZOMBIE_ANNEX_TACTICAL_OPERATIONS.some(item => item.id === id)) return false;
    const operation = ZOMBIE_ANNEX_TACTICAL_OPERATIONS.find(item => item.id === id);
    this.activeId = id; this.status = 'active'; this.started++;
    this.baseline = Object.fromEntries(Object.keys(operation.requirements).map(key => [key, Math.max(0, Number(current[key]) || 0)]));
    this.progress = Object.fromEntries(Object.keys(operation.requirements).map(key => [key, 0]));
    return { accepted: true, snapshot: this.snapshot() };
  }
  update(current = {}) {
    const operation = this.activeOperation;
    if (this.status !== 'active' || !operation) return false;
    let complete = true;
    for (const [key, target] of Object.entries(operation.requirements)) {
      this.progress[key] = Math.min(target, Math.max(0, (Number(current[key]) || 0) - (this.baseline[key] || 0)));
      if (this.progress[key] < target) complete = false;
    }
    if (!complete) return { completed: false, snapshot: this.snapshot() };
    this.status = 'completed'; this.completed++;
    const reward = Math.round(operation.reward * (1 + (this.started - 1) * .12));
    this.pointsEarned += reward;
    this.completedById[operation.id] = (this.completedById[operation.id] || 0) + 1;
    return { completed: true, id: operation.id, name: operation.name, reward, snapshot: this.snapshot() };
  }
  snapshot() {
    const operation = this.activeOperation;
    return { status: this.status, activeId: this.activeId, activeOperation: operation ? { ...operation, requirements: { ...operation.requirements } } : null, baseline: { ...this.baseline }, progress: { ...this.progress }, started: this.started, completed: this.completed, pointsEarned: this.pointsEarned, completedById: { ...this.completedById } };
  }
}

export const ZOMBIE_ANNEX_CAMPAIGN_CHAPTERS = Object.freeze([
  Object.freeze({ id: 'chapter-01-containment-breach', title: 'CHAPTER 01 · CONTAINMENT BREACH', description: 'Trace the first breach, recover an intel cache, open a Records Annex route and defeat the Archive Warden.', intelId: 'intel-containment-breach', intel: 'The quarantine perimeter was not breached from outside. Internal access logs show the first lockdown command was issued by a terminal that had already been marked offline.', requirements: Object.freeze({ secretsFound: 1, sectorsUnlocked: 1, bossesDefeated: 1 }), rewardXP: 600 }),
  Object.freeze({ id: 'chapter-02-black-ledger', title: 'CHAPTER 02 · THE BLACK LEDGER', description: 'Recover three caches, complete an event contract and secure an Annex operation chain.', intelId: 'intel-black-ledger', intel: 'The Black Ledger lists every evacuation transfer. Several entries were signed after the listed personnel had already been moved to sealed containment.', requirements: Object.freeze({ secretsFound: 3, annexEventContractsCompleted: 1, annexOperationsCompleted: 1 }), requiresChapter: 'chapter-01-containment-breach', rewardXP: 1000 }),
  Object.freeze({ id: 'chapter-03-quiet-directive', title: 'CHAPTER 03 · QUIET DIRECTIVE', description: 'Complete tactical operations, contain repeated surges and finish adaptive challenges.', intelId: 'intel-quiet-directive', intel: 'A dormant directive called QUIET was attached to the surge-control schedule. Its activation record is older than the facility itself.', requirements: Object.freeze({ annexTacticalOperationsCompleted: 3, annexSurgesCompleted: 5, annexAdaptiveChallengesCompleted: 5 }), requiresChapter: 'chapter-02-black-ledger', rewardXP: 1500 }),
  Object.freeze({ id: 'chapter-04-zero-protocol', title: 'CHAPTER 04 · ZERO PROTOCOL', description: 'Master the Annex operation network and recover its final command record.', intelId: 'intel-zero-protocol', intel: 'ZERO PROTOCOL is not an evacuation plan. It is a containment archive instruction: preserve the evidence, isolate the command chain, and leave the final record sealed.', requirements: Object.freeze({ annexTacticalOperationsCompleted: 10, annexEventContractsCompleted: 10, annexFormationsCleared: 10 }), requiresChapter: 'chapter-03-quiet-directive', rewardXP: 2200 }),
]);

export function getZombieAnnexCampaignChapters(save = {}) {
  const profile = save?.profile || {};
  const completed = new Set(Array.isArray(profile.zombieAnnexCampaignChapters) ? profile.zombieAnnexCampaignChapters : []);
  const intel = new Set(Array.isArray(profile.zombieAnnexStoryIntel) ? profile.zombieAnnexStoryIntel : []);
  return ZOMBIE_ANNEX_CAMPAIGN_CHAPTERS.map(chapter => ({ ...chapter, requirements: { ...chapter.requirements }, completed: completed.has(chapter.id), intelRecovered: intel.has(chapter.intelId) }));
}

export function awardZombieAnnexCampaignChapters(save = {}) {
  const number = value => Math.max(0, Math.floor(Number(value) || 0));
  save.profile ||= {};
  save.profile.zombieCareerTotals ||= {};
  save.profile.zombieAnnexCampaignChapters = Array.isArray(save.profile.zombieAnnexCampaignChapters) ? [...new Set(save.profile.zombieAnnexCampaignChapters.filter(id => ZOMBIE_ANNEX_CAMPAIGN_CHAPTERS.some(chapter => chapter.id === id)))] : [];
  save.profile.zombieAnnexStoryIntel = Array.isArray(save.profile.zombieAnnexStoryIntel) ? [...new Set(save.profile.zombieAnnexStoryIntel.filter(id => ZOMBIE_ANNEX_CAMPAIGN_CHAPTERS.some(chapter => chapter.intelId === id)))] : [];
  save.profile.zombieAnnexCampaignChapterXP = number(save.profile.zombieAnnexCampaignChapterXP);
  const completed = new Set(save.profile.zombieAnnexCampaignChapters);
  const totals = save.profile.zombieCareerTotals;
  const newlyUnlocked = [];
  for (const chapter of ZOMBIE_ANNEX_CAMPAIGN_CHAPTERS) {
    if (completed.has(chapter.id) || (chapter.requiresChapter && !completed.has(chapter.requiresChapter))) continue;
    const ready = Object.entries(chapter.requirements).every(([key, target]) => number(totals[key]) >= target);
    if (!ready) continue;
    completed.add(chapter.id);
    save.profile.zombieAnnexCampaignChapters.push(chapter.id);
    if (!save.profile.zombieAnnexStoryIntel.includes(chapter.intelId)) save.profile.zombieAnnexStoryIntel.push(chapter.intelId);
    save.profile.zombieAnnexCampaignChapterXP += chapter.rewardXP;
    newlyUnlocked.push({ id: chapter.id, title: chapter.title, intelId: chapter.intelId, intel: chapter.intel, rewardXP: chapter.rewardXP });
  }
  return newlyUnlocked;
}

export const ZOMBIE_MAP_SECRETS = Object.freeze([
  Object.freeze({ id: 'sealed-research-cache', name: 'SEALED RESEARCH CACHE', clue: 'A sealed field cache beside the north-west perimeter.', position: Object.freeze({ x: -25, z: -23 }), reward: 500 }),
  Object.freeze({ id: 'warden-blackbox', name: 'WARDEN BLACK BOX', clue: 'A recovered black box hidden along the north-east wall.', position: Object.freeze({ x: 25, z: -23 }), reward: 750 }),
  Object.freeze({ id: 'evacuation-ledger', name: 'EVACUATION LEDGER', clue: 'An evacuation ledger abandoned near the south-east service lane.', position: Object.freeze({ x: 24, z: 24 }), reward: 1000 }),
  Object.freeze({ id: 'annex-black-ledger', name: 'ANNEX BLACK LEDGER', clue: 'A classified ledger is stored inside the locked Records Annex.', position: Object.freeze({ x: 0, z: -27 }), reward: 1500, routeId: 'north-gate' }),
]);

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export class ZombieProgressionSystem {
  constructor({ startingPoints = 750, wallBuys = ZOMBIE_WALL_BUYS, ammoStation = ZOMBIE_AMMO_STATION, routeGates = ZOMBIE_ROUTE_GATES, barricades = ZOMBIE_BARRICADES, mapSecrets = ZOMBIE_MAP_SECRETS, sectorObjectives = ZOMBIE_SECTOR_OBJECTIVES } = {}) {
    this.points = Math.max(0, Math.floor(startingPoints));
    this.totalEarned = 0;
    this.totalSpent = 0;
    this.kills = 0;
    this.headshots = 0;
    this.wallBuys = wallBuys;
    this.ammoStation = ammoStation;
    this.routeGates = routeGates;
    this.barricadeDefinitions = barricades;
    this.mapSecrets = mapSecrets;
    this.sectorObjectives = sectorObjectives;
    this.completedSectorObjectives = new Set();
    this.sectorDefense = { status: 'locked', remaining: ZOMBIE_SECTOR_DEFENSE.duration, rewardPaid: false };
    this.sectorDefenseWins = 0;
    this.sectorControlPoints = 0;
    this.sectorsControlled = 0;
    this.collectedSecrets = new Set();
    this.secretPointsEarned = 0;
    this.purchasedWeapons = new Set();
    this.unlockedDoors = new Set();
    this.barricadeBoards = new Map(barricades.map(item => [item.id, 2]));
    this.barricadeRepairs = 0;
    this.waveBonuses = 0;
  }

  award(amount, reason = 'gameplay') {
    const value = Math.max(0, Math.floor(Number(amount) || 0));
    this.points += value;
    this.totalEarned += value;
    return { amount: value, reason, points: this.points };
  }

  awardKill({ headshot = false } = {}) {
    this.kills++;
    if (headshot) this.headshots++;
    return this.award(100 + (headshot ? 25 : 0), headshot ? 'headshot' : 'elimination');
  }

  awardWaveClear(wave) {
    const bonus = 200 + Math.max(1, Math.floor(wave)) * 25;
    this.waveBonuses += bonus;
    return this.award(bonus, 'wave-clear');
  }

  spend(cost) {
    const value = Math.max(0, Math.floor(Number(cost) || 0));
    if (this.points < value) return false;
    this.points -= value;
    this.totalSpent += value;
    return true;
  }

  purchaseWeapon(id) {
    const item = this.wallBuys.find(entry => entry.id === id);
    if (!item || this.purchasedWeapons.has(id) || !this.spend(item.cost)) return false;
    this.purchasedWeapons.add(id);
    return { ...item, points: this.points };
  }

  purchaseAmmo() {
    if (!this.spend(this.ammoStation.cost)) return false;
    return { ...this.ammoStation, points: this.points };
  }

  unlockRoute(id) {
    const item = this.routeGates.find(entry => entry.id === id);
    if (!item || this.unlockedDoors.has(id) || !this.spend(item.cost)) return false;
    this.unlockedDoors.add(id);
    return { ...item, points: this.points };
  }

  repairBarricade(id) {
    const item = this.barricadeDefinitions.find(entry => entry.id === id);
    const boards = this.barricadeBoards.get(id);
    if (!item || boards >= item.maxBoards || !this.spend(item.costPerBoard)) return false;
    this.barricadeBoards.set(id, clamp(boards + 1, 0, item.maxBoards));
    this.barricadeRepairs++;
    return { id, boards: this.barricadeBoards.get(id), maxBoards: item.maxBoards, points: this.points };
  }

  damageBarricade(id, amount = 1) {
    const item = this.barricadeDefinitions.find(entry => entry.id === id);
    if (!item) return false;
    const before = this.barricadeBoards.get(id) || 0;
    const after = clamp(before - Math.max(1, Math.floor(amount)), 0, item.maxBoards);
    this.barricadeBoards.set(id, after);
    return before !== after ? { id, boards: after, maxBoards: item.maxBoards } : false;
  }

  nearestInteractable(position, maxDistance = 3.8) {
    const candidates = [
      ...this.wallBuys.filter(item => !this.purchasedWeapons.has(item.id)).map(item => ({ ...item, type: 'weapon', cost: item.cost })),
      { ...this.ammoStation, type: 'ammo' },
      ...this.routeGates.filter(item => !this.unlockedDoors.has(item.id)).map(item => ({ ...item, type: 'route', cost: item.cost })),
      ...this.barricadeDefinitions.filter(item => (this.barricadeBoards.get(item.id) || 0) < item.maxBoards).map(item => ({ ...item, type: 'barricade', cost: item.costPerBoard, boards: this.barricadeBoards.get(item.id) || 0, maxBoards: item.maxBoards })),
      ...this.mapSecrets.filter(item => !this.collectedSecrets.has(item.id) && (!item.routeId || this.unlockedDoors.has(item.routeId))).map(item => ({ ...item, type: 'secret', cost: 0 })),
      ...this.sectorObjectives.filter(item => !this.completedSectorObjectives.has(item.id) && this.unlockedDoors.has('north-gate') && (!item.requiresDefense || this.sectorDefense.status === 'secured')).map(item => ({ ...item, type: 'sector-objective', cost: 0 })),
    ];
    let nearest = null;
    for (const item of candidates) {
      const distance = Math.hypot(position.x - item.position.x, position.z - item.position.z);
      if (distance <= maxDistance && (!nearest || distance < nearest.distance)) nearest = { ...item, distance };
    }
    return nearest;
  }

  completeSectorObjective(id) {
    const item = this.sectorObjectives.find(entry => entry.id === id);
    if (!item || !this.unlockedDoors.has('north-gate') || this.completedSectorObjectives.has(id)
      || (item.requiresDefense && this.sectorDefense.status !== 'secured')) return false;
    this.completedSectorObjectives.add(id);
    const reward = this.award(item.reward, 'sector-objective');
    if (this.completedSectorObjectives.size === this.sectorObjectives.length && this.sectorDefense.status === 'secured' && !this.sectorDefense.rewardPaid) {
      this.sectorDefense.rewardPaid = true;
      this.sectorsControlled++;
      this.sectorControlPoints += ZOMBIE_SECTOR_DEFENSE.controlReward;
      this.award(ZOMBIE_SECTOR_DEFENSE.controlReward, 'sector-control');
    }
    return { ...item, reward: reward.amount, points: this.points, completed: this.completedSectorObjectives.size, total: this.sectorObjectives.length, sectorControlled: this.sectorDefense.rewardPaid };
  }

  startSectorDefense() {
    if (!this.unlockedDoors.has('north-gate') || !this.completedSectorObjectives.has('restore-archive-relay') || this.sectorDefense.status !== 'locked') return false;
    this.sectorDefense.status = 'active';
    this.sectorDefense.remaining = ZOMBIE_SECTOR_DEFENSE.duration;
    return this.getSectorDefenseSnapshot();
  }

  updateSectorDefense(deltaSeconds, { playerInZone = false, hostilesNearby = 0 } = {}) {
    if (this.sectorDefense.status !== 'active') return this.getSectorDefenseSnapshot();
    const dt = clamp(Number(deltaSeconds) || 0, 0, 0.25);
    if (playerInZone) {
      const pressure = Math.min(0.65, Math.max(0, Number(hostilesNearby) || 0) * 0.12);
      this.sectorDefense.remaining = Math.max(0, this.sectorDefense.remaining - dt * (1 - pressure));
      if (this.sectorDefense.remaining <= 1e-6) {
        this.sectorDefense.remaining = 0;
        this.sectorDefense.status = 'secured';
        this.sectorDefenseWins++;
        this.award(ZOMBIE_SECTOR_DEFENSE.reward, 'sector-defense');
      }
    }
    return this.getSectorDefenseSnapshot();
  }

  getSectorDefenseSnapshot() {
    return { ...this.sectorDefense, duration: ZOMBIE_SECTOR_DEFENSE.duration, radius: ZOMBIE_SECTOR_DEFENSE.radius,
      objectivesCompleted: this.completedSectorObjectives.size, objectivesTotal: this.sectorObjectives.length,
      sectorControlled: this.sectorDefense.rewardPaid };
  }

  collectSecret(id) {
    const item = this.mapSecrets.find(entry => entry.id === id);
    if (!item || this.collectedSecrets.has(id) || (item.routeId && !this.unlockedDoors.has(item.routeId))) return false;
    this.collectedSecrets.add(id);
    const reward = this.award(item.reward, 'map-secret');
    this.secretPointsEarned += reward.amount;
    return { ...item, points: this.points, reward: reward.amount };
  }

  snapshot() {
    return {
      points: this.points, totalEarned: this.totalEarned, totalSpent: this.totalSpent,
      kills: this.kills, headshots: this.headshots, waveBonuses: this.waveBonuses,
      purchasedWeapons: [...this.purchasedWeapons], unlockedDoors: [...this.unlockedDoors],
      barricades: Object.fromEntries(this.barricadeBoards), barricadeRepairs: this.barricadeRepairs,
      collectedSecrets: [...this.collectedSecrets], secretsFound: this.collectedSecrets.size, secretPointsEarned: this.secretPointsEarned,
      completedSectorObjectives: [...this.completedSectorObjectives], sectorObjectivesCompleted: this.completedSectorObjectives.size,
      sectorDefense: this.getSectorDefenseSnapshot(), sectorDefenseWins: this.sectorDefenseWins,
      sectorsControlled: this.sectorsControlled, sectorControlPoints: this.sectorControlPoints,
    };
  }
}




export const ZOMBIE_MATCH_MODIFIERS = Object.freeze([
  Object.freeze({ id: 'standard', name: 'STANDARD CONTAINMENT', description: 'Default wave pacing, hostile strength and point rewards.', rewardMultiplier: 1, waveConfig: Object.freeze({}) }),
  Object.freeze({ id: 'double-points', name: 'DOUBLE POINTS', description: 'Earn double points from eliminations, wave clears and special-hostile bonuses. Hostiles are slightly tougher.', rewardMultiplier: 2, waveConfig: Object.freeze({ baseHealth: 115, healthPerWave: 16 }) }),
  Object.freeze({ id: 'nightmare', name: 'NIGHTMARE', description: 'Hostiles are tougher, faster and hit harder. Earn 50% more career XP.', rewardMultiplier: 1, xpMultiplier: 1.5, waveConfig: Object.freeze({ baseHealth: 145, healthPerWave: 21, baseSpeed: 2.1, speedPerWave: 0.09, maxSpeed: 3.8, baseDamage: 16, damagePerWave: 1.6, maxDamage: 34, baseAliveLimit: 7, maxAlive: 14 }) }),
  Object.freeze({ id: 'blitz', name: 'BLITZ', description: 'Larger waves arrive faster with shorter breaks. Earn 25% more career XP.', rewardMultiplier: 1, xpMultiplier: 1.25, waveConfig: Object.freeze({ firstWaveCount: 8, additionalPerWave: 3, spawnInterval: 0.75, intermission: 4, baseAliveLimit: 7, maxAlive: 14 }) }),
]);

export function getZombieMatchModifier(id = 'standard') {
  return ZOMBIE_MATCH_MODIFIERS.find(item => item.id === id) || ZOMBIE_MATCH_MODIFIERS[0];
}

export function calculateZombieModifierXP(baseXP, modifierId = 'standard') {
  const amount = Math.max(0, Math.floor(Number(baseXP) || 0));
  return Math.floor(amount * (getZombieMatchModifier(modifierId).xpMultiplier || 1));
}

export const ZOMBIE_RUN_CHALLENGES = Object.freeze([
  { id: 'clear-hostiles', title: 'HOSTILE SWEEP', description: 'Neutralize 12 hostiles', event: 'kill', target: 12, xp: 250 },
  { id: 'special-threats', title: 'SPECIALIST HUNTER', description: 'Neutralize 2 special hostiles', event: 'special', target: 2, xp: 350 },
  { id: 'secure-waves', title: 'HOLD THE PERIMETER', description: 'Clear 3 waves', event: 'wave', target: 3, xp: 400 },
  { id: 'deep-deployment', title: 'DEEP DEPLOYMENT', description: 'Reach wave 5', event: 'wave-reach', target: 5, xp: 650 },
  { id: 'arm-up', title: 'ARMED AND READY', description: 'Purchase a wall weapon', event: 'weapon', target: 1, xp: 200 },
  { id: 'open-sector', title: 'EXPAND THE ZONE', description: 'Unlock a route', event: 'route', target: 1, xp: 250 },
  { id: 'fortify', title: 'FORTIFY POSITION', description: 'Repair 3 barricade boards', event: 'repair', target: 3, xp: 300 },
  { id: 'specialist-five', title: 'THREAT ELIMINATOR', description: 'Neutralize 5 special hostiles', event: 'special', target: 5, xp: 600 },
]);

export function createZombieRunChallenges(runNumber = 1) {
  const start = (Math.max(1, Math.floor(Number(runNumber) || 1)) - 1) % ZOMBIE_RUN_CHALLENGES.length;
  return Array.from({ length: 3 }, (_, offset) => {
    const item = ZOMBIE_RUN_CHALLENGES[(start + offset * 2) % ZOMBIE_RUN_CHALLENGES.length];
    return { ...item, progress: 0, completed: false };
  });
}

export function updateZombieRunChallenges(challenges, event, amount = 1) {
  if (!Array.isArray(challenges) || !Number.isFinite(Number(amount)) || Number(amount) <= 0) return [];
  const completedNow = [];
  for (const challenge of challenges) {
    if (challenge.completed || challenge.event !== event) continue;
    const previous = challenge.progress;
    challenge.progress = Math.min(challenge.target, previous + Number(amount));
    if (challenge.progress >= challenge.target) {
      challenge.completed = true;
      completedNow.push({ id: challenge.id, title: challenge.title, xp: challenge.xp });
    }
  }
  return completedNow;
}

export function snapshotZombieRunChallenges(challenges) {
  return (Array.isArray(challenges) ? challenges : []).map(({ id, title, description, target, progress, completed, xp }) => ({
    id, title, description, target, progress, completed, xp,
  }));
}

export const ZOMBIE_CAREER_MILESTONES = Object.freeze([
  { id: 'zombie-first-blood', name: 'FIRST BLOOD', description: 'Neutralize your first hostile.', xp: 100, test: totals => totals.kills >= 1 },
  { id: 'zombie-wave-five', name: 'HOLD THE LINE', description: 'Reach wave 5.', xp: 250, test: totals => totals.highestWave >= 5 },
  { id: 'zombie-wave-ten', name: 'TEN WAVES DEEP', description: 'Reach wave 10.', xp: 500, test: totals => totals.highestWave >= 10 },
  { id: 'zombie-wave-twenty', name: 'NIGHTMARE SURVIVOR', description: 'Reach wave 20.', xp: 1000, test: totals => totals.highestWave >= 20 },
  { id: 'zombie-kills-100', name: 'PURGE DETAIL', description: 'Neutralize 100 hostiles across all runs.', xp: 300, test: totals => totals.kills >= 100 },
  { id: 'zombie-kills-500', name: 'EXTINCTION EVENT', description: 'Neutralize 500 hostiles across all runs.', xp: 1000, test: totals => totals.kills >= 500 },
  { id: 'zombie-boss-one', name: 'WARDEN BREAKER', description: 'Defeat a Warden boss.', xp: 400, test: totals => totals.bossesDefeated >= 1 },
  { id: 'zombie-boss-five', name: 'WARDEN HUNTER', description: 'Defeat five Warden bosses.', xp: 1200, test: totals => totals.bossesDefeated >= 5 },
  { id: 'zombie-quartermaster', name: 'FULLY ARMED', description: 'Purchase 10 wall weapons across all runs.', xp: 350, test: totals => totals.weaponsPurchased >= 10 },
  { id: 'zombie-engineer', name: 'BARRICADE ENGINEER', description: 'Repair 25 barricade boards across all runs.', xp: 350, test: totals => totals.barricadesRepaired >= 25 },
  { id: 'zombie-annex-first-command', name: 'ANNEX COMMANDER', description: 'Complete your first Annex tactical operation.', xp: 800, cosmeticId: 'annex-command-patch', test: totals => totals.annexTacticalOperationsCompleted >= 1 },
  { id: 'zombie-annex-surge-veteran', name: 'VENT WARDEN', description: 'Contain five surges and clear five Annex formations.', xp: 1200, cosmeticId: 'vent-warden-emblem', test: totals => totals.annexSurgesCompleted >= 5 && totals.annexFormationsCleared >= 5 },
  { id: 'zombie-annex-operation-master', name: 'ANNEX STRATEGIST', description: 'Complete five tactical operations and five event contracts.', xp: 2000, cosmeticId: 'annex-strategist-crest', test: totals => totals.annexTacticalOperationsCompleted >= 5 && totals.annexEventContractsCompleted >= 5 },
  { id: 'zombie-annex-campaign-elite', name: 'QUARANTINE LEGEND', description: 'Complete ten tactical operations, ten surges and ten adaptive challenges.', xp: 3000, cosmeticId: 'quarantine-legend-banner', test: totals => totals.annexTacticalOperationsCompleted >= 10 && totals.annexSurgesCompleted >= 10 && totals.annexAdaptiveChallengesCompleted >= 10 },
]);

const ZOMBIE_MILESTONE_REQUIREMENTS = Object.freeze({
  'zombie-first-blood': Object.freeze({ kills: 1 }),
  'zombie-wave-five': Object.freeze({ highestWave: 5 }),
  'zombie-wave-ten': Object.freeze({ highestWave: 10 }),
  'zombie-wave-twenty': Object.freeze({ highestWave: 20 }),
  'zombie-kills-100': Object.freeze({ kills: 100 }),
  'zombie-kills-500': Object.freeze({ kills: 500 }),
  'zombie-boss-one': Object.freeze({ bossesDefeated: 1 }),
  'zombie-boss-five': Object.freeze({ bossesDefeated: 5 }),
  'zombie-quartermaster': Object.freeze({ weaponsPurchased: 10 }),
  'zombie-engineer': Object.freeze({ barricadesRepaired: 25 }),
  'zombie-annex-first-command': Object.freeze({ annexTacticalOperationsCompleted: 1 }),
  'zombie-annex-surge-veteran': Object.freeze({ annexSurgesCompleted: 5, annexFormationsCleared: 5 }),
  'zombie-annex-operation-master': Object.freeze({ annexTacticalOperationsCompleted: 5, annexEventContractsCompleted: 5 }),
  'zombie-annex-campaign-elite': Object.freeze({ annexTacticalOperationsCompleted: 10, annexSurgesCompleted: 10, annexAdaptiveChallengesCompleted: 10 }),
});

export function getZombieCareerMilestones(save) {
  const unlocked = new Set(Array.isArray(save?.zombieCareerMilestones) ? save.zombieCareerMilestones : []);
  const totals = save?.profile?.zombieCareerTotals || {};
  const number = value => Math.max(0, Math.floor(Number(value) || 0));
  return ZOMBIE_CAREER_MILESTONES.map(item => {
    const requirements = Object.entries(ZOMBIE_MILESTONE_REQUIREMENTS[item.id] || {}).map(([key, target]) => {
      const current = Math.min(target, number(totals[key]));
      return { key, current, target, percent: Math.round(current / target * 100) };
    });
    const progressPercent = requirements.length ? Math.min(...requirements.map(requirement => requirement.percent)) : 0;
    const ready = item.test(totals);
    return { ...item, unlocked: unlocked.has(item.id), ready, requirements, progressPercent };
  });
}

function awardZombieCareerMilestones(save) {
  const totals = save.profile.zombieCareerTotals;
  const unlocked = new Set(Array.isArray(save.zombieCareerMilestones) ? save.zombieCareerMilestones : []);
  const newlyUnlocked = [];
  save.profile.zombieAnnexCampaignCosmetics = Array.isArray(save.profile.zombieAnnexCampaignCosmetics) ? [...new Set(save.profile.zombieAnnexCampaignCosmetics.filter(id => typeof id === 'string'))] : [];
  for (const milestone of ZOMBIE_CAREER_MILESTONES) {
    if (unlocked.has(milestone.id) || !milestone.test(totals)) continue;
    unlocked.add(milestone.id);
    if (milestone.cosmeticId && !save.profile.zombieAnnexCampaignCosmetics.includes(milestone.cosmeticId)) save.profile.zombieAnnexCampaignCosmetics.push(milestone.cosmeticId);
    newlyUnlocked.push({ id: milestone.id, name: milestone.name, description: milestone.description, xp: milestone.xp, cosmeticId: milestone.cosmeticId || null });
  }
  save.zombieCareerMilestones = [...unlocked];
  return newlyUnlocked;
}

/**
 * Persist a completed Zombies run without replacing earlier records.
 * History is intentionally bounded so local saves remain small and reliable.
 */
export function recordZombieMatch(save, result = {}) {
  if (!save || typeof save !== 'object' || !save.profile || typeof save.profile !== 'object') {
    throw new TypeError('A valid player save is required to record a Zombies match.');
  }
  const number = value => Math.max(0, Math.floor(Number(value) || 0));
  const record = {
    playedAt: new Date().toISOString(),
    modifierId: getZombieMatchModifier(result.modifierId).id,
    wave: Math.max(1, number(result.wave)),
    kills: number(result.kills),
    survivalSeconds: number(result.survivalSeconds),
    pointsEarned: number(result.pointsEarned),
    pointsSpent: number(result.pointsSpent),
    weaponsPurchased: number(result.weaponsPurchased),
    routesUnlocked: number(result.routesUnlocked),
    barricadesRepaired: number(result.barricadesRepaired),
    specialKills: number(result.specialKills),
    bossesDefeated: number(result.bossesDefeated),
    challengesCompleted: number(result.challengesCompleted),
    challengeXP: number(result.challengeXP),
    secretsFound: number(result.secretsFound),
    secretPointsEarned: number(result.secretPointsEarned),
    sectorsUnlocked: number(result.sectorsUnlocked),
    sectorObjectivesCompleted: number(result.sectorObjectivesCompleted), annexUpgradesPurchased: number(result.annexUpgradesPurchased), annexContractsCompleted: number(result.annexContractsCompleted), annexContractPoints: number(result.annexContractPoints), annexMissionsCompleted: number(result.annexMissionsCompleted),
    annexOperationsStarted: number(result.annexOperationsStarted), annexOperationsCompleted: number(result.annexOperationsCompleted), annexOperationPoints: number(result.annexOperationPoints), annexOperationVariantId: getZombieAnnexOperationVariant(result.annexOperationVariantId).id, annexSurgesCompleted: number(result.annexSurgesCompleted), annexSurgeExposureDamage: number(result.annexSurgeExposureDamage), annexSurgePoints: number(result.annexSurgePoints), annexFormationsTriggered: number(result.annexFormationsTriggered), annexFormationsCleared: number(result.annexFormationsCleared), annexFormationHostilesEliminated: number(result.annexFormationHostilesEliminated), annexFormationBonusPoints: number(result.annexFormationBonusPoints), annexAdaptiveEvents: number(result.annexAdaptiveEvents), annexAdaptiveHostiles: number(result.annexAdaptiveHostiles), annexAdaptiveChallengesCompleted: number(result.annexAdaptiveChallengesCompleted), annexAdaptiveChallengesExpired: number(result.annexAdaptiveChallengesExpired), annexAdaptiveRewardPoints: number(result.annexAdaptiveRewardPoints), annexEventContractsAccepted: number(result.annexEventContractsAccepted), annexEventContractsCompleted: number(result.annexEventContractsCompleted), annexEventContractPoints: number(result.annexEventContractPoints), annexEventContractCompletions: result.annexEventContractCompletions && typeof result.annexEventContractCompletions === 'object' && !Array.isArray(result.annexEventContractCompletions) ? Object.fromEntries(Object.entries(result.annexEventContractCompletions).filter(([id]) => ZOMBIE_ANNEX_EVENT_CONTRACTS.some(contract => contract.id === id)).map(([id, count]) => [id, number(count)])) : {}, annexTacticalOperationsStarted: number(result.annexTacticalOperationsStarted), annexTacticalOperationsCompleted: number(result.annexTacticalOperationsCompleted), annexTacticalOperationPoints: number(result.annexTacticalOperationPoints), annexTacticalOperationCompletions: result.annexTacticalOperationCompletions && typeof result.annexTacticalOperationCompletions === 'object' && !Array.isArray(result.annexTacticalOperationCompletions) ? Object.fromEntries(Object.entries(result.annexTacticalOperationCompletions).filter(([id]) => ZOMBIE_ANNEX_TACTICAL_OPERATIONS.some(operation => operation.id === id)).map(([id, count]) => [id, number(count)])) : {}, annexOperationVariants: result.annexOperationVariants && typeof result.annexOperationVariants === 'object' && !Array.isArray(result.annexOperationVariants) ? Object.fromEntries(Object.entries(result.annexOperationVariants).filter(([id]) => ZOMBIE_ANNEX_OPERATION_VARIANTS.some(variant => variant.id === id)).map(([id, count]) => [id, number(count)])) : {},
    annexMissionVariants: result.annexMissionVariants && typeof result.annexMissionVariants === 'object' && !Array.isArray(result.annexMissionVariants) ? Object.fromEntries(Object.entries(result.annexMissionVariants).filter(([id]) => ZOMBIE_ANNEX_OPERATION_VARIANTS.some(variant => variant.id === id)).map(([id, count]) => [id, number(count)])) : {}, annexMissionPoints: number(result.annexMissionPoints), annexMasteryRewards: number(result.annexMasteryRewards), annexEliteCycles: number(result.annexEliteCycles), annexElitePoints: number(result.annexElitePoints), annexMasteryCosmetics: number(result.annexMasteryCosmetics), bossRecoveryClaims: number(result.bossRecoveryClaims), bossRecoveryPoints: number(result.bossRecoveryPoints), sectorDefenseWins: number(result.sectorDefenseWins),
    sectorsControlled: number(result.sectorsControlled), sectorControlPoints: number(result.sectorControlPoints),
    secretIds: Array.isArray(result.secretIds) ? [...new Set(result.secretIds.map(id => String(id)))].slice(0, 12) : [],
    challenges: Array.isArray(result.challenges) ? result.challenges.slice(0, 3).map(item => ({ id: String(item.id || ''), title: String(item.title || ''), progress: number(item.progress), target: number(item.target), completed: Boolean(item.completed), xp: number(item.xp) })) : [],
  };
  record.annexMasteryCosmetics = number(result.annexMasteryCosmetics) > 0 && !save.profile.zombieContainmentCrestUnlocked ? 1 : 0;
  if (record.annexMasteryCosmetics) save.profile.zombieContainmentCrestUnlocked = true;
  save.zombieMatchHistory = Array.isArray(save.zombieMatchHistory) ? save.zombieMatchHistory : [];
  record.xpEarned = number(result.xpEarned);
  save.profile.zombieModifierStats = save.profile.zombieModifierStats && typeof save.profile.zombieModifierStats === 'object' && !Array.isArray(save.profile.zombieModifierStats) ? save.profile.zombieModifierStats : {};
  const stats = save.profile.zombieModifierStats[record.modifierId] && typeof save.profile.zombieModifierStats[record.modifierId] === 'object' ? save.profile.zombieModifierStats[record.modifierId] : {};
  stats.matches = number(stats.matches) + 1;
  stats.highestWave = Math.max(number(stats.highestWave), record.wave);
  stats.bestKills = Math.max(number(stats.bestKills), record.kills);
  stats.bestSurvivalSeconds = Math.max(number(stats.bestSurvivalSeconds), record.survivalSeconds);
  stats.totalKills = number(stats.totalKills) + record.kills;
  stats.totalPointsEarned = number(stats.totalPointsEarned) + record.pointsEarned;
  stats.totalPointsSpent = number(stats.totalPointsSpent) + record.pointsSpent;
  stats.totalXP = number(stats.totalXP) + record.xpEarned;
  stats.totalChallengeXP = number(stats.totalChallengeXP) + record.challengeXP;
  stats.bossesDefeated = number(stats.bossesDefeated) + record.bossesDefeated;
  stats.secretsFound = number(stats.secretsFound) + record.secretsFound;
  stats.secretPointsEarned = number(stats.secretPointsEarned) + record.secretPointsEarned;
  stats.sectorsUnlocked = number(stats.sectorsUnlocked) + record.sectorsUnlocked;
  stats.sectorObjectivesCompleted = number(stats.sectorObjectivesCompleted) + record.sectorObjectivesCompleted;
  stats.annexUpgradesPurchased = number(stats.annexUpgradesPurchased) + record.annexUpgradesPurchased;
  stats.annexContractsCompleted = number(stats.annexContractsCompleted) + record.annexContractsCompleted;
  stats.annexContractPoints = number(stats.annexContractPoints) + record.annexContractPoints;
  stats.annexMissionsCompleted = number(stats.annexMissionsCompleted) + record.annexMissionsCompleted;
  stats.annexOperationsStarted = number(stats.annexOperationsStarted) + record.annexOperationsStarted;
  stats.annexOperationsCompleted = number(stats.annexOperationsCompleted) + record.annexOperationsCompleted;
  stats.annexOperationPoints = number(stats.annexOperationPoints) + record.annexOperationPoints;
  stats.annexSurgesCompleted = number(stats.annexSurgesCompleted) + record.annexSurgesCompleted;
  stats.annexSurgeExposureDamage = number(stats.annexSurgeExposureDamage) + record.annexSurgeExposureDamage;
  stats.annexSurgePoints = number(stats.annexSurgePoints) + record.annexSurgePoints;
  stats.annexFormationsTriggered = number(stats.annexFormationsTriggered) + record.annexFormationsTriggered;
  stats.annexFormationsCleared = number(stats.annexFormationsCleared) + record.annexFormationsCleared;
  stats.annexFormationHostilesEliminated = number(stats.annexFormationHostilesEliminated) + record.annexFormationHostilesEliminated;
  stats.annexFormationBonusPoints = number(stats.annexFormationBonusPoints) + record.annexFormationBonusPoints;
  stats.annexAdaptiveEvents = number(stats.annexAdaptiveEvents) + record.annexAdaptiveEvents;
  stats.annexAdaptiveHostiles = number(stats.annexAdaptiveHostiles) + record.annexAdaptiveHostiles;
  stats.annexAdaptiveChallengesCompleted = number(stats.annexAdaptiveChallengesCompleted) + record.annexAdaptiveChallengesCompleted;
  stats.annexAdaptiveChallengesExpired = number(stats.annexAdaptiveChallengesExpired) + record.annexAdaptiveChallengesExpired;
  stats.annexAdaptiveRewardPoints = number(stats.annexAdaptiveRewardPoints) + record.annexAdaptiveRewardPoints;
  stats.annexEventContractsAccepted = number(stats.annexEventContractsAccepted) + record.annexEventContractsAccepted;
  stats.annexEventContractsCompleted = number(stats.annexEventContractsCompleted) + record.annexEventContractsCompleted;
  stats.annexEventContractPoints = number(stats.annexEventContractPoints) + record.annexEventContractPoints;
  stats.annexEventContractCompletions ||= {};
  for (const [id, count] of Object.entries(record.annexEventContractCompletions)) stats.annexEventContractCompletions[id] = number(stats.annexEventContractCompletions[id]) + count;
  stats.annexTacticalOperationsStarted = number(stats.annexTacticalOperationsStarted) + record.annexTacticalOperationsStarted;
  stats.annexTacticalOperationsCompleted = number(stats.annexTacticalOperationsCompleted) + record.annexTacticalOperationsCompleted;
  stats.annexTacticalOperationPoints = number(stats.annexTacticalOperationPoints) + record.annexTacticalOperationPoints;
  stats.annexTacticalOperationCompletions ||= {};
  for (const [id, count] of Object.entries(record.annexTacticalOperationCompletions)) stats.annexTacticalOperationCompletions[id] = number(stats.annexTacticalOperationCompletions[id]) + count;
  stats.annexOperationVariants ||= {};
  for (const [id, count] of Object.entries(record.annexOperationVariants)) stats.annexOperationVariants[id] = number(stats.annexOperationVariants[id]) + count;
  stats.annexMissionVariants ||= {};
  for (const [id, count] of Object.entries(record.annexMissionVariants)) stats.annexMissionVariants[id] = number(stats.annexMissionVariants[id]) + count;
  stats.annexMissionPoints = number(stats.annexMissionPoints) + record.annexMissionPoints;
  stats.annexMasteryRewards = number(stats.annexMasteryRewards) + record.annexMasteryRewards;
  stats.annexEliteCycles = number(stats.annexEliteCycles) + record.annexEliteCycles;
  stats.annexElitePoints = number(stats.annexElitePoints) + record.annexElitePoints;
  stats.annexMasteryCosmetics = number(stats.annexMasteryCosmetics) + record.annexMasteryCosmetics;
  stats.bossRecoveryClaims = number(stats.bossRecoveryClaims) + record.bossRecoveryClaims;
  stats.bossRecoveryPoints = number(stats.bossRecoveryPoints) + record.bossRecoveryPoints;
  stats.sectorDefenseWins = number(stats.sectorDefenseWins) + record.sectorDefenseWins;
  stats.sectorsControlled = number(stats.sectorsControlled) + record.sectorsControlled;
  stats.sectorControlPoints = number(stats.sectorControlPoints) + record.sectorControlPoints;
  save.profile.zombieModifierStats[record.modifierId] = stats;
  save.zombieMatchHistory.push(record);
  if (save.zombieMatchHistory.length > 20) save.zombieMatchHistory.splice(0, save.zombieMatchHistory.length - 20);
  save.profile.highestWave = Math.max(number(save.profile.highestWave), record.wave);
  save.profile.zombieBestKills = Math.max(number(save.profile.zombieBestKills), record.kills);
  save.profile.zombieBestSurvivalSeconds = Math.max(number(save.profile.zombieBestSurvivalSeconds), record.survivalSeconds);
  save.profile.zombieBestPoints = Math.max(number(save.profile.zombieBestPoints), record.pointsEarned);
  const totals = save.profile.zombieCareerTotals && typeof save.profile.zombieCareerTotals === 'object'
    ? save.profile.zombieCareerTotals : {};
  for (const field of ['kills', 'bossesDefeated', 'weaponsPurchased', 'barricadesRepaired']) {
    totals[field] = number(totals[field]) + record[field];
  }
  totals.sectorObjectivesCompleted = number(totals.sectorObjectivesCompleted) + record.sectorObjectivesCompleted;
  totals.annexUpgradesPurchased = number(totals.annexUpgradesPurchased) + record.annexUpgradesPurchased;
  totals.annexContractsCompleted = number(totals.annexContractsCompleted) + record.annexContractsCompleted;
  totals.annexContractPoints = number(totals.annexContractPoints) + record.annexContractPoints;
  totals.annexMissionsCompleted = number(totals.annexMissionsCompleted) + record.annexMissionsCompleted;
  totals.annexOperationsStarted = number(totals.annexOperationsStarted) + record.annexOperationsStarted;
  totals.annexOperationsCompleted = number(totals.annexOperationsCompleted) + record.annexOperationsCompleted;
  totals.annexOperationPoints = number(totals.annexOperationPoints) + record.annexOperationPoints;
  totals.annexSurgesCompleted = number(totals.annexSurgesCompleted) + record.annexSurgesCompleted;
  totals.annexSurgeExposureDamage = number(totals.annexSurgeExposureDamage) + record.annexSurgeExposureDamage;
  totals.annexSurgePoints = number(totals.annexSurgePoints) + record.annexSurgePoints;
  totals.annexFormationsTriggered = number(totals.annexFormationsTriggered) + record.annexFormationsTriggered;
  totals.annexFormationsCleared = number(totals.annexFormationsCleared) + record.annexFormationsCleared;
  totals.annexFormationHostilesEliminated = number(totals.annexFormationHostilesEliminated) + record.annexFormationHostilesEliminated;
  totals.annexFormationBonusPoints = number(totals.annexFormationBonusPoints) + record.annexFormationBonusPoints;
  totals.annexAdaptiveEvents = number(totals.annexAdaptiveEvents) + record.annexAdaptiveEvents;
  totals.annexAdaptiveHostiles = number(totals.annexAdaptiveHostiles) + record.annexAdaptiveHostiles;
  totals.annexAdaptiveChallengesCompleted = number(totals.annexAdaptiveChallengesCompleted) + record.annexAdaptiveChallengesCompleted;
  totals.annexAdaptiveChallengesExpired = number(totals.annexAdaptiveChallengesExpired) + record.annexAdaptiveChallengesExpired;
  totals.annexAdaptiveRewardPoints = number(totals.annexAdaptiveRewardPoints) + record.annexAdaptiveRewardPoints;
  totals.annexEventContractsAccepted = number(totals.annexEventContractsAccepted) + record.annexEventContractsAccepted;
  totals.annexEventContractsCompleted = number(totals.annexEventContractsCompleted) + record.annexEventContractsCompleted;
  totals.annexEventContractPoints = number(totals.annexEventContractPoints) + record.annexEventContractPoints;
  totals.annexEventContractCompletions ||= {};
  for (const [id, count] of Object.entries(record.annexEventContractCompletions)) totals.annexEventContractCompletions[id] = number(totals.annexEventContractCompletions[id]) + count;
  totals.annexTacticalOperationsStarted = number(totals.annexTacticalOperationsStarted) + record.annexTacticalOperationsStarted;
  totals.annexTacticalOperationsCompleted = number(totals.annexTacticalOperationsCompleted) + record.annexTacticalOperationsCompleted;
  totals.annexTacticalOperationPoints = number(totals.annexTacticalOperationPoints) + record.annexTacticalOperationPoints;
  totals.annexTacticalOperationCompletions ||= {};
  for (const [id, count] of Object.entries(record.annexTacticalOperationCompletions)) totals.annexTacticalOperationCompletions[id] = number(totals.annexTacticalOperationCompletions[id]) + count;
  totals.annexOperationVariants ||= {};
  for (const [id, count] of Object.entries(record.annexOperationVariants)) totals.annexOperationVariants[id] = number(totals.annexOperationVariants[id]) + count;
  totals.annexMissionVariants ||= {};
  for (const [id, count] of Object.entries(record.annexMissionVariants)) totals.annexMissionVariants[id] = number(totals.annexMissionVariants[id]) + count;
  totals.annexMissionPoints = number(totals.annexMissionPoints) + record.annexMissionPoints;
  totals.annexMasteryRewards = number(totals.annexMasteryRewards) + record.annexMasteryRewards;
  totals.annexEliteCycles = number(totals.annexEliteCycles) + record.annexEliteCycles;
  totals.annexElitePoints = number(totals.annexElitePoints) + record.annexElitePoints;
  totals.annexMasteryCosmetics = number(totals.annexMasteryCosmetics) + record.annexMasteryCosmetics;
  totals.bossRecoveryClaims = number(totals.bossRecoveryClaims) + record.bossRecoveryClaims;
  totals.bossRecoveryPoints = number(totals.bossRecoveryPoints) + record.bossRecoveryPoints;
  totals.sectorDefenseWins = number(totals.sectorDefenseWins) + record.sectorDefenseWins;
  totals.sectorsControlled = number(totals.sectorsControlled) + record.sectorsControlled;
  totals.sectorControlPoints = number(totals.sectorControlPoints) + record.sectorControlPoints;
  totals.highestWave = Math.max(number(totals.highestWave), record.wave);
  totals.secretsFound = number(totals.secretsFound) + record.secretsFound;
  totals.sectorsUnlocked = number(totals.sectorsUnlocked) + record.sectorsUnlocked;
  save.profile.zombieCareerTotals = totals;
  record.newMilestones = awardZombieCareerMilestones(save);
  record.newChapters = awardZombieAnnexCampaignChapters(save);
  return record;
}

export function addZombieModifierXP(save, modifierId = 'standard', amount = 0, record = null) {
  if (!save?.profile || typeof save.profile !== 'object') throw new TypeError('A valid player save is required to record modifier XP.');
  const id = getZombieMatchModifier(modifierId).id;
  const earned = Math.max(0, Math.floor(Number(amount) || 0));
  save.profile.zombieModifierStats ||= {};
  const stats = save.profile.zombieModifierStats[id] && typeof save.profile.zombieModifierStats[id] === 'object' ? save.profile.zombieModifierStats[id] : {};
  stats.totalXP = Math.max(0, Math.floor(Number(stats.totalXP) || 0)) + earned;
  save.profile.zombieModifierStats[id] = stats;
  if (record && record.modifierId === id) record.xpEarned = earned;
  return { modifierId: id, amount: earned, totalXP: stats.totalXP };
}
