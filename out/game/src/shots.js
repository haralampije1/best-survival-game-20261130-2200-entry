// Staged scenes for screenshots: start (dawn at campfire), play (mid-day exploration), end (night defense)

import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './render.js';
import { WORLD_SIZE, TILE, NODE, NODE_HEALTH, BUILDING, BUILDING_COST, RESOURCE, THREAT } from './config.js';
import { Threat } from './world.js';

const START_STEPS = 600;   // 10 seconds at 60fps
const PLAY_STEPS = 1800;   // 30 seconds
const END_STEPS = 3600;    // 60 seconds

function simulateGather(worldState, targetType, steps) {
  const player = worldState.player;
  for (let i = 0; i < steps; i++) {
    const decorations = worldState.world.getDecorationsInRange(player.x, player.y, 80);
    let target = null;
    for (const deco of decorations) {
      if (deco.type === targetType && deco.health > 0) {
        target = deco;
        break;
      }
    }
    if (!target) break;

    const dx = target.wx - player.x;
    const dy = target.wy - player.y;
    const dist = Math.hypot(dx, dy);

    if (dist > 40) {
      player.x += (dx / dist) * 160 * (1/60);
      player.y += (dy / dist) * 160 * (1/60);
    } else {
      target.health -= 0.5;
      if (target.health <= 0) {
        target.respawnTimer = 300;
      }
    }
    worldState.step(1/60, { getMovement: () => ({dx:0,dy:0}), isSprinting: () => false, wasPressed: () => false });
  }
}

function simulateBuild(worldState, buildingType, steps) {
  const player = worldState.player;
  // Add resources needed
  const cost = BUILDING_COST[buildingType];
  for (const req of cost) {
    player.addItem(req.resource, req.count);
  }
  worldState.tryPlaceBuilding(buildingType);
  for (let i = 0; i < steps; i++) {
    worldState.step(1/60, { getMovement: () => ({dx:0,dy:0}), isSprinting: () => false, wasPressed: () => false });
  }
}

function simulateExplore(worldState, steps) {
  const player = worldState.player;
  let angle = 0;
  for (let i = 0; i < steps; i++) {
    if (i % 180 === 0) angle = Math.random() * Math.PI * 2;
    const input = {
      getMovement: () => ({ dx: Math.cos(angle), dy: Math.sin(angle) }),
      isSprinting: () => player.stamina > 30 && player.hunger > 20,
      wasPressed: () => false,
    };
    worldState.step(1/60, input);
  }
}

function simulateCombat(worldState, steps) {
  const player = worldState.player;
  for (let i = 0; i < steps; i++) {
    // Find nearest threat
    let nearest = null;
    let nearestDist = 9999;
    for (const threat of worldState.threats) {
      const dx = threat.x - player.x;
      const dy = threat.y - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = threat;
      }
    }

    let input;
    if (nearest && nearestDist < 200) {
      // Fight back
      const dx = nearest.x - player.x;
      const dy = nearest.y - player.y;
      const dist = Math.hypot(dx, dy);
      input = {
        getMovement: () => ({ dx: dx/dist, dy: dy/dist }),
        isSprinting: () => player.stamina > 20,
        wasPressed: (action) => action === 32, // INTERACT
      };
    } else {
      // Wander
      input = {
        getMovement: () => ({ dx: Math.cos(i * 0.01), dy: Math.sin(i * 0.01) }),
        isSprinting: () => false,
        wasPressed: () => false,
      };
    }
    worldState.step(1/60, input);
  }
}

export function stageShot(name, worldState) {
  worldState.player.x = WORLD_SIZE / 2;
  worldState.player.y = WORLD_SIZE / 2;
  worldState.player.health = 100;
  worldState.player.hunger = 100;
  worldState.player.stamina = 100;
  worldState.threats = [];
  worldState.droppedItems = [];
  worldState.buildings = [];
  worldState.particles = [];
  worldState.world.time = 0;
  worldState.world.day = 1;

  if (name === 'start') {
    // Dawn at campfire - place campfire, add wood, light it
    worldState.world.time = 0.02; // Just after dawn
    simulateBuild(worldState, BUILDING.CAMPFIRE, 10);
    // Add fuel to campfire
    for (const b of worldState.buildings) {
      if (b.type === BUILDING.CAMPFIRE) {
        b.campfireFuel = 60;
      }
    }
    // Gather some wood
    simulateGather(worldState, NODE.TREE, 120);
    // Face the campfire
    for (const b of worldState.buildings) {
      if (b.type === BUILDING.CAMPFIRE) {
        const dx = b.x - worldState.player.x;
        const dy = b.y - worldState.player.y;
        worldState.player.lastAngle = Math.atan2(dy, dx);
      }
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }

  if (name === 'play') {
    // Mid-day exploration - build shelter, workbench, gather resources
    worldState.world.time = 0.3; // Mid-day
    worldState.world.day = 2;

    // Build shelter and workbench
    simulateBuild(worldState, BUILDING.SHELTER, 20);
    simulateBuild(worldState, BUILDING.WORKBENCH, 20);

    // Gather resources
    simulateGather(worldState, NODE.TREE, 180);
    simulateGather(worldState, NODE.ROCK, 120);
    simulateGather(worldState, NODE.BUSH, 60);
    simulateGather(worldState, NODE.HERB_PATCH, 60);

    // Craft tools
    worldState.tryCraft('AXE');
    worldState.tryCraft('PICKAXE');
    worldState.tryCraft('KNIFE');

    // Explore
    simulateExplore(worldState, 600);

    return { screen: SCREEN_PLAY, best: worldState.player.xp };
  }

  if (name === 'end') {
    // Night defense - wolves attacking campfire
    worldState.world.time = 0.8; // Deep night
    worldState.world.day = 5;

    // Build campfire and shelter
    simulateBuild(worldState, BUILDING.CAMPFIRE, 10);
    simulateBuild(worldState, BUILDING.SHELTER, 20);

    // Add fuel
    for (const b of worldState.buildings) {
      if (b.type === BUILDING.CAMPFIRE) {
        b.campfireFuel = 60;
      }
    }

    // Spawn wolves near player
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2;
      const dist = 120;
      const wx = worldState.player.x + Math.cos(angle) * dist;
      const wy = worldState.player.y + Math.sin(angle) * dist;
      worldState.threats.push(new Threat(THREAT.WOLF, wx, wy, worldState.random));
    }

    // Spawn a bear further out
    const bearAngle = Math.PI * 0.25;
    worldState.threats.push(new Threat(THREAT.BEAR,
      worldState.player.x + Math.cos(bearAngle) * 250,
      worldState.player.y + Math.sin(bearAngle) * 250,
      worldState.random
    ));

    // Player has good gear
    worldState.player.addItem(RESOURCE.MEAT, 5, { cooked: true });
    worldState.player.addItem(RESOURCE.HERBS, 3, { bandage: true });
    worldState.player.health = 80;
    worldState.player.hunger = 90;
    worldState.player.stamina = 100;

    // Simulate combat
    simulateCombat(worldState, 1200);

    return { screen: SCREEN_PLAY, best: worldState.player.xp };
  }

  // Default to start
  return { screen: SCREEN_TITLE, best: 0 };
}