// World simulation: chunks, entities, player, threats, buildings, items

import {
  TILE, CHUNK_TILES, CHUNK_SIZE, WORLD_CHUNKS, WORLD_TILES, WORLD_SIZE,
  DAY_SECONDS, DAY_DAWN, DAY_NOON, DAY_DUSK, DAY_MIDNIGHT, NIGHT_START, NIGHT_END,
  PLAYER_W, PLAYER_H, PLAYER_SPEED, PLAYER_SPRINT_MULT, PLAYER_MAX_HEALTH, PLAYER_MAX_HUNGER, PLAYER_MAX_STAMINA,
  HUNGER_RATE, HUNGER_SPRINT, STARVE_DAMAGE, STAMINA_REGEN, STAMINA_SPRINT_COST,
  HEALTH_REGEN_FED, HEALTH_REGEN_CAMPFIRE,
  RESOURCE, RESOURCE_STACK, INVENTORY_SLOTS, HOTBAR_SLOTS,
  TOOL, TOOL_DURABILITY, TOOL_SPEED, HAND_SPEED,
  NODE, NODE_HEALTH, NODE_DROPS, NODE_RESPAWN,
  BUILDING, BUILDING_SIZE, BUILDING_COST, BUILDING_HEALTH,
  RECIPE, RECIPE_NAMES,
  THREAT, THREAT_STATS, THREAT_SPAWN_CHANCE_NIGHT, THREAT_DESPAWN_DAY_CHANCE,
  DROPPED_ITEM_LIFETIME, DROPPED_ITEM_PICKUP_RANGE,
  ACTION,
} from './config.js';

import { createRandom } from './random.js';

// Tile types
export const TILE_TYPE = {
  GRASS: 0,
  DIRT: 1,
  STONE: 2,
  WATER: 3,
};

// Chunk class
export class Chunk {
  constructor(cx, cy, random, perlin) {
    this.cx = cx;
    this.cy = cy;
    this.tiles = new Uint8Array(CHUNK_TILES * CHUNK_TILES);
    this.decorations = []; // { type, x, y, variant }
    this.generate(random, perlin);
  }

  generate(random, perlin) {
    const baseX = this.cx * CHUNK_TILES;
    const baseY = this.cy * CHUNK_TILES;

    for (let ty = 0; ty < CHUNK_TILES; ty++) {
      for (let tx = 0; tx < CHUNK_TILES; tx++) {
        const wx = baseX + tx;
        const wy = baseY + ty;
        const n = perlin.fbm(wx * 0.01, wy * 0.01, 4, 0.5, 2.0);
        const n2 = perlin.fbm(wx * 0.03, wy * 0.03, 3, 0.5, 2.0);

        let tile = TILE_TYPE.GRASS;
        if (n < -0.3) tile = TILE_TYPE.WATER;
        else if (n < -0.1) tile = TILE_TYPE.DIRT;
        else if (n2 > 0.6) tile = TILE_TYPE.STONE;
        this.tiles[ty * CHUNK_TILES + tx] = tile;
      }
    }

    // Add decorations (trees, rocks, bushes)
    const decoCount = 8 + Math.floor(random() * 8);
    for (let i = 0; i < decoCount; i++) {
      const tx = Math.floor(random() * CHUNK_TILES);
      const ty = Math.floor(random() * CHUNK_TILES);
      const tile = this.tiles[ty * CHUNK_TILES + tx];
      if (tile === TILE_TYPE.GRASS || tile === TILE_TYPE.DIRT) {
        const r = random();
        let type = NODE.TREE;
        if (r < 0.3) type = NODE.TREE;
        else if (r < 0.5) type = NODE.ROCK;
        else if (r < 0.7) type = NODE.BUSH;
        else if (r < 0.9) type = NODE.HERB_PATCH;
        else type = NODE.CHARCOAL_PILE;
        this.decorations.push({ type, x: tx, y: ty, variant: Math.floor(random() * 3), health: NODE_HEALTH[type], respawnTimer: 0 });
      }
    }
  }

  getTile(tx, ty) {
    if (tx < 0 || tx >= CHUNK_TILES || ty < 0 || ty >= CHUNK_TILES) return TILE_TYPE.GRASS;
    return this.tiles[ty * CHUNK_TILES + tx];
  }

  setTile(tx, ty, type) {
    if (tx >= 0 && tx < CHUNK_TILES && ty >= 0 && ty < CHUNK_TILES) {
      this.tiles[ty * CHUNK_TILES + tx] = type;
    }
  }
}

// World class managing chunks
export class World {
  constructor(random, perlin) {
    this.chunks = new Map();
    this.random = random;
    this.perlin = perlin;
    this.time = 0; // 0-1 day cycle
    this.day = 1;
  }

  getChunk(cx, cy) {
    const key = `${cx},${cy}`;
    let chunk = this.chunks.get(key);
    if (!chunk) {
      chunk = new Chunk(cx, cy, this.random, this.perlin);
      this.chunks.set(key, chunk);
    }
    return chunk;
  }

  getTile(wx, wy) {
    const cx = Math.floor(wx / CHUNK_TILES);
    const cy = Math.floor(wy / CHUNK_TILES);
    const tx = wx - cx * CHUNK_TILES;
    const ty = wy - cy * CHUNK_TILES;
    return this.getChunk(cx, cy).getTile(tx, ty);
  }

  isSolid(wx, wy) {
    const tile = this.getTile(wx, wy);
    return tile === TILE_TYPE.WATER || tile === TILE_TYPE.STONE;
  }

  getDecorationsInRange(px, py, range) {
    const result = [];
    const minCx = Math.floor((px - range) / CHUNK_SIZE);
    const maxCx = Math.floor((px + range) / CHUNK_SIZE);
    const minCy = Math.floor((py - range) / CHUNK_SIZE);
    const maxCy = Math.floor((py + range) / CHUNK_SIZE);

    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cy = minCy; cy <= maxCy; cy++) {
        const chunk = this.getChunk(cx, cy);
        for (const deco of chunk.decorations) {
          const wx = cx * CHUNK_SIZE + deco.x * TILE;
          const wy = cy * CHUNK_SIZE + deco.y * TILE;
          const dx = wx - px;
          const dy = wy - py;
          if (dx * dx + dy * dy <= range * range) {
            result.push({ ...deco, wx, wy, chunk });
          }
        }
      }
    }
    return result;
  }

  updateTime(dt) {
    this.time += dt / DAY_SECONDS;
    if (this.time >= 1) {
      this.time -= 1;
      this.day++;
    }
  }

  getTimeOfDay() {
    return this.time;
  }

  isNight() {
    return this.time >= NIGHT_START || this.time < NIGHT_END;
  }

  getLightLevel() {
    const t = this.time;
    if (t < DAY_DAWN + 0.1) return 0.3 + (t - DAY_DAWN) * 7; // dawn
    if (t < DAY_NOON) return 0.7 + (t - DAY_DAWN - 0.1) * 1.5; // morning
    if (t < DAY_DUSK - 0.1) return 1.0; // day
    if (t < DAY_DUSK) return 1.0 - (t - (DAY_DUSK - 0.1)) * 10; // dusk
    if (t < DAY_MIDNIGHT) return 0.15; // night
    return 0.15 + (t - DAY_MIDNIGHT) * 1.2; // late night to dawn
  }
}

// Player class
export class Player {
  constructor(wx, wy) {
    this.x = wx;
    this.y = wy;
    this.vx = 0;
    this.vy = 0;
    this.width = PLAYER_W;
    this.height = PLAYER_H;
    this.health = PLAYER_MAX_HEALTH;
    this.maxHealth = PLAYER_MAX_HEALTH;
    this.hunger = PLAYER_MAX_HUNGER;
    this.maxHunger = PLAYER_MAX_HUNGER;
    this.stamina = PLAYER_MAX_STAMINA;
    this.maxStamina = PLAYER_MAX_STAMINA;
    this.inventory = new Array(INVENTORY_SLOTS).fill(null);
    this.hotbar = new Array(HOTBAR_SLOTS).fill(null);
    this.selectedHotbar = 0;
    this.equippedTool = TOOL.NONE;
    this.toolDurability = 0;
    this.invulnerable = 0;
    this.nearCampfire = false;
    this.xp = 0;
    this.level = 1;
  }

  getSpeed() {
    const mult = this.stamina > 0 && this.inputSprint ? PLAYER_SPRINT_MULT : 1;
    return PLAYER_SPEED * mult;
  }

  takeDamage(amount) {
    if (this.invulnerable > 0) return false;
    this.health = Math.max(0, this.health - amount);
    this.invulnerable = 0.5;
    return this.health === 0;
  }

  heal(amount) {
    this.health = Math.min(this.maxHealth, this.health + amount);
  }

  consumeFood(hungerRestore, healthRestore = 0) {
    this.hunger = Math.min(this.maxHunger, this.hunger + hungerRestore);
    if (healthRestore > 0) this.heal(healthRestore);
  }

  canSprint() {
    return this.stamina > STAMINA_SPRINT_COST && this.hunger > 10;
  }

  addItem(resource, count, meta = {}) {
    // Try to stack in hotbar first
    for (let i = 0; i < HOTBAR_SLOTS; i++) {
      const slot = this.hotbar[i];
      if (slot && slot.resource === resource && slot.count < RESOURCE_STACK && this.matchMeta(slot, meta)) {
        const add = Math.min(count, RESOURCE_STACK - slot.count);
        slot.count += add;
        count -= add;
        if (count === 0) return true;
      }
    }
    // Then main inventory
    for (let i = 0; i < INVENTORY_SLOTS; i++) {
      const slot = this.inventory[i];
      if (slot && slot.resource === resource && slot.count < RESOURCE_STACK && this.matchMeta(slot, meta)) {
        const add = Math.min(count, RESOURCE_STACK - slot.count);
        slot.count += add;
        count -= add;
        if (count === 0) return true;
      }
    }
    // New stacks in hotbar
    for (let i = 0; i < HOTBAR_SLOTS; i++) {
      if (!this.hotbar[i]) {
        this.hotbar[i] = { resource, count: Math.min(count, RESOURCE_STACK), ...meta };
        count -= Math.min(count, RESOURCE_STACK);
        if (count === 0) return true;
      }
    }
    // New stacks in inventory
    for (let i = 0; i < INVENTORY_SLOTS; i++) {
      if (!this.inventory[i]) {
        this.inventory[i] = { resource, count: Math.min(count, RESOURCE_STACK), ...meta };
        count -= Math.min(count, RESOURCE_STACK);
        if (count === 0) return true;
      }
    }
    return count === 0;
  }

  matchMeta(a, b) {
    if (a.cooked !== b.cooked) return false;
    if (a.dried !== b.dried) return false;
    if (a.bandage !== b.bandage) return false;
    return true;
  }

  removeItem(resource, count, meta = {}) {
    let remaining = count;
    // Hotbar first
    for (let i = 0; i < HOTBAR_SLOTS; i++) {
      const slot = this.hotbar[i];
      if (slot && slot.resource === resource && this.matchMeta(slot, meta)) {
        const take = Math.min(remaining, slot.count);
        slot.count -= take;
        remaining -= take;
        if (slot.count === 0) this.hotbar[i] = null;
        if (remaining === 0) return true;
      }
    }
    // Then inventory
    for (let i = 0; i < INVENTORY_SLOTS; i++) {
      const slot = this.inventory[i];
      if (slot && slot.resource === resource && this.matchMeta(slot, meta)) {
        const take = Math.min(remaining, slot.count);
        slot.count -= take;
        remaining -= take;
        if (slot.count === 0) this.inventory[i] = null;
        if (remaining === 0) return true;
      }
    }
    return remaining === 0;
  }

  hasItems(requirements) {
    for (const req of requirements) {
      let found = 0;
      for (const slot of this.hotbar) {
        if (slot && slot.resource === req.resource && this.matchMeta(slot, req)) found += slot.count;
      }
      for (const slot of this.inventory) {
        if (slot && slot.resource === req.resource && this.matchMeta(slot, req)) found += slot.count;
      }
      if (found < req.count) return false;
    }
    return true;
  }

  getSelectedItem() {
    return this.hotbar[this.selectedHotbar];
  }

  setEquippedTool(tool) {
    this.equippedTool = tool;
    this.toolDurability = tool >= 0 ? TOOL_DURABILITY[tool] : 0;
  }

  useTool() {
    if (this.equippedTool >= 0) {
      this.toolDurability--;
      if (this.toolDurability <= 0) {
        this.setEquippedTool(TOOL.NONE);
      }
    }
  }

  getGatherSpeed(resource) {
    if (this.equippedTool >= 0 && TOOL_SPEED[this.equippedTool] && TOOL_SPEED[this.equippedTool][resource]) {
      return TOOL_SPEED[this.equippedTool][resource];
    }
    return HAND_SPEED;
  }
}

// Threat (Wolf/Bear) class
export class Threat {
  constructor(type, wx, wy, random) {
    this.type = type;
    this.x = wx;
    this.y = wy;
    this.vx = 0;
    this.vy = 0;
    this.width = type === THREAT.WOLF ? 24 : 40;
    this.height = type === THREAT.WOLF ? 16 : 28;
    this.health = THREAT_STATS[type].health;
    this.maxHealth = THREAT_STATS[type].health;
    this.speed = THREAT_STATS[type].speed;
    this.detection = THREAT_STATS[type].detection;
    this.attackRange = THREAT_STATS[type].attackRange;
    this.attackCooldown = THREAT_STATS[type].attackCooldown;
    this.attackTimer = 0;
    this.damage = THREAT_STATS[type].damage;
    this.xp = THREAT_STATS[type].xp;
    this.state = 'wander'; // wander, chase, attack, flee
    this.wanderTimer = random() * 5;
    this.wanderAngle = random() * Math.PI * 2;
    this.target = null;
  }

  update(dt, player, world) {
    this.attackTimer = Math.max(0, this.attackTimer - dt);

    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy);

    if (this.state === 'wander') {
      this.wanderTimer -= dt;
      if (this.wanderTimer <= 0) {
        this.wanderAngle = this.random() * Math.PI * 2;
        this.wanderTimer = 2 + this.random() * 3;
      }
      this.vx = Math.cos(this.wanderAngle) * this.speed * 0.3;
      this.vy = Math.sin(this.wanderAngle) * this.speed * 0.3;

      if (dist < this.detection && (world.isNight() || this.type === THREAT.BEAR)) {
        this.state = 'chase';
        this.target = player;
      }
    } else if (this.state === 'chase') {
      if (dist > this.detection * 1.5 || (!world.isNight() && this.type === THREAT.WOLF)) {
        this.state = 'wander';
        this.target = null;
      } else if (dist < this.attackRange) {
        this.state = 'attack';
      } else {
        this.vx = (dx / dist) * this.speed;
        this.vy = (dy / dist) * this.speed;
      }
    } else if (this.state === 'attack') {
      this.vx = 0;
      this.vy = 0;
      if (this.attackTimer <= 0) {
        if (dist < this.attackRange + 10) {
          player.takeDamage(this.damage);
        }
        this.attackTimer = this.attackCooldown;
      }
      if (dist > this.attackRange * 1.5) {
        this.state = 'chase';
      }
    }

    // Simple collision with solid tiles
    const newX = this.x + this.vx * dt;
    const newY = this.y + this.vy * dt;
    const tx = Math.floor(newX / TILE);
    const ty = Math.floor(newY / TILE);
    if (!world.isSolid(tx, ty)) {
      this.x = newX;
      this.y = newY;
    } else {
      // Try X only
      const tx2 = Math.floor((this.x + this.vx * dt) / TILE);
      if (!world.isSolid(tx2, Math.floor(this.y / TILE))) {
        this.x += this.vx * dt;
      } else {
        // Try Y only
        const ty2 = Math.floor((this.y + this.vy * dt) / TILE);
        if (!world.isSolid(Math.floor(this.x / TILE), ty2)) {
          this.y += this.vy * dt;
        }
      }
    }

    // Keep in world bounds
    this.x = Math.max(this.width / 2, Math.min(WORLD_SIZE - this.width / 2, this.x));
    this.y = Math.max(this.height / 2, Math.min(WORLD_SIZE - this.height / 2, this.y));
  }
}

// Dropped item class
export class DroppedItem {
  constructor(resource, count, wx, wy, meta = {}) {
    this.resource = resource;
    this.count = count;
    this.x = wx;
    this.y = wy;
    this.meta = meta;
    this.lifetime = DROPPED_ITEM_LIFETIME;
    this.bobOffset = Math.random() * Math.PI * 2;
    this.bobSpeed = 2 + Math.random() * 2;
  }

  update(dt, player) {
    this.lifetime -= dt;
    this.bobOffset += dt * this.bobSpeed;

    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist < DROPPED_ITEM_PICKUP_RANGE) {
      const speed = 200;
      this.x += (dx / dist) * speed * dt;
      this.y += (dy / dist) * speed * dt;
      if (dist < 12) return true; // picked up
    }
    return this.lifetime <= 0;
  }
}

// Building class
export class Building {
  constructor(type, wx, wy) {
    this.type = type;
    this.x = wx;
    this.y = wy;
    const size = BUILDING_SIZE[type];
    this.width = size.w * TILE;
    this.height = size.h * TILE;
    this.health = BUILDING_HEALTH[type];
    this.maxHealth = BUILDING_HEALTH[type];
    this.campfireFuel = 0;
    this.campfireMaxFuel = 60; // seconds
    this.craftingQueue = [];
    this.craftingProgress = 0;
    this.craftingRecipe = null;
  }

  getBounds() {
    return { x: this.x - this.width / 2, y: this.y - this.height / 2, width: this.width, height: this.height };
  }

  containsPoint(px, py) {
    const b = this.getBounds();
    return px >= b.x && px < b.x + b.width && py >= b.y && py < b.y + b.height;
  }

  update(dt, player, world) {
    if (this.type === BUILDING.CAMPFIRE) {
      const wasBurning = this.campfireFuel > 0;
      if (this.campfireFuel > 0) {
        this.campfireFuel = Math.max(0, this.campfireFuel - dt);
      }
      // Check if player is near
      const dx = player.x - this.x;
      const dy = player.y - this.y;
      const dist = Math.hypot(dx, dy);
      player.nearCampfire = dist < 80 && this.campfireFuel > 0;
    }

    // Crafting stations
    if ((this.type === BUILDING.WORKBENCH || this.type === BUILDING.CAMPFIRE || this.type === BUILDING.DRYING_RACK) && this.craftingRecipe) {
      this.craftingProgress += dt;
      const recipe = RECIPE[this.craftingRecipe];
      if (this.craftingProgress >= 3) { // 3 seconds per craft
        this.craftingProgress = 0;
        // Give result
        if (recipe.result.type === 'tool') {
          player.addItem(recipe.result.id, 1);
        } else if (recipe.result.type === 'resource') {
          player.addItem(recipe.result.id, recipe.result.count || 1, { cooked: recipe.result.cooked, dried: recipe.result.dried, bandage: recipe.result.bandage });
        }
        this.craftingRecipe = null;
      }
    }
  }
}

// Main WorldState - ties everything together
export class WorldState {
  constructor(seed) {
    this.random = createRandom(seed);
    this.perlin = new (require('./random.js').PerlinNoise)(this.random);
    this.world = new World(this.random, this.perlin);
    this.player = new Player(WORLD_SIZE / 2, WORLD_SIZE / 2);
    this.player.random = this.random; // for threat AI

    this.threats = [];
    this.droppedItems = [];
    this.buildings = [];
    this.particles = []; // visual effects

    // Spawn initial resources near player
    this.spawnInitialResources();
  }

  spawnInitialResources() {
    const cx = Math.floor(this.player.x / CHUNK_SIZE);
    const cy = Math.floor(this.player.y / CHUNK_SIZE);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const chunk = this.world.getChunk(cx + dx, cy + dy);
        for (const deco of chunk.decorations) {
          if (deco.type === NODE.TREE || deco.type === NODE.ROCK || deco.type === NODE.BUSH) {
            deco.health = NODE_HEALTH[deco.type];
          }
        }
      }
    }
  }

  step(dt, input) {
    // Update player input reference
    this.player.inputSprint = input.isSprinting();

    // Player movement
    const move = input.getMovement();
    const speed = this.player.getSpeed();
    this.player.vx = move.dx * speed;
    this.player.vy = move.dy * speed;

    // Sprint hunger/stamina
    if (move.dx !== 0 || move.dy !== 0) {
      if (this.player.inputSprint && this.player.canSprint()) {
        this.player.stamina = Math.max(0, this.player.stamina - STAMINA_SPRINT_COST * dt);
        this.player.hunger = Math.max(0, this.player.hunger - HUNGER_SPRINT * dt);
      } else {
        this.player.hunger = Math.max(0, this.player.hunger - HUNGER_RATE * dt);
      }
    } else {
      this.player.stamina = Math.min(this.player.maxStamina, this.player.stamina + STAMINA_REGEN * dt);
    }

    // Hunger damage
    if (this.player.hunger <= 0) {
      this.player.health = Math.max(0, this.player.health - STARVE_DAMAGE * dt);
    }

    // Health regen
    if (this.player.hunger > 70 && this.player.health < this.player.maxHealth) {
      const rate = this.player.nearCampfire ? HEALTH_REGEN_CAMPFIRE : HEALTH_REGEN_FED;
      this.player.heal(rate * dt);
    }

    // Invulnerability timer
    if (this.player.invulnerable > 0) this.player.invulnerable -= dt;

    // Move player with collision
    const newX = this.player.x + this.player.vx * dt;
    const newY = this.player.y + this.player.vy * dt;
    const tx = Math.floor(newX / TILE);
    const ty = Math.floor(newY / TILE);
    if (!this.world.isSolid(tx, ty)) {
      this.player.x = newX;
      this.player.y = newY;
    } else {
      // Try X only
      const tx2 = Math.floor((this.player.x + this.player.vx * dt) / TILE);
      if (!this.world.isSolid(tx2, Math.floor(this.player.y / TILE))) {
        this.player.x += this.player.vx * dt;
      } else {
        // Try Y only
        const ty2 = Math.floor((this.player.y + this.player.vy * dt) / TILE);
        if (!this.world.isSolid(Math.floor(this.player.x / TILE), ty2)) {
          this.player.y += this.player.vy * dt;
        }
      }
    }

    // World bounds
    this.player.x = Math.max(this.player.width / 2, Math.min(WORLD_SIZE - this.player.width / 2, this.player.x));
    this.player.y = Math.max(this.player.height / 2, Math.min(WORLD_SIZE - this.player.height / 2, this.player.y));

    // Update world time
    this.world.updateTime(dt);

    // Interact (gather, build, craft)
    if (input.wasPressed(ACTION.INTERACT)) {
      this.handleInteract();
    }

    // Crafting menu
    if (input.wasPressed(ACTION.CRAFT)) {
      this.player.craftingOpen = !this.player.craftingOpen;
      this.player.buildingOpen = false;
    }

    // Building menu
    if (input.wasPressed(ACTION.BUILD)) {
      this.player.buildingOpen = !this.player.buildingOpen;
      this.player.craftingOpen = false;
    }

    // Inventory
    if (input.wasPressed(ACTION.INVENTORY)) {
      this.player.inventoryOpen = !this.player.inventoryOpen;
    }

    // Hotbar selection
    for (let i = 0; i < 8; i++) {
      if (input.wasPressed(ACTION[`HOTBAR_${i + 1}`])) {
        this.player.selectedHotbar = i;
        const item = this.player.hotbar[i];
        if (item && item.resource >= 0 && item.resource <= 3) { // tools
          this.player.setEquippedTool(item.resource);
        }
      }
    }

    // Update threats
    this.updateThreats(dt);

    // Update dropped items
    this.updateDroppedItems(dt);

    // Update buildings
    for (const building of this.buildings) {
      building.update(dt, this.player, this.world);
    }

    // Update particles
    this.updateParticles(dt);

    // Threat spawning/despawning
    this.handleThreatSpawning(dt);

    return this.player.health <= 0;
  }

  handleInteract() {
    const player = this.player;
    const range = 60;

    // Check for node gathering
    const decorations = this.world.getDecorationsInRange(player.x, player.y, range);
    for (const deco of decorations) {
      const dx = deco.wx - player.x;
      const dy = deco.wy - player.y;
      if (dx * dx + dy * dy <= range * range) {
        if (deco.health > 0) {
          const speed = player.getGatherSpeed(NODE_DROPS[deco.type]?.[0]?.resource || RESOURCE.WOOD);
          deco.health -= speed * 0.1;
          this.addParticle(deco.wx, deco.wy, '#ffffff', 3);
          if (deco.health <= 0) {
            // Drop items
            const drops = NODE_DROPS[deco.type] || [];
            for (const drop of drops) {
              const count = drop.min + Math.floor(this.random() * (drop.max - drop.min + 1));
              if (count > 0) {
                this.droppedItems.push(new DroppedItem(drop.resource, count, deco.wx, deco.wy));
              }
            }
            deco.respawnTimer = NODE_RESPAWN;
          }
          return;
        }
      }
    }

    // Check for building interaction
    for (const building of this.buildings) {
      if (building.containsPoint(player.x, player.y)) {
        if (building.type === BUILDING.CAMPFIRE) {
          // Add fuel
          if (player.removeItem(RESOURCE.WOOD, 1)) {
            building.campfireFuel = Math.min(building.campfireMaxFuel, building.campfireFuel + 30);
            this.addParticle(building.x, building.y, '#ff8800', 8);
          }
        }
        return;
      }
    }

    // Pick up dropped items
    for (let i = this.droppedItems.length - 1; i >= 0; i--) {
      const item = this.droppedItems[i];
      const dx = item.x - player.x;
      const dy = item.y - player.y;
      if (dx * dx + dy * dy < 30 * 30) {
        if (player.addItem(item.resource, item.count, item.meta)) {
          this.droppedItems.splice(i, 1);
          this.addParticle(player.x, player.y, '#ffff00', 4);
        }
        return;
      }
    }
  }

  updateThreats(dt) {
    for (let i = this.threats.length - 1; i >= 0; i--) {
      const threat = this.threats[i];
      threat.update(dt, this.player, this.world);

      if (threat.health <= 0) {
        // Drop loot
        if (threat.type === THREAT.WOLF) {
          this.droppedItems.push(new DroppedItem(RESOURCE.MEAT, 1 + Math.floor(this.random() * 2), threat.x, threat.y));
          this.droppedItems.push(new DroppedItem(RESOURCE.HIDE, 1, threat.x, threat.y));
        } else if (threat.type === THREAT.BEAR) {
          this.droppedItems.push(new DroppedItem(RESOURCE.MEAT, 3 + Math.floor(this.random() * 3), threat.x, threat.y));
          this.droppedItems.push(new DroppedItem(RESOURCE.HIDE, 2 + Math.floor(this.random() * 2), threat.x, threat.y));
        }
        this.player.xp += threat.xp;
        this.threats.splice(i, 1);
        continue;
      }
    }
  }

  updateDroppedItems(dt) {
    for (let i = this.droppedItems.length - 1; i >= 0; i--) {
      if (this.droppedItems[i].update(dt, this.player)) {
        this.droppedItems.splice(i, 1);
      }
    }
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 50 * dt; // gravity
      if (p.life <= 0) this.particles.splice(i, 1);
    }
  }

  addParticle(x, y, color, count = 1) {
    for (let i = 0; i < count; i++) {
      const angle = this.random() * Math.PI * 2;
      const speed = 30 + this.random() * 50;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 50,
        color,
        life: 0.5 + this.random() * 0.5,
        size: 2 + this.random() * 3,
      });
    }
  }

  handleThreatSpawning(dt) {
    if (this.world.isNight()) {
      // Spawn threats at night around player
      const spawnRange = 400;
      const attempts = 3;
      for (let i = 0; i < attempts; i++) {
        if (this.random() < THREAT_SPAWN_CHANCE_NIGHT * dt * 100) {
          const angle = this.random() * Math.PI * 2;
          const dist = 200 + this.random() * spawnRange;
          const wx = this.player.x + Math.cos(angle) * dist;
          const wy = this.player.y + Math.sin(angle) * dist;
          const tx = Math.floor(wx / TILE);
          const ty = Math.floor(wy / TILE);
          if (!this.world.isSolid(tx, ty)) {
            const type = this.random() < 0.8 ? THREAT.WOLF : THREAT.BEAR;
            this.threats.push(new Threat(type, wx, wy, this.random));
          }
        }
      }
    } else {
      // Despawn threats during day
      for (let i = this.threats.length - 1; i >= 0; i--) {
        if (this.random() < THREAT_DESPAWN_DAY_CHANCE * dt) {
          this.threats.splice(i, 1);
        }
      }
    }
  }

  // Building placement
  tryPlaceBuilding(type) {
    const player = this.player;
    const size = BUILDING_SIZE[type];
    const wx = Math.round(player.x / TILE) * TILE + Math.cos(player.lastAngle || 0) * 60;
    const wy = Math.round(player.y / TILE) * TILE + Math.sin(player.lastAngle || 0) * 60;

    // Check bounds
    if (wx < size.w * TILE / 2 || wx > WORLD_SIZE - size.w * TILE / 2 ||
        wy < size.h * TILE / 2 || wy > WORLD_SIZE - size.h * TILE / 2) {
      return false;
    }

    // Check collision with other buildings
    for (const b of this.buildings) {
      const bx = b.x - b.width / 2;
      const by = b.y - b.height / 2;
      if (wx - size.w * TILE / 2 < bx + b.width &&
          wx + size.w * TILE / 2 > bx &&
          wy - size.h * TILE / 2 < by + b.height &&
          wy + size.h * TILE / 2 > by) {
        return false;
      }
    }

    // Check resources
    const cost = BUILDING_COST[type];
    if (!player.hasItems(cost)) return false;

    // Deduct resources
    for (const req of cost) {
      player.removeItem(req.resource, req.count);
    }

    // Place building
    const building = new Building(type, wx, wy);
    this.buildings.push(building);
    return true;
  }

  // Crafting
  tryCraft(recipeName) {
    const recipe = RECIPE[recipeName];
    if (!recipe) return false;

    // Check station
    let hasStation = false;
    for (const building of this.buildings) {
      if (building.type === recipe.station && building.containsPoint(this.player.x, this.player.y)) {
        hasStation = true;
        building.craftingRecipe = recipeName;
        building.craftingProgress = 0;
        break;
      }
    }
    if (!hasStation) return false;

    // Check resources
    if (!this.player.hasItems(recipe.cost)) return false;

    // Deduct resources
    for (const req of recipe.cost) {
      this.player.removeItem(req.resource, req.count);
    }

    return true;
  }

  addBuildingFuel() {
    for (const building of this.buildings) {
      if (building.type === BUILDING.CAMPFIRE && building.containsPoint(this.player.x, this.player.y)) {
        if (this.player.removeItem(RESOURCE.WOOD, 1)) {
          building.campfireFuel = Math.min(building.campfireMaxFuel, building.campfireFuel + 30);
          this.addParticle(building.x, building.y, '#ff8800', 8);
        }
        break;
      }
    }
  }
}

export function createWorldState(seed) {
  return new WorldState(seed);
}