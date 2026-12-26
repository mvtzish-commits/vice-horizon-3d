  const _vhBoxGeoCache = window._vhBoxGeoCache || (window._vhBoxGeoCache = new Map());
  function _getCachedBoxGeo(w, h, d) {
    const k = `${w}|${h}|${d}`;
    let g = _vhBoxGeoCache.get(k);
    if (!g) {
      g = new THREE.BoxGeometry(w, h, d);
      g._vhShared = true;
      _vhBoxGeoCache.set(k, g);
    }
    return g;
  }

  // =========================================================================
  // [Stage B] 4 modular buildings (copied directly without player/camera)
  // =========================================================================
  const createGarage = (() => {
function makeCanvasTex(w, h, draw, rx = 1, ry = 1) {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      draw(c.getContext('2d'), w, h);
      const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t;
    }

    function createShutterTex() {
      return makeCanvasTex(256, 256, (g, w, h) => {
        g.fillStyle = '#9ca3af'; g.fillRect(0, 0, w, h);
        for (let y = 0; y < h; y += 16) {
          g.fillStyle = '#6b7280'; g.fillRect(0, y, w, 4);
          g.fillStyle = '#b1b8c2'; g.fillRect(0, y + 4, w, 6);
        }
      });
    }

    function createHazardTex() {
      return makeCanvasTex(256, 64, (g, w, h) => {
        g.fillStyle = '#eab308'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#1f2328';
        for (let x = -64; x < w + 64; x += 48) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 24, h); g.lineTo(x + 56, 0); g.lineTo(x + 32, 0); g.closePath(); g.fill(); }
      });
    }

    function createSignTex(text) {
      return makeCanvasTex(512, 128, (g, w, h) => {
        g.fillStyle = '#374151'; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#1f2937'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
        g.fillStyle = '#f8fafc'; g.font = 'bold 84px Inter, Arial, sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(text, w / 2, h / 2 + 4);
      });
    }

    // =========================================================================
    // FACTORY: createGarage(THREE) — Parity 21743.jpg (Ext) + 21744.jpg (Int)
    // =========================================================================
    function createGarage(THREE) {
      const W = 14.0, D = 12.0, H = 4.5, WT = 0.5, HW = W / 2, HD = D / 2;
      const group = new THREE.Group(); group.name = 'GarageBuilding';
      const roofGroup = new THREE.Group(); roofGroup.name = 'GarageRoof';
      const colliders = [], floorZones = [], doors = [], lights = [];

      const matPurple = new THREE.MeshStandardMaterial({ color: 0x523c6c, roughness: 0.78, metalness: 0.08 });
      const matSlate = new THREE.MeshStandardMaterial({ color: 0x434d5b, roughness: 0.75, metalness: 0.14 });
      const matCyan = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.55, roughness: 0.35 });
      const matMetal = new THREE.MeshStandardMaterial({ color: 0x8a929e, roughness: 0.42, metalness: 0.55 });
      const matDark = new THREE.MeshStandardMaterial({ color: 0x2a2e35, roughness: 0.52, metalness: 0.4 });
      const matFloor = new THREE.MeshStandardMaterial({ color: 0x62676d, roughness: 0.85, metalness: 0.06 });
      const matRed = new THREE.MeshStandardMaterial({ color: 0xd13a3a, roughness: 0.42, metalness: 0.3 });
      const matYellow = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.72 });
      const matWood = new THREE.MeshStandardMaterial({ color: 0xa47d54, roughness: 0.78 });
      const matBox = new THREE.MeshStandardMaterial({ color: 0xc29e70, roughness: 0.82 });
      const matShutter = new THREE.MeshStandardMaterial({ map: createShutterTex(), roughness: 0.48, metalness: 0.45 });
      const matHazard = new THREE.MeshStandardMaterial({ map: createHazardTex(), roughness: 0.7 });

      function addBox(w, h, d, x, y, z, mat, opts = {}) {
        const m = new THREE.Mesh(_getCachedBoxGeo(w, h, d), mat);
        m.position.set(x, y, z); m.castShadow = opts.cast !== false; m.receiveShadow = opts.recv !== false;
        (opts.parent || group).add(m);
        if (opts.collide) colliders.push({ minX: x - w / 2, maxX: x + w / 2, minY: y - h / 2, maxY: y + h / 2, minZ: z - d / 2, maxZ: z + d / 2 });
        return m;
      }

      // Base apron & floor
      addBox(W + 2.2, 0.24, D + 2.2, 0, -0.12, 0, matMetal, { cast: false });
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(W - WT * 2 + 0.2, D - WT * 2 + 0.2), matFloor);
      fl.rotation.x = -Math.PI / 2; fl.position.y = 0.005; fl.receiveShadow = true; group.add(fl);
      // Yellow driveway ramp at front bay door
      addBox(5.2, 0.12, 0.9, -1.8, 0.06, HD + 0.45, matMetal);

      // Yellow painted parking bay lines inside garage (21744.jpg)
      [-4.2, -1.8, 0.6].forEach(lx => addBox(0.14, 0.015, 2.8, lx, 0.01, 3.8, matYellow, { cast: false }));
      [1.2, 3.6].forEach(lz => addBox(2.4, 0.015, 0.14, 4.2, 0.01, lz, matYellow, { cast: false }));
      // Hazard strips inside front & rear shutter doors
      const hF = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 0.45), matHazard);
      hF.rotation.x = -Math.PI / 2; hF.position.set(-1.8, 0.012, HD - WT - 0.35); group.add(hF);
      const hB = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 0.45), matHazard);
      hB.rotation.x = -Math.PI / 2; hB.position.set(0, 0.012, -HD + WT + 0.42); group.add(hB);

      // Front wall (+Z): wide garage bay opening x=[-4.2, 0.6], height 3.2m + side door x=[3.2, 4.6]
      addBox(2.8, H, WT, -5.6, H / 2, HD - WT / 2, matPurple, { collide: true });
      addBox(4.8, H - 3.2, WT, -1.8, 3.2 + (H - 3.2) / 2, HD - WT / 2, matPurple, { collide: true });
      addBox(2.6, H, WT, 1.9, H / 2, HD - WT / 2, matPurple, { collide: true });
      addBox(1.4, H - 2.4, WT, 3.9, 2.4 + (H - 2.4) / 2, HD - WT / 2, matPurple, { collide: true });
      addBox(2.4, H, WT, 5.8, H / 2, HD - WT / 2, matPurple, { collide: true });

      // Back wall (-Z): centered rear rolling shutter door x=[-2.2, 2.2], height 3.2m
      addBox(4.8, H, WT, -4.6, H / 2, -HD + WT / 2, matSlate, { collide: true });
      addBox(4.4, H - 3.2, WT, 0, 3.2 + (H - 3.2) / 2, -HD + WT / 2, matSlate, { collide: true });
      addBox(4.8, H, WT, 4.6, H / 2, -HD + WT / 2, matSlate, { collide: true });

      // Left (-X) purple wall & Right (+X) dark slate wall (matches 21744.jpg!)
      addBox(WT, H, D, -HW + WT / 2, H / 2, 0, matPurple, { collide: true });
      addBox(WT, H, D, +HW - WT / 2, H / 2, 0, matSlate, { collide: true });

      // Cyan accent stripe wrapping exterior & interior
      addBox(W + 0.25, 0.28, 0.08, 0, H - 0.85, HD + 0.04, matCyan, { cast: false });
      addBox(W + 0.25, 0.28, 0.08, 0, H - 0.85, -HD - 0.04, matCyan, { cast: false });
      addBox(0.08, 0.28, D + 0.25, -HW - 0.04, H - 0.85, 0, matCyan, { cast: false });
      addBox(0.08, 0.28, D + 0.25, +HW + 0.04, H - 0.85, 0, matCyan, { cast: false });
      // Interior cyan stripe
      addBox(W - WT * 2, 0.34, 0.06, 0, H - 0.9, -HD + WT + 0.03, matCyan, { cast: false });
      addBox(0.06, 0.34, D - WT * 2, -HW + WT + 0.03, H - 0.9, 0, matCyan, { cast: false });
      addBox(0.06, 0.34, D - WT * 2, +HW - WT - 0.03, H - 0.9, 0, matCyan, { cast: false });

      // Barred industrial side windows (21743.jpg)
      function addBars(x, z) {
        addBox(0.14, 1.15, 1.65, x, 2.15, z, matDark, { cast: false });
        for (let oz = -0.6; oz <= 0.6; oz += 0.3) addBox(0.18, 1.05, 0.05, x, 2.15, z + oz, matMetal, { cast: false });
      }
      addBars(-HW - 0.04, -2.2); addBars(-HW - 0.04, +2.2);
      addBars(+HW + 0.04, +2.2);

      // GARAGE roof sign (21743.jpg)
      const gSign = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.2, 0.32), new THREE.MeshStandardMaterial({ map: createSignTex('GARAGE'), roughness: 0.45 }));
      gSign.position.set(-0.5, H + 0.98, HD - 0.12); gSign.castShadow = true; group.add(gSign);

      // Interactive Rear Rolling Shutter Door (slides UP vertically!)
      const bShutterState = { open: false, progress: 0, label: 'Rear Garage Shutter' };
      const bShutterMesh = addBox(4.36, 3.16, 0.18, 0, 1.58, -HD + WT / 2, matShutter);
      addBox(4.9, 0.42, 0.42, 0, 3.35, -HD + WT + 0.16, matMetal); // roller drum housing
      const bShutterCol = { minX: -2.2, maxX: 2.2, minY: 0, maxY: 3.2, minZ: -HD, maxZ: -HD + WT, active: true };
      colliders.push(bShutterCol);
      doors.push({
        state: bShutterState, pos: new THREE.Vector3(0, 1.4, -HD + WT), collider: bShutterCol,
        apply(p) {
          bShutterMesh.position.y = 1.58 + p * 2.5;
          bShutterMesh.scale.y = Math.max(0.08, 1 - p * 0.9);
          bShutterCol.active = p < 0.65;
        }
      });

      // Interactive Front Side Staff Door
      const sDoorState = { open: false, progress: 0, label: 'Side Entrance Door' };
      const sPiv = new THREE.Group(); sPiv.position.set(3.2, 0, HD - WT / 2);
      addBox(1.36, 2.38, 0.12, 0.68, 1.19, 0, matMetal, { parent: sPiv });
      group.add(sPiv);
      const sDoorCol = { minX: 3.2, maxX: 4.6, minY: 0, maxY: 2.4, minZ: HD - WT, maxZ: HD, active: true };
      colliders.push(sDoorCol);
      doors.push({ state: sDoorState, pos: new THREE.Vector3(3.9, 1.2, HD - WT / 2), collider: sDoorCol, apply(p) { sPiv.rotation.y = -p * 1.55; sDoorCol.active = p < 0.6; } });

      // Roof + AC unit + vent stack (roofGroup!)
      addBox(W + 0.35, 0.38, D + 0.35, 0, H + 0.19, 0, matSlate, { parent: roofGroup });
      addBox(W + 0.35, 0.42, 0.42, 0, H + 0.56, HD - 0.1, matMetal, { parent: roofGroup });
      addBox(W + 0.35, 0.42, 0.42, 0, H + 0.56, -HD + 0.1, matMetal, { parent: roofGroup });
      addBox(0.42, 0.42, D + 0.35, -HW + 0.1, H + 0.56, 0, matMetal, { parent: roofGroup });
      addBox(0.42, 0.42, D + 0.35, +HW - 0.1, H + 0.56, 0, matMetal, { parent: roofGroup });
      addBox(2.2, 1.25, 1.55, -4.1, H + 0.96, 1.8, matMetal, { parent: roofGroup });
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.3, 12), matMetal);
      stack.position.set(4.4, H + 1.0, 2.2); roofGroup.add(stack);
      group.add(roofGroup);

      // INTERIOR PROPS (21744.jpg!)
      // Hydraulic Red Car Lift (center-left)
      const liftX = -2.2, liftZ = -1.2;
      addBox(0.28, 2.4, 0.28, liftX - 1.35, 1.2, liftZ - 1.4, matMetal, { collide: true });
      addBox(0.28, 2.4, 0.28, liftX + 1.35, 1.2, liftZ - 1.4, matMetal, { collide: true });
      addBox(0.28, 2.4, 0.28, liftX - 1.35, 1.2, liftZ + 1.4, matMetal, { collide: true });
      addBox(0.28, 2.4, 0.28, liftX + 1.35, 1.2, liftZ + 1.4, matMetal, { collide: true });
      addBox(0.75, 0.18, 3.6, liftX - 0.95, 0.58, liftZ, matRed, { collide: true });
      addBox(0.75, 0.18, 3.6, liftX + 0.95, 0.58, liftZ, matRed, { collide: true });
      addBox(2.6, 0.12, 0.45, liftX, 0.58, liftZ, matMetal);

      // Left Wall: Storage shelves, wooden pallets with boxes, oil drums
      function addRack(x, z) {
        addBox(0.72, 2.2, 1.75, x, 1.1, z, matMetal, { collide: true });
        [0.45, 1.08, 1.68].forEach((ry, i) => {
          addBox(0.76, 0.06, 1.8, x, ry, z, matDark);
          addBox(0.45, 0.3, 0.48, x, ry + 0.18, z - 0.42, i % 2 ? matCyan : matYellow);
          addBox(0.45, 0.3, 0.48, x, ry + 0.18, z + 0.42, matBox);
        });
      }
      addRack(-5.85, -3.5);
      addRack(-5.85, 2.3);
      // Pallet + stacked cardboard boxes
      addBox(1.5, 0.18, 1.8, -5.55, 0.09, -0.8, matWood);
      addBox(0.68, 0.62, 0.68, -5.65, 0.49, -1.1, matBox, { collide: true });
      addBox(0.62, 0.58, 0.62, -5.45, 0.47, -0.35, matBox, { collide: true });
      addBox(0.58, 0.54, 0.58, -5.65, 1.06, -1.05, matBox);

      // Tire stack helper
      function addTireStack(x, z, count = 3) {
        for (let i = 0; i < count; i++) {
          const t = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.14, 8, 16), matDark);
          t.rotation.x = Math.PI / 2; t.position.set(x, 0.14 + i * 0.28, z); t.castShadow = true; group.add(t);
        }
        colliders.push({ minX: x - 0.44, maxX: x + 0.44, minY: 0, maxY: count * 0.28, minZ: z - 0.44, maxZ: z + 0.44 });
      }
      addTireStack(-4.5, -4.4, 3);
      addTireStack(2.7, -4.2, 3);
      addTireStack(5.0, 2.8, 2);

      // Red Rolling Tool Chests & Tall Tool Cabinet (21744.jpg)
      addBox(1.3, 1.9, 0.72, 3.85, 0.95, -4.55, matRed, { collide: true });
      addBox(1.05, 1.1, 0.65, 0.95, 0.55, -0.5, matRed, { collide: true });
      addBox(1.05, 0.78, 0.62, 2.35, 0.39, -0.5, matRed, { collide: true });

      // Right Wall Workbenches + Computer Desk + Tool Pegboard
      addBox(1.0, 0.85, 2.1, 5.75, 0.425, -2.6, matWood, { collide: true });
      addBox(0.5, 0.42, 0.42, 5.85, 1.06, -2.6, matBox); // CRT monitor
      addBox(0.08, 1.05, 1.5, 6.2, 1.65, -0.4, matWood); // pegboard
      addBox(1.0, 0.85, 2.3, 5.75, 0.425, -0.2, matWood, { collide: true });
      addBox(0.45, 0.3, 0.42, 5.65, 1.0, 0.2, matCyan); // tool bin

      // Oil drums (front-left & front-right)
      function addDrum(x, z) {
        const d = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.92, 12), matDark);
        d.position.set(x, 0.46, z); d.castShadow = true; group.add(d);
        colliders.push({ minX: x - 0.3, maxX: x + 0.3, minY: 0, maxY: 0.92, minZ: z - 0.3, maxZ: z + 0.3 });
      }
      addDrum(1.75, 4.1); addDrum(2.42, 4.25); addDrum(4.5, 4.6);

      // Lights
      const l1 = new THREE.PointLight(0xdbeafe, 1.35, 14, 1.5); l1.position.set(-2.0, 3.8, -0.5); group.add(l1); lights.push(l1);
      const l2 = new THREE.PointLight(0xbae6fd, 1.1, 12, 1.5); l2.position.set(3.8, 3.8, -1.0); group.add(l2); lights.push(l2);

      return {
        group, roofGroup, colliders, floorZones, doors, lights,
        spawnPoints: { exteriorFront: new THREE.Vector3(-1.8, 0, 10.2), interiorCenter: new THREE.Vector3(0.0, 0, 2.6) },
        update(dt) {
          doors.forEach(d => {
            const tgt = d.state.open ? 1 : 0;
            if (Math.abs(d.state.progress - tgt) > 0.002) { d.state.progress += (tgt - d.state.progress) * Math.min(1, dt * 5.2); d.apply(d.state.progress); }
          });
        }
      };
    }
    return createGarage;
  })();

  const ESPRESSO_DRINKS = [
    { id: 'matcha', name: 'Matcha Latte', color: 0x22c55e, sleeve: 0x65a30d, lid: 0x166534, price: 18, heal: 30 },
    { id: 'espresso', name: 'Golden Espresso', color: 0xf59e0b, sleeve: 0xb28759, lid: 0x92400e, price: 12, heal: 20 },
    { id: 'cappuccino', name: 'Strong Cappuccino', color: 0xef4444, sleeve: 0x991b1b, lid: 0x450a0a, price: 15, heal: 25 }
  ];
  let cafeEspressoRef = null;
  let espressoButtonsWorld = [];
  let cafeCashRegisterRef = null;
  const CAFE_REGISTER_LOCAL = { x: -2.85, y: 1.07, z: -1.25 };
  let cafeDonutRef = null;
  let cafeDonutsWorld = [];
  let cafeDonutHitTargets = [];
  let cafeDonutFocusLight = null;
  const espressoState = { phase: 'idle', drinkIdx: -1, timer: 0 };
  const cafeCustomers = [];
  const thrownCups = [];
  const CAFE_ESPRESSO_LOCAL = { x: -2.15, y: 0.95, z: -3.95 };
  let cafeFrontDoorRef = null;
  let cafeBackDoorRef = null;
  let cafeWorker = null;
  let _lastCafeWorkerTickT = -1;
  function isPlayerBehindCafeCounter() {
    if (typeof state === 'undefined' || state.dead || state.inVehicle) return false;
    const { lx, lz } = worldToCafeLocal(state.x, state.z);
    return lx >= -3.8 && lx <= 0.6 && lz >= -4.7 && lz <= -1.45;
  }
  function isCafeWorkerBehindCounter() {
    if (!cafeWorker || cafeWorker.dead || !cafeWorker.mesh || !cafeWorker.mesh.visible) return false;
    const { lx, lz } = worldToCafeLocal(cafeWorker.x, cafeWorker.z);
    return lx >= -3.8 && lx <= 0.6 && lz >= -4.7 && lz <= -1.45;
  }
  function isCafeStaffed() {
    return isPlayerBehindCafeCounter() || isCafeWorkerBehindCounter();
  }
  function getCafeWorldPos(lx, ly, lz) {
    // CAFE mounted at (CAFE_POS.x, 0.22, CAFE_POS.z) with rotY = Math.PI / 2 -> worldX = lz + wx, worldZ = -lx + wz
    return new THREE.Vector3(lz + CAFE_POS.x, ly + 0.22, -lx + CAFE_POS.z);
  }
  function worldToCafeLocal(wx, wz) {
    return { lx: -(wz - CAFE_POS.z), lz: wx - CAFE_POS.x };
  }
  function isPointInsideCafe(wx, wz) {
    if (typeof CAFE_POS === 'undefined') return false;
    const { lx, lz } = worldToCafeLocal(wx, wz);
    return lx >= -5.2 && lx <= 5.2 && lz >= -5.2 && lz <= 5.2;
  }
  function isPlayerInsideCafe() {
    return typeof state !== 'undefined' && isPointInsideCafe(state.x, state.z);
  }
  function isCafeShiftActive() {
    return !!(state && state.cafeJob && (state.cafeJob.stage === 'training' || state.cafeJob.stage === 'employed'));
  }
  function canPlayerSellAtCafe() {
    if (!state || !state.cafeJob) return false;
    if (state.cafeJob.stage === 'training') return true;
    return state.cafeJob.stage === 'employed' && Boolean(state.cafeJob.workerSentOff);
  }
  function canAccessCafeEspresso() {
    return isCafeShiftActive();
  }
  function canAccessCafeRegister() {
    if (isCafeShiftActive()) return true;
    const now = (typeof totT === 'number') ? totT : 0;
    return !!(state && state.cafeJob && state.cafeJob.robRegisterOpenUntil && now < state.cafeJob.robRegisterOpenUntil);
  }
  let activeWorkerHandover = null;
  function startWorkerHandoverAnim(cust) {
    if (!cust || !cafeWorker || !cafeWorker.mesh || activeWorkerHandover) return false;
    if (!cafeEspressoRef || !cafeEspressoRef.makeCup) return false;
    const dr = ESPRESSO_DRINKS[Math.floor(Math.random() * ESPRESSO_DRINKS.length)] || ESPRESSO_DRINKS[0];
    const cup = cafeEspressoRef.makeCup(dr.lid, dr.sleeve);
    cup.group.scale.set(1.25, 1.25, 1.25);
    const startPos = new THREE.Vector3(cafeWorker.x, 1.15, cafeWorker.z);
    const endPos = new THREE.Vector3(cust.x, 1.12, cust.z);
    cup.group.position.copy(startPos);
    scene.add(cup.group);
    activeWorkerHandover = { cust, mesh: cup.group, startPos, endPos, t: 0, dur: 0.95 };
    return true;
  }
  function onPlayerFiredInsideCafe() {
    if (!isPlayerInsideCafe()) return;
    const now = (typeof totT === 'number') ? totT : 0;
    // 0. Firing inside opens ONLY the cash register for robbery for 40 seconds (espresso stays locked unless employed)
    if (state.cafeJob) {
      state.cafeJob.robRegisterOpenUntil = now + 40.0;
      state.cafeJob.theftWantedTriggered = false;
      if (!isCafeShiftActive()) {
        showToast('Register opened for robbery for 40 seconds! (Coffee machine locked)');
      }
    }
    // 1. If training is active -> immediately fire player & stop training with cooldown!
    if (state.cafeJob && state.cafeJob.stage === 'training') {
      state.cafeJob.stage = 'idle';
      state.cafeJob.trainingDone = false;
      state.cafeJob.workerSentOff = false;
      state.cafeJob.firedCooldownUntil = now + 45;
      if (cafeWorker && !cafeWorker.dead) {
        cafeWorker.mode = 'BEHIND_COUNTER';
        cafeWorker.trainingTimer = 0;
        cafeWorker.canServe = true;
        if (cafeWorker.mesh) cafeWorker.mesh.visible = true;
      }
      showToast('Cafe Worker: Get out of here! You are not hired! Come back later.');
    }
    // 2. ALL NPCs inside the cafe (except cafeWorker) immediately evacuate out the front door FIRST!
    if (typeof npcs !== 'undefined') {
      for (let i = 0; i < npcs.length; i++) {
        const n = npcs[i];
        if (!n || n.dead) continue;
        if (!isPointInsideCafe(n.x, n.z)) continue;
        n._evacuateCafe = true;
        n._evacPhase = 'to_door';
        n._cafeOrder = null;
        n._orderAccepted = false;
        n._cafeStep = 0;
        n._cafePath = null;
        n._navLock = null;
        n._threatX = state.x;
        n._threatZ = state.z;
        n._underFire = 5.0;
        n.state = 'FLEE';
        if (window.UtilityAI && UtilityAI.recordThreat) {
          UtilityAI.recordThreat(n, 'player', state.x, state.z, {
            isGunfire: true, isArmed: true, severity: 0.95
          });
        }
      }
    }
  }
  // Cafe sits strictly inside SW central city block: x in (-85.4, -10.6), z in (10.6, 85.4)
  function isInCafeBlock(wx, wz) {
    return wx > -85.4 && wx < -10.6 && wz > 10.6 && wz < 85.4;
  }
  // Danger / risk score for crossing roads just to get Joy from coffee
  function getCafeJoyRisk(n) {
    if (!n) return 99;
    let risk = 0;
    const sameBlock = isInCafeBlock(n.x, n.z);
    if (!sameBlock) {
      // Count main roads separating NPC from the Cafe block
      if (n.x >= -10.6) risk += 0.55; // must cross X=0 main road
      if (n.z <= 10.6) risk += 0.55;  // must cross Z=0 main road
      if (n.x <= -85.4) risk += 0.85; // must cross X=-96 outer road
      if (n.z >= 85.4) risk += 0.85;  // must cross Z=96 outer road
    }
    // Add live traffic danger if moving vehicles are nearby
    if (typeof vehicles !== 'undefined') {
      for (let i = 0; i < vehicles.length; i++) {
        const v = vehicles[i];
        if (!v || v.dead) continue;
        const spd = Math.hypot(v.vx || 0, v.vz || 0);
        if (spd > 2.2 && Math.hypot(v.x - n.x, v.z - n.z) < 22) {
          risk += 0.35;
          break;
        }
      }
    }
    return risk;
  }
  // Crosswalk-first + perimeter pathfinding around Cafe walls (W=10, D=10, HW=5, HD=5) to front glass door (lx=1.5, lz=5.0)
  function buildCafeEntryPath(wx, wz, slotX) {
    const worldPts = [];
    let curX = wx, curZ = wz;
    // If NOT in the same block as the Cafe, ALWAYS route via official zebra crosswalks around (0,0) intersection!
    if (!isInCafeBlock(wx, wz)) {
      if (wx >= -10.6 && wz <= 10.6) {
        // NE block -> cross Z=0 on east side crosswalk, then X=0 on south side crosswalk
        worldPts.push(new THREE.Vector3(13.5, 0.22, -12.2));
        worldPts.push(new THREE.Vector3(13.5, 0.22, 12.2));
        worldPts.push(new THREE.Vector3(12.2, 0.22, 13.5));
        worldPts.push(new THREE.Vector3(-12.2, 0.22, 13.5));
        curX = -12.2; curZ = 13.5;
      } else if (wx >= -10.6) {
        // SE block -> cross X=0 via South zebra crosswalk (z=+13.5)
        worldPts.push(new THREE.Vector3(12.2, 0.22, 13.5));
        worldPts.push(new THREE.Vector3(-12.2, 0.22, 13.5));
        curX = -12.2; curZ = 13.5;
      } else if (wz <= 10.6) {
        // NW block -> cross Z=0 via West zebra crosswalk (x=-13.5)
        worldPts.push(new THREE.Vector3(-13.5, 0.22, -12.2));
        worldPts.push(new THREE.Vector3(-13.5, 0.22, 12.2));
        curX = -13.5; curZ = 12.2;
      }
    }
    const { lx, lz } = worldToCafeLocal(curX, curZ);
    const CX = 6.35, CZ = 6.35; // comfortable outer corner clearance around walls
    const pts = [];
    // If behind back wall (lz < -4.8): go around the shorter side to the front corner first
    if (lz < -4.8) {
      const side = (lx >= 1.5) ? CX : -CX;
      pts.push([side, -CZ]);
      pts.push([side, CZ]);
    } else if (lz < 5.3) {
      // On left or right side wall: walk out along side to front corner so we never hit the wall
      const side = (lx >= 0) ? CX : -CX;
      if (Math.abs(lx) < 5.6) {
        pts.push([side, lz]);
      }
      pts.push([side, CZ]);
    }
    // Always approach front glass door squarely from the sidewalk outside, then go through door and around tables
    pts.push([1.5, 6.45]);  // sidewalk in front of door
    pts.push([1.5, 5.0]);   // door threshold
    pts.push([1.5, 3.25]);  // clear inside door
    pts.push([0.35, 2.35]); // clear indoor seating tables
    pts.push([slotX, -0.22]); // stand politely at front counter
    return worldPts.concat(pts.map(([px, pz]) => getCafeWorldPos(px, 0, pz)));
  }
  function buildCafeExitPath() {
    return [
      [0.35, 2.35], // clear indoor seating tables
      [1.5, 3.25],  // inside door
      [1.5, 5.0],   // door threshold
      [1.5, 6.6]    // outside sidewalk
    ].map(([px, pz]) => getCafeWorldPos(px, 0, pz));
  }
  const createCafeCashRegister = (() => {
// =========================================================================
    // 1. PROCEDURAL BANKNOTE TEXTURE (Crisp stylized bills: $20, $50, $100, $200)
    // =========================================================================
    function createBillTexture(color, valueLabel) {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 1024;
      const g = c.getContext('2d');
      g.scale(2, 2);

      const numOnly = String(valueLabel).replace(/[^0-9]/g, '');

      // Clean colored banknote base
      g.fillStyle = color;
      g.fillRect(0, 0, 256, 512);

      // Subtle inner frame
      g.fillStyle = 'rgba(255, 255, 255, 0.14)';
      g.fillRect(10, 10, 236, 492);
      g.fillStyle = color;
      g.fillRect(20, 20, 216, 472);

      g.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      g.lineWidth = 6;
      g.strokeRect(20, 20, 216, 472);

      // High-contrast dark oval badge on the FRONT visible half (unblocked by metal clip)
      g.fillStyle = 'rgba(0, 0, 0, 0.88)';
      g.beginPath();
      g.ellipse(128, 372, 108, 86, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#ffffff';
      g.lineWidth = 6;
      g.stroke();

      // HUGE ultra-crisp denomination number on front half ($200, $100, $50, $20)
      const labelTxt = '$' + numOnly;
      const fSize = numOnly.length >= 3 ? 96 : 118;
      g.font = `900 ${fSize}px Arial, Helvetica, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 14;
      g.strokeStyle = '#000000';
      g.strokeText(labelTxt, 128, 376);
      g.fillStyle = '#ffffff';
      g.fillText(labelTxt, 128, 376);

      // Also repeat clearly with dark backing near back half
      g.fillStyle = 'rgba(0, 0, 0, 0.84)';
      g.beginPath();
      g.ellipse(128, 120, 88, 60, 0, 0, Math.PI * 2);
      g.fill();
      g.font = `900 ${numOnly.length >= 3 ? 66 : 80}px Arial, Helvetica, sans-serif`;
      g.lineWidth = 10;
      g.strokeText(labelTxt, 128, 122);
      g.fillStyle = '#ffffff';
      g.fillText(labelTxt, 128, 122);

      const tex = new THREE.CanvasTexture(c);
      tex.anisotropy = 16;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = true;
      tex.needsUpdate = true;
      return tex;
    }

    // =========================================================================
    // 2. PROCEDURAL COIN TEXTURE (Metallic coins: $1, $2, $5, $10)
    // =========================================================================
    function createCoinTexture(ringColor, coreColor, valueLabel) {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 512;
      const g = c.getContext('2d');
      g.scale(2, 2);

      g.fillStyle = ringColor;
      g.beginPath();
      g.arc(128, 128, 124, 0, Math.PI * 2);
      g.fill();

      g.fillStyle = coreColor;
      g.beginPath();
      g.arc(128, 128, 92, 0, Math.PI * 2);
      g.fill();

      g.strokeStyle = 'rgba(255,255,255,0.65)';
      g.lineWidth = 6;
      g.beginPath();
      g.arc(128, 128, 108, 0, Math.PI * 2);
      g.stroke();

      const numOnly = String(valueLabel).replace(/[^0-9]/g, '');
      const fSize = numOnly.length >= 2 ? 124 : 148;
      g.font = `900 ${fSize}px Heebo, Arial, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 14;
      g.strokeStyle = '#ffffff';
      g.strokeText(numOnly, 128, 134);
      g.fillStyle = '#05070a';
      g.fillText(numOnly, 128, 134);

      const tex = new THREE.CanvasTexture(c);
      tex.anisotropy = 16;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = true;
      tex.needsUpdate = true;
      return tex;
    }

    // =========================================================================
    // 3. PROCEDURAL RECEIPT TEXTURE
    // =========================================================================
    function createReceiptTexture() {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 256;
      const g = c.getContext('2d');
      g.fillStyle = '#faf7f0';
      g.fillRect(0, 0, 128, 256);

      g.fillStyle = '#27272a';
      g.font = 'bold 14px monospace';
      g.textAlign = 'center';
      g.fillText('RECEIPT', 64, 24);
      g.fillStyle = '#71717a';
      g.fillRect(14, 34, 100, 2);

      for (let y = 52; y < 200; y += 18) {
        g.fillStyle = '#3f3f46';
        g.fillRect(16, y, 52, 4);
        g.fillRect(82, y, 30, 4);
      }
      g.fillStyle = '#18181b';
      g.fillRect(14, 212, 100, 3);
      g.font = 'bold 13px monospace';
      g.fillText('THANK YOU', 64, 234);

      return new THREE.CanvasTexture(c);
    }

    // =========================================================================
    // 4. PROCEDURAL KEYPAD TEXTURE
    // =========================================================================
    function createKeypadTexture() {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const g = c.getContext('2d');

      g.fillStyle = '#1e242d';
      g.fillRect(0, 0, 256, 256);

      const labels = [
        ['7', '8', '9', 'C'],
        ['4', '5', '6', '-'],
        ['1', '2', '3', '+'],
        ['0', '.', '00', 'OK']
      ];

      const pad = 12;
      const gap = 10;
      const cellW = (256 - pad * 2 - gap * 3) / 4;
      const cellH = (256 - pad * 2 - gap * 3) / 4;

      for (let r = 0; r < 4; r++) {
        for (let col = 0; col < 4; col++) {
          const label = labels[r][col];
          const x = pad + col * (cellW + gap);
          const y = pad + r * (cellH + gap);

          if (label === 'C') g.fillStyle = '#dc2626';
          else if (label === 'OK') g.fillStyle = '#16a34a';
          else if (label === '+' || label === '-') g.fillStyle = '#d97706';
          else g.fillStyle = '#374151';

          g.beginPath();
          g.roundRect(x, y, cellW, cellH, 8);
          g.fill();

          g.strokeStyle = 'rgba(255,255,255,0.18)';
          g.lineWidth = 2;
          g.stroke();

          g.fillStyle = '#f8fafc';
          g.font = label.length > 1 ? 'bold 18px Inter, sans-serif' : 'bold 22px Inter, sans-serif';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(label, x + cellW / 2, y + cellH / 2 + 1);
        }
      }

      const tex = new THREE.CanvasTexture(c);
      tex.anisotropy = 4;
      return tex;
    }

    // =========================================================================
    // 5. 3D TOUCHSCREEN CANVAS UI CONTROLLER (1024x768 Interactive POS Screen)
    // =========================================================================
    function createGreenTotalDisplay(THREE) {
      const W = 512;
      const H = 192;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');

      const texture = new THREE.CanvasTexture(canvas);
      texture.anisotropy = 16;
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.generateMipmaps = false;

      let flashColor = null;

      function render(total) {
        // Deep retro dark-green LCD screen
        ctx.fillStyle = '#061a11';
        ctx.fillRect(0, 0, W, H);

        // Glowing green inner frame
        ctx.strokeStyle = flashColor ? flashColor : '#22c55e';
        ctx.lineWidth = flashColor ? 14 : 8;
        ctx.strokeRect(10, 10, W - 20, H - 20);

        // Subtle scanline grid effect
        ctx.fillStyle = 'rgba(34, 197, 94, 0.06)';
        for (let y = 18; y < H - 18; y += 12) {
          ctx.fillRect(16, y, W - 32, 3);
        }

        // Bright crisp LED green total amount
        ctx.save();
        ctx.shadowColor = flashColor ? flashColor : '#4ade80';
        ctx.shadowBlur = 22;
        ctx.fillStyle = flashColor === '#ef4444' ? '#fca5a5' : '#4ade80';
        ctx.direction = 'ltr';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '900 112px Orbitron, Heebo, monospace';
        ctx.fillText(`$${Math.round(total)}`, W / 2, H / 2 + 6);
        ctx.restore();

        texture.needsUpdate = true;
      }

      return {
        texture,
        render,
        setFlash(c) { flashColor = c; }
      };
    }

    // =========================================================================
    // 6. CASH REGISTER FACTORY (With Mounted Interactive 3D Touchscreen)
    // =========================================================================
    function createCashRegister(THREE) {
      const group = new THREE.Group();
      group.name = 'CashRegisterAsset';

      const matBody = new THREE.MeshStandardMaterial({ color: 0x262d38, roughness: 0.42, metalness: 0.25 });
      const matBodyDark = new THREE.MeshStandardMaterial({ color: 0x161b22, roughness: 0.55, metalness: 0.3 });
      const matTrim = new THREE.MeshStandardMaterial({ color: 0xc2c8d0, roughness: 0.26, metalness: 0.82 });
      const matChrome = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.18, metalness: 0.9 });
      const matTray = new THREE.MeshStandardMaterial({ color: 0x1b2028, roughness: 0.68, metalness: 0.1 });
      const matReceipt = new THREE.MeshStandardMaterial({
        map: createReceiptTexture(), roughness: 0.85, side: THREE.DoubleSide
      });
      const matKeypad = new THREE.MeshStandardMaterial({
        map: createKeypadTexture(), roughness: 0.48, metalness: 0.12
      });

      function addBox(parent, w, h, d, x, y, z, mat, rx = 0, ry = 0, rz = 0) {
        const m = new THREE.Mesh(_getCachedBoxGeo(w, h, d), mat);
        m.position.set(x, y, z);
        if (rx || ry || rz) m.rotation.set(rx, ry, rz);
        m.castShadow = true;
        m.receiveShadow = true;
        parent.add(m);
        return m;
      }

      // ---- Rubber Feet ----
      [[-0.24, -0.22], [0.24, -0.22], [-0.24, 0.22], [0.24, 0.22]].forEach(([fx, fz]) => {
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.022, 16), matBodyDark);
        foot.position.set(fx, 0.011, fz);
        foot.castShadow = true;
        foot.receiveShadow = true;
        group.add(foot);
      });

      // ---- Heavy Base Housing ----
      addBox(group, 0.56, 0.02, 0.52, 0, 0.032, 0, matBodyDark);
      addBox(group, 0.024, 0.13, 0.52, -0.268, 0.105, 0, matBody);
      addBox(group, 0.024, 0.13, 0.52, 0.268, 0.105, 0, matBody);
      addBox(group, 0.56, 0.13, 0.024, 0, 0.105, -0.248, matBody);
      addBox(group, 0.56, 0.024, 0.52, 0, 0.172, 0, matBody);
      addBox(group, 0.564, 0.012, 0.012, 0, 0.172, 0.262, matTrim);

      // ---- Sliding Cash Drawer ----
      const drawerGroup = new THREE.Group();
      drawerGroup.name = 'CashDrawer';
      group.add(drawerGroup);

      addBox(drawerGroup, 0.495, 0.014, 0.46, 0, 0.052, 0.01, matTray);
      addBox(drawerGroup, 0.014, 0.095, 0.46, -0.24, 0.098, 0.01, matTray);
      addBox(drawerGroup, 0.014, 0.095, 0.46, 0.24, 0.098, 0.01, matTray);
      addBox(drawerGroup, 0.495, 0.095, 0.014, 0, 0.098, -0.215, matTray);

      addBox(drawerGroup, 0.51, 0.118, 0.024, 0, 0.104, 0.248, matBody);
      addBox(drawerGroup, 0.24, 0.022, 0.018, 0, 0.104, 0.266, matChrome);
      const lockOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 18), matChrome);
      lockOuter.rotation.x = Math.PI / 2;
      lockOuter.position.set(0.18, 0.104, 0.262);
      drawerGroup.add(lockOuter);
      addBox(drawerGroup, 0.004, 0.012, 0.004, 0.18, 0.104, 0.268, matBodyDark);

      addBox(drawerGroup, 0.47, 0.068, 0.012, 0, 0.09, 0.055, matTray);
      [-0.115, 0, 0.115].forEach((dx) => {
        addBox(drawerGroup, 0.01, 0.068, 0.26, dx, 0.09, -0.078, matTray);
        addBox(drawerGroup, 0.01, 0.062, 0.175, dx, 0.088, 0.145, matTray);
      });

      // ---- Denominations Configuration & Visual Slots ----
      const MAX_BILLS = 6;
      const MAX_COINS = 8;
      const BILL_THICKNESS = 0.0056;
      const COIN_THICKNESS = 0.0056;

      const slotSpecs = [
        { denom: 20,  type: 'bill', max: MAX_BILLS, count: 2, x: -0.172, z: -0.075, color: '#dc2626', label: '$20' },
        { denom: 50,  type: 'bill', max: MAX_BILLS, count: 2, x: -0.058, z: -0.075, color: '#16a34a', label: '$50' },
        { denom: 100, type: 'bill', max: MAX_BILLS, count: 1, x:  0.058, z: -0.075, color: '#d97706', label: '$100' },
        { denom: 200, type: 'bill', max: MAX_BILLS, count: 1, x:  0.172, z: -0.075, color: '#2563eb', label: '$200' },
        { denom: 10,  type: 'coin', max: MAX_COINS, count: 3, x: -0.172, z: 0.145, ring: '#d4af37', core: '#cbd5e1', r: 0.030, label: '10' },
        { denom: 5,   type: 'coin', max: MAX_COINS, count: 3, x: -0.058, z: 0.145, ring: '#cbd5e1', core: '#e2e8f0', r: 0.028, label: '5' },
        { denom: 2,   type: 'coin', max: MAX_COINS, count: 2, x:  0.058, z: 0.145, ring: '#cbd5e1', core: '#d1d5db', r: 0.025, label: '2' },
        { denom: 1,   type: 'coin', max: MAX_COINS, count: 3, x:  0.172, z: 0.145, ring: '#94a3b8', core: '#cbd5e1', r: 0.023, label: '1' }
      ];

      const slots = {};
      const flyingItems = [];
      const slotHitTargets = [];

      slotSpecs.forEach((spec) => {
        const slot = { ...spec, stackGroup: new THREE.Group(), clipPivot: null, warnMesh: null, material: null };
        drawerGroup.add(slot.stackGroup);

        const warnW = spec.type === 'bill' ? 0.098 : 0.092;
        const warnD = spec.type === 'bill' ? 0.218 : 0.145;
        const warnMat = new THREE.MeshBasicMaterial({
          color: 0xef4444, transparent: true, opacity: 0.0, side: THREE.DoubleSide
        });
        const warnMesh = new THREE.Mesh(new THREE.PlaneGeometry(warnW, warnD), warnMat);
        warnMesh.rotation.x = -Math.PI / 2;
        warnMesh.position.set(spec.x, 0.0605, spec.z);
        drawerGroup.add(warnMesh);
        slot.warnMesh = warnMesh;

        // Generous invisible 3D tap hitbox over this bill/coin compartment so players can click money directly in the drawer
        const hitH = spec.type === 'bill' ? 0.11 : 0.10;
        const slotHitMesh = new THREE.Mesh(
          new THREE.BoxGeometry(warnW + 0.012, hitH, warnD + 0.012),
          new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
        );
        slotHitMesh.position.set(spec.x, 0.060 + hitH / 2, spec.z);
        slotHitMesh.userData.regSlotDenom = spec.denom;
        slotHitMesh.name = `DrawerSlot_${spec.denom}`;
        drawerGroup.add(slotHitMesh);
        slotHitTargets.push(slotHitMesh);

        if (spec.type === 'bill') {
          const billTex = createBillTexture(spec.color, spec.label);
          slot.material = new THREE.MeshStandardMaterial({
            map: billTex, roughness: 0.8, metalness: 0.02
          });

          const clipPivot = new THREE.Group();
          clipPivot.position.set(spec.x, 0.072, -0.175);
          const clipBar = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.005, 0.155), matChrome);
          clipBar.position.set(0, 0, 0.078);
          clipPivot.add(clipBar);
          const clipTip = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.024, 10), matChrome);
          clipTip.rotation.z = Math.PI / 2;
          clipTip.position.set(0, 0.002, 0.156);
          clipPivot.add(clipTip);
          drawerGroup.add(clipPivot);
          slot.clipPivot = clipPivot;
        } else {
          const coinTex = createCoinTexture(spec.ring, spec.core, spec.label);
          const edgeMat = new THREE.MeshStandardMaterial({
            color: spec.denom === 10 ? 0xd4af37 : 0xcbd5e1, roughness: 0.25, metalness: 0.88
          });
          const faceMat = new THREE.MeshStandardMaterial({
            map: coinTex, roughness: 0.26, metalness: 0.82
          });
          slot.material = [edgeMat, faceMat, faceMat];
        }

        slots[spec.denom] = slot;
        rebuildSlotMeshes(slot);
      });

      function rebuildSlotMeshes(slot) {
        while (slot.stackGroup.children.length > 0) {
          slot.stackGroup.remove(slot.stackGroup.children[0]);
        }

        if (slot.type === 'bill') {
          const billGeo = new THREE.BoxGeometry(0.092, BILL_THICKNESS * 0.9, 0.205);
          for (let i = 0; i < slot.count; i++) {
            const bill = new THREE.Mesh(billGeo, slot.material);
            bill.position.set(
              slot.x + Math.sin(i * 1.9 + slot.denom) * 0.0018,
              0.062 + i * BILL_THICKNESS,
              slot.z + Math.cos(i * 2.3) * 0.002
            );
            bill.rotation.y = Math.sin(i * 3.1 + slot.denom) * 0.02;
            bill.castShadow = true;
            bill.receiveShadow = true;
            slot.stackGroup.add(bill);
          }

          if (slot.clipPivot) {
            const stackTop = 0.062 + slot.count * BILL_THICKNESS;
            slot.clipPivot.position.y = Math.max(0.068, stackTop + 0.008);
            slot.clipPivot.rotation.x = slot.count === 0 ? 0.04 : -0.06 - (slot.count / slot.max) * 0.14;
          }
        } else {
          const coinGeo = new THREE.CylinderGeometry(slot.r, slot.r, COIN_THICKNESS * 0.92, 18);
          for (let i = 0; i < slot.count; i++) {
            const coin = new THREE.Mesh(coinGeo, slot.material);
            coin.position.set(
              slot.x + Math.sin(i * 2.4 + slot.denom) * 0.0028,
              0.062 + i * COIN_THICKNESS,
              slot.z + Math.cos(i * 1.8) * 0.0028
            );
            coin.castShadow = true;
            coin.receiveShadow = true;
            slot.stackGroup.add(coin);
          }
        }

        if (slot.warnMesh) {
          if (slot.count === 0) {
            slot.warnMesh.material.color.setHex(0xef4444);
            slot.warnMesh.material.opacity = 0.34;
          } else if (slot.count >= slot.max) {
            slot.warnMesh.material.color.setHex(0xf97316);
            slot.warnMesh.material.opacity = 0.28;
          } else {
            slot.warnMesh.material.opacity = 0.0;
          }
        }
      }

      // ---- Upper Angled Register Body ----
      const upper = new THREE.Group();
      upper.position.set(0, 0.184, -0.06);
      group.add(upper);

      addBox(upper, 0.50, 0.09, 0.34, 0, 0.045, 0.02, matBody);
      const keypadPlane = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.018, 0.25), matKeypad);
      keypadPlane.position.set(-0.08, 0.102, 0.03);
      keypadPlane.rotation.x = 0.22;
      keypadPlane.castShadow = true;
      keypadPlane.receiveShadow = true;
      upper.add(keypadPlane);

      // Clickable green "OK" key on keypad (toggles Deposit Mode: take money from regPocket into drawer)
      const greenOkGroup = new THREE.Group();
      greenOkGroup.position.set(0.099, 0.009, 0.089);
      keypadPlane.add(greenOkGroup);

      const matOkGlow = new THREE.MeshBasicMaterial({
        color: 0xef4444, transparent: true, opacity: 0.92, side: THREE.DoubleSide
      });
      // Outer glowing RED frame around the deposit/withdraw toggle key (always lit red around the button)
      const okFrameN = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.008, 0.007), matOkGlow);
      okFrameN.position.set(0, 0.004, -0.029);
      const okFrameS = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.008, 0.007), matOkGlow);
      okFrameS.position.set(0, 0.004, 0.029);
      const okFrameW = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.008, 0.064), matOkGlow);
      okFrameW.position.set(-0.029, 0.004, 0);
      const okFrameE = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.008, 0.064), matOkGlow);
      okFrameE.position.set(0.029, 0.004, 0);
      greenOkGroup.add(okFrameN, okFrameS, okFrameW, okFrameE);

      const greenOkBtnHit = new THREE.Mesh(
        new THREE.BoxGeometry(0.078, 0.052, 0.072),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
      );
      greenOkBtnHit.position.set(0, 0.022, 0);
      greenOkBtnHit.name = 'GreenOkDepositToggle';
      greenOkGroup.add(greenOkBtnHit);

      // Receipt printer module + paper
      addBox(upper, 0.16, 0.13, 0.28, 0.155, 0.095, -0.01, matBodyDark);
      addBox(upper, 0.11, 0.012, 0.018, 0.155, 0.161, 0.04, matTrim);
      const receiptGeo = new THREE.PlaneGeometry(0.096, 0.14, 1, 10);
      const posAttr = receiptGeo.attributes.position;
      for (let i = 0; i < posAttr.count; i++) {
        const py = posAttr.getY(i);
        const t = (py + 0.07) / 0.14;
        posAttr.setZ(i, Math.pow(t, 1.8) * 0.048);
      }
      receiptGeo.computeVertexNormals();
      const receipt = new THREE.Mesh(receiptGeo, matReceipt);
      receipt.position.set(0.155, 0.225, 0.045);
      receipt.castShadow = true;
      upper.add(receipt);

      // ---- Compact Classic Glowing Green Total Display ----
      const greenDisplay = createGreenTotalDisplay(THREE);

      const dispPole = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.14, 14), matBodyDark);
      dispPole.position.set(-0.08, 0.19, -0.145);
      dispPole.castShadow = true;
      upper.add(dispPole);

      const dispPivot = new THREE.Group();
      dispPivot.position.set(-0.08, 0.285, -0.135);
      dispPivot.rotation.x = -0.32; // tilted upward so it reads clearly from above
      upper.add(dispPivot);

      const dispW = 0.26;
      const dispH = 0.098;
      addBox(dispPivot, dispW + 0.028, dispH + 0.028, 0.028, 0, 0, -0.015, matBodyDark);
      addBox(dispPivot, dispW + 0.032, dispH + 0.032, 0.008, 0, 0, -0.004, matTrim);

      const dispMat = new THREE.MeshBasicMaterial({ map: greenDisplay.texture });
      const dispScreenMesh = new THREE.Mesh(new THREE.PlaneGeometry(dispW, dispH), dispMat);
      dispScreenMesh.position.set(0, 0, 0.001);
      dispPivot.add(dispScreenMesh);

      // ---- Physical 3D Open/Close Drawer Button (Enter-shaped, dark outline, no text) ----
      const drawerBtnGroup = new THREE.Group();
      drawerBtnGroup.position.set(0.165, 0.184, 0.195);
      group.add(drawerBtnGroup);

      const matBtnOutline = new THREE.MeshStandardMaterial({
        color: 0x0b0e13, roughness: 0.55, metalness: 0.35
      });
      const matBtnFace = new THREE.MeshStandardMaterial({
        color: 0x334155, emissive: 0x0f172a, emissiveIntensity: 0.35, roughness: 0.32, metalness: 0.25
      });
      const matBtnEdge = new THREE.MeshStandardMaterial({
        color: 0x111827, roughness: 0.45, metalness: 0.4
      });

      // Dark outer bezel / frame giving a clear clickable outline
      addBox(drawerBtnGroup, 0.138, 0.014, 0.088, 0, 0.007, 0, matBtnOutline);
      // Darker inner collar
      addBox(drawerBtnGroup, 0.122, 0.012, 0.072, 0, 0.016, 0, matBtnEdge);
      // Raised Enter-shaped push cap (depresses when clicked)
      const drawerBtnCap = addBox(drawerBtnGroup, 0.110, 0.022, 0.060, 0, 0.027, 0, matBtnFace);
      drawerBtnCap.name = 'DrawerToggleButtonCap';
      // Thin dark crisp border lip around the top cap
      addBox(drawerBtnGroup, 0.114, 0.005, 0.005, 0, 0.036, 0.030, matBtnOutline);
      addBox(drawerBtnGroup, 0.114, 0.005, 0.005, 0, 0.036, -0.030, matBtnOutline);
      addBox(drawerBtnGroup, 0.005, 0.005, 0.065, -0.056, 0.036, 0, matBtnOutline);
      addBox(drawerBtnGroup, 0.005, 0.005, 0.065, 0.056, 0.036, 0, matBtnOutline);

      // Generous invisible hitbox for easy mobile tapping
      const drawerBtnHit = new THREE.Mesh(
        new THREE.BoxGeometry(0.165, 0.075, 0.120),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
      );
      drawerBtnHit.position.set(0, 0.030, 0);
      drawerBtnHit.name = 'DrawerToggleButton';
      drawerBtnGroup.add(drawerBtnHit);

      // ---- State & Animations ----
      // Default natural state: CLOSED! Opens only when the player presses the physical button.
      let isOpenTarget = false;
      let openProgress = 0.0;
      let drawerBtnPressTimer = 0;
      let shakeTimer = 0;
      let flashTimer = 0;
      let pressTimer = 0;
      let highlightTimer = 0;
      let onStateChangeCallback = null;
      let onMoneyChangeCallback = null;

      function getTotalBalance() {
        return Object.values(slots).reduce((sum, s) => sum + s.denom * s.count, 0);
      }

      function getState() {
        const counts = {};
        Object.values(slots).forEach((s) => {
          counts[s.denom] = { count: s.count, max: s.max, type: s.type, color: s.color || s.ring };
        });
        return { open: isOpenTarget, total: getTotalBalance(), counts };
      }

      function refreshScreen() {
        greenDisplay.render(getTotalBalance());
      }

      refreshScreen();

      function triggerShake(colorHex) {
        shakeTimer = 0.42;
        flashTimer = 0.48;
        greenDisplay.setFlash(colorHex);
        refreshScreen();
      }

      function spawnFlyingItem(slot, isAdding) {
        const geo = slot.type === 'bill'
          ? new THREE.BoxGeometry(0.092, BILL_THICKNESS * 0.9, 0.205)
          : new THREE.CylinderGeometry(slot.r, slot.r, COIN_THICKNESS * 0.92, 18);

        const mesh = new THREE.Mesh(geo, slot.material);
        mesh.castShadow = true;

        const targetY = 0.062 + Math.max(0, slot.count - 1) * (slot.type === 'bill' ? BILL_THICKNESS : COIN_THICKNESS);
        const insidePos = new THREE.Vector3(slot.x, targetY, slot.z);
        const outsidePos = new THREE.Vector3(slot.x * 0.65, 0.44, 0.34);

        const startPos = isAdding ? outsidePos : insidePos;
        const endPos = isAdding ? insidePos : outsidePos;

        mesh.position.copy(startPos);
        drawerGroup.add(mesh);

        flyingItems.push({
          mesh,
          startPos,
          endPos,
          progress: 0,
          duration: 0.42,
          isAdding
        });
      }

      function addMoney(denom) {
        const slot = slots[denom];
        if (!slot) return { ok: false, reason: 'INVALID' };

        if (slot.count >= slot.max) {
          triggerShake('#f97316');
          const label = slot.type === 'bill' ? `$${denom} bills` : `$${denom} coins`;
          return { ok: false, reason: 'FULL', message: `Register is full of ${label} (${slot.max}/${slot.max}) — no room!` };
        }

        slot.count += 1;
        spawnFlyingItem(slot, true);
        rebuildSlotMeshes(slot);
        flashTimer = 0.26;
        greenDisplay.setFlash('#4ade80');
        refreshScreen();
        if (onMoneyChangeCallback) onMoneyChangeCallback(denom, 'add', getTotalBalance());
        if (onStateChangeCallback) onStateChangeCallback(getState());
        return { ok: true, count: slot.count, total: getTotalBalance() };
      }

      function removeMoney(denom) {
        const slot = slots[denom];
        if (!slot) return { ok: false, reason: 'INVALID' };

        if (slot.count <= 0) {
          triggerShake('#ef4444');
          const label = slot.type === 'bill' ? `$${denom} bills` : `$${denom} coins`;
          return { ok: false, reason: 'EMPTY', message: `Out of ${label} in the register (0/${slot.max})!` };
        }

        spawnFlyingItem(slot, false);
        slot.count -= 1;
        rebuildSlotMeshes(slot);
        flashTimer = 0.26;
        greenDisplay.setFlash('#ef4444');
        refreshScreen();
        if (onMoneyChangeCallback) onMoneyChangeCallback(denom, 'rem', getTotalBalance());
        if (onStateChangeCallback) onStateChangeCallback(getState());
        return { ok: true, count: slot.count, total: getTotalBalance() };
      }

      function setAllCounts(mode) {
        const beforeTotal = getTotalBalance();
        Object.values(slots).forEach((s) => {
          s.count = mode === 'full' ? s.max : 0;
          rebuildSlotMeshes(s);
        });
        const afterTotal = getTotalBalance();
        const delta = afterTotal - beforeTotal;
        flashTimer = 0.35;
        greenDisplay.setFlash(mode === 'full' ? '#f97316' : '#ef4444');
        refreshScreen();
        if (onMoneyChangeCallback && delta !== 0) {
          onMoneyChangeCallback(Math.abs(delta), delta > 0 ? 'add' : 'rem', afterTotal);
        }
        if (onStateChangeCallback) onStateChangeCallback(getState());
      }

      function handleScreenTap() { return false; }

      return {
        group,
        touchScreenMesh: null,
        drawerBtnHit,
        greenOkBtnHit,
        setDepositModeVisual(active) {
          matOkGlow.color.setHex(active ? 0xff2222 : 0xef4444);
          matOkGlow.opacity = active ? 1.0 : 0.85;
        },
        slotHitTargets,
        toggleDrawer() {
          isOpenTarget = !isOpenTarget;
          drawerBtnPressTimer = 0.18;
          if (onStateChangeCallback) onStateChangeCallback(getState());
          return isOpenTarget;
        },
        setDrawerOpen(val) {
          isOpenTarget = Boolean(val);
          drawerBtnPressTimer = 0.16;
          if (onStateChangeCallback) onStateChangeCallback(getState());
        },
        isDrawerOpen() { return isOpenTarget; },
        addMoney,
        addAmount(amount) {
          let rem = Math.max(0, Math.round(amount || 0));
          const denoms = [200, 100, 50, 20, 10, 5, 2, 1];
          let added = 0;
          for (const d of denoms) {
            while (rem >= d) {
              const r = addMoney(d);
              if (r && r.ok) {
                rem -= d;
                added += d;
              } else {
                break;
              }
            }
          }
          return { ok: added > 0, added, remaining: rem };
        },
        removeMoney,
        fillAll() { setAllCounts('full'); },
        emptyAll() { setAllCounts('empty'); },
        onStateChange(cb) { onStateChangeCallback = cb; },
        onMoneyChange(cb) { onMoneyChangeCallback = cb; },
        getState,
        update(dt) {
          // Smooth drawer slide
          const target = isOpenTarget ? 1.0 : 0.0;
          openProgress += (target - openProgress) * Math.min(1, dt * 6.5);
          drawerGroup.position.z = openProgress * 0.295;

          // Physical 3D button press animation + subtle state color cue
          if (drawerBtnPressTimer > 0) {
            drawerBtnPressTimer = Math.max(0, drawerBtnPressTimer - dt);
            const p = Math.sin((drawerBtnPressTimer / 0.18) * Math.PI);
            drawerBtnCap.position.y = 0.027 - p * 0.011;
          } else {
            drawerBtnCap.position.y += (0.027 - drawerBtnCap.position.y) * Math.min(1, dt * 14);
          }
          matBtnFace.color.setHex(isOpenTarget ? 0x1e3a2f : 0x334155);
          matBtnFace.emissive.setHex(isOpenTarget ? 0x064e3b : 0x0f172a);

          // Shake on EMPTY / FULL
          if (shakeTimer > 0) {
            shakeTimer = Math.max(0, shakeTimer - dt);
            drawerGroup.position.x = Math.sin(shakeTimer * 48) * 0.016 * (shakeTimer / 0.42);
          } else {
            drawerGroup.position.x = 0;
          }

          // Clear green display border flash
          if (flashTimer > 0) {
            flashTimer = Math.max(0, flashTimer - dt);
            if (flashTimer === 0) {
              greenDisplay.setFlash(null);
              refreshScreen();
            }
          }

          // Flying arc animation for adding / removing bills & coins
          for (let i = flyingItems.length - 1; i >= 0; i--) {
            const item = flyingItems[i];
            item.progress += dt / item.duration;
            const t = Math.min(1, item.progress);
            const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

            item.mesh.position.lerpVectors(item.startPos, item.endPos, ease);
            item.mesh.position.y += Math.sin(t * Math.PI) * 0.14;
            item.mesh.rotation.x = Math.sin(t * Math.PI) * (item.isAdding ? 0.45 : -0.45);
            item.mesh.rotation.z = Math.sin(t * Math.PI * 1.5) * 0.25;

            const s = item.isAdding ? (0.65 + ease * 0.35) : (1 - ease * 0.55);
            item.mesh.scale.set(s, s, s);

            if (t >= 1) {
              drawerGroup.remove(item.mesh);
              item.mesh.geometry.dispose();
              flyingItems.splice(i, 1);
            }
          }
        }
      };
    }
    return createCashRegister;
  })();

  const createCafe = (() => {
function makeCanvasTex(w, h, draw, rx = 1, ry = 1) {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      draw(c.getContext('2d'), w, h);
      const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t;
    }

    function createWoodFloorTex() {
      return makeCanvasTex(256, 256, (g, w, h) => {
        g.fillStyle = '#c8a679'; g.fillRect(0, 0, w, h);
        for (let y = 0; y < h; y += 32) {
          g.fillStyle = y % 64 === 0 ? '#be996b' : '#cfa97a';
          g.fillRect(0, y + 1, w, 30);
          g.strokeStyle = '#9c7a4f'; g.lineWidth = 2;
          g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
          const split = ((y / 32) * 97) % w;
          g.beginPath(); g.moveTo(split, y); g.lineTo(split, y + 32); g.stroke();
        }
      }, 3, 3);
    }

    function createAwningTex() {
      return makeCanvasTex(256, 128, (g, w, h) => {
        for (let x = 0; x < w; x += 32) {
          g.fillStyle = (x / 32) % 2 === 0 ? '#27344d' : '#f1efe9';
          g.fillRect(x, 0, 32, h);
        }
      });
    }

    function createSignTex(text) {
      return makeCanvasTex(512, 160, (g, w, h) => {
        g.fillStyle = '#27344d'; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#efe6d5'; g.lineWidth = 10; g.strokeRect(8, 8, w - 16, h - 16);
        g.fillStyle = '#f5eedc'; g.font = 'bold 94px Inter, Arial, sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(text, w / 2, h / 2 + 5);
      });
    }

    // =========================================================================

  function createGaugeTexture() {
      const c = document.createElement('canvas'); c.width = 128; c.height = 128;
      const g = c.getContext('2d');
      g.fillStyle = '#f5f0e6'; g.beginPath(); g.arc(64, 64, 60, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#334155'; g.lineWidth = 8; g.stroke();
      // ticks
      for (let i = 0; i <= 10; i++) {
        const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
        g.strokeStyle = i >= 8 ? '#dc2626' : '#1f2937'; g.lineWidth = 4;
        g.beginPath(); g.moveTo(64 + Math.cos(a) * 40, 64 + Math.sin(a) * 40);
        g.lineTo(64 + Math.cos(a) * 50, 64 + Math.sin(a) * 50); g.stroke();
      }
      // needle
      g.strokeStyle = '#dc2626'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(64, 64); g.lineTo(88, 36); g.stroke();
      g.fillStyle = '#1f2937'; g.beginPath(); g.arc(64, 64, 7, 0, Math.PI * 2); g.fill();
      return new THREE.CanvasTexture(c);
    }

    function createSteamTexture() {
      const c = document.createElement('canvas'); c.width = 128; c.height = 128;
      const g = c.getContext('2d');
      const grad = g.createRadialGradient(64, 64, 6, 64, 64, 58);
      grad.addColorStop(0, 'rgba(255, 250, 242, 0.72)');
      grad.addColorStop(0.45, 'rgba(245, 238, 228, 0.34)');
      grad.addColorStop(1, 'rgba(245, 238, 228, 0.0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
      return new THREE.CanvasTexture(c);
    }

    function createGrillTexture() {
      const c = document.createElement('canvas'); c.width = 256; c.height = 64;
      const g = c.getContext('2d');
      g.fillStyle = '#26292e'; g.fillRect(0, 0, 256, 64);
      g.fillStyle = '#6b7280';
      for (let x = 8; x < 256; x += 18) g.fillRect(x, 6, 8, 52);
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
    }

    // =========================================================================
    // 1. STANDALONE STEAM / SMOKE PARTICLE EMITTER
    // =========================================================================
    function createSteamEmitter(THREE, origin, count = 14) {
      const group = new THREE.Group();
      const tex = createSteamTexture();
      const puffs = [];
      for (let i = 0; i < count; i++) {
        const mat = new THREE.SpriteMaterial({
          map: tex, transparent: true, opacity: 0, depthWrite: false
        });
        const sp = new THREE.Sprite(mat);
        group.add(sp);
        puffs.push({
          sprite: sp,
          mat,
          age: (i / count) * 2.2,
          life: 1.9 + Math.random() * 0.7,
          driftX: (Math.random() - 0.5) * 0.08,
          driftZ: (Math.random() - 0.5) * 0.08,
          speedY: 0.14 + Math.random() * 0.08,
          baseScale: 0.065 + Math.random() * 0.045
        });
      }
      group.position.copy(origin);
      let enabled = true;

      return {
        group,
        setEnabled(v) { enabled = v; group.visible = v; },
        update(dt, t) {
          if (!enabled) return;
          for (const p of puffs) {
            p.age += dt;
            if (p.age >= p.life) p.age -= p.life;
            const k = p.age / p.life; // 0 -> 1
            p.sprite.position.set(
              p.driftX * p.age + Math.sin(t * 2.2 + p.life * 6) * 0.018 * k,
              p.speedY * p.age,
              p.driftZ * p.age + Math.cos(t * 1.7 + p.life * 4) * 0.014 * k
            );
            const s = p.baseScale + k * 0.16;
            p.sprite.scale.set(s, s, 1);
            // smooth fade-in then fade-out
            p.mat.opacity = Math.sin(k * Math.PI) * 0.52;
          }
        }
      };
    }

    // =========================================================================
    // 2. ESPRESSO MACHINE FACTORY (Stainless + Navy Cafe Style + Steam)
    // =========================================================================
    function createEspressoMachine(THREE) {
      const group = new THREE.Group();
      group.name = 'EspressoMachineAsset';

      const matSteel = new THREE.MeshStandardMaterial({ color: 0xc2c8d0, roughness: 0.28, metalness: 0.78 });
      const matDark = new THREE.MeshStandardMaterial({ color: 0x2a313b, roughness: 0.55, metalness: 0.35 });
      const matNavy = new THREE.MeshStandardMaterial({ color: 0x2a3750, roughness: 0.45, metalness: 0.22 });
      const matWood = new THREE.MeshStandardMaterial({ color: 0x7c5438, roughness: 0.65 });
      const matGrill = new THREE.MeshStandardMaterial({ map: createGrillTexture(), roughness: 0.42, metalness: 0.65 });
      const matGauge = new THREE.MeshStandardMaterial({ map: createGaugeTexture(), roughness: 0.35 });
      const btnMats = [
        new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 1.35, roughness: 0.25 }), // Green - Matcha Latte
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 1.35, roughness: 0.25 }), // Orange - Golden Espresso
        new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 1.35, roughness: 0.25 })  // Red - Strong Cappuccino
      ];
      const buttons = [];
      const matCupWhite = new THREE.MeshStandardMaterial({ color: 0xf5f0e6, roughness: 0.45 });

      function addBox(w, h, d, x, y, z, mat, rx = 0, ry = 0, rz = 0) {
        const m = new THREE.Mesh(_getCachedBoxGeo(w, h, d), mat);
        m.position.set(x, y, z);
        if (rx || ry || rz) m.rotation.set(rx, ry, rz);
        m.castShadow = true; m.receiveShadow = true;
        group.add(m); return m;
      }

      // Feet & recessed base drip tray
      [[-0.29, -0.18], [0.29, -0.18], [-0.29, 0.18], [0.29, 0.18]].forEach(([fx, fz]) => {
        addBox(0.055, 0.03, 0.055, fx, 0.015, fz, matDark);
      });
      // Main back tower body
      addBox(0.64, 0.44, 0.28, 0, 0.25, -0.06, matSteel);
      // Side navy panels (matching Cafe palette)
      addBox(0.035, 0.43, 0.39, -0.328, 0.245, -0.01, matNavy);
      addBox(0.035, 0.43, 0.39, +0.328, 0.245, -0.01, matNavy);
      // Front upper overhang housing (control panel & gauges)
      addBox(0.64, 0.16, 0.21, 0, 0.39, 0.11, matSteel);
      addBox(0.60, 0.11, 0.025, 0, 0.395, 0.212, matDark);

      // Drip tray lower deck + grill
      addBox(0.64, 0.065, 0.22, 0, 0.062, 0.12, matSteel);
      addBox(0.56, 0.012, 0.17, 0, 0.098, 0.13, matGrill);

      // Analog pressure gauges
      [-0.20, 0.20].forEach(gx => {
        const gMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.018, 18), matGauge);
        gMesh.rotation.x = Math.PI / 2; gMesh.position.set(gx, 0.395, 0.224); group.add(gMesh);
      });
      // 3 distinct clickable glowing brew buttons (Green / Amber / Red)
      [-0.09, 0.0, 0.09].forEach((bx, idx) => {
        const bm = addBox(0.056, 0.046, 0.032, bx, 0.395, 0.226, btnMats[idx]);
        bm.userData.espressoDrinkIdx = idx;
        bm.name = 'EspressoBtn_' + idx;
        buttons.push(bm);
      });

      // Dual Group Heads + Chrome Portafilters with wood handles
      [-0.13, 0.13].forEach(px => {
        const head = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.052, 0.07, 16), matSteel);
        head.position.set(px, 0.285, 0.135); head.castShadow = true; group.add(head);
        const pf = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.040, 0.045, 16), matDark);
        pf.position.set(px, 0.238, 0.135); pf.castShadow = true; group.add(pf);
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.15, 10), matWood);
        handle.rotation.x = Math.PI / 2; handle.position.set(px, 0.232, 0.23); handle.castShadow = true; group.add(handle);
      });

      // Stainless Steam Wand (left-front side)
      const wand = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.007, 0.18, 10), matSteel);
      wand.position.set(-0.27, 0.225, 0.155); wand.rotation.z = 0.25; wand.rotation.x = 0.28;
      wand.castShadow = true; group.add(wand);

      // Top cup warmer rail + 2 small ceramic cups resting on top
      addBox(0.60, 0.04, 0.014, 0, 0.49, -0.18, matSteel);
      addBox(0.60, 0.04, 0.014, 0, 0.49, +0.18, matSteel);
      addBox(0.014, 0.04, 0.36, -0.295, 0.49, 0, matSteel);
      addBox(0.014, 0.04, 0.36, +0.295, 0.49, 0, matSteel);
      [-0.14, 0.02].forEach(cx => {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.03, 0.058, 14), matCupWhite);
        cup.position.set(cx, 0.50, -0.02); cup.castShadow = true; group.add(cup);
      });

      // Espresso cup sitting on the drip tray right under the right group head
      const brewCup = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.031, 0.072, 16), matCupWhite);
      brewCup.position.set(0.13, 0.14, 0.135); brewCup.castShadow = true; group.add(brewCup);

      // Two steam emitters: Steam Wand tip + Hot Espresso Cup
      const steamWand = createSteamEmitter(THREE, new THREE.Vector3(-0.29, 0.15, 0.19), 14);
      const steamCup = createSteamEmitter(THREE, new THREE.Vector3(0.13, 0.185, 0.135), 12);
      group.add(steamWand.group, steamCup.group);

      return {
        group,
        buttons,
        btnMats,
        brewCup,
        setSteam(on) { steamWand.setEnabled(on); steamCup.setEnabled(on); },
        update(dt, t) {
          steamWand.update(dt, t);
          steamCup.update(dt, t + 0.7);
        }
      };
    }

    // =========================================================================
    // 3. STACKED TAKEAWAY COFFEE CUPS (nested inside each other!)
    // =========================================================================
    function createCoffeeCupStack(THREE, count = 5) {
      const group = new THREE.Group();
      group.name = 'CoffeeCupStackAsset';

      const matPaper = new THREE.MeshStandardMaterial({ color: 0xf4eee1, roughness: 0.72 });
      const matRim = new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.58 });
      const matInner = new THREE.MeshStandardMaterial({ color: 0xd8cdb8, roughness: 0.85, side: THREE.DoubleSide });

      for (let i = 0; i < count; i++) {
        const yOff = i * 0.034; // tight nesting offset so rims stack cleanly
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.038, 0.145, 20, 1, false), matPaper);
        cup.position.y = 0.0725 + yOff;
        cup.castShadow = true; cup.receiveShadow = true;
        group.add(cup);

        // Rolled top rim on every nested cup
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.006, 8, 22), matRim);
        rim.rotation.x = Math.PI / 2;
        rim.position.y = 0.145 + yOff;
        rim.castShadow = true;
        group.add(rim);

        // Hollow dark interior only visible inside the top cup
        if (i === count - 1) {
          const inner = new THREE.Mesh(new THREE.CircleGeometry(0.052, 20), matInner);
          inner.rotation.x = -Math.PI / 2;
          inner.position.y = 0.143 + yOff;
          group.add(inner);
        }
      }
      return group;
    }

    // =========================================================================
    // 4. STANDALONE COFFEE CUP WITH SLEEVE & PLASTIC LID
    // =========================================================================
    function createCoffeeCupWithLid(THREE, lidHex = 0x2a3750, sleeveHex = 0xb28759) {
      const group = new THREE.Group();
      group.name = 'CoffeeCupWithLidAsset';

      const matPaper = new THREE.MeshStandardMaterial({ color: 0xf5efe2, roughness: 0.72 });
      const matSleeve = new THREE.MeshStandardMaterial({ color: sleeveHex, roughness: 0.85 });
      const matLid = new THREE.MeshStandardMaterial({ color: lidHex, roughness: 0.35, metalness: 0.1 });
      const matDark = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5 });

      // Main tapered cup
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.038, 0.15, 22), matPaper);
      cup.position.y = 0.075; cup.castShadow = true; cup.receiveShadow = true;
      group.add(cup);

      // Corrugated kraft cardboard heat sleeve
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.0525, 0.0445, 0.068, 22), matSleeve);
      sleeve.position.y = 0.076; sleeve.castShadow = true;
      group.add(sleeve);

      // Sculpted coffee lid (outer snap rim + raised dome + drinking spout hole)
      const lidBase = new THREE.Mesh(new THREE.CylinderGeometry(0.061, 0.062, 0.016, 22), matLid);
      lidBase.position.y = 0.154; lidBase.castShadow = true; group.add(lidBase);

      const lidTop = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.056, 0.018, 22), matLid);
      lidTop.position.y = 0.168; lidTop.castShadow = true; group.add(lidTop);

      // Small sipping hole
      const sip = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.008, 0.012), matDark);
      sip.position.set(0, 0.178, 0.034); group.add(sip);

      // Tiny optional steam emitter rising softly from the lid sip hole
      const lidSteam = createSteamEmitter(THREE, new THREE.Vector3(0, 0.185, 0.034), 8);
      group.add(lidSteam.group);

      return {
        group,
        setSteam(on) { lidSteam.setEnabled(on); },
        update(dt, t) { lidSteam.update(dt, t + 1.4); }
      };
    }

    // FACTORY: createCafe(THREE) — Parity 21741.jpg (Ext) + 21742.jpg (Int)
    // =========================================================================
    function createCafe(THREE) {
      const W = 10.0, D = 10.0, H = 3.8, WT = 0.42, HW = W / 2, HD = D / 2;
      const group = new THREE.Group(); group.name = 'CafeBuilding';
      const roofGroup = new THREE.Group(); roofGroup.name = 'CafeRoof';
      const colliders = [], floorZones = [], doors = [], lights = [];

      const matCream = new THREE.MeshStandardMaterial({ color: 0xe6d7be, roughness: 0.85, metalness: 0.02 });
      const matNavy = new THREE.MeshStandardMaterial({ color: 0x2a3750, roughness: 0.62, metalness: 0.14 });
      const matAwning = new THREE.MeshStandardMaterial({ map: createAwningTex(), roughness: 0.8 });
      const matWood = new THREE.MeshStandardMaterial({ color: 0xb08b60, roughness: 0.68 });
      const matDarkWood = new THREE.MeshStandardMaterial({ color: 0x7a5c3d, roughness: 0.72 });
      const matCounterTop = new THREE.MeshStandardMaterial({ color: 0xe5dac7, roughness: 0.45 });
      const matFloor = new THREE.MeshStandardMaterial({ map: createWoodFloorTex(), roughness: 0.62 });
      const matGlass = new THREE.MeshStandardMaterial({ color: 0xc2e1f0, transparent: true, opacity: 0.36, roughness: 0.1, metalness: 0.25 });
      const matMetal = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.35, metalness: 0.65 });
      const matGlowWarm = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xf59e0b, emissiveIntensity: 1.4 });
      const matGlowFridge = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 0.55 });

      function addBox(w, h, d, x, y, z, mat, opts = {}) {
        const m = new THREE.Mesh(_getCachedBoxGeo(w, h, d), mat);
        m.position.set(x, y, z); m.castShadow = opts.cast !== false; m.receiveShadow = opts.recv !== false;
        (opts.parent || group).add(m);
        if (opts.collide) colliders.push({ minX: x - w / 2, maxX: x + w / 2, minY: y - h / 2, maxY: y + h / 2, minZ: z - d / 2, maxZ: z + d / 2 });
        return m;
      }

      // Base sidewalk + wood plank interior floor
      addBox(W + 1.4, 0.22, D + 1.4, 0, -0.11, 0, new THREE.MeshStandardMaterial({ color: 0xc8c3b8, roughness: 0.9 }), { cast: false });
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(W - WT * 2 + 0.1, D - WT * 2 + 0.1), matFloor);
      fl.rotation.x = -Math.PI / 2; fl.position.y = 0.005; fl.receiveShadow = true; group.add(fl);
      // Front entrance steps
      addBox(2.0, 0.12, 0.72, 1.5, 0.06, HD + 0.35, matMetal);
      floorZones.push({ minX: 0.5, maxX: 2.5, minZ: HD, maxZ: HD + 0.75, topY: 0.10 });

      // Front wall (+Z): large window x=[-3.8, -0.2] + glass entrance door x=[0.8, 2.2]
      addBox(1.2, H, WT, -4.4, H / 2, HD - WT / 2, matCream, { collide: true });
      addBox(3.6, 0.95, WT, -2.0, 0.475, HD - WT / 2, matCream, { collide: true });
      addBox(3.6, H - 2.65, WT, -2.0, 2.65 + (H - 2.65) / 2, HD - WT / 2, matCream, { collide: true });
      addBox(3.6, 1.7, 0.08, -2.0, 1.8, HD - WT / 2, matGlass, { cast: false });
      addBox(1.0, H, WT, 0.3, H / 2, HD - WT / 2, matCream, { collide: true });
      addBox(1.4, H - 2.45, WT, 1.5, 2.45 + (H - 2.45) / 2, HD - WT / 2, matCream, { collide: true });
      addBox(2.8, H, WT, 3.6, H / 2, HD - WT / 2, matCream, { collide: true });

      // Back wall (-Z): solid cream with back service door x=[1.2, 2.4]
      addBox(6.2, H, WT, -1.9, H / 2, -HD + WT / 2, matCream, { collide: true });
      addBox(1.2, H - 2.35, WT, 1.8, 2.35 + (H - 2.35) / 2, -HD + WT / 2, matCream, { collide: true });
      addBox(2.6, H, WT, 3.7, H / 2, -HD + WT / 2, matCream, { collide: true });

      // Left wall (-X): large side window z=[0.6, 3.2]
      addBox(WT, H, 5.6, -HW + WT / 2, H / 2, -2.2, matCream, { collide: true });
      addBox(WT, 0.95, 2.6, -HW + WT / 2, 0.475, 1.9, matCream, { collide: true });
      addBox(WT, H - 2.65, 2.6, -HW + WT / 2, 2.65 + (H - 2.65) / 2, 1.9, matCream, { collide: true });
      addBox(0.08, 1.7, 2.6, -HW + WT / 2, 1.8, 1.9, matGlass, { cast: false });
      addBox(WT, H, 1.8, -HW + WT / 2, H / 2, 4.1, matCream, { collide: true });

      // Right wall (+X) solid with small AC unit outside
      addBox(WT, H, D, +HW - WT / 2, H / 2, 0, matCream, { collide: true });
      addBox(0.45, 0.65, 0.85, HW + 0.25, 2.1, -1.4, new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.5 }));

      // Navy fascia trim band around roof (21741.jpg)
      addBox(W + 0.28, 0.34, 0.14, 0, H - 0.38, HD + 0.06, matNavy);
      addBox(W + 0.28, 0.34, 0.14, 0, H - 0.38, -HD - 0.06, matNavy);
      addBox(0.14, 0.34, D + 0.28, -HW - 0.06, H - 0.38, 0, matNavy);
      addBox(0.14, 0.34, D + 0.28, +HW + 0.06, H - 0.38, 0, matNavy);

      // Navy & white striped awnings (21741.jpg)
      const aw1 = addBox(4.0, 0.12, 1.05, -2.0, 2.75, HD + 0.48, matAwning); aw1.rotation.x = 0.38;
      const aw2 = addBox(2.0, 0.12, 1.05, 1.5, 2.75, HD + 0.48, matAwning); aw2.rotation.x = 0.38;
      const aw3 = addBox(1.05, 0.12, 3.0, -HW - 0.48, 2.75, 1.9, matAwning); aw3.rotation.z = 0.38;

      // Iconic CAFE Sign
      const cSign = new THREE.Mesh(new THREE.BoxGeometry(3.5, 1.05, 0.26), new THREE.MeshStandardMaterial({ map: createSignTex('CAFE'), roughness: 0.4 }));
      cSign.position.set(1.5, H + 0.85, HD - 0.1); cSign.castShadow = true; group.add(cSign);

      // Interactive Front Glass Door
      const fDoorState = { open: false, progress: 0, label: 'Cafe Front Door' };
      const fPiv = new THREE.Group(); fPiv.position.set(0.8, 0, HD - WT / 2);
      addBox(1.36, 2.42, 0.08, 0.68, 1.21, 0, matGlass, { parent: fPiv, cast: false });
      addBox(0.10, 2.42, 0.12, 0.05, 1.21, 0, matNavy, { parent: fPiv });
      addBox(0.10, 2.42, 0.12, 1.31, 1.21, 0, matNavy, { parent: fPiv });
      addBox(1.36, 0.16, 0.12, 0.68, 0.08, 0, matNavy, { parent: fPiv });
      addBox(1.36, 0.14, 0.12, 0.68, 2.35, 0, matNavy, { parent: fPiv });
      group.add(fPiv);
      const fDoorCol = { minX: 0.8, maxX: 2.2, minY: 0, maxY: 2.45, minZ: HD - WT, maxZ: HD, active: true };
      colliders.push(fDoorCol);
      doors.push({ state: fDoorState, pos: new THREE.Vector3(1.5, 1.2, HD - WT / 2), collider: fDoorCol, apply(p) { fPiv.rotation.y = -p * 1.55; fDoorCol.active = p < 0.6; } });

      // Interactive Back Service Door
      const bDoorState = { open: false, progress: 0, label: 'Back Door' };
      const bPiv = new THREE.Group(); bPiv.position.set(1.2, 0, -HD + WT / 2);
      addBox(1.16, 2.32, 0.10, 0.58, 1.16, 0, matCream, { parent: bPiv });
      group.add(bPiv);
      const bDoorCol = { minX: 1.2, maxX: 2.4, minY: 0, maxY: 2.35, minZ: -HD, maxZ: -HD + WT, active: true };
      colliders.push(bDoorCol);
      doors.push({ state: bDoorState, pos: new THREE.Vector3(1.8, 1.2, -HD + WT / 2), collider: bDoorCol, apply(p) { bPiv.rotation.y = p * 1.55; bDoorCol.active = p < 0.6; } });

      // Roof + AC unit (roofGroup!)
      addBox(W + 0.25, 0.34, D + 0.25, 0, H + 0.17, 0, matCream, { parent: roofGroup });
      addBox(W + 0.25, 0.36, 0.34, 0, H + 0.50, HD - 0.1, matNavy, { parent: roofGroup });
      addBox(W + 0.25, 0.36, 0.34, 0, H + 0.50, -HD + 0.1, matNavy, { parent: roofGroup });
      addBox(0.34, 0.36, D + 0.25, -HW + 0.1, H + 0.50, 0, matNavy, { parent: roofGroup });
      addBox(0.34, 0.36, D + 0.25, +HW - 0.1, H + 0.50, 0, matNavy, { parent: roofGroup });
      addBox(1.45, 0.92, 1.15, -2.5, H + 0.80, -1.8, matMetal, { parent: roofGroup });
      group.add(roofGroup);

      // INTERIOR PROPS (21742.jpg!)
      // L-shaped Counter
      addBox(4.2, 0.98, 0.92, -1.7, 0.49, -1.25, matWood, { collide: true });
      addBox(4.3, 0.10, 1.04, -1.7, 1.02, -1.25, matCounterTop);
      addBox(0.92, 0.98, 2.5, -3.35, 0.49, -2.4, matWood, { collide: true });
      addBox(1.04, 0.10, 2.6, -3.35, 1.02, -2.4, matCounterTop);
      // Back wall espresso counter
      addBox(3.4, 0.95, 0.82, -1.8, 0.475, -3.95, matWood, { collide: true });
      // Large Commercial Espresso Machine + 3 Stacked Cup Sleeves + Ready Closed Cup
      const espressoAsset = createEspressoMachine(THREE);
      espressoAsset.group.scale.set(1.92, 1.92, 1.92);
      espressoAsset.group.position.set(-2.15, 0.95, -3.95);
      group.add(espressoAsset.group);
      // Initially hide cup under group head until brewing begins
      espressoAsset.brewCup.visible = false;

      // 3 Tall Cup Stacks (sleeves) side-by-side next to the machine
      const cupStacks = [];
      [-1.22, -0.92, -0.62].forEach(sx => {
        const st = createCoffeeCupStack(THREE, 6);
        st.scale.set(1.5, 1.5, 1.5);
        st.position.set(sx, 0.95, -4.06);
        group.add(st);
        cupStacks.push(st);
      });

      // Ready closed takeaway cups (one tinted per drink, shown when brewed)
      const readyCups = ESPRESSO_DRINKS.map(dr => {
        const rc = createCoffeeCupWithLid(THREE, dr.lid, dr.sleeve);
        rc.group.scale.set(1.65, 1.65, 1.65);
        rc.group.position.set(-0.92, 0.95, -3.66);
        rc.group.visible = false;
        group.add(rc.group);
        return rc;
      });
      // Upgraded High-Detail 3D Donut Factory (from user's Strawberry & Chocolate asset)
      const _cachedDoughTex = (() => {
        const c = document.createElement('canvas');
        c.width = 512; c.height = 512;
        const g = c.getContext('2d');
        g.fillStyle = '#d18e47';
        g.fillRect(0, 0, 512, 512);
        const bandGrad = g.createLinearGradient(0, 170, 0, 342);
        bandGrad.addColorStop(0.0, 'rgba(209, 142, 71, 0)');
        bandGrad.addColorStop(0.35, 'rgba(242, 200, 138, 0.42)');
        bandGrad.addColorStop(0.5, 'rgba(248, 214, 160, 0.55)');
        bandGrad.addColorStop(0.65, 'rgba(242, 200, 138, 0.42)');
        bandGrad.addColorStop(1.0, 'rgba(209, 142, 71, 0)');
        g.fillStyle = bandGrad;
        g.fillRect(0, 170, 512, 172);
        for (let i = 0; i < 420; i++) {
          const x = Math.random() * 512, y = Math.random() * 512, r = 6 + Math.random() * 20;
          g.fillStyle = Math.random() > 0.48
            ? `rgba(150, 88, 32, ${0.04 + Math.random() * 0.08})`
            : `rgba(246, 208, 146, ${0.04 + Math.random() * 0.08})`;
          g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
        }
        for (let i = 0; i < 1600; i++) {
          const x = Math.random() * 512, y = Math.random() * 512, r = 0.8 + Math.random() * 2.2;
          g.fillStyle = `rgba(112, 62, 20, ${0.12 + Math.random() * 0.22})`;
          g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(2, 1); tex.anisotropy = 4;
        return tex;
      })();

      // Shared donut asset cache (reduces draw calls via InstancedMesh & eliminates duplicate geometries/materials)
      const _donutAssetCache = {
        R: 0.22,
        r: 0.095,
        doughGeo: null,
        doughMat: null,
        spGeo: null,
        spMat: null,
        glowDiscGeo: null,
        hitSphereGeo: null,
        hitSphereMat: null,
        glazeGeos: {},
        sprinkleData: {}
      };
      function _getDonutShared() {
        if (_donutAssetCache.doughGeo) return _donutAssetCache;
        const R = _donutAssetCache.R, r = _donutAssetCache.r;
        const doughGeo = new THREE.TorusGeometry(R, r, 24, 40);
        doughGeo.rotateX(Math.PI / 2);
        _donutAssetCache.doughGeo = doughGeo;
        _donutAssetCache.doughMat = new THREE.MeshStandardMaterial({
          map: _cachedDoughTex, color: 0xffffff, roughness: 0.78, metalness: 0.02
        });
        const spGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 0.026, 6);
        spGeo.rotateZ(Math.PI / 2);
        _donutAssetCache.spGeo = spGeo;
        // Three.js r128 uses instanceColor automatically on InstancedMesh without vertexColors: true
        _donutAssetCache.spMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28, metalness: 0.04 });
        _donutAssetCache.glowDiscGeo = new THREE.CircleGeometry(0.125, 24);
        _donutAssetCache.hitSphereGeo = new THREE.SphereGeometry(0.13, 8, 8);
        _donutAssetCache.hitSphereMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
        return _donutAssetCache;
      }
      function _getDonutFlavorData(glazeType) {
        const key = glazeType === 'chocolate' ? 'chocolate' : 'strawberry';
        const cache = _getDonutShared();
        if (cache.glazeGeos[key]) return { glazeGeo: cache.glazeGeos[key], sprinkles: cache.sprinkleData[key] };
        const R = cache.R, r = cache.r;
        const isChocolate = key === 'chocolate';
        const uSegs = 44, vSegs = 16;
        const glazePositions = [], glazeIndices = [];
        const phaseSeed = isChocolate ? 2.1 : 0.4;
        const dripWave = (u, isOuter) => isOuter
          ? (0.09 * Math.sin(u * 6 + phaseSeed) + 0.055 * Math.sin(u * 11 - phaseSeed * 1.4) + 0.028 * Math.cos(u * 17 + 0.7))
          : (0.075 * Math.sin(u * 5 + phaseSeed + 1.2) + 0.042 * Math.cos(u * 9 - phaseSeed));
        for (let i = 0; i <= uSegs; i++) {
          const u = (i / uSegs) * Math.PI * 2;
          const cosU = Math.cos(u), sinU = Math.sin(u);
          const vMin = 0.12 - dripWave(u, true);
          const vMax = Math.PI - 0.18 + dripWave(u, false);
          for (let j = 0; j <= vSegs; j++) {
            const tV = j / vSegs;
            const v = vMin + (vMax - vMin) * tV;
            const thickness = 0.008 + 0.011 * Math.pow(Math.sin(tV * Math.PI), 0.35);
            const localR = r + thickness;
            glazePositions.push((R + localR * Math.cos(v)) * cosU, r + localR * Math.sin(v), (R + localR * Math.cos(v)) * sinU);
          }
        }
        const row = vSegs + 1;
        for (let i = 0; i < uSegs; i++) {
          for (let j = 0; j < vSegs; j++) {
            const a = i * row + j, b = (i + 1) * row + j, c = (i + 1) * row + (j + 1), d = i * row + (j + 1);
            glazeIndices.push(a, d, b, b, d, c);
          }
        }
        const glazeGeo = new THREE.BufferGeometry();
        glazeGeo.setAttribute('position', new THREE.Float32BufferAttribute(glazePositions, 3));
        glazeGeo.setIndex(glazeIndices);
        glazeGeo.computeVertexNormals();
        cache.glazeGeos[key] = glazeGeo;

        const sprinkleColors = isChocolate
          ? [0xfff8eb, 0xd6a676, 0xfbbf24, 0xf472b6, 0x38bdf8, 0xa3e635]
          : [0xffffff, 0xfde047, 0x38bdf8, 0x4ade80, 0xfb923c, 0xc084fc];
        const colorObjs = sprinkleColors.map(col => new THREE.Color(col));
        let seed = isChocolate ? 9187 : 4219;
        const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
        const upVec = new THREE.Vector3(0, 1, 0);
        const pos = new THREE.Vector3(), quat = new THREE.Quaternion(), qAxis = new THREE.Quaternion(), qUp = new THREE.Quaternion(), scl = new THREE.Vector3(1, 1, 1);
        const matrices = new Array(48), colors = new Array(48);
        for (let i = 0; i < 48; i++) {
          const u = rand() * Math.PI * 2, v = 0.52 + rand() * (Math.PI - 1.04);
          const cosU = Math.cos(u), sinU = Math.sin(u), cosV = Math.cos(v), sinV = Math.sin(v);
          const sr = r + 0.019;
          const normal = new THREE.Vector3(cosV * cosU, sinV, cosV * sinU).normalize();
          const cObj = colorObjs[Math.floor(rand() * colorObjs.length)];
          pos.set((R + sr * cosV) * cosU, r + sr * sinV, (R + sr * cosV) * sinU);
          qAxis.setFromAxisAngle(normal, rand() * Math.PI * 2);
          qUp.setFromUnitVectors(upVec, normal);
          quat.multiplyQuaternions(qAxis, qUp);
          const m = new THREE.Matrix4();
          m.compose(pos, quat, scl);
          matrices[i] = m;
          colors[i] = cObj;
        }
        cache.sprinkleData[key] = { matrices, colors };
        return { glazeGeo, sprinkles: cache.sprinkleData[key] };
      }

      function _createHighResDonut(glazeType = 'strawberry') {
        const dg = new THREE.Group();
        const isChocolate = glazeType === 'chocolate';
        dg.name = isChocolate ? 'ChocolateDonutAsset' : 'StrawberryDonutAsset';
        const cache = _getDonutShared();
        const { glazeGeo, sprinkles } = _getDonutFlavorData(glazeType);
        const R = cache.R, r = cache.r;

        const doughMesh = new THREE.Mesh(cache.doughGeo, cache.doughMat);
        doughMesh.position.y = r;
        doughMesh.castShadow = true; doughMesh.receiveShadow = true;
        dg.add(doughMesh);

        // Per-donut glazeMat preserved so selected-donut emissiveIntensity glow animates independently
        const glazeMat = new THREE.MeshStandardMaterial({
          color: isChocolate ? 0x3b1f14 : 0xf05d94,
          emissive: isChocolate ? 0x160904 : 0x3d0d22,
          emissiveIntensity: 0.08,
          roughness: isChocolate ? 0.14 : 0.16,
          metalness: 0.06
        });
        const glazeMesh = new THREE.Mesh(glazeGeo, glazeMat);
        glazeMesh.castShadow = true; glazeMesh.receiveShadow = true;
        dg.add(glazeMesh);

        // Single InstancedMesh for all 48 sprinkles (48 draw calls -> 1 per donut)
        const spInst = new THREE.InstancedMesh(cache.spGeo, cache.spMat, 48);
        for (let i = 0; i < 48; i++) {
          spInst.setMatrixAt(i, sprinkles.matrices[i]);
          spInst.setColorAt(i, sprinkles.colors[i]);
        }
        spInst.instanceMatrix.needsUpdate = true;
        if (spInst.instanceColor) spInst.instanceColor.needsUpdate = true;
        spInst.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, r, 0), R + r + 0.05);
        dg.add(spInst);

        return { group: dg, glazeMat };
      }

      // Upgraded Glass Pastry Display Case with Middle Glass Tray (2x rows x 2 shelves = 20 donuts!)
      addBox(1.58, 0.62, 0.78, -0.5, 1.38, -1.25, matGlass, { cast: false });
      const matGlassShelf = new THREE.MeshStandardMaterial({
        color: 0xe0f2fe, transparent: true, opacity: 0.42, roughness: 0.12, metalness: 0.15
      });
      // Middle glass shelf dividing the display case into bottom + upper trays
      addBox(1.50, 0.025, 0.70, -0.5, 1.375, -1.25, matGlassShelf, { cast: false });

      const cafeDonuts = [];
      const donutFocusLight = new THREE.PointLight(0xf472b6, 0, 2.2, 1.6);
      donutFocusLight.position.set(-0.5, 1.35, -1.25);
      group.add(donutFocusLight);

      const shelfYs = [1.075, 1.39]; // Bottom counter shelf + Middle glass tray
      const rowZs = [-1.42, -1.08];  // 2 rows per shelf (back + front)
      for (let si = 0; si < shelfYs.length; si++) {
        for (let ri = 0; ri < rowZs.length; ri++) {
          for (let ci = 0; ci < 5; ci++) {
            const flavor = ((si + ri + ci) % 2 === 0) ? 'strawberry' : 'chocolate';
            const isChoc = flavor === 'chocolate';
            const lx = -1.04 + ci * 0.27;
            const ly = shelfYs[si];
            const lz = rowZs[ri];
            const { group: dnGroup, glazeMat } = _createHighResDonut(flavor);
            dnGroup.scale.set(0.39, 0.39, 0.39);
            dnGroup.position.set(lx, ly, lz);
            group.add(dnGroup);

            const _dShared = _getDonutShared();
            const glowDisc = new THREE.Mesh(
              _dShared.glowDiscGeo,
              new THREE.MeshBasicMaterial({
                color: isChoc ? 0xfbbf24 : 0xf472b6,
                transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false
              })
            );
            glowDisc.rotation.x = -Math.PI / 2;
            glowDisc.position.set(lx, ly + 0.008, lz);
            group.add(glowDisc);

            // Invisible hit sphere for direct 3D tapping/clicking on a donut
            const hitSphere = new THREE.Mesh(_dShared.hitSphereGeo, _dShared.hitSphereMat);
            hitSphere.position.set(lx, ly + 0.05, lz);
            hitSphere.userData.cafeDonutIdx = cafeDonuts.length;
            group.add(hitSphere);

            cafeDonuts.push({
              group: dnGroup,
              glazeMat,
              glowDisc,
              hitSphere,
              flavor,
              name: isChoc ? 'Chocolate Donut' : 'Strawberry Donut',
              price: isChoc ? 9 : 8,
              heal: isChoc ? 18 : 15,
              baseEmissive: isChoc ? 0.08 : 0.08,
              localX: lx,
              localY: ly,
              localZ: lz
            });
          }
        }
      }
      // Interactive 3D Cash Register with Touchscreen (replaces gray placeholder box)
      const cashRegAsset = createCafeCashRegister(THREE);
      cashRegAsset.group.position.set(-2.85, 1.07, -1.25);
      cashRegAsset.group.rotation.y = Math.PI;
      cashRegAsset.group.scale.setScalar(1.22);
      group.add(cashRegAsset.group);
      addBox(0.11, 0.16, 0.11, -2.1, 1.15, -1.1, matCounterTop);
      addBox(0.11, 0.16, 0.11, -1.85, 1.15, -1.05, matDarkWood);

      // 2 Floating wall shelves with colorful coffee bags & bottles
      [2.1, 2.75].forEach((sy, row) => {
        addBox(3.1, 0.08, 0.36, -1.9, sy, -HD + WT + 0.18, matWood);
        const colors = [0xef4444, 0xf59e0b, 0x2563eb, 0x16a34a, 0xfbbf24, 0x7c3aed];
        for (let i = 0; i < 6; i++) addBox(0.28, 0.36 + (i % 2) * 0.08, 0.2, -3.1 + i * 0.46, sy + 0.22, -HD + WT + 0.2, new THREE.MeshStandardMaterial({ color: colors[(i + row * 2) % colors.length], roughness: 0.6 }));
      });

      // Tall Glass Beverage Fridge (right wall)
      addBox(1.25, 2.25, 0.85, 3.65, 1.125, -2.0, matMetal, { collide: true });
      addBox(1.08, 1.88, 0.06, 3.65, 1.18, -1.56, matGlowFridge, { cast: false });
      [0.65, 1.1, 1.55].forEach(fy => {
        for (let k = -0.32; k <= 0.32; k += 0.22) {
          addBox(0.12, 0.24, 0.12, 3.65 + k, fy, -1.68, new THREE.MeshStandardMaterial({ color: k < 0 ? 0xef4444 : (k === 0 ? 0x22c55e : 0x3b82f6) }));
        }
      });
      // Trash bin
      addBox(0.55, 0.88, 0.55, 2.45, 0.44, -2.25, matMetal, { collide: true });

      // 2 Bar Stools at front of counter
      [-1.0, -0.15].forEach(sx => {
        addBox(0.38, 0.08, 0.38, sx, 0.62, -0.35, matWood);
        addBox(0.08, 0.6, 0.08, sx, 0.3, -0.35, matDarkWood);
      });

      // 2 Square Wooden Tables + Chairs + Mugs (front seating!)
      function addTableSet(tx, tz, hasFlower) {
        addBox(1.1, 0.08, 1.1, tx, 0.74, tz, matWood, { collide: true });
        addBox(0.14, 0.72, 0.14, tx, 0.36, tz, matDarkWood);
        addBox(0.55, 0.06, 0.55, tx, 0.03, tz, matDarkWood);
        // Mug
        addBox(0.1, 0.12, 0.1, tx + 0.22, 0.84, tz - 0.12, new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
        if (hasFlower) {
          addBox(0.12, 0.14, 0.12, tx - 0.12, 0.85, tz + 0.08, matDarkWood);
          addBox(0.16, 0.16, 0.16, tx - 0.12, 0.98, tz + 0.08, new THREE.MeshStandardMaterial({ color: 0xf43f5e }));
        }
        // 2 Chairs
        [-0.85, 0.85].forEach(ox => {
          addBox(0.42, 0.08, 0.42, tx + ox, 0.46, tz, matWood, { collide: true });
          addBox(0.08, 0.48, 0.42, tx + ox + (ox > 0 ? 0.18 : -0.18), 0.72, tz, matDarkWood);
          addBox(0.08, 0.44, 0.08, tx + ox, 0.22, tz, matDarkWood);
        });
      }
      addTableSet(-1.6, 2.2, true);
      addTableSet(1.6, 1.4, false);

      // 2 Hanging Pendant Lights
      [[-1.6, -1.2], [1.4, 1.4]].forEach(([px, pz]) => {
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.8, 6), matDarkWood);
        cord.position.set(px, 3.35, pz); group.add(cord);
        const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.34, 12), matGlowWarm);
        shade.position.set(px, 2.85, pz); group.add(shade);
        const pl = new THREE.PointLight(0xffe7b3, 1.15, 9, 1.5); pl.position.set(px, 2.65, pz); group.add(pl); lights.push(pl);
      });

      return {
        group, roofGroup, colliders, floorZones, doors, lights,
        espresso: { asset: espressoAsset, cupStacks, readyCups, makeCup: (lidHex, sleeveHex) => createCoffeeCupWithLid(THREE, lidHex, sleeveHex) },
        cashRegister: cashRegAsset,
        donuts: { items: cafeDonuts, focusLight: donutFocusLight, makeDonut: (flavor) => _createHighResDonut(flavor) },
        spawnPoints: { exteriorFront: new THREE.Vector3(1.5, 0, 8.6), interiorCenter: new THREE.Vector3(0.0, 0, 2.4) },
        update(dt, t = 0) {
          doors.forEach(d => {
            const tgt = d.state.open ? 1 : 0;
            if (Math.abs(d.state.progress - tgt) > 0.002) { d.state.progress += (tgt - d.state.progress) * Math.min(1, dt * 7); d.apply(d.state.progress); }
          });
          espressoAsset.update(dt, t);
          if (cashRegAsset && cashRegAsset.update) cashRegAsset.update(dt);
          readyCups.forEach(rc => { if (rc.group.visible) rc.update(dt, t); });
        }
      };
    }
    return createCafe;
  })();

  const createGunShop = (() => {
function makeCanvasTex(w, h, draw, rx = 1, ry = 1) {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      draw(c.getContext('2d'), w, h);
      const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t;
    }

    function createBrickTex(base = '#3a3e44', mortar = '#25282d') {
      return makeCanvasTex(256, 256, (g, w, h) => {
        g.fillStyle = mortar; g.fillRect(0, 0, w, h);
        const bw = 64, bh = 32;
        for (let r = 0; r < h / bh; r++) {
          const off = (r % 2) * (bw / 2);
          for (let c = -1; c <= w / bw; c++) {
            const v = (r * 7 + c * 13) % 9 - 4;
            g.fillStyle = `rgb(${58 + v},${62 + v},${68 + v})`;
            g.fillRect(c * bw + off + 2, r * bh + 2, bw - 4, bh - 4);
          }
        }
      }, 2, 1.5);
    }

    function createSignTex(text, bg, fg, border = null) {
      return makeCanvasTex(512, 140, (g, w, h) => {
        g.fillStyle = bg; g.fillRect(0, 0, w, h);
        if (border) { g.strokeStyle = border; g.lineWidth = 10; g.strokeRect(8, 8, w - 16, h - 16); }
        g.fillStyle = fg; g.font = 'bold 82px Inter, Arial, sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(text, w / 2, h / 2 + 4);
      });
    }

    function createConcreteFloorTex() {
      return makeCanvasTex(256, 256, (g, w, h) => {
        g.fillStyle = '#6c7075'; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#52565b'; g.lineWidth = 4;
        for (let i = 0; i <= w; i += 128) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); }
        for (let i = 0; i < 40; i++) {
          g.fillStyle = i % 2 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.04)';
          g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 6 + Math.random() * 18, 0, Math.PI * 2); g.fill();
        }
      }, 3, 2.5);
    }

    // =========================================================================
    // FACTORY: createGunShop(THREE) — Parity 21745.jpg (Ext) + 21746.jpg (Int)
    // =========================================================================
    function createGunShop(THREE) {
      const W = 12.0, D = 10.0, H = 3.9, WT = 0.45, HW = W / 2, HD = D / 2;
      const group = new THREE.Group(); group.name = 'SecurityGunShop';
      const roofGroup = new THREE.Group(); roofGroup.name = 'GunShopRoof';
      const colliders = [], floorZones = [], doors = [], lights = [];

      const matBrick = new THREE.MeshStandardMaterial({ map: createBrickTex(), roughness: 0.85, metalness: 0.05 });
      const matRed = new THREE.MeshStandardMaterial({ color: 0xc93535, roughness: 0.48, metalness: 0.12 });
      const matDark = new THREE.MeshStandardMaterial({ color: 0x2d3136, roughness: 0.5, metalness: 0.45 });
      const matMetal = new THREE.MeshStandardMaterial({ color: 0x7b8086, roughness: 0.4, metalness: 0.55 });
      const matWood = new THREE.MeshStandardMaterial({ color: 0x7c6248, roughness: 0.72, metalness: 0.04 });
      const matFloor = new THREE.MeshStandardMaterial({ map: createConcreteFloorTex(), roughness: 0.78, metalness: 0.06 });
      const matGlass = new THREE.MeshStandardMaterial({ color: 0xaad4e6, transparent: true, opacity: 0.34, roughness: 0.12, metalness: 0.25 });
      const matBox = new THREE.MeshStandardMaterial({ color: 0xb7996e, roughness: 0.82 });
      const matOlive = new THREE.MeshStandardMaterial({ color: 0x5c6648, roughness: 0.76 });
      const matScreen = new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x06b6d4, emissiveIntensity: 0.9 });

      function addBox(w, h, d, x, y, z, mat, opts = {}) {
        const m = new THREE.Mesh(_getCachedBoxGeo(w, h, d), mat);
        m.position.set(x, y, z);
        m.castShadow = opts.cast !== false; m.receiveShadow = opts.recv !== false;
        (opts.parent || group).add(m);
        if (opts.collide) colliders.push({ minX: x - w / 2, maxX: x + w / 2, minY: y - h / 2, maxY: y + h / 2, minZ: z - d / 2, maxZ: z + d / 2 });
        return m;
      }

      // Base sidewalk slab + floor
      addBox(W + 1.2, 0.22, D + 1.2, 0, -0.11, 0, matMetal, { cast: false });
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(W - WT * 2 + 0.1, D - WT * 2 + 0.1), matFloor);
      fl.rotation.x = -Math.PI / 2; fl.position.y = 0.005; fl.receiveShadow = true; group.add(fl);
      // Doormat inside front door
      addBox(1.8, 0.02, 0.9, -2.0, 0.01, HD - WT - 0.55, matBox, { cast: false });
      // Exterior front step
      addBox(2.6, 0.12, 0.75, -2.0, 0.06, HD + 0.36, matMetal);
      floorZones.push({ minX: -3.3, maxX: -0.7, minZ: HD, maxZ: HD + 0.75, topY: 0.10 });
      // Exterior back step
      addBox(1.8, 0.14, 0.65, -2.8, 0.07, -HD - 0.32, matMetal);

      // Walls: Front (+Z) with double glass door opening at x=-2.0 (width 2.0m) + service window at x=+2.2
      const fDoorX = -2.0, fDoorW = 2.0, doorH = 2.5;
      addBox(3.0, H, WT, -HW + 1.5, H / 2, HD - WT / 2, matBrick, { collide: true }); // left of door
      addBox(fDoorW, H - doorH, WT, fDoorX, doorH + (H - doorH) / 2, HD - WT / 2, matBrick, { collide: true }); // lintel
      addBox(1.8, H, WT, 0.0, H / 2, HD - WT / 2, matBrick, { collide: true }); // center pillar
      // right front wall with window opening (x=0.9 to 3.5, y=1.1 to 2.3)
      addBox(2.6, 1.1, WT, 2.2, 0.55, HD - WT / 2, matBrick, { collide: true });
      addBox(2.6, H - 2.3, WT, 2.2, 2.3 + (H - 2.3) / 2, HD - WT / 2, matBrick, { collide: true });
      addBox(2.6, 1.2, 0.08, 2.2, 1.7, HD - WT / 2, matGlass, { cast: false }); // window glass
      addBox(2.6, 0.12, 0.55, 2.2, 1.08, HD - WT / 2 + 0.08, matMetal); // sill
      addBox(2.5, H, WT, HW - 1.25, H / 2, HD - WT / 2, matBrick, { collide: true }); // far right

      // Back wall (-Z) with service door at x=-2.8 (width 1.3m)
      addBox(2.55, H, WT, -HW + 1.275, H / 2, -HD + WT / 2, matBrick, { collide: true });
      addBox(1.3, H - 2.35, WT, -2.8, 2.35 + (H - 2.35) / 2, -HD + WT / 2, matBrick, { collide: true });
      addBox(8.15, H, WT, 1.925, H / 2, -HD + WT / 2, matBrick, { collide: true });

      // Left (-X) & Right (+X) walls
      addBox(WT, H, D, -HW + WT / 2, H / 2, 0, matBrick, { collide: true });
      addBox(WT, H, D, +HW - WT / 2, H / 2, 0, matBrick, { collide: true });

      // Red fascia stripe wrapping all 4 sides (exterior & interior parity!)
      addBox(W + 0.35, 0.36, 0.14, 0, H - 0.55, HD + 0.06, matRed);
      addBox(W + 0.35, 0.36, 0.14, 0, H - 0.55, -HD - 0.06, matRed);
      addBox(0.14, 0.36, D + 0.35, -HW - 0.06, H - 0.55, 0, matRed);
      addBox(0.14, 0.36, D + 0.35, +HW + 0.06, H - 0.55, 0, matRed);
      // Interior red trim band
      addBox(W - WT * 2, 0.28, 0.06, 0, H - 0.45, -HD + WT + 0.03, matRed, { cast: false });
      addBox(W - WT * 2, 0.28, 0.06, 0, H - 0.45, +HD - WT - 0.03, matRed, { cast: false });
      addBox(0.06, 0.28, D - WT * 2, -HW + WT + 0.03, H - 0.45, 0, matRed, { cast: false });
      addBox(0.06, 0.28, D - WT * 2, +HW - WT - 0.03, H - 0.45, 0, matRed, { cast: false });

      // Exterior Barred Windows on sides & back (21745.jpg)
      function addBarredWindow(x, z, rotY) {
        const wg = new THREE.Group();
        addBox(1.5, 0.95, 0.14, 0, 0, 0, matDark, { parent: wg, cast: false });
        for (let i = -0.5; i <= 0.5; i += 0.25) addBox(0.05, 0.85, 0.18, i, 0, 0, matMetal, { parent: wg, cast: false });
        addBox(1.4, 0.05, 0.18, 0, 0, 0, matMetal, { parent: wg, cast: false });
        wg.position.set(x, 2.0, z); wg.rotation.y = rotY; group.add(wg);
      }
      addBarredWindow(0.8, -HD - 0.04, 0);
      addBarredWindow(-HW - 0.04, -1.8, Math.PI / 2);
      addBarredWindow(-HW - 0.04, +1.8, Math.PI / 2);
      addBarredWindow(+HW + 0.04, -1.8, Math.PI / 2);
      addBarredWindow(+HW + 0.04, +1.8, Math.PI / 2);

      // Front red awning + SECURITY & GUN SHOP signs (21745.jpg)
      const awning = addBox(3.4, 0.16, 1.15, fDoorX, 2.92, HD + 0.52, matRed);
      awning.rotation.x = 0.26;
      addBox(0.12, 0.48, 0.12, -HW + 0.35, 3.0, HD + 0.08, matDark); // security cam mount
      const secSign = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.18, 0.32), new THREE.MeshStandardMaterial({ map: createSignTex('SECURITY', '#c93535', '#ffffff'), roughness: 0.4 }));
      secSign.position.set(-1.5, H + 0.95, HD - 0.08); secSign.castShadow = true; group.add(secSign);
      const gunSign = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.56, 0.16), new THREE.MeshStandardMaterial({ map: createSignTex('GUN SHOP', '#f8fafc', '#1f2937', '#c93535'), roughness: 0.35 }));
      gunSign.position.set(2.2, 2.68, HD + 0.12); group.add(gunSign);
      // Side sconces
      [-3.5, 4.1].forEach(sx => addBox(0.22, 0.38, 0.18, sx, 1.95, HD + 0.12, new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfbbf24, emissiveIntensity: 1.2 })));

      // Interactive Front Double Glass Door (hinged)
      const fDoorState = { open: false, progress: 0, label: 'Shop Front Door' };
      const flPiv = new THREE.Group(); flPiv.position.set(fDoorX - fDoorW / 2, 0, HD - WT / 2);
      const frPiv = new THREE.Group(); frPiv.position.set(fDoorX + fDoorW / 2, 0, HD - WT / 2);
      const leafW = fDoorW / 2 - 0.02;
      addBox(leafW, doorH, 0.08, leafW / 2, doorH / 2, 0, matGlass, { parent: flPiv, cast: false });
      addBox(0.09, doorH, 0.12, 0.045, doorH / 2, 0, matRed, { parent: flPiv });
      addBox(0.09, doorH, 0.12, leafW - 0.045, doorH / 2, 0, matRed, { parent: flPiv });
      addBox(leafW, 0.14, 0.12, leafW / 2, 0.07, 0, matRed, { parent: flPiv });
      addBox(leafW, 0.14, 0.12, leafW / 2, doorH - 0.07, 0, matRed, { parent: flPiv });
      addBox(leafW, doorH, 0.08, -leafW / 2, doorH / 2, 0, matGlass, { parent: frPiv, cast: false });
      addBox(0.09, doorH, 0.12, -0.045, doorH / 2, 0, matRed, { parent: frPiv });
      addBox(0.09, doorH, 0.12, -leafW + 0.045, doorH / 2, 0, matRed, { parent: frPiv });
      addBox(leafW, 0.14, 0.12, -leafW / 2, 0.07, 0, matRed, { parent: frPiv });
      addBox(leafW, 0.14, 0.12, -leafW / 2, doorH - 0.07, 0, matRed, { parent: frPiv });
      group.add(flPiv, frPiv);
      const fDoorCol = { minX: fDoorX - fDoorW / 2, maxX: fDoorX + fDoorW / 2, minY: 0, maxY: doorH, minZ: HD - WT, maxZ: HD, active: true };
      colliders.push(fDoorCol);
      doors.push({ state: fDoorState, pos: new THREE.Vector3(fDoorX, 1.3, HD - WT / 2), collider: fDoorCol, apply(p) { flPiv.rotation.y = -p * 1.6; frPiv.rotation.y = p * 1.6; fDoorCol.active = p < 0.6; } });

      // Interactive Back Service Door
      const bDoorState = { open: false, progress: 0, label: 'Rear Service Door' };
      const bPiv = new THREE.Group(); bPiv.position.set(-2.8 - 0.65, 0, -HD + WT / 2);
      addBox(1.26, 2.32, 0.12, 0.63, 1.16, 0, matMetal, { parent: bPiv });
      group.add(bPiv);
      const bDoorCol = { minX: -3.45, maxX: -2.15, minY: 0, maxY: 2.35, minZ: -HD, maxZ: -HD + WT, active: true };
      colliders.push(bDoorCol);
      doors.push({ state: bDoorState, pos: new THREE.Vector3(-2.8, 1.2, -HD + WT / 2), collider: bDoorCol, apply(p) { bPiv.rotation.y = p * 1.55; bDoorCol.active = p < 0.6; } });

      // Roof + AC unit + vent pipe (roofGroup!)
      addBox(W + 0.3, 0.36, D + 0.3, 0, H + 0.18, 0, matDark, { parent: roofGroup });
      addBox(W + 0.3, 0.35, 0.38, 0, H + 0.52, HD - 0.1, matMetal, { parent: roofGroup });
      addBox(W + 0.3, 0.35, 0.38, 0, H + 0.52, -HD + 0.1, matMetal, { parent: roofGroup });
      addBox(0.38, 0.35, D + 0.3, -HW + 0.1, H + 0.52, 0, matMetal, { parent: roofGroup });
      addBox(0.38, 0.35, D + 0.3, +HW - 0.1, H + 0.52, 0, matMetal, { parent: roofGroup });
      // Rooftop AC unit
      addBox(1.85, 1.05, 1.35, -3.5, H + 0.88, -1.5, matMetal, { parent: roofGroup });
      const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 16), matDark);
      fan.rotation.x = Math.PI / 2; fan.position.set(-3.5, H + 0.9, -0.8); roofGroup.add(fan);
      // Vent stack
      const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.1, 12), matMetal);
      vent.position.set(3.8, H + 0.9, -2.5); roofGroup.add(vent);
      group.add(roofGroup);

      // INTERIOR PROPS (21746.jpg)
      // 6 Weapon display pegboards on LEFT wall (-X), each showing 4 real 3D weapon models in a column
      // Only 1 representative pivot per weapon type (row index 1) is registered for shop camera zoom.
      const featuredWeapons = [];
      const boardZs = [-3.65, -2.19, -0.73, 0.73, 2.19, 3.65];
      const rowYs = [2.80, 2.28, 1.76, 1.24];
      const TARGET_LEN = 1.12, TARGET_H = 0.42;
      const wallMountX = -HW + WT + 0.22;
      SHOP_WEAPONS_IDX.forEach((wpIdx, col) => {
        const bz = boardZs[col];
        const wp = WEAPONS[wpIdx];
        addBox(0.12, 2.18, 1.28, -HW + WT + 0.06, 2.02, bz, matDark);
        addBox(0.06, 2.04, 1.18, -HW + WT + 0.13, 2.02, bz, matBox);
        {
          const ry = rowYs[1];
          const pivot = new THREE.Group();
          const wm = buildWeaponMesh(wp, false);
          wm.rotation.y = 0; // weapon length lies along Z, profile faces +X into the shop
          wm.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(wm);
          const size = box.getSize(new THREE.Vector3());
          const center = box.getCenter(new THREE.Vector3());
          const sZ = size.z > 0.001 ? TARGET_LEN / size.z : 1;
          const sY = size.y > 0.001 ? TARGET_H / size.y : 1;
          const ns = Math.min(sZ, sY);
          wm.scale.setScalar(ns);
          wm.position.set(-center.x * ns, -center.y * ns, -center.z * ns);
          pivot.add(wm);
          pivot.position.set(wallMountX, ry, bz);
          group.add(pivot);
          featuredWeapons.push({ pivot, localX: wallMountX, localY: ry, localZ: bz });
        }
      });

      // 3 Glass Display Cases (front-left) with 4 real 3D ammo cartons
      [-3.2, -1.1, 1.0].forEach(cx => {
        addBox(1.85, 0.56, 0.82, cx, 0.28, 0.1, matWood, { collide: true });
        addBox(1.82, 0.48, 0.78, cx, 0.80, 0.1, matGlass, { cast: false });
      });
      const ammoDisplays = [];
      const ammoFactoryMap = {
        '9mm': createAmmo9mm,
        'shotgun': createAmmoShotgun,
        'sniper': createAmmoSniper,
        '556': createAmmo556
      };
      SHOP_AMMO_KEYS.forEach(ammoKey => {
        const meta = AMMO_CATALOG[ammoKey];
        const buildFn = ammoFactoryMap[ammoKey];
        if (!meta || !buildFn) return;
        const baseY = 0.57;
        const pivot = new THREE.Group();
        pivot.position.set(meta.localX, baseY, meta.localZ);
        const ammoMesh = buildFn(THREE);
        ammoMesh.scale.set(1.55, 1.55, 1.55);
        pivot.add(ammoMesh);
        group.add(pivot);

        // Soft glowing pad directly underneath the ammo carton
        const discMat = new THREE.MeshBasicMaterial({
          color: meta.color,
          transparent: true,
          opacity: 0.0,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        const disc = new THREE.Mesh(new THREE.CircleGeometry(0.34, 24), discMat);
        disc.rotation.x = -Math.PI / 2;
        disc.position.set(meta.localX, 0.568, meta.localZ);
        group.add(disc);

        // Soft under-lighting point light directly below the lifted carton
        const ptLight = new THREE.PointLight(meta.color, 0.0, 2.2, 2);
        ptLight.position.set(meta.localX, 0.64, meta.localZ + 0.06);
        group.add(ptLight);

        ammoDisplays.push({
          ammoKey,
          pivot,
          glowLight: ptLight,
          glowDisc: disc,
          localX: meta.localX,
          localY: baseY,
          localZ: meta.localZ
        });
      });
      // L-return counter near front-left wall
      addBox(0.85, 1.02, 2.1, -4.85, 0.51, 3.0, matWood, { collide: true });

      // Back wall Computer Desk + CRT Monitor + Chair + Cork Board + Safe
      addBox(1.85, 0.78, 0.82, -0.6, 0.39, -3.9, matWood, { collide: true });
      addBox(0.56, 0.48, 0.46, -0.95, 1.02, -3.95, matBox);
      addBox(0.42, 0.32, 0.04, -0.95, 1.04, -3.70, matScreen);
      addBox(0.48, 0.10, 0.48, -0.6, 0.48, -3.05, matDark);
      addBox(0.46, 0.52, 0.10, -0.6, 0.76, -2.83, matDark);
      // Cork bulletin board
      addBox(1.45, 0.95, 0.08, -0.6, 2.25, -HD + WT + 0.06, matBox);
      addBox(0.36, 0.42, 0.03, -0.92, 2.32, -HD + WT + 0.11, new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
      addBox(0.32, 0.34, 0.03, -0.32, 2.18, -HD + WT + 0.11, new THREE.MeshStandardMaterial({ color: 0xfde047 }));
      // Safe
      addBox(1.05, 1.18, 0.95, 1.15, 0.59, -3.95, matMetal, { collide: true });

      // 2 Metal Storage Shelves on right-back
      function addShelf(x, z, rotY = 0) {
        const sg = new THREE.Group();
        addBox(0.75, 2.1, 1.9, 0, 1.05, 0, matMetal, { parent: sg });
        [0.45, 1.0, 1.55].forEach(sy => {
          addBox(0.78, 0.06, 1.95, 0, sy, 0, matDark, { parent: sg });
          addBox(0.5, 0.32, 0.52, 0, sy + 0.2, -0.45, matBox, { parent: sg });
          addBox(0.5, 0.32, 0.52, 0, sy + 0.2, +0.42, matOlive, { parent: sg });
        });
        sg.position.set(x, 0, z); sg.rotation.y = rotY; group.add(sg);
        colliders.push({ minX: x - 0.5, maxX: x + 0.5, minY: 0, maxY: 2.1, minZ: z - 1.0, maxZ: z + 1.0 });
      }
      addShelf(3.2, -3.55, Math.PI / 2);
      addShelf(4.8, -0.8, 0);
      addBox(1.0, 1.95, 0.88, 4.9, 0.975, -3.7, matOlive, { collide: true }); // tall cabinet

      // 3 Tactical Vest & Helmet Mannequin Stands — 1 of each color (Civilian Tan, Police Black, Military Olive)
      const armorStands = [];
      const armorStandTiers = ['civilian', 'police', 'military'];
      [2.1, 3.0, 3.9].forEach((vx, idx) => {
        const tierId = armorStandTiers[idx];
        const tier = ARMOR_TIERS[tierId];
        const base = new THREE.Vector3(vx, 0, 3.22);
        addBox(0.42, 0.08, 0.42, base.x, 0.04, base.z, matDark); // floor stand base
        addBox(0.10, 1.25, 0.10, base.x, 0.65, base.z, matDark); // pole
        const standPivot = new THREE.Group();
        standPivot.position.set(base.x, 0.78, base.z);
        const vestAsset = createBodyArmor(THREE, { color: tier.color, trimColor: tier.trim });
        vestAsset.group.scale.set(1.22, 1.08, 1.08);
        // rotate so mag pouches face -Z (toward the shop interior & camera!)
        vestAsset.group.rotation.y = Math.PI;
        standPivot.add(vestAsset.group);
        group.add(standPivot);
        const helm = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), new THREE.MeshStandardMaterial({ color: tier.color, roughness: 0.55 }));
        helm.position.set(base.x, 1.56, base.z); helm.castShadow = true; group.add(helm);
        colliders.push({ minX: base.x - 0.28, maxX: base.x + 0.28, minY: 0, maxY: 1.7, minZ: base.z - 0.28, maxZ: base.z + 0.28 });
        armorStands.push({ pivot: standPivot, tierId, localX: base.x, localY: 1.12, localZ: base.z });
      });

      // Waiting chairs + water cooler near front right door
      [-0.25, 0.45].forEach(wx => {
        addBox(0.46, 0.08, 0.46, wx, 0.45, 3.65, matBox, { collide: true });
        addBox(0.46, 0.52, 0.08, wx, 0.72, 3.85, matBox);
      });
      addBox(0.46, 0.95, 0.46, 1.25, 0.475, 3.7, new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.4 }), { collide: true });
      const jug = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.52, 12), new THREE.MeshStandardMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.78, roughness: 0.18 }));
      jug.position.set(1.25, 1.2, 3.7); group.add(jug);

      // Lights
      const p1 = new THREE.PointLight(0xfff1d6, 1.25, 12, 1.5); p1.position.set(-2.0, 3.2, 0.5); group.add(p1); lights.push(p1);
      const p2 = new THREE.PointLight(0xffdddd, 1.0, 10, 1.5); p2.position.set(2.8, 3.2, -1.0); group.add(p2); lights.push(p2);

      return {
        group, roofGroup, colliders, floorZones, doors, lights, featuredWeapons, armorStands, ammoDisplays,
        spawnPoints: { exteriorFront: new THREE.Vector3(-2.0, 0, 8.8), interiorCenter: new THREE.Vector3(0.5, 0, 2.2) },
        update(dt) {
          doors.forEach(d => {
            const tgt = d.state.open ? 1 : 0;
            if (Math.abs(d.state.progress - tgt) > 0.002) { d.state.progress += (tgt - d.state.progress) * Math.min(1, dt * 7); d.apply(d.state.progress); }
          });
        }
      };
    }
    return createGunShop;
  })();

  const createCommandBunker = (() => {
function makeCanvasTex(w, h, draw, repeatX = 1, repeatY = 1) {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const g = c.getContext('2d');
      draw(g, w, h);
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX, repeatY);
      tex.anisotropy = 4;
      return tex;
    }

    function createConcreteTexture(baseHex, crackAlpha = 0.14) {
      return makeCanvasTex(256, 256, (g, w, h) => {
        g.fillStyle = baseHex;
        g.fillRect(0, 0, w, h);
        // subtle blotches
        for (let i = 0; i < 60; i++) {
          const x = Math.random() * w, y = Math.random() * h;
          const r = 8 + Math.random() * 28;
          g.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
          g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
        }
        // hairline cracks
        g.strokeStyle = `rgba(30,32,36,${crackAlpha})`;
        g.lineWidth = 1.4;
        for (let i = 0; i < 4; i++) {
          let x = Math.random() * w, y = Math.random() * h;
          g.beginPath(); g.moveTo(x, y);
          for (let s = 0; s < 5; s++) {
            x += (Math.random() - 0.5) * 32;
            y += (Math.random() - 0.5) * 28;
            g.lineTo(x, y);
          }
          g.stroke();
        }
      });
    }

    function createFloorTileTexture() {
      return makeCanvasTex(256, 256, (g, w, h) => {
        g.fillStyle = '#4c5157';
        g.fillRect(0, 0, w, h);
        const step = 64;
        for (let y = 0; y < h; y += step) {
          for (let x = 0; x < w; x += step) {
            const shade = ((x + y) / step) % 2 === 0 ? 3 : -3;
            g.fillStyle = `rgb(${76 + shade},${81 + shade},${87 + shade})`;
            g.fillRect(x + 2, y + 2, step - 4, step - 4);
          }
        }
        g.strokeStyle = '#33373c';
        g.lineWidth = 3;
        for (let i = 0; i <= w; i += step) {
          g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke();
          g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke();
        }
      }, 4, 3.5);
    }

    function createHazardTexture() {
      return makeCanvasTex(256, 64, (g, w, h) => {
        g.fillStyle = '#eab308';
        g.fillRect(0, 0, w, h);
        g.fillStyle = '#1f2328';
        for (let x = -64; x < w + 64; x += 48) {
          g.beginPath();
          g.moveTo(x, h);
          g.lineTo(x + 24, h);
          g.lineTo(x + 56, 0);
          g.lineTo(x + 32, 0);
          g.closePath();
          g.fill();
        }
      }, 1, 1);
    }

    function createHelipadTexture() {
      return makeCanvasTex(512, 512, (g, w, h) => {
        g.fillStyle = '#5e6266';
        g.fillRect(0, 0, w, h);
        // subtle concrete seams
        g.strokeStyle = 'rgba(0,0,0,0.18)';
        g.lineWidth = 4;
        for (let i = 1; i < 4; i++) {
          g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, h); g.stroke();
          g.beginPath(); g.moveTo(0, i * h / 4); g.lineTo(w, i * h / 4); g.stroke();
        }
        // outer yellow circle
        g.strokeStyle = '#e5b93a';
        g.lineWidth = 22;
        g.beginPath();
        g.arc(w / 2, h / 2, 168, 0, Math.PI * 2);
        g.stroke();
        // bold H
        g.fillStyle = '#e5b93a';
        g.fillRect(w / 2 - 78, h / 2 - 96, 36, 192);
        g.fillRect(w / 2 + 42, h / 2 - 96, 36, 192);
        g.fillRect(w / 2 - 50, h / 2 - 18, 100, 36);
      }, 1, 1);
    }

    function createHoloMapTexture() {
      return makeCanvasTex(512, 320, (g, w, h) => {
        const bg = g.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, '#092c34');
        bg.addColorStop(0.5, '#0c434d');
        bg.addColorStop(1, '#082730');
        g.fillStyle = bg;
        g.fillRect(0, 0, w, h);

        // Tactical grid
        g.strokeStyle = 'rgba(94, 234, 212, 0.22)';
        g.lineWidth = 1.5;
        for (let x = 0; x <= w; x += 32) {
          g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke();
        }
        for (let y = 0; y <= h; y += 32) {
          g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
        }

        // Map routes
        g.strokeStyle = '#5eead4';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(58, 220); g.lineTo(175, 190); g.lineTo(260, 128); g.lineTo(395, 150); g.lineTo(455, 86);
        g.moveTo(175, 190); g.lineTo(165, 92); g.lineTo(280, 74);
        g.stroke();

        // Sector blocks (warm amber highlights matching 21748.jpg)
        g.fillStyle = 'rgba(251, 191, 36, 0.28)';
        g.strokeStyle = '#fbbf24';
        g.lineWidth = 2.5;
        const blocks = [
          [74, 158, 64, 44], [218, 108, 72, 46], [336, 178, 86, 48], [136, 62, 58, 36]
        ];
        blocks.forEach(([x, y, bw, bh]) => { g.fillRect(x, y, bw, bh); g.strokeRect(x, y, bw, bh); });

        // Nodes
        const nodes = [[58,220],[175,190],[260,128],[395,150],[455,86],[165,92]];
        nodes.forEach(([nx, ny]) => {
          g.fillStyle = '#99f6e4';
          g.beginPath(); g.arc(nx, ny, 5, 0, Math.PI * 2); g.fill();
          g.strokeStyle = 'rgba(153,246,228,0.45)';
          g.beginPath(); g.arc(nx, ny, 12, 0, Math.PI * 2); g.stroke();
        });
      }, 1, 1);
    }

    function createServerFrontTexture() {
      return makeCanvasTex(128, 256, (g, w, h) => {
        g.fillStyle = '#26292e';
        g.fillRect(0, 0, w, h);
        for (let y = 14; y < h - 14; y += 22) {
          g.fillStyle = '#1b1d21';
          g.fillRect(10, y, w - 20, 16);
          // amber / green / cyan LEDs
          g.fillStyle = y % 44 === 0 ? '#f59e0b' : '#fbbf24';
          g.fillRect(18, y + 6, 8, 4);
          g.fillRect(30, y + 6, 5, 4);
          g.fillStyle = (y / 22) % 3 === 0 ? '#34d399' : '#f59e0b';
          g.fillRect(92, y + 6, 12, 4);
          g.fillStyle = '#38bdf8';
          if ((y / 22) % 4 === 1) g.fillRect(76, y + 6, 10, 4);
        }
      }, 1, 1);
    }

    function createRugTexture() {
      return makeCanvasTex(256, 256, (g, w, h) => {
        g.fillStyle = '#5f6368';
        g.fillRect(0, 0, w, h);
        g.strokeStyle = '#7c8187';
        g.lineWidth = 8;
        g.strokeRect(14, 14, w - 28, h - 28);
        g.strokeStyle = '#4a4e54';
        g.lineWidth = 5;
        g.beginPath();
        g.moveTo(w / 2, 34); g.lineTo(w - 34, h / 2); g.lineTo(w / 2, h - 34); g.lineTo(34, h / 2); g.closePath();
        g.stroke();
        g.beginPath();
        g.moveTo(w / 2, 72); g.lineTo(w - 72, h / 2); g.lineTo(w / 2, h - 72); g.lineTo(72, h / 2); g.closePath();
        g.stroke();
      }, 1, 1);
    }

    // =========================================================================
    // MODULAR PLUG-AND-PLAY BUILDING FACTORY: createCommandBunker(THREE)
    // Returns: { group, roofGroup, colliders, floorZones, doors, lights,
    //            spawnPoints, update(dt, time) }
    // Parity reference: 21747.jpg (Exterior) + 21748.jpg (Interior)
    // Unit scale: 1 unit = 1 meter | Outer Footprint: 14m (X) x 12m (Z)
    // =========================================================================
    function createCommandBunker(THREE) {
      const W = 14.0;      // X width
      const D = 12.0;      // Z depth
      const H = 4.2;       // Interior wall height
      const WT = 0.55;     // Wall thickness
      const HW = W / 2;    // 7.0
      const HD = D / 2;    // 6.0

      const group = new THREE.Group();
      group.name = 'CommandBunkerHQ';

      const roofGroup = new THREE.Group();
      roofGroup.name = 'BunkerRoofGroup';

      const colliders = [];    // Static AABB: { minX, maxX, minY, maxY, minZ, maxZ, activeRef? }
      const floorZones = [];   // Elevated walkable surfaces: { minX, maxX, minZ, maxZ, topY, isSlope?, dir?, startY?, endY? }
      const doors = [];        // Interactive doors
      const lights = [];       // Interior emissive/point lights
      const holoParts = [];

      // Shared materials (cached for low Draw Call / state switch overhead)
      const matExtWall = new THREE.MeshStandardMaterial({
        map: createConcreteTexture('#707476', 0.16), roughness: 0.88, metalness: 0.08
      });
      const matIntWall = new THREE.MeshStandardMaterial({
        map: createConcreteTexture('#8a8e91', 0.10), roughness: 0.82, metalness: 0.05
      });
      const matPillar = new THREE.MeshStandardMaterial({
        map: createConcreteTexture('#818588', 0.12), roughness: 0.80, metalness: 0.06
      });
      const matFloor = new THREE.MeshStandardMaterial({
        map: createFloorTileTexture(), roughness: 0.72, metalness: 0.12
      });
      const matDarkMetal = new THREE.MeshStandardMaterial({
        color: 0x35393e, roughness: 0.45, metalness: 0.55
      });
      const matLightMetal = new THREE.MeshStandardMaterial({
        color: 0x6b7075, roughness: 0.4, metalness: 0.5
      });
      const matWoodDark = new THREE.MeshStandardMaterial({
        color: 0x4b423c, roughness: 0.68, metalness: 0.05
      });
      const matAmberEmissive = new THREE.MeshStandardMaterial({
        color: 0xffb347, emissive: 0xff9a1f, emissiveIntensity: 1.8, roughness: 0.25
      });
      const matHazard = new THREE.MeshStandardMaterial({
        map: createHazardTexture(), roughness: 0.7, metalness: 0.1
      });
      const matOliveCrate = new THREE.MeshStandardMaterial({
        color: 0x5c6348, roughness: 0.76, metalness: 0.08
      });
      const matSofaRed = new THREE.MeshStandardMaterial({
        color: 0x7b3333, roughness: 0.88, metalness: 0.02
      });
      const _holoMapTex = createHoloMapTexture();
      const matCyanScreen = new THREE.MeshStandardMaterial({
        map: _holoMapTex, emissive: 0x2dd4bf, emissiveMap: _holoMapTex,
        emissiveIntensity: 1.25, roughness: 0.2, metalness: 0.1
      });
      const matAmberScreen = new THREE.MeshStandardMaterial({
        color: 0xd99532, emissive: 0xf59e0b, emissiveIntensity: 1.1, roughness: 0.25
      });
      const _serverFrontTex = createServerFrontTexture();
      const matServerFront = new THREE.MeshStandardMaterial({
        map: _serverFrontTex, emissive: 0xf59e0b, emissiveMap: _serverFrontTex,
        emissiveIntensity: 0.9, roughness: 0.45, metalness: 0.4
      });
      const matVault = new THREE.MeshStandardMaterial({
        color: 0x5a5f64, roughness: 0.42, metalness: 0.62
      });

      function addBox(w, h, d, x, y, z, mat, opts = {}) {
        const mesh = new THREE.Mesh(_getCachedBoxGeo(w, h, d), mat);
        mesh.position.set(x, y, z);
        mesh.castShadow = opts.cast !== false;
        mesh.receiveShadow = opts.recv !== false;
        const parent = opts.parent || group;
        parent.add(mesh);
        if (opts.collide) {
          colliders.push({
            minX: x - w / 2, maxX: x + w / 2,
            minY: y - h / 2, maxY: y + h / 2,
            minZ: z - d / 2, maxZ: z + d / 2,
            ref: opts.colliderRef || null
          });
        }
        return mesh;
      }

      // -----------------------------------------------------------------------
      // 1. BASE SLAB & INTERIOR FLOOR
      // -----------------------------------------------------------------------
      addBox(W + 0.6, 0.24, D + 0.6, 0, -0.12, 0, matExtWall, { cast: false });
      const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(W - WT * 2 + 0.2, D - WT * 2 + 0.2), matFloor);
      floorMesh.rotation.x = -Math.PI / 2;
      floorMesh.position.y = 0.005;
      floorMesh.receiveShadow = true;
      group.add(floorMesh);

      // Front exterior concrete ramp/step (21747.jpg FRONT VIEW)
      addBox(3.4, 0.14, 0.95, 0, 0.07, HD + 0.45, matPillar);
      // Back exterior service steps (21747.jpg BACK VIEW)
      addBox(2.2, 0.14, 0.85, 0, 0.07, -HD - 0.42, matPillar);
      addBox(2.0, 0.24, 0.50, 0, 0.12, -HD - 0.25, matPillar);
      floorZones.push({ minX: -1.7, maxX: 1.7, minZ: HD, maxZ: HD + 0.95, topY: 0.10 });
      floorZones.push({ minX: -1.1, maxX: 1.1, minZ: -HD - 0.85, maxZ: -HD, topY: 0.12 });

      // Hazard floor strips at both doors (21748.jpg)
      const hazFront = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.46), matHazard);
      hazFront.rotation.x = -Math.PI / 2; hazFront.position.set(0, 0.012, HD - WT - 0.35);
      group.add(hazFront);
      const hazBack = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.42), matHazard);
      hazBack.rotation.x = -Math.PI / 2; hazBack.position.set(0, 0.012, -HD + WT + 0.32);
      group.add(hazBack);

      // -----------------------------------------------------------------------
      // 2. OUTER WALLS WITH REAL DOOR OPENINGS (Front +Z, Back -Z)
      // -----------------------------------------------------------------------
      const frontDoorW = 2.6, doorH = 2.7;
      const frontSideW = (W - frontDoorW) / 2;
      // Front wall left & right segments + lintel above door
      addBox(frontSideW, H, WT, -(frontDoorW / 2 + frontSideW / 2), H / 2, HD - WT / 2, matExtWall, { collide: true });
      addBox(frontSideW, H, WT, +(frontDoorW / 2 + frontSideW / 2), H / 2, HD - WT / 2, matExtWall, { collide: true });
      addBox(frontDoorW, H - doorH, WT, 0, doorH + (H - doorH) / 2, HD - WT / 2, matExtWall, { collide: true });

      // Back wall with centered service door opening (1.5m wide)
      const backDoorW = 1.5, backDoorH = 2.45;
      const backSideW = (W - backDoorW) / 2;
      addBox(backSideW, H, WT, -(backDoorW / 2 + backSideW / 2), H / 2, -HD + WT / 2, matExtWall, { collide: true });
      addBox(backSideW, H, WT, +(backDoorW / 2 + backSideW / 2), H / 2, -HD + WT / 2, matExtWall, { collide: true });
      addBox(backDoorW, H - backDoorH, WT, 0, backDoorH + (H - backDoorH) / 2, -HD + WT / 2, matExtWall, { collide: true });

      // Left (-X) & Right (+X) solid walls
      addBox(WT, H, D, -HW + WT / 2, H / 2, 0, matExtWall, { collide: true });
      addBox(WT, H, D, +HW - WT / 2, H / 2, 0, matExtWall, { collide: true });

      // Subtle inner wall liners for crisp bright bunker interior (matching 21748.jpg)
      const iOff = WT + 0.015;
      addBox(frontSideW - 0.1, H - 0.2, 0.04, -(frontDoorW / 2 + frontSideW / 2), H / 2, HD - iOff, matIntWall, { cast: false });
      addBox(frontSideW - 0.1, H - 0.2, 0.04, +(frontDoorW / 2 + frontSideW / 2), H / 2, HD - iOff, matIntWall, { cast: false });
      addBox(backSideW - 0.1, H - 0.2, 0.04, -(backDoorW / 2 + backSideW / 2), H / 2, -HD + iOff, matIntWall, { cast: false });
      addBox(backSideW - 0.1, H - 0.2, 0.04, +(backDoorW / 2 + backSideW / 2), H / 2, -HD + iOff, matIntWall, { cast: false });
      addBox(0.04, H - 0.2, D - WT * 2, -HW + iOff, H / 2, 0, matIntWall, { cast: false });
      addBox(0.04, H - 0.2, D - WT * 2, +HW - iOff, H / 2, 0, matIntWall, { cast: false });

      // -----------------------------------------------------------------------
      // 3. REINFORCED CORNER PILASTERS & MID-WALL COLUMNS (21747 + 21748)
      // -----------------------------------------------------------------------
      const corners = [
        [-HW + 0.18, -HD + 0.18], [+HW - 0.18, -HD + 0.18],
        [-HW + 0.18, +HD - 0.18], [+HW - 0.18, +HD - 0.18]
      ];
      corners.forEach(([cx, cz]) => {
        addBox(1.15, H + 0.25, 1.15, cx, (H + 0.25) / 2, cz, matPillar);
        addBox(1.30, 0.35, 1.30, cx, 0.175, cz, matPillar);
      });
      // Mid-wall pilasters (front/back)
      [-3.7, 3.7].forEach(px => {
        addBox(0.85, H + 0.1, 0.85, px, (H + 0.1) / 2, HD - 0.2, matPillar);
        addBox(0.85, H + 0.1, 0.85, px, (H + 0.1) / 2, -HD + 0.2, matPillar);
      });
      // Mid-wall pilasters (left/right)
      [-2.1, 2.1].forEach(pz => {
        addBox(0.85, H + 0.1, 0.85, -HW + 0.2, (H + 0.1) / 2, pz, matPillar);
        addBox(0.85, H + 0.1, 0.85, +HW - 0.2, (H + 0.1) / 2, pz, matPillar);
      });

      // -----------------------------------------------------------------------
      // 4. EXTERIOR DETAILS FROM 21747.jpg (slits, keypad, AC unit, conduits)
      // -----------------------------------------------------------------------
      // Front security keypad (right of blast door)
      addBox(0.42, 0.56, 0.14, 2.1, 1.48, HD + 0.08, matDarkMetal);
      addBox(0.24, 0.14, 0.04, 2.1, 1.62, HD + 0.16, matAmberScreen);
      // Front blast frame + top amber sign bar
      addBox(0.32, doorH + 0.35, 0.42, -frontDoorW / 2 - 0.16, (doorH + 0.35) / 2, HD + 0.06, matDarkMetal);
      addBox(0.32, doorH + 0.35, 0.42, +frontDoorW / 2 + 0.16, (doorH + 0.35) / 2, HD + 0.06, matDarkMetal);
      addBox(frontDoorW + 0.64, 0.36, 0.46, 0, doorH + 0.22, HD + 0.06, matDarkMetal);
      addBox(1.1, 0.14, 0.06, 0, doorH + 0.22, HD + 0.30, matAmberEmissive, { cast: false });

      // Back exterior AC/generator unit (21747.jpg BACK VIEW left = +X)
      addBox(1.15, 1.35, 0.68, 2.6, 0.675, -HD - 0.36, matLightMetal, { collide: true });
      addBox(0.85, 0.9, 0.06, 2.6, 0.72, -HD - 0.71, matDarkMetal);
      // Back service pipes
      addBox(0.08, 3.2, 0.08, 2.1, 1.8, -HD - 0.08, matLightMetal);
      addBox(0.08, 3.0, 0.08, -1.8, 1.7, -HD - 0.08, matLightMetal);
      addBox(1.2, 0.08, 0.08, -1.2, 1.65, -HD - 0.08, matLightMetal);

      // Side slit windows (exterior recessed dark strips)
      [-2.1, 2.1].forEach(sz => {
        // left slit
        addBox(0.12, 0.32, 1.35, -HW - 0.02, 2.72, sz === 0 ? 0 : sz > 0 ? 4.0 : -4.0, matDarkMetal);
        // right slit
        addBox(0.12, 0.32, 1.35, +HW + 0.02, 2.72, sz > 0 ? 4.0 : -4.0, matDarkMetal);
      });
      // Right exterior electrical junction boxes & pipes (21747.jpg RIGHT SIDE VIEW)
      addBox(0.28, 0.68, 0.52, HW + 0.14, 1.15, -3.5, matLightMetal);
      addBox(0.28, 0.68, 0.52, HW + 0.14, 1.15, -2.6, matLightMetal);
      addBox(0.08, 2.3, 0.08, HW + 0.08, 2.3, -3.5, matDarkMetal);
      addBox(0.08, 2.3, 0.08, HW + 0.08, 2.3, -2.6, matDarkMetal);

      // Horizontal glowing amber light strips (EXTERIOR & INTERIOR!)
      const stripY = 2.68;
      // Front exterior amber strips
      addBox(4.0, 0.14, 0.06, -4.6, stripY - 0.6, HD + 0.03, matAmberEmissive, { cast: false });
      addBox(4.0, 0.14, 0.06, +4.6, stripY - 0.6, HD + 0.03, matAmberEmissive, { cast: false });
      // Back exterior amber strip
      addBox(W - 1.6, 0.14, 0.06, 0, stripY - 0.6, -HD - 0.03, matAmberEmissive, { cast: false });
      // Left & Right exterior amber strips
      addBox(0.06, 0.14, D - 1.6, -HW - 0.03, stripY - 0.6, 0, matAmberEmissive, { cast: false });
      addBox(0.06, 0.14, D - 1.6, +HW + 0.03, stripY - 0.6, 0, matAmberEmissive, { cast: false });

      // Interior amber light strips inside dark recessed channel (21748.jpg!)
      function addIntLightBand(w, d, x, z) {
        addBox(w, 0.42, d, x, stripY, z, matDarkMetal, { cast: false });
        addBox(w - (w > d ? 0.06 : 0), 0.13, d - (d > w ? 0.06 : 0), x, stripY, z, matAmberEmissive, { cast: false });
      }
      addIntLightBand(W - WT * 2 - 0.3, 0.08, 0, -HD + iOff + 0.04);
      addIntLightBand(W - WT * 2 - 0.3, 0.08, 0, +HD - iOff - 0.04);
      addIntLightBand(0.08, D - WT * 2 - 0.3, -HW + iOff + 0.04, 0);
      addIntLightBand(0.08, D - WT * 2 - 0.3, +HW - iOff - 0.04, 0);

      // -----------------------------------------------------------------------
      // 5. INTERACTIVE DOORS (with dynamic collider toggle)
      // -----------------------------------------------------------------------
      // Front Dual Sliding Blast Doors
      const frontDoorState = { open: false, progress: 0, label: 'Main Bunker Door' };
      const fLeft = new THREE.Group();
      const fRight = new THREE.Group();
      const fLeafW = frontDoorW / 2 - 0.03;
      const fLeafL = addBox(fLeafW, doorH, 0.22, -fLeafW / 2 - 0.015, doorH / 2, 0, matLightMetal, { parent: fLeft });
      const fLeafR = addBox(fLeafW, doorH, 0.22, +fLeafW / 2 + 0.015, doorH / 2, 0, matLightMetal, { parent: fRight });
      // door glass slits & hazard trim
      addBox(0.18, 0.72, 0.25, -fLeafW * 0.45, 1.55, 0, matDarkMetal, { parent: fLeft, cast: false });
      addBox(0.18, 0.72, 0.25, +fLeafW * 0.45, 1.55, 0, matDarkMetal, { parent: fRight, cast: false });
      addBox(fLeafW - 0.08, 0.16, 0.25, -fLeafW / 2 - 0.015, 0.92, 0, matHazard, { parent: fLeft, cast: false });
      addBox(fLeafW - 0.08, 0.16, 0.25, +fLeafW / 2 + 0.015, 0.92, 0, matHazard, { parent: fRight, cast: false });
      fLeft.position.set(0, 0, HD - WT / 2);
      fRight.position.set(0, 0, HD - WT / 2);
      group.add(fLeft, fRight);

      const frontDoorCollider = {
        minX: -frontDoorW / 2, maxX: frontDoorW / 2, minY: 0, maxY: doorH,
        minZ: HD - WT, maxZ: HD, active: true
      };
      colliders.push(frontDoorCollider);
      doors.push({
        state: frontDoorState,
        pos: new THREE.Vector3(0, 1.4, HD - WT / 2),
        collider: frontDoorCollider,
        apply(p) {
          const slide = p * (fLeafW * 0.92);
          fLeft.position.x = -slide;
          fRight.position.x = +slide;
          frontDoorCollider.active = p < 0.65;
        }
      });

      // Back Hinged Service / Emergency Exit Door with push bar
      const backDoorState = { open: false, progress: 0, label: 'Emergency Exit Door' };
      const bPivot = new THREE.Group();
      bPivot.position.set(-backDoorW / 2, 0, -HD + WT / 2);
      addBox(backDoorW - 0.04, backDoorH, 0.14, backDoorW / 2, backDoorH / 2, 0, matLightMetal, { parent: bPivot });
      // metallic push bar inside
      addBox(backDoorW * 0.72, 0.09, 0.12, backDoorW / 2, 1.05, 0.14, new THREE.MeshStandardMaterial({ color: 0xb5bcc4, metalness: 0.75, roughness: 0.3 }), { parent: bPivot, cast: false });
      group.add(bPivot);
      // emergency exit wall keypad next to back door
      addBox(0.24, 0.36, 0.08, 1.15, 1.35, -HD + iOff + 0.06, matDarkMetal);
      addBox(0.10, 0.10, 0.04, 1.15, 1.42, -HD + iOff + 0.11, new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 1.5 }));

      const backDoorCollider = {
        minX: -backDoorW / 2, maxX: backDoorW / 2, minY: 0, maxY: backDoorH,
        minZ: -HD, maxZ: -HD + WT, active: true
      };
      colliders.push(backDoorCollider);
      doors.push({
        state: backDoorState,
        pos: new THREE.Vector3(0, 1.3, -HD + WT / 2),
        collider: backDoorCollider,
        apply(p) {
          bPivot.rotation.y = p * (Math.PI * 0.56);
          backDoorCollider.active = p < 0.65;
        }
      });

      // -----------------------------------------------------------------------
      // 6. ROOF & HELIPAD ("H") + COMMS ANTENNAS (placed inside roofGroup!)
      // -----------------------------------------------------------------------
      addBox(W + 0.4, 0.42, D + 0.4, 0, H + 0.21, 0, matExtWall, { parent: roofGroup, recv: true });
      // Parapet rim around roof edge
      const pH = 0.52, pT = 0.48;
      addBox(W + 0.4, pH, pT, 0, H + 0.42 + pH / 2, HD - 0.05, matPillar, { parent: roofGroup });
      addBox(W + 0.4, pH, pT, 0, H + 0.42 + pH / 2, -HD + 0.05, matPillar, { parent: roofGroup });
      addBox(pT, pH, D + 0.4, -HW + 0.05, H + 0.42 + pH / 2, 0, matPillar, { parent: roofGroup });
      addBox(pT, pH, D + 0.4, +HW - 0.05, H + 0.42 + pH / 2, 0, matPillar, { parent: roofGroup });
      // Helipad painted deck
      const heliDeck = new THREE.Mesh(
        new THREE.PlaneGeometry(W - 1.6, D - 1.6),
        new THREE.MeshStandardMaterial({ map: createHelipadTexture(), roughness: 0.85, metalness: 0.05 })
      );
      heliDeck.rotation.x = -Math.PI / 2;
      heliDeck.position.set(0, H + 0.435, 0);
      heliDeck.receiveShadow = true;
      roofGroup.add(heliDeck);

      // Communications antennas on back-left corner (21747.jpg exact match!)
      const antBase = new THREE.Vector3(-4.8, H + 0.42, -4.1);
      addBox(0.95, 0.28, 0.95, antBase.x, antBase.y + 0.14, antBase.z, matDarkMetal, { parent: roofGroup });
      const mast1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 3.6, 10), matDarkMetal);
      mast1.position.set(antBase.x - 0.2, antBase.y + 1.9, antBase.z - 0.1);
      mast1.castShadow = true;
      roofGroup.add(mast1);
      const mast2 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.065, 2.2, 10), matDarkMetal);
      mast2.position.set(antBase.x + 0.24, antBase.y + 1.2, antBase.z + 0.16);
      mast2.castShadow = true;
      roofGroup.add(mast2);
      // blinking red beacon at top of tall antenna
      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0xff4444 })
      );
      beacon.position.set(antBase.x - 0.2, antBase.y + 3.74, antBase.z - 0.1);
      roofGroup.add(beacon);
      holoParts.push({ type: 'beacon', mesh: beacon });

      group.add(roofGroup);

      // -----------------------------------------------------------------------
      // 7. INTERIOR STRUCTURAL COLUMNS (21748.jpg)
      // -----------------------------------------------------------------------
      [[-2.5, 2.1], [2.5, 2.1]].forEach(([cx, cz]) => {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, H, 8), matPillar);
        col.position.set(cx, H / 2, cz);
        col.castShadow = true; col.receiveShadow = true;
        group.add(col);
        addBox(0.95, 0.24, 0.95, cx, 0.12, cz, matPillar);
        colliders.push({ minX: cx - 0.46, maxX: cx + 0.46, minY: 0, maxY: H, minZ: cz - 0.46, maxZ: cz + 0.46 });
      });

      // -----------------------------------------------------------------------
      // 8. CENTERPIECE: HOLOGRAPHIC TACTICAL MAP TABLE (21748.jpg)
      // -----------------------------------------------------------------------
      const holoGroup = new THREE.Group();
      holoGroup.position.set(0, 0, 0);
      addBox(2.2, 0.18, 1.35, 0, 0.09, 0, matDarkMetal, { parent: holoGroup });
      addBox(1.85, 0.56, 1.0, 0, 0.44, 0, matDarkMetal, { parent: holoGroup });
      addBox(2.95, 0.18, 1.82, 0, 0.81, 0, matLightMetal, { parent: holoGroup });
      // glowing teal display top
      const holoScreen = new THREE.Mesh(new THREE.PlaneGeometry(2.58, 1.48), matCyanScreen);
      holoScreen.rotation.x = -Math.PI / 2;
      holoScreen.position.y = 0.91;
      holoGroup.add(holoScreen);
      // subtle hovering holographic ring & wireframe cube
      const holoRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.58, 0.02, 8, 32),
        new THREE.MeshBasicMaterial({ color: 0x5eead4, transparent: true, opacity: 0.55 })
      );
      holoRing.rotation.x = -Math.PI / 2;
      holoRing.position.y = 1.24;
      holoGroup.add(holoRing);
      holoParts.push({ type: 'spin', mesh: holoRing });
      const holoNode = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.18, 0),
        new THREE.MeshBasicMaterial({ color: 0xfbbf24, wireframe: true, transparent: true, opacity: 0.72 })
      );
      holoNode.position.y = 1.38;
      holoGroup.add(holoNode);
      holoParts.push({ type: 'bob', mesh: holoNode });
      group.add(holoGroup);
      colliders.push({ minX: -1.5, maxX: 1.5, minY: 0, maxY: 0.98, minZ: -0.95, maxZ: 0.95 });

      // 4 Stools around holo table
      [[-0.78, -1.25], [0.78, -1.25], [-0.78, 1.25], [0.78, 1.25]].forEach(([sx, sz]) => {
        addBox(0.46, 0.08, 0.46, sx, 0.52, sz, matLightMetal);
        addBox(0.08, 0.5, 0.08, sx - 0.16, 0.25, sz - 0.16, matDarkMetal);
        addBox(0.08, 0.5, 0.08, sx + 0.16, 0.25, sz - 0.16, matDarkMetal);
        addBox(0.08, 0.5, 0.08, sx - 0.16, 0.25, sz + 0.16, matDarkMetal);
        addBox(0.08, 0.5, 0.08, sx + 0.16, 0.25, sz + 0.16, matDarkMetal);
      });

      // -----------------------------------------------------------------------
      // 9. RAISED COMMAND PLATFORM (Back-Right Quadrant, walkable steps!)
      // -----------------------------------------------------------------------
      const platH = 0.42;
      addBox(4.8, platH, 3.6, 3.85, platH / 2, -3.55, matDarkMetal);
      // 2 front steps along +Z edge of platform
      addBox(2.0, 0.14, 0.34, 3.85, 0.07, -1.58, matLightMetal);
      addBox(2.0, 0.28, 0.34, 3.85, 0.14, -1.85, matLightMetal);
      floorZones.push({ minX: 1.45, maxX: 6.25, minZ: -5.35, maxZ: -1.75, topY: platH });
      floorZones.push({ minX: 2.8, maxX: 4.9, minZ: -1.75, maxZ: -1.40, topY: 0.20 });

      // Command Desk on platform
      addBox(2.6, 0.86, 0.92, 3.85, platH + 0.43, -3.0, matWoodDark, { collide: true });
      addBox(2.74, 0.08, 1.04, 3.85, platH + 0.88, -3.0, matDarkMetal);
      // Dual glowing amber command monitors
      [-0.56, 0.56].forEach(mx => {
        const mon = addBox(0.76, 0.48, 0.06, 3.85 + mx, platH + 1.24, -3.05, matDarkMetal);
        addBox(0.68, 0.40, 0.03, 3.85 + mx, platH + 1.24, -3.09, matAmberScreen);
        addBox(0.12, 0.2, 0.12, 3.85 + mx, platH + 1.0, -3.05, matDarkMetal);
        mon.rotation.y = mx < 0 ? 0.16 : -0.16;
      });

      // Executive Command Chair
      addBox(0.78, 0.18, 0.72, 3.85, platH + 0.52, -4.18, matWoodDark, { collide: true });
      addBox(0.78, 1.08, 0.18, 3.85, platH + 1.06, -4.48, matWoodDark);
      addBox(0.12, 0.34, 0.12, 3.85, platH + 0.22, -4.18, matDarkMetal);
      addBox(0.66, 0.08, 0.66, 3.85, platH + 0.04, -4.18, matDarkMetal);

      // Standing angled Kiosk/Terminal (right of chair)
      addBox(0.56, 1.12, 0.48, 5.55, platH + 0.56, -4.25, matLightMetal, { collide: true });
      const kioskHead = addBox(0.62, 0.44, 0.42, 5.55, platH + 1.24, -4.18, matDarkMetal);
      kioskHead.rotation.x = 0.52;
      const kioskScreen = addBox(0.46, 0.32, 0.04, 5.55, platH + 1.27, -3.97, matAmberScreen);
      kioskScreen.rotation.x = 0.52;

      // Grey filing cabinet (back-left of platform)
      addBox(0.76, 1.38, 0.64, 2.0, platH + 0.69, -4.95, matLightMetal, { collide: true });

      // -----------------------------------------------------------------------
      // 10. LOUNGE AREA (Front-Right Quadrant, 21748.jpg)
      // -----------------------------------------------------------------------
      const rug = new THREE.Mesh(
        new THREE.PlaneGeometry(3.8, 2.7),
        new THREE.MeshStandardMaterial({ map: createRugTexture(), roughness: 0.95 })
      );
      rug.rotation.x = -Math.PI / 2;
      rug.position.set(4.0, 0.015, 2.45);
      rug.receiveShadow = true;
      group.add(rug);

      function addSofa(x, z, rotY) {
        const s = new THREE.Group();
        addBox(2.1, 0.42, 0.82, 0, 0.21, 0, matSofaRed, { parent: s });
        addBox(2.1, 0.52, 0.22, 0, 0.62, -0.32, matSofaRed, { parent: s });
        addBox(0.22, 0.34, 0.82, -0.94, 0.52, 0, matSofaRed, { parent: s });
        addBox(0.22, 0.34, 0.82, +0.94, 0.52, 0, matSofaRed, { parent: s });
        s.position.set(x, 0, z);
        s.rotation.y = rotY;
        group.add(s);
        colliders.push({ minX: x - 1.05, maxX: x + 1.05, minY: 0, maxY: 0.88, minZ: z - 0.44, maxZ: z + 0.44 });
      }
      addSofa(4.0, 1.38, 0);
      addSofa(4.0, 3.52, Math.PI);
      // Coffee table
      addBox(1.55, 0.38, 0.72, 4.0, 0.19, 2.45, matWoodDark, { collide: true });

      // -----------------------------------------------------------------------
      // 11. LEFT WALL: SERVER RACKS, WEAPON RACK, WORKSTATION (21748.jpg)
      // -----------------------------------------------------------------------
      // 2 Server racks
      [-2.3, -3.45].forEach(sz => {
        addBox(0.88, 2.18, 0.92, -5.85, 1.09, sz, matDarkMetal, { collide: true });
        addBox(0.04, 1.98, 0.78, -5.40, 1.09, sz, matServerFront, { cast: false });
      });

      // Weapon rack with 3 stylized rifles
      addBox(0.62, 1.48, 1.72, -6.02, 0.74, -0.15, matWoodDark, { collide: true });
      [-0.68, -0.15, 0.38].forEach(rz => {
        const rifle = new THREE.Group();
        addBox(0.08, 1.18, 0.08, 0, 0.62, 0, matDarkMetal, { parent: rifle });
        addBox(0.11, 0.42, 0.10, -0.02, 0.35, 0, matWoodDark, { parent: rifle });
        rifle.position.set(-5.78, 0.12, rz);
        rifle.rotation.z = 0.22;
        group.add(rifle);
      });

      // Small workstation desk helper
      function addWorkstation(x, z, rotY) {
        const ws = new THREE.Group();
        addBox(1.45, 0.76, 0.72, 0, 0.38, 0, matWoodDark, { parent: ws });
        // Monitor (amber glowing)
        addBox(0.62, 0.40, 0.06, 0.05, 1.08, -0.18, matDarkMetal, { parent: ws });
        addBox(0.54, 0.32, 0.03, 0.05, 1.08, -0.14, matAmberScreen, { parent: ws });
        addBox(0.1, 0.16, 0.1, 0.05, 0.84, -0.18, matDarkMetal, { parent: ws });
        // Keyboard + PC tower
        addBox(0.46, 0.04, 0.18, 0.05, 0.78, 0.14, matDarkMetal, { parent: ws });
        addBox(0.24, 0.48, 0.46, -0.52, 1.0, -0.04, matDarkMetal, { parent: ws });
        // Office chair
        addBox(0.48, 0.1, 0.48, 0.05, 0.48, 0.68, matDarkMetal, { parent: ws });
        addBox(0.46, 0.52, 0.1, 0.05, 0.76, 0.90, matDarkMetal, { parent: ws });
        addBox(0.08, 0.44, 0.08, 0.05, 0.22, 0.68, matDarkMetal, { parent: ws });
        ws.position.set(x, 0, z);
        ws.rotation.y = rotY;
        group.add(ws);
        colliders.push({ minX: x - 0.78, maxX: x + 0.78, minY: 0, maxY: 1.3, minZ: z - 0.45, maxZ: z + 0.45 });
      }
      addWorkstation(-5.85, 2.75, Math.PI / 2);
      addWorkstation(2.45, 4.92, Math.PI);

      // 2 compact filing cabinets near front-right workstation
      addBox(0.56, 0.92, 0.56, 4.35, 0.46, 4.95, matLightMetal, { collide: true });
      addBox(0.56, 0.92, 0.56, 4.98, 0.46, 4.95, matLightMetal, { collide: true });

      // -----------------------------------------------------------------------
      // 12. RIGHT WALL: HEAVY VAULT SAFE & OLIVE MILITARY CRATES (21748.jpg)
      // -----------------------------------------------------------------------
      // Vault Safe
      addBox(1.18, 1.48, 1.15, 5.75, 0.74, -0.35, matVault, { collide: true });
      const wheel = new THREE.Mesh(
        new THREE.TorusGeometry(0.18, 0.032, 8, 18),
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.25 })
      );
      wheel.rotation.y = Math.PI / 2;
      wheel.position.set(5.14, 0.86, -0.35);
      group.add(wheel);

      // Stacked Olive Military Supply Crates
      addBox(0.95, 0.58, 1.45, 5.82, 0.29, 1.45, matOliveCrate, { collide: true });
      addBox(0.88, 0.54, 1.30, 5.82, 0.85, 1.45, matOliveCrate);
      addBox(0.92, 0.56, 1.38, 5.72, 0.28, 3.15, matOliveCrate, { collide: true });

      // -----------------------------------------------------------------------
      // 13. INTERIOR PRACTICAL LIGHTING (Warm Amber + Cool Holo Cyan)
      // -----------------------------------------------------------------------
      const holoLight = new THREE.PointLight(0x2dd4bf, 1.6, 8.5, 1.6);
      holoLight.position.set(0, 1.85, 0);
      group.add(holoLight);
      lights.push(holoLight);

      const cmdLight = new THREE.PointLight(0xffaa33, 1.4, 9.5, 1.6);
      cmdLight.position.set(3.85, 3.2, -3.4);
      group.add(cmdLight);
      lights.push(cmdLight);

      const leftLight = new THREE.PointLight(0xffb347, 1.15, 9.0, 1.6);
      leftLight.position.set(-4.2, 3.2, -0.2);
      group.add(leftLight);
      lights.push(leftLight);

      // Spawn points
      const spawnPoints = {
        exteriorFront: new THREE.Vector3(0, 0, 10.6),
        interiorCenter: new THREE.Vector3(0, 0, 3.8),
        commandDesk: new THREE.Vector3(3.85, 0.42, -2.0)
      };

      return {
        group, roofGroup, colliders, floorZones, doors, lights, spawnPoints,
        bounds: { W, D, H },
        update(dt, t) {
          // Smooth interactive door animations
          doors.forEach(d => {
            const target = d.state.open ? 1 : 0;
            if (Math.abs(d.state.progress - target) > 0.002) {
              d.state.progress += (target - d.state.progress) * Math.min(1, dt * 6.5);
              d.apply(d.state.progress);
            }
          });
          // Holographic map animations & antenna beacon
          holoParts.forEach(p => {
            if (p.type === 'spin') p.mesh.rotation.z = t * 0.65;
            if (p.type === 'bob') {
              p.mesh.rotation.y = t * 0.9;
              p.mesh.position.y = 1.38 + Math.sin(t * 2.2) * 0.07;
            }
            if (p.type === 'beacon') {
              p.mesh.visible = Math.sin(t * 4.5) > 0;
            }
          });
        }
      };
    }

    // =========================================================================
    return createCommandBunker;
  })();


  const CAFE_POS = { x: -23, z: 34, doorX: -16.55, doorZ: 32.5 };
  const HQ_POS = { x: 56, z: -52 };
  const customBuildings = [];

  function mountModularBuilding(bldg, wx, wy, wz, name, rotY = 0) {
    bldg.group.position.set(wx, wy, wz);
    bldg.group.rotation.y = rotY;
    scene.add(bldg.group);
    const cosR = Math.cos(rotY), sinR = Math.sin(rotY);
    const toWorldXZ = (lx, lz) => [lx * cosR + lz * sinR + wx, -lx * sinR + lz * cosR + wz];
    // Register static colliders (rotated & offset to world coordinates; door colliders skipped so doors open cleanly)
    const doorCols = new Set(bldg.doors.map(d => d.collider));
    bldg.colliders.forEach(c => {
      if (doorCols.has(c)) return;
      const corners = [
        toWorldXZ(c.minX, c.minZ), toWorldXZ(c.maxX, c.minZ),
        toWorldXZ(c.minX, c.maxZ), toWorldXZ(c.maxX, c.maxZ)
      ];
      let mnX = Infinity, mxX = -Infinity, mnZ = Infinity, mxZ = -Infinity;
      for (const [cx, cz] of corners) {
        if (cx < mnX) mnX = cx; if (cx > mxX) mxX = cx;
        if (cz < mnZ) mnZ = cz; if (cz > mxZ) mxZ = cz;
      }
      addCol((mnX + mxX) / 2, (mnZ + mxZ) / 2, Math.max(0.05, mxX - mnX), Math.max(0.05, mxZ - mnZ), wy + c.minY, wy + c.maxY);
    });
    customBuildings.push({ name, bldg, wx, wy, wz, rotY, cosR, sinR });
    return bldg;
  }

  function buildModShop() {
    const x = MOD_POS.x, z = MOD_POS.z;
    const garage = mountModularBuilding(createGarage(THREE), x, 0.22, z, 'Garage');
    // Keep existing LS CUSTOMS interaction ring & purple beacon in front of the new garage
    modRing = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.4, 32), new THREE.MeshBasicMaterial({ color: 0xa855f7, side: THREE.DoubleSide }));
    modRing.rotation.x = -Math.PI / 2; modRing.position.set(x, 0.28, MOD_POS.doorZ); scene.add(modRing);
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 1.1, 22, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.22, side: THREE.DoubleSide }));
    beacon.position.set(x, 11, MOD_POS.doorZ); scene.add(beacon);

    // Mount the other 3 modular buildings cleanly around the central blocks
    const gunShopBldg = mountModularBuilding(createGunShop(THREE), SHOP_POS.x, 0.22, SHOP_POS.z, 'GunShop');
    wallWeaponMeshes.length = 0;
    wallWeaponPositions.length = 0;
    if (gunShopBldg.featuredWeapons) {
      gunShopBldg.featuredWeapons.forEach(fw => {
        wallWeaponMeshes.push(fw.pivot);
        wallWeaponPositions.push({
          x: SHOP_POS.x + fw.localX,
          y: 0.22 + fw.localY,
          z: SHOP_POS.z + fw.localZ,
          localX: fw.localX,
          localY: fw.localY,
          localZ: fw.localZ
        });
      });
    }
    armorStandMeshes.length = 0;
    armorStandPositions.length = 0;
    if (gunShopBldg.armorStands) {
      gunShopBldg.armorStands.forEach(st => {
        armorStandMeshes.push(st.pivot);
        armorStandPositions.push({
          tierId: st.tierId,
          x: SHOP_POS.x + st.localX,
          y: 0.22 + st.localY,
          z: SHOP_POS.z + st.localZ,
          localX: st.localX,
          localY: 0.78,
          localZ: st.localZ
        });
      });
    }
    ammoDisplayMeshes.length = 0;
    ammoDisplayPositions.length = 0;
    ammoGlowLights.length = 0;
    ammoGlowDiscs.length = 0;
    if (gunShopBldg.ammoDisplays) {
      gunShopBldg.ammoDisplays.forEach(ad => {
        ammoDisplayMeshes.push(ad.pivot);
        ammoGlowLights.push(ad.glowLight);
        ammoGlowDiscs.push(ad.glowDisc);
        ammoDisplayPositions.push({
          ammoKey: ad.ammoKey,
          x: SHOP_POS.x + ad.localX,
          y: 0.22 + ad.localY,
          z: SHOP_POS.z + ad.localZ,
          localX: ad.localX,
          localY: ad.localY,
          localZ: ad.localZ
        });
      });
    }
    const shopKeeper = createPersonMesh(0x991b1b, 'keeper');
    shopKeeper.position.set(SHOP_POS.x - 1.1, 0.22, SHOP_POS.z - 1.05);
    shopKeeper.rotation.y = Math.PI; // facing +Z toward customers in front of the counter
    scene.add(shopKeeper);
    const cafeBldg = mountModularBuilding(createCafe(THREE), CAFE_POS.x, 0.22, CAFE_POS.z, 'Cafe', Math.PI / 2);
    if (cafeBldg.espresso) {
      cafeEspressoRef = cafeBldg.espresso;
      espressoButtonsWorld = cafeBldg.espresso.asset.buttons || [];
    }
    if (cafeBldg.cashRegister) {
      cafeCashRegisterRef = cafeBldg.cashRegister;
      cafeCashRegisterRef.onMoneyChange((amount, dir) => {
        if (dir === 'add') {
          state.regSessionAdded += amount;
          state.regPocket = Math.max(0, (state.regPocket || 0) - amount);
          if (state.cafeJob && state.cafeJob.stolenCashPending > 0) {
            state.cafeJob.stolenCashPending = Math.max(0, state.cafeJob.stolenCashPending - amount);
          }
        } else if (dir === 'rem') {
          state.regSessionTaken += amount;
          state.regPocket = (state.regPocket || 0) + amount;
          if (state.cafeJob) {
            state.cafeJob.stolenCashPending = (state.cafeJob.stolenCashPending || 0) + amount;
            state.cafeJob.tookMoneyFromReg = true;
            state.cafeJob.theftWantedTriggered = false;
            if (state.cafeJob.stage === 'training') {
              state.cafeJob.stoleDuringTraining = true;
              state.cafeJob.trainingTheftConfronted = false;
            }
          }
        }
        if (typeof updateCashRegisterUI === 'function') updateCashRegisterUI();
        if (typeof AudioSys !== 'undefined') AudioSys.hit();
      });
      cafeCashRegisterRef.onStateChange(() => {
        if (typeof updateCashRegisterUI === 'function') updateCashRegisterUI();
      });
    }
    if (cafeBldg.donuts) {
      cafeDonutRef = cafeBldg.donuts;
      cafeDonutsWorld = cafeBldg.donuts.items || [];
      cafeDonutHitTargets = cafeDonutsWorld.map(d => d.hitSphere);
      cafeDonutFocusLight = cafeBldg.donuts.focusLight || null;
    }
    if (cafeBldg.doors && cafeBldg.doors[0]) {
      cafeFrontDoorRef = cafeBldg.doors[0];
    }
    if (cafeBldg.doors && cafeBldg.doors[1]) {
      cafeBackDoorRef = cafeBldg.doors[1];
    }
    // Spawn dedicated barista worker behind the café counter
    const _workerPos = getCafeWorldPos(-1.95, 0, -2.75);
    const _workerMesh = createPersonMesh(0x16a34a, 'keeper');
    _workerMesh.position.set(_workerPos.x, 0.22, _workerPos.z);
    _workerMesh.rotation.y = -Math.PI / 2; // facing +Z local (toward customers in front of counter)
    scene.add(_workerMesh);
    cafeWorker = {
      mesh: _workerMesh,
      x: _workerPos.x,
      y: 0.22,
      z: _workerPos.z,
      hp: 100,
      maxHp: 100,
      dead: false,
      phase: 0,
      mode: 'BEHIND_COUNTER', // BEHIND_COUNTER | WALK_ASIDE | WATCHING_PLAYER | EXIT_BACK_DOOR_IN | EXIT_BACK_DOOR_OUT | LEAVE_200M | GONE
      trainingTimer: 0,
      routeLockTimer: 0,
      leaveTarget: null,
      _uid: 99001,
      _navLock: null,
      canServe: true
    };
    // No static permanent cafe customers — NPCs visit dynamically when seeking Joy!
    cafeCustomers.length = 0;
    mountModularBuilding(createCommandBunker(THREE), HQ_POS.x, 0.22, HQ_POS.z, 'CommandBunker');
    return garage;
  }

  const iMat = {
    plaster: new THREE.MeshLambertMaterial({color:0xebe5d8}),
    plasterWarm: new THREE.MeshLambertMaterial({color:0xe2d9c5}),
    exteriorTrim: new THREE.MeshLambertMaterial({color:0x334155}),
    roofFlat: new THREE.MeshLambertMaterial({color:0x475569}),
    woodFloor: new THREE.MeshLambertMaterial({color:0x8b5e34}),
    tileFloor: new THREE.MeshLambertMaterial({color:0xd6dce5}),
    bathTile: new THREE.MeshLambertMaterial({color:0xbae6fd}),
    lobbyFloor: new THREE.MeshLambertMaterial({color:0xcbd5e1}),
    grassYard: new THREE.MeshLambertMaterial({color:0x16a34a}),
    pathStone: new THREE.MeshLambertMaterial({color:0x9ca3af}),
    sofa: new THREE.MeshLambertMaterial({color:0x334155}),
    sofaAlt: new THREE.MeshLambertMaterial({color:0x7c2d12}),
    woodDark: new THREE.MeshLambertMaterial({color:0x4a2e16}),
    woodLight: new THREE.MeshLambertMaterial({color:0xa16207}),
    counter: new THREE.MeshLambertMaterial({color:0xf1f5f9}),
    cabinet: new THREE.MeshLambertMaterial({color:0x78350f}),
    steel: new THREE.MeshStandardMaterial({color:0xcbd5e1,metalness:0.65,roughness:0.25}),
    porcelain: new THREE.MeshStandardMaterial({color:0xf8fafc,roughness:0.18}),
    bedSheet: new THREE.MeshLambertMaterial({color:0x1d4ed8}),
    bedSheetAlt: new THREE.MeshLambertMaterial({color:0x0f766e}),
    pillow: new THREE.MeshLambertMaterial({color:0xf1f5f9}),
    tvBlack: new THREE.MeshStandardMaterial({color:0x090d16,metalness:0.4,roughness:0.3}),
    glass: new THREE.MeshStandardMaterial({color:0xbae6fd,transparent:true,opacity:0.36,side:THREE.DoubleSide}),
    doorWood: new THREE.MeshStandardMaterial({color:0x6b3e1f,roughness:0.55}),
    doorApt: new THREE.MeshStandardMaterial({color:0x475569,metalness:0.3,roughness:0.4}),
    brass: new THREE.MeshStandardMaterial({color:0xfbbf24,metalness:0.85,roughness:0.2}),
    rug: new THREE.MeshLambertMaterial({color:0x9a3412}),
    lampGlow: new THREE.MeshBasicMaterial({color:0xfef08a}),
  };

  function addBox(x,y,z,w,h,d,mat,col=false,minY=0,maxY=999){
    const m = new THREE.Mesh(_getCachedBoxGeo(w, h, d), mat);
    m.position.set(x,y,z); scene.add(m);
    if(col) addCol(x,z,w,d,minY,maxY);
    return m;
  }

  function createHingedDoor(x,yBottom,z,width,height,axis,isGlass=false,label='Door',matOverride=null){
    const pivot = new THREE.Group();
    const isX = (axis === 'x');
    const hingeX = isX ? x - width/2 : x;
    const hingeZ = isX ? z : z - width/2;
    pivot.position.set(hingeX, yBottom, hingeZ); scene.add(pivot);

    const doorMat = matOverride || (isGlass ? iMat.glass : iMat.doorWood);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(isX?width:0.12, height, isX?0.12:width), doorMat);
    slab.position.set(isX?width/2:0, height/2, isX?0:width/2); pivot.add(slab);

    const handle = new THREE.Mesh(new THREE.SphereGeometry(0.065,8,8), iMat.brass);
    handle.position.set(isX?width-0.2:0.09, height*0.46, isX?0.09:width-0.2); pivot.add(handle);
    const handle2 = handle.clone();
    if(isX) handle2.position.z = -0.09; else handle2.position.x = -0.09;
    pivot.add(handle2);

    const header = new THREE.Mesh(new THREE.BoxGeometry(isX?width+0.2:0.28, 0.18, isX?0.28:width+0.2), iMat.exteriorTrim);
    header.position.set(x, yBottom+height+0.09, z); scene.add(header);

    const dObj = { pivot, x, y: yBottom, z, label, isOpen: false, angle: 0, targetAngle: 0, openAngle: isX ? -Math.PI/2 : Math.PI/2 };
    addCol(x, z, isX?width:0.26, isX?0.26:width, yBottom, yBottom+height, dObj);
    doors.push(dObj);
    return dObj;
  }

  function buildStaircase(cx, cz, width, length, yLow, yHigh, dir){
    const steps = 12, stepH = (yHigh - yLow) / steps, stepD = length / steps;
    for(let i=0;i<steps;i++){
      let sx=cx, sz=cz, sw=width, sd=stepD;
      const sy = yLow + (i+0.5)*stepH;
      if(dir==='z-') sz = cz + length/2 - (i+0.5)*stepD;
      else if(dir==='z+') sz = cz - length/2 + (i+0.5)*stepD;
      else if(dir==='x-'){ sw = stepD; sd = width; sx = cx + length/2 - (i+0.5)*stepD; }
      else if(dir==='x+'){ sw = stepD; sd = width; sx = cx - length/2 + (i+0.5)*stepD; }
      addBox(sx, sy, sz, sw, stepH, sd, iMat.woodLight, false);
    }
    for(let k=0;k<=2;k++){
      const t = k/2; let px=cx, pz=cz;
      if(dir==='z-'){ px=cx+width/2-0.08; pz=cz+length/2 - t*length; }
      else if(dir==='z+'){ px=cx+width/2-0.08; pz=cz-length/2 + t*length; }
      else if(dir==='x-'){ pz=cz+width/2-0.08; px=cx+length/2 - t*length; }
      else { pz=cz+width/2-0.08; px=cx-length/2 + t*length; }
      addBox(px, yLow + (yHigh-yLow)*t + 0.55, pz, 0.08, 1.1, 0.08, iMat.exteriorTrim, false);
    }
    addStairZone(cx, cz, (dir==='x-'||dir==='x+')?length:width, (dir==='x-'||dir==='x+')?width:length, yLow, yHigh, dir);
  }

  function furnishLiving(cx, fy, cz, facingZ=1, alt=false){
    addBox(cx, fy+0.02, cz, 3.2, 0.04, 2.2, iMat.rug, false);
    const sMat = alt ? iMat.sofaAlt : iMat.sofa;
    addBox(cx, fy+0.28, cz - 0.85*facingZ, 2.4, 0.5, 0.85, sMat, true, fy, fy+0.8);
    addBox(cx, fy+0.68, cz - 1.15*facingZ, 2.4, 0.55, 0.25, sMat, false);
    addBox(cx - 1.1, fy+0.5, cz - 0.85*facingZ, 0.2, 0.45, 0.85, sMat, false);
    addBox(cx + 1.1, fy+0.5, cz - 0.85*facingZ, 0.2, 0.45, 0.85, sMat, false);
    addBox(cx, fy+0.28, cz, 1.3, 0.08, 0.7, iMat.woodLight, false);
    addBox(cx-0.5, fy+0.14, cz, 0.08, 0.28, 0.55, iMat.woodDark, false);
    addBox(cx+0.5, fy+0.14, cz, 0.08, 0.28, 0.55, iMat.woodDark, false);
    addBox(cx, fy+0.28, cz + 1.1*facingZ, 1.8, 0.52, 0.45, iMat.woodDark, false);
    const tvMesh = addBox(cx, fy+0.96, cz + 1.12*facingZ, 1.5, 0.82, 0.08, new THREE.MeshStandardMaterial({color:0x090d16,emissive:0x000000,roughness:0.25}), false);
    interactProps.push({x:cx, y:fy, z:cz+1.12*facingZ, type:'tv', label:'📺 Toggle TV', tvMesh, on:false});
  }

  function furnishKitchen(cx, fy, cz, wallZ=-1){
    addBox(cx-0.3, fy+0.46, cz+0.85*wallZ, 2.8, 0.92, 0.72, iMat.cabinet, true, fy, fy+1.0);
    addBox(cx-0.3, fy+0.95, cz+0.85*wallZ, 2.86, 0.07, 0.76, iMat.counter, false);
    addBox(cx-0.9, fy+0.99, cz+0.85*wallZ, 0.65, 0.04, 0.45, iMat.steel, false);
    addBox(cx-0.9, fy+1.14, cz+1.02*wallZ, 0.06, 0.28, 0.06, iMat.steel, false);
    addBox(cx+0.3, fy+0.99, cz+0.85*wallZ, 0.65, 0.03, 0.5, iMat.tvBlack, false);
    addBox(cx-0.3, fy+2.15, cz+1.02*wallZ, 2.6, 0.68, 0.36, iMat.cabinet, false);
    addBox(cx+1.55, fy+0.96, cz+0.82*wallZ, 0.85, 1.92, 0.78, iMat.steel, true, fy, fy+2.0);
    interactProps.push({x:cx+1.55, y:fy, z:cz+0.82*wallZ, type:'fridge', label:'🍔 Eat from Fridge (+35 HP)'});
  }

  function furnishBathroom(cx, fy, cz){
    addBox(cx, fy+0.02, cz, 2.8, 0.04, 2.6, iMat.bathTile, false);
    addBox(cx-0.85, fy+0.24, cz-0.75, 0.48, 0.44, 0.58, iMat.porcelain, false);
    addBox(cx-0.85, fy+0.68, cz-0.96, 0.46, 0.52, 0.22, iMat.porcelain, false);
    addBox(cx+0.15, fy+0.44, cz-0.92, 0.9, 0.86, 0.5, iMat.woodLight, false);
    addBox(cx+0.15, fy+0.9, cz-0.92, 0.55, 0.08, 0.38, iMat.porcelain, false);
    addBox(cx+0.15, fy+1.52, cz-1.15, 0.76, 0.88, 0.04, iMat.steel, false);
    addBox(cx+0.92, fy+0.06, cz+0.55, 0.95, 0.12, 1.15, iMat.porcelain, false);
    interactProps.push({x:cx+0.92, y:fy, z:cz+0.55, type:'shower', label:'🚿 Take a Shower (+HP & Armor)'});
    addBox(cx+0.45, fy+1.1, cz+0.55, 0.06, 2.1, 1.15, iMat.glass, false);
  }

  function furnishBedroom(cx, fy, cz, alt=false){
    addBox(cx, fy+0.22, cz-0.4, 1.9, 0.38, 2.25, iMat.woodDark, true, fy, fy+0.7);
    addBox(cx, fy+0.48, cz-0.4, 1.82, 0.22, 2.15, iMat.porcelain, false);
    interactProps.push({x:cx, y:fy, z:cz-0.4, type:'bed', label:'🛏️ Rest & Save Game'});
    addBox(cx, fy+0.52, cz+0.05, 1.85, 0.18, 1.25, alt?iMat.bedSheetAlt:iMat.bedSheet, false);
    addBox(cx, fy+0.88, cz-1.48, 1.95, 0.95, 0.12, iMat.woodDark, false);
    addBox(cx-0.44, fy+0.64, cz-1.12, 0.65, 0.14, 0.42, iMat.pillow, false);
    addBox(cx+0.44, fy+0.64, cz-1.12, 0.65, 0.14, 0.42, iMat.pillow, false);
    addBox(cx+1.3, fy+0.3, cz-1.18, 0.52, 0.56, 0.46, iMat.woodLight, false);
    addBox(cx+1.3, fy+0.72, cz-1.18, 0.18, 0.24, 0.18, iMat.lampGlow, false);
    addBox(cx-1.35, fy+1.02, cz-1.15, 0.95, 2.04, 0.55, iMat.cabinet, true, fy, fy+2.1);
  }

  function addCeilingLight(x, y, z){ addBox(x, y-0.06, z, 0.9, 0.08, 0.9, iMat.lampGlow, false); }

  function addWallWithDoor(cx, cz, len, thick, fy, h, axis, doorOffset, doorW, doorH, mat, doorMat=null, doorLabel='Door', isGlass=false){
    const half = len/2;
    const leftLen = (doorOffset - doorW/2) + half;
    const rightLen = half - (doorOffset + doorW/2);
    const ym = fy + h/2;
    if(axis==='x'){
      if(leftLen>0.1) addBox(cx - half + leftLen/2, ym, cz, leftLen, h, thick, mat, true, fy, fy+h);
      if(rightLen>0.1) addBox(cx + half - rightLen/2, ym, cz, rightLen, h, thick, mat, true, fy, fy+h);
      if(h > doorH+0.1) addBox(cx + doorOffset, fy + doorH + (h-doorH)/2, cz, doorW, h-doorH, thick, mat, false);
      createHingedDoor(cx+doorOffset, fy, cz, doorW, doorH, 'x', isGlass, doorLabel, doorMat);
    } else {
      if(leftLen>0.1) addBox(cx, ym, cz - half + leftLen/2, thick, h, leftLen, mat, true, fy, fy+h);
      if(rightLen>0.1) addBox(cx, ym, cz + half - rightLen/2, thick, h, rightLen, mat, true, fy, fy+h);
      if(h > doorH+0.1) addBox(cx, fy + doorH + (h-doorH)/2, cz + doorOffset, thick, h-doorH, doorW, mat, false);
      createHingedDoor(cx, fy, cz+doorOffset, doorW, doorH, 'z', isGlass, doorLabel, doorMat);
    }
  }

  const houseMarkers = [];
  function buildPrivateHouse(x, z, name='Private House', wallColor=0xe5dfd0, roofColor=0x7c2d12){
    const W=14, D=12, FH=3.8, y0=0.22, y1=y0+FH;
    const wMat = new THREE.MeshLambertMaterial({color:wallColor});
    const rMat = new THREE.MeshLambertMaterial({color:roofColor});
    houseMarkers.push({x, z});

    addBox(x, 0.14, z+1.0, W+6, 0.12, D+7, iMat.grassYard, false);
    addBox(x, 0.21, z+D/2+2.3, 2.4, 0.08, 4.6, iMat.pathStone, false);
    addBox(x, y0/2, z, W, y0, D, iMat.woodFloor, false);
    addFloorZone(x, z, W-0.2, D-0.2, y0);
    addInteriorZone(x, z, W, D, name);

    addWallWithDoor(x, z+D/2, W, 0.52, y0, FH, 'x', -1.8, 1.8, 2.55, wMat, iMat.doorWood, `${name} Door`);
    addBox(x, y0+FH/2, z-D/2, W, FH, 0.52, wMat, true, y0, y0+FH);
    addBox(x-W/2, y0+FH/2, z, 0.52, FH, D, wMat, true, y0, y0+FH);
    addBox(x+W/2, y0+FH/2, z, 0.52, FH, D, wMat, true, y0, y0+FH);
    [[-4.2, z+D/2+0.28],[3.2, z+D/2+0.28]].forEach(([wx,wz])=>{
      addBox(x+wx, y0+2.0, wz, 2.2, 1.35, 0.08, iMat.glass, false);
      addBox(x+wx, y1+2.0, wz, 2.2, 1.35, 0.08, iMat.glass, false);
    });

    furnishLiving(x-3.3, y0, z+2.6, 1, false); addCeilingLight(x-3.3, y1-0.05, z+2.6);
    furnishKitchen(x-3.3, y0, z-3.6, -1); addBox(x-3.0, y0+0.42, z-0.9, 1.9, 0.08, 1.0, iMat.woodLight, false);
    addCeilingLight(x-3.3, y1-0.05, z-2.5);
    addWallWithDoor(x+2.2, z-2.0, 4.4, 0.24, y0, FH, 'x', -0.9, 1.3, 2.35, iMat.plaster, iMat.doorWood, 'Bathroom Door');
    addBox(x+0.1, y0+FH/2, z-4.0, 0.24, FH, 4.0, iMat.plaster, true, y0, y0+FH);
    furnishBathroom(x+3.1, y0, z-4.1); addCeilingLight(x+3.1, y1-0.05, z-4.1);

    buildStaircase(x+4.8, z+1.5, 2.1, 5.4, y0, y1, 'z-');

    addBox(x-1.6, y1-0.12, z, W-3.2, 0.24, D, iMat.woodFloor, false); addFloorZone(x-1.6, z, W-3.2, D-0.2, y1);
    addBox(x+4.8, y1-0.12, z-3.6, 3.6, 0.24, 4.8, iMat.woodFloor, false); addFloorZone(x+4.8, z-3.6, 3.6, 4.8, y1);

    addBox(x, y1+FH/2, z+D/2, W, FH, 0.52, wMat, true, y1, y1+FH);
    addBox(x, y1+FH/2, z-D/2, W, FH, 0.52, wMat, true, y1, y1+FH);
    addBox(x-W/2, y1+FH/2, z, 0.52, FH, D, wMat, true, y1, y1+FH);
    addBox(x+W/2, y1+FH/2, z, 0.52, FH, D, wMat, true, y1, y1+FH);

    addWallWithDoor(x-0.2, z-0.3, 6.2, 0.24, y1, FH, 'z', -1.8, 1.3, 2.35, iMat.plasterWarm, iMat.doorWood, 'Bedroom Door');
    furnishBedroom(x-3.8, y1, z-3.2, false); addCeilingLight(x-3.8, y1+FH-0.1, z-3.2);
    furnishBedroom(x-3.8, y1, z+3.0, true); addCeilingLight(x-3.8, y1+FH-0.1, z+3.0);
    furnishBathroom(x+4.6, y1, z-4.1); addCeilingLight(x+4.6, y1+FH-0.1, z-4.1);

    addBox(x, y1+FH+0.25, z, W+1.2, 0.5, D+1.2, rMat, false);
    addBox(x, y1+FH+0.9, z, W*0.76, 0.85, D*0.72, rMat, false);

    [[-0.6,-0.75],[0.6,-0.75],[-0.6,0.75],[0.6,0.75]].forEach(([dx,dz])=>{
      addBox(x-3.0+dx, y0+0.22, z-0.9+dz, 0.42, 0.44, 0.42, iMat.woodDark, false);
      addBox(x-3.0+dx, y0+0.56, z-0.9+dz+(dz>0?0.18:-0.18), 0.42, 0.42, 0.08, iMat.woodDark, false);
    });
    addBox(x-5.4, y0+FH/2, z-0.6, 2.8, FH, 0.24, iMat.plaster, true, y0, y0+FH);
    addBox(x-1.2, y0+FH/2, z-0.6, 2.0, FH, 0.24, iMat.plaster, true, y0, y0+FH);

    addBox(x-1.8, y1-0.1, z+D/2+1.2, 5.2, 0.2, 2.4, iMat.tileFloor, false); addFloorZone(x-1.8, z+D/2+1.2, 5.2, 2.4, y1);
    addBox(x-1.8, y1+0.55, z+D/2+2.35, 5.2, 1.0, 0.08, iMat.glass, true, y1, y1+1.1);
    addBox(x-4.35, y1+0.55, z+D/2+1.2, 0.08, 1.0, 2.4, iMat.glass, true, y1, y1+1.1);
    addBox(x+0.75, y1+0.55, z+D/2+1.2, 0.08, 1.0, 2.4, iMat.glass, true, y1, y1+1.1);
    addBox(x-1.8, y0+2.85, z+D/2+0.34, 0.28, 0.28, 0.28, iMat.lampGlow, false);

    const fMat = iMat.woodLight;
    addBox(x-6.4, 0.55, z+D/2+4.4, 7.2, 0.9, 0.2, fMat, true, 0, 1.1);
    addBox(x+4.8, 0.55, z+D/2+4.4, 10.4, 0.9, 0.2, fMat, true, 0, 1.1);
    addBox(x-W/2-2.9, 0.55, z+1.0, 0.2, 0.9, D+6.8, fMat, true, 0, 1.1);
    addBox(x+W/2+2.9, 0.55, z+1.0, 0.2, 0.9, D+6.8, fMat, true, 0, 1.1);

    const sg = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.0), new THREE.MeshBasicMaterial({map:makeSignTex(name,'#14532d','#4ade80')}));
    sg.position.set(x-1.8, y0+3.2, z+D/2+0.3); scene.add(sg);
  }

  const aptMarkers = [];
  function buildApartmentBuilding(x, z, floors=3, bldgName='Apartment Building', extColor=0x64748b, accentColor=0xf59e0b){
    const W=24, D=18, FH=3.8, y0=0.22;
    const wMat = new THREE.MeshLambertMaterial({color:extColor});
    const accMat = new THREE.MeshBasicMaterial({color:accentColor});
    aptMarkers.push({x, z});
    addInteriorZone(x, z, W, D, bldgName);

    for(let f=0; f<floors; f++){
      const fy = y0 + f * FH, numBase = (f+1)*100;
      if(f===0){
        addBox(x, fy-0.1, z, W, 0.2, D, iMat.lobbyFloor, false); addFloorZone(x, z, W-0.2, D-0.2, fy);
      } else {
        addBox(x-7.2, fy-0.12, z, 9.6, 0.24, D, iMat.woodFloor, false); addFloorZone(x-7.2, z, 9.6, D-0.2, fy);
        addBox(x+7.2, fy-0.12, z, 9.6, 0.24, D, iMat.woodFloor, false); addFloorZone(x+7.2, z, 9.6, D-0.2, fy);
        addBox(x, fy-0.12, z-5.2, 5.2, 0.24, 7.6, iMat.lobbyFloor, false); addFloorZone(x, z-5.2, 5.2, 7.6, fy);
        addBox(x, fy-0.12, z+7.0, 5.2, 0.24, 4.0, iMat.lobbyFloor, false); addFloorZone(x, z+7.0, 5.2, 4.0, fy);
      }

      if(f===0){
        addWallWithDoor(x, z+D/2, W, 0.65, fy, FH, 'x', 0, 2.6, 2.8, wMat, iMat.glass, `${bldgName} Lobby Door`, true);
        addBox(x-2.1, fy+1.4, z+D/2-0.55, 0.9, 1.3, 0.35, iMat.steel, false);
      } else {
        addBox(x, fy+FH/2, z+D/2, W, FH, 0.65, wMat, true, fy, fy+FH);
      }
      addBox(x, fy+FH/2, z-D/2, W, FH, 0.65, wMat, true, fy, fy+FH);
      addBox(x-W/2, fy+FH/2, z, 0.65, FH, D, wMat, true, fy, fy+FH);
      addBox(x+W/2, fy+FH/2, z, 0.65, FH, D, wMat, true, fy, fy+FH);

      [-7.5, 7.5].forEach(ox=>{
        addBox(x+ox, fy+2.0, z+D/2+0.35, 4.6, 1.4, 0.08, iMat.glass, false);
        addBox(x+ox, fy+2.0, z-D/2-0.35, 4.6, 1.4, 0.08, iMat.glass, false);
      });

      addWallWithDoor(x-2.5, z, D-0.4, 0.26, fy, FH, 'z', -4.2, 1.5, 2.45, iMat.plaster, iMat.doorApt, `Apt ${numBase+1}`);
      addWallWithDoor(x+2.5, z, D-0.4, 0.26, fy, FH, 'z', -4.2, 1.5, 2.45, iMat.plaster, iMat.doorApt, `Apt ${numBase+2}`);

      const lx = x - 7.3;
      furnishLiving(lx, fy, z-4.6, 1, f%2===1); furnishKitchen(lx-0.2, fy, z-0.8, -1);
      furnishBedroom(lx-0.8, fy, z+4.6, f%2===0); furnishBathroom(lx+2.8, fy, z+4.6);
      addCeilingLight(lx, fy+FH-0.1, z-3.5); addCeilingLight(lx, fy+FH-0.1, z+3.5);

      const rx = x + 7.3;
      furnishLiving(rx, fy, z-4.6, 1, f%2===0); furnishKitchen(rx+0.2, fy, z-0.8, -1);
      furnishBedroom(rx+0.8, fy, z+4.6, f%2===1); furnishBathroom(rx-2.8, fy, z+4.6);
      addCeilingLight(rx, fy+FH-0.1, z-3.5); addCeilingLight(rx, fy+FH-0.1, z+3.5);

      if(f < floors - 1) buildStaircase(x, z+2.0, 2.4, 6.4, fy, fy+FH, 'z-');
      addCeilingLight(x, fy+FH-0.1, z-5.2);
    }

    const roofY = y0 + floors*FH;
    addBox(x, roofY+0.2, z, W+0.8, 0.4, D+0.8, iMat.roofFlat, false);
    addBox(x, roofY+0.55, z, W+1.0, 0.35, D+1.0, accMat, false);
    addBox(x, roofY+1.2, z-2, 4.5, 1.5, 3.5, iMat.exteriorTrim, false);

    for(let ef=0; ef<floors; ef++){
      const ey = y0 + ef*FH;
      addBox(x+1.55, ey+1.25, z-7.9, 1.45, 2.5, 0.16, iMat.steel, false);
      elevators.push({ x: x+1.55, y: ey, z: z-7.4, floor: ef+1, floors, bldgX: x, bldgZ: z, bldgName, baseY: y0, fh: FH });
    }
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 1.8), new THREE.MeshBasicMaterial({map:makeSignTex(bldgName,'#1e293b','#f59e0b')}));
    sg.position.set(x, y0+3.5, z+D/2+0.38); scene.add(sg);
  }

  function buildPoliceStation(x, z){
    const W=18, D=14, H=4.4, y0=0.22;
    const pWall=new THREE.MeshLambertMaterial({color:0x1e3a8a});
    const pTrim=new THREE.MeshLambertMaterial({color:0xe2e8f0});
    addBox(x, y0-0.1, z, W, 0.2, D, iMat.lobbyFloor, false); addFloorZone(x, z, W, D, y0);
    addInteriorZone(x, z, W, D, 'Police Station');
    addWallWithDoor(x, z+D/2, W, 0.6, y0, H, 'x', 0, 2.6, 2.8, pWall, iMat.glass, 'Police Station Door', true);
    addBox(x, y0+H/2, z-D/2, W, H, 0.6, pWall, true, y0, y0+H);
    addBox(x-W/2, y0+H/2, z, 0.6, H, D, pWall, true, y0, y0+H);
    addBox(x+W/2, y0+H/2, z, 0.6, H, D, pWall, true, y0, y0+H);
    addBox(x, y0+H+0.15, z, W+0.8, 0.35, D+0.8, pTrim, false);
    addBox(x, y0+0.55, z+1.5, 5.2, 1.1, 1.0, iMat.woodDark, true, y0, y0+1.2);
    addBox(x-5.5, y0+0.42, z-3.2, 2.2, 0.08, 1.2, iMat.steel, false);
    addBox(x+5.5, y0+1.2, z-6.3, 3.6, 2.4, 0.4, iMat.doorApt, true, y0, y0+2.5);
    addCeilingLight(x, y0+H-0.1, z);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 1.8), new THREE.MeshBasicMaterial({map:makeSignTex('LSPD HQ','#1e3a8a','#60a5fa')}));
    sg.position.set(x, y0+3.9, z+D/2+0.36); scene.add(sg);
  }

  function buildBank(x, z){
    const W=18, D=16, H=4.6, y0=0.22;
    const bWall=new THREE.MeshLambertMaterial({color:0xd6d3d1});
    const goldMat=new THREE.MeshStandardMaterial({color:0xfbbf24,metalness:0.85,roughness:0.2});
    addBox(x, y0-0.1, z, W, 0.2, D, iMat.tileFloor, false); addFloorZone(x, z, W, D, y0);
    addInteriorZone(x, z, W, D, 'UNION Bank');
    addWallWithDoor(x, z+D/2, W, 0.6, y0, H, 'x', 0, 2.8, 3.0, bWall, iMat.glass, 'Bank Door', true);
    addBox(x, y0+H/2, z-D/2, W, H, 0.6, bWall, true, y0, y0+H);
    addBox(x-W/2, y0+H/2, z, 0.6, H, D, bWall, true, y0, y0+H);
    addBox(x+W/2, y0+H/2, z, 0.6, H, D, bWall, true, y0, y0+H);
    addBox(x, y0+H+0.2, z, W+0.8, 0.4, D+0.8, iMat.exteriorTrim, false);
    addBox(x, y0+0.6, z+1.0, 9.0, 1.2, 0.9, iMat.woodDark, true, y0, y0+1.3);
    addWallWithDoor(x, z-2.8, W-0.6, 0.5, y0, H, 'x', 0, 2.1, 2.7, iMat.exteriorTrim, iMat.steel, 'Vault Door', false);
    [-2.4,0,2.4].forEach(ox=> addBox(x+ox, y0+0.5, z-5.6, 1.2, 0.85, 0.9, goldMat, false));
    interactProps.push({x:x, y:y0, z:z-5.2, type:'gold', label:'💰 Rob the Vault (+$3,000)'});
    addCeilingLight(x, y0+H-0.1, z+2.5); addCeilingLight(x, y0+H-0.1, z-5.2);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(9.0, 1.8), new THREE.MeshBasicMaterial({map:makeSignTex('UNION BANK','#064e3b','#fbbf24')}));
    sg.position.set(x, y0+4.0, z+D/2+0.36); scene.add(sg);
  }

  // [Stage A] Gun shop door removed

  function createTower(x,z,w,d,h){
    const m=new THREE.Mesh(_getCachedBoxGeo(w, h, d),new THREE.MeshLambertMaterial({map:texs[Math.floor(Math.random()*texs.length)]}));
    m.position.set(x,h/2,z); scene.add(m); addCol(x,z,w,d,0,h+0.3);
    const tr=new THREE.Mesh(new THREE.BoxGeometry(w+0.4,0.55,d+0.4),new THREE.MeshBasicMaterial({color:[0xf59e0b,0x22d3ee,0xec4899,0xa855f7][Math.floor(Math.random()*4)]}));
    tr.position.set(x,h-0.4,z); scene.add(tr);
    const ac=new THREE.Mesh(new THREE.BoxGeometry(w*0.35,1.4,d*0.35),new THREE.MeshLambertMaterial({color:0x334155}));
    ac.position.set(x,h+0.7,z); scene.add(ac);
  }

  const swMat=new THREE.MeshLambertMaterial({map:concreteTex});
  [[-46,-46],[46,-46],[-46,46],[46,46],[-145,-46],[145,-46],[-145,46],[145,46],[-46,-145],[46,-145],[-46,145],[46,145],[-145,-145],[145,-145],[-145,145],[145,145]].forEach(([bx,bz])=>{
    const sw=new THREE.Mesh(new THREE.BoxGeometry(58,0.22,58),swMat); sw.position.set(bx,0.11,bz); scene.add(sw);
    addStreetLamp(bx-26,bz-26); addStreetLamp(bx+26,bz+26); addPalmTree(bx+24,bz-24); if(bx===46&&bz===-46) addPalmTree(bx-10,bz+25); else addPalmTree(bx-24,bz+24);
    // [Stage A] Residential buildings & villas removed (grass & fountain remain)
    if(bx===46&&bz===46){
      const gr=new THREE.Mesh(new THREE.BoxGeometry(52,0.26,52),new THREE.MeshLambertMaterial({color:0x15803d})); gr.position.set(bx,0.13,bz); scene.add(gr);
      const po=new THREE.Mesh(new THREE.CylinderGeometry(7,7,0.6,20),new THREE.MeshLambertMaterial({color:0x94a3b8})); po.position.set(bx,0.4,bz); scene.add(po);
      const wa=new THREE.Mesh(new THREE.CylinderGeometry(6.2,6.2,0.65,20),new THREE.MeshBasicMaterial({color:0x38bdf8})); wa.position.set(bx,0.45,bz); scene.add(wa);
      window.fountainDrops=[];
      for(let fd=0;fd<10;fd++){
        const dm=new THREE.Mesh(new THREE.SphereGeometry(0.28,6,6),new THREE.MeshBasicMaterial({color:0xbae6fd,transparent:true,opacity:0.75}));
        dm.position.set(bx,1.0,bz); scene.add(dm);
        window.fountainDrops.push({m:dm,bx,bz,ang:(fd/10)*Math.PI*2,off:fd*0.35});
      }
      // [Stage A] Park villa removed
    }
    // [Stage A] Apartments, police station, bank, and towers removed
  });

  // =========================================================================
  // MODULAR PLUG-AND-PLAY BUILDING FACTORY: createDonutFactory(THREE)
  // Integrated from user's Low-Poly Donut Factory asset with:
  // - Full walkable wall height & roofGroup (auto 1P indoors)
  // - Auto-opening front double glass doors + interior divider red door
  // - Real Cafe Cash Register model (createCafeCashRegister)
  // - Full colliders, floorZones & Three.js r128 compatibility
  // =========================================================================
  function createDonutFactory(THREE) {
    const group = new THREE.Group();
    group.name = 'DonutFactory_LowPoly';
    const roofGroup = new THREE.Group();
    const colliders = [];
    const floorZones = [];
    const doors = [];
    const lights = [];

    const mats = {
      floorFront: new THREE.MeshStandardMaterial({ color: 0xf4cfa0, flatShading: true, roughness: 0.85 }),
      floorBack:  new THREE.MeshStandardMaterial({ color: 0xf6e6d4, flatShading: true, roughness: 0.85 }),
      wallCream:  new THREE.MeshStandardMaterial({ color: 0xf7e3c8, flatShading: true, roughness: 0.8 }),
      wallPink:   new THREE.MeshStandardMaterial({ color: 0xe8729b, flatShading: true, roughness: 0.75 }),
      wallBrown:  new THREE.MeshStandardMaterial({ color: 0x9b6b52, flatShading: true, roughness: 0.8 }),
      glass:      new THREE.MeshStandardMaterial({ color: 0x89b4c4, flatShading: true, transparent: true, opacity: 0.48, roughness: 0.18 }),
      wood:       new THREE.MeshStandardMaterial({ color: 0xc48b5a, flatShading: true, roughness: 0.8 }),
      metal:      new THREE.MeshStandardMaterial({ color: 0x9aa2a8, flatShading: true, metalness: 0.35, roughness: 0.5 }),
      ovenDark:   new THREE.MeshStandardMaterial({ color: 0x373436, flatShading: true, roughness: 0.65 }),
      doorRed:    new THREE.MeshStandardMaterial({ color: 0xc74b50, flatShading: true, roughness: 0.7 }),
      plant:      new THREE.MeshStandardMaterial({ color: 0x7da355, flatShading: true, roughness: 0.85 }),
      icingPink:  new THREE.MeshStandardMaterial({ color: 0xff7aa8, flatShading: true, roughness: 0.5 }),
      icingChoc:  new THREE.MeshStandardMaterial({ color: 0x6e3f29, flatShading: true, roughness: 0.6 }),
      dough:      new THREE.MeshStandardMaterial({ color: 0xe8be82, flatShading: true, roughness: 0.75 }),
    };

    function addDFBox(w, h, d, mat, x, y, z, opts = {}) {
      const m = new THREE.Mesh(_getCachedBoxGeo(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = opts.cast !== false;
      m.receiveShadow = opts.recv !== false;
      (opts.parent || group).add(m);
      if (opts.collide) {
        colliders.push({
          minX: x - w / 2, maxX: x + w / 2,
          minY: y - h / 2, maxY: y + h / 2,
          minZ: z - d / 2, maxZ: z + d / 2
        });
      }
      return m;
    }

    // Floors (flush at y=0..0.06 above sidewalk)
    addDFBox(14, 0.06, 10, mats.floorFront, 0, 0.03, 6, { cast: false });
    addDFBox(13, 0.06, 11, mats.floorBack, 0.5, 0.03, -4.5, { cast: false });
    floorZones.push({ minX: -7, maxX: 7, minZ: 1, maxZ: 11, y: 0.06 });
    floorZones.push({ minX: -6, maxX: 7, minZ: -10, maxZ: 1, y: 0.06 });

    const wallH = 4.2;
    const doorH = 2.65;
    const transomH = wallH - doorH;

    // Front wall segments around double-door opening (x: -1.1..+1.1)
    addDFBox(5.9, wallH, 0.5, mats.wallCream, -4.05, wallH / 2, 11, { collide: true });
    addDFBox(5.9, wallH, 0.5, mats.wallCream,  4.05, wallH / 2, 11, { collide: true });
    // Transom above front doors
    addDFBox(2.2, transomH, 0.5, mats.wallPink, 0, doorH + transomH / 2, 11);

    // Pink corner pillars
    addDFBox(0.85, wallH + 0.3, 0.85, mats.wallPink, -7, (wallH + 0.3) / 2, 11, { collide: true });
    addDFBox(0.85, wallH + 0.3, 0.85, mats.wallPink,  7, (wallH + 0.3) / 2, 11, { collide: true });

    // Front side walls
    addDFBox(0.5, wallH, 10, mats.wallCream, -7, wallH / 2, 6, { collide: true });
    addDFBox(0.5, wallH, 10, mats.wallPink,   7, wallH / 2, 6, { collide: true });

    // Divider wall between Front & Back with doorway gap (x: -1.8..0.0)
    addDFBox(5.2, wallH, 0.5, mats.wallCream, -4.4, wallH / 2, 1, { collide: true });
    addDFBox(7.0, wallH, 0.5, mats.wallCream,  3.5, wallH / 2, 1, { collide: true });
    addDFBox(1.8, transomH, 0.5, mats.wallCream, -0.9, doorH + transomH / 2, 1);

    // Back Bakery walls
    addDFBox(0.5, wallH, 11, mats.wallPink,  -6, wallH / 2, -4.5, { collide: true });
    addDFBox(0.5, wallH, 11, mats.wallCream,  7, wallH / 2, -4.5, { collide: true });
    addDFBox(13.5, wallH, 0.5, mats.wallCream, 0.5, wallH / 2, -10, { collide: true });

    // ---- Automatic Opening Front Double Glass Doors ----
    const fDoorState = { open: false, progress: 0, label: 'Donut Factory Entrance' };
    const flPiv = new THREE.Group(); flPiv.position.set(-1.1, 0, 11);
    const frPiv = new THREE.Group(); frPiv.position.set( 1.1, 0, 11);
    addDFBox(1.06, doorH, 0.08, mats.glass, 0.53, doorH / 2, 0, { parent: flPiv, cast: false });
    addDFBox(0.08, doorH, 0.12, mats.wallPink, 0.04, doorH / 2, 0, { parent: flPiv });
    addDFBox(0.08, doorH, 0.12, mats.wallPink, 1.02, doorH / 2, 0, { parent: flPiv });
    addDFBox(1.06, 0.14, 0.12, mats.wallPink, 0.53, 0.07, 0, { parent: flPiv });
    addDFBox(1.06, 0.12, 0.12, mats.wallPink, 0.53, doorH - 0.06, 0, { parent: flPiv });

    addDFBox(1.06, doorH, 0.08, mats.glass, -0.53, doorH / 2, 0, { parent: frPiv, cast: false });
    addDFBox(0.08, doorH, 0.12, mats.wallPink, -0.04, doorH / 2, 0, { parent: frPiv });
    addDFBox(0.08, doorH, 0.12, mats.wallPink, -1.02, doorH / 2, 0, { parent: frPiv });
    addDFBox(1.06, 0.14, 0.12, mats.wallPink, -0.53, 0.07, 0, { parent: frPiv });
    addDFBox(1.06, 0.12, 0.12, mats.wallPink, -0.53, doorH - 0.06, 0, { parent: frPiv });
    group.add(flPiv, frPiv);
    const fDoorCol = { minX: -1.1, maxX: 1.1, minY: 0, maxY: doorH, minZ: 10.75, maxZ: 11.25, active: true };
    colliders.push(fDoorCol);
    doors.push({
      state: fDoorState,
      pos: new THREE.Vector3(0, 1.3, 11),
      collider: fDoorCol,
      apply(p) {
        flPiv.rotation.y = -p * 1.58;
        frPiv.rotation.y =  p * 1.58;
        fDoorCol.active = p < 0.6;
      }
    });

    // ---- Automatic Opening Interior Divider Red Door ----
    const bDoorState = { open: false, progress: 0, label: 'Bakery Door' };
    const bPiv = new THREE.Group(); bPiv.position.set(-1.8, 0, 1);
    addDFBox(1.76, doorH, 0.14, mats.doorRed, 0.88, doorH / 2, 0, { parent: bPiv });
    addDFBox(0.10, 0.24, 0.22, mats.metal, 1.52, 1.15, 0, { parent: bPiv, cast: false });
    group.add(bPiv);
    const bDoorCol = { minX: -1.8, maxX: 0.0, minY: 0, maxY: doorH, minZ: 0.75, maxZ: 1.25, active: true };
    colliders.push(bDoorCol);
    doors.push({
      state: bDoorState,
      pos: new THREE.Vector3(-0.9, 1.3, 1),
      collider: bDoorCol,
      apply(p) {
        bPiv.rotation.y = -p * 1.55;
        bDoorCol.active = p < 0.6;
      }
    });

    // Signboard "DONUT FACTORY" (Three.js r128 compatible)
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 160;
    const ctx = signCanvas.getContext('2d');
    ctx.fillStyle = '#e8729b';
    ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = '#fff5e8';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 496, 144);
    ctx.fillStyle = '#ffe99e';
    ctx.font = '900 68px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DONUT', 256, 76);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 44px sans-serif';
    ctx.fillText('FACTORY', 256, 130);
    const signTex = new THREE.CanvasTexture(signCanvas);
    if (typeof THREE.sRGBEncoding !== 'undefined') signTex.encoding = THREE.sRGBEncoding;
    const signMesh = new THREE.Mesh(
      _getCachedBoxGeo(5.6, 1.5, 0.35),
      new THREE.MeshStandardMaterial({ map: signTex, flatShading: true })
    );
    signMesh.position.set(0, 3.65, 11.42);
    signMesh.castShadow = true;
    group.add(signMesh);

    // Exterior bushes
    [[-5.2, 11.9], [-3.8, 11.9], [3.6, 11.9], [5.4, 11.9]].forEach(([bx, bz]) => {
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), mats.plant);
      bush.position.set(bx, 0.45, bz);
      bush.castShadow = true;
      group.add(bush);
    });

    // Helper: Low-poly Donut
    function makeDonut(icingMat, dx, dy, dz, scale = 0.22) {
      const dg = new THREE.Group();
      const base = new THREE.Mesh(new THREE.TorusGeometry(scale, scale * 0.42, 6, 10), mats.dough);
      base.rotation.x = Math.PI / 2;
      const glaze = new THREE.Mesh(new THREE.TorusGeometry(scale, scale * 0.45, 6, 10), icingMat);
      glaze.rotation.x = Math.PI / 2;
      glaze.position.y = scale * 0.16;
      dg.add(base, glaze);
      dg.position.set(dx, dy, dz);
      dg.castShadow = false;
      group.add(dg);
    }

    // Counter & Glass Display Case
    addDFBox(5.6, 1.05, 1.3, mats.wallCream, 2.2, 0.56, 6.2, { collide: true });
    addDFBox(3.2, 0.85, 1.15, mats.glass, 1.3, 1.49, 6.2, { cast: false });

    // Real Cafe Cash Register Model placed on Donut Factory counter!
    let cashRegAsset = null;
    if (typeof createCafeCashRegister === 'function') {
      try {
        cashRegAsset = createCafeCashRegister(THREE);
        cashRegAsset.group.position.set(4.15, 1.085, 6.2);
        cashRegAsset.group.rotation.y = Math.PI;
        cashRegAsset.group.scale.setScalar(1.22);
        group.add(cashRegAsset.group);
      } catch (_) {}
    }
    if (!cashRegAsset) {
      addDFBox(0.8, 0.65, 0.7, mats.metal, 4.2, 1.41, 6.2);
    }

    // Donuts inside display case
    const icings = [mats.icingPink, mats.icingChoc, mats.icingPink];
    for (let i = 0; i < 9; i++) {
      makeDonut(icings[i % 3], 0.1 + (i % 3) * 1.1, 1.29, 5.9 + Math.floor(i / 3) * 0.35, 0.18);
    }

    // Drinks / Pastry Shelves on right wall
    addDFBox(1.1, 2.1, 2.8, mats.metal, 6.1, 1.08, 4.2, { collide: true });
    addDFBox(0.8, 1.8, 2.2, mats.wood,  6.2, 0.93, 8.2, { collide: true });

    // Seating Tables
    function makeTable(tx, tz) {
      addDFBox(1.5, 0.14, 1.5, mats.wood, tx, 0.88, tz, { collide: true });
      addDFBox(0.22, 0.85, 0.22, mats.metal, tx, 0.45, tz);
      [[-0.95, 0], [0.95, 0]].forEach(([ox, oz]) => {
        addDFBox(0.55, 0.12, 0.55, mats.wallPink, tx + ox, 0.52, tz + oz);
        addDFBox(0.55, 0.65, 0.12, mats.wallPink, tx + ox, 0.87, tz + oz - 0.22);
      });
    }
    makeTable(-4.2, 5.5);
    makeTable(-4.2, 8.8);

    // Back Bakery: Oven + Chimney poking cleanly through the roof
    addDFBox(2.7, 2.5, 2.1, mats.ovenDark, 1.2, 1.28, -8.5, { collide: true });
    addDFBox(0.7, 3.2, 0.7, mats.metal,    1.2, 3.65, -8.5);

    // Prep Tables
    addDFBox(3.4, 0.95, 1.6, mats.metal, 0.8, 0.51, -4.5, { collide: true });
    addDFBox(2.8, 0.95, 1.2, mats.metal, 4.8, 0.51, -7.2, { collide: true });
    addDFBox(0.9, 0.12, 0.6, mats.wood,  0.5, 1.05, -4.5);
    makeDonut(mats.icingPink, 1.5, 1.11, -4.5, 0.17);
    makeDonut(mats.icingChoc, 2.0, 1.11, -4.5, 0.17);

    // Storage shelves & Fridge
    addDFBox(1.1, 2.2, 3.2, mats.metal, -5.1, 1.13, -5.2, { collide: true });
    addDFBox(1.4, 2.2, 1.4, mats.metal,  6.0, 1.13, -8.8, { collide: true });

    // Roof (roofGroup for auto 1P camera indoors)
    addDFBox(15.2, 0.35, 11.4, mats.wallBrown, 0,   wallH + 0.175,  6,   { parent: roofGroup });
    addDFBox(14.2, 0.35, 12.2, mats.wallBrown, 0.5, wallH + 0.175, -4.5, { parent: roofGroup });
    group.add(roofGroup);

    // Interior warm ambient lights (lightweight PointLights)
    const lFront = new THREE.PointLight(0xfff1dc, 0.9, 14, 1.5);
    lFront.position.set(0, 3.6, 6);
    group.add(lFront); lights.push(lFront);
    const lBack = new THREE.PointLight(0xfff5e6, 0.8, 13, 1.5);
    lBack.position.set(0.5, 3.6, -4.5);
    group.add(lBack); lights.push(lBack);

    function update(dt) {
      const k = Math.min(1, dt * 8.5);
      for (const d of doors) {
        const tgt = d.state.open ? 1 : 0;
        if (Math.abs(tgt - d.state.progress) > 0.002) {
          d.state.progress += (tgt - d.state.progress) * k;
          d.apply(d.state.progress);
        }
      }
    }

    return {
      group,
      roofGroup,
      colliders,
      floorZones,
      doors,
      lights,
      cashRegister: cashRegAsset,
      update
    };
  }

  // [Stage A] buildAmmuNationInterior() removed — only buildModShop() remains
  buildModShop();
  const DONUT_FACTORY_POS = { x: -50, z: 48 };
  const donutFactoryBldg = mountModularBuilding(createDonutFactory(THREE), DONUT_FACTORY_POS.x, 0.22, DONUT_FACTORY_POS.z, 'DonutFactory', Math.PI);
  if (typeof addInteriorZone === 'function') {
    addInteriorZone(DONUT_FACTORY_POS.x, DONUT_FACTORY_POS.z, 14.5, 21.5, 'Donut Factory');
  }


