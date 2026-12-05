"use strict";
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const NS = "http://www.w3.org/2000/svg";
function el(tag, attrs = {}, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}
function text(parent, x, y, s, attrs = {}) {
  const t = el("text", Object.assign({ x, y, "font-size": 12, fill: "#1d1b20", "font-family": "Noto Sans, sans-serif" }, attrs), parent);
  t.textContent = s;
  return t;
}
const C = { dark: "#4A148C", mid: "#7B1FA2", light: "#F3E5F5", accent: "#9c4dcc", ok: "#2E7D32", bad: "#C62828", grey: "#bdbdbd" };

/* ---------- math ---------- */
function tex(s, display = false) {
  try { return katex.renderToString(s, { throwOnError: false, displayMode: display }); } catch (e) { return s; }
}
function renderMath(root = document) {
  $$(".m", root).forEach(n => { if (!n.dataset.done) { n.innerHTML = tex(n.textContent); n.dataset.done = 1; } });
  $$(".mm", root).forEach(n => { if (!n.dataset.done) { n.innerHTML = tex(n.textContent, true); n.dataset.done = 1; } });
}
function inlineTex(s) { return s.replace(/\\\((.+?)\\\)/g, (_, m) => tex(m)); }

/* ---------- manual ---------- */
$$(".rule").forEach(b => b.addEventListener("click", () => {
  $$(".rule").forEach(x => x.classList.remove("on"));
  b.classList.add("on");
  $("#impl").innerHTML = `<b>${b.textContent}</b> → ${inlineTex(b.dataset.impl)}`;
}));

/* ---------- tiers ---------- */
const TIERS = [
  { name: "Tier 0", sub: "The manual", g: 0, s: 1, D: 0 },
  { name: "Tier 1", sub: "Entry", g: 0.4, s: 1, D: 1 },
  { name: "Tier 2", sub: "Amateur", g: 0.7, s: 0.7, D: 2 },
  { name: "Tier 3", sub: "Pro", g: 1, s: 0.4, D: 4 },
  { name: "Tier 4", sub: "Master", g: 1, s: 0.25, D: 8 },
];

/* ---------- blend explorer ---------- */
const BL = { tier: 1, beta: 0.8, kl: 0.28, leq: -0.138, lo: -0.21, hi: -0.04 };
function buildBlend() {
  const box = $("#tierBtns");
  TIERS.forEach((t, i) => {
    const b = document.createElement("button");
    b.textContent = `${t.name}: g=${t.g}, s=${t.s}`;
    b.onclick = () => { BL.tier = i; drawBlend(); };
    box.appendChild(b);
  });
  ["servo", "res", "vel"].forEach(id => $("#" + id).addEventListener("input", drawBlend));
  drawBlend();
}
function drawBlend() {
  const t = TIERS[BL.tier];
  $$("#tierBtns button").forEach((b, i) => b.classList.toggle("on", i === BL.tier));
  const servo = +$("#servo").value, u = +$("#res").value, v = +$("#vel").value;
  $("#oServo").textContent = servo.toFixed(2) + " m/s";
  $("#oRes").textContent = u.toFixed(2);
  $("#oV").textContent = v.toFixed(2) + " m/s";
  const pri = t.s * servo, resid = BL.beta * t.g * u, vcmd = pri + resid;
  const raw = BL.leq + BL.kl * (v - vcmd);
  const lean = Math.min(BL.hi, Math.max(BL.lo, raw));
  const clipped = Math.abs(raw - lean) > 1e-9;

  // bars
  const svg = $("#blendBars"); svg.innerHTML = "";
  const x0 = 250, sc = 150 / 1.2; // 1.2 m/s full half-width
  el("line", { x1: x0, y1: 8, x2: x0, y2: 150, stroke: "#999", "stroke-width": 1 }, svg);
  const rows = [
    [`prior  s·v_servo`, pri, C.accent],
    [`residual  β·g·u`, resid, C.mid],
    [`command  v_cmd`, vcmd, C.dark],
  ];
  rows.forEach(([lab, val, col], i) => {
    const y = 20 + i * 42;
    text(svg, 4, y + 14, lab, { "font-size": 13 });
    const w = val * sc;
    el("rect", { x: w >= 0 ? x0 : x0 + w, y, width: Math.abs(w), height: 22, fill: col, rx: 3 }, svg);
    text(svg, w >= 0 ? x0 + w + 4 : x0 + w - 4, y + 15, val.toFixed(2), { "font-size": 12, "text-anchor": w >= 0 ? "start" : "end", fill: col });
  });
  text(svg, x0, 166, "0 m/s", { "font-size": 11, "text-anchor": "middle", fill: "#777" });

  // rider (lean exaggerated x3 for visibility)
  const r = $("#rider"); r.innerHTML = "";
  const cx = 150, cy = 170, ex = 3;
  const ang = d => (-d * ex);            // negative lean = forward = tilt to the right on screen
  const wedge = (a1, a2, fill, op) => {
    const L = 120, p = a => [cx + L * Math.sin(a), cy - L * Math.cos(a)];
    const [x1, y1] = p(a1), [x2, y2] = p(a2);
    el("path", { d: `M${cx},${cy} L${x1},${y1} A${L},${L} 0 0 ${a2 > a1 ? 1 : 0} ${x2},${y2} Z`, fill, opacity: op }, r);
  };
  wedge(ang(BL.hi), ang(BL.lo), C.ok, 0.16);
  text(r, 8, 16, "green: stance interval (allowed lean)", { "font-size": 11, fill: C.ok });
  if (clipped) text(r, 8, 32, "red dashed: lean the blend requested", { "font-size": 11, fill: C.bad });
  if (clipped) {
    const a = ang(raw), L = 128;
    el("line", { x1: cx, y1: cy, x2: cx + L * Math.sin(a), y2: cy - L * Math.cos(a), stroke: C.bad, "stroke-width": 2, "stroke-dasharray": "5 4" }, r);
  }
  // wheel + deck
  el("circle", { cx, cy: cy + 18, r: 16, fill: "#333" }, r);
  el("circle", { cx, cy: cy + 18, r: 6, fill: "#999" }, r);
  el("rect", { x: cx - 48, y: cy - 2, width: 96, height: 8, rx: 3, fill: "#222" }, r);
  // body
  const a = ang(lean), L1 = 60, L2 = 50;
  const hip = [cx + L1 * Math.sin(a), cy - L1 * Math.cos(a)];
  const head = [cx + (L1 + L2) * Math.sin(a), cy - (L1 + L2) * Math.cos(a)];
  el("line", { x1: cx - 14, y1: cy, x2: hip[0], y2: hip[1], stroke: C.dark, "stroke-width": 6, "stroke-linecap": "round" }, r);
  el("line", { x1: cx + 14, y1: cy, x2: hip[0], y2: hip[1], stroke: C.dark, "stroke-width": 6, "stroke-linecap": "round" }, r);
  el("line", { x1: hip[0], y1: hip[1], x2: head[0], y2: head[1], stroke: C.dark, "stroke-width": 9, "stroke-linecap": "round" }, r);
  el("circle", { cx: head[0] + 6 * Math.sin(a), cy: head[1] - 6 * Math.cos(a), r: 11, fill: "#fff", stroke: C.dark, "stroke-width": 3 }, r);
  text(r, 292, 226, "lean drawn ×3 · forward →", { "font-size": 10, fill: "#777", "text-anchor": "end" });

  const gdag = t.s * Math.abs(servo) / BL.beta;
  const binding = BL.beta * t.g < t.s * Math.abs(servo);
  const m = $("#shieldMsg");
  const deg = x => (x * 180 / Math.PI).toFixed(1) + "°";
  if (BL.tier === 0) {
    m.className = "msg"; m.innerHTML = `Tier 0: the residual has no authority (g = 0), so the manual prior alone drives the lean target ${deg(lean)}.`;
  } else if (clipped) {
    m.className = "msg bad"; m.innerHTML = `<b>Shield active.</b> The blend asks for ${deg(raw)}, outside the stance interval; the target is projected to ${deg(lean)}. No residual can leave the band (Proposition 1).`;
  } else {
    m.className = "msg ok"; m.innerHTML = `Lean target ${deg(lean)} is inside the stance interval. The residual's share of the command is ${(Math.abs(resid) / (Math.abs(pri) + Math.abs(resid) + 1e-9) * 100).toFixed(0)}%.`;
  }
  if (BL.tier > 0) m.innerHTML += `<br>${binding ? `<b>Manual binding</b> (Prop. 2): g = ${t.g} &lt; g† = s·|v_servo|/β = ${gdag.toFixed(2)}, so no residual can reverse the direction of the manual's command.` : `<b>Manual not binding</b> (Prop. 2): g = ${t.g} ≥ g† = ${gdag.toFixed(2)}, so a residual can reverse the manual's command here.`}`;
}

/* ---------- depth growth (a real toy network) ---------- */
const W = 6;
let rngSeed = 7;
function rnd() { rngSeed = (rngSeed * 16807) % 2147483647; return rngSeed / 2147483647 * 2 - 1; }
function mat(r, c, s = 0.6) { return Array.from({ length: r }, () => Array.from({ length: c }, () => rnd() * s)); }
function vec(n, s = 0.2) { return Array.from({ length: n }, () => rnd() * s); }
const zeros = (r, c) => Array.from({ length: r }, () => Array(c).fill(0));
function newBlock(identity) {
  const layers = [];
  for (let j = 0; j < 4; j++) {
    const last = identity && j === 3;
    layers.push({ W: last ? zeros(W, W) : mat(W, W), b: last ? Array(W).fill(0) : vec(W), g: Array(W).fill(1), be: last ? Array(W).fill(0) : vec(W, 0.1) });
  }
  return { layers, fresh: identity };
}
const swish = x => x / (1 + Math.exp(-x));
function layerNorm(x) {
  const mu = x.reduce((a, b) => a + b, 0) / x.length;
  const va = x.reduce((a, b) => a + (b - mu) ** 2, 0) / x.length;
  return x.map(v => (v - mu) / Math.sqrt(va + 1e-5));
}
function forward(net, z) {
  let h = net.inp.map(row => row.reduce((a, w, i) => a + w * z[i], 0));
  for (const blk of net.blocks) {
    let x = h;
    for (const L of blk.layers) {
      const y = L.W.map((row, i) => row.reduce((a, w, k) => a + w * x[k], 0) + L.b[i]);
      x = layerNorm(y).map((v, i) => swish(v * L.g[i] + L.be[i]));
    }
    h = h.map((v, i) => v + x[i]);
  }
  return net.out.map(row => row.reduce((a, w, i) => a + w * h[i], 0));
}
let NET, Z, history;
function resetNet() {
  rngSeed = 7;
  NET = { inp: mat(W, 4), blocks: [newBlock(false)], out: mat(2, W, 0.5) };
  NET.blocks[0].fresh = false;
  Z = [0.4, -0.2, 0.9, 0.1];
  history = [{ ev: "start, 1 block", u: forward(NET, Z) }];
  drawNet();
}
function drawNet() {
  const row = $("#netRow"); row.innerHTML = "";
  const add = h => { const d = document.createElement("div"); d.innerHTML = h; row.appendChild(d.firstChild); };
  add(`<span class="node">z, c</span>`);
  NET.blocks.forEach((b, i) => {
    add(`<span class="arrow">→</span>`);
    add(`<div class="blk${b.fresh ? " new" : ""}">block ${i + 1}<small>${b.fresh ? "F ≡ 0" : "4 × Dense·LN·Swish"}</small></div>`);
  });
  add(`<span class="arrow">→</span>`); add(`<span class="node">u</span>`);
  const fmt = u => `(${u.map(x => x.toFixed(6)).join(", ")})`;
  let html = `<table><tr><th>event</th><th>blocks</th><th>output u for a fixed input</th></tr>`;
  history.slice(-5).forEach(h => { html += `<tr><td>${h.ev}</td><td>${h.n ?? NET.blocks.length}</td><td>${fmt(h.u)}</td></tr>`; });
  html += `</table>`;
  const last = history[history.length - 1], prev = history[history.length - 2];
  if (prev && last.ev.startsWith("promote")) {
    const d = Math.max(...last.u.map((x, i) => Math.abs(x - prev.u[i])));
    html += `<p style="margin:8px 0 0">Change in output after inserting the block: <b>${d.toExponential(1)}</b>. ${d < 1e-12 ? "Identical: the deeper network is the same policy." : ""}</p>`;
  }
  $("#depthOut").innerHTML = html;
}
function buildDepth() {
  resetNet();
  $("#promote").onclick = () => {
    if (NET.blocks.length >= 8) return;
    const pos = NET.blocks.length;          // append at the end (any position works)
    NET.blocks.splice(pos, 0, newBlock(true));
    history.push({ ev: `promote → ${NET.blocks.length} blocks`, u: forward(NET, Z), n: NET.blocks.length });
    drawNet();
  };
  $("#trainStep").onclick = () => {
    for (const b of NET.blocks) { for (const L of b.layers) { L.W = L.W.map(r => r.map(w => w + 0.05 * rnd())); L.b = L.b.map(w => w + 0.05 * rnd()); } b.fresh = false; }
    history.push({ ev: "update (random step)", u: forward(NET, Z), n: NET.blocks.length });
    drawNet();
  };
  $("#resetNet").onclick = resetNet;
}

/* ---------- Clopper-Pearson ---------- */
function lgamma(x) {
  const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
  let y = x, t = x + 5.5; t -= (x + 0.5) * Math.log(t);
  let s = 1.000000000190015; for (const ci of c) s += ci / ++y;
  return -t + Math.log(2.5066282746310005 * s / x);
}
function betacf(a, b, x) {
  const MAXIT = 300, EPS = 3e-14, FPMIN = 1e-300;
  let qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap;
  if (Math.abs(d) < FPMIN) d = FPMIN; d = 1 / d; let h = d;
  for (let m = 1; m <= MAXIT; m++) {
    const m2 = 2 * m;
    let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
    d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN; c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN; d = 1 / d; h *= d * c;
    aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
    d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN; c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN; d = 1 / d;
    const del = d * c; h *= del; if (Math.abs(del - 1) < EPS) break;
  }
  return h;
}
function ibeta(x, a, b) {
  if (x <= 0) return 0; if (x >= 1) return 1;
  const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b;
}
function betaInv(q, a, b) { let lo = 0, hi = 1; for (let i = 0; i < 80; i++) { const mid = (lo + hi) / 2; if (ibeta(mid, a, b) < q) lo = mid; else hi = mid; } return (lo + hi) / 2; }
const cpLower = (m, n, d) => m === 0 ? 0 : betaInv(d, m, n - m + 1);
const cpUpper = (l, n, d) => l === n ? 1 : betaInv(1 - d, l + 1, n - l);

const PHI = 0.10;
function buildGate() {
  ["gn", "gm", "gf", "gs", "gd"].forEach(id => $("#" + id).addEventListener("input", drawGate));
  $$(".presets button").forEach(b => b.onclick = () => {
    const [n, m, f, s] = b.dataset.p.split(",").map(Number);
    $("#gn").value = n; $("#gm").max = n; $("#gf").max = n; $("#gm").value = m; $("#gf").value = f; $("#gs").value = s; $("#gd").value = "1.45e-5"; drawGate();
  });
  drawGate();
}
function drawGate() {
  const n = +$("#gn").value;
  $("#gm").max = n; $("#gf").max = n;
  let m = Math.min(+$("#gm").value, n), f = Math.min(+$("#gf").value, n - m);
  $("#gm").value = m; $("#gf").value = f;
  const s = +$("#gs").value, d = +$("#gd").value;
  $("#oN").textContent = n; $("#oM").textContent = m; $("#oF").textContent = f; $("#oS").textContent = s.toFixed(2);
  const lo = cpLower(m, n, d), up = cpUpper(f, n, d);
  const svg = $("#gateBar"); svg.innerHTML = "";
  const X = p => 20 + p * 380;
  const axis = (y, label) => {
    el("line", { x1: X(0), y1: y, x2: X(1), y2: y, stroke: "#ccc", "stroke-width": 8, "stroke-linecap": "round" }, svg);
    text(svg, X(0), y - 16, label, { "font-size": 12 });
    [0, 0.5, 1].forEach(t => text(svg, X(t), y + 20, t.toFixed(1), { "font-size": 10, fill: "#888", "text-anchor": t === 0 ? "start" : t === 1 ? "end" : "middle" }));
  };
  axis(30, "success: certified range [lower bound, 1]");
  el("line", { x1: X(lo), y1: 30, x2: X(1), y2: 30, stroke: lo >= s ? C.ok : C.bad, "stroke-width": 8, "stroke-linecap": "round" }, svg);
  el("line", { x1: X(s), y1: 22, x2: X(s), y2: 38, stroke: "#000", "stroke-width": 2 }, svg);
  text(svg, X(s) + 6, 54, "σ", { "font-size": 12 });
  el("circle", { cx: X(m / n), cy: 30, r: 5, fill: "#fff", stroke: "#000" }, svg);
  axis(88, "falls: certified range [0, upper bound]");
  el("line", { x1: X(0), y1: 88, x2: X(up), y2: 88, stroke: up <= PHI ? C.ok : C.bad, "stroke-width": 8, "stroke-linecap": "round" }, svg);
  el("line", { x1: X(PHI), y1: 80, x2: X(PHI), y2: 96, stroke: "#000", "stroke-width": 2 }, svg);
  text(svg, X(PHI) + 6, 112, "φ = 0.10", { "font-size": 11 });
  const pass = lo >= s && up <= PHI;
  const nstar = Math.ceil(Math.log(1 / d) / Math.min(Math.log(1 / s), -Math.log(1 - PHI)));
  const eps = Math.sqrt(Math.log(1 / d) / (2 * n));
  const msg = $("#gateMsg");
  msg.className = "msg " + (pass ? "ok" : "bad");
  msg.innerHTML = `Point estimate ${(m / n).toFixed(3)}. Certified success ≥ <b>${lo.toFixed(3)}</b> ${lo >= s ? "≥" : "<"} σ = ${s.toFixed(2)}; certified falls ≤ <b>${up.toFixed(3)}</b> ${up <= PHI ? "≤" : ">"} φ = 0.10. <b>${pass ? "This cell passes." : "This cell fails: back to training."}</b><br>Corollary 1: failure-free episodes certify σ = ${s.toFixed(2)}, φ = 0.10 from n* = <b>${nstar}</b>. Proposition 5: with n = ${n}, ε<sub>n</sub> = ${eps.toFixed(3)}, so a policy with true success ≥ σ + 2ε<sub>n</sub> = ${Math.min(1, s + 2 * eps).toFixed(3)} is accepted with high probability.`;
}

/* ---------- ladder ---------- */
const LADDER = [
  { t: TIERS[0], skills: [], text: "Rules hand-coded into the prior: servo, heading pulse, stance map, lean band. No learning." , gate: "—" },
  { t: TIERS[1], skills: [["stand", "Stand", 1], ["shuttle", "Shuttle", 1]], text: "Hold still; ride to a ring and back. Trained.", gate: "Staged run: point-estimate pass rates 0.90 (stand) and 0.70 (shuttle)." },
  { t: TIERS[2], skills: [["reach", "Reach", 1], ["sprint", "Sprint", 1], ["turn", "Turn", 1]], text: "Ride to a ring 1.5–2.5 m ahead, sprint up to 5 m, turn to a ring off the heading line. Trained.", gate: "Staged run: point-estimate pass rates 0.70, 0.70, 0.50." },
  { t: TIERS[3], skills: [["polygon", "Polygon", 1], ["maze", "Maze†", 0]], text: "Polygon trained. The maze is used in the navigation benchmark; slalom with friction shifts and chained skills are not trained (†).", gate: "Staged run: point-estimate pass rate 0.40 on the polygon." },
  { t: TIERS[4], skills: [], text: "Ride-and-reach with arms, stunt maneuvers, push recovery (not trained). The pro posture is tested as a preliminary earned-authority phase (Results 4e).", gate: "—" },
];
function buildLadder() {
  const row = $("#ladderRow");
  LADDER.forEach((L, i) => {
    const d = document.createElement("div");
    d.className = "tier" + (i === 4 ? " future" : "");
    d.style.minHeight = (70 + i * 18) + "px";
    d.innerHTML = `<b>${L.t.name}</b>${L.t.sub}`;
    d.onclick = () => showTier(i);
    row.appendChild(d);
  });
  showTier(2);
}
function showTier(i) {
  $$(".tier").forEach((d, j) => d.classList.toggle("on", j === i));
  const L = LADDER[i], t = L.t;
  const thumbs = L.skills.map(([f, n]) => `<figure><img src="static/images/sk-${f}.jpg" alt="${n}"><figcaption>${n}</figcaption></figure>`).join("");
  const meter = (lab, val, max, str) => `<div class="meter"><span>${lab}</span><span class="bar"><i style="width:${val / max * 100}%"></i></span><span>${str}</span></div>`;
  $("#tierInfo").innerHTML = `<div><p style="margin-top:0"><b>${t.name}: ${t.sub}.</b> ${L.text}</p>${thumbs ? `<div class="thumbs">${thumbs}</div>` : ""}<p class="caption">${L.gate}</p></div>
    <div>${meter("authority g", t.g, 1, t.g)}${meter("prior weight s", t.s, 1, t.s)}${meter("blocks D", t.D, 8, t.D)}<p class="caption">Schedule values are design choices, not tuned. The reported runs use the fixed special case g = s = 1.</p></div>`;
}

/* ---------- video tabs ---------- */
function videoTabs(tabId, vidId, capId, items) {
  const box = $(tabId);
  items.forEach((it, i) => {
    const b = document.createElement("button");
    b.textContent = it.label;
    b.onclick = () => {
      $$("button", box).forEach(x => x.classList.remove("on")); b.classList.add("on");
      $(vidId).src = it.src; $(capId).textContent = it.cap;
    };
    box.appendChild(b);
    if (i === 0) b.click();
  });
}

/* ---------- navigation chart ---------- */
const NAV = {
  FF: { old: [85, 0, 0, 0, 0, 17], nav: [100, 90, 100, 70, 95, 91], tune: [95, 100, 100, 90, 80, 93] },
  FS: { old: [25, 0, 0, 0, 0, 5], nav: [60, 80, 100, 55, 75, 74], tune: [35, 90, 85, 95, 90, 79] },
};
const NAV_CI = { FF: { old: [11, 26], nav: [84, 95], tune: [86, 97] }, FS: { old: [2, 11], nav: [65, 82], tune: [70, 86] } };
const SCENES = ["Maze", "Park path", "Crowd", "Narrow", "Plaza", "All (100)"];
function drawNav(st) {
  const svg = $("#navChart"); svg.innerHTML = "";
  const H = 190, y0 = 220, Y = v => y0 - v / 100 * H;
  [0, 25, 50, 75, 100].forEach(v => { el("line", { x1: 40, y1: Y(v), x2: 630, y2: Y(v), stroke: "#eee" }, svg); text(svg, 34, Y(v) + 4, v + "%", { "font-size": 10, "text-anchor": "end", fill: "#888" }); });
  const cols = { old: C.grey, nav: C.accent, tune: C.dark }, keys = ["old", "nav", "tune"];
  SCENES.forEach((s, i) => {
    const gx = 52 + i * 97;
    keys.forEach((k, j) => {
      const v = NAV[st][k][i], x = gx + j * 26;
      const r = el("rect", { x, y: Y(v), width: 22, height: Math.max(1, v / 100 * H), fill: cols[k], rx: 2 }, svg);
      const tt = el("title", {}, r); tt.textContent = `${s}: ${v}%`;
      const top = i === 5 ? Math.max(v, NAV_CI[st][k][1]) : v;
      text(svg, x + 11, Y(top) - 4, v, { "font-size": 10, "text-anchor": "middle", fill: "#444" });
    });
    if (i === 5) keys.forEach((k, j) => {
      const [a, b] = NAV_CI[st][k], x = gx + j * 26 + 11;
      el("line", { x1: x, y1: Y(a), x2: x, y2: Y(b), stroke: "#000", "stroke-width": 1.2 }, svg);
    });
    text(svg, gx + 37, 238, s, { "font-size": 12, "text-anchor": "middle" });
  });
  text(svg, 630, 256, "20 held-out episodes per scene; whiskers on 'All' are Wilson 95% intervals.", { "font-size": 10.5, "text-anchor": "end", fill: "#777" });
}
function buildNav() {
  $$("#navStance button").forEach(b => b.onclick = () => { $$("#navStance button").forEach(x => x.classList.remove("on")); b.classList.add("on"); drawNav(b.dataset.s); });
  drawNav("FF");
}

/* ---------- posture ---------- */
function buildPosture() {
  const svg = $("#postureChart");
  const X = s => 46 + s / 6.05 * 580, Y = v => 196 - v * 176;
  [0, 0.25, 0.5, 0.75, 1].forEach(v => { el("line", { x1: 46, y1: Y(v), x2: 626, y2: Y(v), stroke: "#eee" }, svg); text(svg, 40, Y(v) + 4, v, { "font-size": 10, "text-anchor": "end", fill: "#888" }); });
  [0, 1, 2, 3, 4, 5, 6].forEach(s => text(svg, X(s), 214, s, { "font-size": 10, "text-anchor": "middle", fill: "#888" }));
  text(svg, 336, 228, "training steps (millions)", { "font-size": 11, "text-anchor": "middle", fill: "#555" });
  const path = (idx, col, w) => el("path", { d: POSTURE_PROG.map((p, i) => (i ? "L" : "M") + X(p[0]).toFixed(1) + "," + Y(p[idx]).toFixed(1)).join(""), fill: "none", stroke: col, "stroke-width": w }, svg);
  path(2, "#CE93D8", 1.2); path(1, C.dark, 2.4);
  text(svg, 52, 14, "— posture level b", { "font-size": 11, fill: C.dark });
  text(svg, 170, 14, "— training success", { "font-size": 11, fill: "#AB47BC" });
  text(svg, 300, 14, "● checkpoint passes   ○ checkpoint fails", { "font-size": 11, fill: "#555" });
  const pass = c => c[2] >= 0.7 && c[3] <= 0.1 && c[4] >= 4 && c[5] <= 1;
  const dots = POSTURE_CK.map(c => el("circle", { cx: X(c[0]), cy: Y(c[1]), r: 4.2, fill: pass(c) ? C.ok : "#fff", stroke: pass(c) ? C.ok : "#757575", "stroke-width": 1.3 }, svg));
  const ring = el("circle", { r: 9, fill: "none", stroke: "#F9A825", "stroke-width": 2.5 }, svg);
  const upd = () => {
    const i = +$("#pstep").value, c = POSTURE_CK[i];
    ring.setAttribute("cx", X(c[0])); ring.setAttribute("cy", Y(c[1]));
    $("#oStep").textContent = (c[0]).toFixed(2) + " M";
    const ok = pass(c), why = [];
    if (c[2] < 0.7) why.push(`only ${Math.round(c[2] * 10)}/10 successes at its level`);
    if (c[3] > 0.1) why.push(`${Math.round(c[3] * 10)} falls at its level`);
    if (c[4] < 4) why.push(`only ${c[4]}/6 at the basic crouch (lost the fundamentals)`);
    if (c[5] > 1) why.push(`${c[5]} falls at the basic crouch`);
    const kept = Math.abs(c[0] - 1.25) < 1e-6;
    const m = $("#postureMsg");
    m.className = "msg " + (ok ? "ok" : "bad");
    m.innerHTML = `Checkpoint at level <b>b = ${c[1].toFixed(2)}</b>: ${Math.round(c[2] * 10)}/10 polygons, ${Math.round(c[3] * 10)} falls at its level; ${c[4]}/6 at the basic crouch, ${c[5]} falls. ` +
      (ok ? `<b>Passes both tests.</b>${kept ? " This is the kept checkpoint: the highest level that passes." : ""}` : `<b>Rejected:</b> ${why.join("; ")}.`);
  };
  $("#pstep").addEventListener("input", upd); upd();
}

/* ---------- bib ---------- */
$("#copyBib").onclick = () => { navigator.clipboard?.writeText($("#bibText").textContent); $("#copyBib").textContent = "Copied"; setTimeout(() => $("#copyBib").textContent = "Copy", 1500); };

/* ---------- init ---------- */
window.addEventListener("DOMContentLoaded", () => {
  renderMath();
  buildBlend(); buildDepth(); buildGate(); buildLadder(); buildNav(); buildPosture();
  videoTabs("#skillTabs", "#skillVid", "#skillCap", [
    { label: "Stand", src: "static/videos/stand.mp4", cap: "Tier 1, stand: hold still on the wheel for 8 s." },
    { label: "Shuttle", src: "static/videos/shuttle.mp4", cap: "Tier 1, shuttle: ride to a ring and back, stopping inside it." },
    { label: "Reach", src: "static/videos/reach.mp4", cap: "Tier 2, reach: ride to a ring 1.5–2.5 m ahead and hold a stop." },
    { label: "Sprint", src: "static/videos/sprint.mp4", cap: "Tier 2, sprint: up to 5 m, then brake early enough to stop in the ring." },
    { label: "Turn", src: "static/videos/turn.mp4", cap: "Tier 2, turn: a ring off the heading line, reached with a hip twist." },
    { label: "Polygon", src: "static/videos/polygon.mp4", cap: "Tier 3, polygon: a triangle or square with a stop at the last corner." },
  ]);
  videoTabs("#navTabs", "#navVid", "#navCap", [
    { label: "Maze", src: "static/videos/nav_maze.mp4", cap: "Held-out maze: corridors about 1 m wide, sharp corners, ten waypoints." },
    { label: "Park path", src: "static/videos/nav_park_path.mp4", cap: "Park: trees, benches, standing people, and planters along a path." },
    { label: "Crowd", src: "static/videos/nav_park_crowd.mp4", cap: "Park with a crowd of standing people." },
    { label: "Narrow", src: "static/videos/nav_park_narrow.mp4", cap: "Park with two rows of trees 2.2 m apart." },
    { label: "Plaza", src: "static/videos/nav_park_plaza.mp4", cap: "Plaza with a 0.70 m gate." },
  ]);
});
