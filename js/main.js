import * as THREE from 'three';

const mount = document.getElementById('scene');
const veil = document.getElementById('veil');
const musicBtn = document.getElementById('musicToggle');

const cards = [
  document.getElementById('card1'),
  document.getElementById('card2'),
  document.getElementById('card3'),
];

// Populate subtle floating CSS sparkle particles around each card's words
document.querySelectorAll('.word-sparkles').forEach((container, cardIdx) => {
  const count = cardIdx === 2 ? 12 : 8;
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

function easeOutCubic(t) {
  const x = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - x, 3);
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
  for (let i = 0; i < nonIndexed.length; i++) totalVerts += nonIndexed[i].attributes.position.count;
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  let offset = 0;
  for (let i = 0; i < nonIndexed.length; i++) {
    const g = nonIndexed[i];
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
  for (let t = 0; t < tiers.length; t++) {
    const tier = tiers[t];
    for (let s = -1; s <= 1; s += 2) {
      const shoot = new THREE.ConeGeometry(0.085, tier.len, 4, 1);
      shoot.translate(0, tier.len * 0.5, 0);
      shoot.rotateX(Math.PI / 2 - tier.pitch);
      shoot.rotateY(s * tier.angle);
      shoot.scale(1.0, 0.6, 1.0);
      shoot.translate(s * 0.03, 0.01, tier.z);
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
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelSize: 0.006,
    bevelThickness: 0.006,
    bevelSegments: 1,
  });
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

function createInstantStudioEnvMap() {
  const faces = [
    ['#2a2216', '#16201a'],
    ['#241e14', '#121b15'],
    ['#1d2c36', '#2b2418'],
    ['#09100c', '#050806'],
    ['#362a18', '#152019'],
    ['#201b13', '#0e1611'],
  ];
  const canvases = [];
  for (let i = 0; i < 6; i++) {
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 32;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 32);
    g.addColorStop(0, faces[i][0]);
    g.addColorStop(1, faces[i][1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 32);
    if (i !== 3) {
      const s = ctx.createRadialGradient(16, 12, 0, 16, 12, 11);
      s.addColorStop(0, 'rgba(255, 238, 192, 0.92)');
      s.addColorStop(1, 'rgba(255, 238, 192, 0)');
      ctx.fillStyle = s;
      ctx.fillRect(0, 0, 32, 32);
    }
    canvases.push(c);
  }
  const cube = new THREE.CubeTexture(canvases);
  cube.colorSpace = THREE.SRGBColorSpace;
  cube.needsUpdate = true;
  return cube;
}

function createSoftCircleTexture(innerColor, midColor, outerColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.32, midColor);
  grad.addColorStop(0.86, outerColor);
  grad.addColorStop(1, outerColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBokehTexture(inner, mid, edge) {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 3, 32, 32, 31);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.55, mid);
  grad.addColorStop(0.82, edge);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStarburstTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const cx = 64;
  const cy = 64;

  const radial = ctx.createRadialGradient(cx, cy, 0, cx, cy, 64);
  radial.addColorStop(0, 'rgba(255, 252, 232, 1)');
  radial.addColorStop(0.14, 'rgba(255, 222, 134, 0.84)');
  radial.addColorStop(0.36, 'rgba(232, 174, 72, 0.24)');
  radial.addColorStop(0.76, 'rgba(232, 174, 72, 0)');
  radial.addColorStop(1, 'rgba(232, 174, 72, 0)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, 128, 128);

  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 4);
    const len = i % 2 === 0 ? 62 : 44;
    const ray = ctx.createLinearGradient(-len, 0, len, 0);
    ray.addColorStop(0, 'rgba(255, 228, 160, 0)');
    ray.addColorStop(0.5, 'rgba(255, 242, 200, 0.62)');
    ray.addColorStop(1, 'rgba(255, 228, 160, 0)');
    ctx.fillStyle = ray;
    ctx.fillRect(-len, -1.3, len * 2, 2.6);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAnamorphicFlareTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');

  const hGrad = ctx.createLinearGradient(0, 32, 256, 32);
  hGrad.addColorStop(0, 'rgba(255, 220, 140, 0)');
  hGrad.addColorStop(0.28, 'rgba(255, 220, 140, 0.2)');
  hGrad.addColorStop(0.5, 'rgba(255, 248, 224, 0.92)');
  hGrad.addColorStop(0.72, 'rgba(255, 220, 140, 0.2)');
  hGrad.addColorStop(1, 'rgba(255, 220, 140, 0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, 256, 64);

  ctx.globalCompositeOperation = 'destination-in';
  const vFade = ctx.createLinearGradient(0, 0, 0, 64);
  vFade.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vFade.addColorStop(0.28, 'rgba(0, 0, 0, 0.08)');
  vFade.addColorStop(0.46, 'rgba(0, 0, 0, 0.85)');
  vFade.addColorStop(0.5, 'rgba(0, 0, 0, 1)');
  vFade.addColorStop(0.54, 'rgba(0, 0, 0, 0.85)');
  vFade.addColorStop(0.72, 'rgba(0, 0, 0, 0.08)');
  vFade.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = vFade;
  ctx.fillRect(0, 0, 256, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGodRayTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(255, 232, 168, 0)');
  grad.addColorStop(0.22, 'rgba(255, 232, 168, 0.3)');
  grad.addColorStop(0.55, 'rgba(255, 212, 120, 0.14)');
  grad.addColorStop(1, 'rgba(255, 212, 120, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 128);

  ctx.globalCompositeOperation = 'destination-in';
  const sideGrad = ctx.createLinearGradient(0, 0, 64, 0);
  sideGrad.addColorStop(0, 'rgba(0,0,0,0)');
  sideGrad.addColorStop(0.5, 'rgba(0,0,0,1)');
  sideGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sideGrad;
  ctx.fillRect(0, 0, 64, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHolidayAudioEngine() {
  let ctx = null;
  let masterGain = null;
  let padTimer = null;
  let bellTimer = null;
  let chimeTimer = null;
  let activeNodes = [];
  let isPlaying = false;

  const chords = [
    [174.61, 220.0, 261.63, 329.63],
    [146.83, 220.0, 261.63, 329.63],
    [116.54, 174.61, 220.0, 293.66],
    [130.81, 196.0, 261.63, 293.66],
  ];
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
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function playBell(freq, vol = 0.045, decay = 2.4) {
    if (!isPlaying) return;
    const c = ensureContext();
    if (!c || !masterGain) return;
    const now = c.currentTime;
    const mults = [1, 2, 3];
    for (let idx = 0; idx < mults.length; idx++) {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * mults[idx], now);
      const amp = vol / (idx === 0 ? 1 : idx === 1 ? 3.2 : 7.5);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(amp, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + decay / (1 + idx * 0.45));
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + decay + 0.1);
    }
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

    for (let idx = 0; idx < freqs.length; idx++) {
      const f = freqs[idx];
      for (let d = -5; d <= 5; d += 10) {
        const osc = c.createOscillator();
        const g = c.createGain();
        osc.type = idx === 0 ? 'triangle' : 'sawtooth';
        osc.frequency.setValueAtTime(f, now);
        osc.detune.setValueAtTime(d, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(idx === 0 ? 0.022 : 0.011, now + 1.1);
        g.gain.linearRampToValueAtTime(0.0001, now + 4.45);
        osc.connect(g);
        g.connect(filter);
        osc.start(now);
        osc.stop(now + 4.6);
      }
    }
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
      for (let i = 0; i < oldNodes.length; i++) {
        try {
          oldNodes[i].disconnect();
        } catch (_) {}
      }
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
      playBell(f, 0.026, 1.6);
    },
  };
}

function initExperience() {
  const bootStart = performance.now();
  const stageW = Math.max(1, mount.clientWidth || window.innerWidth);
  const stageH = Math.max(1, mount.clientHeight || window.innerHeight);
  const isMobile =
    /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.maxTouchPoints > 0 && Math.min(window.innerWidth, window.innerHeight) < 768);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x030705);
  scene.fog = new THREE.FogExp2(0x030805, 0.042);
  scene.environment = createInstantStudioEnvMap();

  const camera = new THREE.PerspectiveCamera(38, stageW / stageH, 0.1, 140);
  // 0.0s: Extreme cinematic close-up pose (complete tree outside frame!)
  camera.position.set(Math.sin(0.16) * 3.15, 3.25, Math.cos(0.16) * 3.15);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isMobile,
    alpha: false,
    powerPreference: 'high-performance',
  });
  const maxDpr = isMobile ? 1.35 : 1.75;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  renderer.setSize(stageW, stageH, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  mount.appendChild(renderer.domElement);

  // Lean high-speed lighting rig (Hemi + Key + 2 PointLights)
  const hemiLight = new THREE.HemisphereLight(0xcbe0f5, 0x0e1d14, 1.15);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffdba0, 2.25);
  keyLight.position.set(-5.8, 11.2, 8.4);
  scene.add(keyLight);

  const warmCoreLight = new THREE.PointLight(0xffbd59, 36, 20);
  warmCoreLight.position.set(0.2, 3.6, 3.6);
  scene.add(warmCoreLight);

  // Preinitialize the complete 3D Christmas Tree before starting the 3-second reveal
  const tree = new THREE.Group();
  scene.add(tree);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.36, 6.6, 12),
    new THREE.MeshStandardMaterial({ color: 0x362013, roughness: 0.96, metalness: 0 })
  );
  trunk.position.y = 3.2;
  tree.add(trunk);

  const dummy = new THREE.Object3D();
  const targetVec = new THREE.Vector3();

  // Evergreen Pine Sprigs (InstancedMesh)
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

  const branchCount = isMobile ? 620 : 940;
  const branchMesh = new THREE.InstancedMesh(sprigGeo, boughMat, branchCount);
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
    const endY = y - (0.14 + (1 - t) * 0.26) + (seeded(i + 31) - 0.5) * 0.08;
    const length = Math.max(0.28, outerR - startR);

    dummy.position.set(Math.cos(angle) * startR, startY, Math.sin(angle) * startR);
    targetVec.set(Math.cos(angle) * outerR, endY, Math.sin(angle) * outerR);
    dummy.lookAt(targetVec);

    const width = (0.44 + seeded(i + 8) * 0.28) * (1 - t * 0.48);
    const thickness = (0.3 + seeded(i + 4) * 0.14) * (1 - t * 0.35);
    dummy.scale.set(width, thickness, length * 1.06);
    dummy.updateMatrix();
    branchMesh.setMatrixAt(i, dummy.matrix);
    branchMesh.setColorAt(
      i,
      greenShades[isOuter ? 1 + Math.floor(seeded(i + 44) * 4) : Math.floor(seeded(i + 44) * 2)]
    );

    if (isOuter && outerBoughPositions.length < 420) {
      outerBoughPositions.push({
        x: Math.cos(angle) * (outerR * 0.84),
        y: (startY + endY) * 0.5 + 0.03,
        z: Math.sin(angle) * (outerR * 0.84),
        t,
        angle,
      });
    }
  }
  tree.add(branchMesh);

  // Fine Outer Pine Needle Tufts (InstancedMesh)
  const tuftGeo = createNeedleTuftGeometry();
  const needleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.02,
    envMapIntensity: 0.28,
  });
  const needleCount = isMobile ? 960 : 1550;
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
    const sprayW = 0.68 + seeded(i + 552) * 0.72;
    dummy.scale.set(sprayW, sprayW * 0.75, sprayLen);
    dummy.updateMatrix();
    needles.setMatrixAt(i, dummy.matrix);
    needles.setColorAt(i, needleColors[Math.floor(seeded(i + 570) * needleColors.length)]);
  }
  tree.add(needles);

  // Snow Resting on Branches (InstancedMesh)
  const snowPatchGeo = new THREE.IcosahedronGeometry(0.14, 1);
  const snowPatchMat = new THREE.MeshStandardMaterial({
    color: 0xeef5f2,
    roughness: 0.9,
    metalness: 0.01,
    envMapIntensity: 0.35,
  });
  const snowPatchCount = Math.min(outerBoughPositions.length, isMobile ? 220 : 360);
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
  tree.add(branchSnow);

  // Flowing Champagne-Gold Ribbons
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: 0xdfb96d,
    metalness: 0.78,
    roughness: 0.22,
    emissive: 0x422706,
    emissiveIntensity: 0.25,
    envMapIntensity: 1.25,
    side: THREE.DoubleSide,
  });
  for (let strand = 0; strand < 2; strand++) {
    const pts = [];
    const segs = isMobile ? 160 : 240;
    for (let j = 0; j <= segs; j++) {
      const s = j / segs;
      const y = 0.72 + s * 5.95 + Math.sin(s * Math.PI * 22) * 0.08;
      const t = Math.max(0, Math.min(1, (y - 0.45) / 6.45));
      const r = treeRadiusAt(t) * 1.01 + strand * 0.035 + Math.cos(s * Math.PI * 22) * 0.025;
      const a = s * Math.PI * 10.5 + strand * Math.PI;
      pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    tree.add(new THREE.Mesh(createRibbonGeometry(curve, isMobile ? 180 : 320, 0.095), ribbonMat));
  }

  // Red, Gold, Champagne & Glass Ornaments (InstancedMesh) + Hero Macro Cluster at (angle~0.16, y~3.25)
  const ornamentMats = [
    new THREE.MeshStandardMaterial({ color: 0xa8101c, metalness: 0.62, roughness: 0.12, envMapIntensity: 1.55 }),
    new THREE.MeshStandardMaterial({ color: 0xdead52, metalness: 0.92, roughness: 0.11, envMapIntensity: 1.55 }),
    new THREE.MeshStandardMaterial({ color: 0xebeff4, metalness: 0.94, roughness: 0.08, envMapIntensity: 1.6 }),
    new THREE.MeshStandardMaterial({
      color: 0xfff8ea,
      metalness: 0.22,
      roughness: 0.04,
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
      envMapIntensity: 2.0,
    }),
  ];

  const ballGeo = new THREE.SphereGeometry(0.12, 16, 12);
  const finialPts = [];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12;
    const rad = Math.sin(u * Math.PI) * (0.09 + 0.035 * Math.sin(u * Math.PI * 0.85));
    finialPts.push(new THREE.Vector2(Math.max(0.001, rad), (u - 0.5) * 0.28));
  }
  const finialGeo = new THREE.LatheGeometry(finialPts, 14);
  const capGeo = new THREE.CylinderGeometry(0.025, 0.032, 0.038, 8);
  const capMat = new THREE.MeshStandardMaterial({ color: 0xebd08c, metalness: 0.88, roughness: 0.2, envMapIntensity: 1.2 });

  const ornamentCount = isMobile ? 76 : 108;
  const buckets = [[], [], [], []];
  const finialBuckets = [[], [], []];
  const capList = [];
  const ornamentInstancedMeshes = [];

  for (let i = 0; i < ornamentCount; i++) {
    const tNorm = i / ornamentCount;
    const y = 0.65 + tNorm * 5.8 + (seeded(i + 701) - 0.5) * 0.16;
    const t = Math.max(0, Math.min(1, (y - 0.45) / 6.45));
    const a = i * 2.39996 + seeded(i + 705) * 0.36;
    const r = treeRadiusAt(t) * (0.98 + seeded(i + 711) * 0.08);
    const pos = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    const sc = (0.76 + seeded(i + 721) * 0.54) * (1 - t * 0.22);
    const matIdx = i % 4;
    const isFinial = matIdx !== 3 && seeded(i + 733) > 0.72;

    if (isFinial) finialBuckets[matIdx].push({ pos, sc });
    else buckets[matIdx].push({ pos, sc });

    const topOffset = isFinial ? 0.145 * sc : 0.115 * sc;
    capList.push({ x: pos.x, y: pos.y + topOffset, z: pos.z, sc });
  }

  // Hero macro ornaments clustered around the 0.0s-1.0s close-up frame (angle ~ 0.16, y ~ 3.25)
  const heroSpecs = [
    { y: 3.32, a: 0.14, mat: 3, finial: false, sc: 1.05 }, // Glistening glass ball
    { y: 3.08, a: 0.24, mat: 0, finial: false, sc: 0.96 }, // Ruby red ornament
    { y: 3.48, a: 0.27, mat: 1, finial: true, sc: 1.02 },  // Gold finial
    { y: 3.16, a: 0.03, mat: 2, finial: false, sc: 0.92 }, // Champagne silver ball
  ];
  for (let i = 0; i < heroSpecs.length; i++) {
    const h = heroSpecs[i];
    const t = Math.max(0, Math.min(1, (h.y - 0.45) / 6.45));
    const r = treeRadiusAt(t) * 1.02;
    const pos = new THREE.Vector3(Math.sin(h.a) * r, h.y, Math.cos(h.a) * r);
    if (h.finial) finialBuckets[h.mat].push({ pos, sc: h.sc });
    else buckets[h.mat].push({ pos, sc: h.sc });
    capList.push({ x: pos.x, y: pos.y + (h.finial ? 0.145 : 0.115) * h.sc, z: pos.z, sc: h.sc });
  }

  function addOrnamentBatch(geo, mat, items) {
    if (!items.length) return;
    const inst = new THREE.InstancedMesh(geo, mat, items.length);
    for (let i = 0; i < items.length; i++) {
      dummy.position.copy(items[i].pos);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(items[i].sc);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    tree.add(inst);
    ornamentInstancedMeshes.push(inst);
  }

  for (let m = 0; m < 4; m++) addOrnamentBatch(ballGeo, ornamentMats[m], buckets[m]);
  for (let m = 0; m < 3; m++) addOrnamentBatch(finialGeo, ornamentMats[m], finialBuckets[m]);

  const caps = new THREE.InstancedMesh(capGeo, capMat, capList.length);
  for (let i = 0; i < capList.length; i++) {
    dummy.position.set(capList[i].x, capList[i].y, capList[i].z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(capList[i].sc);
    dummy.updateMatrix();
    caps.setMatrixAt(i, dummy.matrix);
  }
  tree.add(caps);

  // Mini Decorative Stars & Snowflakes
  const decoCount = isMobile ? 48 : 72;
  const miniStars = new THREE.InstancedMesh(
    createMiniStarGeometry(),
    new THREE.MeshStandardMaterial({
      color: 0xf4cf7c,
      metalness: 0.85,
      roughness: 0.18,
      emissive: 0x70490b,
      emissiveIntensity: 0.4,
      envMapIntensity: 1.3,
    }),
    decoCount
  );
  const miniFlakes = new THREE.InstancedMesh(
    createSnowflakeOrnamentGeometry(),
    new THREE.MeshStandardMaterial({
      color: 0xf2f7fa,
      metalness: 0.5,
      roughness: 0.18,
      emissive: 0x3b4852,
      emissiveIntensity: 0.3,
      envMapIntensity: 1.3,
    }),
    decoCount
  );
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

  // Thousands of Golden Fairy Lights (Softly glowing in macro close-up, surging to full illumination during 1s-3s!)
  const bulbCount = isMobile ? 1100 : 1700;
  const bulbGeo = new THREE.BufferGeometry();
  const bulbPos = new Float32Array(bulbCount * 3);
  const bulbPhase = new Float32Array(bulbCount);
  const bulbSize = new Float32Array(bulbCount);
  const bulbProgress = new Float32Array(bulbCount);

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
    bulbPhase[i] = seeded(i + 811);
    bulbSize[i] = (isMobile ? 0.85 : 0.78) + seeded(i + 817) * 0.72;
    // Distance from macro focus point (y=3.25) so macro lights glow right at 0.0s while full tree surges 1s-2.6s
    bulbProgress[i] = Math.min(1, Math.abs(y - 3.25) / 3.8);
  }

  bulbGeo.setAttribute('position', new THREE.BufferAttribute(bulbPos, 3));
  bulbGeo.setAttribute('aPhase', new THREE.BufferAttribute(bulbPhase, 1));
  bulbGeo.setAttribute('aSize', new THREE.BufferAttribute(bulbSize, 1));
  bulbGeo.setAttribute('aProgress', new THREE.BufferAttribute(bulbProgress, 1));

  const bulbShaderMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uReveal: { value: 0.18 },
      uPixelRatio: { value: renderer.getPixelRatio() },
      uViewportScale: { value: stageH / 1920 },
    },
    vertexShader: `
      attribute float aPhase;
      attribute float aSize;
      attribute float aProgress;
      uniform float uTime;
      uniform float uReveal;
      uniform float uPixelRatio;
      uniform float uViewportScale;
      varying float vIntensity;
      varying float vTwinkle;
      void main() {
        float lit = smoothstep(aProgress - 0.18, aProgress + 0.06, uReveal);
        float speed = 1.8 + mod(aPhase * 9.0, 2.6);
        float twinkle = 0.62 + 0.38 * sin(uTime * speed + aPhase * 6.28318);
        vIntensity = (0.35 + 0.65 * lit) * twinkle;
        vTwinkle = twinkle;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float distScale = (260.0 * uViewportScale) / max(1.0, -mvPosition.z);
        gl_PointSize = clamp(aSize * uPixelRatio * distScale * (0.65 + 0.35 * lit), 2.0, 56.0);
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
        float core = exp(-d * d * 46.0);
        float halo = exp(-d * d * 10.0) * 0.62;
        float alpha = clamp((core + halo) * vIntensity, 0.0, 1.0);
        vec3 warmCore = vec3(1.0, 0.98, 0.88);
        vec3 goldHalo = vec3(1.0, 0.74, 0.27);
        vec3 col = mix(goldHalo, warmCore, clamp(core * 1.25, 0.0, 1.0));
        gl_FragColor = vec4(col * (1.2 + 0.42 * vTwinkle), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  tree.add(new THREE.Points(bulbGeo, bulbShaderMat));

  // Glowing Golden Star Topper + Starburst Halo + Lens Flare
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? 0.54 : 0.21;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) starShape.moveTo(x, y);
    else starShape.lineTo(x, y);
  }
  starShape.closePath();
  const starGeo = new THREE.ExtrudeGeometry(starShape, {
    depth: 0.1,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.05,
    bevelThickness: 0.045,
  });
  starGeo.center();

  const starMat = new THREE.MeshStandardMaterial({
    color: 0xffd15c,
    metalness: 0.35,
    roughness: 0.22,
    emissive: 0xffaa22,
    emissiveIntensity: 0.8,
    envMapIntensity: 0.45,
  });
  const starMesh = new THREE.Mesh(starGeo, starMat);
  starMesh.position.set(0, 7.16, 0);
  tree.add(starMesh);

  const starLight = new THREE.PointLight(0xffd77e, 10, 11);
  starLight.position.set(0, 7.2, 0.35);
  tree.add(starLight);

  const haloSpriteMat = new THREE.SpriteMaterial({
    map: createStarburstTexture(),
    color: 0xffe4a0,
    transparent: true,
    opacity: 0.4,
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
    opacity: 0.15,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const flareSprite = new THREE.Sprite(flareSpriteMat);
  flareSprite.position.copy(starMesh.position);
  flareSprite.scale.set(5.4, 1.35, 1);
  tree.add(flareSprite);

  // Golden God-Rays
  const godRayTex = createGodRayTexture();
  const godRayMats = [];
  const rayGeo = new THREE.PlaneGeometry(2.6, 6.2);
  for (let i = 0; i < 6; i++) {
    const mat = new THREE.MeshBasicMaterial({
      map: godRayTex,
      color: 0xffd480,
      transparent: true,
      opacity: 0.1,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const ray = new THREE.Mesh(rayGeo, mat);
    const a = (i / 6) * Math.PI * 2 + 0.35;
    ray.position.set(Math.cos(a) * 1.15, 4.1, Math.sin(a) * 1.15);
    ray.rotation.set(0.24, -a + Math.PI / 2, 0.28);
    tree.add(ray);
    godRayMats.push(mat);
  }

  // Snow-Covered Ground + Drifts + Soft Grounded Shadow
  const snowTex = createSoftCircleTexture(
    'rgba(255, 255, 255, 1)',
    'rgba(235, 245, 242, 0.74)',
    'rgba(235, 245, 242, 0)'
  );
  const snowGroundTex = createSoftCircleTexture(
    'rgba(235, 242, 238, 1)',
    'rgba(210, 222, 216, 0.85)',
    'rgba(210, 222, 216, 0)'
  );
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(5.1, 48),
    new THREE.MeshStandardMaterial({
      map: snowGroundTex,
      color: 0xe4ece7,
      roughness: 0.94,
      metalness: 0.01,
      envMapIntensity: 0.22,
      transparent: true,
      depthWrite: false,
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  tree.add(ground);

  const treeShadow = new THREE.Mesh(
    new THREE.CircleGeometry(2.85, 32),
    new THREE.MeshBasicMaterial({
      map: createSoftCircleTexture('rgba(5,10,7,0.48)', 'rgba(5,10,7,0.22)', 'rgba(5,10,7,0)'),
      transparent: true,
      depthWrite: false,
    })
  );
  treeShadow.rotation.x = -Math.PI / 2;
  treeShadow.position.y = -0.005;
  tree.add(treeShadow);

  const moundMat = new THREE.MeshStandardMaterial({ color: 0xd8e2dc, roughness: 0.95, metalness: 0 });
  const moundGeo = new THREE.SphereGeometry(1, 14, 10);
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(moundGeo, moundMat);
    const a = (i / 16) * Math.PI * 2 + seeded(i + 905) * 0.25;
    const r = 0.85 + seeded(i + 911) * 1.55;
    const s = 0.45 + seeded(i + 901) * 0.62;
    m.position.set(Math.cos(a) * r, -0.04, Math.sin(a) * r);
    m.scale.set(s * 1.32, s * 0.2, s * 1.32);
    tree.add(m);
  }

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(70, 36),
    new THREE.MeshStandardMaterial({ color: 0x060d09, roughness: 1, metalness: 0 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.09;
  scene.add(floor);

  // Snowfall + Shallow DOF Bokeh + Magic Particles + Background Bokeh + Sky Stars
  const snowCount = isMobile ? 600 : 950;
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
  const snow = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({
      map: snowTex,
      color: 0xf4f8f5,
      size: isMobile ? 0.11 : 0.13,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  scene.add(snow);

  const bokehSnowTex = createBokehTexture(
    'rgba(255,255,255,0.52)',
    'rgba(230,242,248,0.34)',
    'rgba(215,232,240,0.12)'
  );
  const bokehCount = isMobile ? 24 : 36;
  const bokehGeo = new THREE.BufferGeometry();
  const bokehArr = new Float32Array(bokehCount * 3);
  const bokehSpeeds = new Float32Array(bokehCount);
  const bokehDrift = new Float32Array(bokehCount);
  for (let i = 0; i < bokehCount; i++) {
    bokehArr[i * 3] = (Math.random() - 0.5) * 18;
    bokehArr[i * 3 + 1] = Math.random() * 12;
    bokehArr[i * 3 + 2] = 2.4 + Math.random() * 13;
    bokehSpeeds[i] = 0.65 + Math.random() * 0.7;
    bokehDrift[i] = Math.random() * Math.PI * 2;
  }
  bokehGeo.setAttribute('position', new THREE.BufferAttribute(bokehArr, 3));
  const bokehSnow = new THREE.Points(
    bokehGeo,
    new THREE.PointsMaterial({
      map: bokehSnowTex,
      color: 0xeef5f2,
      size: 0.58,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  scene.add(bokehSnow);

  // Macro shallow-DOF golden bokeh orbs floating near the 0.0-1.0s close-up zone
  const warmBokehTex = createBokehTexture(
    'rgba(255,236,184,0.48)',
    'rgba(245,198,108,0.32)',
    'rgba(218,162,72,0.1)'
  );
  const closeBokehGeo = new THREE.BufferGeometry();
  const closeBokehArr = new Float32Array(26 * 3);
  for (let i = 0; i < 26; i++) {
    const a = 0.05 + (Math.random() - 0.5) * 0.85;
    const r = 1.9 + Math.random() * 0.75;
    closeBokehArr[i * 3] = Math.sin(a) * r;
    closeBokehArr[i * 3 + 1] = 2.3 + Math.random() * 2.1;
    closeBokehArr[i * 3 + 2] = Math.cos(a) * r;
  }
  closeBokehGeo.setAttribute('position', new THREE.BufferAttribute(closeBokehArr, 3));
  const closeBokehMat = new THREE.PointsMaterial({
    map: warmBokehTex,
    color: 0xffd77e,
    size: 0.42,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  scene.add(new THREE.Points(closeBokehGeo, closeBokehMat));

  const magicCount = isMobile ? 130 : 200;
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
  const magicParticles = new THREE.Points(
    magicGeo,
    new THREE.PointsMaterial({
      map: snowTex,
      color: 0xffd77a,
      size: 0.12,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  scene.add(magicParticles);

  const bgBokehCount = isMobile ? 20 : 32;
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
  scene.add(
    new THREE.Points(
      bgBokehGeo,
      new THREE.PointsMaterial({
        map: warmBokehTex,
        color: 0xffd580,
        size: 1.35,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    )
  );

  const skyStarCount = isMobile ? 80 : 120;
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
  scene.add(
    new THREE.Points(
      skyStarGeo,
      new THREE.PointsMaterial({
        map: snowTex,
        color: 0xffe4a8,
        size: 0.09,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    )
  );

  // Sparkle Burst System (Used for the 2.4s WOW burst AND ornament click interactions)
  const sparkleGroup = new THREE.Group();
  scene.add(sparkleGroup);
  const sparkleGeo = new THREE.SphereGeometry(0.032, 6, 6);
  const sparkleMatGold = new THREE.MeshBasicMaterial({ color: 0xffe5a4, transparent: true });
  const sparkleMatWhite = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true });

  function burstSparkles(pos, count = 24, spread = 2.5, lifeScale = 1.25) {
    for (let i = 0; i < count; i++) {
      const mat = (i % 2 ? sparkleMatGold : sparkleMatWhite).clone();
      const dot = new THREE.Mesh(sparkleGeo, mat);
      dot.position.copy(pos);
      dot.userData.vx = (Math.random() - 0.5) * spread;
      dot.userData.vy = (Math.random() - 0.15) * spread;
      dot.userData.vz = (Math.random() - 0.5) * spread;
      dot.userData.life = 1;
      dot.userData.decay = lifeScale;
      sparkleGroup.add(dot);
    }
  }

  function triggerWowSparkleBurst() {
    burstSparkles(new THREE.Vector3(0, 7.16, 0), isMobile ? 48 : 80, 4.6, 0.72);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      burstSparkles(new THREE.Vector3(Math.cos(a) * 1.3, 3.6 + i * 0.65, Math.sin(a) * 1.3), 14, 3.2, 0.8);
    }
  }

  // Audio Engine (Optional, user-triggered)
  const audio = createHolidayAudioEngine();
  if (musicBtn) {
    musicBtn.addEventListener('click', () => {
      const playing = audio.toggle();
      musicBtn.classList.toggle('is-playing', playing);
      musicBtn.setAttribute('aria-pressed', String(playing));
    });
  }

  // Pointer drag + ornament click interaction
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerDownX = 0;
  let pointerDownY = 0;
  let isDragging = false;
  let userOrbitOffset = 0;

  renderer.domElement.addEventListener('pointerdown', (e) => {
    pointerDownX = e.clientX;
    pointerDownY = e.clientY;
    isDragging = true;
  });

  window.addEventListener('pointermove', (e) => {
    if (!isDragging) return;
    const dx = e.clientX - pointerDownX;
    userOrbitOffset += dx * 0.004;
    pointerDownX = e.clientX;
  });

  window.addEventListener('pointerup', (e) => {
    const moved = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
    isDragging = false;
    if (moved > 8) return;

    const rect = renderer.domElement.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) return;
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(ornamentInstancedMeshes, false);
    if (hits.length) {
      burstSparkles(hits[0].point, 24, 2.5, 1.25);
      audio.playSparkleChime();
    }
  });

  // 3-Stage Luxury Typography Controller (Appears after reveal begins)
  let activeSceneIdx = -1;
  function setActiveSceneCard(idx) {
    if (idx === activeSceneIdx) return;
    const prev = activeSceneIdx;
    activeSceneIdx = idx;
    for (let i = 0; i < cards.length; i++) {
      const c = cards[i];
      if (!c) continue;
      if (i === idx) {
        c.classList.remove('is-leaving');
        c.classList.add('is-active');
      } else if (i === prev) {
        c.classList.remove('is-active');
        c.classList.add('is-leaving');
      } else {
        c.classList.remove('is-active', 'is-leaving');
      }
    }
    if (idx >= 0) audio.playSparkleChime();
  }

  const camLookAt = new THREE.Vector3(0, 3.25, 0);
  let startMs = performance.now();
  let pausedAtMs = null;
  let elapsed = 0;
  let wowTriggered = false;
  let isPaused = false;
  let animId = null;
  const clock = new THREE.Clock();

  function updateScene(dt) {
    elapsed += dt;
    const t = (performance.now() - startMs) / 1000;

    // Typography introduced AFTER camera starts revealing the tree (t >= 1.05s)
    // 1.05s-3.25s: "IT'S THE MOST WONDERFUL TIME OF THE YEAR"
    // 3.4s-6.1s:   "Let the Magic Begin"
    // 6.35s+:      "MERRY CHRISTMAS" + "May your world sparkle with love, joy & magic."
    if (t >= 1.05 && t < 3.25) setActiveSceneCard(0);
    else if (t >= 3.25 && t < 3.45) setActiveSceneCard(-1);
    else if (t >= 3.45 && t < 6.1) setActiveSceneCard(1);
    else if (t >= 6.1 && t < 6.35) setActiveSceneCard(-1);
    else if (t >= 6.35) setActiveSceneCard(2);

    // 3-SECOND CINEMATIC REVEAL:
    // 0.0-1.0s: Mystery (extreme close-up on glass/red/gold ornaments, needles & golden bokeh)
    // 1.0-2.0s: Reveal Begins (smooth camera pullback, lights & ornaments awaken)
    // 2.0-3.0s: The Wow Moment (complete tree visible, star shines, golden sparkle burst)
    // 3.0s+:    Continuous gentle orbit, falling snow, twinkling lights & floating particles
    let dist;
    let camY;
    let targetY;
    let orbitAngle;

    if (t < 0.95) {
      const k = easeInOutCubic(t / 0.95);
      dist = THREE.MathUtils.lerp(3.15, 3.55, k);
      camY = THREE.MathUtils.lerp(3.22, 3.28, k);
      targetY = 3.25;
      orbitAngle = 0.16 + t * 0.09 + userOrbitOffset;
    } else if (t < 2.05) {
      const k = easeInOutCubic((t - 0.95) / 1.1);
      dist = THREE.MathUtils.lerp(3.55, 11.4, k);
      camY = THREE.MathUtils.lerp(3.28, 3.65, k);
      targetY = THREE.MathUtils.lerp(3.25, 3.0, k);
      orbitAngle = 0.2455 + (t - 0.95) * 0.26 + userOrbitOffset;
    } else if (t < 3.05) {
      const k = easeOutCubic((t - 2.05) / 1.0);
      dist = THREE.MathUtils.lerp(11.4, 17.6, k);
      camY = THREE.MathUtils.lerp(3.65, 3.85, k);
      targetY = THREE.MathUtils.lerp(3.0, 2.75, k);
      orbitAngle = 0.5315 + (t - 2.05) * 0.28 + userOrbitOffset;
    } else {
      const post = t - 3.05;
      dist = 17.6 + Math.sin(post * 0.25) * 0.45;
      camY = 3.85 + Math.sin(post * 0.2) * 0.28;
      targetY = 2.75;
      orbitAngle = 0.8115 + post * 0.15 + userOrbitOffset;
    }

    camera.position.set(Math.sin(orbitAngle) * dist, camY, Math.cos(orbitAngle) * dist);
    camLookAt.set(0, targetY, 0);
    camera.lookAt(camLookAt);

    // Lights, Star & Sparkle Burst synchronized to the 3.0s reveal
    const lightsReveal = smoothstep(0.55, 2.55, t);
    const starShine = smoothstep(1.9, 2.95, t);

    if (!wowTriggered && t >= 2.35) {
      wowTriggered = true;
      triggerWowSparkleBurst();
    }

    renderer.toneMappingExposure = 1.02 + lightsReveal * 0.18;
    bulbShaderMat.uniforms.uTime.value = elapsed;
    bulbShaderMat.uniforms.uReveal.value = 0.18 + lightsReveal * 0.82;
    closeBokehMat.opacity = 0.55 * (1 - smoothstep(0.9, 2.2, t));

    warmCoreLight.intensity = 28 + lightsReveal * (12 + Math.sin(elapsed * 2.2) * 3);
    starMesh.rotation.y = Math.sin(elapsed * 0.5) * 0.22;
    starMat.emissiveIntensity = 0.8 + starShine * (1.5 + Math.sin(elapsed * 2.3) * 0.18);
    starLight.intensity = 10 + starShine * (16 + Math.sin(elapsed * 2.1) * 3.5);
    haloSpriteMat.opacity = 0.38 + starShine * 0.52;
    haloSprite.scale.setScalar((2.1 + starShine * 0.72) * (1 + Math.sin(elapsed * 2.1) * 0.07));
    flareSpriteMat.opacity = 0.15 + starShine * (0.28 + 0.12 * Math.sin(elapsed * 2.2));

    for (let i = 0; i < godRayMats.length; i++) {
      godRayMats[i].opacity = (0.04 + lightsReveal * 0.08) + 0.03 * Math.sin(elapsed * 1.1 + i * 1.4);
    }

    // Continuous snowfall
    for (let i = 0; i < snowCount; i++) {
      const k = i * 3;
      snowArr[k + 1] -= snowSpeeds[i] * dt;
      snowArr[k] += Math.sin(elapsed * 0.65 + snowDrift[i]) * 0.15 * dt;
      if (snowArr[k + 1] < -0.3) {
        snowArr[k + 1] = 13.2;
        snowArr[k] = (Math.random() - 0.5) * 20;
      }
    }
    snow.geometry.attributes.position.needsUpdate = true;

    for (let i = 0; i < bokehCount; i++) {
      const k = i * 3;
      bokehArr[k + 1] -= bokehSpeeds[i] * dt;
      bokehArr[k] += Math.sin(elapsed * 0.5 + bokehDrift[i]) * 0.22 * dt;
      if (bokehArr[k + 1] < -0.5) {
        bokehArr[k + 1] = 11.5;
        bokehArr[k] = (Math.random() - 0.5) * 18;
      }
    }
    bokehSnow.geometry.attributes.position.needsUpdate = true;

    // Floating golden particles
    for (let i = 0; i < magicCount; i++) {
      const k = i * 3;
      magicArr[k + 1] += magicSpeeds[i] * dt;
      magicAngles[i] += dt * 0.18;
      if (magicArr[k + 1] > 7.8) magicArr[k + 1] = 0.4;
      const normY = Math.max(0, Math.min(1, magicArr[k + 1] / 7.2));
      const r = treeRadiusAt(normY) * 1.12 + (magicRadii[i] % 0.65);
      magicArr[k] = Math.cos(magicAngles[i]) * r;
      magicArr[k + 2] = Math.sin(magicAngles[i]) * r;
    }
    magicParticles.geometry.attributes.position.needsUpdate = true;

    // Sparkle bursts (WOW burst + ornament click bursts)
    for (let i = sparkleGroup.children.length - 1; i >= 0; i--) {
      const p = sparkleGroup.children[i];
      p.userData.life -= dt * p.userData.decay;
      p.position.x += p.userData.vx * dt;
      p.position.y += p.userData.vy * dt;
      p.position.z += p.userData.vz * dt;
      p.userData.vy -= 1.25 * dt;
      p.material.opacity = Math.max(0, p.userData.life);
      if (p.userData.life <= 0) {
        sparkleGroup.remove(p);
        p.material.dispose();
      }
    }
  }

  function animate() {
    if (isPaused) return;
    animId = requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    updateScene(dt);
    renderer.render(scene, camera);
  }

  // Preinitialize & render Frame 0 at the 0.0s Mystery close-up BEFORE starting the 3.0s reveal timer
  camera.lookAt(camLookAt);
  renderer.render(scene, camera);
  window.__firstFrameMs = Math.round(performance.now() - bootStart);
  window.__christmasDreamReady = true;

  startMs = performance.now();
  clock.getDelta();
  requestAnimationFrame(() => {
    veil?.classList.add('clear');
  });
  animate();

  function handleResize() {
    const w = Math.max(1, mount.clientWidth || window.innerWidth);
    const h = Math.max(1, mount.clientHeight || window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    bulbShaderMat.uniforms.uPixelRatio.value = renderer.getPixelRatio();
    bulbShaderMat.uniforms.uViewportScale.value = h / 1920;
  }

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
  console.error('Failed to initialize 3-second Christmas Reel:', err);
}
