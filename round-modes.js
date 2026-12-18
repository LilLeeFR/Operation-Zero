export const GUN_GAME_LADDER = Object.freeze(['arc-carbine','ion-sidearm','vanguard-burst','vector-pulse','breaker-shot','longwatch-dmr','sentinel-rail','closeout-blade']);

export class GunGameProgression {
  constructor({ ladder = GUN_GAME_LADDER, players = ['player'] } = {}) {
    if (!Array.isArray(ladder) || ladder.length < 2) throw new Error('Gun Game needs at least two tiers.');
    this.ladder = [...ladder];
    this.tiers = new Map(players.map(id => [id, 0]));
    this.winner = null;
  }
  tier(id) { return this.tiers.get(id) ?? 0; }
  register(id) { if (!this.tiers.has(id)) this.tiers.set(id, 0); }
  weapon(id) { return this.ladder[this.tier(id)]; }
  advance(id) {
    if (this.winner || !this.tiers.has(id)) return this.snapshot(id);
    const tier = Math.min(this.ladder.length - 1, this.tier(id) + 1);
    this.tiers.set(id, tier);
    if (tier === this.ladder.length - 1) this.winner = id;
    return this.snapshot(id);
  }
  snapshot(id = 'player') { return { id, tier: this.tier(id), total: this.ladder.length, weaponId: this.weapon(id), winner: this.winner }; }
  standings() { return [...this.tiers].map(([id,tier]) => ({id,tier,weaponId:this.ladder[tier]})).sort((a,b)=>b.tier-a.tier||a.id.localeCompare(b.id)); }
}

export class SearchDestroyMatch {
  constructor({ roundsToWin = 4, maxRounds = 7, roundDuration = 90, bombDuration = 35, interactionDuration = 3.5 } = {}) {
    this.roundsToWin=roundsToWin; this.maxRounds=maxRounds; this.roundDuration=roundDuration; this.bombDuration=bombDuration; this.interactionDuration=interactionDuration; this.reset();
  }
  reset() { this.round=0; this.roundWins={blue:0,red:0}; this.phase='intermission'; this.finished=false; this.winner=null; this.startRound(); }
  startRound() {
    if(this.finished)return;
    this.round++; this.attackerTeam=this.round%2===1?'blue':'red'; this.defenderTeam=this.attackerTeam==='blue'?'red':'blue';
    this.alive={blue:3,red:3}; this.phase='active'; this.remaining=this.roundDuration; this.bombState='carried'; this.bombRemaining=0; this.site=null; this.interaction={team:null,site:null,progress:0}; this.lastRoundWinner=null;
  }
  eliminate(team) {
    if(this.phase!=='active'||!['blue','red'].includes(team)||this.alive[team]<=0)return null;
    this.alive[team]--;
    return this.alive[team]===0?this.resolveRound(team==='blue'?'red':'blue','elimination'):null;
  }
  resolveRound(team,reason) {
    if(this.phase!=='active')return null;
    this.phase='intermission'; this.lastRoundWinner=team; this.roundWins[team]++; this.interaction={team:null,site:null,progress:0};
    if(this.roundWins[team]>=this.roundsToWin||this.round>=this.maxRounds){this.finished=true;this.winner=this.roundWins.blue===this.roundWins.red?null:this.roundWins.blue>this.roundWins.red?'blue':'red';}
    return {team,reason,matchFinished:this.finished};
  }
  update(deltaSeconds,{interactionTeam=null,site=null}={}) {
    const dt=Math.max(0,Math.min(0.1,Number(deltaSeconds)||0));
    if(this.phase!=='active'||this.finished)return this.snapshot();
    this.remaining=Math.max(0,this.remaining-dt);
    if(this.bombState==='planted'){this.bombRemaining=Math.max(0,this.bombRemaining-dt);if(this.bombRemaining<=0)this.resolveRound(this.attackerTeam,'detonation');}
    if(this.phase!=='active')return this.snapshot();
    const plant=this.bombState==='carried'&&interactionTeam===this.attackerTeam&&['A','B'].includes(site);
    const defuse=this.bombState==='planted'&&interactionTeam===this.defenderTeam&&site===this.site;
    if(plant||defuse){
      if(this.interaction.team!==interactionTeam||this.interaction.site!==site)this.interaction={team:interactionTeam,site,progress:0};
      this.interaction.progress+=dt;
      if(this.interaction.progress>=this.interactionDuration){
        if(plant){this.bombState='planted';this.site=site;this.bombRemaining=this.bombDuration;}
        else{this.bombState='defused';this.resolveRound(this.defenderTeam,'defuse');}
        this.interaction={team:null,site:null,progress:0};
      }
    }else this.interaction={team:null,site:null,progress:0};
    if(this.phase==='active'&&this.bombState!=='planted'&&this.remaining<=0)this.resolveRound(this.defenderTeam,'time');
    return this.snapshot();
  }
  snapshot(){return {round:this.round,phase:this.phase,finished:this.finished,winner:this.winner,attackerTeam:this.attackerTeam,defenderTeam:this.defenderTeam,roundWins:{...this.roundWins},alive:{...this.alive},remaining:this.remaining,bombState:this.bombState,bombRemaining:this.bombRemaining,site:this.site,interaction:{...this.interaction},lastRoundWinner:this.lastRoundWinner};}
}
