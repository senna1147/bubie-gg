import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// Official Bubie palette (from bubie-mod / bubie.gg)
const PALETTE = {
  SH0: '#FFF9EE', // ivory highlight
  SH1: '#F3E7D5', // ivory base
  SH2: '#DDCBB2', // ivory mid-shadow
  SH3: '#BFA586', // ivory deep shadow & vents
  L1: '#F7EEE1',  // limb light
  L2: '#E2D2BC',  // limb shadow
  G0: '#FFE6B0',  // amber phosphor core
  G1: '#F4BF69',  // amber phosphor mid
  G2: '#C98F3A',  // amber phosphor deep
  C0: '#4C4547',  // hoodie highlight
  C1: '#38333A',  // hoodie base
  C2: '#29252B',  // hoodie shadow
  C3: '#736B6C',  // hoodie drawstrings
  C4: '#1B181E',  // hoodie deepest
  SCREEN: '#242024',
  SCREEN_DEEP: '#171419',
  SCREEN_HI: '#3A3540',
};

// Official 30x15 CRT face parts (extracted pixel-for-pixel from bubie-mod textures/face_parts)
const FACE_PARTS = {
  eyes_dots: [
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '.......11............11.......',
    '......1111..........1111......',
    '......1111..........1111......',
    '.......11............11.......',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
  ],
  eyes_closed: [
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '......1111..........1111......',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
  ],
  eyes_happy: [
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '.......11............11.......',
    '......1..1..........1..1......',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
  ],
  mouth_neutral: [
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '............111111............',
    '..............................',
    '..............................',
    '..............................',
  ],
  mouth_smile: [
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '............1....1............',
    '.............1111.............',
    '..............................',
    '..............................',
  ],
};

class PixelSurface {
  constructor(width, height, fill = '#000000') {
    this.width = width;
    this.height = height;
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;
    this.ctx = this.canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    this.rect(0, 0, width, height, fill);
  }

  rect(x, y, w, h, color) {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(x, y, w, h);
    return this;
  }

  px(x, y, color) {
    return this.rect(x, y, 1, 1, color);
  }

  grid(x, y, rows, map) {
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      for (let c = 0; c < row.length; c++) {
        const color = map[row[c]];
        if (color) this.px(x + c, y + r, color);
      }
    }
    return this;
  }

  toMaterial(options = {}) {
    const texture = new THREE.CanvasTexture(this.canvas);
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.generateMipmaps = false;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;

    return new THREE.MeshStandardMaterial({
      map: texture,
      roughness: 0.78,
      metalness: 0.04,
      ...options,
    });
  }
}

function makeBox(w, h, d, faces, materialOpts = {}) {
  // Three.js BoxGeometry material order: [+X (left), -X (right), +Y (top), -Y (bottom), +Z (front), -Z (back)]
  const materials = [
    faces.left.toMaterial(materialOpts),
    faces.right.toMaterial(materialOpts),
    faces.top.toMaterial(materialOpts),
    faces.bottom.toMaterial(materialOpts),
    faces.front.toMaterial(materialOpts),
    faces.back.toMaterial(materialOpts),
  ];
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), materials);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createCrtDisplay() {
  const virtualW = 30;
  const virtualH = 15;
  const scale = 10;
  const width = virtualW * scale;
  const height = virtualH * scale;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;

  const material = new THREE.MeshBasicMaterial({
    map: texture,
    toneMapped: false,
  });

  function drawFaceLayer(rows, brightBoost = 0) {
    // Soft amber phosphor halo pass
    ctx.fillStyle = `rgba(244, 191, 105, ${Math.min(0.45, 0.24 + brightBoost * 0.25)})`;
    for (let y = 0; y < virtualH; y++) {
      const row = rows[y];
      for (let x = 0; x < virtualW; x++) {
        if (row[x] === '1') {
          ctx.fillRect(x * scale - 4, y * scale - 4, scale + 8, scale + 8);
        }
      }
    }

    // Crisp pixel pass
    for (let y = 0; y < virtualH; y++) {
      const row = rows[y];
      for (let x = 0; x < virtualW; x++) {
        if (row[x] === '1') {
          ctx.fillStyle = brightBoost > 0.45 ? '#FFF6DC' : PALETTE.G0;
          ctx.fillRect(x * scale, y * scale, scale, scale);
          ctx.fillStyle = brightBoost > 0.45 ? '#FFE6B0' : PALETTE.G1;
          ctx.fillRect(x * scale, y * scale + Math.floor(scale * 0.5), scale, Math.ceil(scale * 0.5));
        }
      }
    }
  }

  function drawFace(eyesKey, mouthKey, brightBoost = 0) {
    drawFaceLayer(FACE_PARTS[eyesKey], brightBoost);
    drawFaceLayer(FACE_PARTS[mouthKey], brightBoost);
  }

  function drawGlassOverlay(elapsed) {
    // Inner bezel depth shadow (top and left edges, matching Bubie's pixel texture)
    ctx.fillStyle = 'rgba(10, 8, 12, 0.58)';
    ctx.fillRect(0, 0, width, scale);
    ctx.fillRect(0, 0, scale, height);

    // Subtle CRT corner vignette
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      height * 0.22,
      width * 0.5,
      height * 0.5,
      width * 0.62
    );
    grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(1, 'rgba(8, 6, 10, 0.45)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Subtle scanlines
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    for (let y = 0; y < height; y += 3) {
      ctx.fillRect(0, y, width, 1);
    }

    // Slow traveling CRT refresh beam
    const beamY = ((elapsed * 26) % (height + 40)) - 20;
    const beam = ctx.createLinearGradient(0, beamY - 12, 0, beamY + 12);
    beam.addColorStop(0, 'rgba(255, 230, 176, 0)');
    beam.addColorStop(0.5, 'rgba(255, 230, 176, 0.065)');
    beam.addColorStop(1, 'rgba(255, 230, 176, 0)');
    ctx.fillStyle = beam;
    ctx.fillRect(0, beamY - 12, width, 24);

    // Signature top-right pixel screen reflection (from gen_textures.py)
    ctx.fillStyle = 'rgba(255, 249, 238, 0.08)';
    ctx.fillRect(width - scale * 4, scale * 1.5, scale * 2.5, scale * 1.2);
    ctx.fillRect(width - scale * 2.7, scale * 2.7, scale * 1.2, scale * 1.2);
  }

  function update(elapsed, { pulse = 0, happy = false } = {}) {
    // Deep CRT phosphor backdrop
    ctx.fillStyle = '#181418';
    ctx.fillRect(0, 0, width, height);

    // Faint warm phosphor ambient wash when powered on
    if (elapsed > 0.35) {
      const wash = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        4,
        width * 0.5,
        height * 0.5,
        width * 0.58
      );
      wash.addColorStop(0, `rgba(244, 191, 105, ${0.12 + pulse * 0.14})`);
      wash.addColorStop(1, 'rgba(244, 191, 105, 0)');
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, width, height);
    }

    const cy = Math.floor(height / 2);

    // CRT power-on sequence (inspired by LookTextures.crt)
    if (elapsed < 0.16) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(width / 2 - 4, cy - 2, 8, 4);
    } else if (elapsed < 0.36) {
      const p = (elapsed - 0.16) / 0.2;
      const span = Math.max(12, Math.floor(width * p));
      ctx.fillStyle = 'rgba(255, 230, 176, 0.5)';
      ctx.fillRect((width - span) / 2, cy - 4, span, 8);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect((width - span) / 2, cy - 1, span, 3);
    } else if (elapsed < 0.72) {
      const p = (elapsed - 0.36) / 0.36;
      const halfH = Math.max(6, Math.floor((height / 2) * p));
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, cy - halfH, width, halfH * 2);
      ctx.clip();
      drawFace('eyes_dots', 'mouth_neutral', 0.6);
      ctx.restore();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, cy - halfH, width, 3);
      ctx.fillRect(0, cy + halfH - 3, width, 3);
    } else if (elapsed < 0.92) {
      const p = 1 - (elapsed - 0.72) / 0.2;
      ctx.fillStyle = `rgba(244, 191, 105, ${0.26 * p})`;
      ctx.fillRect(0, 0, width, height);
      drawFace('eyes_dots', 'mouth_neutral', p);
    } else {
      const blinkCycle = elapsed % 4.5;
      const blinking = !happy && blinkCycle > 4.35;
      const eyes = happy ? 'eyes_happy' : blinking ? 'eyes_closed' : 'eyes_dots';
      const mouth = happy ? 'mouth_smile' : 'mouth_neutral';
      const flicker = 0.04 * Math.sin(elapsed * 37) * Math.sin(elapsed * 11);
      drawFace(eyes, mouth, Math.max(0, pulse + flicker));
    }

    drawGlassOverlay(elapsed);
    texture.needsUpdate = true;
  }

  update(0);
  return { material, update };
}

function buildBubie(crtDisplay) {
  const root = new THREE.Group();
  const scale = 0.1; // 16 pixel units -> 1.6 world units tall
  root.scale.setScalar(scale);

  // --- Head: 12 x 8 x 8 CRT casing (pivot at y = 8, box center at y = 4) ---
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 8, 0);
  root.add(headPivot);

  const headTop = new PixelSurface(12, 8, PALETTE.SH0)
    .rect(0, 0, 12, 1, PALETTE.SH1)
    .rect(0, 7, 12, 1, PALETTE.SH1);

  const headBottom = new PixelSurface(12, 8, PALETTE.SH3);

  const makeHeadSide = () =>
    new PixelSurface(8, 8, PALETTE.SH1)
      .rect(0, 0, 8, 1, PALETTE.SH0)
      .rect(0, 7, 8, 1, PALETTE.SH2)
      .rect(2, 2, 4, 1, PALETTE.SH3)
      .rect(2, 4, 4, 1, PALETTE.SH3);

  const headBack = new PixelSurface(12, 8, PALETTE.SH2)
    .rect(0, 0, 12, 1, PALETTE.SH1)
    .rect(0, 7, 12, 1, PALETTE.SH3);

  const headFront = new PixelSurface(12, 8, PALETTE.SH1)
    .rect(0, 0, 12, 1, PALETTE.SH0)
    .rect(0, 0, 1, 8, PALETTE.SH0)
    .rect(11, 0, 1, 8, PALETTE.SH2)
    .rect(0, 7, 12, 1, PALETTE.SH2)
    .rect(1, 1, 10, 5, PALETTE.SCREEN)
    .rect(1, 1, 10, 1, PALETTE.SCREEN_DEEP)
    .rect(1, 1, 1, 5, PALETTE.SCREEN_DEEP)
    .px(9, 2, PALETTE.SCREEN_HI)
    .px(10, 2, PALETTE.SCREEN_HI)
    .px(9, 3, PALETTE.SCREEN_HI)
    .px(10, 6, PALETTE.G2); // power LED bezel recess

  const headMesh = makeBox(12, 8, 8, {
    left: makeHeadSide(),
    right: makeHeadSide(),
    top: headTop,
    bottom: headBottom,
    front: headFront,
    back: headBack,
  });
  headMesh.position.set(0, 4, 0);
  headPivot.add(headMesh);

  // Glowing CRT Screen plane seated cleanly over the 10x5 front screen recess
  const screenMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 5),
    crtDisplay.material
  );
  screenMesh.position.set(0, 4.5, 4.02);
  headPivot.add(screenMesh);

  // Iconic warm amber power LED button at front-bottom-right (pixel 10, 6)
  const ledMaterial = new THREE.MeshBasicMaterial({
    color: PALETTE.G1,
    toneMapped: false,
  });
  const ledMesh = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.92, 0.12), ledMaterial);
  ledMesh.position.set(4.5, 1.5, 4.02);
  headPivot.add(ledMesh);

  // Subtle warm amber CRT spill light mounted in front of the screen
  const crtLight = new THREE.PointLight(0xf4bf69, 1.8, 4.2, 1.8);
  crtLight.position.set(0, 4.5, 6.2);
  headPivot.add(crtLight);

  // --- CRT Back Tube: 8 x 6 x 3 ---
  const tubeBack = new PixelSurface(8, 6, PALETTE.SH2)
    .rect(0, 0, 8, 1, PALETTE.SH1)
    .rect(2, 2, 4, 1, PALETTE.SH3)
    .rect(2, 4, 4, 1, PALETTE.SH3);

  const tubeMesh = makeBox(8, 6, 3, {
    left: new PixelSurface(3, 6, PALETTE.SH2),
    right: new PixelSurface(3, 6, PALETTE.SH2),
    top: new PixelSurface(8, 3, PALETTE.SH1),
    bottom: new PixelSurface(8, 3, PALETTE.SH3),
    front: new PixelSurface(8, 6, PALETTE.SH2),
    back: tubeBack,
  });
  tubeMesh.position.set(0, 4, -5.5);
  headPivot.add(tubeMesh);

  // --- Torso: 6 x 5 x 4 black hoodie ---
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 3, 0);
  root.add(torsoPivot);

  const torsoFront = new PixelSurface(6, 5, PALETTE.C1).grid(
    0,
    0,
    ['2s22s2', '1s11s1', '111111', '122221', '222222'],
    { '1': PALETTE.C1, '2': PALETTE.C2, s: PALETTE.C3 }
  );

  const makeTorsoSide = (w) =>
    new PixelSurface(w, 5, PALETTE.C1).rect(0, 4, w, 1, PALETTE.C2);

  const torsoMesh = makeBox(
    6,
    5,
    4,
    {
      left: makeTorsoSide(4),
      right: makeTorsoSide(4),
      top: new PixelSurface(6, 4, PALETTE.C0),
      bottom: new PixelSurface(6, 4, PALETTE.C2),
      front: torsoFront,
      back: makeTorsoSide(6),
    },
    { roughness: 0.9, metalness: 0.02 }
  );
  torsoMesh.position.set(0, 2.5, 0);
  torsoPivot.add(torsoMesh);

  // --- Hood lying down the back: 5 x 2 x 2 ---
  const hoodBack = new PixelSurface(5, 2, PALETTE.C1).rect(0, 0, 5, 1, PALETTE.C0);
  const hoodMesh = makeBox(
    5,
    2,
    2,
    {
      left: new PixelSurface(2, 2, PALETTE.C1),
      right: new PixelSurface(2, 2, PALETTE.C1),
      top: new PixelSurface(5, 2, PALETTE.C0),
      bottom: new PixelSurface(5, 2, PALETTE.C2),
      front: new PixelSurface(5, 2, PALETTE.C1),
      back: hoodBack,
    },
    { roughness: 0.9, metalness: 0.02 }
  );
  hoodMesh.position.set(0, 4, -3);
  torsoPivot.add(hoodMesh);

  // --- Arms: 2 x 5 x 2 (black sleeves + cream hands) ---
  const makeArmFace = () =>
    new PixelSurface(2, 5, PALETTE.C1)
      .rect(0, 3, 2, 1, PALETTE.C2)
      .rect(0, 4, 2, 1, PALETTE.L1);

  const buildArm = (xPos, baseZRot) => {
    const pivot = new THREE.Group();
    pivot.position.set(xPos, 7, 0);
    pivot.rotation.z = baseZRot;
    const mesh = makeBox(
      2,
      5,
      2,
      {
        left: makeArmFace(),
        right: makeArmFace(),
        top: new PixelSurface(2, 2, PALETTE.C0),
        bottom: new PixelSurface(2, 2, PALETTE.L2),
        front: makeArmFace(),
        back: makeArmFace(),
      },
      { roughness: 0.85, metalness: 0.02 }
    );
    mesh.position.set(0, -1.5, 0);
    pivot.add(mesh);
    root.add(pivot);
    return pivot;
  };

  const rightArm = buildArm(-4, -0.08);
  const leftArm = buildArm(4, 0.08);

  // --- Legs: 2 x 3 x 2 (cream with ivory feet) ---
  const makeLegFace = (base) =>
    new PixelSurface(2, 3, base).rect(0, 2, 2, 1, PALETTE.SH0);

  const buildLeg = (xPos) => {
    const pivot = new THREE.Group();
    pivot.position.set(xPos, 3, 0);
    const mesh = makeBox(2, 3, 2, {
      left: makeLegFace(PALETTE.L2),
      right: makeLegFace(PALETTE.L2),
      top: new PixelSurface(2, 2, PALETTE.L1),
      bottom: new PixelSurface(2, 2, PALETTE.L2),
      front: makeLegFace(PALETTE.L1),
      back: makeLegFace(PALETTE.L1),
    });
    mesh.position.set(0, -1.5, 0);
    pivot.add(mesh);
    root.add(pivot);
    return pivot;
  };

  const rightLeg = buildLeg(-1.5);
  const leftLeg = buildLeg(1.5);

  return {
    root,
    headPivot,
    torsoPivot,
    rightArm,
    leftArm,
    rightLeg,
    leftLeg,
    crtLight,
    ledMaterial,
  };
}

function createFloorGlow() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    4,
    size / 2,
    size / 2,
    size / 2
  );
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(0.24, 'rgba(0, 0, 0, 0.14)');
  grad.addColorStop(0.48, 'rgba(244, 191, 105, 0.045)');
  grad.addColorStop(0.78, 'rgba(244, 191, 105, 0.012)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 3.2),
    new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
    })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.002;
  return mesh;
}

function createDustMotes() {
  const count = 42;
  const positions = new Float32Array(count * 3);
  const speeds = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 1.4 + Math.random() * 2.8;
    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = 0.2 + Math.random() * 2.6;
    positions[i * 3 + 2] = Math.sin(angle) * radius;
    speeds[i] = 0.15 + Math.random() * 0.25;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const mat = new THREE.PointsMaterial({
    color: PALETTE.G0,
    size: 0.032,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geo, mat);
  return {
    points,
    update(dt) {
      const attr = geo.getAttribute('position');
      for (let i = 0; i < count; i++) {
        let y = attr.getY(i) + speeds[i] * dt * 0.4;
        if (y > 2.9) y = 0.15;
        attr.setY(i, y);
      }
      attr.needsUpdate = true;
      points.rotation.y += dt * 0.04;
    },
  };
}

function init() {
  const container = document.getElementById('scene-root');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(
    36,
    container.clientWidth / container.clientHeight,
    0.1,
    120
  );
  camera.position.set(0, 1.48, 7.2);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  // Studio lighting tailored to Bubie's warm ivory & dark hoodie palette
  const hemiLight = new THREE.HemisphereLight(0xfff5e4, 0x261d19, 0.95);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.9);
  keyLight.position.set(3.2, 5.2, 4.0);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 14;
  keyLight.shadow.camera.left = -2.2;
  keyLight.shadow.camera.right = 2.2;
  keyLight.shadow.camera.top = 2.2;
  keyLight.shadow.camera.bottom = -2.2;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xd9d2e9, 0.55);
  fillLight.position.set(-3.5, 2.2, 2.0);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xf4bf69, 0.85);
  rimLight.position.set(-1.6, 2.6, -3.8);
  scene.add(rimLight);

  // Subtle shadow catcher plane + soft radial contact shadow
  const shadowFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 8),
    new THREE.ShadowMaterial({ opacity: 0.34 })
  );
  shadowFloor.rotation.x = -Math.PI / 2;
  shadowFloor.receiveShadow = true;
  scene.add(shadowFloor);
  scene.add(createFloorGlow());

  const dust = createDustMotes();
  scene.add(dust.points);

  // Build Bubie inside a turntable rig
  const turntable = new THREE.Group();
  turntable.rotation.y = -0.35; // Start at flattering 3/4 portrait angle
  scene.add(turntable);

  const crtDisplay = createCrtDisplay();
  const bubie = buildBubie(crtDisplay);
  turntable.add(bubie.root);

  // OrbitControls for interactive inspection without breaking the spin
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0.72, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.minDistance = 2.0;
  controls.maxDistance = 24;
  controls.zoomSpeed = 1.2;
  controls.minPolarAngle = 0.45;
  controls.maxPolarAngle = Math.PI * 0.52;
  controls.update();

  let dragging = false;
  let pointerDownPos = { x: 0, y: 0 };
  let waveTimer = 0;

  controls.addEventListener('start', () => {
    dragging = true;
  });
  controls.addEventListener('end', () => {
    dragging = false;
  });

  // Click/tap Bubie for a friendly wave & CRT amber pulse
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  renderer.domElement.addEventListener('pointerdown', (e) => {
    pointerDownPos = { x: e.clientX, y: e.clientY };
  });

  renderer.domElement.addEventListener('pointerup', (e) => {
    const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    if (moved > 8) return;

    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObject(bubie.root, true);
    if (hits.length > 0) {
      waveTimer = 1.6;
    }
  });

  function handleResize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    camera.aspect = w / h;
    // Slight camera distance adjustment on narrow portrait screens so Bubie stays framed
    camera.fov = w < h ? 42 : 36;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }

  window.addEventListener('resize', handleResize);
  handleResize();

  let lastNow = null;
  let elapsed = 0;

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = lastNow === null ? 0 : Math.min((now - lastNow) / 1000, 0.05);
    lastNow = now;
    elapsed += dt;

    // Continuous smooth 360° spin (pauses gently only while actively dragging)
    const spinSpeed = reducedMotion ? 0.22 : 0.62;
    if (!dragging) {
      turntable.rotation.y += spinSpeed * dt;
    }

    // Faithful idle head bob (down only, so the head never lifts off the hoodie)
    const bob = (Math.sin(elapsed * 2.1) + 1) * 0.14;
    bubie.headPivot.position.y = 8 - bob;
    bubie.headPivot.rotation.z = Math.sin(elapsed * 1.05) * 0.025;

    // Subtle arm sway, or cheerful wave when clicked
    const pulse = waveTimer > 0 ? Math.sin(Math.min(1, waveTimer / 1.6) * Math.PI) * 0.7 : 0;
    if (waveTimer > 0) {
      waveTimer = Math.max(0, waveTimer - dt);
      const blend = Math.min(1, waveTimer * 3.5) * Math.min(1, (1.6 - waveTimer) * 6);
      const waveAngle = 2.45 + Math.sin(elapsed * 15) * 0.35;
      bubie.leftArm.rotation.z = THREE.MathUtils.lerp(0.08, waveAngle, blend);
      bubie.leftArm.rotation.x = THREE.MathUtils.lerp(0, -0.15, blend);
    } else {
      bubie.leftArm.rotation.z = 0.08 + Math.sin(elapsed * 2.1) * 0.02;
      bubie.leftArm.rotation.x = Math.sin(elapsed * 1.4) * 0.035;
    }
    bubie.rightArm.rotation.z = -0.08 - Math.sin(elapsed * 2.1) * 0.02;
    bubie.rightArm.rotation.x = -Math.sin(elapsed * 1.4) * 0.035;

    // Update animated CRT face & amber glow
    crtDisplay.update(elapsed, { pulse, happy: waveTimer > 0 });
    const lightBase = elapsed < 0.72 ? 0.4 + (elapsed / 0.72) * 1.4 : 1.75;
    bubie.crtLight.intensity = lightBase + Math.sin(elapsed * 6.5) * 0.08 + pulse * 0.9;

    // Subtle power LED breathing
    const ledPulse = 0.88 + Math.sin(elapsed * 2.6) * 0.12;
    bubie.ledMaterial.color.setRGB(
      0.957 * ledPulse,
      0.749 * ledPulse,
      0.412 * ledPulse,
      THREE.SRGBColorSpace
    );

    if (!reducedMotion) {
      dust.update(dt);
    }

    controls.update();
    renderer.render(scene, camera);
  }

  requestAnimationFrame(animate);
}

init();
