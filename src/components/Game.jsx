import React, { useRef, useEffect, useState } from 'react';
import { LEVELS, LEVEL_COLS, parseLevel, COLOR_POINTS, COLOR_HEX } from '../game/levels.js';
import { sfx } from '../game/sound.js';
import { themeForLevel, timeOfDay } from '../game/themes.js';
import { initBackground, drawBackground as drawThemeBg } from '../game/backgrounds.js';

// ===== Playfield =====
const WIDTH = 640;
const HEIGHT = 720;
const WALL = 14;

// ===== Paddle =====
const PADDLE_H = 20;
const PADDLE_W_BASE = 110;
const PADDLE_W_LARGE = 170;
const PADDLE_W_HUGE = 220;
const PADDLE_Y = HEIGHT - 52;
const START_SPEED_MULTIPLIER = 2;

// ===== Ball =====
const BALL_R = 6;
const BALL_SPEED_BASE = 4.8;
const BALL_SPEED_SLOW = 3.2;
const BALL_SPEED_MAX = 8;

// ===== Bricks =====
const BRICK_AREA_TOP = 70;
const BRICK_PAD = 2;
const BRICK_H = 22;
const BRICK_W = Math.floor((WIDTH - WALL * 2 - BRICK_PAD * (LEVEL_COLS - 1)) / LEVEL_COLS);
const BRICK_OFFSET_LEFT =
  WALL +
  Math.floor(
    (WIDTH - WALL * 2 - (BRICK_W * LEVEL_COLS + BRICK_PAD * (LEVEL_COLS - 1))) / 2
  );

// ===== Power-ups =====
const POWERUP_SIZE = 24;
const POWERUP_SPEED = 2.4;
// Wave progression
const WAVE_BASE_TIME = 34; // seconds
const WAVE_MIN_TIME = 18; // seconds
const WAVE_TIME_DECAY = 0.6; // seconds per wave step
const EXTRA_WAVE_FILL = 0.02;
// Paddle power-ups: E S D C L P
const BASE_POWERUP_TYPES = ['E', 'S', 'D', 'C', 'L', 'P'];

// Ball-focused power-ups: F I R O N H A V
const BALL_POWERUP_TYPES = ['F', 'I', 'R', 'O', 'N', 'H', 'A', 'V'];
const POWERUP_TYPES = [...BASE_POWERUP_TYPES, ...BALL_POWERUP_TYPES];
const POWERUP_WEIGHTS = {
  E: 3, S: 3, D: 2, C: 2, L: 2, P: 1,
  F: 1, I: 1, R: 1, O: 1, N: 1, H: 1, A: 1, V: 1,
};

const POWERUP_COLORS = {
  E: '#7f848c', S: '#a3a8b0', D: '#7d6b59',
  C: '#8c7f8c', L: '#a08b68', P: '#8c6f4d',
  F: '#e37244', I: '#7cc6e9', R: '#a3a7ab', O: '#d7d4cc',
  N: '#8a8475', H: '#5f546f', A: '#b5f4ff', V: '#82b7d6',
};
const POWERUP_LABEL = {
  E: 'E', S: 'S', D: 'D', C: 'C', L: 'L', P: '1UP',
  F: 'F', I: 'I', R: 'R', O: 'O', N: 'N', H: 'H', A: 'A', V: 'V',
};
const POWERUP_NAME = {
  E: 'ENLARGE', S: 'SLOW', D: 'DISRUPT', C: 'CATCH',
  L: 'LASER', P: 'EXTRA LIFE',
  F: 'FIRE BALL', I: 'ICE BALL', R: 'IRON BALL', O: 'COTTON BALL',
  N: 'STONE BALL', H: 'SHADOW BALL', A: 'ARC BALL', V: 'STORM BALL',
};
const POWERUP_DROP_CHANCE = 0.18;

// ===== Laser =====
const LASER_SPEED = 10;
const LASER_W = 3;
const LASER_H = 14;
const LASER_COOLDOWN = 12; // frames between shots

// ===== Bomb =====
const BOMB_RADIUS = 60;

function pickWeighted(types, weights) {
  const total = types.reduce((sum, type) => sum + (weights[type] || 1), 0);
  let r = Math.random() * total;
  for (const t of types) {
    r -= weights[t] || 1;
    if (r <= 0) return t;
  }
  return types[0];
}

function hexToRgbArray(hex) {
  const h = hex.replace('#', '');
  const s = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(s, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function averageRgb(colors) {
  if (!colors.length) return [190, 210, 235];
  const sum = colors.reduce((acc, [r, g, b]) => [acc[0] + r, acc[1] + g, acc[2] + b], [0, 0, 0]);
  return sum.map((value) => Math.round(value / colors.length));
}

function rgbArrayToRgba(rgb, a) {
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`;
}

function getWaveFrames(waveIndex) {
  const seconds = Math.max(WAVE_MIN_TIME, WAVE_BASE_TIME - Math.min(14, waveIndex * WAVE_TIME_DECAY));
  return Math.round(seconds * 60);
}

function getWavePattern(levelIndex) {
  if (levelIndex < LEVELS.length) return parseLevel(levelIndex);
  const rows = 6 + Math.min(4, Math.floor(levelIndex / 3));
  const pattern = levelIndex % 3;
  const palette = ['R', 'O', 'Y', 'G', 'C', 'B', 'P'];
  const map = [];
  for (let r = 0; r < rows; r++) {
    let row = '';
    for (let c = 0; c < LEVEL_COLS; c++) {
      if (pattern === 0) {
        row += c === (r + Math.floor(levelIndex / 2)) % LEVEL_COLS ? '*' : ((r + c + levelIndex) % 5 === 0 ? 'S' : palette[(r + c + levelIndex) % palette.length]);
      } else if (pattern === 1) {
        const edge = c < 2 || c >= LEVEL_COLS - 2;
        const middle = r === 1 || r === rows - 2;
        row += edge ? '#' : middle ? palette[(c + r + levelIndex) % palette.length] : ((c + r + levelIndex) % 4 ? '.' : 'S');
      } else {
        const center = Math.abs(c - LEVEL_COLS / 2) + Math.abs(r - rows / 2);
        row += center < 5 ? palette[(r + c + levelIndex) % palette.length] : (center < 8 ? 'S' : '.');
      }
    }
    map.push(row);
  }
  return { rows, cols: LEVEL_COLS, map };
}

function buildBricks(levelIndex) {
  const { rows, map } = getWavePattern(levelIndex);
  const level = levelIndex + 1;
  const silverHits = 2 + Math.floor(levelIndex / 4);
  const silverPts = 50 * level;
  const fillChance = Math.min(0.24, levelIndex * 0.02 + EXTRA_WAVE_FILL);
  const bricks = [];
  const options = ['R', 'O', 'Y', 'G', 'C', 'B', 'P'];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < LEVEL_COLS; c++) {
      let ch = map[r][c];
      const isEmpty = ch === '.';
      if (isEmpty && Math.random() < fillChance) {
        const option = options[(r + c + levelIndex) % options.length];
        ch = Math.random() < 0.1 + Math.min(0.15, levelIndex * 0.01) ? '*' : option;
      }
      if (ch === '.') continue;
      const x = BRICK_OFFSET_LEFT + c * (BRICK_W + BRICK_PAD);
      const y = BRICK_AREA_TOP + r * (BRICK_H + BRICK_PAD);
      const startSide = Math.floor(Math.random() * 4);
      const offset = 120 + Math.random() * 80;
      const entry = {
        sx: startSide === 0 ? -offset : startSide === 1 ? WIDTH + offset : x + (Math.random() - 0.5) * 220,
        sy: startSide === 2 ? -offset : startSide === 3 ? HEIGHT + offset : y + (Math.random() - 0.5) * 120,
        tx: x,
        ty: y,
        delay: Math.floor(Math.random() * 28 + (r + c) * 0.5),
        duration: 60 + Math.random() * 24,
        phase: Math.random() * Math.PI * 2,
      };
      const base = { x, y, ch, color: COLOR_HEX[ch] || '#fff', entry };
      if (ch === '#') bricks.push({ ...base, hp: Infinity, points: 0, indestructible: true });
      else if (ch === 'S') bricks.push({ ...base, hp: silverHits, maxHp: silverHits, points: silverPts, silver: true });
      else if (ch === '*') bricks.push({ ...base, hp: 1, points: 200, bomb: true });
      else bricks.push({ ...base, hp: 1, points: COLOR_POINTS[ch] || 50 });
    }
  }
  return bricks;
}

function countDestructible(bricks) {
  return bricks.filter((b) => !b.indestructible && b.hp > 0).length;
}

function createBall(paddleX, paddleW) {
  return {
    x: paddleX + paddleW / 2,
    y: PADDLE_Y - BALL_R - 1,
    vx: 0,
    vy: 0,
    stuck: true,
    stuckOffset: paddleW / 2,
    trail: [],
    effects: {},
    radiusScale: 1,
  };
}

function ballEffectTotal(ball) {
  return Object.values(ball.effects).reduce((sum, level) => sum + level, 0);
}

function chooseSpecialBall(S) {
  return S.balls.reduce((best, ball) => {
    const score = ballEffectTotal(ball);
    return score < best.score ? { ball, score } : best;
  }, { ball: S.balls[0], score: Infinity }).ball;
}

function makeStars(count) {
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: Math.random() * WIDTH,
      y: Math.random() * HEIGHT,
      z: 0.3 + Math.random() * 0.9,
    });
  }
  return stars;
}

// Hex -> "r,g,b"
function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const s = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(s, 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}
function withAlpha(hex, a) {
  return `rgba(${hexToRgb(hex)},${a})`;
}

function createGameState(levelIndex = 0, resetToken = 0) {
  const theme = themeForLevel(levelIndex);
  const bricks = buildBricks(levelIndex);
  const totalDestructible = countDestructible(bricks);
  const paddleX = (WIDTH - PADDLE_W_BASE) / 2;
  const state = {
    theme,
    bgState: initBackground(theme, WIDTH, HEIGHT),
    tod: timeOfDay(),
    mood: 0,
    moodDecay: 0,
    levelStartTime: performance.now(),
    waveTime: getWaveFrames(levelIndex),
    waveIndex: levelIndex,
    levelIndex,
    score: 0,
    lives: 3,
    paddleX,
    paddleW: PADDLE_W_BASE,
    catchActive: false,
    slowActive: false,
    laserActive: false,
    laserCooldown: 0,
    perkLevels: { E: 0, S: 0, D: 0, C: 0, L: 0, P: 0 },
    startSpeedBoost: true,
    balls: [],
    bricks,
    totalDestructible,
    remaining: totalDestructible,
    powerups: [],
    lasers: [],
    keys: { left: false, right: false, fire: false },
    mouseX: null,
    running: true,
    transitioning: false,
    gameOver: false,
    won: false,
    raf: 0,
    lastActive: '',
    stars: makeStars(120),
    particles: [],
    shockwaves: [],
    popups: [],
    shatters: [],
    shake: 0,
    time: 0,
    combo: 0,
    comboTimer: 0,
    chromatic: 0,
    hyperspace: 0,
    slowmo: 1,
    intro: { active: true, timer: 180 },
    event: null,
    platforms: [],
    resetToken,
    powerPulse: 0,
  };
  state.balls = [createBall(paddleX, state.paddleW)];
  return state;
}

export default function Game() {
  const canvasRef = useRef(null);
  const stateRef = useRef(null);
  const resetEpochRef = useRef(1);
  const transitionTimerRef = useRef(null);
  const [hud, setHud] = useState({
    score: 0,
    lives: 3,
    level: 1,
    status: 'PRESS SPACE OR CLICK TO LAUNCH',
    active: '',
    perkRank: 'None',
    combo: 0,
    progress: 1,
    startTotal: 1,
  });

  const syncHud = (S, extra = {}) => {
    const perkRank = Object.entries(S.perkLevels)
      .filter(([, level]) => level > 0)
      .map(([type, level]) => `${type}${level}`)
      .join(' ') || 'None';

    setHud((h) => ({
      ...h,
      score: S.score,
      lives: S.lives,
      level: S.waveIndex + 1,
      active: S.lastActive,
      perkRank,
      combo: S.combo,
      progress: S.waveLength > 0 ? S.waveTime / S.waveLength : 0,
      startTotal: S.totalDestructible,
      ...extra,
    }));
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');

    const S = createGameState(0, resetEpochRef.current);
    stateRef.current = S;

    const pushHud = (extra = {}) => syncHud(S, extra);
    const clearTransitionTimer = () => {
      if (transitionTimerRef.current) {
        clearTimeout(transitionTimerRef.current);
        transitionTimerRef.current = null;
      }
    };

    // ===== HELPERS =====

    const spawnParticles = (x, y, color, count, spread) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = Math.random() * spread + 0.5;
        S.particles.push({
          x, y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s - 0.5,
          life: 30 + Math.random() * 20,
          maxLife: 50,
          color,
          size: 1 + Math.random() * 2.5,
        });
      }
    };

    const spawnShatter = (b) => {
      // Break brick into 6 fragments
      const w = BRICK_W / 3, h = BRICK_H / 2;
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 3; c++) {
          S.shatters.push({
            x: b.x + c * w,
            y: b.y + r * h,
            w, h,
            vx: (c - 1) * 1.5 + (Math.random() - 0.5),
            vy: -1 - Math.random() * 2,
            rot: 0,
            vr: (Math.random() - 0.5) * 0.3,
            life: 60,
            color: b.color,
          });
        }
      }
    };

    const addShockwave = (x, y, color, maxR = 80) => {
      S.shockwaves.push({ x, y, r: 0, maxR, life: 30, maxLife: 30, color });
    };

    const addPopup = (x, y, text, color = '#ffe066') => {
      S.popups.push({ x, y, text, color, life: 50, maxLife: 50, vy: -1.2 });
    };

    const getPowerupDropChance = () => {
      const totalPerks = Object.values(S.perkLevels).reduce((sum, level) => sum + level, 0);
      return POWERUP_DROP_CHANCE * Math.max(0.4, 1 - totalPerks * 0.07);
    };

    const dropPowerup = (x, y) => {
      if (Math.random() < getPowerupDropChance()) {
        S.powerups.push({
          x: x - POWERUP_SIZE / 2,
          y: y - POWERUP_SIZE / 2,
          type: pickWeighted(POWERUP_TYPES, POWERUP_WEIGHTS),
        });
      }
    };

    // Destroy a brick and cascade if bomb
    const destroyBrick = (b, source = 'ball', chainDepth = 0) => {
      if (b.hp <= 0) return;
      if (b.indestructible) return;
      b.hp = 0;
      S.remaining -= 1;

      const basePts = b.points;
      const multiplier = 1 + Math.min(S.combo, 20) * 0.2;
      const pts = Math.floor(basePts * multiplier);
      S.score += pts;

      spawnParticles(b.x + BRICK_W / 2, b.y + BRICK_H / 2, b.color, 16, 3);
      spawnShatter(b);
      addPopup(b.x + BRICK_W / 2, b.y, `+${pts}`, b.color);

      if (b.bomb) {
        sfx.bomb();
        addShockwave(b.x + BRICK_W / 2, b.y + BRICK_H / 2, '#ff8a3d', BOMB_RADIUS + 30);
        S.shake = Math.min(14, S.shake + 8);
        S.mood = Math.min(1, S.mood + 0.35);
        // Chain: destroy any brick within BOMB_RADIUS
        if (chainDepth < 6) {
          const chainToken = S.resetToken;
          for (const other of S.bricks) {
            if (other.hp <= 0 || other === b) continue;
            const cx = other.x + BRICK_W / 2;
            const cy = other.y + BRICK_H / 2;
            const dx = cx - (b.x + BRICK_W / 2);
            const dy = cy - (b.y + BRICK_H / 2);
            if (dx * dx + dy * dy < BOMB_RADIUS * BOMB_RADIUS) {
              if (other.indestructible) continue;
              setTimeout(() => {
                if (S.resetToken !== chainToken) return;
                destroyBrick(other, 'chain', chainDepth + 1);
              }, 40 * (chainDepth + 1));
            }
          }
        }
      } else {
        sfx.brick();
        S.shake = Math.min(6, S.shake + 2);
        S.mood = Math.min(1, S.mood + 0.06);
      }

      dropPowerup(b.x + BRICK_W / 2, b.y + BRICK_H / 2);

      // Combo bump on ball-hit only (not chain)
      if (source === 'ball' || source === 'laser') {
        S.combo += 1;
        S.comboTimer = 120;
        if (S.combo >= 3) sfx.combo(S.combo);
        if (S.combo === 5 || S.combo === 10 || S.combo === 15) {
          addPopup(b.x + BRICK_W / 2, b.y - 14, `${S.combo}x COMBO!`, '#ffe066');
        }
      }
      pushHud();
    };

    const damageBrick = (b, source = 'ball') => {
      if (b.indestructible) {
        sfx.gold();
        spawnParticles(b.x + BRICK_W / 2, b.y + BRICK_H / 2, b.color, 4, 1.5);
        return;
      }
      if (b.hp <= 1) {
        destroyBrick(b, source);
      } else {
        b.hp -= 1;
        sfx.silver();
        spawnParticles(b.x + BRICK_W / 2, b.y + BRICK_H / 2, b.color, 6, 2);
      }
    };

    // ===== LEVEL FLOW =====

    const getSlowSpeed = () => {
      const slowLevel = Math.max(1, S.perkLevels.S);
      const reduction = Math.min(0.35, (slowLevel - 1) * 0.12);
      return BALL_SPEED_SLOW * (1 - reduction);
    };

    const launchStuck = () => {
      let launched = false;
      for (const b of S.balls) {
        if (b.stuck) {
          const dir = Math.random() < 0.5 ? -1 : 1;
          const baseSpeed = S.slowActive ? getSlowSpeed() : BALL_SPEED_BASE;
          const speed = baseSpeed * (S.startSpeedBoost ? START_SPEED_MULTIPLIER : 1);
          const angle = Math.PI / 4 + Math.random() * (Math.PI / 6);
          b.vx = Math.cos(angle) * speed * dir;
          b.vy = -Math.sin(angle) * speed;
          b.stuck = false;
          launched = true;
          S.startSpeedBoost = false;
        }
      }
      if (launched) sfx.launch();
    };

    const resetBall = () => {
      S.balls = [createBall(S.paddleX, S.paddleW)];
      S.catchActive = S.perkLevels.C > 0;
      S.slowActive = S.perkLevels.S > 0;
      S.laserActive = S.perkLevels.L > 0;
      S.paddleW = S.perkLevels.E >= 2 ? PADDLE_W_HUGE : S.perkLevels.E === 1 ? PADDLE_W_LARGE : PADDLE_W_BASE;
      S.laserCooldown = 0;
      S.powerups = [];
      S.lasers = [];
      S.lastActive = '';
      S.combo = 0;
      S.startSpeedBoost = true;
      pushHud({ status: 'PRESS SPACE OR CLICK TO LAUNCH' });
    };

    const startWaveIntro = () => {
      S.tod = timeOfDay();
      S.intro = {
        active: true,
        timer: 180,
        title: `WAVE ${S.waveIndex + 1}`,
        subtitle: S.waveIndex === 0 ? S.tod.greeting : S.theme.name,
      };
      pushHud({ status: S.waveIndex === 0 ? S.tod.greeting : `Wave ${S.waveIndex + 1} begins` });
    };

    const advanceWave = () => {
      S.transitioning = true;
      S.hyperspace = 60;
      sfx.levelUp();

      const elapsedSeconds = Math.max(0, (performance.now() - S.levelStartTime) / 1000);
      const timeBonus = Math.max(0, Math.round(250 + Math.max(0, 22 - elapsedSeconds) * 20));
      if (timeBonus > 0) {
        S.score += timeBonus;
        addPopup(WIDTH / 2, HEIGHT / 2 - 24, `WAVE BONUS +${timeBonus}`, '#7effb7');
      }

      pushHud({ status: `WAVE ${S.waveIndex + 1} CLEARED` });
      const transitionToken = S.resetToken;
      clearTransitionTimer();
      transitionTimerRef.current = setTimeout(() => {
        if (S.resetToken !== transitionToken) return;
        transitionTimerRef.current = null;
        S.waveIndex += 1;
        S.levelIndex = S.waveIndex;
        S.bricks = buildBricks(S.waveIndex);
        S.totalDestructible = countDestructible(S.bricks);
        S.remaining = S.totalDestructible;
        S.paddleW = S.perkLevels.E >= 2 ? PADDLE_W_HUGE : S.perkLevels.E === 1 ? PADDLE_W_LARGE : PADDLE_W_BASE;
        S.paddleX = (WIDTH - S.paddleW) / 2;
        S.balls = [createBall(S.paddleX, S.paddleW)];
        S.powerups = [];
        S.lasers = [];
        S.catchActive = S.perkLevels.C > 0;
        S.slowActive = S.perkLevels.S > 0;
        S.laserActive = S.perkLevels.L > 0;
        S.laserCooldown = 0;
        S.startSpeedBoost = true;
        S.transitioning = false;
        S.lastActive = '';
        S.combo = 0;
        S.theme = themeForLevel(S.waveIndex);
        S.bgState = initBackground(S.theme, WIDTH, HEIGHT);
        S.mood = 0;
        S.levelStartTime = performance.now();
        S.waveTime = getWaveFrames(S.waveIndex);
        startWaveIntro();
      }, 1100);
    };

    const applyBallPowerup = (type) => {
      const ball = chooseSpecialBall(S);
      ball.effects[type] = (ball.effects[type] || 0) + 1;
      ball.radiusScale = 1 + Math.min(1.4, ballEffectTotal(ball) * 0.12);
      S.lastActive = `${POWERUP_NAME[type]} +${ball.effects[type]}`;
      addPopup(ball.x, ball.y - 20, S.lastActive, POWERUP_COLORS[type]);
      pushHud();
    };

    const applyPowerup = (type) => {
      sfx.power();
      if (BALL_POWERUP_TYPES.includes(type)) {
        applyBallPowerup(type);
        return;
      }
      const currentLevel = S.perkLevels[type] + 1;
      S.perkLevels[type] = currentLevel;
      const upgradeLabel = currentLevel > 1 ? ` +${currentLevel}` : '';
      S.lastActive = POWERUP_NAME[type] + upgradeLabel;
      S.powerPulse = 32;
      addPopup(S.paddleX + S.paddleW / 2, PADDLE_Y - 20, S.lastActive, POWERUP_COLORS[type]);
      switch (type) {
        case 'E':
          S.paddleW = currentLevel >= 2 ? PADDLE_W_HUGE : PADDLE_W_LARGE;
          S.paddleX = Math.max(WALL, Math.min(WIDTH - WALL - S.paddleW, S.paddleX));
          break;
        case 'S': {
          S.slowActive = true;
          const slowSpeed = getSlowSpeed();
          for (const b of S.balls) {
            if (b.stuck) continue;
            const spd = Math.hypot(b.vx, b.vy);
            if (spd > 0) {
              const m = slowSpeed / spd;
              b.vx *= m; b.vy *= m;
            }
          }
          break;
        }
        case 'C':
          S.catchActive = true;
          break;
        case 'L':
          S.laserActive = true;
          break;
        case 'D': {
          const newBalls = [];
          const extra = Math.min(3, currentLevel);
          for (const b of S.balls) {
            if (b.stuck) continue;
            const spd = Math.hypot(b.vx, b.vy) || BALL_SPEED_BASE;
            for (let i = 0; i < extra; i++) {
              const offset = -0.6 + (i * 1.2) / Math.max(1, extra - 1);
              const a = Math.atan2(b.vy, b.vx) + offset;
              newBalls.push({
                x: b.x, y: b.y,
                vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
                stuck: false, stuckOffset: 0, trail: [],
                effects: { ...b.effects },
                radiusScale: b.radiusScale,
              });
            }
          }
          S.balls.push(...newBalls);
          break;
        }
        case 'P':
          S.lives += 1;
          sfx.life();
          break;
        default:
          break;
      }
      pushHud();
    };

    const loseLife = () => {
      S.lives -= 1;
      sfx.death();
      S.chromatic = 40;
      S.shake = 12;
      if (S.lives <= 0) {
        S.gameOver = true;
        S.running = false;
        pushHud({ status: 'GAME OVER — CLICK RESTART' });
        return;
      }
      resetBall();
    };

    // ===== INPUT =====
    const onKeyDown = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') S.keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') S.keys.right = true;
      if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        if (S.gameOver || S.won) {
          restart();
          return;
        }
        if (S.intro.active) return;
        // Space both launches and fires laser
        S.keys.fire = true;
        launchStuck();
      }
    };
    const onKeyUp = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') S.keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') S.keys.right = false;
      if (e.key === ' ' || e.code === 'Space') S.keys.fire = false;
    };
    const onMouseMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      S.mouseX = (e.clientX - rect.left) * (canvas.width / rect.width);
    };
    const onMouseDown = () => {
      if (S.gameOver || S.won) {
        restart();
        return;
      }
      if (S.intro.active) return;
      launchStuck();
      S.keys.fire = true;
    };
    const onMouseUp = () => { S.keys.fire = false; };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mousedown', onMouseDown);
    canvas.addEventListener('mouseup', onMouseUp);

    // ===== DRAW HELPERS =====

    const roundRect = (x, y, w, h, r) => {
      const rr = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.lineTo(x + w - rr, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
      ctx.lineTo(x + w, y + h - rr);
      ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
      ctx.lineTo(x + rr, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
      ctx.lineTo(x, y + rr);
      ctx.quadraticCurveTo(x, y, x + rr, y);
      ctx.closePath();
    };

    const drawBackground = () => {
      // Hyperspace overrides theme (level-clear moment)
      if (S.hyperspace > 0) {
        ctx.fillStyle = '#000018';
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
        for (const st of S.bgState.stars) {
          st.y += st.z * 12;
          if (st.y > HEIGHT) { st.y = 0; st.x = Math.random() * WIDTH; }
          ctx.strokeStyle = `rgba(200,220,255,${0.4 + st.z * 0.6})`;
          ctx.lineWidth = st.z * 2;
          ctx.beginPath();
          ctx.moveTo(st.x, st.y);
          ctx.lineTo(st.x, st.y - st.z * 40);
          ctx.stroke();
        }
        S.hyperspace -= 1;
        return;
      }
      S.bgState.event = S.event;
      drawThemeBg(ctx, WIDTH, HEIGHT, S.theme, S.bgState, S.mood, S.tod);
    };

    const createEventPlatforms = () => {
      const platforms = [];
      const rows = 3 + Math.floor(Math.random() * 2);
      for (let row = 0; row < rows; row++) {
        const y = BRICK_AREA_TOP + 100 + row * 90 + Math.random() * 24;
        let x = WALL + 40;
        while (x < WIDTH - WALL - 80) {
          const width = 90 + Math.random() * 90;
          platforms.push({ x, y, w: width, h: 16, sway: Math.random() * Math.PI * 2 });
          x += width + 30 + Math.random() * 50;
        }
      }
      return platforms;
    };

    const maybeSpawnEvent = () => {
      if (S.event) return;
      const threshold = 0.0009;
      if (Math.random() < threshold) {
        const variants = ['storm', 'platform'];
        const type = variants[Math.floor(Math.random() * variants.length)];
        const duration = type === 'storm' ? 420 + Math.random() * 160 : 320 + Math.random() * 120;
        S.event = {
          type,
          timer: duration,
          duration,
          started: performance.now(),
        };
        if (type === 'storm') {
          S.theme.hasStormClouds = true;
          S.theme.hasRain = true;
          S.theme.ambient = { type: 'rain', color: '#a4c8ff', rate: 1.4 };
          S.bgState.wind = 1.4;
          addPopup(WIDTH / 2, HEIGHT / 2 - 20, 'STORM EVENT!', '#a4c8ff');
          pushHud({ status: 'STORM MODE ACTIVE' });
          sfx.countdown();
        } else {
          S.platforms = createEventPlatforms();
          addPopup(WIDTH / 2, HEIGHT / 2 - 20, 'PLATFORM MODE!', '#ffe066');
          pushHud({ status: 'PLATFORM MODE ACTIVE' });
          sfx.power();
        }
      }
    };

    const updateEventState = () => {
      if (!S.event) return;
      S.event.timer -= 1;
      if (S.event.timer <= 0) {
        if (S.event.type === 'storm') {
          S.theme = themeForLevel(S.levelIndex);
          S.bgState = initBackground(S.theme, WIDTH, HEIGHT);
        }
        S.event = null;
        S.platforms = [];
        addPopup(WIDTH / 2, HEIGHT / 2 - 20, 'EVENT END', '#88ff88');
        pushHud({ status: `LEVEL ${S.levelIndex + 1}` });
      } else if (S.event.timer % 60 === 0) {
        pushHud({ status: `${S.event.type.toUpperCase()} MODE — ${Math.ceil(S.event.timer / 60)}s` });
      }
    };

    const drawWalls = () => {
      const glow = 8 + Math.sin(S.time * 0.05) * 2 + S.mood * 10;
      const accent = S.theme.palette.accent2 || '#4fc3ff';
      ctx.save();
      ctx.shadowBlur = glow;
      ctx.shadowColor = accent;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2 + S.mood * 1.2;
      ctx.strokeRect(WALL / 2, WALL / 2, WIDTH - WALL, HEIGHT - WALL);
      ctx.restore();
      ctx.fillStyle = withAlpha(accent, 0.08);
      ctx.fillRect(0, 0, WIDTH, WALL);
      ctx.fillRect(0, 0, WALL, HEIGHT);
      ctx.fillRect(WIDTH - WALL, 0, WALL, HEIGHT);
    };

    const drawBrick = (b) => {
      const x = b.x, y = b.y, w = BRICK_W, h = BRICK_H;
      let drawX = x;
      let drawY = y;
      if (S.intro.active && b.entry) {
        const revealTime = Math.max(0, 120 - S.intro.timer);
        const travel = Math.max(0, revealTime - b.entry.delay);
        const progress = Math.min(1, travel / b.entry.duration);
        const ease = progress === 1 ? 1 : 1 - Math.pow(1 - progress, 3);
        drawX = b.entry.sx + (x - b.entry.sx) * ease + Math.cos(b.entry.phase + progress * Math.PI * 2) * (1 - progress) * 18;
        drawY = b.entry.sy + (y - b.entry.sy) * ease + Math.sin(b.entry.phase * 1.25 + progress * Math.PI * 2) * (1 - progress) * 16;
      }
      const base = b.color;
      if (S.intro.active && b.entry) {
        const trailX = b.entry.sx + (drawX - b.entry.sx) * 0.45;
        const trailY = b.entry.sy + (drawY - b.entry.sy) * 0.45;
        ctx.save();
        ctx.strokeStyle = withAlpha('#8cf8ff', 0.24);
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(trailX + w / 2, trailY + h / 2);
        ctx.lineTo(drawX + w / 2, drawY + h / 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.save();
      ctx.shadowBlur = b.bomb ? 16 : 8;
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.fillStyle = base;
      roundRect(drawX, drawY, w, h, 6);
      ctx.fill();
      ctx.restore();

      const grad = ctx.createLinearGradient(drawX, drawY, drawX, drawY + h);
      grad.addColorStop(0, 'rgba(255,255,255,0.28)');
      grad.addColorStop(0.18, withAlpha(base, 0.92));
      grad.addColorStop(0.6, withAlpha(base, 0.78));
      grad.addColorStop(1, 'rgba(0,0,0,0.44)');
      ctx.fillStyle = grad;
      roundRect(drawX, drawY, w, h, 6);
      ctx.fill();

      const bevel = ctx.createLinearGradient(drawX, drawY, drawX + w, drawY);
      bevel.addColorStop(0, 'rgba(255,255,255,0.18)');
      bevel.addColorStop(0.3, 'rgba(255,255,255,0)');
      bevel.addColorStop(0.7, 'rgba(0,0,0,0)');
      bevel.addColorStop(1, 'rgba(0,0,0,0.16)');
      ctx.strokeStyle = bevel;
      ctx.lineWidth = 1.2;
      roundRect(drawX + 0.5, drawY + 0.5, w - 1, h - 1, 6);
      ctx.stroke();

      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      roundRect(drawX + 3, drawY + 3, w - 6, h - 6, 4);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = 'rgba(255,255,255,0.24)';
      roundRect(drawX + 3, drawY + 3, w - 6, h * 0.28, 4);
      ctx.fill();

      if (b.silver && b.hp > 1) {
        ctx.save();
        ctx.fillStyle = 'rgba(236, 240, 241, 0.18)';
        roundRect(drawX + 4, drawY + 4, w - 8, h - 8, 4);
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        for (let i = 0; i < b.hp; i++) {
          ctx.beginPath();
          ctx.arc(drawX + 8 + i * 8, drawY + h / 2, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (b.indestructible) {
        ctx.strokeStyle = 'rgba(255, 215, 110, 0.55)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(drawX + 5, drawY + 5); ctx.lineTo(drawX + w - 5, drawY + h - 5);
        ctx.moveTo(drawX + w - 5, drawY + 5); ctx.lineTo(drawX + 5, drawY + h - 5);
        ctx.stroke();
      }

      if (b.bomb) {
        const pulse = 0.55 + Math.sin(S.time * 0.25) * 0.25;
        const coreX = drawX + w / 2;
        const coreY = drawY + h / 2;
        const coreGrad = ctx.createRadialGradient(coreX, coreY, 0, coreX, coreY, 18);
        coreGrad.addColorStop(0, `rgba(255,255,255,${0.9 * pulse})`);
        coreGrad.addColorStop(0.4, `rgba(255,160,100,${0.4 * pulse})`);
        coreGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.arc(coreX, coreY, 18, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fff';
        ctx.font = 'bold 12px "Orbitron", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('!', coreX, coreY + 1);
      }
    };

    const drawPaddle = () => {
      const px = S.paddleX, py = PADDLE_Y, pw = S.paddleW, ph = PADDLE_H;
      const evoLevel = Object.values(S.perkLevels).reduce((sum, lvl) => sum + lvl, 0);
      const pulse = 0.72 + Math.sin(S.time * 0.18) * 0.16;
      const baseColor = '#21252c';
      const heat = Math.min(1, (S.perkLevels.L + S.perkLevels.D) * 0.18);

      ctx.save();
      ctx.shadowBlur = 16 + Math.min(12, evoLevel * 2);
      ctx.shadowColor = withAlpha('#000000', 0.55 + Math.min(0.18, evoLevel * 0.03));
      const grad = ctx.createLinearGradient(px, py, px, py + ph);
      grad.addColorStop(0, withAlpha('#d8dbe0', 0.22 + pulse * 0.1));
      grad.addColorStop(0.3, withAlpha(baseColor, 0.97));
      grad.addColorStop(0.85, withAlpha('#11161c', 0.94));
      grad.addColorStop(1, withAlpha('#05070b', 0.96));
      ctx.fillStyle = grad;
      roundRect(px, py, pw, ph, 10);
      ctx.fill();
      ctx.restore();

      const plateCount = 2 + Math.min(3, S.perkLevels.E);
      const plateW = (pw - 20 - (plateCount - 1) * 6) / plateCount;
      for (let i = 0; i < plateCount; i++) {
        const sx = px + 10 + i * (plateW + 6);
        ctx.fillStyle = withAlpha('#e5e9ef', 0.08 + i * 0.02 + Math.min(0.08, S.perkLevels.E * 0.02));
        roundRect(sx, py + 6, plateW, ph - 12, 4);
        ctx.fill();
      }

      ctx.fillStyle = `rgba(255,255,255,${0.24 + pulse * 0.08})`;
      roundRect(px + 10, py + 6, pw - 20, 3, 2);
      ctx.fill();

      const pulseFactor = Math.min(1, S.powerPulse / 24);
      const plankColor = '#5d3c24';
      const woodHighlight = '#8c6d4f';
      const vineColor = '#4f7b53';
      const leafColor = '#98c98e';
      const flowerGlow = `rgba(210, 255, 190, ${0.18 + pulseFactor * 0.42})`;

      ctx.save();
      ctx.fillStyle = plankColor;
      roundRect(px, py, pw, ph, 14);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.strokeStyle = withAlpha(woodHighlight, 0.42 + pulseFactor * 0.18);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px + 16, py + ph * 0.65);
      ctx.quadraticCurveTo(px + pw * 0.33, py + ph * 0.76, px + pw * 0.5, py + ph * 0.62);
      ctx.quadraticCurveTo(px + pw * 0.67, py + ph * 0.48, px + pw - 16, py + ph * 0.7);
      ctx.stroke();
      ctx.restore();

      for (let i = 0; i < 5; i++) {
        const gx = px + 18 + i * (pw - 36) / 4 + Math.sin(S.time * 0.16 + i) * 2.5;
        const gy = py + 8 + Math.cos(S.time * 0.14 + i) * 2;
        ctx.save();
        ctx.fillStyle = vineColor;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.quadraticCurveTo(gx + 5, gy + 7, gx + 10, gy + 4);
        ctx.quadraticCurveTo(gx + 8, gy, gx + 2, gy - 4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      for (let i = 0; i < 6; i++) {
        const lx = px + 24 + i * (pw - 44) / 5 + Math.cos(S.time * 0.24 + i) * 1.3;
        const ly = py + ph * 0.38 + Math.sin(S.time * 0.18 + i * 1.1) * 1.6;
        ctx.save();
        ctx.fillStyle = leafColor;
        ctx.beginPath();
        ctx.ellipse(lx, ly, 3.8, 7.5, Math.sin(i) * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.fillStyle = flowerGlow;
      ctx.shadowBlur = 12 * pulseFactor;
      ctx.shadowColor = flowerGlow;
      const fx = px + pw * 0.28 + Math.sin(S.time * 0.22) * 4;
      const fy = py + ph * 0.42 + Math.cos(S.time * 0.18) * 2;
      ctx.beginPath();
      ctx.arc(fx, fy, 5 + pulseFactor * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255,255,255,${0.15 + pulseFactor * 0.2})`;
      ctx.beginPath();
      ctx.arc(px + pw * 0.72, py + ph * 0.4, 4 + pulseFactor * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (S.perkLevels.S > 0) {
        ctx.save();
        ctx.globalAlpha = 0.12 + Math.min(0.18, S.perkLevels.S * 0.04);
        ctx.fillStyle = 'rgba(180,210,245,0.18)';
        for (let i = 0; i < Math.min(4, S.perkLevels.S + 1); i++) {
          const fx = px + pw * (0.18 + i * 0.22);
          ctx.beginPath();
          ctx.moveTo(fx, py + ph - 2);
          ctx.quadraticCurveTo(fx + 8, py + ph + 24 + i * 8, fx + 18, py + ph + 6);
          ctx.quadraticCurveTo(fx + 10, py + ph + 12, fx + 2, py + ph + 4);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      if (S.perkLevels.L > 0) {
        const barrels = Math.min(3, 1 + Math.floor((S.perkLevels.L - 1) / 1));
        for (let i = 0; i < barrels; i++) {
          const bx = px + 12 + i * (pw - 28) / Math.max(1, barrels - 1);
          const by = py - 8 - (i % 2) * 2;
          const bw = 14;
          const bh = 10;
          ctx.save();
          ctx.fillStyle = '#4b4b4f';
          ctx.fillRect(bx, by, bw, bh);
          ctx.strokeStyle = '#8d8c91';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(bx, by, bw, bh);
          const muzzle = ctx.createRadialGradient(bx + bw / 2, by, 1, bx + bw / 2, by, 12);
          muzzle.addColorStop(0, `rgba(255,225,170,${0.91 + pulse * 0.04})`);
          muzzle.addColorStop(1, 'rgba(255,180,100,0)');
          ctx.fillStyle = muzzle;
          ctx.beginPath();
          ctx.arc(bx + bw / 2, by, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      if (S.perkLevels.D > 0) {
        const hornLength = 18 + S.perkLevels.D * 4;
        const glow = withAlpha('#d0947b', 0.18 + S.perkLevels.D * 0.03);
        ctx.save();
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.moveTo(px, py + ph * 0.18);
        ctx.lineTo(px - hornLength, py + ph * 0.06);
        ctx.lineTo(px - hornLength * 0.6, py + ph * 0.7);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(px + pw, py + ph * 0.18);
        ctx.lineTo(px + pw + hornLength, py + ph * 0.06);
        ctx.lineTo(px + pw + hornLength * 0.6, py + ph * 0.7);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.strokeStyle = withAlpha('#d8ac92', 0.4 + S.perkLevels.D * 0.04);
        ctx.lineWidth = 2;
        const twist = Math.sin(S.time * 0.2) * 4;
        ctx.beginPath();
        ctx.moveTo(px - 12, py + ph * 0.36);
        ctx.lineTo(px - 12 - hornLength * 0.35, py + ph * 0.16 + twist);
        ctx.lineTo(px - 12 - hornLength * 0.18, py + ph * 0.58 - twist);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(px + pw + 12, py + ph * 0.36);
        ctx.lineTo(px + pw + 12 + hornLength * 0.35, py + ph * 0.16 - twist);
        ctx.lineTo(px + pw + 12 + hornLength * 0.18, py + ph * 0.58 + twist);
        ctx.stroke();
        ctx.restore();
      }

      if (S.perkLevels.C > 0) {
        const coreRadius = 8 + S.perkLevels.C * 1.8;
        const cx = px + pw / 2;
        const cy = py + ph / 2;
        const ring = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreRadius * 1.8);
        ring.addColorStop(0, 'rgba(255,120,210,0.9)');
        ring.addColorStop(0.5, 'rgba(255,120,210,0.12)');
        ring.addColorStop(1, 'rgba(255,120,210,0)');
        ctx.fillStyle = ring;
        ctx.beginPath();
        ctx.arc(cx, cy, coreRadius * 1.8, 0, Math.PI * 2);
        ctx.fill();

        const core = ctx.createRadialGradient(cx, cy, 1, cx, cy, coreRadius);
        core.addColorStop(0, '#ff7ad1');
        core.addColorStop(1, '#5d3f6a');
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(cx, cy, coreRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.strokeStyle = withAlpha('#ff7ad1', 0.7);
        ctx.lineWidth = 1.2;
        const spin = Math.sin(S.time * 0.24) * 0.5;
        ctx.beginPath();
        ctx.arc(cx, cy, coreRadius * 1.1, spin, spin + Math.PI * 1.2);
        ctx.stroke();
        ctx.restore();
      }

      if (S.perkLevels.P > 0) {
        const orbX = px + pw - 18;
        const orbY = py + ph / 2;
        const orbSize = 5 + Math.min(6, S.perkLevels.P * 1.6);
        const orbGrad = ctx.createRadialGradient(orbX, orbY, 0, orbX, orbY, orbSize);
        orbGrad.addColorStop(0, '#fff2a5');
        orbGrad.addColorStop(0.5, '#f4c870');
        orbGrad.addColorStop(1, 'rgba(244,200,112,0)');
        ctx.fillStyle = orbGrad;
        ctx.beginPath();
        ctx.arc(orbX, orbY, orbSize, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.globalAlpha = 0.4 + S.perkLevels.P * 0.06;
        ctx.strokeStyle = '#ffe8a0';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(orbX, orbY, orbSize * 1.3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (heat > 0) {
        ctx.save();
        ctx.strokeStyle = `rgba(255,165,85,${0.18 + heat * 0.08})`;
        ctx.lineWidth = 1.4;
        ctx.globalCompositeOperation = 'lighter';
        const heatArc = Math.PI * 0.9 + Math.sin(S.time * 0.15) * 0.2;
        ctx.beginPath();
        ctx.arc(px + pw * 0.25, py + ph * 0.55, pw * 0.18, Math.PI * 1.2, heatArc);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(px + pw * 0.75, py + ph * 0.55, pw * 0.18, Math.PI * 1.95, heatArc + 0.7);
        ctx.stroke();
        ctx.restore();
      }

      const sparkCount = 2 + Math.min(5, evoLevel);
      for (let i = 0; i < sparkCount; i++) {
        const sx = px + pw * (0.12 + ((i * 0.18) % 0.72)) + Math.sin(S.time * 0.22 + i) * 2;
        const sy = py + ph * 0.2 + ((i % 2) * 8) + Math.cos(S.time * 0.18 + i) * 2;
        const sparkAlpha = 0.25 + Math.sin(S.time * 0.3 + i) * 0.12;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = withAlpha('#ffd8a2', sparkAlpha);
        ctx.fillRect(sx - 1, sy - 1, 2 + (i % 2), 2 + ((i + 1) % 2));
        ctx.restore();
      }

      if (S.perkLevels.E > 1 && S.perkLevels.P > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(215,190,135,0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px + pw * 0.18, py + ph * 0.65);
        ctx.lineTo(px + pw * 0.5, py + ph * 0.2);
        ctx.lineTo(px + pw * 0.82, py + ph * 0.65);
        ctx.stroke();
        ctx.restore();
      }

      if (S.perkLevels.L > 0 && S.perkLevels.D > 0) {
        ctx.save();
        ctx.fillStyle = withAlpha('#ffb77a', 0.18 + Math.min(0.16, S.perkLevels.D * 0.03));
        ctx.beginPath();
        ctx.moveTo(px + pw * 0.12, py + ph * 0.1);
        ctx.quadraticCurveTo(px + pw * 0.3, py - 18, px + pw * 0.5, py + ph * 0.08);
        ctx.quadraticCurveTo(px + pw * 0.7, py - 18, px + pw * 0.88, py + ph * 0.1);
        ctx.lineTo(px + pw * 0.88, py + ph * 0.16);
        ctx.quadraticCurveTo(px + pw * 0.7, py - 8, px + pw * 0.5, py + ph * 0.14);
        ctx.quadraticCurveTo(px + pw * 0.3, py - 8, px + pw * 0.12, py + ph * 0.16);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    };

    const drawBall = (b) => {
      const trailColor = Object.keys(b.effects).length ? rgbArrayToRgba(averageRgb(Object.keys(b.effects).map((t) => hexToRgbArray(POWERUP_COLORS[t]))), 0.28) : 'rgba(120,210,255,0.35)';
      const size = BALL_R * b.radiusScale;
      for (let i = 0; i < b.trail.length; i++) {
        const t = b.trail[i];
        const a = (i + 1) / b.trail.length;
        ctx.save();
        ctx.shadowBlur = 10 * a;
        ctx.shadowColor = trailColor;
        ctx.fillStyle = trailColor;
        ctx.beginPath();
        ctx.arc(t.x, t.y, size * a, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      const speed = Math.min(1, Math.hypot(b.vx, b.vy) / BALL_SPEED_MAX);
      const effectKeys = Object.keys(b.effects);
      const effectRgb = averageRgb(effectKeys.length ? effectKeys.map((t) => hexToRgbArray(POWERUP_COLORS[t])) : [[170, 205, 235]]);
      const glowColor = rgbArrayToRgba(effectRgb, 0.22 + Math.min(0.35, ballEffectTotal(b) * 0.04));
      const coreColor = rgbArrayToRgba(effectRgb, 1);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const bloom = ctx.createRadialGradient(b.x, b.y, size * 0.5, b.x, b.y, size * (4 + speed * 3));
      bloom.addColorStop(0, rgbArrayToRgba(effectRgb, 0.32 + speed * 0.1));
      bloom.addColorStop(0.4, rgbArrayToRgba(effectRgb, 0.16 + speed * 0.08));
      bloom.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = bloom;
      ctx.beginPath();
      ctx.arc(b.x, b.y, size * (4 + speed * 3), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.shadowBlur = 14;
      ctx.shadowColor = glowColor;
      const grad = ctx.createRadialGradient(b.x - 2, b.y - 2, 1, b.x, b.y, size);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.5, coreColor);
      grad.addColorStop(1, rgbArrayToRgba(effectRgb, 0.25));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(b.x, b.y, size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (b.effects.F) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,146,68,0.55)';
        ctx.lineWidth = 2;
        ctx.shadowBlur = 16;
        ctx.shadowColor = 'rgba(255,130,60,0.45)';
        for (let i = 0; i < Math.min(4, b.effects.F); i++) {
          const angle = (Math.PI * 2 / 4) * i + Math.sin(S.time * 0.18 + i) * 0.4;
          const x = b.x + Math.cos(angle) * size * 0.8;
          const y = b.y + Math.sin(angle) * size * 0.8;
          ctx.beginPath();
          ctx.moveTo(b.x, b.y);
          ctx.lineTo(x, y);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (b.effects.I) {
        ctx.save();
        ctx.strokeStyle = 'rgba(172,230,255,0.65)';
        ctx.lineWidth = 1.5;
        for (let i = 0; i < Math.min(5, b.effects.I + 1); i++) {
          const angle = (Math.PI * 2 / 5) * i + Math.sin(S.time * 0.16 + i) * 0.3;
          const x = b.x + Math.cos(angle) * size * 1.1;
          const y = b.y + Math.sin(angle) * size * 1.1;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + Math.cos(angle) * 6, y + Math.sin(angle) * 6);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (b.effects.R) {
        ctx.save();
        ctx.strokeStyle = 'rgba(220,220,255,0.32)';
        ctx.lineWidth = 1.8;
        for (let i = 0; i < Math.min(3, b.effects.R); i++) {
          const r = size * (1.1 + i * 0.18);
          ctx.beginPath();
          ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (b.effects.O) {
        ctx.save();
        ctx.globalAlpha = 0.18 + Math.min(0.18, b.effects.O * 0.04);
        ctx.fillStyle = 'rgba(240,245,255,0.18)';
        ctx.beginPath();
        ctx.arc(b.x, b.y, size * 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        for (let i = 0; i < Math.min(5, b.effects.O + 2); i++) {
          const angle = (Math.PI * 2 / 5) * i + Math.sin(S.time * 0.22 + i) * 0.3;
          const x = b.x + Math.cos(angle) * size * 1.2;
          const y = b.y + Math.sin(angle) * size * 1.2;
          ctx.beginPath();
          ctx.arc(x, y, 2 + i * 0.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (b.effects.N) {
        ctx.save();
        ctx.strokeStyle = 'rgba(180,170,145,0.45)';
        ctx.lineWidth = 1.2;
        for (let i = 0; i < Math.min(4, b.effects.N); i++) {
          const angle = (Math.PI * 2 / 4) * i + Math.sin(S.time * 0.14 + i * 0.4) * 0.5;
          const sx = b.x + Math.cos(angle) * size * 0.85;
          const sy = b.y + Math.sin(angle) * size * 0.85;
          const ex = b.x + Math.cos(angle) * size * 1.35;
          const ey = b.y + Math.sin(angle) * size * 1.35;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(ex, ey);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (b.effects.A) {
        ctx.save();
        ctx.strokeStyle = 'rgba(140,220,255,0.55)';
        ctx.lineWidth = 1.8;
        ctx.shadowBlur = 14;
        ctx.shadowColor = 'rgba(160,230,255,0.25)';
        const arcs = Math.min(3, b.effects.A + 1);
        for (let i = 0; i < arcs; i++) {
          const start = (Math.PI * 2 / arcs) * i + Math.sin(S.time * 0.18 + i) * 0.4;
          const end = start + Math.PI * 0.25 + Math.sin(S.time * 0.11 + i) * 0.2;
          ctx.beginPath();
          ctx.arc(b.x, b.y, size * 1.2, start, end);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (b.effects.V) {
        ctx.save();
        ctx.strokeStyle = 'rgba(130,200,255,0.45)';
        ctx.lineWidth = 1.4;
        ctx.globalAlpha = 0.8;
        for (let i = 0; i < Math.min(4, b.effects.V + 1); i++) {
          const angle = Math.PI * 2 * Math.random();
          const x = b.x + Math.cos(angle) * size * (1.05 + i * 0.08);
          const y = b.y + Math.sin(angle) * size * (1.05 + i * 0.08);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + Math.cos(angle) * 8, y + Math.sin(angle) * 8);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (b.effects.H) {
        ctx.save();
        ctx.globalAlpha = 0.16 + Math.min(0.2, b.effects.H * 0.04);
        ctx.fillStyle = 'rgba(80, 80, 110, 0.18)';
        ctx.beginPath();
        ctx.arc(b.x, b.y, size * 1.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    };

    const drawBallArcs = () => {
      // Electric arcs between balls that are close
      if (S.balls.length < 2) return;
      for (let i = 0; i < S.balls.length; i++) {
        for (let j = i + 1; j < S.balls.length; j++) {
          const a = S.balls[i], b = S.balls[j];
          const dx = b.x - a.x, dy = b.y - a.y;
          const d = Math.hypot(dx, dy);
          if (d > 120) continue;
          const alpha = 1 - d / 120;
          ctx.save();
          ctx.strokeStyle = `rgba(180,240,255,${alpha * 0.7})`;
          ctx.lineWidth = 1.5;
          ctx.shadowBlur = 8;
          ctx.shadowColor = '#7ff';
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          // jittery mid points
          const steps = 4;
          for (let k = 1; k < steps; k++) {
            const tt = k / steps;
            const jx = (Math.random() - 0.5) * 12 * alpha;
            const jy = (Math.random() - 0.5) * 12 * alpha;
            ctx.lineTo(a.x + dx * tt + jx, a.y + dy * tt + jy);
          }
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
          ctx.restore();
        }
      }
    };

    const drawPowerup = (p) => {
      const c = POWERUP_COLORS[p.type];
      const pulse = 0.55 + Math.sin(S.time * 0.12 + p.x) * 0.22;
      ctx.save();
      ctx.shadowBlur = 10 * pulse;
      ctx.shadowColor = withAlpha('#000000', 0.55);
      const grad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + POWERUP_SIZE);
      grad.addColorStop(0, 'rgba(255,255,255,0.32)');
      grad.addColorStop(0.35, withAlpha(c, 0.96));
      grad.addColorStop(1, 'rgba(0,0,0,0.55)');
      ctx.fillStyle = grad;
      roundRect(p.x, p.y, POWERUP_SIZE, POWERUP_SIZE, 6);
      ctx.fill();
      ctx.strokeStyle = withAlpha('#ffffff', 0.16);
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#e5e5e5';
      ctx.font = 'bold 12px "Orbitron", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(POWERUP_LABEL[p.type], p.x + POWERUP_SIZE / 2, p.y + POWERUP_SIZE / 2 + 1);
    };

    const drawPlatforms = () => {
      if (!S.platforms.length) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const platform of S.platforms) {
        platform.sway += 0.02;
        const offset = Math.sin(platform.sway) * 16;
        platform.x += offset * 0.01;
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        roundRect(platform.x, platform.y, platform.w, platform.h, 8);
        ctx.fill();
        const grad = ctx.createLinearGradient(platform.x, platform.y, platform.x + platform.w, platform.y);
        grad.addColorStop(0, 'rgba(255,255,255,0.18)');
        grad.addColorStop(1, 'rgba(255,255,255,0.04)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawLasers = () => {
      for (const l of S.lasers) {
        ctx.save();
        ctx.shadowBlur = 12;
        ctx.shadowColor = '#ff2a2a';
        const grad = ctx.createLinearGradient(l.x, l.y, l.x, l.y + LASER_H);
        grad.addColorStop(0, '#ffdddd');
        grad.addColorStop(0.5, '#ff2a2a');
        grad.addColorStop(1, '#aa0000');
        ctx.fillStyle = grad;
        ctx.fillRect(l.x - LASER_W / 2, l.y, LASER_W, LASER_H);
        ctx.restore();
      }
    };

    const drawParticles = () => {
      for (let i = S.particles.length - 1; i >= 0; i--) {
        const p = S.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.08;
        p.life -= 1;
        if (p.life <= 0) { S.particles.splice(i, 1); continue; }
        const a = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.shadowBlur = 6;
        ctx.shadowColor = p.color;
        ctx.fillStyle = withAlpha(p.color, a);
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        ctx.restore();
      }
    };

    const drawShatters = () => {
      for (let i = S.shatters.length - 1; i >= 0; i--) {
        const f = S.shatters[i];
        f.x += f.vx;
        f.y += f.vy;
        f.vy += 0.25;
        f.rot += f.vr;
        f.life -= 1;
        if (f.life <= 0 || f.y > HEIGHT) { S.shatters.splice(i, 1); continue; }
        const a = Math.max(0, f.life / 60);
        ctx.save();
        ctx.translate(f.x + f.w / 2, f.y + f.h / 2);
        ctx.rotate(f.rot);
        ctx.globalAlpha = a;
        ctx.fillStyle = f.color;
        ctx.fillRect(-f.w / 2, -f.h / 2, f.w, f.h);
        ctx.restore();
      }
    };

    const drawShockwaves = () => {
      for (let i = S.shockwaves.length - 1; i >= 0; i--) {
        const s = S.shockwaves[i];
        s.r += (s.maxR - s.r) * 0.15;
        s.life -= 1;
        if (s.life <= 0) { S.shockwaves.splice(i, 1); continue; }
        const a = s.life / s.maxLife;
        ctx.save();
        ctx.strokeStyle = withAlpha(s.color, a * 0.9);
        ctx.lineWidth = 3 * a;
        ctx.shadowBlur = 16;
        ctx.shadowColor = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    };

    const drawPopups = () => {
      for (let i = S.popups.length - 1; i >= 0; i--) {
        const p = S.popups[i];
        p.y += p.vy;
        p.vy *= 0.96;
        p.life -= 1;
        if (p.life <= 0) { S.popups.splice(i, 1); continue; }
        const a = p.life / p.maxLife;
        ctx.save();
        ctx.font = 'bold 14px "Orbitron", sans-serif';
        ctx.textAlign = 'center';
        ctx.shadowBlur = 8;
        ctx.shadowColor = p.color;
        ctx.fillStyle = withAlpha(p.color, a);
        ctx.fillText(p.text, p.x, p.y);
        ctx.restore();
      }
    };

    const drawIntro = () => {
      if (!S.intro.active) return;
      const t = S.intro.timer;
      let text = '';
      let subtitle = '';
      if (t > 120) {
        text = S.intro.title || `WAVE ${S.waveIndex + 1}`;
        subtitle = S.intro.subtitle || '';
      } else if (t > 90) text = '3';
      else if (t > 60) text = '2';
      else if (t > 30) text = '1';
      else text = 'GO!';

      const phaseT = t % 30;
      const scale = 1 + phaseT / 60;
      const alpha = Math.min(1, phaseT / 15);
      ctx.save();
      ctx.translate(WIDTH / 2, HEIGHT / 2);
      ctx.scale(scale, scale);
      ctx.font = 'bold 56px "Orbitron", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowBlur = 20;
      ctx.shadowColor = '#4fc3ff';
      ctx.fillStyle = `rgba(255,255,255,${alpha})`;
      ctx.fillText(text, 0, 0);
      if (subtitle && t > 120) {
        ctx.font = 'bold 18px "Orbitron", sans-serif';
        ctx.fillStyle = `rgba(255,255,255,${alpha * 0.8})`;
        ctx.fillText(subtitle, 0, 44);
      }
      ctx.restore();
      // countdown blips
      if (S.intro.timer % 30 === 29 && t <= 120) {
        if (t <= 30) sfx.go();
        else sfx.countdown();
      }
    };

    const drawFrame = () => {
      S.time += 1;

      let sx = 0, sy = 0;
      if (S.shake > 0.1) {
        sx = (Math.random() - 0.5) * S.shake;
        sy = (Math.random() - 0.5) * S.shake;
        S.shake *= 0.85;
      }

      // Chromatic aberration on death: draw scene 3x offset in RGB channels
      if (S.chromatic > 0) {
        const off = (S.chromatic / 40) * 6;
        ctx.save();
        ctx.translate(sx, sy);
        drawBackground();
        drawWalls();
        ctx.globalCompositeOperation = 'lighter';
        // Red
        ctx.save();
        ctx.translate(off, 0);
        ctx.globalAlpha = 0.5;
        drawSceneMain('r');
        ctx.restore();
        // Green
        ctx.save();
        ctx.globalAlpha = 0.5;
        drawSceneMain('g');
        ctx.restore();
        // Blue
        ctx.save();
        ctx.translate(-off, 0);
        ctx.globalAlpha = 0.5;
        drawSceneMain('b');
        ctx.restore();
        ctx.restore();
        S.chromatic -= 1;
        return;
      }

      ctx.save();
      ctx.translate(sx, sy);
      drawBackground();
      drawWalls();
      drawSceneMain();
      ctx.restore();
    };

    const drawWorldGlow = () => {
      const accent = S.theme.palette.accent2 || '#4fc3ff';
      const glow = 0.08 + S.mood * 0.12;
      const g = ctx.createRadialGradient(WIDTH / 2, HEIGHT * 0.35, 0, WIDTH / 2, HEIGHT * 0.35, WIDTH * 0.75);
      g.addColorStop(0, withAlpha(accent, glow));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.restore();
    };

    const drawBallSpotlights = () => {
      // Volumetric light halo under each ball, blended additively
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const b of S.balls) {
        if (b.stuck) continue;
        const r = 90 + Math.sin(S.time * 0.1) * 6;
        const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, r);
        g.addColorStop(0, 'rgba(180,240,255,0.25)');
        g.addColorStop(0.4, 'rgba(80,180,255,0.10)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const drawPowerAura = () => {
      if (!S.catchActive && !S.laserActive && !S.slowActive) return;
      const color = S.laserActive ? '#ffe066' : S.catchActive ? '#ff4dc7' : '#4fc3ff';
      const alpha = 0.18 + (S.laserActive ? 0.08 : 0) + S.mood * 0.12;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(S.paddleX + S.paddleW / 2, PADDLE_Y + PADDLE_H / 2, 0, S.paddleX + S.paddleW / 2, PADDLE_Y + PADDLE_H / 2, 120);
      g.addColorStop(0, withAlpha(color, alpha));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(S.paddleX - 80, PADDLE_Y - 60, S.paddleW + 160, 180);
      ctx.restore();
    };

    const drawMoodOverlay = () => {
      if (S.mood < 0.15) return;
      // Red vignette when things are intense / lives low
      const cx = WIDTH / 2, cy = HEIGHT / 2;
      const g = ctx.createRadialGradient(cx, cy, WIDTH * 0.3, cx, cy, WIDTH * 0.75);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      const dangerAlpha = Math.min(0.55, S.mood * 0.6);
      const color = S.lives <= 1 ? `rgba(200,20,20,${dangerAlpha})` : `rgba(200,80,160,${dangerAlpha * 0.6})`;
      g.addColorStop(1, color);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      // Pulsing danger border when lives=1
      if (S.lives <= 1) {
        const p = 0.5 + Math.sin(S.time * 0.15) * 0.5;
        ctx.strokeStyle = `rgba(255,40,40,${0.3 + p * 0.5})`;
        ctx.lineWidth = 3 + p * 4;
        ctx.strokeRect(WALL / 2, WALL / 2, WIDTH - WALL, HEIGHT - WALL);
      }
    };

    const drawSceneMain = () => {
      drawWorldGlow();
      drawPlatforms();
      drawBallSpotlights();
      drawPowerAura();
      for (const b of S.bricks) if (b.hp > 0) drawBrick(b);
      for (const p of S.powerups) drawPowerup(p);
      drawLasers();
      drawPaddle();
      drawBallArcs();
      for (const b of S.balls) drawBall(b);
      drawShockwaves();
      drawShatters();
      drawParticles();
      drawPopups();
      drawMoodOverlay();
      drawIntro();
    };

    // ===== PHYSICS =====

    const collideBallBrick = (ball) => {
      for (const b of S.bricks) {
        if (b.hp <= 0) continue;
        if (
          ball.x + BALL_R > b.x &&
          ball.x - BALL_R < b.x + BRICK_W &&
          ball.y + BALL_R > b.y &&
          ball.y - BALL_R < b.y + BRICK_H
        ) {
          const prevX = ball.x - ball.vx;
          const prevY = ball.y - ball.vy;
          const fromSide = prevX + BALL_R <= b.x || prevX - BALL_R >= b.x + BRICK_W;
          const fromVert = prevY + BALL_R <= b.y || prevY - BALL_R >= b.y + BRICK_H;
          const shadowLevel = ball.effects.H || 0;
          if (shadowLevel > 0 && Math.random() < 0.08 * shadowLevel) {
            // Ghost through with a shadow flicker
            addPopup(ball.x, ball.y - 10, 'PHASED', '#6f80ff');
          } else if (fromSide && !fromVert) {
            ball.vx = -ball.vx;
          } else if (fromVert && !fromSide) {
            ball.vy = -ball.vy;
          } else {
            ball.vy = -ball.vy;
          }

          if (ball.effects.I) {
            ball.vx *= 0.92;
            ball.vy *= 0.92;
          }
          if (ball.effects.V) {
            ball.vx *= 1 + 0.04 * ball.effects.V;
            ball.vy *= 1 + 0.04 * ball.effects.V;
          }
          if (ball.effects.N) {
            addShockwave(ball.x, ball.y, 'rgba(200,180,140,0.35)', 36);
          }
          if (ball.effects.F && !b.indestructible) {
            for (let i = 0; i < ball.effects.F; i++) {
              if (b.hp <= 0) break;
              damageBrick(b, 'fire');
            }
          }
          if (ball.effects.R && !b.indestructible && b.hp > 0) {
            damageBrick(b, 'iron');
          }
          if (ball.effects.A && !b.indestructible) {
            let arcCount = Math.min(2, ball.effects.A);
            for (const other of S.bricks) {
              if (other.hp <= 0 || other === b) continue;
              const dx = other.x + BRICK_W / 2 - (b.x + BRICK_W / 2);
              const dy = other.y + BRICK_H / 2 - (b.y + BRICK_H / 2);
              if (dx * dx + dy * dy < 10000) {
                damageBrick(other, 'arc');
                spawnParticles(other.x + BRICK_W / 2, other.y + BRICK_H / 2, '#9ad8ff', 3, 1.8);
                if (--arcCount <= 0) break;
              }
            }
          }

          damageBrick(b, 'ball');
          return;
        }
      }
    };

    const step = () => {
      if (!S.running) {
        drawFrame();
        S.raf = requestAnimationFrame(step);
        return;
      }

      // Intro countdown
      if (S.intro.active) {
        S.intro.timer -= 1;
        if (S.intro.timer <= 0) {
          S.intro.active = false;
          pushHud({ status: 'PRESS SPACE OR CLICK TO LAUNCH' });
        }
        drawFrame();
        S.raf = requestAnimationFrame(step);
        return;
      }

      // Slow-mo effect when 1 brick left
      const targetSlowmo = S.remaining === 1 && !S.transitioning ? 0.45 : 1;
      S.slowmo += (targetSlowmo - S.slowmo) * 0.1;
      const dt = S.slowmo;

      // Mood decays over time; low lives / near-death raises baseline
      const nearDeath = S.lives <= 1 ? 0.35 : 0;
      const comboMood = Math.min(0.4, S.combo * 0.05);
      const targetMood = Math.max(S.mood * 0.985, nearDeath + comboMood);
      S.mood = targetMood;

      // Combo timeout
      if (S.combo > 0) {
        S.comboTimer -= 1;
        if (S.comboTimer <= 0) {
          S.combo = 0;
          pushHud();
        }
      }

      S.powerPulse = Math.max(0, S.powerPulse - 1);
      S.waveTime = Math.max(0, S.waveTime - dt);
      maybeSpawnEvent();
      updateEventState();

      // Paddle
      const paddleSpeed = 9 * dt;
      if (S.mouseX != null) {
        const target = S.mouseX - S.paddleW / 2;
        S.paddleX = Math.max(WALL, Math.min(WIDTH - WALL - S.paddleW, target));
      }
      if (S.keys.left) S.paddleX = Math.max(WALL, S.paddleX - paddleSpeed);
      if (S.keys.right)
        S.paddleX = Math.min(WIDTH - WALL - S.paddleW, S.paddleX + paddleSpeed);

      // Laser firing
      if (S.laserActive) {
        S.laserCooldown = Math.max(0, S.laserCooldown - 1);
        if (S.keys.fire && S.laserCooldown === 0) {
          const laserLevel = Math.max(1, S.perkLevels.L);
          const cooldown = Math.max(4, LASER_COOLDOWN - (laserLevel - 1) * 3);
          S.lasers.push({ x: S.paddleX + 10, y: PADDLE_Y - 4 });
          S.lasers.push({ x: S.paddleX + S.paddleW - 10, y: PADDLE_Y - 4 });
          if (laserLevel >= 2) {
            S.lasers.push({ x: S.paddleX + S.paddleW / 2, y: PADDLE_Y - 4 });
          }
          if (laserLevel >= 3) {
            S.lasers.push({ x: S.paddleX + S.paddleW * 0.25, y: PADDLE_Y - 4 });
            S.lasers.push({ x: S.paddleX + S.paddleW * 0.75, y: PADDLE_Y - 4 });
          }
          S.laserCooldown = cooldown;
          sfx.laser();
        }
      }
      // Move lasers
      for (const l of S.lasers) l.y -= LASER_SPEED * dt;
      S.lasers = S.lasers.filter((l) => {
        if (l.y + LASER_H < WALL) return false;
        // Check brick hits
        for (const b of S.bricks) {
          if (b.hp <= 0) continue;
          if (l.x > b.x && l.x < b.x + BRICK_W && l.y < b.y + BRICK_H && l.y + LASER_H > b.y) {
            damageBrick(b, 'laser');
            spawnParticles(l.x, l.y, '#ff8080', 6, 2);
            return false;
          }
        }
        return true;
      });

      // Power-ups
      for (const p of S.powerups) p.y += POWERUP_SPEED * dt;
      S.powerups = S.powerups.filter((p) => {
        if (
          p.y + POWERUP_SIZE >= PADDLE_Y &&
          p.y <= PADDLE_Y + PADDLE_H &&
          p.x + POWERUP_SIZE >= S.paddleX &&
          p.x <= S.paddleX + S.paddleW
        ) {
          applyPowerup(p.type);
          return false;
        }
        return p.y < HEIGHT;
      });

      // Balls
      for (const ball of S.balls) {
        const radius = BALL_R * ball.radiusScale;
        if (ball.stuck) {
          ball.x = S.paddleX + Math.min(S.paddleW - 4, Math.max(4, ball.stuckOffset));
          ball.y = PADDLE_Y - radius - 1;
          ball.trail.length = 0;
          continue;
        }

        const spd = Math.hypot(ball.vx, ball.vy);
        if (spd > BALL_SPEED_MAX) {
          ball.vx = (ball.vx / spd) * BALL_SPEED_MAX;
          ball.vy = (ball.vy / spd) * BALL_SPEED_MAX;
        }

        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;

        ball.trail.push({ x: ball.x, y: ball.y });
        if (ball.trail.length > 10) ball.trail.shift();

        if (ball.x - radius < WALL) { ball.x = WALL + radius; ball.vx = -ball.vx; }
        else if (ball.x + radius > WIDTH - WALL) { ball.x = WIDTH - WALL - radius; ball.vx = -ball.vx; }
        if (ball.y - radius < WALL) { ball.y = WALL + radius; ball.vy = -ball.vy; }

        // Paddle collision
        if (
          ball.vy > 0 &&
          ball.y + radius >= PADDLE_Y &&
          ball.y - radius <= PADDLE_Y + PADDLE_H &&
          ball.x >= S.paddleX &&
          ball.x <= S.paddleX + S.paddleW
        ) {
          if (S.catchActive) {
            ball.stuck = true;
            ball.stuckOffset = ball.x - S.paddleX;
            ball.y = PADDLE_Y - BALL_R - 1;
            ball.vx = 0; ball.vy = 0;
          } else {
            const hit = (ball.x - (S.paddleX + S.paddleW / 2)) / (S.paddleW / 2);
            const angle = hit * (Math.PI / 3);
            const speed = Math.max(BALL_SPEED_BASE, Math.hypot(ball.vx, ball.vy));
            ball.vx = Math.sin(angle) * speed;
            ball.vy = -Math.cos(angle) * speed;
            ball.y = PADDLE_Y - BALL_R - 1;
            sfx.paddle();
            // Reset combo on paddle hit
            if (S.combo > 0) {
              addPopup(S.paddleX + S.paddleW / 2, PADDLE_Y - 12, `Combo x${S.combo} broken`, '#8899bb');
              S.combo = 0;
              pushHud();
            }
          }
        }

        if (S.platforms.length) {
          for (const platform of S.platforms) {
            if (
              ball.vy > 0 &&
              ball.y + BALL_R >= platform.y &&
              ball.y - BALL_R <= platform.y + platform.h &&
              ball.x >= platform.x &&
              ball.x <= platform.x + platform.w
            ) {
              ball.vy = -Math.abs(ball.vy) * 0.95;
              ball.y = platform.y - BALL_R - 1;
              ball.vx += (Math.random() - 0.5) * 1.4;
              addPopup(ball.x, ball.y - 10, 'PLATFORM BOUNCE', '#ffe066');
              break;
            }
          }
        }

        collideBallBrick(ball);
      }

      S.balls = S.balls.filter((b) => b.y - BALL_R < HEIGHT);
      if (S.balls.length === 0) loseLife();

      if (!S.transitioning && (S.remaining === 0 || S.waveTime <= 0)) {
        advanceWave();
      }

      drawFrame();
      S.raf = requestAnimationFrame(step);
    };

    startWaveIntro();
    step();

    return () => {
      S.running = false;
      cancelAnimationFrame(S.raf);
      if (transitionTimerRef.current) {
        clearTimeout(transitionTimerRef.current);
        transitionTimerRef.current = null;
      }
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mousedown', onMouseDown);
      canvas.removeEventListener('mouseup', onMouseUp);
    };
  }, []);

  const restart = () => {
    const S = stateRef.current;
    if (!S) return;
    if (transitionTimerRef.current) {
      clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }
    resetEpochRef.current += 1;
    const fresh = createGameState(0, resetEpochRef.current);
    Object.assign(S, fresh);
    stateRef.current = S;
    syncHud(S, {
      status: 'WAVE 1',
      active: '',
    });
  };

  const progressPct = Math.round((1 - hud.progress) * 100);

  return (
    <div className="game-wrap">
      <div className="hud">
        <div className="hud-item"><span className="hud-label">Score</span><strong>{hud.score.toLocaleString()}</strong></div>
        <div className="hud-item"><span className="hud-label">Wave</span><strong>{hud.level}</strong></div>
        <div className="hud-item"><span className="hud-label">Lives</span><strong className="hearts">{'♥'.repeat(Math.max(0, hud.lives))}</strong></div>
        <div className="hud-item"><span className="hud-label">Combo</span><strong className={hud.combo >= 5 ? 'combo-hot' : ''}>{hud.combo > 0 ? `x${hud.combo}` : '—'}</strong></div>
        <div className="hud-item hud-power"><span className="hud-label">Power</span><strong>{hud.active || '—'}</strong></div>
        <div className="hud-item hud-perk"><span className="hud-label">Evolved</span><strong>{hud.perkRank}</strong></div>
        <button onClick={restart}>Restart</button>
      </div>
      <div className="progress">
        <div className="progress-bar" style={{ width: `${progressPct}%` }} />
        <span className="progress-label">CLEARED {progressPct}%</span>
      </div>
      <canvas ref={canvasRef} width={WIDTH} height={HEIGHT} />
      <div className="status">{hud.status}</div>
      <div className="legend">
        <span><i style={{ background: '#3498db' }} />E — Enlarge</span>
        <span><i style={{ background: '#2ecc71' }} />S — Slow</span>
        <span><i style={{ background: '#ff3860' }} />D — Multi-ball</span>
        <span><i style={{ background: '#ff4dc7' }} />C — Catch</span>
        <span><i style={{ background: '#ffe066' }} />L — Laser</span>
        <span><i style={{ background: '#f39c12' }} />1UP — Life</span>
        <span><i style={{ background: '#ff6b35' }} />★ Bomb Brick</span>
      </div>
    </div>
  );
}
