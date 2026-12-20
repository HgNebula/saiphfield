/*! ori-guia 1.2.0 · ORI, mascota guía (tutorial + preguntas frecuentes) · Darlan Garcés · MIT
 *  Archivo generado: no se edita aquí. Fuente y documentación en el proyecto ori-guia. */
const r = {
  linea: "#24121a",
  gorro: "#c91f2b",
  gorroO: "#8f1424",
  piel: "#cf9162",
  pielO: "#a8683f",
  rubor: "#f0928f",
  negro: "#1d1d22",
  negroL: "#34353d",
  correa: "#3b4249",
  correaL: "#59626a",
  short: "#585a60",
  shortO: "#3f4045",
  cup: "#c5c0b2",
  cupO: "#8f8a7c",
  pelo: "#2a1a15",
  pie: "#c48a4f",
  suela: "#6e4426",
  cordon: "#e0b07a",
  cuenta1: "#7a2a22",
  cuenta2: "#4a3b30",
  plata: "#bfc4c9",
  movil: "#41503a",
  movilL: "#64784f",
  oro: "#e0b443",
  bolso: "#5a5e66"
}, x = (t, e, o, i, a, s) => {
  t.beginPath(), t.roundRect(e, o, i, a, s);
}, m = (t, e, o = 3) => {
  e && (t.fillStyle = e, t.fill()), t.lineWidth = o, t.strokeStyle = r.linea, t.lineJoin = "round", t.lineCap = "round", t.stroke();
}, T = (t, e, o, i, a, s, l = 3) => {
  t.beginPath(), t.ellipse(e, o, i, a, 0, 0, Math.PI * 2), m(t, s, l);
};
function j(t, e, o, i) {
  t.save(), t.translate(0, -o), x(t, e - 4.5, -16, 9, 8, 3), m(t, r.piel, 2.6), ht(t, e, i);
  const a = e - (i ? 7.5 : 8.7), s = i ? 15 : 17.4;
  x(t, a, -30, s, 16, 4.5), m(t, r.short, 2.8), t.fillStyle = r.shortO, t.beginPath(), t.roundRect(a, -18, s, 4, [0, 0, 4, 4]), t.fill();
  const l = i ? e - 3 : e + (e < 0 ? -8.2 : 2.2);
  t.fillStyle = r.shortO, t.fillRect(l, -26, 6, 7), t.fillStyle = "#6a6c72", t.fillRect(l, -26, 6, 1.6), x(t, a, -30, s, 16, 4.5), t.lineWidth = 2.8, t.strokeStyle = r.linea, t.stroke(), t.restore();
}
function X(t, e, o, i, a, s, l) {
  const n = (u, f, v, p, y, d) => {
    t.save(), t.translate(u, f), t.rotate(Math.atan2(p - f, v - u));
    const w = Math.hypot(v - u, p - f);
    return x(t, -y / 2, -y / 2, w + y, y, y / 2), m(t, d, 2.7), t.restore(), w;
  }, h = -10 - l;
  n(i, a, s, h, 9, r.piel), t.save(), t.translate(0, -l), ht(t, s - 2, !0), t.restore();
  const c = n(e, o, i, a, 15, r.short);
  t.save(), t.translate(e, o), t.rotate(Math.atan2(a - o, i - e)), t.fillStyle = r.shortO, t.fillRect(c * 0.35, -2, 7, 6), t.fillStyle = "#6a6c72", t.fillRect(c * 0.35, -2, 7, 1.5), t.fillStyle = r.shortO, t.fillRect(c + 3, -7.5, 4, 15), t.restore();
}
function ht(t, e, o) {
  o ? (x(t, e - 6, -11, 18, 11, [4, 6, 3, 3]), m(t, r.pie, 2.8), t.fillStyle = r.suela, t.fillRect(e - 5, -3, 16.5, 2.4), t.fillStyle = r.cordon, t.fillRect(e + 2, -9, 4, 1.4), t.fillRect(e + 3, -6.5, 4, 1.4)) : (x(t, e - 9, -11, 18, 11, [5, 5, 3, 3]), m(t, r.pie, 2.8), t.fillStyle = r.suela, t.fillRect(e - 8, -3, 16, 2.4), t.fillStyle = r.cordon, t.fillRect(e - 2.5, -9.5, 5, 1.4), t.fillRect(e - 2.5, -6.8, 5, 1.4)), t.lineWidth = 2.8, t.strokeStyle = r.linea, x(t, o ? e - 6 : e - 9, -11, 18, 11, o ? [4, 6, 3, 3] : [5, 5, 3, 3]), t.stroke();
}
function ft(t) {
  x(t, -7, -11, 14, 22, 2.8), m(t, r.movil, 2.6), t.fillStyle = r.movilL, t.fillRect(-5, -9, 10, 8);
  for (const [e, o] of [[1.8, -6.6], [1.8, -2.6]])
    t.beginPath(), t.arc(e, o, 2.1, 0, 7), t.fillStyle = r.oro, t.fill(), t.lineWidth = 1, t.strokeStyle = r.linea, t.stroke();
}
function Y(t, e, o, i, a, s, l, n, h = 1) {
  t.save(), t.translate(e, o), t.rotate(i * a);
  const c = 21.5 * h;
  x(t, -5.6, -4, 11.2, c - 0.5, 5.4), m(t, l ? r.negroL : r.negro, 2.8), t.fillStyle = "rgba(255,255,255,.07)", t.fillRect(-3.4, -2, 2, 12), s && [r.cuenta2, r.cuenta1, r.plata, r.cuenta2, r.cuenta1].forEach((f, v) => {
    t.fillStyle = f, t.fillRect(-5.4 + v * 2.2, c - 10, 2.2, 3.6);
  }), T(t, 0, c, 5.3, 5.3, r.piel, 2.6), n === "movil" && (t.save(), t.translate(0, 19), t.rotate(-i * a), ft(t), T(t, -1, 3, 4.6, 4.2, r.piel, 2.2), t.restore()), t.restore();
}
function K(t, e, o) {
  const i = e === "der" || e === "izq";
  if (t.save(), i)
    t.beginPath(), t.moveTo(-15, -52), t.quadraticCurveTo(-19, -42, -17, -26), t.lineTo(17, -26), t.quadraticCurveTo(21, -42, 15, -52), t.quadraticCurveTo(0, -58, -15, -52), t.closePath(), m(t, r.negro, 3), t.beginPath(), t.moveTo(-14, -54), t.lineTo(-7, -54), t.lineTo(15, -30), t.lineTo(8, -28), t.closePath(), m(t, r.correa, 2.2), x(t, 6, -36, 15, 12, 4), m(t, r.bolso, 2.4), t.fillStyle = r.correaL, t.fillRect(8, -33, 11, 1.6);
  else {
    t.beginPath(), t.moveTo(-23, -53), t.quadraticCurveTo(-30, -40, -27, -26), t.lineTo(27, -26), t.quadraticCurveTo(30, -40, 23, -53), t.quadraticCurveTo(0, -60, -23, -53), t.closePath(), m(t, r.negro, 3), t.fillStyle = "rgba(255,255,255,.06)", t.beginPath(), t.moveTo(-20, -52), t.quadraticCurveTo(0, -57, 20, -52), t.lineTo(18, -48), t.quadraticCurveTo(0, -53, -18, -48), t.fill();
    const a = e === "arriba" ? -1 : 1;
    t.beginPath(), t.moveTo(a * -21, -54), t.lineTo(a * -12, -55), t.lineTo(a * 24, -31), t.lineTo(a * 15, -28), t.closePath(), m(t, r.correa, 2.4), t.strokeStyle = r.correaL, t.lineWidth = 1.2, t.beginPath(), t.moveTo(a * -16, -53), t.lineTo(a * 18, -31), t.stroke(), e !== "arriba" && (x(t, 2, -43, 7, 6, 1.6), m(t, "#9aa1a8", 1.8));
  }
  t.restore();
}
let I = [0, 0];
function B(t, e, o, i, a) {
  if (t.save(), t.translate(o, i), e === "enojado") {
    const s = o < 0 ? 1 : -1;
    t.strokeStyle = r.linea, t.lineWidth = 2.4, t.beginPath(), t.moveTo(-4.8 * s, -7.4), t.lineTo(4.4 * s, -4.4), t.stroke(), T(t, I[0] * 1.4, 0.8 + I[1], 3.6, 3.6, "#2a160f", 0), t.restore();
    return;
  }
  if (e === "mareado") {
    t.strokeStyle = r.linea, t.lineWidth = 2.2, t.beginPath(), t.moveTo(-3.6, -3.6), t.lineTo(3.6, 3.6), t.moveTo(3.6, -3.6), t.lineTo(-3.6, 3.6), t.stroke(), t.restore();
    return;
  }
  (e === "abiertos" || !e) && t.translate(I[0] * 1.9, I[1] * 1.6), e === "cerrados" || e === "dormido" ? (t.beginPath(), t.moveTo(-4.4, -0.8), t.quadraticCurveTo(0, e === "dormido" ? 2.6 : 2.2, 4.4, -0.8), t.lineWidth = 2.3, t.strokeStyle = r.linea, t.stroke()) : e === "feliz" ? (t.beginPath(), t.moveTo(-4.4, 1.6), t.quadraticCurveTo(0, -3.6, 4.4, 1.6), t.lineWidth = 2.4, t.strokeStyle = r.linea, t.stroke()) : e === "asombro" ? (T(t, 0, 0, 5.6, 5.6, "#fff", 1.8), T(t, 0, 0, 2, 2, r.linea, 0)) : (T(t, 0, 0.4, 5, 5.5, "#2a160f", 0), t.fillStyle = "#fff", t.beginPath(), t.arc(-1.6, -1.6, 2, 0, 7), t.fill(), t.beginPath(), t.arc(2, 2.2, 0.9, 0, 7), t.fill()), t.restore();
}
function Z(t, e, o, i) {
  t.save(), t.translate(o, i), t.strokeStyle = r.linea, t.lineWidth = 2, t.lineCap = "round", e === "sonrisa" ? (t.beginPath(), t.moveTo(-4, -1), t.quadraticCurveTo(0, 3.6, 4, -1), t.stroke()) : e === "abierta" ? T(t, 0, 0.5, 3.6, 3, "#6b1f26", 1.8) : e === "o" && T(t, 0, 0.5, 2.4, 2.8, "#6b1f26", 1.7), t.restore();
}
function R(t, e, o, i, a) {
  x(t, e, o, i, a, 4), m(t, r.cup, 2.6), t.fillStyle = r.cupO, t.fillRect(e + (i > 10 ? 2 : 1.5), o + 3, i > 10 ? i - 4 : i - 3, 3), t.strokeStyle = r.linea, t.lineWidth = 2.6, x(t, e, o, i, a, 4), t.stroke();
}
function J(t, e, o, i) {
  t.beginPath(), t.moveTo(-e, o + 2), t.bezierCurveTo(-e - 2, -66, e + 2, -66, e, o + 2), t.closePath(), m(t, r.gorro, 3), t.save(), t.clip(), t.strokeStyle = r.gorroO, t.lineWidth = 1.6;
  for (let s = -e + 5; s < e; s += 6.5)
    t.beginPath(), t.moveTo(s * 0.96, o - 11), t.quadraticCurveTo(s * 0.7, -52, s * 0.28, -66), t.stroke();
  t.fillStyle = "rgba(255,255,255,.18)", t.beginPath(), t.ellipse(-e * 0.35, -52, 13, 5, -0.4, 0, 7), t.fill(), t.restore(), x(t, -e - 1.5, o - 14, e * 2 + 3, 15, 5.5), m(t, r.gorro, 3), t.save(), t.clip(), t.strokeStyle = r.gorroO, t.lineWidth = 1.7;
  for (let s = -e + 2; s < e + 2; s += 4.6)
    t.beginPath(), t.moveTo(s, o - 13), t.lineTo(s, o), t.stroke();
  t.fillStyle = "rgba(255,255,255,.14)", t.fillRect(-e - 2, o - 13.5, e * 2 + 4, 3), t.restore(), x(t, -e - 1.5, o - 14, e * 2 + 3, 15, 5.5), t.lineWidth = 3, t.strokeStyle = r.linea, t.stroke();
  const a = i ? -7 : -10;
  t.fillStyle = r.negro, t.fillRect(a, o - 12, 7.5, 9), t.fillStyle = "#fff", t.fillRect(a + 2, o - 10.5, 3.5, 3), t.fillRect(a + 2.7, o - 7.5, 2.1, 1.6);
}
function pt(t, e, o) {
  if (e === "abajo") {
    x(t, -33, -46, 66, 49, [14, 14, 22, 22]), m(t, r.piel, 3), t.fillStyle = r.pielO, t.beginPath(), t.roundRect(-30, -4, 60, 5, [0, 0, 18, 18]), t.fill(), R(t, -43, -30, 11, 27), R(t, 32, -30, 11, 27), t.fillStyle = r.pelo;
    for (let s = -24; s <= 20; s += 8)
      t.beginPath(), t.moveTo(s, -29), t.lineTo(s + 8, -29), t.lineTo(s + 4 + (s % 16 ? 1 : -1), -22), t.closePath(), t.fill();
    J(t, 35, -27, !1);
    for (const s of [-1, 1])
      x(t, s < 0 ? -30 : 4, -27, 26, 19, 4.5), m(t, "rgba(255,255,255,.14)", 3.8);
    t.strokeStyle = r.linea, t.lineWidth = 3.4, t.beginPath(), t.moveTo(-4, -20), t.lineTo(4, -20), t.stroke(), t.beginPath(), t.moveTo(-30, -22), t.lineTo(-33, -22), t.moveTo(30, -22), t.lineTo(33, -22), t.stroke();
    const i = o.ojos === "guiño" ? "abiertos" : o.ojos, a = o.ojos === "guiño" ? "cerrados" : o.ojos;
    B(t, i, -17, -17.5), B(t, a, 17, -17.5), T(t, -23, -6.5, 6, 3.4, r.rubor, 0), T(t, 23, -6.5, 6, 3.4, r.rubor, 0), Z(t, o.boca, 0, -4);
  } else e === "arriba" ? (x(t, -33, -46, 66, 49, [14, 14, 22, 22]), m(t, r.piel, 3), R(t, -43, -30, 11, 27), R(t, 32, -30, 11, 27), t.fillStyle = r.pelo, t.beginPath(), t.roundRect(-31, -26, 62, 22, [0, 0, 20, 20]), t.fill(), t.lineWidth = 3, t.strokeStyle = r.linea, t.stroke(), J(t, 35, -22, !1)) : (R(t, -30, -38, 8, 16), x(t, -27, -46, 59, 49, [14, 14, 22, 22]), m(t, r.piel, 3), t.fillStyle = r.pielO, t.beginPath(), t.roundRect(-24, -4, 54, 5, [0, 0, 18, 18]), t.fill(), t.fillStyle = r.pelo, t.beginPath(), t.roundRect(-26, -30, 17, 22, [0, 0, 8, 12]), t.fill(), T(t, 33, -12, 3.6, 3.6, r.piel, 2.6), J(t, 31, -27, !0), x(t, 9, -27, 24, 19, 4.5), m(t, "rgba(255,255,255,.14)", 3.8), t.strokeStyle = r.linea, t.lineWidth = 2.8, t.beginPath(), t.moveTo(10, -18), t.lineTo(-9, -18), t.stroke(), B(t, o.ojos === "guiño" ? "cerrados" : o.ojos, 22.5, -17.5), T(t, 15, -6.5, 5.6, 3.2, r.rubor, 0), Z(t, o.boca, 24, -4), R(t, -15, -30, 16, 28));
}
function bt(t, e = {}) {
  const o = { vista: "abajo", fase: 0, anda: 0, bob: 0, ojos: "abiertos", boca: "ninguna", brazoI: 0, brazoD: 0, agacha: 0, alto: 0, aire: 0, sentado: 0, cab: 0, cabX: 0, incl: 0, cuelga: 0, sombra: 1, objeto: null, golpe: 0, colgado: 0, patea: 0, ...e }, i = o.vista === "der" || o.vista === "izq", a = o.vista === "izq";
  if (I = o.mira ? [a ? -o.mira[0] : o.mira[0], o.mira[1]] : [0, 0], t.save(), t.setTransform(t.canvas.width / 120, 0, 0, t.canvas.height / 180, 0, 0), t.clearRect(0, 0, 120, 180), o.sombra) {
    const b = 1 - Math.min(0.5, o.alto / 120);
    t.fillStyle = `rgba(20,14,10,${0.26 * b})`, t.beginPath(), t.ellipse(120 / 2, 171, 30 * b, 5.2 * b, 0, 0, 7), t.fill();
  }
  t.translate(120 / 2, 170 - o.alto - (o.colgado ? 10 : 0)), a && t.scale(-1, 1);
  const s = o.agacha, l = o.aire;
  t.scale(1 + s * 0.1 - l * 0.05, 1 - s * 0.16 + l * 0.06), o.incl && (t.translate(0, -118 * (o.cuelga ? 1 : 0)), t.rotate(o.incl), t.translate(0, 118 * (o.cuelga ? 1 : 0)));
  const n = Math.sin(o.fase), h = Math.cos(o.fase), c = o.anda, u = c ? Math.abs(n) * 2.6 : 0, f = o.bob, v = -u - f * 1.2, p = o.sentado, y = p && o.rodillas && i, d = () => {
    t.save(), t.translate(0, -20 - v * 0.6);
    const b = Math.sin(o.patea), S = Math.pow(Math.max(0, b), 6) * 5;
    X(t, -8, -9, 15, -29, 20, 0), X(t, -3, -8, 22, -28, 28, S), t.restore();
  };
  if (!y) if (p && o.colgado)
    t.save(), t.translate(0, 13), t.scale(1, 0.78), j(t, -12, Math.max(0, Math.sin(o.patea)) * 7, !1), j(t, 12, Math.max(0, -Math.sin(o.patea)) * 7, !1), t.restore();
  else if (p) {
    t.save(), t.translate(0, 0);
    for (const b of [-1, 1])
      t.save(), t.translate(b * 15, -6), x(t, -8.5, -12, 17, 14, 5), m(t, r.short, 2.8), T(t, b * 1.5, 7.5, 9, 6, r.pie, 2.8), t.restore();
    t.restore();
  } else if (i) {
    const b = c * n * 11, S = c * Math.max(0, h) * 5 + o.aire * 9, C = c * Math.max(0, -h) * 5 + o.aire * 9;
    j(t, -b - 2, C + 0, !0), t.save(), t.globalAlpha = 1, j(t, b + 2, S, !0), t.restore();
  } else {
    const b = c * Math.max(0, n) * 8 + o.aire * 8, S = c * Math.max(0, -n) * 8 + o.aire * 8, C = o.cuelga ? 5 : 0;
    j(t, -9 - C, b, !1), j(t, 9 + C, S + o.golpe * 3.5, !1);
  }
  t.save(), t.translate(0, p ? -4 : 0), t.translate(0, y ? 24 : p ? p * 17 : 0), t.save(), t.translate(0, v * 0.6);
  const w = -50, $ = [], P = (b, S, C, H, F, A, N) => {
    S > 1.7 || A ? $.push([b, S, C, H, F, A, N]) : Y(t, b, w, S, C, H, F, A, N);
  };
  if (i) {
    const b = c * n * 0.8;
    P(0, -b * 0.9 - o.brazoI, 1, !1, !0), K(t, o.vista), y && d(), P(0, b + o.brazoD, -1, !0, !1);
  } else {
    const b = c * n * 0.55, S = o.vista === "arriba" ? -1 : 1;
    K(t, o.vista), P(-27 * S, 0.12 + b + o.brazoI, 1, S > 0, !1, null, o.estiraI), P(27 * S, 0.12 - b + o.brazoD, -1, !1, !1, o.objeto, o.estiraD);
  }
  t.restore(), t.save(), t.translate(o.cabX, -56 + v + (p ? p * 3 : 0)), t.rotate(o.cab), pt(t, o.vista, o), t.restore();
  for (const [b, S, C, H, F, A, N] of $) Y(t, b, w + v * 0.6, S, C, H, F, A, N);
  t.restore(), t.restore();
}
function mt(t, e) {
  t.save(), t.setTransform(t.canvas.width / 120, 0, 0, t.canvas.height / 180, 0, 0);
  const o = ["#c91f2b", "#ffffff", "#3b2b2f", "#c91f2b"];
  for (let i = 0; i < 4; i++) {
    const a = (e / 1800 + i / 4) % 1, s = [14, 98, 104, 10][i] + Math.sin(a * 6 + i) * 4, l = 96 - a * 70;
    t.globalAlpha = Math.sin(Math.PI * a), t.fillStyle = o[i], t.strokeStyle = r.linea, t.lineWidth = 1.4, t.beginPath(), t.ellipse(s, l, 3.6, 2.8, -0.4, 0, 7), t.fill(), t.stroke(), t.lineWidth = 2, t.beginPath(), t.moveTo(s + 3, l - 1), t.lineTo(s + 3, l - 12), t.lineTo(s + 9, l - 9), t.stroke();
  }
  t.restore();
}
const ut = 1.5, L = 120 / ut, W = 180 / ut, M = 4, E = ["#24121a", "#c91f2b", "#8f1424", "#e8454f", "#cf9162", "#a8683f", "#e0a97c", "#f0928f", "#1d1d22", "#34353d", "#3b4249", "#59626a", "#585a60", "#3f4045", "#c5c0b2", "#8f8a7c", "#2a1a15", "#c07a45", "#3f63a8", "#ffffff", "#e9d9c4", "#6b1f26", "#9aa1a8", "#2a160f", "#c48a4f", "#6e4426", "#e0b07a", "#7a2a22", "#4a3b30", "#bfc4c9", "#41503a", "#64784f", "#e0b443", "#5a5e66", "#6a6c72", "#ffd75e"].map((t) => [1, 3, 5].map((e) => parseInt(t.slice(e, e + 2), 16))), tt = /* @__PURE__ */ new Map(), D = new Float32Array(E.length), vt = (t, e, o) => {
  const i = t >> 2 << 12 | e >> 2 << 6 | o >> 2;
  let a = tt.get(i);
  if (a === void 0) {
    let s = 1e9;
    a = 0, E.forEach((l, n) => {
      const h = (l[0] - t) ** 2 + (l[1] - e) ** 2 + (l[2] - o) ** 2;
      h < s && (s = h, a = n);
    }), tt.set(i, a);
  }
  return a;
};
function xt(t, e) {
  const o = t.getContext("2d", { willReadFrequently: !0 }).getImageData(0, 0, L * M, W * M).data, i = e.data, a = L * M;
  for (let s = 0; s < W; s++) for (let l = 0; l < L; l++) {
    D.fill(0);
    let n = 0;
    for (let u = 0; u < M; u++) for (let f = 0; f < M; f++) {
      const v = ((s * M + u) * a + l * M + f) * 4;
      if (o[v + 3] < 128) continue;
      n++;
      const p = vt(o[v], o[v + 1], o[v + 2]);
      D[p] += p === 0 ? 2.2 : 1;
    }
    const h = (s * L + l) * 4;
    if (n < M * M / 2) {
      i[h + 3] = 0;
      continue;
    }
    let c = 0;
    for (let u = 1; u < E.length; u++) D[u] > D[c] && (c = u);
    i[h] = E[c][0], i[h + 1] = E[c][1], i[h + 2] = E[c][2], i[h + 3] = 255;
  }
}
const et = {
  normal: { f: 520, onda: "square", dur: 0.045, vari: 0.06, vol: 0.05 },
  feliz: { f: 640, onda: "square", dur: 0.04, vari: 0.08, vol: 0.05 }
}, dt = "ori-guia:sonido";
let k = null, ot = 0, Q = (() => {
  try {
    return localStorage.getItem(dt) !== "0";
  } catch {
    return !0;
  }
})();
function yt() {
  if (!k)
    try {
      k = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      k = null;
    }
}
const _ = () => {
  yt(), k?.state === "suspended" && k.resume(), removeEventListener("pointerdown", _, !0), removeEventListener("keydown", _, !0);
};
addEventListener("pointerdown", _, !0);
addEventListener("keydown", _, !0);
const it = () => Q;
function wt(t) {
  Q = !!t;
  try {
    localStorage.setItem(dt, t ? "1" : "0");
  } catch {
  }
}
function at(t = "normal") {
  if (!Q || !k || k.state !== "running" || document.hidden) return;
  const e = k.currentTime;
  if (e - ot < 0.028) return;
  ot = e;
  const o = et[t] || et.normal, i = k.createOscillator(), a = k.createGain();
  i.type = o.onda, i.frequency.value = o.f * (1 + (Math.random() * 2 - 1) * o.vari), a.gain.setValueAtTime(0, e), a.gain.linearRampToValueAtTime(o.vol, e + 4e-3), a.gain.setValueAtTime(o.vol, e + o.dur * 0.6), a.gain.linearRampToValueAtTime(0, e + o.dur), i.connect(a), a.connect(k.destination), i.start(e), i.stop(e + o.dur + 0.01);
}
const st = (t) => /[\p{L}\p{N}]/u.test(t), St = new Set("a al algo como con cual cuales cuando de del donde el ella ellos en es esa ese eso esta este estos fue ha hay la las le lo los me mi mis muy no o para pero por porque puedo puede pueden que quien se si sin sobre son su sus te tu un una uno unos y ya yo hace hacer haces the is it how what puedes podria quiero saber dime explica explicame cuentame oye ori tiene tienen".split(" ")), Tt = {
  app: "sistema",
  aplicacion: "sistema",
  proyecto: "sistema",
  plataforma: "sistema",
  esto: "sistema",
  programa: "sistema",
  web: "sistema",
  rq: "requerimiento",
  rqs: "requerimiento",
  requerimientos: "requerimiento",
  pedido: "requerimiento",
  tarea: "requerimiento",
  tareas: "requerimiento",
  wasm: "webassembly",
  navegador: "webassembly",
  browser: "webassembly",
  usuario: "rol",
  usuarios: "rol",
  roles: "rol",
  perfil: "rol",
  permisos: "rol",
  permiso: "rol",
  codigo: "github",
  repositorio: "github",
  repo: "github",
  fuente: "github",
  datos: "base",
  bd: "base",
  database: "base",
  guarda: "base",
  guardan: "base",
  persiste: "base",
  ubicacion: "gps",
  geolocalizacion: "gps",
  localizacion: "gps",
  senal: "conexion",
  internet: "conexion",
  offline: "conexion",
  red: "conexion",
  linea: "conexion",
  foto: "camara",
  fotos: "camara",
  evidencia: "camara",
  tecnologia: "stack",
  tecnologias: "stack",
  lenguaje: "stack",
  framework: "stack",
  hecho: "stack",
  construido: "stack"
}, qt = (t) => String(t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9ñ\s]/g, " ").replace(/\s+/g, " ").trim();
function U(t) {
  const e = qt(t).split(" ").filter(Boolean).map((i) => Tt[i] || i), o = e.filter((i) => !St.has(i));
  return o.length ? o : e;
}
function Mt(t, e) {
  if (t === e) return !0;
  let o = 0;
  for (; o < t.length && o < e.length && t[o] === e[o]; ) o++;
  return o >= 5 || o >= 4 && Math.min(t.length, e.length) <= 6 || o >= 3 && Math.max(t.length, e.length) <= 5;
}
const rt = (t, e) => t.filter((o) => e.some((i) => Mt(o, i))).length;
function kt(t) {
  return t.map((e, o) => ({ ...e, i: o, conjuntos: e.preguntas.map(U), claves: (e.claves || []).flatMap(U) }));
}
function Ct(t, e) {
  const o = [...new Set(U(e))];
  if (!o.length || !t.length) return { mejor: null, puntaje: 0, parecidas: [] };
  const i = (s) => {
    let l = 0;
    for (const n of s.conjuntos) l = Math.max(l, 2 * rt(o, n) / (o.length + n.length));
    return Math.min(1, l + rt(o, s.claves) * 0.35);
  }, a = t.map((s) => ({ e: s, s: i(s) })).sort((s, l) => l.s - s.s);
  return { mejor: a[0].e, puntaje: a[0].s, parecidas: a.filter((s) => s.s > 0.15).slice(0, 3).map((s) => s.e) };
}
const zt = `
:host{all:initial;position:fixed;inset:0;z-index:2147483000;pointer-events:none;font:15px/1.4 var(--ori-fuente);color:#2b1a14;
  --ori-fuente:'Pixelify',ui-rounded,'Segoe UI',system-ui,sans-serif;--ori-papel:#fff6e2;--ori-linea:#24121a;--ori-acento:#c91f2b;--ori-oro:#ffd75e}
:host(.sencilla){--ori-fuente:system-ui,-apple-system,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif}
*{box-sizing:border-box}
[hidden]{display:none!important}
.ori{position:fixed;left:0;top:0;pointer-events:auto;border:0;padding:0;background:none;cursor:pointer;touch-action:manipulation;will-change:transform}
.ori canvas{display:block;image-rendering:pixelated;filter:drop-shadow(0 3px 0 rgba(20,14,10,.25))}
.ori:focus-visible{outline:3px solid var(--ori-oro);outline-offset:2px;border-radius:8px}
.foco{position:fixed;left:0;top:0;border:3px solid var(--ori-oro);border-radius:10px;box-shadow:0 0 0 9999px rgba(10,13,28,.42);
  transition:transform .35s ease,width .35s ease,height .35s ease;animation:late 1.4s ease-in-out infinite}
@keyframes late{50%{border-color:#fff}}
.globo{position:fixed;left:0;top:0;width:min(340px,calc(100vw - 16px));max-height:calc(100vh - 16px);overflow:auto;pointer-events:auto;
  background:var(--ori-papel);border:3px solid var(--ori-linea);border-radius:8px;box-shadow:4px 4px 0 var(--ori-linea);padding:12px 14px;
  opacity:0;transform:translateY(6px) scale(.97);transition:opacity .18s,transform .18s}
.globo.ver{opacity:1;transform:none}
.globo.chat{width:min(380px,calc(100vw - 16px));display:flex;flex-direction:column;gap:8px}
.cab{display:flex;align-items:center;gap:8px;margin:-2px 0 6px;font-size:12px;letter-spacing:.04em;color:#7a3418;text-transform:uppercase}
.cab b{flex:1}
.x{border:0;background:none;color:inherit;font:700 16px/1 var(--ori-fuente);cursor:pointer;padding:2px 4px;border-radius:4px}
.x:hover,.x:focus-visible{background:#f3dfb8;outline:0}
.texto{margin:0;min-height:1.4em;white-space:pre-line;cursor:default}
.texto b{color:var(--ori-acento)}
.pista{margin:8px 0 0;font-size:13px;color:#6b5040}
.botones{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
.boton{border:3px solid var(--ori-linea);background:#fff;color:var(--ori-linea);font:600 14px/1 var(--ori-fuente);padding:7px 11px;border-radius:6px;cursor:pointer;box-shadow:2px 2px 0 var(--ori-linea)}
.boton.prim{background:var(--ori-oro)}
.boton:hover:not(:disabled),.boton:focus-visible{transform:translate(-1px,-1px);box-shadow:3px 3px 0 var(--ori-linea);outline:0}
.boton:active:not(:disabled){transform:translate(1px,1px);box-shadow:1px 1px 0 var(--ori-linea)}
.boton:disabled{opacity:.45;cursor:not-allowed}
.boton.sec{background:none;border-color:transparent;box-shadow:none;text-decoration:underline;padding-inline:4px}
.progreso{height:6px;background:#efd9b0;border-radius:3px;overflow:hidden;margin-top:10px}
.progreso i{display:block;height:100%;background:var(--ori-acento);transition:width .3s}
.log{display:flex;flex-direction:column;gap:6px;overflow:auto;max-height:min(300px,45vh);padding-right:2px}
.msg{max-width:88%;padding:6px 9px;border-radius:8px;white-space:pre-line}
.msg.ori-m{align-self:flex-start;background:#fff;border:2px solid #e6cfa3}
.msg.yo-m{align-self:flex-end;background:#2b1a14;color:#fff6e2}
.msg b{color:var(--ori-acento)}
.msg.yo-m b{color:var(--ori-oro)}
.chips{display:flex;flex-wrap:wrap;gap:6px}
.chip{border:2px solid #c48a4a;background:#fff3d6;color:#7a3418;font:13px/1.2 var(--ori-fuente);padding:5px 8px;border-radius:999px;cursor:pointer;text-align:left}
.chip:hover,.chip:focus-visible{background:var(--ori-oro);outline:0}
form{display:flex;gap:6px}
input{flex:1;min-width:0;border:3px solid var(--ori-linea);border-radius:6px;padding:7px 9px;font:15px var(--ori-fuente);background:#fff;color:#2b1a14}
input:focus-visible{outline:3px solid var(--ori-oro);outline-offset:1px}
.pestana{position:fixed;bottom:12px;pointer-events:auto;border:3px solid var(--ori-linea);background:var(--ori-oro);color:var(--ori-linea);font:700 13px/1 var(--ori-fuente);padding:8px 10px;cursor:pointer;box-shadow:3px 3px 0 var(--ori-linea)}
.pestana.izq{left:0;border-left:0;border-radius:0 8px 8px 0}.pestana.der{right:0;border-right:0;border-radius:8px 0 0 8px}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
@media (prefers-reduced-motion:reduce){.foco{transition:none;animation:none}.globo{transition:none}}
`, z = () => matchMedia("(prefers-reduced-motion: reduce)").matches, q = (t) => new Promise((e) => setTimeout(e, t)), G = (t, e, o) => Math.max(e, Math.min(o, t)), nt = (t, e, o) => t + (e - t) * o, Lt = (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2, O = (t) => String(t).replace(/[&<>"']/g, (e) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[e]), V = (t) => O(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>"), lt = (t) => String(t).replace(/\*\*(.+?)\*\*/g, "$1"), g = (t) => t[Math.floor(Math.random() * t.length)];
function ct(t) {
  if (!t) return null;
  const e = (i) => i && i.getClientRects().length > 0;
  if (typeof t == "function") {
    const i = t();
    return e(i) ? i : null;
  }
  if (typeof t == "string") return [...document.querySelectorAll(t)].find(e) || null;
  const o = t.texto instanceof RegExp ? (i) => t.texto.test(i) : (i) => i.trim().toLowerCase() === String(t.texto).toLowerCase();
  return [...document.querySelectorAll(t.en || "button,a,h1,h2,h3,[role=tab],label")].find((i) => e(i) && o(i.innerText || i.getAttribute("aria-label") || "")) || null;
}
const Pt = {
  proyecto: "este proyecto",
  clave: "ori-guia",
  lado: "der",
  abajo: 12,
  retraso: 1200,
  escala: 0.95,
  saludo: "¡Hola! Soy **ORI**, la versión en dibujo de Darlan.",
  pregunta: "¿Quieres que te muestre cómo funciona {proyecto}? Son un par de minutos.",
  siNo: ["¡Sí, muéstrame!", "No, gracias"],
  vuelta: "¡Veo que has vuelto! ¿Quieres que te guíe otra vez por {proyecto}?",
  vueltaSiNo: ["Sí, guíame", "No, gracias"],
  alRechazar: "Va. Si cambias de opinión o tienes una duda, haz clic en mí.",
  fin: "¡Eso es todo! Ahora puedes explorar solo. Si tienes dudas, pregúntame: sé bastante de {proyecto}.",
  noSe: ["Mmm, eso no lo tengo anotado. Prueba con alguna de estas:", "No estoy seguro de entenderte. ¿Es alguna de estas?"],
  tutorial: [],
  faq: [],
  sugerencias: [],
  irA: (t) => {
    location.hash = t.startsWith("#") ? t : "#" + t;
  },
  rutaActual: () => location.hash || "#/",
  fuente: null,
  // Clave de localStorage compartida con el sitio: si vale 'sencilla', ORI usa una letra del sistema.
  claveTipografia: "portafolio:tipografia"
};
class jt {
  constructor(e = {}) {
    this.o = { ...Pt, ...e };
    const o = (i) => String(i).replaceAll("{proyecto}", this.o.proyecto);
    this.t = o, this.indice = kt(this.o.faq), this.estado = this.lee(), this.modo = "reposo", this.paso = -1, this.ciclo = 0, this.pose = { act: "quieto", t: 0 }, this.mira = null, this.pos = null, this.viaje = null, this.objetivo = null;
  }
  // ---------- memoria entre visitas (solo en este navegador) ----------
  lee() {
    try {
      return JSON.parse(localStorage.getItem(this.o.clave + ":ori") || "{}");
    } catch {
      return {};
    }
  }
  guarda(e) {
    Object.assign(this.estado, e);
    try {
      localStorage.setItem(this.o.clave + ":ori", JSON.stringify(this.estado));
    } catch {
    }
  }
  // ---------- montaje ----------
  montar() {
    if (this.host) return this;
    this.o.fuente && "FontFace" in window && new FontFace("Pixelify", `url(${this.o.fuente})`).load().then((a) => document.fonts.add(a)).catch(() => {
    });
    const e = this.host = document.createElement("ori-guia"), o = this.raiz = e.attachShadow({ mode: "open" });
    o.innerHTML = `<style>${zt}</style>
      <div class="foco" hidden></div>
      <button class="ori" type="button" aria-label="ORI, guía de ${O(this.o.proyecto)}: abrir ayuda" hidden><canvas width="${L}" height="${W}"></canvas></button>
      <section class="globo" role="dialog" aria-label="ORI" hidden></section>
      <button class="pestana ${this.o.lado}" type="button" hidden>ORI ✦</button>
      <p class="sr" aria-live="polite"></p>`, document.body.append(e), this.leeTipografia = () => {
      let a = null;
      try {
        a = localStorage.getItem(this.o.claveTipografia);
      } catch {
      }
      e.classList.toggle("sencilla", a === "sencilla");
    }, this.leeTipografia(), this.alAlmacen = (a) => {
      (!a.key || a.key === this.o.claveTipografia) && this.leeTipografia();
    }, addEventListener("storage", this.alAlmacen), this.$ = (a) => o.querySelector(a), this.btn = this.$(".ori"), this.globo = this.$(".globo"), this.foco = this.$(".foco"), this.lector = this.$(".sr");
    const i = this.$("canvas");
    return this.cx = i.getContext("2d"), this.cx.imageSmoothingEnabled = !1, this.grande = document.createElement("canvas"), this.grande.width = L * M, this.grande.height = W * M, this.gg = this.grande.getContext("2d", { willReadFrequently: !0 }), this.salida = this.cx.createImageData(L, W), this.lienzo = i, this.btn.addEventListener("click", () => this.alTocar()), this.$(".pestana").addEventListener("click", () => this.mostrar()), this.alTecla = (a) => {
      a.key === "Escape" && (this.modo === "tutorial" || this.modo === "chat" || this.modo === "menu") && this.cerrar();
    }, addEventListener("keydown", this.alTecla), this.alMover = (a) => {
      this.raton = [a.clientX, a.clientY, performance.now()];
    }, addEventListener("pointermove", this.alMover, { passive: !0 }), this.alCambiar = () => this.recoloca(), addEventListener("resize", this.alCambiar), this.parpadeo(), this.pos = this.casa(), requestAnimationFrame((a) => this.cuadro(a)), this.estado.escondido ? (this.modo = "escondido", this.$(".pestana").hidden = !1, this) : (setTimeout(() => this.aparecer(), this.o.retraso), this);
  }
  destruir() {
    this.ciclo++, this.muerto = !0, removeEventListener("keydown", this.alTecla), removeEventListener("pointermove", this.alMover), removeEventListener("resize", this.alCambiar), removeEventListener("storage", this.alAlmacen), clearInterval(this.vigia), this.host?.remove(), this.host = null;
  }
  async aparecer() {
    const e = this.casa();
    this.pos = { ...e, y: innerHeight + 10 }, this.btn.hidden = !1, await this.saltaA(e), this.estado.visto ? this.o.vuelta && this.o.tutorial.length && !this.yaRecibido() ? await this.recibe() : this.estado.saludado || this.guarda({ saludado: !0 }) : (this.modo = "oferta", await this.ofrecer());
  }
  // ---------- 1b. alguien que vuelve: ofrece repetir el tutorial (una vez por sesión del navegador) ----------
  yaRecibido() {
    const e = this.o.clave + ":vuelta";
    try {
      if (sessionStorage.getItem(e)) return !0;
      sessionStorage.setItem(e, "1");
    } catch {
    }
    return !1;
  }
  async recibe() {
    this.modo = "oferta", this.actua("saluda");
    const [e, o] = this.o.vueltaSiNo;
    await this.dice(this.o.vuelta, { tono: "feliz", botones: [
      { texto: e, prim: !0, accion: () => this.tutorial() },
      { texto: o, accion: () => this.rechaza() }
    ] }), this.modo === "oferta" && this.actua("quieto");
  }
  // ---------- posición de ORI ----------
  escala() {
    return innerWidth < 560 ? this.o.escala * 0.8 : this.o.escala;
  }
  tam() {
    const e = this.escala();
    return { w: 120 * e, h: 180 * e, s: e };
  }
  abajo() {
    return typeof this.o.abajo == "function" ? this.o.abajo() : this.o.abajo;
  }
  casa(e = this.o.lado) {
    const { w: o, h: i, s: a } = this.tam();
    return { x: e === "izq" ? 4 : innerWidth - o - 4, y: innerHeight - i + 6 * a - this.abajo(), s: a };
  }
  // va a un punto con un saltito en arco (o aparece directo si la persona pidió menos movimiento)
  saltaA(e) {
    if (z() || !this.pos)
      return this.pos = e, this.viaje = null, q(0);
    const o = Math.hypot(e.x - this.pos.x, e.y - this.pos.y);
    if (o < 4)
      return this.pos = e, q(0);
    const i = G(380 + o * 0.5, 420, 900);
    return new Promise((a) => {
      this.viaje = { de: { ...this.pos }, a: e, t0: performance.now(), dura: i, arco: Math.min(120, 30 + o * 0.15), ok: a };
    });
  }
  recoloca() {
    this.modo === "tutorial" && this.objetivo ? this.colocaJuntoA(this.objetivo, !1) : this.viaje || (this.pos = this.lugarLibre ? this.lugarLibre() : this.casa()), this.colocaGlobo();
  }
  // ---------- dibujo ----------
  parpadeo() {
    (async () => {
      for (; !this.muerto; )
        await q(2400 + Math.random() * 2600), this.guino = 1, await q(150), this.guino = 0;
    })();
  }
  pinta(e, o) {
    const i = performance.now();
    i - (this.ultimaPinta || 0) < 33 || (this.ultimaPinta = i, bt(this.gg, { sombra: 0, ...e }), o === "notas" && mt(this.gg, i), xt(this.grande, this.salida), this.cx.putImageData(this.salida, 0, 0));
  }
  hacia(e, o) {
    if (!this.pos) return [0, 0];
    const { s: i } = this.pos, a = this.pos.x + 120 / 2 * i, s = this.pos.y + 60 * i, l = e - a, n = o - s, h = Math.hypot(l, n) || 1, c = Math.min(1, h / 90);
    return [l / h * c, n / h * c];
  }
  cuadro(e) {
    if (this.muerto || (requestAnimationFrame((n) => this.cuadro(n)), this.btn.hidden)) return;
    const o = z() ? 0 : Math.sin(e / 640), i = this.pose.act, a = Math.floor(e / 150) % 2;
    let s;
    if (this.viaje) {
      const n = this.viaje, h = G((e - n.t0) / n.dura, 0, 1), c = Lt(h);
      this.pos = { x: nt(n.de.x, n.a.x, c), y: nt(n.de.y, n.a.y, c) - Math.sin(Math.PI * h) * n.arco, s: n.a.s }, s = { aire: 1, alto: 2, brazoI: 2.2, brazoD: 2.2, ojos: "feliz", boca: "abierta" }, h >= 1 && (this.viaje = null, this.pos = n.a, n.ok());
    } else {
      let n = [0, 0];
      if (this.objetivo) {
        const u = this.objetivo.getBoundingClientRect();
        n = this.hacia(u.left + u.width / 2, u.top + u.height / 2);
      } else this.raton && e - this.raton[2] < 5e3 && (n = this.hacia(this.raton[0], this.raton[1]));
      const h = this.hablando, c = { bob: o, mira: n, ojos: this.guino ? "cerrados" : "abiertos", boca: h && a ? "abierta" : "ninguna", cab: h ? Math.sin(e / 400) * 0.05 : 0 };
      if (i === "saluda") s = { ...c, ojos: "feliz", boca: a ? "abierta" : "sonrisa", brazoD: 2.5 + Math.sin(e / 110) * 0.45, cab: 0.06 };
      else if (i === "senala") {
        const u = n[0] >= 0, f = 2.3 + Math.sin(e / 260) * 0.08;
        s = { ...c, brazoD: u ? f : 0, brazoI: u ? 0 : f };
      } else if (i === "piensa") s = { ...c, ojos: "cerrados", boca: "ninguna", cab: 0.14, brazoD: 1.3 + Math.sin(e / 200) * 0.06 };
      else if (i === "celebra") {
        const u = Math.sin(e / 170);
        s = { alto: z() ? 0 : Math.abs(u) * 7, aire: Math.abs(u) * 0.4, brazoI: 0.3 + Math.max(0, u) * 2.4, brazoD: 0.3 + Math.max(0, -u) * 2.4, ojos: "feliz", boca: "abierta", cab: u * 0.1 };
      } else s = c;
    }
    this.pinta(s, i === "celebra" ? "notas" : null);
    const { s: l } = this.pos;
    this.btn.style.transform = `translate3d(${Math.round(this.pos.x)}px,${Math.round(this.pos.y)}px,0)`, this.lienzo.style.width = Math.round(120 * l) + "px", this.lienzo.style.height = Math.round(180 * l) + "px", this.objetivo && this.pintaFoco(), this.globo.hidden || this.colocaGlobo();
  }
  actua(e) {
    this.pose = { act: e, t: performance.now() };
  }
  // ---------- globo de texto ----------
  colocaGlobo() {
    const e = this.globo, o = e.offsetWidth, i = e.offsetHeight, { w: a, h: s } = this.tam(), l = 8;
    if (!this.pos) return;
    let n, h;
    innerWidth < 560 ? (n = (innerWidth - o) / 2, h = this.pos.y - i + s * 0.12, h < l && (h = this.pos.y + s - 6)) : (n = this.pos.x + a / 2 < innerWidth / 2 ? this.pos.x + a * 0.86 : this.pos.x + a * 0.14 - o, h = this.pos.y + s * 0.55 - i), n = G(n, l, innerWidth - o - l), h = G(h, l, innerHeight - i - l), e.style.transform = `translate3d(${Math.round(n)}px,${Math.round(h)}px,0)`;
  }
  ocultaGlobo() {
    this.globo.classList.remove("ver"), this.globo.hidden = !0, this.globo.replaceChildren(), this.hablando = !1;
  }
  /**
   * Muestra el globo: un texto que se escribe letra por letra (con voz) y botones.
   * botones: [{ texto, accion, prim?, sec?, deshabilitado? }]
   */
  async dice(e, { botones: o = [], cab: i = "", pista: a = "", progreso: s = null, tono: l = "normal", enfocar: n = !1 } = {}) {
    const h = ++this.ciclo, c = this.globo;
    c.className = "globo", c.hidden = !1, c.innerHTML = `${i ? `<div class="cab"><b>${O(i)}</b><button class="x" type="button" aria-label="Cerrar">✕</button></div>` : ""}<p class="texto"></p>${a ? `<p class="pista">${V(a)}</p>` : ""}<div class="botones"></div>${s != null ? `<div class="progreso" aria-hidden="true"><i style="width:${Math.round(s * 100)}%"></i></div>` : ""}`, c.querySelector(".x")?.addEventListener("click", () => this.cerrar());
    const u = c.querySelector(".botones");
    for (const d of o) {
      const w = document.createElement("button");
      w.type = "button", w.className = "boton" + (d.prim ? " prim" : "") + (d.sec ? " sec" : ""), w.textContent = d.texto, d.deshabilitado && (w.disabled = !0), d.id && (w.dataset.id = d.id), w.addEventListener("click", () => d.accion()), u.append(w);
    }
    o.length || u.remove(), requestAnimationFrame(() => c.classList.add("ver")), this.colocaGlobo();
    const f = c.querySelector(".texto"), v = this.t(e), p = lt(v);
    this.lector.textContent = p, n && u.querySelector?.(".prim, .boton")?.focus({ preventScroll: !0 });
    let y = !1;
    if (f.addEventListener("click", () => {
      y = !0;
    }, { once: !0 }), this.hablando = !0, !z())
      for (let d = 0; d < p.length; d++) {
        if (h !== this.ciclo) return !1;
        if (y) break;
        f.textContent = p.slice(0, d + 1), st(p[d]) && at(l), await q(p[d] === "." || p[d] === "?" ? 160 : 26);
      }
    return h !== this.ciclo ? !1 : (f.innerHTML = V(v), this.hablando = !1, !0);
  }
  // ---------- 1. la oferta ----------
  async ofrecer() {
    this.modo = "oferta", this.actua("saluda");
    const [e, o] = this.o.siNo;
    await this.dice(`${this.o.saludo} ${this.o.pregunta}`, { tono: "feliz", botones: [
      { texto: e, prim: !0, accion: () => {
        this.guarda({ visto: !0 }), this.tutorial();
      } },
      { texto: o, accion: () => {
        this.guarda({ visto: !0 }), this.rechaza();
      } }
    ] }), this.modo === "oferta" && this.actua("quieto");
  }
  async rechaza() {
    if (this.modo = "reposo", this.actua("quieto"), await this.dice(this.o.alRechazar)) {
      const o = this.ciclo;
      await q(4500), o === this.ciclo && this.modo === "reposo" && this.ocultaGlobo();
    }
  }
  // ---------- clic en ORI: menú ----------
  alTocar() {
    if (!this.viaje) {
      if (this.modo === "tutorial") return this.muestraPaso();
      if (this.modo === "chat") return this.cerrar();
      if (this.modo === "menu") return this.cerrar();
      this.modo !== "oferta" && this.menu();
    }
  }
  menu() {
    this.modo = "menu", this.actua("saluda"), setTimeout(() => this.modo === "menu" && this.actua("quieto"), 1200);
    const e = [{ texto: "Tengo una pregunta", prim: !0, accion: () => this.chat() }];
    this.o.tutorial.length ? e.unshift({ texto: this.estado.terminado ? "Repetir el tutorial" : "Ver el tutorial", prim: !0, accion: () => this.tutorial() }) : e[0].prim = !0, e.length > 1 && (e[1].prim = !1), e.push({ texto: it() ? "🔇 Silenciar mi voz" : "🔊 Activar mi voz", sec: !0, accion: () => {
      wt(!it()), this.menu();
    } }), e.push({ texto: "Escóndete", sec: !0, accion: () => this.esconder() }), this.dice(g(["¿En qué te ayudo?", "¡Dime!", "¿Qué necesitas?"]), { cab: this.o.proyecto, botones: e, enfocar: !0 });
  }
  cerrar() {
    this.ciclo++, this.modo === "tutorial" && this.quitaFoco(), this.modo = "reposo", this.actua("quieto"), this.ocultaGlobo(), this.lugarLibre = null, this.saltaA(this.casa()), this.btn.focus({ preventScroll: !0 });
  }
  esconder() {
    this.cerrar(), this.modo = "escondido", this.btn.hidden = !0, this.$(".pestana").hidden = !1, this.guarda({ escondido: !0 });
  }
  mostrar() {
    this.$(".pestana").hidden = !0, this.btn.hidden = !1, this.guarda({ escondido: !1 }), this.pos = this.casa(), this.menu();
  }
  // ---------- 2. el tutorial ----------
  tutorial(e = 0) {
    if (!this.o.tutorial.length) return this.chat();
    this.modo = "tutorial", this.paso = e - 1, this.vistos = /* @__PURE__ */ new Set(), this.siguiente();
  }
  // pasos que no aplican ahora (p. ej. «entra con un rol» cuando ya entraste) se saltan
  aplica(e) {
    const o = this.o.tutorial[e];
    return o && (!o.cuando || o.cuando());
  }
  siguiente() {
    let e = this.paso + 1;
    for (; e < this.o.tutorial.length && !this.aplica(e); ) e++;
    if (e >= this.o.tutorial.length) return this.terminaTutorial();
    this.paso = e, this.muestraPaso();
  }
  anterior() {
    let e = this.paso - 1;
    for (; e >= 0 && !this.aplica(e); ) e--;
    e < 0 || (this.paso = e, this.muestraPaso());
  }
  async muestraPaso() {
    let e = ++this.ciclo;
    const o = this.o.tutorial[this.paso], i = this.o.tutorial.length;
    if (clearInterval(this.vigia), this.quitaClic?.(), this.vistos?.add(this.paso), this.actua("quieto"), this.ocultaGlobo(), o.ruta && this.o.rutaActual() !== o.ruta && (this.o.irA(o.ruta), await q(500)), o.antes)
      try {
        await o.antes();
      } catch {
      }
    if (e !== this.ciclo) return;
    let a = null;
    if (o.elemento) {
      for (let u = 0; u < 5e3 && !(a = ct(o.elemento)); u += 200)
        if (await q(200), e !== this.ciclo) return;
    }
    if (a) {
      const u = a.getBoundingClientRect();
      (u.top < 60 || u.bottom > innerHeight - 20) && (a.scrollIntoView({ block: "center", behavior: z() ? "instant" : "smooth" }), await q(450)), this.objetivo = a, this.foco.hidden = !1, this.pintaFoco(), await this.colocaJuntoA(a);
    } else
      this.quitaFoco(), await this.saltaA(this.casa());
    if (e !== this.ciclo) return;
    this.actua(a ? "senala" : "quieto");
    const s = !this.o.tutorial.slice(this.paso + 1).some((u, f) => this.aplica(this.paso + 1 + f)), l = this.o.tutorial.slice(0, this.paso).some((u, f) => this.aplica(f)), n = o.esperar || (o.clic ? { pista: o.pista || "Haz clic en la parte resaltada para seguir." } : null), h = !n || n.hasta && n.hasta(), c = [];
    if (l && c.push({ texto: "← Atrás", accion: () => this.anterior() }), n?.hazlo && c.push({ texto: n.hazloTexto || "Hazlo tú, ORI", accion: () => {
      try {
        n.hazlo(ct(o.elemento));
      } catch {
      }
    } }), c.push({ texto: s ? "Terminar" : "Siguiente →", prim: !0, id: "sig", deshabilitado: !h && !o.clic, accion: () => this.siguiente() }), c.push({ texto: "Salir", sec: !0, accion: () => this.saleTutorial() }), !!await this.dice(o.texto, { cab: `${this.o.proyecto} · paso ${this.cuenta()}`, botones: c, pista: n && n.pista || "", progreso: (this.paso + 1) / i }) && (e = this.ciclo, n?.hasta && !h && (this.vigia = setInterval(() => {
      if (e !== this.ciclo) return clearInterval(this.vigia);
      n.hasta() && (clearInterval(this.vigia), this.actua("saluda"), setTimeout(() => e === this.ciclo && this.siguiente(), 700));
    }, 300)), o.clic && a)) {
      const u = (f) => {
        a.contains(f.target) && (this.quitaClic(), setTimeout(() => e === this.ciclo && this.siguiente(), o.esperaTrasClic ?? 600));
      };
      document.addEventListener("click", u, !0), this.quitaClic = () => {
        document.removeEventListener("click", u, !0), this.quitaClic = null;
      };
    }
  }
  // «paso X de N»: los pasos ya mostrados antes de este + todos los que faltan (así el total no salta al cambiar de pantalla)
  cuenta() {
    const e = [...this.vistos || []].filter((o) => o < this.paso).length;
    return `${e + 1} de ${e + this.o.tutorial.length - this.paso}`;
  }
  saleTutorial() {
    clearInterval(this.vigia), this.quitaClic?.(), this.cerrar(), this.dice("Ok, lo dejamos aquí. Haz clic en mí cuando quieras seguir o preguntarme algo.").then((e) => {
      if (e) {
        const o = this.ciclo;
        setTimeout(() => o === this.ciclo && this.ocultaGlobo(), 4e3);
      }
    });
  }
  async terminaTutorial() {
    clearInterval(this.vigia), this.quitaClic?.(), this.quitaFoco(), this.guarda({ terminado: !0 }), this.modo = "chat", await this.saltaA(this.casa()), this.actua("celebra"), setTimeout(() => this.pose.act === "celebra" && this.actua("quieto"), 3e3), this.chat(this.o.fin);
  }
  pintaFoco() {
    const e = this.objetivo;
    if (!e || !e.isConnected) {
      this.quitaFoco();
      return;
    }
    const o = e.getBoundingClientRect(), i = 6;
    this.foco.style.transform = `translate3d(${Math.round(o.left - i)}px,${Math.round(o.top - i)}px,0)`, this.foco.style.width = Math.round(o.width + i * 2) + "px", this.foco.style.height = Math.round(o.height + i * 2) + "px";
  }
  quitaFoco() {
    this.objetivo = null, this.foco.hidden = !0;
  }
  // elige la esquina donde ORI y su globo tapan menos el elemento resaltado (prefiere las de abajo)
  colocaJuntoA(e, o = !0) {
    const i = e.getBoundingClientRect(), { w: a, h: s, s: l } = this.tam(), n = Math.min(360, innerWidth - 16), h = 190, c = innerWidth < 560, f = [["izq", "abajo"], ["der", "abajo"], ["izq", "arriba"], ["der", "arriba"]].map(([v, p]) => {
      const y = this.casa(v), d = p === "abajo" ? y.y : 70, w = c ? { l: 0, r: innerWidth, t: p === "abajo" ? d - h : d, b: p === "abajo" ? d + s : d + s + h } : v === "izq" ? { l: y.x, r: y.x + a + n, t: Math.min(d, d + s * 0.55 - h), b: d + s } : { l: y.x - n, r: y.x + a, t: Math.min(d, d + s * 0.55 - h), b: d + s }, $ = Math.max(0, Math.min(w.r, i.right) - Math.max(w.l, i.left)), P = Math.max(0, Math.min(w.b, i.bottom) - Math.max(w.t, i.top));
      return { pos: { x: y.x, y: d, s: l }, tapa: $ * P + (p === "arriba" ? 1 : 0) };
    }).sort((v, p) => v.tapa - p.tapa)[0].pos;
    return this.lugarLibre = () => this.objetivo ? this.colocaJuntoA(this.objetivo, !1) : this.casa(), o ? this.saltaA(f) : (this.pos = f, f);
  }
  // ---------- 3. preguntas frecuentes ----------
  chat(e) {
    this.ciclo++, this.modo = "chat", this.quitaFoco(), this.lugarLibre = null, this.actua("quieto"), this.viaje || this.saltaA(this.casa());
    const o = this.globo;
    o.hidden = !1, o.className = "globo chat", o.innerHTML = `<div class="cab"><b>Preguntas sobre ${O(this.o.proyecto)}</b><button class="x" type="button" aria-label="Cerrar">✕</button></div>
      <div class="log" role="log" aria-live="polite"></div><div class="chips"></div>
      <form><input type="text" placeholder="Escribe tu pregunta…" aria-label="Tu pregunta" maxlength="200" autocomplete="off"><button class="boton prim" type="submit">Enviar</button></form>`, requestAnimationFrame(() => o.classList.add("ver")), o.querySelector(".x").addEventListener("click", () => this.cerrar());
    const i = o.querySelector("input");
    o.querySelector("form").addEventListener("submit", (s) => {
      s.preventDefault();
      const l = i.value.trim();
      l && (i.value = "", this.pregunta(l));
    }), this.ponChips(this.o.sugerencias);
    const a = this.historial || [];
    for (const [s, l] of a) this.agregaMsg(s, l, !0);
    this.colocaGlobo(), e ? this.respondeOri(e) : a.length || this.respondeOri(g(["Pregúntame lo que quieras sobre {proyecto}. También puedes tocar una de las sugerencias.", "¿Qué te gustaría saber de {proyecto}?"])), setTimeout(() => i.focus({ preventScroll: !0 }), 50);
  }
  ponChips(e, o = []) {
    const i = this.globo.querySelector(".chips");
    if (i) {
      i.innerHTML = "";
      for (const a of e) {
        const s = document.createElement("button");
        s.type = "button", s.className = "chip", s.textContent = a, s.addEventListener("click", () => this.pregunta(a)), i.append(s);
      }
      for (const a of o) {
        const s = document.createElement("button");
        s.type = "button", s.className = "chip", s.textContent = a.texto, s.addEventListener("click", a.accion), i.append(s);
      }
    }
  }
  agregaMsg(e, o, i = !1) {
    const a = this.globo.querySelector(".log");
    if (!a) return null;
    const s = document.createElement("div");
    return s.className = "msg " + (e === "ori" ? "ori-m" : "yo-m"), s.innerHTML = o, a.append(s), a.scrollTop = a.scrollHeight, i || (s._entrada = [e, o], this.historial = [...this.historial || [], s._entrada].slice(-30)), s;
  }
  async respondeOri(e) {
    const o = ++this.ciclo, i = this.t(e), a = lt(i), s = this.agregaMsg("ori", "");
    if (s) {
      if (this.hablando = !0, !z()) for (let l = 0; l < a.length && o === this.ciclo; l++)
        s.textContent = a.slice(0, l + 1), st(a[l]) && at(), l % 6 === 0 && (s.parentElement.scrollTop = 1e6), await q(18);
      s.innerHTML = V(i), this.hablando = !1, s._entrada && (s._entrada[1] = V(i)), s.parentElement.scrollTop = 1e6, this.colocaGlobo();
    }
  }
  async pregunta(e) {
    this.agregaMsg("yo", O(e));
    const o = e.toLowerCase();
    if (/tutorial|recorrido|guia|guía|muestrame|muéstrame/.test(o) && this.o.tutorial.length)
      return await this.respondeOri("¡Claro! Vamos paso a paso."), await q(600), this.tutorial();
    if (/^(hola|buenas|hey|holi)\b/.test(o)) return this.respondeOri("¡Hola! ¿Qué quieres saber de {proyecto}?");
    if (/gracias|genial|excelente|chevere|chévere|bacan/.test(o))
      return this.actua("saluda"), setTimeout(() => this.actua("quieto"), 1400), this.respondeOri(g(["¡De nada! Para eso estoy.", "¡Con gusto!"]));
    this.actua("piensa"), await q(z() ? 0 : 450), this.actua("quieto");
    const { mejor: i, puntaje: a, parecidas: s } = Ct(this.indice, e);
    if (i && a >= 0.34) {
      await this.respondeOri(i.respuesta);
      const l = [];
      i.paso != null && this.o.tutorial[i.paso] && l.push({ texto: "👉 Muéstramelo", accion: () => this.tutorial(i.paso) });
      const n = s.filter((h) => h !== i).map((h) => h.preguntas[0]).slice(0, 2);
      this.ponChips(n.length ? n : this.o.sugerencias, l);
    } else {
      const l = (s.length ? s.map((n) => n.preguntas[0]) : this.o.sugerencias).slice(0, 4);
      await this.respondeOri(g(this.o.noSe)), this.ponChips(l);
    }
  }
}
function Rt(t) {
  return new jt(t).montar();
}
export {
  jt as OriGuia,
  ct as buscaElemento,
  Rt as crearOri
};
