const packWrapper = document.getElementById("packWrapper");
const booster = document.getElementById("booster");
const flashBurst = document.getElementById("flashBurst");
const reveal = document.getElementById("reveal");
const mainCanvas = document.getElementById("mainCanvas");
const mainCtx = mainCanvas.getContext("2d");
const fishCanvas = document.getElementById("fishCanvas");
const fishCtx = fishCanvas.getContext("2d");
const sakuraBg = document.getElementById("sakuraBg");
const sakuraCtx = sakuraBg.getContext("2d");
const musicToggle = document.getElementById("musicToggle");
const musicLabel = document.getElementById("musicLabel");

const YT_VIDEO_ID = "N1D9oUSjigQ";
let ytPlayer = null;
let ytReady = false;
let pendingPlay = false;
let isPlaying = false;

function updateMusicUI(playing) {
  isPlaying = playing;
  musicToggle.classList.toggle("playing", playing);
  musicLabel.textContent = playing ? "som" : "mudo";
}

function initYouTubePlayer() {
  if (ytPlayer || !window.YT || !window.YT.Player) return;
  ytPlayer = new window.YT.Player("ytPlayer", {
    height: "1",
    width: "1",
    videoId: YT_VIDEO_ID,
    playerVars: {
      autoplay: 0,
      controls: 0,
      disablekb: 1,
      fs: 0,
      loop: 1,
      modestbranding: 1,
      playsinline: 1,
      playlist: YT_VIDEO_ID,
      rel: 0
    },
    events: {
      onReady: () => {
        ytReady = true;
        if (pendingPlay) {
          pendingPlay = false;
          startMusic();
        }
      },
      onStateChange: (e) => {
        if (e.data === window.YT.PlayerState.PLAYING) {
          updateMusicUI(true);
        } else if (e.data === window.YT.PlayerState.PAUSED) {
          updateMusicUI(false);
        } else if (e.data === window.YT.PlayerState.ENDED) {
          ytPlayer.playVideo();
        }
      }
    }
  });
}

window.onYouTubeIframeAPIReady = initYouTubePlayer;
if (window.YT && window.YT.Player) {
  initYouTubePlayer();
}

function startMusic() {
  if (!ytReady || !ytPlayer) {
    pendingPlay = true;
    return;
  }
  try {
    ytPlayer.unMute();
    ytPlayer.setVolume(45);
    ytPlayer.playVideo();
    updateMusicUI(true);
  } catch {
    updateMusicUI(false);
  }
}

musicToggle.addEventListener("click", () => {
  if (!ytReady || !ytPlayer) return;
  if (isPlaying) {
    ytPlayer.pauseVideo();
    updateMusicUI(false);
  } else {
    ytPlayer.unMute();
    ytPlayer.setVolume(45);
    ytPlayer.playVideo();
    updateMusicUI(true);
  }
});

let bgW = 0;
let bgH = 0;
let bgTime = 0;
const petals = [];
const motes = [];

function initSakuraBg() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  bgW = window.innerWidth;
  bgH = window.innerHeight;
  sakuraBg.width = Math.round(bgW * dpr);
  sakuraBg.height = Math.round(bgH * dpr);
  sakuraCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

  if (petals.length === 0) {
    const petalCount = bgW < 640 ? 28 : 44;
    for (let i = 0; i < petalCount; i += 1) {
      const depth = 0.35 + Math.random() * 0.85;
      petals.push({
        x: Math.random() * bgW,
        y: Math.random() * bgH,
        size: (6 + Math.random() * 7) * depth,
        vx: (0.28 + Math.random() * 0.45) * depth,
        vy: (0.45 + Math.random() * 0.72) * depth,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.025,
        flip: Math.random() * Math.PI * 2,
        flipSpeed: 0.018 + Math.random() * 0.026,
        swayPhase: Math.random() * Math.PI * 2,
        swayAmp: 0.35 + Math.random() * 0.55,
        alpha: 0.22 + depth * 0.48,
        hue: Math.random()
      });
    }

    const moteCount = bgW < 640 ? 18 : 30;
    for (let i = 0; i < moteCount; i += 1) {
      motes.push({
        x: Math.random() * bgW,
        y: Math.random() * bgH,
        r: 0.8 + Math.random() * 1.6,
        vy: -0.12 - Math.random() * 0.22,
        vx: (Math.random() - 0.5) * 0.16,
        phase: Math.random() * Math.PI * 2,
        speed: 0.02 + Math.random() * 0.03
      });
    }
  }
}

function drawSakuraPetal(ctx, p) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  const scaleY = 0.38 + Math.abs(Math.cos(p.flip)) * 0.62;
  ctx.scale(1, scaleY);

  const s = p.size;
  const grad = ctx.createRadialGradient(0, -s * 0.15, s * 0.08, 0, 0, s);
  if (p.hue > 0.45) {
    grad.addColorStop(0, `rgba(255, 240, 247, ${p.alpha})`);
    grad.addColorStop(0.55, `rgba(248, 172, 204, ${p.alpha * 0.92})`);
    grad.addColorStop(1, `rgba(226, 118, 162, ${p.alpha * 0.65})`);
  } else {
    grad.addColorStop(0, `rgba(255, 228, 240, ${p.alpha})`);
    grad.addColorStop(0.6, `rgba(242, 146, 186, ${p.alpha * 0.88})`);
    grad.addColorStop(1, `rgba(198, 96, 142, ${p.alpha * 0.55})`);
  }

  ctx.shadowColor = `rgba(248, 152, 194, ${p.alpha * 0.55})`;
  ctx.shadowBlur = s > 9 ? 10 : 5;
  ctx.fillStyle = grad;

  ctx.beginPath();
  ctx.moveTo(0, s * 0.85);
  ctx.bezierCurveTo(-s * 0.85, s * 0.35, -s * 0.92, -s * 0.58, -s * 0.24, -s * 0.88);
  ctx.lineTo(0, -s * 0.56);
  ctx.lineTo(s * 0.24, -s * 0.88);
  ctx.bezierCurveTo(s * 0.92, -s * 0.58, s * 0.85, s * 0.35, 0, s * 0.85);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function renderSakuraBg() {
  sakuraCtx.clearRect(0, 0, bgW, bgH);
  bgTime += 0.012;

  const glowX = bgW * (0.5 + Math.sin(bgTime * 0.35) * 0.06);
  const glowY = bgH * (0.28 + Math.cos(bgTime * 0.28) * 0.04);
  const aura = sakuraCtx.createRadialGradient(glowX, glowY, 10, glowX, glowY, Math.max(bgW, bgH) * 0.65);
  aura.addColorStop(0, "rgba(244, 134, 182, 0.11)");
  aura.addColorStop(0.45, "rgba(154, 86, 142, 0.05)");
  aura.addColorStop(1, "rgba(13, 11, 18, 0)");
  sakuraCtx.fillStyle = aura;
  sakuraCtx.fillRect(0, 0, bgW, bgH);

  for (let i = 0; i < motes.length; i += 1) {
    const m = motes[i];
    m.x += m.vx + Math.sin(bgTime + m.phase) * 0.12;
    m.y += m.vy;
    m.phase += m.speed;

    if (m.y < -10) {
      m.y = bgH + 10;
      m.x = Math.random() * bgW;
    }
    if (m.x < -10) m.x = bgW + 10;
    if (m.x > bgW + 10) m.x = -10;

    const pulse = 0.18 + (0.5 + 0.5 * Math.sin(m.phase)) * 0.45;
    sakuraCtx.beginPath();
    sakuraCtx.fillStyle = `rgba(255, 210, 232, ${pulse})`;
    sakuraCtx.shadowColor = "rgba(255, 170, 210, 0.6)";
    sakuraCtx.shadowBlur = 8;
    sakuraCtx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
    sakuraCtx.fill();
  }
  sakuraCtx.shadowBlur = 0;

  const breeze = Math.sin(bgTime * 0.7) * 0.45;
  for (let i = 0; i < petals.length; i += 1) {
    const p = petals[i];
    p.x += p.vx + breeze + Math.sin(bgTime * 1.4 + p.swayPhase) * p.swayAmp;
    p.y += p.vy;
    p.rot += p.rotSpeed;
    p.flip += p.flipSpeed;

    if (p.y > bgH + 24) {
      p.y = -24;
      p.x = Math.random() * (bgW + 120) - 60;
    }
    if (p.x > bgW + 30) {
      p.x = -24;
    }
    if (p.x < -30) {
      p.x = bgW + 24;
    }

    drawSakuraPetal(sakuraCtx, p);
  }
}

const RAMP = " .,:;-=+*#%@$";

const MAIN_COLS = 96;
const MAIN_ROWS = 36;
const FISH_COLS = 52;
const FISH_ROWS = 16;

let mainCellW = 6.8;
let mainCellH = 11.2;
let fishCellW = 5.4;
let fishCellH = 9.0;

let rotY = 0;
let rotX = 0.2;
let fishRotY = 0;
let rosePhase = 0;
let autoSpin = true;
let dragging = false;
let lastX = 0;
let lastY = 0;
let running = false;

const lx = -0.38;
const ly = 0.56;
const lz = 0.74;
const lLen = Math.hypot(lx, ly, lz);
const lightX = lx / lLen;
const lightY = ly / lLen;
const lightZ = lz / lLen;

function setupCanvas(canvas, ctx, cols, rows, maxW) {
  const width = Math.min(window.innerWidth - 24, maxW);
  const cw = width / cols;
  const ch = cw * 1.62;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.round(cols * cw);
  const h = Math.round(rows * ch);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.font = `500 ${Math.max(7, ch * 0.92)}px "JetBrains Mono", monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  return [cw, ch];
}

function resizeAll() {
  [mainCellW, mainCellH] = setupCanvas(mainCanvas, mainCtx, MAIN_COLS, MAIN_ROWS, 680);
  [fishCellW, fishCellH] = setupCanvas(fishCanvas, fishCtx, FISH_COLS, FISH_ROWS, 320);
  initSakuraBg();
}

function sdSphere(px, py, pz, cx, cy, cz, r) {
  return Math.hypot(px - cx, py - cy, pz - cz) - r;
}

function sdEllipsoid(px, py, pz, cx, cy, cz, rx, ry, rz) {
  const x = (px - cx) / rx;
  const y = (py - cy) / ry;
  const z = (pz - cz) / rz;
  const k0 = Math.hypot(x, y, z);
  if (k0 === 0) return -Math.min(rx, ry, rz);
  const k1 = Math.hypot(x / rx, y / ry, z / rz);
  return (k0 * (k0 - 1)) / k1;
}

function sdCapsule(px, py, pz, ax, ay, az, bx, by, bz, r) {
  const pax = px - ax;
  const pay = py - ay;
  const paz = pz - az;
  const bax = bx - ax;
  const bay = by - ay;
  const baz = bz - az;
  const denom = bax * bax + bay * bay + baz * baz;
  const h = Math.max(0, Math.min(1, (pax * bax + pay * bay + paz * baz) / denom));
  return Math.hypot(pax - bax * h, pay - bay * h, paz - baz * h) - r;
}

function sdCylinder(px, py, pz, r, h, round) {
  const dx = Math.hypot(px, pz) - (r - round);
  const dy = Math.abs(py) - (h - round);
  const out = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
  const inside = Math.min(Math.max(dx, dy), 0);
  return out + inside - round;
}

function smin(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

function mapPokebola(x, y, z) {
  let d = sdSphere(x, y, z, 0, 0, 0, 0.92);
  const btnDist = Math.hypot(x, y);
  let mat = 20;

  if (z > 0.3 && btnDist < 0.27) {
    const btn = sdCylinder(x, z - 0.86, y, 0.25, 0.12, 0.04);
    d = Math.min(d, btn);
    mat = btnDist < 0.145 ? 23 : 22;
  } else if (Math.abs(y) < 0.09) {
    d += 0.018;
    mat = 22;
  } else if (y > 0) {
    mat = 20;
  } else {
    mat = 21;
  }

  return [d, mat];
}

function mapFish(x, y, z) {
  const body = sdEllipsoid(x, y, z, 0.08, 0, 0, 0.78, 0.38, 0.25);
  const tailTop = sdCapsule(x, y, z, -0.58, 0.03, 0, -1.04, 0.34, 0, 0.095);
  const tailBot = sdCapsule(x, y, z, -0.58, -0.03, 0, -1.04, -0.34, 0, 0.095);
  const tail = smin(tailTop, tailBot, 0.14);
  const dorsal = sdCapsule(x, y, z, 0.16, 0.3, 0, -0.22, 0.5, 0, 0.07);
  const finSide = sdCapsule(x, y, Math.abs(z), 0.12, -0.1, 0.2, -0.12, -0.24, 0.38, 0.055);

  let d = smin(body, tail, 0.1);
  let mat = 30;

  if (tail < body - 0.04) {
    mat = 31;
  }

  if (dorsal < d) {
    d = smin(d, dorsal, 0.06);
    if (dorsal < body) mat = 31;
  }

  if (finSide < d) {
    d = smin(d, finSide, 0.05);
    if (finSide < body) mat = 31;
  }

  const eye = sdSphere(x, y, Math.abs(z), 0.52, 0.1, 0.19, 0.075);
  if (eye < d) {
    d = eye;
    mat = 32;
  } else if (mat === 30 && y < -0.1) {
    mat = 33;
  }

  return [d, mat];
}

function getColor(mat) {
  switch (mat) {
    case 20: return [248, 118, 158];
    case 21: return [245, 240, 246];
    case 22: return [74, 64, 92];
    case 23: return [255, 255, 255];
    case 30: return [255, 146, 114];
    case 31: return [255, 188, 160];
    case 32: return [46, 40, 58];
    case 33: return [248, 224, 214];
    default: return [244, 164, 192];
  }
}

function rotatePoint(x, y, z, cosY, sinY, cosX, sinX) {
  const y1 = y * cosX - z * sinX;
  const z1 = y * sinX + z * cosX;
  const x2 = x * cosY + z1 * sinY;
  const z2 = -x * sinY + z1 * cosY;
  return [x2, y1, z2];
}

function drawRose(ctx, cx, cy, scale, angleY, sway) {
  const zbuf = new Map();
  const cosY = Math.cos(angleY);
  const sinY = Math.sin(angleY);
  const tilt = 0.52;
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);

  function plot(x3, y3, z3, ch, r, g, b, glow) {
    const rx = x3 * cosY + z3 * sinY;
    const rz0 = -x3 * sinY + z3 * cosY;
    const ry = y3 * cosT - rz0 * sinT;
    const rz = y3 * sinT + rz0 * cosT;

    const sx = Math.round(cx + (rx + sway * 0.08) * scale);
    const sy = Math.round(cy - ry * scale * 0.62);
    if (sx < 0 || sx >= MAIN_COLS || sy < 0 || sy >= MAIN_ROWS) return;
    const key = sy * MAIN_COLS + sx;
    const prev = zbuf.get(key);
    if (prev && prev.z > rz) return;
    zbuf.set(key, { z: rz, ch, r, g, b, glow, sx, sy });
  }

  for (let i = 0; i < 180; i += 1) {
    const t = i / 180;
    const theta = t * Math.PI * 10;
    const radius = 0.1 + 0.72 * Math.pow(t, 0.78);
    const wave = 1 + 0.24 * Math.sin(5 * theta + t * 4);
    const rr = radius * wave;
    const x = rr * Math.cos(theta);
    const z = rr * Math.sin(theta);
    const y = 0.42 - 0.34 * Math.pow(t, 0.85) + 0.09 * Math.sin(5 * theta);

    const lum = Math.min(1, 0.35 + (1 - t) * 0.45 + Math.max(0, Math.sin(theta + angleY)) * 0.3);
    const ch = RAMP[Math.min(RAMP.length - 1, Math.max(2, Math.floor(lum * (RAMP.length - 1))))];
    const r = Math.min(255, Math.round(235 + lum * 20));
    const g = Math.min(255, Math.round(78 + lum * 95));
    const b = Math.min(255, Math.round(126 + lum * 75));
    plot(x, y, z, ch, r, g, b, true);
  }

  for (let s = 0; s <= 18; s += 1) {
    const k = s / 18;
    const sx = Math.sin(k * 1.4) * 0.08;
    const sy = -0.05 - k * 1.15;
    plot(sx, sy, 0, "|", 110, 210, 145, false);
  }

  for (let l = 1; l <= 9; l += 1) {
    const k = l / 9;
    plot(0.06 + k * 0.42, -0.56 + Math.sin(k * Math.PI) * 0.14, 0.05, "~", 122, 224, 156, false);
    plot(-0.06 - k * 0.4, -0.78 + Math.sin(k * Math.PI) * 0.14, -0.05, "~", 110, 206, 144, false);
  }

  for (const cell of zbuf.values()) {
    ctx.shadowColor = cell.glow ? "rgba(255, 130, 178, 0.7)" : "rgba(110, 220, 150, 0.35)";
    ctx.shadowBlur = cell.glow ? 8 : 4;
    ctx.fillStyle = `rgb(${cell.r},${cell.g},${cell.b})`;
    ctx.fillText(cell.ch, (cell.sx + 0.5) * mainCellW, (cell.sy + 0.5) * mainCellH);
  }
  ctx.shadowBlur = 0;
}

function renderMainScene() {
  mainCtx.clearRect(0, 0, mainCanvas.width, mainCanvas.height);

  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  const cosX = Math.cos(rotX);
  const sinX = Math.sin(rotX);

  const aspect = (MAIN_COLS * mainCellW) / (MAIN_ROWS * mainCellH);
  const camZ = 3.1;

  for (let row = 0; row < MAIN_ROWS; row += 1) {
    const ny = (0.5 - (row + 0.5) / MAIN_ROWS) * 2;
    for (let col = 22; col < MAIN_COLS - 22; col += 1) {
      const nx = ((col + 0.5) / MAIN_COLS - 0.5) * 2 * aspect;
      const rLen = Math.hypot(nx, ny, -1.9);
      const rdx = nx / rLen;
      const rdy = ny / rLen;
      const rdz = -1.9 / rLen;

      let t = 0.8;
      let hit = false;
      let mat = 20;
      let hx = 0;
      let hy = 0;
      let hz = 0;

      for (let step = 0; step < 24; step += 1) {
        const wx = rdx * t;
        const wy = rdy * t;
        const wz = camZ + rdz * t;
        const [px, py, pz] = rotatePoint(wx, wy, wz, cosY, sinY, cosX, sinX);
        const res = mapPokebola(px, py, pz);
        if (res[0] < 0.012) {
          hit = true;
          mat = res[1];
          hx = px;
          hy = py;
          hz = pz;
          break;
        }
        t += res[0];
        if (t > 4.8) break;
      }

      if (!hit) continue;

      const e = 0.008;
      const gx = mapPokebola(hx + e, hy, hz)[0] - mapPokebola(hx - e, hy, hz)[0];
      const gy = mapPokebola(hx, hy + e, hz)[0] - mapPokebola(hx, hy - e, hz)[0];
      const gz = mapPokebola(hx, hy, hz + e)[0] - mapPokebola(hx, hy, hz - e)[0];
      const gLen = Math.hypot(gx, gy, gz) || 1;
      const snx = gx / gLen;
      const sny = gy / gLen;
      const snz = gz / gLen;

      const [rLx, rLy, rLz] = rotatePoint(lightX, lightY, lightZ, cosY, sinY, cosX, sinX);
      const diff = Math.max(0, snx * rLx + sny * rLy + snz * rLz);

      const [rVx, rVy, rVz] = rotatePoint(-rdx, -rdy, -rdz, cosY, sinY, cosX, sinX);
      const hxL = rLx + rVx;
      const hyL = rLy + rVy;
      const hzL = rLz + rVz;
      const hLen = Math.hypot(hxL, hyL, hzL) || 1;
      const spec = Math.pow(Math.max(0, (snx * hxL + sny * hyL + snz * hzL) / hLen), 16);

      const lum = Math.min(1, 0.18 + diff * 0.72 + spec * 0.46);
      const charIdx = Math.min(RAMP.length - 1, Math.max(1, Math.floor(lum * (RAMP.length - 1))));
      const ch = RAMP[charIdx];

      const [br, bg, bb] = getColor(mat);
      const shade = 0.45 + lum * 0.65;
      const cr = Math.min(255, Math.round(br * shade + spec * 80));
      const cg = Math.min(255, Math.round(bg * shade + spec * 80));
      const cb = Math.min(255, Math.round(bb * shade + spec * 80));

      mainCtx.shadowColor = mat === 20 || mat === 23 ? "rgba(255, 160, 200, 0.45)" : "transparent";
      mainCtx.shadowBlur = mat === 23 ? 10 : mat === 20 ? 5 : 0;
      mainCtx.fillStyle = `rgb(${cr},${cg},${cb})`;
      mainCtx.fillText(ch, (col + 0.5) * mainCellW, (row + 0.5) * mainCellH);
    }
  }
  mainCtx.shadowBlur = 0;

  const sway = Math.sin(rosePhase * 1.1);
  drawRose(mainCtx, 13.5, 16.5, 12.2, rosePhase * 0.7, sway);
  drawRose(mainCtx, MAIN_COLS - 13.5, 16.5, 12.2, -rosePhase * 0.7 + 1.2, -sway);
}

function renderFishScene() {
  fishCtx.clearRect(0, 0, fishCanvas.width, fishCanvas.height);

  const cosY = Math.cos(fishRotY);
  const sinY = Math.sin(fishRotY);
  const fx = 0.14;
  const cosX = Math.cos(fx);
  const sinX = Math.sin(fx);

  const aspect = (FISH_COLS * fishCellW) / (FISH_ROWS * fishCellH);
  const camZ = 3.0;

  for (let row = 0; row < FISH_ROWS; row += 1) {
    const ny = (0.5 - (row + 0.5) / FISH_ROWS) * 2;
    for (let col = 0; col < FISH_COLS; col += 1) {
      const nx = ((col + 0.5) / FISH_COLS - 0.5) * 2 * aspect;
      const rLen = Math.hypot(nx, ny, -2.05);
      const rdx = nx / rLen;
      const rdy = ny / rLen;
      const rdz = -2.05 / rLen;

      let t = 0.9;
      let hit = false;
      let mat = 30;
      let hx = 0;
      let hy = 0;
      let hz = 0;

      for (let step = 0; step < 22; step += 1) {
        const wx = rdx * t;
        const wy = rdy * t;
        const wz = camZ + rdz * t;
        const [px, py, pz] = rotatePoint(wx, wy, wz, cosY, sinY, cosX, sinX);
        const swimZ = pz + Math.sin(fishRotY * 3.2 - px * 2.2) * 0.06 * Math.max(0, -px + 0.4);
        const res = mapFish(px, py, swimZ);
        if (res[0] < 0.014) {
          hit = true;
          mat = res[1];
          hx = px;
          hy = py;
          hz = swimZ;
          break;
        }
        t += res[0];
        if (t > 4.6) break;
      }

      if (!hit) continue;

      const e = 0.01;
      const gx = mapFish(hx + e, hy, hz)[0] - mapFish(hx - e, hy, hz)[0];
      const gy = mapFish(hx, hy + e, hz)[0] - mapFish(hx, hy - e, hz)[0];
      const gz = mapFish(hx, hy, hz + e)[0] - mapFish(hx, hy, hz - e)[0];
      const gLen = Math.hypot(gx, gy, gz) || 1;
      const snx = gx / gLen;
      const sny = gy / gLen;
      const snz = gz / gLen;

      const [rLx, rLy, rLz] = rotatePoint(lightX, lightY, lightZ, cosY, sinY, cosX, sinX);
      const diff = Math.max(0, snx * rLx + sny * rLy + snz * rLz);

      const lum = Math.min(1, 0.22 + diff * 0.78);
      const charIdx = Math.min(RAMP.length - 1, Math.max(1, Math.floor(lum * (RAMP.length - 1))));
      const ch = RAMP[charIdx];

      const [br, bg, bb] = getColor(mat);
      const shade = 0.48 + lum * 0.62;
      const cr = Math.min(255, Math.round(br * shade));
      const cg = Math.min(255, Math.round(bg * shade));
      const cb = Math.min(255, Math.round(bb * shade));

      fishCtx.shadowColor = "rgba(255, 165, 130, 0.45)";
      fishCtx.shadowBlur = 6;
      fishCtx.fillStyle = `rgb(${cr},${cg},${cb})`;
      fishCtx.fillText(ch, (col + 0.5) * fishCellW, (row + 0.5) * fishCellH);
    }
  }
  fishCtx.shadowBlur = 0;
}

function loop() {
  if (!running) return;
  renderSakuraBg();
  renderMainScene();
  renderFishScene();

  if (autoSpin && !dragging) {
    rotY += 0.02;
  }
  fishRotY += 0.028;
  rosePhase += 0.024;

  requestAnimationFrame(loop);
}

booster.addEventListener("pointermove", (e) => {
  if (booster.classList.contains("ripping")) return;
  const rect = booster.getBoundingClientRect();
  const rx = ((e.clientY - rect.top) / rect.height - 0.5) * -14;
  const ry = ((e.clientX - rect.left) / rect.width - 0.5) * 14;
  booster.style.transform = `perspective(700px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-6px)`;
});

booster.addEventListener("pointerleave", () => {
  if (booster.classList.contains("ripping")) return;
  booster.style.transform = "";
});

booster.addEventListener("click", () => {
  if (booster.classList.contains("ripping")) return;
  startMusic();
  booster.style.transform = "";
  booster.classList.add("ripping");

  setTimeout(() => {
    flashBurst.classList.add("active");
  }, 180);

  setTimeout(() => {
    packWrapper.classList.add("hidden");
    document.body.classList.add("opened");
    reveal.classList.remove("hidden");
    resizeAll();
    requestAnimationFrame(() => {
      reveal.classList.add("show");
      running = true;
      loop();
    });
  }, 620);
});

mainCanvas.addEventListener("pointerdown", (e) => {
  dragging = true;
  autoSpin = false;
  lastX = e.clientX;
  lastY = e.clientY;
  mainCanvas.setPointerCapture(e.pointerId);
});

mainCanvas.addEventListener("pointermove", (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;
  rotY -= dx * 0.012;
  rotX = Math.max(-0.9, Math.min(0.9, rotX - dy * 0.012));
  lastX = e.clientX;
  lastY = e.clientY;
});

function stopDrag() {
  if (!dragging) return;
  dragging = false;
  setTimeout(() => {
    if (!dragging) autoSpin = true;
  }, 1800);
}

mainCanvas.addEventListener("pointerup", stopDrag);
mainCanvas.addEventListener("pointercancel", stopDrag);

window.addEventListener("resize", () => {
  if (running) resizeAll();
});

const declineBtn = document.getElementById("declineBtn");
let lastFlee = 0;

function moveDeclineButton(pointerX, pointerY) {
  const now = Date.now();
  if (now - lastFlee < 120) return;
  lastFlee = now;

  const rect = declineBtn.getBoundingClientRect();
  if (!declineBtn.classList.contains("fleeing")) {
    declineBtn.style.left = `${rect.left}px`;
    declineBtn.style.top = `${rect.top}px`;
    declineBtn.classList.add("fleeing");
  }

  const pad = 20;
  const maxX = Math.max(pad, window.innerWidth - rect.width - pad);
  const maxY = Math.max(pad, window.innerHeight - rect.height - pad);

  let nextX = pad + Math.random() * (maxX - pad);
  let nextY = pad + Math.random() * (maxY - pad);

  for (let i = 0; i < 8; i += 1) {
    const cx = nextX + rect.width / 2;
    const cy = nextY + rect.height / 2;
    if (Math.hypot(cx - pointerX, cy - pointerY) > 140) break;
    nextX = pad + Math.random() * (maxX - pad);
    nextY = pad + Math.random() * (maxY - pad);
  }

  requestAnimationFrame(() => {
    declineBtn.style.left = `${Math.round(nextX)}px`;
    declineBtn.style.top = `${Math.round(nextY)}px`;
  });
}

document.addEventListener("pointermove", (e) => {
  if (reveal.classList.contains("hidden")) return;
  const rect = declineBtn.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const dist = Math.hypot(e.clientX - cx, e.clientY - cy);
  if (dist < 85) {
    moveDeclineButton(e.clientX, e.clientY);
  }
});

declineBtn.addEventListener("pointerenter", (e) => {
  moveDeclineButton(e.clientX, e.clientY);
});

declineBtn.addEventListener("click", (e) => {
  e.preventDefault();
  moveDeclineButton(e.clientX, e.clientY);
});
