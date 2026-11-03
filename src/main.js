import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SHIPS, PILOTS, TRACKS } from './data.js';
import { buildShip } from './ships.js';
import { buildTrack, frameAt, curvAt, HALF } from './track.js';
import { Sfx, Music } from './audio.js';

const VERSION = '0.3.1';
const KMH = 0.2; // unidades/s por km/h (escala 0.2: cifras creíbles, misma sensación)
const $ = id => document.getElementById(id);
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isTouch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
const params = new URLSearchParams(location.search);
let quality = params.get('q') || localStorage.getItem('cyberpek.q') || (isIOS ? 'med' : isTouch ? 'med' : 'high');

const save = JSON.parse(localStorage.getItem('cyberpek.save') || '{}');
const cfg = { ship: save.ship || 'valkyrie', pilot: save.pilot || 'nyx', track: save.track || 'neotokyo', callsign: save.callsign || 'PEKA', diff: save.diff || 'normal' };
const DIFF = { easy: { name: 'FÁCIL', skill: 0.86, corner: 1.6, rub: 1.04, k: 0.002, cap: 1.0 }, normal: { name: 'NORMAL', skill: 0.95, corner: 2.1, rub: 1.05, k: 0.003, cap: 1.04 }, hard: { name: 'DIFÍCIL', skill: 1.0, corner: 2.7, rub: 1.07, k: 0.004, cap: 1.09 } };
const records = JSON.parse(localStorage.getItem('cyberpek.records') || '{}');
const persist = () => { localStorage.setItem('cyberpek.save', JSON.stringify(cfg)); localStorage.setItem('cyberpek.records', JSON.stringify(records)); };

// ---------- Render ----------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality === 'high', powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.3, 4000);
scene.add(camera);
scene.add(new THREE.HemisphereLight(0x8899ff, 0x220033, 1.2));
const sunL = new THREE.DirectionalLight(0xffffff, 0.8); sunL.position.set(200, 400, 100); scene.add(sunL);
import('three/examples/jsm/environments/RoomEnvironment.js').then(({ RoomEnvironment }) => { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.6; pm.dispose(); });
let composer, bloom;
function setupQuality() {
  const pr = Math.min(devicePixelRatio, quality === 'high' ? 2 : quality === 'med' ? 1.5 : 1);
  renderer.setPixelRatio(pr);
  composer = new EffectComposer(renderer); composer.setPixelRatio(pr);
  composer.addPass(new RenderPass(scene, camera));
  if (quality !== 'low') { bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.7, 0.45, 0.45); composer.addPass(bloom); } else bloom = null;
  composer.addPass(new OutputPass()); resize();
}
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); composer.setSize(w, h);
  if (bloom) { const f = quality === 'high' ? 0.5 : 0.35; bloom.resolution.set(w * f, h * f); bloom.setSize(Math.round(w * f * renderer.getPixelRatio()), Math.round(h * f * renderer.getPixelRatio())); }
  camera.aspect = w / h; camera.fov = w < h ? 82 : 68; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); setupQuality();

// Cielo degradado + estrellas
const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, c3: { value: new THREE.Color() } },
  vertexShader: 'varying vec3 vp; void main(){ vp=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'uniform vec3 c1,c2,c3; varying vec3 vp; void main(){ float h=vp.y; vec3 c=mix(c2,c1,smoothstep(0.,.6,h)); c=mix(c,c3*.55,exp(-abs(h)*14.)*.8); if(h<0.) c=mix(c2,vec3(0.01),smoothstep(0.,-.4,h)); gl_FragColor=vec4(c,1.); }' });
const sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 16), skyMat); scene.add(sky);
{ const n = 1500, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const v = new THREE.Vector3().randomDirection(); v.y = Math.abs(v.y) * 0.9 + 0.05; v.normalize().multiplyScalar(2800); a.set([v.x, v.y, v.z], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); sky.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false }))); }

// Estelas hiperespaciales (pegadas a la cámara)
const streakN = quality === 'low' ? 80 : 160;
const streakPos = new Float32Array(streakN * 6), streakData = [];
for (let i = 0; i < streakN; i++) streakData.push({ x: 0, y: 0, z: 0 });
const streakGeo = new THREE.BufferGeometry(); streakGeo.setAttribute('position', new THREE.BufferAttribute(streakPos, 3));
const streakMat = new THREE.LineBasicMaterial({ color: 0x5fb8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
const streaks = new THREE.LineSegments(streakGeo, streakMat); streaks.frustumCulled = false; camera.add(streaks);
function resetStreak(d, far) { const a = Math.random() * Math.PI * 2, r = 4 + Math.random() * 14; d.x = Math.cos(a) * r; d.y = Math.sin(a) * r * 0.7; d.z = far ? -60 - Math.random() * 20 : -Math.random() * 80; }
streakData.forEach(d => resetStreak(d, false));

// Chispas
const SPK = 120, spkPos = new Float32Array(SPK * 3), spk = [];
for (let i = 0; i < SPK; i++) spk.push({ p: new THREE.Vector3(0, -9999, 0), v: new THREE.Vector3(), life: 0 });
const spkGeo = new THREE.BufferGeometry(); spkGeo.setAttribute('position', new THREE.BufferAttribute(spkPos, 3));
const sparks = new THREE.Points(spkGeo, new THREE.PointsMaterial({ color: 0xffdd66, size: 0.18, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); sparks.frustumCulled = false; scene.add(sparks);
let spkI = 0;
function emitSparks(p, dir, n = 6) { for (let k = 0; k < n; k++) { const s = spk[spkI++ % SPK]; s.p.copy(p); s.v.copy(dir).multiplyScalar(10 + Math.random() * 20).add(new THREE.Vector3().randomDirection().multiplyScalar(8)); s.life = 0.4 + Math.random() * 0.3; } }

// ---------- Estado ----------
let cueOk = false, wonRace = false;
let track = null, racers = [], player = null, state = 'menu', tRace = 0, countdown = 0, paused = false, results = null;
const tmp = { p: new THREE.Vector3(), t: new THREE.Vector3(), l: new THREE.Vector3(), u: new THREE.Vector3(), k: 0 };
const input = { left: 0, right: 0, boost: 0, brake: 0, shield: 0, steer: 0 };
const sfx = new Sfx();
const music = new Music(sfx, isIOS);

const RIVAL_NAMES = ['NOVA-7', 'GHOST RX', 'BYTE QUEEN', 'ZEN-0', 'ORBITA', 'KRAKEN'];
function makeRacer(ship, pilot, name, isPlayer, grid) {
  const spec = SHIPS.find(s => s.id === ship), pil = PILOTS.find(p => p.id === pilot);
  const mesh = buildShip(spec, quality === 'low' && !isPlayer); scene.add(mesh);
  // estela de propulsión (cinta)
  const TN = 12, tp = new Float32Array(TN * 2 * 3), tc = new Float32Array(TN * 2 * 3), idx = [];
  for (let i = 0; i < TN - 1; i++) { const j = i * 2; idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(tp, 3)); tg.setAttribute('color', new THREE.BufferAttribute(tc, 3)); tg.setIndex(idx);
  const trail = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); trail.frustumCulled = false; scene.add(trail);
  const row = Math.floor(grid / 2), col = grid % 2;
  return { spec, pil, name, isPlayer, mesh, trail, hist: [], TN,
    top: spec.top * (1 + pil.spd / 100) * KMH, accel: 560 * KMH * (spec.acc / 90) * (1 + pil.acc / 100), steerRate: 20 * (spec.han / 90) * (1 + pil.han / 100),
    boostMul: 1 + spec.boo / 320 + pil.boo / 200, d: -14 - row * 12, x: col ? -5 : 5, vx: 0, v: 0, boost: 100, integrity: 100, shieldT: 0, shieldCd: 0, padT: 0,
    finished: false, finishT: 0, lap: 0, lapStart: 0, bestLap: Infinity, skill: 0, laneOff: 0, aiBoostT: 0, bank: 0, wallT: 0, topReached: 0, boosting: false };
}

function startRace() {
  if (track) { scene.remove(track.group); track.group.traverse(o => { o.geometry?.dispose(); }); }
  racers.forEach(r => { scene.remove(r.mesh); scene.remove(r.trail); });
  // la nave giratoria del menú no debe quedarse aparcada en la pista (fallo 0.3.0)
  if (preview) { scene.remove(preview); preview = null; }
  const def = TRACKS.find(t => t.id === cfg.track);
  track = buildTrack(def, quality); scene.add(track.group);
  skyMat.uniforms.c1.value.set(def.sky1); skyMat.uniforms.c2.value.set(def.sky2); skyMat.uniforms.c3.value.set(def.hor);
  scene.fog = new THREE.FogExp2(def.sky2, 0.0006);
  const others = SHIPS.filter(s => s.id !== cfg.ship).map(s => s.id); others.push(others[0]);
  racers = [];
  const pIdx = 5; // sales el último
  let o = 0;
  for (let gi = 0; gi < 6; gi++) {
    if (gi === pIdx) { player = makeRacer(cfg.ship, cfg.pilot, cfg.callsign || 'PEKA', true, gi); racers.push(player); continue; }
    const r = makeRacer(others[o], PILOTS[(o + 1) % 4].id, RIVAL_NAMES[o], false, gi); o++;
    const D = DIFF[cfg.diff] || DIFF.normal; r.skill = D.skill - 0.06 + o * 0.012 + Math.random() * 0.01; r.laneOff = (Math.random() - 0.5) * 6; if (o === 5) { r.lead = true; r.skill += 0.03; } racers.push(r);
  }
  tRace = 0; countdown = 3.2; cueOk = false; state = 'race'; paused = false; results = null;
  $('menu').classList.add('hidden'); $('hud').classList.remove('hidden');
  sfx.start(); music.resume();
  { const c = music.ctx, nm = 'carrera_' + def.id; music.stop(0.5); music.load(nm);
    if (c) { const t0 = c.currentTime + 0.8; cueOk = music.oneShot('cuenta_atras', t0); music.play(nm, t0 + 2.4, 0); } }
  camInit = false;
}

// ---------- Física ----------
function wrapDiff(a, b) { let d = a - b; const L = track.length; d -= Math.round(d / L) * L; return d; }
function updateRacer(r, dt) {
  const L = track.length, s = ((r.d % L) + L) % L;
  const k = curvAt(track, s);
  let steer = 0, wantBoost = false, wantBrake = false, wantShield = false;
  if (r.finished && r.isPlayer) { steer = -r.x * 0.05; }
  else if (r.isPlayer && !window.__cp.auto) { steer = input.steer; wantBoost = !!input.boost; wantBrake = !!input.brake; wantShield = !!input.shield; }
  else {
    // IA: trazada interior según curvatura por delante, límite de velocidad en curva
    const kA = curvAt(track, s + 45), kA2 = curvAt(track, s + 90);
    const line = THREE.MathUtils.clamp(kA * 700, -8, 8) + r.laneOff;
    // evita a la nave de delante
    let avoid = 0; for (const o of racers) if (o !== r) { const dd = wrapDiff(o.d, r.d); if (dd > 0 && dd < 14 && Math.abs(o.x - r.x) < 3.5) avoid += (r.x >= o.x ? 1 : -1) * 4; }
    steer = THREE.MathUtils.clamp(-(line + avoid - r.x) * 0.3 - r.vx * 0.02, -1, 1);
    const D = DIFF[cfg.diff] || DIFF.normal;
    const lead = player ? wrapDiff(player.d, r.d) : 0; // >0: jugador por delante
    const rubber = r.isPlayer ? 1 : window.__cp.leadSim ? D.rub : THREE.MathUtils.clamp(1 + lead * (lead > 0 ? D.k : 0.0012), 0.95, D.rub); // leadSim: prueba = jugador muy por delante
    r.grip = r.isPlayer ? (window.__cp.autoCorner || 1) : D.corner * (r.lead ? 1.04 : 1) * Math.max(1, rubber);
    const vmax = Math.sqrt(0.85 * r.grip * r.steerRate / (0.055 * Math.max(Math.abs(kA), Math.abs(kA2), 1e-4)));
    r.aiTarget = r.isPlayer ? Math.min(r.top * (window.__cp.autoSkill || 0.95) * (r.aiBoostT > 0 && r.boost > 2 ? r.boostMul : 1), vmax)
      : Math.min(r.top * r.boostMul * Math.min(D.cap, r.skill * rubber), vmax); // la IA "pilota con turbo" como un humano bueno
    if (r.isPlayer && r.aiBoostT <= 0 && r.boost > 30 && Math.abs(kA) < 0.005 && Math.random() < dt * (r.isPlayer && window.__cp.autoSkill ? 4 : D.br)) r.aiBoostT = 1.5 + Math.random() * 1.5;
    wantBoost = r.isPlayer ? r.aiBoostT > 0 : r.aiTarget > r.top * 1.02 && r.boost > 2; r.aiBoostT -= dt;
    wantBrake = r.v > vmax * 1.08;
    if (r.wallT > 0 && r.shieldCd <= 0 && Math.random() < 0.3) wantShield = true;
  }
  if (state !== 'race' || countdown > 0) { r.v = 0; wantBoost = false; }
  // energía turbo
  const canBoost = wantBoost && r.boost > 2;
  r.boost = canBoost ? Math.max(0, r.boost - 26 * dt) : Math.min(100, r.boost + 11 * dt);
  r.boosting = canBoost || r.padT > 0;
  if (wantShield && r.shieldT <= 0 && r.shieldCd <= 0) { r.shieldT = 3; r.shieldCd = 9; if (r.isPlayer) sfx.shield(); }
  r.shieldT -= dt; r.shieldCd -= dt; r.padT -= dt;
  const dmg = r.integrity < 30 ? 0.85 : 1;
  let target = r.top * dmg;
  if (wantBrake) target = r.top * 0.52;
  else if (r.padT > 0) target = r.top * Math.max(r.boostMul, 1.28);
  else if (canBoost) target = r.top * r.boostMul;
  if ((!r.isPlayer || window.__cp.auto) && !wantBrake && !(r.padT > 0)) target = r.isPlayer ? Math.min(target, r.aiTarget) : r.aiTarget * dmg;
  if (countdown <= 0 && state === 'race') {
    if (r.v < target) r.v = Math.min(target, r.v + r.accel * (canBoost || r.padT > 0 ? 1.65 : 1) * dt);
    else r.v = Math.max(target, r.v - (wantBrake ? 90 : 42) * dt);
  }
  // lateral: dirección + fuerza centrífuga
  const sr = r.steerRate * (0.55 + 0.45 * Math.min(1, r.v / r.top));
  r.vx += ((-steer * sr) - r.vx) * Math.min(1, dt * 8);
  r.x += (r.vx - k * r.v * r.v * 0.055 / (r.grip || 1)) * dt;
  r.wallT -= dt;
  if (Math.abs(r.x) > HALF) {
    const sgn = Math.sign(r.x); r.x = sgn * HALF; r.vx = -sgn * 4;
    if (r.shieldT <= 0) { r.v *= 1 - 1.4 * dt; r.integrity = Math.max(15, r.integrity - 18 * dt); }
    if (r.wallT <= 0 || Math.random() < 0.3) { frameAt(track, s, tmp); const p = tmp.p.clone().addScaledVector(tmp.l, r.x).addScaledVector(tmp.u, 0.8); emitSparks(p, tmp.l.clone().multiplyScalar(-sgn), 4); if (r.isPlayer && r.wallT <= 0) sfx.hit(); }
    r.wallT = 0.25;
  } else r.integrity = Math.min(100, r.integrity + 4 * dt);
  // plataformas de aceleración
  for (const p of track.pads) { const dd = wrapDiff(s, p.s); if (Math.abs(dd) < 5 && Math.abs(r.x - p.x) < 3.6 && r.padT < 0.9) { r.padT = 1.2; if (r.isPlayer) sfx.pad(); } }
  r.d += r.v * dt;
  r.topReached = Math.max(r.topReached, r.v / KMH);
  // vueltas
  const lap = Math.floor(r.d / L) + 1;
  if (lap > r.lap && r.d >= 0) {
    if (r.lap >= 1) { const lt = tRace - r.lapStart; r.bestLap = Math.min(r.bestLap, lt); }
    r.lap = lap; r.lapStart = tRace;
    if (r.lap > track.def.laps && !r.finished) { r.finished = true; r.finishT = tRace; if (r.isPlayer) finishRace(); }
    else if (r.isPlayer && r.lap === track.def.laps) flash('ÚLTIMA VUELTA', 1.5);
  }
}
function collide(dt) {
  for (let i = 0; i < racers.length; i++) for (let j = i + 1; j < racers.length; j++) {
    const a = racers[i], b = racers[j], dd = wrapDiff(a.d, b.d), dx = a.x - b.x;
    if (Math.abs(dd) < 4.5 && Math.abs(dx) < 2.8) {
      const push = (2.8 - Math.abs(dx)) * 0.5 * (dx >= 0 ? 1 : -1);
      const fa = b.shieldT > 0 && a.shieldT <= 0 ? 1.8 : a.shieldT > 0 && b.shieldT <= 0 ? 0.2 : 1;
      a.x += push * fa; b.x -= push * (2 - fa); a.vx += push * 3; b.vx -= push * 3;
      const back = dd > 0 ? b : a; back.v *= 0.985; if (back.shieldT <= 0) back.integrity = Math.max(15, back.integrity - 3);
      if (Math.random() < 0.15) { frameAt(track, a.d, tmp); emitSparks(tmp.p.clone().addScaledVector(tmp.l, (a.x + b.x) / 2).addScaledVector(tmp.u, 0.8), tmp.u, 3); }
      if ((a.isPlayer || b.isPlayer) && Math.random() < 0.2) sfx.hit();
    }
  }
}

// ---------- Visual ----------
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Qb = new THREE.Quaternion(), ZAX = new THREE.Vector3(0, 0, 1);
const trailColA = new THREE.Color(), camPos = new THREE.Vector3(), camLook = new THREE.Vector3(); let camInit = false, shake = 0;
function placeRacer(r, t) {
  frameAt(track, r.d, tmp);
  const hover = 1.1 + Math.sin(t * 3 + r.d * 0.01) * 0.12;
  r.mesh.position.copy(tmp.p).addScaledVector(tmp.l, r.x).addScaledVector(tmp.u, hover);
  M4.makeBasis(tmp.l, tmp.u, tmp.t); r.mesh.quaternion.setFromRotationMatrix(M4);
  const targetBank = THREE.MathUtils.clamp(-r.vx * 0.045, -0.6, 0.6); r.bank += (targetBank - r.bank) * 0.15;
  const inner = r.mesh.userData.inner; inner.rotation.z = r.bank; inner.rotation.y = -r.vx * 0.01;
  const ud = r.mesh.userData, f = 0.5 + Math.min(1, r.v / r.top) * 0.8 + (r.boosting ? 0.9 : 0);
  for (const fl of ud.flames) { fl.scale.set(1 + (r.boosting ? 0.3 : 0), 1, f * (0.9 + Math.random() * 0.2)); fl.position.z = -1.9 - f * 1.1; }
  ud.shield.visible = r.shieldT > 0; if (ud.shield.visible) ud.shield.rotation.y += 0.05;
  // estela
  const back = r.mesh.position.clone().addScaledVector(tmp.t, -2.2);
  r.hist.unshift([back, tmp.l.clone()]); if (r.hist.length > r.TN) r.hist.pop();
  const pos = r.trail.geometry.attributes.position, col = r.trail.geometry.attributes.color;
  trailColA.set(r.boosting ? r.spec.c2 : r.spec.c1);
  for (let i = 0; i < r.TN; i++) {
    const h = r.hist[Math.min(i, r.hist.length - 1)], w = 0.3 * (1 - i / r.TN), a = (1 - i / r.TN) * Math.min(1, r.v / r.top) * (r.boosting ? 0.7 : 0.35);
    pos.setXYZ(i * 2, h[0].x + h[1].x * w, h[0].y + h[1].y * w, h[0].z + h[1].z * w); pos.setXYZ(i * 2 + 1, h[0].x - h[1].x * w, h[0].y - h[1].y * w, h[0].z - h[1].z * w);
    col.setXYZ(i * 2, trailColA.r * a, trailColA.g * a, trailColA.b * a); col.setXYZ(i * 2 + 1, trailColA.r * a, trailColA.g * a, trailColA.b * a);
  }
  pos.needsUpdate = col.needsUpdate = true;
}
function updateCamera(dt, t) {
  const r = player; frameAt(track, r.d - 1, tmp);
  const ship = r.mesh.position;
  const dist = innerWidth < innerHeight ? 8.5 : 7;
  const want = ship.clone().addScaledVector(tmp.t, -dist).addScaledVector(tmp.u, 2.7).addScaledVector(tmp.l, -r.vx * 0.05);
  const look = ship.clone().addScaledVector(tmp.t, 8).addScaledVector(tmp.u, 1.2);
  if (!camInit) { camPos.copy(want); camLook.copy(look); camInit = true; }
  const a = 1 - Math.exp(-dt * 10); camPos.lerp(want, a); camLook.lerp(look, 1 - Math.exp(-dt * 14));
  camera.position.copy(camPos);
  if (shake > 0) { camera.position.x += (Math.random() - .5) * shake; camera.position.y += (Math.random() - .5) * shake; shake -= dt; }
  camera.up.copy(tmp.u); camera.lookAt(camLook);
  const base = innerWidth < innerHeight ? 82 : 68;
  const fov = base + Math.min(1, r.v / r.top) * 10 + (r.boosting ? 13 : 0);
  camera.fov += (fov - camera.fov) * a; camera.updateProjectionMatrix();
  // estelas
  const sp = Math.min(1.8, r.v / r.top + (r.boosting ? 0.75 : 0));
  streakMat.opacity = Math.max(0, sp - 0.6) * 0.45;
  const len = 2 + sp * 10;
  for (let i = 0; i < streakN; i++) { const d = streakData[i]; d.z += r.v * dt * 1.6; if (d.z > 2) resetStreak(d, true); streakPos.set([d.x, d.y, d.z, d.x, d.y, d.z - len], i * 6); }
  streakGeo.attributes.position.needsUpdate = true;
}

// ---------- HUD ----------
const fmt = t => { if (!isFinite(t)) return '--:--.--'; const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + s.toFixed(2).padStart(5, '0'); };
let msgT = 0;
function flash(txt, dur, sub = '') { $('msg').innerHTML = txt + (sub ? `<small>${sub}</small>` : ''); msgT = dur; }
function ranking() { return [...racers].sort((a, b) => (b.finished - a.finished) || (a.finished && b.finished ? a.finishT - b.finishT : b.d - a.d)); }
function updateHud(dt) {
  const r = player, rk = ranking();
  $('pos').textContent = (rk.indexOf(r) + 1) + '/' + racers.length;
  $('lap').textContent = 'VUELTA ' + Math.max(1, Math.min(r.lap, track.def.laps)) + '/' + track.def.laps;
  $('time').textContent = fmt(tRace);
  $('spd').textContent = Math.round(r.v / KMH);
  $('boostbar').style.transform = `scaleX(${r.boost / 100})`;
  $('shieldbar').style.transform = `scaleX(${r.shieldT > 0 ? 1 : Math.max(0, 1 - r.shieldCd / 9) * r.integrity / 100})`;
  if (msgT > 0) { msgT -= dt; if (msgT <= 0) $('msg').innerHTML = ''; }
}

// ---------- Resultado ----------
function finishRace() {
  const r = player, def = track.def, rec = records[def.id] || {};
  const newBest = !rec.best || r.finishT < rec.best; if (newBest) rec.best = r.finishT;
  if (!rec.bestLap || r.bestLap < rec.bestLap) rec.bestLap = r.bestLap;
  rec.top = Math.max(rec.top || 0, Math.round(r.topReached)); records[def.id] = rec; persist();
  wonRace = ranking().indexOf(r) === 0;
  music.stop(wonRace ? 0.25 : 1.8);
  if (wonRace && music.ctx) { music.oneShot('victoria', music.ctx.currentTime + 0.25); music.play('menu_tema', music.ctx.currentTime + 5.4, 1.5); }
  flash('META', 2.5, newBest ? '¡NUEVO RÉCORD!' : '');
  setTimeout(() => showResults(newBest), 2600);
}
function showResults(newBest) {
  state = 'results';
  // termina el resto con tiempo estimado
  for (const o of racers) if (!o.finished) { const rem = track.def.laps * track.length - o.d; o.finishT = tRace + rem / Math.max(o.v, 50); o.finished = true; }
  const rk = ranking(), rec = records[track.def.id];
  $('menu').innerHTML = `<div class="res"><h1 style="font-size:30px">RESULTADOS</h1><div class="subt">${track.def.name}</div><table>${rk.map((o, i) => `<tr class="${o.isPlayer ? 'me' : ''}"><td>${i + 1}</td><td>${o.name}</td><td>${o.spec.name}</td><td>${fmt(o.finishT)}</td></tr>`).join('')}</table>
  <p class="subt">Mejor vuelta: ${fmt(player.bestLap)} · Punta: ${Math.round(player.topReached)} km/h<br>Récord local: ${fmt(rec.best)}${newBest ? ' ⭐' : ''}</p>
  <div class="btns"><button class="go" id="again">REPETIR</button><button class="go" id="tomenu">MENÚ</button></div></div>`;
  $('menu').classList.remove('hidden'); $('hud').classList.add('hidden'); sfx.stop();
  if (!wonRace) music.play('menu_tema', 0, 1.5);
  $('again').onclick = startRace; $('tomenu').onclick = showMenu;
}

// ---------- Menú ----------
let preview = null;
function stat(lbl, v, max) { return `<div class="st"><span>${lbl}</span><i style="--v:${Math.round(v / max * 100)}%"></i></div>`; }
function bindSnd() { $('mute').onclick = () => { music.unlock(); const m2 = music.toggleMute(); sfx.setMuted(m2); $('mute').textContent = m2 ? '🔇 SILENCIO' : '🔊 SONIDO'; }; $('mvol').oninput = e => music.setVol(+e.target.value); }
function showMenu() {
  state = 'menu'; sfx.stop(); music.resume(); music.play('menu_tema', 0, 1);
  $('hud').classList.add('hidden'); const m = $('menu'); m.classList.remove('hidden');
  const css = c => '#' + c.toString(16).padStart(6, '0');
  m.innerHTML = `<h1>CYBERPEK <b>NEÓN</b></h1><div class="subt">CARRERAS DE NAVES · v${VERSION}</div>
  <div id="prev"></div>
  <h2>NAVE</h2><div class="row" id="ships">${SHIPS.map(s => `<div class="card ${s.id === cfg.ship ? 'sel' : ''}" data-id="${s.id}" style="--c:${css(s.c1)}"><b>${s.name}</b><small>${s.cls}</small>${stat('Velocidad', s.top - 620, 200)}${stat('Acelerac.', s.acc - 60, 40)}${stat('Manejo', s.han - 60, 40)}${stat('Blindaje', s.shi - 50, 50)}</div>`).join('')}</div>
  <h2>PILOTO</h2><div class="row" id="pilots">${PILOTS.map(p => `<div class="card ${p.id === cfg.pilot ? 'sel' : ''}" data-id="${p.id}" style="--c:${p.col}"><b>${p.call}</b><small>${p.name} · ${p.spec}</small><div class="st">+${p.spd}% vel · +${p.acc}% acel</div><div class="st">+${p.han}% manejo · +${p.boo}% turbo</div></div>`).join('')}</div>
  <h2>CIRCUITO</h2><div class="row" id="tracks">${TRACKS.map(t => { const r = records[t.id]; return `<div class="card ${t.id === cfg.track ? 'sel' : ''}" data-id="${t.id}" style="--c:${css(t.grid)}"><b>${t.name}</b><small>${t.sub}<br>Dificultad: ${t.diff}</small><div class="st">Récord: ${r ? fmt(r.best) : '—'}</div></div>`; }).join('')}</div>
  <h2>DIFICULTAD</h2><div class="row" id="diffs">${Object.entries(DIFF).map(([k, d]) => `<div class="card ${k === cfg.diff ? 'sel' : ''}" data-id="${k}" style="--c:${k === 'easy' ? '#00ff9d' : k === 'hard' ? '#ff007f' : '#00f0ff'}"><b>${d.name}</b></div>`).join('')}</div>
  <h2>SONIDO</h2><div class="snd"><button class="go mini" id="mute">${music.muted ? '🔇 SILENCIO' : '🔊 SONIDO'}</button><label>Música <input type="range" id="mvol" min="0" max="1" step="0.05" value="${music.vol}"></label></div>
  <h2>INDICATIVO</h2><input id="call" maxlength="12" value="${cfg.callsign}">
  <button class="go" id="go">¡A CORRER!</button>
  <div class="small">Teclado: ←/→ o A/D dirigir · ESPACIO/W turbo · S/↓ freno · E/Shift escudo · P pausa<br>Calidad: <a href="#" id="qq" style="color:#00f0ff">${quality}</a> · Carreras contra IA · Récords guardados en este dispositivo</div>`;
  const pick = (rowId, key) => m.querySelectorAll(`#${rowId} .card`).forEach(c => c.onclick = () => { cfg[key] = c.dataset.id; persist(); m.querySelectorAll(`#${rowId} .card`).forEach(x => x.classList.toggle('sel', x === c)); if (key === 'ship' || key === 'track') setupPreview(); });
  pick('ships', 'ship'); pick('pilots', 'pilot'); pick('tracks', 'track'); pick('diffs', 'diff');
  bindSnd();
  $('call').oninput = e => { cfg.callsign = e.target.value.toUpperCase().slice(0, 12); persist(); };
  $('go').onclick = () => { music.unlock(); startRace(); };
  $('qq').onclick = e => { e.preventDefault(); const qs = ['low', 'med', 'high']; localStorage.setItem('cyberpek.q', qs[(qs.indexOf(quality) + 1) % 3]); location.reload(); };
  setupPreview();
}
function setupPreview() {
  if (track && track.def.id !== cfg.track) { scene.remove(track.group); track = null; }
  racers.forEach(r => { scene.remove(r.mesh); scene.remove(r.trail); }); racers = [];
  if (!track) { const def = TRACKS.find(t => t.id === cfg.track); track = buildTrack(def, quality); scene.add(track.group); skyMat.uniforms.c1.value.set(def.sky1); skyMat.uniforms.c2.value.set(def.sky2); skyMat.uniforms.c3.value.set(def.hor); scene.fog = new THREE.FogExp2(def.sky2, 0.0006); }
  if (preview) scene.remove(preview);
  preview = buildShip(SHIPS.find(s => s.id === cfg.ship)); scene.add(preview);
  frameAt(track, 30, tmp); preview.position.copy(tmp.p).addScaledVector(tmp.u, 2);
}

// ---------- Controles ----------
const keymap = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ' ': 'boost', w: 'boost', W: 'boost', ArrowUp: 'boost', s: 'brake', S: 'brake', ArrowDown: 'brake', e: 'shield', E: 'shield', Shift: 'shield' };
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; const k = keymap[e.key]; if (k) { input[k] = 1; e.preventDefault(); } if ((e.key === 'p' || e.key === 'Escape') && state === 'race') togglePause(); });
addEventListener('keyup', e => { const k = keymap[e.key]; if (k) input[k] = 0; });
document.querySelectorAll('#touch button').forEach(b => {
  const k = b.dataset.k; const on = e => { e.preventDefault(); input[k] = 1; b.classList.add('on'); sfx.unlock(); }, off = e => { e.preventDefault(); input[k] = 0; b.classList.remove('on'); };
  b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
});
addEventListener('contextmenu', e => e.preventDefault());
$('pause').onclick = () => togglePause();
function togglePause() {
  if (state !== 'race') return; paused = !paused;
  const m = $('menu');
  if (paused) { m.innerHTML = `<div class="res"><h1 style="font-size:30px">PAUSA</h1><div class="btns"><button class="go" id="cont">CONTINUAR</button><button class="go" id="rst">REINICIAR</button><button class="go" id="ext">SALIR</button></div><div class="snd"><button class="go mini" id="mute">${music.muted ? '🔇 SILENCIO' : '🔊 SONIDO'}</button><label>Música <input type="range" id="mvol" min="0" max="1" step="0.05" value="${music.vol}"></label></div></div>`; m.classList.remove('hidden'); sfx.stop(); music.pause(); bindSnd();
    $('cont').onclick = togglePause; $('rst').onclick = startRace; $('ext').onclick = () => { paused = false; showMenu(); }; }
  else { m.classList.add('hidden'); sfx.start(); music.resume(); }
}
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'race' && !paused) togglePause(); });

// ---------- Bucle ----------
const clock = new THREE.Clock(); let fpsAcc = 0, fpsN = 0, lowFpsT = 0, time = 0;
window.__cp = { get state() { return state; }, get scene() { return scene; }, get preview() { return preview; }, get player() { return player; }, get racers() { return racers; }, get track() { return track; }, get quality() { return quality; }, start: () => { music.unlock(); startRace(); }, fps: 0, auto: false };
function loop() {
  requestAnimationFrame(loop);
  const TS = +(params.get('ts') || 1); const dt0 = Math.min(clock.getDelta(), 1 / 20); time += dt0; const dt = dt0;
  fpsAcc += dt; fpsN++; if (fpsAcc > 1) { window.__cp.fps = fpsN / fpsAcc;
    if (state === 'race' && window.__cp.fps < 40 && quality !== 'low' && !params.get('q') && !localStorage.getItem('cyberpek.q')) { if (++lowFpsT >= 4) { quality = quality === 'high' ? 'med' : 'low'; lowFpsT = 0; composer.dispose(); setupQuality(); } } else lowFpsT = 0;
    fpsAcc = 0; fpsN = 0; }
  if (track) { track.padTex.offset.y -= dt * 2; }
  if (state === 'menu' && preview) {
    preview.rotation.y += dt * 0.6; preview.position.y += Math.sin(time * 2) * 0.004;
    const p = preview.position; const portrait = innerWidth < innerHeight;
    camera.up.set(0, 1, 0); camera.position.set(p.x + Math.cos(time * 0.2) * 9, p.y + 3.5, p.z + Math.sin(time * 0.2) * 9); camera.lookAt(p.x, p.y + (portrait ? -2.8 : -1.5), p.z);
    camera.fov = portrait ? 75 : 55; camera.updateProjectionMatrix();
  } else if ((state === 'race' || state === 'results') && track && player) {
    for (let step = 0; step < TS; step++) { if (!paused) {
      if (state === 'race') {
        input.steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        if (countdown > 0) { const c0 = Math.ceil(countdown / 0.8); countdown -= dt; const c1 = Math.ceil(countdown / 0.8); if (c1 !== c0) { if (countdown > 0) { if (c1 <= 3) { flash(String(c1), 0.8); if (!cueOk) sfx.beep(false); } } else { flash('¡YA!', 1); if (!cueOk) sfx.beep(true); } } }
        else tRace += dt;
      }
      for (const r of racers) updateRacer(r, dt);
      collide(dt);
      for (const r of racers) placeRacer(r, time);
      if (player.wallT > 0.2) shake = 0.15;
      updateCamera(dt, time); updateHud(dt);
      sfx.update(player.v / player.top, player.boosting);
      // chispas
      for (let i = 0; i < SPK; i++) { const s = spk[i]; if (s.life > 0) { s.life -= dt; s.p.addScaledVector(s.v, dt); s.v.multiplyScalar(0.94); } else s.p.y = -9999; spkPos.set([s.p.x, s.p.y, s.p.z], i * 3); }
      spkGeo.attributes.position.needsUpdate = true;
    } }
  }
  sky.position.copy(camera.position);
  composer.render();
}
const unlockAll = () => { music.unlock(); if (state === 'menu') music.play('menu_tema', 0, 1); }; for (const ev of ['pointerdown', 'touchend', 'keydown']) addEventListener(ev, unlockAll, { once: true });
sfx.setMuted(music.muted);
window.__cp.music = music; window.__cp.DIFF = DIFF; window.__cp.cfg = cfg;
showMenu(); loop();
