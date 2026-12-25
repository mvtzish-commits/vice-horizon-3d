  // =========================================================================
  // 4B. MILITARY BASE EXPANSION
  // =========================================================================
  const BASE_MIN_X = 240, BASE_MAX_X = 640, BASE_MIN_Z = -200, BASE_MAX_Z = 200;
  const BASE_CX = 440, BASE_CZ = 0;
  const BASE_ARMORY_POS = { x: 540, z: 100 };
  const BASE_HELI_POS = { x: 540, z: -100 };
  const BASE_GARAGE_POS = { x: 340, z: -124 };
  const baseSoldiers = [];
  const baseParkedChoppers = [];
  let baseAlerted = false;
  let baseGate = { mesh: null, broken: false, hp: 160, colIdx: -1 };

  function makeHelipadTex() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#334155'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#facc15'; g.lineWidth = 10;
    g.beginPath(); g.arc(128, 128, 108, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#f8fafc';
    g.fillRect(78, 58, 22, 140); g.fillRect(156, 58, 22, 140); g.fillRect(78, 116, 100, 24);
    return new THREE.CanvasTexture(c);
  }

  function makeMilitaryTankMesh() {
    const g = new THREE.Group();
    g.rotation.order = 'YXZ';
    const olive = new THREE.MeshStandardMaterial({ color: 0x3f4d2d, roughness: 0.72, metalness: 0.18, flatShading: true });
    const oliveDk = new THREE.MeshStandardMaterial({ color: 0x2c3620, roughness: 0.78, flatShading: true });
    const dark = new THREE.MeshStandardMaterial({ color: 0x181c16, roughness: 0.88, metalness: 0.35 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.78, roughness: 0.28 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.9, roughness: 0.12 });
    const lampF = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
    const lampR = new THREE.MeshBasicMaterial({ color: 0xef4444 });

    const hull = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.05, 5.6), olive); hull.position.set(0, 1.05, 0.1); g.add(hull);
    const glacis = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.65, 1.5), olive); glacis.position.set(0, 0.98, -2.95); glacis.rotation.x = 0.56; g.add(glacis);
    const engDeck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 1.5), oliveDk); engDeck.position.set(0, 1.60, 2.05); g.add(engDeck);
    for (let i = 0; i < 4; i++) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.18), dark);
      vent.position.set(0, 1.65, 1.55 + i * 0.32); g.add(vent);
    }

    [-1.62, 1.62].forEach(tx => {
      const trackPod = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.92, 6.4), dark);
      trackPod.position.set(tx, 0.52, 0); g.add(trackPod);
      for (let s = 0; s < 5; s++) {
        const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 1.18), oliveDk);
        skirt.position.set(tx + (tx < 0 ? -0.38 : 0.38), 1.06, -2.4 + s * 1.2); g.add(skirt);
      }
      for (let w = 0; w < 6; w++) {
        const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.78, 10), steel);
        wh.rotation.z = Math.PI / 2; wh.position.set(tx, 0.38, -2.25 + w * 0.9); g.add(wh);
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.84, 8), dark);
        hub.rotation.z = Math.PI / 2; hub.position.set(tx, 0.38, -2.25 + w * 0.9); g.add(hub);
      }
      [-2.95, 2.95].forEach(sz => {
        const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.78, 10), oliveDk);
        sp.rotation.z = Math.PI / 2; sp.position.set(tx, 0.74, sz); g.add(sp);
      });
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.1), lampF); hl.position.set(tx * 0.78, 1.38, -3.12); g.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.1), lampR); tl.position.set(tx * 0.78, 1.32, 2.92); g.add(tl);
    });

    const turretGroup = new THREE.Group(); turretGroup.position.set(0, 2.02, 0.15);
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.56, 0.88, 6), olive);
    turretGroup.add(turret);
    const bustle = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.48, 0.95), oliveDk);
    bustle.position.set(0, 0.13, 1.40); turretGroup.add(bustle);
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.46), dark);
    sight.position.set(-0.55, 0.60, -0.50); turretGroup.add(sight);
    const sightLens = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.18), glass);
    sightLens.position.set(-0.55, 0.60, -0.74); sightLens.rotation.y = Math.PI; turretGroup.add(sightLens);

    const gunPivot = new THREE.Group(); gunPivot.position.set(0, 0.02, -1.15);
    const mantlet = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.56, 0.65), oliveDk);
    mantlet.position.set(0, 0, -0.15); gunPivot.add(mantlet);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 4.6, 12, 1, true), steel);
    barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.02, -2.20); gunPivot.add(barrel);
    const evac = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.85, 12), oliveDk);
    evac.rotation.x = Math.PI / 2; evac.position.set(0, 0.02, -1.55); gunPivot.add(evac);
    const muzzle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 8, 12), dark);
    muzzle.position.set(0, 0.02, -4.50); gunPivot.add(muzzle);
    const muzzleNode = new THREE.Object3D(); muzzleNode.position.set(0, 0.02, -5.25); gunPivot.add(muzzleNode);
    turretGroup.add(gunPivot);

    [[-0.4, 0.50, 0.20], [0.42, 0.50, 0.10]].forEach(([hx, hy, hz]) => {
      const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.35, 0.14, 8), oliveDk);
      hatch.position.set(hx, hy, hz); turretGroup.add(hatch);
    });
    const mg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.95), dark);
    mg.position.set(0.42, 0.73, -0.35); turretGroup.add(mg);
    [-1.08, 1.08].forEach(sx => {
      const smoke = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.42), dark);
      smoke.position.set(sx, 0.06, -0.93); smoke.rotation.y = sx < 0 ? 0.35 : -0.35; turretGroup.add(smoke);
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.022, 2.4, 6), dark);
      ant.position.set(sx * 0.72, 1.33, 1.30); ant.rotation.z = sx < 0 ? 0.08 : -0.08; turretGroup.add(ant);
    });
    g.add(turretGroup);
    g.userData = { turretGroup, gunPivot, muzzleNode };
    return g;
  }

  function makeMilitaryAPCMesh() {
    const g = new THREE.Group();
    g.rotation.order = 'YXZ';
    const sand = new THREE.MeshStandardMaterial({ color: 0x5c6648, roughness: 0.72, metalness: 0.16, flatShading: true });
    const sandDk = new THREE.MeshStandardMaterial({ color: 0x3e4630, roughness: 0.78, flatShading: true });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1a1d18, roughness: 0.9 });
    const rim = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.72, roughness: 0.32 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.88, roughness: 0.14 });
    const lampF = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
    const lampR = new THREE.MeshBasicMaterial({ color: 0xef4444 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(2.75, 1.45, 5.7), sand); body.position.set(0, 1.38, 0.15); g.add(body);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.42, 5.2), sandDk); upper.position.set(0, 2.22, 0.25); g.add(upper);
    const slope = new THREE.Mesh(new THREE.BoxGeometry(2.68, 1.22, 1.55), sand); slope.position.set(0, 1.22, -3.0); slope.rotation.x = 0.56; g.add(slope);
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.25, 0.16), sandDk); ramp.position.set(0, 1.28, 3.02); g.add(ramp);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, 0.12), glass); visor.position.set(0, 1.98, -2.52); g.add(visor);
    [-1.4, 1.4].forEach(sx => {
      const fender = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 5.8), sandDk);
      fender.position.set(sx, 1.08, 0); g.add(fender);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.42, 1.5), sandDk);
      box.position.set(sx, 1.65, 1.3); g.add(box);
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.1), lampF); hl.position.set(sx * 0.72, 1.35, -3.28); g.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.1), lampR); tl.position.set(sx * 0.72, 1.28, 3.06); g.add(tl);
    });

    [-2.0, -0.68, 0.68, 2.0].forEach(wz => {
      [-1.50, 1.50].forEach(wx => {
        const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.40, 14), dark);
        wh.rotation.z = Math.PI / 2; wh.position.set(wx, 0.52, wz); g.add(wh);
        const r = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.43, 10), rim);
        r.rotation.z = Math.PI / 2; r.position.set(wx, 0.52, wz); g.add(r);
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.46, 8), dark);
        hub.rotation.z = Math.PI / 2; hub.position.set(wx, 0.52, wz); g.add(hub);
      });
    });

    // Articulated Remote Weapon Station (RWS) turret + gun pivot + muzzle node
    const rwsTurret = new THREE.Group();
    rwsTurret.position.set(0, 2.52, -0.5);
    const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.72, 0.28, 10), sandDk);
    rwsTurret.add(baseRing);
    const turret = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.42, 0.92), dark);
    turret.position.set(0, 0.26, 0);
    rwsTurret.add(turret);
    const rwsOpt = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.34), rim);
    rwsOpt.position.set(-0.42, 0.28, -0.12);
    rwsTurret.add(rwsOpt);
    const ammo = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.42), sand);
    ammo.position.set(0.45, 0.26, 0.05);
    rwsTurret.add(ammo);

    const rwsGunPivot = new THREE.Group();
    rwsGunPivot.position.set(0.08, 0.30, -0.35);
    const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 2.1, 8), dark);
    gun.rotation.x = Math.PI / 2;
    gun.position.set(0, 0, -0.90);
    rwsGunPivot.add(gun);
    const muzzleNode = new THREE.Object3D();
    muzzleNode.position.set(0, 0, -2.05);
    rwsGunPivot.add(muzzleNode);
    rwsTurret.add(rwsGunPivot);
    g.add(rwsTurret);

    [-0.75, 0.75].forEach(ax => {
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 2.1, 6), dark);
      ant.position.set(ax, 3.45, 2.25); g.add(ant);
    });
    g.userData = { rwsTurret, rwsGunPivot, muzzleNode };
    return g;
  }

  function makeStaticChopperMesh() {
    const g = new THREE.Group();
    g.rotation.order = 'YXZ';
    const olive = new THREE.MeshStandardMaterial({ color: 0x2f3b26, roughness: 0.56, metalness: 0.32, flatShading: true });
    const oliveDk = new THREE.MeshStandardMaterial({ color: 0x1e2619, roughness: 0.65, metalness: 0.4 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.7 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.88, roughness: 0.08, transparent: true, opacity: 0.88 });

    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.65, 4.8), olive); hull.position.set(0, 1.62, 0.1); g.add(hull);
    const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 1.18, 1.65, 8), olive); nose.rotation.x = -Math.PI / 2; nose.position.set(0, 1.48, -2.95); g.add(nose);
    const cowl = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.62, 2.8), oliveDk); cowl.position.set(0, 2.55, 0.4); g.add(cowl);
    [-1.02, 1.02].forEach(ex => {
      const nac = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 1.5, 10), dark);
      nac.rotation.x = Math.PI / 2; nac.position.set(ex, 2.45, 0.95); g.add(nac);
    });

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.96, 1.95), glass); canopy.position.set(0, 1.88, -2.1); canopy.rotation.x = 0.22; g.add(canopy);
    const cFrame = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.02, 2.02), dark); cFrame.position.set(0, 1.90, -2.1); cFrame.rotation.x = 0.22; g.add(cFrame);

    [-1.95, 1.95].forEach(wx => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.16, 1.1), oliveDk);
      wing.position.set(wx, 1.55, -0.35); wing.rotation.z = wx < 0 ? 0.08 : -0.08; g.add(wing);
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.4, 10), dark);
      pod.rotation.x = Math.PI / 2; pod.position.set(wx * 1.12, 1.32, -0.45); g.add(pod);
    });

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.68, 4.6), olive); tail.position.set(0, 1.98, 4.4); g.add(tail);
    const hStab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 0.72), oliveDk); hStab.position.set(0, 1.95, 5.9); g.add(hStab);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.95, 1.1), olive); fin.position.set(0, 2.72, 6.55); fin.rotation.x = -0.25; g.add(fin);
    const tHub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.35, 8), dark); tHub.rotation.z = Math.PI / 2; tHub.position.set(0.28, 3.05, 6.72); g.add(tHub);
    const tBlade1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.95, 0.18), dark);
    const tBlade2 = tBlade1.clone(); tBlade2.rotation.x = Math.PI / 2;
    const tailRotorG = new THREE.Group(); tailRotorG.position.set(0.42, 3.05, 6.72);
    tailRotorG.add(tBlade1); tailRotorG.add(tBlade2);
    g.add(tailRotorG);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 0.68, 10), dark); mast.position.set(0, 2.96, 0.2); g.add(mast);
    const mHub = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.22, 12), oliveDk); mHub.position.set(0, 3.22, 0.2); g.add(mHub);
    const mainRotorG = new THREE.Group(); mainRotorG.position.set(0, 3.26, 0.2);
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.08, 0.40), dark); mainRotorG.add(blade1);
    const blade2 = blade1.clone(); blade2.rotation.y = Math.PI / 2; mainRotorG.add(blade2);
    g.add(mainRotorG);

    // Under-chin cannon turret (mounted underneath the helicopter nose/belly)
    const chinMount = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.30, 0.24, 10), dark);
    chinMount.position.set(0, 0.72, -2.15);
    g.add(chinMount);
    const chinGunPivot = new THREE.Group();
    chinGunPivot.position.set(0, 0.54, -2.25);
    const chinBody = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.62), oliveDk);
    chinGunPivot.add(chinBody);
    const chinBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 1.45, 8), dark);
    chinBarrel.rotation.x = Math.PI / 2;
    chinBarrel.position.set(0, -0.02, -0.92);
    chinGunPivot.add(chinBarrel);
    const chinTip = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.16, 8), dark);
    chinTip.rotation.x = Math.PI / 2;
    chinTip.position.set(0, -0.02, -1.66);
    chinGunPivot.add(chinTip);
    const muzzleNode = new THREE.Object3D();
    muzzleNode.position.set(0, -0.02, -1.82);
    chinGunPivot.add(muzzleNode);
    g.add(chinGunPivot);

    g.userData = { mainRotor: mainRotorG, tailRotor: tailRotorG, chinGunPivot, muzzleNode };

    [-1.18, 1.18].forEach(sx => {
      const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 5.2, 8), dark);
      skid.rotation.x = Math.PI / 2; skid.position.set(sx, 0.22, -0.1); g.add(skid);
      [-1.3, 1.2].forEach(sz => {
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.95, 6), dark);
        strut.position.set(sx * 0.85, 0.58, sz); strut.rotation.z = sx < 0 ? -0.38 : 0.38; g.add(strut);
      });
    });
    return g;
  }

  function spawnBaseSoldier(x, z, name='Soldier', isFemale=false) {
    const m = createSpecialPersonMesh('soldier', {
      skinHex: isFemale ? 0xe8be94 : 0xd8a47f,
      hasShades: false
    });
    if (m.userData && m.userData.handR) {
      const rMesh = buildWeaponMesh(WEAPONS[4], false);
      rMesh.position.set(0, -0.02, -0.05);
      m.userData.handR.add(rMesh);
      m.userData._aiWpProp = rMesh;
      m.userData._aiWpKind = 'rifle';
    }
    m.position.set(x, 0, z);
    scene.add(m);
    baseSoldiers.push({ mesh: m, x, z, y: 0, homeX: x, homeZ: z, hp: 110, maxHp: 110, dead: false, respawnTimer: 0, shootCd: 0.7 + Math.random()*0.9, phase: Math.random()*6, name, isFemale });
  }

  function buildMilitaryBase() {
    const baseGround = new THREE.Mesh(new THREE.PlaneGeometry(BASE_MAX_X - BASE_MIN_X, BASE_MAX_Z - BASE_MIN_Z), new THREE.MeshStandardMaterial({ color: 0x4b5246, roughness: 0.92 }));
    baseGround.rotation.x = -Math.PI/2; baseGround.position.set(BASE_CX, 0.02, BASE_CZ); scene.add(baseGround);
    const connRoad = new THREE.Mesh(new THREE.PlaneGeometry(66, 20), mainRoadMat);
    connRoad.rotation.x = -Math.PI/2; connRoad.position.set(210, 0.03, 0); scene.add(connRoad);
    addInteriorZone(BASE_CX, BASE_CZ, 400, 400, 'Military Base');

    const wallMat = new THREE.MeshStandardMaterial({ map: makeBrickTex('#5a6158', '#4d534b', '#2f342e', 16, 1), roughness: 0.9 });
    const wireMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.35 });
    function addBaseWallSeg(wx, wz, ww, wd) {
      const wm = new THREE.Mesh(new THREE.BoxGeometry(ww, 5.2, wd), wallMat);
      wm.position.set(wx, 2.6, wz); scene.add(wm);
      addCol(wx, wz, ww, wd, 0, 5.4);
      const len = Math.max(ww, wd);
      const isX = ww > wd;
      [5.55, 6.05].forEach(wy => {
        const strand = new THREE.Mesh(new THREE.BoxGeometry(isX ? len : 0.08, 0.08, isX ? 0.08 : len), wireMat);
        strand.position.set(wx, wy, wz); scene.add(strand);
      });
    }
    addBaseWallSeg(BASE_CX, BASE_MIN_Z, 400, 2.2);
    addBaseWallSeg(BASE_CX, BASE_MAX_Z, 400, 2.2);
    addBaseWallSeg(BASE_MAX_X, BASE_CZ, 2.2, 400);
    addBaseWallSeg(BASE_MIN_X, -107, 2.2, 186);
    addBaseWallSeg(BASE_MIN_X, 104, 2.2, 192);
    const sepPillar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 5.2, 1.4), wallMat);
    sepPillar.position.set(BASE_MIN_X, 2.6, -9.2); scene.add(sepPillar); addCol(BASE_MIN_X, -9.2, 2.2, 1.4, 0, 5.4);

    const gateTex = makeAwningTex('#eab308', '#0f172a', 12);
    const gateMesh = new THREE.Mesh(new THREE.BoxGeometry(0.6, 3.6, 15.2), new THREE.MeshStandardMaterial({ map: gateTex, metalness: 0.5, roughness: 0.4 }));
    gateMesh.position.set(BASE_MIN_X, 1.9, 0); scene.add(gateMesh);
    baseGate.mesh = gateMesh;
    baseGate.colIdx = colliders.length;
    addCol(BASE_MIN_X, 0, 1.0, 15.2, 0, 4.0);
    [-8.1, 8.1].forEach(gz => {
      const gp = new THREE.Mesh(new THREE.BoxGeometry(1.1, 4.4, 1.1), new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.82 }));
      gp.position.set(BASE_MIN_X, 2.2, gz); scene.add(gp);
      const gb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
      gb.position.set(BASE_MIN_X, 4.6, gz); scene.add(gb);
    });
    // [Stage A] Gate booth removed
    const bSign = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 1.8), new THREE.MeshBasicMaterial({ map: makeSignTex('MILITARY BASE', '#1e293b', '#facc15') }));
    bSign.position.set(BASE_MIN_X - 1.25, 6.2, 0); bSign.rotation.y = -Math.PI/2; scene.add(bSign);
    spawnBaseSoldier(BASE_MIN_X + 3.2, 8.2, 'Gate Officer', true);
    spawnBaseSoldier(BASE_MIN_X + 3.2, -11.5, 'Gate Guard', false);

    const rEW = new THREE.Mesh(new THREE.PlaneGeometry(396, 18), mainRoadMat);
    rEW.rotation.x = -Math.PI/2; rEW.position.set(BASE_CX, 0.04, 0); scene.add(rEW);
    const rNS = new THREE.Mesh(new THREE.PlaneGeometry(18, 396), mainRoadMat);
    rNS.rotation.x = -Math.PI/2; rNS.position.set(BASE_CX, 0.045, 0); scene.add(rNS);
    for (let x = BASE_MIN_X + 18; x < BASE_MAX_X - 12; x += 14) {
      const d1 = new THREE.Mesh(new THREE.PlaneGeometry(6, 0.45), dashMat);
      d1.rotation.x = -Math.PI/2; d1.position.set(x, 0.055, 0); scene.add(d1);
    }
    for (let z = BASE_MIN_Z + 18; z < BASE_MAX_Z - 12; z += 14) {
      const d2 = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 6), dashMat);
      d2.rotation.x = -Math.PI/2; d2.position.set(BASE_CX, 0.055, z); scene.add(d2);
    }

    [[310, -68, 1], [336, -68, 2]].forEach(([tx, tz, idx]) => {
      const tm = makeMilitaryTankMesh(); tm.position.set(tx, 0, tz); tm.rotation.y = Math.PI/2; scene.add(tm);
      const tSpec = { name: `MERKAVA TANK ${idx}`, label: 'Tank', color: 0x3f4d2d, length: 6.2, width: 3.4, height: 2.2, mass: 4200, cgY: 0.6, maxSpeed: 22, accel: 16, brake: 22, grip: 10.5, driftGrip: 6.0, turnRate: 1.75, rollFactor: 0.02, maxHp: 3900, pos: [tx, tz], rot: Math.PI/2 };
      vehicles.push({ spec: tSpec, vehType: 'tank', isMilitary: true, fireCd: 0, mesh: tm, chassis: tm, body: tm, wheels: [], blMat: { color: { setHex: ()=>{} } }, redBar: null, blueBar: null, x: tx, z: tz, y: 0, yaw: Math.PI/2, vx: 0, vz: 0, vy: 0, speed: 0, steer: 0, roll: 0, pitch: 0, _prevVf: 0, drifting: false, hp: 3900, dead: false, respawnTimer: 0, isTraffic: false, isPolice: false, _wreckShown: false });
    });
    [[362, -68, 1], [388, -68, 2]].forEach(([ax, az, idx]) => {
      const am = makeMilitaryAPCMesh(); am.position.set(ax, 0, az); am.rotation.y = Math.PI/2; scene.add(am);
      const aSpec = { name: `NAMER APC ${idx}`, label: 'APC', color: 0x5c6648, length: 5.8, width: 2.8, height: 2.1, mass: 2800, cgY: 0.55, maxSpeed: 30, accel: 22, brake: 26, grip: 9.2, driftGrip: 3.2, turnRate: 2.15, rollFactor: 0.035, maxHp: 850, pos: [ax, az], rot: Math.PI/2 };
      vehicles.push({ spec: aSpec, vehType: 'apc', isMilitary: true, fireCd: 0, mesh: am, chassis: am, body: am, wheels: [], blMat: { color: { setHex: ()=>{} } }, redBar: null, blueBar: null, x: ax, z: az, y: 0, yaw: Math.PI/2, vx: 0, vz: 0, vy: 0, speed: 0, steer: 0, roll: 0, pitch: 0, _prevVf: 0, drifting: false, hp: 850, dead: false, respawnTimer: 0, isTraffic: false, isPolice: false, _wreckShown: false });
    });

    [ [318, -98], [358, -98] ].forEach(([rx, rz], idx) => {
      const rangerSpec = { name: `MILITARY RANGER ${idx+1}`, label: 'Military Ranger', color: 0x4d5d35, length: 4.5, width: 2.1, height: 1.45, mass: 1950, cgY: 0.5, maxSpeed: 40, accel: 28, brake: 32, grip: 8.6, driftGrip: 1.8, turnRate: 2.5, rollFactor: 0.07, maxHp: 320, rack: true, pos: [rx, rz], rot: Math.PI };
      const built = createCarMesh(rangerSpec, false); built.g.position.set(rx, 0, rz); built.g.rotation.y = rangerSpec.rot;
      vehicles.push({ spec: rangerSpec, mesh: built.g, chassis: built.chassis, body: built.body, wheels: built.wheels, blMat: built.blMat, redBar: null, blueBar: null, x: rx, z: rz, y: 0, yaw: rangerSpec.rot, vx: 0, vz: 0, vy: 0, speed: 0, steer: 0, roll: 0, pitch: 0, _prevVf: 0, drifting: false, hp: rangerSpec.maxHp, dead: false, respawnTimer: 0, isTraffic: false, isPolice: false, _wreckShown: false });
    });

    // [Stage A] Military Motor Pool garage removed
    spawnBaseSoldier(325, -52, 'Motor Pool Soldier');
    spawnBaseSoldier(375, -52, 'Motor Pool Soldier');

    const hpTex = makeHelipadTex();
    [[515, -100], [565, -100]].forEach(([hx, hz]) => {
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), new THREE.MeshBasicMaterial({ map: hpTex }));
      pad.rotation.x = -Math.PI/2; pad.position.set(hx, 0.06, hz); scene.add(pad);
    });
    const parkCount = Math.max(1, Math.floor(Math.random() * 3));
    [[515, -100], [565, -100]].slice(0, parkCount).forEach(([hx, hz], idx) => {
      const ch = makeStaticChopperMesh(); ch.position.set(hx, 0, hz); scene.add(ch);
      baseParkedChoppers.push(ch);
      const hSpec = { name: `APACHE HELI ${idx+1}`, label: 'Attack Helicopter', color: 0x2f3b26, length: 6.2, width: 2.8, height: 2.6, mass: 2200, cgY: 0.7, maxSpeed: 54, accel: 34, brake: 28, grip: 6.5, driftGrip: 2.5, turnRate: 2.35, rollFactor: 0.08, maxHp: 620, pos: [hx, hz], rot: 0 };
      vehicles.push({ spec: hSpec, vehType: 'chopper', isMilitary: true, fireCd: 0, mesh: ch, chassis: ch, body: ch, wheels: [], blMat: { color: { setHex: ()=>{} } }, redBar: null, blueBar: null, x: hx, z: hz, y: 0, yaw: 0, vx: 0, vz: 0, vy: 0, speed: 0, steer: 0, roll: 0, pitch: 0, _prevVf: 0, drifting: false, hp: 620, dead: false, respawnTimer: 0, isTraffic: false, isPolice: false, _wreckShown: false });
    });
    // [Stage A] Control tower removed
    spawnBaseSoldier(502, -88, 'Helipad Soldier');
    spawnBaseSoldier(540, -82, 'Helipad Soldier');
    spawnBaseSoldier(578, -88, 'Helipad Soldier');

    // [Stage A] Military barracks removed

    // [Stage A] Military Free Armory removed

    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.88 });
    const steelDark = new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.65, roughness: 0.42 });
    const oliveCrate = new THREE.MeshStandardMaterial({ color: 0x3f4d2d, roughness: 0.82 });
    const sandbagMat = new THREE.MeshStandardMaterial({ color: 0xa6946b, roughness: 0.94 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.86 });
    const hazardMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.6 });

    // [Stage A] 4 guard towers removed

    const radarPed = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.8, 6.2, 10), concreteMat);
    radarPed.position.set(578, 3.1, -142); scene.add(radarPed); addCol(578, -142, 5.2, 5.2, 0, 6.2);
    const radarHead = new THREE.Group(); radarHead.position.set(578, 6.6, -142);
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 0.8, 1.4, 14), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.4, roughness: 0.4 }));
    dish.rotation.x = Math.PI * 0.32; dish.position.set(0, 1.4, 0.6); radarHead.add(dish);
    const feed = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.6, 6), steelDark);
    feed.rotation.x = Math.PI * 0.32; feed.position.set(0, 2.2, 1.8); radarHead.add(feed);
    scene.add(radarHead);
    window._baseRadar = radarHead;

    const mast = new THREE.Group(); mast.position.set(604, 0, -142);
    for (let s = 0; s < 5; s++) {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(1.1 - s*0.14, 4.0, 1.1 - s*0.14), new THREE.MeshStandardMaterial({ color: s % 2 === 0 ? 0xdc2626 : 0xf8fafc, roughness: 0.5 }));
      seg.position.y = 2.0 + s * 4.0; mast.add(seg);
    }
    const mastLight = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    mastLight.position.y = 20.5; mast.add(mastLight);
    window._baseMastLight = mastLight;
    scene.add(mast); addCol(604, -142, 1.6, 1.6, 0, 20);

    const fuelCurb = new THREE.Mesh(new THREE.BoxGeometry(20, 0.45, 9), concreteMat);
    fuelCurb.position.set(276, 0.22, -146); scene.add(fuelCurb);
    [270, 276, 282].forEach(fx => {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 8.2, 16), new THREE.MeshStandardMaterial({ color: 0xd6d3d1, metalness: 0.62, roughness: 0.32 }));
      tank.rotation.x = Math.PI / 2; tank.position.set(fx, 2.55, -146); scene.add(tank);
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(2.14, 2.14, 0.85, 16), hazardMat);
      stripe.rotation.x = Math.PI / 2; stripe.position.set(fx, 2.55, -146); scene.add(stripe);
      [-2.6, 2.6].forEach(dz => {
        const sad = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.9, 0.55), concreteMat);
        sad.position.set(fx, 0.68, -146 + dz); scene.add(sad);
      });
      const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.75, 8), steelDark);
      valve.position.set(fx, 4.75, -146); scene.add(valve);
      const boll = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.05, 8), hazardMat);
      boll.position.set(fx, 0.52, -140.8); scene.add(boll);
      addCol(fx, -146, 4.2, 8.2, 0, 4.8);
    });

    function addContainer(x, z, rotY, hex, y=0) {
      const cg = new THREE.Group();
      const hexStr = '#' + hex.toString(16).padStart(6, '0');
      const cMat = new THREE.MeshStandardMaterial({ map: makeGarageMetalTex(hexStr, '#1e293b', '#64748b'), roughness: 0.68, metalness: 0.35 });
      const c = new THREE.Mesh(new THREE.BoxGeometry(6.2, 2.6, 2.5), cMat); cg.add(c);
      const lockMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.85, roughness: 0.3 });
      [-0.45, 0.45].forEach(dz => {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.3, 6), lockMat);
        bar.position.set(3.14, 0, dz); cg.add(bar);
      });
      cg.position.set(x, y + 1.3, z); cg.rotation.y = rotY; scene.add(cg);
      if (y === 0) addCol(x, z, Math.abs(Math.cos(rotY))*6.2 + Math.abs(Math.sin(rotY))*2.5, Math.abs(Math.sin(rotY))*6.2 + Math.abs(Math.cos(rotY))*2.5, 0, 5.2);
    }
    addContainer(286, -54, 0, 0x3f4d2d);
    addContainer(286, -54, 0, 0x5c4033, 2.6);
    addContainer(294, -54, 0, 0x334155);
    addContainer(592, 92, Math.PI/2, 0x3f4d2d);
    addContainer(592, 102, Math.PI/2, 0x475569);
    addContainer(482, -52, 0, 0x3f4d2d);
    [[524, 86], [527, 86], [554, 86], [304, -108], [307, -108]].forEach(([cx, cz]) => {
      const cg = new THREE.Group(); cg.position.set(cx, 0, cz);
      const cBox = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.05, 1.1), oliveCrate); cBox.position.y = 0.52; cg.add(cBox);
      const cLid = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.14, 1.16), steelDark); cLid.position.y = 1.05; cg.add(cLid);
      const cBand = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.16, 1.14), hazardMat); cBand.position.y = 0.52; cg.add(cBand);
      scene.add(cg);
    });

    function addSandbagWall(x, z, rotY, len=5.4) {
      const sb = new THREE.Group();
      for (let row = 0; row < 3; row++) {
        const count = Math.floor(len / 0.9);
        for (let i = 0; i < count; i++) {
          const bag = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.34, 0.56), sandbagMat);
          bag.position.set((i - (count - 1) / 2) * 0.88 + (row % 2) * 0.16, 0.17 + row * 0.34, 0);
          sb.add(bag);
        }
      }
      sb.position.set(x, 0, z); sb.rotation.y = rotY; scene.add(sb);
    }
    addSandbagWall(256, 12, Math.PI/2, 5.4);
    addSandbagWall(256, -16, Math.PI/2, 5.4);
    addSandbagWall(424, 15, 0, 6.2);
    addSandbagWall(456, -15, 0, 6.2);
    addSandbagWall(540, 82, 0, 5.4);

    const rx = 598, rz = 38;
    const berm = new THREE.Mesh(new THREE.BoxGeometry(4.5, 4.2, 26), sandbagMat);
    berm.position.set(rx + 18, 2.1, rz); scene.add(berm); addCol(rx + 18, rz, 4.5, 26, 0, 4.2);
    for (let i = 0; i < 5; i++) {
      const lz = rz - 10 + i * 5;
      const bench = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.0, 2.8), woodMat);
      bench.position.set(rx, 0.5, lz); scene.add(bench);
      const tPost = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.5, 0.14), woodMat);
      tPost.position.set(rx + 14.5, 0.75, lz); scene.add(tPost);
      const tBoard = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.5, 0.95), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
      tBoard.position.set(rx + 14.5, 1.65, lz); scene.add(tBoard);
      const tRing = new THREE.Mesh(new THREE.CircleGeometry(0.32, 14), new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide }));
      tRing.rotation.y = -Math.PI/2; tRing.position.set(rx + 14.42, 1.72, lz); scene.add(tRing);
    }

    const tcx = 420, tcz = 172, tRx = 52, tRz = 20;
    const trackGeo = new THREE.RingGeometry(0.84, 1.0, 56);
    const trackMesh = new THREE.Mesh(trackGeo, new THREE.MeshStandardMaterial({ color: 0x9c5a3c, roughness: 0.94, side: THREE.DoubleSide }));
    trackMesh.rotation.x = -Math.PI/2; trackMesh.scale.set(tRx, tRz, 1); trackMesh.position.set(tcx, 0.06, tcz); scene.add(trackMesh);
    const laneEdgeOut = new THREE.Mesh(new THREE.RingGeometry(0.99, 1.01, 56), new THREE.MeshBasicMaterial({ color: 0xf8fafc, side: THREE.DoubleSide }));
    laneEdgeOut.rotation.x = -Math.PI/2; laneEdgeOut.scale.set(tRx, tRz, 1); laneEdgeOut.position.set(tcx, 0.07, tcz); scene.add(laneEdgeOut);
    const laneEdgeIn = new THREE.Mesh(new THREE.RingGeometry(0.83, 0.85, 56), new THREE.MeshBasicMaterial({ color: 0xf8fafc, side: THREE.DoubleSide }));
    laneEdgeIn.rotation.x = -Math.PI/2; laneEdgeIn.scale.set(tRx, tRz, 1); laneEdgeIn.position.set(tcx, 0.07, tcz); scene.add(laneEdgeIn);

    const obsRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 });
    const obsWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0xc2a878, roughness: 0.9 });
    const stripeLogTex = makeAwningTex('#dc2626', '#f8fafc', 6);
    const stripeLogMat = new THREE.MeshStandardMaterial({ map: stripeLogTex, roughness: 0.65 });
    const lineZ = tcz - tRz + 1.6;

    window._obsList = [];

    [382, 386].forEach(hx => {
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.35, 4.2), stripeLogMat);
      hBar.position.set(hx, 1.05, lineZ); scene.add(hBar);
      [-1.8, 1.8].forEach(dz => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.15, 0.22), obsRed);
        leg.position.set(hx, 0.58, lineZ + dz); scene.add(leg);
      });
      addCol(hx, lineZ, 0.42, 4.2, 0, 1.28);
      window._obsList.push({ type: 'hurdle', x: hx, z: lineZ, halfW: 2.05, trigX: 1.45, dur: 0.52, label: '🏃 Hurdle Jump' });
    });

    const sWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.8, 5.2), obsWhite);
    sWall.position.set(396, 0.9, lineZ); scene.add(sWall); addCol(396, lineZ, 0.48, 5.2, 0, 1.85);
    const sStripe = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.28, 5.24), obsRed);
    sStripe.position.set(396, 1.05, lineZ); scene.add(sStripe);
    window._obsList.push({ type: 'wall', x: 396, z: lineZ, halfW: 2.55, trigX: 1.55, dur: 1.05, label: '🧱 1.8m Wall Climb' });

    const stumpPts = [];
    for (let i = 0; i < 6; i++) {
      const sx = 404 + i * 1.45;
      const sz = lineZ + (i % 2 === 0 ? -0.9 : 0.9);
      const sh = 0.65 + (i % 3) * 0.14;
      const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, sh, 10), i % 2 === 0 ? obsRed : obsWhite);
      stump.position.set(sx, sh / 2, sz); scene.add(stump);
      addCol(sx, sz, 0.56, 0.56, 0, sh + 0.08);
      stumpPts.push({ x: sx, y: sh, z: sz });
    }
    window._obsList.push({ type: 'stumps', x: 407.625, z: lineZ, startX: 404, endX: 411.25, halfW: 2.0, stumps: stumpPts, dur: 1.95, label: '🪵 Stump Hop' });

    const pyX = 422;
    [-2.0, 2.0].forEach(dz => {
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 5.2, 0.22), obsRed);
      legL.position.set(pyX - 1.65, 2.15, lineZ + dz); legL.rotation.z = -0.58; scene.add(legL);
      const legR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 5.2, 0.22), obsRed);
      legR.position.set(pyX + 1.65, 2.15, lineZ + dz); legR.rotation.z = 0.58; scene.add(legR);
      const centerPost = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.3, 0.22), obsRed);
      centerPost.position.set(pyX, 2.15, lineZ + dz); scene.add(centerPost);
    });
    for (let lvl = 0; lvl < 5; lvl++) {
      const ly = 0.8 + lvl * 0.82;
      const spread = 2.6 - lvl * 0.55;
      [-spread, spread].forEach(dx => {
        if (lvl === 4 && dx < 0) return;
        const lx = lvl === 4 ? pyX : pyX + dx;
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 4.8, 10), stripeLogMat);
        log.rotation.x = Math.PI/2; log.position.set(lx, ly, lineZ); scene.add(log);
      });
    }
    addCol(pyX, lineZ, 5.4, 4.6, 0, 4.25);
    window._obsList.push({ type: 'pyramid', x: pyX, z: lineZ, halfW: 2.25, trigX: 3.45, dur: 2.45, label: '🔺 Log Pyramid Climb' });

    const mbX = 438, mbLen = 8.4, mbH = 3.25;
    [-mbLen/2, 0, mbLen/2].forEach(dx => {
      [-1.1, 1.1].forEach(dz => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, mbH, 8), obsRed);
        post.position.set(mbX + dx, mbH/2, lineZ + dz); scene.add(post);
        addCol(mbX + dx, lineZ + dz, 0.30, 0.30, 0, mbH + 0.15);
      });
    });
    [-1.1, 1.1].forEach(dz => {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, mbLen + 0.4, 8), obsWhite);
      rail.rotation.z = Math.PI/2; rail.position.set(mbX, mbH, lineZ + dz); scene.add(rail);
    });
    for (let r = 0; r <= 12; r++) {
      const rx = mbX - mbLen/2 + r * (mbLen / 12);
      const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.25, 8), obsWhite);
      rung.rotation.x = Math.PI/2; rung.position.set(rx, mbH, lineZ); scene.add(rung);
    }
    window._obsList.push({ type: 'monkey', x: mbX, z: lineZ, len: mbLen, h: mbH, halfW: 1.05, dur: 2.9, label: '🐒 Monkey Bars' });

    const netX = 454, netH = 4.2, netW = 4.4;
    [-netW/2, netW/2].forEach(dz => {
      const nPost = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, netH, 8), obsRed);
      nPost.position.set(netX, netH/2, lineZ + dz); scene.add(nPost);
    });
    const nTop = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, netW + 0.3, 8), obsRed);
    nTop.rotation.x = Math.PI/2; nTop.position.set(netX, netH, lineZ); scene.add(nTop);
    for (let i = 0; i <= 7; i++) {
      const rz = lineZ - netW/2 + i * (netW / 7);
      const vRope = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, netH, 6), ropeMat);
      vRope.position.set(netX, netH/2, rz); scene.add(vRope);
    }
    for (let j = 1; j <= 6; j++) {
      const ry = j * (netH / 7);
      const hRope = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, netW, 6), ropeMat);
      hRope.rotation.x = Math.PI/2; hRope.position.set(netX, ry, lineZ); scene.add(hRope);
    }
    addCol(netX, lineZ, 0.48, netW + 0.35, 0, netH + 0.15);
    window._obsList.push({ type: 'net', x: netX, z: lineZ, h: netH, halfW: netW/2, trigX: 1.45, dur: 2.55, label: '🕸️ Rope Net Climb' });

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 11.5, 8), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.7 }));
    pole.position.set(420, 5.75, -24); scene.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.8), new THREE.MeshBasicMaterial({ color: 0x2563eb, side: THREE.DoubleSide }));
    flag.position.set(421.6, 10.4, -24); scene.add(flag);
    window._baseFlag = flag;

    [[424, -18], [456, 18], [500, -118], [312, 82]].forEach(([lx, lz]) => {
      const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 9.5, 6), steelDark);
      lp.position.set(lx, 4.75, lz); scene.add(lp);
      const head = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.45, 0.4), new THREE.MeshBasicMaterial({ color: 0xfef9c3 }));
      head.position.set(lx, 9.6, lz); scene.add(head);
    });

    // [Stage A] Military Mess Hall removed
  }

  const ramps=[[-5,-52],[52,5]];
  ramps.forEach(([rx,rz],i)=>{ const r=new THREE.Mesh(new THREE.BoxGeometry(6,1.4,12),new THREE.MeshLambertMaterial({color:0xf59e0b})); r.position.set(rx,0.35,rz); if(i===0)r.rotation.x=0.16; else r.rotation.z=-0.16; scene.add(r); });
  const pickups=[], pGeo=new THREE.BoxGeometry(1.15,0.48,0.68), pMat=new THREE.MeshBasicMaterial({color:0x4ade80});
  // Scattered cash bills on roads disabled per player request

