import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const mount = document.getElementById('scene');
const veil = document.getElementById('veil');
const musicBtn = document.getElementById('musicToggle');

const cards = [
  document.getElementById('card1'),
  document.getElementById('card2'),
  document.getElementById('card3'),
  document.getElementById('card4'),
  document.getElementById('card5'),
];

// Build letter-by-letter spans for Scene 3 ("SPARKLE • SHINE • BELIEVE")
const sparkleLine = document.getElementById('sparkleLine');
const sparkleChars = [];
if (sparkleLine) {
  const txt = sparkleLine.dataset.text || '';
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i];
    const span = document.createElement('span');
    span.className = 'char';
    if (ch === ' ') {
      span.classList.add('is-space');
      span.innerHTML = '&nbsp;';
    } else {
      if (ch === '•') span.classList.add('is-dot');
      span.textContent = ch;
    }
    span.style.transitionDelay = `${i * 58}ms`;
    sparkleLine.appendChild(span);
    sparkleChars.push(span);
  }
}

// Populate subtle floating CSS sparkle particles around each card's words
document.querySelectorAll('.word-sparkles').forEach((container, cardIdx) => {
  const count = cardIdx === 4 ? 14 : 10;
  for (let i = 0; i < count; i++) {
    const dot = document.createElement('span');
    const rx = ((Math.sin((i + 1) * 73.1 + cardIdx * 19.7) * 43758.5) % 1 + 1) % 1;
    const ry = ((Math.sin((i + 1) * 41.3 + cardIdx * 31.1) * 29431.7) % 1 + 1) % 1;
    dot.style.left = `${8 + rx * 84}%`;
    dot.style.top = `${5 + ry * 90}%`;
    dot.style.setProperty('--dur', `${2.2 + (i % 4) * 0.55}s`);
    dot.style.setProperty('--delay', `${(i * 0.28).toFixed(2)}s`);
    container.appendChild(dot);
  }
});

function seeded(i) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function easeInOutCubic(t) {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function treeRadiusAt(t) {
  const c = Math.max(0, Math.min(1, t));
  return 2.48 * Math.pow(1 - c, 0.84) + 0.14 + Math.sin(c * Math.PI * 11) * 0.045 * (1 - c);
}

function mergeGeometries(geos) {
  const nonIndexed = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  let totalVerts = 0;
  for (const g of nonIndexed) totalVerts += g.attributes.position.count;
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  let offset = 0;
  for (const g of nonIndexed) {
    g.computeVertexNormals();
    const pos = g.attributes.position.array;
    const norm = g.attributes.normal.array;
    positions.set(pos, offset);
    normals.set(norm, offset);
    offset += pos.length;
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  return merged;
}

function createPineSprigGeometry() {
  const parts = [];
  const center = new THREE.ConeGeometry(0.11, 1.0, 5, 1);
  center.translate(0, 0.5, 0);
  center.rotateX(Math.PI / 2);
  center.scale(1.1, 0.65, 1.0);
  parts.push(center);

  const tiers = [
    { z: 0.22, len: 0.52, angle: 0.68, pitch: 0.08 },
    { z: 0.44, len: 0.46, angle: 0.58, pitch: 0.12 },
    { z: 0.66, len: 0.34, angle: 0.48, pitch: 0.15 },
  ];
  for (const tier of tiers) {
    for (const side of [-1, 1]) {
      const shoot = new THREE.ConeGeometry(0.085, tier.len, 4, 1);
      shoot.translate(0, tier.len * 0.5, 0);
      shoot.rotateX(Math.PI / 2 - tier.pitch);
      shoot.rotateY(side * tier.angle);
      shoot.scale(1.0, 0.6, 1.0);
      shoot.translate(side * 0.03, 0.01, tier.z);
      parts.push(shoot);
    }
  }
  return mergeGeometries(parts);
}

function createNeedleTuftGeometry() {
  const parts = [];
  for (let i = 0; i < 3; i++) {
    const twig = new THREE.ConeGeometry(0.065, 1.0, 4, 1);
    twig.translate(0, 0.5, 0);
    twig.rotateX(Math.PI / 2 + (i - 1) * 0.16);
    twig.rotateY((i - 1) * 0.34);
    twig.scale(0.95, 0.55, 1.0);
    parts.push(twig);
  }
  return mergeGeometries(parts);
}

function createMiniStarGeometry() {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? 0.075 : 0.03;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.018, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 });
  geo.center();
  return geo;
}

function createSnowflakeOrnamentGeometry() {
  const parts = [];
  for (let i = 0; i < 3; i++) {
    const bar = new THREE.BoxGeometry(0.14, 0.014, 0.012);
    bar.rotateZ((i * Math.PI) / 3);
    parts.push(bar);
  }
  return mergeGeometries(parts);
}

function createRibbonGeometry(curve, segments, width) {
  const pts = curve.getSpacedPoints(segments);
  const count = pts.length;
  const positions = new Float32Array(count * 2 * 3);
  const uvs = new Float32Array(count * 2 * 2);
  const indices = [];

  const tangent = new THREE.Vector3();
  const radial = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const binormal = new THREE.Vector3();

  for (let i = 0; i < count; i++) {
    const p = pts[i];
    const t = i / (count - 1);
    if (i < count - 1) tangent.subVectors(pts[i + 1], p).normalize();
    else tangent.subVectors(p, pts[i - 1]).normalize();

    radial.set(p.x, 0, p.z).normalize();
    binormal.crossVectors(tangent, radial).normalize();
    binormal.lerp(up, 0.56).normalize();

    const halfW = width * 0.5 * (0.85 + 0.15 * Math.sin(t * Math.PI));
    const vIdx = i * 2;
    positions[vIdx * 3] = p.x - binormal.x * halfW;
    positions[vIdx * 3 + 1] = p.y - binormal.y * halfW;
    positions[vIdx * 3 + 2] = p.z - binormal.z * halfW;

    positions[(vIdx + 1) * 3] = p.x + binormal.x * halfW;
    positions[(vIdx + 1) * 3 + 1] = p.y + binormal.y * halfW;
    positions[(vIdx + 1) * 3 + 2] = p.z + binormal.z * halfW;

    uvs[vIdx * 2] = t * 12;
    uvs[vIdx * 2 + 1] = 0;
    uvs[(vIdx + 1) * 2] = t * 12;
    uvs[(vIdx + 1) * 2 + 1] = 1;

    if (i < count - 1) {
      const a = vIdx;
      const b = vIdx + 1;
      const c = vIdx + 2;
      const d = vIdx + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createSoftCircleTexture(innerColor, midColor, outerColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.32, midColor);
  grad.addColorStop(0.86, outerColor);
  grad.addColorStop(1, outerColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBokehTexture(inner, mid, edge) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.55, mid);
  grad.addColorStop(0.82, edge);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStarburstTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const cx = 128;
  const cy = 128;

  const radial = ctx.createRadialGradient(cx, cy, 0, cx, cy, 128);
  radial.addColorStop(0, 'rgba(255, 252, 232, 1)');
  radial.addColorStop(0.12, 'rgba(255, 222, 134, 0.78)');
  radial.addColorStop(0.34, 'rgba(232, 174, 72, 0.2)');
  radial.addColorStop(0.76, 'rgba(232, 174, 72, 0)');
  radial.addColorStop(1, 'rgba(232, 174, 72, 0)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, 256, 256);

  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 4);
    const len = i % 2 === 0 ? 124 : 88;
    const ray = ctx.createLinearGradient(-len, 0, len, 0);
    ray.addColorStop(0, 'rgba(255, 228, 160, 0)');
    ray.addColorStop(0.5, 'rgba(255, 242, 200, 0.56)');
    ray.addColorStop(1, 'rgba(255, 228, 160, 0)');
    ctx.fillStyle = ray;
    ctx.fillRect(-len, -2.2, len * 2, 4.4);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAnamorphicFlareTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  // Horizontal streak
  const hGrad = ctx.createLinearGradient(0, 64, 512, 64);
  hGrad.addColorStop(0, 'rgba(255, 220, 140, 0)');
  hGrad.addColorStop(0.28, 'rgba(255, 220, 140, 0.2)');
  hGrad.addColorStop(0.5, 'rgba(255, 248, 224, 0.92)');
  hGrad.addColorStop(0.72, 'rgba(255, 220, 140, 0.2)');
  hGrad.addColorStop(1, 'rgba(255, 220, 140, 0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, 512, 128);

  // Strict vertical feather to zero before top/bottom edges
  ctx.globalCompositeOperation = 'destination-in';
  const vFade = ctx.createLinearGradient(0, 0, 0, 128);
  vFade.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vFade.addColorStop(0.28, 'rgba(0, 0, 0, 0.08)');
  vFade.addColorStop(0.46, 'rgba(0, 0, 0, 0.85)');
  vFade.addColorStop(0.5, 'rgba(0, 0, 0, 1)');
  vFade.addColorStop(0.54, 'rgba(0, 0, 0, 0.85)');
  vFade.addColorStop(0.72, 'rgba(0, 0, 0, 0.08)');
  vFade.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = vFade;
  ctx.fillRect(0, 0, 512, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGodRayTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(255, 232, 168, 0)');
  grad.addColorStop(0.22, 'rgba(255, 232, 168, 0.34)');
  grad.addColorStop(0.55, 'rgba(255, 212, 120, 0.14)');
  grad.addColorStop(1, 'rgba(255, 212, 120, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);

  // Soft lateral vignette so beam edges never look hard
  ctx.globalCompositeOperation = 'destination-in';
  const sideGrad = ctx.createLinearGradient(0, 0, 128, 0);
  sideGrad.addColorStop(0, 'rgba(0,0,0,0)');
  sideGrad.addColorStop(0.5, 'rgba(0,0,0,1)');
  sideGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sideGrad;
  ctx.fillRect(0, 0, 128, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Cinematic Orchestral + Christmas Bells Audio Engine (user-initiated only)
function createHolidayAudioEngine() {
  let ctx = null;
  let masterGain = null;
  let padTimer = null;
  let bellTimer = null;
  let chimeTimer = null;
  let activeNodes = [];
  let isPlaying = false;

  // Fmaj7 -> Dm9 -> Bbmaj7 -> Csus4 cinematic holiday chord progression
  const chords = [
    [174.61, 220.0, 261.63, 329.63], // Fmaj7
    [146.83, 220.0, 261.63, 329.63], // Dm9
    [116.54, 174.61, 220.0, 293.66], // Bbmaj7
    [130.81, 196.0, 261.63, 293.66], // Csus2/4
  ];

  // Gentle festive bell motif (Hz)
  const bellMelody = [659.25, 659.25, 659.25, 587.33, 523.25, 587.33, 659.25, 783.99, 880.0, 783.99, 659.25, 523.25];
  const sparkleChimes = [1046.5, 1174.66, 1318.51, 1567.98, 1760.0];
  let chordIdx = 0;
  let noteIdx = 0;

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playBell(freq, vol = 0.045, decay = 2.4) {
    if (!isPlaying) return;
    const c = ensureContext();
    if (!c || !masterGain) return;
    const now = c.currentTime;

    // Harmonic bell partials (1x, 2x, 3x)
    [1, 2, 3].forEach((mult, idx) => {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * mult, now);
      const amp = vol / (idx === 0 ? 1 : idx === 1 ? 3.2 : 7.5);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(amp, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + decay / (1 + idx * 0.45));
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + decay + 0.1);
    });
  }

  function playOrchestralChord(freqs) {
    if (!isPlaying) return;
    const c = ensureContext();
    if (!c || !masterGain) return;
    const now = c.currentTime;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.linearRampToValueAtTime(760, now + 2.2);
    filter.frequency.linearRampToValueAtTime(420, now + 4.4);
    filter.connect(masterGain);

    freqs.forEach((f, idx) => {
      [-5, 5].forEach((detune) => {
        const osc = c.createOscillator();
        const g = c.createGain();
        osc.type = idx === 0 ? 'triangle' : 'sawtooth';
        osc.frequency.setValueAtTime(f, now);
        osc.detune.setValueAtTime(detune, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(idx === 0 ? 0.022 : 0.011, now + 1.1);
        g.gain.linearRampToValueAtTime(0.0001, now + 4.45);
        osc.connect(g);
        g.connect(filter);
        osc.start(now);
        osc.stop(now + 4.6);
      });
    });
  }

  function start() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    masterGain = c.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(0.85, now + 0.9);
    masterGain.connect(c.destination);
    activeNodes.push(masterGain);

    chordIdx = 0;
    noteIdx = 0;
    playOrchestralChord(chords[0]);
    playBell(bellMelody[0], 0.04, 2.2);

    padTimer = setInterval(() => {
      if (!isPlaying) return;
      chordIdx = (chordIdx + 1) % chords.length;
      playOrchestralChord(chords[chordIdx]);
    }, 4200);

    bellTimer = setInterval(() => {
      if (!isPlaying) return;
      noteIdx = (noteIdx + 1) % bellMelody.length;
      playBell(bellMelody[noteIdx], 0.036, 2.4);
    }, 1050);

    chimeTimer = setInterval(() => {
      if (!isPlaying) return;
      const f = sparkleChimes[Math.floor(Math.random() * sparkleChimes.length)];
      playBell(f, 0.015, 1.5);
    }, 1900);
  }

  function stop() {
    clearInterval(padTimer);
    clearInterval(bellTimer);
    clearInterval(chimeTimer);
    padTimer = null;
    bellTimer = null;
    chimeTimer = null;
    if (ctx && masterGain) {
      const now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setValueAtTime(masterGain.gain.value, now);
      masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.35);
    }
    const oldNodes = activeNodes;
    activeNodes = [];
    setTimeout(() => {
      oldNodes.forEach((n) => {
        try {
          n.disconnect();
        } catch (_) {}
      });
    }, 420);
  }

  return {
    toggle() {
      isPlaying = !isPlaying;
      if (isPlaying) start();
      else stop();
      return isPlaying;
    },
    playSparkleChime() {
      if (!isPlaying) return;
      const f = sparkleChimes[Math.floor(Math.random() * sparkleChimes.length)];
      playBell(f, 0.022, 1.6);
    },
  };
}

function initExperience() {
  const stageW = Math.max(1, mount.clientWidth || window.innerWidth);
  const stageH = Math.max(1, mount.clientHeight || window.innerHeight);
  const isTouch = navigator.maxTouchPoints > 0 && Math.min(window.innerWidth, window.innerHeight) < 600;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x030705);
  scene.fog = new THREE.FogExp2(0x030805, 0.042);

  const camera = new THREE.PerspectiveCamera(38, stageW / stageH, 0.1, 140);
  camera.position.set(0, 2.6, 5.6);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });

  const maxDpr = isTouch ? 1.6 : 2;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  renderer.setSize(stageW, stageH, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.32;
  mount.appendChild(renderer.domElement);

  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  composer.setSize(stageW, stageH);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(new THREE.Vector2(stageW, stageH), 0.46, 0.65, 0.72);
  composer.addPass(bloomPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  // Environment map for luxury glass & metal reflections
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();
  const envTarget = pmremGenerator.fromScene(envScene, 0.04);
  scene.environment = envTarget.texture;
  envScene.dispose();
  pmremGenerator.dispose();

  // Lighting
  const hemiLight = new THREE.HemisphereLight(0xc4daf2, 0x0b1710, 0.14);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffdba0, 0.45);
  keyLight.position.set(-5.8, 11.2, 8.4);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(isTouch ? 1024 : 2048, isTouch ? 1024 : 2048);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 30;
  keyLight.shadow.camera.left = -5.5;
  keyLight.shadow.camera.right = 5.5;
  keyLight.shadow.camera.top = 9.5;
  keyLight.shadow.camera.bottom = -2;
  keyLight.shadow.bias = -0.0004;
  scene.add(keyLight);

  const rimLight = new THREE.PointLight(0x7ca69c, 6, 26);
  rimLight.position.set(5.2, 6.8, -5.2);
  scene.add(rimLight);

  const warmCoreLight = new THREE.PointLight(0xffbd59, 12, 18);
  warmCoreLight.position.set(0.2, 3.6, 3.4);
  scene.add(warmCoreLight);

  const warmRearLight = new THREE.PointLight(0xffa947, 8, 16);
  warmRearLight.position.set(-2.4, 3.8, -2.8);
  scene.add(warmRearLight);

  const baseBounceLight = new THREE.PointLight(0xffe0a0, 3, 12);
  baseBounceLight.position.set(0, 1.3, 2.4);
  scene.add(baseBounceLight);

  // Tree Group
  const tree = new THREE.Group();
  scene.add(tree);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.36, 6.6, 14),
    new THREE.MeshStandardMaterial({ color: 0x362013, roughness: 0.96, metalness: 0 })
  );
  trunk.position.y = 3.2;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  // Dense layered evergreen sprigs & fine needle tufts
  const sprigGeo = createPineSprigGeometry();
  const boughMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.87,
    metalness: 0.02,
    envMapIntensity: 0.32,
  });
  const greenShades = [
    new THREE.Color(0x092116),
    new THREE.Color(0x0f2e1f),
    new THREE.Color(0x163c27),
    new THREE.Color(0x1d482f),
    new THREE.Color(0x235235),
  ];

  const branchCount = isTouch ? 780 : 1280;
  const branchMesh = new THREE.InstancedMesh(sprigGeo, boughMat, branchCount);
  const dummy = new THREE.Object3D();
  const targetVec = new THREE.Vector3();
  const outerBoughPositions = [];
  const tiers = 22;

  for (let i = 0; i < branchCount; i++) {
    const tier = i % tiers;
    const tierT = tier / (tiers - 1);
    const y = 0.5 + tierT * 6.2 + (seeded(i + 3) - 0.5) * 0.22;
    const t = Math.max(0, Math.min(1, (y - 0.45) / 6.45));
    const angle = i * 2.399963 + seeded(i + 77) * 0.45;
    const envelopeR = treeRadiusAt(t);

    const isOuter = seeded(i + 15) > 0.32;
    const outerR = envelopeR * (isOuter ? 0.88 + seeded(i + 19) * 0.16 : 0.58 + seeded(i + 19) * 0.22);
    const startR = outerR * (0.12 + seeded(i + 23) * 0.22);
    const startY = y + 0.14 + seeded(i + 29) * 0.1;
    const droop = 0.14 + (1 - t) * 0.26;
    const endY = y - droop + (seeded(i + 31) - 0.5) * 0.08;
    const length = Math.max(0.28, outerR - startR);

    dummy.position.set(Math.cos(angle) * startR, startY, Math.sin(angle) * startR);
    targetVec.set(Math.cos(angle) * outerR, endY, Math.sin(angle) * outerR);
    dummy.lookAt(targetVec);

    const width = (0.42 + seeded(i + 8) * 0.28) * (1 - t * 0.48);
    const thickness = (0.28 + seeded(i + 4) * 0.14) * (1 - t * 0.35);
    dummy.scale.set(width, thickness, length * 1.06);
    dummy.updateMatrix();
    branchMesh.setMatrixAt(i, dummy.matrix);

    const shadeIdx = isOuter
      ? 1 + Math.floor(seeded(i + 44) * (greenShades.length - 1))
      : Math.floor(seeded(i + 44) * 2);
    branchMesh.setColorAt(i, greenShades[shadeIdx]);

    if (isOuter && outerBoughPositions.length < 650) {
      outerBoughPositions.push({
        x: Math.cos(angle) * (outerR * 0.84),
        y: (startY + endY) * 0.5 + 0.03,
        z: Math.sin(angle) * (outerR * 0.84),
        t,
        angle,
      });
    }
  }
  branchMesh.castShadow = true;
  branchMesh.receiveShadow = true;
  tree.add(branchMesh);

  const tuftGeo = createNeedleTuftGeometry();
  const needleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.02,
    envMapIntensity: 0.28,
  });
  const needleCount = isTouch ? 1400 : 2400;
  const needles = new THREE.InstancedMesh(tuftGeo, needleMat, needleCount);
  const needleColors = [
    new THREE.Color(0x163d27),
    new THREE.Color(0x1e4c30),
    new THREE.Color(0x285a3a),
    new THREE.Color(0x316643),
  ];
  for (let i = 0; i < needleCount; i++) {
    const y = 0.46 + seeded(i + 501) * 6.38;
    const t = Math.max(0, Math.min(1, (y - 0.45) / 6.45));
    const a = i * 2.39996 + seeded(i + 507) * 0.52;
    const envelopeR = treeRadiusAt(t);
    const startR = envelopeR * (0.52 + seeded(i + 512) * 0.4);
    const tipR = startR + (0.24 + seeded(i + 542) * 0.34) * (1 - t * 0.32);

    dummy.position.set(Math.cos(a) * startR, y, Math.sin(a) * startR);
    targetVec.set(
      Math.cos(a + (seeded(i + 522) - 0.5) * 0.45) * tipR,
      y + (seeded(i + 532) - 0.65) * 0.24,
      Math.sin(a + (seeded(i + 522) - 0.5) * 0.45) * tipR
    );
    dummy.lookAt(targetVec);
    const sprayLen = dummy.position.distanceTo(targetVec);
    const sprayW = 0.65 + seeded(i + 552) * 0.72;
    dummy.scale.set(sprayW, sprayW * 0.75, sprayLen);
    dummy.updateMatrix();
    needles.setMatrixAt(i, dummy.matrix);
    needles.setColorAt(i, needleColors[Math.floor(seeded(i + 570) * needleColors.length)]);
  }
  tree.add(needles);

  // Illuminated snow resting softly on outer evergreen branches
  const snowPatchGeo = new THREE.IcosahedronGeometry(0.14, 1);
  const snowPatchMat = new THREE.MeshStandardMaterial({
    color: 0xeef5f2,
    roughness: 0.9,
    metalness: 0.01,
    envMapIntensity: 0.35,
  });
  const snowPatchCount = Math.min(outerBoughPositions.length, isTouch ? 300 : 520);
  const branchSnow = new THREE.InstancedMesh(snowPatchGeo, snowPatchMat, snowPatchCount);
  for (let i = 0; i < snowPatchCount; i++) {
    const bp = outerBoughPositions[i];
    dummy.position.set(bp.x, bp.y + 0.032, bp.z);
    dummy.rotation.set(0.18 + (seeded(i + 615) - 0.5) * 0.16, -bp.angle, (seeded(i + 620) - 0.5) * 0.14);
    const sc = (0.58 + seeded(i + 610) * 0.45) * (1 - bp.t * 0.44);
    dummy.scale.set(sc * 0.82, sc * 0.14, sc * 1.28);
    dummy.updateMatrix();
    branchSnow.setMatrixAt(i, dummy.matrix);
  }
  branchSnow.receiveShadow = true;
  tree.add(branchSnow);

  // Delicate flowing golden ribbons
  const ribbonMat = new THREE.MeshPhysicalMaterial({
    color: 0xdfb96d,
    metalness: 0.74,
    roughness: 0.25,
    clearcoat: 0.45,
    clearcoatRoughness: 0.2,
    emissive: 0x3b2306,
    emissiveIntensity: 0.22,
    envMapIntensity: 1.1,
    side: THREE.DoubleSide,
  });
  for (let strand = 0; strand < 2; strand++) {
    const pts = [];
    const segs = 280;
    for (let j = 0; j <= segs; j++) {
      const s = j / segs;
      const y = 0.72 + s * 5.95 + Math.sin(s * Math.PI * 22) * 0.08;
      const t = Math.max(0, Math.min(1, (y - 0.45) / 6.45));
      const r = treeRadiusAt(t) * 1.01 + strand * 0.035 + Math.cos(s * Math.PI * 22) * 0.025;
      const a = s * Math.PI * 10.5 + strand * Math.PI;
      pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const ribbon = new THREE.Mesh(
      createRibbonGeometry(curve, isTouch ? 240 : 420, 0.095),
      ribbonMat
    );
    ribbon.castShadow = !isTouch;
    tree.add(ribbon);
  }

  // Luxurious Red, Gold, Champagne Ornaments + Blown-Glass Baubles
  const ornamentMats = [
    new THREE.MeshPhysicalMaterial({
      color: 0xa10f1a,
      metalness: 0.52,
      roughness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.4,
    }),
    new THREE.MeshPhysicalMaterial({
      color: 0xdca94e,
      metalness: 0.9,
      roughness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.4,
    }),
    new THREE.MeshPhysicalMaterial({
      color: 0xebd7ae,
      metalness: 0.88,
      roughness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.45,
    }),
    new THREE.MeshPhysicalMaterial({
      color: 0xfff6e8,
      metalness: 0.04,
      roughness: 0.05,
      transmission: 0.86,
      ior: 1.52,
      thickness: 0.36,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.55,
    }),
  ];

  const ballGeo = new THREE.SphereGeometry(0.12, 22, 18);
  const finialPts = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    const rad = Math.sin(u * Math.PI) * (0.09 + 0.035 * Math.sin(u * Math.PI * 0.85));
    const yy = (u - 0.5) * 0.28;
    finialPts.push(new THREE.Vector2(Math.max(0.001, rad), yy));
  }
  const finialGeo = new THREE.LatheGeometry(finialPts, 18);
  const capGeo = new THREE.CylinderGeometry(0.025, 0.032, 0.038, 10);
  const capMat = new THREE.MeshStandardMaterial({
    color: 0xebd08c,
    metalness: 0.88,
    roughness: 0.2,
    envMapIntensity: 1.1,
  });

  const ornamentCount = isTouch ? 76 : 116;
  const caps = new THREE.InstancedMesh(capGeo, capMat, ornamentCount);
  const ornamentPositions = [];

  for (let i = 0; i < ornamentCount; i++) {
    const tNorm = i / ornamentCount;
    const y = 0.65 + tNorm * 5.8 + (seeded(i + 701) - 0.5) * 0.16;
    const t = Math.max(0, Math.min(1, (y - 0.45) / 6.45));
    const a = i * 2.39996 + seeded(i + 705) * 0.36;
    const r = treeRadiusAt(t) * (0.98 + seeded(i + 711) * 0.08);

    const matIdx = i % 4;
    const isFinial = matIdx !== 3 && seeded(i + 733) > 0.72;
    const mesh = new THREE.Mesh(isFinial ? finialGeo : ballGeo, ornamentMats[matIdx]);
    mesh.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    const sc = (0.76 + seeded(i + 721) * 0.54) * (1 - t * 0.22);
    mesh.scale.setScalar(sc);
    mesh.castShadow = !isTouch;
    tree.add(mesh);
    ornamentPositions.push(mesh.position.clone());

    const topOffset = isFinial ? 0.145 * sc : 0.115 * sc;
    dummy.position.set(mesh.position.x, mesh.position.y + topOffset, mesh.position.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    caps.setMatrixAt(i, dummy.matrix);
  }
  tree.add(caps);

  // Tiny decorative stars and snowflake medallions nestled on the tree
  const miniStarGeo = createMiniStarGeometry();
  const miniStarMat = new THREE.MeshStandardMaterial({
    color: 0xf4cf7c,
    metalness: 0.85,
    roughness: 0.18,
    emissive: 0x70490b,
    emissiveIntensity: 0.35,
    envMapIntensity: 1.2,
  });
  const miniFlakeGeo = createSnowflakeOrnamentGeometry();
  const miniFlakeMat = new THREE.MeshStandardMaterial({
    color: 0xf2f7fa,
    metalness: 0.5,
    roughness: 0.18,
    emissive: 0x3b4852,
    emissiveIntensity: 0.25,
    envMapIntensity: 1.2,
  });

  const decoCount = isTouch ? 54 : 86;
  const miniStars = new THREE.InstancedMesh(miniStarGeo, miniStarMat, decoCount);
  const miniFlakes = new THREE.InstancedMesh(miniFlakeGeo, miniFlakeMat, decoCount);

  for (let i = 0; i < decoCount; i++) {
    const tS = i / decoCount;
    const yS = 0.8 + tS * 5.6;
    const aS = i * 2.39996 + 0.85;
    const rS = treeRadiusAt((yS - 0.45) / 6.45) * 1.03;
    dummy.position.set(Math.cos(aS) * rS, yS, Math.sin(aS) * rS);
    dummy.rotation.set(0, -aS + Math.PI / 2, seeded(i + 740) * 0.4);
    dummy.scale.setScalar(0.85 + seeded(i + 745) * 0.5);
    dummy.updateMatrix();
    miniStars.setMatrixAt(i, dummy.matrix);

    const aF = i * 2.39996 + 2.15;
    const yF = 0.75 + ((i + 0.5) / decoCount) * 5.65;
    const rF = treeRadiusAt((yF - 0.45) / 6.45) * 1.03;
    dummy.position.set(Math.cos(aF) * rF, yF, Math.sin(aF) * rF);
    dummy.rotation.set(0, -aF + Math.PI / 2, seeded(i + 755) * 0.5);
    dummy.scale.setScalar(0.85 + seeded(i + 760) * 0.55);
    dummy.updateMatrix();
    miniFlakes.setMatrixAt(i, dummy.matrix);
  }
  tree.add(miniStars);
  tree.add(miniFlakes);

  // Thousands of warm golden fairy lights (with base twinkle in Scene 1 + luminous surge in Scene 3)
  const bulbCount = isTouch ? 1300 : 2200;
  const bulbGeo = new THREE.BufferGeometry();
  const bulbPos = new Float32Array(bulbCount * 3);
  const bulbProgress = new Float32Array(bulbCount);
  const bulbPhase = new Float32Array(bulbCount);
  const bulbSize = new Float32Array(bulbCount);

  for (let i = 0; i < bulbCount; i++) {
    const t = i / (bulbCount - 1);
    const y = 0.48 + t * 6.38 + (seeded(i + 801) - 0.5) * 0.14;
    const treeT = Math.max(0, Math.min(1, (y - 0.45) / 6.45));
    const a = t * Math.PI * 52 + seeded(i + 805) * 0.75;
    const depthMix = seeded(i + 809);
    const r = treeRadiusAt(treeT) * (depthMix < 0.35 ? 0.72 + depthMix * 0.45 : 0.94 + (depthMix - 0.35) * 0.22);

    bulbPos[i * 3] = Math.cos(a) * r;
    bulbPos[i * 3 + 1] = y;
    bulbPos[i * 3 + 2] = Math.sin(a) * r;
    bulbProgress[i] = t;
    bulbPhase[i] = seeded(i + 811);
    bulbSize[i] = 0.65 + seeded(i + 817) * 0.75;
  }

  bulbGeo.setAttribute('position', new THREE.BufferAttribute(bulbPos, 3));
  bulbGeo.setAttribute('aProgress', new THREE.BufferAttribute(bulbProgress, 1));
  bulbGeo.setAttribute('aPhase', new THREE.BufferAttribute(bulbPhase, 1));
  bulbGeo.setAttribute('aSize', new THREE.BufferAttribute(bulbSize, 1));

  const bulbShaderMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBaseSparkle: { value: 0.45 },
      uLightProgress: { value: 0.38 },
      uPixelRatio: { value: renderer.getPixelRatio() },
      uViewportScale: { value: stageH / 1920 },
    },
    vertexShader: `
      attribute float aProgress;
      attribute float aPhase;
      attribute float aSize;
      uniform float uTime;
      uniform float uBaseSparkle;
      uniform float uLightProgress;
      uniform float uPixelRatio;
      uniform float uViewportScale;
      varying float vIntensity;
      varying float vTwinkle;
      void main() {
        float waveLit = smoothstep(aProgress - 0.09, aProgress + 0.02, uLightProgress);
        float closeSparkle = uBaseSparkle * smoothstep(0.1, 0.55, sin(aPhase * 24.0 + uTime * 0.8));
        float lit = max(waveLit, closeSparkle * 0.75);
        float speed = 1.8 + mod(aPhase * 9.0, 2.6);
        float twinkle = 0.58 + 0.42 * sin(uTime * speed + aPhase * 6.28318);
        vIntensity = lit * twinkle;
        vTwinkle = twinkle;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float distScale = (240.0 * uViewportScale) / max(1.0, -mvPosition.z);
        gl_PointSize = clamp(aSize * uPixelRatio * distScale * (0.4 + 0.6 * lit), 1.8, 46.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying float vIntensity;
      varying float vTwinkle;
      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv);
        if (d > 0.5) discard;
        float core = exp(-d * d * 48.0);
        float halo = exp(-d * d * 10.5) * 0.52;
        float alpha = clamp((core + halo) * vIntensity, 0.0, 1.0);
        vec3 warmCore = vec3(1.0, 0.98, 0.88);
        vec3 goldHalo = vec3(1.0, 0.73, 0.26);
        vec3 col = mix(goldHalo, warmCore, clamp(core * 1.25, 0.0, 1.0));
        gl_FragColor = vec4(col * (1.18 + 0.45 * vTwinkle), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const fairyLights = new THREE.Points(bulbGeo, bulbShaderMat);
  tree.add(fairyLights);

  // Proximity-reactive sparkle motes next to ornaments & decorations
  const proxGeo = new THREE.BufferGeometry();
  const proxArr = new Float32Array(ornamentPositions.length * 3);
  const proxPhase = new Float32Array(ornamentPositions.length);
  for (let i = 0; i < ornamentPositions.length; i++) {
    proxArr[i * 3] = ornamentPositions[i].x * 1.03;
    proxArr[i * 3 + 1] = ornamentPositions[i].y + 0.04;
    proxArr[i * 3 + 2] = ornamentPositions[i].z * 1.03;
    proxPhase[i] = seeded(i + 880);
  }
  proxGeo.setAttribute('position', new THREE.BufferAttribute(proxArr, 3));
  proxGeo.setAttribute('aPhase', new THREE.BufferAttribute(proxPhase, 1));

  const proxMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCamPos: { value: camera.position.clone() },
      uPixelRatio: { value: renderer.getPixelRatio() },
      uViewportScale: { value: stageH / 1920 },
    },
    vertexShader: `
      attribute float aPhase;
      uniform float uTime;
      uniform vec3 uCamPos;
      uniform float uPixelRatio;
      uniform float uViewportScale;
      varying float vAlpha;
      void main() {
        float distCam = distance(position, uCamPos);
        float nearBoost = 1.0 - smoothstep(3.5, 11.5, distCam);
        float glint = pow(max(0.0, sin(uTime * 3.2 + aPhase * 18.0)), 6.0);
        vAlpha = (0.12 + nearBoost * 0.88) * glint;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float distScale = (280.0 * uViewportScale) / max(1.0, -mvPosition.z);
        gl_PointSize = clamp((0.8 + nearBoost * 0.9) * uPixelRatio * distScale, 2.0, 54.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv);
        if (d > 0.5) discard;
        // 4-point star glint silhouette
        float crossRay = exp(-abs(uv.x) * 24.0) * exp(-abs(uv.y) * 5.0)
                       + exp(-abs(uv.y) * 24.0) * exp(-abs(uv.x) * 5.0);
        float core = exp(-d * d * 40.0);
        float alpha = clamp((core + crossRay * 0.65) * vAlpha, 0.0, 1.0);
        gl_FragColor = vec4(1.0, 0.96, 0.82, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const proxSparkles = new THREE.Points(proxGeo, proxMat);
  tree.add(proxSparkles);

  // Magnificent Golden Star Topper + Cinematic Lens Flare
  function createStarTopper() {
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? 0.54 : 0.21;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();

    const starGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.1,
      bevelEnabled: true,
      bevelSegments: 4,
      steps: 1,
      bevelSize: 0.05,
      bevelThickness: 0.045,
    });
    starGeo.center();

    const starMat = new THREE.MeshStandardMaterial({
      color: 0xffd570,
      metalness: 0.65,
      roughness: 0.16,
      emissive: 0xffac2b,
      emissiveIntensity: 0.45,
      envMapIntensity: 1.25,
    });
    const starMesh = new THREE.Mesh(starGeo, starMat);
    starMesh.position.set(0, 7.16, 0);
    tree.add(starMesh);

    const starLight = new THREE.PointLight(0xffd77e, 6, 10);
    starLight.position.set(0, 7.2, 0.35);
    tree.add(starLight);

    const haloSpriteMat = new THREE.SpriteMaterial({
      map: createStarburstTexture(),
      color: 0xffe4a0,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const haloSprite = new THREE.Sprite(haloSpriteMat);
    haloSprite.position.copy(starMesh.position);
    haloSprite.scale.setScalar(2.4);
    tree.add(haloSprite);

    const flareSpriteMat = new THREE.SpriteMaterial({
      map: createAnamorphicFlareTexture(),
      color: 0xffe9b5,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const flareSprite = new THREE.Sprite(flareSpriteMat);
    flareSprite.position.copy(starMesh.position);
    flareSprite.scale.set(5.4, 1.35, 1);
    tree.add(flareSprite);

    return { starMesh, starMat, starLight, haloSprite, haloSpriteMat, flareSprite, flareSpriteMat };
  }
  const topper = createStarTopper();

  // Golden Light Rays (God-Rays) passing gracefully through the branches
  const godRayGroup = new THREE.Group();
  const godRayTex = createGodRayTexture();
  const godRayMats = [];
  const rayGeo = new THREE.PlaneGeometry(2.6, 6.2);
  for (let i = 0; i < 6; i++) {
    const mat = new THREE.MeshBasicMaterial({
      map: godRayTex,
      color: 0xffd480,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const ray = new THREE.Mesh(rayGeo, mat);
    const a = (i / 6) * Math.PI * 2 + 0.35;
    ray.position.set(Math.cos(a) * 1.15, 4.1, Math.sin(a) * 1.15);
    ray.rotation.set(0.24, -a + Math.PI / 2, 0.28);
    godRayGroup.add(ray);
    godRayMats.push(mat);
  }
  tree.add(godRayGroup);

  // Snowy Ground + Collecting Drifts + Shimmering Ice Crystals
  const snowGroundTex = createSoftCircleTexture(
    'rgba(235, 242, 238, 1)',
    'rgba(210, 222, 216, 0.85)',
    'rgba(210, 222, 216, 0)'
  );
  const groundMat = new THREE.MeshStandardMaterial({
    map: snowGroundTex,
    color: 0xe4ece7,
    roughness: 0.94,
    metalness: 0.01,
    envMapIntensity: 0.22,
    transparent: true,
    depthWrite: false,
  });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(5.1, 64), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  ground.receiveShadow = true;
  tree.add(ground);

  const snowMounds = new THREE.Group();
  const moundMat = new THREE.MeshStandardMaterial({ color: 0xd8e2dc, roughness: 0.95, metalness: 0 });
  const moundGeo = new THREE.SphereGeometry(1, 20, 14);
  for (let i = 0; i < 18; i++) {
    const m = new THREE.Mesh(moundGeo, moundMat);
    const a = (i / 18) * Math.PI * 2 + seeded(i + 905) * 0.25;
    const r = 0.85 + seeded(i + 911) * 1.55;
    const s = 0.45 + seeded(i + 901) * 0.62;
    m.position.set(Math.cos(a) * r, -0.04, Math.sin(a) * r);
    m.scale.set(s * 1.32, s * 0.2, s * 1.32);
    m.receiveShadow = true;
    snowMounds.add(m);
  }
  tree.add(snowMounds);

  // Midnight winter floor
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(70, 48),
    new THREE.MeshStandardMaterial({ color: 0x060d09, roughness: 1, metalness: 0 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.09;
  floor.receiveShadow = true;
  scene.add(floor);

  const snowTex = createSoftCircleTexture(
    'rgba(255, 255, 255, 1)',
    'rgba(235, 245, 242, 0.74)',
    'rgba(235, 245, 242, 0)'
  );
  const bokehSnowTex = createBokehTexture(
    'rgba(255,255,255,0.52)',
    'rgba(230,242,248,0.34)',
    'rgba(215,232,240,0.12)'
  );
  const warmBokehTex = createBokehTexture(
    'rgba(255,236,184,0.42)',
    'rgba(245,198,108,0.28)',
    'rgba(218,162,72,0.08)'
  );

  // Multi-size falling snow (medium + fine + large foreground DOF bokeh)
  const snowCount = isTouch ? 680 : 1250;
  const snowGeo = new THREE.BufferGeometry();
  const snowArr = new Float32Array(snowCount * 3);
  const snowSpeeds = new Float32Array(snowCount);
  const snowDrift = new Float32Array(snowCount);
  for (let i = 0; i < snowCount; i++) {
    snowArr[i * 3] = (Math.random() - 0.5) * 20;
    snowArr[i * 3 + 1] = Math.random() * 14;
    snowArr[i * 3 + 2] = (Math.random() - 0.5) * 18;
    snowSpeeds[i] = 0.42 + Math.random() * 0.88;
    snowDrift[i] = Math.random() * Math.PI * 2;
  }
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowArr, 3));
  const snowMat = new THREE.PointsMaterial({
    map: snowTex,
    color: 0xf4f8f5,
    size: isTouch ? 0.11 : 0.13,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const snow = new THREE.Points(snowGeo, snowMat);
  scene.add(snow);

  // Larger foreground bokeh snowflakes
  const bokehCount = isTouch ? 28 : 46;
  const bokehGeo = new THREE.BufferGeometry();
  const bokehArr = new Float32Array(bokehCount * 3);
  const bokehSpeeds = new Float32Array(bokehCount);
  const bokehDrift = new Float32Array(bokehCount);
  for (let i = 0; i < bokehCount; i++) {
    bokehArr[i * 3] = (Math.random() - 0.5) * 18;
    bokehArr[i * 3 + 1] = Math.random() * 12;
    bokehArr[i * 3 + 2] = 5 + Math.random() * 12;
    bokehSpeeds[i] = 0.65 + Math.random() * 0.7;
    bokehDrift[i] = Math.random() * Math.PI * 2;
  }
  bokehGeo.setAttribute('position', new THREE.BufferAttribute(bokehArr, 3));
  const bokehMat = new THREE.PointsMaterial({
    map: bokehSnowTex,
    color: 0xeef5f2,
    size: 0.62,
    transparent: true,
    opacity: 0.25,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const bokehSnow = new THREE.Points(bokehGeo, bokehMat);
  scene.add(bokehSnow);

  // Soft warm background bokeh lights behind the tree
  const bgBokehCount = isTouch ? 24 : 42;
  const bgBokehGeo = new THREE.BufferGeometry();
  const bgBokehArr = new Float32Array(bgBokehCount * 3);
  for (let i = 0; i < bgBokehCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 10 + Math.random() * 12;
    bgBokehArr[i * 3] = Math.cos(a) * r;
    bgBokehArr[i * 3 + 1] = 0.6 + Math.random() * 8.5;
    bgBokehArr[i * 3 + 2] = Math.sin(a) * r;
  }
  bgBokehGeo.setAttribute('position', new THREE.BufferAttribute(bgBokehArr, 3));
  const bgBokehMat = new THREE.PointsMaterial({
    map: warmBokehTex,
    color: 0xffd580,
    size: 1.35,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  scene.add(new THREE.Points(bgBokehGeo, bgBokehMat));

  // Magical sparkling golden particles surrounding the tree
  const magicCount = isTouch ? 160 : 280;
  const magicGeo = new THREE.BufferGeometry();
  const magicArr = new Float32Array(magicCount * 3);
  const magicAngles = new Float32Array(magicCount);
  const magicRadii = new Float32Array(magicCount);
  const magicSpeeds = new Float32Array(magicCount);
  for (let i = 0; i < magicCount; i++) {
    const y = 0.4 + Math.random() * 7.2;
    const t = Math.max(0, Math.min(1, y / 7.2));
    const r = treeRadiusAt(t) * (1.06 + Math.random() * 0.55);
    const a = Math.random() * Math.PI * 2;
    magicArr[i * 3] = Math.cos(a) * r;
    magicArr[i * 3 + 1] = y;
    magicArr[i * 3 + 2] = Math.sin(a) * r;
    magicAngles[i] = a;
    magicRadii[i] = r;
    magicSpeeds[i] = 0.14 + Math.random() * 0.24;
  }
  magicGeo.setAttribute('position', new THREE.BufferAttribute(magicArr, 3));
  const magicMat = new THREE.PointsMaterial({
    map: snowTex,
    color: 0xffd77a,
    size: 0.115,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const magicParticles = new THREE.Points(magicGeo, magicMat);
  scene.add(magicParticles);

  // Tiny glowing stars floating in the upper atmosphere
  const skyStarCount = isTouch ? 95 : 170;
  const skyStarGeo = new THREE.BufferGeometry();
  const skyStarArr = new Float32Array(skyStarCount * 3);
  for (let i = 0; i < skyStarCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 12 + Math.random() * 16;
    skyStarArr[i * 3] = Math.cos(a) * r;
    skyStarArr[i * 3 + 1] = 2.0 + Math.random() * 14;
    skyStarArr[i * 3 + 2] = Math.sin(a) * r;
  }
  skyStarGeo.setAttribute('position', new THREE.BufferAttribute(skyStarArr, 3));
  const skyStarsMat = new THREE.PointsMaterial({
    map: snowTex,
    color: 0xffe4a8,
    size: 0.09,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  scene.add(new THREE.Points(skyStarGeo, skyStarsMat));

  // Audio Engine (Optional, user-triggered)
  const audio = createHolidayAudioEngine();
  if (musicBtn) {
    musicBtn.addEventListener('click', () => {
      const playing = audio.toggle();
      musicBtn.classList.toggle('is-playing', playing);
      musicBtn.setAttribute('aria-pressed', String(playing));
    });
  }

  // Storyboard Scene Controller (5 staged scenes, never showing all text together)
  let activeSceneIdx = -1;
  let scene3Typed = false;

  function setActiveSceneCard(idx) {
    if (idx === activeSceneIdx) return;
    const prev = activeSceneIdx;
    activeSceneIdx = idx;
    cards.forEach((c, i) => {
      if (!c) return;
      if (i === idx) {
        c.classList.remove('is-leaving');
        c.classList.add('is-active');
      } else if (i === prev) {
        c.classList.remove('is-active');
        c.classList.add('is-leaving');
      } else {
        c.classList.remove('is-active', 'is-leaving');
      }
    });
    if (idx === 2 && !scene3Typed) {
      scene3Typed = true;
      sparkleChars.forEach((span) => span.classList.add('in'));
    }
    if (idx >= 0) {
      audio.playSparkleChime();
    }
  }

  // Director's 7-Step Camera & Lighting Choreography
  let startMs = performance.now();
  let pausedAtMs = null;
  let elapsed = 0;
  let isPaused = false;
  let animId = null;

  const camLookAt = new THREE.Vector3(0, 2.7, 0);
  const clock = new THREE.Clock();

  function updateScene(dt) {
    elapsed += dt;
    const t = (performance.now() - startMs) / 1000;

    // 5-Scene Typography Timing (Safe Areas Only, Never Overlapping Tree)
    // Scene 1: 0.35s - 4.0s  -> "IT'S THE MOST WONDERFUL TIME OF THE YEAR"
    // Scene 2: 4.35s - 8.3s  -> "Let the Magic Begin"
    // Scene 3: 8.65s - 12.6s -> "SPARKLE • SHINE • BELIEVE" (letter-by-letter)
    // Scene 4: 13.0s - 16.9s -> "Where Dreams Meet Christmas Magic"
    // Scene 5: 17.5s+        -> "MERRY CHRISTMAS" + "May your world be filled with love, light & endless wonder."
    if (t >= 0.35 && t < 4.0) setActiveSceneCard(0);
    else if (t >= 4.0 && t < 4.35) setActiveSceneCard(-1);
    else if (t >= 4.35 && t < 8.3) setActiveSceneCard(1);
    else if (t >= 8.3 && t < 8.65) setActiveSceneCard(-1);
    else if (t >= 8.65 && t < 12.6) setActiveSceneCard(2);
    else if (t >= 12.6 && t < 13.0) setActiveSceneCard(-1);
    else if (t >= 13.0 && t < 16.9) setActiveSceneCard(3);
    else if (t >= 16.9 && t < 17.6) setActiveSceneCard(-1);
    else if (t >= 17.6) setActiveSceneCard(4);

    // Lighting progression across scenes
    const openingWarmth = smoothstep(0.2, 3.6, t);
    const lightsWave = smoothstep(6.2, 11.4, t);
    const starIgnite = smoothstep(11.8, 14.8, t);

    renderer.toneMappingExposure = 0.55 + openingWarmth * 0.42 + lightsWave * 0.24;
    hemiLight.intensity = 0.22 + openingWarmth * 0.85;
    keyLight.intensity = 0.65 + openingWarmth * 1.65;
    rimLight.intensity = 8 + openingWarmth * 14;

    bulbShaderMat.uniforms.uTime.value = elapsed;
    bulbShaderMat.uniforms.uBaseSparkle.value = 0.55 * (1 - lightsWave) + 0.35;
    bulbShaderMat.uniforms.uLightProgress.value = 0.22 + lightsWave * 0.78;

    proxMat.uniforms.uTime.value = elapsed;
    proxMat.uniforms.uCamPos.value.copy(camera.position);

    warmCoreLight.intensity = 14 + lightsWave * (24 + Math.sin(elapsed * 2.2) * 3);
    warmRearLight.intensity = 8 + lightsWave * 12;
    baseBounceLight.intensity = 3 + lightsWave * 6;

    // God rays shimmer gently as the lights illuminate
    godRayMats.forEach((m, idx) => {
      m.opacity = (0.04 + lightsWave * 0.1) * (0.7 + 0.3 * Math.sin(elapsed * 1.1 + idx * 1.4));
    });

    // Golden Star & Cinematic Lens Flare
    const starPulse = 1 + Math.sin(elapsed * 2.1) * 0.08;
    topper.starMesh.rotation.y = Math.sin(elapsed * 0.5) * 0.22;
    topper.starMat.emissiveIntensity = 0.45 + starIgnite * (1.45 + Math.sin(elapsed * 2.3) * 0.2);
    topper.starLight.intensity = 6 + starIgnite * (18 + Math.sin(elapsed * 2.1) * 4);
    topper.haloSpriteMat.opacity = 0.32 + starIgnite * 0.58;
    topper.haloSprite.scale.setScalar((1.85 + starIgnite * 0.95) * starPulse);

    // Anamorphic flare peaks during the upward travel toward the star & remains subtly luminous
    const flarePeak = smoothstep(11.5, 14.5, t) * (1 - 0.45 * smoothstep(16.0, 19.0, t));
    topper.flareSpriteMat.opacity = flarePeak * (0.68 + 0.2 * Math.sin(elapsed * 2.4));

    // Directed 7-Step Cinematic Camera Movement
    let dist;
    let camY;
    let targetY;
    let orbitAngle;

    if (t < 4.2) {
      // 1. Close-up of sparkling Christmas lights
      const k = easeInOutCubic(t / 4.2);
      dist = THREE.MathUtils.lerp(5.2, 6.2, k);
      camY = THREE.MathUtils.lerp(2.45, 2.85, k);
      targetY = THREE.MathUtils.lerp(2.55, 2.85, k);
      orbitAngle = 0.15 + t * 0.09;
    } else if (t < 8.4) {
      // 2. Slowly reveal the decorated branches & glass baubles
      const k = easeInOutCubic((t - 4.2) / 4.2);
      dist = THREE.MathUtils.lerp(6.2, 8.8, k);
      camY = THREE.MathUtils.lerp(2.85, 3.45, k);
      targetY = THREE.MathUtils.lerp(2.85, 3.4, k);
      orbitAngle = 0.15 + 4.2 * 0.09 + (t - 4.2) * 0.13;
    } else if (t < 12.8) {
      // 3. Move upward to reveal the golden ornaments & ribbons
      const k = easeInOutCubic((t - 8.4) / 4.4);
      dist = THREE.MathUtils.lerp(8.8, 7.6, k);
      camY = THREE.MathUtils.lerp(3.45, 5.35, k);
      targetY = THREE.MathUtils.lerp(3.4, 5.15, k);
      orbitAngle = 0.15 + 4.2 * 0.09 + 4.2 * 0.13 + (t - 8.4) * 0.15;
    } else if (t < 16.6) {
      // 4. Travel toward the glowing star
      const k = easeInOutCubic((t - 12.8) / 3.8);
      dist = THREE.MathUtils.lerp(7.6, 6.5, k);
      camY = THREE.MathUtils.lerp(5.35, 7.05, k);
      targetY = THREE.MathUtils.lerp(5.15, 6.85, k);
      orbitAngle = 0.15 + 4.2 * 0.09 + 4.2 * 0.13 + 4.4 * 0.15 + (t - 12.8) * 0.16;
    } else if (t < 20.6) {
      // 5. Pull back to reveal the entire enormous Christmas tree above the finale safe area
      const k = easeInOutCubic((t - 16.6) / 4.0);
      dist = THREE.MathUtils.lerp(6.5, 17.8, k);
      camY = THREE.MathUtils.lerp(7.05, 3.85, k);
      targetY = THREE.MathUtils.lerp(6.85, 2.75, k);
      orbitAngle = 0.15 + 4.2 * 0.09 + 4.2 * 0.13 + 4.4 * 0.15 + 3.8 * 0.16 + (t - 16.6) * 0.16;
    } else {
      // 6 & 7. Slowly rotate around the complete illuminated tree in full composition
      const post = t - 20.6;
      dist = 17.8 + Math.sin(post * 0.25) * 0.45;
      camY = 3.85 + Math.sin(post * 0.2) * 0.28;
      targetY = 2.75;
      orbitAngle =
        0.15 + 4.2 * 0.09 + 4.2 * 0.13 + 4.4 * 0.15 + 3.8 * 0.16 + 4.0 * 0.16 + post * 0.145;
    }

    camera.position.set(
      Math.sin(orbitAngle) * dist,
      camY,
      Math.cos(orbitAngle) * dist
    );
    camLookAt.set(0, targetY, 0);
    camera.lookAt(camLookAt);

    // Falling snow (midground + foreground bokeh)
    const sArr = snow.geometry.attributes.position.array;
    for (let i = 0; i < snowCount; i++) {
      const k = i * 3;
      sArr[k + 1] -= snowSpeeds[i] * dt;
      sArr[k] += Math.sin(elapsed * 0.65 + snowDrift[i]) * 0.15 * dt;
      if (sArr[k + 1] < -0.3) {
        sArr[k + 1] = 13.2;
        sArr[k] = (Math.random() - 0.5) * 20;
      }
    }
    snow.geometry.attributes.position.needsUpdate = true;

    const bArr = bokehSnow.geometry.attributes.position.array;
    for (let i = 0; i < bokehCount; i++) {
      const k = i * 3;
      bArr[k + 1] -= bokehSpeeds[i] * dt;
      bArr[k] += Math.sin(elapsed * 0.5 + bokehDrift[i]) * 0.22 * dt;
      if (bArr[k + 1] < -0.5) {
        bArr[k + 1] = 11.5;
        bArr[k] = (Math.random() - 0.5) * 18;
      }
    }
    bokehSnow.geometry.attributes.position.needsUpdate = true;

    // Magical golden particles rising gracefully around the tree
    const mArr = magicParticles.geometry.attributes.position.array;
    for (let i = 0; i < magicCount; i++) {
      const k = i * 3;
      mArr[k + 1] += magicSpeeds[i] * dt;
      magicAngles[i] += dt * 0.18;
      if (mArr[k + 1] > 7.8) mArr[k + 1] = 0.4;
      const normY = Math.max(0, Math.min(1, mArr[k + 1] / 7.2));
      const r = treeRadiusAt(normY) * 1.12 + (magicRadii[i] % 0.65);
      mArr[k] = Math.cos(magicAngles[i]) * r;
      mArr[k + 2] = Math.sin(magicAngles[i]) * r;
    }
    magicParticles.geometry.attributes.position.needsUpdate = true;
  }

  function animate() {
    if (isPaused) return;
    animId = requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    updateScene(dt);
    composer.render();
  }

  function handleResize() {
    const w = Math.max(1, mount.clientWidth || window.innerWidth);
    const h = Math.max(1, mount.clientHeight || window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
    bulbShaderMat.uniforms.uPixelRatio.value = renderer.getPixelRatio();
    bulbShaderMat.uniforms.uViewportScale.value = h / 1920;
    proxMat.uniforms.uPixelRatio.value = renderer.getPixelRatio();
    proxMat.uniforms.uViewportScale.value = h / 1920;
  }

  // Render first frame before lifting dark veil, then start choreography clock at t=0
  updateScene(0.016);
  composer.render();

  startMs = performance.now();
  clock.getDelta();
  window.__christmasDreamReady = true;
  requestAnimationFrame(() => {
    veil?.classList.add('clear');
  });

  animate();

  window.addEventListener('resize', handleResize);
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(handleResize).observe(mount);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      isPaused = true;
      pausedAtMs = performance.now();
      if (animId) cancelAnimationFrame(animId);
    } else {
      isPaused = false;
      if (pausedAtMs !== null) {
        startMs += performance.now() - pausedAtMs;
        pausedAtMs = null;
      }
      clock.getDelta();
      animate();
    }
  });

  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    isPaused = true;
    if (animId) cancelAnimationFrame(animId);
  });

  renderer.domElement.addEventListener('webglcontextrestored', () => {
    isPaused = false;
    clock.getDelta();
    animate();
  });
}

try {
  initExperience();
} catch (err) {
  console.error('Failed to initialize Christmas Dream 3D Reel:', err);
}
