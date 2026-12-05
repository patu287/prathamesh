import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function finalizeTexture(
  canvas,
  { srgb = true, wrapS = THREE.RepeatWrapping, wrapT = THREE.ClampToEdgeWrapping, anisotropy = 16 } = {}
) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = wrapS;
  tex.wrapT = wrapT;
  tex.anisotropy = anisotropy;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function seeded(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function loadImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export function loadBrandLogo(url = './images/logo-transparent.png') {
  return loadImage(url);
}

// High-sharpness anisotropic texture loader for seamless UV wraps & RGBA cutout sprites
export function createAssetTextureLoader(maxAnisotropy = 16) {
  const loader = new THREE.TextureLoader();
  const cache = new Map();
  return (url, { wrapS = THREE.ClampToEdgeWrapping, wrapT = THREE.ClampToEdgeWrapping, srgb = true } = {}) => {
    const key = `${url}|${wrapS}|${wrapT}|${srgb}`;
    if (cache.has(key)) return cache.get(key);
    const tex = loader.load(url, (t) => {
      t.needsUpdate = true;
    });
    tex.wrapS = wrapS;
    tex.wrapT = wrapT;
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    cache.set(key, tex);
    return tex;
  };
}

// ============================================================================
// COMMERCIAL BEVERAGE STUDIO LIGHT-TENT (PMREM)
// Balanced bright fill + crisp narrow vertical strip-boxes (sigma 0.008)
// Gives solid, luminous packshot density with razor-sharp curved reflections!
// ============================================================================
export function createStudioEnvironment(renderer) {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x2a3137);

  const addPanel = (w, h, color, intensity, pos, lookAt = [0, 0, 0]) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const c = new THREE.Color(color).multiplyScalar(intensity);
    const mat = new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...pos);
    m.lookAt(...lookAt);
    envScene.add(m);
  };

  // Tall sharp left studio vertical strip-box
  addPanel(2.0, 16, 0xffffff, 4.6, [-6.8, 0.8, 5.4]);
  // Narrow secondary left specular hair-strip (real glossy PET / ceramic reflection)
  addPanel(0.45, 16, 0xf0f8ff, 5.2, [-4.2, 0.8, 6.8]);
  // Right warm-white vertical fill softbox
  addPanel(2.8, 16, 0xfff6e8, 3.8, [7.2, 1.0, 4.8]);
  // Clean rear rim kickers for crisp silhouette separation
  addPanel(1.6, 15, 0xf2faff, 4.6, [-6.2, 1.2, -5.8]);
  addPanel(1.8, 15, 0xfff0d6, 4.2, [6.2, 1.4, -5.6]);
  // Soft mid-dark contrast ribbons flanking front (prevents dull metallic gray while staying rich)
  addPanel(2.4, 16, 0x11171c, 1.0, [-2.2, 0, 7.8]);
  addPanel(2.2, 16, 0x11171c, 1.0, [3.1, 0, 7.6]);
  // Broad glowing overhead studio scrim
  addPanel(14, 12, 0xffffff, 3.0, [0, 9.2, 0.6]);
  // Crisp upper front catchlight bar
  addPanel(4.6, 0.9, 0xfffdf8, 2.4, [0, 4.8, 7.8]);
  // Warm studio sweep floor bounce
  addPanel(20, 20, 0x5c574f, 1.0, [0, -7.8, 0]);

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromScene(envScene, 0.008);
  pmrem.dispose();
  return rt;
}

// ============================================================================
// ARTISANAL KILN-FIRED PETROL-TEAL CERAMIC STONEWARE MAP (House Blend Latte)
// Slightly lighter, authentic medium-deep Stand By ceramic teal (#1f6280) with
// realistic subtle wheel-thrown horizontal bands & delicate kiln mineral flecks!
// ============================================================================
export function createStonewareGlazeTexture(anisotropy = 16) {
  const W = 1024;
  const H = 512;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  const rng = seeded(618);

  // Realistic kiln glaze pooling: slightly brighter satin-teal near rounded upper lip,
  // rich medium petrol-teal belly, subtly deeper teal-slate toward bottom foot!
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0.0, '#2a7596');
  g.addColorStop(0.16, '#1f6280');
  g.addColorStop(0.56, '#19536e');
  g.addColorStop(0.86, '#134258');
  g.addColorStop(1.0, '#0f3548');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Subtle hand-thrown potter's wheel horizontal tonal rings
  for (let y = 0; y < H; y += 2) {
    const wave = Math.sin(y * 0.11) * 0.022 + (rng() - 0.5) * 0.016;
    ctx.fillStyle = wave > 0 ? `rgba(145, 210, 232, ${wave})` : `rgba(6, 28, 40, ${-wave})`;
    ctx.fillRect(0, y, W, 2);
  }

  // Organic soft kiln glaze clouding (subtle depth like real handmade café stoneware!)
  for (let i = 0; i < 42; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const rx = 40 + rng() * 110;
    const ry = 18 + rng() * 48;
    const light = rng() > 0.48;
    for (const shift of [-W, 0, W]) {
      const rg = ctx.createRadialGradient(x + shift, y, 4, x + shift, y, rx);
      rg.addColorStop(0, light ? 'rgba(98, 178, 206, 0.055)' : 'rgba(5, 24, 36, 0.065)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.ellipse(x + shift, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Tiny realistic iron-speck ceramic glaze micro-freckles
  for (let i = 0; i < 620; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const r = 0.5 + rng() * 1.4;
    ctx.fillStyle = rng() > 0.35 ? 'rgba(6, 26, 38, 0.16)' : 'rgba(182, 224, 238, 0.12)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(c, { srgb: true, anisotropy });
}

// Warm speckled artisan oat-cream ceramic saucer glaze
export function createOatCeramicTexture(anisotropy = 8) {
  const S = 512;
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d');
  const rng = seeded(712);
  ctx.fillStyle = '#f2ede1';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 700; i++) {
    ctx.fillStyle = rng() > 0.4 ? 'rgba(128, 114, 96, 0.14)' : 'rgba(255, 255, 250, 0.25)';
    ctx.beginPath();
    ctx.arc(rng() * S, rng() * S, 0.5 + rng() * 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeTexture(c, { srgb: true, anisotropy });
}

// Realistic thick crystal glass bottom internal total-reflection texture
// Recreates the exact crisp dark/silver/white horizontal optical bands seen on heavy
// café highball & Gibraltar glass pucks (zero flat grey plastic, zero background bleed!)
export function createOpticalGlassBaseTexture(variant = 'matcha', anisotropy = 16) {
  const W = 1024;
  const H = 256;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');

  const topTint =
    variant === 'matcha' ? '#c8dbbc' : variant === 'coffee' ? '#e7d9c4' : '#f1dfc0';
  const darkBand =
    variant === 'matcha' ? '#2c382c' : variant === 'coffee' ? '#3d332a' : '#4a3520';
  const midBounce =
    variant === 'matcha' ? '#dbe4d7' : variant === 'coffee' ? '#ebe3d8' : '#f5e8cf';

  // Vertical internal total-reflection layering inside thick solid crystal glass base
  const vg = ctx.createLinearGradient(0, 0, 0, H);
  vg.addColorStop(0.0, topTint);
  vg.addColorStop(0.16, '#8f9e8a');
  vg.addColorStop(0.24, '#ffffff');   // sharp white inner ceiling reflection line
  vg.addColorStop(0.40, darkBand);    // dark optical refraction channel
  vg.addColorStop(0.58, '#8a928d');
  vg.addColorStop(0.76, '#f6f8f6');   // bright floor-bounce silver glass band
  vg.addColorStop(0.88, midBounce);
  vg.addColorStop(0.95, '#3b423d');   // crisp glass bottom heel contact line
  vg.addColorStop(1.0, '#ffffff');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);

  // Cylindrical vertical softbox highlights refracted around the curved crystal puck
  for (const [cx, rw, alpha, col] of [
    [W * 0.14, 90, 0.55, 'rgba(255,255,255,'],
    [W * 0.34, 65, 0.72, 'rgba(255,255,255,'],
    [W * 0.50, 140, 0.42, 'rgba(248,252,248,'],
    [W * 0.68, 55, 0.68, 'rgba(255,255,255,'],
    [W * 0.86, 80, 0.48, 'rgba(255,255,255,'],
    [W * 0.24, 52, 0.32, 'rgba(18,26,20,'],
    [W * 0.78, 54, 0.32, 'rgba(18,26,20,'],
  ]) {
    const hg = ctx.createLinearGradient(cx - rw, 0, cx + rw, 0);
    hg.addColorStop(0, `${col}0)`);
    hg.addColorStop(0.5, `${col}${alpha})`);
    hg.addColorStop(1, `${col}0)`);
    ctx.fillStyle = hg;
    ctx.fillRect(cx - rw, 0, rw * 2, H);
  }

  return finalizeTexture(c, { srgb: true, anisotropy });
}

// ============================================================================
// ZERO-HAZE MACRO CONDENSATION DROPLETS (2048×1024)
// 100% transparent between drops — keeps liquid photos & can typography solid!
// ============================================================================
export function createCrispDropletsTexture(seed = 29, density = 240, anisotropy = 16) {
  const W = 2048;
  const H = 1024;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  const rng = seeded(seed);
  ctx.clearRect(0, 0, W, H);

  // Ultra-fine sharp chilled micro-beads
  for (let i = 0; i < density * 1.8; i++) {
    const x = rng() * W;
    const y = H * (0.07 + rng() * 0.86);
    const r = 0.9 + rng() * 1.9;
    ctx.fillStyle = `rgba(6,16,12,${0.22 + rng() * 0.14})`;
    ctx.beginPath();
    ctx.arc(x + 0.6, y + 0.9, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255,255,255,${0.62 + rng() * 0.34})`;
    ctx.beginPath();
    ctx.arc(x - r * 0.26, y - r * 0.28, r * 0.52, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distinct crystal-clear beaded water droplets (dark refracted bottom crescent + pinpoint white glint)
  for (let i = 0; i < density; i++) {
    const x = rng() * W;
    const y = H * (0.07 + rng() * 0.85);
    const rx = 2.2 + Math.pow(rng(), 2.75) * 7.8;
    const ry = rx * (1.06 + rng() * 0.42);

    for (const shift of [0, x < 20 ? W : x > W - 20 ? -W : 99999]) {
      if (shift === 99999) continue;
      const dx = x + shift;

      ctx.fillStyle = `rgba(4, 14, 10, ${0.28 + Math.min(0.26, rx * 0.03)})`;
      ctx.beginPath();
      ctx.ellipse(dx + rx * 0.14, y + ry * 0.28, rx * 0.96, ry * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();

      const dg = ctx.createRadialGradient(dx - rx * 0.25, y - ry * 0.25, rx * 0.05, dx, y, ry * 1.04);
      dg.addColorStop(0.0, 'rgba(255, 255, 255, 0.78)');
      dg.addColorStop(0.30, 'rgba(255, 255, 255, 0.06)');
      dg.addColorStop(0.76, 'rgba(10, 22, 16, 0.24)');
      dg.addColorStop(0.94, 'rgba(255, 255, 255, 0.68)');
      dg.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.ellipse(dx, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.99)';
      ctx.beginPath();
      ctx.ellipse(dx - rx * 0.28, y - ry * 0.30, Math.max(0.9, rx * 0.26), Math.max(0.7, rx * 0.18), -0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Subtle vertical condensation drip trails
  for (let i = 0; i < 8; i++) {
    const x = rng() * W;
    const y0 = H * (0.14 + rng() * 0.42);
    const len = H * (0.11 + rng() * 0.20);
    const w = 1.5 + rng() * 1.8;
    const ex = x + (rng() - 0.5) * 12;
    const cx = x + (rng() - 0.5) * 16;
    const tg = ctx.createLinearGradient(0, y0, 0, y0 + len);
    tg.addColorStop(0, 'rgba(255,255,255,0)');
    tg.addColorStop(0.55, 'rgba(255,255,255,0.24)');
    tg.addColorStop(1, 'rgba(255,255,255,0.72)');
    ctx.strokeStyle = tg;
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.quadraticCurveTo(cx, y0 + len * 0.55, ex, y0 + len);
    ctx.stroke();

    const ey = y0 + len;
    ctx.fillStyle = 'rgba(6,16,12,0.44)';
    ctx.beginPath();
    ctx.ellipse(ex + 1.3, ey + 2.2, w * 2.0, w * 2.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.ellipse(ex - 0.7, ey - 1.0, w * 0.85, w * 1.15, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(c, { srgb: true, anisotropy });
}

// Wheel-thrown kiln ceramic micro-glaze bump
export function createCeramicBumpMap(anisotropy = 8) {
  const S = 512;
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d');
  const rng = seeded(303);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 2) {
    const v = 123 + Math.floor(Math.sin(y * 0.16) * 5 + (rng() - 0.5) * 4);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, S, 2);
  }
  for (let i = 0; i < 550; i++) {
    const v = 114 + Math.floor(rng() * 28);
    ctx.fillStyle = `rgba(${v},${v},${v},0.34)`;
    ctx.beginPath();
    ctx.arc(rng() * S, rng() * S, 0.8 + rng() * 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeTexture(c, { srgb: false, anisotropy });
}

// Anisotropic horizontal brushed metal roughness map for SLN 9 can body
export function createBrushedMetalRoughnessMap(anisotropy = 16) {
  const W = 1024;
  const H = 1024;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  const rng = seeded(512);
  ctx.fillStyle = '#424242';
  ctx.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y++) {
    const v = 42 + Math.floor(rng() * 34);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, W, 1);
  }
  return finalizeTexture(c, { srgb: false, anisotropy });
}

// Soft radial ambient-occlusion contact shadow grounding the mug on its saucer
export function createRadialShadowTexture() {
  const S = 256;
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, S * 0.12, S / 2, S / 2, S * 0.5);
  g.addColorStop(0.0, 'rgba(6, 20, 30, 0.62)');
  g.addColorStop(0.55, 'rgba(6, 20, 30, 0.30)');
  g.addColorStop(1.0, 'rgba(6, 20, 30, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return finalizeTexture(c, {
    srgb: true,
    wrapS: THREE.ClampToEdgeWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    anisotropy: 4,
  });
}

// ============================================================================
// ULTRA-SHARP 3K VECTOR-GRADE TINTED LOGO CURVED DECAL
// Note: Drawn at cx = W * 0.5 (u = 0.5); mesh is rotated rotation.y = Math.PI
// so u = 0.5 sits dead-center facing the +Z camera, upright & left-to-right!
// ============================================================================
function drawTintedLogo(ctx, img, x, y, w, h, color) {
  if (!img) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${Math.round(h * 0.44)}px "Bricolage Grotesque", sans-serif`;
    ctx.fillText('STAND BY', x + w / 2, y + h * 0.28);
    ctx.fillText('C══OFFEE', x + w / 2, y + h * 0.72);
    ctx.restore();
    return;
  }
  const off = makeCanvas(Math.ceil(w * 2), Math.ceil(h * 2));
  const octx = off.getContext('2d');
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  octx.drawImage(img, 0, 0, off.width, off.height);
  octx.globalCompositeOperation = 'source-in';
  octx.fillStyle = color;
  octx.fillRect(0, 0, off.width, off.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(off, x, y, w, h);
}

export function createCupLogoDecalTexture(
  logoImg,
  { color = '#072a3d', scale = 1, yOffset = 0.60, backText = true, subtleRim = true, anisotropy = 16 } = {}
) {
  const W = 3072;
  const H = 1536;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, W, H);

  const aspect = logoImg ? logoImg.width / logoImg.height : 668 / 212;
  const drawW = 860 * scale;
  const drawH = drawW / aspect;
  const cx = W * 0.5;
  const cy = H * yOffset;

  ctx.save();
  if (subtleRim) {
    ctx.shadowColor = color === '#072a3d' ? 'rgba(255,255,255,0.52)' : 'rgba(0,0,0,0.48)';
    ctx.shadowBlur = color === '#072a3d' ? 12 : 8;
    ctx.shadowOffsetY = 2;
  }
  drawTintedLogo(ctx, logoImg, cx - drawW / 2, cy - drawH / 2, drawW, drawH, color);
  ctx.restore();

  if (backText) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.92;
    ctx.textAlign = 'center';
    if (subtleRim) {
      ctx.shadowColor = color === '#072a3d' ? 'rgba(255,255,255,0.48)' : 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 8;
    }
    for (const bx of [0, W]) {
      ctx.font = '700 38px "JetBrains Mono", monospace';
      ctx.fillText('YOUR NEIGHBOURHOOD FIX', bx, H * 0.48);
      ctx.font = '600 26px "JetBrains Mono", monospace';
      ctx.fillText('PALI HILL, BANDRA WEST  ·  WORLI', bx, H * 0.555);
      ctx.fillText('CHIKMAGALUR SLN 9  ·  4,200 FT ASL', bx, H * 0.625);
      ctx.fillText('07:30 AM – 01:00 AM  ·  @STANDBYCOFFEE__', bx, H * 0.695);
    }
    ctx.restore();
  }

  return finalizeTexture(c, { srgb: true, wrapS: THREE.RepeatWrapping, anisotropy });
}

// ============================================================================
// 5. SLN 9 NITRO COLD BREW CAN — 3K Vibrant Craft Satin Specialty Wrap
// Bold Stand By signature palette: warm oat-cream + jewel petrol-teal +
// roasted copper-cognac + golden amber + topographic 4,200 ft contour lines!
// Drawn with front face at u = 0.5; mesh is rotated rotation.y = Math.PI!
// ============================================================================
export function createCanLabelTexture(logoImg, anisotropy = 16) {
  const W = 3072;
  const H = 1536;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  const rng = seeded(250);

  // Rich warm satin oat-cream label canvas (keeps ink saturated & luminous!)
  const base = ctx.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0.0, '#efe3cb');
  base.addColorStop(0.18, '#faf4e6');
  base.addColorStop(0.52, '#fffaf0');
  base.addColorStop(0.80, '#f3e7cf');
  base.addColorStop(1.0, '#e5d4b4');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);

  // Subtle metallic satin horizontal micro-grain
  for (let y = 0; y < H; y += 2) {
    const a = 0.012 + rng() * 0.022;
    ctx.fillStyle = rng() > 0.5 ? `rgba(255,252,244,${a})` : `rgba(148,96,42,${a})`;
    ctx.fillRect(0, y, W, 1);
  }

  // Subtle Chikmagalur 4,200 ft topographic elevation contour rings in warm copper-gold
  ctx.save();
  ctx.strokeStyle = 'rgba(198, 108, 42, 0.13)';
  ctx.lineWidth = 4;
  for (const [ox, oy] of [
    [W * 0.5, 760],
    [W * 0.18, 520],
    [W * 0.82, 520],
    [0, 820],
    [W, 820],
  ]) {
    for (let ring = 1; ring <= 6; ring++) {
      ctx.beginPath();
      ctx.ellipse(ox, oy, ring * 135, ring * 78, ring * 0.09, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Warm vertical golden glow behind front typography panel
  const centerGlow = ctx.createRadialGradient(W * 0.5, 720, 60, W * 0.5, 720, 620);
  centerGlow.addColorStop(0, 'rgba(244, 186, 98, 0.22)');
  centerGlow.addColorStop(0.65, 'rgba(244, 186, 98, 0.06)');
  centerGlow.addColorStop(1, 'rgba(244, 186, 98, 0)');
  ctx.fillStyle = centerGlow;
  ctx.fillRect(0, 0, W, H);

  // Roasted copper-terracotta TOP architectural collar band
  const topGrad = ctx.createLinearGradient(0, 0, 0, 178);
  topGrad.addColorStop(0, '#8d3011');
  topGrad.addColorStop(0.55, '#c14c1e');
  topGrad.addColorStop(1, '#9e3a16');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, W, 178);

  // Deep jewel petrol-teal LOWER belly architectural band
  const botGrad = ctx.createLinearGradient(0, H - 340, 0, H);
  botGrad.addColorStop(0, '#0a4462');
  botGrad.addColorStop(0.45, '#073147');
  botGrad.addColorStop(1, '#041f2e');
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, H - 340, W, 340);

  // Subtle top/bottom neck seam contact AO
  const topAO = ctx.createLinearGradient(0, 0, 0, 40);
  topAO.addColorStop(0, 'rgba(0,0,0,0.34)');
  topAO.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = topAO;
  ctx.fillRect(0, 0, W, 40);

  const botAO = ctx.createLinearGradient(0, H - 38, 0, H);
  botAO.addColorStop(0, 'rgba(0,0,0,0)');
  botAO.addColorStop(1, 'rgba(0,0,0,0.36)');
  ctx.fillStyle = botAO;
  ctx.fillRect(0, H - 38, W, 38);

  // Gleaming anodized golden-amber double trim stripes
  const goldGrad = ctx.createLinearGradient(0, 0, W, 0);
  goldGrad.addColorStop(0.0, '#e39634');
  goldGrad.addColorStop(0.28, '#f8c973');
  goldGrad.addColorStop(0.50, '#eda13e');
  goldGrad.addColorStop(0.74, '#f8c973');
  goldGrad.addColorStop(1.0, '#e39634');
  ctx.fillStyle = goldGrad;
  ctx.fillRect(0, 178, W, 18);
  ctx.fillRect(0, H - 358, W, 18);
  ctx.fillRect(0, H - 134, W, 6);

  // Crisp inner accent hairline
  ctx.fillStyle = 'rgba(8, 59, 86, 0.22)';
  ctx.fillRect(0, 214, W, 4);

  // Top collar ticker in warm bright ivory
  ctx.fillStyle = '#fff5e2';
  ctx.font = '700 29px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  for (let i = 0; i < 4; i++) {
    ctx.fillText('18-HR NITRO STEEP  ·  ZERO SUGAR  ·  SERVE ICE COLD', W * (0.125 + i * 0.25), 112);
  }

  // FRONT FACE (u = 0.5 -> +Z camera via rotation.y = Math.PI!)
  const cx = W * 0.5;
  const aspect = logoImg ? logoImg.width / logoImg.height : 668 / 212;
  const lw = 660;
  const lh = lw / aspect;
  drawTintedLogo(ctx, logoImg, cx - lw / 2, 254, lw, lh, '#07344c');

  // Vibrant FILLED amber-gold origin badge pill
  ctx.fillStyle = '#ec9d39';
  ctx.beginPath();
  ctx.roundRect(cx - 295, 502, 590, 74, 37);
  ctx.fill();
  ctx.strokeStyle = '#9e3a16';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#062638';
  ctx.font = '800 33px "JetBrains Mono", monospace';
  ctx.fillText('CHIKMAGALUR · SLN 9', cx, 551);

  // Iconic TWO-TONE monumental poster typography: COLD (deep petrol) / BREW (roasted copper)!
  ctx.font = '900 286px "Barlow Condensed", sans-serif';
  // Subtle warm offset depth shadow for crisp print pop
  ctx.fillStyle = 'rgba(236, 157, 57, 0.28)';
  ctx.fillText('COLD', cx + 8, 848);
  ctx.fillStyle = '#07354e';
  ctx.fillText('COLD', cx, 842);

  ctx.fillStyle = 'rgba(7, 53, 78, 0.16)';
  ctx.fillText('BREW', cx + 8, 1084);
  ctx.fillStyle = '#c14c1e';
  ctx.fillText('BREW', cx, 1078);

  // Clean micro craft tag flanking COLD BREW
  ctx.fillStyle = '#0b4a69';
  ctx.font = '700 24px "JetBrains Mono", monospace';
  ctx.fillText('★  SINGLE ESTATE DRAFT NITRO  ★', cx, 1142);

  // Lower jewel-petrol hero spec strip
  ctx.fillStyle = '#fff5e0';
  ctx.font = '700 36px "JetBrains Mono", monospace';
  ctx.fillText('100% ARABICA  ·  4,200 FT ASL  ·  250 ML', cx, H - 252);

  // Tasting notes gold-outlined mini pills inside lower petrol band
  const notes = ['CACAO NIB', 'STONE FRUIT', 'CRISP FINISH'];
  notes.forEach((n, idx) => {
    const px = cx + (idx - 1) * 268;
    ctx.strokeStyle = 'rgba(244, 189, 103, 0.78)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(px - 118, H - 216, 236, 48, 24);
    ctx.stroke();
    ctx.fillStyle = '#f8c973';
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.fillText(n, px, H - 184);
  });

  // Side batch & EAN barcode flanks (u = 0.23 & 0.77)
  ctx.save();
  for (const sx of [W * 0.235, W * 0.765]) {
    ctx.textAlign = 'center';
    // Copper accent diamond rule
    ctx.fillStyle = '#c14c1e';
    ctx.fillRect(sx - 120, 616, 240, 8);

    ctx.fillStyle = '#07344c';
    ctx.font = '800 28px "JetBrains Mono", monospace';
    ctx.fillText('SMALL BATCH NITRO', sx, 668);
    ctx.fillStyle = '#7a3518';
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.fillText('NITROGEN INFUSED · MUMBAI', sx, 708);
    ctx.fillStyle = '#0a405c';
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText('NET VOL. 250 ML / 8.4 FL OZ', sx, 744);

    // Crisp cream barcode card with subtle petrol frame
    ctx.fillStyle = '#fffdf8';
    ctx.beginPath();
    ctx.roundRect(sx - 134, 774, 268, 146, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(7,52,76,0.28)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#07344c';
    const bars = [3, 1, 2, 1, 4, 2, 1, 3, 1, 1, 2, 4, 1, 2, 3, 1, 2, 1, 3, 2, 1, 4, 1, 2, 3];
    let bx = sx - 112;
    for (let b = 0; b < bars.length; b++) {
      const bw = bars[b] * 2.15;
      if (b % 2 === 0) ctx.fillRect(bx, 794, bw, 84);
      bx += bw + 3.15;
    }
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.fillText('8 906123 094200', sx, 904);

    // Lower petrol-band roast seal
    ctx.fillStyle = '#f8c973';
    ctx.font = '700 24px "JetBrains Mono", monospace';
    ctx.fillText('CRACK · POUR · RESET', sx, H - 220);
  }
  ctx.restore();

  // BACK FACE: Chikmagalur Estate Bean Passport
  ctx.textAlign = 'center';
  for (const bx of [0, W]) {
    ctx.fillStyle = '#07344c';
    ctx.font = '800 48px "Bricolage Grotesque", sans-serif';
    ctx.fillText('ESTATE BEAN PASSPORT', bx, 368);
    ctx.fillStyle = '#c14c1e';
    ctx.beginPath();
    ctx.roundRect(bx - 220, 404, 440, 10, 5);
    ctx.fill();
    ctx.font = '700 31px "JetBrains Mono", monospace';
    const specs = [
      ['ORIGIN', 'CHIKMAGALUR ESTATE'],
      ['VARIETAL', 'SELECTION 9 (SLN 9)'],
      ['ALTITUDE', '4,200 FT ASL'],
      ['PROCESS', 'YEAST MACERATED / HONEY'],
      ['ROAST', 'MEDIUM-DARK SMALL BATCH'],
      ['NOTES', 'DARK COCOA · STONE FRUIT'],
      ['BREWED', 'BANDRA WEST & WORLI'],
    ];
    specs.forEach(([k, v], i) => {
      const sy = 502 + i * 86;
      ctx.fillStyle = '#c14c1e';
      ctx.textAlign = 'right';
      ctx.fillText(k, bx - 78, sy);
      ctx.fillStyle = '#07344c';
      ctx.textAlign = 'left';
      ctx.fillText(v, bx - 44, sy);
      ctx.fillStyle = 'rgba(7,52,76,0.12)';
      ctx.fillRect(bx - 290, sy + 24, 580, 2);
    });
    ctx.textAlign = 'center';
  }

  // Bottom collar ticker repeated around full circumference
  ctx.fillStyle = '#f8c973';
  ctx.font = '700 28px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  for (let i = 0; i < 4; i++) {
    ctx.fillText('BANDRA WEST  ·  WORLI  ·  @STANDBYCOFFEE__', W * (0.125 + i * 0.25), H - 58);
  }

  return finalizeTexture(c, { srgb: true, wrapS: THREE.RepeatWrapping, anisotropy });
}
