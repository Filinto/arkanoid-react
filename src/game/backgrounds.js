// Procedural background renderer, one function per theme kind.
// Each function is called every frame with (ctx, w, h, state, mood).
// `state` carries persistent particles arrays created by initBackground.
// `mood` is 0..1 where 1 = intense (many bricks broken recently / low HP)

export function initBackground(theme, w, h) {
  const state = {
    stars: [],
    cityWindows: [],
    auroraBands: [],
    caustics: [],
    bubbles: [],
    embers: [],
    rainDrops: [],
    lightning: { active: 0, x: 0, path: [], flashAlpha: 0 },
    ambient: [],
    fireflies: [],
    petals: [],
    vines: [],
    glowOrbs: [],
    coronaFlares: [],
    dust: [],
    cloudBands: [],
    surfaceLines: [],
    groundGlow: [],
    stormClouds: [],
    sunPulse: 0,
    event: null,
    time: 0,
    seedRandom: mulberry32(1234 + (theme.kind.charCodeAt(0) || 0)),
  };

  const rnd = state.seedRandom;
  state.wind = 0.3 + rnd() * 0.6;

  if (theme.hasStars) {
    const count = theme.kind === 'space' ? 200 : 140;
    for (let i = 0; i < count; i++) {
      state.stars.push({
        x: rnd() * w,
        y: rnd() * h * 0.7,
        z: 0.3 + rnd() * 0.9,
        tw: rnd() * Math.PI * 2,
      });
    }
  }

  if (theme.hasCity) {
    let x = 0;
    while (x < w) {
      const bw = 18 + Math.floor(rnd() * 40);
      const bh = 60 + Math.floor(rnd() * 200);
      const bx = x;
      const by = h * 0.55 - bh;
      const wins = [];
      for (let wy = by + 12; wy < by + bh - 6; wy += 8) {
        for (let wx = bx + 4; wx < bx + bw - 4; wx += 6) {
          if (rnd() > 0.5) {
            wins.push({
              x: wx, y: wy,
              on: rnd() < 0.65,
              flicker: rnd() * 0.02,
              hue: rnd() < 0.7 ? 200 : (rnd() < 0.5 ? 40 : 320),
            });
          }
        }
      }
      state.cityWindows.push({ x: bx, y: by, w: bw, h: bh, wins });
      x += bw + 2;
    }
  }

  if (theme.hasAurora) {
    for (let i = 0; i < 5; i++) {
      state.auroraBands.push({
        y: 60 + i * 40 + rnd() * 20,
        speed: 0.15 + rnd() * 0.2,
        phase: rnd() * Math.PI * 2,
        amp: 40 + rnd() * 50,
        hue: [140, 170, 200, 300][Math.floor(rnd() * 4)],
      });
    }
  }

  if (theme.hasClouds) {
    for (let i = 0; i < 8; i++) {
      state.cloudBands.push({
        x: rnd() * w - w * 0.2,
        y: rnd() * h * 0.35 + h * 0.05,
        w: 180 + rnd() * 260,
        h: 20 + rnd() * 24,
        opacity: 0.08 + rnd() * 0.12,
        speed: 0.2 + rnd() * 0.3,
        phase: rnd() * Math.PI * 2,
      });
    }
  }

  if (theme.hasVines) {
    for (let i = 0; i < 10; i++) {
      state.vines.push({
        x: rnd() * w,
        y: rnd() * h * 0.35,
        len: 90 + rnd() * 60,
        sway: rnd() * Math.PI * 2,
        thickness: 2 + rnd() * 2,
      });
    }
  }

  if (theme.hasFireflies) {
    for (let i = 0; i < 60; i++) {
      state.fireflies.push({
        x: rnd() * w,
        y: rnd() * h * 0.55 + h * 0.15,
        vx: (rnd() - 0.5) * 0.8,
        vy: (rnd() - 0.5) * 0.4,
        phase: rnd() * Math.PI * 2,
        size: 1 + rnd() * 2,
      });
    }
  }

  if (theme.hasPetals) {
    for (let i = 0; i < 30; i++) {
      state.petals.push({
        x: rnd() * w,
        y: rnd() * h,
        vx: -0.4 + rnd() * 0.3,
        vy: 0.6 + rnd() * 0.4,
        angle: rnd() * Math.PI * 2,
        speed: 0.02 + rnd() * 0.04,
      });
    }
  }

  if (theme.hasGlowOrbs) {
    for (let i = 0; i < 18; i++) {
      state.glowOrbs.push({
        x: rnd() * w,
        y: rnd() * h * 0.55 + h * 0.1,
        radius: 14 + rnd() * 8,
        phase: rnd() * Math.PI * 2,
        hue: 130 + rnd() * 80,
      });
    }
  }

  if (theme.hasOceanSurface) {
    for (let i = 0; i < 14; i++) {
      state.surfaceLines.push({
        y: h * 0.62 + i * 8 + rnd() * 8,
        phase: rnd() * Math.PI * 2,
        offset: rnd() * w,
      });
    }
  }

  if (theme.hasLavaGlow) {
    for (let i = 0; i < 8; i++) {
      state.groundGlow.push({
        x: rnd() * w,
        y: h * 0.62 + rnd() * h * 0.18,
        radius: 30 + rnd() * 40,
        phase: rnd() * Math.PI * 2,
      });
    }
  }

  if (theme.hasStormClouds) {
    for (let i = 0; i < 5; i++) {
      state.stormClouds.push({
        x: rnd() * w,
        y: rnd() * h * 0.18,
        w: 240 + rnd() * 180,
        h: 60 + rnd() * 40,
        speed: 0.15 + rnd() * 0.2,
        alpha: 0.25 + rnd() * 0.18,
      });
    }
  }

  if (theme.ambient) {
    const count = Math.ceil(theme.ambient.rate * 18);
    for (let i = 0; i < count; i++) {
      state.ambient.push({
        x: rnd() * w,
        y: rnd() * h,
        vx: (rnd() - 0.5) * 0.3,
        vy: 0.2 + rnd() * 0.6,
        radius: 1 + rnd() * 2,
        alpha: 0.1 + rnd() * 0.35,
        sway: rnd() * Math.PI * 2,
      });
    }
  }

  if (theme.hasCaustics) {
    for (let i = 0; i < 40; i++) {
      state.caustics.push({
        x: rnd() * w,
        y: rnd() * h,
        r: 20 + rnd() * 40,
        phase: rnd() * Math.PI * 2,
      });
    }
  }

  if (theme.hasBubbles) {
    for (let i = 0; i < 25; i++) {
      state.bubbles.push({
        x: rnd() * w,
        y: rnd() * h,
        r: 2 + rnd() * 6,
        speed: 0.3 + rnd() * 0.6,
        phase: rnd() * Math.PI * 2,
      });
    }
  }

  if (theme.hasRain) {
    for (let i = 0; i < 120; i++) {
      state.rainDrops.push({
        x: rnd() * w * 1.5 - w * 0.25,
        y: rnd() * h,
        vy: 8 + rnd() * 6,
        vx: -2,
        len: 8 + rnd() * 12,
      });
    }
  }

  if (theme.hasEmbers) {
    for (let i = 0; i < 60; i++) {
      state.embers.push({
        x: rnd() * w,
        y: h + rnd() * h,
        vy: -0.6 - rnd() * 1.2,
        vx: (rnd() - 0.5) * 0.6,
        life: 100 + rnd() * 200,
        size: 1 + rnd() * 2,
      });
    }
  }

  if (theme.hasCorona) {
    for (let i = 0; i < 12; i++) {
      state.coronaFlares.push({
        angle: rnd() * Math.PI * 2,
        len: 100 + rnd() * 150,
        speed: 0.005 + rnd() * 0.01,
        phase: rnd() * Math.PI * 2,
      });
    }
  }

  return state;
}

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function drawSkyGradient(ctx, w, h, theme) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#04050c');
  g.addColorStop(0.12, theme.palette.skyTop);
  g.addColorStop(0.42, theme.palette.skyMid);
  g.addColorStop(0.78, theme.palette.skyBottom);
  g.addColorStop(1, '#02030a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // subtle dark vignette
  const vg = ctx.createRadialGradient(w / 2, h * 0.2, w * 0.1, w / 2, h * 0.2, w * 0.7);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.24)');
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function drawStars(ctx, w, h, theme, state, mood) {
  const speedMul = 1 + mood * 3;
  for (const st of state.stars) {
    st.y += st.z * 0.35 * speedMul;
    st.tw += 0.05;
    if (st.y > h * 0.7) { st.y = 0; st.x = Math.random() * w; }
    const twinkle = 0.7 + Math.sin(st.tw) * 0.3;
    ctx.fillStyle = `rgba(200,220,255,${(0.3 + st.z * 0.6) * twinkle})`;
    ctx.fillRect(st.x, st.y, st.z * 1.6, st.z * 1.6);
  }
}

function drawCloudBands(ctx, w, h, theme, state, mood) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const windFactor = state.wind * (state.event?.type === 'storm' ? 2.2 : 1);
  for (const cloud of state.cloudBands) {
    cloud.x += cloud.speed * (1 + mood * 0.8) + windFactor;
    if (cloud.x - cloud.w > w) cloud.x = -cloud.w * 1.5;
    const alpha = cloud.opacity + Math.sin(state.time * 0.018 + cloud.phase) * 0.02;
    const grad = ctx.createLinearGradient(cloud.x, cloud.y, cloud.x + cloud.w, cloud.y + cloud.h);
    grad.addColorStop(0, `rgba(255,255,255,${alpha * 0.7})`);
    grad.addColorStop(0.35, `rgba(255,255,255,${alpha * 0.35})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cloud.x, cloud.y, cloud.w, cloud.h, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawOceanSurface(ctx, w, h, theme, state, mood) {
  const base = h * 0.62;
  ctx.save();
  ctx.strokeStyle = withAlpha('#ffffff', 0.08 + mood * 0.05);
  ctx.lineWidth = 1;
  for (const line of state.surfaceLines) {
    line.y += Math.sin(state.time * 0.03 + line.phase) * 0.2;
    if (line.y > h) line.y = base + Math.random() * 30;
    const y = line.y;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStormCloudLayer(ctx, w, h, theme, state, mood) {
  ctx.save();
  for (const cloud of state.stormClouds) {
    cloud.x += cloud.speed * (1 + mood * 0.6);
    if (cloud.x - cloud.w > w) cloud.x = -cloud.w * 1.2;
    const alpha = cloud.alpha + Math.sin(state.time * 0.015) * 0.04;
    const grad = ctx.createRadialGradient(cloud.x, cloud.y, cloud.w * 0.45, cloud.x, cloud.y, cloud.w);
    grad.addColorStop(0, `rgba(30,50,80,${alpha * 0.9})`);
    grad.addColorStop(0.7, `rgba(30,50,80,${alpha * 0.4})`);
    grad.addColorStop(1, 'rgba(30,50,80,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cloud.x, cloud.y, cloud.w, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawGroundGlow(ctx, w, h, theme, state, mood) {
  if (!state.groundGlow.length) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const glow of state.groundGlow) {
    const pulse = 0.6 + Math.sin(state.time * 0.02 + glow.phase) * 0.25;
    const radius = glow.radius * (0.8 + pulse * 0.2);
    const g = ctx.createRadialGradient(glow.x, glow.y, radius * 0.2, glow.x, glow.y, radius);
    g.addColorStop(0, `rgba(255,180,80,${0.24 + mood * 0.12})`);
    g.addColorStop(0.4, `rgba(255,120,30,${0.12 + mood * 0.08})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(glow.x - radius, glow.y - radius, radius * 2, radius * 2);
  }
  ctx.restore();
}

function drawHorizonPlane(ctx, w, h, theme, state, mood) {
  const horizon = h * 0.55;
  const grad = ctx.createLinearGradient(0, horizon, 0, h);
  grad.addColorStop(0, withAlpha(theme.palette.skyBottom, 0));
  grad.addColorStop(0.3, withAlpha(theme.palette.floor, 0.1 + mood * 0.08));
  grad.addColorStop(1, withAlpha(theme.palette.floor, 0.72 + mood * 0.12));
  ctx.fillStyle = grad;
  ctx.fillRect(0, horizon, w, h - horizon);

  ctx.save();
  ctx.strokeStyle = withAlpha('#ffffff', 0.07 + mood * 0.03);
  ctx.lineWidth = 1;
  const base = horizon + 20;
  for (let i = 0; i < 7; i++) {
    const y = base + i * 16 + Math.sin(state.time * 0.015 + i) * 0.8;
    const alpha = 0.08 + (6 - i) * 0.01 + mood * 0.02;
    ctx.strokeStyle = withAlpha('#ffffff', alpha);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.quadraticCurveTo(w * 0.5, y - 10 - i * 2, w, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSunReflection(ctx, w, h, theme, state, mood) {
  const cx = w * 0.75;
  const cy = h * 0.55;
  const base = h * 0.62;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const lineCount = 6;
  for (let i = 0; i < lineCount; i++) {
    const y = base + i * 10 + Math.sin(state.time * 0.03 + i) * 1.8;
    const alpha = 0.08 + (lineCount - i) * 0.02 + mood * 0.03;
    ctx.strokeStyle = `rgba(255,215,140,${alpha})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - (w * 0.18 + i * 4), y);
    ctx.lineTo(cx + (w * 0.18 + i * 4), y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawAtmosphericGlow(ctx, w, h, theme, state, mood) {
  if (!theme.hasSun && !theme.hasCorona) return;
  const glow = ctx.createRadialGradient(w * 0.72, h * 0.48, w * 0.05, w * 0.72, h * 0.48, w * 0.75);
  glow.addColorStop(0, withAlpha(theme.palette.accent2, 0.22 + mood * 0.08));
  glow.addColorStop(0.5, withAlpha(theme.palette.accent, 0.10 + mood * 0.04));
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function drawEventAura(ctx, w, h, theme, state, mood) {
  const event = state.event;
  if (!event) return;
  ctx.save();
  if (event.type === 'storm') {
    const flash = 0.08 + Math.sin(state.time * 0.25) * 0.04;
    ctx.fillStyle = `rgba(220, 240, 255, ${flash})`;
    ctx.fillRect(0, 0, w, h);
  }
  if (event.type === 'platform') {
    const glow = ctx.createRadialGradient(w / 2, h * 0.4, 0, w / 2, h * 0.4, w * 0.8);
    glow.addColorStop(0, `rgba(255,255,255,${0.08 + mood * 0.08})`);
    glow.addColorStop(0.5, 'rgba(255,255,255,0.02)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
  }
  if (event.type === 'ember') {
    const emberGlow = ctx.createRadialGradient(w / 2, h * 0.55, 0, w / 2, h * 0.55, w * 0.8);
    emberGlow.addColorStop(0, `rgba(255,150,70,${0.08 + mood * 0.08})`);
    emberGlow.addColorStop(0.4, `rgba(120,60,40,${0.02 + mood * 0.03})`);
    emberGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = emberGlow;
    ctx.fillRect(0, 0, w, h);
  }
  if (event.type === 'void') {
    const voidFade = ctx.createRadialGradient(w / 2, h * 0.4, 0, w / 2, h * 0.4, w * 0.9);
    voidFade.addColorStop(0, `rgba(95, 110, 170, ${0.06 + mood * 0.06})`);
    voidFade.addColorStop(0.5, `rgba(40, 40, 75, ${0.12 + mood * 0.08})`);
    voidFade.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalCompositeOperation = 'overlay';
    ctx.fillStyle = voidFade;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}

function drawAmbient(ctx, w, h, theme, state, mood) {
  if (!theme.ambient || !state.ambient.length) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of state.ambient) {
    p.x += p.vx * (1 + mood * 0.7);
    p.y += p.vy * (1 + mood * 0.7);
    p.sway += 0.02;
    const drift = Math.sin(p.sway) * 0.6;
    const x = p.x + drift;
    if (x < -20) p.x = w + 20;
    if (x > w + 20) p.x = -20;
    if (p.y > h + 20) p.y = -20;
    const alpha = Math.min(1, p.alpha + Math.sin(state.time * 0.04 + p.sway) * 0.08);
    ctx.fillStyle = `rgba(${hexToRgb(theme.ambient.color)},${alpha})`;
    ctx.beginPath();
    ctx.arc(x, p.y, p.radius * (1 + mood * 0.2), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFireflies(ctx, w, h, theme, state, mood) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const f of state.fireflies) {
    f.x += f.vx + Math.sin(f.phase) * 0.2;
    f.y += f.vy + Math.cos(f.phase * 1.3) * 0.15;
    f.phase += 0.06;
    if (f.x < -20) f.x = w + 20;
    if (f.x > w + 20) f.x = -20;
    if (f.y < 0) f.y = h * 0.8;
    if (f.y > h) f.y = 0;
    const alpha = 0.3 + Math.sin(f.phase * 2) * 0.2 + mood * 0.12;
    const r = f.size * (1 + 0.2 * Math.sin(f.phase * 3));
    const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r * 4);
    g.addColorStop(0, `rgba(220,255,190,${alpha})`);
    g.addColorStop(0.4, `rgba(160,220,150,${alpha * 0.5})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(f.x, f.y, r * 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPetals(ctx, w, h, theme, state, mood) {
  for (const petal of state.petals) {
    petal.x += petal.vx;
    petal.y += petal.vy;
    petal.angle += petal.speed;
    if (petal.y > h + 20) {
      petal.y = -20;
      petal.x = Math.random() * w;
    }
    const alpha = 0.36 + Math.sin(petal.angle * 2) * 0.12;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(petal.x, petal.y);
    ctx.rotate(Math.sin(petal.angle) * 0.4);
    ctx.fillStyle = 'rgba(224, 170, 220, 0.8)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 5, 10, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawVines(ctx, w, h, theme, state, mood) {
  ctx.save();
  ctx.strokeStyle = withAlpha('#5f7a59', 0.24 + mood * 0.08);
  ctx.lineWidth = 2.2;
  for (const v of state.vines) {
    v.sway += 0.015;
    const top = v.y;
    const bottom = v.y + v.len;
    ctx.beginPath();
    ctx.moveTo(v.x, top);
    ctx.bezierCurveTo(v.x - 12, top + v.len * 0.3 + Math.sin(v.sway) * 8, v.x + 12, top + v.len * 0.6 - Math.sin(v.sway) * 8, v.x, bottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(v.x, bottom, v.thickness * 2, 0, Math.PI * 2);
    ctx.fillStyle = withAlpha('#7fae7a', 0.18 + mood * 0.08);
    ctx.fill();
  }
  ctx.restore();
}

function drawMagicOrbs(ctx, w, h, theme, state, mood) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const orb of state.glowOrbs) {
    orb.phase += 0.03;
    const x = orb.x + Math.sin(orb.phase * 1.1) * 18;
    const y = orb.y + Math.cos(orb.phase * 0.9) * 12;
    const alpha = 0.16 + Math.sin(orb.phase * 1.7) * 0.12 + mood * 0.12;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, orb.radius);
    grad.addColorStop(0, `hsla(${orb.hue}, 85%, 70%, ${alpha})`);
    grad.addColorStop(0.45, `hsla(${orb.hue}, 85%, 60%, ${alpha * 0.5})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, orb.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSun(ctx, w, h, theme, state) {
  const cx = w * 0.75, cy = h * 0.55;
  const r = 48 + Math.sin(state.time * 0.02) * 2;
  const grad = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r);
  grad.addColorStop(0, withAlpha('#b0896f', 0.8));
  grad.addColorStop(0.4, withAlpha('#6b584e', 0.35));
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.save();
  ctx.strokeStyle = withAlpha('#5f4a3e', 0.18);
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const angle = Math.PI * 2 * (i / 3) + state.time * 0.01;
    const sx = cx + Math.cos(angle) * r * 0.35;
    const sy = cy + Math.sin(angle) * r * 0.35;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(sx, sy);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCity(ctx, w, h, theme, state, mood) {
  // silhouette layer 1
  ctx.fillStyle = 'rgba(6, 8, 22, 0.9)';
  for (const b of state.cityWindows) {
    ctx.fillRect(b.x, b.y, b.w, b.h);
  }
  // Windows
  for (const b of state.cityWindows) {
    for (const win of b.wins) {
      if (!win.on) continue;
      const flicker = Math.sin(state.time * (0.05 + win.flicker) + win.x) > -0.5;
      if (flicker) {
        ctx.fillStyle = `hsla(${win.hue}, 90%, 65%, ${0.7 + mood * 0.3})`;
        ctx.fillRect(win.x, win.y, 3, 4);
      }
    }
  }
  // Sky reflection at bottom of skyline
  const gradG = ctx.createLinearGradient(0, h * 0.55, 0, h);
  gradG.addColorStop(0, withAlpha(theme.palette.accent2, 0.06));
  gradG.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradG;
  ctx.fillRect(0, h * 0.55, w, h * 0.4);
}

function drawAurora(ctx, w, h, theme, state, mood) {
  for (const band of state.auroraBands) {
    band.phase += band.speed * 0.02;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const grad = ctx.createLinearGradient(0, band.y - band.amp, 0, band.y + band.amp);
    grad.addColorStop(0, `hsla(${band.hue}, 90%, 60%, 0)`);
    grad.addColorStop(0.5, `hsla(${band.hue}, 90%, 60%, ${0.25 + mood * 0.25})`);
    grad.addColorStop(1, `hsla(${band.hue}, 90%, 60%, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, band.y);
    for (let x = 0; x <= w; x += 20) {
      const y = band.y + Math.sin(x * 0.01 + band.phase) * band.amp * 0.5;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, band.y + band.amp);
    ctx.lineTo(0, band.y + band.amp);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawCaustics(ctx, w, h, theme, state) {
  for (const c of state.caustics) {
    c.phase += 0.02;
    const alpha = 0.03 + Math.abs(Math.sin(c.phase)) * 0.05;
    const grad = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r);
    grad.addColorStop(0, `rgba(140,240,255,${alpha})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(c.x - c.r, c.y - c.r, c.r * 2, c.r * 2);
  }
}

function drawBubbles(ctx, w, h, theme, state) {
  for (const b of state.bubbles) {
    b.y -= b.speed;
    b.x += Math.sin(b.phase + state.time * 0.02) * 0.5;
    if (b.y < -10) { b.y = h + 10; b.x = Math.random() * w; }
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(160,240,255,0.35)';
    ctx.fillStyle = 'rgba(160,240,255,0.08)';
    ctx.lineWidth = 1;
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawRain(ctx, w, h, theme, state, mood) {
  ctx.strokeStyle = `rgba(180,210,255,${0.3 + mood * 0.3})`;
  ctx.lineWidth = 1;
  for (const d of state.rainDrops) {
    d.y += d.vy;
    d.x += d.vx;
    if (d.y > h) { d.y = -20; d.x = Math.random() * w * 1.5 - w * 0.25; }
    ctx.beginPath();
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x + d.vx, d.y + d.len);
    ctx.stroke();
  }
}

function drawLightning(ctx, w, h, theme, state, mood) {
  // Trigger occasional strike; more often when mood high
  if (state.lightning.active <= 0 && Math.random() < 0.003 + mood * 0.005) {
    state.lightning.active = 8;
    state.lightning.flashAlpha = 0.7;
    state.lightning.x = 50 + Math.random() * (w - 100);
    const path = [{ x: state.lightning.x, y: 0 }];
    let cy = 0;
    let cx = state.lightning.x;
    while (cy < h * 0.55) {
      cx += (Math.random() - 0.5) * 40;
      cy += 20 + Math.random() * 30;
      path.push({ x: cx, y: cy });
    }
    state.lightning.path = path;
  }
  if (state.lightning.flashAlpha > 0) {
    ctx.fillStyle = `rgba(200,220,255,${state.lightning.flashAlpha})`;
    ctx.fillRect(0, 0, w, h);
    state.lightning.flashAlpha *= 0.6;
  }
  if (state.lightning.active > 0) {
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2 + Math.random() * 1.5;
    ctx.shadowBlur = 20;
    ctx.shadowColor = '#88ccff';
    ctx.beginPath();
    const p = state.lightning.path;
    ctx.moveTo(p[0].x, p[0].y);
    for (let i = 1; i < p.length; i++) ctx.lineTo(p[i].x, p[i].y);
    ctx.stroke();
    ctx.restore();
    state.lightning.active -= 1;
  }
}

function drawEmbers(ctx, w, h, theme, state, mood) {
  const speedMul = 1 + mood * 1.5;
  for (const e of state.embers) {
    e.y += e.vy * speedMul;
    e.x += e.vx + Math.sin(state.time * 0.02 + e.y * 0.01) * 0.3;
    e.life -= 1;
    if (e.y < -10 || e.life <= 0) {
      e.y = h + 5;
      e.x = Math.random() * w;
      e.life = 200 + Math.random() * 200;
    }
    const alpha = Math.min(1, e.life / 100);
    ctx.save();
    ctx.shadowBlur = 8;
    ctx.shadowColor = '#ff8a3d';
    ctx.fillStyle = `rgba(255,150,80,${alpha * 0.9})`;
    ctx.fillRect(e.x, e.y, e.size, e.size);
    ctx.restore();
  }
}

function drawCorona(ctx, w, h, theme, state) {
  const cx = w / 2, cy = h * 0.35;
  // Main disk
  const r = 100 + Math.sin(state.time * 0.03) * 5;
  const grad = ctx.createRadialGradient(cx, cy, r * 0.3, cx, cy, r * 2);
  grad.addColorStop(0, 'rgba(255,240,180,0.9)');
  grad.addColorStop(0.4, 'rgba(255,150,50,0.5)');
  grad.addColorStop(1, 'rgba(255,80,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 2, 0, Math.PI * 2);
  ctx.fill();
  // Flares
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const f of state.coronaFlares) {
    f.phase += f.speed;
    const len = f.len * (0.8 + Math.sin(f.phase) * 0.2);
    const gx = cx + Math.cos(f.angle) * r;
    const gy = cy + Math.sin(f.angle) * r;
    const ex = cx + Math.cos(f.angle) * (r + len);
    const ey = cy + Math.sin(f.angle) * (r + len);
    const lgrad = ctx.createLinearGradient(gx, gy, ex, ey);
    lgrad.addColorStop(0, 'rgba(255,200,100,0.7)');
    lgrad.addColorStop(1, 'rgba(255,80,0,0)');
    ctx.strokeStyle = lgrad;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFog(ctx, w, h, theme, mood) {
  const bottomGrad = ctx.createLinearGradient(0, h * 0.4, 0, h);
  bottomGrad.addColorStop(0, 'rgba(0,0,0,0)');
  bottomGrad.addColorStop(1, withAlpha('#000000', 0.58 + mood * 0.12));
  ctx.fillStyle = bottomGrad;
  ctx.fillRect(0, 0, w, h);

  const vg = ctx.createRadialGradient(w / 2, h / 2, w * 0.32, w / 2, h / 2, w * 0.86);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, `rgba(0,0,0,${0.34 + mood * 0.22})`);
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(w * 0.6, h * 0.2, 0, w * 0.6, h * 0.2, w * 0.7);
  glow.addColorStop(0, withAlpha(theme.palette.accent2, 0.08));
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

export function drawBackground(ctx, w, h, theme, state, mood, timeTint) {
  state.time += 1;
  drawSkyGradient(ctx, w, h, theme);

  if (theme.hasVines) drawVines(ctx, w, h, theme, state, mood);
  if (theme.hasClouds) drawCloudBands(ctx, w, h, theme, state, mood);
  if (theme.hasFireflies) drawFireflies(ctx, w, h, theme, state, mood);
  if (theme.hasPetals) drawPetals(ctx, w, h, theme, state, mood);
  if (theme.hasStars) drawStars(ctx, w, h, theme, state, mood);
  if (theme.hasStormClouds) drawStormCloudLayer(ctx, w, h, theme, state, mood);
  if (theme.hasRain) drawRain(ctx, w, h, theme, state, mood);
  if (state.event?.type === 'storm') drawLightning(ctx, w, h, theme, state, mood);
  if (theme.hasCorona) drawCorona(ctx, w, h, theme, state);
  if (theme.hasSun) drawSun(ctx, w, h, theme, state);
  if (theme.hasGlowOrbs) drawMagicOrbs(ctx, w, h, theme, state, mood);
  if (theme.hasAurora) drawAurora(ctx, w, h, theme, state, mood);
  if (theme.hasCity) drawCity(ctx, w, h, theme, state, mood);
  if (theme.hasCaustics) drawCaustics(ctx, w, h, theme, state);
  if (theme.hasBubbles) drawBubbles(ctx, w, h, theme, state);
  if (theme.hasEmbers) drawEmbers(ctx, w, h, theme, state, mood);
  if (theme.hasOceanSurface) drawOceanSurface(ctx, w, h, theme, state, mood);
  if (theme.hasLavaGlow) drawGroundGlow(ctx, w, h, theme, state, mood);
  if (theme.ambient) drawAmbient(ctx, w, h, theme, state, mood);

  drawHorizonPlane(ctx, w, h, theme, state, mood);
  drawAtmosphericGlow(ctx, w, h, theme, state, mood);
  drawEventAura(ctx, w, h, theme, state, mood);
  if (theme.hasOceanSurface && theme.hasSun) drawSunReflection(ctx, w, h, theme, state, mood);
  drawFog(ctx, w, h, theme, mood);

  // Time-of-day tint overlay
  if (timeTint && timeTint.tint) {
    ctx.fillStyle = timeTint.tint;
    ctx.fillRect(0, 0, w, h);
  }
}

// Utilities
function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const s = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(s, 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}

function withAlpha(hex, a) {
  return `rgba(${hexToRgb(hex)},${a})`;
}
