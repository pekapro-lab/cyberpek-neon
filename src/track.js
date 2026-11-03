import * as THREE from 'three';
export const W = 28, HALF = 12; // ancho de pista y límite lateral de las naves
function bump(t) { return Math.sin(Math.PI * t) ** 2; }
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const hex = n => '#' + n.toString(16).padStart(6, '0');

export function buildTrack(def, q) {
  const R = 360, ctrl = [];
  const K = 64;
  for (let i = 0; i < K; i++) {
    const u = i / K; let dr = 0, dy = 0;
    for (const [a, b, k, p] of def.curves) if (u >= a && u < b) { const t = (u - a) / (b - a); dr = -k * 0.32 * bump(t); dy = p * 90 * Math.sin(Math.PI * t); }
    const ang = u * Math.PI * 2, r = R * (1 + dr);
    ctrl.push(new THREE.Vector3(Math.cos(ang) * r * 1.35, dy, Math.sin(ang) * r));
  }
  // suavizado de elevación
  const curve = new THREE.CatmullRomCurve3(ctrl, true, 'centripetal');
  const length = curve.getLength(); const N = Math.ceil(length / 3); const ds = length / N;
  const P = curve.getSpacedPoints(N).slice(0, N);
  for (let pass = 0; pass < 6; pass++) { const ys = P.map(p => p.y); for (let i = 0; i < N; i++) P[i].y = (ys[(i - 2 + N) % N] + ys[(i - 1 + N) % N] + ys[i] + ys[(i + 1) % N] + ys[(i + 2) % N]) / 5; }
  const T = [], L = [], U = [], Kc = [];
  const Y = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < N; i++) T.push(P[(i + 1) % N].clone().sub(P[(i - 1 + N) % N]).normalize());
  for (let i = 0; i < N; i++) { const a = T[i], b = T[(i + 3) % N]; Kc.push((a.x * b.z - a.z * b.x) * -1 / (3 * ds)); }
  // suaviza curvatura
  const Ks = Kc.map((_, i) => { let s = 0; for (let j = -6; j <= 6; j++) s += Kc[(i + j + N) % N]; return s / 13; });
  for (let i = 0; i < N; i++) {
    const l0 = new THREE.Vector3().crossVectors(Y, T[i]).normalize(), u0 = new THREE.Vector3().crossVectors(T[i], l0);
    const a = THREE.MathUtils.clamp(Ks[i] * 60, -0.42, 0.42);
    L.push(l0.clone().multiplyScalar(Math.cos(a)).addScaledVector(u0, -Math.sin(a)));
    U.push(u0.clone().multiplyScalar(Math.cos(a)).addScaledVector(l0, Math.sin(a)));
  }
  const tr = { def, P, T, L, U, K: Ks, N, ds, length, group: new THREE.Group(), pads: [], anim: [] };
  const g = tr.group;
  const grid = hex(def.grid), hor = hex(def.hor);
  // Textura de asfalto neón
  const roadTex = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#07081a'; c.fillRect(0, 0, w, h);
    c.strokeStyle = grid + '55'; c.lineWidth = 2;
    for (let x = 0; x <= w; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let y = 0; y <= h; y += 32) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    c.fillStyle = hor + '99'; c.fillRect(w / 2 - 1.5, 0, 3, h / 3);
    c.fillStyle = grid; c.fillRect(0, 0, 8, h); c.fillRect(w - 8, 0, 8, h);
  });
  roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping;
  const ribbon = (offA, offB, hA, hB, vScale) => {
    const pos = new Float32Array((N + 1) * 6), uv = new Float32Array((N + 1) * 4), idx = [];
    for (let i = 0; i <= N; i++) {
      const k = i % N, p = P[k];
      const a = p.clone().addScaledVector(L[k], offA).addScaledVector(U[k], hA), b = p.clone().addScaledVector(L[k], offB).addScaledVector(U[k], hB);
      pos.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6); uv.set([0, i * ds / vScale, 1, i * ds / vScale], i * 4);
      if (i < N) { const j = i * 2; idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals(); return geo;
  };
  g.add(new THREE.Mesh(ribbon(W / 2, -W / 2, 0, 0, W), new THREE.MeshStandardMaterial({ map: roadTex, emissiveMap: roadTex, emissive: 0xffffff, emissiveIntensity: 0.45, metalness: 0.25, roughness: 0.7, side: THREE.DoubleSide })));
  // bajo de pista
  g.add(new THREE.Mesh(ribbon(W / 2 + 1, -W / 2 - 1, -1.2, -1.2, W), new THREE.MeshBasicMaterial({ color: 0x05060f, side: THREE.DoubleSide })));
  const add = new THREE.MeshBasicMaterial({ color: def.grid, transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const add2 = new THREE.MeshBasicMaterial({ color: def.hor, transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  g.add(new THREE.Mesh(ribbon(W / 2, W / 2, 0, 1.8, W), add)); g.add(new THREE.Mesh(ribbon(-W / 2, -W / 2, 0, 1.8, W), add2));
  g.add(new THREE.Mesh(ribbon(W / 2, W / 2, 1.7, 2.05, W), new THREE.MeshBasicMaterial({ color: def.grid, side: THREE.DoubleSide })));
  g.add(new THREE.Mesh(ribbon(-W / 2, -W / 2, 1.7, 2.05, W), new THREE.MeshBasicMaterial({ color: def.hor, side: THREE.DoubleSide })));
  const place = (obj, i, x = 0, h = 0) => { const m = new THREE.Matrix4().makeBasis(L[i], U[i], T[i]); obj.quaternion.setFromRotationMatrix(m); obj.position.copy(P[i]).addScaledVector(L[i], x).addScaledVector(U[i], h); return obj; };
  tr.place = place;
  // Portales láser
  const gateMat = new THREE.MeshBasicMaterial({ color: def.portal });
  const gateGeo = new THREE.TorusGeometry(W / 2 + 2, 0.45, 6, 32, Math.PI);
  const nG = 12;
  for (let k = 0; k < nG; k++) { const i = Math.floor((k + 0.5) / nG * N); const m = place(new THREE.Mesh(gateGeo, k % 2 ? gateMat : new THREE.MeshBasicMaterial({ color: def.hor })), i); g.add(m); tr.anim.push(m); }
  // Línea de salida
  const chk = canvasTex(128, 32, (c) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) { c.fillStyle = (x + y) % 2 ? '#ffffff' : '#000'; c.fillRect(x * 8, y * 8, 8, 8); } });
  const start = new THREE.Mesh(new THREE.PlaneGeometry(W, 4), new THREE.MeshBasicMaterial({ map: chk })); start.rotation.x = -Math.PI / 2;
  const sg = place(new THREE.Group(), 0, 0, 0.05); sg.add(start); g.add(sg);
  const banner = new THREE.Mesh(new THREE.BoxGeometry(W + 6, 1.4, 0.6), new THREE.MeshBasicMaterial({ color: def.hor })); place(banner, 0, 0, 12); g.add(banner);
  for (const sx of [1, -1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.8, 12, 0.8), new THREE.MeshBasicMaterial({ color: def.grid })); place(p, 0, sx * (W / 2 + 2.5), 6); g.add(p); }
  // Plataformas de aceleración
  const padTex = canvasTex(64, 128, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.strokeStyle = '#00ff9d'; c.lineWidth = 8; for (let y = 0; y < h; y += 32) { c.beginPath(); c.moveTo(6, y + 28); c.lineTo(w / 2, y + 6); c.lineTo(w - 6, y + 28); c.stroke(); } });
  padTex.wrapT = THREE.RepeatWrapping; tr.padTex = padTex;
  const padMat = new THREE.MeshBasicMaterial({ map: padTex, opacity: 0.6, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const r = rng(def.id.length * 977 + 13);
  for (let k = 0; k < 7; k++) {
    const i = Math.floor((0.06 + k / 7 + r() * 0.04) * N) % N, x = (Math.floor(r() * 3) - 1) * 7;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 10), padMat); m.rotation.x = -Math.PI / 2;
    const pg = place(new THREE.Group(), i, x, 0.08); pg.add(m); g.add(pg);
    tr.pads.push({ s: i * ds, x });
  }
  buildScenery(tr, q, r);
  return tr;
}

function buildScenery(tr, q, r) {
  const { def, P, N, group: g } = tr;
  const n = q === 'low' ? 140 : 260;
  const sub = []; for (let i = 0; i < N; i += 6) sub.push(P[i]);
  const far = (x, z, d) => { for (const p of sub) { const dx = p.x - x, dz = p.z - z; if (dx * dx + dz * dz < d * d) return false; } return true; };
  const winTex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#05060e'; x.fillRect(0, 0, 64, 128);
    for (let yy = 4; yy < 128; yy += 8) for (let xx = 4; xx < 64; xx += 8) if (Math.random() < 0.45) { x.fillStyle = Math.random() < 0.5 ? '#ffffff' : '#88aaff'; x.globalAlpha = 0.3 + Math.random() * 0.7; x.fillRect(xx, yy, 4, 4); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 6); return t; })();
  let geo, mat;
  if (def.scenery === 'asteroids') { geo = new THREE.IcosahedronGeometry(1, 0); mat = new THREE.MeshStandardMaterial({ color: 0x2a2440, roughness: 0.8, metalness: 0.2, emissive: 0x220a33, flatShading: true }); }
  else if (def.scenery === 'core') { geo = new THREE.BoxGeometry(1, 1, 1); mat = new THREE.MeshBasicMaterial({ map: winTex, color: 0x66ffcc }); }
  else { geo = new THREE.BoxGeometry(1, 1, 1); mat = new THREE.MeshBasicMaterial({ map: winTex, color: def.scenery === 'star' ? 0xffaa66 : 0xaaaaff }); }
  const inst = new THREE.InstancedMesh(geo, mat, n); const m = new THREE.Matrix4(), qu = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const col = new THREE.Color(); let c = 0, tries = 0;
  const edges = [];
  while (c < n && tries++ < n * 20) {
    const i = Math.floor(r() * N), side = r() < 0.5 ? 1 : -1, off = 30 + r() * 220;
    p.copy(P[i]).addScaledVector(tr.L[i], side * off);
    if (!far(p.x, p.z, 34)) continue;
    if (def.scenery === 'asteroids') { const sz = 4 + r() * 18; s.set(sz, sz * (0.6 + r() * 0.6), sz); p.y += (r() - 0.3) * 120; qu.setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6)); }
    else { const h = 30 + r() ** 2 * (def.scenery === 'core' ? 260 : 200), w = 10 + r() * 22; s.set(w, h, w * (0.7 + r() * 0.6)); p.y = P[i].y - 80 + h / 2; qu.identity(); edges.push([p.clone(), s.clone()]); }
    m.compose(p, qu, s); inst.setMatrixAt(c, m); col.setHSL(r(), 0.3, 0.6 + r() * 0.4); inst.setColorAt(c, col); c++;
  }
  inst.count = c; g.add(inst);
  // Aristas de neón en edificios (una LineSegments fusionada)
  if (edges.length) {
    const arr = []; const pick = [def.grid, def.hor];
    const cols = [];
    for (const [pp, ss] of edges.slice(0, q === 'low' ? 60 : 140)) {
      const hx = ss.x / 2, hy = ss.y / 2, hz = ss.z / 2, cc = new THREE.Color(pick[Math.floor(r() * 2)]);
      const corners = [[-hx, hz], [hx, hz], [hx, -hz], [-hx, -hz]];
      for (const [a, b] of corners) { arr.push(pp.x + a, pp.y - hy, pp.z + b, pp.x + a, pp.y + hy, pp.z + b); cols.push(cc.r, cc.g, cc.b, cc.r, cc.g, cc.b); }
      for (let k = 0; k < 4; k++) { const [a, b] = corners[k], [a2, b2] = corners[(k + 1) % 4]; arr.push(pp.x + a, pp.y + hy, pp.z + b, pp.x + a2, pp.y + hy, pp.z + b2); cols.push(cc.r, cc.g, cc.b, cc.r, cc.g, cc.b); }
    }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); lg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ vertexColors: true })));
  }
  // Suelo cuadriculado lejano
  const minY = Math.min(...P.map(p => p.y)) - 80;
  const gh = new THREE.GridHelper(3000, 120, def.grid, def.grid); gh.position.y = minY; gh.material.transparent = true; gh.material.opacity = 0.18; g.add(gh);
  // Hologramas
  const holo = (txt, color) => { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'); x.font = 'bold 72px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = color; x.shadowBlur = 20; x.fillStyle = color; x.fillText(txt, 256, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const words = ['CYBERPEK', 'NEÓN', 'PEKAPRO', '電脳', 'TURBO', 'ネオン'];
  for (let k = 0; k < 8; k++) {
    const i = Math.floor((k + 0.25) / 8 * N), side = k % 2 ? 1 : -1;
    const mm = new THREE.Mesh(new THREE.PlaneGeometry(48, 12), new THREE.MeshBasicMaterial({ map: holo(words[k % words.length], hex(k % 2 ? def.grid : def.hor)), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    tr.place(mm, i, side * (W / 2 + 30), 22); mm.lookAt(P[(i + 25) % N].clone().setY(mm.position.y)); g.add(mm);
  }
  if (def.scenery === 'star') { const sun = new THREE.Mesh(new THREE.SphereGeometry(260, 32, 16), new THREE.MeshBasicMaterial({ color: 0xffaa33 })); sun.position.set(0, -420, 0); g.add(sun); const sun2 = new THREE.Mesh(new THREE.SphereGeometry(90, 24, 12), new THREE.MeshBasicMaterial({ color: 0xff3355 })); sun2.position.set(1100, 220, -900); g.add(sun2); }
  if (def.scenery === 'orion' || def.scenery === 'asteroids') { const pl = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.MeshStandardMaterial({ color: 0x331144, emissive: 0x110022, roughness: 1 })); pl.position.set(-1400, 300, 1200); g.add(pl); }
}
export function frameAt(tr, s, out) {
  const f = ((s % tr.length) + tr.length) % tr.length / tr.ds; const i = Math.floor(f) % tr.N, j = (i + 1) % tr.N, a = f - Math.floor(f);
  out.p.copy(tr.P[i]).lerp(tr.P[j], a); out.t.copy(tr.T[i]).lerp(tr.T[j], a).normalize(); out.l.copy(tr.L[i]).lerp(tr.L[j], a).normalize(); out.u.copy(tr.U[i]).lerp(tr.U[j], a).normalize();
  out.k = tr.K[i] * (1 - a) + tr.K[j] * a; return out;
}
export function curvAt(tr, s) { const i = Math.floor(((s % tr.length) + tr.length) % tr.length / tr.ds) % tr.N; return tr.K[i]; }
