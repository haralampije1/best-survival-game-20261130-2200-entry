// Boot and main loop for Emberwild survival game

import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorldState } from './world.js';
import { ACTION, ACTION_CONFIRM, ACTION_PAUSE, ACTION_CRAFT, ACTION_BUILD, ACTION_INVENTORY } from './input.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER, SCREEN_CRAFTING, SCREEN_BUILDING, SCREEN_INVENTORY } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const worldState = createWorldState(seed);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem('emberwild.best') ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem('emberwild.best', String(value));
  } catch {
    // Storage can be off (private windows)
  }
}

function runShot(name) {
  const scene = stageShot(name, worldState);
  let painted = 0;
  function paint() {
    renderer.draw(worldState, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    worldState.player.x = worldState.world.WORLD_SIZE / 2;
    worldState.player.y = worldState.world.WORLD_SIZE / 2;
    worldState.player.health = 100;
    worldState.player.hunger = 100;
    worldState.player.stamina = 100;
    worldState.player.xp = 0;
    worldState.player.level = 1;
    worldState.threats = [];
    worldState.droppedItems = [];
    worldState.buildings = [];
    worldState.particles = [];
    worldState.world.time = 0;
    worldState.world.day = 1;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Survive the wild. Build shelter before night falls.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (worldState.player.xp > best) {
      best = worldState.player.xp;
      saveBest(best);
    }
    announce(`You survived ${worldState.world.day} day${worldState.world.day > 1 ? 's' : ''}. XP: ${worldState.player.xp}. Best: ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    } else if (actions & ACTION_CRAFT && screen === SCREEN_PLAY) {
      screen = SCREEN_CRAFTING;
    } else if (actions & ACTION_BUILD && screen === SCREEN_PLAY) {
      screen = SCREEN_BUILDING;
    } else if (actions & ACTION_INVENTORY && screen === SCREEN_PLAY) {
      screen = SCREEN_INVENTORY;
    } else if (screen === SCREEN_CRAFTING && (actions & (ACTION_CRAFT | ACTION_CONFIRM | ACTION_PAUSE))) {
      screen = SCREEN_PLAY;
    } else if (screen === SCREEN_BUILDING && (actions & (ACTION_BUILD | ACTION_CONFIRM | ACTION_PAUSE))) {
      screen = SCREEN_PLAY;
    } else if (screen === SCREEN_INVENTORY && (actions & (ACTION_INVENTORY | ACTION_CONFIRM | ACTION_PAUSE))) {
      screen = SCREEN_PLAY;
    } else if (screen === SCREEN_CRAFTING) {
      // Handle recipe selection (1-7 keys)
      for (let i = 1; i <= 7; i++) {
        if (actions & (1 << (8 + i))) { // HOTBAR_1 = 512 = 1<<9, so recipe 1 = 1<<9
          // This is simplified - in real game you'd map keys to recipes
        }
      }
    } else if (screen === SCREEN_BUILDING) {
      // Handle building selection (1-6 keys)
      for (let i = 0; i < 6; i++) {
        if (actions & (1 << (8 + i + 1))) {
          // Building types 0-5
        }
      }
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      worldState.step(STEP, { getMovement: () => ({dx:0,dy:0}), isSprinting: () => false, wasPressed: () => false, takeActions: () => 0 });
      return;
    }
    if (screen === SCREEN_PAUSED || screen === SCREEN_CRAFTING || screen === SCREEN_BUILDING || screen === SCREEN_INVENTORY) {
      return;
    }

    const dead = worldState.step(STEP, input);
    if (dead) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(worldState, screen);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberwild - Survive the Wild. Press Space or Click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();