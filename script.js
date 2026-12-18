const canvasWrap = document.getElementById("canvasWrap");
const canvas = document.getElementById("roseCanvas");
const ctx = canvas.getContext("2d");
const greeting = document.getElementById("greeting");
const poem = document.getElementById("poem");

// Máscara em baixa resolução: 1 pixel = 1 caractere da grade
const maskCanvas = document.createElement("canvas");
const mctx = maskCanvas.getContext("2d", { willReadFrequently: true });

// Texto de fundo bem sutil, pré-renderizado
const bgCanvas = document.createElement("canvas");
const bgCtx = bgCanvas.getContext("2d");

const WORDS = [
  "linda", "incrível", "especial", "encantadora", "inteligente", "atenciosa",
  "gentil", "doce", "única", "maravilhosa", "radiante", "brilhante",
  "sorriso lindo", "fascinante", "carinhosa", "inspiradora", "olhar lindo",
  "extraordinária", "admirável", "elegante", "adorável", "iluminada",
  "divertida", "talentosa", "a melhor dev de pelotas", "gabriela", "perfeita"
];

// Cena lógica (a rosa é desenhada nessas coordenadas, sem zoom)
const SCENE_W = 640;
const SCENE_H = 920;

// Linha do tempo mais ágil (segundos)
const T = {
  stem: [0.15, 3.2],
  leafL: [1.55, 3.35],
  leafR: [2.05, 3.8],
  bud: [2.75, 4.6],
  bloom: [4.4, 10.0]
};

let fontSize = 9;
let charW = 5.4;
let rowH = 9.5;
let cols = 0;
let rows = 0;
let width = 0;
let height = 0;
let dpr = 1;
let sceneScale = 1;
let sceneX = 0;
let sceneY = 0;
let gridOffsetX = 0;
let gridOffsetY = 0;
let stream = "";

let timer, vis, flash, colR, colG, colB, jitter;

// Partículas de brilho flutuantes
const SPARK_CHARS = ["·", "✦", "*", "·", "+"];
const sparks = [];
const glints = [];

let startTime = 0;
let lastNow = 0;
let nextGlintAt = 0.8;
let nextSparkAt = 0.5;
let greetingShown = false;
let poemShown = false;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeOutQuart = (t) => 1 - Math.pow(1 - t, 4);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const phase = (e, [a, b]) => clamp01((e - a) / (b - a));
const rad = (deg) => (deg * Math.PI) / 180;

function sceneToScreen(sx, sy) {
  return {
    x: sceneX + sx * sceneScale,
    y: sceneY + sy * sceneScale
  };
}

function buildStream(length) {
  let s = "";
  let i = 0;
  while (s.length < length) {
    s += WORDS[(i * 7 + (i >> 2)) % WORDS.length] + " ";
    i += 1;
  }
  return s;
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvasWrap.getBoundingClientRect();
  width = Math.max(1, Math.round(rect.width));
  height = Math.max(1, Math.round(rect.height));
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Grade um pouco mais fina para dar bastante detalhe à rosa
  fontSize = width < 520 ? 8 : 9;
  ctx.font = `400 ${fontSize}px "JetBrains Mono", monospace`;
  charW = ctx.measureText("M").width;
  rowH = Math.round(fontSize * 1.08);

  cols = Math.ceil(width / charW);
  rows = Math.ceil(height / rowH);
  gridOffsetX = (width - cols * charW) / 2;
  gridOffsetY = (height - rows * rowH) / 2;

  sceneScale = Math.min(width / SCENE_W, height / SCENE_H) * 0.96;
  sceneX = (width - SCENE_W * sceneScale) / 2;
  sceneY = (height - SCENE_H * sceneScale) / 2;

  maskCanvas.width = cols;
  maskCanvas.height = rows;

  stream = buildStream(cols * rows + 64);

  const n = cols * rows;
  timer = new Float32Array(n);
  vis = new Float32Array(n);
  flash = new Float32Array(n);
  colR = new Float32Array(n);
  colG = new Float32Array(n);
  colB = new Float32Array(n);
  jitter = new Float32Array(n);
  for (let i = 0; i < n; i += 1) jitter[i] = Math.random();

  drawBackgroundText();
}

function drawBackgroundText() {
  bgCanvas.width = canvas.width;
  bgCanvas.height = canvas.height;
  bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  bgCtx.clearRect(0, 0, width, height);
  bgCtx.font = `400 ${fontSize}px "JetBrains Mono", monospace`;
  bgCtx.textBaseline = "top";
  bgCtx.fillStyle = "rgba(255, 206, 222, 0.048)";
  for (let r = 0; r < rows; r += 1) {
    bgCtx.fillText(stream.substr(r * cols, cols), gridOffsetX, gridOffsetY + r * rowH);
  }
}

/* ---------- desenho detalhado da rosa (na máscara) ---------- */

const STEM_B = { x: 320, y: 912 };
const STEM_C = { x: 274, y: 650 };
const STEM_T = { x: 320, y: 356 };
const FLOWER = { x: 320, y: 334 };

function stemPoint(t, sway = 0) {
  const a = 1 - t;
  const x = a * a * STEM_B.x + 2 * a * t * STEM_C.x + t * t * STEM_T.x + sway * t * t;
  const y = a * a * STEM_B.y + 2 * a * t * STEM_C.y + t * t * STEM_T.y;
  return { x, y };
}

function drawThorn(c, x, y, dir, scale) {
  if (scale <= 0.05) return;
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.beginPath();
  c.moveTo(0, -10);
  c.quadraticCurveTo(dir * 16, -5, dir * 24, 5);
  c.quadraticCurveTo(dir * 11, 5.5, 0, 10.5);
  c.closePath();
  const g = c.createLinearGradient(0, 0, dir * 24, 4);
  g.addColorStop(0, "#4f4a3c");
  g.addColorStop(0.55, "#874e58");
  g.addColorStop(1, "#c47c88");
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = "#d99aa5";
  c.lineWidth = 1.6;
  c.stroke();
  c.restore();
}

function drawStem(c, s, sway) {
  if (s <= 0) return;
  c.lineCap = "round";
  c.lineJoin = "round";

  const steps = 48;
  // Sombra externa suave do caule
  c.beginPath();
  for (let i = 0; i <= steps; i += 1) {
    const p = stemPoint((i / steps) * s, sway);
    if (i === 0) c.moveTo(p.x - 1, p.y);
    else c.lineTo(p.x - 1, p.y);
  }
  c.strokeStyle = "#1a4224";
  c.lineWidth = 13;
  c.stroke();

  // Corpo verde do caule (tom mais sereno)
  c.beginPath();
  for (let i = 0; i <= steps; i += 1) {
    const p = stemPoint((i / steps) * s, sway);
    if (i === 0) c.moveTo(p.x, p.y);
    else c.lineTo(p.x, p.y);
  }
  c.strokeStyle = "#317041";
  c.lineWidth = 9.5;
  c.stroke();

  // Brilho lateral bem discreto
  c.beginPath();
  for (let i = 0; i <= steps; i += 1) {
    const p = stemPoint((i / steps) * s, sway);
    if (i === 0) c.moveTo(p.x + 2.8, p.y);
    else c.lineTo(p.x + 2.8, p.y);
  }
  c.strokeStyle = "#5c9e64";
  c.lineWidth = 2.4;
  c.stroke();

  // Espinhos visíveis e elegantes alternados ao longo do caule (acima do texto)
  const thorns = [
    { at: 0.27, dir: -1, sz: 0.95 },
    { at: 0.36, dir: 1, sz: 1.0 },
    { at: 0.46, dir: -1, sz: 0.95 },
    { at: 0.51, dir: 1, sz: 0.9 },
    { at: 0.65, dir: -1, sz: 0.92 },
    { at: 0.74, dir: 1, sz: 0.88 },
    { at: 0.82, dir: -1, sz: 0.82 }
  ];
  for (const th of thorns) {
    if (s <= th.at) continue;
    const tk = easeOut(clamp01((s - th.at) / 0.16)) * th.sz;
    const p = stemPoint(th.at, sway);
    drawThorn(c, p.x + th.dir * 4.5, p.y, th.dir, tk);
  }
}

function drawDetailedLeaf(c, x, y, ang, len, wid) {
  if (len <= 1) return;
  c.save();
  c.translate(x, y);
  c.rotate(ang);

  // Metade superior (mais iluminada)
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(len * 0.28, -wid * 0.85, len * 0.72, -wid * 0.68, len, 0);
  c.lineTo(0, 0);
  const gTop = c.createLinearGradient(0, 0, len, 0);
  gTop.addColorStop(0, "#2f7841");
  gTop.addColorStop(0.6, "#55b064");
  gTop.addColorStop(1, "#8ce093");
  c.fillStyle = gTop;
  c.fill();

  // Metade inferior (mais sombreada)
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(len * 0.28, wid * 0.85, len * 0.72, wid * 0.68, len, 0);
  c.lineTo(0, 0);
  const gBot = c.createLinearGradient(0, 0, len, 0);
  gBot.addColorStop(0, "#1c4d29");
  gBot.addColorStop(0.65, "#337843");
  gBot.addColorStop(1, "#5ca867");
  c.fillStyle = gBot;
  c.fill();

  // Borda luminosa sutil
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(len * 0.28, -wid * 0.85, len * 0.72, -wid * 0.68, len, 0);
  c.strokeStyle = "#9ef0a5";
  c.lineWidth = 1.8;
  c.stroke();

  // Nervura central
  c.beginPath();
  c.moveTo(2, 0);
  c.quadraticCurveTo(len * 0.5, -wid * 0.04, len * 0.94, 0);
  c.strokeStyle = "#163b1f";
  c.lineWidth = 2.6;
  c.stroke();

  // Nervuras secundárias
  c.strokeStyle = "rgba(20, 58, 30, 0.72)";
  c.lineWidth = 1.5;
  for (let i = 1; i <= 4; i += 1) {
    const f = i * 0.19;
    const vx = len * f;
    const span = wid * 0.42 * Math.sin(f * Math.PI);
    c.beginPath();
    c.moveTo(vx, 0);
    c.quadraticCurveTo(vx + len * 0.08, -span * 0.55, vx + len * 0.15, -span);
    c.moveTo(vx, 0);
    c.quadraticCurveTo(vx + len * 0.08, span * 0.55, vx + len * 0.15, span);
    c.stroke();
  }

  c.restore();
}

function drawLeafSprig(c, x, y, baseAng, k, size) {
  if (k <= 0.01) return;
  const e = easeOutQuart(k);
  const stemLen = 36 * size * e;
  const ex = x + Math.cos(baseAng) * stemLen;
  const ey = y + Math.sin(baseAng) * stemLen;

  // Galhinho
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(ex, ey);
  c.strokeStyle = "#3a874c";
  c.lineWidth = 4.2 * size;
  c.lineCap = "round";
  c.stroke();

  // Folíolo principal
  drawDetailedLeaf(c, ex, ey, baseAng, 118 * size * e, 44 * size * e);

  // Dois folíolos laterais menores
  const sub = easeOut(clamp01((k - 0.25) / 0.75));
  if (sub > 0.01) {
    const mx = lerp(x, ex, 0.58);
    const my = lerp(y, ey, 0.58);
    drawDetailedLeaf(c, mx, my, baseAng - rad(48), 72 * size * sub, 28 * size * sub);
    drawDetailedLeaf(c, mx, my, baseAng + rad(48), 72 * size * sub, 28 * size * sub);
  }
}

function drawLeaves(c, s, kL, kR, sway) {
  if (s >= 0.34 && kL > 0) {
    const p = stemPoint(0.34, sway);
    drawLeafSprig(c, p.x, p.y, rad(-150), kL, 1.04);
  }
  if (s >= 0.58 && kR > 0) {
    const p = stemPoint(0.58, sway);
    drawLeafSprig(c, p.x, p.y, rad(-30), kR, 0.92);
  }
}

function drawSepal(c, x, y, ang, len, wid) {
  if (len <= 1) return;
  c.save();
  c.translate(x, y);
  c.rotate(ang);
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(len * 0.25, -wid, len * 0.65, -wid * 0.45, len, 0);
  c.bezierCurveTo(len * 0.65, wid * 0.45, len * 0.25, wid, 0, 0);
  const g = c.createLinearGradient(0, 0, len, 0);
  g.addColorStop(0, "#245c31");
  g.addColorStop(0.65, "#4c9e5b");
  g.addColorStop(1, "#82d48a");
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = "#163b1f";
  c.lineWidth = 1.6;
  c.stroke();
  c.restore();
}

// 5 camadas ricas de pétalas para uma rosa bem detalhada
const LAYERS = [
  {
    n: 6, offset: 0, spread: 10, delay: 0.0,
    closedL: 92, closedW: 72, openL: 186, openW: 182,
    cIn: "#3b0311", cMid: "#9c193a", cOut: "#e0486c", rim: "#ff9eb6"
  },
  {
    n: 6, offset: 30, spread: 8.5, delay: 0.12,
    closedL: 84, closedW: 62, openL: 148, openW: 150,
    cIn: "#4a0516", cMid: "#b51f45", cOut: "#f05c80", rim: "#ffb8ca"
  },
  {
    n: 5, offset: 18, spread: 7, delay: 0.24,
    closedL: 74, closedW: 52, openL: 112, openW: 118,
    cIn: "#59071c", cMid: "#c92851", cOut: "#fa7394", rim: "#ffccd9"
  },
  {
    n: 5, offset: 44, spread: 5.5, delay: 0.36,
    closedL: 64, closedW: 42, openL: 80, openW: 88,
    cIn: "#690b24", cMid: "#db3560", cOut: "#ff8ca9", rim: "#ffe0e8"
  },
  {
    n: 4, offset: 22, spread: 4, delay: 0.48,
    closedL: 52, closedW: 32, openL: 52, openW: 60,
    cIn: "#78102b", cMid: "#e84872", cOut: "#ffa6bd", rim: "#fff0f4"
  }
];

function drawPetal(c, bx, by, ang, L, W, sq, layer, openFrac) {
  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  const px = -dy;
  const py = dx;
  const P = (a, b) => [bx + dx * a + px * b, by + (dy * a + py * b) * sq];

  // Borda levemente ondulada / coração típico de pétala de rosa
  const dip = L * (0.04 + 0.03 * openFrac);
  const p0 = P(0, 0);
  const l1 = P(L * 0.24, W * 0.56);
  const l2 = P(L * 0.88, W * 0.68);
  const lShoulder = P(L * 1.02, W * 0.24);
  const tip = P(L - dip, 0);
  const rShoulder = P(L * 1.02, -W * 0.24);
  const r2 = P(L * 0.88, -W * 0.68);
  const r1 = P(L * 0.24, -W * 0.56);

  c.beginPath();
  c.moveTo(p0[0], p0[1]);
  c.bezierCurveTo(l1[0], l1[1], l2[0], l2[1], lShoulder[0], lShoulder[1]);
  c.quadraticCurveTo(P(L * 1.04, W * 0.1)[0], P(L * 1.04, W * 0.1)[1], tip[0], tip[1]);
  c.quadraticCurveTo(P(L * 1.04, -W * 0.1)[0], P(L * 1.04, -W * 0.1)[1], rShoulder[0], rShoulder[1]);
  c.bezierCurveTo(r2[0], r2[1], r1[0], r1[1], p0[0], p0[1]);
  c.closePath();

  const g = c.createRadialGradient(bx, by, 0, bx, by, Math.max(2, L * 1.05));
  g.addColorStop(0, layer.cIn);
  g.addColorStop(0.55, layer.cMid);
  g.addColorStop(1, layer.cOut);
  c.fillStyle = g;
  c.fill();

  // Contorno escuro para separar bem as camadas de pétalas
  c.strokeStyle = "#26020b";
  c.lineWidth = 3.2;
  c.stroke();

  // Nervuras sutis dentro da pétala para textura na grade
  c.strokeStyle = "rgba(45, 2, 14, 0.28)";
  c.lineWidth = 1.6;
  for (const offset of [-0.22, 0, 0.22]) {
    const mid = P(L * 0.55, W * offset * 0.7);
    const end = P(L * 0.88, W * offset);
    c.beginPath();
    c.moveTo(p0[0], p0[1]);
    c.quadraticCurveTo(mid[0], mid[1], end[0], end[1]);
    c.stroke();
  }

  // Borda superior clara/iluminada (dobra da pétala)
  c.beginPath();
  c.moveTo(l2[0], l2[1]);
  c.quadraticCurveTo(lShoulder[0], lShoulder[1], tip[0], tip[1]);
  c.quadraticCurveTo(rShoulder[0], rShoulder[1], r2[0], r2[1]);
  c.strokeStyle = layer.rim;
  c.lineWidth = 3.4;
  c.lineCap = "round";
  c.stroke();
}

function drawFlower(c, bud, open, sway) {
  if (bud <= 0) return;
  const g = lerp(0.28, 1, easeOutQuart(bud));

  c.save();
  c.translate(FLOWER.x + sway, FLOWER.y);
  c.scale(g, g);

  // Sépalas verdes
  const sepals = [
    [-150, -210], [-122, -168], [-90, -90], [-58, -12], [-30, 30]
  ];
  const so = clamp01(open / 0.55);
  for (const [a0, a1] of sepals) {
    const a = rad(lerp(a0, a1, easeInOut(so)));
    drawSepal(c, 0, 26, a, 70, 17);
  }

  const baseY = 20 * (1 - open);

  for (const layer of LAYERS) {
    const o = easeInOut(clamp01((open - layer.delay) / (1 - layer.delay - 0.04)));
    const sq = lerp(1, 0.64, o);
    const L = lerp(layer.closedL, layer.openL, o);
    const W = lerp(layer.closedW, layer.openW, o);
    const mid = (layer.n - 1) / 2;

    const petals = [];
    for (let i = 0; i < layer.n; i += 1) {
      const closedA = -90 + (i - mid) * layer.spread;
      const openA = -90 + layer.offset + (i - mid) * (360 / layer.n);
      petals.push(rad(lerp(closedA, openA, o)));
    }
    petals.sort((a, b) => Math.sin(a) - Math.sin(b));
    for (const a of petals) {
      drawPetal(c, 0, baseY, a, L, W, sq, layer, o);
    }
  }

  // Miolo em espiral detalhado
  const rc = lerp(16, 36, open);
  const my = baseY * 0.45;
  c.beginPath();
  c.ellipse(0, my, rc, rc * lerp(1.5, 0.72, open), 0, 0, Math.PI * 2);
  const cg = c.createRadialGradient(0, my, 0, 0, my, rc * 1.4);
  cg.addColorStop(0, "#5c061d");
  cg.addColorStop(0.55, "#b81f49");
  cg.addColorStop(1, "#3d0312");
  c.fillStyle = cg;
  c.fill();

  if (open > 0.04) {
    const sa = clamp01((open - 0.04) / 0.45);
    c.globalAlpha = sa;

    // Espiral escura (profundidade)
    c.beginPath();
    const turns = Math.PI * 6.5;
    for (let t = 0; t <= turns; t += 0.1) {
      const r = rc * 0.96 * (t / turns);
      const x = Math.cos(t + 0.5) * r;
      const y = Math.sin(t + 0.5) * r * 0.72 + my;
      if (t === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.strokeStyle = "#2b020d";
    c.lineWidth = 4.2;
    c.stroke();

    // Espiral luminosa (bordas enroladas do miolo)
    c.beginPath();
    for (let t = 0; t <= turns; t += 0.1) {
      const r = rc * 0.94 * (t / turns);
      const x = Math.cos(t) * r;
      const y = Math.sin(t) * r * 0.72 + my;
      if (t === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.strokeStyle = "#ffdbe5";
    c.lineWidth = 2.8;
    c.stroke();
    c.globalAlpha = 1;
  }

  // Cálice (base verde arredondada conectando o caule ao botão)
  if (open < 0.85) {
    c.globalAlpha = 1 - clamp01((open - 0.45) / 0.4);
    c.beginPath();
    c.ellipse(0, 26, 20, 15, 0, 0, Math.PI * 2);
    const calG = c.createRadialGradient(-4, 22, 2, 0, 26, 22);
    calG.addColorStop(0, "#75c97e");
    calG.addColorStop(1, "#1e522b");
    c.fillStyle = calG;
    c.fill();
    c.globalAlpha = 1;
  }

  c.restore();
}

function drawScene(e, sway) {
  const s = easeInOut(phase(e, T.stem));
  const kL = phase(e, T.leafL);
  const kR = phase(e, T.leafR);
  const bud = phase(e, T.bud);
  const open = phase(e, T.bloom);

  mctx.setTransform(1, 0, 0, 1, 0, 0);
  mctx.clearRect(0, 0, cols, rows);
  mctx.setTransform(
    sceneScale / charW, 0,
    0, sceneScale / rowH,
    (sceneX - gridOffsetX) / charW,
    (sceneY - gridOffsetY) / rowH
  );

  drawStem(mctx, s, sway);
  drawLeaves(mctx, s, kL, kR, sway);
  drawFlower(mctx, bud, open, sway);
}

/* ---------- brilhos e partículas (no mesmo estilo) ---------- */

function drawStarGlint(x, y, size, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);

  // Halo suave
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 1.6);
  g.addColorStop(0, `rgba(255, 236, 242, ${(alpha * 0.5).toFixed(3)})`);
  g.addColorStop(0.4, `rgba(240, 115, 155, ${(alpha * 0.2).toFixed(3)})`);
  g.addColorStop(1, "rgba(240, 100, 145, 0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, size * 1.6, 0, Math.PI * 2);
  ctx.fill();

  // Cruz luminosa fina (4 pontas)
  ctx.strokeStyle = `rgba(255, 242, 246, ${(alpha * 0.72).toFixed(3)})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-size, 0);
  ctx.lineTo(size, 0);
  ctx.moveTo(0, -size);
  ctx.lineTo(0, size);
  ctx.stroke();

  ctx.restore();
}

function updateAndDrawEffects(e, dt, open, sway) {
  const fPos = sceneToScreen(FLOWER.x + sway, FLOWER.y);

  // Spawna cintilações delicadas apenas AO LADO da rosa (nunca por cima dela)
  if (e >= nextGlintAt && e > T.bud[0] + 0.4 && glints.length < 8) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const minRx = lerp(110, 215, easeOut(open)) * sceneScale;
    const extraX = (25 + Math.random() * 140) * sceneScale;
    const offsetY = (Math.random() - 0.35) * 320 * sceneScale;
    glints.push({
      x: fPos.x + side * (minRx + extraX),
      y: fPos.y + offsetY,
      age: 0,
      life: 0.9 + Math.random() * 1.1,
      size: 4.5 + Math.random() * 7.5
    });
    nextGlintAt = e + lerp(0.75, 0.45, open) + Math.random() * 0.45;
  }

  // Spawna partículas tipográficas/luminosas subindo suavemente nas laterais da rosa
  if (e >= nextSparkAt && sparks.length < 24) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const isUpper = e > T.bud[0] && Math.random() < 0.72;
    let sx, sy;
    if (isUpper) {
      const minRx = lerp(105, 210, open) * sceneScale;
      sx = fPos.x + side * (minRx + (20 + Math.random() * 160) * sceneScale);
      sy = fPos.y + (Math.random() - 0.25) * 260 * sceneScale;
    } else {
      const st = stemPoint(0.1 + Math.random() * 0.75 * phase(e, T.stem), sway);
      const p = sceneToScreen(st.x, st.y);
      sx = p.x + side * (95 + Math.random() * 150) * sceneScale;
      sy = p.y;
    }
    sparks.push({
      x: sx,
      y: sy,
      vx: side * (4 + Math.random() * 8),
      vy: -(12 + Math.random() * 20),
      age: 0,
      life: 1.6 + Math.random() * 1.8,
      ch: SPARK_CHARS[(Math.random() * SPARK_CHARS.length) | 0],
      rose: isUpper,
      phase: Math.random() * Math.PI * 2
    });
    nextSparkAt = e + lerp(0.4, 0.22, open);
  }

  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  // Desenha sparks
  ctx.font = `400 ${fontSize}px "JetBrains Mono", monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = sparks.length - 1; i >= 0; i -= 1) {
    const sp = sparks[i];
    sp.age += dt;
    if (sp.age >= sp.life) {
      sparks.splice(i, 1);
      continue;
    }
    sp.x += (sp.vx + Math.sin(e * 1.8 + sp.phase) * 5) * dt;
    sp.y += sp.vy * dt;
    const t = sp.age / sp.life;
    const a = Math.sin(t * Math.PI) * 0.36;
    ctx.fillStyle = sp.rose
      ? `rgba(255, 190, 212, ${a.toFixed(3)})`
      : `rgba(165, 240, 175, ${(a * 0.75).toFixed(3)})`;
    ctx.fillText(sp.ch, sp.x, sp.y);
  }

  // Desenha cintilações
  for (let i = glints.length - 1; i >= 0; i -= 1) {
    const gl = glints[i];
    gl.age += dt;
    if (gl.age >= gl.life) {
      glints.splice(i, 1);
      continue;
    }
    const t = gl.age / gl.life;
    const a = Math.sin(t * Math.PI);
    drawStarGlint(gl.x, gl.y, gl.size * (0.65 + 0.4 * a), a * 0.55);
  }

  ctx.restore();
}

/* ---------- loop principal ---------- */

function render(now) {
  if (!startTime) {
    startTime = now;
    lastNow = now;
  }
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;
  const e = (now - startTime) / 1000;

  const open = easeInOut(phase(e, T.bloom));
  const bud = phase(e, T.bud);
  const stemP = phase(e, T.stem);

  // Balanço bem leve após começar a abrir
  const sway = Math.sin(e * 0.85) * 4.5 * clamp01((e - T.bloom[0]) / 4);

  drawScene(e, sway);
  const data = mctx.getImageData(0, 0, cols, rows).data;

  // Fundo escuro + halo luminoso suave atrás da rosa
  ctx.fillStyle = "#070406";
  ctx.fillRect(0, 0, width, height);

  if (bud > 0.01) {
    const fPos = sceneToScreen(FLOWER.x + sway, FLOWER.y);
    const pulse = 1 + Math.sin(e * 1.4) * 0.03;
    const radius = lerp(80, 270, Math.max(bud * 0.35, open)) * sceneScale * pulse;
    const alpha = lerp(0.05, 0.16, Math.max(bud * 0.4, open));
    const halo = ctx.createRadialGradient(fPos.x, fPos.y, 0, fPos.x, fPos.y, radius);
    halo.addColorStop(0, `rgba(220, 52, 98, ${alpha.toFixed(3)})`);
    halo.addColorStop(0.5, `rgba(115, 16, 46, ${(alpha * 0.35).toFixed(3)})`);
    halo.addColorStop(1, "rgba(7, 4, 6, 0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, width, height);
  }

  if (stemP > 0.02) {
    const sMid = sceneToScreen(298, 620);
    const sHalo = ctx.createRadialGradient(sMid.x, sMid.y, 0, sMid.x, sMid.y, 180 * sceneScale);
    const sa = 0.025 * stemP;
    sHalo.addColorStop(0, `rgba(60, 140, 80, ${sa.toFixed(3)})`);
    sHalo.addColorStop(1, "rgba(7, 4, 6, 0)");
    ctx.fillStyle = sHalo;
    ctx.fillRect(0, 0, width, height);
  }

  ctx.drawImage(bgCanvas, 0, 0, width, height);

  ctx.font = `600 ${fontSize}px "JetBrains Mono", monospace`;
  ctx.textBaseline = "top";
  ctx.textAlign = "left";

  const c0 = Math.max(0, Math.floor((sceneX - gridOffsetX) / charW) - 1);
  const c1 = Math.min(cols - 1, Math.ceil((sceneX + SCENE_W * sceneScale - gridOffsetX) / charW) + 1);
  const r0 = Math.max(0, Math.floor((sceneY - gridOffsetY) / rowH) - 1);
  const r1 = Math.min(rows - 1, Math.ceil((sceneY + SCENE_H * sceneScale - gridOffsetY) / rowH) + 1);

  const smooth = Math.min(1, dt * 8);
  const glowChars = [];

  for (let r = r0; r <= r1; r += 1) {
    for (let c = c0; c <= c1; c += 1) {
      const i = r * cols + c;
      const k = i * 4;
      const a = data[k + 3] / 255;

      if (a > 0.08) timer[i] = Math.min(timer[i] + dt, 4);
      else timer[i] = Math.max(timer[i] - dt * 2.4, 0);

      if (a > 0.03) {
        if (vis[i] < 0.02) {
          colR[i] = data[k];
          colG[i] = data[k + 1];
          colB[i] = data[k + 2];
        } else {
          colR[i] += (data[k] - colR[i]) * smooth;
          colG[i] += (data[k + 1] - colG[i]) * smooth;
          colB[i] += (data[k + 2] - colB[i]) * smooth;
        }
      }

      // Entrada mais ágil, mantendo a construção caractere por caractere
      const target = clamp01((timer[i] - jitter[i] * 0.42) / 0.2) * Math.min(1, a * 1.25);
      const prev = vis[i];
      vis[i] += (target - vis[i]) * Math.min(1, dt * 10);
      if (prev < 0.08 && vis[i] >= 0.08) flash[i] = 1;
      if (flash[i] > 0) flash[i] = Math.max(0, flash[i] - dt * 1.7);

      if (vis[i] < 0.02) continue;
      const ch = stream[i];
      if (ch === " ") continue;

      const isGreen = colG[i] > colR[i] + 10;
      const f = clamp01(flash[i] * (isGreen ? 0.26 : 0.65));
      const boost = isGreen ? 1.02 : 1.08;
      const R = Math.min(255, lerp(colR[i] * boost, 255, f));
      const G = Math.min(255, lerp(colG[i] * boost, isGreen ? 245 : 236, f));
      const B = Math.min(255, lerp(colB[i] * boost, 242, f));

      const px = gridOffsetX + c * charW;
      const py = gridOffsetY + r * rowH;

      ctx.fillStyle = `rgba(${R | 0},${G | 0},${B | 0},${vis[i].toFixed(3)})`;
      ctx.fillText(ch, px, py);

      // Passe aditivo bem discreto só no instante em que letras da flor nascem
      if (!isGreen && flash[i] > 0.55) {
        glowChars.push(ch, px, py, flash[i] * 0.32, R | 0, G | 0, B | 0);
      }
    }
  }

  // Passe aditivo só nos caracteres mais brilhantes (efeito neon sutil sem pesar)
  if (glowChars.length > 0) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < glowChars.length; i += 7) {
      const ga = glowChars[i + 3];
      ctx.fillStyle = `rgba(${glowChars[i + 4]},${glowChars[i + 5]},${glowChars[i + 6]},${ga.toFixed(3)})`;
      ctx.fillText(glowChars[i], glowChars[i + 1], glowChars[i + 2]);
    }
    ctx.restore();
  }

  updateAndDrawEffects(e, dt, open, sway);

  // Só revela os textos depois que a rosa termina completamente de desabrochar
  if (!greetingShown && e >= T.bloom[1] + 0.9) {
    greetingShown = true;
    greeting.classList.add("visible");
  }

  if (!poemShown && e >= T.bloom[1] + 1.7) {
    poemShown = true;
    poem.classList.add("visible");
  }

  requestAnimationFrame(render);
}

window.addEventListener("resize", resize);

function start() {
  resize();
  requestAnimationFrame(render);
}

if (document.fonts && document.fonts.load) {
  Promise.all([
    document.fonts.load('400 9px "JetBrains Mono"'),
    document.fonts.load('600 9px "JetBrains Mono"')
  ]).then(start, start);
} else {
  start();
}
