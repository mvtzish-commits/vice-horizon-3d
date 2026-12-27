// VICE HORIZON 3D — Consolidated Rendering & FX ES Module
// Contains: ContactShadows, DynamicCubemapFX, VolumetricLightsFX, NeonBloom, RainFX, PlanarRefl, InstancedFoliage

// --- ContactShadows ---
export const { ContactShadows, bindContactShadowsDeps } = (() => {
// VICE HORIZON 3D — ContactShadows ES Module
// Pooled radial & chassis contact shadows
const THREE = globalThis.THREE;

let state = null;
let playerGroup = null;
let _getGroundHeight = () => 0;
function bindContactShadowsDeps(deps = {}) {
  if (deps.state !== undefined) state = deps.state;
  if (deps.playerGroup !== undefined) playerGroup = deps.playerGroup;
  if (deps.getGroundHeight) _getGroundHeight = deps.getGroundHeight;
}
const ContactShadows = (function(){
  let enabled = true;
  let group = null;
  let charGeo = null, vehGeo = null;
  let charTex = null, vehTex = null;
  const charPool = [];
  const vehPool = [];
  let charUsed = 0;
  let vehUsed = 0;

  function createCharTexture() {
    const cv = document.createElement('canvas');
    cv.width = 64; cv.height = 64;
    const ctx = cv.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
    g.addColorStop(0.00, 'rgba(6, 10, 18, 0.72)');
    g.addColorStop(0.32, 'rgba(6, 10, 18, 0.44)');
    g.addColorStop(0.68, 'rgba(6, 10, 18, 0.16)');
    g.addColorStop(1.00, 'rgba(6, 10, 18, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(cv);
    tex.needsUpdate = true;
    return tex;
  }

  function createVehTexture() {
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 256;
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, 128, 256);

    // Soft outer ground AO halo
    const outer = ctx.createRadialGradient(64, 128, 20, 64, 128, 122);
    outer.addColorStop(0.00, 'rgba(4, 8, 16, 0.56)');
    outer.addColorStop(0.52, 'rgba(4, 8, 16, 0.36)');
    outer.addColorStop(0.84, 'rgba(4, 8, 16, 0.12)');
    outer.addColorStop(1.00, 'rgba(4, 8, 16, 0.0)');
    ctx.save();
    ctx.translate(64, 128);
    ctx.scale(0.58, 1.0);
    ctx.translate(-64, -128);
    ctx.fillStyle = outer;
    ctx.fillRect(-100, -10, 328, 276);
    ctx.restore();

    // Core rounded chassis shadow
    ctx.fillStyle = 'rgba(4, 8, 16, 0.48)';
    ctx.beginPath();
    const rx = 28, ry = 30, rw = 72, rh = 196, rad = 24;
    ctx.moveTo(rx + rad, ry);
    ctx.lineTo(rx + rw - rad, ry);
    ctx.quadraticCurveTo(rx + rw, ry, rx + rw, ry + rad);
    ctx.lineTo(rx + rw, ry + rh - rad);
    ctx.quadraticCurveTo(rx + rw, ry + rh, rx + rw - rad, ry + rh);
    ctx.lineTo(rx + rad, ry + rh);
    ctx.quadraticCurveTo(rx, ry + rh, rx, ry + rh - rad);
    ctx.lineTo(rx, ry + rad);
    ctx.quadraticCurveTo(rx, ry, rx + rad, ry);
    ctx.closePath();
    ctx.fill();

    // 4 darker tire contact lobes at corners
    const wheels = [[34, 62], [94, 62], [34, 194], [94, 194]];
    for (let i = 0; i < wheels.length; i++) {
      const wx = wheels[i][0], wy = wheels[i][1];
      const wg = ctx.createRadialGradient(wx, wy, 2, wx, wy, 18);
      wg.addColorStop(0.0, 'rgba(0, 0, 0, 0.52)');
      wg.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.arc(wx, wy, 18, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.needsUpdate = true;
    return tex;
  }

  function ensureInit(s) {
    if (group) return;
    group = new THREE.Group();
    group.name = 'ContactShadowsGroup';
    charGeo = new THREE.PlaneBufferGeometry(1, 1);
    charGeo.rotateX(-Math.PI / 2);
    vehGeo = new THREE.PlaneBufferGeometry(1, 1);
    vehGeo.rotateX(-Math.PI / 2);
    charTex = createCharTexture();
    vehTex = createVehTexture();
    s.add(group);
  }

  function getCharMesh() {
    if (charUsed < charPool.length) return charPool[charUsed++];
    const mat = new THREE.MeshBasicMaterial({
      map: charTex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });
    const m = new THREE.Mesh(charGeo, mat);
    m.renderOrder = 4;
    m.frustumCulled = false;
    m.visible = false;
    group.add(m);
    charPool.push(m);
    charUsed++;
    return m;
  }

  function getVehMesh() {
    if (vehUsed < vehPool.length) return vehPool[vehUsed++];
    const mat = new THREE.MeshBasicMaterial({
      map: vehTex,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });
    const m = new THREE.Mesh(vehGeo, mat);
    m.renderOrder = 4;
    m.frustumCulled = false;
    m.visible = false;
    group.add(m);
    vehPool.push(m);
    vehUsed++;
    return m;
  }

  function safeGroundY(x, z, y) {
    if (typeof _getGroundHeight === 'function') {
      const g = _getGroundHeight(x, z, y);
      if (isFinite(g)) return g;
    }
    return 0;
  }

  function placeChar(camPos, x, y, z, scale, maxDistSq, baseOp) {
    const dx = x - camPos.x, dz = z - camPos.z;
    const dSq = dx * dx + dz * dz;
    if (dSq > maxDistSq) return;
    const gY = safeGroundY(x, z, y);
    const hAbove = Math.max(0, y - gY);
    if (hAbove > 9.0) return;
    const fade = Math.max(0, 1.0 - hAbove / 5.5);
    const distFade = Math.max(0, 1.0 - Math.max(0, dSq - maxDistSq * 0.5) / (maxDistSq * 0.5));
    const op = baseOp * fade * distFade;
    if (op < 0.03) return;
    const m = getCharMesh();
    const s = scale * (1.0 + hAbove * 0.14);
    m.position.set(x, gY + 0.034, z);
    m.scale.set(s, 1, s);
    m.material.opacity = op;
    m.visible = true;
  }

  function placeVehicle(camPos, v, maxDistSq, baseOp) {
    if (!v || !v.mesh || !v.mesh.visible) return;
    const x = v.x, z = v.z, y = v.y || 0;
    const dx = x - camPos.x, dz = z - camPos.z;
    const dSq = dx * dx + dz * dz;
    if (dSq > maxDistSq) return;
    const isHeli = v.vehType === 'heli';
    const gY = safeGroundY(x, z, y);
    const hAbove = Math.max(0, y - gY);
    const maxH = isHeli ? 42.0 : 8.5;
    if (hAbove > maxH) return;
    const fade = isHeli ? Math.max(0.08, 1.0 - hAbove / 42.0) : Math.max(0, 1.0 - hAbove / 5.2);
    const distFade = Math.max(0, 1.0 - Math.max(0, dSq - maxDistSq * 0.5) / (maxDistSq * 0.5));
    const op = baseOp * fade * distFade * (isHeli ? 0.65 : 1.0);
    if (op < 0.03) return;
    const sp = v.spec || {};
    const vw = (sp.width || 2.1) * 1.38 * (1.0 + hAbove * (isHeli ? 0.025 : 0.06));
    const vl = (sp.length || 4.6) * 1.24 * (1.0 + hAbove * (isHeli ? 0.025 : 0.06));
    const m = getVehMesh();
    m.position.set(x, gY + 0.032, z);
    m.rotation.set(0, v.yaw || 0, 0);
    m.scale.set(vw, 1, vl);
    m.material.opacity = op;
    m.visible = true;
  }

  function update(s, c) {
    if (!s || !c) return;
    ensureInit(s);
    if (!enabled) {
      group.visible = false;
      return;
    }
    group.visible = true;
    charUsed = 0;
    vehUsed = 0;

    const camPos = c.position;
    const tm = (typeof state !== 'undefined' && state) ? (state.timeMode | 0) : 1;
    const vehOp = tm === 2 ? 0.68 : (tm === 0 ? 0.84 : 0.78);
    const charOp = tm === 2 ? 0.56 : (tm === 0 ? 0.76 : 0.68);
    const vehMaxDistSq = (typeof vhQuality !== 'undefined' && vhQuality === 'low') ? 65 * 65 : 105 * 105;
    const charMaxDistSq = (typeof vhQuality !== 'undefined' && vhQuality === 'low') ? 42 * 42 : 68 * 68;

    // Vehicles
    if (typeof vehicles !== 'undefined' && vehicles && vehicles.length) {
      for (let i = 0; i < vehicles.length; i++) {
        placeVehicle(camPos, vehicles[i], vehMaxDistSq, vehOp);
      }
    }

    // Player character
    if (typeof state !== 'undefined' && state && !state.inVehicle && !state.dead && state.cameraMode !== '1P') {
      if (typeof playerGroup !== 'undefined' && playerGroup && playerGroup.visible) {
        placeChar(camPos, state.x, state.y || 0, state.z, 1.35, charMaxDistSq, charOp * 1.05);
      }
    }

    // NPCs
    if (typeof npcs !== 'undefined' && npcs && npcs.length) {
      for (let i = 0; i < npcs.length; i++) {
        const n = npcs[i];
        if (!n || n.dead || !n.mesh || !n.mesh.visible) continue;
        placeChar(camPos, n.x, n.y || 0, n.z, n.isChild ? 0.92 : 1.24, charMaxDistSq, charOp);
      }
    }

    // Military base soldiers
    if (typeof baseSoldiers !== 'undefined' && baseSoldiers && baseSoldiers.length) {
      for (let i = 0; i < baseSoldiers.length; i++) {
        const b = baseSoldiers[i];
        if (!b || b.dead || !b.mesh || !b.mesh.visible) continue;
        placeChar(camPos, b.x, b.y || 0, b.z, 1.3, charMaxDistSq, charOp);
      }
    }

    // Barricade officers
    if (typeof barricadeOfficers !== 'undefined' && barricadeOfficers && barricadeOfficers.length) {
      for (let i = 0; i < barricadeOfficers.length; i++) {
        const bo = barricadeOfficers[i];
        if (!bo || bo.dead || !bo.officer || !bo.officer.visible) continue;
        placeChar(camPos, bo.x, bo.y || 0, bo.z, 1.28, charMaxDistSq, charOp);
      }
    }

    // Dismounted police units
    if (typeof policeUnits !== 'undefined' && policeUnits && policeUnits.length) {
      for (let i = 0; i < policeUnits.length; i++) {
        const pu = policeUnits[i];
        if (!pu || pu.dead || !pu.dismounted || !pu.officer || !pu.officer.visible) continue;
        placeChar(camPos, pu.ox, pu.y || 0, pu.oz, 1.28, charMaxDistSq, charOp);
      }
    }

    // Special NPCs
    if (typeof cafeWorker !== 'undefined' && cafeWorker && !cafeWorker.dead && cafeWorker.mesh && cafeWorker.mesh.visible) {
      placeChar(camPos, cafeWorker.x, cafeWorker.y || 0, cafeWorker.z, 1.22, charMaxDistSq, charOp);
    }
    if (typeof brinksCollector !== 'undefined' && brinksCollector && brinksCollector.active && brinksCollector.mesh && brinksCollector.mesh.visible) {
      placeChar(camPos, brinksCollector.x, brinksCollector.y || 0, brinksCollector.z, 1.3, charMaxDistSq, charOp);
    }
    if (typeof cafeBoss !== 'undefined' && cafeBoss && cafeBoss.active && cafeBoss.mesh && cafeBoss.mesh.visible) {
      placeChar(camPos, cafeBoss.x, cafeBoss.y || 0, cafeBoss.z, 1.28, charMaxDistSq, charOp);
    }

    // Hide unused pooled meshes
    for (let i = charUsed; i < charPool.length; i++) charPool[i].visible = false;
    for (let i = vehUsed; i < vehPool.length; i++) vehPool[i].visible = false;
  }

  function setEnabled(v) {
    enabled = !!v;
    if (!enabled && group) group.visible = false;
  }

  function isEnabled() {
    return enabled;
  }

  function getGroup() {
    return group;
  }

  return { update, setEnabled, isEnabled, getGroup };
})();

return { ContactShadows, bindContactShadowsDeps };
})();

// --- DynamicCubemapFX ---
export const { DynamicCubemapFX, bindDynamicCubemapDeps } = (() => {
// VICE HORIZON 3D — DynamicCubemapFX ES Module
// Round-robin CubeCamera reflections for vehicles
const THREE = globalThis.THREE;

let state = null;
let buildings = [];
function bindDynamicCubemapDeps(deps = {}) {
  if (deps.state !== undefined) state = deps.state;
  if (deps.buildings !== undefined) buildings = deps.buildings;
}
const DynamicCubemapFX = (() => {
  let cubeRT = null;
  let cubeCam = null;
  let activeVeh = null;
  let activeMats = [];
  let lastUpdateMs = 0;
  let lastX = 1e9, lastY = 1e9, lastZ = 1e9;
  let forceFlag = false;
  let _rrFace = 0;
  const isMob = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || '');
  const SIZE = 128;
  const MIN_INTERVAL_MS = isMob ? 1200 : 900;
  const MIN_MOVE_DIST = isMob ? 12.0 : 9.0;

  function _ensureInit(r) {
    if (cubeRT && cubeCam) return true;
    try {
      cubeRT = new THREE.WebGLCubeRenderTarget(SIZE, {
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
        magFilter: THREE.LinearFilter,
        type: THREE.UnsignedByteType
      });
      cubeRT.texture.encoding = r.outputEncoding || THREE.sRGBEncoding;
      cubeCam = new THREE.CubeCamera(0.85, 220, cubeRT);
      return true;
    } catch (_) {
      cubeRT = null;
      cubeCam = null;
      return false;
    }
  }

  function _collectReflectiveMats(v) {
    const list = [];
    const seen = new Set();
    function addMat(m) {
      if (!m || seen.has(m)) return;
      if (m.isMeshPhysicalMaterial || (m.isMeshStandardMaterial && (m.metalness || 0) >= 0.65 && (m.roughness || 1) <= 0.35)) {
        seen.add(m);
        list.push(m);
      }
    }
    if (v && v.body && v.body.material) addMat(v.body.material);
    if (v && v.chassis) {
      v.chassis.traverse(obj => {
        if (obj && obj.isMesh && obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach(addMat);
          else addMat(obj.material);
        }
      });
    }
    return list;
  }

  function _releaseActive() {
    if (activeMats.length) {
      for (let i = 0; i < activeMats.length; i++) {
        const m = activeMats[i];
        if (m && m.envMap === (cubeRT && cubeRT.texture)) {
          m.envMap = null;
          m.needsUpdate = true;
        }
      }
      activeMats = [];
    }
    activeVeh = null;
  }

  function _pickTargetVehicle() {
    if (typeof state === 'undefined' || !state) return null;
    const inV = state.inVehicle;
    if (inV && !inV.dead && inV.mesh && inV.vehType !== 'tank' && inV.vehType !== 'chopper') {
      return inV;
    }
    if (typeof vehicles === 'undefined' || !Array.isArray(vehicles)) return null;
    let best = null, bestD = 22.0;
    const px = state.x || 0, pz = state.z || 0;
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (!v || v.dead || !v.mesh || v.vehType === 'tank' || v.vehType === 'chopper') continue;
      const d = Math.hypot((v.x || 0) - px, (v.z || 0) - pz);
      if (d < bestD) { bestD = d; best = v; }
    }
    return best;
  }

  function forceUpdate() {
    forceFlag = false;
  }

  function handleContextRestored() {
    if (cubeRT) { try { cubeRT.dispose(); } catch (_) {} }
    cubeRT = null;
    cubeCam = null;
    _releaseActive();
    forceFlag = false;
  }

  let _enabled = false;
  function update(r, sc) {
    if (!_enabled) return;
    if (!r || !sc || !state || !state.started) return;
    if (window._vhPerfGov && window._vhPerfGov.tier >= 1) return;
    if (!_ensureInit(r)) return;

    const target = _pickTargetVehicle();
    if (!target) {
      if (activeVeh) _releaseActive();
      return;
    }

    if (target !== activeVeh) {
      _releaseActive();
      activeVeh = target;
      activeMats = _collectReflectiveMats(target);
      for (let i = 0; i < activeMats.length; i++) {
        if (activeMats[i].envMap !== cubeRT.texture) {
          activeMats[i].envMap = cubeRT.texture;
          activeMats[i].needsUpdate = true;
        }
      }
      forceFlag = false;
    }

    const nowMs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    const tx = target.x || 0, ty = (target.y || 0) + 1.25, tz = target.z || 0;
    const moved = Math.hypot(tx - lastX, ty - lastY, tz - lastZ);

    if (!forceFlag) {
      if (nowMs - lastUpdateMs < MIN_INTERVAL_MS) return;
      if (moved < MIN_MOVE_DIST && (nowMs - lastUpdateMs) < 900) return;
    }

    const doFull = forceFlag;
    forceFlag = false;
    lastUpdateMs = nowMs;
    lastX = tx; lastY = ty; lastZ = tz;

    // Capture surrounding neon lights, streetlamps, buildings, and sky into the cubemap
    const prevTarget = r.getRenderTarget();
    const prevShadowAuto = r.shadowMap ? r.shadowMap.autoUpdate : false;
    const prevTone = r.toneMapping;
    const prevVis = target.mesh.visible;

    try {
      target.mesh.visible = false;
      if (r.shadowMap) r.shadowMap.autoUpdate = false;
      r.toneMapping = THREE.NoToneMapping;
      cubeCam.position.set(tx, ty, tz);
      if (window.DynamicSky && window.DynamicSky.update) {
        window.DynamicSky.update(sc, cubeCam);
      }
      // Always update 1 cubemap face per tick (eliminates 6x single-frame car-entry crash/stall)
      if (cubeCam.children && cubeCam.children.length === 6) {
        cubeCam.updateMatrixWorld();
        const faceIdx = _rrFace;
        _rrFace = (_rrFace + 1) % 6;
        const faceCam = cubeCam.children[faceIdx];
        if (faceCam) { r.setRenderTarget(cubeRT, faceIdx); r.render(sc, faceCam); }
      }
    } catch (_) {
      // fail-safe: leave previous cubemap intact
    } finally {
      target.mesh.visible = prevVis;
      if (r.shadowMap) r.shadowMap.autoUpdate = prevShadowAuto;
      r.toneMapping = prevTone;
      r.setRenderTarget(prevTarget);
    }
  }

  return { update, forceUpdate, handleContextRestored, setEnabled(v){ _enabled = !!v; if (!_enabled) _releaseActive(); }, isEnabled(){ return _enabled; } };
})();

return { DynamicCubemapFX, bindDynamicCubemapDeps };
})();

// --- VolumetricLightsFX ---
export const { VolumetricLightsFX, bindVolumetricLightsDeps } = (() => {
// VICE HORIZON 3D — VolumetricLightsFX ES Module
// Volumetric headlight cones & taillight flares
const THREE = globalThis.THREE;

let state = null;
function bindVolumetricLightsDeps(deps = {}) {
  if (deps.state !== undefined) state = deps.state;
}
const VolumetricLightsFX = (() => {
  let _beamGeo = null;
  let _hlTex = null;
  let _tlTex = null;
  let _beamMatDay = null;
  const _entries = [];

  function _makeGlowTex(innerCol, midCol, streakCol, streakWidth) {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    g.addColorStop(0.0, innerCol);
    g.addColorStop(0.22, midCol);
    g.addColorStop(0.55, 'rgba(0,0,0,0.12)');
    g.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    if (streakCol) {
      ctx.save();
      ctx.translate(64, 64);
      const sg = ctx.createLinearGradient(-64, 0, 64, 0);
      sg.addColorStop(0.0, 'rgba(0,0,0,0)');
      sg.addColorStop(0.28, streakCol);
      sg.addColorStop(0.50, innerCol);
      sg.addColorStop(0.72, streakCol);
      sg.addColorStop(1.0, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg;
      ctx.globalAlpha = 0.72;
      ctx.fillRect(-64, -(streakWidth || 4) * 0.5, 128, streakWidth || 4);
      ctx.restore();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function _ensureAssets() {
    if (_beamGeo) return;
    // Open-ended tapered cone oriented along -Z (pointing forward from headlight)
    _beamGeo = new THREE.CylinderGeometry(0.14, 1.48, 12.2, 14, 1, true);
    _beamGeo.translate(0, -6.1, 0);
    _beamGeo.rotateX(Math.PI / 2);

    _hlTex = _makeGlowTex('rgba(255,253,235,0.95)', 'rgba(254,240,138,0.52)', 'rgba(254,249,195,0.22)', 5);
    _tlTex = _makeGlowTex('rgba(255,220,220,0.96)', 'rgba(239,68,68,0.62)', 'rgba(255,30,30,0.34)', 7);

    _beamMatDay = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(0xfff5cf) },
        uOpacity: { value: 0.24 }
      },
      vertexShader: [
        'varying vec2 vUv;',
        'varying vec3 vNormalV;',
        'varying vec3 vViewPos;',
        'void main() {',
        '  vUv = uv;',
        '  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);',
        '  vViewPos = -mvPos.xyz;',
        '  vNormalV = normalize(normalMatrix * normal);',
        '  gl_Position = projectionMatrix * mvPos;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 uColor;',
        'uniform float uOpacity;',
        'varying vec2 vUv;',
        'varying vec3 vNormalV;',
        'varying vec3 vViewPos;',
        'void main() {',
        '  // vUv.y = 1.0 near headlight lens, 0.0 at far tip',
        '  float axial = smoothstep(0.0, 0.85, vUv.y) * smoothstep(1.0, 0.90, vUv.y);',
        '  vec3 N = normalize(vNormalV);',
        '  vec3 V = normalize(vViewPos);',
        '  float edge = pow(abs(dot(N, V)), 1.45);',
        '  float a = axial * edge * uOpacity;',
        '  if (a < 0.004) discard;',
        '  gl_FragColor = vec4(uColor * (1.15 + vUv.y * 0.45), a);',
        '}'
      ].join('\n'),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });
  }

  function attachToCar(chassis, W, L, hlMeshes, blMeshes, blMat) {
    _ensureAssets();
    const hlSprites = [];
    const beams = [];
    const tlSprites = [];

    const hlMatSpr = new THREE.SpriteMaterial({
      map: _hlTex,
      color: 0xfef9c3,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const tlMatSpr = new THREE.SpriteMaterial({
      map: _tlTex,
      color: 0xff2a2a,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    [-W * 0.35, W * 0.35].forEach(hx => {
      const beam = new THREE.Mesh(_beamGeo, _beamMatDay);
      beam.position.set(hx, 0.58, -L * 0.52);
      beam.rotation.x = -0.055;
      beam.renderOrder = 4;
      chassis.add(beam);
      beams.push(beam);
      if (hlMeshes) hlMeshes.push(beam);

      const spr = new THREE.Sprite(hlMatSpr);
      spr.position.set(hx, 0.60, -L * 0.57);
      spr.scale.set(1.35, 0.95, 1);
      spr.renderOrder = 5;
      chassis.add(spr);
      hlSprites.push(spr);
      if (hlMeshes) hlMeshes.push(spr);
    });

    [-W * 0.34, W * 0.34].forEach(bx => {
      const spr = new THREE.Sprite(tlMatSpr);
      spr.position.set(bx, 0.64, L * 0.57);
      spr.scale.set(1.15, 0.72, 1);
      spr.renderOrder = 5;
      chassis.add(spr);
      tlSprites.push(spr);
      if (blMeshes) blMeshes.push(spr);
    });

    _entries.push({ chassis, beams, hlSprites, hlMatSpr, tlSprites, tlMatSpr, blMat });
  }

  function update() {
    if (!_beamMatDay) return;
    const tm = (typeof state !== 'undefined' && state) ? (state.timeMode | 0) : 0;
    const wm = (typeof weatherMode !== 'undefined') ? weatherMode : 0;
    const rainBoost = wm === 2 ? 1.45 : (wm === 1 ? 1.25 : 1.0);
    const beamAlpha = (tm === 2 ? 0.34 : (tm === 1 ? 0.19 : 0.08)) * rainBoost;
    const hlAlpha = (tm === 2 ? 0.85 : (tm === 1 ? 0.56 : 0.34)) * Math.min(1.25, rainBoost);
    const tlIdle = (tm === 2 ? 0.52 : (tm === 1 ? 0.32 : 0.18));

    _beamMatDay.uniforms.uOpacity.value = Math.min(0.55, beamAlpha);

    for (let i = 0; i < _entries.length; i++) {
      const e = _entries[i];
      if (!e.chassis) continue;
      e.hlMatSpr.opacity = Math.min(0.95, hlAlpha);

      const isBraking = !!(e.blMat && e.blMat.color && e.blMat.color.r > 0.75 && e.blMat.color.g < 0.35);
      const isWrecked = !!(e.blMat && e.blMat.color && e.blMat.color.r < 0.1);
      if (isWrecked) {
        e.tlMatSpr.opacity = 0;
        continue;
      }
      const targetOp = isBraking ? 0.92 : tlIdle;
      const targetSX = isBraking ? 2.25 : 1.15;
      const targetSY = isBraking ? 1.18 : 0.70;
      e.tlMatSpr.opacity += (targetOp - e.tlMatSpr.opacity) * 0.25;
      for (let j = 0; j < e.tlSprites.length; j++) {
        const s = e.tlSprites[j];
        s.scale.x += (targetSX - s.scale.x) * 0.25;
        s.scale.y += (targetSY - s.scale.y) * 0.25;
      }
    }
  }

  return { attachToCar, update };
})();

return { VolumetricLightsFX, bindVolumetricLightsDeps };
})();

// --- NeonBloom ---
export const { NeonBloom, bindNeonBloomDeps } = (() => {
// VICE HORIZON 3D — NeonBloom ES Module
// Post-processing pipeline: dual-scale bloom, SSAO, god rays, fog, color grading & FXAA
const THREE = globalThis.THREE;
const isMobile = !!globalThis.VH_IS_MOBILE;

let scene = null;
let renderer = null;
let state = null;
let _getGlLost = () => false;
function bindNeonBloomDeps(deps = {}) {
  if (deps.scene !== undefined) scene = deps.scene;
  if (deps.renderer !== undefined) renderer = deps.renderer;
  if (deps.state !== undefined) state = deps.state;
  if (deps.isGlLost) _getGlLost = deps.isGlLost;
}
const NeonBloom = (function(){
  let enabled = true;
  let godRaysEnabled = !isMobile;
  let ssaoEnabled = false;
  let atmoFogEnabled = true;
  let colorGradeEnabled = true;
  let fxaaEnabled = true;
  let supportsDepthTex = false;
  let quality = isMobile ? 'low' : 'high';
  let ready = false;
  let failed = false;
  let width = Math.max(1, window.innerWidth);
  let height = Math.max(1, window.innerHeight);

  let quadScene = null;
  let quadCam = null;
  let quadMesh = null;

  let sceneRT = null;
  let sceneDepthTex = null;
  let rtHalfA = null, rtHalfB = null;
  let rtQuarterA = null, rtQuarterB = null;
  let rtGodRays = null;
  let rtSsaoA = null, rtSsaoB = null;
  let rtComp = null;

  let brightMat = null;
  let blurMat = null;
  let godRayMat = null;
  let ssaoMat = null;
  let ssaoBlurMat = null;
  let compMat = null;
  let fxaaMat = null;
  let useHalfFloat = false;
  let prevDpr = 1;

  // Distant solar/lunar disc & corona for volumetric God Rays anchoring
  let sunDiscSprite = null;
  let sunDiscMat = null;
  const _grDir = new THREE.Vector3();
  const _grCamFwd = new THREE.Vector3();
  const _grSunWorld = new THREE.Vector3();
  const _grSunProj = new THREE.Vector3();
  const _afFogColor = new THREE.Color();
  const _afHorizonColor = new THREE.Color();
  const _afSunScatterColor = new THREE.Color();
  const _afSunDir = new THREE.Vector3();
  const _afRainFog = new THREE.Color(0x52657a);
  const _afRainHor = new THREE.Color(0x6b7f96);
  const _afStormFog = new THREE.Color(0x1f2b3d);
  const _afStormHor = new THREE.Color(0x334155);
  const _cgShadowTint = new THREE.Color(0.98, 0.96, 1.04);
  const _cgHighlightTint = new THREE.Color(1.06, 0.99, 0.92);
  const _cgRainCool = new THREE.Color(0.94, 0.98, 1.04);
  let _afTime = 0;
  let _afLastMs = 0;

  function safeRenderTarget(w, h, type, withDepthTex) {
    const rw = Math.max(1, w | 0);
    const rh = Math.max(1, h | 0);
    const opts = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: type,
      depthBuffer: true,
      stencilBuffer: false
    };
    let depthTex = null;
    if (withDepthTex && supportsDepthTex) {
      const isWebGL2 = !!(renderer.capabilities && renderer.capabilities.isWebGL2);
      depthTex = new THREE.DepthTexture(rw, rh);
      depthTex.format = THREE.DepthFormat;
      depthTex.type = isWebGL2 ? THREE.UnsignedIntType : THREE.UnsignedShortType;
      depthTex.minFilter = THREE.NearestFilter;
      depthTex.magFilter = THREE.NearestFilter;
      depthTex.generateMipmaps = false;
      opts.depthTexture = depthTex;
    }
    const rt = new THREE.WebGLRenderTarget(rw, rh, opts);
    return { rt, depthTex };
  }

  function safeBlurTarget(w, h, type) {
    return new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: type,
      depthBuffer: false,
      stencilBuffer: false
    });
  }

  function canUseHalfFloat() {
    try {
      const gl = renderer.getContext();
      const isWebGL2 = !!(renderer.capabilities && renderer.capabilities.isWebGL2);
      if (isWebGL2 && gl.getExtension('EXT_color_buffer_float')) return true;
      if (!isWebGL2 && gl.getExtension('OES_texture_half_float') && gl.getExtension('EXT_color_buffer_half_float')) return true;
    } catch (_) {}
    return false;
  }

  function canUseDepthTexture(rtType) {
    try {
      const gl = renderer.getContext();
      const isWebGL2 = !!(renderer.capabilities && renderer.capabilities.isWebGL2);
      if (!isWebGL2 && !gl.getExtension('WEBGL_depth_texture')) return false;
      const dt = new THREE.DepthTexture(4, 4);
      dt.format = THREE.DepthFormat;
      dt.type = isWebGL2 ? THREE.UnsignedIntType : THREE.UnsignedShortType;
      dt.minFilter = THREE.NearestFilter;
      dt.magFilter = THREE.NearestFilter;
      dt.generateMipmaps = false;
      const testRT = new THREE.WebGLRenderTarget(4, 4, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
        type: rtType,
        depthBuffer: true,
        stencilBuffer: false,
        depthTexture: dt
      });
      const prev = renderer.getRenderTarget();
      renderer.setRenderTarget(testRT);
      const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
      renderer.setRenderTarget(prev);
      testRT.dispose();
      dt.dispose();
      return status === gl.FRAMEBUFFER_COMPLETE;
    } catch (_) {
      return false;
    }
  }

  function disposeTargets() {
    [sceneRT, rtHalfA, rtHalfB, rtQuarterA, rtQuarterB, rtGodRays, rtSsaoA, rtSsaoB, rtComp].forEach(rt => {
      if (rt && typeof rt.dispose === 'function') {
        try { rt.dispose(); } catch (_) {}
      }
    });
    if (sceneDepthTex && typeof sceneDepthTex.dispose === 'function') {
      try { sceneDepthTex.dispose(); } catch (_) {}
    }
    sceneRT = rtHalfA = rtHalfB = rtQuarterA = rtQuarterB = rtGodRays = rtSsaoA = rtSsaoB = rtComp = null;
    sceneDepthTex = null;
  }

  function allocTargets(w, h) {
    disposeTargets();
    const dpr = Math.min(renderer.getPixelRatio ? renderer.getPixelRatio() : 1, quality === 'low' ? 1 : 1.5);
    prevDpr = dpr;
    const rw = Math.max(2, Math.round(w * dpr));
    const rh = Math.max(2, Math.round(h * dpr));
    const hw = Math.max(2, Math.round(rw * (quality === 'low' ? 0.35 : 0.5)));
    const hh = Math.max(2, Math.round(rh * (quality === 'low' ? 0.35 : 0.5)));
    const qw = Math.max(2, Math.round(rw * 0.25));
    const qh = Math.max(2, Math.round(rh * 0.25));
    const sw = Math.max(2, Math.round(rw * (quality === 'low' ? 0.4 : 0.5)));
    const sh = Math.max(2, Math.round(rh * (quality === 'low' ? 0.4 : 0.5)));

    const rtType = useHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType;
    const mainRes = safeRenderTarget(rw, rh, rtType, supportsDepthTex);
    sceneRT = mainRes.rt;
    sceneDepthTex = mainRes.depthTex;
    rtHalfA = safeBlurTarget(hw, hh, rtType);
    rtHalfB = safeBlurTarget(hw, hh, rtType);
    rtQuarterA = safeBlurTarget(qw, qh, rtType);
    rtQuarterB = safeBlurTarget(qw, qh, rtType);
    rtGodRays = safeBlurTarget(qw, qh, rtType);
    rtSsaoA = safeBlurTarget(sw, sh, THREE.UnsignedByteType);
    rtSsaoB = safeBlurTarget(sw, sh, THREE.UnsignedByteType);
    rtComp = safeBlurTarget(rw, rh, THREE.UnsignedByteType);
  }

  function init() {
    if (failed) return false;
    try {
      useHalfFloat = false;
      if (canUseHalfFloat()) {
        try {
          const testRT = safeBlurTarget(4, 4, THREE.HalfFloatType);
          const prev = renderer.getRenderTarget();
          renderer.setRenderTarget(testRT);
          const gl = renderer.getContext();
          const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
          renderer.setRenderTarget(prev);
          testRT.dispose();
          if (status === gl.FRAMEBUFFER_COMPLETE) useHalfFloat = true;
        } catch (_) {
          useHalfFloat = false;
        }
      }
      const rtType = useHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType;
      supportsDepthTex = canUseDepthTexture(rtType);

      quadScene = new THREE.Scene();
      quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      const geo = new THREE.PlaneBufferGeometry(2, 2);

      brightMat = new THREE.ShaderMaterial({
        uniforms: {
          tDiffuse: { value: null },
          uThreshold: { value: 0.62 },
          uKnee: { value: 0.32 },
          uNeonBoost: { value: 0.9 }
        },
        vertexShader: [
          'varying vec2 vUv;',
          'void main() {',
          '  vUv = uv;',
          '  gl_Position = vec4(position.xy, 0.0, 1.0);',
          '}'
        ].join('\n'),
        fragmentShader: [
          'uniform sampler2D tDiffuse;',
          'uniform float uThreshold;',
          'uniform float uKnee;',
          'uniform float uNeonBoost;',
          'varying vec2 vUv;',
          'void main() {',
          '  vec3 col = max(texture2D(tDiffuse, vUv).rgb, vec3(0.0));',
          '  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));',
          '  float maxC = max(col.r, max(col.g, col.b));',
          '  float minC = min(col.r, min(col.g, col.b));',
          '  float sat = (maxC > 0.001) ? ((maxC - minC) / maxC) : 0.0;',
          '  float soft = clamp(luma - uThreshold + uKnee, 0.0, 2.0 * uKnee);',
          '  soft = (soft * soft) / (4.0 * max(uKnee, 0.0001));',
          '  float lumaContrib = max(soft, luma - uThreshold);',
          '  float chromaGate = smoothstep(0.42, 0.85, sat) * smoothstep(0.18, 0.65, maxC);',
          '  float weight = max(lumaContrib / max(luma, 0.0001), chromaGate * uNeonBoost * 0.65);',
          '  vec3 glow = col * clamp(weight, 0.0, 2.2);',
          '  glow = mix(vec3(dot(glow, vec3(0.2126, 0.7152, 0.0722))), glow, 1.28);',
          '  glow = clamp(glow, vec3(0.0), vec3(4.0));',
          '  gl_FragColor = vec4(glow, 1.0);',
          '}'
        ].join('\n'),
        depthTest: false,
        depthWrite: false
      });

      blurMat = new THREE.ShaderMaterial({
        uniforms: {
          tDiffuse: { value: null },
          uDirection: { value: new THREE.Vector2(1, 0) },
          uInvSize: { value: new THREE.Vector2(1 / 512, 1 / 512) }
        },
        vertexShader: [
          'varying vec2 vUv;',
          'void main() {',
          '  vUv = uv;',
          '  gl_Position = vec4(position.xy, 0.0, 1.0);',
          '}'
        ].join('\n'),
        fragmentShader: [
          'uniform sampler2D tDiffuse;',
          'uniform vec2 uDirection;',
          'uniform vec2 uInvSize;',
          'varying vec2 vUv;',
          'void main() {',
          '  vec2 stepUv = uDirection * uInvSize;',
          '  vec3 sum = texture2D(tDiffuse, vUv).rgb * 0.227027;',
          '  sum += texture2D(tDiffuse, vUv + stepUv * 1.384615).rgb * 0.316216;',
          '  sum += texture2D(tDiffuse, vUv - stepUv * 1.384615).rgb * 0.316216;',
          '  sum += texture2D(tDiffuse, vUv + stepUv * 3.230769).rgb * 0.070270;',
          '  sum += texture2D(tDiffuse, vUv - stepUv * 3.230769).rgb * 0.070270;',
          '  gl_FragColor = vec4(sum, 1.0);',
          '}'
        ].join('\n'),
        depthTest: false,
        depthWrite: false
      });

      ssaoMat = new THREE.ShaderMaterial({
        uniforms: {
          tDepth: { value: null },
          uInvDepthSize: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
          uNear: { value: 0.05 },
          uFar: { value: 380.0 },
          uTanHalfFov: { value: 0.6745 },
          uAspect: { value: 1.77 },
          uRadius: { value: 1.15 },
          uBias: { value: 0.065 },
          uIntensity: { value: 1.35 },
          uTaps: { value: 12 }
        },
        vertexShader: [
          'varying vec2 vUv;',
          'void main() {',
          '  vUv = uv;',
          '  gl_Position = vec4(position.xy, 0.0, 1.0);',
          '}'
        ].join('\n'),
        fragmentShader: [
          'uniform sampler2D tDepth;',
          'uniform vec2 uInvDepthSize;',
          'uniform float uNear;',
          'uniform float uFar;',
          'uniform float uTanHalfFov;',
          'uniform float uAspect;',
          'uniform float uRadius;',
          'uniform float uBias;',
          'uniform float uIntensity;',
          'uniform int uTaps;',
          'varying vec2 vUv;',
          'float linearizeDepth(float d) {',
          '  float z_n = 2.0 * d - 1.0;',
          '  return (2.0 * uNear * uFar) / max(0.0001, (uFar + uNear - z_n * (uFar - uNear)));',
          '}',
          'vec3 getViewPos(vec2 uv, float linZ) {',
          '  vec2 ndc = uv * 2.0 - 1.0;',
          '  return vec3(ndc.x * uTanHalfFov * uAspect * linZ, ndc.y * uTanHalfFov * linZ, -linZ);',
          '}',
          'float ign(vec2 p) {',
          '  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));',
          '}',
          'void main() {',
          '  float rawC = texture2D(tDepth, vUv).x;',
          '  float linC = linearizeDepth(rawC);',
          '  if (linC >= uFar * 0.90 || rawC >= 0.9999) {',
          '    gl_FragColor = vec4(1.0);',
          '    return;',
          '  }',
          '  float distFade = 1.0 - smoothstep(42.0, 128.0, linC);',
          '  if (distFade <= 0.001) {',
          '    gl_FragColor = vec4(1.0);',
          '    return;',
          '  }',
          '  vec2 ox = vec2(uInvDepthSize.x * 1.5, 0.0);',
          '  vec2 oy = vec2(0.0, uInvDepthSize.y * 1.5);',
          '  float dL = linearizeDepth(texture2D(tDepth, vUv - ox).x);',
          '  float dR = linearizeDepth(texture2D(tDepth, vUv + ox).x);',
          '  float dD = linearizeDepth(texture2D(tDepth, vUv - oy).x);',
          '  float dU = linearizeDepth(texture2D(tDepth, vUv + oy).x);',
          '  vec3 pC = getViewPos(vUv, linC);',
          '  vec3 pL = getViewPos(vUv - ox, dL);',
          '  vec3 pR = getViewPos(vUv + ox, dR);',
          '  vec3 pD = getViewPos(vUv - oy, dD);',
          '  vec3 pU = getViewPos(vUv + oy, dU);',
          '  vec3 dx = (abs(dR - linC) < abs(linC - dL)) ? (pR - pC) : (pC - pL);',
          '  vec3 dy = (abs(dU - linC) < abs(linC - dD)) ? (pU - pC) : (pC - pD);',
          '  vec3 normal = normalize(cross(dx, dy) + vec3(0.0, 0.0, 1e-6));',
          '  float baseAngle = ign(gl_FragCoord.xy) * 6.2831853;',
          '  float uvRadY = clamp((uRadius / max(linC * uTanHalfFov * 2.0, 0.8)), 0.004, 0.065);',
          '  vec2 uvRad = vec2(uvRadY / max(uAspect, 0.5), uvRadY);',
          '  float occ = 0.0;',
          '  float wSum = 0.0;',
          '  const int MAX_TAPS = 12;',
          '  float invTaps = 1.0 / float(uTaps);',
          '  for (int i = 0; i < MAX_TAPS; i++) {',
          '    if (i >= uTaps) break;',
          '    float fi = (float(i) + 0.5) * invTaps;',
          '    float ang = baseAngle + float(i) * 2.39996323;',
          '    float rScale = sqrt(fi);',
          '    vec2 sUv = clamp(vUv + vec2(cos(ang), sin(ang)) * uvRad * rScale, vec2(0.002), vec2(0.998));',
          '    float sLin = linearizeDepth(texture2D(tDepth, sUv).x);',
          '    vec3 sPos = getViewPos(sUv, sLin);',
          '    vec3 diff = sPos - pC;',
          '    float dist = length(diff);',
          '    if (dist > 0.0005) {',
          '      float nDot = max(0.0, dot(normal, diff / dist) - uBias);',
          '      float rangeCheck = smoothstep(0.0, 1.0, uRadius * 1.45 / max(abs(linC - sLin), 0.001));',
          '      float distAtten = 1.0 / (1.0 + dist * dist * 0.45);',
          '      occ += nDot * rangeCheck * distAtten;',
          '    }',
          '    wSum += 1.0;',
          '  }',
          '  float ao = 1.0 - clamp((occ / max(wSum, 1.0)) * uIntensity * 2.35, 0.0, 0.85);',
          '  ao = mix(1.0, ao, distFade);',
          '  gl_FragColor = vec4(ao, ao, ao, 1.0);',
          '}'
        ].join('\n'),
        depthTest: false,
        depthWrite: false
      });

      ssaoBlurMat = new THREE.ShaderMaterial({
        uniforms: {
          tAo: { value: null },
          tDepth: { value: null },
          uDirection: { value: new THREE.Vector2(1, 0) },
          uInvSize: { value: new THREE.Vector2(1 / 640, 1 / 360) },
          uNear: { value: 0.05 },
          uFar: { value: 380.0 }
        },
        vertexShader: [
          'varying vec2 vUv;',
          'void main() {',
          '  vUv = uv;',
          '  gl_Position = vec4(position.xy, 0.0, 1.0);',
          '}'
        ].join('\n'),
        fragmentShader: [
          'uniform sampler2D tAo;',
          'uniform sampler2D tDepth;',
          'uniform vec2 uDirection;',
          'uniform vec2 uInvSize;',
          'uniform float uNear;',
          'uniform float uFar;',
          'varying vec2 vUv;',
          'float linearizeDepth(float d) {',
          '  float z_n = 2.0 * d - 1.0;',
          '  return (2.0 * uNear * uFar) / max(0.0001, (uFar + uNear - z_n * (uFar - uNear)));',
          '}',
          'void main() {',
          '  float cD = linearizeDepth(texture2D(tDepth, vUv).x);',
          '  float sum = texture2D(tAo, vUv).r * 0.30;',
          '  float wSum = 0.30;',
          '  vec2 stepUv = uDirection * uInvSize * 1.45;',
          '  float depthScale = 1.0 / max(0.45, cD * 0.14);',
          '  for (int i = -3; i <= 3; i++) {',
          '    if (i == 0) continue;',
          '    vec2 uv = clamp(vUv + stepUv * float(i), vec2(0.001), vec2(0.999));',
          '    float sD = linearizeDepth(texture2D(tDepth, uv).x);',
          '    float dW = exp(-abs(sD - cD) * depthScale * 1.8);',
          '    float gW = (i == -1 || i == 1) ? 0.22 : ((i == -2 || i == 2) ? 0.12 : 0.06);',
          '    float w = dW * gW;',
          '    sum += texture2D(tAo, uv).r * w;',
          '    wSum += w;',
          '  }',
          '  float ao = sum / max(wSum, 0.0001);',
          '  gl_FragColor = vec4(ao, ao, ao, 1.0);',
          '}'
        ].join('\n'),
        depthTest: false,
        depthWrite: false
      });

      godRayMat = new THREE.ShaderMaterial({
        uniforms: {
          tScene: { value: null },
          uSunPos: { value: new THREE.Vector2(0.5, 0.72) },
          uRayColor: { value: new THREE.Color(0xffdca0) },
          uDensity: { value: 0.92 },
          uWeight: { value: 0.095 },
          uDecay: { value: 0.94 },
          uExposure: { value: 0.62 },
          uThreshold: { value: 0.42 },
          uAspect: { value: 1.77 },
          uSamples: { value: 24 }
        },
        vertexShader: [
          'varying vec2 vUv;',
          'void main() {',
          '  vUv = uv;',
          '  gl_Position = vec4(position.xy, 0.0, 1.0);',
          '}'
        ].join('\n'),
        fragmentShader: [
          'uniform sampler2D tScene;',
          'uniform vec2 uSunPos;',
          'uniform vec3 uRayColor;',
          'uniform float uDensity;',
          'uniform float uWeight;',
          'uniform float uDecay;',
          'uniform float uExposure;',
          'uniform float uThreshold;',
          'uniform float uAspect;',
          'uniform int uSamples;',
          'varying vec2 vUv;',
          'float hash12(vec2 p) {',
          '  vec3 p3 = fract(vec3(p.xyx) * 0.1031);',
          '  p3 += dot(p3, p3.yzx + 33.33);',
          '  return fract((p3.x + p3.y) * p3.z);',
          '}',
          'void main() {',
          '  const int MAX_SAMPLES = 28;',
          '  vec2 delta = (vUv - uSunPos) * (uDensity / float(uSamples));',
          '  float jitter = (hash12(gl_FragCoord.xy) - 0.5) * 0.65;',
          '  vec2 tc = vUv - delta * jitter;',
          '  float illumDecay = 1.0;',
          '  vec3 accum = vec3(0.0);',
          '  for (int i = 0; i < MAX_SAMPLES; i++) {',
          '    if (i >= uSamples) break;',
          '    tc -= delta;',
          '    if (tc.x < 0.0 || tc.x > 1.0 || tc.y < 0.0 || tc.y > 1.0) {',
          '      illumDecay *= uDecay;',
          '      continue;',
          '    }',
          '    vec3 sCol = max(texture2D(tScene, tc).rgb, vec3(0.0));',
          '    float luma = dot(sCol, vec3(0.2126, 0.7152, 0.0722));',
          '    float occ = smoothstep(uThreshold, uThreshold + 0.34, luma);',
          '    vec3 raySample = mix(sCol, uRayColor * max(luma, 0.6), 0.55) * occ;',
          '    accum += raySample * illumDecay * uWeight;',
          '    illumDecay *= uDecay;',
          '  }',
          '  vec2 d = vUv - uSunPos;',
          '  d.x *= uAspect;',
          '  float corona = exp(-dot(d, d) * 6.5) * 0.32;',
          '  vec3 rays = accum * uExposure + uRayColor * corona;',
          '  rays = clamp(rays, vec3(0.0), vec3(2.5));',
          '  gl_FragColor = vec4(rays, 1.0);',
          '}'
        ].join('\n'),
        depthTest: false,
        depthWrite: false
      });

      compMat = new THREE.ShaderMaterial({
        uniforms: {
          tScene: { value: null },
          tDepth: { value: null },
          tBloomInner: { value: null },
          tBloomOuter: { value: null },
          tGodRays: { value: null },
          tSsao: { value: null },
          uStrength: { value: 0.58 },
          uGodRayStrength: { value: 0.0 },
          uSsaoStrength: { value: 0.0 },
          uExposure: { value: 1.08 },
          uUseOuter: { value: 1.0 },
          uAtmoFogStrength: { value: 0.0 },
          uNear: { value: 0.25 },
          uFar: { value: 380.0 },
          uTanHalfFov: { value: 0.62 },
          uAspect: { value: 1.77 },
          uCamWorld: { value: new THREE.Matrix4() },
          uCamPos: { value: new THREE.Vector3() },
          uTime: { value: 0.0 },
          uFogDensity: { value: 0.005 },
          uHeightFalloff: { value: 0.065 },
          uBaseHeight: { value: 0.0 },
          uFogStart: { value: 16.0 },
          uFogColor: { value: new THREE.Color(0x463d58) },
          uHorizonColor: { value: new THREE.Color(0xd96b58) },
          uSunScatterColor: { value: new THREE.Color(0xff9e54) },
          uSunDir: { value: new THREE.Vector3(0.7, 0.3, 0.6) },
          uMiePower: { value: 6.5 },
          uMieStrength: { value: 0.45 },
          uDistScatterDensity: { value: 0.002 },
          uColorGradeStrength: { value: 0.0 },
          uCgContrast: { value: 1.06 },
          uCgSaturation: { value: 1.12 },
          uCgLift: { value: 0.0 },
          uCgShadowTint: { value: new THREE.Color(0.98, 0.96, 1.04) },
          uCgHighlightTint: { value: new THREE.Color(1.06, 0.99, 0.92) },
          uVignetteStrength: { value: 0.28 },
          uVignetteRadius: { value: 0.72 }
        },
        vertexShader: [
          'varying vec2 vUv;',
          'void main() {',
          '  vUv = uv;',
          '  gl_Position = vec4(position.xy, 0.0, 1.0);',
          '}'
        ].join('\n'),
        fragmentShader: [
          'uniform sampler2D tScene;',
          'uniform sampler2D tDepth;',
          'uniform sampler2D tBloomInner;',
          'uniform sampler2D tBloomOuter;',
          'uniform sampler2D tGodRays;',
          'uniform sampler2D tSsao;',
          'uniform float uStrength;',
          'uniform float uGodRayStrength;',
          'uniform float uSsaoStrength;',
          'uniform float uExposure;',
          'uniform float uUseOuter;',
          'uniform float uAtmoFogStrength;',
          'uniform float uNear;',
          'uniform float uFar;',
          'uniform float uTanHalfFov;',
          'uniform float uAspect;',
          'uniform mat4 uCamWorld;',
          'uniform vec3 uCamPos;',
          'uniform float uTime;',
          'uniform float uFogDensity;',
          'uniform float uHeightFalloff;',
          'uniform float uBaseHeight;',
          'uniform float uFogStart;',
          'uniform vec3 uFogColor;',
          'uniform vec3 uHorizonColor;',
          'uniform vec3 uSunScatterColor;',
          'uniform vec3 uSunDir;',
          'uniform float uMiePower;',
          'uniform float uMieStrength;',
          'uniform float uDistScatterDensity;',
          'uniform float uColorGradeStrength;',
          'uniform float uCgContrast;',
          'uniform float uCgSaturation;',
          'uniform float uCgLift;',
          'uniform vec3 uCgShadowTint;',
          'uniform vec3 uCgHighlightTint;',
          'uniform float uVignetteStrength;',
          'uniform float uVignetteRadius;',
          'varying vec2 vUv;',
          'float linearizeDepth(float d) {',
          '  float zNdc = d * 2.0 - 1.0;',
          '  return (2.0 * uNear * uFar) / max(0.0001, (uFar + uNear) - zNdc * (uFar - uNear));',
          '}',
          'vec3 acesFilm(vec3 x) {',
          '  const float a = 2.51;',
          '  const float b = 0.03;',
          '  const float c = 2.43;',
          '  const float d = 0.59;',
          '  const float e = 0.14;',
          '  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);',
          '}',
          'vec3 linearToSrgb(vec3 c) {',
          '  vec3 lo = c * 12.92;',
          '  vec3 hi = 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;',
          '  return mix(lo, hi, step(vec3(0.0031308), c));',
          '}',
          'void main() {',
          '  float ao = (uSsaoStrength > 0.001) ? mix(1.0, clamp(texture2D(tSsao, vUv).r, 0.12, 1.0), uSsaoStrength) : 1.0;',
          '  vec3 base = max(texture2D(tScene, vUv).rgb, vec3(0.0)) * ao;',
          '  vec3 bInner = texture2D(tBloomInner, vUv).rgb;',
          '  vec3 bOuter = texture2D(tBloomOuter, vUv).rgb;',
          '  vec3 bloom = bInner * 0.68 + bOuter * (0.58 * uUseOuter);',
          '  vec3 godRays = texture2D(tGodRays, vUv).rgb * uGodRayStrength;',
          '  if (uAtmoFogStrength > 0.001) {',
          '    float rawD = texture2D(tDepth, vUv).r;',
          '    vec2 ndc = vUv * 2.0 - 1.0;',
          '    float viewZ = linearizeDepth(clamp(rawD, 0.0, 0.9999));',
          '    vec3 viewDir = normalize(vec3(ndc.x * uAspect * uTanHalfFov, ndc.y * uTanHalfFov, -1.0));',
          '    vec3 worldDir = normalize((uCamWorld * vec4(viewDir, 0.0)).xyz);',
          '    float sunDot = max(dot(worldDir, normalize(uSunDir)), 0.0);',
          '    float mie = pow(sunDot, uMiePower) * uMieStrength;',
          '    float horizonBand = pow(1.0 - clamp(abs(worldDir.y), 0.0, 1.0), 3.0);',
          '    vec3 scatterCol = mix(uFogColor, uHorizonColor, horizonBand * 0.80) + uSunScatterColor * mie;',
          '    if (rawD >= 0.99985) {',
          '      float skyHaze = pow(1.0 - clamp(max(worldDir.y, 0.0), 0.0, 1.0), 4.2) * 0.34 * uAtmoFogStrength;',
          '      base = mix(base, scatterCol, clamp(skyHaze, 0.0, 0.42));',
          '    } else {',
          '      float dist = viewZ / max(0.05, abs(viewDir.z));',
          '      float dEff = max(0.0, dist - uFogStart);',
          '      float rayH = clamp(worldDir.y * dEff, -45.0, 220.0);',
          '      float b = uHeightFalloff * rayH;',
          '      float integral = (abs(b) < 0.001) ? (1.0 - 0.5 * b) : (1.0 - exp(-clamp(b, -8.0, 18.0))) / b;',
          '      float startY = uCamPos.y + worldDir.y * min(dist, uFogStart);',
          '      float camFactor = exp(-uHeightFalloff * clamp(startY - uBaseHeight, -12.0, 180.0));',
          '      vec3 worldPos = uCamPos + worldDir * dist;',
          '      float mistBand = 1.0 - smoothstep(0.0, 14.0, max(0.0, worldPos.y - uBaseHeight));',
          '      float drift = 0.86 + 0.14 * sin(worldPos.x * 0.045 + uTime * 0.22) * cos(worldPos.z * 0.041 - uTime * 0.17);',
          '      float localDensity = uFogDensity * mix(1.0, drift, mistBand * 0.65);',
          '      float hFog = 1.0 - exp(-clamp(localDensity * dEff * camFactor * integral, 0.0, 6.0));',
          '      float distScatter = 1.0 - exp(-clamp(dEff * uDistScatterDensity, 0.0, 4.0));',
          '      float fogAmt = clamp((hFog * 0.82 + distScatter * 0.42) * uAtmoFogStrength, 0.0, 0.90);',
          '      base = mix(base, scatterCol, fogAmt);',
          '      bloom *= mix(1.0, 0.72, fogAmt);',
          '    }',
          '  }',
          '  vec3 hdr = (base + bloom * uStrength + godRays) * uExposure;',
          '  vec3 mapped = acesFilm(hdr);',
          '  vec3 col = linearToSrgb(mapped);',
          '  if (uColorGradeStrength > 0.001) {',
          '    vec3 graded = col + uCgLift;',
          '    graded = (graded - 0.5) * uCgContrast + 0.5;',
          '    graded = clamp(graded, 0.0, 1.0);',
          '    float cgLuma = dot(graded, vec3(0.2126, 0.7152, 0.0722));',
          '    vec3 splitTint = mix(uCgShadowTint, uCgHighlightTint, smoothstep(0.18, 0.82, cgLuma));',
          '    graded = clamp(graded * splitTint, 0.0, 1.0);',
          '    graded = clamp(mix(vec3(cgLuma), graded, uCgSaturation), 0.0, 1.0);',
          '    vec2 vDist = (vUv - 0.5) * vec2(1.0 + 0.12 * clamp(uAspect - 1.0, 0.0, 0.8), 1.0);',
          '    float vig = smoothstep(uVignetteRadius - 0.34, uVignetteRadius + 0.18, length(vDist));',
          '    graded *= (1.0 - vig * uVignetteStrength);',
          '    float dither = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.004;',
          '    graded = clamp(graded + dither, 0.0, 1.0);',
          '    col = mix(col, graded, uColorGradeStrength);',
          '  }',
          '  gl_FragColor = vec4(col, 1.0);',
          '}'
        ].join('\n'),
        depthTest: false,
        depthWrite: false
      });

      fxaaMat = new THREE.ShaderMaterial({
        uniforms: {
          tInput: { value: null },
          uInvSize: { value: new THREE.Vector2(1.0 / width, 1.0 / height) }
        },
        vertexShader: [
          'varying vec2 vUv;',
          'void main() {',
          '  vUv = uv;',
          '  gl_Position = vec4(position.xy, 0.0, 1.0);',
          '}'
        ].join('\n'),
        fragmentShader: [
          'uniform sampler2D tInput;',
          'uniform vec2 uInvSize;',
          'varying vec2 vUv;',
          'void main() {',
          '  const float FXAA_REDUCE_MIN = 1.0 / 128.0;',
          '  const float FXAA_REDUCE_MUL = 1.0 / 8.0;',
          '  const float FXAA_SPAN_MAX = 8.0;',
          '  vec3 lumaW = vec3(0.299, 0.587, 0.114);',
          '  vec3 rgbNW = texture2D(tInput, vUv + vec2(-1.0, -1.0) * uInvSize).rgb;',
          '  vec3 rgbNE = texture2D(tInput, vUv + vec2( 1.0, -1.0) * uInvSize).rgb;',
          '  vec3 rgbSW = texture2D(tInput, vUv + vec2(-1.0,  1.0) * uInvSize).rgb;',
          '  vec3 rgbSE = texture2D(tInput, vUv + vec2( 1.0,  1.0) * uInvSize).rgb;',
          '  vec3 rgbM  = texture2D(tInput, vUv).rgb;',
          '  float lumaNW = dot(rgbNW, lumaW);',
          '  float lumaNE = dot(rgbNE, lumaW);',
          '  float lumaSW = dot(rgbSW, lumaW);',
          '  float lumaSE = dot(rgbSE, lumaW);',
          '  float lumaM  = dot(rgbM,  lumaW);',
          '  float lumaMin = min(lumaM, min(min(lumaNW, lumaNE), min(lumaSW, lumaSE)));',
          '  float lumaMax = max(lumaM, max(max(lumaNW, lumaNE), max(lumaSW, lumaSE)));',
          '  vec2 dir;',
          '  dir.x = -((lumaNW + lumaNE) - (lumaSW + lumaSE));',
          '  dir.y =  ((lumaNW + lumaSW) - (lumaNE + lumaSE));',
          '  float dirReduce = max((lumaNW + lumaNE + lumaSW + lumaSE) * (0.25 * FXAA_REDUCE_MUL), FXAA_REDUCE_MIN);',
          '  float rcpDirMin = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);',
          '  dir = clamp(dir * rcpDirMin, vec2(-FXAA_SPAN_MAX), vec2(FXAA_SPAN_MAX)) * uInvSize;',
          '  vec3 rgbA = 0.5 * (',
          '    texture2D(tInput, vUv + dir * (1.0 / 3.0 - 0.5)).rgb +',
          '    texture2D(tInput, vUv + dir * (2.0 / 3.0 - 0.5)).rgb',
          '  );',
          '  vec3 rgbB = rgbA * 0.5 + 0.25 * (',
          '    texture2D(tInput, vUv + dir * -0.5).rgb +',
          '    texture2D(tInput, vUv + dir *  0.5).rgb',
          '  );',
          '  float lumaB = dot(rgbB, lumaW);',
          '  if (lumaB < lumaMin || lumaB > lumaMax) {',
          '    gl_FragColor = vec4(rgbA, 1.0);',
          '  } else {',
          '    gl_FragColor = vec4(rgbB, 1.0);',
          '  }',
          '}'
        ].join('\n'),
        depthTest: false,
        depthWrite: false
      });

      quadMesh = new THREE.Mesh(geo, brightMat);
      quadMesh.frustumCulled = false;
      quadScene.add(quadMesh);

      allocTargets(width, height);
      ready = true;
      return true;
    } catch (e) {
      failed = true;
      ready = false;
      return false;
    }
  }

  function runBlur(srcRT, dstTempRT, dstOutRT, spread) {
    blurMat.uniforms.uInvSize.value.set(spread / srcRT.width, spread / srcRT.height);
    quadMesh.material = blurMat;

    blurMat.uniforms.tDiffuse.value = srcRT.texture;
    blurMat.uniforms.uDirection.value.set(1.0, 0.0);
    renderer.setRenderTarget(dstTempRT);
    renderer.render(quadScene, quadCam);

    blurMat.uniforms.tDiffuse.value = dstTempRT.texture;
    blurMat.uniforms.uDirection.value.set(0.0, 1.0);
    renderer.setRenderTarget(dstOutRT);
    renderer.render(quadScene, quadCam);
  }

  function getTimeParams() {
    const tm = (typeof state !== 'undefined' && state) ? (state.timeMode | 0) : 1;
    if (tm === 0) {
      // Crisp, natural daylight with restrained bloom and strong architectural grounding
      return { threshold: 0.88, knee: 0.18, neonBoost: 0.42, strength: 0.22, ssaoStrength: 0.90 };
    } else if (tm === 2) {
      // High-contrast neon night pop without washing out dark shadows
      return { threshold: 0.42, knee: 0.34, neonBoost: 1.32, strength: 0.88, ssaoStrength: 0.56 };
    }
    // Golden-hour / Vice City sunset glow
    return { threshold: 0.58, knee: 0.30, neonBoost: 0.98, strength: 0.64, ssaoStrength: 0.68 };
  }

  function getColorGradeParams() {
    const tm = (typeof state !== 'undefined' && state) ? (state.timeMode | 0) : 1;
    const wm = (typeof weatherMode !== 'undefined') ? (weatherMode | 0) : 0;
    let contrast = 1.07, saturation = 1.13, lift = -0.006, vigStr = 0.27, vigRad = 0.74;
    if (tm === 0) {
      contrast = 1.14; saturation = 1.14; lift = -0.018; vigStr = 0.24; vigRad = 0.76;
      _cgShadowTint.setRGB(0.935, 0.975, 1.045);
      _cgHighlightTint.setRGB(1.045, 1.005, 0.935);
    } else if (tm === 2) {
      contrast = 1.12; saturation = 1.16; lift = -0.014; vigStr = 0.35; vigRad = 0.69;
      _cgShadowTint.setRGB(0.928, 0.985, 1.078);
      _cgHighlightTint.setRGB(1.042, 0.968, 1.055);
    } else {
      contrast = 1.095; saturation = 1.17; lift = -0.006; vigStr = 0.27; vigRad = 0.74;
      _cgShadowTint.setRGB(0.965, 0.952, 1.058);
      _cgHighlightTint.setRGB(1.072, 0.988, 0.915);
    }
    if (wm === 1) {
      saturation *= 0.93; contrast += 0.02; vigStr += 0.04;
      _cgShadowTint.lerp(_cgRainCool, 0.35);
    } else if (wm === 2) {
      saturation *= 0.86; contrast += 0.04; lift -= 0.008; vigStr += 0.07; vigRad -= 0.03;
      _cgShadowTint.lerp(_cgRainCool, 0.52);
    }
    return { contrast, saturation, lift, shadowTint: _cgShadowTint, highlightTint: _cgHighlightTint, vigStr, vigRad };
  }

  function getAtmoFogParams() {
    const tm = (typeof state !== 'undefined' && state) ? (state.timeMode | 0) : 1;
    const wm = (typeof weatherMode !== 'undefined') ? (weatherMode | 0) : 0;
    // Horizon colors matched seamlessly to DynamicSky PRESETS
    let fogHex = 0x5c365c, horizonHex = 0xef6c4d, sunHex = 0xffa040;
    let density = 0.0058, heightFalloff = 0.060, fogStart = 16.0;
    let distScatter = 0.0023, miePower = 6.2, mieStrength = 0.58;
    _afSunDir.set(65, 24, 50).normalize();
    if (tm === 0) {
      fogHex = 0x8cc2f2; horizonHex = 0xc6e6ff; sunHex = 0xfff4cf;
      density = 0.0038; heightFalloff = 0.066; fogStart = 20.0;
      distScatter = 0.0015; miePower = 8.2; mieStrength = 0.30;
      _afSunDir.set(65, 58, 50).normalize();
    } else if (tm === 2) {
      fogHex = 0x0e1d3d; horizonHex = 0x162d54; sunHex = 0x86b4ff;
      density = 0.0064; heightFalloff = 0.070; fogStart = 17.0;
      distScatter = 0.0021; miePower = 8.8; mieStrength = 0.26;
      _afSunDir.set(65, 54, 50).normalize();
    }
    _afFogColor.setHex(fogHex);
    _afHorizonColor.setHex(horizonHex);
    _afSunScatterColor.setHex(sunHex);
    if (wm === 1) {
      density *= 1.48; distScatter *= 1.38; mieStrength *= 0.65;
      _afFogColor.lerp(_afRainFog, 0.25);
      _afHorizonColor.lerp(_afRainHor, 0.22);
    } else if (wm === 2) {
      density *= 1.92; distScatter *= 1.72; mieStrength *= 0.35;
      _afFogColor.lerp(_afStormFog, 0.38);
      _afHorizonColor.lerp(_afStormHor, 0.35);
    }
    return {
      density, heightFalloff, baseHeight: 0.0, fogStart,
      fogColor: _afFogColor, horizonColor: _afHorizonColor, sunScatterColor: _afSunScatterColor,
      sunDir: _afSunDir, miePower, mieStrength, distScatter
    };
  }

  function ensureSunDisc(s) {
    if (sunDiscSprite || !s) return;
    try {
      const cv = document.createElement('canvas');
      cv.width = 128; cv.height = 128;
      const ctx = cv.getContext('2d');
      const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
      g.addColorStop(0.00, 'rgba(255, 255, 245, 1.0)');
      g.addColorStop(0.18, 'rgba(255, 242, 200, 0.95)');
      g.addColorStop(0.40, 'rgba(255, 200, 120, 0.38)');
      g.addColorStop(0.72, 'rgba(255, 150, 90, 0.08)');
      g.addColorStop(1.00, 'rgba(255, 120, 60, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
      const tex = new THREE.CanvasTexture(cv);
      sunDiscMat = new THREE.SpriteMaterial({
        map: tex,
        color: 0xfff5d6,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: true,
        fog: false
      });
      sunDiscSprite = new THREE.Sprite(sunDiscMat);
      sunDiscSprite.scale.set(165, 165, 1);
      sunDiscSprite.frustumCulled = false;
      sunDiscSprite.renderOrder = -10;
      s.add(sunDiscSprite);
    } catch (_) {}
  }

  function getGodRayParams() {
    const tm = (typeof state !== 'undefined' && state) ? (state.timeMode | 0) : 1;
    const wm = (typeof weatherMode !== 'undefined') ? (weatherMode | 0) : 0;
    const weatherMul = wm === 2 ? 0.22 : (wm === 1 ? 0.48 : 1.0);
    if (tm === 0) {
      return {
        dir: _grDir.set(65, 58, 50).normalize(),
        color: 0xfff3c4,
        discColor: 0xfffbeb,
        discScale: 150,
        discOpacity: 0.92 * weatherMul,
        threshold: 0.62,
        density: 0.90,
        weight: 0.095,
        decay: 0.94,
        exposure: 0.58,
        strength: 0.52 * weatherMul
      };
    } else if (tm === 2) {
      return {
        dir: _grDir.set(65, 54, 50).normalize(),
        color: 0x8cb8ff,
        discColor: 0xdbeafe,
        discScale: 96,
        discOpacity: 0.72 * weatherMul,
        threshold: 0.30,
        density: 0.88,
        weight: 0.085,
        decay: 0.935,
        exposure: 0.55,
        strength: 0.42 * weatherMul
      };
    }
    return {
      dir: _grDir.set(65, 24, 50).normalize(),
      color: 0xffa652,
      discColor: 0xffd08a,
      discScale: 210,
      discOpacity: 0.95 * weatherMul,
      threshold: 0.36,
      density: 0.96,
      weight: 0.11,
      decay: 0.945,
      exposure: 0.72,
      strength: 0.78 * weatherMul
    };
  }

  function render(r, s, c) {
    const doSsaoCheck = ssaoEnabled && (supportsDepthTex || !ready);
    const doAtmoCheck = atmoFogEnabled && (supportsDepthTex || !ready);
    const anyActive = enabled || godRaysEnabled || doSsaoCheck || doAtmoCheck || colorGradeEnabled || fxaaEnabled;
    if (!anyActive || _getGlLost() || failed) {
      if (sunDiscSprite) sunDiscSprite.visible = false;
      r.render(s, c);
      return;
    }
    if (!ready && !init()) {
      if (sunDiscSprite) sunDiscSprite.visible = false;
      r.render(s, c);
      return;
    }
    const runSsao = ssaoEnabled && supportsDepthTex && !!sceneDepthTex && !!rtSsaoA && !!rtSsaoB;
    const runAtmoFog = atmoFogEnabled && supportsDepthTex && !!sceneDepthTex;
    if (!enabled && !godRaysEnabled && !runSsao && !runAtmoFog && !colorGradeEnabled && !fxaaEnabled) {
      if (sunDiscSprite) sunDiscSprite.visible = false;
      r.render(s, c);
      return;
    }
    try {
      const curDpr = Math.min(r.getPixelRatio ? r.getPixelRatio() : 1, quality === 'low' ? 1 : 1.5);
      if (!sceneRT || !rtGodRays || !rtSsaoA || !rtComp || Math.abs(curDpr - prevDpr) > 0.01) {
        allocTargets(width, height);
      }
      const prevTarget = r.getRenderTarget();
      const prevAutoClear = r.autoClear;
      const p = getTimeParams();
      const gr = getGodRayParams();

      let grStrength = 0.0;
      let sunU = 0.5, sunV = 0.7;
      if (godRaysEnabled) {
        ensureSunDisc(s);
        const sunDist = Math.max(140, Math.min(340, (c.far || 380) * 0.86));
        const scaleAdj = sunDist / 520;
        _grSunWorld.copy(c.position).addScaledVector(gr.dir, sunDist);
        if (sunDiscSprite) {
          sunDiscSprite.visible = true;
          sunDiscSprite.position.copy(_grSunWorld);
          sunDiscSprite.scale.set(gr.discScale * scaleAdj, gr.discScale * scaleAdj, 1);
          sunDiscMat.color.setHex(gr.discColor);
          sunDiscMat.opacity = gr.discOpacity;
        }
        c.getWorldDirection(_grCamFwd);
        const facing = _grCamFwd.dot(gr.dir);
        if (facing > -0.18) {
          _grSunProj.copy(_grSunWorld).project(c);
          sunU = _grSunProj.x * 0.5 + 0.5;
          sunV = _grSunProj.y * 0.5 + 0.5;
          const edgeDist = Math.max(Math.abs(sunU - 0.5), Math.abs(sunV - 0.5));
          const edgeFade = 1.0 - Math.min(1.0, Math.max(0.0, (edgeDist - 0.55) / 0.85));
          const faceFade = Math.min(1.0, Math.max(0.0, (facing + 0.18) / 0.52));
          grStrength = gr.strength * faceFade * faceFade * edgeFade;
        }
      } else if (sunDiscSprite) {
        sunDiscSprite.visible = false;
      }

      // 1. Render main scene (with depth texture attached when SSAO is supported)
      r.setRenderTarget(sceneRT);
      r.autoClear = true;
      r.render(s, c);

      r.autoClear = false;

      // 1b. Screen-Space Ambient Occlusion (SSAO) + depth-aware bilateral blur
      let finalSsaoStrength = 0.0;
      if (runSsao && sceneDepthTex) {
        const fovRad = ((c.fov || 68) * Math.PI) / 180;
        const tanHalfFov = Math.tan(fovRad * 0.5);
        const aspect = c.aspect || (width / Math.max(1, height));
        const cNear = c.near || 0.05;
        const cFar = c.far || 380.0;

        ssaoMat.uniforms.tDepth.value = sceneDepthTex;
        ssaoMat.uniforms.uInvDepthSize.value.set(1 / sceneRT.width, 1 / sceneRT.height);
        ssaoMat.uniforms.uNear.value = cNear;
        ssaoMat.uniforms.uFar.value = cFar;
        ssaoMat.uniforms.uTanHalfFov.value = tanHalfFov;
        ssaoMat.uniforms.uAspect.value = aspect;
        ssaoMat.uniforms.uRadius.value = (quality === 'low') ? 0.95 : 1.18;
        ssaoMat.uniforms.uBias.value = 0.068;
        ssaoMat.uniforms.uIntensity.value = (quality === 'low') ? 1.25 : 1.42;
        ssaoMat.uniforms.uTaps.value = (quality === 'low' || isMobile) ? 4 : 6;
        quadMesh.material = ssaoMat;
        r.setRenderTarget(rtSsaoA);
        r.clear();
        r.render(quadScene, quadCam);

        // Separable depth-aware bilateral blur (H then V)
        ssaoBlurMat.uniforms.tDepth.value = sceneDepthTex;
        ssaoBlurMat.uniforms.uInvSize.value.set(1 / rtSsaoA.width, 1 / rtSsaoA.height);
        ssaoBlurMat.uniforms.uNear.value = cNear;
        ssaoBlurMat.uniforms.uFar.value = cFar;
        quadMesh.material = ssaoBlurMat;

        ssaoBlurMat.uniforms.tAo.value = rtSsaoA.texture;
        ssaoBlurMat.uniforms.uDirection.value.set(1.0, 0.0);
        r.setRenderTarget(rtSsaoB);
        r.clear();
        r.render(quadScene, quadCam);

        ssaoBlurMat.uniforms.tAo.value = rtSsaoB.texture;
        ssaoBlurMat.uniforms.uDirection.value.set(0.0, 1.0);
        r.setRenderTarget(rtSsaoA);
        r.clear();
        r.render(quadScene, quadCam);

        finalSsaoStrength = p.ssaoStrength;
      }

      // 2-4. Neon bloom bright-pass + dual-scale blur (only when bloom is enabled)
      const doOuter = enabled && (quality !== 'low');
      if (enabled) {
        brightMat.uniforms.tDiffuse.value = sceneRT.texture;
        brightMat.uniforms.uThreshold.value = p.threshold;
        brightMat.uniforms.uKnee.value = p.knee;
        brightMat.uniforms.uNeonBoost.value = p.neonBoost;
        quadMesh.material = brightMat;
        r.setRenderTarget(rtHalfA);
        r.clear();
        r.render(quadScene, quadCam);

        runBlur(rtHalfA, rtHalfB, rtHalfA, 1.35);

        if (doOuter) {
          runBlur(rtHalfA, rtQuarterA, rtQuarterB, 1.75);
          runBlur(rtQuarterB, rtQuarterA, rtQuarterB, 2.1);
        }
      }

      // 4b. Quarter-res screen-space volumetric God Rays scattering pass
      if (godRaysEnabled && grStrength > 0.005) {
        godRayMat.uniforms.tScene.value = sceneRT.texture;
        godRayMat.uniforms.uSunPos.value.set(sunU, sunV);
        godRayMat.uniforms.uRayColor.value.setHex(gr.color);
        godRayMat.uniforms.uDensity.value = gr.density;
        godRayMat.uniforms.uWeight.value = gr.weight;
        godRayMat.uniforms.uDecay.value = gr.decay;
        godRayMat.uniforms.uExposure.value = gr.exposure;
        godRayMat.uniforms.uThreshold.value = gr.threshold;
        godRayMat.uniforms.uAspect.value = width / Math.max(1, height);
        godRayMat.uniforms.uSamples.value = (quality === 'low' || isMobile) ? 8 : 12;
        quadMesh.material = godRayMat;
        r.setRenderTarget(rtGodRays);
        r.clear();
        r.render(quadScene, quadCam);
      } else {
        grStrength = 0.0;
      }

      // 5. Composite (apply SSAO & Height Fog / Atmospheric Scattering BEFORE bloom & god rays) + ACES tone map
      const nowAfMs = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      const afDt = _afLastMs > 0 ? Math.min(0.1, Math.max(0.0, (nowAfMs - _afLastMs) * 0.001)) : 0.016;
      _afLastMs = nowAfMs;
      _afTime += afDt;
      compMat.uniforms.tScene.value = sceneRT.texture;
      compMat.uniforms.tDepth.value = sceneDepthTex;
      compMat.uniforms.tBloomInner.value = rtHalfA.texture;
      compMat.uniforms.tBloomOuter.value = doOuter ? rtQuarterB.texture : rtHalfA.texture;
      compMat.uniforms.tGodRays.value = rtGodRays.texture;
      compMat.uniforms.tSsao.value = rtSsaoA.texture;
      compMat.uniforms.uStrength.value = enabled ? p.strength : 0.0;
      compMat.uniforms.uGodRayStrength.value = grStrength;
      compMat.uniforms.uSsaoStrength.value = finalSsaoStrength;
      compMat.uniforms.uExposure.value = r.toneMappingExposure || 1.08;
      compMat.uniforms.uUseOuter.value = doOuter ? 1.0 : 0.0;
      if (runAtmoFog) {
        const af = getAtmoFogParams();
        const fovRad = (c.fov || 60) * Math.PI / 180;
        compMat.uniforms.uAtmoFogStrength.value = 1.0;
        compMat.uniforms.uNear.value = c.near || 0.25;
        compMat.uniforms.uFar.value = c.far || 380.0;
        compMat.uniforms.uTanHalfFov.value = Math.tan(fovRad * 0.5);
        compMat.uniforms.uAspect.value = c.aspect || (width / Math.max(1, height));
        compMat.uniforms.uCamWorld.value.copy(c.matrixWorld);
        compMat.uniforms.uCamPos.value.copy(c.position);
        compMat.uniforms.uTime.value = _afTime;
        compMat.uniforms.uFogDensity.value = af.density;
        compMat.uniforms.uHeightFalloff.value = af.heightFalloff;
        compMat.uniforms.uBaseHeight.value = af.baseHeight;
        compMat.uniforms.uFogStart.value = af.fogStart;
        compMat.uniforms.uFogColor.value.copy(af.fogColor);
        compMat.uniforms.uHorizonColor.value.copy(af.horizonColor);
        compMat.uniforms.uSunScatterColor.value.copy(af.sunScatterColor);
        compMat.uniforms.uSunDir.value.copy(af.sunDir);
        compMat.uniforms.uMiePower.value = af.miePower;
        compMat.uniforms.uMieStrength.value = af.mieStrength;
        compMat.uniforms.uDistScatterDensity.value = af.distScatter;
      } else {
        compMat.uniforms.uAtmoFogStrength.value = 0.0;
      }
      if (colorGradeEnabled) {
        const cg = getColorGradeParams();
        compMat.uniforms.uColorGradeStrength.value = 1.0;
        compMat.uniforms.uCgContrast.value = cg.contrast;
        compMat.uniforms.uCgSaturation.value = cg.saturation;
        compMat.uniforms.uCgLift.value = cg.lift;
        compMat.uniforms.uCgShadowTint.value.copy(cg.shadowTint);
        compMat.uniforms.uCgHighlightTint.value.copy(cg.highlightTint);
        compMat.uniforms.uVignetteStrength.value = cg.vigStr;
        compMat.uniforms.uVignetteRadius.value = cg.vigRad;
      } else {
        compMat.uniforms.uColorGradeStrength.value = 0.0;
      }
      quadMesh.material = compMat;
      if (fxaaEnabled && fxaaMat && rtComp) {
        r.setRenderTarget(rtComp);
        r.render(quadScene, quadCam);
        fxaaMat.uniforms.tInput.value = rtComp.texture;
        fxaaMat.uniforms.uInvSize.value.set(1.0 / rtComp.width, 1.0 / rtComp.height);
        quadMesh.material = fxaaMat;
        r.setRenderTarget(prevTarget);
        r.render(quadScene, quadCam);
      } else {
        r.setRenderTarget(prevTarget);
        r.render(quadScene, quadCam);
      }

      r.autoClear = prevAutoClear;
    } catch (err) {
      try { r.setRenderTarget(null); } catch (_) {}
      try { r.autoClear = true; } catch (_) {}
      r.render(s, c);
    }
  }

  function resize(w, h) {
    width = Math.max(1, Math.round(w || window.innerWidth));
    height = Math.max(1, Math.round(h || window.innerHeight));
    if (ready) allocTargets(width, height);
  }

  function setEnabled(v) {
    enabled = !!v;
  }

  function isEnabled() {
    return enabled;
  }

  function setGodRaysEnabled(v) {
    godRaysEnabled = !!v;
    if (!godRaysEnabled && sunDiscSprite) sunDiscSprite.visible = false;
  }

  function isGodRaysEnabled() {
    return godRaysEnabled;
  }

  function setSsaoEnabled(v) {
    ssaoEnabled = !!v;
  }

  function isSsaoEnabled() {
    return ssaoEnabled;
  }

  function isSsaoSupported() {
    return supportsDepthTex;
  }

  function setAtmoFogEnabled(v) {
    atmoFogEnabled = !!v;
  }

  function isAtmoFogEnabled() {
    return atmoFogEnabled;
  }

  function isAtmoFogSupported() {
    return ready ? supportsDepthTex : true;
  }

  function setColorGradeEnabled(v) {
    colorGradeEnabled = !!v;
  }

  function isColorGradeEnabled() {
    return colorGradeEnabled;
  }

  function setFxaaEnabled(v) {
    fxaaEnabled = !!v;
  }

  function isFxaaEnabled() {
    return fxaaEnabled;
  }

  function setQuality(q) {
    const nq = (q === 'low') ? 'low' : 'high';
    if (nq !== quality) {
      quality = nq;
      if (ready) allocTargets(width, height);
    }
  }

  function handleContextRestored() {
    failed = false;
    ready = false;
    disposeTargets();
  }

  return { render, resize, setEnabled, isEnabled, setGodRaysEnabled, isGodRaysEnabled, setSsaoEnabled, isSsaoEnabled, isSsaoSupported, setAtmoFogEnabled, isAtmoFogEnabled, isAtmoFogSupported, setColorGradeEnabled, isColorGradeEnabled, setFxaaEnabled, isFxaaEnabled, setQuality, handleContextRestored };
})();

return { NeonBloom, bindNeonBloomDeps };
})();

// --- RainFX ---
export const { RainFX, bindRainFXDeps } = (() => {
// VICE HORIZON 3D — RainFX ES Module
// Rain particles, ripples & roof/fountain droplet splashes
const THREE = globalThis.THREE;
const isMobile = !!globalThis.VH_IS_MOBILE;

let scene = null;
const _deferredGroups = [];
function _safeSceneAddGroup(g) { if (scene) scene.add(g); else _deferredGroups.push(g); }
let state = null;
let _getGroundHeight = () => 0;
function bindRainFXDeps(deps = {}) {
  if (deps.scene !== undefined) {
    scene = deps.scene;
    if (scene && _deferredGroups.length) { _deferredGroups.forEach(g => scene.add(g)); _deferredGroups.length = 0; }
  }
  if (deps.state !== undefined) state = deps.state;
  if (deps.getGroundHeight) _getGroundHeight = deps.getGroundHeight;
}
const RainFX = (function(){
  const group = new THREE.Group();
  group.name = 'RainFX';
  group.visible = false;
  _safeSceneAddGroup(group);

  let mode = 0; // 0 = Clear, 1 = Rain, 2 = Storm
  let rippleAccum = 0;
  let groundSplashAccum = 0;
  let vehSplashAccum = 0;

  // --- Procedural concentric ripple ring texture ---
  function createRippleTexture(){
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, size, size);
    const cx = size * 0.5, cy = size * 0.5;

    // Subtle inner splash disc
    const disc = ctx.createRadialGradient(cx, cy, 0, cx, cy, 18);
    disc.addColorStop(0.0, 'rgba(224,242,254,0.45)');
    disc.addColorStop(0.6, 'rgba(186,230,253,0.16)');
    disc.addColorStop(1.0, 'rgba(186,230,253,0.0)');
    ctx.fillStyle = disc;
    ctx.beginPath(); ctx.arc(cx, cy, 18, 0, Math.PI * 2); ctx.fill();

    // Inner concentric ring
    ctx.strokeStyle = 'rgba(224,242,254,0.68)';
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(cx, cy, 28, 0, Math.PI * 2); ctx.stroke();

    // Outer primary ring
    ctx.strokeStyle = 'rgba(186,230,253,0.92)';
    ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.arc(cx, cy, 48, 0, Math.PI * 2); ctx.stroke();

    // Soft outer halo
    ctx.strokeStyle = 'rgba(125,211,252,0.28)';
    ctx.lineWidth = 6.0;
    ctx.beginPath(); ctx.arc(cx, cy, 50, 0, Math.PI * 2); ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  // --- Procedural soft droplet splash texture ---
  function createSplashTexture(){
    const size = 64;
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    const cx = size * 0.5, cy = size * 0.5;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 28);
    g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
    g.addColorStop(0.32, 'rgba(204,238,255,0.82)');
    g.addColorStop(0.68, 'rgba(147,212,252,0.28)');
    g.addColorStop(1.0, 'rgba(147,212,252,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  // --- Pooled concentric ripple meshes ---
  const RIPPLE_POOL = isMobile ? 48 : 96;
  const rippleTex = createRippleTexture();
  const rippleGeo = new THREE.PlaneGeometry(1, 1);
  rippleGeo.rotateX(-Math.PI / 2);
  const ripples = [];
  for (let i = 0; i < RIPPLE_POOL; i++){
    const mat = new THREE.MeshBasicMaterial({
      map: rippleTex,
      color: 0xdcf2ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });
    const mesh = new THREE.Mesh(rippleGeo, mat);
    mesh.visible = false;
    mesh.renderOrder = 5;
    group.add(mesh);
    ripples.push({ mesh, mat, active: false, age: 0, life: 0.7, maxScale: 1.1, baseOpacity: 0.55 });
  }
  let rippleCursor = 0;

  // --- Single-draw-call splash particle buffer ---
  const MAX_SPLASH = isMobile ? 220 : 480;
  const splashPos = new Float32Array(MAX_SPLASH * 3);
  const splashCol = new Float32Array(MAX_SPLASH * 3);
  const splashVel = new Float32Array(MAX_SPLASH * 3);
  const splashAge = new Float32Array(MAX_SPLASH);
  const splashLife = new Float32Array(MAX_SPLASH);
  const splashFloor = new Float32Array(MAX_SPLASH);
  for (let i = 0; i < MAX_SPLASH; i++){
    splashPos[i*3+1] = -999;
    splashAge[i] = 1;
    splashLife[i] = 0;
  }
  const splashGeo = new THREE.BufferGeometry();
  splashGeo.setAttribute('position', new THREE.BufferAttribute(splashPos, 3).setUsage(THREE.DynamicDrawUsage));
  splashGeo.setAttribute('color', new THREE.BufferAttribute(splashCol, 3).setUsage(THREE.DynamicDrawUsage));
  const splashMat = new THREE.PointsMaterial({
    size: isMobile ? 0.24 : 0.20,
    map: createSplashTexture(),
    transparent: true,
    opacity: 0.88,
    vertexColors: true,
    depthWrite: false,
    sizeAttenuation: true,
    blending: THREE.AdditiveBlending
  });
  const splashPoints = new THREE.Points(splashGeo, splashMat);
  splashPoints.frustumCulled = false;
  splashPoints.renderOrder = 6;
  group.add(splashPoints);
  let splashCursor = 0;

  function isCovered(x, z){
    try {
      if (typeof isPointInsideCafe === 'function' && isPointInsideCafe(x, z)) return true;
      if (typeof interiorZones !== 'undefined' && interiorZones && interiorZones.length){
        for (let i = 0; i < interiorZones.length; i++){
          const iz = interiorZones[i];
          if (!iz || iz.name === 'Military Base') continue;
          if (x >= iz.minX && x <= iz.maxX && z >= iz.minZ && z <= iz.maxZ) return true;
        }
      }
    } catch(e){}
    return false;
  }

  function getSurfaceY(x, z){
    // Fountain water surface around (46, 46)
    const fdx = x - 46, fdz = z - 46;
    const fd2 = fdx*fdx + fdz*fdz;
    if (fd2 < 33.64) { // radius ~5.8
      return { y: 0.782, isWater: true };
    }
    let gy = 0;
    try {
      if (typeof _getGroundHeight === 'function') gy = _getGroundHeight(x, z, state.y || 0);
    } catch(e){ gy = 0; }
    if (!isFinite(gy)) gy = 0;
    return { y: gy, isWater: false };
  }

  function spawnRipple(x, y, z, isWater){
    const r = ripples[rippleCursor];
    rippleCursor = (rippleCursor + 1) % RIPPLE_POOL;
    const isStorm = (mode === 2);
    r.active = true;
    r.age = 0;
    r.life = (isStorm ? 0.48 : 0.62) + Math.random() * 0.28;
    r.maxScale = (isWater ? 1.15 : 0.80) + Math.random() * (isStorm ? 0.85 : 0.55);
    r.baseOpacity = isWater ? (isStorm ? 0.78 : 0.64) : (isStorm ? 0.62 : 0.46);
    r.mesh.position.set(x, y + (isWater ? 0.025 : 0.032), z);
    r.mesh.rotation.y = Math.random() * Math.PI * 2;
    r.mesh.scale.set(0.14, 1, 0.14);
    r.mat.opacity = 0;
    r.mesh.visible = true;
  }

  function spawnSplashBurst(x, y, z, count, isVehicle){
    const isStorm = (mode === 2);
    for (let i = 0; i < count; i++){
      const idx = splashCursor;
      splashCursor = (splashCursor + 1) % MAX_SPLASH;
      const k = idx * 3;
      const ang = Math.random() * Math.PI * 2;
      const spd = (isVehicle ? 0.85 : 0.7) + Math.random() * (isStorm ? 1.6 : 1.05);
      splashPos[k]   = x + (Math.random() - 0.5) * 0.14;
      splashPos[k+1] = y + 0.03;
      splashPos[k+2] = z + (Math.random() - 0.5) * 0.14;
      splashVel[k]   = Math.cos(ang) * spd;
      splashVel[k+1] = (isVehicle ? 1.65 : 1.45) + Math.random() * (isStorm ? 1.9 : 1.35);
      splashVel[k+2] = Math.sin(ang) * spd;
      splashAge[idx] = 0;
      splashLife[idx] = (isVehicle ? 0.18 : 0.20) + Math.random() * 0.18;
      splashFloor[idx] = y;
      // Brighter icy-white highlight on vehicle roofs/hoods
      if (isVehicle){
        splashCol[k] = 0.86; splashCol[k+1] = 0.95; splashCol[k+2] = 1.0;
      } else {
        splashCol[k] = 0.66; splashCol[k+1] = 0.86; splashCol[k+2] = 0.98;
      }
    }
  }

  function resetAll(){
    for (let i = 0; i < RIPPLE_POOL; i++){
      ripples[i].active = false;
      ripples[i].mesh.visible = false;
      ripples[i].mat.opacity = 0;
    }
    for (let i = 0; i < MAX_SPLASH; i++){
      splashPos[i*3+1] = -999;
      splashAge[i] = 1;
      splashLife[i] = 0;
    }
    splashGeo.attributes.position.needsUpdate = true;
    splashGeo.attributes.color.needsUpdate = true;
    rippleAccum = 0;
    groundSplashAccum = 0;
    vehSplashAccum = 0;
  }

  function setWeather(nextMode){
    mode = nextMode | 0;
    const active = mode > 0;
    group.visible = active;
    if (!active) resetAll();
    else splashMat.opacity = mode === 2 ? 0.95 : 0.80;
  }

  function tick(dt){
    if (mode <= 0 || !group.visible) return;
    const cdt = Math.min(dt, 0.05);
    const isStorm = (mode === 2);
    const px = state.x || 0, pz = state.z || 0;
    const maxR = isMobile ? 30 : 44;

    // 1. Spawn concentric ground & puddle ripples
    const rippleRate = isMobile ? (isStorm ? 36 : 20) : (isStorm ? 72 : 40);
    rippleAccum += cdt * rippleRate;
    let rSpawn = Math.min(10, Math.floor(rippleAccum));
    rippleAccum -= rSpawn;
    for (let i = 0; i < rSpawn; i++){
      const ang = Math.random() * Math.PI * 2;
      const dist = 2.0 + Math.pow(Math.random(), 0.72) * maxR;
      const x = px + Math.cos(ang) * dist;
      const z = pz + Math.sin(ang) * dist;
      if (isCovered(x, z)) continue;
      const surf = getSurfaceY(x, z);
      if (surf.y > (state.y || 0) + 12) continue;
      spawnRipple(x, surf.y, z, surf.isWater);
    }

    // Bonus fountain water ripples when player is reasonably close
    if (((px - 46)*(px - 46) + (pz - 46)*(pz - 46)) < 2600 && Math.random() < (isStorm ? 0.9 : 0.55)){
      const fang = Math.random() * Math.PI * 2;
      const frad = Math.sqrt(Math.random()) * 5.2;
      spawnRipple(46 + Math.cos(fang)*frad, 0.782, 46 + Math.sin(fang)*frad, true);
    }

    // 2. Spawn ground splash bursts
    const gSplashRate = isMobile ? (isStorm ? 34 : 18) : (isStorm ? 68 : 36);
    groundSplashAccum += cdt * gSplashRate;
    let gSpawn = Math.min(12, Math.floor(groundSplashAccum));
    groundSplashAccum -= gSpawn;
    for (let i = 0; i < gSpawn; i++){
      const ang = Math.random() * Math.PI * 2;
      const dist = 1.8 + Math.pow(Math.random(), 0.7) * (isMobile ? 24 : 36);
      const x = px + Math.cos(ang) * dist;
      const z = pz + Math.sin(ang) * dist;
      if (isCovered(x, z)) continue;
      const surf = getSurfaceY(x, z);
      if (surf.y > (state.y || 0) + 10) continue;
      spawnSplashBurst(x, surf.y + 0.02, z, isStorm ? 3 : 2, false);
    }

    // 3. Spawn rain splashes on nearby vehicle roofs & hoods
    if (typeof vehicles !== 'undefined' && vehicles && vehicles.length){
      const vRate = isMobile ? (isStorm ? 26 : 14) : (isStorm ? 56 : 30);
      vehSplashAccum += cdt * vRate;
      let vBudget = Math.min(14, Math.floor(vehSplashAccum));
      vehSplashAccum -= vBudget;
      const maxVehDist2 = 58 * 58;
      if (vBudget > 0){
        const nearby = [];
        for (let i = 0; i < vehicles.length; i++){
          const v = vehicles[i];
          if (!v || v.dead || !v.mesh || !v.mesh.visible || !v.spec) continue;
          const dx = v.x - px, dz = v.z - pz;
          if (dx*dx + dz*dz < maxVehDist2) nearby.push(v);
        }
        if (nearby.length){
          for (let s = 0; s < vBudget; s++){
            const v = nearby[(Math.random() * nearby.length) | 0];
            const W = v.spec.width || 2.0;
            const L = v.spec.length || 4.4;
            const H = v.spec.height || 1.45;
            const isBike = (typeof isTwoWheeler === 'function') ? isTwoWheeler(v) : false;
            const yaw = v.yaw || 0;
            const sy = Math.sin(yaw), cy = Math.cos(yaw);
            let lx, lz, ly;
            if (isBike){
              lx = (Math.random() - 0.5) * W * 0.55;
              lz = (Math.random() - 0.5) * L * 0.65;
              ly = v.y + H * 0.78;
            } else {
              lx = (Math.random() - 0.5) * W * 0.78;
              const rz = Math.random();
              if (rz < 0.60){
                // Roof area
                lz = (Math.random() - 0.5) * L * 0.42 - L * 0.05;
                ly = v.y + H * 0.98;
              } else {
                // Hood / trunk deck
                const onHood = Math.random() < 0.68;
                lz = onHood ? (L * (0.20 + Math.random() * 0.24)) : (-L * (0.24 + Math.random() * 0.20));
                ly = v.y + H * 0.62;
              }
            }
            const wx = v.x + lx * cy + lz * sy;
            const wz = v.z - lx * sy + lz * cy;
            if (isCovered(wx, wz)) continue;
            spawnSplashBurst(wx, ly, wz, isStorm ? 2 : 1, true);
            // Occasional tiny roof ripple
            if (!isBike && Math.random() < 0.16){
              spawnRipple(wx, ly, wz, false);
            }
          }
        }
      }
    }

    // 4. Update active ripples
    for (let i = 0; i < RIPPLE_POOL; i++){
      const r = ripples[i];
      if (!r.active) continue;
      r.age += cdt;
      const t = r.age / r.life;
      if (t >= 1){
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const ease = 1 - Math.pow(1 - t, 2.1);
      const s = 0.14 + ease * r.maxScale;
      r.mesh.scale.set(s, 1, s);
      const fadeIn = Math.min(1, t * 5.0);
      const fadeOut = Math.pow(1 - t, 1.45);
      r.mat.opacity = r.baseOpacity * fadeIn * fadeOut;
    }

    // 5. Update splash particles
    let dirty = false;
    const gravity = -13.5;
    for (let i = 0; i < MAX_SPLASH; i++){
      const life = splashLife[i];
      if (life <= 0) continue;
      dirty = true;
      const age = splashAge[i] + cdt;
      splashAge[i] = age;
      const k = i * 3;
      if (age >= life){
        splashLife[i] = 0;
        splashPos[k+1] = -999;
        continue;
      }
      splashVel[k+1] += gravity * cdt;
      splashPos[k]   += splashVel[k] * cdt;
      splashPos[k+1] += splashVel[k+1] * cdt;
      splashPos[k+2] += splashVel[k+2] * cdt;
      const floorY = splashFloor[i];
      if (splashPos[k+1] < floorY){
        splashPos[k+1] = floorY;
        splashVel[k+1] = Math.abs(splashVel[k+1]) * 0.28;
        splashVel[k] *= 0.6;
        splashVel[k+2] *= 0.6;
      }
      // Fade color smoothly toward zero for additive blending
      const f = Math.max(0, 1 - age / life);
      const inv = Math.pow(f, 0.85);
      splashCol[k]   *= (0.985 + 0.015 * inv);
      splashCol[k+1] *= (0.985 + 0.015 * inv);
      splashCol[k+2] *= (0.985 + 0.015 * inv);
      if (f < 0.35){
        const k2 = Math.max(0, f / 0.35);
        splashCol[k]   *= k2;
        splashCol[k+1] *= k2;
        splashCol[k+2] *= k2;
      }
    }
    if (dirty){
      splashGeo.attributes.position.needsUpdate = true;
      splashGeo.attributes.color.needsUpdate = true;
    }
  }

  return { setWeather, tick, getGroup: () => group };
})();

return { RainFX, bindRainFXDeps };
})();

// --- PlanarRefl ---
export const { PlanarRefl, bindPlanarReflDeps } = (() => {
// VICE HORIZON 3D — PlanarRefl ES Module
// Planar reflections for roads, ocean & fountain
const THREE = globalThis.THREE;
const isMobile = !!globalThis.VH_IS_MOBILE;

let scene = null;
let camera = null;
let renderer = null;
let state = null;
function bindPlanarReflDeps(deps = {}) {
  if (deps.scene !== undefined) scene = deps.scene;
  if (deps.camera !== undefined) camera = deps.camera;
  if (deps.renderer !== undefined) renderer = deps.renderer;
  if (deps.state !== undefined) state = deps.state;
}
const PlanarRefl = (function(){
  let enabled = localStorage.getItem('vh_refl') !== '0';
  let currentSize = (isMobile || localStorage.getItem('vh_q') === 'low') ? 128 : 256;
  const _vCam = new THREE.PerspectiveCamera();
  const _refPos = new THREE.Vector3();
  const _camPos = new THREE.Vector3();
  const _normal = new THREE.Vector3(0, 1, 0);
  const _view = new THREE.Vector3();
  const _rotMat = new THREE.Matrix4();
  const _lookAt = new THREE.Vector3();
  const _target = new THREE.Vector3();
  const _clipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  const _layers = []; // { name, planeY, rt, texMat, meshes, minDistSq, maxDistSq, anchor, highOnly }
  const _allMeshes = [];

  function makeRT(sz){
    const rt = new THREE.WebGLRenderTarget(sz, sz, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      stencilBuffer: false,
      depthBuffer: true
    });
    rt.texture.generateMipmaps = false;
    return rt;
  }

  function createLayer(opts){
    const rt = makeRT(opts.fixedSize || currentSize);
    const texMat = new THREE.Matrix4();
    const layer = {
      name: opts.name,
      planeY: opts.planeY,
      rt,
      texMat,
      meshes: [],
      anchor: opts.anchor || null,
      maxDistSq: opts.maxDist ? opts.maxDist * opts.maxDist : 0,
      highOnly: !!opts.highOnly,
      fixedSize: opts.fixedSize || 0,
      clipBias: opts.clipBias !== undefined ? opts.clipBias : 0.05
    };
    _layers.push(layer);
    return layer;
  }

  function createReflectiveMaterial(layer, kind){
    // kind: 'road' | 'fountain' | 'ocean'
    const isWater = kind === 'fountain' || kind === 'ocean';
    const isOcean = kind === 'ocean';
    const isFountain = kind === 'fountain';
    const uniforms = {
      uTex: { value: layer.rt.texture },
      uTexMatrix: { value: layer.texMat },
      uTime: { value: 0 },
      uWetness: { value: 0.35 },
      uNight: { value: 0.0 },
      uStrength: { value: isFountain ? 0.78 : (isOcean ? 0.65 : 0.42) },
      uDistort: { value: isFountain ? 0.014 : (isOcean ? 0.022 : 0.005) },
      uTint: { value: new THREE.Color(isFountain ? 0x38bdf8 : (isOcean ? 0x0c4a6e : 0x1e293b)) },
      uFadeStart: { value: isOcean ? 220.0 : (isFountain ? 45.0 : 55.0) },
      uFadeEnd: { value: isOcean ? 680.0 : (isFountain ? 120.0 : 195.0) },
      uIsWater: { value: isWater ? 1.0 : 0.0 },
      uIsOcean: { value: isOcean ? 1.0 : 0.0 }
    };
    const mat = new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      vertexShader: `
        uniform mat4 uTexMatrix;
        varying vec4 vReflUv;
        varying vec3 vWorldPos;
        void main(){
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPos = worldPos.xyz;
          vReflUv = uTexMatrix * worldPos;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform sampler2D uTex;
        uniform float uTime;
        uniform float uWetness;
        uniform float uNight;
        uniform float uStrength;
        uniform float uDistort;
        uniform vec3 uTint;
        uniform float uFadeStart;
        uniform float uFadeEnd;
        uniform float uIsWater;
        uniform float uIsOcean;
        varying vec4 vReflUv;
        varying vec3 vWorldPos;

        float hash21(vec2 p){
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float vnoise(vec2 p){
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        void main(){
          vec3 viewVec = cameraPosition - vWorldPos;
          float dist = length(viewVec);
          vec3 viewDir = viewVec / max(dist, 0.0001);
          float ndotv = clamp(viewDir.y, 0.0, 1.0);

          // Schlick Fresnel approximation
          float f0 = uIsWater > 0.5 ? 0.08 : 0.04;
          float fresnel = f0 + (1.0 - f0) * pow(1.0 - ndotv, 3.2);

          vec2 uv = vReflUv.xy / max(vReflUv.w, 0.0001);

          float puddleMask = 1.0;
          vec2 ripple = vec2(0.0);

          if (uIsWater > 0.5) {
            float freq = uIsOcean > 0.5 ? 0.16 : 1.35;
            float spd = uIsOcean > 0.5 ? 1.1 : 2.1;
            float w1 = sin(vWorldPos.x * freq + uTime * spd) * cos(vWorldPos.z * freq * 0.85 - uTime * spd * 0.7);
            float w2 = sin((vWorldPos.x - vWorldPos.z) * freq * 1.45 - uTime * spd * 1.15);
            ripple = vec2(w1 + w2 * 0.5, w2 - w1 * 0.5) * uDistort;
            // Soft concentric ripples in fountain
            if (uIsOcean < 0.5) {
              float r = length(vWorldPos.xz - vec2(46.0, 46.0));
              float ring = sin(r * 3.8 - uTime * 4.2) * exp(-r * 0.12);
              ripple += normalize(vWorldPos.xz - vec2(46.0, 46.0) + 0.0001) * ring * 0.009;
            }
          } else {
            // Subtle procedural puddle mask on asphalt roads (stronger in Rain/Storm)
            float n1 = vnoise(vWorldPos.xz * 0.085);
            float n2 = vnoise(vWorldPos.xz * 0.21 + vec2(3.7, 9.2));
            float puddle = smoothstep(0.66 - uWetness * 0.48, 0.86 - uWetness * 0.28, n1 * 0.72 + n2 * 0.28);
            float baseSheen = 0.24 + uWetness * 0.34 + uNight * 0.12;
            puddleMask = clamp(mix(baseSheen, 1.0, puddle), 0.18, 1.0);
            float micro = (n2 - 0.5) * (0.0035 + uWetness * 0.004);
            float rainDrop = sin(vWorldPos.x * 2.4 + uTime * 7.0) * cos(vWorldPos.z * 2.4 - uTime * 6.0) * uWetness * 0.0035;
            ripple = vec2(micro + rainDrop, micro - rainDrop);
          }

          uv = clamp(uv + ripple, 0.002, 0.998);
          vec3 refl = texture2D(uTex, uv).rgb;

          // Gentle tone balance so reflections pop nicely at day & night
          refl = refl * (1.0 + uNight * 0.35);

          float fade = 1.0 - smoothstep(uFadeStart, uFadeEnd, dist);
          vec3 finalCol;
          float alpha;

          if (uIsWater > 0.5) {
            float mixAmt = clamp(0.32 + fresnel * 0.68, 0.28, 0.92);
            finalCol = mix(uTint, refl, mixAmt);
            float glint = pow(max(0.0, sin(vWorldPos.x * 0.9 + uTime * 2.0) * cos(vWorldPos.z * 0.9 - uTime * 1.6)), 8.0) * 0.14;
            finalCol += vec3(glint);
            alpha = clamp((uStrength * (0.55 + fresnel * 0.65)) * fade, 0.0, uIsOcean > 0.5 ? 0.82 : 0.9);
          } else {
            finalCol = mix(uTint * 0.45, refl, 0.88);
            float wetBoost = mix(0.62, 1.48, uWetness) + uNight * 0.28;
            alpha = clamp(uStrength * wetBoost * puddleMask * (0.28 + fresnel * 0.95) * fade, 0.0, 0.66);
          }

          gl_FragColor = vec4(finalCol, alpha);
        }
      `
    });
    return mat;
  }

  function registerMesh(layer, mesh){
    layer.meshes.push(mesh);
    _allMeshes.push(mesh);
    mesh.renderOrder = layer.name === 'ocean' ? 1 : (layer.name === 'road' ? 2 : 3);
    return mesh;
  }

  function renderLayer(layer, renderer, scene, camera){
    _refPos.set(0, layer.planeY, 0);
    _camPos.setFromMatrixPosition(camera.matrixWorld);
    if (_camPos.y <= layer.planeY + 0.05) return false;

    if (layer.anchor && layer.maxDistSq > 0) {
      const dx = _camPos.x - layer.anchor.x;
      const dz = _camPos.z - layer.anchor.z;
      if (dx * dx + dz * dz > layer.maxDistSq) return false;
    }

    _view.subVectors(_refPos, _camPos);
    _view.reflect(_normal).negate();
    _view.add(_refPos);

    _rotMat.extractRotation(camera.matrixWorld);
    _lookAt.set(0, 0, -1).applyMatrix4(_rotMat).add(_camPos);
    _target.subVectors(_refPos, _lookAt);
    _target.reflect(_normal).negate();
    _target.add(_refPos);

    _vCam.position.copy(_view);
    _vCam.up.set(0, 1, 0).applyMatrix4(_rotMat).reflect(_normal);
    _vCam.lookAt(_target);
    _vCam.fov = camera.fov;
    _vCam.aspect = camera.aspect;
    _vCam.near = camera.near;
    _vCam.far = camera.far;
    _vCam.updateMatrixWorld();
    _vCam.updateProjectionMatrix();

    layer.texMat.set(
      0.5, 0.0, 0.0, 0.5,
      0.0, 0.5, 0.0, 0.5,
      0.0, 0.0, 0.5, 0.5,
      0.0, 0.0, 0.0, 1.0
    );
    layer.texMat.multiply(_vCam.projectionMatrix);
    layer.texMat.multiply(_vCam.matrixWorldInverse);

    _clipPlane.set(_normal, -layer.planeY + layer.clipBias);

    const prevRT = renderer.getRenderTarget();
    const prevShadowAuto = renderer.shadowMap.autoUpdate;
    const prevClip = renderer.clippingPlanes;
    const prevXr = renderer.xr ? renderer.xr.enabled : false;

    renderer.shadowMap.autoUpdate = false;
    if (renderer.xr) renderer.xr.enabled = false;
    renderer.clippingPlanes = [_clipPlane];

    try {
      renderer.setRenderTarget(layer.rt);
      renderer.clear();
      renderer.render(scene, _vCam);
    } finally {
      renderer.setRenderTarget(prevRT);
      renderer.shadowMap.autoUpdate = prevShadowAuto;
      renderer.clippingPlanes = prevClip;
      if (renderer.xr) renderer.xr.enabled = prevXr;
    }
    return true;
  }

  function updateAndRender(renderer, scene, camera, timeSec){
    if (!enabled || (window._vhPerfGov && window._vhPerfGov.tier >= 1)) {
      for (let i = 0; i < _allMeshes.length; i++) _allMeshes[i].visible = false;
      return;
    }
    const wMode = (typeof weatherMode !== 'undefined') ? weatherMode : 0;
    const tMode = (typeof state !== 'undefined' && state) ? state.timeMode : 0;
    const wet = wMode === 2 ? 1.0 : (wMode === 1 ? 0.88 : 0.16);
    const night = tMode === 2 ? 1.0 : (tMode === 1 ? 0.35 : 0.0);

    // Update uniforms and hide all reflective meshes & viewmodel/rain during reflection passes
    const visState = [];
    for (let i = 0; i < _allMeshes.length; i++) {
      const m = _allMeshes[i];
      visState.push(m.visible);
      m.visible = false;
      const u = m.material && m.material.uniforms;
      if (u) {
        u.uTime.value = timeSec;
        u.uWetness.value = wet;
        u.uNight.value = night;
      }
    }

    const prevRain = (typeof rainField !== 'undefined' && rainField) ? rainField.visible : false;
    const prevVm = (typeof vmGroup !== 'undefined' && vmGroup) ? vmGroup.visible : false;
    const _csGroup = (window.ContactShadows && window.ContactShadows.getGroup) ? window.ContactShadows.getGroup() : null;
    const prevCs = _csGroup ? _csGroup.visible : false;
    const _rfxGroup = (window.RainFX && window.RainFX.getGroup) ? window.RainFX.getGroup() : null;
    const prevRfx = _rfxGroup ? _rfxGroup.visible : false;
    if (typeof rainField !== 'undefined' && rainField) rainField.visible = false;
    if (typeof vmGroup !== 'undefined' && vmGroup) vmGroup.visible = false;
    if (_csGroup) _csGroup.visible = false;
    if (_rfxGroup) _rfxGroup.visible = false;

    const isLow = (typeof vhQuality !== 'undefined' && vhQuality === 'low') || isMobile;
    // Shared 4-frame render stagger (coordinated with shadow map in game.js):
    // Frame 0: Shadow Map only (skip PlanarRefl)
    // Frame 1: Road Reflection only (skipped in clear/dry weatherMode === 0)
    // Frame 2: Fountain / Ocean Reflections only
    // Frame 3: Main pass only (skip PlanarRefl)
    const _cycle = (typeof window !== 'undefined' && typeof window._vhRenderFrame === 'number')
      ? (window._vhRenderFrame & 3)
      : ((updateAndRender._f = ((updateAndRender._f || 0) + 1) & 3));
    const _pRefX = (camera && camera.position) ? camera.position.x : 0;
    const _pRefZ = (camera && camera.position) ? camera.position.z : 0;
    let roadRendered = false;
    const _doRoad = (_cycle === 1) && (wMode > 0);
    const _doWater = (_cycle === 2);

    if (_doRoad || _doWater) {
      for (let i = 0; i < _layers.length; i++) {
        const layer = _layers[i];
        if (layer.highOnly && isLow) continue;
        if (layer.name === 'road' && !_doRoad) continue;
        if (layer.name === 'ocean' && !_doWater) continue;
        if (layer.name === 'fountain') {
          if (!_doWater) continue;
          const _fdx = _pRefX - 46, _fdz = _pRefZ - 46;
          if (_fdx * _fdx + _fdz * _fdz > 1225) continue;
        }
        const ok = renderLayer(layer, renderer, scene, camera);
        if (ok && layer.name === 'road') roadRendered = true;
      }
    }

    // Restore rain / viewmodel and show reflective meshes
    if (typeof rainField !== 'undefined' && rainField) rainField.visible = prevRain;
    if (typeof vmGroup !== 'undefined' && vmGroup) vmGroup.visible = prevVm;
    if (_csGroup) _csGroup.visible = prevCs;
    if (_rfxGroup) _rfxGroup.visible = prevRfx;
    for (let i = 0; i < _allMeshes.length; i++) {
      _allMeshes[i].visible = true;
    }
    // On low/mobile, ocean shares the road reflection texture if available
    for (let i = 0; i < _layers.length; i++) {
      const layer = _layers[i];
      if (layer.name === 'ocean' && layer.highOnly && isLow && roadRendered) {
        const roadLayer = _layers.find(l => l.name === 'road');
        if (roadLayer) {
          layer.meshes.forEach(m => {
            m.material.uniforms.uTex.value = roadLayer.rt.texture;
            m.material.uniforms.uTexMatrix.value.copy(roadLayer.texMat);
          });
        }
      } else if (layer.name === 'ocean' && !isLow) {
        layer.meshes.forEach(m => {
          m.material.uniforms.uTex.value = layer.rt.texture;
        });
      }
    }
  }

  function setEnabled(v){
    enabled = !!v;
    for (let i = 0; i < _allMeshes.length; i++) _allMeshes[i].visible = enabled;
  }

  function setQuality(q){
    const next = (q === 'low' || isMobile) ? 128 : 256;
    if (next === currentSize) return;
    currentSize = next;
    for (let i = 0; i < _layers.length; i++) {
      const l = _layers[i];
      if (l.fixedSize) continue;
      l.rt.setSize(next, next);
    }
  }

  return {
    isEnabled: () => enabled,
    setEnabled,
    setQuality,
    createLayer,
    createReflectiveMaterial,
    registerMesh,
    updateAndRender
  };
})();

return { PlanarRefl, bindPlanarReflDeps };
})();

// --- InstancedFoliage ---
export const { InstancedFoliage, bindInstancedFoliageDeps } = (() => {
// VICE HORIZON 3D — InstancedFoliage ES Module
// GPU-instanced wind-swaying grass, bushes & palm trees
const THREE = globalThis.THREE;
const isMobile = !!globalThis.VH_IS_MOBILE;

let scene = null;
function bindInstancedFoliageDeps(deps = {}) {
  if (deps.scene !== undefined) scene = deps.scene;
}
const InstancedFoliage = (function(){
  const uniforms = {
    uTime: { value: 0 },
    uWindStrength: { value: 0.9 },
    uWindDir: { value: new THREE.Vector2(0.86, 0.51).normalize() }
  };
  let curWind = 0.9;
  let userWindMult = 1.0;
  const palms = [];
  const meshes = [];
  let built = false;
  let grassCount = 0, bushCount = 0;

  function seededRand(seed){
    let a = seed >>> 0;
    return function(){
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function applyWindShader(mat, kind){
    mat.customProgramCacheKey = function(){ return 'vh_foliage_wind_' + kind; };
    mat.onBeforeCompile = function(shader){
      shader.uniforms.uTime = uniforms.uTime;
      shader.uniforms.uWindStrength = uniforms.uWindStrength;
      shader.uniforms.uWindDir = uniforms.uWindDir;
      shader.vertexShader =
        'uniform float uTime;\nuniform float uWindStrength;\nuniform vec2 uWindDir;\n' +
        shader.vertexShader;

      let swayCode = '';
      if (kind === 'grass') {
        swayCode = `
          #ifdef USE_INSTANCING
            vec3 _wp = instanceMatrix[3].xyz;
          #else
            vec3 _wp = vec3(0.0);
          #endif
          float _h = clamp(position.y / 0.55, 0.0, 1.4);
          float _w = _h * _h;
          float _ph = _wp.x * 0.24 + _wp.z * 0.19;
          float _gust = sin(uTime * 1.65 + _ph) * 0.68 + sin(uTime * 3.4 + _ph * 1.9 + position.x * 2.2) * 0.32;
          float _flutter = cos(uTime * 5.2 + _wp.x * 0.7 - _wp.z * 0.6 + position.z * 3.0) * 0.12;
          float _amt = (_gust * 0.19 + _flutter * 0.12 + 0.055) * uWindStrength * _w;
          transformed.x += uWindDir.x * _amt;
          transformed.z += uWindDir.y * _amt;
          transformed.y -= abs(_amt) * 0.18 * _w;
        `;
      } else if (kind === 'bush') {
        swayCode = `
          #ifdef USE_INSTANCING
            vec3 _wp = instanceMatrix[3].xyz;
          #else
            vec3 _wp = vec3(0.0);
          #endif
          float _h = clamp(position.y / 1.05, 0.0, 1.0);
          float _w = _h * _h;
          float _ph = _wp.x * 0.18 + _wp.z * 0.22;
          float _wave = sin(uTime * 1.4 + _ph) * 0.65 + sin(uTime * 2.85 + _ph * 2.1 + position.y * 1.8) * 0.35;
          float _amt = _wave * 0.075 * uWindStrength * _w;
          transformed.x += uWindDir.x * _amt;
          transformed.z += uWindDir.y * _amt;
        `;
      } else if (kind === 'palmTrunk') {
        swayCode = `
          #ifdef USE_INSTANCING
            vec3 _wp = instanceMatrix[3].xyz;
            float _sc = length(instanceMatrix[0].xyz);
            vec2 _localDir = vec2(
              dot(uWindDir, normalize(instanceMatrix[0].xz + vec2(1e-5))),
              dot(uWindDir, normalize(instanceMatrix[2].xz + vec2(1e-5)))
            );
          #else
            vec3 _wp = vec3(0.0);
            float _sc = 1.0;
            vec2 _localDir = uWindDir;
          #endif
          float _h = clamp(position.y / 6.7, 0.0, 1.0);
          float _w = _h * _h * 0.85;
          float _ph = _wp.x * 0.11 + _wp.z * 0.09;
          float _gust = sin(uTime * 1.15 + _ph) * 0.7 + sin(uTime * 2.3 + _ph * 1.7) * 0.3;
          float _disp = (_gust * 0.28 + 0.08) * uWindStrength * _w / max(_sc, 0.25);
          transformed.x += _localDir.x * _disp;
          transformed.z += _localDir.y * _disp;
        `;
      } else if (kind === 'palmFrond') {
        swayCode = `
          #ifdef USE_INSTANCING
            vec3 _wp = instanceMatrix[3].xyz;
            vec3 _ax = normalize(instanceMatrix[0].xyz + vec3(1e-5, 0.0, 0.0));
            vec3 _ay = normalize(instanceMatrix[1].xyz + vec3(0.0, 1e-5, 0.0));
            vec3 _az = normalize(instanceMatrix[2].xyz + vec3(0.0, 0.0, 1e-5));
          #else
            vec3 _wp = vec3(0.0);
            vec3 _ax = vec3(1.0, 0.0, 0.0);
            vec3 _ay = vec3(0.0, 1.0, 0.0);
            vec3 _az = vec3(0.0, 0.0, 1.0);
          #endif
          float _t = clamp(position.z / 3.25, 0.0, 1.0);
          float _tipW = _t * _t;
          float _ph = _wp.x * 0.11 + _wp.z * 0.09;
          float _trunkGust = sin(uTime * 1.15 + _ph) * 0.7 + sin(uTime * 2.3 + _ph * 1.7) * 0.3;
          float _trunkAmt = (_trunkGust * 0.28 + 0.08) * uWindStrength * 0.85;
          vec3 _wDir3 = vec3(uWindDir.x, 0.0, uWindDir.y);
          float _frondWave = sin(uTime * 2.1 + _ph + position.z * 0.85) * 0.14 + cos(uTime * 3.9 + _wp.x * 0.31 + position.x * 2.4) * 0.055;
          vec3 _worldDisp = _wDir3 * (_trunkAmt + _frondWave * uWindStrength * _tipW * 1.35);
          _worldDisp.y += sin(uTime * 2.6 + _ph + position.z * 1.1) * 0.09 * uWindStrength * _tipW;
          transformed.x += dot(_worldDisp, _ax);
          transformed.y += dot(_worldDisp, _ay);
          transformed.z += dot(_worldDisp, _az);
        `;
      }

      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n' + swayCode
      );
    };
    return mat;
  }

  function mergeBufferGeometries(geos){
    let totalVerts = 0;
    let totalIdx = 0;
    const prepared = geos.map(g => {
      const ng = g.index ? g.toNonIndexed() : g.clone();
      if (!ng.attributes.normal) ng.computeVertexNormals();
      totalVerts += ng.attributes.position.count;
      return ng;
    });
    const positions = new Float32Array(totalVerts * 3);
    const normals = new Float32Array(totalVerts * 3);
    let offset = 0;
    for (let i = 0; i < prepared.length; i++) {
      const ng = prepared[i];
      positions.set(ng.attributes.position.array, offset * 3);
      normals.set(ng.attributes.normal.array, offset * 3);
      offset += ng.attributes.position.count;
      ng.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    return out;
  }

  function createGrassTuftGeometry(){
    const parts = [];
    const blades = [
      { ang: 0.0, lean: 0.18, w: 0.075, h: 0.52, ox: 0.0, oz: 0.0 },
      { ang: 1.55, lean: 0.22, w: 0.07, h: 0.44, ox: 0.05, oz: -0.04 },
      { ang: 3.05, lean: 0.20, w: 0.068, h: 0.48, ox: -0.04, oz: 0.05 },
      { ang: 4.65, lean: 0.25, w: 0.06, h: 0.36, ox: -0.05, oz: -0.04 }
    ];
    for (const b of blades) {
      const g = new THREE.BufferGeometry();
      const segs = 2;
      const verts = [];
      const c = Math.cos(b.ang), s = Math.sin(b.ang);
      function pt(side, hFrac){
        const width = b.w * (1.0 - hFrac * 0.88);
        const bend = b.lean * hFrac * hFrac;
        const lx = side * width;
        const ly = b.h * hFrac;
        const lz = bend;
        return [
          b.ox + lx * c + lz * s,
          ly,
          b.oz - lx * s + lz * c
        ];
      }
      for (let k = 0; k < segs; k++) {
        const t0 = k / segs, t1 = (k + 1) / segs;
        const p00 = pt(-1, t0), p10 = pt(1, t0), p01 = pt(-1, t1), p11 = pt(1, t1);
        verts.push(
          p00[0], p00[1], p00[2],
          p10[0], p10[1], p10[2],
          p11[0], p11[1], p11[2],
          p00[0], p00[1], p00[2],
          p11[0], p11[1], p11[2],
          p01[0], p01[1], p01[2]
        );
      }
      g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      g.computeVertexNormals();
      parts.push(g);
    }
    return mergeBufferGeometries(parts);
  }

  function createBushGeometry(){
    const p1 = new THREE.IcosahedronGeometry(0.56, 1);
    p1.scale(1.18, 0.78, 1.05); p1.translate(0, 0.38, 0);
    const p2 = new THREE.IcosahedronGeometry(0.42, 1);
    p2.scale(1.0, 0.82, 0.95); p2.translate(0.36, 0.32, 0.16);
    const p3 = new THREE.IcosahedronGeometry(0.40, 1);
    p3.scale(1.05, 0.76, 1.0); p3.translate(-0.34, 0.30, -0.18);
    const p4 = new THREE.IcosahedronGeometry(0.34, 1);
    p4.scale(0.95, 0.78, 0.95); p4.translate(0.06, 0.62, -0.06);
    const out = mergeBufferGeometries([p1, p2, p3, p4]);
    p1.dispose(); p2.dispose(); p3.dispose(); p4.dispose();
    return out;
  }

  function createPalmTrunkGeometry(){
    const geo = new THREE.CylinderGeometry(0.15, 0.30, 6.7, 7, 7);
    geo.translate(0, 3.35, 0);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = Math.max(0, Math.min(1, y / 6.7));
      const curveX = Math.sin(t * 1.15) * 0.62;
      const ring = 1.0 + Math.sin(t * 28.0) * 0.055;
      pos.setX(i, pos.getX(i) * ring + curveX);
      pos.setZ(i, pos.getZ(i) * ring);
    }
    geo.computeVertexNormals();
    return geo;
  }

  function createPalmFrondGeometry(){
    const segs = 6;
    const len = 3.25;
    const verts = [];
    function sample(t, side){
      const z = t * len;
      const y = Math.sin(t * 2.05) * 0.42 - t * t * 1.08;
      const w = (0.14 + Math.sin(t * Math.PI) * 0.46) * (1.0 - t * 0.32);
      const vFold = -Math.abs(side) * 0.085 * (1.0 - t * 0.4);
      return [side * w, y + vFold, z];
    }
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs, t1 = (i + 1) / segs;
      const l0 = sample(t0, -1), c0 = sample(t0, 0), r0 = sample(t0, 1);
      const l1 = sample(t1, -1), c1 = sample(t1, 0), r1 = sample(t1, 1);
      verts.push(
        l0[0], l0[1], l0[2], c0[0], c0[1], c0[2], c1[0], c1[1], c1[2],
        l0[0], l0[1], l0[2], c1[0], c1[1], c1[2], l1[0], l1[1], l1[2],
        c0[0], c0[1], c0[2], r0[0], r0[1], r0[2], r1[0], r1[1], r1[2],
        c0[0], c0[1], c0[2], r1[0], r1[1], r1[2], c1[0], c1[1], c1[2]
      );
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.computeVertexNormals();
    return geo;
  }

  function isBlockedForFoliage(x, z, pad){
    pad = pad || 0;
    // Avoid Gun Shop, Garage, Cafe, HQ, Donut Factory footprints + doors
    if (x > 13.5 - pad && x < 34.5 + pad && z > -35.5 - pad && z < -12.5 + pad) return true; // Gun Shop
    if (x > -39.5 - pad && x < -16.5 + pad && z > -36.5 - pad && z < -12.0 + pad) return true; // Garage
    if (x > -33.0 - pad && x < -12.0 + pad && z > 25.0 - pad && z < 43.0 + pad) return true; // Cafe
    if (x > 44.5 - pad && x < 67.5 + pad && z > -63.0 - pad && z < -41.0 + pad) return true; // HQ
    if (x > -61.5 - pad && x < -38.5 + pad && z > 32.5 - pad && z < 63.5 + pad) return true; // Donut Factory
    // Avoid park fountain pool at (46, 46) radius ~7.2
    const fdx = x - 46, fdz = z - 46;
    if (fdx * fdx + fdz * fdz < (7.9 + pad) * (7.9 + pad)) return true;
    return false;
  }

  function registerPalm(x, z){
    palms.push({ x, z });
  }

  function build(){
    if (built) return;
    built = true;
    const rand = seededRand(20261227);
    const lowQ = (typeof isMobile !== 'undefined' && isMobile) || (typeof vhQuality !== 'undefined' && vhQuality === 'low');
    const dummy = new THREE.Object3D();
    const tmpColor = new THREE.Color();

    // 1. INSTANCED PALM TREES (Trunks + Swaying Fronds)
    if (palms.length > 0) {
      const trunkGeo = createPalmTrunkGeometry();
      const trunkMat = applyWindShader(new THREE.MeshLambertMaterial({ color: 0xffffff }), 'palmTrunk');
      const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, palms.length);
      trunkInst.castShadow = !lowQ;
      trunkInst.receiveShadow = true;
      trunkInst.frustumCulled = false;

      const frondsPerPalm = 7;
      const frondGeo = createPalmFrondGeometry();
      const frondMat = applyWindShader(new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }), 'palmFrond');
      const frondInst = new THREE.InstancedMesh(frondGeo, frondMat, palms.length * frondsPerPalm);
      frondInst.castShadow = !lowQ;
      frondInst.receiveShadow = true;
      frondInst.frustumCulled = false;

      const trunkPalette = [0x854d27, 0x7c4a21, 0x6f4320, 0x8f572e];
      const frondPalette = [0x15803d, 0x16a34a, 0x166534, 0x22a34f, 0x2e8b42];
      const topOffsetLocal = Math.sin(1.15) * 0.62;
      let fi = 0;

      for (let i = 0; i < palms.length; i++) {
        const p = palms[i];
        const rotY = rand() * Math.PI * 2;
        const sc = 0.90 + rand() * 0.28;
        dummy.position.set(p.x, 0, p.z);
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);
        tmpColor.setHex(trunkPalette[Math.floor(rand() * trunkPalette.length)]);
        trunkInst.setColorAt(i, tmpColor);

        const topX = p.x + Math.cos(rotY) * topOffsetLocal * sc;
        const topZ = p.z - Math.sin(rotY) * topOffsetLocal * sc;
        const topY = 6.62 * sc;

        for (let f = 0; f < frondsPerPalm; f++) {
          const ang = (f / frondsPerPalm) * Math.PI * 2 + (rand() - 0.5) * 0.35;
          const pitch = -0.18 + (f % 2) * 0.14 + (rand() - 0.5) * 0.12;
          const fsc = (0.86 + rand() * 0.30) * sc;
          dummy.position.set(topX, topY, topZ);
          dummy.rotation.set(pitch, ang, (rand() - 0.5) * 0.15);
          dummy.scale.set(fsc, fsc, fsc);
          dummy.updateMatrix();
          frondInst.setMatrixAt(fi, dummy.matrix);
          tmpColor.setHex(frondPalette[Math.floor(rand() * frondPalette.length)]);
          frondInst.setColorAt(fi, tmpColor);
          fi++;
        }
      }
      trunkInst.instanceMatrix.needsUpdate = true;
      if (trunkInst.instanceColor) trunkInst.instanceColor.needsUpdate = true;
      frondInst.instanceMatrix.needsUpdate = true;
      if (frondInst.instanceColor) frondInst.instanceColor.needsUpdate = true;
      scene.add(trunkInst);
      scene.add(frondInst);
      meshes.push(trunkInst, frondInst);
    }

    // 2. INSTANCED GRASS (Central Park + City Sidewalk Edges)
    const grassPositions = [];
    const parkGrassTarget = lowQ ? 650 : 1450;
    let attempts = 0;
    while (grassPositions.length < parkGrassTarget && attempts < parkGrassTarget * 6) {
      attempts++;
      const gx = 46 + (rand() - 0.5) * 50;
      const gz = 46 + (rand() - 0.5) * 50;
      const dx = gx - 46, dz = gz - 46;
      if (dx * dx + dz * dz < 63.0) continue; // keep out of fountain pool
      grassPositions.push({ x: gx, y: 0.26, z: gz, s: 0.85 + rand() * 0.72, park: true });
    }

    const blocks = [
      [-46,-46],[46,-46],[-46,46],[46,46],
      [-145,-46],[145,-46],[-145,46],[145,46],
      [-46,-145],[46,-145],[-46,145],[46,145],
      [-145,-145],[145,-145],[-145,145],[145,145]
    ];
    const grassPerBlock = lowQ ? 45 : 105;
    for (const [bx, bz] of blocks) {
      if (bx === 46 && bz === 46) continue;
      let placed = 0, tries = 0;
      while (placed < grassPerBlock && tries < grassPerBlock * 6) {
        tries++;
        // Cluster mostly around the perimeter & palm tree corners so sidewalks look lush without cluttering interiors
        let gx, gz;
        if (rand() < 0.72) {
          const side = Math.floor(rand() * 4);
          const t = (rand() - 0.5) * 54;
          const d = 22.5 + rand() * 5.2;
          gx = bx + (side < 2 ? t : (side === 2 ? -d : d));
          gz = bz + (side < 2 ? (side === 0 ? -d : d) : t);
        } else {
          gx = bx + (rand() - 0.5) * 52;
          gz = bz + (rand() - 0.5) * 52;
        }
        if (isBlockedForFoliage(gx, gz, 0.8)) continue;
        grassPositions.push({ x: gx, y: 0.22, z: gz, s: 0.72 + rand() * 0.58, park: false });
        placed++;
      }
    }

    grassCount = grassPositions.length;
    if (grassCount > 0) {
      const grassGeo = createGrassTuftGeometry();
      const grassMat = applyWindShader(new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }), 'grass');
      const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
      grassInst.castShadow = false;
      grassInst.receiveShadow = true;
      grassInst.frustumCulled = false;
      const grassColorsPark = [0x22c55e, 0x16a34a, 0x4ade80, 0x65a30d, 0x15803d, 0x84cc16];
      const grassColorsCity = [0x4d7c0f, 0x3f6212, 0x16a34a, 0x65a30d, 0x22c55e];
      for (let i = 0; i < grassCount; i++) {
        const gp = grassPositions[i];
        dummy.position.set(gp.x, gp.y, gp.z);
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        dummy.scale.set(gp.s, gp.s * (0.85 + rand() * 0.45), gp.s);
        dummy.updateMatrix();
        grassInst.setMatrixAt(i, dummy.matrix);
        const pal = gp.park ? grassColorsPark : grassColorsCity;
        tmpColor.setHex(pal[Math.floor(rand() * pal.length)]);
        grassInst.setColorAt(i, tmpColor);
      }
      grassInst.instanceMatrix.needsUpdate = true;
      if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
      scene.add(grassInst);
      meshes.push(grassInst);
    }

    // 3. INSTANCED BUSHES / SHRUBS (Fountain Park, Palm Bases & Block Corners)
    const bushPositions = [];
    // Ring of bushes around central fountain at (46, 46)
    const ringCount = lowQ ? 10 : 16;
    for (let i = 0; i < ringCount; i++) {
      const ang = (i / ringCount) * Math.PI * 2 + (rand() - 0.5) * 0.14;
      // Leave 4 clean cardinal walkway openings into the fountain
      const mod = Math.abs(((ang + Math.PI / 4) % (Math.PI / 2)) - Math.PI / 4);
      if (mod > 0.58) continue;
      const r = 8.4 + rand() * 1.1;
      bushPositions.push({ x: 46 + Math.cos(ang) * r, y: 0.24, z: 46 + Math.sin(ang) * r, s: 0.85 + rand() * 0.42 });
    }
    // Lush corner clusters in the park
    const parkCorners = [
      [24, 24], [68, 24], [24, 68], [68, 68],
      [33, 24], [59, 24], [33, 68], [59, 68],
      [24, 34], [68, 34], [24, 58], [68, 58]
    ];
    for (const [cx, cz] of parkCorners) {
      const cnt = lowQ ? 2 : 3;
      for (let k = 0; k < cnt; k++) {
        bushPositions.push({
          x: cx + (rand() - 0.5) * 4.5,
          y: 0.24,
          z: cz + (rand() - 0.5) * 4.5,
          s: 0.78 + rand() * 0.55
        });
      }
    }
    // Bushes near every palm tree base & open sidewalk corners
    for (const p of palms) {
      const cnt = lowQ ? 2 : 3;
      for (let k = 0; k < cnt; k++) {
        const ang = rand() * Math.PI * 2;
        const dist = 1.45 + rand() * 1.65;
        const bx = p.x + Math.cos(ang) * dist;
        const bz = p.z + Math.sin(ang) * dist;
        if (isBlockedForFoliage(bx, bz, 0.9)) continue;
        bushPositions.push({ x: bx, y: 0.20, z: bz, s: 0.65 + rand() * 0.48 });
      }
    }
    // Accent bushes along block outer corners
    for (const [bx, bz] of blocks) {
      const corners = [[-25, -25], [25, 25], [-25, 25], [25, -25]];
      for (const [ox, oz] of corners) {
        if (rand() < 0.35) continue;
        const px = bx + ox + (rand() - 0.5) * 3.0;
        const pz = bz + oz + (rand() - 0.5) * 3.0;
        if (isBlockedForFoliage(px, pz, 1.1)) continue;
        bushPositions.push({ x: px, y: 0.20, z: pz, s: 0.68 + rand() * 0.50 });
      }
    }

    bushCount = bushPositions.length;
    if (bushCount > 0) {
      const bushGeo = createBushGeometry();
      const bushMat = applyWindShader(new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), 'bush');
      const bushInst = new THREE.InstancedMesh(bushGeo, bushMat, bushCount);
      bushInst.castShadow = !lowQ;
      bushInst.receiveShadow = true;
      bushInst.frustumCulled = false;
      const bushPalette = [0x15803d, 0x166534, 0x16a34a, 0x2e7d32, 0x3b7a2c, 0x4d7c0f];
      for (let i = 0; i < bushCount; i++) {
        const bp = bushPositions[i];
        dummy.position.set(bp.x, bp.y, bp.z);
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        dummy.scale.set(bp.s, bp.s * (0.82 + rand() * 0.38), bp.s);
        dummy.updateMatrix();
        bushInst.setMatrixAt(i, dummy.matrix);
        tmpColor.setHex(bushPalette[Math.floor(rand() * bushPalette.length)]);
        bushInst.setColorAt(i, tmpColor);
      }
      bushInst.instanceMatrix.needsUpdate = true;
      if (bushInst.instanceColor) bushInst.instanceColor.needsUpdate = true;
      scene.add(bushInst);
      meshes.push(bushInst);
    }
  }

  function update(t, wm, dt){
    uniforms.uTime.value = t;
    const targetWind = (wm === 2 ? 3.15 : (wm === 1 ? 1.85 : 0.90)) * userWindMult;
    curWind += (targetWind - curWind) * Math.min(1, (dt || 0.016) * 2.5);
    uniforms.uWindStrength.value = curWind;
  }

  return {
    registerPalm,
    build,
    update,
    setWindMultiplier: (m) => { userWindMult = Math.max(0, Math.min(4, Number(m) || 1)); },
    getStats: () => ({ palms: palms.length, grass: grassCount, bushes: bushCount, wind: curWind, built })
  };
})();

return { InstancedFoliage, bindInstancedFoliageDeps };
})();
