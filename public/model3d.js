/* Scroll-through 3D floor. Illustrative layout, not to scale.
   Scroll progress (from the ScrollTrigger pin in script.js) drives a CatmullRom camera path.
   The camera always stays above wall height, so it never passes through walls or furniture. */
import * as THREE from './vendor/three.module.min.js';
import { RoomEnvironment, RoundedBoxGeometry, EffectComposer, RenderPass, GTAOPass, OutputPass } from './vendor/three.module.min.js';

const MOS = window.MOS = window.MOS || {};
const canvas = document.getElementById('spaceCanvas');
const pinEl = document.getElementById('spacePin');
const hsLayer = document.getElementById('hotspots');
const zoneList = document.getElementById('zoneList');
const card = document.getElementById('zoneCard');
const small = Math.min(innerWidth, innerHeight) < 700 || matchMedia('(pointer: coarse)').matches;
const hoverable = matchMedia('(hover: hover) and (pointer: fine)').matches;

/* ---------- zones ---------- */
const ZONES = [
  { id: 'reception', name: 'Reception', text: 'Front desk for guests, deliveries and visitor passes. The first hello every morning.', hs: [-12, 1.5, 6.6], look: [-12, 0.8, 6], cam: [-8.5, 6.8, 15] },
  { id: 'lounge', name: 'Lounge', text: 'Soft seating for quick chats, reading and a proper break from the screen.', hs: [-12, 1.1, -4], look: [-12, 0.6, -3.5], cam: [-7, 7.2, 5] },
  { id: 'hot', name: 'Hot desks', text: 'Pick any open seat on the bench. Flexible plans for people who move around.', hs: [-3.5, 1.2, 4.5], look: [-3.5, 0.7, 4.5], cam: [-1.5, 7, 12.5] },
  { id: 'dedicated', name: 'Dedicated desks', text: 'Your own desk with storage and a monitor, set up the way you left it.', hs: [4.5, 1.5, 4.5], look: [4.5, 0.7, 4.5], cam: [6.5, 7, 12.5] },
  { id: 'cabins', name: 'Single and double cabins', text: 'Lockable glass cabins for one or two, with a whiteboard.', hs: [-2, 1.5, -6.5], look: [-2, 1, -6.5], cam: [-2, 7.6, 2.5] },
  { id: 'meeting', name: 'Meeting room', text: 'A long table and a wall screen for reviews, interviews and client calls.', hs: [9.5, 1.5, -6.5], look: [9.5, 1, -6.5], cam: [8.5, 7.6, 2] },
  { id: 'booths', name: 'Call booths', text: 'Acoustic pods for calls and focus. Subject to availability.', hs: [14.4, 2.5, 0.8], look: [13.5, 1, 1], cam: [8.5, 6.8, 8.5] },
  { id: 'pantry', name: 'Pantry and cafe', text: 'Tea, coffee and water on tap, with a counter for lunch breaks.', hs: [12.5, 1.5, 7.6], look: [12.5, 0.8, 7.5], cam: [9.5, 6.6, 15.5] },
  { id: 'terrace', name: 'Terrace breakout', text: 'An open air breakout shown for illustration. Ask about outdoor space at your centre.', hs: [20, 1.2, 1], look: [20, 0.5, 1], cam: [14.5, 8.6, 11.5] }
];
const START = { cam: [1, 23, 25], look: [2, 0, 0] };
const END = { cam: [5, 19, 22], look: [4, 0, 0] };
const KEYS = [START, ...ZONES, END];
const SEG = KEYS.length - 1;
const zoneT = ZONES.map((z, i) => (i + 1) / SEG);

/* ---------- UI: zone list + card ---------- */
zoneList.innerHTML = ZONES.map((z, i) => `<button type="button" data-z="${i}"><i></i>${z.name}</button>`).join('');
const zoneBtns = [...zoneList.querySelectorAll('button')];
zoneBtns.forEach((b, i) => b.addEventListener('click', () => {
  hideCard();
  if (MOS.jumpToProgress && renderer) MOS.jumpToProgress(zoneT[i]);
  else openCard(i);
}));
const cImg = document.getElementById('zoneCardImg');
let cardIdx = -1, cardHideT = null;
function openCard(i) {
  clearTimeout(cardHideT);
  if (cardIdx === i && !card.hidden) return;
  cardIdx = i;
  const z = ZONES[i];
  document.getElementById('zoneCardTitle').textContent = z.name;
  document.getElementById('zoneCardText').textContent = z.text;
  cImg.alt = z.name;
  if (MOS.setImg) MOS.setImg(cImg, window.MOS_SLOTS.zones[z.id], 1200);
  card.hidden = false;
  window.gsap.fromTo(card, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out', overwrite: true });
}
function hideCard() {
  clearTimeout(cardHideT);
  if (card.hidden) return;
  cardIdx = -1;
  window.gsap.to(card, { opacity: 0, duration: 0.18, overwrite: true, onComplete: () => { if (cardIdx === -1) card.hidden = true; } });
}
MOS.hideZoneCard = hideCard;
document.getElementById('zoneCardClose').addEventListener('click', hideCard);
if (hoverable) {
  card.addEventListener('mouseenter', () => clearTimeout(cardHideT));
  card.addEventListener('mouseleave', () => { cardHideT = setTimeout(hideCard, 350); });
}

/* hotspots */
const hsEls = ZONES.map((z, i) => {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'hs'; b.setAttribute('aria-label', z.name + ', details');
  b.innerHTML = `<span>${z.name}</span>`;
  if (hoverable) {
    b.addEventListener('mouseenter', () => openCard(i));
    b.addEventListener('mouseleave', () => { cardHideT = setTimeout(hideCard, 450); });
  }
  b.addEventListener('click', () => { if (cardIdx === i && !hoverable) hideCard(); else openCard(i); });
  hsLayer.appendChild(b);
  return b;
});

/* ---------- renderer ---------- */
let renderer = null;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { renderer = null; }
if (!renderer || !renderer.getContext()) {
  renderer = null;
  canvas.style.display = 'none';
  document.getElementById('spaceFallback').hidden = false;
  hsEls.forEach(h => h.classList.add('is-hidden'));
  MOS.space = { setProgress() {}, snap() {}, setActive() {} };
} else {
  build();
}

function build() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; /* static scene: render shadows once */

  const scene = new THREE.Scene();
  const DAY_BG = new THREE.Color(0xe9e2d4), EVE_BG = new THREE.Color(0x24262e);
  scene.background = DAY_BG.clone();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  scene.environmentIntensity = 1.0;

  const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 120);
  let composer = null, aoPass = null;
  if (!small) {
    try {
      const rt = new THREE.WebGLRenderTarget(2, 2, { samples: 4, type: THREE.HalfFloatType });
      composer = new EffectComposer(renderer, rt);
      composer.addPass(new RenderPass(scene, camera));
      aoPass = new GTAOPass(scene, camera, 2, 2);
      aoPass.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.5, thickness: 1.2, scale: 1.1, samples: 16 });
      aoPass.blendIntensity = 0.9;
      composer.addPass(aoPass);
      composer.addPass(new OutputPass());
    } catch (e) { composer = null; }
  }

  /* ---------- textures ---------- */
  function canvasTex(w, h, draw, rep) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso;
    if (rep) t.repeat.set(rep[0], rep[1]);
    return t;
  }
  const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const woodTex = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#a8784a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      const y = rnd() * h, a = 0.04 + rnd() * 0.1;
      g.strokeStyle = rnd() > 0.5 ? `rgba(70,40,15,${a})` : `rgba(230,190,140,${a})`;
      g.lineWidth = 0.6 + rnd() * 2.2;
      g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.02 + i) * 3);
      g.stroke();
    }
  });
  const concreteTex = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#c9c3b8'; g.fillRect(0, 0, w, h);
    const img = g.getImageData(0, 0, w, h);
    for (let i = 0; i < img.data.length; i += 4) { const n = (rnd() - 0.5) * 22; img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n; }
    g.putImageData(img, 0, 0);
    g.strokeStyle = 'rgba(120,112,100,.25)'; g.lineWidth = 2;
    for (let i = 0; i <= w; i += 256) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); }
  }, [8, 5]);
  const deckTex = canvasTex(1024, 1024, (g, w, h) => {
    for (let y = 0; y < h; y += 64) {
      const v = 120 + rnd() * 30; g.fillStyle = `rgb(${v + 20},${v - 15},${v - 50})`; g.fillRect(0, y, w, 60);
      g.fillStyle = 'rgba(40,25,10,.5)'; g.fillRect(0, y + 60, w, 4);
    }
  }, [2, 3]);
  const rugTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#c9952f'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#123d30'; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, h - 28);
    g.lineWidth = 3; g.strokeRect(34, 34, w - 68, h - 68);
  });
  const screenTex = canvasTex(1024, 576, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#123d30'); gr.addColorStop(1, '#1b5a46');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e0b14f'; g.font = '500 88px Georgia, serif'; g.fillText('Q3 review', 80, 180);
    g.fillStyle = 'rgba(245,240,230,.8)'; for (let i = 0; i < 5; i++) g.fillRect(80 + i * 172, 500 - (80 + i * 56), 112, 80 + i * 56);
  });
  const signTex = canvasTex(1024, 320, (g, w, h) => {
    g.fillStyle = '#123d30'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f5f0e6'; g.font = '500 120px Georgia, serif'; g.fillText('MyOffice', 80, 200);
    g.fillStyle = '#e0b14f'; g.font = 'italic 500 120px Georgia, serif'; g.fillText('Space', 580, 200);
  });

  /* ---------- materials (PBR) ---------- */
  const M = {
    floor: new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.6, metalness: 0, envMapIntensity: 0.8 }),
    wall: new THREE.MeshStandardMaterial({ color: 0xf1ebe0, roughness: 0.92 }),
    wallAccent: new THREE.MeshStandardMaterial({ color: 0x123d30, roughness: 0.85 }),
    wood: new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.55 }),
    deck: new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.8 }),
    white: new THREE.MeshStandardMaterial({ color: 0xf7f4ee, roughness: 0.5 }),
    black: new THREE.MeshStandardMaterial({ color: 0x1d1f1e, roughness: 0.4, metalness: 0.6 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xc9952f, roughness: 0.3, metalness: 1 }),
    fabricG: small ? new THREE.MeshStandardMaterial({ color: 0x1f5c48, roughness: 1 }) : new THREE.MeshPhysicalMaterial({ color: 0x1f5c48, roughness: 1, sheen: 1, sheenRoughness: 0.6, sheenColor: new THREE.Color(0x7fb8a3) }),
    fabricS: small ? new THREE.MeshStandardMaterial({ color: 0xd8c7a6, roughness: 1 }) : new THREE.MeshPhysicalMaterial({ color: 0xd8c7a6, roughness: 1, sheen: 1, sheenRoughness: 0.7, sheenColor: new THREE.Color(0xffffff) }),
    fabricC: new THREE.MeshStandardMaterial({ color: 0x2a3330, roughness: 0.95 }),
    rug: new THREE.MeshStandardMaterial({ map: rugTex, roughness: 1 }),
    pot: new THREE.MeshStandardMaterial({ color: 0xe8e2d6, roughness: 0.35 }),
    planter: new THREE.MeshStandardMaterial({ color: 0x8c5a3c, roughness: 0.8 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0x4a8a52, roughness: 0.6 }),
    leafDark: new THREE.MeshStandardMaterial({ color: 0x2f6b45, roughness: 0.65 }),
    soil: new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 1 }),
    felt: new THREE.MeshStandardMaterial({ color: 0x6f8f80, roughness: 1 }),
    shell: new THREE.MeshStandardMaterial({ color: 0xf2ede4, roughness: 0.45 }),
    screen: new THREE.MeshStandardMaterial({ map: screenTex, emissive: 0xffffff, emissiveMap: screenTex, emissiveIntensity: 0.5, roughness: 0.3 }),
    monitor: new THREE.MeshStandardMaterial({ color: 0x18201c, emissive: 0x2a5a4a, emissiveIntensity: 0.35, roughness: 0.3 }),
    sign: new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.6 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0xfff3dc, emissive: 0xffd28a, emissiveIntensity: 0 }),
    canopy: new THREE.MeshStandardMaterial({ color: 0xefe6d2, roughness: 0.9, side: THREE.DoubleSide })
  };
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xdcefe8, transparent: true, opacity: 0.2, roughness: 0.03, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.6, depthWrite: false });

  const add = (geo, mat, x, y, z, ry = 0, cast = true) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry;
    m.castShadow = cast; m.receiveShadow = true; scene.add(m); return m;
  };
  const rb = (w, h, d) => new RoundedBoxGeometry(w, h, d, 3, Math.min(0.035, Math.min(w, h, d) * 0.45));
  const box = (w, h, d, mat, x, y, z, ry = 0, cast = true) => add(rb(w, h, d), mat, x, y, z, ry, cast);

  /* ---------- instanced parts ---------- */
  const P = {};
  const part = (n, geo, mat, cast = true) => { P[n] = { geo, mat, cast, m: [] }; };
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(), tmpV = new THREE.Vector3(), tmpS = new THREE.Vector3();
  function put(n, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) {
    tmpQ.setFromEuler(tmpE.set(0, ry, 0, 'XYZ'));
    P[n].m.push(new THREE.Matrix4().compose(tmpV.set(x, y, z).clone(), tmpQ.clone(), tmpS.set(sx, sy, sz).clone()));
  }
  function putE(n, x, y, z, rx, ry, rz, sx = 1, sy = 1, sz = 1) {
    tmpQ.setFromEuler(tmpE.set(rx, ry, rz, 'YXZ'));
    P[n].m.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), tmpQ.clone(), new THREE.Vector3(sx, sy, sz)));
  }
  function putL(n, ox, oy, oz, cx, cz, ry, sx, sy, sz) {
    const c = Math.cos(ry), s = Math.sin(ry);
    put(n, cx + ox * c + oz * s, oy, cz - ox * s + oz * c, ry, sx, sy, sz);
  }
  part('deskTop', new RoundedBoxGeometry(1.4, 0.045, 0.72, 3, 0.02), M.wood);
  part('deskLeg', new RoundedBoxGeometry(0.035, 0.72, 0.6, 2, 0.015), M.black);
  part('seat', new RoundedBoxGeometry(0.5, 0.09, 0.48, 4, 0.04), M.fabricC);
  part('back', new RoundedBoxGeometry(0.48, 0.46, 0.07, 4, 0.03), M.fabricC);
  part('stem', new THREE.CylinderGeometry(0.03, 0.03, 0.42, 8), M.black);
  part('base', new THREE.CylinderGeometry(0.25, 0.26, 0.03, 32), M.black);
  part('monitor', new RoundedBoxGeometry(0.62, 0.36, 0.03, 2, 0.012), M.monitor);
  part('mStand', new THREE.BoxGeometry(0.05, 0.25, 0.05), M.black);
  part('divider', new RoundedBoxGeometry(2.84, 0.4, 0.05, 3, 0.02), M.fabricG);
  part('pot', new THREE.CylinderGeometry(0.15, 0.11, 0.3, 32), M.pot);
  part('soil', new THREE.CylinderGeometry(0.135, 0.135, 0.01, 24), M.soil);
  const blade = new THREE.SphereGeometry(1, 20, 12); blade.translate(0, 1, 0);
  part('leaf', blade, M.leaf, false); part('leafD', blade, M.leafDark, false);
  part('hedge', new THREE.IcosahedronGeometry(0.5, 3), M.leafDark);
  part('stool', new THREE.CylinderGeometry(0.2, 0.19, 0.07, 32), M.fabricG);
  part('stoolLeg', new THREE.CylinderGeometry(0.025, 0.03, 0.72, 8), M.brass);
  part('lamp', new THREE.CylinderGeometry(0.06, 0.26, 0.2, 32, 1, true), M.black, false);
  part('lampGlow', new THREE.CircleGeometry(0.24, 32).rotateX(Math.PI / 2), M.lamp, false);
  part('cord', new THREE.CylinderGeometry(0.006, 0.006, 0.5, 6), M.black, false);
  part('bulb', new THREE.SphereGeometry(0.05, 16, 12), M.lamp, false);

  function chair(x, z, ry) {
    putL('seat', 0, 0.46, 0, x, z, ry); putL('back', 0, 0.76, -0.22, x, z, ry);
    putL('stem', 0, 0.23, 0, x, z, ry); putL('base', 0, 0.02, 0, x, z, ry);
  }
  part('kbd', new RoundedBoxGeometry(0.44, 0.018, 0.14, 2, 0.006), M.white);
  part('mug', new THREE.CylinderGeometry(0.04, 0.035, 0.1, 16), M.white);
  part('lapBase', new RoundedBoxGeometry(0.34, 0.016, 0.24, 2, 0.006), M.black);
  part('lapLid', new RoundedBoxGeometry(0.34, 0.24, 0.01, 2, 0.004), M.monitor);
  function putLE(n, ox, oy, oz, cx, cz, ry, rx) {
    const c = Math.cos(ry), s = Math.sin(ry);
    putE(n, cx + ox * c + oz * s, oy, cz - ox * s + oz * c, rx, ry, 0);
  }
  let deskN = 0;
  function desk(x, z, ry, mon) {
    deskN++;
    if (mon) { putL('kbd', 0, 0.775, 0.08, x, z, ry); if (deskN % 2) putL('mug', 0.5, 0.815, 0.1, x, z, ry); }
    else if (deskN % 3 !== 0) { putL('lapBase', 0, 0.775, 0.08, x, z, ry); putLE('lapLid', 0, 0.89, -0.04, x, z, ry, -0.32); if (deskN % 2) putL('mug', 0.45, 0.815, 0.05, x, z, ry); }
    putL('deskTop', 0, 0.74, 0, x, z, ry);
    putL('deskLeg', -0.66, 0.37, 0, x, z, ry); putL('deskLeg', 0.66, 0.37, 0, x, z, ry);
    if (mon) { putL('monitor', 0, 1.05, -0.22, x, z, ry); putL('mStand', 0, 0.86, -0.25, x, z, ry); }
  }
  /* small indoor plant: ceramic pot, soil, a fan of leaf blades */
  function plant(x, z, s = 1) {
    put('pot', x, 0.15 * s, z, 0, s, s, s);
    put('soil', x, 0.312 * s, z, 0, s, 1, s);
    const n = 9;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd() * 0.5, tilt = 0.25 + rnd() * 0.45;
      putE(rnd() > 0.5 ? 'leaf' : 'leafD', x, 0.3 * s, z, tilt, a, 0, 0.055 * s, (0.2 + rnd() * 0.1) * s, 0.028 * s);
    }
  }
  /* hanging pendant lamp */
  const pendant = (x, z, y = 2.55) => { put('cord', x, y + 0.35, z); put('lamp', x, y, z); put('lampGlow', x, y - 0.09, z); };

  /* ---------- shell ---------- */
  const floor = add(new THREE.BoxGeometry(32, 0.2, 20), M.floor, 0, -0.1, 0, 0, false);
  floor.receiveShadow = true;
  box(32, 2.8, 0.25, M.wall, 0, 1.4, -10.1);
  box(0.25, 2.8, 20.4, M.wall, -16.1, 1.4, 0);
  box(4, 2.8, 0.06, M.wallAccent, -12, 1.4, -9.95, 0, false);
  /* glass facade: low sill, floor-to-ceiling glazing, black mullions every 1.6 m, header beam */
  function facade(axis, fixed, from, to, gaps = []) {
    const segs = []; let cur = from;
    gaps.forEach(([a, b]) => { if (a > cur) segs.push([cur, a]); cur = b; });
    if (to > cur) segs.push([cur, to]);
    segs.forEach(([a, b]) => {
      const len = b - a, mid = (a + b) / 2;
      const along = (w, h, d, mat, y, c = mid) => axis === 'x' ? box(w, h, d, mat, c, y, fixed, 0, false) : box(d, h, w, mat, fixed, y, c, 0, false);
      along(len, 0.35, 0.28, M.wall, 0.175);
      const g = axis === 'x' ? add(new THREE.BoxGeometry(len, 2.3, 0.03), glass, mid, 1.5, fixed, 0, false) : add(new THREE.BoxGeometry(0.03, 2.3, len), glass, fixed, 1.5, mid, 0, false);
      g.renderOrder = 2;
      along(len, 0.16, 0.3, M.black, 2.72);
      along(len, 0.05, 0.12, M.black, 0.37);
      const n = Math.max(1, Math.round(len / 1.6));
      for (let i = 0; i <= n; i++) {
        const c = a + (len * i) / n;
        if (axis === 'x') put('mullion', c, 1.5, fixed); else put('mullion', fixed, 1.5, c);
      }
    });
  }
  part('mullion', new RoundedBoxGeometry(0.07, 2.36, 0.12, 2, 0.015), M.black);
  facade('x', 10.1, -16.2, 16.2);
  facade('z', 16.1, -10.2, 10.2, [[-3.15, -1.95]]);
  /* terrace door frame in the right facade */
  box(0.3, 2.8, 0.08, M.black, 16.1, 1.4, -3.15, 0, false); box(0.3, 2.8, 0.08, M.black, 16.1, 1.4, -1.95, 0, false);
  box(0.3, 0.12, 1.3, M.black, 16.1, 2.74, -2.55, 0, false);
  { const dp = add(new THREE.BoxGeometry(0.03, 2.5, 1.1), glass, 16.45, 1.27, -2.2, -0.9, false); dp.renderOrder = 2; }
  /* structural columns and pilasters */
  const conc = new THREE.MeshStandardMaterial({ map: concreteTex, color: 0xdcd6cb, roughness: 0.75 });
  [[-8, 9.75], [0, 9.75], [8, 9.75], [15.75, -6.5], [15.75, 6.2], [-15.75, -6], [-15.75, 2.4]].forEach(([x, z]) => box(0.42, 2.8, 0.42, conc, x, 1.4, z));
  /* outdoor ground: paving, lawn strip and trees along the front */
  const paveTex = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#b9b2a6'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(90,84,74,.35)'; g.lineWidth = 3; for (let i = 0; i <= w; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } }, [14, 12]);
  const ground = add(new THREE.PlaneGeometry(110, 90), new THREE.MeshStandardMaterial({ map: paveTex, roughness: 0.95 }), 4, -0.21, 4, 0, false);
  ground.rotation.x = -Math.PI / 2;
  add(new RoundedBoxGeometry(34, 0.12, 2.2, 2, 0.04), new THREE.MeshStandardMaterial({ color: 0x5f8f4e, roughness: 1 }), 0, -0.15, 12.9, 0, false);
  part('trunk', new THREE.CylinderGeometry(0.09, 0.13, 1.6, 12), new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 0.9 }));
  part('crown', new THREE.IcosahedronGeometry(1, 3), M.leafDark);
  [-14, -7, 7, 14].forEach(x => { put('trunk', x, 0.45, 13.0, 0, 0.8, 0.6, 0.8); put('crown', x, 1.35, 13.0, rnd() * 3, 0.62, 0.55, 0.62); put('crown', x + 0.25, 1.65, 12.85, 0, 0.42, 0.38, 0.42); });
  const sign = add(new THREE.PlaneGeometry(3, 0.94), M.sign, -15.95, 1.9, 6.4, Math.PI / 2, false);

  /* reception */
  box(3.4, 1.05, 0.9, M.wood, -12, 0.52, 7.2);
  box(3.5, 0.05, 1.0, M.white, -12, 1.07, 7.2);
  chair(-12.6, 6.1, Math.PI); chair(-11.2, 6.1, Math.PI);
  plant(-14.6, 9.2, 1.0); plant(-9.4, 9.2, 0.9);
  for (let i = 0; i < 3; i++) pendant(-13 + i, 7.2, 2.7);

  /* lounge */
  add(new THREE.BoxGeometry(5, 0.02, 3.6), M.rug, -12, 0.01, -3.4, 0, false);
  function sofa(x, z, ry, len, mat) {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.BoxGeometry(len, 0.42, 0.9), mat); b.position.y = 0.21;
    const bk = new THREE.Mesh(new THREE.BoxGeometry(len, 0.5, 0.22), mat); bk.position.set(0, 0.62, -0.34);
    const a1 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.58, 0.9), mat); a1.position.set(-len / 2 + 0.1, 0.29, 0);
    const a2 = a1.clone(); a2.position.x = len / 2 - 0.1;
    [b, bk, a1, a2].forEach(m => { m.castShadow = m.receiveShadow = true; g.add(m); });
    g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  }
  sofa(-12, -6.2, 0, 3.4, M.fabricG);
  sofa(-14.6, -3.2, Math.PI / 2, 2.4, M.fabricS);
  sofa(-9.4, -3.2, -Math.PI / 2, 2.4, M.fabricS);
  box(1.6, 0.38, 0.8, M.wood, -12, 0.19, -3.4);
  box(3.6, 2.2, 0.4, M.wood, -12, 1.1, -9.75);
  for (let i = 0; i < 3; i++) box(3.4, 0.04, 0.36, M.white, -12, 0.5 + i * 0.6, -9.7, 0, false);
  plant(-15.2, -0.4, 1.0); plant(-8.8, -8.8, 1.0);

  /* hot desks: two long benches */
  [3, 6].forEach(z => {
    for (let i = 0; i < 4; i++) {
      const x = -6.3 + i * 1.45;
      desk(x, z - 0.37, 0, false); desk(x, z + 0.37, Math.PI, false);
      chair(x, z - 1.1, 0); chair(x, z + 1.1, Math.PI);
    }
    pendant(-4.1, z, 2.7); pendant(-2.0, z, 2.7); pendant(-6.2, z, 2.7);
  });
  plant(-7.6, 8.8, 1.0); plant(-0.6, 1.4, 0.9);

  /* dedicated desks: pods of four with monitors and dividers */
  [[2.6, 3.2], [6.4, 3.2], [2.6, 6.6], [6.4, 6.6]].forEach(([cx, cz]) => {
    desk(cx - 0.72, cz - 0.38, 0, true); desk(cx + 0.72, cz - 0.38, 0, true);
    desk(cx - 0.72, cz + 0.38, Math.PI, true); desk(cx + 0.72, cz + 0.38, Math.PI, true);
    put('divider', cx, 0.98, cz);
    chair(cx - 0.72, cz - 1.15, 0); chair(cx + 0.72, cz - 1.15, 0);
    chair(cx - 0.72, cz + 1.15, Math.PI); chair(cx + 0.72, cz + 1.15, Math.PI);
  });
  plant(8.4, 1.4, 1.0);

  /* glass cabins along the back wall */
  const glassWall = (w, x, z, ry) => {
    const g = add(new THREE.BoxGeometry(w, 2.5, 0.04), glass, x, 1.25, z, ry, false); g.renderOrder = 2;
    box(w, 0.06, 0.07, M.black, x, 2.5, z, ry, false); box(w, 0.06, 0.07, M.black, x, 0.03, z, ry, false);
  };
  /* framed glass door with brass pulls, hinged and left slightly ajar */
  function door(x, z, w = 0.95, ajar = 0.32) {
    box(0.07, 2.5, 0.1, M.black, x - w / 2 - 0.035, 1.25, z, 0, false);
    box(0.07, 2.5, 0.1, M.black, x + w / 2 + 0.035, 1.25, z, 0, false);
    box(w + 0.14, 0.08, 0.1, M.black, x, 2.46, z, 0, false);
    const hinge = new THREE.Group(); hinge.position.set(x - w / 2, 0, z); hinge.rotation.y = ajar; scene.add(hinge);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, 2.36, 0.025), glass); pane.position.set(w / 2, 1.2, 0.02); pane.renderOrder = 3; hinge.add(pane);
    [0.03, 2.37].forEach(py => { const r = new THREE.Mesh(new RoundedBoxGeometry(w - 0.02, 0.05, 0.04, 2, 0.01), M.black); r.position.set(w / 2, py, 0.02); hinge.add(r); });
    const pull = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.7, 16), M.brass); pull.position.set(w - 0.1, 1.1, 0.08); pull.castShadow = true; hinge.add(pull);
    const pull2 = pull.clone(); pull2.position.z = -0.04; hinge.add(pull2);
  }
  const doorGap = (x0, x1, z, doors) => {
    let cur = x0;
    doors.forEach(([dx, w]) => { const a = dx - w / 2 - 0.07; if (a - cur > 0.05) glassWall(a - cur, (a + cur) / 2, z, 0); door(dx, z, w); cur = dx + w / 2 + 0.07; });
    if (x1 - cur > 0.05) glassWall(x1 - cur, (x1 + cur) / 2, z, 0);
  };
  doorGap(-9.5, 6.5, -3.2, [[-7.4, 0.9], [-4.4, 0.9], [0.6, 1.0], [5.6, 1.0]]);
  [-9.5, -6.5, -3.5, 1.5, 6.5].forEach(x => glassWall(6.8, x, -6.6, Math.PI / 2));
  /* single cabins: one desk, one chair */
  [-8, -5].forEach(cx => {
    desk(cx, -8.9, 0, true); chair(cx, -8.15, Math.PI);
    box(1.8, 1.0, 0.03, M.white, cx, 1.55, -9.94, 0, false);
    plant(cx + 1.05, -3.75, 0.8);
    put('lampGlow', cx, 2.45, -7.5);
  });
  /* double cabins: two desks facing, whiteboard, lounge chair */
  [-1, 4].forEach(cx => {
    desk(cx - 0.8, -8.9, 0, true); desk(cx + 0.8, -8.9, 0, true);
    chair(cx - 0.8, -8.15, Math.PI); chair(cx + 0.8, -8.15, Math.PI);
    box(3.2, 1.1, 0.03, M.white, cx, 1.55, -9.94, 0, false);
    box(1.6, 0.04, 0.8, M.wood, cx - 0.4, 0.74, -5.6);
    chair(cx - 0.9, -4.9, Math.PI); chair(cx + 0.1, -4.9, Math.PI);
    plant(cx + 2.1, -3.75, 0.8);
    pendant(cx, -7.4);
  });

  /* meeting room */
  doorGap(6.5, 15.5, -3.2, [[7.6, 1.1]]);
  box(5, 0.08, 1.5, M.wood, 10.5, 0.76, -6.4);
  box(0.12, 0.72, 0.8, M.black, 8.6, 0.37, -6.4); box(0.12, 0.72, 0.8, M.black, 12.4, 0.37, -6.4);
  for (let i = 0; i < 4; i++) { chair(8.9 + i * 1.07, -7.6, 0); chair(8.9 + i * 1.07, -5.2, Math.PI); }
  add(new THREE.BoxGeometry(2.8, 1.6, 0.08), M.screen, 10.5, 1.6, -9.92, 0, false);
  pendant(9.5, -6.4, 2.7); pendant(11.5, -6.4, 2.7);
  plant(14.8, -9.2, 1.0);

  /* phone booths along the right wall */
  /* call booths: rounded acoustic pods with felt lining, glass door and a glowing ceiling panel */
  function booth(x, z, ry) {
    const g = new THREE.Group();
    const sh = (w, h, d, mat, px, py, pz) => { const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, 0.05), mat); o.position.set(px, py, pz); o.castShadow = o.receiveShadow = true; g.add(o); };
    sh(1.3, 2.3, 0.1, M.shell, 0, 1.15, -0.65);
    sh(0.1, 2.3, 1.3, M.shell, -0.65, 1.15, 0); sh(0.1, 2.3, 1.3, M.shell, 0.65, 1.15, 0);
    sh(1.4, 0.12, 1.4, M.shell, 0, 2.34, 0); sh(1.4, 0.06, 1.4, M.black, 0, 0.03, 0);
    sh(1.12, 2.1, 0.04, M.felt, 0, 1.15, -0.58);
    sh(0.9, 0.04, 0.42, M.wood, 0, 1.02, -0.38);
    const gl = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.16, 0.03), glass); gl.position.set(0, 1.15, 0.64); gl.renderOrder = 2; g.add(gl);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 12), M.brass); handle.position.set(0.48, 1.1, 0.68); g.add(handle);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9).rotateX(Math.PI / 2), M.lamp); glow.position.set(0, 2.27, 0); g.add(glow);
    g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
    putL('stool', 0, 0.62, 0.05, x, z, ry); putL('stoolLeg', 0, 0.31, 0.05, x, z, ry);
  }
  [-1.2, 0.4, 2.0].forEach(z => booth(15.1, z, -Math.PI / 2));
  booth(-7.6, 0.4, Math.PI / 2);

  /* pantry and cafe */
  box(5.6, 0.95, 0.7, M.wood, 12.6, 0.47, 9.3);
  box(5.7, 0.05, 0.78, M.white, 12.6, 0.97, 9.3);
  box(1.0, 0.45, 0.5, M.black, 11, 1.25, 9.4, 0, true);
  box(0.6, 0.6, 0.5, M.white, 14.5, 1.3, 9.4);
  box(2.6, 0.06, 0.8, M.wood, 12.4, 1.05, 6.8);
  box(0.08, 1.02, 0.08, M.brass, 11.3, 0.51, 6.8); box(0.08, 1.02, 0.08, M.brass, 13.5, 0.51, 6.8);
  for (let i = 0; i < 3; i++) {
    put('stool', 11.4 + i * 1, 0.74, 6.1); put('stoolLeg', 11.4 + i * 1, 0.37, 6.1);
    put('stool', 11.4 + i * 1, 0.74, 7.5); put('stoolLeg', 11.4 + i * 1, 0.37, 7.5);
    pendant(11.4 + i * 1, 6.8, 2.6);
  }
  plant(9.4, 9.2, 1.0);

  /* terrace breakout */
  add(new THREE.BoxGeometry(8, 0.16, 12), M.deck, 20.2, -0.08, 1, 0, false).receiveShadow = true;
  box(0.7, 0.6, 12, M.planter, 23.9, 0.3, 1);
  for (let z = -4.2; z <= 6.4; z += 1.5) put('hedge', 23.9, 0.75, z, rnd() * 3, 1.3, 0.7, 1.3);
  box(7.4, 0.6, 0.7, M.planter, 20.2, 0.3, -4.7);
  /* outdoor work tables with chairs (no loungers, no umbrellas) */
  [[18.6, -2], [18.6, 1.4], [18.6, 4.8], [21.4, -0.3], [21.4, 3.1]].forEach(([x, z]) => {
    box(1.6, 0.05, 0.9, M.wood, x, 0.74, z);
    box(0.06, 0.72, 0.06, M.black, x - 0.7, 0.36, z - 0.35); box(0.06, 0.72, 0.06, M.black, x + 0.7, 0.36, z - 0.35);
    box(0.06, 0.72, 0.06, M.black, x - 0.7, 0.36, z + 0.35); box(0.06, 0.72, 0.06, M.black, x + 0.7, 0.36, z + 0.35);
    chair(x - 0.4, z - 0.75, 0); chair(x + 0.4, z - 0.75, 0); chair(x - 0.4, z + 0.75, Math.PI); chair(x + 0.4, z + 0.75, Math.PI);
  });
  for (let i = 0; i <= 12; i++) put('bulb', 16.6 + (i / 12) * 7, 2.3 - Math.sin((i / 12) * Math.PI) * 0.3, -4.4);
  for (let i = 0; i <= 12; i++) put('bulb', 16.6 + (i / 12) * 7, 2.3 - Math.sin((i / 12) * Math.PI) * 0.3, 6.6);

  /* finishing: wood slat feature wall at reception, rugs, framed art, skirting */
  part('slat', new RoundedBoxGeometry(0.06, 2.6, 0.06, 2, 0.02), M.wood);
  for (let i = 0; i < 34; i++) put('slat', -15.81, 1.3, 3.6 + i * 0.17);
  const rugMat = new THREE.MeshStandardMaterial({ color: 0x5d6b63, roughness: 1 });
  [[-3.5, 4.5, 7.2, 5.6], [4.5, 4.9, 7.4, 6.4], [10.5, -6.4, 6.2, 3.2]].forEach(([x, z, w, d]) => add(new RoundedBoxGeometry(w, 0.015, d, 2, 0.006), rugMat, x, 0.008, z, 0, false));
  [-14.6, -9.4, 13.4].forEach((x, i) => {
    box(1.2, 0.9, 0.04, M.black, x, 1.7, -9.94, 0, false);
    add(new THREE.PlaneGeometry(1.06, 0.76), new THREE.MeshStandardMaterial({ color: [0xc9952f, 0x1b5a46, 0xb8643c][i], roughness: 0.9 }), x, 1.7, -9.915, 0, false);
  });
  box(32, 0.1, 0.03, M.black, 0, 0.05, -9.96, 0, false);
  box(0.03, 0.1, 20, M.black, -15.96, 0.05, 0, 0, false);

  {
    const bookGeo = new RoundedBoxGeometry(1, 1, 1, 1, 0.08);
    const cols = [0x123d30, 0xc9952f, 0xb8643c, 0xe8e2d6, 0x46504a, 0x1b5a46, 0x8c5a3c];
    const mats = [];
    [0.52, 1.12, 1.72].forEach(y => {
      let x = -13.6;
      while (x < -10.5) {
        const w = 0.04 + rnd() * 0.05, hgt = 0.24 + rnd() * 0.14;
        if (rnd() > 0.12) mats.push([x + w / 2, y + hgt / 2 + 0.02, -9.68, w, hgt]);
        x += w + 0.005 + (rnd() > 0.9 ? 0.25 : 0);
      }
    });
    const books = new THREE.InstancedMesh(bookGeo, new THREE.MeshStandardMaterial({ roughness: 0.7 }), mats.length);
    mats.forEach(([x, y, z, w, hgt], i) => {
      books.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(w, hgt, 0.22)));
      books.setColorAt(i, new THREE.Color(cols[Math.floor(rnd() * cols.length)]));
    });
    books.castShadow = true; scene.add(books);
  }
  box(0.06, 0.9, 1.6, M.black, -15.9, 1.55, -3.4, 0, false);
  add(new THREE.PlaneGeometry(1.5, 0.82), M.screen, -15.86, 1.55, -3.4, Math.PI / 2, false);
  box(0.36, 1.05, 0.36, M.white, 9.0, 0.52, 5.0); box(0.26, 0.32, 0.26, new THREE.MeshStandardMaterial({ color: 0x9fc9e8, transparent: true, opacity: 0.6, roughness: 0.1 }), 9.0, 1.2, 5.0);

  /* build instanced meshes */
  Object.values(P).forEach(p => {
    if (!p.m.length) return;
    const im = new THREE.InstancedMesh(p.geo, p.mat, p.m.length);
    p.m.forEach((m, i) => im.setMatrixAt(i, m));
    im.castShadow = p.cast; im.receiveShadow = p.cast; im.frustumCulled = false;
    im.instanceMatrix.needsUpdate = true;
    scene.add(im);
  });

  /* ---------- lights ---------- */
  const hemi = new THREE.HemisphereLight(0xfff6e8, 0x8a7a64, 0.6); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.2);
  sun.position.set(-14, 26, 16);
  sun.castShadow = true;
  const sm = small ? 2048 : 4096;
  sun.shadow.mapSize.set(sm, sm);
  Object.assign(sun.shadow.camera, { left: -27, right: 27, top: 18, bottom: -18, near: 1, far: 80 });
  sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.02; sun.shadow.radius = 5;
  sun.target.position.set(4, 0, 0); scene.add(sun, sun.target);
  const warm1 = new THREE.PointLight(0xffc77a, 0, 14, 1.5); warm1.position.set(-3, 2.4, 4.5); scene.add(warm1);
  const warm2 = new THREE.PointLight(0xffc77a, 0, 14, 1.5); warm2.position.set(12, 2.4, 3); scene.add(warm2);
  const warm3 = new THREE.PointLight(0xffb86a, 0, 12, 1.5); warm3.position.set(20, 2, 1); scene.add(warm3);
  renderer.shadowMap.needsUpdate = true;

  /* ---------- camera path ---------- */
  const v3 = a => new THREE.Vector3(a[0], a[1], a[2]);
  const camCurve = new THREE.CatmullRomCurve3(KEYS.map(k => v3(k.cam)), false, 'centripetal');
  const lookCurve = new THREE.CatmullRomCurve3(KEYS.map(k => v3(k.look)), false, 'centripetal');
  const camPts = camCurve.getSpacedPoints ? null : null;
  /* map scroll progress to curve parameter so the camera dwells at each zone */
  const ease = x => x * x * (3 - 2 * x);
  function pathU(p) {
    const s = Math.min(SEG - 1e-6, Math.max(0, p * SEG));
    const i = Math.floor(s), f = s - i;
    return (i + ease(ease(f))) / SEG;
  }
  /* curve points by key index: CatmullRom getPoint(u) passes through key k at u = k / SEG */
  const camPos = new THREE.Vector3(), lookPos = new THREE.Vector3();
  function place(u) {
    camCurve.getPoint(u, camPos);
    lookCurve.getPoint(u, lookPos);
    if (camPos.y < 5.5) camPos.y = 5.5; /* never below roof line of the furniture */
    camera.position.copy(camPos);
    camera.lookAt(lookPos);
  }

  /* frame the scene: wider FOV on portrait screens */
  function resize() {
    const w = pinEl.clientWidth, h = pinEl.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); }
    camera.aspect = w / h;
    camera.fov = camera.aspect < 0.8 ? 62 : camera.aspect < 1.2 ? 52 : 42;
    camera.updateProjectionMatrix();
    dirty = true;
  }

  /* ---------- state ---------- */
  let target = 0, cur = 0, visible = false, dirty = true, lastEve = -1;
  const proj = new THREE.Vector3();
  const hsV = ZONES.map(z => v3(z.hs));
  const tmpC = new THREE.Color();
  function lighting(p) {
    const e = Math.min(1, Math.max(0, (p - 0.42) / 0.5));
    const ev = e * e * (3 - 2 * e);
    if (Math.abs(ev - lastEve) < 0.002) return;
    lastEve = ev;
    scene.background.copy(DAY_BG).lerp(EVE_BG, ev);
    sun.intensity = 2.2 - 1.75 * ev;
    sun.color.copy(tmpC.set(0xfff1dc)).lerp(new THREE.Color(0xff9a52), ev);
    hemi.intensity = 0.6 - 0.35 * ev;
    scene.environmentIntensity = 0.9 - 0.55 * ev;
    M.lamp.emissiveIntensity = 3 * ev;
    M.monitor.emissiveIntensity = 0.35 + 0.8 * ev;
    M.screen.emissiveIntensity = 0.5 + 0.6 * ev;
    warm1.intensity = warm2.intensity = 14 * ev;
    warm3.intensity = 10 * ev;
  }
  function updateHotspots() {
    const w = pinEl.clientWidth, h = pinEl.clientHeight;
    hsV.forEach((p, i) => {
      proj.copy(p).project(camera);
      const off = proj.z > 1 || proj.x < -1.05 || proj.x > 1.05 || proj.y < -1.05 || proj.y > 1.05;
      const el = hsEls[i];
      el.classList.toggle('is-hidden', off);
      if (!off) el.style.transform = `translate3d(${((proj.x + 1) / 2 * w).toFixed(1)}px,${((1 - proj.y) / 2 * h).toFixed(1)}px,0)`;
    });
  }
  function activeZone(p) {
    let best = -1, bd = 0.5 / SEG;
    zoneT.forEach((t, i) => { const d = Math.abs(t - p); if (d < bd) { bd = d; best = i; } });
    zoneBtns.forEach((b, i) => b.classList.toggle('is-on', i === best));
  }
  function frame() {
    if (!visible) return;
    const d = target - cur;
    if (Math.abs(d) > 0.00005) { cur += d * 0.12; dirty = true; } else if (cur !== target) { cur = target; dirty = true; }
    if (!dirty) return;
    dirty = false;
    place(pathU(cur));
    lighting(cur);
    updateHotspots();
    if (composer) composer.render(); else renderer.render(scene, camera);
  }
  window.gsap.ticker.add(frame);

  new IntersectionObserver(en => { visible = en[0].isIntersecting; if (visible) { resize(); dirty = true; } }, { rootMargin: '100px 0px' }).observe(pinEl);
  addEventListener('resize', resize);
  resize();

  MOS.space = {
    setProgress(p) {
      target = p; activeZone(p);
      if (!card.hidden && cardIdx >= 0 && Math.abs(zoneT[cardIdx] - p) > 0.7 / SEG) hideCard();
    },
    snap(p) { target = cur = p; dirty = true; activeZone(p); },
    setActive() { dirty = true; },
    /* test hooks */
    _debug() { return { cam: camera.position.toArray(), cur, target, u: pathU(cur) }; },
    _sampleCam(n) {
      const out = [];
      for (let i = 0; i <= n; i++) { camCurve.getPoint(pathU(i / n), camPos); out.push(Math.max(camPos.y, 5.5)); }
      return out;
    }
  };
  const st = MOS.spaceST;
  if (st) { target = cur = st.progress; activeZone(cur); }
  lighting(cur);
}
