import * as THREE from 'https://esm.sh/three@0.160.0';
import { OrbitControls } from 'https://esm.sh/three@0.160.0/examples/jsm/controls/OrbitControls.js';

const PALETTE = [
  { hex: '#6366f1', shirt: 0x4f46e5, hair: 0x1e1b4b, skin: 0xf1c27d },
  { hex: '#10b981', shirt: 0x059669, hair: 0x0f172a, skin: 0xffdbac },
  { hex: '#f43f5e', shirt: 0xe11d48, hair: 0x4c1d95, skin: 0xfde2c8 },
  { hex: '#f59e0b', shirt: 0xd97706, hair: 0x451a03, skin: 0xe0ac69 },
  { hex: '#0ea5e9', shirt: 0x0284c7, hair: 0x1f2937, skin: 0xf1c27d },
  { hex: '#a855f7', shirt: 0x7e22ce, hair: 0x1e293b, skin: 0xffdbac },
  { hex: '#14b8a6', shirt: 0x0f766e, hair: 0x111827, skin: 0xe0ac69 }
];

function hashIdx(str) {
  let h = 0;
  for (const ch of String(str || '')) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return Math.abs(h);
}

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function createWoodTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#b9783e'; ctx.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 10; row++) {
    const y = row * 51.2, off = (row % 2) * 128;
    for (let col = -1; col < 3; col++) {
      const x = col * 256 + off, sh = ((row * 11 + col * 17) % 24) - 12;
      ctx.fillStyle = `rgb(${196 + sh},${130 + Math.round(sh * 0.8)},${70 + Math.round(sh * 0.5)})`;
      ctx.fillRect(x + 1.5, y + 1.5, 253, 48.2);
      ctx.strokeStyle = 'rgba(92,48,16,0.16)';
      ctx.lineWidth = 1;
      for (let g = 0; g < 3; g++) {
        ctx.beginPath(); ctx.moveTo(x + 3, y + 12 + g * 13); ctx.lineTo(x + 250, y + 12 + g * 13); ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createChessBoardTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  for (let r = 0; r < 8; r++) {
    for (let col = 0; col < 8; col++) {
      ctx.fillStyle = (r + col) % 2 === 0 ? '#f1f5f9' : '#1e293b';
      ctx.fillRect(col * 32, r * 32, 32, 32);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const O3D_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const O3D_SVG = {
  check: '<polyline points="20 6 9 17 4 12"/>',
  move: '<polyline points="5 9 2 12 5 15"/><polyline points="9 5 12 2 15 5"/><polyline points="15 19 12 22 9 19"/><polyline points="19 9 22 12 19 15"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="12" y1="2" x2="12" y2="22"/>',
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  msg: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'
};

function o3dIcon(name, size = 14) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;flex:none;vertical-align:middle">${O3D_SVG[name] || ''}</svg>`;
}

export function createOffice3D(container, labelsLayer, callbacks = {}) {
  const prefersReducedMotion = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x110c24); // Nền tím đêm sang trọng

  const camera = new THREE.PerspectiveCamera(36, Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight), 0.1, 180);
  camera.position.set(-16.5, 16.5, 19.5);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(Math.max(1, container.clientWidth), Math.max(1, container.clientHeight));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI / 2 - 0.05;
  controls.minDistance = 4;
  controls.maxDistance = 48;
  controls.target.set(0, 0.8, 0.5);

  scene.add(new THREE.AmbientLight(0xb8c4ff, 0.42));
  scene.add(new THREE.HemisphereLight(0xdbeafe, 0x2b1d4d, 0.45));
  const dirLight = new THREE.DirectionalLight(0xffe6bd, 1.12);
  dirLight.position.set(-14, 20, 12);
  // Warm cozy interior fill lights
  const warmFill1 = new THREE.PointLight(0xffcf87, 1.25, 22); warmFill1.position.set(-3, 4.5, -2); scene.add(warmFill1);
  const warmFill2 = new THREE.PointLight(0xa78bfa, 0.85, 20); warmFill2.position.set(5, 4.2, 2); scene.add(warmFill2);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.left = -26; dirLight.shadow.camera.right = 26;
  dirLight.shadow.camera.top = 26; dirLight.shadow.camera.bottom = -26;
  scene.add(dirLight);

  // ---- Dynamic Room Bounds (expands BOTH width X AND depth Z!) ----
  const roomDims = { minX: -9.5, maxX: 9.5, minZ: -7.5, maxZ: 7.5, tMinX: -9.5, tMaxX: 9.5, tMinZ: -7.5, tMaxZ: 7.5 };
  const wallFade = { back: [], front: [], left: [], right: [] };
  const makeWallMat = (side, color = 0xeef2ff) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, transparent: true, opacity: 1 });
    wallFade[side].push(m);
    return m;
  };

  const floorTex = createWoodTexture();
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.65 }));
  floorMesh.rotation.x = -Math.PI / 2; floorMesh.receiveShadow = true; scene.add(floorMesh);

  const slabMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 0.25, 1), new THREE.MeshStandardMaterial({ color: 0x241645, roughness: 0.9 }));
  slabMesh.position.y = -0.14; scene.add(slabMesh);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(1, 4.1, 0.26), makeWallMat('back', 0x2d3148));
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.26, 4.1, 1), makeWallMat('right', 0x272a40));
  // Cutaway diorama: keep only low floor trim on front & left edges so the view is 100% open and cinematic!
  const frontWall = new THREE.Mesh(new THREE.BoxGeometry(1, 0.28, 0.22), new THREE.MeshStandardMaterial({ color: 0x1e2136, roughness: 0.7 }));
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 1), new THREE.MeshStandardMaterial({ color: 0x1e2136, roughness: 0.7 }));
  [backWall, frontWall, leftWall, rightWall].forEach(w => { w.receiveShadow = true; scene.add(w); });

  // Glowing EXIT door on back-left wall
  const exitDoorG = new THREE.Group(); exitDoorG.position.set(-8.1, 0, -7.36); scene.add(exitDoorG);
  exitDoorG.add(new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.35, 0.1), new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.55 })).translateY(1.18));
  exitDoorG.add(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.2, 0.08), new THREE.MeshBasicMaterial({ color: 0x22c55e })).translateY(2.6));
  const exitGlow = new THREE.PointLight(0x22c55e, 0.65, 4.5); exitGlow.position.set(0, 2.6, 0.4); exitDoorG.add(exitGlow);

  // Black-framed panoramic glow windows along right wall
  const winGlowG = new THREE.Group(); scene.add(winGlowG);
  for (let wi = 0; wi < 4; wi++) {
    const wg = new THREE.Group(); wg.position.set(9.36, 2.25, -4.5 + wi * 2.9);
    wg.add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.3, 2.45), new THREE.MeshStandardMaterial({ color: 0x111827 })));
    wg.add(new THREE.Mesh(new THREE.PlaneGeometry(2.25, 2.1), new THREE.MeshBasicMaterial({ color: 0x3b82f6, transparent: true, opacity: 0.32 })).rotateY(-Math.PI / 2).translateZ(0.05));
    winGlowG.add(wg);
  }

  // Blinking Server Rack near right wall
  const srvG = new THREE.Group(); srvG.position.set(8.8, 0, 2.8); scene.add(srvG);
  srvG.add(new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.1, 0.75), new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4, metalness: 0.5 })).translateY(1.05));
  const srvLeds = [];
  for (let li = 0; li < 6; li++) {
    const lm = new THREE.MeshBasicMaterial({ color: li % 2 === 0 ? 0x22c55e : 0x38bdf8 });
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.42), lm);
    led.position.set(-0.39, 0.45 + li * 0.26, 0); srvG.add(led); srvLeds.push(lm);
  }

  // Cozy warm standing floor lamp next to lounge
  const lampG = new THREE.Group(); lampG.position.set(1.1, 0, 4.1); scene.add(lampG);
  lampG.add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.95, 8), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6 })).translateY(0.98));
  lampG.add(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.28, 12), new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfbbf24, emissiveIntensity: 1.2 })).translateY(1.98));
  const stLampLight = new THREE.PointLight(0xffd27d, 1.5, 9); stLampLight.position.set(0, 1.85, 0); lampG.add(stLampLight);

  // ---- DECOR: Potted Plants, Air Conditioner, Wall Clock, Bookshelf, Ceiling Lights ----
  function createPlant(x, z, sc = 1) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(sc);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.19, 0.42, 12), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6 }));
    pot.position.y = 0.21; pot.castShadow = true; g.add(pot);
    const l1 = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.7 });
    const l2 = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.7 });
    [[0, 0.76, 0, 0.3], [0.18, 0.92, 0.12, 0.22], [-0.16, 0.88, -0.1, 0.22], [0.04, 1.12, -0.04, 0.2]].forEach(([bx, by, bz, r], i) => {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), i % 2 ? l2 : l1);
      m.position.set(bx, by, bz); m.castShadow = true; g.add(m);
    });
    scene.add(g); return g;
  }
  const cornerPlants = [
    { g: createPlant(-8.6, -6.6, 1.2), corner: 'tl' },
    { g: createPlant(-8.6,  6.6, 1.1), corner: 'bl' },
    { g: createPlant( 8.6,  6.6, 1.15), corner: 'br' },
    { g: createPlant( 1.2, -6.6, 1.0), corner: 'fixed' }
  ];

  // Air Conditioner on back wall with animated flap + cool air particles
  const acGroup = new THREE.Group(); acGroup.position.set(0.3, 3.35, -7.26); scene.add(acGroup);
  const acBody = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.42, 0.32), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 }));
  acBody.castShadow = true; acGroup.add(acBody);
  const acFlap = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.08, 0.03), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
  acFlap.position.set(0, -0.14, 0.17); acGroup.add(acFlap);
  const acLed = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.02), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  acLed.position.set(0.45, 0.05, 0.17); acGroup.add(acLed);
  const acPosArr = new Float32Array(36 * 3);
  for (let i = 0; i < 36; i++) {
    acPosArr[i * 3] = 0.3 + (Math.random() - 0.5) * 1.3;
    acPosArr[i * 3 + 1] = 3.1 - Math.random() * 1.1;
    acPosArr[i * 3 + 2] = -7.0 + Math.random() * 2.4;
  }
  const acGeo = new THREE.BufferGeometry(); acGeo.setAttribute('position', new THREE.BufferAttribute(acPosArr, 3));
  const acAir = new THREE.Points(acGeo, new THREE.PointsMaterial({ color: 0xbae6fd, size: 0.08, transparent: true, opacity: 0.55 }));
  scene.add(acAir);

  // Wall Clock (live real time)
  const clockG = new THREE.Group(); clockG.position.set(-6.5, 2.9, -7.36); scene.add(clockG);
  clockG.add(new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.06, 24), new THREE.MeshStandardMaterial({ color: 0x1e293b })).rotateX(Math.PI / 2));
  const cFace = new THREE.Mesh(new THREE.CircleGeometry(0.34, 24), new THREE.MeshStandardMaterial({ color: 0xffffff })); cFace.position.z = 0.035; clockG.add(cFace);
  const hHand = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.01), new THREE.MeshBasicMaterial({ color: 0x0f172a })); hHand.geometry.translate(0, 0.07, 0); hHand.position.z = 0.045; clockG.add(hHand);
  const mHand = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.24, 0.01), new THREE.MeshBasicMaterial({ color: 0x334155 })); mHand.geometry.translate(0, 0.1, 0); mHand.position.z = 0.05; clockG.add(mHand);
  const sHand = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.27, 0.01), new THREE.MeshBasicMaterial({ color: 0xef4444 })); sHand.geometry.translate(0, 0.11, 0); sHand.position.z = 0.055; clockG.add(sHand);

  // Bookshelf along right wall
  const shelfG = new THREE.Group(); shelfG.position.set(8.9, 0, 5.4); scene.add(shelfG);
  shelfG.add(new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.7, 1.8), new THREE.MeshStandardMaterial({ color: 0x64748b })).translateY(0.85));
  const bkCols = [0xef4444, 0x3b82f6, 0x10b981, 0xf59e0b, 0x8b5cf6, 0xec4899];
  for (let r = 0; r < 3; r++) for (let b = 0; b < 6; b++) {
    const bk = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.16), new THREE.MeshStandardMaterial({ color: bkCols[(r + b) % bkCols.length] }));
    bk.position.set(-0.18, 0.36 + r * 0.48, -0.62 + b * 0.25); shelfG.add(bk);
  }

  // ---- OFFICE PETS (3D Cat & 3D Dog roaming playfully!) ----
  const pets = [];
  function createPet(kind, startX, startZ) {
    const g = new THREE.Group(); g.position.set(startX, 0, startZ);
    const isCat = kind === 'cat';
    const fur = new THREE.MeshStandardMaterial({ color: isCat ? 0xf59e0b : 0xd6b588, roughness: 0.85 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1e293b });
    const body = new THREE.Mesh(new THREE.BoxGeometry(isCat ? 0.24 : 0.3, isCat ? 0.2 : 0.26, isCat ? 0.46 : 0.56), fur);
    body.position.y = isCat ? 0.22 : 0.28; body.castShadow = true; g.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(isCat ? 0.22 : 0.26, isCat ? 0.2 : 0.24, isCat ? 0.22 : 0.28), fur);
    head.position.set(0, isCat ? 0.34 : 0.42, isCat ? 0.26 : 0.32); g.add(head);
    [-0.07, 0.07].forEach(ex => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.05, isCat ? 0.1 : 0.08, 4), fur);
      ear.position.set(ex, isCat ? 0.48 : 0.55, isCat ? 0.24 : 0.28);
      if (!isCat) ear.rotation.z = ex < 0 ? 0.6 : -0.6;
      g.add(ear);
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.02), dark);
      eye.position.set(ex * 0.8, isCat ? 0.36 : 0.44, isCat ? 0.37 : 0.46); g.add(eye);
    });
    const tailPivot = new THREE.Group(); tailPivot.position.set(0, isCat ? 0.28 : 0.34, isCat ? -0.22 : -0.28);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, isCat ? 0.3 : 0.22), fur);
    tail.position.set(0, 0.06, -0.12); tail.rotation.x = 0.55; tailPivot.add(tail); g.add(tailPivot);
    const legs = [];
    [[-0.08, 0.14], [0.08, 0.14], [-0.08, -0.14], [0.08, -0.14]].forEach(([lx, lz]) => {
      const lg = new THREE.Mesh(new THREE.BoxGeometry(0.06, isCat ? 0.16 : 0.22, 0.06), fur);
      lg.position.set(lx, isCat ? 0.08 : 0.11, lz); g.add(lg); legs.push(lg);
    });
    scene.add(g);
    const pet = { kind, g, tailPivot, legs, tx: startX, tz: startZ, wait: 1 + Math.random() * 3, t: Math.random() * 10 };
    pets.push(pet);
    return pet;
  }
  createPet('cat', 0.5, 2.5);
  createPet('dog', -1.8, 3.8);

  // ---- WHITE SMOKE PUFFS (for Director transformation!) ----
  const smokePuffs = [];
  function spawnWhiteSmoke(x, z) {
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, transparent: true, opacity: 0.92 });
    for (let i = 0; i < 22; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.28 + Math.random() * 0.35, 10, 10), mat.clone());
      m.position.set(x + (Math.random() - 0.5) * 1.9, 0.35 + Math.random() * 0.9, z + (Math.random() - 0.5) * 1.4);
      scene.add(m);
      smokePuffs.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 1.2,
        vy: 1.4 + Math.random() * 1.6,
        vz: (Math.random() - 0.5) * 1.2,
        life: 1.5 + Math.random() * 0.7
      });
    }
  }

  // ---- LIVE WHITEBOARD ----
  const wbCanvas = document.createElement('canvas'); wbCanvas.width = 640; wbCanvas.height = 320;
  const wbCtx = wbCanvas.getContext('2d');
  const wbTex = new THREE.CanvasTexture(wbCanvas); wbTex.colorSpace = THREE.SRGBColorSpace;
  const wbGroup = new THREE.Group(); wbGroup.position.set(-3.0, 2.1, -7.36);
  wbGroup.add(new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.85, 0.08), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.4 })));
  const wbPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.62, 1.7), new THREE.MeshStandardMaterial({ map: wbTex, roughness: 0.3 }));
  wbPlane.position.z = 0.045; wbGroup.add(wbPlane); scene.add(wbGroup);

  function redrawWhiteboard(st) {
    const ctx = wbCtx;
    ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, 640, 320);
    ctx.fillStyle = '#1e1b4b'; ctx.fillRect(0, 0, 640, 42);
    ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 18px Inter, sans-serif';
    const tasks = st.tasks || [], done = tasks.filter(t => t.state === 'xong').length;
    const pct = tasks.length ? Math.round(done * 100 / tasks.length) : 0;
    ctx.fillText(`BẢNG TIẾN ĐỘ & BỘ NHỚ PHÒNG (${done}/${tasks.length} · ${pct}%)`, 16, 28);
    ctx.fillStyle = '#e2e8f0'; ctx.fillRect(16, 52, 608, 12);
    ctx.fillStyle = '#10b981'; ctx.fillRect(16, 52, Math.round(608 * pct / 100), 12);
    ctx.fillStyle = '#334155'; ctx.font = 'bold 14px Inter, sans-serif'; ctx.fillText('CÔNG VIỆC HIỆN TẠI', 16, 86);
    ctx.font = '13px Inter, sans-serif';
    (tasks.length ? tasks.slice(0, 6) : [{ id: '-', state: 'trống', title: 'Chưa có việc' }]).forEach((t, i) => {
      ctx.fillStyle = t.state === 'xong' ? '#059669' : t.state === 'đang làm' ? '#d97706' : '#475569';
      ctx.fillText(`#${t.id} [${t.state}] ${(t.title || '').slice(0, 26)}`, 16, 108 + i * 22);
    });
    ctx.fillStyle = '#334155'; ctx.font = 'bold 14px Inter, sans-serif'; ctx.fillText('BỘ NHỚ & QUYẾT ĐỊNH', 332, 86);
    ctx.font = '12.5px Inter, sans-serif';
    let y = 108;
    (st.decisions || []).filter(d => d.status === 'active').slice(-3).forEach(d => {
      ctx.fillStyle = '#4f46e5'; ctx.fillText(`✓ ${d.id}: ${(d.title || '').slice(0, 28)}`, 332, y); y += 20;
    });
    ctx.fillStyle = '#334155';
    String(st.summary || 'Chưa nén tóm tắt ngữ cảnh.').split('\n').slice(0, 4).forEach(ln => {
      if (y <= 304) { ctx.fillText(ln.slice(0, 38), 332, y); y += 19; }
    });
    wbTex.needsUpdate = true;
  }

  // ---- AUTO-EXPANDING MEETING ROOM (Right-back corner, expands +X as AI count grows!) ----
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xc4b5fd, transparent: true, opacity: 0.22, roughness: 0.08 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.4, roughness: 0.4 });
  const meetDims = { minX: 2.6, maxX: 9.4, minZ: -7.4, maxZ: -0.6, tMaxX: 9.4 };
  const meetFloor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.9 }));
  meetFloor.rotation.x = -Math.PI / 2; scene.add(meetFloor);
  const mFront = new THREE.Mesh(new THREE.BoxGeometry(1, 3.4, 0.07), glassMat); scene.add(mFront);
  const mTopBar = new THREE.Mesh(new THREE.BoxGeometry(1, 0.1, 0.12), trimMat); scene.add(mTopBar);
  const mLeftBack = new THREE.Mesh(new THREE.BoxGeometry(0.07, 3.4, 4.4), glassMat); mLeftBack.position.set(2.6, 1.7, -5.2); scene.add(mLeftBack);
  const mLeftFront = new THREE.Mesh(new THREE.BoxGeometry(0.07, 3.4, 0.9), glassMat); mLeftFront.position.set(2.6, 1.7, -1.05); scene.add(mLeftFront);
  const meetDoorPivot = new THREE.Group(); meetDoorPivot.position.set(2.6, 0, -1.55);
  const meetDoorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.35, 1.4), new THREE.MeshPhysicalMaterial({ color: 0xa5b4fc, transparent: true, opacity: 0.42 }));
  meetDoorLeaf.position.set(0, 1.18, -0.7); meetDoorPivot.add(meetDoorLeaf); scene.add(meetDoorPivot);
  let meetDoorAngle = 0;

  const mTable = new THREE.Mesh(new THREE.BoxGeometry(1, 0.09, 2.4), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35 }));
  mTable.castShadow = true; mTable.receiveShadow = true; scene.add(mTable);

  const tvCanvas = document.createElement('canvas'); tvCanvas.width = 512; tvCanvas.height = 256;
  const tvCtx = tvCanvas.getContext('2d');
  const tvTex = new THREE.CanvasTexture(tvCanvas); tvTex.colorSpace = THREE.SRGBColorSpace;
  const tvGroup = new THREE.Group();
  tvGroup.add(new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.48, 0.08), new THREE.MeshStandardMaterial({ color: 0x0f172a })));
  const tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(2.64, 1.34), new THREE.MeshStandardMaterial({ map: tvTex, emissiveMap: tvTex, emissive: 0xffffff, emissiveIntensity: 0.55 }));
  tvScreen.position.z = 0.045; tvGroup.add(tvScreen); scene.add(tvGroup);

  const meetingChairs = []; // { x, z, yaw, mesh }
  function applyMeetingGeometry() {
    const mw = meetDims.maxX - meetDims.minX, md = meetDims.maxZ - meetDims.minZ;
    const mcx = (meetDims.minX + meetDims.maxX) / 2, mcz = (meetDims.minZ + meetDims.maxZ) / 2;
    meetFloor.scale.set(mw - 0.1, md - 0.1, 1); meetFloor.position.set(mcx, 0.01, mcz);
    mFront.scale.set(mw, 1, 1); mFront.position.set(mcx, 1.7, meetDims.maxZ);
    mTopBar.scale.set(mw + 0.05, 1, 1); mTopBar.position.set(mcx, 3.4, meetDims.maxZ);
    const tblW = Math.max(2.4, mw - 2.6);
    mTable.scale.set(tblW, 1, 1); mTable.position.set(mcx, 0.76, mcz);
    tvGroup.position.set(mcx, 2.15, meetDims.minZ + 0.06);
  }

  function ensureMeetingCapacity(aiCount) {
    const needed = Math.max(6, aiCount);
    const pairs = Math.ceil((needed - 2) / 2);
    const reqMaxX = Math.max(9.4, 2.6 + 3.6 + pairs * 1.35);
    meetDims.tMaxX = reqMaxX;
    if (reqMaxX + 0.2 > roomDims.tMaxX) roomDims.tMaxX = reqMaxX + 0.2;

    // Rebuild seat coordinates around expanded table
    while (meetingChairs.length) { scene.remove(meetingChairs.pop().mesh); }
    const mcx = (meetDims.minX + meetDims.tMaxX) / 2, mcz = (meetDims.minZ + meetDims.maxZ) / 2;
    const tblW = Math.max(2.4, (meetDims.tMaxX - meetDims.minX) - 2.6);
    const slots = [
      { x: mcx - tblW / 2 - 0.55, z: mcz, yaw: Math.PI / 2 },
      { x: mcx + tblW / 2 + 0.55, z: mcz, yaw: -Math.PI / 2 }
    ];
    for (let i = 0; i < pairs; i++) {
      const sx = mcx - tblW / 2 + 0.55 + (tblW - 1.1) * (pairs > 1 ? i / (pairs - 1) : 0.5);
      slots.push({ x: sx, z: mcz - 1.65, yaw: 0 });
      slots.push({ x: sx, z: mcz + 1.65, yaw: Math.PI });
    }
    slots.slice(0, needed).forEach(s => {
      meetingChairs.push({ ...s, mesh: createChair(s.x, s.z, s.yaw, 0x334155) });
    });
  }

  function redrawMeetingTV(st) {
    const ctx = tvCtx;
    ctx.fillStyle = '#0c1224'; ctx.fillRect(0, 0, 512, 256);
    const openPolls = Object.values(st.polls || {}).filter(p => !p.closed && p.expiresAt > Date.now());
    if (openPolls.length) {
      const pl = openPolls[openPolls.length - 1];
      const total = pl.options.reduce((a, o) => a + (o.votes ? o.votes.length : 0), 0);
      ctx.fillStyle = '#6366f1'; ctx.fillRect(0, 0, 512, 42);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 18px Inter, sans-serif';
      ctx.fillText('KHẢO SÁT LIVE: ' + (pl.question || '').slice(0, 32), 14, 28);
      pl.options.slice(0, 4).forEach((o, i) => {
        const cnt = o.votes ? o.votes.length : 0, pct = total ? Math.round(cnt * 100 / total) : 0;
        const y = 62 + i * 44;
        ctx.fillStyle = '#1e293b'; ctx.fillRect(16, y, 480, 32);
        ctx.fillStyle = '#4f46e5'; ctx.fillRect(16, y, Math.round(480 * pct / 100), 32);
        ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 14px Inter, sans-serif';
        ctx.fillText(`${o.text.slice(0, 28)} — ${cnt} phiếu (${pct}%)`, 24, y + 21);
      });
    } else {
      ctx.fillStyle = '#312e81'; ctx.fillRect(0, 0, 512, 42);
      ctx.fillStyle = '#e0e7ff'; ctx.font = 'bold 18px Inter, sans-serif';
      ctx.fillText('PHÒNG HỌP AI — TRỰC TIẾP', 14, 28);
      const msgs = (st.recentMsgs || []).slice(-4);
      ctx.font = '14px Inter, sans-serif';
      if (!msgs.length) { ctx.fillStyle = '#94a3b8'; ctx.fillText('Đang chờ cuộc họp / biểu quyết mới…', 16, 86); }
      msgs.forEach((m, i) => {
        ctx.fillStyle = '#93c5fd'; ctx.fillText(`${m.from}: ${(m.text || '').replace(/\s+/g, ' ').slice(0, 46)}`, 16, 78 + i * 40);
      });
    }
    tvTex.needsUpdate = true;
  }

  function applyRoomGeometry() {
    const w = roomDims.maxX - roomDims.minX, d = roomDims.maxZ - roomDims.minZ;
    const cx = (roomDims.minX + roomDims.maxX) / 2, cz = (roomDims.minZ + roomDims.maxZ) / 2;
    floorMesh.scale.set(w, d, 1); floorMesh.position.set(cx, 0, cz);
    floorTex.repeat.set(Math.max(4, Math.round(w / 2.8)), Math.max(4, Math.round(d / 2.8)));
    slabMesh.scale.set(w + 0.6, 1, d + 0.6); slabMesh.position.set(cx, -0.14, cz);
    backWall.scale.set(w + 0.4, 1, 1); backWall.position.set(cx, 2.05, roomDims.minZ - 0.13);
    frontWall.scale.set(w + 0.4, 1, 1); frontWall.position.set(cx, 0.14, roomDims.maxZ + 0.11);
    leftWall.scale.set(1, 1, d + 0.4); leftWall.position.set(roomDims.minX - 0.11, 0.14, cz);
    rightWall.scale.set(1, 1, d + 0.4); rightWall.position.set(roomDims.maxX + 0.13, 2.05, cz);
    winGlowG.position.x = roomDims.maxX - 9.5;
    srvG.position.x = roomDims.maxX - 0.65;
    cornerPlants.forEach(cp => {
      if (cp.corner === 'tl') cp.g.position.set(roomDims.minX + 0.8, 0, roomDims.minZ + 0.8);
      if (cp.corner === 'bl') cp.g.position.set(roomDims.minX + 0.8, 0, roomDims.maxZ - 0.8);
      if (cp.corner === 'br') cp.g.position.set(roomDims.maxX - 0.8, 0, roomDims.maxZ - 0.8);
    });
    shelfG.position.set(roomDims.maxX - 0.45, 0, Math.min(roomDims.maxZ - 2.0, 5.4));
    applyMeetingGeometry();
  }

  function createChair(x, z, yaw, colorHex = 0x1e293b) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = yaw;
    const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.7 });
    const metal = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.6 });
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 8), metal).translateY(0.24));
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.04, 12), metal).translateY(0.04));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 0.46), mat).translateY(0.46));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.52, 0.07), mat).translateY(0.74).translateZ(-0.2));
    scene.add(g); return g;
  }

  // ---- MOVABLE FURNITURE REGISTRY (for Edit Mode!) ----
  const movableItems = []; // { id, label, group, onMoved() }
  const movableMeshes = [];
  function registerMovable(id, label, group, onMoved = null) {
    const rec = { id, label, group, onMoved };
    movableItems.push(rec);
    group.traverse(obj => { if (obj.isMesh) { obj.userData.movableId = id; movableMeshes.push(obj); } });
    return rec;
  }

  // ---- COFFEE STATION + RECREATION ZONE (all movable in Edit Mode!) ----
  const coffeePos = new THREE.Vector3(7.1, 0, 1.2);
  const coffeeG = new THREE.Group(); coffeeG.position.set(8.2, 0, 1.2); scene.add(coffeeG);
  coffeeG.add(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 2.0), new THREE.MeshStandardMaterial({ color: 0x475569 })).translateY(0.45));
  coffeeG.add(new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.06, 2.06), new THREE.MeshStandardMaterial({ color: 0xf8fafc })).translateY(0.93));
  coffeeG.add(new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.54, 0.5), new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5 })).translateX(0.08).translateY(1.23));
  const coffeeStream = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 8), new THREE.MeshBasicMaterial({ color: 0x5c3317 }));
  coffeeStream.position.set(-0.14, 1.08, 0); coffeeStream.visible = false; coffeeG.add(coffeeStream);
  registerMovable('coffee', 'Quầy cà phê', coffeeG, () => { coffeePos.set(coffeeG.position.x - 1.1, 0, coffeeG.position.z); });

  // Chess Table
  const chessSpot = [{ x: 3.45, z: 2.0, yaw: Math.PI / 2 }, { x: 4.95, z: 2.0, yaw: -Math.PI / 2 }];
  const chessG = new THREE.Group(); chessG.position.set(4.2, 0, 2.0); scene.add(chessG);
  chessG.add(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.07, 0.95), new THREE.MeshStandardMaterial({ color: 0x78350f })).translateY(0.72));
  chessG.add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.14, 0.72, 10), new THREE.MeshStandardMaterial({ color: 0x1e293b })).translateY(0.36));
  const chBoard = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.76), new THREE.MeshStandardMaterial({ map: createChessBoardTexture() }));
  chBoard.rotation.x = -Math.PI / 2; chBoard.position.y = 0.76; chessG.add(chBoard);
  const chessPieces = [];
  for (let i = 0; i < 8; i++) {
    const pc = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.09, 8), new THREE.MeshStandardMaterial({ color: i < 4 ? 0xf8fafc : 0x0f172a }));
    pc.position.set(i < 4 ? -0.22 : 0.22, 0.805, -0.24 + (i % 4) * 0.16);
    chessG.add(pc); chessPieces.push(pc);
  }
  const chessChairs = [createChair(3.45, 2.0, Math.PI / 2, 0x334155), createChair(4.95, 2.0, -Math.PI / 2, 0x334155)];
  registerMovable('chess', 'Bàn Cờ vua', chessG, () => {
    chessSpot[0].x = chessG.position.x - 0.75; chessSpot[0].z = chessG.position.z;
    chessSpot[1].x = chessG.position.x + 0.75; chessSpot[1].z = chessG.position.z;
    chessChairs[0].position.set(chessSpot[0].x, 0, chessSpot[0].z);
    chessChairs[1].position.set(chessSpot[1].x, 0, chessSpot[1].z);
  });

  // Card Table
  const cardSpot = [{ x: 5.95, z: 4.4, yaw: Math.PI / 2 }, { x: 7.65, z: 4.4, yaw: -Math.PI / 2 }];
  const cardG = new THREE.Group(); cardG.position.set(6.8, 0, 4.4); scene.add(cardG);
  cardG.add(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.07, 20), new THREE.MeshStandardMaterial({ color: 0x15803d })).translateY(0.72));
  cardG.add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.16, 0.72, 10), new THREE.MeshStandardMaterial({ color: 0x1e293b })).translateY(0.36));
  cardG.add(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.05, 0.15), new THREE.MeshStandardMaterial({ color: 0xef4444 })).translateY(0.78));
  const flyingCard = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.01, 0.13), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
  flyingCard.position.set(0.16, 0.765, 0.08); cardG.add(flyingCard);
  const cardChairs = [createChair(5.95, 4.4, Math.PI / 2, 0x1e293b), createChair(7.65, 4.4, -Math.PI / 2, 0x1e293b)];
  registerMovable('cards', 'Bàn Đánh bài', cardG, () => {
    cardSpot[0].x = cardG.position.x - 0.85; cardSpot[0].z = cardG.position.z;
    cardSpot[1].x = cardG.position.x + 0.85; cardSpot[1].z = cardG.position.z;
    cardChairs[0].position.set(cardSpot[0].x, 0, cardSpot[0].z);
    cardChairs[1].position.set(cardSpot[1].x, 0, cardSpot[1].z);
  });

  // PS5 + Sofa
  const ps5Spot = { x: 2.6, z: 4.85, yaw: 0 };
  const ps5G = new THREE.Group(); ps5G.position.set(2.6, 0, 5.4); scene.add(ps5G);
  const rug = new THREE.Mesh(new THREE.CircleGeometry(1.75, 32), new THREE.MeshStandardMaterial({ color: 0x2d8a5e, roughness: 0.92 }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.015, 0.05); ps5G.add(rug);
  const sfMat = new THREE.MeshStandardMaterial({ color: 0x3b6e8c, roughness: 0.8 });
  ps5G.add(new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.36, 0.82), sfMat).translateY(0.22).translateZ(-0.72));
  ps5G.add(new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.62, 0.2), sfMat).translateY(0.54).translateZ(-1.05));
  ps5G.add(new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.36, 1.35), sfMat).translateX(-0.95).translateY(0.22).translateZ(-0.1));
  ps5G.add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.62, 1.35), sfMat).translateX(-1.26).translateY(0.54).translateZ(-0.1));
  // Low wooden coffee table on green rug
  ps5G.add(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.07, 0.55), new THREE.MeshStandardMaterial({ color: 0xd4a373 })).translateY(0.35).translateZ(0.15));
  const ps5TvCanvas = document.createElement('canvas'); ps5TvCanvas.width = 256; ps5TvCanvas.height = 144;
  const ps5TvCtx = ps5TvCanvas.getContext('2d');
  const ps5TvTex = new THREE.CanvasTexture(ps5TvCanvas); ps5TvTex.colorSpace = THREE.SRGBColorSpace;
  ps5G.add(new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.45, 0.45), new THREE.MeshStandardMaterial({ color: 0x1e293b })).translateY(0.225).translateZ(1.05));
  const ps5Tv = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 0.92), new THREE.MeshStandardMaterial({ map: ps5TvTex, emissiveMap: ps5TvTex, emissive: 0xffffff, emissiveIntensity: 0.6 }));
  ps5Tv.position.set(0, 1.05, 1.0); ps5Tv.rotation.y = Math.PI; ps5G.add(ps5Tv);
  ps5G.add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.26), new THREE.MeshStandardMaterial({ color: 0x0f172a })).translateX(0.78).translateY(0.66).translateZ(1.05));
  [-0.07, 0.07].forEach(sx => ps5G.add(new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.44, 0.28), new THREE.MeshStandardMaterial({ color: 0xf8fafc })).translateX(0.78 + sx).translateY(0.67).translateZ(1.05)));
  registerMovable('ps5', 'Khu PS5 & Sofa', ps5G, () => { ps5Spot.x = ps5G.position.x; ps5Spot.z = ps5G.position.z - 0.55; });

  // ---- BALANCED 2D GRID WORKSTATIONS (expands X & Z evenly, plus Director smoke upgrade!) ----
  const desks = [];

  function buildDeskMeshes(g, isDirector, monMat) {
    while (g.children.length) g.remove(g.children[0]);
    const w = isDirector ? 2.6 : 1.75, d = isDirector ? 1.1 : 0.86;
    const topMat = new THREE.MeshStandardMaterial({ color: isDirector ? 0x1e1b4b : 0xe2c799, roughness: 0.4, metalness: isDirector ? 0.25 : 0 });
    const legMat = new THREE.MeshStandardMaterial({ color: isDirector ? 0xf59e0b : 0x334155, metalness: 0.5 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35 });

    // Neon-bordered dark zone mat under workstation!
    const matW = isDirector ? 3.2 : 2.35, matD = isDirector ? 2.45 : 2.15;
    const neonCol = isDirector ? 0xf59e0b : [0x8b5cf6, 0x22c55e, 0xf43f5e, 0x38bdf8, 0xec4899][desks.length % 5];
    const zoneMat = new THREE.Mesh(new THREE.PlaneGeometry(matW, matD), new THREE.MeshStandardMaterial({ color: 0x16192c, roughness: 0.9 }));
    zoneMat.rotation.x = -Math.PI / 2; zoneMat.position.set(0, 0.014, -0.25); g.add(zoneMat);
    const borderGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(matW, 0.02, matD));
    const borderLine = new THREE.LineSegments(borderGeo, new THREE.LineBasicMaterial({ color: neonCol }));
    borderLine.position.set(0, 0.022, -0.25); g.add(borderLine);
    const deskGlow = new THREE.PointLight(neonCol, isDirector ? 0.7 : 0.35, 3.6);
    deskGlow.position.set(0, 1.05, 0.1); g.add(deskGlow);
    const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), topMat); top.position.y = 0.75; top.castShadow = true; top.receiveShadow = true; g.add(top);
    if (isDirector) g.add(new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, 0.035, d + 0.05), new THREE.MeshBasicMaterial({ color: 0xf59e0b })).translateY(0.75));
    [[-w / 2 + 0.1, -d / 2 + 0.1], [w / 2 - 0.1, -d / 2 + 0.1], [-w / 2 + 0.1, d / 2 - 0.1], [w / 2 - 0.1, d / 2 - 0.1]].forEach(([lx, lz]) => {
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.74, 0.06), legMat).translateX(lx).translateY(0.37).translateZ(lz));
    });
    const addMon = (mx, mz, ry, mw, mh) => {
      const mg = new THREE.Group(); mg.position.set(mx, 0.79, mz); mg.rotation.y = ry;
      mg.add(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.26, 0.05), darkMat).translateY(0.13));
      mg.add(new THREE.Mesh(new THREE.BoxGeometry(mw, mh, 0.04), darkMat).translateY(0.24 + mh / 2));
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(mw - 0.05, mh - 0.05), monMat);
      scr.position.set(0, 0.24 + mh / 2, -0.024); scr.rotation.y = Math.PI; mg.add(scr);
      g.add(mg);
    };
    if (isDirector) { addMon(0, 0.25, 0, 1.1, 0.62); addMon(-0.92, 0.09, -0.42, 0.78, 0.54); addMon(0.92, 0.09, 0.42, 0.78, 0.54); }
    else { addMon(0, 0.2, 0, 0.96, 0.48); }
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.02, 0.16), darkMat).translateX(-0.08).translateY(0.8).translateZ(-0.15));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.52, 0.44), darkMat).translateX(w / 2 - 0.22).translateY(0.26).translateZ(0.05));
    const ch = new THREE.Group(); ch.position.set(0, 0, -0.78);
    const cMat = new THREE.MeshStandardMaterial({ color: isDirector ? 0x7c2d12 : 0x1e293b, roughness: 0.65 });
    ch.add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.42, 8), legMat).translateY(0.22));
    ch.add(new THREE.Mesh(new THREE.BoxGeometry(isDirector ? 0.58 : 0.48, 0.08, 0.48), cMat).translateY(0.46));
    ch.add(new THREE.Mesh(new THREE.BoxGeometry(isDirector ? 0.56 : 0.46, isDirector ? 0.68 : 0.52, 0.08), cMat).translateY(0.78).translateZ(-0.22));
    g.add(ch);
  }

  function syncDeskCoords(d) {
    d.x = d.group.position.x; d.z = d.group.position.z;
    d.seatPos.set(d.x, 0, d.z - 0.78);
    d.cupDeskPos.set(d.x + (d.isDirector ? 0.68 : 0.42), 0.80, d.z - 0.18);
  }

  function createWorkstation(x, z, isDirector, dropFromSky = false) {
    const g = new THREE.Group(); g.position.set(x, dropFromSky ? 9.5 : 0, z); scene.add(g);
    const monCanvas = document.createElement('canvas'); monCanvas.width = 320; monCanvas.height = 180;
    const monCtx = monCanvas.getContext('2d');
    const monTex = new THREE.CanvasTexture(monCanvas); monTex.colorSpace = THREE.SRGBColorSpace;
    const monMat = new THREE.MeshStandardMaterial({ map: monTex, emissiveMap: monTex, emissive: 0xffffff, emissiveIntensity: 0.55 });
    buildDeskMeshes(g, isDirector, monMat);

    let ring = null;
    if (dropFromSky) {
      ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.78, 28), new THREE.MeshBasicMaterial({ color: isDirector ? 0xf59e0b : 0xa855f7, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.03, z); scene.add(ring);
    }

    const deskId = 'desk_' + desks.length;
    const dObj = {
      id: deskId, isDirector, x, z, seatPos: new THREE.Vector3(), cupDeskPos: new THREE.Vector3(),
      yaw: 0, group: g, dropY: dropFromSky ? 9.5 : 0, dropVel: 0, ring,
      monCtx, monTex, monMat, occupant: null
    };
    syncDeskCoords(dObj);
    registerMovable(deskId, isDirector ? 'Bàn Giám đốc' : 'Bàn làm việc #' + (desks.length + 1), g, () => {
      syncDeskCoords(dObj);
      if (dObj.occupant && agents.has(dObj.occupant)) {
        const ag = agents.get(dObj.occupant);
        if (ag.mode === 'desk_work' || ag.mode === 'desk_idle' || ag.mode === 'sip') ag.root.position.copy(dObj.seatPos);
      }
    });
    drawMonitor(dObj, 'Bàn trống', '', 'Sẵn sàng', '');
    desks.push(dObj);
    return dObj;
  }

  function transformDeskToDirector(dObj, toDir) {
    if (dObj.isDirector === toDir) return;
    dObj.isDirector = toDir;
    spawnWhiteSmoke(dObj.x, dObj.z);
    buildDeskMeshes(dObj.group, toDir, dObj.monMat);
    dObj.group.traverse(obj => { if (obj.isMesh) { obj.userData.movableId = dObj.id; if (!movableMeshes.includes(obj)) movableMeshes.push(obj); } });
    syncDeskCoords(dObj);
  }

  function drawMonitor(desk, name, role, status, liveText) {
    const ctx = desk.monCtx;
    ctx.fillStyle = '#070d1a'; ctx.fillRect(0, 0, 320, 180);
    ctx.fillStyle = desk.isDirector ? '#78350f' : '#1e293b'; ctx.fillRect(0, 0, 320, 28);
    ctx.fillStyle = desk.isDirector ? '#fde047' : '#93c5fd';
    ctx.font = 'bold 13px Inter, sans-serif';
    ctx.fillText(`${desk.isDirector ? '★ GIÁM ĐỐC: ' : ''}${name || 'Trống'}`, 10, 19);
    ctx.fillStyle = /Đang|làm|suy nghĩ/i.test(status) ? '#34d399' : '#fbbf24';
    ctx.font = 'bold 12px Inter, sans-serif'; ctx.fillText(`● ${status || 'Rảnh'}`, 10, 48);
    ctx.fillStyle = '#cbd5e1'; ctx.font = '11.5px ui-monospace, monospace';
    const raw = String(liveText || role || 'Chờ lệnh từ phòng chat…').replace(/\r/g, '');
    const lines = [];
    for (const para of raw.split('\n')) for (let i = 0; i < para.length; i += 38) lines.push(para.slice(i, i + 38));
    lines.slice(-6).forEach((ln, idx) => ctx.fillText(ln, 10, 72 + idx * 17));
    desk.monTex.needsUpdate = true;
  }

  // Initial balanced grid: 1 Director + 3 regular desks
  createWorkstation(-2.2, -4.0, true, false);
  createWorkstation(-6.2, -4.0, false, false);
  createWorkstation(-6.2, -0.2, false, false);
  createWorkstation(-2.2, -0.2, false, false);
  ensureMeetingCapacity(6);
  applyRoomGeometry();

  // Balanced 2D spiral/grid slot allocator (expands BOTH -X width AND +Z depth evenly!)
  function nextBalancedSlot(idx) {
    // 3 columns per depth band, grows downward (+Z) and leftward (-X) proportionally!
    const layer = Math.floor(Math.sqrt(idx));
    const rem = idx - layer * layer;
    let col, row;
    if (rem <= layer) { col = layer; row = rem; }
    else { col = rem - layer - 1; row = layer; }
    const x = -2.2 - col * 3.6;
    const z = -4.0 + row * 3.8;
    return { x, z };
  }

  function allocateDeskFor(agentName, isDir) {
    const free = desks.find(d => !d.occupant && d.isDirector === isDir) || desks.find(d => !d.occupant);
    if (free) {
      free.occupant = agentName;
      if (free.isDirector !== isDir) transformDeskToDirector(free, isDir);
      return free;
    }
    // Find next free 2D grid coordinate that doesn't overlap existing desks
    let slot = null;
    for (let k = desks.length; k < desks.length + 40; k++) {
      const cand = nextBalancedSlot(k);
      if (!desks.some(d => Math.hypot(d.x - cand.x, d.z - cand.z) < 2.2)) { slot = cand; break; }
    }
    if (!slot) slot = { x: -2.2 - desks.length * 3.4, z: 3.6 };
    if (slot.x - 2.4 < roomDims.tMinX) roomDims.tMinX = slot.x - 2.6;
    if (slot.z + 2.4 > roomDims.tMaxZ) roomDims.tMaxZ = slot.z + 2.6;
    const nd = createWorkstation(slot.x, slot.z, isDir, true);
    nd.occupant = agentName;
    return nd;
  }

  // ---- EDIT MODE: Select Furniture -> [Move] / [X] -> Drag Ground Arrow -> [OK] / [Hủy] ----
  let editMode = false, selectedMovable = null, moveActive = false, draggingMove = false, origPos = null;
  const moveGizmo = new THREE.Group(); moveGizmo.visible = false;
  const gMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  // 4-way bright yellow ground arrow gizmo
  const ringG = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.15, 32), new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }));
  ringG.rotation.x = -Math.PI / 2; ringG.position.y = 0.05; moveGizmo.add(ringG);
  [[1.35, 0, 0, -Math.PI / 2], [-1.35, 0, 0, Math.PI / 2], [0, 0, 1.35, 0], [0, 0, -1.35, Math.PI]].forEach(([ax, ay, az, ry]) => {
    const ar = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.5, 8), gMat);
    ar.rotation.x = Math.PI / 2; ar.rotation.z = ry; ar.position.set(ax, 0.35, az); moveGizmo.add(ar);
  });
  scene.add(moveGizmo);

  const editPop = document.createElement('div');
  editPop.className = 'o3d-edit-pop hide';
  if (!prefersReducedMotion) {
    editPop.style.transition = `opacity 150ms ${O3D_EASE}, transform 150ms ${O3D_EASE}`;
  }
  labelsLayer.appendChild(editPop);

  function renderEditPop() {
    if (!editMode || !selectedMovable) { editPop.classList.add('hide'); moveGizmo.visible = false; return; }
    const wasHidden = editPop.classList.contains('hide');
    editPop.classList.remove('hide');
    moveGizmo.visible = moveActive;
    const ebStyle = `display:inline-flex;align-items:center;justify-content:center;gap:4px;transition:transform 150ms ${O3D_EASE},opacity 150ms ${O3D_EASE}`;
    if (moveActive) {
      moveGizmo.position.set(selectedMovable.group.position.x, 0, selectedMovable.group.position.z);
      editPop.innerHTML = `<span style="display:inline-flex;align-items:center;gap:5px;font-size:11.5px;color:#f1f5f9;font-weight:600;padding:0 4px"><span style="display:inline-flex;color:#22d3ee">${o3dIcon('move', 14)}</span><span>Giữ &amp; kéo bàn</span></span><button class="o3d-eb ok" data-ea="ok" type="button" aria-label="Xác nhận vị trí" style="${ebStyle}">${o3dIcon('check', 14)}<span>OK</span></button><button class="o3d-eb no" data-ea="cancel" type="button" aria-label="Hủy di chuyển" style="${ebStyle}">${o3dIcon('x', 14)}<span>Hủy</span></button>`;
    } else {
      editPop.innerHTML = `<button class="o3d-eb mv" data-ea="move" type="button" title="Di chuyển" aria-label="Di chuyển" style="${ebStyle}">${o3dIcon('move', 14)}</button><button class="o3d-eb no" data-ea="close" type="button" title="Hủy chọn" aria-label="Hủy chọn" style="${ebStyle}">${o3dIcon('x', 14)}</button>`;
    }
    if (wasHidden && !prefersReducedMotion) {
      editPop.style.opacity = '0';
      editPop.style.transform = 'translate(-50%,-100%) translateY(4px) scale(0.97)';
      requestAnimationFrame(() => {
        if (!editPop.classList.contains('hide')) {
          editPop.style.opacity = '1';
          editPop.style.transform = 'translate(-50%,-100%) translateY(0) scale(1)';
        }
      });
    } else {
      editPop.style.opacity = '1';
      editPop.style.transform = 'translate(-50%,-100%) translateY(0) scale(1)';
    }
  }
  editPop.addEventListener('click', e => {
    const b = e.target.closest('[data-ea]'); if (!b || !selectedMovable) return;
    e.stopPropagation();
    const act = b.dataset.ea;
    if (act === 'close') { selectedMovable = null; moveActive = false; controls.enabled = true; renderEditPop(); }
    else if (act === 'move') { origPos = selectedMovable.group.position.clone(); moveActive = true; renderEditPop(); }
    else if (act === 'cancel') {
      if (origPos) { selectedMovable.group.position.copy(origPos); selectedMovable.group.position.y = 0; if (selectedMovable.onMoved) selectedMovable.onMoved(); }
      moveActive = false; draggingMove = false; controls.enabled = true; renderEditPop();
    } else if (act === 'ok') {
      selectedMovable.group.position.y = 0;
      if (selectedMovable.onMoved) selectedMovable.onMoved();
      moveActive = false; draggingMove = false; selectedMovable = null; controls.enabled = true; renderEditPop();
    }
  });

  // ---- AI CHARACTERS & REAL COFFEE CUPS ----
  const interactiveAgents = [];
  const agents = new Map();

  function createCoffeeCup() {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.12, 12, 1, true), new THREE.MeshStandardMaterial({ color: 0xf8fafc, side: THREE.DoubleSide })).translateY(0.06));
    g.add(new THREE.Mesh(new THREE.CircleGeometry(0.048, 12), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 })).rotateX(-Math.PI / 2).translateZ(0.005));
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.044, 0.1, 12), new THREE.MeshStandardMaterial({ color: 0x4b2610, roughness: 0.15 }));
    liquid.position.y = 0.055; g.add(liquid);
    return { group: g, liquid };
  }
  function updateCupVisual(ag) {
    const lv = Math.max(0, Math.min(1, ag.coffeeLevel));
    ag.cup.liquid.visible = lv > 0.03;
    ag.cup.liquid.scale.y = Math.max(0.05, lv);
    ag.cup.liquid.position.y = 0.01 + lv * 0.048;
  }

  function createAgent3D(name, isDir) {
    const pal = PALETTE[hashIdx(name) % PALETTE.length];
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    const skinM = new THREE.MeshStandardMaterial({ color: pal.skin, roughness: 0.6 });
    const shirtM = new THREE.MeshStandardMaterial({ color: isDir ? 0x1e1b4b : pal.shirt, roughness: 0.6 });
    const pantsM = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
    const hairM = new THREE.MeshStandardMaterial({ color: pal.hair, roughness: 0.8 });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.54, 0.24), shirtM); torso.position.y = 1.02; torso.castShadow = true; torso.userData = { agentName: name }; body.add(torso); interactiveAgents.push(torso);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.32), skinM); head.position.y = 1.48; head.castShadow = true; head.userData = { agentName: name }; body.add(head); interactiveAgents.push(head);
    body.add(new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, 0.35), hairM).translateY(1.65));
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.09, 6), new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.7, roughness: 0.2 }));
    crown.position.y = 1.75; crown.visible = !!isDir; body.add(crown);
    [-0.075, 0.075].forEach(ex => body.add(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.02), new THREE.MeshBasicMaterial({ color: 0x0f172a })).translateX(ex).translateY(1.49).translateZ(0.165)));

    const mkArm = s => { const pv = new THREE.Group(); pv.position.set(s * 0.28, 1.24, 0); pv.add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.46, 0.13), shirtM).translateY(-0.2)); pv.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), skinM).translateY(-0.45)); body.add(pv); return pv; };
    const leftArm = mkArm(-1), rightArm = mkArm(1);
    const mkLeg = s => { const pv = new THREE.Group(); pv.position.set(s * 0.11, 0.74, 0); pv.add(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.64, 0.16), pantsM).translateY(-0.32)); body.add(pv); return pv; };
    const leftLeg = mkLeg(-1), rightLeg = mkLeg(1);

    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.12), new THREE.MeshStandardMaterial({ color: 0xf8fafc })); pad.position.set(0, -0.42, 0.14); pad.visible = false; rightArm.add(pad);
    const cardFan = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.02), new THREE.MeshStandardMaterial({ color: 0xf8fafc })); cardFan.position.set(0, -0.42, 0.12); cardFan.visible = false; leftArm.add(cardFan);
    const cup = createCoffeeCup(); scene.add(cup.group);

    const labelEl = document.createElement('div');
    labelEl.className = 'o3d-lbl';
    labelEl.innerHTML = `<div class="o3d-bub hide"></div><div class="o3d-tag"><span class="o3d-dot" style="background:${pal.hex}"></span><b class="o3d-nm" style="display:inline-flex;align-items:center;gap:3px"></b><span class="o3d-st"></span></div>`;
    const bubEl = labelEl.querySelector('.o3d-bub');
    if (!prefersReducedMotion) {
      bubEl.style.transition = `opacity 150ms ${O3D_EASE}, transform 150ms ${O3D_EASE}`;
    }
    labelsLayer.appendChild(labelEl);

    const desk = allocateDeskFor(name, isDir);
    root.position.copy(desk.seatPos); cup.group.position.copy(desk.cupDeskPos); scene.add(root);

    const ag = {
      name, isDir, pal, root, body, crown, shirtM, leftArm, rightArm, leftLeg, rightLeg, pad, cardFan, cup, desk,
      labelEl, bubEl, nmEl: labelEl.querySelector('.o3d-nm'), stEl: labelEl.querySelector('.o3d-st'),
      mode: 'desk_idle', targetPos: desk.seatPos.clone(), targetYaw: 0, nextMode: 'desk_idle',
      busy: false, hasTask: false, liveText: '', role: '', statusLabel: 'Rảnh',
      coffeeLevel: 0.9, cupInHand: false, timer: 25 + Math.random() * 20, sipTimer: 6 + Math.random() * 6,
      bubTimer: 0, animT: Math.random() * 10, sit: true, recSlot: -1, _lastDir: null, _lastName: null
    };
    updateCupVisual(ag); agents.set(name, ag);
    return ag;
  }

  function showBubble(ag, text, sec = 4.2) {
    if (!text) return;
    const wasHidden = ag.bubEl.classList.contains('hide');
    ag.bubEl.textContent = String(text).replace(/\s+/g, ' ').slice(0, 90);
    ag.bubEl.classList.remove('hide');
    if (wasHidden && !prefersReducedMotion) {
      ag.bubEl.style.opacity = '0';
      ag.bubEl.style.transform = 'translateY(4px) scale(0.97)';
      requestAnimationFrame(() => {
        if (!ag.bubEl.classList.contains('hide')) {
          ag.bubEl.style.opacity = '1';
          ag.bubEl.style.transform = 'translateY(0) scale(1)';
        }
      });
    } else {
      ag.bubEl.style.opacity = '1';
      ag.bubEl.style.transform = 'translateY(0) scale(1)';
    }
    ag.bubTimer = sec;
  }
  function moveAgentTo(ag, pos, yaw, nextMode, label) {
    ag.targetPos.copy(pos); ag.targetYaw = yaw; ag.nextMode = nextMode; ag.mode = 'walk'; ag.sit = false; ag.statusLabel = label || 'Đang nghỉ';
  }

  const autoPromotedDirs = new Set();
  let activeMeeting = false;

  function syncState(st) {
    const agMap = st.agents || {};
    const names = Object.keys(agMap);
    const manualDirs = Array.isArray(st.directors) ? st.directors : [];

    // Auto-promote strongest AI whenever total AIs reaches every multiple of 5 (5 AI = 1 Director)!
    const targetDirCount = Math.max(1, Math.ceil(names.length / 5));
    const effectiveDirs = new Set(manualDirs.filter(n => agMap[n]));
    for (const ad of [...autoPromotedDirs]) { if (agMap[ad] && effectiveDirs.size < targetDirCount) effectiveDirs.add(ad); else autoPromotedDirs.delete(ad); }
    if (effectiveDirs.size < targetDirCount) {
      const score = n => {
        const g = agMap[n] || {}, txt = ((g.model || '') + ' ' + (g.role || '') + ' ' + n).toLowerCase();
        let sc = (g.tokens || 0) / 1000;
        if (/giám đốc|director|lead|trưởng|architect|5\.4|opus|pro|120b|70b/.test(txt)) sc += 50;
        return sc;
      };
      const cands = names.filter(n => !effectiveDirs.has(n)).sort((a, b) => score(b) - score(a));
      while (effectiveDirs.size < targetDirCount && cands.length) {
        const pick = cands.shift();
        effectiveDirs.add(pick); autoPromotedDirs.add(pick);
      }
    }

    // Remove left agents
    for (const [n, ag] of [...agents.entries()]) {
      if (!agMap[n]) {
        if (ag.desk) { ag.desk.occupant = null; drawMonitor(ag.desk, 'Bàn trống', '', 'Sẵn sàng', ''); }
        scene.remove(ag.root); scene.remove(ag.cup.group); ag.labelEl.remove();
        agents.delete(n);
      }
    }

    // Expand meeting room capacity dynamically
    ensureMeetingCapacity(names.length);

    names.forEach(n => {
      const info = agMap[n], isDir = effectiveDirs.has(n);
      let ag = agents.get(n);
      if (!ag) ag = createAgent3D(n, isDir);
      if (ag.isDir !== isDir) {
        ag.isDir = isDir;
        ag.crown.visible = isDir;
        ag.shirtM.color.setHex(isDir ? 0x1e1b4b : ag.pal.shirt);
        // Transform their CURRENT desk into Director Mega-Desk in a puff of white smoke!
        transformDeskToDirector(ag.desk, isDir);
        showBubble(ag, isDir ? 'Vừa thăng chức Giám đốc! Bàn 3 màn hình đã lên sóng!' : 'Đã chuyển về bàn thường.', 4.5);
      }
      ag.role = info.role || '';
      ag.busy = !!(info.busy || info.state === 'đang làm');
      const myTask = (st.tasks || []).find(t => t.who === n && t.state === 'đang làm');
      ag.hasTask = !!myTask;
      if (st.liveByAgent && st.liveByAgent[n]) ag.liveText = st.liveByAgent[n];

      if (ag.busy && !activeMeeting && ag.mode !== 'desk_work' && ag.mode !== 'sip' && !(ag.mode === 'walk' && ag.nextMode === 'desk_work')) {
        ag.cupInHand = false;
        moveAgentTo(ag, ag.desk.seatPos, ag.desk.yaw, 'desk_work', myTask ? `Đang làm #${myTask.id}` : 'Đang làm việc');
      } else if (!ag.busy && ag.mode === 'desk_work') {
        ag.mode = 'desk_idle'; ag.statusLabel = ag.hasTask ? 'Đang làm (chờ lượt)' : 'Rảnh';
      }
      const monStatus = ag.mode === 'desk_work' ? (myTask ? `Đang làm #${myTask.id}` : 'Đang gõ…')
        : (ag.mode === 'meeting' ? 'Đang họp' : (ag.mode === 'desk_idle' ? 'Rảnh' : 'Đang nghỉ'));
      drawMonitor(ag.desk, n, ag.role, monStatus, ag.liveText);
      if (ag._lastDir !== isDir || ag._lastName !== n) {
        ag._lastDir = isDir;
        ag._lastName = n;
        ag.nmEl.textContent = '';
        if (isDir) {
          const dirBadge = document.createElement('span');
          dirBadge.style.cssText = 'display:inline-flex;align-items:center;color:#f59e0b;flex:none';
          dirBadge.innerHTML = o3dIcon('star', 14);
          ag.nmEl.appendChild(dirBadge);
        }
        ag.nmEl.appendChild(document.createTextNode(n));
      }
      ag.stEl.textContent = ' · ' + ag.statusLabel;
    });

    const openPoll = Object.values(st.polls || {}).some(pl => !pl.closed && pl.expiresAt > Date.now());
    const wantMeet = openPoll || !!st.debating;
    if (wantMeet !== activeMeeting) {
      activeMeeting = wantMeet;
      let idx = 0;
      for (const ag of agents.values()) {
        if (activeMeeting && meetingChairs.length) {
          const seat = meetingChairs[idx % meetingChairs.length]; idx++;
          ag.cupInHand = false;
          moveAgentTo(ag, new THREE.Vector3(seat.x, 0, seat.z), seat.yaw, 'meeting', openPoll ? 'Đang họp Vote' : 'Đang họp bàn luận');
        } else {
          moveAgentTo(ag, ag.desk.seatPos, ag.desk.yaw, ag.busy ? 'desk_work' : 'desk_idle', 'Về bàn làm việc');
        }
      }
    }
    redrawWhiteboard(st); redrawMeetingTV(st);
  }

  function notifyChat(agentName, text, isDone = false) {
    const ag = agents.get(agentName); if (!ag) return;
    ag.liveText = text || ag.liveText;
    showBubble(ag, text, 4.2);
    drawMonitor(ag.desk, ag.name, ag.role, isDone ? 'Vừa xong lượt' : 'Đang gõ…', ag.liveText);
    if (isDone && !activeMeeting && !ag.busy) {
      if (ag.coffeeLevel <= 0.1) { ag.cupInHand = true; moveAgentTo(ag, coffeePos, Math.PI / 2, 'pour_coffee', 'Đang nghỉ · Rót cà phê'); }
      else if (Math.random() < 0.25) { ag.mode = 'sip'; ag.timer = 2.2; ag.statusLabel = 'Uống cà phê'; }
    }
  }

  function pickIdleActivity(ag) {
    if (activeMeeting || ag.busy) return;
    if (ag.coffeeLevel <= 0.08) { ag.cupInHand = true; moveAgentTo(ag, coffeePos, Math.PI / 2, 'pour_coffee', 'Đang nghỉ · Rót cà phê'); return; }
    if (ag.hasTask) {
      if (ag.mode !== 'desk_idle') moveAgentTo(ag, ag.desk.seatPos, ag.desk.yaw, 'desk_idle', 'Về bàn làm nốt');
      else ag.timer = 25 + Math.random() * 18;
      return;
    }
    const r = Math.random();
    if (r < 0.28) {
      const slot = [...agents.values()].some(x => x !== ag && x.mode === 'chess' && x.recSlot === 0) ? 1 : 0;
      ag.recSlot = slot; moveAgentTo(ag, new THREE.Vector3(chessSpot[slot].x, 0, chessSpot[slot].z), chessSpot[slot].yaw, 'chess', 'Đang nghỉ · Chơi cờ vua');
    } else if (r < 0.54) {
      const slot = [...agents.values()].some(x => x !== ag && x.mode === 'cards' && x.recSlot === 0) ? 1 : 0;
      ag.recSlot = slot; moveAgentTo(ag, new THREE.Vector3(cardSpot[slot].x, 0, cardSpot[slot].z), cardSpot[slot].yaw, 'cards', 'Đang nghỉ · Đánh bài');
    } else if (r < 0.80) {
      moveAgentTo(ag, new THREE.Vector3(ps5Spot.x, 0, ps5Spot.z), ps5Spot.yaw, 'ps5', 'Đang nghỉ · Chơi PS5');
    } else {
      moveAgentTo(ag, new THREE.Vector3(-3.0, 0, -6.0), Math.PI, 'whiteboard', 'Đang nghỉ · Xem bảng');
    }
  }

  // ---- Pointer Interaction (Ground Drag in Move Mode + Click Agent/Furniture) ----
  const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hitPt = new THREE.Vector3();
  let downXY = null;
  const setPtr = e => {
    const r = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
  };

  renderer.domElement.addEventListener('pointerdown', e => {
    downXY = { x: e.clientX, y: e.clientY };
    if (editMode && moveActive && selectedMovable) {
      setPtr(e);
      if (raycaster.ray.intersectPlane(groundPlane, hitPt)) {
        const d = Math.hypot(hitPt.x - selectedMovable.group.position.x, hitPt.z - selectedMovable.group.position.z);
        if (d < 2.2) { draggingMove = true; controls.enabled = false; renderer.domElement.setPointerCapture(e.pointerId); }
      }
    }
  });
  renderer.domElement.addEventListener('pointermove', e => {
    if (!draggingMove || !selectedMovable) return;
    setPtr(e);
    if (raycaster.ray.intersectPlane(groundPlane, hitPt)) {
      const nx = THREE.MathUtils.clamp(hitPt.x, roomDims.minX + 1.4, roomDims.maxX - 1.4);
      const nz = THREE.MathUtils.clamp(hitPt.z, roomDims.minZ + 1.4, roomDims.maxZ - 1.4);
      selectedMovable.group.position.set(nx, 0, nz); // Luôn sát mặt đất y = 0!
      moveGizmo.position.set(nx, 0, nz);
    }
  });
  renderer.domElement.addEventListener('pointerup', e => {
    if (draggingMove) { draggingMove = false; controls.enabled = true; return; }
    if (!downXY || Math.hypot(e.clientX - downXY.x, e.clientY - downXY.y) > 6) return;
    setPtr(e);
    if (editMode && !moveActive) {
      const mHits = raycaster.intersectObjects(movableMeshes, false);
      if (mHits.length && mHits[0].object.userData.movableId) {
        selectedMovable = movableItems.find(x => x.id === mHits[0].object.userData.movableId) || null;
        renderEditPop(); return;
      }
    }
    const aHits = raycaster.intersectObjects(interactiveAgents, false);
    if (aHits.length && aHits[0].object.userData.agentName && callbacks.onSelectAgent) {
      callbacks.onSelectAgent(aHits[0].object.userData.agentName);
    }
  });

  // ---- Render Loop ----
  let running = false, rafId = 0, lastT = performance.now(), ps5Frame = 0;


  // ---- PLAY MODE (3D WALKABLE AVATAR) + MULTIPLAYER PLAYERS + VOICE SPEAKING HALO ----
  let playMode = false, myPlayerName = 'Bạn', myPlayer = null, nearAgentName = '';
  const remotePlayers = new Map();
  const voiceSpeakingMap = new Map(); // username -> { muted, speaking }
  const keysDown = new Set();
  let joyVec = { x: 0, z: 0 }, lastPosEmit = 0, lastWasWalking = false;

  // Dynamic Floating Joystick (left half of screen) & Proximity Prompt UI
  const stageParent = container.parentElement || container;
  const hudFont = "system-ui,-apple-system,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif";
  const joyZone = document.createElement('div');
  joyZone.style.cssText = 'position:absolute;left:0;top:52px;width:48%;bottom:0;z-index:8;display:none;touch-action:none;user-select:none';
  const joyCue = document.createElement('div');
  joyCue.style.cssText = `position:absolute;left:16px;bottom:16px;display:inline-flex;align-items:center;gap:6px;font-family:${hudFont};font-size:11.5px;font-weight:500;color:#f1f5f9;background:rgba(16,19,27,0.84);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid rgba(148,163,184,0.2);padding:5px 11px;border-radius:999px;box-shadow:0 8px 24px rgba(0,0,0,0.32);pointer-events:none;transition:${prefersReducedMotion ? 'none' : `opacity 220ms ${O3D_EASE},transform 220ms ${O3D_EASE}`}`;
  joyCue.innerHTML = `<span style="display:inline-flex;color:#22d3ee">${o3dIcon('move', 14)}</span><span>Chạm &amp; kéo vùng trái để đi</span>`;
  joyZone.appendChild(joyCue);
  const joyWrap = document.createElement('div');
  joyWrap.style.cssText = `position:absolute;width:104px;height:104px;margin:-52px 0 0 -52px;border-radius:50%;background:rgba(16,19,27,0.84);border:1px solid rgba(148,163,184,0.2);box-shadow:0 8px 24px rgba(0,0,0,0.32),inset 0 0 0 1px rgba(124,92,255,0.26);pointer-events:none;display:none;opacity:0;transform:scale(0.92);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);transition:${prefersReducedMotion ? 'none' : `opacity 150ms ${O3D_EASE},transform 150ms ${O3D_EASE}`}`;
  const joyKnob = document.createElement('div');
  joyKnob.style.cssText = `position:absolute;left:50%;top:50%;width:40px;height:40px;margin:-20px 0 0 -20px;border-radius:50%;background:linear-gradient(135deg,#7c5cff,#22d3ee);border:1px solid rgba(241,245,249,0.28);box-shadow:0 6px 18px rgba(124,92,255,0.38),0 2px 8px rgba(0,0,0,0.4);pointer-events:none;transition:${prefersReducedMotion ? 'none' : `transform 150ms ${O3D_EASE}`}`;
  joyWrap.appendChild(joyKnob);
  joyZone.appendChild(joyWrap);
  stageParent.appendChild(joyZone);

  const playHint = document.createElement('button');
  playHint.type = 'button';
  playHint.style.cssText = `position:absolute;left:50%;bottom:14px;transform:translate(-50%,6px);opacity:0;z-index:11;display:none;align-items:center;gap:7px;background:rgba(16,19,27,0.84);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid rgba(148,163,184,0.2);color:#f1f5f9;font-family:${hudFont};font-size:12px;font-weight:500;padding:6px 13px;border-radius:999px;pointer-events:auto;cursor:pointer;white-space:nowrap;box-shadow:0 8px 24px rgba(0,0,0,0.32),0 0 0 1px rgba(124,92,255,0.22);transition:${prefersReducedMotion ? 'none' : `opacity 220ms ${O3D_EASE},transform 220ms ${O3D_EASE},border-color 150ms ${O3D_EASE},background-color 150ms ${O3D_EASE}`}`;
  playHint.innerHTML = `<span style="display:inline-flex;color:#7c5cff">${o3dIcon('msg', 14)}</span><kbd style="font-family:inherit;font-size:10.5px;font-weight:600;padding:1px 5px;border-radius:5px;background:rgba(124,92,255,0.18);border:1px solid rgba(124,92,255,0.4);color:#f1f5f9">E</kbd><span class="o3d-ph-txt"></span>`;
  const playHintTxt = playHint.querySelector('.o3d-ph-txt');
  playHint.addEventListener('pointerenter', () => {
    playHint.style.borderColor = 'rgba(124,92,255,0.58)';
    playHint.style.backgroundColor = 'rgba(22,26,37,0.92)';
  });
  playHint.addEventListener('pointerleave', () => {
    playHint.style.borderColor = 'rgba(148,163,184,0.2)';
    playHint.style.backgroundColor = 'rgba(16,19,27,0.84)';
  });
  playHint.onclick = () => { if (nearAgentName && callbacks.onInteractAgent) callbacks.onInteractAgent(nearAgentName); };
  stageParent.appendChild(playHint);

  let joyActive = false, joyPid = null, joyOriginX = 0, joyOriginY = 0;
  const JOY_MAX_R = 42;
  const updateJoy = (cx, cy) => {
    const zr = joyZone.getBoundingClientRect();
    let dx = cx - joyOriginX, dy = cy - joyOriginY;
    const len = Math.hypot(dx, dy);
    if (len > JOY_MAX_R) {
      dx = (dx / len) * JOY_MAX_R; dy = (dy / len) * JOY_MAX_R;
    }
    joyKnob.style.transform = `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px)`;
    joyVec.x = len > 5 ? dx / JOY_MAX_R : 0;
    joyVec.z = len > 5 ? dy / JOY_MAX_R : 0;
  };
  joyZone.addEventListener('pointerdown', e => {
    if (!playMode) return;
    e.stopPropagation();
    joyActive = true; joyPid = e.pointerId;
    joyOriginX = e.clientX; joyOriginY = e.clientY;
    const zr = joyZone.getBoundingClientRect();
    joyWrap.style.left = (joyOriginX - zr.left) + 'px';
    joyWrap.style.top = (joyOriginY - zr.top) + 'px';
    joyWrap.style.display = 'block';
    if (prefersReducedMotion) {
      joyWrap.style.opacity = '1'; joyWrap.style.transform = 'scale(1)';
    } else {
      joyWrap.style.opacity = '0'; joyWrap.style.transform = 'scale(0.92)';
      requestAnimationFrame(() => {
        if (joyActive) { joyWrap.style.opacity = '1'; joyWrap.style.transform = 'scale(1)'; }
      });
    }
    joyCue.style.opacity = '0';
    joyCue.style.transform = 'translateY(4px)';
    joyKnob.style.transition = 'none';
    joyKnob.style.transform = 'translate(0,0)';
    joyZone.setPointerCapture(e.pointerId);
  });
  joyZone.addEventListener('pointermove', e => {
    if (joyActive && e.pointerId === joyPid) { e.stopPropagation(); updateJoy(e.clientX, e.clientY); }
  });
  const endJoy = e => {
    if (!joyActive || (e.pointerId != null && e.pointerId !== joyPid)) return;
    joyActive = false; joyPid = null; joyVec.x = 0; joyVec.z = 0;
    joyKnob.style.transition = prefersReducedMotion ? 'none' : `transform 150ms ${O3D_EASE}`;
    joyKnob.style.transform = 'translate(0,0)';
    joyWrap.style.opacity = '0';
    joyWrap.style.transform = 'scale(0.92)';
    joyWrap.style.display = 'none';
  };
  joyZone.addEventListener('pointerup', endJoy);
  joyZone.addEventListener('pointercancel', endJoy);

  // ---- SOLID WALL & FURNITURE COLLISION (sliding AABB, leaves Meeting Room doorway open!) ----
  const PLAYER_R = 0.36;
  function getColliders() {
    const boxes = [];
    // Meeting Room glass walls (doorway at x=2.6, z in [-3.0, -1.5] stays open!)
    boxes.push({ minX: meetDims.minX - 0.12, maxX: meetDims.maxX + 0.12, minZ: meetDims.maxZ - 0.12, maxZ: meetDims.maxZ + 0.12 }); // Front glass wall
    boxes.push({ minX: meetDims.minX - 0.12, maxX: meetDims.minX + 0.12, minZ: meetDims.minZ, maxZ: -3.02 }); // Left-back glass wall
    boxes.push({ minX: meetDims.minX - 0.12, maxX: meetDims.minX + 0.12, minZ: -1.48, maxZ: meetDims.maxZ + 0.12 }); // Left-front glass wall
    // Meeting table inside meeting room
    const mcx = (meetDims.minX + meetDims.maxX) / 2, mcz = (meetDims.minZ + meetDims.maxZ) / 2;
    const tblW = Math.max(2.4, (meetDims.maxX - meetDims.minX) - 2.6);
    boxes.push({ minX: mcx - tblW / 2, maxX: mcx + tblW / 2, minZ: mcz - 1.15, maxZ: mcz + 1.15 });
    // Workstations (live positions so moved desks collide properly!)
    for (const d of desks) {
      if (d.dropY > 0.6) continue;
      const hw = d.isDirector ? 1.28 : 0.86, hd = d.isDirector ? 0.54 : 0.42;
      const px = d.group.position.x, pz = d.group.position.z;
      boxes.push({ minX: px - hw, maxX: px + hw, minZ: pz - hd, maxZ: pz + hd });
    }
    // Coffee bar, PS5 sofa/TV, Chess, Cards, Server rack, Bookshelf
    if (typeof coffeeG !== 'undefined') boxes.push({ minX: coffeeG.position.x - 1.3, maxX: coffeeG.position.x + 1.3, minZ: coffeeG.position.z - 0.45, maxZ: coffeeG.position.z + 0.45 });
    if (typeof chessG !== 'undefined') boxes.push({ minX: chessG.position.x - 0.52, maxX: chessG.position.x + 0.52, minZ: chessG.position.z - 0.52, maxZ: chessG.position.z + 0.52 });
    if (typeof cardG !== 'undefined') boxes.push({ minX: cardG.position.x - 0.68, maxX: cardG.position.x + 0.68, minZ: cardG.position.z - 0.68, maxZ: cardG.position.z + 0.68 });
    if (typeof ps5G !== 'undefined') {
      boxes.push({ minX: ps5G.position.x - 1.35, maxX: ps5G.position.x + 1.35, minZ: ps5G.position.z - 1.15, maxZ: ps5G.position.z - 0.45 });
      boxes.push({ minX: ps5G.position.x - 1.0, maxX: ps5G.position.x + 1.0, minZ: ps5G.position.z + 0.75, maxZ: ps5G.position.z + 1.35 });
    }
    if (typeof srvG !== 'undefined') boxes.push({ minX: srvG.position.x - 0.45, maxX: srvG.position.x + 0.45, minZ: srvG.position.z - 0.55, maxZ: srvG.position.z + 0.55 });
    if (typeof shelfG !== 'undefined') boxes.push({ minX: shelfG.position.x - 0.32, maxX: shelfG.position.x + 0.32, minZ: shelfG.position.z - 0.72, maxZ: shelfG.position.z + 0.72 });
    return boxes;
  }
  function hitsAny(x, z, boxes) {
    if (x < roomDims.minX + 0.55 || x > roomDims.maxX - 0.55 || z < roomDims.minZ + 0.55 || z > roomDims.maxZ - 0.55) return true;
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (x + PLAYER_R > b.minX && x - PLAYER_R < b.maxX && z + PLAYER_R > b.minZ && z - PLAYER_R < b.maxZ) return true;
    }
    return false;
  }
  function resolvePlayerMove(ox, oz, tx, tz) {
    const boxes = getColliders();
    let rx = THREE.MathUtils.clamp(tx, roomDims.minX + 0.55, roomDims.maxX - 0.55);
    let rz = THREE.MathUtils.clamp(tz, roomDims.minZ + 0.55, roomDims.maxZ - 0.55);
    if (!hitsAny(rx, rz, boxes)) return { x: rx, z: rz };
    // Smooth wall-sliding: try X alone, then Z alone
    if (!hitsAny(rx, oz, boxes)) return { x: rx, z: oz };
    if (!hitsAny(ox, rz, boxes)) return { x: ox, z: rz };
    return { x: ox, z: oz };
  }

  const onKeyDown = e => {
    if (!playMode || !running) return;
    const tag = (document.activeElement && document.activeElement.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || document.activeElement?.isContentEditable) return;
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      keysDown.add(k); e.preventDefault();
    } else if (k === 'e' && nearAgentName && callbacks.onInteractAgent) {
      e.preventDefault(); callbacks.onInteractAgent(nearAgentName);
    }
  };
  const onKeyUp = e => { keysDown.delete(e.key.toLowerCase()); };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  function buildHumanPlayer(name, isMe) {
    const pal = PALETTE[hashIdx(name) % PALETTE.length];
    const root = new THREE.Group();
    const shirtCol = isMe ? 0x10b981 : pal.shirt;
    const accentCol = isMe ? 0x34d399 : 0x38bdf8;
    const body = new THREE.Group(); root.add(body);
    const legMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
    const lLeg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.56, 0.16), legMat); lLeg.position.set(-0.11, 0.28, 0); body.add(lLeg);
    const rLeg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.56, 0.16), legMat); rLeg.position.set(0.11, 0.28, 0); body.add(rLeg);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.58, 0.26), new THREE.MeshStandardMaterial({ color: shirtCol, roughness: 0.5 }));
    torso.position.set(0, 0.85, 0); torso.castShadow = true; body.add(torso);
    const armMat = new THREE.MeshStandardMaterial({ color: shirtCol, roughness: 0.55 });
    const lArm = new THREE.Group(); lArm.position.set(-0.30, 1.08, 0);
    lArm.add(new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.48, 0.13), armMat).translateY(-0.2)); body.add(lArm);
    const rArm = new THREE.Group(); rArm.position.set(0.30, 1.08, 0);
    rArm.add(new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.48, 0.13), armMat).translateY(-0.2)); body.add(rArm);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.38), new THREE.MeshStandardMaterial({ color: pal.skin, roughness: 0.6 }));
    head.position.set(0, 1.36, 0); head.castShadow = true; body.add(head);
    // Stylish headphones / cap
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 6, 16, Math.PI), new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.4 }));
    band.position.set(0, 1.41, 0); body.add(band);
    [-0.21, 0.21].forEach(ex => {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 10), new THREE.MeshStandardMaterial({ color: accentCol, emissive: accentCol, emissiveIntensity: 0.35 }));
      cup.rotation.z = Math.PI / 2; cup.position.set(ex, 1.36, 0); body.add(cup);
    });
    // Glowing foot ring
    const footRing = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.46, 24), new THREE.MeshBasicMaterial({ color: accentCol, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }));
    footRing.rotation.x = -Math.PI / 2; footRing.position.y = 0.03; root.add(footRing);
    // Green Voice Speaking Halo (hidden unless speaking in Call)
    const speakHalo = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.38, 24), new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }));
    speakHalo.rotation.x = -Math.PI / 2; speakHalo.position.y = 1.72; speakHalo.visible = false; root.add(speakHalo);

    const labelEl = document.createElement('div');
    labelEl.className = 'o3d-lbl';
    labelEl.innerHTML = `<div class="o3d-tag" style="border-color:${isMe ? 'rgba(16,185,129,0.5)' : 'rgba(34,211,238,0.45)'};background:rgba(16,19,27,0.84);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);color:#f1f5f9"><span class="o3d-dot" style="background:${isMe ? '#10b981' : '#22d3ee'}"></span><b class="o3d-nm"></b><span class="o3d-vst" style="color:#10b981;display:none"> · Call</span></div>`;
    labelEl.querySelector('.o3d-nm').textContent = `${name}${isMe ? ' (Bạn)' : ''}`;
    labelsLayer.appendChild(labelEl);
    scene.add(root);
    return {
      name, isMe, root, lLeg, rLeg, lArm, rArm, speakHalo, footRing, labelEl,
      vstEl: labelEl.querySelector('.o3d-vst'),
      tx: 0, tz: 3.5, tyaw: 0, walking: false, animT: 0
    };
  }

  function destroyPlayer(p) {
    if (!p) return;
    scene.remove(p.root);
    if (p.labelEl && p.labelEl.parentNode) p.labelEl.remove();
  }

  function setPlayMode(on, name) {
    const next = !!on;
    if (name) myPlayerName = String(name).slice(0, 24);
    if (next === playMode) return;
    playMode = next;
    keysDown.clear(); joyVec.x = 0; joyVec.z = 0; joyKnob.style.transform = 'translate(0,0)';
    joyZone.style.display = playMode ? 'block' : 'none'; joyWrap.style.display = 'none'; joyWrap.style.opacity = '0';
    joyCue.style.opacity = '1'; joyCue.style.transform = 'translateY(0)';
    if (playMode) {
      if (editMode) setEditMode(false);
      if (!myPlayer) {
        myPlayer = buildHumanPlayer(myPlayerName, true);
        myPlayer.root.position.set(0, 0, Math.min(roomDims.maxZ - 2.0, 3.8));
      }
      // Position camera comfortably behind player
      controls.target.set(myPlayer.root.position.x, 1.15, myPlayer.root.position.z);
      camera.position.set(myPlayer.root.position.x, 4.6, myPlayer.root.position.z + 5.8);
      controls.update();
      if (callbacks.onPlayerMove) callbacks.onPlayerMove({ x: myPlayer.root.position.x, z: myPlayer.root.position.z, yaw: myPlayer.root.rotation.y, walking: false, playing: true });
    } else {
      playHint.style.opacity = '0'; playHint.style.transform = 'translate(-50%,6px)'; playHint.style.display = 'none'; nearAgentName = '';
      if (myPlayer) { destroyPlayer(myPlayer); myPlayer = null; }
      if (callbacks.onPlayerMove) callbacks.onPlayerMove({ playing: false });
    }
  }

  function updateRemotePlayer(name, data) {
    if (!name || (playMode && name === myPlayerName)) return;
    let p = remotePlayers.get(name);
    if (!p) {
      p = buildHumanPlayer(name, false);
      p.root.position.set(data.x || 0, 0, data.z || 0);
      p.root.rotation.y = data.yaw || 0;
      remotePlayers.set(name, p);
    }
    p.tx = Number(data.x) || 0;
    p.tz = Number(data.z) || 0;
    p.tyaw = Number(data.yaw) || 0;
    p.walking = !!data.walking;
  }

  function removeRemotePlayer(name) {
    const p = remotePlayers.get(name);
    if (p) { destroyPlayer(p); remotePlayers.delete(name); }
  }

  function syncRemotePlayers(mapObj) {
    const valid = new Set();
    if (mapObj && typeof mapObj === 'object') {
      for (const [u, d] of Object.entries(mapObj)) {
        if (playMode && u === myPlayerName) continue;
        valid.add(u);
        updateRemotePlayer(u, d);
      }
    }
    for (const u of [...remotePlayers.keys()]) {
      if (!valid.has(u)) removeRemotePlayer(u);
    }
  }

  function setVoiceSpeaking(voiceList) {
    voiceSpeakingMap.clear();
    if (Array.isArray(voiceList)) {
      for (const v of voiceList) {
        if (v && v.user) voiceSpeakingMap.set(v.user, { muted: !!v.muted, speaking: !!v.speaking });
      }
    }
  }

  function step() {
    if (!running) return;
    rafId = requestAnimationFrame(step);
    const now = performance.now(), dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;

    // 1. Smoothly expand office (both X and Z) & meeting room
    let roomChanged = false;
    [['minX', 'tMinX'], ['maxX', 'tMaxX'], ['minZ', 'tMinZ'], ['maxZ', 'tMaxZ']].forEach(([k, tk]) => {
      if (Math.abs(roomDims[k] - roomDims[tk]) > 0.02) { roomDims[k] = THREE.MathUtils.lerp(roomDims[k], roomDims[tk], Math.min(1, dt * 4)); roomChanged = true; }
    });
    if (Math.abs(meetDims.maxX - meetDims.tMaxX) > 0.02) { meetDims.maxX = THREE.MathUtils.lerp(meetDims.maxX, meetDims.tMaxX, Math.min(1, dt * 4)); roomChanged = true; }
    if (roomChanged) applyRoomGeometry();

    // 2. Sky-drop desks + White smoke puffs
    for (const d of desks) {
      if (d.dropY > 0) {
        d.dropVel += 28 * dt; d.dropY -= d.dropVel * dt;
        if (d.dropY <= 0) { d.dropY = 0; if (Math.abs(d.dropVel) > 3.5) { d.dropVel = -d.dropVel * 0.28; d.dropY = 0.01; } else d.dropVel = 0; }
        d.group.position.y = d.dropY;
      }
      if (d.ring) { d.ring.scale.addScalar(dt * 1.6); d.ring.material.opacity -= dt * 0.9; if (d.ring.material.opacity <= 0) { scene.remove(d.ring); d.ring = null; } }
    }
    for (let i = smokePuffs.length - 1; i >= 0; i--) {
      const sp = smokePuffs[i]; sp.life -= dt;
      sp.mesh.position.x += sp.vx * dt; sp.mesh.position.y += sp.vy * dt; sp.mesh.position.z += sp.vz * dt;
      sp.mesh.scale.addScalar(dt * 0.9); sp.mesh.material.opacity = Math.max(0, sp.life * 0.65);
      if (sp.life <= 0) { scene.remove(sp.mesh); smokePuffs.splice(i, 1); }
    }

    // 3. Smart wall fade + AC + Wall clock + Meeting door
    const cam = camera.position;
    const fades = { front: cam.z > roomDims.maxZ - 0.2 ? 0.1 : 1, back: cam.z < roomDims.minZ + 0.2 ? 0.1 : 1, right: cam.x > roomDims.maxX - 0.2 ? 0.1 : 1, left: cam.x < roomDims.minX + 0.2 ? 0.1 : 1 };
    for (const [k, mats] of Object.entries(wallFade)) for (const m of mats) { m.opacity = THREE.MathUtils.lerp(m.opacity, fades[k], Math.min(1, dt * 8)); m.depthWrite = m.opacity > 0.65; }
    acFlap.rotation.x = 0.55 + Math.sin(now * 0.0018) * 0.35;
    if (srvLeds.length) srvLeds.forEach((lm, idx) => { lm.color.setHex(((Math.floor(now / 350) + idx) % 3 === 0) ? 0x22c55e : 0x0ea5e9); });
    const ap = acAir.geometry.attributes.position;
    for (let i = 0; i < ap.count; i++) {
      let pz = ap.getZ(i) + dt * 0.8, py = ap.getY(i) - dt * 0.32;
      if (pz > -4.6 || py < 1.8) { pz = -7.0; py = 3.15; }
      ap.setZ(i, pz); ap.setY(i, py);
    }
    ap.needsUpdate = true;
    const dNow = new Date(), sc = dNow.getSeconds(), mn = dNow.getMinutes() + sc / 60, hr = (dNow.getHours() % 12) + mn / 60;
    sHand.rotation.z = -(sc / 60) * Math.PI * 2; mHand.rotation.z = -(mn / 60) * Math.PI * 2; hHand.rotation.z = -(hr / 12) * Math.PI * 2;

    let nearDoor = false;
    for (const ag of agents.values()) if (Math.hypot(ag.root.position.x - 2.6, ag.root.position.z + 2.2) < 2.2) { nearDoor = true; break; }
    meetDoorAngle = THREE.MathUtils.lerp(meetDoorAngle, nearDoor ? -Math.PI * 0.48 : 0, Math.min(1, dt * 6));
    meetDoorPivot.rotation.y = meetDoorAngle;

    // 4. Animate Pets (Cat & Dog)
    for (const pt of pets) {
      pt.t += dt; pt.tailPivot.rotation.y = Math.sin(pt.t * (pt.kind === 'dog' ? 12 : 5)) * 0.45;
      const dx = pt.tx - pt.g.position.x, dz = pt.tz - pt.g.position.z, dist = Math.hypot(dx, dz);
      if (dist < 0.12) {
        pt.wait -= dt;
        pt.legs.forEach(l => l.rotation.x = 0);
        if (pt.wait <= 0) {
          pt.tx = THREE.MathUtils.randFloat(roomDims.minX + 1.5, 2.0);
          pt.tz = THREE.MathUtils.randFloat(-2.5, roomDims.maxZ - 1.5);
          pt.wait = 2 + Math.random() * 4;
        }
      } else {
        const sp = Math.min(dist, (pt.kind === 'dog' ? 1.55 : 1.15) * dt);
        pt.g.position.x += (dx / dist) * sp; pt.g.position.z += (dz / dist) * sp;
        pt.g.rotation.y = lerpAngle(pt.g.rotation.y, Math.atan2(dx, dz), Math.min(1, dt * 8));
        const sw = Math.sin(pt.t * 12) * 0.45;
        pt.legs[0].rotation.x = sw; pt.legs[1].rotation.x = -sw; pt.legs[2].rotation.x = -sw; pt.legs[3].rotation.x = sw;
      }
    }

    // 5. Animate Agents
    let anyonePouring = false, anyonePs5 = false, anyoneChess = false, anyoneCards = false;
    for (const ag of agents.values()) {
      ag.animT += dt;
      if (ag.bubTimer > 0) { ag.bubTimer -= dt; if (ag.bubTimer <= 0) ag.bubEl.classList.add('hide'); }
      ag.pad.visible = ag.mode === 'ps5'; ag.cardFan.visible = ag.mode === 'cards';
      if (ag.mode === 'walk') {
        const dx = ag.targetPos.x - ag.root.position.x, dz = ag.targetPos.z - ag.root.position.z, dist = Math.hypot(dx, dz);
        if (dist < 0.09) {
          ag.root.position.copy(ag.targetPos); ag.mode = ag.nextMode;
          ag.sit = ['desk_work', 'desk_idle', 'sip', 'meeting', 'chess', 'cards', 'ps5'].includes(ag.mode);
          if (ag.mode === 'pour_coffee') { ag.timer = 3.2; ag.statusLabel = 'Đang rót cà phê…'; }
          else if (ag.mode === 'desk_work' || ag.mode === 'desk_idle') { ag.cupInHand = false; ag.timer = 28 + Math.random() * 22; }
          else ag.timer = 10 + Math.random() * 7;
        } else {
          const sp = Math.min(dist, 2.35 * dt);
          ag.root.position.x += (dx / dist) * sp; ag.root.position.z += (dz / dist) * sp;
          ag.root.rotation.y = lerpAngle(ag.root.rotation.y, Math.atan2(dx, dz), Math.min(1, dt * 10));
        }
        const sw = Math.sin(ag.animT * 10) * 0.65;
        ag.leftLeg.rotation.x = sw; ag.rightLeg.rotation.x = -sw;
        ag.leftArm.rotation.x = -sw * 0.7; ag.rightArm.rotation.x = ag.cupInHand ? -0.9 : sw * 0.7;
        ag.body.position.y = Math.abs(Math.sin(ag.animT * 10)) * 0.05;
      } else {
        ag.root.rotation.y = lerpAngle(ag.root.rotation.y, ag.targetYaw, Math.min(1, dt * 7));
        ag.body.position.y = THREE.MathUtils.lerp(ag.body.position.y, ag.sit ? -0.24 : 0, Math.min(1, dt * 8));
        ag.leftLeg.rotation.x = THREE.MathUtils.lerp(ag.leftLeg.rotation.x, ag.sit ? -1.35 : 0, Math.min(1, dt * 8));
        ag.rightLeg.rotation.x = THREE.MathUtils.lerp(ag.rightLeg.rotation.x, ag.sit ? -1.35 : 0, Math.min(1, dt * 8));
        if (ag.mode === 'desk_work') {
          ag.leftArm.rotation.x = -1.05 + Math.sin(ag.animT * 17) * 0.14; ag.rightArm.rotation.x = -1.05 + Math.cos(ag.animT * 17) * 0.14;
          ag.sipTimer -= dt; if (ag.sipTimer <= 0 && ag.coffeeLevel > 0.08) { ag.mode = 'sip'; ag.timer = 2.2; ag.sipTimer = 14 + Math.random() * 10; }
        } else if (ag.mode === 'sip') {
          ag.cupInHand = true; ag.rightArm.rotation.x = THREE.MathUtils.lerp(ag.rightArm.rotation.x, -2.05, Math.min(1, dt * 8)); ag.leftArm.rotation.x = -0.7;
          ag.coffeeLevel = Math.max(0, ag.coffeeLevel - dt * 0.14); updateCupVisual(ag);
          ag.timer -= dt; if (ag.timer <= 0) { ag.cupInHand = false; ag.mode = ag.busy ? 'desk_work' : 'desk_idle'; ag.statusLabel = ag.busy ? 'Đang làm việc' : 'Rảnh'; }
        } else if (ag.mode === 'pour_coffee') {
          anyonePouring = true; ag.cupInHand = true; ag.rightArm.rotation.x = -1.1; ag.leftArm.rotation.x = -0.3;
          ag.coffeeLevel = Math.min(1, ag.coffeeLevel + dt * 0.34); updateCupVisual(ag);
          ag.timer -= dt; if (ag.timer <= 0) { showBubble(ag, 'Đầy cốc cà phê rồi, về bàn thôi!', 3); moveAgentTo(ag, ag.desk.seatPos, ag.desk.yaw, ag.busy ? 'desk_work' : 'desk_idle', 'Cầm cà phê về bàn'); }
        } else if (ag.mode === 'meeting') {
          ag.leftArm.rotation.x = -0.8 + Math.sin(ag.animT * (ag.busy ? 6 : 2)) * (ag.busy ? 0.28 : 0.06);
          ag.rightArm.rotation.x = -0.8 + Math.cos(ag.animT * (ag.busy ? 6 : 2)) * (ag.busy ? 0.28 : 0.06);
        } else if (ag.mode === 'chess') { anyoneChess = true; ag.rightArm.rotation.x = -1.0 + Math.sin(ag.animT * 3.5) * 0.32; ag.leftArm.rotation.x = -0.8; ag.timer -= dt; if (ag.timer <= 0) pickIdleActivity(ag); }
        else if (ag.mode === 'cards') { anyoneCards = true; ag.leftArm.rotation.x = -1.15; ag.rightArm.rotation.x = -0.95 + Math.sin(ag.animT * 5) * 0.35; ag.timer -= dt; if (ag.timer <= 0) pickIdleActivity(ag); }
        else if (ag.mode === 'ps5') { anyonePs5 = true; ag.leftArm.rotation.x = -1.1 + Math.sin(ag.animT * 9) * 0.12; ag.rightArm.rotation.x = -1.1 + Math.cos(ag.animT * 9) * 0.12; ag.timer -= dt; if (ag.timer <= 0) pickIdleActivity(ag); }
        else { ag.leftArm.rotation.x = -0.5 + Math.sin(ag.animT * 2) * 0.06; ag.rightArm.rotation.x = -0.5 + Math.cos(ag.animT * 2) * 0.06; ag.timer -= dt; if (ag.timer <= 0) pickIdleActivity(ag); }
      }
      if (ag.cupInHand) { const hp = new THREE.Vector3(0, -0.46, 0.12); ag.rightArm.localToWorld(hp); ag.cup.group.position.copy(hp); }
      else { ag.cup.group.position.set(ag.desk.cupDeskPos.x, ag.desk.cupDeskPos.y + ag.desk.dropY, ag.desk.cupDeskPos.z); }
      ag.stEl.textContent = ' · ' + ag.statusLabel;
    }

    coffeeStream.visible = anyonePouring;
    if (anyoneChess && chessPieces.length) { const pc = chessPieces[Math.floor(now / 1800) % chessPieces.length]; pc.position.x = Math.sin(now * 0.002) * 0.24; pc.position.y = 0.805 + Math.abs(Math.sin(now * 0.005)) * 0.09; }
    if (anyoneCards) { flyingCard.position.x = Math.sin(now * 0.005) * 0.2; flyingCard.rotation.y = now * 0.004; }
    if (anyonePs5 && (++ps5Frame % 4 === 0)) {
      ps5TvCtx.fillStyle = '#090d1e'; ps5TvCtx.fillRect(0, 0, 256, 144);
      ps5TvCtx.fillStyle = '#38bdf8'; ps5TvCtx.fillRect((now * 0.08) % 230, 88, 28, 14);
      ps5TvCtx.fillStyle = '#f43f5e'; ps5TvCtx.fillRect(256 - ((now * 0.12) % 256), 48, 22, 22);
      ps5TvCtx.fillStyle = '#a855f7'; ps5TvCtx.font = 'bold 14px monospace'; ps5TvCtx.fillText('PS5 LIVE', 12, 22);
      ps5TvTex.needsUpdate = true;
    }

    // Update Local Playable Avatar
    if (playMode && myPlayer) {
      let ix = joyVec.x, iz = joyVec.z;
      if (keysDown.has('w') || keysDown.has('arrowup')) iz -= 1;
      if (keysDown.has('s') || keysDown.has('arrowdown')) iz += 1;
      if (keysDown.has('a') || keysDown.has('arrowleft')) ix -= 1;
      if (keysDown.has('d') || keysDown.has('arrowright')) ix += 1;
      const ilen = Math.hypot(ix, iz);
      const isWalking = ilen > 0.05;
      if (isWalking) {
        const fwd = new THREE.Vector3();
        camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
        const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
        const move = new THREE.Vector3().addScaledVector(right, ix / Math.max(1, ilen)).addScaledVector(fwd, -iz / Math.max(1, ilen));
        const spd = 4.2 * Math.min(1, ilen) * dt;
        const resPos = resolvePlayerMove(myPlayer.root.position.x, myPlayer.root.position.z, myPlayer.root.position.x + move.x * spd, myPlayer.root.position.z + move.z * spd);
        const nx = resPos.x, nz = resPos.z;
        const dx = nx - myPlayer.root.position.x, dz = nz - myPlayer.root.position.z;
        myPlayer.root.position.x = nx; myPlayer.root.position.z = nz;
        camera.position.x += dx; camera.position.z += dz;
        controls.target.x += dx; controls.target.z += dz;
        const targetYaw = Math.atan2(move.x, move.z);
        let diff = targetYaw - myPlayer.root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        myPlayer.root.rotation.y += diff * Math.min(1, dt * 12);
        myPlayer.animT += dt * 9.5;
        const sw = Math.sin(myPlayer.animT) * 0.65;
        myPlayer.lLeg.rotation.x = sw; myPlayer.rLeg.rotation.x = -sw;
        myPlayer.lArm.rotation.x = -sw * 0.7; myPlayer.rArm.rotation.x = sw * 0.7;
      } else {
        myPlayer.lLeg.rotation.x *= 0.82; myPlayer.rLeg.rotation.x *= 0.82;
        myPlayer.lArm.rotation.x *= 0.82; myPlayer.rArm.rotation.x *= 0.82;
      }
      // Keep controls target gently anchored to player
      const tx = myPlayer.root.position.x, tz = myPlayer.root.position.z;
      controls.target.x = THREE.MathUtils.lerp(controls.target.x, tx, Math.min(1, dt * 8));
      controls.target.z = THREE.MathUtils.lerp(controls.target.z, tz, Math.min(1, dt * 8));
      controls.target.y = THREE.MathUtils.lerp(controls.target.y, 1.15, Math.min(1, dt * 8));

      // Emit position to multiplayer room (~10Hz)
      if (callbacks.onPlayerMove && (now - lastPosEmit > 95) && (isWalking || lastWasWalking)) {
        lastPosEmit = now; lastWasWalking = isWalking;
        callbacks.onPlayerMove({ x: +tx.toFixed(2), z: +tz.toFixed(2), yaw: +myPlayer.root.rotation.y.toFixed(2), walking: isWalking, playing: true });
      }

      // Check proximity to nearest AI for quick @mention interaction
      let bestAg = '', bestD = 2.75;
      for (const ag of agents.values()) {
        const d = Math.hypot(ag.root.position.x - tx, ag.root.position.z - tz);
        if (d < bestD) { bestD = d; bestAg = ag.name; }
      }
      if (bestAg !== nearAgentName) {
        nearAgentName = bestAg;
        if (nearAgentName) {
          playHintTxt.textContent = `Nhắn nhanh @${nearAgentName}`;
          playHint.style.display = 'inline-flex';
          if (prefersReducedMotion) {
            playHint.style.opacity = '1';
            playHint.style.transform = 'translate(-50%,0)';
          } else {
            playHint.style.opacity = '0';
            playHint.style.transform = 'translate(-50%,6px)';
            requestAnimationFrame(() => {
              if (nearAgentName) {
                playHint.style.opacity = '1';
                playHint.style.transform = 'translate(-50%,0)';
              }
            });
          }
        } else {
          playHint.style.opacity = '0';
          playHint.style.transform = 'translate(-50%,6px)';
          playHint.style.display = 'none';
        }
      }
    }

    // Update Remote Multiplayer Avatars & Voice Speaking Halos
    const allHumans = [];
    if (myPlayer) allHumans.push(myPlayer);
    for (const p of remotePlayers.values()) {
      p.root.position.x = THREE.MathUtils.lerp(p.root.position.x, p.tx, Math.min(1, dt * 10));
      p.root.position.z = THREE.MathUtils.lerp(p.root.position.z, p.tz, Math.min(1, dt * 10));
      let diff = p.tyaw - p.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.root.rotation.y += diff * Math.min(1, dt * 10);
      if (p.walking) {
        p.animT += dt * 9.5;
        const sw = Math.sin(p.animT) * 0.65;
        p.lLeg.rotation.x = sw; p.rLeg.rotation.x = -sw;
        p.lArm.rotation.x = -sw * 0.7; p.rArm.rotation.x = sw * 0.7;
      } else {
        p.lLeg.rotation.x *= 0.82; p.rLeg.rotation.x *= 0.82;
        p.lArm.rotation.x *= 0.82; p.rArm.rotation.x *= 0.82;
      }
      allHumans.push(p);
    }
    for (const p of allHumans) {
      const vs = voiceSpeakingMap.get(p.name);
      const inCall = !!vs, spk = !!(vs && vs.speaking && !vs.muted);
      p.vstEl.style.display = inCall ? 'inline' : 'none';
      p.vstEl.textContent = spk ? ' · Đang nói' : (vs && vs.muted ? ' · Tắt mic' : ' · Call');
      p.vstEl.style.color = spk ? '#10b981' : (vs && vs.muted ? '#ef4444' : '#22d3ee');
      p.speakHalo.visible = spk;
      if (spk) { const scH = 1 + Math.sin(now * 0.014) * 0.18; p.speakHalo.scale.set(scH, scH, 1); }
    }

    controls.update();
    renderer.render(scene, camera);

    // Project labels + Edit Popover
    const rect = renderer.domElement.getBoundingClientRect(), hw = rect.width / 2, hh = rect.height / 2, v = new THREE.Vector3();
    for (const ag of agents.values()) {
      const distCam = camera.position.distanceTo(ag.root.position);
      ag.stEl.style.display = distCam < 13.5 ? 'inline' : 'none';
      const sc = distCam > 22 ? 0.78 : (distCam > 15 ? 0.88 : 1);
      v.copy(ag.root.position); v.y += ag.sit ? 1.72 : 1.98; v.project(camera);
      if (v.z > 1) ag.labelEl.style.opacity = '0';
      else { ag.labelEl.style.opacity = '1'; ag.labelEl.style.transform = `translate(-50%,-100%) translate(${(v.x * hw + hw).toFixed(1)}px,${(-v.y * hh + hh).toFixed(1)}px) scale(${sc})`; }
    }
    for (const p of allHumans) {
      v.copy(p.root.position); v.y += 2.02; v.project(camera);
      if (v.z > 1) p.labelEl.style.opacity = '0';
      else { p.labelEl.style.opacity = '1'; p.labelEl.style.transform = `translate(-50%,-100%) translate(${(v.x * hw + hw).toFixed(1)}px,${(-v.y * hh + hh).toFixed(1)}px)`; }
    }
    if (editMode && selectedMovable) {
      v.copy(selectedMovable.group.position); v.y += 1.65; v.project(camera);
      editPop.style.left = (v.x * hw + hw).toFixed(1) + 'px';
      editPop.style.top = (-v.y * hh + hh).toFixed(1) + 'px';
    }
  }

  function resize() {
    const w = Math.max(1, container.clientWidth), h = Math.max(1, container.clientHeight);
    camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h);
  }
  function zoomBy(factor) {
    const off = camera.position.clone().sub(controls.target);
    off.setLength(THREE.MathUtils.clamp(off.length() * factor, controls.minDistance, controls.maxDistance));
    camera.position.copy(controls.target).add(off); controls.update();
  }
  function setEditMode(on) {
    editMode = !!on;
    if (!editMode) { selectedMovable = null; moveActive = false; draggingMove = false; controls.enabled = true; }
    renderEditPop();
  }

  return {
    start() { if (!running) { running = true; lastT = performance.now(); resize(); step(); } },
    stop() { running = false; if (rafId) cancelAnimationFrame(rafId); },
    resize, zoomBy, syncState, notifyChat, setEditMode, setPlayMode, updateRemotePlayer, removeRemotePlayer, syncRemotePlayers, setVoiceSpeaking, isPlayMode: () => playMode
  };
}
