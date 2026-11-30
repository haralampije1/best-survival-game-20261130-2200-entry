// Canvas renderer for the survival game

import {
  TILE, CHUNK_TILES, CHUNK_SIZE, WORLD_TILES, WORLD_SIZE,
  VIEW_W, VIEW_H, VIEW_TILES_W, VIEW_TILES_H,
  PLAYER_W, PLAYER_H,
  TILE_TYPE,
  NODE, NODE_NAMES,
  BUILDING, BUILDING_NAMES, BUILDING_SIZE,
  THREAT, THREAT_NAMES,
  RESOURCE, RESOURCE_NAMES, RESOURCE_COLORS,
  TOOL, TOOL_NAMES,
  RECIPE, RECIPE_NAMES,
  FONT, PALETTE,
  DROPPED_ITEM_PICKUP_RANGE,
  HOTBAR_SLOTS, INVENTORY_SLOTS,
  ACTION,
} from './config.js';

import { World } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_CRAFTING = 'crafting';
export const SCREEN_BUILDING = 'building';
export const SCREEN_INVENTORY = 'inventory';

const HUD_HEIGHT = 120;
const HOTBAR_SIZE = 56;
const HOTBAR_GAP = 6;
const HOTBAR_Y = VIEW_H - HOTBAR_SIZE - 16;

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  const healthLabel = cachedLabel('');
  const hungerLabel = cachedLabel('');
  const staminaLabel = cachedLabel('');
  const dayLabel = cachedLabel('Day ');
  const timeLabel = cachedLabel('');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW_W, height / VIEW_H);
    view.x = (width - VIEW_W * view.scale) / 2;
    view.y = (height - VIEW_H * view.scale) / 2;
  }

  function getFont(size) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    return fonts.get(size);
  }

  function drawText(text, x, y, size, color, align = 'left', baseline = 'top') {
    ctx.font = getFont(size);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = baseline;
    ctx.fillText(text, x, y);
  }

  function drawRect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }

  function drawStrokeRect(x, y, w, h, color, lineWidth = 2) {
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.strokeRect(x, y, w, h);
  }

  function drawCircle(x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPanel(x, y, w, h, title, lines, prompt) {
    ctx.fillStyle = PALETTE.uiBg;
    ctx.fillRect(x, y, w, h);
    drawStrokeRect(x, y, w, h, PALETTE.uiBorder);

    drawText(title, x + w / 2, y + 40, 32, PALETTE.uiText, 'center');
    let lineY = y + 80;
    for (const line of lines) {
      drawText(line, x + w / 2, lineY, 20, PALETTE.uiMuted, 'center');
      lineY += 28;
    }
    if (prompt) {
      drawText(prompt, x + w / 2, y + h - 30, 22, PALETTE.health, 'center');
    }
  }

  // Draw world tiles
  function drawWorld(world, player, lightLevel) {
    const startTx = Math.max(0, Math.floor((player.x - VIEW_W / 2) / TILE));
    const endTx = Math.min(WORLD_TILES - 1, Math.floor((player.x + VIEW_W / 2) / TILE));
    const startTy = Math.max(0, Math.floor((player.y - VIEW_H / 2) / TILE));
    const endTy = Math.min(WORLD_TILES - 1, Math.floor((player.y + VIEW_H / 2) / TILE));

    const minCx = Math.floor(startTx / CHUNK_TILES);
    const maxCx = Math.floor(endTx / CHUNK_TILES);
    const minCy = Math.floor(startTy / CHUNK_TILES);
    const maxCy = Math.floor(endTy / CHUNK_TILES);

    // Sky background
    const skyColor = lightLevel > 0.5 ? PALETTE.skyDay :
                     lightLevel > 0.3 ? PALETTE.skyDawn :
                     lightLevel > 0.15 ? PALETTE.skyDusk : PALETTE.skyNight;
    ctx.fillStyle = skyColor;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Draw tiles
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const chunk = world.getChunk(cx, cy);
        const chunkPx = cx * CHUNK_SIZE;
        const chunkPy = cy * CHUNK_SIZE;

        for (let ty = 0; ty < CHUNK_TILES; ty++) {
          const wy = cy * CHUNK_TILES + ty;
          if (wy < startTy || wy > endTy) continue;
          for (let tx = 0; tx < CHUNK_TILES; tx++) {
            const wx = cx * CHUNK_TILES + tx;
            if (wx < startTx || wx > endTx) continue;

            const tile = chunk.tiles[ty * CHUNK_TILES + tx];
            const sx = (wx - startTx) * TILE + (player.x - VIEW_W / 2 - startTx * TILE);
            const sy = (wy - startTy) * TILE + (player.y - VIEW_H / 2 - startTy * TILE);

            let color;
            if (tile === TILE_TYPE.WATER) color = PALETTE.water;
            else if (tile === TILE_TYPE.STONE) color = PALETTE.stone;
            else if (tile === TILE_TYPE.DIRT) color = PALETTE.dirt;
            else color = lightLevel > 0.3 ? PALETTE.grassDay : PALETTE.grassNight;

            // Apply night darkness
            if (lightLevel < 0.5) {
              const dark = Math.max(0.15, lightLevel * 2);
              const r = parseInt(color.slice(1, 3), 16);
              const g = parseInt(color.slice(3, 5), 16);
              const b = parseInt(color.slice(5, 7), 16);
              color = `rgb(${Math.round(r * dark)},${Math.round(g * dark)},${Math.round(b * dark)})`;
            }

            ctx.fillStyle = color;
            ctx.fillRect(sx, sy, TILE, TILE);
          }
        }
      }
    }

    // Draw decorations (trees, rocks, bushes)
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const chunk = world.getChunk(cx, cy);
        const chunkPx = cx * CHUNK_SIZE;
        const chunkPy = cy * CHUNK_SIZE;

        for (const deco of chunk.decorations) {
          if (deco.health <= 0) continue;
          const wx = chunkPx + deco.x * TILE;
          const wy = chunkPy + deco.y * TILE;
          const sx = wx - player.x + VIEW_W / 2;
          const sy = wy - player.y + VIEW_H / 2;

          if (sx < -TILE * 2 || sx > VIEW_W + TILE * 2 || sy < -TILE * 2 || sy > VIEW_H + TILE * 2) continue;

          drawDecoration(deco, sx, sy, lightLevel);
        }
      }
    }
  }

  function drawDecoration(deco, x, y, lightLevel) {
    const variant = deco.variant;
    ctx.save();
    ctx.translate(x, y);

    if (deco.type === NODE.TREE) {
      // Trunk
      ctx.fillStyle = lightLevel < 0.3 ? '#3d2a1a' : '#5d3a1a';
      ctx.fillRect(-4, 8, 8, 16);
      // Foliage
      const green = lightLevel < 0.3 ? '#1a3a15' : '#2d5a27';
      ctx.fillStyle = green;
      ctx.beginPath();
      if (variant === 0) {
        ctx.moveTo(0, -20); ctx.lineTo(-16, 8); ctx.lineTo(16, 8);
      } else if (variant === 1) {
        ctx.moveTo(0, -24); ctx.lineTo(-18, 8); ctx.lineTo(18, 8);
      } else {
        ctx.moveTo(0, -18); ctx.lineTo(-14, 8); ctx.lineTo(14, 8);
      }
      ctx.fill();
    } else if (deco.type === NODE.ROCK) {
      ctx.fillStyle = lightLevel < 0.3 ? '#4a4a4a' : '#6b6b6b';
      ctx.beginPath();
      if (variant === 0) {
        ctx.moveTo(-10, 8); ctx.lineTo(-4, -8); ctx.lineTo(10, -4); ctx.lineTo(8, 8); ctx.lineTo(-8, 10);
      } else if (variant === 1) {
        ctx.moveTo(-12, 6); ctx.lineTo(-6, -10); ctx.lineTo(8, -6); ctx.lineTo(12, 4); ctx.lineTo(4, 10); ctx.lineTo(-10, 8);
      } else {
        ctx.moveTo(-8, 6); ctx.lineTo(-2, -8); ctx.lineTo(6, -4); ctx.lineTo(8, 6); ctx.lineTo(-6, 8);
      }
      ctx.fill();
    } else if (deco.type === NODE.BUSH) {
      ctx.fillStyle = lightLevel < 0.3 ? '#1a2a1a' : '#3d5a3d';
      ctx.beginPath();
      ctx.arc(-6, 2, 8, 0, Math.PI * 2);
      ctx.arc(6, 2, 8, 0, Math.PI * 2);
      ctx.arc(0, -4, 8, 0, Math.PI * 2);
      ctx.fill();
      // Berries
      ctx.fillStyle = '#e04040';
      ctx.beginPath();
      ctx.arc(-4, 0, 2, 0, Math.PI * 2);
      ctx.arc(4, 0, 2, 0, Math.PI * 2);
      ctx.arc(0, -2, 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (deco.type === NODE.HERB_PATCH) {
      ctx.fillStyle = lightLevel < 0.3 ? '#1a3a1a' : '#3d7a3d';
      for (let i = 0; i < 5; i++) {
        const angle = (i / 5) * Math.PI * 2;
        const r = 6 + variant * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * r, Math.sin(angle) * r);
        ctx.lineTo(Math.cos(angle) * (r + 4), Math.sin(angle) * (r + 4));
        ctx.strokeStyle = ctx.fillStyle;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    } else if (deco.type === NODE.CHARCOAL_PILE) {
      ctx.fillStyle = '#2a2a2a';
      ctx.beginPath();
      ctx.arc(0, 4, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1a1a1a';
      ctx.beginPath();
      ctx.arc(0, 2, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // Draw player
  function drawPlayer(player, lightLevel) {
    const sx = VIEW_W / 2;
    const sy = VIEW_H / 2;

    // Invulnerability flash
    if (player.invulnerable > 0 && Math.floor(player.invulnerable * 10) % 2 === 0) return;

    ctx.save();
    ctx.translate(sx, sy);

    // Body
    ctx.fillStyle = lightLevel < 0.3 ? '#8b7a6a' : '#c9b896';
    ctx.fillRect(-PLAYER_W / 2, -PLAYER_H / 2, PLAYER_W, PLAYER_H);

    // Head
    ctx.fillStyle = lightLevel < 0.3 ? '#a08a7a' : '#d4c4a8';
    ctx.fillRect(-6, -PLAYER_H / 2 - 8, 12, 10);

    // Eyes
    ctx.fillStyle = '#222';
    ctx.fillRect(-3, -PLAYER_H / 2 - 6, 2, 2);
    ctx.fillRect(1, -PLAYER_H / 2 - 6, 2, 2);

    // Tool in hand
    if (player.equippedTool >= 0) {
      ctx.fillStyle = '#8b6914';
      ctx.fillRect(PLAYER_W / 2, -PLAYER_H / 2 + 4, 2, 16);
      if (player.equippedTool === TOOL.AXE) {
        ctx.fillStyle = '#7a7a7a';
        ctx.fillRect(PLAYER_W / 2 + 2, -PLAYER_H / 2, 8, 8);
      } else if (player.equippedTool === TOOL.PICKAXE) {
        ctx.fillStyle = '#7a7a7a';
        ctx.fillRect(PLAYER_W / 2 + 2, -PLAYER_H / 2, 4, 12);
        ctx.fillRect(PLAYER_W / 2 + 2, -PLAYER_H / 2 + 8, 8, 4);
      } else if (player.equippedTool === TOOL.KNIFE) {
        ctx.fillStyle = '#9a9a9a';
        ctx.fillRect(PLAYER_W / 2 + 2, -PLAYER_H / 2 + 2, 2, 10);
      } else if (player.equippedTool === TOOL.HAMMER) {
        ctx.fillStyle = '#7a7a7a';
        ctx.fillRect(PLAYER_W / 2 + 2, -PLAYER_H / 2 + 2, 10, 6);
      }
    }

    ctx.restore();
  }

  // Draw threats
  function drawThreats(threats, player, lightLevel) {
    for (const threat of threats) {
      const sx = threat.x - player.x + VIEW_W / 2;
      const sy = threat.y - player.y + VIEW_H / 2;

      if (sx < -50 || sx > VIEW_W + 50 || sy < -50 || sy > VIEW_H + 50) continue;

      ctx.save();
      ctx.translate(sx, sy);

      if (threat.type === THREAT.WOLF) {
        // Wolf body
        ctx.fillStyle = lightLevel < 0.3 ? '#3a3a3a' : '#6a6a6a';
        ctx.fillRect(-12, -8, 24, 16);
        // Head
        ctx.fillRect(12, -12, 12, 10);
        // Ears
        ctx.fillRect(14, -16, 4, 6);
        ctx.fillRect(20, -16, 4, 6);
        // Eyes (glowing at night)
        ctx.fillStyle = lightLevel < 0.3 ? '#ff3333' : '#ffaa00';
        ctx.fillRect(18, -10, 3, 2);
        // Tail
        ctx.fillStyle = lightLevel < 0.3 ? '#3a3a3a' : '#6a6a6a';
        ctx.fillRect(-12, -4, 8, 4);
      } else if (threat.type === THREAT.BEAR) {
        // Bear body
        ctx.fillStyle = lightLevel < 0.3 ? '#2a1a1a' : '#4a3a2a';
        ctx.fillRect(-20, -14, 40, 28);
        // Head
        ctx.fillRect(20, -18, 16, 14);
        // Ears
        ctx.fillRect(22, -22, 5, 6);
        ctx.fillRect(31, -22, 5, 6);
        // Eyes
        ctx.fillStyle = lightLevel < 0.3 ? '#ff3333' : '#ffaa00';
        ctx.fillRect(26, -16, 4, 3);
        // Snout
        ctx.fillStyle = lightLevel < 0.3 ? '#1a1a1a' : '#3a2a1a';
        ctx.fillRect(30, -14, 6, 8);
      }

      // Health bar above threat
      if (threat.health < threat.maxHealth) {
        const barW = threat.type === THREAT.WOLF ? 30 : 50;
        ctx.fillStyle = '#330000';
        ctx.fillRect(-barW / 2, -28, barW, 4);
        ctx.fillStyle = PALETTE.health;
        ctx.fillRect(-barW / 2, -28, barW * (threat.health / threat.maxHealth), 4);
      }

      ctx.restore();
    }
  }

  // Draw dropped items
  function drawDroppedItems(items, player, lightLevel) {
    for (const item of items) {
      const sx = item.x - player.x + VIEW_W / 2;
      const sy = item.y - player.y + VIEW_H / 2 + Math.sin(item.bobOffset) * 3;

      if (sx < -30 || sx > VIEW_W + 30 || sy < -30 || sy > VIEW_H + 30) continue;

      const color = RESOURCE_COLORS[item.resource];
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(sx, sy, 8, 0, Math.PI * 2);
      ctx.fill();

      // Count
      if (item.count > 1) {
        ctx.fillStyle = '#fff';
        ctx.font = getFont(12);
        ctx.textAlign = 'center';
        ctx.fillText(item.count, sx, sy + 4);
      }
    }
  }

  // Draw buildings
  function drawBuildings(buildings, player, lightLevel) {
    for (const building of buildings) {
      const sx = building.x - player.x + VIEW_W / 2;
      const sy = building.y - player.y + VIEW_H / 2;

      if (sx < -100 || sx > VIEW_W + 100 || sy < -100 || sy > VIEW_H + 100) continue;

      ctx.save();
      ctx.translate(sx, sy);

      if (building.type === BUILDING.CAMPFIRE) {
        // Base
        ctx.fillStyle = '#3a2a1a';
        ctx.fillRect(-16, -16, 32, 32);
        // Stones around
        ctx.fillStyle = '#4a4a4a';
        for (let i = 0; i < 8; i++) {
          const angle = (i / 8) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(Math.cos(angle) * 18, Math.sin(angle) * 18, 6, 0, Math.PI * 2);
          ctx.fill();
        }
        // Fire
        if (building.campfireFuel > 0) {
          const time = Date.now() / 100;
          for (let i = 0; i < 6; i++) {
            const h = 8 + Math.sin(time + i) * 6;
            const w = 4 + Math.sin(time * 1.3 + i) * 2;
            ctx.fillStyle = `hsl(${15 + Math.sin(time + i) * 20}, 100%, ${50 + Math.sin(time * 0.7 + i) * 20}%)`;
            ctx.beginPath();
            ctx.moveTo(-w / 2, 0);
            ctx.lineTo(0, -h);
            ctx.lineTo(w / 2, 0);
            ctx.fill();
          }
          // Glow
          const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 40);
          gradient.addColorStop(0, 'rgba(255,100,0,0.3)');
          gradient.addColorStop(1, 'rgba(255,100,0,0)');
          ctx.fillStyle = gradient;
          ctx.fillRect(-40, -40, 80, 80);
        }
      } else if (building.type === BUILDING.SHELTER) {
        // Base
        ctx.fillStyle = '#5d4037';
        ctx.fillRect(-32, -24, 64, 48);
        // Roof
        ctx.fillStyle = '#3d2a1a';
        ctx.beginPath();
        ctx.moveTo(-40, -24);
        ctx.lineTo(0, -56);
        ctx.lineTo(40, -24);
        ctx.fill();
        // Door
        ctx.fillStyle = '#2a1a1a';
        ctx.fillRect(-12, 0, 24, 24);
      } else if (building.type === BUILDING.WORKBENCH) {
        ctx.fillStyle = '#4d3a2a';
        ctx.fillRect(-24, -16, 48, 32);
        // Top
        ctx.fillStyle = '#5d4a3a';
        ctx.fillRect(-24, -16, 48, 8);
        // Tools hanging
        ctx.fillStyle = '#7a7a7a';
        ctx.fillRect(-20, -8, 4, 16);
        ctx.fillRect(16, -8, 4, 16);
      } else if (building.type === BUILDING.DRYING_RACK) {
        ctx.fillStyle = '#5d4037';
        ctx.fillRect(-16, -16, 32, 32);
        ctx.fillStyle = '#8b6914';
        for (let i = 0; i < 3; i++) {
          ctx.fillRect(-12 + i * 12, -12, 8, 24);
        }
      } else if (building.type === BUILDING.WALL) {
        ctx.fillStyle = lightLevel < 0.3 ? '#3a3a3a' : '#5a5a5a';
        ctx.fillRect(-8, -8, 16, 16);
        // Crenellations
        ctx.fillStyle = lightLevel < 0.3 ? '#2a2a2a' : '#4a4a4a';
        ctx.fillRect(-8, -12, 6, 6);
        ctx.fillRect(2, -12, 6, 6);
      } else if (building.type === BUILDING.DOOR) {
        ctx.fillStyle = '#3d2a1a';
        ctx.fillRect(-8, -16, 16, 32);
        // Hinges
        ctx.fillStyle = '#2a1a1a';
        ctx.fillRect(-10, -12, 4, 4);
        ctx.fillRect(-10, 8, 4, 4);
      }

      // Health bar if damaged
      if (building.health < building.maxHealth) {
        const barW = Math.max(20, building.width * 0.8);
        ctx.fillStyle = '#330000';
        ctx.fillRect(-barW / 2, -building.height / 2 - 10, barW, 4);
        ctx.fillStyle = PALETTE.health;
        ctx.fillRect(-barW / 2, -building.height / 2 - 10, barW * (building.health / building.maxHealth), 4);
      }

      ctx.restore();
    }
  }

  // Draw particles
  function drawParticles(particles, player) {
    for (const p of particles) {
      const sx = p.x - player.x + VIEW_W / 2;
      const sy = p.y - player.y + VIEW_H / 2;
      if (sx < -20 || sx > VIEW_W + 20 || sy < -20 || sy > VIEW_H + 20) continue;
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(sx, sy, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Draw HUD
  function drawHUD(player, world, lightLevel) {
    const barW = 200;
    const barH = 18;
    const barX = 20;
    let barY = 20;
    const gap = 6;

    // Health
    drawText(healthLabel(Math.max(0, Math.floor(player.health))), barX, barY - 22, 16, PALETTE.uiText);
    drawRect(barX, barY, barW, barH, '#330000');
    drawRect(barX, barY, barW * (player.health / player.maxHealth), barH, PALETTE.health);
    drawStrokeRect(barX, barY, barW, barH, PALETTE.uiBorder);
    barY += barH + gap;

    // Hunger
    drawText(hungerLabel(Math.max(0, Math.floor(player.hunger))), barX, barY - 22, 16, PALETTE.uiText);
    drawRect(barX, barY, barW, barH, '#332200');
    drawRect(barX, barY, barW * (player.hunger / player.maxHunger), barH, PALETTE.hunger);
    drawStrokeRect(barX, barY, barW, barH, PALETTE.uiBorder);
    barY += barH + gap;

    // Stamina
    drawText(staminaLabel(Math.max(0, Math.floor(player.stamina))), barX, barY - 22, 16, PALETTE.uiText);
    drawRect(barX, barY, barW, barH, '#002233');
    drawRect(barX, barY, barW * (player.stamina / player.maxStamina), barH, PALETTE.stamina);
    drawStrokeRect(barX, barY, barW, barH, PALETTE.uiBorder);
    barY += barH + gap;

    // Day/Time
    drawText(dayLabel(world.day), VIEW_W - 20, 20, 20, PALETTE.uiText, 'right');
    const timeOfDay = world.getTimeOfDay();
    let timeStr = '';
    if (timeOfDay < DAY_NOON) timeStr = 'Morning';
    else if (timeOfDay < DAY_DUSK) timeStr = 'Afternoon';
    else if (timeOfDay < DAY_MIDNIGHT) timeStr = 'Night';
    else timeStr = 'Late Night';
    drawText(timeLabel(timeStr), VIEW_W - 20, 44, 16, PALETTE.uiMuted, 'right');

    // XP/Level
    drawText(`Lv.${player.level}  XP:${player.xp}`, VIEW_W - 20, 68, 16, PALETTE.uiText, 'right');

    // Hotbar
    const hotbarTotalW = HOTBAR_SLOTS * (HOTBAR_SIZE + HOTBAR_GAP) - HOTBAR_GAP;
    const hotbarStartX = (VIEW_W - hotbarTotalW) / 2;
    for (let i = 0; i < HOTBAR_SLOTS; i++) {
      const x = hotbarStartX + i * (HOTBAR_SIZE + HOTBAR_GAP);
      const y = HOTBAR_Y;
      const selected = i === player.selectedHotbar;

      // Background
      ctx.fillStyle = selected ? 'rgba(255,255,255,0.3)' : PALETTE.hotbarBg;
      ctx.fillRect(x, y, HOTBAR_SIZE, HOTBAR_SIZE);
      drawStrokeRect(x, y, HOTBAR_SIZE, HOTBAR_SIZE, selected ? PALETTE.hotbarSel : PALETTE.uiBorder, selected ? 3 : 2);

      // Number
      drawText(`${i + 1}`, x + 4, y + 2, 14, PALETTE.uiMuted);

      // Item
      const item = player.hotbar[i];
      if (item) {
        const color = RESOURCE_COLORS[item.resource];
        if (item.resource >= TOOL.AXE && item.resource <= TOOL.HAMMER) {
          // Tool icon
          ctx.fillStyle = '#8b6914';
          ctx.fillRect(x + 10, y + 10, HOTBAR_SIZE - 20, 8);
          if (item.resource === TOOL.AXE) {
            ctx.fillStyle = '#7a7a7a';
            ctx.fillRect(x + 10, y + 18, 16, 16);
          } else if (item.resource === TOOL.PICKAXE) {
            ctx.fillStyle = '#7a7a7a';
            ctx.fillRect(x + 14, y + 16, 8, 16);
            ctx.fillRect(x + 10, y + 16, 16, 8);
          } else if (item.resource === TOOL.KNIFE) {
            ctx.fillStyle = '#9a9a9a';
            ctx.fillRect(x + 18, y + 14, 4, 20);
          } else if (item.resource === TOOL.HAMMER) {
            ctx.fillStyle = '#7a7a7a';
            ctx.fillRect(x + 10, y + 18, 20, 12);
          }
        } else {
          // Resource icon
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(x + HOTBAR_SIZE / 2, y + HOTBAR_SIZE / 2 + 4, 16, 0, Math.PI * 2);
          ctx.fill();
        }
        if (item.count > 1) {
          drawText(item.count, x + HOTBAR_SIZE - 6, y + HOTBAR_SIZE - 18, 14, '#fff', 'right');
        }
      }
    }

    // Selected item name
    const selectedItem = player.hotbar[player.selectedHotbar];
    if (selectedItem) {
      let name = selectedItem.resource >= TOOL.AXE && selectedItem.resource <= TOOL.HAMMER
        ? TOOL_NAMES[selectedItem.resource]
        : RESOURCE_NAMES[selectedItem.resource];
      if (selectedItem.cooked) name = 'Cooked ' + name;
      if (selectedItem.dried) name = 'Dried ' + name;
      if (selectedItem.bandage) name = 'Bandage';
      drawText(name, VIEW_W / 2, HOTBAR_Y - 24, 18, PALETTE.uiText, 'center');
    }

    // Campfire indicator
    if (player.nearCampfire) {
      drawText('🔥 Warmth', VIEW_W / 2, HOTBAR_Y - 48, 16, '#ff8800', 'center');
    }
  }

  // Draw crafting menu
  function drawCraftingMenu(player, buildings) {
    const w = 600;
    const h = 500;
    const x = (VIEW_W - w) / 2;
    const y = (VIEW_H - h) / 2;

    drawPanel(x, y, w, h, 'Crafting', [], 'Press C to close');

    // Find available stations
    const stations = [];
    for (const b of buildings) {
      if (b.type === BUILDING.WORKBENCH || b.type === BUILDING.CAMPFIRE || b.type === BUILDING.DRYING_RACK) {
        if (b.containsPoint(player.x, player.y)) {
          stations.push(b.type);
        }
      }
    }

    if (stations.length === 0) {
      drawText('No crafting station nearby', VIEW_W / 2, VIEW_H / 2, 20, PALETTE.uiMuted, 'center');
      drawText('Stand near a Workbench, Campfire, or Drying Rack', VIEW_W / 2, VIEW_H / 2 + 30, 16, PALETTE.uiMuted, 'center');
      return;
    }

    let lineY = y + 100;
    for (const recipeName of RECIPE_NAMES) {
      const recipe = RECIPE[recipeName];
      if (!stations.includes(recipe.station)) continue;

      const canCraft = player.hasItems(recipe.cost);
      drawText(recipeName, x + 40, lineY, 20, canCraft ? PALETTE.uiText : PALETTE.uiMuted);
      let costX = x + 300;
      for (const cost of recipe.cost) {
        const has = player.hasItems([cost]);
        drawText(`${RESOURCE_NAMES[cost.resource]}: ${cost.count}`, costX, lineY, 16, has ? PALETTE.uiText : PALETTE.health, 'right');
        costX += 120;
      }
      lineY += 30;
    }
  }

  // Draw building menu
  function drawBuildingMenu(player) {
    const w = 500;
    const h = 400;
    const x = (VIEW_W - w) / 2;
    const y = (VIEW_H - h) / 2;

    drawPanel(x, y, w, h, 'Build', [], 'Press B to close');

    let lineY = y + 100;
    for (let i = 0; i < Object.keys(BUILDING_NAMES).length; i++) {
      if (i >= Object.keys(BUILDING_NAMES).length) break;
      const cost = BUILDING_COST[i];
      if (!cost) continue;
      const canBuild = player.hasItems(cost);
      drawText(BUILDING_NAMES[i], x + 40, lineY, 20, canBuild ? PALETTE.uiText : PALETTE.uiMuted);
      let costX = x + 300;
      for (const req of cost) {
        const has = player.hasItems([req]);
        drawText(`${RESOURCE_NAMES[req.resource]}: ${req.count}`, costX, lineY, 16, has ? PALETTE.uiText : PALETTE.health, 'right');
        costX += 120;
      }
      lineY += 35;
    }
  }

  // Draw inventory
  function drawInventory(player) {
    const w = 700;
    const h = 500;
    const x = (VIEW_W - w) / 2;
    const y = (VIEW_H - h) / 2;

    drawPanel(x, y, w, h, 'Inventory', [], 'Press I to close');

    const slotSize = 48;
    const slotGap = 4;
    const cols = 8;
    const startX = x + 40;
    const startY = y + 100;

    // Hotbar
    drawText('Hotbar', startX, startY - 24, 18, PALETTE.uiText);
    for (let i = 0; i < HOTBAR_SLOTS; i++) {
      const sx = startX + i * (slotSize + slotGap);
      const sy = startY;
      drawSlot(sx, sy, player.hotbar[i], i === player.selectedHotbar);
    }

    // Main inventory
    drawText('Inventory', startX, startY + slotSize + 30, 18, PALETTE.uiText);
    for (let i = 0; i < INVENTORY_SLOTS; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const sx = startX + col * (slotSize + slotGap);
      const sy = startY + slotSize + 60 + row * (slotSize + slotGap);
      drawSlot(sx, sy, player.inventory[i], false);
    }
  }

  function drawSlot(x, y, item, selected) {
    ctx.fillStyle = selected ? 'rgba(255,255,255,0.3)' : PALETTE.hotbarBg;
    ctx.fillRect(x, y, 48, 48);
    drawStrokeRect(x, y, 48, 48, selected ? PALETTE.hotbarSel : PALETTE.uiBorder, selected ? 2 : 1);

    if (item) {
      const color = RESOURCE_COLORS[item.resource];
      if (item.resource >= TOOL.AXE && item.resource <= TOOL.HAMMER) {
        ctx.fillStyle = '#8b6914';
        ctx.fillRect(x + 8, y + 10, 32, 6);
        if (item.resource === TOOL.AXE) {
          ctx.fillStyle = '#7a7a7a';
          ctx.fillRect(x + 8, y + 16, 16, 16);
        } else if (item.resource === TOOL.PICKAXE) {
          ctx.fillStyle = '#7a7a7a';
          ctx.fillRect(x + 12, y + 14, 8, 16);
          ctx.fillRect(x + 8, y + 14, 16, 8);
        } else if (item.resource === TOOL.KNIFE) {
          ctx.fillStyle = '#9a9a9a';
          ctx.fillRect(x + 16, y + 12, 4, 20);
        } else if (item.resource === TOOL.HAMMER) {
          ctx.fillStyle = '#7a7a7a';
          ctx.fillRect(x + 8, y + 18, 24, 12);
        }
      } else {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x + 24, y + 30, 14, 0, Math.PI * 2);
        ctx.fill();
      }
      if (item.count > 1) {
        drawText(item.count, x + 42, y + 30, 12, '#fff', 'right');
      }
    }
  }

  // Main draw function
  function draw(state, screen) {
    const { world, player, threats, droppedItems, buildings, particles } = state;

    // Clear
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.skyNight;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Apply view transform
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);

    const lightLevel = world.getLightLevel();

    // Draw world
    drawWorld(world, player, lightLevel);
    drawBuildings(buildings, player, lightLevel);
    drawThreats(threats, player, lightLevel);
    drawDroppedItems(droppedItems, player, lightLevel);
    drawPlayer(player, lightLevel);
    drawParticles(particles, player);

    // Reset transform for UI
    ctx.setTransform(1, 0, 0, 1, view.x, view.y);
    ctx.scale(view.scale, view.scale);

    // Draw HUD
    drawHUD(player, world, lightLevel);

    // Draw screens
    if (screen === SCREEN_TITLE) {
      drawPanel((VIEW_W - 500) / 2, (VIEW_H - 350) / 2, 500, 350,
        'Emberwild',
        [
          'A survival game: gather, craft, build, endure.',
          'Day and night cycle. Wolves hunt at night.',
          'Health, Hunger, Stamina - manage all three.',
          '',
          'WASD/Arrows: Move  |  Shift: Sprint',
          'Space/E/Click: Interact  |  C: Craft  |  B: Build',
          'I: Inventory  |  1-8: Hotbar slots',
        ],
        'Press Space or Click to begin'
      );
    } else if (screen === SCREEN_PAUSED) {
      drawPanel((VIEW_W - 400) / 2, (VIEW_H - 200) / 2, 400, 200,
        'Paused',
        ['The world waits for you.'],
        'Press Escape or P to resume'
      );
    } else if (screen === SCREEN_OVER) {
      drawPanel((VIEW_W - 500) / 2, (VIEW_H - 350) / 2, 500, 350,
        'You Perished',
        [
          `Survived ${world.day} day${world.day > 1 ? 's' : ''}`,
          `Level ${player.level}  |  XP: ${player.xp}`,
          '',
          'The wild claims another...',
        ],
        'Press Space or Click to try again'
      );
    } else if (screen === SCREEN_CRAFTING) {
      drawCraftingMenu(player, buildings);
    } else if (screen === SCREEN_BUILDING) {
      drawBuildingMenu(player);
    } else if (screen === SCREEN_INVENTORY) {
      drawInventory(player);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}