// All game constants in one place. No magic numbers elsewhere.

// World
export const TILE = 16;
export const CHUNK_TILES = 32;
export const CHUNK_SIZE = CHUNK_TILES * TILE;
export const WORLD_CHUNKS = 32;
export const WORLD_TILES = WORLD_CHUNKS * CHUNK_TILES;
export const WORLD_SIZE = WORLD_TILES * TILE;
export const VIEW_W = 1440;
export const VIEW_H = 900;
export const VIEW_TILES_W = Math.ceil(VIEW_W / TILE);
export const VIEW_TILES_H = Math.ceil(VIEW_H / TILE);

// Time
export const DAY_SECONDS = 240; // 4 minutes per day
export const DAY_DAWN = 0.0;
export const DAY_NOON = 0.25;
export const DAY_DUSK = 0.5;
export const DAY_MIDNIGHT = 0.75;
export const NIGHT_START = DAY_DUSK;
export const NIGHT_END = DAY_DAWN;

// Player
export const PLAYER_W = 12;
export const PLAYER_H = 20;
export const PLAYER_SPEED = 160;
export const PLAYER_SPRINT_MULT = 1.7;
export const PLAYER_MAX_HEALTH = 100;
export const PLAYER_MAX_HUNGER = 100;
export const PLAYER_MAX_STAMINA = 100;
export const HUNGER_RATE = 0.5; // per second
export const HUNGER_SPRINT = 2.0;
export const STARVE_DAMAGE = 2.0;
export const STAMINA_REGEN = 15;
export const STAMINA_SPRINT_COST = 25;
export const HEALTH_REGEN_FED = 1.0;
export const HEALTH_REGEN_CAMPFIRE = 3.0;

// Resources
export const RESOURCE = {
  WOOD: 0,
  STONE: 1,
  FIBER: 2,
  BERRIES: 3,
  HERBS: 4,
  MEAT: 5,
  HIDE: 6,
  CHARCOAL: 7,
};
export const RESOURCE_NAMES = ['Wood', 'Stone', 'Fiber', 'Berries', 'Herbs', 'Meat', 'Hide', 'Charcoal'];
export const RESOURCE_COLORS = [
  '#8b6914', // wood
  '#7a7a7a', // stone
  '#d4c4a0', // fiber
  '#e04040', // berries
  '#40a040', // herbs
  '#a03030', // meat
  '#6b4a3a', // hide
  '#2a2a2a', // charcoal
];
export const RESOURCE_STACK = 99;
export const INVENTORY_SLOTS = 24;
export const HOTBAR_SLOTS = 8;

// Tools
export const TOOL = {
  NONE: -1,
  AXE: 0,
  PICKAXE: 1,
  KNIFE: 2,
  HAMMER: 3,
};
export const TOOL_NAMES = ['Axe', 'Pickaxe', 'Knife', 'Hammer'];
export const TOOL_DURABILITY = [100, 100, 100, 200];
export const TOOL_SPEED = {
  [TOOL.AXE]: { [RESOURCE.WOOD]: 3.0, [RESOURCE.FIBER]: 1.5 },
  [TOOL.PICKAXE]: { [RESOURCE.STONE]: 3.0, [RESOURCE.CHARCOAL]: 2.0 },
  [TOOL.KNIFE]: { [RESOURCE.MEAT]: 2.0, [RESOURCE.HIDE]: 2.0, [RESOURCE.BERRIES]: 1.5, [RESOURCE.HERBS]: 1.5, [RESOURCE.FIBER]: 1.2 },
  [TOOL.HAMMER]: { [RESOURCE.WOOD]: 1.0, [RESOURCE.STONE]: 1.0 },
};
export const HAND_SPEED = 0.5;

// Gatherables
export const NODE = {
  TREE: 0,
  ROCK: 1,
  BUSH: 2,
  HERB_PATCH: 3,
  CHARCOAL_PILE: 4,
};
export const NODE_NAMES = ['Tree', 'Rock', 'Bush', 'Herb Patch', 'Charcoal Pile'];
export const NODE_HEALTH = [50, 60, 10, 5, 20];
export const NODE_DROPS = {
  [NODE.TREE]: [{ resource: RESOURCE.WOOD, min: 2, max: 4 }, { resource: RESOURCE.FIBER, min: 0, max: 1 }],
  [NODE.ROCK]: [{ resource: RESOURCE.STONE, min: 2, max: 4 }, { resource: RESOURCE.CHARCOAL, min: 0, max: 1 }],
  [NODE.BUSH]: [{ resource: RESOURCE.BERRIES, min: 1, max: 3 }, { resource: RESOURCE.FIBER, min: 0, max: 1 }],
  [NODE.HERB_PATCH]: [{ resource: RESOURCE.HERBS, min: 1, max: 2 }],
  [NODE.CHARCOAL_PILE]: [{ resource: RESOURCE.CHARCOAL, min: 2, max: 5 }],
};
export const NODE_RESPAWN = 300; // seconds

// Buildings
export const BUILDING = {
  CAMPFIRE: 0,
  SHELTER: 1,
  WORKBENCH: 2,
  DRYING_RACK: 3,
  WALL: 4,
  DOOR: 5,
};
export const BUILDING_NAMES = ['Campfire', 'Shelter', 'Workbench', 'Drying Rack', 'Wall', 'Door'];
export const BUILDING_SIZE = {
  [BUILDING.CAMPFIRE]: { w: 2, h: 2 },
  [BUILDING.SHELTER]: { w: 4, h: 3 },
  [BUILDING.WORKBENCH]: { w: 3, h: 2 },
  [BUILDING.DRYING_RACK]: { w: 2, h: 2 },
  [BUILDING.WALL]: { w: 1, h: 1 },
  [BUILDING.DOOR]: { w: 1, h: 2 },
};
export const BUILDING_COST = {
  [BUILDING.CAMPFIRE]: [{ resource: RESOURCE.WOOD, count: 10 }, { resource: RESOURCE.STONE, count: 5 }],
  [BUILDING.SHELTER]: [{ resource: RESOURCE.WOOD, count: 30 }, { resource: RESOURCE.FIBER, count: 15 }, { resource: RESOURCE.HIDE, count: 5 }],
  [BUILDING.WORKBENCH]: [{ resource: RESOURCE.WOOD, count: 20 }, { resource: RESOURCE.STONE, count: 10 }],
  [BUILDING.DRYING_RACK]: [{ resource: RESOURCE.WOOD, count: 10 }, { resource: RESOURCE.FIBER, count: 5 }],
  [BUILDING.WALL]: [{ resource: RESOURCE.WOOD, count: 5 }, { resource: RESOURCE.STONE, count: 2 }],
  [BUILDING.DOOR]: [{ resource: RESOURCE.WOOD, count: 10 }, { resource: RESOURCE.HIDE, count: 3 }],
};
export const BUILDING_HEALTH = {
  [BUILDING.CAMPFIRE]: 50,
  [BUILDING.SHELTER]: 200,
  [BUILDING.WORKBENCH]: 100,
  [BUILDING.DRYING_RACK]: 50,
  [BUILDING.WALL]: 80,
  [BUILDING.DOOR]: 60,
};

// Crafting
export const RECIPE = {
  AXE: { result: { type: 'tool', id: TOOL.AXE }, cost: [{ resource: RESOURCE.WOOD, count: 10 }, { resource: RESOURCE.STONE, count: 5 }, { resource: RESOURCE.FIBER, count: 3 }], station: BUILDING.WORKBENCH },
  PICKAXE: { result: { type: 'tool', id: TOOL.PICKAXE }, cost: [{ resource: RESOURCE.WOOD, count: 5 }, { resource: RESOURCE.STONE, count: 10 }, { resource: RESOURCE.FIBER, count: 3 }], station: BUILDING.WORKBENCH },
  KNIFE: { result: { type: 'tool', id: TOOL.KNIFE }, cost: [{ resource: RESOURCE.STONE, count: 5 }, { resource: RESOURCE.HIDE, count: 2 }], station: BUILDING.WORKBENCH },
  HAMMER: { result: { type: 'tool', id: TOOL.HAMMER }, cost: [{ resource: RESOURCE.WOOD, count: 15 }, { resource: RESOURCE.STONE, count: 5 }], station: BUILDING.WORKBENCH },
  COOKED_MEAT: { result: { type: 'resource', id: RESOURCE.MEAT, count: 1, cooked: true }, cost: [{ resource: RESOURCE.MEAT, count: 1 }, { resource: RESOURCE.WOOD, count: 1 }], station: BUILDING.CAMPFIRE },
  DRIED_MEAT: { result: { type: 'resource', id: RESOURCE.MEAT, count: 1, dried: true }, cost: [{ resource: RESOURCE.MEAT, count: 1 }, { resource: RESOURCE.FIBER, count: 1 }], station: BUILDING.DRYING_RACK },
  BANDAGE: { result: { type: 'resource', id: RESOURCE.HERBS, count: 1, bandage: true }, cost: [{ resource: RESOURCE.HERBS, count: 2 }, { resource: RESOURCE.FIBER, count: 1 }], station: BUILDING.WORKBENCH },
};
export const RECIPE_NAMES = ['Axe', 'Pickaxe', 'Knife', 'Hammer', 'Cooked Meat', 'Dried Meat', 'Bandage'];

// Threats
export const THREAT = {
  WOLF: 0,
  BEAR: 1,
};
export const THREAT_NAMES = ['Wolf', 'Bear'];
export const THREAT_STATS = {
  [THREAT.WOLF]: { health: 30, damage: 8, speed: 120, detection: 150, attackRange: 20, attackCooldown: 1.5, xp: 10, packSize: 3 },
  [THREAT.BEAR]: { health: 120, damage: 25, speed: 80, detection: 200, attackRange: 30, attackCooldown: 2.5, xp: 50, packSize: 1 },
};
export const THREAT_SPAWN_CHANCE_NIGHT = 0.002; // per tile per second at night
export const THREAT_DESPAWN_DAY_CHANCE = 0.01; // per second during day

// Dropped items
export const DROPPED_ITEM_LIFETIME = 120; // seconds
export const DROPPED_ITEM_PICKUP_RANGE = 18;

// UI
export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const PALETTE = {
  skyDay: '#87ceeb',
  skyDawn: '#ff7f50',
  skyDusk: '#ff4500',
  skyNight: '#0a0a1a',
  grassDay: '#2d5a27',
  grassNight: '#1a3a15',
  dirt: '#5d4037',
  stone: '#6b6b6b',
  water: '#1e6bb8',
  uiBg: 'rgba(10,10,20,0.85)',
  uiBorder: '#444',
  uiText: '#e8e8e8',
  uiMuted: '#888',
  health: '#e03030',
  hunger: '#e0a030',
  stamina: '#30a0e0',
  hotbarSel: '#fff',
  hotbarBg: 'rgba(0,0,0,0.5)',
  threatWarn: '#ff3030',
};

// Input actions
export const ACTION = {
  UP: 1,
  DOWN: 2,
  LEFT: 4,
  RIGHT: 8,
  SPRINT: 16,
  INTERACT: 32,
  CRAFT: 64,
  BUILD: 128,
  INVENTORY: 256,
  HOTBAR_1: 512,
  HOTBAR_2: 1024,
  HOTBAR_3: 2048,
  HOTBAR_4: 4096,
  HOTBAR_5: 8192,
  HOTBAR_6: 16384,
  HOTBAR_7: 32768,
  HOTBAR_8: 65536,
};