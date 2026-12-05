import * as THREE from 'three';
import gsap from 'gsap';
import {
  loadBrandLogo,
  createAssetTextureLoader,
  createStudioEnvironment,
  createStonewareGlazeTexture,
  createOatCeramicTexture,
  createCrispDropletsTexture,
  createCeramicBumpMap,
  createBrushedMetalRoughnessMap,
  createRadialShadowTexture,
  createCupLogoDecalTexture,
  createCanLabelTexture,
} from './textures.js';

function seeded(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// ============================================================================
// REALISTIC THIN-WALL GLOSSY CLEAR PET PLASTIC SHADER (Matcha & Cold Coffee)
// - 0% hazy fog over the cup center (keeps liquid & logo 100% solid & vivid!)
// - Razor-sharp vertical glossy plastic film specular streaks + micro edge line
// - Subtle thin-wall dark+bright optical refraction ONLY along the extreme rim
// ============================================================================
function createRealisticPETPlasticMaterial(edgeTintHex = 0xf4faf6) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: {
      uEdgeTint: { value: new THREE.Color(edgeTintHex) },
      uStrip1: { value: new THREE.Vector3(-0.66, 0.06, 0.75).normalize() },
      uStrip2: { value: new THREE.Vector3(-0.46, 0.04, 0.89).normalize() },
      uStrip3: { value: new THREE.Vector3(0.71, 0.07, 0.70).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uEdgeTint;
      uniform vec3 uStrip1;
      uniform vec3 uStrip2;
      uniform vec3 uStrip3;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying vec2 vUv;
      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(vViewDir);
        float ndv = clamp(dot(N, V), 0.0, 1.0);

        // Tight vertical glossy PET film softbox streak reflections
        vec3 H1 = normalize(uStrip1 + V);
        vec3 H2 = normalize(uStrip2 + V);
        vec3 H3 = normalize(uStrip3 + V);
        float ribbonL = smoothstep(0.955, 0.992, max(dot(N, H1), 0.0)) * 0.42;
        float coreL   = pow(max(dot(N, H1), 0.0), 220.0) * 0.36;
        float hairL   = pow(max(dot(N, H2), 0.0), 340.0) * 0.30;
        float ribbonR = pow(max(dot(N, H3), 0.0), 150.0) * 0.28;

        // Horizontal thermoformed curvature sheen where wall bends at molded PET collar ribs!
        float ribSheen = pow(clamp(abs(N.y) * 1.45, 0.0, 1.0), 1.8) * 0.48;

        // Extreme outer rim optical wall thickness (bright white outer skin + hair-thin dark inner line)
        float outerBright = pow(1.0 - ndv, 4.4) * 0.72;
        float innerDark   = smoothstep(0.30, 0.16, ndv) * smoothstep(0.02, 0.14, ndv) * 0.32;

        float bright = ribbonL + coreL + hairL + ribbonR + ribSheen + outerBright;
        // Fade cleanly at top/bottom cylinder borders so no hard line clips
        float vMask = smoothstep(0.0, 0.025, vUv.y) * smoothstep(1.0, 0.975, vUv.y);
        float alpha = clamp((bright + innerDark) * (0.55 + 0.45 * vMask), 0.0, 0.86);

        // Keep center strictly crystal clear (alpha = 0 where no highlight/rim hits!)
        if (alpha < 0.008) discard;

        vec3 col = mix(vec3(0.05, 0.09, 0.08), mix(uEdgeTint, vec3(1.0), 0.78), clamp(bright / max(bright + innerDark, 0.001), 0.0, 1.0));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

// ============================================================================
// OPTICAL FLUTED CRYSTAL GLASS SHADER (Spanish Bom Bon 24-Flute Tumbler)
// Zero interior fog — pure razor-sharp vertical glass facet reflections!
// ============================================================================
function createFlutedGlassMaterial(tintHex = 0xfff0d4) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: {
      uTint: { value: new THREE.Color(tintHex) },
      uL1: { value: new THREE.Vector3(-0.62, 0.18, 0.76).normalize() },
      uL2: { value: new THREE.Vector3(0.68, 0.14, 0.72).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTint;
      uniform vec3 uL1;
      uniform vec3 uL2;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying vec2 vUv;
      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(vViewDir);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float rim = pow(1.0 - ndv, 3.2) * 0.78;
        float spec1 = pow(max(dot(N, normalize(uL1 + V)), 0.0), 72.0) * 0.62;
        float spec2 = pow(max(dot(N, normalize(uL2 + V)), 0.0), 92.0) * 0.42;
        float darkGroove = smoothstep(0.45, 0.16, ndv) * 0.16;
        float bright = rim + spec1 + spec2;
        float vMask = smoothstep(0.0, 0.03, vUv.y) * smoothstep(1.0, 0.97, vUv.y);
        float alpha = clamp((bright + darkGroove) * vMask, 0.0, 0.85);
        if (alpha < 0.008) discard;
        vec3 col = mix(vec3(0.14, 0.08, 0.03), mix(uTint, vec3(1.0), 0.72), clamp(bright / max(bright + darkGroove, 0.001), 0.0, 1.0));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

// Solid glossy beveled crystal ice cube peeking beneath iced cup lid
function createIceCubeGeometry(size = 0.28) {
  const geo = new THREE.BoxGeometry(size, size, size, 5, 5, 5);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const inner = size * 0.36;
  const bevel = size * 0.14;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const cx = Math.max(-inner, Math.min(inner, v.x));
    const cy = Math.max(-inner, Math.min(inner, v.y));
    const cz = Math.max(-inner, Math.min(inner, v.z));
    const dir = new THREE.Vector3(v.x - cx, v.y - cy, v.z - cz);
    if (dir.lengthSq() > 1e-6) {
      dir.normalize().multiplyScalar(bevel);
      const wob = 1 + 0.035 * Math.sin(v.x * 24 + v.y * 19 + v.z * 21);
      pos.setXYZ(i, (cx + dir.x) * wob, (cy + dir.y) * wob, (cz + dir.z) * wob);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

// High-precision 24-flute optical Gibraltar tumbler (192 radial segments = crisp vertical flutes!)
function createFlutedCylinder(rBot, rTop, height, flutes = 24, depth = 0.026) {
  const geo = new THREE.CylinderGeometry(rTop, rBot, height, flutes * 8, 12, true);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.01) continue;
    const angle = Math.atan2(z, x);
    const yn = (y + height * 0.5) / height;
    const topMask = yn > 0.78 ? Math.max(0, 1 - (yn - 0.78) / 0.12) : 1;
    const botMask = yn < 0.14 ? yn / 0.14 : 1;
    const wave = Math.sin(angle * flutes);
    const facet = Math.sign(wave) * Math.pow(Math.abs(wave), 0.74);
    const nr = r + facet * depth * topMask * botMask;
    pos.setX(i, Math.cos(angle) * nr);
    pos.setZ(i, Math.sin(angle) * nr);
  }
  geo.computeVertexNormals();
  return geo;
}

// Fine physical 3D glass water condensation droplets clinging tightly to chilled walls
function create3DBeadDrops(rBot, rTop, hBot, hTop, count = 135, seed = 17) {
  const rng = seeded(seed);
  const geo = new THREE.SphereGeometry(1, 10, 9);
  geo.scale(1.0, 1.25, 0.36);
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.012,
    metalness: 0.06,
    transparent: true,
    opacity: 0.74,
    clearcoat: 1.0,
    clearcoatRoughness: 0.01,
    envMapIntensity: 2.8,
  });
  const inst = new THREE.InstancedMesh(geo, mat, count);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const t = rng();
    const y = hBot + t * (hTop - hBot);
    const r = rBot + t * (rTop - rBot) + 0.008;
    const a = rng() * Math.PI * 2;
    const s = 0.0055 + Math.pow(rng(), 2.85) * 0.019;
    dummy.position.set(Math.sin(a) * r, y, Math.cos(a) * r);
    dummy.rotation.set(0, a, 0);
    dummy.scale.set(s, s * (1.06 + rng() * 0.44), s);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  return inst;
}

// Machined 3D pierced figure-8 stay-on aluminum pull-tab for SLN 9 Cold Brew Can
function createCanPullTab(metalMat) {
  const g = new THREE.Group();

  const shape = new THREE.Shape();
  shape.absellipse(0, 0.084, 0.105, 0.16, 0, Math.PI * 2, false, 0);
  const hole = new THREE.Path();
  hole.absellipse(0, 0.134, 0.06, 0.08, 0, Math.PI * 2, true, 0);
  shape.holes.push(hole);
  const hole2 = new THREE.Path();
  hole2.absellipse(0, -0.004, 0.032, 0.028, 0, Math.PI * 2, true, 0);
  shape.holes.push(hole2);

  const tabGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 3,
    curveSegments: 28,
  });
  tabGeo.rotateX(Math.PI / 2);
  const tab = new THREE.Mesh(tabGeo, metalMat);
  tab.position.y = 0.019;
  g.add(tab);

  const rivetAO = new THREE.Mesh(
    new THREE.RingGeometry(0.03, 0.044, 24),
    new THREE.MeshBasicMaterial({ color: 0x202a30, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
  );
  rivetAO.rotation.x = -Math.PI / 2;
  rivetAO.position.set(0, 0.002, 0.009);
  g.add(rivetAO);

  const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.028, 24), metalMat);
  rivet.position.set(0, 0.015, 0.009);
  g.add(rivet);

  const scoreMat = new THREE.MeshStandardMaterial({ color: 0x3b4852, metalness: 0.82, roughness: 0.4 });
  const score = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.007, 8, 36), scoreMat);
  score.rotation.x = Math.PI / 2;
  score.scale.set(0.88, 1.2, 1);
  score.position.set(0, 0.003, -0.142);
  g.add(score);

  return g;
}

// ============================================================================
// PROPORTIONATE PHOTOREALISTIC CUTOUT FLOATING ELEMENTS PER DRINK
// Scaled cleanly (~34–42% smaller on beans, ice, coconut, tea leaves & croissant;
// tighter framing splashes) so the crisp solid 3D hero product owns the stage!
// ============================================================================
const FX_LAYOUTS = {
  'matcha-cloud': [
    { file: 'matcha-powder-burst.png', w: 2.55, h: 2.72, x: -0.05, y: -0.06, z: -1.35, rz: 0.04, op: 0.62, kind: 'mist', depth: 0.30 },
    { file: 'matcha-powder-arc.png',   w: 2.25, h: 2.45, x: 0.55,  y: -0.08, z: -1.05, rz: 0.52, op: 0.76, kind: 'mist', depth: 0.40 },
    { file: 'matcha-splash.png',       w: 1.78, h: 2.68, x: 1.28,  y: 0.12,  z: -0.58, rz: -0.34, op: 0.94, kind: 'splash', depth: 0.52 },
    { file: 'matcha-splash.png',       w: 1.64, h: 2.48, x: -1.34, y: -0.36, z: -0.54, rz: 2.52, flipX: true, op: 0.90, kind: 'splash', depth: 0.54 },
    // Proportionate individual cracked coconut wedges
    { file: 'coconut-1.png',           w: 0.72, h: 0.57, x: -1.08, y: -0.68, z: 0.38,  rz: 0.18, kind: 'item', depth: 1.05 },
    { file: 'coconut-2.png',           w: 0.60, h: 0.76, x: -1.68, y: 0.14,  z: 0.52,  rz: -0.34, kind: 'item', depth: 1.24 },
    { file: 'coconut-4.png',           w: 0.54, h: 0.68, x: 1.62,  y: -0.22, z: 0.46,  rz: 0.60, kind: 'item', depth: 1.18 },
    { file: 'coconut-3.png',           w: 0.48, h: 0.41, x: 1.88,  y: 0.52,  z: -0.24, rz: 0.24, kind: 'item', depth: 0.80 },
    // Crisp real-scale crystal ice cubes
    { file: 'ice-cube.png',            w: 0.52, h: 0.54, x: -1.16, y: 0.66,  z: 0.62,  rz: -0.28, kind: 'item', depth: 1.32 },
    { file: 'ice-cube.png',            w: 0.48, h: 0.50, x: 0.98,  y: -0.82, z: 0.68,  rz: 0.42, flipX: true, kind: 'item', depth: 1.40 },
    // Graceful botanical green tea leaves
    { file: 'tea-leaf.png',            w: 0.54, h: 0.53, x: 1.38,  y: 0.84,  z: 0.24,  rz: -0.36, kind: 'item', depth: 1.00 },
    { file: 'tea-leaf.png',            w: 0.50, h: 0.49, x: -2.14, y: -0.32, z: 0.32,  rz: 0.80, flipX: true, kind: 'item', depth: 1.14 },
    { file: 'tea-leaf.png',            w: 0.48, h: 0.47, x: 1.56,  y: -0.84, z: 0.40,  rz: -2.18, kind: 'item', depth: 1.08 },
  ],

  'cold-coffee': [
    { file: 'milk-splash-wide.png?v=2', w: 3.98, h: 2.30, x: -0.26, y: -0.20, z: -0.96, rz: -0.14, flipX: true, op: 0.99, tint: 0xffebca, rich: true, kind: 'splash', depth: 0.44 },
    { file: 'coffee-splash.png',        w: 4.15, h: 2.56, x: 0.22,  y: 0.04,  z: -0.62, rz: 0.11, op: 0.96, kind: 'splash', depth: 0.54 },
    // Crisp real-scale crystal ice cubes
    { file: 'ice-cube.png',            w: 0.50, h: 0.52, x: -1.24, y: -0.16, z: 0.60,  rz: 0.22, kind: 'item', depth: 1.28 },
    { file: 'ice-cube.png',            w: 0.46, h: 0.48, x: 1.28,  y: -0.38, z: 0.66,  rz: -0.50, flipX: true, kind: 'item', depth: 1.36 },
    { file: 'ice-cube.png',            w: 0.38, h: 0.40, x: 1.06,  y: 0.86,  z: -0.26, rz: 0.72, kind: 'item', depth: 0.78 },
    // Dainty realistic roasted Arabica coffee beans
    { file: 'coffee-bean.png',         w: 0.27, h: 0.37, x: -1.52, y: 0.56,  z: 0.66,  rz: 0.52, kind: 'item', depth: 1.36 },
    { file: 'coffee-bean.png',         w: 0.31, h: 0.43, x: 1.78,  y: 0.16,  z: 0.56,  rz: -0.64, flipX: true, kind: 'item', depth: 1.28 },
    { file: 'coffee-bean.png',         w: 0.25, h: 0.35, x: -1.04, y: -0.82, z: 0.58,  rz: -0.86, kind: 'item', depth: 1.22 },
    { file: 'coffee-bean.png',         w: 0.23, h: 0.32, x: 1.44,  y: 0.66,  z: 0.34,  rz: 0.90, kind: 'item', depth: 1.04 },
    { file: 'coffee-bean.png',         w: 0.22, h: 0.30, x: -1.96, y: -0.46, z: -0.22, rz: 1.42, kind: 'item', depth: 0.80 },
    { file: 'coffee-bean.png',         w: 0.24, h: 0.33, x: 1.60,  y: -0.84, z: 0.24,  rz: -1.22, kind: 'item', depth: 0.94 },
  ],

  'house-latte': [
    { file: 'milk-splash-wide.png?v=2', w: 4.02, h: 2.32, x: 0.08,  y: -0.14, z: -0.96, rz: 0.07, op: 0.98, tint: 0xf7dfc0, rich: true, kind: 'splash', depth: 0.42 },
    { file: 'milk-splash-tall.png?v=2', w: 1.88, h: 2.32, x: -1.48, y: 0.20,  z: -0.72, rz: -0.24, op: 0.96, tint: 0xfae6c8, rich: true, kind: 'splash', depth: 0.50 },
    { file: 'coffee-splash.png',        w: 3.45, h: 2.13, x: 0.46,  y: -0.28, z: -0.64, rz: -0.13, op: 0.86, kind: 'splash', depth: 0.56 },
    // Proportionate golden laminated butter croissant paired cleanly beside the cappuccino mug!
    { file: 'croissant.png',           w: 1.12, h: 0.77, x: 1.72,  y: -0.44, z: 0.48,  rz: 0.18, kind: 'item', depth: 1.18 },
    // Dainty realistic roasted Chikmagalur SLN 9 beans
    { file: 'coffee-bean.png',         w: 0.27, h: 0.37, x: -1.58, y: 0.62,  z: 0.50,  rz: -0.44, kind: 'item', depth: 1.26 },
    { file: 'coffee-bean.png',         w: 0.29, h: 0.40, x: 1.74,  y: 0.54,  z: 0.42,  rz: 0.56, flipX: true, kind: 'item', depth: 1.16 },
    { file: 'coffee-bean.png',         w: 0.24, h: 0.33, x: -1.92, y: -0.40, z: 0.40,  rz: 0.92, kind: 'item', depth: 1.12 },
    { file: 'coffee-bean.png',         w: 0.23, h: 0.32, x: -1.16, y: -0.78, z: 0.52,  rz: -1.06, kind: 'item', depth: 1.24 },
    { file: 'coffee-bean.png',         w: 0.21, h: 0.29, x: 0.82,  y: 0.94,  z: -0.34, rz: 0.32, kind: 'item', depth: 0.76 },
  ],

  'bom-bon': [
    { file: 'milk-splash-tall.png?v=2', w: 2.08, h: 2.58, x: -1.12, y: 0.06,  z: -0.82, rz: -0.22, op: 0.99, tint: 0xffe2a8, rich: true, kind: 'splash', depth: 0.46 },
    { file: 'milk-splash-wide.png?v=2', w: 3.55, h: 2.04, x: 0.38,  y: -0.46, z: -0.96, rz: -0.10, op: 0.94, tint: 0xfcd58a, rich: true, kind: 'splash', depth: 0.40 },
    { file: 'coffee-splash.png',        w: 3.85, h: 2.38, x: 0.28,  y: 0.14,  z: -0.56, rz: 0.16,  op: 0.94, kind: 'splash', depth: 0.54 },
    // Dainty realistic roasted beans
    { file: 'coffee-bean.png',         w: 0.28, h: 0.39, x: -1.52, y: 0.52,  z: 0.60,  rz: 0.66, kind: 'item', depth: 1.32 },
    { file: 'coffee-bean.png',         w: 0.30, h: 0.41, x: 1.64,  y: 0.40,  z: 0.58,  rz: -0.46, flipX: true, kind: 'item', depth: 1.30 },
    { file: 'coffee-bean.png',         w: 0.24, h: 0.33, x: -1.10, y: -0.74, z: 0.54,  rz: -0.70, kind: 'item', depth: 1.20 },
    { file: 'coffee-bean.png',         w: 0.25, h: 0.35, x: 1.34,  y: -0.68, z: 0.64,  rz: 0.86, kind: 'item', depth: 1.28 },
    { file: 'coffee-bean.png',         w: 0.21, h: 0.29, x: -1.86, y: -0.28, z: -0.24, rz: 1.22, kind: 'item', depth: 0.80 },
  ],

  'sln9-can': [
    { file: 'coffee-splash.png',       w: 3.95, h: 2.44, x: 0.42,  y: 0.10,  z: -0.68, rz: 0.17, op: 0.93, kind: 'splash', depth: 0.52 },
    { file: 'coffee-splash.png',       w: 3.45, h: 2.13, x: -0.62, y: -0.28, z: -0.92, rz: -0.26, flipX: true, op: 0.84, kind: 'splash', depth: 0.44 },
    // Crisp real-scale crystal ice cubes
    { file: 'ice-cube.png',            w: 0.52, h: 0.54, x: -1.32, y: 0.38,  z: 0.62,  rz: -0.32, kind: 'item', depth: 1.34 },
    { file: 'ice-cube.png',            w: 0.48, h: 0.50, x: 1.30,  y: 0.50,  z: 0.58,  rz: 0.46, flipX: true, kind: 'item', depth: 1.30 },
    { file: 'ice-cube.png',            w: 0.46, h: 0.48, x: 1.18,  y: -0.68, z: 0.68,  rz: -0.60, kind: 'item', depth: 1.38 },
    { file: 'ice-cube.png',            w: 0.40, h: 0.42, x: -1.08, y: -0.72, z: 0.48,  rz: 0.76, kind: 'item', depth: 1.16 },
    // Dainty realistic roasted SLN 9 beans
    { file: 'coffee-bean.png',         w: 0.26, h: 0.36, x: -1.86, y: -0.18, z: 0.40,  rz: 0.42, kind: 'item', depth: 1.18 },
    { file: 'coffee-bean.png',         w: 0.27, h: 0.37, x: 1.84,  y: -0.16, z: 0.44,  rz: -0.72, flipX: true, kind: 'item', depth: 1.22 },
    { file: 'coffee-bean.png',         w: 0.22, h: 0.30, x: -0.92, y: 0.94,  z: -0.26, rz: -0.34, kind: 'item', depth: 0.78 },
    { file: 'coffee-bean.png',         w: 0.22, h: 0.30, x: 0.90,  y: 0.96,  z: -0.28, rz: 0.60, kind: 'item', depth: 0.78 },
  ],
};

export class DrinkStage {
  constructor(canvas, drinks, { onAngleChange, onSwipe, onShadowPulse } = {}) {
    this.canvas = canvas;
    this.drinks = drinks;
    this.onAngleChange = onAngleChange;
    this.onSwipe = onSwipe;
    this.onShadowPulse = onShadowPulse;

    this.activeIndex = 0;
    this.isDisposed = false;
    this.isPaused = false;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.isDragging = false;
    this.pointerStartX = 0;
    this.pointerStartY = 0;
    this.pointerStartTime = 0;
    this.lastX = 0;
    this.lastY = 0;
    this.dragDist = 0;
    this.lastTapTime = 0;

    this.targetRotY = 0;
    this.currentRotY = 0;
    this.targetRotX = 0.02;
    this.currentRotX = 0.02;
    this.velY = 0;
    this.mouseParallaxX = 0;
    this.mouseParallaxY = 0;
    this.smoothParX = 0;
    this.smoothParY = 0;

    this.clock = new THREE.Clock();
    this.lastAngleSent = -999;
    this.scrollOffset = 0;
    this.slides = [];
  }

  async init() {
    try {
      // premultipliedAlpha: false matches Three.js NormalBlending natively over HTML backgrounds,
      // keeping all opaque 3D vessels 100% solid, rich & dense with zero ghost translucency!
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        alpha: true,
        premultipliedAlpha: false,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return false;
    }

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.5));
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();

    this.envRT = createStudioEnvironment(this.renderer);
    this.scene.environment = this.envRT.texture;

    this.camera = new THREE.PerspectiveCamera(31, 1, 0.1, 45);
    this.camera.position.set(0, 0.04, 7.6);

    // Rich, balanced, solid commercial packshot lighting
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.64);
    this.scene.add(this.ambientLight);

    this.keyLight = new THREE.DirectionalLight(0xfffaf0, 2.25);
    this.keyLight.position.set(4.2, 5.8, 6.6);
    this.scene.add(this.keyLight);

    this.fillFront = new THREE.DirectionalLight(0xf8fbff, 0.92);
    this.fillFront.position.set(-4.0, 1.4, 6.2);
    this.scene.add(this.fillFront);

    this.rimLight = new THREE.DirectionalLight(0x9cf78e, 2.0);
    this.rimLight.position.set(-5.6, 2.6, -4.4);
    this.scene.add(this.rimLight);

    this.fillLight = new THREE.PointLight(0x4ca65a, 2.4, 18);
    this.fillLight.position.set(0, -3.2, 3.6);
    this.scene.add(this.fillLight);

    this.topKicker = new THREE.DirectionalLight(0xffffff, 1.45);
    this.topKicker.position.set(-0.8, 8.2, 2.4);
    this.scene.add(this.topKicker);

    this.stageRoot = new THREE.Group();
    this.scene.add(this.stageRoot);

    this.maxAniso = Math.min(16, this.renderer.capabilities.getMaxAnisotropy() || 8);
    this.loadTex = createAssetTextureLoader(this.maxAniso);

    const [logoImg] = await Promise.all([
      loadBrandLogo('./images/logo-transparent.png'),
      document.fonts?.ready?.catch(() => {}) ?? Promise.resolve(),
    ]);

    this.shared = {
      uvMatcha: this.loadTex('./images/fx/uv-matcha.jpg?v=3', { wrapS: THREE.RepeatWrapping }),
      uvCoffee: this.loadTex('./images/fx/uv-cold-coffee.jpg', { wrapS: THREE.RepeatWrapping }),
      uvBomBon: this.loadTex('./images/fx/uv-bombon.jpg', { wrapS: THREE.RepeatWrapping }),
      uvMatchaTop: this.loadTex('./images/fx/uv-matcha-top.jpg'),
      uvCremaTop: this.loadTex('./images/fx/uv-crema-top.jpg'),
      swanTex: this.loadTex('./images/fx/latte-swan-top.jpg?v=4'),
      stonewareTex: createStonewareGlazeTexture(this.maxAniso),
      oatCeramicTex: createOatCeramicTexture(this.maxAniso),
      drops1: createCrispDropletsTexture(29, 230, this.maxAniso),
      drops2: createCrispDropletsTexture(77, 210, this.maxAniso),
      ceramicBump: createCeramicBumpMap(this.maxAniso),
      metalRough: createBrushedMetalRoughnessMap(this.maxAniso),
      contactShadowTex: createRadialShadowTexture(),
      innerIceGeo: createIceCubeGeometry(0.28),
      // Solid glistening beveled ice cubes (high opacity so poster text never bleeds through!)
      innerIceMat: new THREE.MeshPhysicalMaterial({
        color: 0xeef5f8,
        roughness: 0.08,
        metalness: 0.04,
        clearcoat: 1.0,
        clearcoatRoughness: 0.02,
        envMapIntensity: 2.2,
      }),
      // Realistic thermoformed clear PET flat lid flange (crisp polycarbonate look!)
      lidRimMat: new THREE.MeshPhysicalMaterial({
        color: 0xf4f8fa,
        transparent: true,
        opacity: 0.78,
        roughness: 0.05,
        metalness: 0.06,
        clearcoat: 1.0,
        clearcoatRoughness: 0.015,
        envMapIntensity: 2.8,
        depthWrite: false,
      }),
      lidDeckMat: new THREE.MeshPhysicalMaterial({
        color: 0xf8fbfc,
        transparent: true,
        opacity: 0.44,
        roughness: 0.04,
        metalness: 0.04,
        clearcoat: 1.0,
        clearcoatRoughness: 0.015,
        envMapIntensity: 2.6,
        depthWrite: false,
      }),
      // Realistic frosted reusable café straw (solid-looking opacity so it reads crisp!)
      strawMat: new THREE.MeshPhysicalMaterial({
        color: 0xeef2f3,
        transparent: true,
        opacity: 0.88,
        roughness: 0.14,
        metalness: 0.02,
        clearcoat: 0.9,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.8,
      }),
    };

    this.slides = this.drinks.map((drink) => this._buildSlide(drink, logoImg));
    this.slides.forEach((s, i) => {
      s.root.visible = i === this.activeIndex;
      this.stageRoot.add(s.root);
    });

    this._applyLighting(this.drinks[this.activeIndex], false);
    this._bindEvents();
    this.resize();
    this._introEntrance(this.slides[this.activeIndex]);
    this._startLoop();
    return true;
  }

  // ==========================================================================
  // 1. COCONUT MATCHA CLOUD — Open-Top Crystal Highball Glass (Reference Match!)
  // Modeled directly on the user's refreshing open-top iced matcha reference:
  // - Tall sleek tapered blown clear glass tumbler (exposed rim collar above liquid!)
  // - Vibrant sunlit bubbly ceremonial Uji matcha melting into snowy coconut milk
  // - Sculpted irregular wet emerald-glazed crystal ice cubes peeking out the top!
  // - Heavy optical total-internal-reflection crystal glass bottom puck
  // - Crisp 3K dark-petrol STAND BY C══OFFEE logo dead-front (+Z)
  // ==========================================================================
  _buildMatchaGlassVessel(logoImg) {
    const vessel = new THREE.Group();
    const sh = this.shared;

    const rBot = 0.565;
    const rTop = 0.805;
    const h = 2.32;
    const baseBotY = -h * 0.5;          // -1.16
    // Liquid fills all the way down like a sleek clear café tumbler (zero thick white bottom block!)
    const liqBotY = baseBotY + 0.014;   // -1.146
    const liqTopY = h * 0.5 - 0.21;     // +0.95 (leaves crisp 0.21 exposed clear glass rim collar!)
    const liqH = liqTopY - liqBotY;
    const liqCenterY = (liqBotY + liqTopY) * 0.5;
    const lerpR = (y) => rBot + ((y + h * 0.5) / h) * (rTop - rBot);
    const liqRBot = lerpR(liqBotY) - 0.015;
    const liqRTop = lerpR(liqTopY) - 0.018;

    // 1. 100% SOLID OPAQUE seamless 2K sunlit bubbly iced matcha UV body (openEnded = true!)
    const liqGeo = new THREE.CylinderGeometry(liqRTop, liqRBot, liqH, 96, 1, true);
    const liqMat = new THREE.MeshStandardMaterial({
      map: sh.uvMatcha,
      roughness: 0.26,
      metalness: 0.0,
      envMapIntensity: 0.34,
    });
    const liqMesh = new THREE.Mesh(liqGeo, liqMat);
    liqMesh.position.y = liqCenterY;
    liqMesh.rotation.y = Math.PI; // pure asymmetric vibrant bubbly front facing +Z!
    vessel.add(liqMesh);

    // Clean flush underside jade-cream cap (no protruding white puck!)
    const botSealGeo = new THREE.CircleGeometry(liqRBot + 0.008, 72);
    botSealGeo.rotateX(Math.PI / 2);
    const botSeal = new THREE.Mesh(
      botSealGeo,
      new THREE.MeshStandardMaterial({ color: 0xa7c292, roughness: 0.34 })
    );
    botSeal.position.y = baseBotY + 0.012;
    vessel.add(botSeal);

    // Whisper-thin sleek bottom cup-heel curve & subtle dark contact hairline
    const glassLipMat = new THREE.MeshPhysicalMaterial({
      color: 0xf7fbf8,
      roughness: 0.025,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.01,
      envMapIntensity: 3.1,
    });
    const thinFootLine = new THREE.Mesh(
      new THREE.TorusGeometry(rBot - 0.010, 0.009, 10, 96),
      new THREE.MeshStandardMaterial({ color: 0x2b3e28, roughness: 0.22, metalness: 0.22 })
    );
    thinFootLine.rotation.x = Math.PI / 2;
    thinFootLine.position.y = baseBotY + 0.013;
    vessel.add(thinFootLine);

    const thinFootGlint = new THREE.Mesh(
      new THREE.TorusGeometry(rBot - 0.003, 0.006, 8, 96),
      new THREE.MeshBasicMaterial({ color: 0xe8f5e2, transparent: true, opacity: 0.42, depthWrite: false })
    );
    thinFootGlint.rotation.x = Math.PI / 2;
    thinFootGlint.position.y = baseBotY + 0.024;
    thinFootGlint.renderOrder = 6;
    vessel.add(thinFootGlint);

    // 3. Undulating organic wet matcha top surface (uv-matcha-top.jpg)
    const surfGeo = new THREE.CircleGeometry(liqRTop + 0.002, 72);
    surfGeo.rotateX(-Math.PI / 2);
    const sPos = surfGeo.attributes.position;
    for (let i = 0; i < sPos.count; i++) {
      const x = sPos.getX(i);
      const z = sPos.getZ(i);
      const r = Math.hypot(x, z) / liqRTop;
      const wave = (Math.sin(x * 7.5 + z * 5.0) * 0.014 + Math.cos(z * 9.0 - x * 4.0) * 0.01) * (1 - r * 0.55);
      // Slight wet capillary meniscus curving gently UP right where matcha touches inner glass!
      const meniscus = Math.pow(r, 6.0) * 0.022;
      sPos.setY(i, wave + meniscus);
    }
    surfGeo.computeVertexNormals();
    const surfMesh = new THREE.Mesh(
      surfGeo,
      new THREE.MeshPhysicalMaterial({
        map: sh.uvMatchaTop,
        color: 0xdff5be,
        roughness: 0.18,
        metalness: 0.0,
        clearcoat: 0.92,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.35,
      })
    );
    surfMesh.position.y = liqTopY + 0.002;
    vessel.add(surfMesh);

    // Subtle rich green wet-matcha foam collar right inside the meniscus line
    const menRing = new THREE.Mesh(
      new THREE.TorusGeometry(liqRTop - 0.004, 0.016, 10, 96),
      new THREE.MeshPhysicalMaterial({ color: 0x6ca628, roughness: 0.22, clearcoat: 0.9, clearcoatRoughness: 0.04 })
    );
    menRing.rotation.x = Math.PI / 2;
    menRing.position.y = liqTopY + 0.008;
    vessel.add(menRing);

    // 4. GLISTENING WET EMERALD-GLAZED CRYSTAL ICE CHUNKS protruding inside the open glass rim!
    const emeraldIceMat1 = new THREE.MeshPhysicalMaterial({
      color: 0x7ec23a,
      roughness: 0.025,
      metalness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.008,
      envMapIntensity: 3.4,
    });
    const emeraldIceMat2 = new THREE.MeshPhysicalMaterial({
      color: 0x4b871c,
      roughness: 0.03,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.01,
      envMapIntensity: 3.2,
    });
    const crystalCapMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6f6d4,
      roughness: 0.018,
      metalness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.006,
      envMapIntensity: 3.6,
    });

    const icePlacements = [
      // Hero large chunky sculpted ice blocks peeking proudly up like reference 18579302.jpg!
      { x: -0.24, y: liqTopY + 0.115, z: 0.08,  sx: 1.28, sy: 0.98, sz: 1.05, rx: 0.42, ry: 0.65, rz: 0.35, mat: emeraldIceMat1 },
      { x: 0.20,  y: liqTopY + 0.135, z: -0.02, sx: 1.38, sy: 1.04, sz: 1.12, rx: -0.34, ry: 1.12, rz: -0.28, mat: emeraldIceMat2 },
      { x: 0.02,  y: liqTopY + 0.085, z: 0.34,  sx: 1.02, sy: 0.72, sz: 0.88, rx: 0.58, ry: 0.22, rz: -0.45, mat: crystalCapMat },
      { x: -0.38, y: liqTopY + 0.055, z: -0.22, sx: 0.95, sy: 0.82, sz: 0.92, rx: -0.26, ry: 0.88, rz: 0.52, mat: emeraldIceMat2 },
      { x: 0.42,  y: liqTopY + 0.068, z: 0.22,  sx: 0.88, sy: 0.76, sz: 0.84, rx: 0.35, ry: -0.62, rz: 0.24, mat: emeraldIceMat1 },
      { x: 0.16,  y: liqTopY + 0.075, z: -0.38, sx: 1.04, sy: 0.86, sz: 0.90, rx: 0.48, ry: 1.54, rz: 0.18, mat: crystalCapMat },
      { x: -0.10, y: liqTopY + 0.095, z: -0.16, sx: 0.96, sy: 0.84, sz: 0.92, rx: -0.52, ry: -0.35, rz: 0.44, mat: crystalCapMat },
      { x: -0.44, y: liqTopY + 0.032, z: 0.24,  sx: 0.72, sy: 0.58, sz: 0.70, rx: 0.22, ry: 0.44, rz: -0.36, mat: emeraldIceMat1 },
      { x: 0.46,  y: liqTopY + 0.036, z: -0.20, sx: 0.74, sy: 0.62, sz: 0.68, rx: -0.44, ry: 0.95, rz: 0.32, mat: emeraldIceMat2 },
    ];
    const iceGeo = createIceCubeGeometry(0.30);
    for (const p of icePlacements) {
      const m = new THREE.Mesh(iceGeo, p.mat);
      m.position.set(p.x, p.y, p.z);
      m.scale.set(p.sx, p.sy, p.sz);
      m.rotation.set(p.rx, p.ry, p.rz);
      vessel.add(m);
    }

    // Tiny sparkling crushed-ice crystal slush bits catching bright white specular glints in center!
    const rng = seeded(414);
    const chipGeo = new THREE.DodecahedronGeometry(0.048, 0);
    for (let i = 0; i < 16; i++) {
      const a = rng() * Math.PI * 2;
      const rad = rng() * 0.46;
      const chip = new THREE.Mesh(chipGeo, i % 3 === 0 ? emeraldIceMat1 : crystalCapMat);
      chip.position.set(Math.cos(a) * rad, liqTopY + 0.055 + rng() * 0.09, Math.sin(a) * rad);
      chip.scale.set(0.7 + rng() * 1.1, 0.5 + rng() * 0.7, 0.7 + rng() * 1.0);
      chip.rotation.set(rng() * 3, rng() * 3, rng() * 3);
      vessel.add(chip);
    }

    // 5. Exposed back inner glass wall above the green matcha line (for crisp open-glass depth!)
    const collarH = h * 0.5 - liqTopY;
    const collarCenterY = (h * 0.5 + liqTopY) * 0.5;
    const innerCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop - 0.018, lerpR(liqTopY) - 0.018, collarH, 96, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xf4faf4,
        transparent: true,
        opacity: 0.22,
        side: THREE.BackSide,
        depthWrite: false,
      })
    );
    innerCollar.position.y = collarCenterY;
    innerCollar.renderOrder = 2;
    vessel.add(innerCollar);

    // 6. Razor-sharp 3K STAND BY C══OFFEE dark-petrol logo DEAD-FRONT (+Z) on snowy coconut-milk zone!
    const decalTex = createCupLogoDecalTexture(logoImg, {
      color: '#072a3d',
      scale: 1.14,
      yOffset: 0.66,
      subtleRim: true,
      anisotropy: this.maxAniso,
    });
    const decalMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(liqRTop + 0.012, liqRBot + 0.012, liqH * 0.96, 96, 1, true),
      new THREE.MeshStandardMaterial({
        map: decalTex,
        transparent: true,
        roughness: 0.22,
        metalness: 0.02,
        depthWrite: false,
      })
    );
    decalMesh.position.y = liqCenterY;
    decalMesh.rotation.y = Math.PI; // DEAD-FRONT FACING CAMERA (+Z)!
    decalMesh.renderOrder = 3;
    vessel.add(decalMesh);

    // 7. Outer zero-haze blown clear crystal highball wall spanning full height
    const outerGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rBot, h, 96, 1, true),
      createRealisticPETPlasticMaterial(0xf2faf4)
    );
    outerGlass.renderOrder = 5;
    vessel.add(outerGlass);

    // Subtle crisp outer chilled water droplets (zero fog between drops!)
    const dropShell = new THREE.Mesh(
      new THREE.CylinderGeometry(liqRTop + 0.024, liqRBot + 0.024, liqH * 0.92, 96, 1, true),
      new THREE.MeshBasicMaterial({
        map: sh.drops1,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
      })
    );
    dropShell.position.y = liqCenterY;
    dropShell.renderOrder = 6;
    vessel.add(dropShell);

    const beads = create3DBeadDrops(liqRBot + 0.024, liqRTop + 0.024, liqBotY + 0.14, liqTopY - 0.12, 85, 29);
    beads.renderOrder = 7;
    vessel.add(beads);

    // 8. Signature razor-crisp thick rolled clear glass open drinking rim (matches 18579302.jpg!)
    const outerRim = new THREE.Mesh(new THREE.TorusGeometry(rTop, 0.024, 18, 96), glassLipMat);
    outerRim.rotation.x = Math.PI / 2;
    outerRim.position.y = h * 0.5;
    vessel.add(outerRim);

    const rimGlint = new THREE.Mesh(
      new THREE.TorusGeometry(rTop - 0.014, 0.008, 10, 96),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, depthWrite: false })
    );
    rimGlint.rotation.x = Math.PI / 2;
    rimGlint.position.y = h * 0.5 + 0.015;
    rimGlint.renderOrder = 8;
    vessel.add(rimGlint);

    // Subtle dark optical glass-wall edge line just under the white drinking lip
    const rimSub = new THREE.Mesh(
      new THREE.TorusGeometry(rTop + 0.002, 0.006, 8, 96),
      new THREE.MeshBasicMaterial({ color: 0x1a281d, transparent: true, opacity: 0.34, depthWrite: false })
    );
    rimSub.rotation.x = Math.PI / 2;
    rimSub.position.y = h * 0.5 - 0.024;
    rimSub.renderOrder = 8;
    vessel.add(rimSub);

    // Graceful forward tilt showing glistening emerald ice top AND crisp dead-front logo!
    vessel.rotation.x = 0.19;
    vessel.position.y = -0.04;
    return vessel;
  }

  // ==========================================================================
  // 2. REALISTIC 16 OZ CLEAR PET ICED CAFÉ CUP (House Cold Coffee)
  // - 100% solid opaque open-ended liquid wall + separate top & bottom discs (0 z-fighting!)
  // - Tight thin-film glossy clear PET wall (0% milky center fog!)
  // - Crisp thermoformed rolled cup rim, flat snap lid & proportional glass straw
  // - Front STAND BY C══OFFEE logo rotated rotation.y = Math.PI -> dead-front +Z!
  // ==========================================================================
  _buildIcedCupVessel(
    liquidTex,
    foamTex,
    logoImg,
    {
      edgeTint = 0xf0faf2,
      bottomCapColor = 0xdce4da,
      seed = 29,
      dropsTex,
      logoY = 0.62,
      upperRibs = true,
      iceTint = 0xeef8f0,
    }
  ) {
    const vessel = new THREE.Group();
    const sh = this.shared;
    // Sleek balanced 16 oz specialty café tumbler proportions (liquid goes all the way down!)
    const rBot = 0.565;
    const rTop = 0.825;
    const h = 2.26;
    const liqBotY = -h * 0.5 + 0.014;
    const liqTopY = h * 0.5 - 0.08;
    const liqH = liqTopY - liqBotY;
    const liqCenterY = (liqBotY + liqTopY) * 0.5;
    const lerpR = (y) => rBot + ((y + h * 0.5) / h) * (rTop - rBot);
    const liqRBot = lerpR(liqBotY) - 0.015;
    const liqRTop = lerpR(liqTopY) - 0.015;

    // 1. 100% SOLID OPAQUE seamless 2K photographic liquid cylinder (openEnded = true -> zero cap z-fighting!)
    const liqGeo = new THREE.CylinderGeometry(liqRTop, liqRBot, liqH, 96, 1, true);
    const liqMat = new THREE.MeshStandardMaterial({
      map: liquidTex,
      roughness: 0.28,
      metalness: 0.0,
      envMapIntensity: 0.35,
    });
    const liqMesh = new THREE.Mesh(liqGeo, liqMat);
    liqMesh.position.y = liqCenterY;
    liqMesh.rotation.y = Math.PI; // places crisp non-mirrored center of UV wrap dead-front (+Z)!
    vessel.add(liqMesh);

    // 2. Real macro photographic micro-bubble foam top cap (seated cleanly at exact liqTopY!)
    const foamGeo = new THREE.CircleGeometry(liqRTop, 72);
    foamGeo.rotateX(-Math.PI / 2);
    const foamMesh = new THREE.Mesh(
      foamGeo,
      new THREE.MeshStandardMaterial({ map: foamTex, roughness: 0.45, metalness: 0 })
    );
    foamMesh.position.y = liqTopY + 0.002;
    vessel.add(foamMesh);

    // Opaque bottom liquid seal facing down (matches cup rim cleanly)
    const botSealGeo = new THREE.CircleGeometry(liqRBot + 0.008, 72);
    botSealGeo.rotateX(Math.PI / 2);
    const botSeal = new THREE.Mesh(
      botSealGeo,
      new THREE.MeshStandardMaterial({ color: bottomCapColor, roughness: 0.35 })
    );
    botSeal.position.y = liqBotY - 0.002;
    vessel.add(botSeal);

    // 3. Solid glistening crystal ice cubes nestled into the foam right under the clear snap lid
    const rng = seeded(seed + 11);
    const iceMat = sh.innerIceMat.clone();
    iceMat.color.setHex(iceTint);
    for (let i = 0; i < 7; i++) {
      const cube = new THREE.Mesh(sh.innerIceGeo, iceMat);
      const a = (i / 7) * Math.PI * 2 + rng() * 0.3;
      const rad = i === 0 ? 0.06 : 0.28 + rng() * 0.22;
      cube.position.set(Math.cos(a) * rad, liqTopY - 0.04 + rng() * 0.08, Math.sin(a) * rad);
      cube.rotation.set(rng() * 1.4, rng() * 1.4, rng() * 1.4);
      cube.scale.setScalar(0.64 + rng() * 0.28);
      vessel.add(cube);
    }

    // 4. Clean flush minimal cup heel line (no thick white bottom block!)
    const baseRefract = new THREE.Mesh(
      new THREE.TorusGeometry(rBot - 0.012, 0.008, 10, 96),
      new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.25, metalness: 0.25 })
    );
    baseRefract.rotation.x = Math.PI / 2;
    baseRefract.position.y = -h * 0.5 + 0.013;
    vessel.add(baseRefract);

    const baseGlint = new THREE.Mesh(
      new THREE.TorusGeometry(rBot - 0.004, 0.0055, 8, 96),
      new THREE.MeshBasicMaterial({ color: 0xf6ead8, transparent: true, opacity: 0.36, depthWrite: false })
    );
    baseGlint.rotation.x = Math.PI / 2;
    baseGlint.position.y = -h * 0.5 + 0.024;
    baseGlint.renderOrder = 5;
    vessel.add(baseGlint);

    // 5. Razor-sharp 3K STAND BY C══OFFEE curved front decal (rotation.y = Math.PI -> dead-front +Z!)
    const decalTex = createCupLogoDecalTexture(logoImg, {
      color: '#072a3d',
      scale: 1.12,
      yOffset: logoY,
      subtleRim: true,
      anisotropy: this.maxAniso,
    });
    const decalMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(liqRTop + 0.010, liqRBot + 0.010, liqH * 0.96, 96, 1, true),
      new THREE.MeshStandardMaterial({
        map: decalTex,
        transparent: true,
        roughness: 0.24,
        metalness: 0.02,
        depthWrite: false,
      })
    );
    decalMesh.position.y = liqCenterY;
    decalMesh.rotation.y = Math.PI; // DEAD-FRONT FACING CAMERA (+Z)!
    decalMesh.renderOrder = 3;
    vessel.add(decalMesh);

    // 6. REALISTIC THIN-WALL GLOSSY CLEAR PET PLASTIC SHELL (zero center haze!)
    const petPts = [
      new THREE.Vector2(rBot + 0.002, -h * 0.5 + 0.014),
      new THREE.Vector2(lerpR(liqBotY + 0.04) + 0.009, liqBotY + 0.04),
      new THREE.Vector2(lerpR(liqBotY + 0.09) + 0.017, liqBotY + 0.09), // subtle molded bottom stacking step
      new THREE.Vector2(lerpR(liqBotY + 0.13) + 0.010, liqBotY + 0.13),
    ];
    if (upperRibs) {
      // Authentic 3 subtle horizontal thermoformed PET grip ribs (like user's download-2.jpg reference!)
      for (const ry of [0.46, 0.65, 0.84]) {
        const rr = lerpR(ry);
        petPts.push(
          new THREE.Vector2(rr + 0.009, ry - 0.024),
          new THREE.Vector2(rr + 0.022, ry),
          new THREE.Vector2(rr + 0.011, ry + 0.024)
        );
      }
    }
    petPts.push(
      new THREE.Vector2(rTop + 0.011, h * 0.5 - 0.05),
      new THREE.Vector2(rTop + 0.026, h * 0.5 - 0.005)
    );
    const petShell = new THREE.Mesh(
      new THREE.LatheGeometry(petPts, 96),
      createRealisticPETPlasticMaterial(edgeTint)
    );
    petShell.renderOrder = 4;
    vessel.add(petShell);

    // Subtle glossy dark+white hairline on each molded plastic step groove for real depth
    const grooveYs = upperRibs ? [liqBotY + 0.09, 0.46, 0.65, 0.84] : [liqBotY + 0.09];
    const grooveLightMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.36, depthWrite: false });
    const grooveDarkMat = new THREE.MeshBasicMaterial({ color: 0x0c1410, transparent: true, opacity: 0.16, depthWrite: false });
    for (const ry of grooveYs) {
      const rr = lerpR(ry) + 0.018;
      const gHi = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.0045, 8, 96), grooveLightMat);
      gHi.rotation.x = Math.PI / 2;
      gHi.position.y = ry + 0.005;
      gHi.renderOrder = 5;
      vessel.add(gHi);
      const gLo = new THREE.Mesh(new THREE.TorusGeometry(rr - 0.003, 0.0045, 8, 96), grooveDarkMat);
      gLo.rotation.x = Math.PI / 2;
      gLo.position.y = ry - 0.009;
      gLo.renderOrder = 5;
      vessel.add(gLo);
    }

    // 7. ZERO-HAZE 2K sharp crystal water droplets clinging right onto the glossy plastic skin
    const dropShell = new THREE.Mesh(
      new THREE.CylinderGeometry(liqRTop + 0.016, liqRBot + 0.016, liqH * 0.94, 96, 1, true),
      new THREE.MeshBasicMaterial({
        map: dropsTex,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      })
    );
    dropShell.position.y = liqCenterY;
    dropShell.renderOrder = 5;
    vessel.add(dropShell);

    // Fine 3D instanced condensation water beads
    const beads = create3DBeadDrops(liqRBot + 0.014, liqRTop + 0.014, liqBotY + 0.12, liqTopY - 0.12, 125, seed);
    beads.renderOrder = 6;
    vessel.add(beads);

    // 8. CRISP REALISTIC THERMOFORMED CLEAR PET SNAP-FIT FLAT LID (low-profile, tight-clamping!)
    const rimY = h * 0.5 - 0.02;
    // Rolled outer snap skirt clamping tightly over cup lip
    const lidSkirtPts = [
      new THREE.Vector2(rTop + 0.068, -0.028),
      new THREE.Vector2(rTop + 0.074, 0.022),
      new THREE.Vector2(rTop + 0.056, 0.052),
      new THREE.Vector2(rTop + 0.016, 0.060),
      new THREE.Vector2(rTop - 0.022, 0.108),
      new THREE.Vector2(rTop - 0.088, 0.114),
      new THREE.Vector2(rTop - 0.122, 0.084),
    ];
    const lidSkirt = new THREE.Mesh(new THREE.LatheGeometry(lidSkirtPts, 96), sh.lidRimMat);
    lidSkirt.position.y = rimY;
    lidSkirt.renderOrder = 6;
    vessel.add(lidSkirt);

    // Clear recessed flat inner lid deck + crisp molded straw grommet ring
    const lidDeckPts = [
      new THREE.Vector2(rTop - 0.120, 0.084),
      new THREE.Vector2(0.092, 0.084),
      new THREE.Vector2(0.078, 0.106),
      new THREE.Vector2(0.054, 0.090),
    ];
    const lidDeck = new THREE.Mesh(new THREE.LatheGeometry(lidDeckPts, 72), sh.lidDeckMat);
    lidDeck.position.y = rimY;
    lidDeck.renderOrder = 6;
    vessel.add(lidDeck);

    // Thin razor-sharp rolled lip specular catchlights + subtle plastic thickness crease
    for (const [ry, rr, tube, col, op] of [
      [rimY - 0.018, rTop + 0.064, 0.008, 0x1a2220, 0.28],
      [rimY + 0.010, rTop + 0.072, 0.011, 0xffffff, 0.85],
      [rimY + 0.045, rTop + 0.054, 0.008, 0xffffff, 0.72],
      [rimY + 0.105, rTop - 0.052, 0.009, 0xffffff, 0.82],
    ]) {
      const rMesh = new THREE.Mesh(
        new THREE.TorusGeometry(rr, tube, 10, 96),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false })
      );
      rMesh.rotation.x = Math.PI / 2;
      rMesh.position.y = ry;
      rMesh.renderOrder = 7;
      vessel.add(rMesh);
    }

    // 9. Proportionate tilted frosted clear café straw (sleek diameter, natural height above lid)
    const strawGroup = new THREE.Group();
    const sBody = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 1.56, 32, 1, false), sh.strawMat);
    const sShine = new THREE.Mesh(
      new THREE.CylinderGeometry(0.054, 0.054, 1.56, 32, 1, true),
      createRealisticPETPlasticMaterial(0xffffff)
    );
    const sLip = new THREE.Mesh(
      new THREE.TorusGeometry(0.048, 0.008, 10, 32),
      new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.08, clearcoat: 1.0 })
    );
    sLip.rotation.x = Math.PI / 2;
    sLip.position.y = 0.78;
    const sHole = new THREE.Mesh(
      new THREE.CircleGeometry(0.041, 24),
      new THREE.MeshBasicMaterial({ color: 0x5c6864 })
    );
    sHole.rotation.x = -Math.PI / 2;
    sHole.position.y = 0.781;
    strawGroup.add(sBody, sShine, sLip, sHole);
    strawGroup.position.set(0.07, rimY + 0.18, 0.01);
    strawGroup.rotation.z = -0.11;
    strawGroup.rotation.x = 0.03;
    vessel.add(strawGroup);

    vessel.rotation.x = 0.08;
    vessel.position.y = -0.14;
    return vessel;
  }

  // ==========================================================================
  // 3. HOUSE BLEND LATTE MUG — Artisanal Lighter Petrol-Teal Ceramic Stoneware
  // - Authentic medium-deep kiln-glazed teal (#1f6280, NOT black-navy!)
  // - Richer, darker roasted-espresso SWAN latte art top (latte-swan-top.jpg)
  // - Grounded directly in speckled oat-cream saucer (zero floating gap!)
  // - Front cream STAND BY C══OFFEE logo facing dead-front (+Z)!
  // ==========================================================================
  _buildLatteMugVessel(logoImg) {
    const vessel = new THREE.Group();
    const sh = this.shared;

    // Lighter, genuine hand-glazed Stand By petrol-teal ceramic stoneware!
    const tealGlazeMat = new THREE.MeshPhysicalMaterial({
      map: sh.stonewareTex,
      roughness: 0.18,
      metalness: 0.02,
      clearcoat: 0.92,
      clearcoatRoughness: 0.055,
      bumpMap: sh.ceramicBump,
      bumpScale: 0.0055,
      envMapIntensity: 1.55,
    });

    const handleGlazeMat = new THREE.MeshPhysicalMaterial({
      color: 0x1c5c79,
      roughness: 0.18,
      metalness: 0.02,
      clearcoat: 0.92,
      clearcoatRoughness: 0.055,
      bumpMap: sh.ceramicBump,
      bumpScale: 0.005,
      envMapIntensity: 1.55,
    });

    const creamInnerMat = new THREE.MeshPhysicalMaterial({
      map: sh.oatCeramicTex,
      color: 0xf7f2e8,
      roughness: 0.17,
      metalness: 0.01,
      clearcoat: 0.88,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.25,
    });

    const rawClayMat = new THREE.MeshStandardMaterial({
      color: 0xc2b6a6,
      roughness: 0.94,
      metalness: 0,
    });

    // Balanced 10 oz specialty cappuccino bowl exterior
    const outPts = [
      new THREE.Vector2(0.0, -0.60),
      new THREE.Vector2(0.52, -0.60),
      new THREE.Vector2(0.58, -0.55),
      new THREE.Vector2(0.76, -0.39),
      new THREE.Vector2(0.92, -0.16),
      new THREE.Vector2(1.03, 0.08),
      new THREE.Vector2(1.09, 0.34),
      new THREE.Vector2(1.112, 0.51),
      new THREE.Vector2(1.092, 0.568),
    ];
    vessel.add(new THREE.Mesh(new THREE.LatheGeometry(outPts, 96), tealGlazeMat));

    // Rounded thick double-wall off-white glazed drinking lip + recessed inner ceramic bowl
    const inPts = [
      new THREE.Vector2(1.095, 0.56),
      new THREE.Vector2(1.078, 0.602),
      new THREE.Vector2(1.044, 0.616),
      new THREE.Vector2(1.010, 0.600),
      new THREE.Vector2(0.992, 0.535),
      new THREE.Vector2(0.96, 0.36),
    ];
    vessel.add(new THREE.Mesh(new THREE.LatheGeometry(inPts, 96), creamInnerMat));

    // Subtle dark kiln-glaze join edge between teal outer wall & cream drinking lip
    const lipLine = new THREE.Mesh(
      new THREE.TorusGeometry(1.094, 0.007, 10, 96),
      new THREE.MeshStandardMaterial({ color: 0x0f3548, roughness: 0.25 })
    );
    lipLine.rotation.x = Math.PI / 2;
    lipLine.position.y = 0.562;
    vessel.add(lipLine);

    // Unglazed clay foot ring
    const footRing = new THREE.Mesh(new THREE.TorusGeometry(0.53, 0.022, 12, 72), rawClayMat);
    footRing.rotation.x = Math.PI / 2;
    footRing.position.y = -0.604;
    vessel.add(footRing);

    // Ergonomic stoneware ear handle angled gracefully to the right (+X)
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.02, 0.34, 0),
      new THREE.Vector3(1.39, 0.33, 0),
      new THREE.Vector3(1.48, 0.05, 0),
      new THREE.Vector3(1.29, -0.24, 0),
      new THREE.Vector3(0.82, -0.32, 0),
    ]);
    const handleGroup = new THREE.Group();
    handleGroup.add(new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 64, 0.098, 24, false), handleGlazeMat));
    for (const [fx, fy, sr] of [[1.06, 0.34, 0.128], [0.85, -0.31, 0.125]]) {
      const fillet = new THREE.Mesh(new THREE.SphereGeometry(sr, 20, 16), handleGlazeMat);
      fillet.scale.set(0.68, 1.18, 0.96);
      fillet.position.set(fx, fy, 0);
      handleGroup.add(fillet);
    }
    handleGroup.rotation.y = -0.14;
    vessel.add(handleGroup);

    // Rich roasted-espresso ROSETTA / TULIP LATTE ART (from user's reference photo!)
    const foamGeo = new THREE.CircleGeometry(1.012, 72);
    foamGeo.rotateX(-Math.PI / 2);
    const fPos = foamGeo.attributes.position;
    for (let i = 0; i < fPos.count; i++) {
      const r = Math.hypot(fPos.getX(i), fPos.getZ(i)) / 1.012;
      fPos.setY(i, (1 - r * r) * 0.04);
    }
    foamGeo.computeVertexNormals();
    const foamDisc = new THREE.Mesh(
      foamGeo,
      new THREE.MeshStandardMaterial({
        map: sh.swanTex,
        color: 0xd4c2af, // preserves crisp ivory rosetta foam + deep dark roasted crema without glare washout
        roughness: 0.62,
        metalness: 0,
        envMapIntensity: 0.14,
      })
    );
    foamDisc.position.y = 0.502;
    vessel.add(foamDisc);

    // Deep espresso rim meniscus ring hugging inside ceramic wall
    const foamRimAO = new THREE.Mesh(
      new THREE.RingGeometry(0.94, 1.014, 72),
      new THREE.MeshBasicMaterial({ color: 0x1c0a02, transparent: true, opacity: 0.52, depthWrite: false })
    );
    foamRimAO.rotation.x = -Math.PI / 2;
    foamRimAO.position.y = 0.506;
    vessel.add(foamRimAO);

    // Razor-crisp 3K cream STAND BY C══OFFEE logo sitting DEAD-FRONT (+Z) low on curved teal belly!
    const decalTex = createCupLogoDecalTexture(logoImg, {
      color: '#f3ece0',
      scale: 0.94,
      yOffset: 0.50,
      backText: true,
      subtleRim: false,
      anisotropy: this.maxAniso,
    });
    const decalMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1.10, 0.892, 0.56, 96, 1, true),
      new THREE.MeshStandardMaterial({
        map: decalTex,
        transparent: true,
        roughness: 0.22,
        depthWrite: false,
      })
    );
    decalMesh.position.y = 0.07;
    decalMesh.rotation.y = Math.PI; // DEAD-FRONT FACING CAMERA (+Z)!
    decalMesh.renderOrder = 3;
    vessel.add(decalMesh);

    // Speckled warm oat-cream stoneware saucer seated FLUSH under the mug foot (zero floating gap!)
    const saucerPts = [
      new THREE.Vector2(0, -0.715),
      new THREE.Vector2(0.76, -0.715),
      new THREE.Vector2(1.34, -0.545),
      new THREE.Vector2(1.42, -0.485),
      new THREE.Vector2(1.40, -0.452),
      new THREE.Vector2(1.33, -0.448),
      new THREE.Vector2(0.68, -0.598),
      new THREE.Vector2(0.55, -0.628),
      new THREE.Vector2(0, -0.628),
    ];
    vessel.add(new THREE.Mesh(new THREE.LatheGeometry(saucerPts, 96), creamInnerMat));

    // Soft contact AO shadow grounding mug directly into saucer well
    const mugAO = new THREE.Mesh(
      new THREE.PlaneGeometry(1.52, 1.52),
      new THREE.MeshBasicMaterial({ map: sh.contactShadowTex, transparent: true, depthWrite: false })
    );
    mugAO.rotation.x = -Math.PI / 2;
    mugAO.position.y = -0.622;
    vessel.add(mugAO);

    // Balanced forward angle showcasing BOTH dead-front logo AND dark rich swan latte art!
    vessel.rotation.x = 0.38;
    vessel.position.set(-0.10, -0.04, 0);
    return vessel;
  }

  // ==========================================================================
  // 4. SPANISH BOM BON — Precision 24-Flute Gibraltar Glass (ZERO GLITCHING!)
  // - openEnded: true liquid cylinder + clean separate crema & milk caps
  // - Solid heavy crystal base sits strictly below liquid (0.023 Y clearance!)
  // - Front champagne-ivory STAND BY C══OFFEE logo facing dead-front (+Z)!
  // ==========================================================================
  _buildBomBonVessel(logoImg) {
    const vessel = new THREE.Group();
    const sh = this.shared;
    const h = 1.92;
    const rBot = 0.61;
    const rTop = 0.79;
    const baseBotY = -h * 0.5;          // -0.96
    // Liquid fills deep into the fluted Gibraltar glass; sleek slim 0.055 crystal heel below (no chunky striped puck!)
    const liqBotY = baseBotY + 0.055;   // -0.905
    const liqTopY = 0.78;
    const liqH = liqTopY - liqBotY;
    const liqCenterY = (liqBotY + liqTopY) * 0.5;
    const lerpR = (y) => rBot + ((y + h * 0.5) / h) * (rTop - rBot);
    const liqRBot = lerpR(liqBotY) - 0.032;
    const liqRTop = lerpR(liqTopY) - 0.036;

    // 1. 100% SOLID OPAQUE seamless 2K 3-tier Bom Bon liquid (openEnded = true -> ZERO z-fighting!)
    const liqMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(liqRTop, liqRBot, liqH, 96, 1, true),
      new THREE.MeshStandardMaterial({
        map: sh.uvBomBon,
        roughness: 0.25,
        metalness: 0.0,
        envMapIntensity: 0.34,
      })
    );
    liqMesh.position.y = liqCenterY;
    liqMesh.rotation.y = Math.PI; // crisp center facing +Z!
    vessel.add(liqMesh);

    // 2. Real macro tiger-striped espresso crema top disc (strictly at top of open cylinder!)
    const cremaGeo = new THREE.CircleGeometry(liqRTop, 72);
    cremaGeo.rotateX(-Math.PI / 2);
    const crema = new THREE.Mesh(
      cremaGeo,
      new THREE.MeshStandardMaterial({ map: sh.uvCremaTop, roughness: 0.38, metalness: 0 })
    );
    crema.position.y = liqTopY + 0.003;
    vessel.add(crema);

    // Clean opaque condensed-milk underside seal
    const milkBotGeo = new THREE.CircleGeometry(liqRBot, 72);
    milkBotGeo.rotateX(Math.PI / 2);
    const milkBot = new THREE.Mesh(
      milkBotGeo,
      new THREE.MeshStandardMaterial({ color: 0xe6cda2, roughness: 0.35 })
    );
    milkBot.position.y = liqBotY - 0.002;
    vessel.add(milkBot);

    // 3. Sleek, flush slim warm-amber smoked Gibraltar crystal heel (zero gap, zero stripes, zero z-fighting!)
    const heelTopY = liqBotY - 0.003; // -0.908
    const heelSide = new THREE.Mesh(
      new THREE.CylinderGeometry(lerpR(heelTopY) - 0.008, rBot - 0.018, heelTopY - baseBotY, 96, 1, true),
      new THREE.MeshPhysicalMaterial({
        color: 0xb99464, // smooth warm caramelized amber glass refraction
        roughness: 0.07,
        metalness: 0.16,
        clearcoat: 1.0,
        clearcoatRoughness: 0.02,
        envMapIntensity: 1.9,
      })
    );
    heelSide.position.y = (heelTopY + baseBotY) * 0.5;
    vessel.add(heelSide);

    // Clean grounded warm dark-amber underside cap
    const heelFloor = new THREE.Mesh(
      new THREE.CircleGeometry(rBot - 0.018, 72),
      new THREE.MeshStandardMaterial({ color: 0x4b331b, roughness: 0.25, metalness: 0.12 })
    );
    heelFloor.rotation.x = Math.PI / 2;
    heelFloor.position.y = baseBotY;
    vessel.add(heelFloor);

    // Subtle thin honey-gold inner seam hairline where condensed milk meets glass heel
    const causticRing = new THREE.Mesh(
      new THREE.TorusGeometry(lerpR(heelTopY) - 0.010, 0.0085, 10, 96),
      new THREE.MeshStandardMaterial({ color: 0xd9af70, roughness: 0.18, metalness: 0.30 })
    );
    causticRing.rotation.x = Math.PI / 2;
    causticRing.position.y = heelTopY;
    vessel.add(causticRing);

    // Subtle dark grounded bottom edge hairline
    const footEdge = new THREE.Mesh(
      new THREE.TorusGeometry(rBot - 0.018, 0.009, 10, 96),
      new THREE.MeshStandardMaterial({ color: 0x2f1d0d, roughness: 0.22, metalness: 0.25 })
    );
    footEdge.rotation.x = Math.PI / 2;
    footEdge.position.y = baseBotY + 0.009;
    vessel.add(footEdge);

    // 4. Crisp 3K etched champagne-ivory STAND BY C══OFFEE logo DEAD-FRONT (+Z) centered in dark espresso band!
    const decalTex = createCupLogoDecalTexture(logoImg, {
      color: '#fbf0d8',
      scale: 0.94,
      yOffset: 0.41,
      backText: true,
      subtleRim: true,
      anisotropy: this.maxAniso,
    });
    const decal = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop + 0.030, rBot + 0.030, h * 0.78, 96, 1, true),
      new THREE.MeshStandardMaterial({
        map: decalTex,
        transparent: true,
        roughness: 0.18,
        metalness: 0.25,
        depthWrite: false,
      })
    );
    decal.position.y = 0.07;
    decal.rotation.y = Math.PI; // DEAD-FRONT FACING CAMERA (+Z)!
    decal.renderOrder = 4;
    vessel.add(decal);

    // 5. Razor-sharp 192-segment 24-flute optical Gibraltar glass wall (openEnded, zero fog, zero z-fighting!)
    const fluteGeo = createFlutedCylinder(rBot, rTop, h - 0.03, 24, 0.022);
    const glassFlutes = new THREE.Mesh(fluteGeo, createFlutedGlassMaterial(0xfff1d6));
    glassFlutes.position.y = 0.01;
    glassFlutes.renderOrder = 5;
    vessel.add(glassFlutes);

    // 6. Clean solid glossy rolled crystal drinking lip (positioned strictly above open flute top!)
    const lipMat = new THREE.MeshPhysicalMaterial({
      color: 0xf6eedf,
      roughness: 0.04,
      metalness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.012,
      envMapIntensity: 2.8,
    });
    const lip = new THREE.Mesh(new THREE.TorusGeometry(rTop, 0.026, 16, 96), lipMat);
    lip.rotation.x = Math.PI / 2;
    lip.position.y = h * 0.5;
    vessel.add(lip);

    vessel.rotation.x = 0.14;
    vessel.position.y = -0.02;
    vessel.scale.setScalar(1.02);
    return vessel;
  }

  // ==========================================================================
  // 5. SLN 9 NITRO COLD BREW CAN — Sleek Solid 250 ml Satin Brushed Aluminum
  // - True sleek 250 ml proportion (r = 0.585, bodyH = 2.18)
  // - Bright solid satin metallic sheen (metalness 0.48 -> never dull/ghosted!)
  // - Front STAND BY C══OFFEE / COLD BREW rotated rotation.y = Math.PI -> +Z!
  // ==========================================================================
  _buildColdBrewCanVessel(logoImg) {
    const vessel = new THREE.Group();
    const sh = this.shared;
    const r = 0.585;
    const bodyH = 2.18;

    // Warm champagne-silver machined aluminum neck, bottom chime & pull-tab
    const bareMetalMat = new THREE.MeshStandardMaterial({
      color: 0xf5efe6,
      metalness: 0.86,
      roughness: 0.14,
      envMapIntensity: 1.95,
    });

    // Crisp 3K vibrant satin craft-printed wrap (low metalness keeps colors rich & saturated!)
    const labelTex = createCanLabelTexture(logoImg, this.maxAniso);
    const bodyMat = new THREE.MeshPhysicalMaterial({
      map: labelTex,
      roughnessMap: sh.metalRough,
      metalness: 0.18,
      roughness: 0.28,
      clearcoat: 0.48,
      clearcoatRoughness: 0.10,
      envMapIntensity: 1.2,
    });
    const bodyMesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, bodyH, 96, 1, true), bodyMat);
    bodyMesh.rotation.y = Math.PI; // DEAD-FRONT FACING CAMERA (+Z)!
    vessel.add(bodyMesh);

    // Zero-haze 2K chilled condensation droplets
    const condShell = new THREE.Mesh(
      new THREE.CylinderGeometry(r + 0.005, r + 0.005, bodyH * 0.95, 96, 1, true),
      new THREE.MeshBasicMaterial({
        map: sh.drops2,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      })
    );
    condShell.renderOrder = 2;
    vessel.add(condShell);

    // Fine 3D instanced condensation droplets
    const beads = create3DBeadDrops(r, r, -bodyH * 0.44, bodyH * 0.44, 110, 89);
    beads.renderOrder = 3;
    vessel.add(beads);

    // Tapered machined aluminum neck shoulder + rolled double-seam chime + recessed lid deck
    const topPts = [
      new THREE.Vector2(r, 0),
      new THREE.Vector2(r * 0.992, 0.032),
      new THREE.Vector2(r * 0.942, 0.125),
      new THREE.Vector2(r * 0.838, 0.228),
      new THREE.Vector2(r * 0.868, 0.262),
      new THREE.Vector2(r * 0.848, 0.292),
      new THREE.Vector2(r * 0.802, 0.288),
      new THREE.Vector2(r * 0.782, 0.214),
      new THREE.Vector2(r * 0.728, 0.228),
      new THREE.Vector2(0, 0.224),
    ];
    const topShoulder = new THREE.Mesh(new THREE.LatheGeometry(topPts, 96), bareMetalMat);
    topShoulder.position.y = bodyH * 0.5;
    vessel.add(topShoulder);

    const seamMat = new THREE.MeshBasicMaterial({ color: 0x12202a, transparent: true, opacity: 0.48 });
    const topSeam = new THREE.Mesh(new THREE.TorusGeometry(r * 0.842, 0.0065, 8, 96), seamMat);
    topSeam.rotation.x = Math.PI / 2;
    topSeam.position.y = bodyH * 0.5 + 0.23;
    vessel.add(topSeam);

    const innerGroove = new THREE.Mesh(new THREE.TorusGeometry(r * 0.778, 0.0085, 8, 96), seamMat);
    innerGroove.rotation.x = Math.PI / 2;
    innerGroove.position.y = bodyH * 0.5 + 0.22;
    vessel.add(innerGroove);

    // Concave domed bottom aluminum chime
    const botPts = [
      new THREE.Vector2(r, 0),
      new THREE.Vector2(r * 0.952, -0.078),
      new THREE.Vector2(r * 0.812, -0.185),
      new THREE.Vector2(r * 0.77, -0.194),
      new THREE.Vector2(r * 0.728, -0.15),
      new THREE.Vector2(0.32, -0.095),
      new THREE.Vector2(0, -0.078),
    ];
    const botChime = new THREE.Mesh(new THREE.LatheGeometry(botPts, 96), bareMetalMat);
    botChime.position.y = -bodyH * 0.5;
    vessel.add(botChime);

    // Pierced figure-8 stay-on aluminum pull-tab
    const pullTab = createCanPullTab(bareMetalMat);
    pullTab.position.y = bodyH * 0.5 + 0.226;
    pullTab.rotation.y = 0.2;
    vessel.add(pullTab);

    vessel.rotation.x = 0.09;
    vessel.position.y = -0.04;
    return vessel;
  }

  // ==========================================================================
  // ASSEMBLE SLIDE
  // ==========================================================================
  _buildSlide(drink, logoImg) {
    const root = new THREE.Group();
    const orbitGroup = new THREE.Group();
    const floatGroup = new THREE.Group();
    const fxGroup = new THREE.Group();

    orbitGroup.add(floatGroup);
    root.add(fxGroup, orbitGroup);

    let vessel;
    if (drink.key === 'matcha-cloud') {
      vessel = this._buildMatchaGlassVessel(logoImg);
    } else if (drink.key === 'cold-coffee') {
      vessel = this._buildIcedCupVessel(
        this.shared.uvCoffee,
        this.shared.uvCremaTop,
        logoImg,
        {
          edgeTint: 0xfff3e2,
          bottomCapColor: 0xd9c2a2,
          seed: 54,
          dropsTex: this.shared.drops2,
          logoY: 0.62,
          upperRibs: true,
          iceTint: 0xf7ebda,
        }
      );
    } else if (drink.key === 'house-latte') {
      vessel = this._buildLatteMugVessel(logoImg);
    } else if (drink.key === 'bom-bon') {
      vessel = this._buildBomBonVessel(logoImg);
    } else {
      vessel = this._buildColdBrewCanVessel(logoImg);
    }

    // Proud front-facing hero stance (every STAND BY C══OFFEE logo upright & clear!)
    const restTiltZ =
      drink.key === 'matcha-cloud' || drink.key === 'house-latte' || drink.key === 'bom-bon'
        ? 0.0
        : -0.025;
    vessel.rotation.z = restTiltZ;
    floatGroup.add(vessel);

    // Individual scaled-down photorealistic transparent cutout layers in true 3D depth
    const specs = FX_LAYOUTS[drink.key] || [];
    const items = specs.map((sp, i) => {
      const tex = this.loadTex(`./images/fx/${sp.file}`);
      const geo = new THREE.PlaneGeometry(sp.w, sp.h);
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: sp.op ?? 1.0,
        color: sp.tint ?? 0xffffff,
        toneMapped: !sp.rich, // keep creamy milk splashes vibrant without ACES grey compression!
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(sp.x, sp.y, sp.z);
      mesh.rotation.z = sp.rz || 0;
      const sx = sp.flipX ? -1 : 1;
      mesh.scale.set(sx, 1, 1);
      mesh.renderOrder = sp.z < 0 ? 0 : 10 + i;
      fxGroup.add(mesh);

      return {
        mesh,
        kind: sp.kind,
        home: new THREE.Vector3(sp.x, sp.y, sp.z),
        homeScale: new THREE.Vector3(sx, 1, 1),
        baseOpacity: sp.op ?? 1.0,
        baseRz: sp.rz || 0,
        depth: sp.depth || 1.0,
        phase: i * 1.37 + 0.4,
        bobAmp: sp.kind === 'item' ? 0.055 + (i % 3) * 0.022 : 0.02,
        swayAmp: sp.kind === 'item' ? 0.044 + (i % 2) * 0.024 : 0.012,
      };
    });

    // Subtle tiny specular air droplets
    const sparkleColor =
      drink.key === 'matcha-cloud'
        ? 0x9ce368
        : drink.key === 'cold-coffee'
          ? 0xf3ba73
          : drink.key === 'house-latte'
            ? 0x9e4d20
            : drink.key === 'bom-bon'
              ? 0xf7cb80
              : 0xbfe6f7;
    const rng = seeded(drink.key.length * 97 + 13);
    const spGeo = new THREE.SphereGeometry(1, 10, 10);
    const spMat = new THREE.MeshPhysicalMaterial({
      color: sparkleColor,
      roughness: 0.04,
      clearcoat: 1.0,
      envMapIntensity: 2.2,
    });
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(spGeo, spMat);
      const ang = rng() * Math.PI * 2;
      const rad = 1.25 + rng() * 1.65;
      const x = Math.cos(ang) * rad * 1.1;
      const y = Math.sin(ang) * rad * 0.64;
      const z = (rng() - 0.45) * 1.25;
      const sc = 0.012 + Math.pow(rng(), 2.3) * 0.028;
      m.position.set(x, y, z);
      m.scale.setScalar(sc);
      fxGroup.add(m);
      items.push({
        mesh: m,
        kind: 'spark',
        home: new THREE.Vector3(x, y, z),
        homeScale: new THREE.Vector3(sc, sc, sc),
        baseOpacity: 1.0,
        baseRz: 0,
        depth: 0.7 + rng() * 0.8,
        phase: rng() * Math.PI * 2,
        bobAmp: 0.075,
        swayAmp: 0,
      });
    }

    const baseVesselY =
      drink.key === 'cold-coffee'
        ? -0.14
        : drink.key === 'matcha-cloud' || drink.key === 'house-latte' || drink.key === 'sln9-can'
          ? -0.04
          : -0.02;

    return { key: drink.key, root, orbitGroup, floatGroup, fxGroup, vessel, items, baseVesselY };
  }

  _applyLighting(drink, animate = true) {
    const kc = new THREE.Color(drink.lightKey);
    const rc = new THREE.Color(drink.lightRim);
    const fc = new THREE.Color(drink.lightFill);
    if (!animate || this.reducedMotion) {
      this.keyLight.color.copy(kc);
      this.rimLight.color.copy(rc);
      this.fillLight.color.copy(fc);
      return;
    }
    gsap.to(this.keyLight.color, { r: kc.r, g: kc.g, b: kc.b, duration: 0.65, ease: 'power2.out' });
    gsap.to(this.rimLight.color, { r: rc.r, g: rc.g, b: rc.b, duration: 0.65, ease: 'power2.out' });
    gsap.to(this.fillLight.color, { r: fc.r, g: fc.g, b: fc.b, duration: 0.65, ease: 'power2.out' });
  }

  _introEntrance(slide) {
    if (this.reducedMotion) return;
    slide.floatGroup.position.set(0, 1.8, 0);
    slide.floatGroup.scale.set(0.78, 0.88, 0.78);
    this.currentRotY = -Math.PI * 0.55;
    this.targetRotY = 0; // Settles squarely facing the front STAND BY C══OFFEE logo!

    gsap.to(slide.floatGroup.position, { y: 0, duration: 1.1, ease: 'elastic.out(0.95, 0.64)' });
    gsap.to(slide.floatGroup.scale, { x: 1, y: 1, z: 1, duration: 0.88, ease: 'elastic.out(1, 0.58)' });

    slide.items.forEach((it, idx) => {
      const startMul = it.kind === 'mist' ? 0.55 : it.kind === 'splash' ? 0.42 : 0.2;
      it.mesh.position.set(it.home.x * startMul, it.home.y * startMul + (it.kind === 'item' ? 0.42 : 0), it.home.z);
      it.mesh.scale.set(it.homeScale.x * 0.05, it.homeScale.y * 0.05, 0.05);
      if (it.kind !== 'spark') it.mesh.material.opacity = 0;

      const delay = it.kind === 'mist' ? 0.08 : it.kind === 'splash' ? 0.14 : 0.2 + (idx % 10) * 0.03;
      gsap.to(it.mesh.position, {
        x: it.home.x,
        y: it.home.y,
        z: it.home.z,
        duration: it.kind === 'item' ? 0.92 : 0.82,
        delay,
        ease: 'back.out(1.52)',
      });
      gsap.to(it.mesh.scale, {
        x: it.homeScale.x,
        y: it.homeScale.y,
        z: it.homeScale.z,
        duration: 0.76,
        delay,
        ease: 'back.out(1.42)',
      });
      if (it.kind !== 'spark') {
        gsap.to(it.mesh.material, { opacity: it.baseOpacity, duration: 0.44, delay, ease: 'power2.out' });
      }
    });
  }

  setDrink(nextIndex, direction = 1) {
    const safeIdx = ((nextIndex % this.slides.length) + this.slides.length) % this.slides.length;
    if (safeIdx === this.activeIndex) return;

    const prev = this.slides[this.activeIndex];
    const next = this.slides[safeIdx];
    this.activeIndex = safeIdx;
    this._applyLighting(this.drinks[safeIdx], true);

    if (this.reducedMotion) {
      prev.root.visible = false;
      next.root.visible = true;
      this.targetRotY = 0;
      this.currentRotY = 0;
      return;
    }

    gsap.killTweensOf([
      prev.floatGroup.position,
      prev.floatGroup.scale,
      prev.floatGroup.rotation,
      next.floatGroup.position,
      next.floatGroup.scale,
      next.floatGroup.rotation,
    ]);

    gsap.to(prev.floatGroup.position, { x: -direction * 2.5, y: -2.15, duration: 0.4, ease: 'power3.in' });
    gsap.to(prev.floatGroup.rotation, { z: direction * 0.32, duration: 0.38, ease: 'power2.in' });
    gsap.to(prev.floatGroup.scale, {
      x: 0.45,
      y: 0.52,
      z: 0.45,
      duration: 0.38,
      ease: 'power2.in',
      onComplete: () => {
        if (this.slides[this.activeIndex] !== prev) {
          prev.root.visible = false;
          prev.floatGroup.position.set(0, 0, 0);
          prev.floatGroup.rotation.set(0, 0, 0);
          prev.floatGroup.scale.set(1, 1, 1);
        }
      },
    });
    prev.items.forEach((it) => {
      gsap.killTweensOf([it.mesh.position, it.mesh.scale, it.mesh.material]);
      gsap.to(it.mesh.position, {
        x: it.home.x * 1.45 - direction * 0.9,
        y: it.home.y - (it.kind === 'item' ? 1.1 : 0.4),
        duration: 0.34,
        ease: 'power2.in',
      });
      gsap.to(it.mesh.scale, {
        x: it.homeScale.x * 0.08,
        y: it.homeScale.y * 0.08,
        z: 0.08,
        duration: 0.3,
        ease: 'power2.in',
      });
      if (it.kind !== 'spark') {
        gsap.to(it.mesh.material, { opacity: 0, duration: 0.24 });
      }
    });

    next.root.visible = true;
    next.floatGroup.position.set(direction * 1.65, 2.7, 0);
    next.floatGroup.rotation.set(0, 0, -direction * 0.25);
    next.floatGroup.scale.set(0.6, 0.72, 0.6);
    this.velY = 0;
    this.targetRotX = 0.02;
    this.targetRotY = 0; // Always lands dead-front showing the STAND BY C══OFFEE logo!
    this.currentRotY = direction * Math.PI * 1.85;

    const tl = gsap.timeline({ delay: 0.14 });
    tl.to(next.floatGroup.position, { x: 0, y: 0, duration: 0.82, ease: 'back.out(1.22)' }, 0)
      .to(next.floatGroup.rotation, { z: 0, duration: 0.85, ease: 'elastic.out(1, 0.62)' }, 0)
      .to(next.floatGroup.scale, { x: 1.04, y: 0.95, z: 1.04, duration: 0.48, ease: 'power3.out' }, 0)
      .to(next.floatGroup.scale, { x: 1, y: 1, z: 1, duration: 0.54, ease: 'elastic.out(1, 0.5)' }, 0.44);

    next.items.forEach((it, idx) => {
      gsap.killTweensOf([it.mesh.position, it.mesh.scale, it.mesh.material]);
      const startMul = it.kind === 'mist' ? 0.45 : it.kind === 'splash' ? 0.28 : 0.22;
      const dropY = it.kind === 'item' ? 1.1 : 0.2;
      it.mesh.position.set(
        it.home.x * startMul + direction * 0.42,
        it.home.y * startMul + dropY,
        it.home.z
      );
      it.mesh.rotation.z = it.baseRz + (it.kind === 'item' ? -direction * 0.7 : 0);
      it.mesh.scale.set(it.homeScale.x * 0.04, it.homeScale.y * 0.04, 0.04);
      if (it.kind !== 'spark') it.mesh.material.opacity = 0;

      const delay =
        it.kind === 'mist'
          ? 0.2
          : it.kind === 'splash'
            ? 0.24 + (idx % 3) * 0.04
            : 0.3 + (idx % 10) * 0.026;

      gsap.to(it.mesh.position, {
        x: it.home.x,
        y: it.home.y,
        z: it.home.z,
        duration: it.kind === 'item' ? 0.86 : 0.72,
        delay,
        ease: 'back.out(1.58)',
      });
      gsap.to(it.mesh.rotation, { z: it.baseRz, duration: 0.88, delay, ease: 'back.out(1.35)' });
      gsap.to(it.mesh.scale, {
        x: it.homeScale.x,
        y: it.homeScale.y,
        z: it.homeScale.z,
        duration: 0.66,
        delay,
        ease: 'back.out(1.48)',
      });
      if (it.kind !== 'spark') {
        gsap.to(it.mesh.material, { opacity: it.baseOpacity, duration: 0.36, delay, ease: 'power2.out' });
      }
    });
  }

  burstIngredients() {
    const slide = this.slides[this.activeIndex];
    if (!slide || this.reducedMotion) return;

    this.targetRotY += Math.PI * 2;
    gsap.fromTo(
      slide.floatGroup.scale,
      { x: 1.08, y: 0.9, z: 1.08 },
      { x: 1, y: 1, z: 1, duration: 0.72, ease: 'elastic.out(1, 0.44)' }
    );

    slide.items.forEach((it, idx) => {
      const push = it.kind === 'mist' ? 1.18 : it.kind === 'splash' ? 1.22 : 1.36 + (idx % 3) * 0.07;
      gsap.to(it.mesh.position, {
        x: it.home.x * push,
        y: it.home.y * push + (it.kind === 'item' ? 0.14 : 0),
        z: it.home.z + (it.home.z > 0 ? 0.24 : -0.1),
        duration: 0.24,
        ease: 'power2.out',
        yoyo: true,
        repeat: 1,
        onComplete: () => it.mesh.position.copy(it.home),
      });
      if (it.kind === 'splash' || it.kind === 'mist') {
        gsap.to(it.mesh.scale, {
          x: it.homeScale.x * 1.12,
          y: it.homeScale.y * 1.12,
          duration: 0.24,
          ease: 'power2.out',
          yoyo: true,
          repeat: 1,
        });
      }
    });
  }

  resetView() {
    this.targetRotY = 0;
    this.targetRotX = 0.02;
    this.velY = 0;
  }

  setScrollProgress(ratio) {
    this.scrollOffset = Math.max(0, Math.min(1, ratio));
  }

  setPaused(paused) {
    this.isPaused = paused;
  }

  _bindEvents() {
    const el = this.canvas;
    const onDown = (e) => {
      this.isDragging = true;
      this.pointerStartX = e.clientX;
      this.pointerStartY = e.clientY;
      this.pointerStartTime = performance.now();
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.dragDist = 0;
      el.classList.add('is-grabbing');
      el.setPointerCapture?.(e.pointerId);
    };

    const onMove = (e) => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        this.mouseParallaxX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
        this.mouseParallaxY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      }
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.dragDist += Math.hypot(dx, dy);
      this.lastX = e.clientX;
      this.lastY = e.clientY;

      this.targetRotY += dx * 0.011;
      this.velY = dx * 0.0042;
      this.targetRotX = Math.max(-0.42, Math.min(0.45, this.targetRotX + dy * 0.0055));
    };

    const onUp = (e) => {
      if (!this.isDragging) return;
      this.isDragging = false;
      el.classList.remove('is-grabbing');
      el.releasePointerCapture?.(e.pointerId);

      const elapsed = performance.now() - this.pointerStartTime;
      const totalDx = e.clientX - this.pointerStartX;
      const totalDy = e.clientY - this.pointerStartY;

      if (
        e.pointerType === 'touch' &&
        elapsed < 260 &&
        Math.abs(totalDx) > 72 &&
        Math.abs(totalDx) > Math.abs(totalDy) * 1.8
      ) {
        this.onSwipe?.(totalDx < 0 ? 1 : -1);
        return;
      }

      if (this.dragDist < 9) {
        const now = performance.now();
        if (now - this.lastTapTime < 340) {
          this.burstIngredients();
          this.lastTapTime = 0;
        } else {
          this.lastTapTime = now;
        }
      }
    };

    el.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    if (!this.renderer || !this.canvas) return;
    const parent = this.canvas.parentElement;
    const w = parent ? parent.clientWidth : window.innerWidth;
    const h = parent ? parent.clientHeight : window.innerHeight;
    if (w === 0 || h === 0) return;

    this.camera.aspect = w / h;
    if (w < 540) {
      this.camera.position.z = 11.2;
      this.stageRoot.scale.setScalar(0.86);
      this.stageRoot.position.y = 0.25;
    } else if (w < 920) {
      this.camera.position.z = 9.2;
      this.stageRoot.scale.setScalar(0.94);
      this.stageRoot.position.y = 0.14;
    } else {
      this.camera.position.z = 7.35;
      this.stageRoot.scale.setScalar(1.02);
      this.stageRoot.position.y = 0;
    }
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  _startLoop() {
    const tick = () => {
      if (this.isDisposed) return;
      requestAnimationFrame(tick);
      if (this.isPaused || document.hidden) return;

      const dt = Math.min(0.05, this.clock.getDelta());
      const t = this.clock.elapsedTime;
      const slide = this.slides[this.activeIndex];
      if (!slide) return;

      if (!this.isDragging) {
        this.targetRotY += this.velY;
        this.velY *= 0.925;
        // Very gentle micro-breathing swivel so the front logo stays proudly facing you
        if (!this.reducedMotion && Math.abs(this.velY) < 0.0005) {
          this.targetRotY += Math.sin(t * 0.45) * 0.0003;
        }
      }

      this.currentRotY += (this.targetRotY - this.currentRotY) * Math.min(1, dt * 8.2);
      this.currentRotX += (this.targetRotX - this.currentRotX) * Math.min(1, dt * 7.2);

      const targetPX = this.reducedMotion ? 0 : this.mouseParallaxX;
      const targetPY = this.reducedMotion ? 0 : this.mouseParallaxY;
      this.smoothParX += (targetPX - this.smoothParX) * Math.min(1, dt * 5.2);
      this.smoothParY += (targetPY - this.smoothParY) * Math.min(1, dt * 5.2);

      slide.orbitGroup.rotation.y = this.currentRotY + this.smoothParX * 0.12;
      slide.orbitGroup.rotation.x = this.currentRotX + this.smoothParY * 0.07;

      if (!this.reducedMotion) {
        const lift = Math.sin(t * 1.48);
        slide.vessel.position.y = slide.baseVesselY + lift * 0.062;
        this.onShadowPulse?.(lift);

        const spinShift = Math.sin(this.currentRotY) * 0.2;
        for (let i = 0; i < slide.items.length; i++) {
          const it = slide.items[i];
          if (gsap.isTweening(it.mesh.position)) continue;
          const depthSign = it.home.z < 0 ? -1 : 1;
          const px = -this.smoothParX * 0.22 * it.depth + spinShift * it.home.z * 0.55;
          const py = this.smoothParY * 0.15 * it.depth + Math.sin(t * 1.25 + it.phase) * it.bobAmp;
          it.mesh.position.x = it.home.x + px;
          it.mesh.position.y = it.home.y + py;
          if (it.kind === 'item') {
            it.mesh.rotation.z = it.baseRz + Math.sin(t * 0.85 + it.phase) * it.swayAmp;
            it.mesh.rotation.y = this.smoothParX * 0.16 * depthSign;
            it.mesh.rotation.x = -this.smoothParY * 0.12;
          } else if (it.kind === 'splash') {
            it.mesh.rotation.y = this.smoothParX * 0.08;
            it.mesh.rotation.z = it.baseRz + Math.sin(t * 0.65 + it.phase) * 0.015;
          }
        }
      }

      this.stageRoot.position.y = (window.innerWidth < 540 ? 0.25 : 0) + this.scrollOffset * 0.9;

      const deg = ((Math.round((this.currentRotY * 180) / Math.PI) % 360) + 360) % 360;
      if (deg !== this.lastAngleSent) {
        this.lastAngleSent = deg;
        this.onAngleChange?.(deg);
      }

      this.renderer.render(this.scene, this.camera);
    };
    tick();
  }
}
