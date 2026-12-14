/* Intro overlay: a key card taps the reader, the glass doors slide open, light spills out, the logo settles.
   About 3 seconds, plays on every load. Disposes the renderer and frees the WebGL context afterwards. */
import * as THREE from './vendor/three.module.min.js';

const gsap = window.gsap;
const overlay = document.getElementById('intro');
const canvas = document.getElementById('introCanvas');
const logo = overlay && overlay.querySelector('.intro__logo');
const skipBtn = document.getElementById('introSkip');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = Math.min(innerWidth, innerHeight) < 600 || matchMedia('(pointer: coarse)').matches;

let finished = false, renderer = null, scene = null, tl = null, tick = null, onResize = null;

function finish(fast) {
  if (finished || !overlay) return;
  finished = true;
  if (tl) tl.kill();
  gsap.to(logo, { opacity: 1, y: 0, duration: fast ? 0.15 : 0.01, overwrite: true });
  gsap.to(overlay, {
    opacity: 0, duration: fast ? 0.35 : 0.55, ease: 'power2.inOut', overwrite: true,
    onComplete() {
      overlay.classList.add('is-done');
      cleanup();
      window.dispatchEvent(new Event('mos:intro-done'));
    }
  });
}
function cleanup() {
  if (tick) gsap.ticker.remove(tick);
  if (onResize) removeEventListener('resize', onResize);
  if (scene) scene.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    const m = o.material; if (!m) return;
    (Array.isArray(m) ? m : [m]).forEach(mm => { for (const k in mm) { const v = mm[k]; if (v && v.isTexture) v.dispose(); } mm.dispose(); });
  });
  if (renderer) { renderer.dispose(); renderer.forceContextLoss(); renderer = null; }
  scene = null;
}
if (skipBtn) skipBtn.addEventListener('click', () => finish(true));

function simple() {
  gsap.set(canvas, { display: 'none' });
  gsap.to(logo, { opacity: 1, y: 0, duration: reduced ? 0.01 : 0.8, ease: 'power2.out' });
  gsap.delayedCall(reduced ? 0.9 : 1.6, () => finish(false));
}

function cardTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 320;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 512, 320); grd.addColorStop(0, '#1b5a46'); grd.addColorStop(1, '#0d2e24');
  g.fillStyle = grd; g.fillRect(0, 0, 512, 320);
  g.strokeStyle = '#e0b14f'; g.lineWidth = 8; g.strokeRect(40, 40, 64, 64);
  g.beginPath(); g.moveTo(56, 92); g.lineTo(56, 56); g.lineTo(72, 76); g.lineTo(88, 56); g.lineTo(88, 92); g.stroke();
  g.fillStyle = '#f5f0e6'; g.font = '500 44px Georgia, serif'; g.fillText('MyOfficeSpace', 40, 230);
  g.fillStyle = '#e0b14f'; g.font = '600 22px sans-serif'; g.fillText('MEMBER  ·  MYSURU', 40, 272);
  g.fillStyle = '#c9952f'; g.fillRect(400, 40, 72, 52);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, 'rgba(255,236,200,1)'); grd.addColorStop(0.35, 'rgba(255,214,150,.55)'); grd.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function run() {
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !small, alpha: false, powerPreference: small ? 'low-power' : 'high-performance' });
  } catch (e) { renderer = null; }
  if (!renderer || !renderer.getContext()) { simple(); return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.25 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setClearColor(0x0b1712);

  scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x0b1712, 7, 16);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 50);
  const W = 4.1, H = 3.4, CY = 1.35; /* framed area around the door */
  let baseDist = 6;
  function fit() {
    const w = overlay.clientWidth || innerWidth, h = overlay.clientHeight || innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    baseDist = Math.max((H / 2) / t, (W / 2) / (t * camera.aspect)) * 1.08;
    camera.updateProjectionMatrix();
  }
  fit();
  onResize = () => { fit(); };
  addEventListener('resize', onResize);

  scene.add(new THREE.HemisphereLight(0xbfd6cc, 0x2a1e0e, 1.1));
  const spot = new THREE.SpotLight(0xfff0d8, 40, 14, 0.5, 0.6, 1.4); spot.position.set(0, 5.5, 4); spot.target.position.set(0, 1.2, 0); scene.add(spot, spot.target);
  const key = new THREE.DirectionalLight(0xffffff, 0.9); key.position.set(3, 5, 6); scene.add(key);
  const inside = new THREE.PointLight(0xffd59a, 0, 12, 1.6); inside.position.set(0, 1.4, -1.2); scene.add(inside);

  /* floor and wall */
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ color: 0x1a2621, roughness: 0.35, metalness: 0.1 }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x22312b, roughness: 0.9 });
  const wallL = new THREE.Mesh(new THREE.BoxGeometry(8, 4.2, 0.2), wallMat); wallL.position.set(-5.4, 2.1, 0); scene.add(wallL);
  const wallR = wallL.clone(); wallR.position.x = 5.4; scene.add(wallR);
  const wallT = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.4, 0.2), wallMat); wallT.position.set(0, 3.5, 0); scene.add(wallT);

  /* bright interior behind the door */
  const glowRoom = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.8), new THREE.MeshBasicMaterial({ color: 0xffe4b8 }));
  glowRoom.position.set(0, 1.4, -1.6); glowRoom.material.color.multiplyScalar(0.15); scene.add(glowRoom);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.position.set(0, 1.4, -0.4); glow.scale.set(5, 5, 1); scene.add(glow);

  /* frame */
  const metal = new THREE.MeshStandardMaterial({ color: 0x2b2b28, roughness: 0.35, metalness: 0.8 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9952f, roughness: 0.3, metalness: 1 });
  const postGeo = new THREE.BoxGeometry(0.12, 2.86, 0.16);
  [-1.32, 1.32].forEach(x => { const p = new THREE.Mesh(postGeo, metal); p.position.set(x, 1.43, 0); scene.add(p); });
  const header = new THREE.Mesh(new THREE.BoxGeometry(2.76, 0.12, 0.16), metal); header.position.set(0, 2.86, 0); scene.add(header);

  /* glass doors */
  const glass = small
    ? new THREE.MeshStandardMaterial({ color: 0xbfe0d6, transparent: true, opacity: 0.32, roughness: 0.05, metalness: 0.2 })
    : new THREE.MeshPhysicalMaterial({ color: 0xd9efe8, transmission: 0.92, roughness: 0.06, thickness: 0.04, ior: 1.5, metalness: 0, transparent: true, opacity: 0.95 });
  const doors = [-1, 1].map(s => {
    const g = new THREE.Group();
    const pane = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.7, 0.03), glass); g.add(pane);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.1, 12), brass); bar.position.set(-s * 0.5, 0, 0.06); g.add(bar);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.06, 0.035), metal); strip.position.y = 1.32; g.add(strip);
    const strip2 = strip.clone(); strip2.position.y = -1.32; g.add(strip2);
    const frost = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.18, 0.034), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, roughness: 0.9 }));
    frost.position.y = 0.05; g.add(frost);
    g.position.set(s * 0.64, 1.4, 0.02);
    scene.add(g); return g;
  });

  /* reader */
  const reader = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.06), new THREE.MeshStandardMaterial({ color: 0x111312, roughness: 0.4 }));
  reader.position.set(1.62, 1.35, 0.12); scene.add(reader);
  const ledMat = new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xc0392b, emissiveIntensity: 1.6 });
  const led = new THREE.Mesh(new THREE.CircleGeometry(0.025, 16), ledMat); led.position.set(1.62, 1.45, 0.152); scene.add(led);

  /* key card */
  const cardTex = cardTexture();
  const cardMat = [metal, metal, metal, metal, new THREE.MeshStandardMaterial({ map: cardTex, roughness: 0.4, metalness: 0.1 }), new THREE.MeshStandardMaterial({ color: 0x0d2e24 })];
  const card = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.34, 0.012), cardMat);
  card.position.set(2.6, 0.2, 1.6); card.rotation.set(-0.4, -0.7, 0.3); scene.add(card);

  /* dust */
  const N = small ? 90 : 320;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 3; pos[i * 3 + 1] = Math.random() * 2.8; pos[i * 3 + 2] = Math.random() * 2.2 - 0.6; }
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xffe1b0, size: small ? 0.03 : 0.022, transparent: true, opacity: 0, depthWrite: false }));
  scene.add(dust);

  const state = { dolly: 0, glow: 0 };
  camera.position.set(0, CY, baseDist);
  camera.lookAt(0, CY, 0);

  tl = gsap.timeline({ onComplete: () => finish(false) });
  tl.to(card.position, { x: 1.62, y: 1.35, z: 0.24, duration: 0.85, ease: 'power3.out' }, 0)
    .to(card.rotation, { x: 0, y: 0, z: 0, duration: 0.85, ease: 'power3.out' }, 0)
    .to(card.position, { z: 0.17, duration: 0.1, ease: 'power1.in', yoyo: true, repeat: 1 }, 0.86)
    .add(() => { ledMat.emissive.set(0x2ecc71); }, 0.95)
    .to(card.position, { x: 2.4, y: 0.4, z: 1.2, duration: 0.6, ease: 'power2.in' }, 1.15)
    .to(card.material[4], { opacity: 0, duration: 0.3 }, 1.45)
    .to(doors[0].position, { x: -1.92, duration: 1.0, ease: 'power3.inOut' }, 1.05)
    .to(doors[1].position, { x: 1.92, duration: 1.0, ease: 'power3.inOut' }, 1.05)
    .to(state, { glow: 1, duration: 1.0, ease: 'power2.out' }, 1.15)
    .to(state, { dolly: 1, duration: 1.6, ease: 'power2.inOut' }, 1.3)
    .to(dust.material, { opacity: 0.8, duration: 0.8 }, 1.4)
    .to(logo, { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out' }, 1.95)
    .to({}, { duration: 0.35 });
  card.material[4].transparent = true;

  const clock = new THREE.Clock();
  tick = () => {
    if (!renderer) return;
    const t = clock.getElapsedTime();
    camera.position.set(Math.sin(t * 0.6) * 0.08, CY + 0.05 * state.dolly, baseDist * (1 - 0.22 * state.dolly));
    camera.lookAt(0, CY, 0);
    inside.intensity = 9 * state.glow;
    glow.material.opacity = 0.9 * state.glow;
    glowRoom.material.color.setRGB(0.15 + 0.85 * state.glow, 0.13 + 0.76 * state.glow, 0.1 + 0.62 * state.glow);
    dust.rotation.y = t * 0.05;
    renderer.render(scene, camera);
  };
  gsap.ticker.add(tick);
}

if (!overlay) {
  window.dispatchEvent(new Event('mos:intro-done'));
} else if (reduced) {
  simple();
} else {
  run();
}
