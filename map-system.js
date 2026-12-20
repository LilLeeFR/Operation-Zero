// Original multiplayer arena data. All positions use the shared 64x64 combat coordinate space.
const rival = (id, team, x, z, patrol) => ({
  id, team, position: { x, y: 0.08, z },
  patrol: patrol.map(([px, pz]) => ({ x: px, z: pz })),
});

export const MAPS = Object.freeze({
  training: Object.freeze({
    id: 'training', name: 'TRAINING COMPOUND', theme: 'FAMILIAR RANGE',
    groundColor: 0x778078, fogColor: 0x111719, fogDensity: 0.012,
    blueSpawn: { x: 0, y: 0.08, z: 22 }, redSpawn: { x: 0, y: 0.08, z: -26 },
    searchSites: [{ id: 'A', x: -14, z: -12 }, { id: 'B', x: 14, z: -12 }],
    objectives: {
      domination: [{id:'A',name:'WEST RELAY',x:-14,z:0},{id:'B',name:'CENTRAL YARD',x:0,z:-1},{id:'C',name:'EAST RELAY',x:14,z:0}],
      hardpoint: [{id:'01',name:'WEST COVER',x:-13,z:-12},{id:'02',name:'NORTH BAY',x:12,z:-12},{id:'03',name:'EAST COVER',x:13,z:12},{id:'04',name:'SOUTH BAY',x:-12,z:12}],
      'king-of-hill': [{id:'HILL',name:'CENTRAL HILL',x:0,z:0}],
    },
    rivals: [
      rival('RIVAL-01','blue',-26,-24,[[-26,-18],[-10,-24]]), rival('RIVAL-02','red',26,-24,[[26,-18],[10,-24]]),
      rival('RIVAL-03','blue',-14,24,[[-18,18],[-8,10]]), rival('RIVAL-04','red',14,24,[[18,18],[8,10]]),
      rival('RIVAL-05','red',0,-26,[[-8,-23],[8,-23]]), rival('RIVAL-06','blue',0,26,[[-8,23],[8,23]]),
    ],
    cover: [],
  }),
  dustline: Object.freeze({
    id:'dustline',name:'DUSTLINE OUTPOST',theme:'ARID BORDER STATION',groundColor:0x9a8563,fogColor:0x8d7557,fogDensity:0.008,
    blueSpawn:{x:-27,y:0.08,z:28},redSpawn:{x:27,y:0.08,z:-28},
    searchSites:[{id:'A',x:-13,z:-12},{id:'B',x:14,z:12}],
    objectives:{domination:[{id:'A',name:'WEST CISTERN',x:-18,z:0},{id:'B',name:'MARKET',x:0,z:0},{id:'C',name:'EAST DEPOT',x:18,z:0}],hardpoint:[{id:'01',name:'WEST YARD',x:-20,z:-15},{id:'02',name:'NORTH TENT',x:12,z:-18},{id:'03',name:'EAST DEPOT',x:19,z:12},{id:'04',name:'SOUTH WELL',x:-12,z:18}],'king-of-hill':[{id:'HILL',name:'CENTRAL MARKET',x:0,z:0}]},
    rivals:[rival('RIVAL-01','blue',-25,-22,[[-20,-18],[-10,-8]]),rival('RIVAL-02','red',25,-22,[[20,-18],[10,-8]]),rival('RIVAL-03','blue',-25,22,[[-20,18],[-10,8]]),rival('RIVAL-04','red',25,22,[[20,18],[10,8]]),rival('RIVAL-05','red',0,-27,[[-8,-22],[8,-22]]),rival('RIVAL-06','blue',0,27,[[-8,22],[8,22]])],
    cover:[[-18,-17,9,7,3,'olive'],[-5,-18,7,5,2,'sandbag'],[13,-16,9,8,3,'steel'],[-18,0,7,10,3,'concrete'],[0,-8,8,7,2,'sandbag'],[18,1,7,10,3,'olive'],[-13,17,9,7,3,'steel'],[5,18,8,6,2,'sandbag'],[21,19,5,6,2,'concrete'],[-4,10,3,8,2,'olive'],[8,-5,3,9,2,'sandbag'],[-26,2,4,4,2,'steel']],
  }),
  floodgate:Object.freeze({
    id:'floodgate',name:'FLOODGATE',theme:'CANAL CONTROL WORKS',groundColor:0x596f70,fogColor:0x31484a,fogDensity:0.012,
    blueSpawn:{x:-27,y:0.08,z:28},redSpawn:{x:27,y:0.08,z:-28},
    searchSites:[{id:'A',x:-16,z:-14},{id:'B',x:16,z:14}],
    objectives:{domination:[{id:'A',name:'WEST PUMP',x:-19,z:0},{id:'B',name:'LOCK GATE',x:0,z:0},{id:'C',name:'EAST PUMP',x:19,z:0}],hardpoint:[{id:'01',name:'WEST WALKWAY',x:-20,z:-16},{id:'02',name:'NORTH LOCK',x:0,z:-20},{id:'03',name:'EAST WALKWAY',x:20,z:15},{id:'04',name:'SOUTH GATE',x:0,z:20}],'king-of-hill':[{id:'HILL',name:'LOCK CONTROL',x:0,z:0}]},
    rivals:[rival('RIVAL-01','blue',-26,-24,[[-20,-20],[-10,-10]]),rival('RIVAL-02','red',26,-24,[[20,-20],[10,-10]]),rival('RIVAL-03','blue',-14,25,[[-18,20],[-8,10]]),rival('RIVAL-04','red',14,25,[[18,20],[8,10]]),rival('RIVAL-05','red',0,-27,[[-8,-22],[8,-22]]),rival('RIVAL-06','blue',0,27,[[-8,22],[8,22]])],
    cover:[[-21,-16,6,11,3,'steel'],[21,16,6,11,3,'steel'],[-9,-22,9,3,2,'concrete'],[9,22,9,3,2,'concrete'],[-20,0,5,8,2,'sandbag'],[20,0,5,8,2,'sandbag'],[-8,0,4,12,3,'olive'],[8,0,4,12,3,'olive'],[0,-11,8,3,2,'steel'],[0,11,8,3,2,'steel'],[-27,8,3,7,2,'concrete'],[27,-8,3,7,2,'concrete']],
  }),
  blacksite:Object.freeze({
    id:'blacksite',name:'BLACKSITE 09',theme:'UNDERGROUND RESEARCH FACILITY',groundColor:0x44494d,fogColor:0x101820,fogDensity:0.018,
    blueSpawn:{x:-27,y:0.08,z:28},redSpawn:{x:27,y:0.08,z:-28},
    searchSites:[{id:'A',x:-14,z:-14},{id:'B',x:14,z:14}],
    objectives:{domination:[{id:'A',name:'SERVER VAULT',x:-18,z:0},{id:'B',name:'SECURITY HUB',x:0,z:0},{id:'C',name:'LAB ACCESS',x:18,z:0}],hardpoint:[{id:'01',name:'WEST LAB',x:-18,z:-16},{id:'02',name:'NORTH CORE',x:0,z:-18},{id:'03',name:'EAST LAB',x:18,z:16},{id:'04',name:'SOUTH HUB',x:0,z:18}],'king-of-hill':[{id:'HILL',name:'SECURITY HUB',x:0,z:0}]},
    rivals:[rival('RIVAL-01','blue',-25,-24,[[-20,-18],[-10,-10]]),rival('RIVAL-02','red',25,-24,[[20,-18],[10,-10]]),rival('RIVAL-03','blue',-14,25,[[-18,18],[-8,10]]),rival('RIVAL-04','red',14,25,[[18,18],[8,10]]),rival('RIVAL-05','red',0,-27,[[-8,-22],[8,-22]]),rival('RIVAL-06','blue',0,27,[[-8,22],[8,22]])],
    cover:[[-20,-18,8,4,3,'steel'],[-8,-18,5,7,2,'concrete'],[12,-18,8,4,3,'steel'],[-20,0,5,12,3,'olive'],[20,0,5,12,3,'olive'],[-8,0,4,7,2,'steel'],[8,0,4,7,2,'steel'],[-12,18,8,4,3,'concrete'],[12,18,8,4,3,'concrete'],[0,-9,10,3,2,'sandbag'],[0,10,10,3,2,'sandbag'],[-27,8,3,6,2,'steel'],[27,-8,3,6,2,'steel']],
  }),
  foundry:Object.freeze({
    id:'foundry',name:'IRON FOUNDRY',theme:'INDUSTRIAL CASTING PLANT',groundColor:0x57534c,fogColor:0x28231e,fogDensity:0.01,
    blueSpawn:{x:-27,y:0.08,z:28},redSpawn:{x:27,y:0.08,z:-28},
    searchSites:[{id:'A',x:-15,z:-14},{id:'B',x:15,z:14}],
    objectives:{domination:[{id:'A',name:'FURNACE WEST',x:-18,z:0},{id:'B',name:'CASTING FLOOR',x:0,z:0},{id:'C',name:'FURNACE EAST',x:18,z:0}],hardpoint:[{id:'01',name:'WEST FURNACE',x:-18,z:-16},{id:'02',name:'CASTING FLOOR',x:0,z:-18},{id:'03',name:'EAST FURNACE',x:18,z:16},{id:'04',name:'LOADING BAY',x:0,z:18}],'king-of-hill':[{id:'HILL',name:'CASTING FLOOR',x:0,z:0}]},
    rivals:[rival('RIVAL-01','blue',-25,-24,[[-20,-18],[-10,-10]]),rival('RIVAL-02','red',25,-24,[[20,-18],[10,-10]]),rival('RIVAL-03','blue',-14,25,[[-18,18],[-8,10]]),rival('RIVAL-04','red',14,25,[[18,18],[8,10]]),rival('RIVAL-05','red',0,-27,[[-8,-22],[8,-22]]),rival('RIVAL-06','blue',0,27,[[-8,22],[8,22]])],
    cover:[[-21,-17,7,8,4,'steel'],[-7,-18,5,10,3,'concrete'],[15,-17,8,7,4,'steel'],[-19,0,6,9,3,'olive'],[19,0,6,9,3,'olive'],[-7,2,5,7,2,'sandbag'],[8,-1,5,8,2,'sandbag'],[-15,17,8,7,3,'concrete'],[7,18,9,6,3,'steel'],[0,-10,10,3,2,'olive'],[0,11,10,3,2,'olive'],[-27,8,3,6,2,'sandbag'],[27,-8,3,6,2,'sandbag']],
  }),
  overpass:Object.freeze({
    id:'overpass',name:'NORTH OVERPASS',theme:'ELEVATED ROAD INTERCHANGE',groundColor:0x656765,fogColor:0x404b53,fogDensity:0.009,
    blueSpawn:{x:-27,y:0.08,z:28},redSpawn:{x:27,y:0.08,z:-28},
    searchSites:[{id:'A',x:-15,z:-14},{id:'B',x:15,z:14}],
    objectives:{domination:[{id:'A',name:'WEST RAMP',x:-18,z:0},{id:'B',name:'UNDERPASS',x:0,z:0},{id:'C',name:'EAST RAMP',x:18,z:0}],hardpoint:[{id:'01',name:'WEST RAMP',x:-18,z:-16},{id:'02',name:'NORTH PILLAR',x:0,z:-18},{id:'03',name:'EAST RAMP',x:18,z:16},{id:'04',name:'SOUTH PILLAR',x:0,z:18}],'king-of-hill':[{id:'HILL',name:'UNDERPASS',x:0,z:0}]},
    rivals:[rival('RIVAL-01','blue',-25,-24,[[-20,-18],[-10,-10]]),rival('RIVAL-02','red',25,-24,[[20,-18],[10,-10]]),rival('RIVAL-03','blue',-14,25,[[-18,18],[-8,10]]),rival('RIVAL-04','red',14,25,[[18,18],[8,10]]),rival('RIVAL-05','red',0,-27,[[-8,-22],[8,-22]]),rival('RIVAL-06','blue',0,27,[[-8,22],[8,22]])],
    cover:[[-20,-16,7,5,3,'concrete'],[-7,-18,4,12,2,'steel'],[14,-17,9,5,3,'concrete'],[-20,0,6,11,4,'steel'],[20,0,6,11,4,'steel'],[-7,1,5,8,2,'sandbag'],[8,-1,5,8,2,'sandbag'],[-15,17,9,5,3,'concrete'],[7,18,9,5,3,'steel'],[0,-10,10,3,2,'olive'],[0,11,10,3,2,'olive'],[-27,8,3,6,2,'steel'],[27,-8,3,6,2,'steel']],
  }),
  quarry:Object.freeze({
    id:'quarry',name:'REDSTONE QUARRY',theme:'OPEN-PIT EXTRACTION SITE',groundColor:0x88745d,fogColor:0x8a735d,fogDensity:0.007,
    blueSpawn:{x:-27,y:0.08,z:28},redSpawn:{x:27,y:0.08,z:-28},
    searchSites:[{id:'A',x:-15,z:-14},{id:'B',x:15,z:14}],
    objectives:{domination:[{id:'A',name:'WEST CRUSHER',x:-18,z:0},{id:'B',name:'EXCAVATOR',x:0,z:0},{id:'C',name:'EAST CRUSHER',x:18,z:0}],hardpoint:[{id:'01',name:'WEST CUT',x:-18,z:-16},{id:'02',name:'NORTH EXCAVATOR',x:0,z:-18},{id:'03',name:'EAST CUT',x:18,z:16},{id:'04',name:'SOUTH HAUL ROAD',x:0,z:18}],'king-of-hill':[{id:'HILL',name:'EXCAVATOR',x:0,z:0}]},
    rivals:[rival('RIVAL-01','blue',-22,-24,[[-20,-18],[-10,-10]]),rival('RIVAL-02','red',22,-24,[[20,-18],[10,-10]]),rival('RIVAL-03','blue',-14,25,[[-18,18],[-8,10]]),rival('RIVAL-04','red',14,25,[[18,18],[8,10]]),rival('RIVAL-05','red',0,-27,[[-8,-22],[8,-22]]),rival('RIVAL-06','blue',0,27,[[-8,22],[8,22]])],
    cover:[[-20,-17,9,8,3,'sandbag'],[-5,-18,8,5,2,'concrete'],[15,-17,8,8,3,'olive'],[-20,0,6,9,2,'steel'],[20,0,6,9,2,'steel'],[-8,2,5,8,2,'sandbag'],[9,-1,5,8,2,'sandbag'],[-15,17,9,7,3,'concrete'],[7,18,9,6,2,'olive'],[0,-10,10,3,2,'steel'],[0,11,10,3,2,'steel'],[-27,8,3,6,2,'sandbag'],[27,-8,3,6,2,'sandbag']],
  }),
  harbor:Object.freeze({
    id:'harbor',name:'GREY HARBOR',theme:'CONTAINER TERMINAL',groundColor:0x778286,fogColor:0x788b94,fogDensity:0.007,
    blueSpawn:{x:-10,y:0.08,z:10},redSpawn:{x:10,y:0.08,z:-10},
    searchSites:[{id:'A',x:-15,z:-14},{id:'B',x:15,z:14}],
    objectives:{domination:[{id:'A',name:'WEST CRANE',x:-18,z:0},{id:'B',name:'CONTAINER ROW',x:0,z:0},{id:'C',name:'EAST PIER',x:18,z:0}],hardpoint:[{id:'01',name:'WEST PIER',x:-18,z:-16},{id:'02',name:'NORTH CRANE',x:0,z:-18},{id:'03',name:'EAST PIER',x:18,z:16},{id:'04',name:'SOUTH STACK',x:0,z:18}],'king-of-hill':[{id:'HILL',name:'CONTAINER ROW',x:0,z:0}]},
    rivals:[rival('RIVAL-01','blue',-25,-24,[[-20,-18],[-10,-10]]),rival('RIVAL-02','red',25,-24,[[20,-18],[10,-10]]),rival('RIVAL-03','blue',-14,25,[[-18,18],[-8,10]]),rival('RIVAL-04','red',14,25,[[18,18],[8,10]]),rival('RIVAL-05','red',0,-27,[[-8,-22],[8,-22]]),rival('RIVAL-06','blue',0,27,[[-8,22],[8,22]])],
    cover:[[-20,-17,10,4,4,'steel'],[-6,-17,10,4,4,'olive'],[14,-17,10,4,4,'steel'],[-20,0,10,4,4,'olive'],[0,-7,10,4,4,'steel'],[20,0,10,4,4,'olive'],[-14,17,10,4,4,'steel'],[6,17,10,4,4,'olive'],[24,17,4,4,2,'concrete'],[-27,-7,3,7,2,'sandbag'],[27,7,3,7,2,'sandbag']],
  }),
  relay:Object.freeze({
    id:'relay',name:'SKYLINE RELAY',theme:'REMOTE COMMUNICATIONS ARRAY',groundColor:0x5d6761,fogColor:0x293b43,fogDensity:0.01,
    blueSpawn:{x:-27,y:0.08,z:28},redSpawn:{x:27,y:0.08,z:-28},
    searchSites:[{id:'A',x:-15,z:-14},{id:'B',x:15,z:14}],
    objectives:{domination:[{id:'A',name:'WEST ANTENNA',x:-18,z:0},{id:'B',name:'RELAY CONTROL',x:0,z:0},{id:'C',name:'EAST ANTENNA',x:18,z:0}],hardpoint:[{id:'01',name:'WEST DISH',x:-18,z:-16},{id:'02',name:'NORTH ARRAY',x:0,z:-18},{id:'03',name:'EAST DISH',x:18,z:16},{id:'04',name:'SOUTH CONTROL',x:0,z:18}],'king-of-hill':[{id:'HILL',name:'RELAY CONTROL',x:0,z:0}]},
    rivals:[rival('RIVAL-01','blue',-25,-24,[[-20,-18],[-10,-10]]),rival('RIVAL-02','red',25,-24,[[20,-18],[10,-10]]),rival('RIVAL-03','blue',-14,25,[[-18,18],[-8,10]]),rival('RIVAL-04','red',14,25,[[18,18],[8,10]]),rival('RIVAL-05','red',0,-27,[[-8,-22],[8,-22]]),rival('RIVAL-06','blue',0,27,[[-8,22],[8,22]])],
    cover:[[-19,-18,7,6,3,'steel'],[-5,-18,6,5,2,'concrete'],[15,-18,7,6,3,'steel'],[-20,0,5,10,3,'olive'],[20,0,5,10,3,'olive'],[-8,2,4,7,2,'sandbag'],[8,-2,4,7,2,'sandbag'],[-14,18,8,5,3,'steel'],[7,18,8,5,3,'concrete'],[0,-10,10,3,2,'olive'],[0,11,10,3,2,'olive'],[-27,8,3,6,2,'sandbag'],[27,-8,3,6,2,'sandbag']],
  }),
  scrapyard:Object.freeze({
    id:'scrapyard',name:'ECHO SCRAPYARD',theme:'DECOMMISSIONED VEHICLE DEPOT',groundColor:0x68635a,fogColor:0x393d3b,fogDensity:0.012,
    blueSpawn:{x:-27,y:0.08,z:28},redSpawn:{x:27,y:0.08,z:-28},
    searchSites:[{id:'A',x:-15,z:-14},{id:'B',x:15,z:14}],
    objectives:{domination:[{id:'A',name:'WEST WRECKS',x:-18,z:0},{id:'B',name:'DISMANTLING PAD',x:0,z:0},{id:'C',name:'EAST WRECKS',x:18,z:0}],hardpoint:[{id:'01',name:'WEST WRECKS',x:-18,z:-16},{id:'02',name:'NORTH PAD',x:0,z:-18},{id:'03',name:'EAST WRECKS',x:18,z:16},{id:'04',name:'SOUTH DEPOT',x:0,z:18}],'king-of-hill':[{id:'HILL',name:'DISMANTLING PAD',x:0,z:0}]},
    rivals:[rival('RIVAL-01','blue',-25,-24,[[-20,-18],[-10,-10]]),rival('RIVAL-02','red',25,-24,[[20,-18],[10,-10]]),rival('RIVAL-03','blue',-14,25,[[-18,18],[-8,10]]),rival('RIVAL-04','red',14,25,[[18,18],[8,10]]),rival('RIVAL-05','red',0,-27,[[-8,-22],[8,-22]]),rival('RIVAL-06','blue',0,27,[[-8,22],[8,22]])],
    cover:[[-20,-17,8,5,2,'steel'],[-6,-18,9,3,2,'concrete'],[15,-17,8,5,2,'olive'],[-20,0,6,10,3,'steel'],[20,0,6,10,3,'steel'],[-8,2,4,7,2,'sandbag'],[8,-2,4,7,2,'sandbag'],[-15,17,9,5,2,'olive'],[7,18,9,5,2,'steel'],[0,-10,10,3,2,'concrete'],[0,11,10,3,2,'concrete'],[-27,8,3,6,2,'sandbag'],[27,-8,3,6,2,'sandbag']],
  }),
  observatory:Object.freeze({
    id:'observatory',name:'COLDWATCH OBSERVATORY',theme:'HIGH-ALTITUDE SENSOR STATION',groundColor:0x667078,fogColor:0x65717b,fogDensity:0.008,
    blueSpawn:{x:-27,y:0.08,z:28},redSpawn:{x:27,y:0.08,z:-28},
    searchSites:[{id:'A',x:-15,z:-14},{id:'B',x:15,z:14}],
    objectives:{domination:[{id:'A',name:'WEST SENSOR',x:-18,z:0},{id:'B',name:'DOME ACCESS',x:0,z:0},{id:'C',name:'EAST SENSOR',x:18,z:0}],hardpoint:[{id:'01',name:'WEST SENSOR',x:-18,z:-16},{id:'02',name:'NORTH DOME',x:0,z:-18},{id:'03',name:'EAST SENSOR',x:18,z:16},{id:'04',name:'SOUTH ARRAY',x:0,z:18}],'king-of-hill':[{id:'HILL',name:'DOME ACCESS',x:0,z:0}]},
    rivals:[rival('RIVAL-01','blue',-25,-24,[[-20,-18],[-10,-10]]),rival('RIVAL-02','red',25,-24,[[20,-18],[10,-10]]),rival('RIVAL-03','blue',-14,25,[[-18,18],[-8,10]]),rival('RIVAL-04','red',25,24,[[20,18],[10,18]]),rival('RIVAL-05','red',0,-27,[[-8,-22],[8,-22]]),rival('RIVAL-06','blue',0,27,[[-8,22],[8,22]])],
    cover:[[-19,-18,8,6,3,'concrete'],[-5,-18,5,8,2,'steel'],[15,-18,8,6,3,'concrete'],[-20,0,5,9,3,'steel'],[20,0,5,9,3,'steel'],[-8,2,4,7,2,'sandbag'],[8,-2,4,7,2,'sandbag'],[-14,18,8,6,3,'concrete'],[7,18,8,6,3,'steel'],[0,-10,10,3,2,'olive'],[0,11,10,3,2,'olive'],[-27,8,3,6,2,'steel'],[27,-8,3,6,2,'steel']],
  }),
});

export const MULTIPLAYER_MAP_IDS = Object.freeze(['dustline','floodgate','blacksite','foundry','overpass','quarry','harbor','relay','observatory','scrapyard']);
const MAP_DESCRIPTIONS = Object.freeze({
  training: 'A compact practice compound for learning movement, controls and the game interface.',
  dustline: 'An arid border station with open sand lanes, low structures and exposed central space.',
  floodgate: 'A canal control works built around industrial water channels, pump stations and narrow crossings.',
  blacksite: 'An underground research facility with enclosed laboratories, security rooms and hard-edged cover.',
  foundry: 'An industrial casting plant with furnace buildings, heavy machinery and a broad central floor.',
  overpass: 'An elevated road interchange with long concrete spans, ramps and separated approach lanes.',
  quarry: 'An open-pit extraction site with broad exposed ground, quarry structures and perimeter cover.',
  harbor: 'A grey container terminal with stacked freight, loading areas and industrial dockside lanes.',
  relay: 'A remote communications array with antenna structures, service buildings and exposed high ground.',
  scrapyard: 'A decommissioned vehicle depot with salvage rows, scattered machinery and irregular cover.',
  observatory: 'A high-altitude sensor station with research structures, perimeter equipment and exposed terrain.',
});

const toMapOption = map => ({ id:map.id, name:map.name, type:map.theme, description:MAP_DESCRIPTIONS[map.id] || map.theme });

export const MAP_SELECT_OPTIONS = Object.freeze([
  ...Object.values(MAPS).filter(map => map.id === 'harbor').map(toMapOption),
  { id:'training', name:MAPS.training.name, type:'TRAINING ONLY', description:MAP_DESCRIPTIONS.training },
  ...Object.values(MAPS).filter(map => map.id !== 'training' && map.id !== 'harbor').map(toMapOption),
]);

function findOpenPoint(map, point, clearance = 2.1) {
  const blocked = (x,z) => map.cover.some(([cx,cz,w,d,height]) =>
    height > 1.8 && Math.abs(x-cx) < w/2+clearance && Math.abs(z-cz) < d/2+clearance);
  if (!blocked(point.x,point.z)) return { ...point };
  const candidates=[];
  for(let x=-24;x<=24;x+=2) for(let z=-24;z<=24;z+=2) {
    if(!blocked(x,z)) candidates.push({x,z,distance:(x-point.x)**2+(z-point.z)**2});
  }
  candidates.sort((a,b)=>a.distance-b.distance);
  return candidates.length ? { ...point,x:candidates[0].x,z:candidates[0].z } : { ...point };
}

export function getMapDefinition(id = 'training') {
  const map = MAPS[id] || MAPS.training;
  const searchSites = map.searchSites.map(site => findOpenPoint(map,site,2.5));
  const objectives = Object.fromEntries(Object.entries(map.objectives).map(([mode,zones]) =>
    [mode,zones.map(zone=>findOpenPoint(map,zone,2.4))]));
  return { ...map, searchSites, objectives };
}
