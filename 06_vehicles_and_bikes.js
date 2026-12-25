  // =========================================================================
  // 4. PLAYER, 1P VIEWMODEL & COCKPIT
  // =========================================================================
  const playerGroup = createLegacyPersonMesh(0x0ea5e9, 'player');
  const wp3pHolder = new THREE.Group();
  wp3pHolder.position.set(0, -0.02, -0.05);
  playerGroup.userData.handR.add(wp3pHolder);
  const coffee3pHolder = new THREE.Group();
  coffee3pHolder.position.set(0.02, -0.05, -0.04);
  coffee3pHolder.visible = false;
  playerGroup.userData.handR.add(coffee3pHolder);
  scene.add(playerGroup);

  const vmGroup=new THREE.Group(); camera.add(vmGroup);
  const coffee1pHolder = new THREE.Group();
  coffee1pHolder.position.set(0.24, -0.24, -0.46);
  coffee1pHolder.visible = false;
  camera.add(coffee1pHolder);
  const vmLight=new THREE.PointLight(0xffffff,1.25,4.5); vmLight.position.set(0.2,0.3,-0.1); camera.add(vmLight);
  const muzzleFlash=new THREE.Mesh(new THREE.SphereGeometry(0.072,8,8), new THREE.MeshBasicMaterial({color:0xfde047})); muzzleFlash.visible=false; vmGroup.add(muzzleFlash);
  const muzzlePtLight=new THREE.PointLight(0xffb703,0,14); muzzlePtLight.visible=false; camera.add(muzzlePtLight);
  const shellCasings = [];
  const shellGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.028, 6);
  const shellMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.9, roughness: 0.2 });
  function ejectShell() {
    const s = new THREE.Mesh(shellGeo, shellMat);
    const origin = new THREE.Vector3(0.05, 0.06, -0.04);
    if (state.cameraMode === '1P' && wp1pMesh) { wp1pMesh.localToWorld(origin); }
    else if (wp3pMesh) { wp3pMesh.localToWorld(origin); }
    else return;
    s.position.copy(origin);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    const up = new THREE.Vector3(0, 1, 0);
    const vel = right.multiplyScalar(2.1 + Math.random() * 1.1).addScaledVector(up, 2.2 + Math.random() * 0.9);
    scene.add(s);
    shellCasings.push({ mesh: s, vel, life: 1.4, rx: 14 + Math.random()*8, rz: 10 + Math.random()*8 });
  }

  const cockpitGroup = new THREE.Group();
  const dashDark = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.78, metalness: 0.12 });
  const dashMid = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.65, metalness: 0.22 });
  const trimChrome = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.85 });
  const handMat = new THREE.MeshStandardMaterial({ color: 0xe8be94, roughness: 0.72 });

  const cpDash = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.24, 0.46), dashDark);
  cpDash.position.set(0, -0.43, -0.70);
  cockpitGroup.add(cpDash);
  const cpTop = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.06, 0.50), dashMid);
  cpTop.position.set(0, -0.295, -0.72);
  cpTop.rotation.x = 0.08;
  cockpitGroup.add(cpTop);
  const cpTrim = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.018, 0.02), trimChrome);
  cpTrim.position.set(0, -0.34, -0.475);
  cockpitGroup.add(cpTrim);

  const clusterHood = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.22, 16, 1, true, 0, Math.PI), dashDark);
  clusterHood.rotation.z = Math.PI / 2;
  clusterHood.rotation.y = Math.PI / 2;
  clusterHood.scale.set(0.62, 1, 1);
  clusterHood.position.set(0, -0.28, -0.60);
  cockpitGroup.add(clusterHood);

  const gaugeCanvas = document.createElement('canvas');
  gaugeCanvas.width = 512; gaugeCanvas.height = 180;
  const gCtx = gaugeCanvas.getContext('2d');
  const gaugeTex = new THREE.CanvasTexture(gaugeCanvas);
  const cpScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.135), new THREE.MeshBasicMaterial({ map: gaugeTex }));
  cpScreen.position.set(0, -0.255, -0.56);
  cpScreen.rotation.x = -0.18;
  cockpitGroup.add(cpScreen);

  let _lastDashKmh = -1, _lastDashRpm = -1, _lastDashGear = '';
  function updateDashGauges(kmh, rpmRatio, gearStr) {
    const _kmhR = Math.round(kmh);
    const _rpmR = Math.round(Math.max(0, Math.min(1, rpmRatio)) * 100);
    if (_kmhR === _lastDashKmh && _rpmR === _lastDashRpm && gearStr === _lastDashGear) return;
    _lastDashKmh = _kmhR; _lastDashRpm = _rpmR; _lastDashGear = gearStr;
    gCtx.fillStyle = '#090d16';
    gCtx.fillRect(0, 0, 512, 180);
    function drawDial(cx, cy, r, pct, maxLabel, unit) {
      gCtx.beginPath(); gCtx.arc(cx, cy, r, 0, Math.PI * 2);
      gCtx.fillStyle = '#111827'; gCtx.fill();
      gCtx.lineWidth = 4; gCtx.strokeStyle = '#64748b'; gCtx.stroke();
      for (let i = 0; i <= 8; i++) {
        const a = Math.PI * 0.75 + (i / 8) * Math.PI * 1.5;
        const inner = i % 2 === 0 ? r - 14 : r - 9;
        gCtx.beginPath();
        gCtx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
        gCtx.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3));
        gCtx.strokeStyle = i >= 7 ? '#ef4444' : '#e2e8f0';
        gCtx.lineWidth = i % 2 === 0 ? 3 : 2;
        gCtx.stroke();
      }
      gCtx.fillStyle = '#94a3b8'; gCtx.font = 'bold 14px monospace'; gCtx.textAlign = 'center';
      gCtx.fillText(unit, cx, cy + r * 0.45);
      gCtx.fillStyle = '#f8fafc'; gCtx.font = 'bold 16px monospace';
      gCtx.fillText(maxLabel, cx, cy + r * 0.72);
      const na = Math.PI * 0.75 + Math.max(0, Math.min(1, pct)) * Math.PI * 1.5;
      gCtx.beginPath(); gCtx.moveTo(cx, cy);
      gCtx.lineTo(cx + Math.cos(na) * (r - 12), cy + Math.sin(na) * (r - 12));
      gCtx.strokeStyle = '#ef4444'; gCtx.lineWidth = 4; gCtx.stroke();
      gCtx.beginPath(); gCtx.arc(cx, cy, 7, 0, Math.PI * 2); gCtx.fillStyle = '#e2e8f0'; gCtx.fill();
    }
    drawDial(118, 92, 68, kmh / 200, Math.round(kmh) + '', 'KM/H');
    drawDial(394, 92, 68, rpmRatio, 'RPM', 'x1000');
    gCtx.fillStyle = '#1e293b'; gCtx.fillRect(216, 26, 80, 128);
    gCtx.strokeStyle = '#38bdf8'; gCtx.lineWidth = 2; gCtx.strokeRect(216, 26, 80, 128);
    gCtx.fillStyle = '#f8fafc'; gCtx.font = 'bold 42px Orbitron, monospace'; gCtx.textAlign = 'center';
    gCtx.fillText(gearStr, 256, 84);
    gCtx.fillStyle = '#22d3ee';
    gCtx.beginPath(); gCtx.moveTo(234, 146); gCtx.lineTo(248, 108); gCtx.lineTo(264, 108); gCtx.lineTo(278, 146); gCtx.closePath(); gCtx.fill();
    gaugeTex.needsUpdate = true;
  }
  updateDashGauges(0, 0.12, 'P');

  const navCanvas = document.createElement('canvas');
  navCanvas.width = 160; navCanvas.height = 100;
  const nCtx = navCanvas.getContext('2d');
  nCtx.fillStyle = '#14532d'; nCtx.fillRect(0, 0, 160, 100);
  nCtx.strokeStyle = '#f8fafc'; nCtx.lineWidth = 4;
  nCtx.beginPath(); nCtx.moveTo(0, 70); nCtx.lineTo(160, 22); nCtx.moveTo(55, 0); nCtx.lineTo(95, 100); nCtx.stroke();
  nCtx.fillStyle = '#38bdf8'; nCtx.beginPath(); nCtx.arc(78, 52, 6, 0, Math.PI * 2); nCtx.fill();
  const navScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.14), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(navCanvas) }));
  navScreen.position.set(0.46, -0.275, -0.52);
  navScreen.rotation.set(-0.14, -0.26, 0);
  cockpitGroup.add(navScreen);

  [-0.56, 0.28].forEach(vx => {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.065, 0.03), new THREE.MeshStandardMaterial({ color: 0x05070a, roughness: 0.4 }));
    vent.position.set(vx, -0.32, -0.47);
    cockpitGroup.add(vent);
    for (let s = -1; s <= 1; s++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.008, 0.035), trimChrome);
      slat.position.set(vx, -0.32 + s * 0.018, -0.468);
      cockpitGroup.add(slat);
    }
  });

  const wheelRing = new THREE.Group();
  wheelRing.position.set(0, -0.30, -0.43);
  wheelRing.rotation.x = -0.28;
  const wRim = new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.021, 10, 28), new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.55, metalness: 0.18 }));
  wheelRing.add(wRim);
  const wHub = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.052, 0.042, 16), dashDark);
  wHub.rotation.x = Math.PI / 2;
  wheelRing.add(wHub);
  const wBadge = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.004, 6, 16), trimChrome);
  wBadge.position.z = 0.024;
  wheelRing.add(wBadge);
  [[-0.085, -0.01, 0.14, 0.028], [0.085, -0.01, 0.14, 0.028], [0, -0.088, 0.032, 0.14]].forEach(([sx, sy, sw, sh]) => {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, 0.022), dashMid);
    spoke.position.set(sx, sy, 0.005);
    wheelRing.add(spoke);
  });
  [-1, 1].forEach(side => {
    const hand = new THREE.Group();
    hand.position.set(side * 0.162, 0.01, 0.02);
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.082, 0.046), handMat);
    hand.add(palm);
    const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.048, 0.024), handMat);
    thumb.position.set(-side * 0.022, 0.018, -0.022);
    hand.add(thumb);
    wheelRing.add(hand);
  });
  cockpitGroup.add(wheelRing);

  const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.96, 0.10), dashDark);
  pillarL.position.set(-0.76, 0.12, -0.60);
  pillarL.rotation.z = -0.32;
  cockpitGroup.add(pillarL);
  const pillarR = pillarL.clone();
  pillarR.position.x = 0.76;
  pillarR.rotation.z = 0.32;
  cockpitGroup.add(pillarR);

  const mirrorStem = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.06, 0.02), dashDark);
  mirrorStem.position.set(0, 0.34, -0.58);
  cockpitGroup.add(mirrorStem);
  const mirrorBody = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.065, 0.025), dashDark);
  mirrorBody.position.set(0, 0.30, -0.57);
  cockpitGroup.add(mirrorBody);
  const mirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.048), new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.95, roughness: 0.08 }));
  mirrorGlass.position.set(0, 0.30, -0.556);
  cockpitGroup.add(mirrorGlass);

  cockpitGroup.visible = false;
  camera.add(cockpitGroup);

  function disposeObject3D(obj) {
    if (!obj) return;
    const mats = new Set();
    obj.traverse(c => {
      if (c.geometry) c.geometry.dispose();
      if (c.material) {
        if (Array.isArray(c.material)) c.material.forEach(m => m && mats.add(m));
        else mats.add(c.material);
      }
    });
    mats.forEach(m => { if (typeof m.dispose === 'function') m.dispose(); });
  }

  let wp1pMesh=null, wp3pMesh=null;
  function equipWeapon(idx, playDraw=true){
    state.weaponIdx=idx; const wp=WEAPONS[idx];
    if(wp1pMesh){ vmGroup.remove(wp1pMesh); disposeObject3D(wp1pMesh); wp1pMesh=null; }
    if(wp3pMesh){ wp3pHolder.remove(wp3pMesh); disposeObject3D(wp3pMesh); wp3pMesh=null; }
    wp1pMesh=buildWeaponMesh(wp,true); wp3pMesh=buildWeaponMesh(wp,false);
    if(wp.id==='pistol' && typeof applyPistolAttachmentVisibility==='function'){ applyPistolAttachmentVisibility(wp1pMesh); applyPistolAttachmentVisibility(wp3pMesh); }
    vmGroup.add(wp1pMesh); wp3pHolder.add(wp3pMesh);
    muzzleFlash.position.set(0, 0.04, -0.46);
    state.reloading=false; if(playDraw)state.drawAnim=1;
    updateCrosshair();
    updateHud();
  }

  // =========================================================================
  // 5. VEHICLES & POOLED FX
  // =========================================================================
  const vehicles=[];
  function createCarMesh(spec, isPolice=false){
    const g = new THREE.Group(), chassis = new THREE.Group(); g.add(chassis);
    g.rotation.order = 'YXZ'; chassis.rotation.order = 'YXZ';
    const W = spec.width, L = spec.length, H = spec.height;
    const baseColor = isPolice ? 0x0f172a : spec.color;
    const bodyMat = new THREE.MeshStandardMaterial({ color: baseColor, metalness: 0.58, roughness: 0.28, flatShading: true });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.65, metalness: 0.25 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdbe3ee, metalness: 0.88, roughness: 0.2 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0c192c, metalness: 0.88, roughness: 0.08 });
    const policeWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.3, roughness: 0.35, flatShading: true });

    const lowerH = H * 0.48;
    const bodyShape = new THREE.Shape();
    bodyShape.moveTo(-L * 0.48, 0.32);
    bodyShape.lineTo(-L * 0.50, 0.56);
    bodyShape.lineTo(-L * 0.42, 0.32 + lowerH * 0.88);
    bodyShape.lineTo(-L * 0.16, 0.32 + lowerH);
    bodyShape.lineTo( L * 0.34, 0.32 + lowerH * 1.02);
    bodyShape.lineTo( L * 0.49, 0.32 + lowerH * 0.88);
    bodyShape.lineTo( L * 0.50, 0.50);
    bodyShape.lineTo( L * 0.47, 0.32);
    bodyShape.closePath();

    const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, { depth: W * 0.94, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 1 });
    bodyGeo.center();
    bodyGeo.rotateY(-Math.PI / 2);
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.set(0, 0.60, 0);
    chassis.add(body);

    const cabH = H * 0.44;
    const cx0 = -L * 0.23, cx1 = -L * 0.09, cx2 = L * 0.18, cx3 = L * 0.31;
    const cabXC = (cx0 + cx3) * 0.5;
    const cabShape = new THREE.Shape();
    cabShape.moveTo(cx0, 0);
    cabShape.lineTo(cx1, cabH);
    cabShape.lineTo(cx2, cabH);
    cabShape.lineTo(cx3, 0);
    cabShape.closePath();
    const cabGeo = new THREE.ExtrudeGeometry(cabShape, { depth: W * 0.78, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 1 });
    cabGeo.center();
    cabGeo.rotateY(-Math.PI / 2);
    const cabin = new THREE.Mesh(cabGeo, isPolice ? policeWhite : bodyMat);
    cabin.position.set(0, 0.60 + lowerH * 0.5 + cabH * 0.44, 0.10);
    chassis.add(cabin);

    const fz0 = cx0 - cabXC, fy0 = -cabH * 0.5;
    const fz1 = cx1 - cabXC, fy1 =  cabH * 0.5;
    const fdz = fz1 - fz0, fdy = fy1 - fy0, flen = Math.hypot(fdz, fdy);
    const fnY = fdz / flen, fnZ = -fdy / flen;
    const wsMesh = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.68, flen * 0.84), glassMat);
    wsMesh.position.set(0, (fy0 + fy1) * 0.5 + fnY * 0.045, (fz0 + fz1) * 0.5 + fnZ * 0.045);
    wsMesh.lookAt(wsMesh.position.x, wsMesh.position.y + fnY, wsMesh.position.z + fnZ);
    cabin.add(wsMesh);

    const rz0 = cx2 - cabXC, ry0 =  cabH * 0.5;
    const rz1 = cx3 - cabXC, ry1 = -cabH * 0.5;
    const rdz = rz0 - rz1, rdy = ry0 - ry1, rlen = Math.hypot(rdz, rdy);
    const rnY = -rdz / rlen, rnZ = rdy / rlen;
    const rwMesh = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.66, rlen * 0.84), glassMat);
    rwMesh.position.set(0, (ry0 + ry1) * 0.5 + rnY * 0.045, (rz0 + rz1) * 0.5 + rnZ * 0.045);
    rwMesh.lookAt(rwMesh.position.x, rwMesh.position.y + rnY, rwMesh.position.z + rnZ);
    cabin.add(rwMesh);

    const ins = 0.075;
    const swShape = new THREE.Shape();
    swShape.moveTo(cx0 - cabXC + ins * 1.45, -cabH * 0.5 + ins);
    swShape.lineTo(cx1 - cabXC + ins * 0.55,  cabH * 0.5 - ins);
    swShape.lineTo(cx2 - cabXC - ins * 0.55,  cabH * 0.5 - ins);
    swShape.lineTo(cx3 - cabXC - ins * 1.45, -cabH * 0.5 + ins);
    swShape.closePath();
    const swGeo = new THREE.ShapeGeometry(swShape);
    swGeo.rotateY(-Math.PI / 2);
    const sideGlassMat = new THREE.MeshStandardMaterial({ color: 0x0c192c, metalness: 0.88, roughness: 0.08, side: THREE.DoubleSide });

    [-1, 1].forEach(side => {
      const sideGlass = new THREE.Mesh(swGeo, sideGlassMat);
      sideGlass.position.set(side * (W * 0.39 + 0.043), 0, 0);
      cabin.add(sideGlass);
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.14), isPolice ? trimMat : bodyMat);
      mirror.position.set(side * (W * 0.53), 0.60 + lowerH * 0.48, -L * 0.14);
      chassis.add(mirror);
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, L * 0.62), trimMat);
      skirt.position.set(side * (W * 0.50), 0.36, 0);
      chassis.add(skirt);
      // Hinged front door pivot so doors physically swing open & shut on enter/exit!
      const doorLen = L * 0.30;
      const hingeZ = -L * 0.14;
      const doorPivot = new THREE.Group();
      doorPivot.position.set(side * (W * 0.50), 0.60, hingeZ);
      const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.045, lowerH * 0.84, doorLen), isPolice ? policeWhite : bodyMat);
      doorPanel.position.set(side * 0.008, 0, doorLen * 0.5);
      doorPivot.add(doorPanel);
      const doorTrim = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.055, doorLen * 0.96), trimMat);
      doorTrim.position.set(side * 0.012, -lowerH * 0.22, doorLen * 0.5);
      doorPivot.add(doorTrim);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.045, 0.22), chromeMat);
      handle.position.set(side * 0.025, 0.08, doorLen * 0.78);
      doorPivot.add(handle);
      chassis.add(doorPivot);
      if (side < 0) chassis.userData.doorLPivot = doorPivot;
      else chassis.userData.doorRPivot = doorPivot;
    });

    const fBumper = new THREE.Mesh(new THREE.BoxGeometry(W * 1.02, 0.20, 0.24), trimMat);
    fBumper.position.set(0, 0.38, -L * 0.49);
    chassis.add(fBumper);
    const rBumper = new THREE.Mesh(new THREE.BoxGeometry(W * 1.02, 0.22, 0.24), trimMat);
    rBumper.position.set(0, 0.40, L * 0.49);
    chassis.add(rBumper);

    const grille = new THREE.Mesh(new THREE.BoxGeometry(W * 0.52, 0.20, 0.08), trimMat);
    grille.position.set(0, 0.56, -L * 0.51);
    chassis.add(grille);
    const grilleBar = new THREE.Mesh(new THREE.BoxGeometry(W * 0.48, 0.032, 0.09), chromeMat);
    grilleBar.position.set(0, 0.57, -L * 0.515);
    chassis.add(grilleBar);

    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.04), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    plate.position.set(0, 0.46, L * 0.52);
    chassis.add(plate);
    [-0.42, 0.42].forEach(ex => {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.18, 8), chromeMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(ex, 0.32, L * 0.54);
      chassis.add(pipe);
    });

    if (spec.spoiler) {
      const spWing = new THREE.Mesh(new THREE.BoxGeometry(W * 0.94, 0.08, 0.34), trimMat);
      spWing.position.set(0, 0.62 + lowerH * 0.85, L * 0.44);
      chassis.add(spWing);
      [-W * 0.36, W * 0.36].forEach(sx => {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.14), trimMat);
        strut.position.set(sx, 0.52 + lowerH * 0.85, L * 0.42);
        chassis.add(strut);
      });
    }
    if (spec.scoop) {
      const sc = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.16, 0.72), trimMat);
      sc.position.set(0, 0.62 + lowerH * 0.54, -L * 0.24);
      chassis.add(sc);
    }
    if (spec.rack) {
      const rk = new THREE.Mesh(new THREE.BoxGeometry(W * 0.68, 0.09, L * 0.36), trimMat);
      rk.position.set(0, 0.62 + lowerH * 0.52 + cabH, 0.16);
      chassis.add(rk);
    }

    const hlMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const hlMeshes = [], blMeshes = [], lightbarMeshes = [];
    [-W * 0.35, W * 0.35].forEach(hx => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.08), hlMat);
      hl.position.set(hx, 0.60, -L * 0.515);
      chassis.add(hl); hlMeshes.push(hl);
      const fog = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 8), hlMat);
      fog.rotation.x = Math.PI / 2;
      fog.position.set(hx, 0.38, -L * 0.52);
      chassis.add(fog); hlMeshes.push(fog);
    });
    const blMat = new THREE.MeshBasicMaterial({ color: 0x7f1d1d });
    [-W * 0.34, W * 0.34].forEach(bx => {
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.15, 0.08), blMat);
      bl.position.set(bx, 0.64, L * 0.515);
      chassis.add(bl); blMeshes.push(bl);
    });

    let redBar = null, blueBar = null;
    if (isPolice) {
      const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.07, 0.28), trimMat);
      barBase.position.set(0, 0.60 + lowerH * 0.52 + cabH + 0.06, 0.14);
      chassis.add(barBase); lightbarMeshes.push(barBase);
      redBar = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.15, 0.24), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      redBar.position.set(-0.32, 0.60 + lowerH * 0.52 + cabH + 0.13, 0.14);
      chassis.add(redBar); lightbarMeshes.push(redBar);
      blueBar = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.15, 0.24), new THREE.MeshBasicMaterial({ color: 0x3b82f6 }));
      blueBar.position.set(0.32, 0.60 + lowerH * 0.52 + cabH + 0.13, 0.14);
      chassis.add(blueBar); lightbarMeshes.push(blueBar);
      const pushBar = new THREE.Mesh(new THREE.BoxGeometry(W * 0.48, 0.34, 0.12), trimMat);
      pushBar.position.set(0, 0.52, -L * 0.54);
      chassis.add(pushBar);
    }

    const wGeo = new THREE.CylinderGeometry(0.41, 0.41, 0.34, 16); wGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.355, 12); rimGeo.rotateZ(Math.PI / 2);
    const hubGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.37, 8); hubGeo.rotateZ(Math.PI / 2);
    const archGeo = new THREE.TorusGeometry(0.46, 0.055, 6, 10, Math.PI);
    const wMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 });
    const wheels = [], wx = W * 0.49, wz = L * 0.32;
    [[-wx, -wz], [wx, -wz], [-wx, wz], [wx, wz]].forEach(([x, z]) => {
      const arch = new THREE.Mesh(archGeo, trimMat);
      arch.rotation.y = Math.PI / 2;
      arch.position.set(x > 0 ? W * 0.49 : -W * 0.49, 0.41, z);
      chassis.add(arch);

      const wg = new THREE.Group(); wg.position.set(x, 0.41, z);
      const tire = new THREE.Mesh(wGeo, wMat);
      const rim = new THREE.Mesh(rimGeo, rimMat);
      const hub = new THREE.Mesh(hubGeo, trimMat);
      for (let s = 0; s < 5; s++) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.365, 0.055, 0.42), rimMat);
        spoke.rotation.x = (s / 5) * Math.PI * 2;
        rim.add(spoke);
      }
      tire.add(rim); tire.add(hub);
      wg.add(tire);
      g.add(wg); wheels.push(wg);
    });
    scene.add(g);
    chassis.userData.hlMat = hlMat;
    chassis.userData.hlMeshes = hlMeshes;
    chassis.userData.blMeshes = blMeshes;
    chassis.userData.lightbarMeshes = lightbarMeshes;
    chassis.userData.origRoughness = bodyMat.roughness;
    chassis.userData.origMetalness = bodyMat.metalness;
    return { g, chassis, body, wheels, hlMat, hlMeshes, blMeshes, lightbarMeshes, blMat, redBar, blueBar, doorLPivot: chassis.userData.doorLPivot || null, doorRPivot: chassis.userData.doorRPivot || null };
  }

  VEHICLE_SPECS.forEach(spec=>{
    const b=createCarMesh(spec,false); b.g.position.set(spec.pos[0],0,spec.pos[1]); b.g.rotation.y=spec.rot;
    vehicles.push({spec:{...spec},mesh:b.g,chassis:b.chassis,body:b.body,wheels:b.wheels,blMat:b.blMat,redBar:null,blueBar:null,x:spec.pos[0],z:spec.pos[1],y:0,yaw:spec.rot,vx:0,vz:0,vy:0,speed:0,steer:0,roll:0,pitch:0,_prevVf:0,drifting:false,hp:spec.maxHp,dead:false,respawnTimer:0,isTraffic:false,isPolice:false,laneAxis:'z',laneDir:1,_wreckShown:false});
  });

  buildMilitaryBase();

  const parkedPolSpec={name:'POLICE INTERCEPTOR',label:'Police Cruiser',color:0x0f172a,length:4.7,width:2.15,height:1.25,mass:1700,cgY:0.45,maxSpeed:44,accel:32,brake:34,grip:8.4,driftGrip:1.5,turnRate:2.55,rollFactor:0.068,maxHp:260,pos:[55,29],rot:Math.PI};
  const ppBuilt=createCarMesh(parkedPolSpec,true); ppBuilt.g.position.set(parkedPolSpec.pos[0],0,parkedPolSpec.pos[1]); ppBuilt.g.rotation.y=parkedPolSpec.rot;
  vehicles.push({spec:{...parkedPolSpec},mesh:ppBuilt.g,chassis:ppBuilt.chassis,body:ppBuilt.body,wheels:ppBuilt.wheels,blMat:ppBuilt.blMat,redBar:ppBuilt.redBar,blueBar:ppBuilt.blueBar,x:parkedPolSpec.pos[0],z:parkedPolSpec.pos[1],y:0,yaw:parkedPolSpec.rot,vx:0,vz:0,vy:0,speed:0,steer:0,roll:0,pitch:0,_prevVf:0,drifting:false,hp:parkedPolSpec.maxHp,dead:false,respawnTimer:0,isTraffic:false,isPolice:true,_wreckShown:false});

  const _TRAFFIC_COLORS = [0x94a3b8,0x10b981,0x3b82f6,0xf97316,0xec4899,0xeab308,0x22d3ee,0xa855f7,0x84cc16,0xef4444,0xf43f5e,0x14b8a6,0x6366f1,0xfbbf24,0xe2e8f0,0x06b6d4,0x4ade80,0xfb7185];
  // Strictly orthogonal road segments on the official city road grid: [-96, 0, 96] x [-96, 0, 96]
  // Right-hand lane offset: +z -> x-4, -z -> x+4, +x -> z+4, -x -> z-4
  const _MAIN_ROADS = [-96, 0, 96];
  const _TRAFFIC_SEGS = [];
  for (let i = 0; i < 3; i++) {
    const c = _MAIN_ROADS[i];
    // Horizontal segments (eastbound +x, westbound -x)
    _TRAFFIC_SEGS.push({ from: [-96, c], to: [0, c],   axis: 'x', dir:  1, road: c });
    _TRAFFIC_SEGS.push({ from: [0, c],   to: [96, c],  axis: 'x', dir:  1, road: c });
    _TRAFFIC_SEGS.push({ from: [96, c],  to: [0, c],   axis: 'x', dir: -1, road: c });
    _TRAFFIC_SEGS.push({ from: [0, c],   to: [-96, c], axis: 'x', dir: -1, road: c });
    // Vertical segments (southbound +z, northbound -z)
    _TRAFFIC_SEGS.push({ from: [c, -96], to: [c, 0],   axis: 'z', dir:  1, road: c });
    _TRAFFIC_SEGS.push({ from: [c, 0],   to: [c, 96],  axis: 'z', dir:  1, road: c });
    _TRAFFIC_SEGS.push({ from: [c, 96],  to: [c, 0],   axis: 'z', dir: -1, road: c });
    _TRAFFIC_SEGS.push({ from: [c, 0],   to: [c, -96], axis: 'z', dir: -1, road: c });
  }
  // Spread 18 cars evenly on distinct segments at safe mid-road positions (t = 0.35 / 0.65)
  for (let idx = 0; idx < 18; idx++) {
    const seg = _TRAFFIC_SEGS[(idx * 5) % _TRAFFIC_SEGS.length];
    const t = (idx % 2 === 0) ? 0.32 : 0.68;
    const laneOff = seg.axis === 'z' ? (seg.dir > 0 ? -4 : 4) : (seg.dir > 0 ? 4 : -4);
    const tx = seg.axis === 'z' ? (seg.road + laneOff) : (seg.from[0] + (seg.to[0] - seg.from[0]) * t);
    const tz = seg.axis === 'x' ? (seg.road + laneOff) : (seg.from[1] + (seg.to[1] - seg.from[1]) * t);
    const col = _TRAFFIC_COLORS[idx % _TRAFFIC_COLORS.length];
    const sp = {name:`City Car #${idx+1}`,label:'Civilian Traffic',color:col,length:4.4,width:2.0,height:1.3,mass:1450,cgY:0.45,maxSpeed:36,accel:26,brake:28,grip:7.5,driftGrip:1.5,turnRate:2.4,rollFactor:0.08,maxHp:170,pos:[tx,tz],rot:0};
    const b = createCarMesh(sp, false);
    const yaw = seg.axis==='z' ? (seg.dir>0?Math.PI:0) : (seg.dir>0?-Math.PI/2:Math.PI/2);
    b.g.position.set(tx, 0, tz); b.g.rotation.y = yaw;
    vehicles.push({
      spec:sp, mesh:b.g, chassis:b.chassis, body:b.body, wheels:b.wheels, blMat:b.blMat, redBar:null, blueBar:null,
      x:tx, z:tz, y:0, yaw, vx:0, vz:0, vy:0, speed:0, steer:0, roll:0, pitch:0, _prevVf:0, drifting:false,
      hp:sp.maxHp, dead:false, respawnTimer:0, isTraffic:true, isPolice:false,
      laneAxis:seg.axis, laneDir:seg.dir, _roadCoord:seg.road,
      _segFrom:seg.from, _segTo:seg.to, _yieldWait:0, _wreckShown:false
    });
  }


  // =========================================================================
  // 5B. HIGH-DETAIL TWO-WHEELERS (BICYCLE, 250cc & 500cc MOTORCYCLES)
  // =========================================================================
  function isTwoWheeler(v) {
    return !!(v && (v.vehType === 'bicycle' || v.vehType === 'bike250' || v.vehType === 'bike500'));
  }

  function resetRiderPose() {
    const r = playerGroup && playerGroup.userData;
    if (!r) return;
    if (r.pelvis) { r.pelvis.position.set(0, 0.78, 0); r.pelvis.rotation.set(0, 0, 0); }
    if (r.torso) r.torso.rotation.set(0, 0, 0);
    if (r.neck) r.neck.rotation.set(0, 0, 0);
    ['hipL','hipR','kneeL','kneeR','shoulderL','shoulderR','elbowL','elbowR'].forEach(k => {
      if (r[k]) r[k].rotation.set(0, 0, 0);
    });
    if (playerGroup.parent !== scene) {
      scene.add(playerGroup);
    }
    playerGroup.rotation.set(0, state.yaw || 0, 0);
  }

  function posePlayerOnBike(v, totT) {
    const r = playerGroup && playerGroup.userData;
    if (!r || !r.pelvis) return;
    const isBicycle = v.vehType === 'bicycle';
    const steer = v.steer || 0;
    const wNorm = Math.min(1, (v._wheelieAngle || 0) / 0.35);

    // Attach directly inside v.chassis so rider ALWAYS stays locked to seat during lean & wheelie!
    if (playerGroup.parent !== v.chassis) {
      v.chassis.add(playerGroup);
    }
    playerGroup.rotation.order = 'YXZ';
    playerGroup.rotation.set(0, 0, 0);

    if (isBicycle) {
      // Saddle top at y=1.01, z=0.22; pelvis local y=0.78 -> offset y=0.25, z=0.22
      playerGroup.position.set(0, 0.25, 0.22);
      r.pelvis.position.set(0, 0.78, 0);
      r.pelvis.rotation.set(0, 0, 0);

      // Smooth pedaling cycle proportional to speed
      const pedalP = (v.speed > 0.4) ? (totT * (2.6 + v.speed * 0.52)) : 0.4;
      const pL = Math.sin(pedalP) * 0.28;
      const pR = Math.sin(pedalP + Math.PI) * 0.28;
      if (r.hipL) r.hipL.rotation.set(1.02 + pL, 0, -0.20);
      if (r.kneeL) r.kneeL.rotation.set(-1.32 - pL * 0.85, 0, 0);
      if (r.hipR) r.hipR.rotation.set(1.02 + pR, 0, 0.20);
      if (r.kneeR) r.kneeR.rotation.set(-1.32 - pR * 0.85, 0, 0);

      if (r.torso) r.torso.rotation.set(-0.34, steer * 0.08, steer * 0.08);
      if (r.neck) r.neck.rotation.set(0.28, steer * 0.14, 0);

      if (r.shoulderL) r.shoulderL.rotation.set(0.96 - steer * 0.10, 0.18, 0.22);
      if (r.elbowL) r.elbowL.rotation.set(0.50, 0, 0);
      if (r.shoulderR) r.shoulderR.rotation.set(0.96 + steer * 0.10, -0.18, -0.22);
      if (r.elbowR) r.elbowR.rotation.set(0.50, 0, 0);
    } else {
      // Motorcycle posture matched to reference photo 21695.jpg:
      // Pelvis centered on lower rider seat (y~0.76, z~0.25), torso leaned forward ~25°,
      // head upright, knees hugging fuel tank & bent back ~95° to footpegs,
      // arms angled cleanly forward & slightly bent onto the handlebar grips!
      const is500 = v.vehType === 'bike500';
      playerGroup.position.set(0, is500 ? 0.03 : 0.02, 0.25);
      r.pelvis.position.set(0, 0.78, 0);
      r.pelvis.rotation.set(0, 0, 0);

      // Thighs forward/down hugging the tank; shins bent back onto footpegs
      if (r.hipL) r.hipL.rotation.set(1.20, 0.10, -0.32);
      if (r.kneeL) r.kneeL.rotation.set(-1.58, 0, 0);
      if (r.hipR) r.hipR.rotation.set(1.20, -0.10, 0.32);
      if (r.kneeR) r.kneeR.rotation.set(-1.58, 0, 0);

      // Forward sporty lean (slightly deeper during wheelie/acceleration)
      if (r.torso) r.torso.rotation.set(-0.46 - wNorm * 0.10, steer * 0.08, steer * 0.14);
      if (r.neck) r.neck.rotation.set(0.38 + wNorm * 0.06, steer * 0.16, -steer * 0.05);

      // Arms angled LOWER directly onto the wider handlebar grips (legs untouched per feedback!)
      if (r.shoulderL) r.shoulderL.rotation.set(1.04 - steer * 0.12, 0.18, 0.26);
      if (r.elbowL) r.elbowL.rotation.set(0.52 + Math.max(0, -steer) * 0.10, 0, 0);
      if (r.shoulderR) r.shoulderR.rotation.set(1.04 + steer * 0.12, -0.18, -0.26);
      if (r.elbowR) r.elbowR.rotation.set(0.52 + Math.max(0, steer) * 0.10, 0, 0);
    }
  }

  function makeBikeTube(a, b, r, mat, radialSegs=8) {
    const va = new THREE.Vector3(a[0], a[1], a[2]);
    const vb = new THREE.Vector3(b[0], b[1], b[2]);
    const dir = new THREE.Vector3().subVectors(vb, va);
    const len = dir.length();
    const g = new THREE.CylinderGeometry(r, r, len, radialSegs);
    const m = new THREE.Mesh(g, mat);
    m.position.copy(va).add(vb).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return m;
  }

  function makeBikeWheel(radius, tireThick, isBicycle, dualDisc, rimHex, spokeCount) {
    const outerPivot = new THREE.Group();
    const spin = new THREE.Group();
    outerPivot.add(spin);

    const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.92, metalness: 0.04 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.28, metalness: 0.82 });
    const accentMat = new THREE.MeshBasicMaterial({ color: rimHex });
    const spokeMat = new THREE.MeshStandardMaterial({ color: isBicycle ? 0xe2e8f0 : 0x334155, roughness: 0.26, metalness: 0.86 });
    const discMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.22, metalness: 0.92 });
    const carrierMat = new THREE.MeshStandardMaterial({ color: isBicycle ? 0x64748b : (dualDisc ? 0xd97706 : 0x334155), roughness: 0.35, metalness: 0.78 });
    const hubMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.38, metalness: 0.76 });

    // Sculpted tire
    const tire = new THREE.Mesh(new THREE.TorusGeometry(radius, tireThick, 14, 30), tireMat);
    tire.rotation.y = Math.PI / 2;
    spin.add(tire);

    // Subtle tread ribs around tire for crisp rolling visibility
    const treadCount = isBicycle ? 16 : 20;
    const treadGeo = new THREE.BoxGeometry(tireThick * 1.45, 0.012, isBicycle ? 0.024 : 0.042);
    for (let i = 0; i < treadCount; i++) {
      const a = (i / treadCount) * Math.PI * 2;
      const tr = new THREE.Mesh(treadGeo, tireMat);
      tr.position.set(0, Math.sin(a) * (radius + tireThick * 0.88), Math.cos(a) * (radius + tireThick * 0.88));
      tr.rotation.x = -a;
      spin.add(tr);
    }

    // Alloy rim barrel + bright pinstripe accents on both sides
    const rimR = radius - tireThick * 0.76;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(rimR, tireThick * 0.36, 10, 26), rimMat);
    rim.rotation.y = Math.PI / 2;
    spin.add(rim);
    [-1, 1].forEach(side => {
      const stripe = new THREE.Mesh(new THREE.TorusGeometry(rimR + 0.008, isBicycle ? 0.006 : 0.011, 6, 26), accentMat);
      stripe.rotation.y = Math.PI / 2;
      stripe.position.x = side * (tireThick * 0.42);
      spin.add(stripe);
    });

    // Central hub + axle nuts
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(isBicycle ? 0.030 : 0.072, isBicycle ? 0.030 : 0.072, tireThick * 2.35, 14), hubMat);
    hub.rotation.z = Math.PI / 2;
    spin.add(hub);
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, tireThick * 2.7, 8), discMat);
    axle.rotation.z = Math.PI / 2;
    spin.add(axle);

    // Spokes (classic cross-wire on bicycle, sporty split Y-spokes on motorcycles)
    if (isBicycle) {
      for (let i = 0; i < spokeCount; i++) {
        const ang = (i / spokeCount) * Math.PI * 2;
        const sp = new THREE.Mesh(new THREE.BoxGeometry(0.006, rimR * 1.98, 0.006), spokeMat);
        sp.rotation.x = ang;
        spin.add(sp);
      }
    } else {
      for (let i = 0; i < spokeCount; i++) {
        const base = (i / spokeCount) * Math.PI * 2;
        [-0.14, 0.14].forEach(off => {
          const sp = new THREE.Mesh(new THREE.BoxGeometry(0.026, rimR * 0.96, 0.028), spokeMat);
          sp.rotation.x = base + off;
          sp.position.set(0, Math.cos(base + off) * rimR * 0.48, -Math.sin(base + off) * rimR * 0.48);
          spin.add(sp);
        });
      }
    }

    // Floating drilled brake rotor(s)
    const rRad = radius * (isBicycle ? 0.44 : 0.64);
    const sides = isBicycle ? [-1] : (dualDisc ? [-1, 1] : [1]);
    sides.forEach(side => {
      const rx = side * (tireThick + (isBicycle ? 0.016 : 0.022));
      const outerDisc = new THREE.Mesh(new THREE.TorusGeometry(rRad, isBicycle ? 0.010 : 0.022, 6, 22), discMat);
      outerDisc.rotation.y = Math.PI / 2;
      outerDisc.position.x = rx;
      spin.add(outerDisc);
      const carrier = new THREE.Mesh(new THREE.RingGeometry(rRad * 0.30, rRad * 0.80, 14), carrierMat);
      carrier.rotation.y = Math.PI / 2;
      carrier.position.x = rx;
      spin.add(carrier);
      // Floating bobbins
      for (let b = 0; b < 6; b++) {
        const ba = (b / 6) * Math.PI * 2;
        const bob = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.014, 6), discMat);
        bob.rotation.z = Math.PI / 2;
        bob.position.set(rx, Math.sin(ba) * rRad * 0.80, Math.cos(ba) * rRad * 0.80);
        spin.add(bob);
      }
    });

    return outerPivot;
  }

  function createTwoWheelerMesh(spec) {
    const g = new THREE.Group();
    const chassis = new THREE.Group();
    g.add(chassis);

    const isBicycle = spec.vehType === 'bicycle';
    const is500 = spec.vehType === 'bike500';

    const paintMat = new THREE.MeshStandardMaterial({ color: spec.color, roughness: 0.20, metalness: isBicycle ? 0.42 : 0.68 });
    const trimMat = new THREE.MeshStandardMaterial({ color: is500 ? 0xf8fafc : 0xe2e8f0, roughness: 0.25, metalness: 0.72 });
    const carbonMat = new THREE.MeshStandardMaterial({ color: 0x0b1120, roughness: 0.48, metalness: 0.38 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.76, metalness: 0.20 });
    const trellisMat = new THREE.MeshStandardMaterial({
      color: isBicycle ? spec.color : (is500 ? 0x1f2937 : 0x22c55e),
      roughness: 0.32, metalness: 0.72
    });
    const forkGoldMat = new THREE.MeshStandardMaterial({ color: isBicycle ? 0xdbeafe : 0xeab308, roughness: 0.18, metalness: 0.90 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.12, metalness: 0.95 });
    const seatMat = new THREE.MeshStandardMaterial({ color: isBicycle ? 0x3b2416 : 0x0f172a, roughness: 0.88, metalness: 0.04 });
    const engineMat = new THREE.MeshStandardMaterial({ color: 0x2b3441, roughness: 0.45, metalness: 0.72 });
    const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x92704a, roughness: 0.38, metalness: 0.78 });
    const exhaustMat = new THREE.MeshStandardMaterial({ color: is500 ? 0x94a3b8 : 0xb0bccb, roughness: 0.22, metalness: 0.90 });
    const hlMat = new THREE.MeshBasicMaterial({ color: isBicycle ? 0xfefce8 : 0xf0f9ff });
    const drlMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const blMat = new THREE.MeshBasicMaterial({ color: 0x7f1d1d });
    const ambMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const dashBarMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });

    const wheelR = isBicycle ? 0.37 : (is500 ? 0.34 : 0.32);
    const tireT = isBicycle ? 0.036 : (is500 ? 0.112 : 0.090);
    const wbHalf = isBicycle ? 0.58 : (is500 ? 0.78 : 0.73);
    const rimHex = isBicycle ? 0x38bdf8 : (is500 ? 0xef4444 : 0x4ade80);

    // =====================================================
    // FRONT STEERING ASSEMBLY (FORK + WHEEL + BIG HANDLEBARS + DASH)
    // =====================================================
    const steerPivot = new THREE.Group();
    const headPos = isBicycle ? [0, 0.86, -0.40] : (is500 ? [0, 0.90, -0.45] : [0, 0.88, -0.43]);
    steerPivot.position.set(headPos[0], headPos[1], headPos[2]);
    chassis.add(steerPivot);

    const frontWheel = makeBikeWheel(wheelR, tireT, isBicycle, is500, rimHex, isBicycle ? 16 : 5);
    frontWheel.position.set(0, wheelR - headPos[1], -wbHalf - headPos[2]);
    steerPivot.add(frontWheel);

    const rearWheel = makeBikeWheel(wheelR, isBicycle ? tireT : tireT * 1.22, isBicycle, false, rimHex, isBicycle ? 16 : 5);
    rearWheel.position.set(0, wheelR, wbHalf);
    chassis.add(rearWheel);
    const wheels = [frontWheel, rearWheel];

    // Heavy USD front forks + triple clamps + calipers
    const forkOffX = isBicycle ? 0.062 : 0.125;
    [-1, 1].forEach(side => {
      const topPt = [side * forkOffX, 0.05, -0.02];
      const botPt = [side * forkOffX, wheelR - headPos[1], -wbHalf - headPos[2]];
      steerPivot.add(makeBikeTube(topPt, botPt, isBicycle ? 0.017 : (is500 ? 0.032 : 0.028), forkGoldMat, 10));
      if (!isBicycle) {
        const midPt = [side * forkOffX, (topPt[1] + botPt[1]) * 0.54, (topPt[2] + botPt[2]) * 0.54];
        steerPivot.add(makeBikeTube(midPt, botPt, 0.024, chromeMat, 10));
        // Fork guard & radial caliper
        const cal = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.105, 0.072), new THREE.MeshStandardMaterial({ color: is500 ? 0xef4444 : 0xd97706, roughness: 0.3, metalness: 0.7 }));
        cal.position.set(side * (tireT + 0.026), botPt[1] + 0.085, botPt[2] + 0.155);
        steerPivot.add(cal);
      }
    });

    // Upper & lower triple clamps
    const upperClamp = new THREE.Mesh(new THREE.BoxGeometry(forkOffX * 2 + 0.08, 0.036, 0.10), carbonMat);
    upperClamp.position.set(0, 0.03, -0.01);
    steerPivot.add(upperClamp);
    const lowerClamp = new THREE.Mesh(new THREE.BoxGeometry(forkOffX * 2 + 0.09, 0.04, 0.11), carbonMat);
    lowerClamp.position.set(0, -0.14, -0.06);
    steerPivot.add(lowerClamp);

    // Sculpted front fender
    const fFender = new THREE.Mesh(
      new THREE.TorusGeometry(wheelR + tireT + 0.014, isBicycle ? 0.024 : tireT * 0.78, 8, 16, Math.PI * 0.58),
      isBicycle ? carbonMat : paintMat
    );
    fFender.rotation.y = Math.PI / 2;
    fFender.rotation.z = Math.PI * 0.21;
    fFender.position.set(0, wheelR - headPos[1], -wbHalf - headPos[2]);
    steerPivot.add(fFender);

    // === OVERSIZED, SUPER-DETAILED HANDLEBARS (much wider & more readable in 1P + 3P!) ===
    const barW = isBicycle ? 0.72 : (is500 ? 0.98 : 0.92);
    const barH = isBicycle ? 0.10 : (is500 ? 0.09 : 0.11);
    const barR = isBicycle ? 0.018 : 0.023;

    // Riser clamp bridge
    [-0.045, 0.045].forEach(ox => {
      steerPivot.add(makeBikeTube([ox, 0.035, -0.01], [ox, 0.085, 0.00], 0.016, chromeMat, 8));
    });
    // Center bar + swept riser wings
    steerPivot.add(makeBikeTube([-0.12, 0.085, 0.00], [0.12, 0.085, 0.00], barR, chromeMat, 10));
    steerPivot.add(makeBikeTube([-barW * 0.5, barH, 0.085], [-0.12, 0.085, 0.00], barR * 0.94, chromeMat, 10));
    steerPivot.add(makeBikeTube([barW * 0.5, barH, 0.085], [0.12, 0.085, 0.00], barR * 0.94, chromeMat, 10));

    [-1, 1].forEach(side => {
      // Chunky knurled rubber grip
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(barR * 1.18, barR * 1.18, 0.15, 10), darkMat);
      grip.rotation.z = Math.PI / 2;
      grip.rotation.y = side * -0.14;
      grip.position.set(side * (barW * 0.5 - 0.065), barH, 0.085);
      steerPivot.add(grip);
      // Anodized bar-end cap
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(barR * 1.25, barR * 1.25, 0.032, 10), isBicycle ? chromeMat : paintMat);
      cap.rotation.z = Math.PI / 2;
      cap.position.set(side * (barW * 0.5 + 0.02), barH, 0.095);
      steerPivot.add(cap);
      // Switchgear pod (red kill switch on right, dark cluster on left)
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.058, 0.058), darkMat);
      pod.position.set(side * (barW * 0.5 - 0.165), barH, 0.065);
      steerPivot.add(pod);
      const swBtn = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.018, 0.016), new THREE.MeshBasicMaterial({ color: side > 0 ? 0xef4444 : 0xfacc15 }));
      swBtn.position.set(side * (barW * 0.5 - 0.165), barH + 0.018, 0.095);
      steerPivot.add(swBtn);
      // CNC curved brake / clutch lever
      const lever = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.016, 0.024), chromeMat);
      lever.position.set(side * (barW * 0.5 - 0.13), barH - 0.008, 0.02);
      lever.rotation.y = side * 0.16;
      steerPivot.add(lever);

      // Oversized sculpted mirrors (matching reference 21695.jpg!)
      if (!isBicycle) {
        const stalkBase = [side * (barW * 0.5 - 0.21), barH + 0.02, 0.05];
        const stalkTop = [side * (barW * 0.5 + 0.05), barH + 0.19, 0.02];
        steerPivot.add(makeBikeTube(stalkBase, stalkTop, 0.010, carbonMat, 8));
        const mHousing = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.088, 0.030), carbonMat);
        mHousing.position.set(side * (barW * 0.5 + 0.08), barH + 0.20, 0.02);
        mHousing.rotation.z = side * -0.10;
        steerPivot.add(mHousing);
        const mGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.132, 0.068), chromeMat);
        mGlass.position.set(side * (barW * 0.5 + 0.08), barH + 0.20, 0.036);
        mGlass.rotation.z = side * -0.10;
        steerPivot.add(mGlass);
      } else if (side > 0) {
        // Classic brass bike bell
        const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.022, 12), forkGoldMat);
        bell.position.set(0.19, barH + 0.032, 0.02);
        steerPivot.add(bell);
      }
    });

    // Headlight & DRL cowl
    if (isBicycle) {
      const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.038, 0.07, 12), hlMat);
      hl.rotation.x = Math.PI / 2;
      hl.position.set(0, 0.04, -0.10);
      steerPivot.add(hl);
    } else if (is500) {
      const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.21, 0.24), paintMat);
      cowl.position.set(0, -0.02, -0.15);
      cowl.rotation.x = 0.20;
      steerPivot.add(cowl);
      const mask = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.06), carbonMat);
      mask.position.set(0, -0.03, -0.255);
      steerPivot.add(mask);
      [-0.082, 0.082].forEach(ox => {
        const lens = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.056, 0.04), hlMat);
        lens.position.set(ox, -0.03, -0.275);
        steerPivot.add(lens);
      });
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.022, 0.03), drlMat);
      brow.position.set(0, 0.045, -0.268);
      steerPivot.add(brow);
    } else {
      // Classic naked round LED headlight with crisp chrome bezel & DRL halo (like 21695.jpg!)
      const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.105, 0.16, 16), carbonMat);
      bucket.rotation.x = Math.PI / 2;
      bucket.position.set(0, -0.02, -0.15);
      steerPivot.add(bucket);
      const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.015, 8, 20), chromeMat);
      bezel.position.set(0, -0.02, -0.228);
      steerPivot.add(bezel);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.022, 18), hlMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0, -0.02, -0.225);
      steerPivot.add(lens);
      const drl = new THREE.Mesh(new THREE.TorusGeometry(0.106, 0.011, 8, 20), drlMat);
      drl.position.set(0, -0.02, -0.238);
      steerPivot.add(drl);
    }

    // Front turn signals
    if (!isBicycle) {
      [-0.22, 0.22].forEach(ox => {
        const sig = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.028, 0.028), ambMat);
        sig.position.set(ox, -0.05, -0.16);
        steerPivot.add(sig);
      });
    }

    // Larger TFT/LCD Dashboard Cluster (stunning in 1P POV!)
    const dashGroup = new THREE.Group();
    dashGroup.position.set(0, 0.155, -0.085);
    dashGroup.rotation.x = -0.52;
    const dashHousing = new THREE.Mesh(new THREE.BoxGeometry(isBicycle ? 0.12 : 0.26, isBicycle ? 0.065 : 0.13, 0.032), carbonMat);
    dashGroup.add(dashHousing);
    const dashScreen = new THREE.Mesh(new THREE.PlaneGeometry(isBicycle ? 0.095 : 0.22, isBicycle ? 0.048 : 0.10), new THREE.MeshBasicMaterial({ color: 0x09111f }));
    dashScreen.position.z = 0.018;
    dashGroup.add(dashScreen);
    const dashBar = new THREE.Mesh(new THREE.PlaneGeometry(isBicycle ? 0.075 : 0.18, 0.022), dashBarMat);
    dashBar.position.set(0, 0.018, 0.019);
    dashGroup.add(dashBar);
    // Indicator LEDs (neutral green + shift red)
    if (!isBicycle) {
      const ledG = new THREE.Mesh(new THREE.CircleGeometry(0.008, 8), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
      ledG.position.set(-0.075, -0.028, 0.019);
      dashGroup.add(ledG);
      const ledB = new THREE.Mesh(new THREE.CircleGeometry(0.008, 8), new THREE.MeshBasicMaterial({ color: 0x3b82f6 }));
      ledB.position.set(-0.045, -0.028, 0.019);
      dashGroup.add(ledB);
    }
    steerPivot.add(dashGroup);

    // =====================================================
    // FRAME, ENGINE, TANK, EXHAUST, CHAIN & TAIL
    // =====================================================
    if (isBicycle) {
      const bb = [0, 0.35, 0.08];
      const seatTop = [0, 0.88, 0.18];
      const rearAx = [0, wheelR, wbHalf];
      const headBot = [0, 0.72, -0.34];
      const headTop = [0, 0.86, -0.40];
      // Tapered hydroformed diamond frame
      chassis.add(makeBikeTube(headTop, headBot, 0.026, paintMat, 10));
      chassis.add(makeBikeTube(headTop, seatTop, 0.021, paintMat, 10));
      chassis.add(makeBikeTube(headBot, bb, 0.025, paintMat, 10));
      chassis.add(makeBikeTube(bb, seatTop, 0.021, paintMat, 10));
      [-0.056, 0.056].forEach(sx => {
        chassis.add(makeBikeTube([sx, rearAx[1], rearAx[2]], [sx * 0.45, bb[1], bb[2]], 0.012, paintMat, 8));
        chassis.add(makeBikeTube([sx, rearAx[1], rearAx[2]], [sx * 0.45, seatTop[1] - 0.09, seatTop[2]], 0.011, paintMat, 8));
      });
      // Sport water bottle in triangle
      const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.18, 10), trimMat);
      bottle.position.set(0, 0.56, -0.09);
      bottle.rotation.x = 0.62;
      chassis.add(bottle);
      const bCap = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.036, 0.035, 10), paintMat);
      bCap.position.set(0, 0.64, -0.14);
      bCap.rotation.x = 0.62;
      chassis.add(bCap);
      // Saddle + rails + seatpost
      chassis.add(makeBikeTube(seatTop, [0, 1.00, 0.21], 0.015, carbonMat, 8));
      const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.048, 0.29), seatMat);
      saddle.position.set(0, 1.02, 0.22);
      chassis.add(saddle);
      // Crankset, chainring, chain & pedals
      const chainring = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.016, 16), chromeMat);
      chainring.rotation.z = Math.PI / 2;
      chainring.position.set(0.072, bb[1], bb[2]);
      chassis.add(chainring);
      chassis.add(makeBikeTube([0.072, bb[1] + 0.09, bb[2]], [0.072, rearAx[1] + 0.05, rearAx[2]], 0.008, darkMat, 6));
      chassis.add(makeBikeTube([0.072, bb[1] - 0.09, bb[2]], [0.072, rearAx[1] - 0.05, rearAx[2]], 0.008, darkMat, 6));
      [-1, 1].forEach(side => {
        const crank = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.16, 0.026), carbonMat);
        crank.position.set(side * 0.092, bb[1] + side * 0.06, bb[2]);
        chassis.add(crank);
        const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.022, 0.068), darkMat);
        pedal.position.set(side * 0.14, bb[1] + side * 0.135, bb[2]);
        chassis.add(pedal);
      });
      // Rear fender & LED taillight
      const rFender = new THREE.Mesh(new THREE.TorusGeometry(wheelR + tireT + 0.018, 0.022, 6, 14, Math.PI * 0.45), carbonMat);
      rFender.rotation.y = Math.PI / 2;
      rFender.rotation.z = -Math.PI * 0.1;
      rFender.position.set(0, wheelR, wbHalf);
      chassis.add(rFender);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.032, 0.026), blMat);
      tl.position.set(0, 0.98, 0.37);
      chassis.add(tl);
    } else {
      // Exposed triangulated trellis frame (both sides — signature naked bike look!)
      [-1, 1].forEach(side => {
        const sx = side * 0.145;
        chassis.add(makeBikeTube([side * 0.09, 0.86, -0.40], [sx, 0.72, -0.02], 0.022, trellisMat, 8));
        chassis.add(makeBikeTube([side * 0.09, 0.74, -0.37], [sx, 0.56, -0.06], 0.020, trellisMat, 8));
        chassis.add(makeBikeTube([side * 0.09, 0.86, -0.40], [sx, 0.56, -0.06], 0.016, trellisMat, 8));
        chassis.add(makeBikeTube([sx, 0.72, -0.02], [side * 0.125, 0.43, 0.17], 0.022, trellisMat, 8));
        chassis.add(makeBikeTube([sx, 0.56, -0.06], [side * 0.125, 0.43, 0.17], 0.018, trellisMat, 8));
        // Rear swingarm beam
        chassis.add(makeBikeTube([side * 0.13, 0.40, 0.18], [side * 0.145, wheelR, wbHalf], 0.028, engineMat, 8));
        // Rider footpeg bracket
        const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.09, 8), chromeMat);
        peg.rotation.z = Math.PI / 2;
        peg.position.set(side * 0.24, 0.34, 0.18);
        chassis.add(peg);
      });

      // Chain & rear sprocket on left side
      const sprocket = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.014, 16), chromeMat);
      sprocket.rotation.z = Math.PI / 2;
      sprocket.position.set(-0.128, wheelR, wbHalf);
      chassis.add(sprocket);
      chassis.add(makeBikeTube([-0.128, 0.41, 0.18], [-0.128, wheelR + 0.09, wbHalf], 0.010, darkMat, 6));
      chassis.add(makeBikeTube([-0.128, 0.34, 0.18], [-0.128, wheelR - 0.09, wbHalf], 0.010, darkMat, 6));

      // Rear monoshock spring
      const shock = makeBikeTube([0, 0.44, 0.25], [0, 0.72, 0.18], 0.038, new THREE.MeshStandardMaterial({ color: is500 ? 0xef4444 : 0xeab308, roughness: 0.32, metalness: 0.65 }), 10);
      chassis.add(shock);

      // Detailed engine block with bronze clutch/stator covers & finned radiator
      const eng = new THREE.Mesh(new THREE.BoxGeometry(is500 ? 0.38 : 0.32, 0.36, is500 ? 0.46 : 0.40), engineMat);
      eng.position.set(0, 0.46, -0.02);
      chassis.add(eng);
      [-1, 1].forEach(side => {
        const cover = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.04, 14), bronzeMat);
        cover.rotation.z = Math.PI / 2;
        cover.position.set(side * (is500 ? 0.20 : 0.17), 0.39, 0.02);
        chassis.add(cover);
      });
      const rad = new THREE.Mesh(new THREE.BoxGeometry(is500 ? 0.38 : 0.30, 0.22, 0.055), carbonMat);
      rad.position.set(0, 0.56, -0.32);
      rad.rotation.x = 0.28;
      chassis.add(rad);

      // Sculpted multi-part fuel tank with trim strips & CNC fuel cap
      const tankMain = new THREE.Mesh(new THREE.BoxGeometry(is500 ? 0.44 : 0.37, 0.27, is500 ? 0.56 : 0.48), paintMat);
      tankMain.position.set(0, 0.87, -0.10);
      tankMain.rotation.x = -0.10;
      chassis.add(tankMain);
      const tankCrown = new THREE.Mesh(new THREE.CylinderGeometry(is500 ? 0.20 : 0.17, is500 ? 0.22 : 0.18, is500 ? 0.50 : 0.44, 12), paintMat);
      tankCrown.rotation.x = Math.PI / 2 - 0.10;
      tankCrown.position.set(0, 0.95, -0.12);
      chassis.add(tankCrown);
      const tankStripe = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.48), carbonMat);
      tankStripe.position.set(0, 1.075, -0.11);
      tankStripe.rotation.x = -0.10;
      chassis.add(tankStripe);
      const fuelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.018, 12), chromeMat);
      fuelCap.position.set(0, 1.09, -0.12);
      chassis.add(fuelCap);

      // Side fairings & underbelly pan on 500cc
      if (is500) {
        [-1, 1].forEach(side => {
          const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.30, 0.52), paintMat);
          shroud.position.set(side * 0.24, 0.72, -0.22);
          shroud.rotation.x = 0.22;
          shroud.rotation.y = side * 0.15;
          chassis.add(shroud);
          const wing = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.025, 0.20), carbonMat);
          wing.position.set(side * 0.27, 0.70, -0.34);
          wing.rotation.z = side * -0.22;
          chassis.add(wing);
          const belly = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.15, 0.48), carbonMat);
          belly.position.set(side * 0.20, 0.30, -0.05);
          chassis.add(belly);
        });
      }

      // Stepped rider + pillion seat & sharp tail cowl
      const riderSeat = new THREE.Mesh(new THREE.BoxGeometry(is500 ? 0.30 : 0.27, 0.09, 0.40), seatMat);
      riderSeat.position.set(0, 0.76, 0.25);
      chassis.add(riderSeat);
      const tailCowl = new THREE.Mesh(new THREE.BoxGeometry(is500 ? 0.28 : 0.24, 0.14, 0.46), paintMat);
      tailCowl.position.set(0, 0.88, 0.58);
      tailCowl.rotation.x = -0.24;
      chassis.add(tailCowl);
      const pillionPad = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.055, 0.24), seatMat);
      pillionPad.position.set(0, 0.96, 0.56);
      pillionPad.rotation.x = -0.22;
      chassis.add(pillionPad);

      // Swept exhaust headers + dual-tip muffler (matching 21695.jpg!)
      chassis.add(makeBikeTube([0.09, 0.34, -0.22], [0.18, 0.22, 0.14], 0.028, exhaustMat, 8));
      chassis.add(makeBikeTube([0.18, 0.22, 0.14], [0.24, 0.36, 0.46], 0.032, exhaustMat, 8));
      const mufflerOffsets = is500 ? [0.46, 0.55] : [0.48];
      mufflerOffsets.forEach((my, idx) => {
        const muffler = new THREE.Mesh(new THREE.CylinderGeometry(is500 ? 0.048 : 0.054, is500 ? 0.044 : 0.048, is500 ? 0.48 : 0.44, 12), idx === 0 && is500 ? carbonMat : exhaustMat);
        muffler.rotation.x = Math.PI / 2 - 0.34;
        muffler.position.set(0.255, my, 0.64);
        chassis.add(muffler);
        const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.045, 10), chromeMat);
        tip.rotation.x = Math.PI / 2 - 0.34;
        tip.position.set(0.255, my + 0.075, 0.86);
        chassis.add(tip);
      });

      // Rear wheel hugger, LED taillight, tail tidy & plate
      const rHugger = new THREE.Mesh(new THREE.TorusGeometry(wheelR + tireT * 1.15, 0.038, 6, 12, Math.PI * 0.42), carbonMat);
      rHugger.rotation.y = Math.PI / 2;
      rHugger.rotation.z = Math.PI * 0.22;
      rHugger.position.set(0, wheelR, wbHalf);
      chassis.add(rHugger);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.055, 0.034), blMat);
      tl.position.set(0, 0.90, 0.80);
      chassis.add(tl);
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.11, 0.016), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
      plate.position.set(0, 0.74, 0.86);
      plate.rotation.x = -0.38;
      chassis.add(plate);
      [-0.15, 0.15].forEach(ox => {
        const sig = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.028, 0.028), ambMat);
        sig.position.set(ox, 0.84, 0.80);
        chassis.add(sig);
      });
    }

    g.userData = { steerPivot, dashBar, isTwoWheeler: true, wbHalf, wheelR };
    scene.add(g);
    return { g, chassis, body: chassis, wheels, blMat, redBar: null, blueBar: null, steerPivot, dashBar };
  }

  function ejectFromBike(v, reasonText) {
    if (!v || state.inVehicle !== v) return;
    const spd = Math.max(0, v.speed || 0);
    const side = Math.sign(v.roll || v.steer || 1) || 1;
    const rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw);
    const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw);

    // Mark bike as fallen on its side & preserve sliding momentum along asphalt!
    v._fallen = true;
    v._wheelieAngle = 0;
    v._wheelieVel = 0;
    v._bikeRollVel = 0;
    v._bikeTip = 0;
    v.roll = side * 1.44;
    v._rollLift = 0.22;
    v.drifting = false;
    // Slight sideways lowside kick so the bike visibly slides across the lane
    v.vx = (v.vx || 0) * 0.92 + rx * side * Math.min(3.5, spd * 0.14);
    v.vz = (v.vz || 0) * 0.92 + rz * side * Math.min(3.5, spd * 0.14);

    // Dismount player & launch them with momentum!
    state.inVehicle = null;
    state.vehTrans = null;
    cockpitGroup.visible = false;
    setDrivingControlsVisible(false);
    setOnFootControlsVisible(true);

    // NO weird upward hop! Drop directly low beside the bike into a horizontal barrel-roll!
    const launchX = v.x + rx * side * 1.45 + fx * Math.min(1.8, spd * 0.06);
    const launchZ = v.z + rz * side * 1.45 + fz * Math.min(1.8, spd * 0.06);
    const safe = resolveCol(launchX, launchZ, 0.55, v.y);
    state.x = safe.x;
    state.z = safe.z;
    const gYE = getGroundHeight(state.x, state.z, v.y);
    state.y = gYE + 0.24;
    state.vy = 0;
    state._bikeCrashVx = (v.vx || fx * spd) * 0.88 + rx * side * (2.6 + Math.min(3.0, spd * 0.10));
    state._bikeCrashVz = (v.vz || fz * spd) * 0.88 + rz * side * (2.6 + Math.min(3.0, spd * 0.10));
    state._bikeCrashVy = 0; // zero upward jump!
    state._bikeCrashPhase = 'slide_roll';
    state._bikeCrashT = 0;
    state._bikeCrashSide = side;
    state._bikeCrashSpin = 0; // log-roll angle around spine (0 = face/belly DOWN!)
    state._bikeCrashSpinVel = side * Math.min(10.5, 4.8 + spd * 0.22);
    state._bikeCrashGetupT = 0;
    state._bikeCrashHeading = Math.atan2(-state._bikeCrashVx, -state._bikeCrashVz);
    state.shakeAmp = Math.max(state.shakeAmp || 0, 0.32);
    resetRiderPose();
    playerGroup.visible = true;
    playerGroup.position.set(state.x, state.y, state.z);
    AudioSys.hit();
    for (let i = 0; i < 4; i++) emitSmoke(v.x + (Math.random() - 0.5) * 1.2, v.y + 0.3, v.z + (Math.random() - 0.5) * 1.2, 0xe2e8f0);
    // Speed-based weapon drop: faster crash -> higher chance gun flies out onto the road!
    if (typeof state.weaponIdx === 'number' && state.weaponIdx > 0 && WEAPONS[state.weaponIdx] && WEAPONS[state.weaponIdx].id !== 'fists') {
      const dropChance = Math.min(0.95, Math.max(0.08, (spd - 10) / 30));
      if (Math.random() < dropChance) {
        const dropIdx = state.weaponIdx;
        const dropWp = WEAPONS[dropIdx];
        // Clean up any previous dropped weapon
        if (state._droppedWeapon && state._droppedWeapon.mesh) scene.remove(state._droppedWeapon.mesh);
        if (state._droppedWeapon && state._droppedWeapon.ring) scene.remove(state._droppedWeapon.ring);
        const wMesh = buildWeaponMesh(dropWp);
        wMesh.scale.setScalar(1.35);
        wMesh.position.set(state.x, gYE + 0.55, state.z);
        scene.add(wMesh);
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.58, 18), new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.78 }));
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(state.x, gYE + 0.05, state.z);
        ring.visible = false;
        scene.add(ring);
        state._droppedWeapon = {
          idx: dropIdx, name: dropWp.name || 'Weapon', mesh: wMesh, ring,
          x: state.x, z: state.z, y: gYE + 0.55,
          vx: (v.vx || fx * spd) * 0.75 + rx * (-side) * (2.5 + Math.random() * 2.0),
          vz: (v.vz || fz * spd) * 0.75 + rz * (-side) * (2.5 + Math.random() * 2.0),
          vy: 3.4 + Math.min(2.2, spd * 0.06),
          spin: 0, settled: false
        };
        state.weaponIdx = 0;
        if (typeof equipWeapon === 'function') equipWeapon(0, false);
        showToast((reasonText || 'Thrown from the bike!') + ' Your weapon flew beside you!');
      } else {
        showToast(reasonText || (v.vehType === 'bicycle' ? 'Thrown from the bicycle!' : 'Thrown from the motorcycle!'));
      }
    } else {
      showToast(reasonText || (v.vehType === 'bicycle' ? 'Thrown from the bicycle!' : 'Thrown from the motorcycle!'));
    }
    const dmg = Math.min(28, Math.max(8, Math.round(spd * 0.55)));
    damagePlayer(dmg);
    updateCrosshair();
  }

  const TWO_WHEELER_SPECS = [
    {
      vehType: 'bicycle', name: 'Bicycle', label: 'Bicycle', color: 0x0ea5e9,
      length: 1.75, width: 0.62, height: 1.15, mass: 18, cgY: 0.88,
      maxSpeed: 19, accel: 16, brake: 24, grip: 8.6, driftGrip: 2.2, turnRate: 3.35, rollFactor: 0.25,
      maxHp: 90, pos: [28, 40], rot: Math.PI / 2
    },
    {
      vehType: 'bike250', name: '250cc Motorcycle', label: '250cc', color: 0x22c55e,
      length: 2.05, width: 0.78, height: 1.20, mass: 165, cgY: 0.74,
      maxSpeed: 39, accel: 33, brake: 34, grip: 9.2, driftGrip: 2.0, turnRate: 3.25, rollFactor: 0.22,
      maxHp: 145, pos: [28, 45], rot: Math.PI / 2
    },
    {
      vehType: 'bike500', name: '500cc Motorcycle', label: '500cc', color: 0xef4444,
      length: 2.15, width: 0.82, height: 1.22, mass: 205, cgY: 0.76,
      maxSpeed: 54, accel: 36, brake: 40, grip: 9.5, driftGrip: 1.9, turnRate: 3.12, rollFactor: 0.22,
      maxHp: 170, pos: [28, 50], rot: Math.PI / 2
    }
  ];

  TWO_WHEELER_SPECS.forEach(spec => {
    const b = createTwoWheelerMesh(spec);
    b.g.position.set(spec.pos[0], 0, spec.pos[1]);
    b.g.rotation.y = spec.rot;
    vehicles.push({
      spec: { ...spec }, vehType: spec.vehType, mesh: b.g, chassis: b.chassis, body: b.body,
      wheels: b.wheels, blMat: b.blMat, redBar: null, blueBar: null,
      steerPivot: b.steerPivot, dashBar: b.dashBar,
      x: spec.pos[0], z: spec.pos[1], y: 0, yaw: spec.rot,
      vx: 0, vz: 0, vy: 0, speed: 0, steer: 0, roll: 0, pitch: 0,
      _prevVf: 0, _wheelieAngle: 0, _wheelieVel: 0, _wheelieLift: 0, _prevThrottle: 0,
      _bikeTip: 0, _fallen: false,
      drifting: false, hp: spec.maxHp, dead: false, respawnTimer: 0,
      isTraffic: false, isPolice: false, laneAxis: 'z', laneDir: 1, _wreckShown: false
    });
  });

  const smokePool=[], sGeo=new THREE.SphereGeometry(0.42,6,6);
  for(let i=0;i<36;i++){ const m=new THREE.Mesh(sGeo,new THREE.MeshBasicMaterial({color:0xe2e8f0,transparent:true,opacity:0})); m.visible=false; scene.add(m); smokePool.push({mesh:m,life:0,vx:0,vy:0,vz:0}); }
  let sIdx=0;
  function emitSmoke(x,y,z,col=0xe2e8f0){ const s=smokePool[sIdx++%smokePool.length]; s.life=0.55; s.mesh.visible=true; s.mesh.material.color.setHex(col); s.mesh.position.set(x,y,z); s.mesh.scale.set(0.5,0.5,0.5); s.vx=(Math.random()-0.5)*1.4; s.vy=1.3+Math.random()*0.9; s.vz=(Math.random()-0.5)*1.4; }

  const skidPool=[], skGeo=new THREE.PlaneGeometry(0.3,0.85), skMat=new THREE.MeshBasicMaterial({color:0x05070a,transparent:true,opacity:0.55});
  for(let i=0;i<100;i++){ const m=new THREE.Mesh(skGeo,skMat); m.rotation.x=-Math.PI/2; m.visible=false; scene.add(m); skidPool.push(m); }
  let skIdx=0;
  function leaveSkid(x,z,yaw,wScale=1){ const m=skidPool[skIdx++%skidPool.length]; m.visible=true; m.position.set(x,0.04,z); m.rotation.z=-yaw; m.scale.set(wScale, 1, wScale < 0.6 ? 1.15 : 1); }

  const tracerPool = [];
  for(let i=0;i<24;i++){
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.LineBasicMaterial({color:0xfde047});
    const line = new THREE.Line(g, mat);
    line.visible = false; line.frustumCulled = false;
    scene.add(line);
    tracerPool.push({line, life:0});
  }
  let trIdx = 0;
  function spawnTracer(p1,p2,col=0xfde047){
    const tr = tracerPool[trIdx++ % tracerPool.length];
    const arr = tr.line.geometry.attributes.position.array;
    if (![p1.x,p1.y,p1.z,p2.x,p2.y,p2.z].every(Number.isFinite)) { console.warn('VH bad tracer', p1, p2); return; }
    arr[0]=p1.x; arr[1]=p1.y; arr[2]=p1.z;
    arr[3]=p2.x; arr[4]=p2.y; arr[5]=p2.z;
    tr.line.geometry.attributes.position.needsUpdate = true;
    tr.line.material.color.setHex(col);
    tr.line.visible = true;
    tr.life = 0.085;
  }

  const dmgPool = [];
  for(let i=0;i<10;i++){
    const el = document.createElement('div');
    el.className = 'vhNum';
    document.body.appendChild(el);
    dmgPool.push(el);
  }
  let dmgIdx = 0;
  function showDmgNum(dm, hs){
    const e = dmgPool[dmgIdx++ % dmgPool.length];
    e.textContent = (hs?'HEADSHOT! ':'') + Math.round(dm);
    e.style.color = hs ? '#facc15' : '#fff';
    e.style.marginLeft = (Math.random()*56-28)+'px';
    e.classList.remove('pop');
    requestAnimationFrame(()=>{ e.classList.add('pop'); });
  }

  const rockets=[], shockwaves=[];
  function showStuntPop(txt){ const el=$('stuntPop'); if(!el)return; el.textContent=txt; el.classList.add('show'); clearTimeout(el._st); el._st=setTimeout(()=>el.classList.remove('show'),2000); }
  const _sharedSwGeo = new THREE.RingGeometry(0.6, 1.3, 24);
  const shockwavePool = [];
  for (let i = 0; i < 12; i++) {
    const m = new THREE.Mesh(_sharedSwGeo, new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    scene.add(m);
    shockwavePool.push({ m, life: 0, maxScale: 9 });
  }
  let _swIdx = 0;
  function spawnShockwave(x,y,z,col=0xf97316,maxScale=9){
    const sw = shockwavePool[_swIdx++ % shockwavePool.length];
    sw.m.material.color.setHex(col);
    sw.m.material.opacity = 0.85;
    sw.m.position.set(x, y + 0.25, z);
    sw.m.scale.setScalar(1);
    sw.m.visible = true;
    sw.life = 0.55;
    sw.maxScale = maxScale;
  }

  // FIX: Explosions now also damage military baseSoldiers!
  function triggerExplosionAt(x,y,z,radius=10,dmg=140){
    AudioSys.boom(); spawnShockwave(x,y,z,0xf97316,radius*1.15); spawnShockwave(x,y+0.4,z,0xfde047,radius*0.7);
    state.shakeAmp=Math.max(state.shakeAmp,0.28);
    for(let i=0;i<14;i++) emitSmoke(x+(Math.random()-0.5)*3,y+0.8+Math.random()*2,z+(Math.random()-0.5)*3,i%2===0?0xf97316:0x1e293b);
    policeUnits.forEach(u=>{if(u.dismounted&&!u.dead&&Math.hypot(u.ox-x,u.oz-z)<radius){u.hp-=dmg;if(u.hp<=0){u.dead=true;u.respawnTimer=14;u.officer.rotation.x=Math.PI/2;u.officer.position.y=0.22;if(window.UtilityAI&&UtilityAI.CrimeSystem)UtilityAI.CrimeSystem.notifyPoliceDeath(u.ox,u.oz);state.cash+=220;saveProgress();vhHit(dmg,false,true);}}});
    barricadeOfficers.forEach(u=>{if(!u.dead&&Math.hypot(u.x-x,u.z-z)<radius){u.hp-=dmg;showTargetInfo(`Roadblock Officer • ${Math.max(0,Math.round(u.hp))} HP`);vhHit(dmg,false,u.hp<=0);if(u.hp<=0){u.dead=true;u.respawnTimer=16;u.officer.rotation.x=Math.PI/2;u.officer.position.y=0.22;if(window.UtilityAI&&UtilityAI.CrimeSystem)UtilityAI.CrimeSystem.notifyPoliceDeath(u.x,u.z);state.cash+=240;saveProgress();addWanted(2,true);AudioSys.chime();showToast('Roadblock officer neutralized! +$240');}}});
    baseSoldiers.forEach(s=>{if(!s.dead&&Math.hypot(s.x-x,s.z-z)<radius){s.hp-=dmg;showTargetInfo(`${s.name} • ${Math.max(0,Math.round(s.hp))} HP`);vhHit(dmg,false,s.hp<=0);if(s.hp<=0){s.dead=true;s.respawnTimer=18;s.mesh.rotation.x=Math.PI/2;s.mesh.position.y=0.22;state.cash+=200;saveProgress();AudioSys.chime();showToast('Soldier neutralized! +$200');}}});
    npcs.forEach(n=>{if(!n.dead&&Math.hypot(n.x-x,n.z-z)<radius){n.hp-=dmg;n.state='FLEE';n.fleeTimer=10;if(n.hp<=0){n.dead=true;n.respawnTimer=16;n.mesh.rotation.x=Math.PI/2;n.mesh.position.y=0.22;vhHit(dmg,false,true);}}});
    vehicles.forEach(v=>{if(!v.dead&&Math.hypot(v.x-x,v.z-z)<radius){const eDmg=(v.vehType==='tank')?dmg*0.6:dmg*1.15;v.hp-=eDmg;if(v.vehType!=='tank'&&v.vehType!=='chopper')v.vy=Math.max(v.vy,2.2);if(v.hp<=0)explodeVehicle(v);}});
    if(chopper&&chopper.active&&chopper.hp>0&&Math.hypot(chopper.x-x,chopper.y-y,chopper.z-z)<radius+4.0){damageChopper(dmg*0.85);}
    if(!state.dead&&!state.inVehicle){const pd=Math.hypot(state.x-x,state.y+1.0-y,state.z-z);if(pd<radius){const falloff=1-pd/radius;damagePlayer(Math.round(dmg*0.55*falloff),true,'explosion');}}
    npcs.forEach(n=>{if(!n.dead&&Math.hypot(n.x-x,n.z-z)<radius*2.2){n.state='FLEE';n.fleeTimer=10;}});
    vehicles.forEach(tv=>{if(tv.isTraffic&&!tv.dead&&Math.hypot(tv.x-x,tv.z-z)<radius*3.0){tv._panicTimer=6.0;}});
    updateHud();
  }
  function spawnRocket(origin, dir, ownerVeh=null){
    const rMesh=new THREE.Group();
    const body=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.06,0.45,8),new THREE.MeshStandardMaterial({color:0x7c2d12})); body.rotation.x=Math.PI/2; rMesh.add(body);
    const glow=new THREE.Mesh(new THREE.SphereGeometry(0.11,6,6),new THREE.MeshBasicMaterial({color:0xfde047})); glow.position.z=0.25; rMesh.add(glow);
    rMesh.position.copy(origin); rMesh.lookAt(origin.clone().add(dir)); scene.add(rMesh);
    rockets.push({mesh:rMesh,dir:dir.clone().normalize(),speed:68,life:3.2,ownerVeh});
  }

  // Unified Camera-Ray Aim Convergence helper (eliminates parallax between crosshair and weapon muzzle)
  function getCameraAimPoint(skipVeh=null, maxDist=185){
    camera.updateMatrixWorld(true);
    const origin = camera.getWorldPosition(new THREE.Vector3());
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
    let bestDist = maxDist;

    // Wall intersection (only horizontal ray distance scaled to 3D)
    const hLen = Math.hypot(dir.x, dir.z);
    if (hLen > 0.001) {
      const wDist2D = raycastWallDist(origin.x, origin.z, dir.x / hLen, dir.z / hLen, maxDist * hLen, Math.max(0.4, origin.y));
      const wDist3D = wDist2D / hLen;
      if (wDist3D < bestDist) bestDist = wDist3D;
    }

    // Ground plane intersection (y = 0)
    if (dir.y < -0.001 && origin.y > 0.05) {
      const tGnd = -origin.y / dir.y;
      if (tGnd > 1.5 && tGnd < bestDist) bestDist = tGnd;
    }

    // Skip rays behind/on player's own vehicle
    const minStart = (skipVeh ? 3.2 : 1.0);

    // Vehicles
    for (let i = 0; i < vehicles.length; i++) {
      const tv = vehicles[i];
      if (tv.dead || tv === skipVeh) continue;
      const t = raySphereDist(origin, dir, tv.x, tv.y + 1.35, tv.z, 2.6, bestDist);
      if (t !== null && t > minStart && t < bestDist) bestDist = t;
    }

    // Characters (baseSoldiers, police, barricadeOfficers, npcs)
    for (let i = 0; i < baseSoldiers.length; i++) {
      const s = baseSoldiers[i]; if (s.dead) continue;
      const t = raySphereDist(origin, dir, s.x, s.y + 1.15, s.z, 0.72, bestDist);
      if (t !== null && t > minStart && t < bestDist) bestDist = t;
    }
    for (let i = 0; i < policeUnits.length; i++) {
      const u = policeUnits[i]; if (!u.dismounted || u.dead) continue;
      const t = raySphereDist(origin, dir, u.ox, u.y + 1.15, u.oz, 0.72, bestDist);
      if (t !== null && t > minStart && t < bestDist) bestDist = t;
    }
    for (let i = 0; i < barricadeOfficers.length; i++) {
      const u = barricadeOfficers[i]; if (u.dead) continue;
      const t = raySphereDist(origin, dir, u.x, u.y + 1.15, u.z, 0.72, bestDist);
      if (t !== null && t > minStart && t < bestDist) bestDist = t;
    }
    for (let i = 0; i < npcs.length; i++) {
      const n = npcs[i]; if (n.dead) continue;
      const t = raySphereDist(origin, dir, n.x, n.y + 1.15, n.z, 0.68, bestDist);
      if (t !== null && t > minStart && t < bestDist) bestDist = t;
    }

    // Police chopper
    if (chopper && chopper.active && chopper.hp > 0) {
      const t = raySphereDist(origin, dir, chopper.x, chopper.y + 0.3, chopper.z, 4.5, bestDist);
      if (t !== null && t > minStart && t < bestDist) bestDist = t;
    }

    return { pt: origin.clone().addScaledVector(dir, bestDist), dist: bestDist, origin, dir };
  }

  // 3D Parachute Canopy Mesh (hidden until deployed mid-air)
  const parachuteGroup = new THREE.Group();
  parachuteGroup.visible = false;
  parachuteGroup.position.set(0, 3.6, 0);
  const paraCanopy = new THREE.Mesh(
    new THREE.SphereGeometry(2.35, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.48),
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.72, side: THREE.DoubleSide })
  );
  paraCanopy.scale.set(1.25, 0.72, 0.85);
  parachuteGroup.add(paraCanopy);
  const cordMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  [[-1.8, -0.7], [1.8, -0.7], [-1.8, 0.7], [1.8, 0.7]].forEach(([cx, cz]) => {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 3.0, 4), cordMat);
    cord.position.set(cx * 0.55, -1.35, cz * 0.55);
    cord.rotation.z = cx > 0 ? 0.42 : -0.42;
    cord.rotation.x = cz > 0 ? -0.18 : 0.18;
    parachuteGroup.add(cord);
  });
  playerGroup.add(parachuteGroup);

  const gpsArrow=new THREE.Group();
  gpsArrow.rotation.order = 'YXZ';
  const arrowCone=new THREE.Mesh(new THREE.ConeGeometry(0.28,0.68,8),new THREE.MeshBasicMaterial({color:0xfacc15}));
  arrowCone.rotation.x=-Math.PI/2;
  arrowCone.position.set(0,0,-0.46);
  gpsArrow.add(arrowCone);
  const arrowTail=new THREE.Mesh(new THREE.BoxGeometry(0.18,0.12,0.52),new THREE.MeshBasicMaterial({color:0xf59e0b}));
  arrowTail.position.set(0,0,0.08);
  gpsArrow.add(arrowTail);
  gpsArrow.visible=false;
  scene.add(gpsArrow);

  const chopper={mesh:new THREE.Group(),rotor:null,spot:null,x:90,z:90,y:26,active:false,shootCd:1.4,hp:420,maxHp:420,respawnTimer:0};
  (function buildChopper(){
    const cMat=new THREE.MeshStandardMaterial({color:0x0f172a,metalness:0.6,roughness:0.3});
    const hull=new THREE.Mesh(new THREE.BoxGeometry(2.2,1.6,5.0),cMat); chopper.mesh.add(hull);
    const tail=new THREE.Mesh(new THREE.BoxGeometry(0.55,0.6,4.2),cMat); tail.position.set(0,0.25,4.1); chopper.mesh.add(tail);
    const glass=new THREE.Mesh(new THREE.BoxGeometry(1.9,0.9,1.8),new THREE.MeshStandardMaterial({color:0x38bdf8,metalness:0.8,roughness:0.1})); glass.position.set(0,0.2,-1.9); chopper.mesh.add(glass);
    const rHub=new THREE.Group(); rHub.position.set(0,1.15,0);
    rHub.add(new THREE.Mesh(new THREE.BoxGeometry(9.5,0.08,0.45),new THREE.MeshBasicMaterial({color:0x1e293b})));
    rHub.add(new THREE.Mesh(new THREE.BoxGeometry(0.45,0.08,9.5),new THREE.MeshBasicMaterial({color:0x1e293b})));
    chopper.mesh.add(rHub); chopper.rotor=rHub;
    const redL=new THREE.Mesh(new THREE.SphereGeometry(0.24,6,6),new THREE.MeshBasicMaterial({color:0xff2222})); redL.position.set(-1.1,0.9,0); chopper.mesh.add(redL);
    const blueL=new THREE.Mesh(new THREE.SphereGeometry(0.24,6,6),new THREE.MeshBasicMaterial({color:0x3b82f6})); blueL.position.set(1.1,0.9,0); chopper.mesh.add(blueL);
    const beam=new THREE.Mesh(new THREE.ConeGeometry(5.5,26,14,1,true),new THREE.MeshBasicMaterial({color:0xfffbeb,transparent:true,opacity:0.12,side:THREE.DoubleSide,depthWrite:false}));
    beam.position.set(0,-13.5,-1.5); chopper.mesh.add(beam); chopper.spot=beam;
    chopper.mesh.visible=false; scene.add(chopper.mesh);
  })();

