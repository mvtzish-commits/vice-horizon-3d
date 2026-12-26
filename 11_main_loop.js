  const _vhTmpV1 = new THREE.Vector3();
  const _vhTmpV2 = new THREE.Vector3();
  const _vhTmpV3 = new THREE.Vector3();
  const _vhTmpQ1 = new THREE.Quaternion();
  let _vhAutoRoofTargets = null;
  let _vhAutoRoofCount = -1;

  let _vhAnimDt = 0.016;
  function _enemyHitRoll(dist, maxRange, accMult=1.0){
    if(dist > Math.max(maxRange, 320)) return false;
    const dxm = state.x - (state._lastAiX ?? state.x);
    const dzm = state.z - (state._lastAiZ ?? state.z);
    const pSpd = Math.hypot(dxm, dzm) / Math.max(0.008, _vhAnimDt);
    // Gradual exponential falloff: ~91% @10m, ~39% @100m, ~15% @200m, ~4% @300m
    const distNorm = Math.min(1, Math.max(0, dist) / 300);
    let chance = Math.exp(-dist / 105);
    if(dist > 200) chance *= Math.max(0.45, 1 - (dist - 200) / 260);
    if(state.inVehicle || pSpd > 12){
      chance *= (0.76 - distNorm * 0.52); // 0.76 close -> 0.24 far
    } else if(pSpd > 3.2){
      chance *= (0.88 - distNorm * 0.56); // 0.88 close -> 0.32 far
    }
    chance = Math.min(0.52, Math.max(0.005, chance * accMult * 0.48));
    return Math.random() < chance;
  }
  function _missOffset(dist, spreadMult=1.0){
    const sp = (0.95 + (dist / 36) * 1.9) * spreadMult;
    return new THREE.Vector3((Math.random()-0.5)*sp, (Math.random()-0.5)*0.9*spreadMult, (Math.random()-0.5)*sp);
  }
  function isShotBlockedByVehicle(sx, sz, tx, tz, ignoreVeh) {
    if (state.inVehicle) return null;
    const dx = tx - sx, dz = tz - sz;
    const segLen2 = dx * dx + dz * dz;
    if (segLen2 < 1.0) return null;
    let bestT = 1.0, bestHit = null;
    for (let vi = 0; vi < vehicles.length; vi++) {
      const v = vehicles[vi];
      if (!v || v.dead || v === ignoreVeh) continue;
      const hw = ((v.spec && v.spec.width) ? v.spec.width * 0.5 : 1.0) + 0.25;
      const hl = ((v.spec && v.spec.length) ? v.spec.length * 0.5 : 2.1) + 0.25;
      const r = Math.max(hw, hl);
      const vx = v.x - sx, vz = v.z - sz;
      let t = (vx * dx + vz * dz) / segLen2;
      if (t <= 0.03 || t >= bestT - 0.02) continue;
      const cx = sx + dx * t, cz = sz + dz * t;
      const offX = cx - v.x, offZ = cz - v.z;
      if (offX * offX + offZ * offZ > r * r) continue;
      const cy = Math.cos(-(v.yaw || 0)), sy = Math.sin(-(v.yaw || 0));
      const lx = offX * cy - offZ * sy;
      const lz = offX * sy + offZ * cy;
      if (Math.abs(lx) <= hw && Math.abs(lz) <= hl) {
        bestT = t;
        bestHit = { x: cx, z: cz, y: (v.y || 0) + Math.min(1.25, ((v.spec && v.spec.height) || 1.5) * 0.65), v };
      }
    }
    return bestHit;
  }

  function animate(){
    requestAnimationFrame(animate);
    if (_glLost) return;
    const now=performance.now(), dt=Math.min(0.05,(now-lastT)/1000); lastT=now; totT+=dt; _vhAnimDt=dt;
    try {

    if(state.goldReady===false){state.goldTimer-=dt;if(state.goldTimer<=0){state.goldReady=true;state.goldTimer=0;}}
    if(window.fountainDrops && window.fountainDrops.length){
      const _f0 = window.fountainDrops[0];
      const _fdx = _f0.bx - state.x, _fdz = _f0.bz - state.z;
      if (_fdx * _fdx + _fdz * _fdz < 32400) {
        const _fds = window.fountainDrops;
        for (let _fi = 0; _fi < _fds.length; _fi++) {
          const fd = _fds[_fi];
          const ph = (totT * 1.6 + fd.off) % 1;
          fd.m.position.set(fd.bx + Math.cos(fd.ang) * ph * 4.5, 0.8 + Math.sin(ph * Math.PI) * 3.2, fd.bz + Math.sin(fd.ang) * ph * 4.5);
        }
      }
    }
    tickWeather(dt);

    for (let _di0 = 0; _di0 < doors.length; _di0++) {
      const d = doors[_di0];
      const _diff = d.targetAngle - d.angle;
      if (_diff > 0.001 || _diff < -0.001) {
        d.angle += _diff * Math.min(1, dt * 10);
        d.pivot.rotation.y = d.angle;
      }
    }
    if (typeof customBuildings !== 'undefined') {
      const px = state.x, pz = state.z;
      for (const cb of customBuildings) {
        cb.bldg.doors.forEach(d => {
          const dwx = cb.wx + d.pos.x * (cb.cosR ?? 1) + d.pos.z * (cb.sinR ?? 0);
          const dwz = cb.wz - d.pos.x * (cb.sinR ?? 0) + d.pos.z * (cb.cosR ?? 1);
          const dx = dwx - px;
          const dz = dwz - pz;
          let shouldOpen = (dx * dx + dz * dz) < 22;
          if (!shouldOpen && (dx * dx + dz * dz < 14400) && typeof npcs !== 'undefined') {
            for (let _ni = 0; _ni < npcs.length; _ni++) {
              const _nn = npcs[_ni];
              if (!_nn || _nn.dead) continue;
              const _ndx = dwx - _nn.x, _ndz = dwz - _nn.z;
              if (_ndx * _ndx + _ndz * _ndz < 10.24) { shouldOpen = true; break; }
            }
          }
          if (!shouldOpen && typeof cafeWorker !== 'undefined' && cafeWorker && !cafeWorker.dead) {
            const _wdx = dwx - cafeWorker.x, _wdz = dwz - cafeWorker.z;
            if (_wdx * _wdx + _wdz * _wdz < 10.24) shouldOpen = true;
          }
          d.state.open = shouldOpen;
        });
        cb.bldg.update(dt, totT);
      }
    }
    if(state.vehDoorAnim){
      const da = state.vehDoorAnim;
      da.t += dt;
      if(da.t >= da.dur){
        _setCarDoorTarget(da.car, da.side, 0);
        AudioSys.hit();
        state.vehDoorAnim = null;
      }
    }
    for(let di=0;di<vehicles.length;di++){
      const dv=vehicles[di];
      const dLP=dv.chassis&&dv.chassis.userData&&dv.chassis.userData.doorLPivot;
      const dRP=dv.chassis&&dv.chassis.userData&&dv.chassis.userData.doorRPivot;
      if(dLP){
        dv._doorLAngle = (dv._doorLAngle||0) + ((dv._doorLTarget||0) - (dv._doorLAngle||0)) * Math.min(1, dt*8.5);
        dLP.rotation.y = -dv._doorLAngle;
      }
      if(dRP){
        dv._doorRAngle = (dv._doorRAngle||0) + ((dv._doorRTarget||0) - (dv._doorRAngle||0)) * Math.min(1, dt*8.5);
        dRP.rotation.y = dv._doorRAngle;
      }
    }
    if(shopRing)shopRing.rotation.z+=dt*1.2; if(modRing)modRing.rotation.z-=dt*1.2;
    pickups.forEach(p=>{if(!p.active){p.timer-=dt;if(p.timer<=0){p.active=true;p.mesh.visible=true;}}else p.mesh.rotation.y+=dt*2;});

    if(!state.started){ renderer.render(scene,camera); return; }
    if(vhPaused()){ renderer.render(scene,camera); return; }

    if (state.inCashRegister && cafeCashRegisterRef) {
      const af = Math.max(1.0, 1.04 / Math.max(0.45, camera.aspect));
      // Steep close top-down angle: like leaning right over the open drawer to clearly read every bill/coin & green total screen
      const regFocus = getCafeWorldPos(CAFE_REGISTER_LOCAL.x, CAFE_REGISTER_LOCAL.y + 0.16, CAFE_REGISTER_LOCAL.z - 0.18);
      const regCamZ = CAFE_REGISTER_LOCAL.z - Math.min(1.55, 0.66 * af);
      const regCamY = CAFE_REGISTER_LOCAL.y + Math.min(1.18, 0.72 + (af - 1.0) * 0.22);
      const regCamX = CAFE_REGISTER_LOCAL.x;
      const regCamTarget = getCafeWorldPos(regCamX, regCamY, regCamZ);
      camera.position.lerp(regCamTarget, Math.min(1, dt * 9.5));
      camera.lookAt(regFocus);
      renderer.render(scene, camera);
      return;
    }
    if (state.inEspressoShop && cafeEspressoRef) {
      const af = Math.max(1.0, 1.05 / Math.max(0.42, camera.aspect));
      if (state.cafeShopMode === 'donuts' && cafeDonutsWorld.length > 0) {
        if (state.cafeJob && state.cafeJob.donutsEmpty) {
          const refDn = cafeDonutsWorld[Math.floor(cafeDonutsWorld.length / 2)] || cafeDonutsWorld[0];
          const dPos = getCafeWorldPos(refDn.localX, refDn.localY - 0.22, refDn.localZ);
          const camTarget = new THREE.Vector3(dPos.x + 1.62 * af, dPos.y + 0.60, dPos.z);
          camera.position.lerp(camTarget, Math.min(1, dt * 7.8));
          camera.lookAt(dPos.x, dPos.y + 0.10, dPos.z);
          if (cafeDonutFocusLight) cafeDonutFocusLight.intensity += (0 - cafeDonutFocusLight.intensity) * Math.min(1, dt * 8);
          renderer.render(scene, camera);
          return;
        }
        const selIdx = Math.max(0, Math.min(cafeDonutsWorld.length - 1, state.cafeDonutCursor || 0));
        const selDonut = cafeDonutsWorld[selIdx];
        const dPos = getCafeWorldPos(selDonut.localX, selDonut.localY - 0.22, selDonut.localZ);
        const camTarget = new THREE.Vector3(dPos.x + 1.48 * af, dPos.y + 0.54, dPos.z);
        camera.position.lerp(camTarget, Math.min(1, dt * 7.8));
        camera.lookAt(dPos.x, dPos.y + 0.12, dPos.z);

        // Float, spin & glow the SPECIFIC selected donut — matching the gun shop ammo selector!
        cafeDonutsWorld.forEach((dn, idx) => {
          const isSel = (idx === selIdx);
          const liftY = dn.localY + (isSel ? (0.14 + Math.sin(totT * 3.0) * 0.02) : 0);
          dn.group.position.y += (liftY - dn.group.position.y) * Math.min(1, dt * 9);
          const targetRot = isSel ? Math.sin(totT * 1.35) * 0.52 : 0;
          dn.group.rotation.y += (targetRot - dn.group.rotation.y) * Math.min(1, dt * 6);
          if (dn.glazeMat) {
            const tgtEm = isSel ? (0.85 + Math.sin(totT * 4.2) * 0.22) : dn.baseEmissive;
            dn.glazeMat.emissiveIntensity += (tgtEm - dn.glazeMat.emissiveIntensity) * Math.min(1, dt * 8);
          }
          if (dn.glowDisc && dn.glowDisc.material) {
            const tgtOp = isSel ? (0.72 + Math.sin(totT * 4.0) * 0.12) : 0;
            dn.glowDisc.material.opacity += (tgtOp - dn.glowDisc.material.opacity) * Math.min(1, dt * 8);
          }
        });
        if (cafeDonutFocusLight) {
          cafeDonutFocusLight.color.setHex(selDonut.flavor === 'chocolate' ? 0xfbbf24 : 0xf472b6);
          cafeDonutFocusLight.position.set(selDonut.localX, selDonut.localY + 0.34, selDonut.localZ);
          cafeDonutFocusLight.intensity += ((2.0 + Math.sin(totT * 4.2) * 0.3) - cafeDonutFocusLight.intensity) * Math.min(1, dt * 8);
        }
        renderer.render(scene, camera);
        return;
      } else if (cafeDonutsWorld.length > 0) {
        // Settle all donuts smoothly back onto their trays when in coffee mode
        cafeDonutsWorld.forEach((dn) => {
          dn.group.position.y += (dn.localY - dn.group.position.y) * Math.min(1, dt * 8);
          dn.group.rotation.y += (0 - dn.group.rotation.y) * Math.min(1, dt * 6);
          if (dn.glazeMat) dn.glazeMat.emissiveIntensity += (dn.baseEmissive - dn.glazeMat.emissiveIntensity) * Math.min(1, dt * 8);
          if (dn.glowDisc && dn.glowDisc.material) dn.glowDisc.material.opacity += (0 - dn.glowDisc.material.opacity) * Math.min(1, dt * 8);
        });
        if (cafeDonutFocusLight) cafeDonutFocusLight.intensity += (0 - cafeDonutFocusLight.intensity) * Math.min(1, dt * 8);
      }
      const mPos = getCafeWorldPos(CAFE_ESPRESSO_LOCAL.x, CAFE_ESPRESSO_LOCAL.y, CAFE_ESPRESSO_LOCAL.z);
      // Camera sits in front of the counter (+X world) looking straight at the machine & 3 cup stacks
      const camTarget = new THREE.Vector3(mPos.x + 2.38 * af, mPos.y + 0.62, mPos.z - 0.56);
      camera.position.lerp(camTarget, Math.min(1, dt * 8.0));
      camera.lookAt(mPos.x + 0.12, mPos.y + 0.34, mPos.z - 0.56);

      // Update brew animation & pulsing colored button
      cafeEspressoRef.asset.btnMats.forEach((bm, idx) => {
        const isBrew = (espressoState.phase === 'brewing' && espressoState.drinkIdx === idx);
        bm.emissiveIntensity = isBrew ? (2.6 + Math.sin(totT * 14) * 0.9) : 1.35;
      });
      if (espressoState.phase === 'brewing') {
        espressoState.timer += dt;
        const bc = cafeEspressoRef.asset.brewCup;
        bc.visible = true;
        // Slide cup smoothly down onto drip tray
        bc.position.y += (0.14 - bc.position.y) * Math.min(1, dt * 7);
        if (espressoState.timer >= 1.65) {
          const doneIdx = espressoState.drinkIdx;
          bc.visible = false;
          espressoState.phase = 'idle';
          espressoState.drinkIdx = -1;
          AudioSys.chime();
          closeEspressoShop();
          givePlayerCoffee(doneIdx);
        }
      } else if (espressoState.phase === 'ready') {
        const rc = cafeEspressoRef.readyCups[espressoState.drinkIdx];
        if (rc) {
          rc.group.position.y += (0.95 - rc.group.position.y) * Math.min(1, dt * 8);
        }
      }
      renderer.render(scene, camera);
      return;
    }
    if (!state.inEspressoShop && cafeDonutsWorld.length > 0 && cafeDonutFocusLight && cafeDonutFocusLight.intensity > 0.01) {
      cafeDonutsWorld.forEach((dn) => {
        dn.group.position.y = dn.localY;
        dn.group.rotation.y = 0;
        if (dn.glazeMat) dn.glazeMat.emissiveIntensity = dn.baseEmissive;
        if (dn.glowDisc && dn.glowDisc.material) dn.glowDisc.material.opacity = 0;
      });
      cafeDonutFocusLight.intensity = 0;
    }
    if (state.inWallShop) {
      if (state.shopMode === 'ammo' && ammoDisplayPositions.length > 0) {
        const tp = ammoDisplayPositions[state.shopAmmoCursor] || ammoDisplayPositions[0];
        const af = Math.max(1.0, 1.05 / Math.max(0.42, camera.aspect));
        const camTarget = new THREE.Vector3(tp.x, tp.y + 0.56, tp.z + 1.48 * af);
        camera.position.lerp(camTarget, Math.min(1, dt * 7.5));
        camera.lookAt(tp.x, tp.y + 0.04, tp.z);
        ammoDisplayMeshes.forEach((pv, idx) => {
          const isSel = idx === state.shopAmmoCursor;
          const bp = ammoDisplayPositions[idx];
          const liftY = bp.localY + (isSel ? (0.19 + Math.sin(totT * 3.0) * 0.024) : 0);
          pv.position.y += (liftY - pv.position.y) * Math.min(1, dt * 9);
          const targetRot = isSel ? Math.sin(totT * 1.35) * 0.48 : 0;
          pv.rotation.y += (targetRot - pv.rotation.y) * Math.min(1, dt * 6);
          const gl = ammoGlowLights[idx];
          if (gl) {
            const targetInt = isSel ? (1.65 + Math.sin(totT * 4.0) * 0.25) : 0;
            gl.intensity += (targetInt - gl.intensity) * Math.min(1, dt * 8);
          }
          const gd = ammoGlowDiscs[idx];
          if (gd && gd.material) {
            const targetOp = isSel ? (0.68 + Math.sin(totT * 4.0) * 0.12) : 0;
            gd.material.opacity += (targetOp - gd.material.opacity) * Math.min(1, dt * 8);
          }
        });
        renderer.render(scene, camera);
        return;
      }
      if (state.shopMode === 'armor' && armorStandPositions.length > 0) {
        const tp = armorStandPositions[state.shopArmorCursor] || armorStandPositions[0];
        const af = Math.max(1.0, 1.05 / Math.max(0.42, camera.aspect));
        const camTarget = new THREE.Vector3(tp.x, tp.y + 0.02, tp.z - 2.35 * af);
        camera.position.lerp(camTarget, Math.min(1, dt * 7.5));
        camera.lookAt(tp.x, tp.y - 0.18, tp.z);
        armorStandMeshes.forEach((pv, idx) => {
          const isSel = idx === state.shopArmorCursor;
          const bp = armorStandPositions[idx];
          pv.position.y += ((bp.localY + (isSel ? 0.04 : 0)) - pv.position.y) * Math.min(1, dt * 8);
          const targetRot = isSel ? Math.sin(totT * 1.4) * 0.42 : 0;
          pv.rotation.y += (targetRot - pv.rotation.y) * Math.min(1, dt * 6);
        });
        renderer.render(scene, camera);
        return;
      }
      const previewAtt = state.shopMode === 'attachments';
      const attKeyPreview = SHOP_ATTACH_KEYS[state.shopAttachCursor] || 'laser';
      const displayIdx = previewAtt ? 0 : state.shopWallCursor;
      const targetPos = wallWeaponPositions[displayIdx] || { x: SHOP_POS.x - 5.33, y: 2.5, z: SHOP_POS.z, localX: -5.33, localY: 2.28, localZ: 0 };
      if (wallWeaponMeshes[0]) {
        wallWeaponMeshes[0].traverse((o) => {
          if (o.userData && o.userData.tacLightGroup) {
            applyPistolAttachmentVisibility(o, state.pistolAttachments.laser || (previewAtt && attKeyPreview === 'laser'), state.pistolAttachments.light || (previewAtt && attKeyPreview === 'light'));
          }
        });
      }
      state.shopRecoil = Math.max(0, state.shopRecoil - dt * 5.2);
      const aspectFactor = Math.max(1.0, 1.05 / Math.max(0.42, camera.aspect));
      const camX = targetPos.x + 2.15 * aspectFactor;
      const camTarget = new THREE.Vector3(camX, targetPos.y + 0.04, targetPos.z + state.shopRecoil * 0.18);
      camera.position.lerp(camTarget, Math.min(1, dt * 8.5));
      camera.lookAt(targetPos.x - 0.12, targetPos.y - 0.22, targetPos.z);
      wallWeaponMeshes.forEach((pivot, idx) => {
        const isSel = idx === state.shopWallCursor;
        const bp = wallWeaponPositions[idx];
        pivot.position.lerp(new THREE.Vector3(bp.localX + (isSel ? 0.22 : 0), bp.localY + (isSel ? 0.04 : 0), bp.localZ), Math.min(1, dt * 10));
        const targetRotY = isSel ? Math.sin(totT * 1.8) * 0.18 : 0;
        pivot.rotation.y += (targetRotY - pivot.rotation.y) * Math.min(1, dt * 7);
      });
      renderer.render(scene, camera);
      return;
    }

    // Idle subtle bob for Cafe customers in front of counter
    for (let i = 0; i < cafeCustomers.length; i++) {
      const cc = cafeCustomers[i];
      if (cc.mesh) cc.mesh.position.y = cc.y + Math.sin(totT * 1.8 + cc.phase) * 0.012;
    }
    if (typeof updateHandoverAnim === 'function') updateHandoverAnim(dt);
    // Held coffee cup visibility, steam & drink animation
    if (state.heldCoffee || state.heldDonut) {
      const is1P = (state.cameraMode === '1P' && !state.inVehicle && !state.inWallShop && !state.inEspressoShop && !state.inCashRegister);
      coffee1pHolder.visible = is1P;
      coffee3pHolder.visible = (!state.inVehicle && !state.inWallShop && !state.inEspressoShop && !state.inCashRegister);
      if (wp1pMesh) wp1pMesh.visible = false;
      if (wp3pMesh) wp3pMesh.visible = false;
      if (state.heldCoffee) {
        if (coffee3pHolder.userData.cupRef) coffee3pHolder.userData.cupRef.update(dt, totT);
        if (coffee1pHolder.userData.cupRef) coffee1pHolder.userData.cupRef.update(dt, totT);
      }
      if (state.coffeeDrinkAnim > 0) {
        state.coffeeDrinkAnim += dt * 1.45;
        const p = Math.sin(Math.min(1, state.coffeeDrinkAnim) * Math.PI);
        coffee1pHolder.position.set(0.24 - p * 0.16, -0.24 + p * 0.21, -0.46 + p * 0.12);
        coffee1pHolder.rotation.set(p * 0.68, -0.35, 0);
        if (state.coffeeDrinkAnim >= 1.0) {
          const item = state.heldCoffee ? state.heldCoffee.drink : state.heldDonut.donut;
          const verb = state.heldDonut ? 'Ate' : 'Drank';
          state.hp = Math.min(100, (state.hp || 0) + item.heal);
          AudioSys.chime();
          updateHud();
          showToast(`${verb} ${item.name}! +${item.heal} HP`);
          clearHeldCoffee();
        }
      } else {
        const bob = Math.sin(totT * 3.0) * 0.008;
        coffee1pHolder.position.set(0.24, -0.24 + bob, -0.46);
        coffee1pHolder.rotation.set(0, 0, 0);
      }
    }
    // Parabolic thrown coffee cups physics
    for (let i = thrownCups.length - 1; i >= 0; i--) {
      const tc = thrownCups[i];
      tc.life -= dt;
      tc.vel.y -= 15.5 * dt;
      tc.cup.group.position.addScaledVector(tc.vel, dt);
      tc.cup.group.rotation.x += dt * 9.5;
      tc.cup.group.rotation.z += dt * 5.2;
      tc.cup.update(dt, totT);
      const gy = getGroundHeight(tc.cup.group.position.x, tc.cup.group.position.z, tc.cup.group.position.y);
      if (tc.cup.group.position.y <= gy + 0.08 || tc.life <= 0) {
        if (typeof emitSmoke === 'function') {
          emitSmoke(tc.cup.group.position.x, gy + 0.18, tc.cup.group.position.z, tc.color || 0xd6ccc2);
        }
        AudioSys.hit();
        scene.remove(tc.cup.group);
        thrownCups.splice(i, 1);
      }
    }
    if(state.fireCd>0)state.fireCd-=dt;
    if(state.muzzleTimer>0){state.muzzleTimer-=dt;muzzleFlash.visible=true;muzzleFlash.rotation.z+=dt*35;muzzlePtLight.visible=true;muzzlePtLight.intensity=3.6;}
    else{muzzleFlash.visible=false;muzzlePtLight.visible=false;}

    for(let i=shellCasings.length-1;i>=0;i--){
      const sc=shellCasings[i]; sc.life-=dt;
      sc.vel.y -= 9.8*dt;
      sc.mesh.position.addScaledVector(sc.vel, dt);
      sc.mesh.rotation.x += sc.rx*dt; sc.mesh.rotation.z += sc.rz*dt;
      if(sc.life<=0 || sc.mesh.position.y<0.02){ scene.remove(sc.mesh); shellCasings.splice(i,1); }
    }

    if(state.reloading){
      const wp=WEAPONS[state.weaponIdx]; state.reloadProg+=dt/wp.reloadTime;
      $('reloadFill').style.width=Math.min(100,state.reloadProg*100)+'%';
      if(state.reloadProg>=1){const need=wp.magSize-wp.ammo,take=Math.min(need,wp.reserve);wp.ammo+=take;wp.reserve-=take;state.reloading=false;$('reloadWrap').style.display='none';updateHud();}
    }

    if(!state.dead){
      const wantsFire=touch.fireLeftHeld||touch.fireRightId!==null;
      if(wantsFire&&!state.inVehicle&&WEAPONS[state.weaponIdx].id!=='fists')tryFire();

      if(state.inVehicle){
        const v=state.inVehicle, sp=v.spec;
        let throttle=(keys['KeyW']||keys['ArrowUp']?1:0)-(keys['KeyS']||keys['ArrowDown']?1:0);
        let steerIn=(keys['KeyA']||keys['ArrowLeft']?1:0)-(keys['KeyD']||keys['ArrowRight']?1:0);
        if(Math.abs(touch.moveY)>0.12)throttle=-touch.moveY; if(Math.abs(touch.moveX)>0.12)steerIn=-touch.moveX;
        // FIX: Space fires on Tank/APC without slamming the handbrake
        const handbrake=(v.vehType!=='tank' && v.vehType!=='apc' && keys['Space'])||touch.driftHeld;
        state.nitroActive=(v.vehType!=='chopper')&&(keys['ShiftLeft']||keys['ShiftRight']||window._nitroHeld)&&state.nitro>2&&throttle>0.1;
        if(state.nitroActive){state.nitro=Math.max(0,state.nitro-28*dt);if(Math.random()<0.45)emitSmoke(v.x+Math.sin(v.yaw)*2.2,v.y+0.4,v.z+Math.cos(v.yaw)*2.2,0x38bdf8);AudioSys.nitro();}
        else state.nitro=Math.min(100,state.nitro+10*dt);

        const fx=-Math.sin(v.yaw),fz=-Math.cos(v.yaw),rx=Math.cos(v.yaw),rz=-Math.sin(v.yaw);
        const curVf=v.vx*fx+v.vz*fz;
        const prevVf = (typeof v._prevVf === 'number') ? v._prevVf : curVf;
        const isGroundCar = (v.vehType !== 'chopper');
        const effMassKg = (sp.mass || 1400) * 1.65;
        const massScale = Math.max(0.85, Math.min(4.2, effMassKg / 1450));

        // Weightier steering response (slower ramp for heavier cars)
        const steerResp = v.vehType==='chopper' ? 8.0 : (isGroundCar ? (5.8 / Math.pow(massScale, 0.28)) : 4.4);
        v.steer += (steerIn - v.steer) * Math.min(1, dt * steerResp);

        // Speed-sensitive turn rate: prevents snappy 150 km/h U-turns!
        const lowSpdRamp = v.vehType==='chopper' ? 1.0 : Math.min(1, Math.abs(curVf) / 6.5) * (curVf >= -0.5 ? 1 : -1);
        const hiSpdDamp = v.vehType==='chopper' ? 1.0 : (1 / (1 + Math.max(0, Math.abs(curVf) - 13) * (v.vehType==='tank' ? 0.030 : 0.042)));
        const effTurnRate = sp.turnRate * (v.vehType==='chopper' ? 1.0 : (1.02 / Math.pow(massScale, 0.16)));
        const yawDelta = v.steer * effTurnRate * lowSpdRamp * hiSpdDamp * (handbrake ? 1.18 : 1) * dt;
        v.yaw += yawDelta;

        // REAL NEWTONIAN MOMENTUM & FIGHTING FORCES:
        // Project persistent world velocity (v.vx, v.vz) onto the NEW car heading AFTER turning.
        const nfx=-Math.sin(v.yaw),nfz=-Math.cos(v.yaw),nrx=Math.cos(v.yaw),nrz=-Math.sin(v.yaw);
        let vf = v.vx*nfx + v.vz*nfz;
        let vs = v.vx*nrx + v.vz*nrz;

        const effMax = sp.maxSpeed * (state.nitroActive ? 1.32 : 1);
        const effAccel = isGroundCar ? ((sp.accel * 0.39) / Math.pow(massScale, 0.85)) : (sp.accel * 0.72);
        const effBrake = isGroundCar ? sp.brake * 0.46 : sp.brake * 0.78;

        // If the vehicle has rolled over, lock controls, scrape to a halt & STAY FLIPPED permanently!
        if(v._flipped && !v._tumbling){
          v._flipTimer = (v._flipTimer || 0) + dt;
          const scrape = 11.5 * dt;
          if(Math.abs(vf) <= scrape) vf = 0; else vf -= Math.sign(vf) * scrape;
          if(Math.abs(vs) <= scrape) vs = 0; else vs -= Math.sign(vs) * scrape;
          if(Math.hypot(vf, vs) > 1.2 && Math.random() < 0.45) emitSmoke(v.x, v.y + 0.5, v.z, 0xf59e0b);
        } else {
          // Longitudinal engine & brake forces with progressive speed-tapered curve:
          if(throttle > 0 && !handbrake){
            const spdRatio = Math.max(0, Math.min(1, Math.max(0, vf) / Math.max(1, effMax)));
            const accelCurve = isGroundCar ? Math.max(0.015, Math.pow(1 - spdRatio, 2.25)) : 1.0;
            const launchBoost = isGroundCar ? 1.45 : 1.0;
            vf += throttle * effAccel * launchBoost * accelCurve * (state.nitroActive ? 1.45 : 1) * dt;
          } else if(throttle < 0){
            vf += throttle * effBrake * dt;
          } else if(!handbrake){
            const coastDrag = isGroundCar ? (0.85 + Math.abs(vf) * 0.012) : 0.85;
            if(Math.abs(vf) > coastDrag * dt) vf -= Math.sign(vf) * coastDrag * dt;
            else vf *= Math.pow(0.75, dt);
          }

          // Stronger longitudinal braking when holding the drift/handbrake button!
          if(isGroundCar && handbrake && Math.abs(vf) > 0.4){
            const hbDecel = Math.max(14.5, effBrake * 1.15) * dt;
            if(Math.abs(vf) <= hbDecel) vf = 0;
            else vf -= Math.sign(vf) * hbDecel;
          }
        }
        vf = Math.max(-sp.maxSpeed * 0.35, Math.min(effMax, vf));

        const accelF = (vf - prevVf) / Math.max(dt, 0.001);
        v._prevVf = vf;

        // Compute fighting lateral tire force (capped Coulomb kinetic friction!)
        // Heavier vehicles slide MORE (lower friction deceleration per unit mass when sliding)
        const massSlideFactor = 1 / Math.pow(massScale, 0.78);
        const latG = Math.abs(v.steer) * Math.abs(vf) * effTurnRate * hiSpdDamp;
        const speedKmh = Math.abs(vf) * 3.2;
        const isTank = (v.vehType === 'tank');
        const isApc = (v.vehType === 'apc');
        const autoSlide = isGroundCar && !v._flipped && Math.abs(v.steer) > 0.42 && speedKmh > (isTank ? 52 : (isApc ? 56 : 74)) && (isTank || isApc || latG > (20 / Math.pow(massScale, 0.25)));
        const overLimit = isGroundCar && !v._flipped && Math.abs(v.steer) > 0.65 && speedKmh > (isTank ? 66 : (isApc ? 68 : 118)) && (isTank || isApc || latG > (30 / Math.pow(massScale, 0.25)));
        const alreadySliding = isGroundCar && Math.abs(vs) > 3.2;

        v.drifting = !v._flipped && ((handbrake && Math.abs(vf) > 8.0) || autoSlide || overLimit || (isGroundCar && Math.abs(vs) > 5.0));

        if(isGroundCar){
          let maxLatDecel = (isTank ? 12.0 : (isApc ? 18.0 : 44.0)) * Math.pow(massSlideFactor, isTank ? 0.85 : 0.48);
          if(v._tumbling){
            maxLatDecel = 1.8; // Preserve sideways momentum while barrel-rolling!
          } else if(v._flipped){
            maxLatDecel = 14.0;
          } else if(handbrake && Math.abs(vf) > 6.0){
            maxLatDecel = 10.5 * massSlideFactor;
          } else if(overLimit){
            maxLatDecel = (isTank ? 5.2 : 6.8) * massSlideFactor;
            vs += Math.sign(vs || -v.steer) * Math.min(10.5, isTank ? 5.5 : 7.5) * dt;
          } else if(autoSlide || alreadySliding){
            maxLatDecel = (isTank ? 6.5 : 10.5) * massSlideFactor;
          }
          const latStop = maxLatDecel * dt;
          if(Math.abs(vs) <= latStop) vs = 0;
          else vs -= Math.sign(vs) * latStop;

          if(!v._flipped && Math.abs(vs) > 3.5){
            const scrub = Math.min(14.0, Math.abs(vs) * 0.32) * dt;
            if(Math.abs(vf) > scrub) vf -= Math.sign(vf) * scrub;
          }

          // Rollover physics: tall vehicles (high cgY/height relative to width & mass) can flip when turning too fast!
          const cgY = sp.cgY || (sp.height ? sp.height * 0.42 : 0.45);
          const halfW = (sp.width || 2.1) * 0.5;
          const tipRatio = cgY / Math.max(0.8, halfW); // higher = easier to tip (SUV ~0.66 vs supercar ~0.33)
          const lightPenalty = Math.max(0.7, 1.35 - massScale * 0.25); // lighter tall vehicles tip easier than armored tanks
          const rollLoad = Math.abs(v.steer) * (Math.abs(vf) / 14) * tipRatio * lightPenalty;
          v._rollLoad = rollLoad;
          // Gradual magnetic ground pull (100 -> 90 -> 80 -> ... -> 0 as wheels rise higher off the asphalt)
          // Integrated with REAL angular velocity (v._rollVel) so enough momentum can roll all the way onto the roof AND back onto the wheels!
          if(typeof v._rollVel !== 'number') v._rollVel = 0;
          const cgY_r = sp.cgY || (sp.height ? sp.height * 0.42 : 0.45);
          const halfW_r = (sp.width || 2.1) * 0.5;
          const ssFactor = cgY_r / Math.max(0.8, halfW_r);
          // Wheel height above ground based on current roll angle (0 when flat)
          const wheelLiftH = Math.abs(Math.sin(v.roll || 0)) * (sp.width || 2.1);
          // Steep nonlinear magnetic peel-off curve:
          // Hard to detach flat on road (100%), drops sharply once lifted (45% -> 18% -> 5% -> ~0%),
          // so once the wheels break loose it becomes MUCH easier to climb and roll freely!
          const magPullPct = 100 * Math.exp(-wheelLiftH * 3.6);
          const magScale = magPullPct / 100;

          if(!isTank && !isTwoWheeler(v)){
            let normR = ((v.roll % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
            if(normR > Math.PI) normR -= Math.PI * 2;
            const prevNormR = normR;

            // Lateral-speed & outer-wheel trip physics:
            // Slide smoothly (DRIFT) below vsTrip. Once lateral slide speed |vs| exceeds vsTrip,
            // the outer wheels catch/trip on the asphalt and convert sideways speed directly into barrel-roll momentum!
            const vsAbs = Math.abs(vs);
            const vsTrip = isApc ? 15.0 : (ssFactor > 0.58 ? 16.0 : (ssFactor > 0.42 ? 20.0 : 23.5));
            if(typeof v._tumbling !== 'boolean') v._tumbling = false;
            if(typeof v._rollAccum !== 'number') v._rollAccum = 0;

            if(!v._tumbling && !v._flipped && vsAbs >= vsTrip && Math.abs(normR) < 0.35){
              // Outer wheels trip! Convert lateral speed (vs) directly into angular velocity.
              // At ~100 km/h sideways (vs ≈ 31 m/s), launch |v._rollVel| ≈ 15.5–17.5 rad/s -> 3 to 4 full 360° rolls!
              const tripDir = -Math.sign(vs);
              const excessVs = Math.max(0, vsAbs - vsTrip);
              // Super-linear excess curve creates clear separation between 1 flip, 2 flips, and 3+ flips:
              //   just past vsTrip  -> ~6.2 rad/s (1 flip)
              //   moderate excess   -> ~10–13 rad/s (2 flips)
              //   huge 100+ km/h    -> ~16–22 rad/s (3–4 flips)
              const launchRollSpd = Math.min(22.5, 5.8 + Math.pow(excessVs, 1.28) * (0.72 + ssFactor * 0.36));
              v._rollVel = tripDir * launchRollSpd;
              v._tumbling = true; v._settleFace = null;
              v._rollAccum = 0;
              v._lastSlamHalf = 0;
              // Smooth upward lift so the roll glides cleanly without heavy snagging
              v.vy = Math.max(v.vy, Math.min(6.8, 2.2 + vsAbs * 0.15));
              // Preserve 90% of sideways momentum so the car carries through multiple rolls!
              vs *= 0.90;
              AudioSys.impact(0.42);
              state.shakeAmp = Math.max(state.shakeAmp, 0.30);
              for(let k=0;k<6;k++) emitSmoke(v.x+(Math.random()-0.5)*2, v.y+0.5, v.z+(Math.random()-0.5)*2, 0xf97316);
              showToast('💥 Rollover!');
            }

            if(v._tumbling){
              // Preserve rotational momentum across multiple 360° barrel rolls!
              v._rollVel *= Math.exp(-dt * 0.44);
              const dRoll = v._rollVel * dt;
              v.roll = prevNormR + dRoll;
              v._rollAccum += Math.abs(dRoll);

              // Every half rotation (side/roof/wheels) hitting the ground transfers energy into car + driver damage!
              const slamIdx = Math.floor(v._rollAccum / Math.PI);
              if(slamIdx > (v._lastSlamHalf || 0)){
                v._lastSlamHalf = slamIdx;
                const impactMag = Math.abs(v._rollVel);
                if(impactMag > 2.8){
                  const carDmg = Math.min(34, Math.round(impactMag * 2.1));
                  const drvDmg = Math.min(14, Math.max(2, Math.round(impactMag * 0.65)));
                  v.hp = Math.max(0, v.hp - carDmg);
                  if(state.inVehicle === v) damagePlayer(drvDmg, false, 'rollover');
                  v.vy = Math.max(v.vy, Math.min(4.2, impactMag * 0.22));
                  v._rollVel *= 0.80;
                  AudioSys.impact(Math.min(0.48, impactMag * 0.032));
                  state.shakeAmp = Math.max(state.shakeAmp, Math.min(0.32, impactMag * 0.02));
                  emitSmoke(v.x, v.y + 0.6, v.z, 0xfbbf24);
                  if(v.hp <= 0) explodeVehicle(v);
                }
              }

              // Stop tumbling once angular speed drops low enough and pick realistic weighted landing face:
              // Wheels (most likely, low engine/chassis CG), Roof (slightly less), Side (rare balanced rest).
              if(Math.abs(v._rollVel) < 2.2){
                v._tumbling = false;
                v._rollAccum = 0;
                const aN = Math.abs(normR);
                const sN = Math.sign(normR) || 1;
                if(isApc){
                  v._settleFace = (aN > Math.PI * 0.76) ? (sN * Math.PI) : ((aN > Math.PI * 0.38 && aN < Math.PI * 0.62) ? (sN * Math.PI * 0.5) : 0);
                } else if(aN < Math.PI * 0.46){
                  v._settleFace = 0; // Wheels
                } else if(aN >= Math.PI * 0.76){
                  v._settleFace = sN * Math.PI; // Roof (slightly smaller zone: 137°-180°)
                } else if(aN >= Math.PI * 0.47 && aN <= Math.PI * 0.54){
                  // Narrow side-balance zone: stays on side rarely
                  v._settleFace = (Math.random() < 0.38) ? (sN * Math.PI * 0.5) : 0;
                } else {
                  // Unstable shoulder: low CG strongly favors tipping back onto wheels over roof
                  v._settleFace = (Math.random() < 0.72) ? 0 : (sN * Math.PI);
                }
              }
            } else {
              // Normal driving / drifting / settling on the chosen stable face (wheels / side / roof)
              let settleTarget = 0;
              if(typeof v._settleFace === 'number' && Math.abs(normR) > 0.14){
                settleTarget = v._settleFace;
              } else {
                v._settleFace = 0;
                if(Math.abs(normR) > Math.PI * 0.76) settleTarget = Math.sign(normR) * Math.PI;
                else if(isApc && Math.abs(normR) > Math.PI * 0.38 && Math.abs(normR) < Math.PI * 0.62) settleTarget = Math.sign(normR) * Math.PI * 0.5;
                else if(Math.abs(normR) >= Math.PI * 0.47 && Math.abs(normR) <= Math.PI * 0.54) settleTarget = Math.sign(normR) * Math.PI * 0.5;
              }

              const rawDrive = (-vs * 0.26 - v.steer * Math.min(1, v.speed / 20) * (sp.rollFactor || 0.06) * 8.0) * ssFactor;
              const isFlat = Math.abs(normR) < 0.10;
              if(isFlat && Math.abs(v.steer) > 0.4 && speedKmh > 45){
                v.drifting = true;
              }
              const restoreTorque = (settleTarget - normR) * (settleTarget === 0 ? 18.0 : 14.0);
              const angularDamp = isFlat ? 6.2 : 3.4;
              v._rollVel += ((isFlat ? rawDrive * 0.35 : 0) + restoreTorque - v._rollVel * angularDamp) * dt;
              v._rollVel = Math.max(-19.5, Math.min(19.5, v._rollVel));
              v.roll = prevNormR + v._rollVel * dt;

              // Ground-impact absorption when settling flat onto wheels (prevents bouncing to opposite side!)
              if(settleTarget === 0 && Math.abs(prevNormR) > 0.04 && Math.abs(prevNormR) < Math.PI * 0.45 && (prevNormR * v.roll) <= 0){
                v.roll = 0;
                v._rollVel *= 0.08;
                if(Math.abs(v._rollVel) < 0.25) v._rollVel = 0;
              }
            }

            // Wrap roll cleanly into (-PI, PI] so completing a full 360° roll lands cleanly BACK upright on wheels!
            if(v.roll > Math.PI){ v.roll -= Math.PI * 2; }
            if(v.roll <= -Math.PI){ v.roll += Math.PI * 2; }

            const wasFlipped = !!v._flipped;
            v._flipped = (!v._tumbling && Math.abs(v.roll) > Math.PI * 0.38);
            if(!wasFlipped && v._flipped){
              v._flipTimer = 0;
              v.vy = Math.max(v.vy, 3.8);
              state.shakeAmp = Math.max(state.shakeAmp, 0.28);
              AudioSys.impact(0.4);
              for(let k=0;k<6;k++) emitSmoke(v.x+(Math.random()-0.5)*2, v.y+0.6, v.z+(Math.random()-0.5)*2, 0xf97316);
              showToast('💥 Vehicle rolling!');
            } else if(wasFlipped && !v._flipped){
              v._flipTimer = 0;
              showToast('✅ Vehicle back on its wheels!');
            }
          }
        } else {
          vs *= Math.exp(-sp.grip * dt);
        }

        v.vx = nfx * vf + nrx * vs;
        v.vz = nfz * vf + nrz * vs;
        const nx=v.x+v.vx*dt, nz=v.z+v.vz*dt;
        const colR = (v.vehType==='chopper' && v.y > getGroundHeight(v.x,v.z,v.y)+0.5) ? 3.8 : 1.65;
        const col=resolveCol(nx,nz,colR,v.y);
        if(col.hit){
          // Compute wall normal (prefer resolveCol's exact outward normal)
          let wnx = col.nx || 0, wnz = col.nz || 0;
          const wnLen = Math.hypot(wnx, wnz);
          if(wnLen < 0.01){
            const dpx = col.x - nx, dpz = col.z - nz;
            const dpl = Math.hypot(dpx, dpz);
            if(dpl > 0.0001){ wnx = dpx / dpl; wnz = dpz / dpl; }
          } else {
            wnx /= wnLen; wnz /= wnLen;
          }
          // Push slightly clear of the wall surface so the car never stays wedged
          const clearStep = 0.06;
          let safeX = col.x + wnx * clearStep;
          let safeZ = col.z + wnz * clearStep;
          // Axis-separated wall-slide check so grazing a wall glides smoothly
          const slideX = resolveCol(nx, safeZ, colR, v.y);
          const slideZ = resolveCol(safeX, nz, colR, v.y);
          if(!slideX.hit){
            safeX = nx;
          } else if(!slideZ.hit){
            safeZ = nz;
          } else {
            const reSafe = resolveCol(safeX, safeZ, colR, v.y);
            safeX = reSafe.x; safeZ = reSafe.z;
          }
          v.x = safeX;
          v.z = safeZ;

          // Only cancel/bounce the into-wall velocity component; preserve sliding along the wall!
          const vn = v.vx * wnx + v.vz * wnz; // negative when moving into the wall
          const impIntoWall = Math.max(0, -vn);
          if(impIntoWall > 8){
            v.hp -= impIntoWall * 1.5;
            AudioSys.impact(Math.min(0.4, impIntoWall * 0.025));
            if(v.hp <= 0) explodeVehicle(v);
          }
          if(vn < 0){
            // Mild bounce out of wall on hard hit, clean slide on gentle contact
            const restitution = impIntoWall > 5 ? 0.22 : 0.02;
            const tx = v.vx - wnx * vn;
            const tz = v.vz - wnz * vn;
            // Light wall-scrape friction on tangent so steering/reversing feels effortless
            const slideKeep = 0.90;
            v.vx = tx * slideKeep - wnx * vn * restitution;
            v.vz = tz * slideKeep - wnz * vn * restitution;
            // Extra kick-free separation when trying to reverse or steer out of a wall
            if(Math.abs(throttle) > 0.1 || Math.abs(v.steer || 0) > 0.1){
              v.vx += wnx * 0.45;
              v.vz += wnz * 0.45;
            }
          }
        } else {
          v.x = nx;
          v.z = nz;
        }

        // Solid Vehicle-to-Vehicle Hitbox (prevents driving/clipping through other cars)
        if(v.vehType !== 'chopper' || v.y < getGroundHeight(v.x, v.z, v.y) + 1.5){
          for(let ci=0; ci<vehicles.length; ci++){
            const tv = vehicles[ci];
            if(tv === v || tv.dead) continue;
            if(Math.abs((tv.y || 0) - v.y) > 2.6) continue;
            const ddx = v.x - tv.x, ddz = v.z - tv.z;
            const dist = Math.hypot(ddx, ddz);
            const rA = ((sp.width||2.1)*0.42 + (sp.length||4.5)*0.22);
            const rB = ((tv.spec.width||2.1)*0.42 + (tv.spec.length||4.5)*0.22);
            const minD = rA + rB - 0.55;
            if(dist > 0.001 && dist < minD){
              const nxC = ddx / dist, nzC = ddz / dist;
              const overlap = minD - dist;
              const mA = (sp.mass || 1450) * 1.35;
              const mB = (tv.spec.mass || 1450) * 1.35;
              const totalM = mA + mB;
              const pushA = tv.vehType === 'tank' ? overlap : overlap * (mB / totalM);
              const pushB = overlap - pushA;
              const safeA = resolveCol(v.x + nxC * pushA, v.z + nzC * pushA, colR, v.y);
              v.x = safeA.x;
              v.z = safeA.z;
              if(tv.vehType !== 'tank'){
                const safeB = resolveCol(tv.x - nxC * pushB * 1.15, tv.z - nzC * pushB * 1.15, 1.4, tv.y || 0);
                tv.x = safeB.x; tv.z = safeB.z;
                tv.mesh.position.set(tv.x, (tv.y || 0) + (tv._rollLift || 0), tv.z);
              }
              const rvx = v.vx - (tv.vx || 0), rvz = v.vz - (tv.vz || 0);
              const relAlong = rvx * nxC + rvz * nzC;
              if(relAlong < 0){
                const bounce = -relAlong * 0.78;
                v.vx += nxC * bounce * (mB / totalM) * 1.15;
                v.vz += nzC * bounce * (mB / totalM) * 1.15;
                if(tv.vehType !== 'tank'){
                  tv.vx = (tv.vx || 0) - nxC * bounce * (mA / totalM) * 1.55;
                  tv.vz = (tv.vz || 0) - nzC * bounce * (mA / totalM) * 1.55;
                  tv._lastHitByPlayerT = totT;
                  // Drift slide & angular spin impulse on impact
                  const _tvFx = -Math.sin(tv.yaw || 0), _tvFz = -Math.cos(tv.yaw || 0);
                  const _hitSide = (nxC * _tvFz - nzC * _tvFx);
                  const _impactP = Math.max(0, -relAlong);
                  if (_impactP > 3.5 && !isTwoWheeler(tv)) {
                    const _spinDir = (Math.abs(_hitSide) > 0.12) ? Math.sign(_hitSide) : (Math.random() < 0.5 ? 1 : -1);
                    tv._spinVel = (tv._spinVel || 0) + _spinDir * Math.min(4.6, 0.8 + _impactP * 0.18);
                    tv._driftSlideTimer = Math.max(tv._driftSlideTimer || 0, Math.min(2.4, 0.7 + _impactP * 0.08));
                  }
                  if(tv.isTraffic){ tv._tSpd = Math.max(0, (tv._tSpd || 0) * 0.25); tv._pushedTimer = Math.max(tv._pushedTimer || 0, 2.2); }
                }
                const impactSpd = -relAlong;
                if(impactSpd > 6.5 && now >= (tv._colDmgCd || 0)){
                  tv._colDmgCd = now + 900;
                  const dmg = Math.min(28, impactSpd * 0.85);
                  if(v.vehType !== 'tank') v.hp = Math.max(0, v.hp - dmg * 0.5);
                  if(tv.vehType !== 'tank') tv.hp = Math.max(0, tv.hp - dmg);
                  AudioSys.impact(Math.min(0.45, impactSpd * 0.02));
                  state.shakeAmp = Math.max(state.shakeAmp, Math.min(0.28, impactSpd * 0.012));
                  emitSmoke((v.x+tv.x)*0.5, v.y+1.0, (v.z+tv.z)*0.5, 0xfbbf24);
                  if(tv.hp <= 0) explodeVehicle(tv);
                  if(v.hp <= 0) explodeVehicle(v);
                }
              }
            }
          }
        }
        v.speed=Math.hypot(v.vx,v.vz); currentPlayerSpeed=v.speed;

        const gY=getGroundHeight(v.x,v.z,v.y);
        if(v.vehType==='chopper'){
          const up = window._heliUpHeld || keys['Space'] || keys['KeyQ'];
          const dn = window._heliDownHeld || keys['KeyE'] || keys['ShiftLeft'];
          v.vy = up ? 14 : (dn ? -12 : 0);
          v.y = Math.max(gY, Math.min(72, v.y + v.vy * dt));
          if(v.mesh && v.mesh.userData && v.mesh.userData.mainRotor){
            const rSpd = v.y > gY + 0.1 ? 26 : 6;
            v.mesh.userData.mainRotor.rotation.y += dt * rSpd;
            if(v.mesh.userData.tailRotor) v.mesh.userData.tailRotor.rotation.x += dt * rSpd * 1.4;
          }
          // FIX: Realistic Helicopter Pitch (nose down forward, nose up braking/reversing) & corrected Roll banking
          const airborne = v.y > gY + 0.18;
          let targetPitch = 0, targetRoll = 0;
          if(airborne){
            // In Three.js local -Z is nose forward: negative X rotation dips nose DOWN; positive X lifts nose UP
            const pitchFromSpeed = -vf * 0.0052;
            const pitchFromAccel = -accelF * 0.0115;
            targetPitch = Math.max(-0.34, Math.min(0.32, pitchFromSpeed + pitchFromAccel));
            // Right-hand rule around +Z (tail): positive Z rotation drops LEFT wing (turns left); negative Z drops RIGHT wing (turns right)
            targetRoll = Math.max(-0.42, Math.min(0.42, v.steer * Math.min(1, 0.45 + v.speed / 28) * 0.34 + vs * 0.022));
          }
          v.pitch += (targetPitch - v.pitch) * Math.min(1, dt * 6.5);
          v.roll += (targetRoll - v.roll) * Math.min(1, dt * 7.2);
          v.mesh.rotation.order = 'YXZ';
          v.chassis.rotation.order = 'YXZ';
          v.chassis.rotation.x = v.pitch;
          v.chassis.rotation.z = v.roll;
        } else {
          if(v.y>gY+0.05||v.vy>0){v.vy-=22*dt;v.y+=v.vy*dt;if(v.y<=gY){v.y=gY;if(state.airTimer>0.45){const bonus=Math.round(state.airTimer*250);state.cash+=bonus;saveProgress();showStuntPop(`Stunt Jump! +$${bonus}`);}v.vy=0;state.airTimer=0;}}
          else{v.y=gY;v.vy=0;state.airTimer=0;}
          // Two-wheeler physics: realistic lean, sideways tip-over, ejection & 500cc power wheelie!
          if (isTwoWheeler(v)) {
            const is500b = v.vehType === 'bike500';
            const is250b = v.vehType === 'bike250';
            const dThrottle = (throttle - (v._prevThrottle || 0)) / Math.max(0.01, dt);
            v._prevThrottle = throttle;

            // Strong, unmistakable power wheelie on hard throttle (500cc pops high, 250cc gentle lift!)
            const wMax = is500b ? 0.50 : (is250b ? 0.22 : 0.0);
            let targetWheelie = 0;
            if (is500b && throttle > 0.55 && vf >= -0.2 && vf < 46) {
              // Full throttle smoothly lifts front tire to ~0.34–0.46 rad; quick snap pops even higher!
              const snapBoost = dThrottle > 1.2 ? 0.14 : 0;
              const speedFactor = Math.max(0.45, 1 - Math.max(0, vf - 12) / 48);
              targetWheelie = Math.min(wMax, (0.34 * throttle + snapBoost) * speedFactor);
            } else if (is250b && throttle > 0.72 && vf >= -0.2 && vf < 24) {
              const snapBoost = dThrottle > 1.4 ? 0.07 : 0;
              targetWheelie = Math.min(wMax, (0.14 * throttle + snapBoost));
            }
            const isBrakingNow = (throttle < -0.1 || handbrake);
            const isCoastingNow = (throttle <= 0.1 && !isBrakingNow);
            let wResp = 7.5;
            if (targetWheelie <= (v._wheelieAngle || 0)) {
              if (isBrakingNow) wResp = 16.5;       // Brake drops front wheel super fast!
              else if (isCoastingNow) wResp = 9.8;  // Letting off gas drops front wheel quickly!
              else wResp = 6.2;
            }
            v._wheelieAngle = (v._wheelieAngle || 0) + (targetWheelie - (v._wheelieAngle || 0)) * Math.min(1, dt * wResp);
            if (v._wheelieAngle < 0.004 && targetWheelie === 0) v._wheelieAngle = 0;

            // =========================================================================
            // AAA INVERTED-PENDULUM SINGLE-TRACK MOTORCYCLE PHYSICS
            // Ground contact patch (y=0) is the anchor pivot; Center of Gravity (CG) is
            // at seat + rider height (L = cgY). Gravity pulls CG down (g*sin(phi)) while
            // cornering lateral force (aLat = v * yawRate) balances it (-aLat*cos(phi)).
            // Exceeding tire traction limit (mu*g) or critical lean angle triggers a
            // realistic LOWSIDE crash: bike falls onto its side & slides, rider flies off!
            // =========================================================================
            const G_ACC = 9.81;
            const cgLen = is500b ? 0.88 : (is250b ? 0.84 : 0.94); // seat + rider CG height (m)
            const tireMu = is500b ? 1.55 : (is250b ? 1.38 : 1.05); // realistic high dry-asphalt grip
            const gripMaxLean = Math.atan(tireMu); // ~1.00 rad on 500cc
            const critCrashAngle = is500b ? 1.12 : (is250b ? 1.04 : 0.90); // crash only past extreme lean!

            // Real turning lateral acceleration (aLat = vf * effectiveYawRate)
            const effYawRate = v.steer * effTurnRate * hiSpdDamp * lowSpdRamp;
            const aLat = vf * effYawRate; // m/s² (positive = leaning into turn)
            // Desired equilibrium lean angle from physics: tan(phi_eq) = aLat / g
            const eqLean = Math.atan(aLat / G_ACC);
            const phi = v.roll || 0;
            if (typeof v._bikeRollVel !== 'number') v._bikeRollVel = 0;

            // Check if lateral tire demand exceeds grip (especially while braking/handbraking in a turn!)
            const brakeGripPenalty = handbrake ? 0.58 : (throttle < -0.2 ? 0.78 : 1.0);
            const effMaxLat = tireMu * G_ACC * brakeGripPenalty;
            const latOverload = Math.max(0, Math.abs(aLat) - effMaxLat);
            const isLowsideSlip = (latOverload > 3.5 && Math.abs(vf) > 16) || (handbrake && Math.abs(phi) > 0.56 && Math.abs(vf) > 15);

            // Real inverted-pendulum angular acceleration about ground contact patch:
            //   alpha = (g*sin(phi) - aLat*cos(phi)) / cgLen  + riderBalanceTorque - gyroDamping
            const gravTorque = G_ACC * Math.sin(phi) / cgLen;
            const centTorque = -aLat * Math.cos(phi) / cgLen;
            const clampedEq = Math.max(-gripMaxLean * 1.08, Math.min(gripMaxLean * 1.08, eqLean));

            // Non-linear stability cliff:
            // Below safeLean -> rock-solid upright/controlled lean (very low accidental tip risk!).
            // Above safeLean -> stability drops off steeply & lowside torque surges dramatically!
            const safeLean = is500b ? 0.72 : (is250b ? 0.66 : 0.56);
            const absPhi = Math.abs(phi);
            const overSafe = Math.max(0, absPhi - safeLean);
            const overRatio = overSafe / Math.max(0.08, critCrashAngle - safeLean); // 0 inside safe zone, 1 at crash!
            const cliffFactor = overRatio * overRatio * (1.2 + overRatio * 1.6);

            // Strong rider balance inside safe zone; drops sharply past safeLean!
            const straightBonus = (Math.abs(v.steer) < 0.14 && absPhi < 0.28) ? 8.5 : 0;
            const baseRiderGain = (16.5 + straightBonus + Math.min(10, Math.abs(vf) * 0.25)) * Math.max(0.14, 1 - overRatio * 0.92);
            const riderGain = isLowsideSlip ? Math.min(baseRiderGain, 3.0) : baseRiderGain;
            const riderTorque = (clampedEq - phi) * riderGain;

            // Gyroscopic stabilization keeps straight riding steady & drops off once past safeLean
            const gyroDamp = (5.2 + Math.min(4.8, Math.abs(vf) * 0.11)) * Math.max(0.45, 1 - overRatio * 0.42);
            const cliffKick = overSafe > 0 ? Math.sign(phi) * cliffFactor * 6.8 : 0;
            const extraLowsideKick = isLowsideSlip ? Math.sign(phi || v.steer || 1) * (1.8 + latOverload * 0.35 + cliffFactor * 2.5) : 0;

            const alpha = (gravTorque + centTorque) * 0.55 + riderTorque - v._bikeRollVel * gyroDamp + cliffKick + extraLowsideKick;
            v._bikeRollVel += alpha * dt;
            v.roll = phi + v._bikeRollVel * dt;

            // Keep slight upright rest when nearly stopped so parked bike doesn't wobble forever
            if (Math.abs(vf) < 1.2 && Math.abs(v.steer) < 0.05) {
              v.roll *= Math.exp(-dt * 8);
              v._bikeRollVel *= Math.exp(-dt * 8);
            }

            // CRITICAL ANGLE CHECK -> LOWSIDE CRASH! Bike slides on its side & rider is ejected!
            if (Math.abs(v.roll) >= critCrashAngle && Math.abs(vf) > 7.5) {
              ejectFromBike(v, v.vehType === 'bicycle' ? '💥 Crash! Thrown from the bicycle!' : '💥 Crash! Thrown from the motorcycle!');
            }

            if (state.inVehicle === v) {
            // Apply transforms (rear tire stays grounded during wheelie)
            const wbH = (v.mesh.userData && v.mesh.userData.wbHalf) || 0.72;
            v._wheelieLift = wbH * Math.sin(v._wheelieAngle || 0);
            v.chassis.rotation.order = 'YXZ';
            v.chassis.rotation.x = v._wheelieAngle || 0;
            v.chassis.rotation.z = 0;
            v.mesh.rotation.order = 'YXZ';
            v.mesh.rotation.z = v.roll;
            v._rollLift = Math.abs(Math.sin(v.roll)) * 0.24 + v._wheelieLift;

            // Animate steering fork & live mini-dashboard bar
            if (v.steerPivot) v.steerPivot.rotation.y = v.steer * 0.42;
            if (v.dashBar) {
              const spdPct = Math.min(1, Math.max(0.08, v.speed / (sp.maxSpeed || 40)));
              v.dashBar.scale.x = spdPct;
              v.dashBar.material.color.setHex(spdPct > 0.82 ? 0xef4444 : (spdPct > 0.58 ? 0xfacc15 : 0x22d3ee));
            }
            }
          } else if(v.vehType === 'tank'){
            const tankLean = Math.max(-0.18, Math.min(0.18, -v.steer * Math.min(1, v.speed / 22) * 0.09 - vs * 0.004));
            v.roll += (tankLean - v.roll) * Math.min(1, dt * 6.5);
            v.chassis.rotation.x = 0;
            v.chassis.rotation.z = v.roll;
            v.mesh.rotation.z = 0;
            v._rollLift = Math.abs(Math.sin(v.roll)) * 0.22;
          } else {
            // Smooth gradual transfer: inner suspension absorbs first ~0.22 rad while magnetic pull eases off,
            // then the ENTIRE mesh (body + wheels together) rotates smoothly through 90° / 180° / 360°!
            const suspMax = 0.22;
            const suspRoll = Math.max(-suspMax, Math.min(suspMax, v.roll * 0.55));
            const meshRoll = v.roll - suspRoll;
            v.chassis.rotation.x = 0;
            v.chassis.rotation.z = suspRoll;
            v.mesh.rotation.order = 'YXZ';
            v.mesh.rotation.z = meshRoll;

            // Exact 4-corner bounding-box ground hitbox: lowest corner ALWAYS rests at y = ground (NEVER sinks!)
            const halfW = (sp.width || 2.1) * 0.5;
            const yTop = (sp.height || 1.3) + 0.30;
            const cosR = Math.cos(meshRoll), sinR = Math.sin(meshRoll);
            const c0 = -halfW * sinR;
            const c1 =  halfW * sinR;
            const c2 = -halfW * sinR + yTop * cosR;
            const c3 =  halfW * sinR + yTop * cosR;
            const minCornerY = Math.min(c0, c1, c2, c3);
            v._rollLift = Math.max(0, -minCornerY);
          }
        }

        v.mesh.position.set(v.x, v.y + (v.vehType==='chopper' ? 0 : (v._rollLift || 0)), v.z);
        v.mesh.rotation.y = v.yaw;
        if(isTwoWheeler(v)){ v.wheels.forEach(w=>{ w.children[0].rotation.x -= vf * dt * 2.85; }); } else { v.wheels.forEach((w,i)=>{w.children[0].rotation.x-=vf*dt*2.4;if(i<2)w.rotation.y=v.steer*0.42;}); }
        v.blMat.color.setHex(throttle<0||handbrake?0xff1e1e:0x7f1d1d);
        if(v.drifting){
          state.driftScore += v.speed * dt * 2.4;
          state.driftTimer = 0.8;
          if(isTwoWheeler(v)){
            const wbOff = (v.mesh.userData && v.mesh.userData.wbHalf) || 0.72;
            const wScale = v.vehType === 'bicycle' ? 0.22 : (v.vehType === 'bike500' ? 0.42 : 0.34);
            leaveSkid(v.x - nfx * wbOff, v.z - nfz * wbOff, v.yaw, wScale);
          } else {
            leaveSkid(v.x - nfx * 1.4 - nrx * 0.9, v.z - nfz * 1.4 - nrz * 0.9, v.yaw, 1.0);
            leaveSkid(v.x - nfx * 1.4 + nrx * 0.9, v.z - nfz * 1.4 + nrz * 0.9, v.yaw, 1.0);
          }
          missionEvent('drift', state.driftScore);
        }
        if(state.driftTimer>0){state.driftTimer-=dt;$('driftBadge').classList.add('on');$('driftBadge').textContent=`Drift ${Math.round(state.driftScore)}`;}else{$('driftBadge').classList.remove('on');state.driftScore=0;}

        // Run-over collision physics: hitting pedestrians/soldiers/officers launches them with speed-based damage
        if(v.speed > 4.5 && (v.vehType !== 'chopper' || v.y < gY + 2.4)){
          const hitR = (v.vehType === 'tank') ? 3.4 : 2.35;
          const hitR2 = hitR * hitR;
          const vDirX = v.vx / Math.max(0.1, v.speed), vDirZ = v.vz / Math.max(0.1, v.speed);
          const runDmg = Math.round(v.speed * (v.vehType === 'tank' ? 9 : 5.8));
          const tryRunOver = (ent, ex, ez, isPol, reward, label, meshRef) => {
            if(ent.dead || (ent._runCd && now < ent._runCd)) return;
            const _rdx = ex - v.x, _rdz = ez - v.z;
            if(_rdx * _rdx + _rdz * _rdz < hitR2){
              ent._runCd = now + 650;
              ent.hp = Math.max(0, ent.hp - runDmg);
              const kSafe = resolveCol(ex + vDirX * (2.6 + v.speed * 0.14), ez + vDirZ * (2.6 + v.speed * 0.14), 0.5, 0);
              if(typeof ent.x === 'number'){ ent.x = kSafe.x; ent.z = kSafe.z; }
              else if(typeof ent.ox === 'number'){ ent.ox = kSafe.x; ent.oz = kSafe.z; }
              if(meshRef){ meshRef.position.set(kSafe.x, 0, kSafe.z); }
              AudioSys.impact(Math.min(0.45, v.speed * 0.018));
              state.shakeAmp = Math.max(state.shakeAmp, Math.min(0.22, v.speed * 0.008));
              emitSmoke(ex, v.y + 0.9, ez, 0xef4444);
              flashHit();
              addWanted(isPol ? 2 : 1, isPol);
              if(ent.hp <= 0){
                ent.dead = true; ent.respawnTimer = 15;
                if(meshRef){ meshRef.rotation.x = Math.PI / 2; meshRef.position.y = 0.22; }
                if(reward > 0){ state.cash += reward; saveProgress(); AudioSys.chime(); showToast(`${label} +$${reward}`); }
                else { showToast(label); }
              } else if(ent.state !== undefined){
                ent.state = 'FLEE'; ent.fleeTimer = 10;
              }
              vhHit(runDmg, false, ent.hp <= 0);
            }
          };
          for(let ri=0;ri<npcs.length;ri++){ const n=npcs[ri]; tryRunOver(n, n.x, n.z, false, 0, 'Civilian hit', n.mesh); }
          for(let ri=0;ri<baseSoldiers.length;ri++){ const s=baseSoldiers[ri]; tryRunOver(s, s.x, s.z, true, 200, 'Soldier neutralized!', s.mesh); }
          for(let ri=0;ri<barricadeOfficers.length;ri++){ const u=barricadeOfficers[ri]; tryRunOver(u, u.x, u.z, true, 240, 'Roadblock officer neutralized!', u.officer); }
          for(let ri=0;ri<policeUnits.length;ri++){ const u=policeUnits[ri]; if(u.dismounted) tryRunOver(u, u.ox, u.oz, true, 220, 'Officer neutralized!', u.officer); }
        }

        state.x=v.x;state.z=v.z;state.y=v.y;
        v._dispSpeed = (v._dispSpeed===undefined ? v.speed : v._dispSpeed + (v.speed - v._dispSpeed)*Math.min(1, dt*8.5));
        $('speedVal').textContent=Math.round(v._dispSpeed*3.2);
        $('speedLines').style.opacity=v.speed>36||state.nitroActive?Math.min(0.65,(v.speed-34)/26):0;
        {
          const _nearPolD = (v.isPolice && state.wanted > 0) ? 0 : getNearestPoliceCarDist();
          AudioSys.drive(v.speed, v.drifting, throttle < 0, state.wanted > 0 && _nearPolD < AudioSys.SIREN_MAX_DIST, totT, _nearPolD);
        }
        tickRadio(dt);
        vmGroup.visible = false;
        if (isTwoWheeler(v)) {
          playerGroup.visible = (state.cameraMode === '3P');
          if (playerGroup.visible) {
            posePlayerOnBike(v, totT);
          } else if (playerGroup.parent !== scene) {
            scene.add(playerGroup);
          }
        } else {
          playerGroup.visible = false;
        }

        // Camera auto-follows vehicle forward heading; manual drag offsets it and returns smoothly after 1s of no input
        const defaultVehPitch = v.vehType==='tank' ? 0.13 : (v.vehType==='chopper' ? 0.04 : 0.06);
        if(typeof state.camYawOff !== 'number') state.camYawOff = 0;
        const isActivelyLooking = (touch.lookId !== null);
        if(v.vehType!=='tank' && !isActivelyLooking && (now - (state.lastLookInputTime || 0)) > 1000){
          state.camYawOff *= Math.exp(-dt * 4.2);
          if(Math.abs(state.camYawOff) < 0.002) state.camYawOff = 0;
          state.pitch += (defaultVehPitch - state.pitch) * (1 - Math.exp(-dt * 3.8));
        }
        state.yaw = v.yaw + state.camYawOff;
        const camYaw = state.yaw;
        const camPitch = v.vehType==='tank'
          ? Math.max(-12*Math.PI/180, Math.min(28*Math.PI/180, state.pitch))
          : Math.max(-0.65, Math.min(0.65, state.pitch));

        const _vehBaseFov = (typeof window.getActiveVhFov === 'function') ? window.getActiveVhFov() : Math.max(45, Math.min(95, window.vhFov || 58));
        if(Math.abs(camera.fov - _vehBaseFov) > 0.2){ camera.fov += (_vehBaseFov - camera.fov) * Math.min(1, dt * 10); camera.updateProjectionMatrix(); }
        if(state.cameraMode==='1P'){
          cockpitGroup.visible = (v.vehType !== 'tank' && v.vehType !== 'chopper' && !isTwoWheeler(v));
          if(cockpitGroup.visible){
            wheelRing.rotation.z=-v.steer*1.05;
            const kmhNow = Math.round(v.speed * 3.2);
            const gearStr = vf < -0.5 ? 'R' : (kmhNow < 2 ? 'P' : 'D');
            const rpmPct = Math.min(1, 0.14 + (Math.abs(vf) % 16) / 16 * 0.72 + (throttle > 0 ? 0.14 : 0));
            updateDashGauges(kmhNow, rpmPct, gearStr);
          }
          if (isTwoWheeler(v)) {
            // Matched to bottom-right POV in reference photo 21695.jpg:
            // positioned slightly behind bars looking over fuel tank, cap, handlebars, mirrors & glowing dash!
            const bikeEyeH = v.vehType === 'bicycle' ? 1.42 : 1.32;
            const backOff = v.vehType === 'bicycle' ? -0.16 : -0.22;
            camera.position.set(v.x + nfx * backOff, v.y + bikeEyeH + (v._wheelieLift || 0) * 0.85, v.z + nfz * backOff);
            camera.rotation.order = 'YXZ';
            camera.rotation.y = camYaw;
            camera.rotation.x = camPitch - 0.14 + (v._wheelieAngle || 0) * 0.95;
            camera.rotation.z = v.roll * 0.48;
          } else {
            const eyeH1P = v.vehType==='tank' ? 2.85 : (v.vehType==='apc' ? 2.95 : (v.vehType==='chopper' ? 2.1 : 1.38));
            camera.position.set(v.x + nfx * 0.25, v.y + eyeH1P, v.z + nfz * 0.25);
            camera.rotation.order = 'YXZ';
            camera.rotation.y = camYaw;
            camera.rotation.x = camPitch;
            camera.rotation.z = 0;
          }
        } else {
          cockpitGroup.visible=false;
          const baseDist = v.vehType==='chopper' ? 14.8 : (v.vehType==='tank' ? 12.6 : (v.vehType==='apc' ? 11.4 : (isTwoWheeler(v) ? 4.6 : 6.5)));
          const camH = v.vehType==='chopper' ? 5.6 : (v.vehType==='tank' ? 5.1 : (v.vehType==='apc' ? 4.6 : (isTwoWheeler(v) ? 2.15 : 2.9)));
          const lookH = v.vehType==='chopper' ? 1.9 : (v.vehType==='tank' ? 1.85 : (v.vehType==='apc' ? 1.65 : (isTwoWheeler(v) ? 1.15 : 1.35)));
          const dist = baseDist + v.speed * 0.08;
          const orbitBackX = Math.sin(camYaw), orbitBackZ = Math.cos(camYaw);
          const safeD = raycastWallDist(v.x, v.z, orbitBackX, orbitBackZ, dist, v.y + camH * 0.78);
          camera.position.set(v.x + orbitBackX * safeD, v.y + camH - Math.sin(camPitch) * 2.4, v.z + orbitBackZ * safeD);
          camera.lookAt(v.x - orbitBackX * 4.5, v.y + lookH + Math.sin(camPitch) * 2.2, v.z - orbitBackZ * 4.5);
        }
        camera.updateMatrixWorld(true);
        v.mesh.updateMatrixWorld(true);

        { const _bf=$('btnVehFire'); if(_bf) _bf.classList.toggle('reloading', v.vehType==='tank' && (v.fireCd || 0) > 0.05); }

        // Drive-by shooting from regular (non-military) vehicles using the player's equipped weapon
        if(!v.isMilitary){
          v.fireCd = Math.max(0, (v.fireCd || 0) - dt);
          const wantDb = window._vehFireHeld || keys['KeyF'];
          if(wantDb && v.fireCd <= 0 && !state.reloading){
            let wpDb = WEAPONS[state.weaponIdx];
            if(!wpDb || wpDb.id === 'fists'){
              const altIdx = WEAPONS.findIndex(w => w.owned && w.id !== 'fists' && w.id !== 'rpg');
              if(altIdx >= 0) wpDb = WEAPONS[altIdx];
            }
            if(wpDb && wpDb.id !== 'fists'){
              if(wpDb.ammo <= 0){
                if(wpDb.reserve > 0) startReload();
              } else {
                wpDb.ammo--;
                v.fireCd = Math.max(0.11, wpDb.fireRate || 0.22);
                const aimDb = getCameraAimPoint(v, 130);
                const winPos = new THREE.Vector3(v.x + nrx * -0.95, v.y + 1.38, v.z + nrz * -0.95);
                const dbDir = aimDb.pt.clone().sub(winPos).normalize();
                const maxR = 125;
                let bestD = maxR, hCar=null, hSol=null, hPol=null, hBar=null, hNpc=null, hChop=false;
                const hl = Math.hypot(dbDir.x, dbDir.z);
                if(hl > 0.001){
                  const wd = raycastWallDist(winPos.x, winPos.z, dbDir.x/hl, dbDir.z/hl, maxR*hl, Math.max(0.4, winPos.y)) / hl;
                  if(wd < bestD) bestD = wd;
                }
                vehicles.forEach(tv=>{ if(tv===v||tv.dead)return; const td=raySphereDist(winPos,dbDir,tv.x,tv.y+1.3,tv.z,2.3,bestD); if(td!==null&&td<bestD){bestD=td;hCar=tv;hSol=hPol=hBar=hNpc=null;hChop=false;} });
                baseSoldiers.forEach(s=>{ if(s.dead)return; const td=raySphereDist(winPos,dbDir,s.x,s.y+1.15,s.z,0.72,bestD); if(td!==null&&td<bestD){bestD=td;hSol=s;hCar=hPol=hBar=hNpc=null;hChop=false;} });
                policeUnits.forEach(u=>{ if(!u.dismounted||u.dead)return; const td=raySphereDist(winPos,dbDir,u.ox,u.y+1.15,u.oz,0.72,bestD); if(td!==null&&td<bestD){bestD=td;hPol=u;hCar=hSol=hBar=hNpc=null;hChop=false;} });
                barricadeOfficers.forEach(u=>{ if(u.dead)return; const td=raySphereDist(winPos,dbDir,u.x,u.y+1.15,u.z,0.72,bestD); if(td!==null&&td<bestD){bestD=td;hBar=u;hCar=hSol=hPol=hNpc=null;hChop=false;} });
                npcs.forEach(n=>{ if(n.dead)return; const td=raySphereDist(winPos,dbDir,n.x,n.y+1.15,n.z,0.68,bestD); if(td!==null&&td<bestD){bestD=td;hNpc=n;hCar=hSol=hPol=hBar=null;hChop=false;} });
                if(chopper&&chopper.active&&chopper.hp>0){ const td=raySphereDist(winPos,dbDir,chopper.x,chopper.y+0.3,chopper.z,4.5,bestD); if(td!==null&&td<bestD){bestD=td;hChop=true;hCar=hSol=hPol=hBar=hNpc=null;} }
                const hpDb = winPos.clone().addScaledVector(dbDir, bestD);
                const dbDmg = wpDb.damage || 22;
                spawnTracer(winPos, hpDb, 0xfef08a);
                AudioSys.shot(wpDb.id === 'shotgun' ? 'shotgun' : (wpDb.id === 'rifle' ? 'rifle' : 'pistol'), 0.2);
                npcs.forEach(n=>{ if(!n.dead&&Math.hypot(n.x-hpDb.x,n.z-hpDb.z)<20){n.state='FLEE';n.fleeTimer=8;} });
                vehicles.forEach(tv=>{ if(tv.isTraffic&&!tv.dead&&(Math.hypot(tv.x-hpDb.x,tv.z-hpDb.z)<30||Math.hypot(tv.x-winPos.x,tv.z-winPos.z)<26)){alertTrafficOnShot(tv,'near',winPos.x,winPos.z,8.0);} });
                if(hChop){ damageChopper(dbDmg); flashHit(); AudioSys.hit(); showTargetInfo(`Police Chopper • ${Math.max(0,Math.round(chopper.hp))} HP`); }
                else if(hCar){ if(hCar.vehType!=='tank'){ hCar.hp-=dbDmg; if(hCar.isTraffic) alertTrafficOnShot(hCar,'hit',state.x,state.z,14.0); flashHit(); AudioSys.hit(); if(hCar.isPolice)addWanted(1); if(hCar.hp<=0)explodeVehicle(hCar); } else { showTargetInfo('Armored Tank • Immune to small arms'); } }
                else if(hSol){ hSol.hp-=dbDmg; flashHit(); AudioSys.hit(); addWanted(1); if(hSol.hp<=0){hSol.dead=true;hSol.respawnTimer=18;hSol.mesh.rotation.x=Math.PI/2;hSol.mesh.position.y=0.22;state.cash+=200;saveProgress();showToast('Soldier neutralized! +$200');} }
                else if(hPol){ hPol.hp-=dbDmg; flashHit(); AudioSys.hit(); addWanted(1); if(hPol.hp<=0){hPol.dead=true;hPol.respawnTimer=14;hPol.officer.rotation.x=Math.PI/2;hPol.officer.position.y=0.22;if(window.UtilityAI&&UtilityAI.CrimeSystem)UtilityAI.CrimeSystem.notifyPoliceDeath(hPol.ox,hPol.oz);state.cash+=220;saveProgress();showToast('Officer neutralized! +$220');} }
                else if(hBar){ hBar.hp-=dbDmg; flashHit(); AudioSys.hit(); addWanted(2,true); if(hBar.hp<=0){hBar.dead=true;hBar.respawnTimer=16;hBar.officer.rotation.x=Math.PI/2;hBar.officer.position.y=0.22;if(window.UtilityAI&&UtilityAI.CrimeSystem)UtilityAI.CrimeSystem.notifyPoliceDeath(hBar.x,hBar.z);state.cash+=240;saveProgress();showToast('Roadblock officer neutralized! +$240');} }
                else if(hNpc){ hNpc.hp-=dbDmg; hNpc.state='FLEE'; hNpc.fleeTimer=8; flashHit(); AudioSys.hit(); addWanted(1); if(hNpc.hp<=0){hNpc.dead=true;hNpc.respawnTimer=16;hNpc.mesh.rotation.x=Math.PI/2;hNpc.mesh.position.y=0.22;showToast('Neutralized • +$150');} }
                else emitSmoke(hpDb.x, hpDb.y, hpDb.z, 0xcbd5e1);
                updateHud();
              }
            }
          }
        }

        // Armed vehicles: turret tracking, under-chin helicopter gun & far ray-projected UI crosshair
        if(v.isMilitary && (v.vehType==='tank'||v.vehType==='apc'||v.vehType==='chopper')){
          const aimRes = getCameraAimPoint(v, 185);
          const aimPt = aimRes.pt;

          // Tank turret tracks camYawOff relative to hull; gun elevation directly tracks state.pitch (-12° to +28°)
          if(v.vehType==='tank' && v.mesh.userData && v.mesh.userData.turretGroup){
            const ud = v.mesh.userData;
            let diff = (state.camYawOff || 0) - ud.turretGroup.rotation.y;
            while(diff > Math.PI) diff -= Math.PI*2;
            while(diff < -Math.PI) diff += Math.PI*2;
            const maxStep = (42 * Math.PI / 180) * dt;
            ud.turretGroup.rotation.y += Math.max(-maxStep, Math.min(maxStep, diff));
            ud.turretGroup.updateMatrixWorld(true);
            if(ud.gunPivot){
              const minDep = -12 * Math.PI / 180;
              const maxElev = 28 * Math.PI / 180;
              const desiredPitch = Math.max(minDep, Math.min(maxElev, state.pitch));
              ud.gunPivot.rotation.x += (desiredPitch - ud.gunPivot.rotation.x) * Math.min(1, dt * 8.0);
              ud.gunPivot.updateMatrixWorld(true);
            }
          }

          // APC RWS Turret Tracking
          if(v.vehType==='apc' && v.mesh.userData && v.mesh.userData.rwsTurret){
            const ud = v.mesh.userData;
            const locPt = v.mesh.worldToLocal(aimPt.clone());
            const targetRelYaw = Math.atan2(-(locPt.x - ud.rwsTurret.position.x), -(locPt.z - ud.rwsTurret.position.z));
            let diff = targetRelYaw - ud.rwsTurret.rotation.y;
            while(diff > Math.PI) diff -= Math.PI*2;
            while(diff < -Math.PI) diff += Math.PI*2;
            ud.rwsTurret.rotation.y += diff * Math.min(1, dt * 10);
            ud.rwsTurret.updateMatrixWorld(true);
            if(ud.rwsGunPivot){
              const gLoc = ud.rwsTurret.worldToLocal(aimPt.clone());
              const horiz = Math.hypot(gLoc.x - ud.rwsGunPivot.position.x, gLoc.z - ud.rwsGunPivot.position.z);
              const desiredPitch = Math.max(-0.22, Math.min(0.62, Math.atan2(gLoc.y - ud.rwsGunPivot.position.y, Math.max(0.5, horiz))));
              ud.rwsGunPivot.rotation.x += (desiredPitch - ud.rwsGunPivot.rotation.x) * Math.min(1, dt * 10);
              ud.rwsGunPivot.updateMatrixWorld(true);
            }
          }

          // Chopper under-chin gun pitch/yaw tracking
          if(v.vehType==='chopper' && v.mesh.userData && v.mesh.userData.chinGunPivot){
            const cg = v.mesh.userData.chinGunPivot;
            const locPt = v.mesh.worldToLocal(aimPt.clone());
            const dx = locPt.x - cg.position.x, dy = locPt.y - cg.position.y, dz = locPt.z - cg.position.z;
            const horiz = Math.hypot(dx, dz);
            const relYaw = Math.max(-0.55, Math.min(0.55, Math.atan2(-dx, -dz)));
            const relPitch = Math.max(-0.48, Math.min(0.26, Math.atan2(dy, Math.max(0.8, horiz))));
            cg.rotation.order = 'YXZ';
            cg.rotation.y += (relYaw - cg.rotation.y) * Math.min(1, dt * 12);
            cg.rotation.x += (relPitch - cg.rotation.x) * Math.min(1, dt * 12);
            cg.updateMatrixWorld(true);
          }

          // Compute exact world muzzle position & real projectile flight ray
          let muzzleWorld = new THREE.Vector3(v.x + nfx * 4.0, v.y + 2.2, v.z + nfz * 4.0);
          if(v.mesh.userData && v.mesh.userData.muzzleNode){
            muzzleWorld = v.mesh.userData.muzzleNode.getWorldPosition(new THREE.Vector3());
          }
          let projRayDir = aimPt.clone().sub(muzzleWorld).normalize();
          if(v.vehType==='tank' && v.mesh.userData && v.mesh.userData.gunPivot){
            projRayDir = new THREE.Vector3(0, 0, -1).applyQuaternion(v.mesh.userData.gunPivot.getWorldQuaternion(new THREE.Quaternion())).normalize();
          } else if(v.vehType==='apc' && v.mesh.userData && v.mesh.userData.rwsGunPivot){
            projRayDir = new THREE.Vector3(0, 0, -1).applyQuaternion(v.mesh.userData.rwsGunPivot.getWorldQuaternion(new THREE.Quaternion())).normalize();
          }

          // Position UI crosshair far downrange along the actual bullet/barrel flight ray
          const chEl = $('crosshair');
          if(chEl && chEl.style.display !== 'none'){
            const farPoint = muzzleWorld.clone().addScaledVector(projRayDir, 130);
            const ndc = farPoint.project(camera);
            if(ndc.z >= -1 && ndc.z <= 1){
              const sx = (ndc.x * 0.5 + 0.5) * window.innerWidth;
              const sy = (-ndc.y * 0.5 + 0.5) * window.innerHeight;
              chEl.style.left = Math.max(22, Math.min(window.innerWidth - 22, sx)) + 'px';
              chEl.style.top = Math.max(22, Math.min(window.innerHeight - 22, sy)) + 'px';
            }
          }

          // Weapon Firing — fires strictly along the barrel/muzzle flight ray
          v.fireCd = Math.max(0, (v.fireCd || 0) - dt);
          const wantFire = window._vehFireHeld || keys['KeyF'] || (v.vehType!=='chopper' && keys['Space']);
          if(wantFire && v.fireCd <= 0){
            const aimDir = projRayDir;

            if(v.vehType==='tank'){
              v.fireCd = 2.0;
              spawnRocket(muzzleWorld, projRayDir, v);
              AudioSys.shot('rpg', 0.28);
            } else {
              const isHalf = v.vehType==='apc';
              v.fireCd = isHalf ? 0.24 : 0.075;
              const dmg = isHalf ? 65 : 18;
              const maxRange = 165;
              let bestD = maxRange, hCar = null, hSol = null, hPol = null, hBar = null, hNpc = null, hChop = false;

              // Wall stop
              const hLen = Math.hypot(aimDir.x, aimDir.z);
              if(hLen > 0.001){
                const wd = raycastWallDist(muzzleWorld.x, muzzleWorld.z, aimDir.x/hLen, aimDir.z/hLen, maxRange*hLen, Math.max(0.4, muzzleWorld.y)) / hLen;
                if(wd < bestD) bestD = wd;
              }
              // Vehicles
              vehicles.forEach(tv=>{
                if(tv===v||tv.dead)return;
                const td = raySphereDist(muzzleWorld, aimDir, tv.x, tv.y+1.3, tv.z, 2.5, bestD);
                if(td!==null && td<bestD){bestD=td; hCar=tv; hSol=hPol=hBar=hNpc=null; hChop=false;}
              });
              // Soldiers
              baseSoldiers.forEach(s=>{
                if(s.dead)return;
                const td = raySphereDist(muzzleWorld, aimDir, s.x, s.y+1.15, s.z, 0.72, bestD);
                if(td!==null && td<bestD){bestD=td; hSol=s; hCar=hPol=hBar=hNpc=null; hChop=false;}
              });
              // Dismounted police
              policeUnits.forEach(u=>{
                if(!u.dismounted||u.dead)return;
                const td = raySphereDist(muzzleWorld, aimDir, u.ox, u.y+1.15, u.oz, 0.72, bestD);
                if(td!==null && td<bestD){bestD=td; hPol=u; hCar=hSol=hBar=hNpc=null; hChop=false;}
              });
              // Barricade officers
              barricadeOfficers.forEach(u=>{
                if(u.dead)return;
                const td = raySphereDist(muzzleWorld, aimDir, u.x, u.y+1.15, u.z, 0.72, bestD);
                if(td!==null && td<bestD){bestD=td; hBar=u; hCar=hSol=hPol=hNpc=null; hChop=false;}
              });
              // NPCs
              npcs.forEach(n=>{
                if(n.dead)return;
                const td = raySphereDist(muzzleWorld, aimDir, n.x, n.y+1.15, n.z, 0.68, bestD);
                if(td!==null && td<bestD){bestD=td; hNpc=n; hCar=hSol=hPol=hBar=null; hChop=false;}
              });
              // Police chopper
              if(chopper && chopper.active && chopper.hp>0){
                const td = raySphereDist(muzzleWorld, aimDir, chopper.x, chopper.y+0.3, chopper.z, 4.6, bestD);
                if(td!==null && td<bestD){bestD=td; hChop=true; hCar=hSol=hPol=hBar=hNpc=null;}
              }

              const hitPos = muzzleWorld.clone().addScaledVector(aimDir, bestD);
              npcs.forEach(n=>{if(!n.dead&&Math.hypot(n.x-hitPos.x,n.z-hitPos.z)<24){n.state='FLEE';n.fleeTimer=8;}});
              vehicles.forEach(tv=>{if(tv.isTraffic&&!tv.dead&&(Math.hypot(tv.x-hitPos.x,tv.z-hitPos.z)<32||Math.hypot(tv.x-muzzleWorld.x,tv.z-muzzleWorld.z)<28)){alertTrafficOnShot(tv,'near',muzzleWorld.x,muzzleWorld.z,8.0);}});
              spawnTracer(muzzleWorld, hitPos, isHalf ? 0xf59e0b : 0xfef08a);
              AudioSys.shot(isHalf ? 'shotgun' : 'rifle', isHalf ? 0.26 : 0.15);

              if(hChop){
                damageChopper(dmg); flashHit(); AudioSys.hit();
                emitSmoke(hitPos.x, hitPos.y, hitPos.z, 0xf97316);
                showTargetInfo(`Police Chopper • ${Math.max(0,Math.round(chopper.hp))} HP`);
                vhHit(dmg, false, chopper.hp<=0);
              } else if(hCar){
                emitSmoke(hitPos.x, hitPos.y, hitPos.z, 0xf59e0b);
                if(hCar.vehType==='tank' && v.vehType!=='apc' && v.vehType!=='chopper'){
                  showTargetInfo('Armored Tank • Immune to small arms');
                } else {
                  const applied = (isHalf && hCar.vehType!=='tank') ? Math.max(dmg, hCar.spec.maxHp/4) : (hCar.vehType==='tank' && v.vehType==='chopper' ? dmg*0.75 : dmg);
                  hCar.hp -= applied; flashHit(); AudioSys.hit();
                  if(hCar.isTraffic) alertTrafficOnShot(hCar,'hit',state.x,state.z,14.0);
                  if(hCar.isPolice) addWanted(1);
                  if(hCar.hp<=0) explodeVehicle(hCar);
                  vhHit(applied, false, hCar.hp<=0);
                }
              } else if(hSol){
                hSol.hp -= dmg; flashHit(); AudioSys.hit();
                emitSmoke(hitPos.x, hitPos.y, hitPos.z, 0xef4444);
                addWanted(1); showTargetInfo(`${hSol.name} • ${Math.max(0,Math.round(hSol.hp))} HP`);
                if(hSol.hp<=0){hSol.dead=true;hSol.respawnTimer=18;hSol.mesh.rotation.x=Math.PI/2;hSol.mesh.position.y=0.22;state.cash+=200;saveProgress();AudioSys.chime();showToast('Soldier neutralized! +$200');}
                vhHit(dmg, false, hSol.hp<=0);
              } else if(hPol){
                const isHsP = (hitPos.y - (hPol.officer.position.y || 0)) >= 1.44;
                const arP = applyArmorDamage(hPol.officer, dmg, isHsP);
                const effP = arP.dmg;
                hPol.hp -= effP; flashHit(); AudioSys.hit();
                emitSmoke(hitPos.x, hitPos.y, hitPos.z, arP.mode === 'full' ? 0xe2e8f0 : 0x38bdf8);
                addWanted(1); showTargetInfo(`Officer${isHsP ? ' [HEADSHOT]' : (arP.mode==='full' ? ' [ARMOR BLOCK 100%]' : (arP.mode==='half' ? ' [ARMOR 50%]' : ''))} • ${Math.max(0,Math.round(hPol.hp))} HP`);
                if(hPol.hp<=0){hPol.dead=true;hPol.respawnTimer=14;hPol.officer.rotation.x=Math.PI/2;hPol.officer.position.y=0.22;if(window.UtilityAI&&UtilityAI.CrimeSystem)UtilityAI.CrimeSystem.notifyPoliceDeath(hPol.ox,hPol.oz);state.cash+=220;saveProgress();AudioSys.chime();showToast('Officer neutralized! +$220');}
                vhHit(effP, isHsP, hPol.hp<=0);
              } else if(hBar){
                const isHsB = (hitPos.y - (hBar.officer.position.y || 0)) >= 1.44;
                const arB = applyArmorDamage(hBar.officer, dmg, isHsB);
                const effB = arB.dmg;
                hBar.hp -= effB; flashHit(); AudioSys.hit();
                emitSmoke(hitPos.x, hitPos.y, hitPos.z, arB.mode === 'full' ? 0xe2e8f0 : 0x60a5fa);
                addWanted(2,true); showTargetInfo(`Roadblock Officer${isHsB ? ' [HEADSHOT]' : (arB.mode==='full' ? ' [ARMOR BLOCK 100%]' : (arB.mode==='half' ? ' [ARMOR 50%]' : ''))} • ${Math.max(0,Math.round(hBar.hp))} HP`);
                if(hBar.hp<=0){hBar.dead=true;hBar.respawnTimer=16;hBar.officer.rotation.x=Math.PI/2;hBar.officer.position.y=0.22;if(window.UtilityAI&&UtilityAI.CrimeSystem)UtilityAI.CrimeSystem.notifyPoliceDeath(hBar.x,hBar.z);state.cash+=240;saveProgress();AudioSys.chime();showToast('Roadblock officer neutralized! +$240');}
                vhHit(effB, isHsB, hBar.hp<=0);
              } else if(hNpc){
                hNpc.hp -= dmg; hNpc.state='FLEE'; hNpc.fleeTimer=8; flashHit(); AudioSys.hit();
                emitSmoke(hitPos.x, hitPos.y, hitPos.z, 0xef4444);
                addWanted(1); showTargetInfo(`${hNpc.tpl.name} • ${Math.max(0,Math.round(hNpc.hp))} HP`);
                if(hNpc.hp<=0){hNpc.dead=true;hNpc.respawnTimer=16;hNpc.mesh.rotation.x=Math.PI/2;hNpc.mesh.position.y=0.22;AudioSys.chime();showToast('Neutralized • +$150');}
                vhHit(dmg, false, hNpc.hp<=0);
              } else {
                emitSmoke(hitPos.x, hitPos.y, hitPos.z, 0xcbd5e1);
              }
            }
          }
        }
      } else {
        cockpitGroup.visible=false;
        let mf=(keys['KeyW']||keys['ArrowUp']?1:0)-(keys['KeyS']||keys['ArrowDown']?1:0);
        let ms=(keys['KeyD']||keys['ArrowRight']?1:0)-(keys['KeyA']||keys['ArrowLeft']?1:0);
        if(Math.abs(touch.moveY)>0.1)mf=-touch.moveY; if(Math.abs(touch.moveX)>0.1)ms=touch.moveX;
        if (window._joySprinting && !window._autoSprintLocked && window._joySprintFullSince > 0 && (performance.now() - window._joySprintFullSince) >= 1500) {
          window._autoSprintLocked = true;
          if (joyZone) joyZone.classList.add('sprint-locked');
        }
        if (window._autoSprintLocked) mf = 1;
        const sprinting=keys['ShiftLeft']||keys['ShiftRight']||!!window._joySprinting||!!window._autoSprintLocked;
        const stanceMult = state.stance==='prone'?0.38:(state.stance==='crouch'?0.65:1.0);
        const spd=(state.aiming?5.2:(sprinting?11.5:7.6))*stanceMult;
        const fwdX=-Math.sin(state.yaw),fwdZ=-Math.cos(state.yaw),rgtX=Math.cos(state.yaw),rgtZ=-Math.sin(state.yaw);
        let vx=(fwdX*mf+rgtX*ms)*spd,vz=(fwdZ*mf+rgtZ*ms)*spd;
        const len=Math.hypot(vx,vz); if(len>spd){vx=vx/len*spd;vz=vz/len*spd;}
        currentPlayerSpeed = len;
        if (state.obsCooldown > 0) state.obsCooldown = Math.max(0, state.obsCooldown - dt);
        if (!state.obsAction && state.obsCooldown <= 0 && window._obsList && len > 0.35) {
          for (const ob of window._obsList) {
            if (Math.abs(state.z - ob.z) > ob.halfW) continue;
            if (ob.type === 'stumps') {
              const nearStart = Math.abs(state.x - (ob.startX - 0.85)) < 1.15 && vx > 0.15;
              const nearEnd = Math.abs(state.x - (ob.endX + 0.85)) < 1.15 && vx < -0.15;
              if (nearStart || nearEnd) {
                const dir = nearStart ? 1 : -1;
                state.obsAction = { ob, type: ob.type, dir, t: 0, dur: ob.dur, sx: state.x, sz: state.z, ex: dir > 0 ? ob.endX + 1.0 : ob.startX - 1.0, ez: ob.z };
                state.stance = 'stand'; syncStanceButtons(); state.aiming = false;
                showStuntPop(ob.label);
                break;
              }
            } else if (ob.type === 'monkey') {
              const endDist = ob.len / 2;
              const nearL = Math.abs(state.x - (ob.x - endDist)) < 1.15 && vx > 0.15;
              const nearR = Math.abs(state.x - (ob.x + endDist)) < 1.15 && vx < -0.15;
              if (nearL || nearR) {
                const dir = nearL ? 1 : -1;
                state.obsAction = { ob, type: ob.type, dir, t: 0, dur: ob.dur, sx: ob.x - dir * (endDist + 0.35), sz: ob.z, ex: ob.x + dir * (endDist + 0.65), ez: ob.z };
                state.stance = 'stand'; syncStanceButtons(); state.aiming = false;
                showStuntPop(ob.label);
                break;
              }
            } else {
              const dx = state.x - ob.x;
              if (Math.abs(dx) < ob.trigX && ((dx < 0 && vx > 0.15) || (dx > 0 && vx < -0.15))) {
                const dir = dx < 0 ? 1 : -1;
                const span = ob.type === 'pyramid' ? 3.55 : (ob.type === 'hurdle' ? 1.55 : 1.35);
                state.obsAction = { ob, type: ob.type, dir, t: 0, dur: ob.dur, sx: ob.x - dir * span, sz: state.z, ex: ob.x + dir * span, ez: ob.z };
                state.stance = 'stand'; syncStanceButtons(); state.aiming = false;
                showStuntPop(ob.label);
                break;
              }
            }
          }
        }

        if (state.obsAction) {
          const act = state.obsAction;
          act.t += dt;
          const p = Math.min(1, act.t / act.dur);
          state.yaw = act.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
          state.vy = 0;

          if (act.type === 'hurdle') {
            state.x = act.sx + (act.ex - act.sx) * p;
            state.z = act.sz;
            state.y = Math.sin(p * Math.PI) * 1.48;
          } else if (act.type === 'wall') {
            if (p < 0.42) {
              const u = p / 0.42;
              state.x = act.sx + (act.ob.x - act.dir * 0.65 - act.sx) * u;
              state.y = Math.pow(u, 0.85) * 1.15;
            } else if (p < 0.72) {
              const u = (p - 0.42) / 0.30;
              state.x = (act.ob.x - act.dir * 0.65) + act.dir * 1.30 * u;
              state.y = 1.15 + Math.sin(u * Math.PI * 0.5) * 0.80;
            } else {
              const u = (p - 0.72) / 0.28;
              state.x = (act.ob.x + act.dir * 0.65) + (act.ex - (act.ob.x + act.dir * 0.65)) * u;
              state.y = 1.95 * (1 - u * u);
            }
            state.z = act.sz;
          } else if (act.type === 'stumps') {
            const pts = act.dir > 0 ? act.ob.stumps : act.ob.stumps.slice().reverse();
            const hops = pts.length + 1;
            const seg = p * hops;
            const idx = Math.min(hops - 1, Math.floor(seg));
            const u = seg - idx;
            const p0 = idx === 0 ? { x: act.sx, y: 0, z: act.sz } : pts[idx - 1];
            const p1 = idx === pts.length ? { x: act.ex, y: 0, z: act.ez } : pts[idx];
            state.x = p0.x + (p1.x - p0.x) * u;
            state.z = p0.z + (p1.z - p0.z) * u;
            state.y = p0.y + (p1.y - p0.y) * u + Math.sin(u * Math.PI) * 0.72;
          } else if (act.type === 'pyramid') {
            if (p < 0.48) {
              const u = p / 0.48;
              state.x = act.sx + (act.ob.x - act.dir * 0.35 - act.sx) * u;
              state.y = u * 4.22;
            } else if (p < 0.56) {
              const u = (p - 0.48) / 0.08;
              state.x = (act.ob.x - act.dir * 0.35) + act.dir * 0.70 * u;
              state.y = 4.22 + Math.sin(u * Math.PI) * 0.22;
            } else {
              const u = (p - 0.56) / 0.44;
              state.x = (act.ob.x + act.dir * 0.35) + (act.ex - (act.ob.x + act.dir * 0.35)) * u;
              state.y = 4.22 * (1 - u);
            }
            state.z = act.sz;
          } else if (act.type === 'monkey') {
            const hangY = act.ob.h - 1.72;
            if (p < 0.12) {
              const u = p / 0.12;
              state.x = act.sx + (act.ob.x - act.dir * (act.ob.len / 2 - 0.2) - act.sx) * u;
              state.y = u * hangY;
            } else if (p < 0.88) {
              const u = (p - 0.12) / 0.76;
              state.x = (act.ob.x - act.dir * (act.ob.len / 2 - 0.2)) + act.dir * (act.ob.len - 0.4) * u;
              state.y = hangY + Math.abs(Math.sin(u * Math.PI * 10)) * 0.10;
            } else {
              const u = (p - 0.88) / 0.12;
              state.x = (act.ob.x + act.dir * (act.ob.len / 2 - 0.2)) + (act.ex - (act.ob.x + act.dir * (act.ob.len / 2 - 0.2))) * u;
              state.y = hangY * (1 - u * u);
            }
            state.z = act.ob.z;
          } else if (act.type === 'net') {
            const sideIn = act.ob.x - act.dir * 0.48;
            const sideOut = act.ob.x + act.dir * 0.48;
            if (p < 0.44) {
              const u = p / 0.44;
              state.x = act.sx + (sideIn - act.sx) * Math.min(1, u * 3.0);
              state.y = u * (act.ob.h + 0.15);
            } else if (p < 0.58) {
              const u = (p - 0.44) / 0.14;
              state.x = sideIn + (sideOut - sideIn) * u;
              state.y = (act.ob.h + 0.15) + Math.sin(u * Math.PI) * 0.25;
            } else {
              const u = (p - 0.58) / 0.42;
              state.x = u > 0.78 ? sideOut + (act.ex - sideOut) * ((u - 0.78) / 0.22) : sideOut;
              state.y = (act.ob.h + 0.15) * (1 - u);
            }
            state.z = act.sz;
          }

          if (p >= 1) {
            state.y = getGroundHeight(state.x, state.z, state.y);
            state.vy = 0;
            state.obsAction = null;
            state.obsCooldown = 0.65;
          }
        } else {
          const col=resolveCol(state.x+vx*dt,state.z+vz*dt,0.52,state.y);
          state.x=col.x; state.z=col.z;
          // Soft player-to-NPC push-out so player cannot stand inside NPCs
          if (typeof npcs !== 'undefined') {
            for (let _pi = 0; _pi < npcs.length; _pi++) {
              const _pn = npcs[_pi];
              if (!_pn || _pn.dead) continue;
              const _pdx = state.x - _pn.x, _pdz = state.z - _pn.z;
              const _pd2 = _pdx * _pdx + _pdz * _pdz;
              if (_pd2 < 0.5184 && _pd2 > 0.0001) {
                const _pd = Math.sqrt(_pd2);
                const _push = (0.72 - _pd) * 0.65;
                const _pc = resolveCol(state.x + (_pdx / _pd) * _push, state.z + (_pdz / _pd) * _push, 0.52, state.y);
                state.x = _pc.x; state.z = _pc.z;
              }
            }
          }

          const gY = getGroundHeight(state.x, state.z, state.y);
          if (keys['Space'] && state.y <= gY + 0.08 && state.vy <= 0.1) { state.vy = state.stance==='prone'?4.2:7.8; state.stance='stand'; syncStanceButtons(); }
          else if (keys['Space'] && !state.parachuteOpen && state.y > gY + 4.5 && state.vy < -5.5) {
            state.parachuteOpen = true;
            parachuteGroup.visible = true;
            AudioSys.chime();
            showToast('🪂 Parachute deployed!');
          }
          if (state.y > gY + 0.08) { state._maxFallVy = Math.min(state._maxFallVy || 0, state.vy); }
          if (state.parachuteOpen && state.y > gY + 0.2) {
            state.vy = Math.max(-4.6, state.vy - 9.0 * dt);
            state._maxFallVy = 0;
            parachuteGroup.visible = (state.cameraMode === '3P');
            parachuteGroup.rotation.z = Math.sin(totT * 2.4) * 0.08;
            const glideFwd = (keys['KeyW']||keys['ArrowUp']?1:0) - (keys['KeyS']||keys['ArrowDown']?1:0);
            const glideStr = (keys['KeyD']||keys['ArrowRight']?1:0) - (keys['KeyA']||keys['ArrowLeft']?1:0);
            const gX = (-Math.sin(state.yaw)*glideFwd + Math.cos(state.yaw)*glideStr) * 7.5 * dt;
            const gZ = (-Math.cos(state.yaw)*glideFwd - Math.sin(state.yaw)*glideStr) * 7.5 * dt;
            const gCol = resolveCol(state.x + gX, state.z + gZ, 0.52, state.y);
            state.x = gCol.x; state.z = gCol.z;
          } else {
            state.vy -= 21 * dt;
          }
          state.y += state.vy * dt;
          if (state.y <= gY) {
            state.y = gY;
            if (state.parachuteOpen) {
              state.parachuteOpen = false;
              parachuteGroup.visible = false;
              state._maxFallVy = 0;
              showToast('Landed safely with parachute');
            } else if ((state._maxFallVy || 0) < -16) {
              const fallDmg = Math.min(100, Math.round((Math.abs(state._maxFallVy) - 14) * 3.2));
              damagePlayer(fallDmg, true, 'fall');
              state.shakeAmp = Math.max(state.shakeAmp, 0.25);
              showToast(`Fall damage -${fallDmg} HP`);
            }
            state._maxFallVy = 0;
            state.vy = 0;
          }
        }

        if(len>0.5){state.walkPhase+=dt*len*1.35;}
        const pRig = playerGroup.userData;
        const speedRatio = Math.min(1, len / 6);
        const curWp3p = WEAPONS[state.weaponIdx];
        const twoHandWp = (curWp3p.id==='rifle' || curWp3p.id==='shotgun' || curWp3p.id==='sniper' || curWp3p.id==='rpg');

        if (state.vehTrans) {
          const tr = state.vehTrans;
          const tv = tr.car;
          const sd = tr.side || -1; // -1 = left (driver), +1 = right (passenger)
          const hw = (tv.spec.width || 2.1) * 0.5;
          const rxC = Math.cos(tv.yaw), rzC = -Math.sin(tv.yaw);
          const outX = tv.x + rxC * sd * (hw + 1.02);
          const outZ = tv.z + rzC * sd * (hw + 1.02);
          const seatX = tv.x + rxC * sd * 0.34;
          const seatZ = tv.z + rzC * sd * 0.34;
          const faceCarYaw = tv.yaw + (sd < 0 ? -Math.PI * 0.5 : Math.PI * 0.5);
          const lerpAngle = (a, b, k) => {
            let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
            return a + d * k;
          };
          tr.t += dt;
          if (tr.type === 'enter') {
            if (tr.phase === 'walk') {
              const p = Math.min(1, tr.t / 0.42);
              const e = p * p * (3 - 2 * p);
              state.x = tr.startX + (outX - tr.startX) * e;
              state.z = tr.startZ + (outZ - tr.startZ) * e;
              state.y = getGroundHeight(state.x, state.z, tv.y);
              const walkDist = Math.hypot(outX - tr.startX, outZ - tr.startZ);
              const walkYaw = walkDist > 0.25 ? Math.atan2(-(outX - tr.startX), -(outZ - tr.startZ)) : faceCarYaw;
              state.yaw = lerpAngle(state.yaw, walkYaw, Math.min(1, dt * 10));
              playerGroup.scale.set(1, 1, 1);
              state.walkPhase += dt * (walkDist > 0.25 ? 9.5 : 1.0);
              applyWalkRig(pRig, state.walkPhase, walkDist > 0.25 ? 0.8 : 0.0, totT, {});
              if (p >= 1) { tr.phase = 'open'; tr.t = 0; _setCarDoorTarget(tv, sd, 1.05); AudioSys.hit(); }
            } else if (tr.phase === 'open') {
              const p = Math.min(1, tr.t / 0.28);
              state.x = outX; state.z = outZ; state.y = getGroundHeight(outX, outZ, tv.y);
              state.yaw = lerpAngle(state.yaw, faceCarYaw, Math.min(1, dt * 12));
              playerGroup.scale.set(1, 1, 1);
              applyWalkRig(pRig, 0, 0, totT, {});
              if (sd < 0) { pRig.shoulderR.rotation.set(1.25 * p, 0.2, 0); pRig.elbowR.rotation.set(0.3, 0, 0); }
              else { pRig.shoulderL.rotation.set(1.25 * p, -0.2, 0); pRig.elbowL.rotation.set(0.3, 0, 0); }
              if (p >= 1) { tr.phase = 'sit'; tr.t = 0; }
            } else if (tr.phase === 'sit') {
              const p = Math.min(1, tr.t / 0.44);
              const e = p * p * (3 - 2 * p);
              const duck = Math.sin(p * Math.PI);
              state.x = outX + (seatX - outX) * e;
              state.z = outZ + (seatZ - outZ) * e;
              state.y = tv.y;
              state.yaw = lerpAngle(faceCarYaw, tv.yaw, e);
              applyWalkRig(pRig, 0, 0, totT, { seated: true });
              // Duck head cleanly under the roof frame as player slides inside!
              pRig.pelvis.position.y = 0.72 - 0.34 * e;
              pRig.torso.rotation.x = -0.58 * duck;
              pRig.head.rotation.x = 0.35 * duck;
              playerGroup.scale.set(1, 1 - 0.22 * e, 1);
              if (p >= 1) { tr.phase = 'close'; tr.t = 0; _setCarDoorTarget(tv, sd, 0); AudioSys.hit(); }
            } else if (tr.phase === 'close') {
              const p = Math.min(1, tr.t / 0.22);
              state.x = seatX; state.z = seatZ; state.y = tv.y; state.yaw = tv.yaw;
              applyWalkRig(pRig, 0, 0, totT, { seated: true });
              pRig.pelvis.position.y = 0.38;
              playerGroup.scale.set(1, 0.78, 1);
              if (p >= 1) { _finishEnterVehicle(tv); }
            }
          } else {
            // Exit smoothly out the chosen side without clipping through the roof
            if (tr.phase === 'stepout') {
              const p = Math.min(1, tr.t / 0.42);
              const e = p * p * (3 - 2 * p);
              const duck = Math.sin(p * Math.PI);
              state.x = seatX + (outX - seatX) * e;
              state.z = seatZ + (outZ - seatZ) * e;
              state.y = getGroundHeight(state.x, state.z, tv.y);
              state.yaw = lerpAngle(tv.yaw, faceCarYaw, e);
              applyWalkRig(pRig, 0, 0, totT, { seated: p < 0.55 });
              pRig.pelvis.position.y = 0.38 + 0.40 * e;
              pRig.torso.rotation.x = -0.50 * duck;
              playerGroup.scale.set(1, 0.78 + 0.22 * e, 1);
              if (p >= 1) { tr.phase = 'close'; tr.t = 0; _setCarDoorTarget(tv, sd, 0); AudioSys.hit(); }
            } else {
              const p = Math.min(1, tr.t / 0.22);
              state.x = outX; state.z = outZ; state.y = getGroundHeight(outX, outZ, tv.y);
              playerGroup.scale.set(1, 1, 1);
              applyWalkRig(pRig, 0, 0, totT, {});
              if (p >= 1) {
                state.vehTrans = null;
                setOnFootControlsVisible(true);
                updateCrosshair();
              }
            }
          }
          playerGroup.visible = true;
          playerGroup.position.set(state.x, state.y, state.z);
          playerGroup.rotation.y = state.yaw;
        } else {
          applyWalkRig(pRig, state.walkPhase, speedRatio, totT, { parachute: !!state.parachuteOpen, weaponType: curWp3p.id !== 'fists' ? curWp3p.id : null, aiming: !!state.aiming, reloadProg: state.reloading ? state.reloadProg : 0 });
        }

        const isCrawling = (!state.obsAction && state.stance === 'prone' && speedRatio > 0.08);
        const activeObs = state.obsAction;
        if (activeObs) {
          const op = Math.min(1, activeObs.t / activeObs.dur);
          playerGroup.scale.set(1, 1, 1);
          pRig.pelvis.position.y = 0.78;
          pRig.pelvis.rotation.set(0, 0, 0);
          if (activeObs.type === 'hurdle') {
            const leap = Math.sin(op * Math.PI);
            pRig.torso.rotation.set(-0.42 * leap, 0, 0);
            pRig.neck.rotation.set(0.18 * leap, 0, 0);
            pRig.hipL.rotation.set(1.38 * leap, 0, 0);
            pRig.kneeL.rotation.set(-0.45 * leap, 0, 0);
            pRig.hipR.rotation.set(-0.75 * leap, 0, -0.35 * leap);
            pRig.kneeR.rotation.set(-1.35 * leap, 0, 0);
            pRig.shoulderL.rotation.set(1.15 * leap, 0, 0.25);
            pRig.elbowL.rotation.set(0.9, 0, 0);
            pRig.shoulderR.rotation.set(-0.65 * leap, 0, -0.25);
            pRig.elbowR.rotation.set(0.85, 0, 0);
          } else if (activeObs.type === 'wall') {
            if (op < 0.42) {
              pRig.torso.rotation.set(-0.22, 0, 0);
              pRig.shoulderL.rotation.set(2.85, 0, 0.14);
              pRig.shoulderR.rotation.set(2.85, 0, -0.14);
              pRig.elbowL.rotation.set(0.32, 0, 0);
              pRig.elbowR.rotation.set(0.32, 0, 0);
              pRig.hipL.rotation.set(0.95, 0, 0); pRig.kneeL.rotation.set(-1.25, 0, 0);
              pRig.hipR.rotation.set(0.25, 0, 0); pRig.kneeR.rotation.set(-0.75, 0, 0);
            } else if (op < 0.72) {
              const u = (op - 0.42) / 0.30;
              pRig.torso.rotation.set(-0.78 * Math.sin(u * Math.PI), 0, 0);
              pRig.shoulderL.rotation.set(0.95, 0, 0.22); pRig.elbowL.rotation.set(0.85, 0, 0);
              pRig.shoulderR.rotation.set(0.95, 0, -0.22); pRig.elbowR.rotation.set(0.85, 0, 0);
              pRig.hipL.rotation.set(1.25 * (1 - u), 0, 0); pRig.kneeL.rotation.set(-1.15, 0, 0);
              pRig.hipR.rotation.set(0.85 * u, 0, 0); pRig.kneeR.rotation.set(-1.1, 0, 0);
            } else {
              const u = (op - 0.72) / 0.28;
              pRig.torso.rotation.set(-0.25 * (1 - u), 0, 0);
              pRig.shoulderL.rotation.set(0.55, 0, 0.45); pRig.shoulderR.rotation.set(0.55, 0, -0.45);
              pRig.hipL.rotation.set(0.45 * (1 - u), 0, 0); pRig.kneeL.rotation.set(-0.65 * (1 - u), 0, 0);
              pRig.hipR.rotation.set(0.35 * (1 - u), 0, 0); pRig.kneeR.rotation.set(-0.55 * (1 - u), 0, 0);
            }
          } else if (activeObs.type === 'stumps') {
            const hop = Math.sin(op * Math.PI * 7);
            const absH = Math.abs(hop);
            pRig.torso.rotation.set(-0.18, hop * 0.12, -hop * 0.08);
            pRig.hipL.rotation.set(0.75 * Math.max(0, hop), 0, 0);
            pRig.kneeL.rotation.set(-0.95 * Math.max(0, hop) - 0.2, 0, 0);
            pRig.hipR.rotation.set(0.75 * Math.max(0, -hop), 0, 0);
            pRig.kneeR.rotation.set(-0.95 * Math.max(0, -hop) - 0.2, 0, 0);
            pRig.shoulderL.rotation.set(0.35, 0, 0.85 + absH * 0.25);
            pRig.shoulderR.rotation.set(0.35, 0, -0.85 - absH * 0.25);
            pRig.elbowL.rotation.set(0.4, 0, 0); pRig.elbowR.rotation.set(0.4, 0, 0);
          } else if (activeObs.type === 'pyramid') {
            const cyc = Math.sin(op * Math.PI * 10);
            pRig.torso.rotation.set(op < 0.52 ? -0.48 : 0.22, 0, cyc * 0.06);
            pRig.hipL.rotation.set(0.65 + cyc * 0.55, 0, 0);
            pRig.kneeL.rotation.set(-0.95 - Math.max(0, cyc) * 0.45, 0, 0);
            pRig.hipR.rotation.set(0.65 - cyc * 0.55, 0, 0);
            pRig.kneeR.rotation.set(-0.95 - Math.max(0, -cyc) * 0.45, 0, 0);
            pRig.shoulderL.rotation.set(1.65 - cyc * 0.55, 0, 0.15);
            pRig.elbowL.rotation.set(0.65, 0, 0);
            pRig.shoulderR.rotation.set(1.65 + cyc * 0.55, 0, -0.15);
            pRig.elbowR.rotation.set(0.65, 0, 0);
          } else if (activeObs.type === 'monkey') {
            const sw = Math.sin(op * Math.PI * 11);
            pRig.pelvis.rotation.set(sw * 0.16, sw * 0.14, sw * 0.08);
            pRig.torso.rotation.set(-0.08 + sw * 0.10, -sw * 0.18, 0);
            pRig.shoulderL.rotation.set(2.65 + sw * 0.55, 0, 0.16);
            pRig.elbowL.rotation.set(0.22 + Math.max(0, -sw) * 0.35, 0, 0);
            pRig.shoulderR.rotation.set(2.65 - sw * 0.55, 0, -0.16);
            pRig.elbowR.rotation.set(0.22 + Math.max(0, sw) * 0.35, 0, 0);
            pRig.hipL.rotation.set(0.42 + sw * 0.42, 0, 0);
            pRig.kneeL.rotation.set(-0.95 - Math.max(0, sw) * 0.35, 0, 0);
            pRig.hipR.rotation.set(0.42 - sw * 0.42, 0, 0);
            pRig.kneeR.rotation.set(-0.95 - Math.max(0, -sw) * 0.35, 0, 0);
          } else if (activeObs.type === 'net') {
            const cl = Math.sin(op * Math.PI * 12);
            const crest = (op >= 0.44 && op <= 0.58) ? Math.sin((op - 0.44) / 0.14 * Math.PI) : 0;
            pRig.torso.rotation.set(-0.18 - crest * 0.95, 0, cl * 0.07);
            pRig.shoulderL.rotation.set(2.35 + cl * 0.45, 0, 0.22);
            pRig.elbowL.rotation.set(0.85 - Math.max(0, cl) * 0.35, 0, 0);
            pRig.shoulderR.rotation.set(2.35 - cl * 0.45, 0, -0.22);
            pRig.elbowR.rotation.set(0.85 - Math.max(0, -cl) * 0.35, 0, 0);
            pRig.hipL.rotation.set(0.72 + cl * 0.48, 0, -0.12);
            pRig.kneeL.rotation.set(-1.15 - Math.max(0, cl) * 0.35, 0, 0);
            pRig.hipR.rotation.set(0.72 - cl * 0.48, 0, 0.12);
            pRig.kneeR.rotation.set(-1.15 - Math.max(0, -cl) * 0.35, 0, 0);
          }
        } else if (state.stance === 'crouch') {
          const walkBlend = Math.min(1, speedRatio * 1.15);
          const cw = Math.sin(state.walkPhase) * 0.32 * walkBlend;
          pRig.pelvis.position.y = 0.45 + Math.abs(Math.cos(state.walkPhase)) * 0.03 * walkBlend;
          pRig.pelvis.rotation.set(0, -0.12 * (1 - walkBlend), 0);
          pRig.torso.rotation.set(-0.08 - 0.14 * walkBlend, 0.12 * (1 - walkBlend) - cw * 0.25, 0);
          pRig.neck.rotation.set(0.06, 0, 0);

          pRig.hipL.rotation.set(1.42 * (1 - walkBlend) + (0.85 + cw) * walkBlend, 0, 0);
          pRig.kneeL.rotation.set(-1.42 * (1 - walkBlend) + (-1.25 - Math.max(0, cw) * 0.4) * walkBlend, 0, 0);
          pRig.footL.rotation.set(0.0 + 0.4 * walkBlend, 0, 0);

          pRig.hipR.rotation.set(-0.04 * (1 - walkBlend) + (0.85 - cw) * walkBlend, 0, 0);
          pRig.kneeR.rotation.set(-1.52 * (1 - walkBlend) + (-1.25 - Math.max(0, -cw) * 0.4) * walkBlend, 0, 0);
          pRig.footR.rotation.set(1.22 * (1 - walkBlend) + 0.4 * walkBlend, 0, 0);
        } else if (state.stance === 'prone') {
          const cp = state.walkPhase * 1.05;
          const cr = isCrawling ? Math.sin(cp) : 0;
          const pushL = isCrawling ? Math.max(0, Math.sin(cp + Math.PI)) : 0;
          const pushR = isCrawling ? Math.max(0, Math.sin(cp)) : 0;

          pRig.pelvis.position.y = 0.16 + (isCrawling ? Math.abs(cr) * 0.025 : 0);
          pRig.pelvis.rotation.set(0, cr * 0.1, cr * 0.07);
          pRig.torso.rotation.set(-1.50, -cr * 0.12, 0);
          pRig.neck.rotation.set(1.18, 0, 0);

          pRig.hipL.rotation.set(-1.48 + pushL * 0.42, isCrawling ? 0 : -0.18, isCrawling ? (-0.10 - pushL * 0.36) : -0.48);
          pRig.kneeL.rotation.set(-0.18 - pushL * 0.85, 0, 0);
          pRig.footL.rotation.set(-0.25 + pushL * 0.45, isCrawling ? 0 : -0.35, isCrawling ? 0 : -0.15);

          pRig.hipR.rotation.set(-1.48 + pushR * 0.42, isCrawling ? 0 : 0.18, isCrawling ? (0.10 + pushR * 0.36) : 0.48);
          pRig.kneeR.rotation.set(-0.18 - pushR * 0.85, 0, 0);
          pRig.footR.rotation.set(-0.25 + pushR * 0.45, isCrawling ? 0 : 0.35, isCrawling ? 0 : 0.15);

          if (isCrawling) {
            const reachL = Math.max(0, Math.sin(cp));
            const reachR = Math.max(0, Math.sin(cp + Math.PI));
            pRig.shoulderL.rotation.set(2.45 + reachL * 0.55, 0, -0.35 - reachL * 0.18);
            pRig.elbowL.rotation.set(1.05 - reachL * 0.45, 0, 0);
            pRig.shoulderR.rotation.set(2.45 + reachR * 0.55, 0, 0.35 + reachR * 0.18);
            pRig.elbowR.rotation.set(1.05 - reachR * 0.45, 0, 0);
          }
        } else {
          pRig.neck.rotation.x = 0.03;
        }

        pRig.head.rotation.x = Math.max(-0.55, Math.min(0.55, state.pitch * 0.55));

        if (state.obsAction) {
          wp3pHolder.position.set(0, -0.02, -0.05);
          wp3pHolder.rotation.set(0, 0, 0);
        } else if (state.punchAnim > 0) {
          state.punchAnim = Math.max(0, state.punchAnim - dt * 5.5);
          const pk = Math.sin(state.punchAnim * Math.PI);
          pRig.torso.rotation.y += -0.34 * pk;
          pRig.shoulderR.rotation.set(1.25 * pk, 0, -0.1);
          pRig.elbowR.rotation.set(0.12 + (1 - pk) * 0.55, 0, 0);
          pRig.shoulderL.rotation.set(0.5 * pk, 0, 0.22);
          pRig.elbowL.rotation.set(0.85, 0, 0);
          wp3pHolder.position.set(0, -0.02, -0.05);
          const totX = pRig.torso.rotation.x + pRig.shoulderR.rotation.x + pRig.elbowR.rotation.x;
          wp3pHolder.rotation.set(-totX, 0, 0);
        } else if (curWp3p.id === 'fists') {
          wp3pHolder.position.set(0, -0.02, -0.05);
          wp3pHolder.rotation.set(0, 0, 0);
        } else if (isCrawling) {
          wp3pHolder.position.set(0, -0.02, -0.05);
          const totX = pRig.torso.rotation.x + pRig.shoulderR.rotation.x + pRig.elbowR.rotation.x;
          wp3pHolder.rotation.set(-totX, 0, 0);
        } else if ((state.heldCoffee || state.heldDonut) && !state.vehTrans && !state._bikePickup && !state._bikeCrashPhase) {
          // Relaxed natural 3P coffee-holding stance: left arm down, right arm angled out to the right with bent elbow
          const spdCoffee = Math.hypot(state.vx || 0, state.vz || 0);
          const swingL = Math.sin(state.walkPhase || 0) * (spdCoffee > 0.2 ? 0.28 : 0.04);
          const sipP = state.coffeeDrinkAnim > 0 ? Math.sin(Math.min(1, state.coffeeDrinkAnim) * Math.PI) : 0;
          const idleBob = Math.sin(totT * 2.2) * 0.03;
          pRig.shoulderL.rotation.set(swingL, 0, 0.14);
          pRig.elbowL.rotation.set(0.18 + Math.max(0, swingL) * 0.15, 0, 0);
          // Right shoulder angled right (-Z) & slightly forward (+X), elbow sharply bent (+X)
          pRig.shoulderR.rotation.set(0.36 + idleBob + sipP * 1.18, -0.32 + sipP * 0.26, -0.38 + sipP * 0.22);
          pRig.elbowR.rotation.set(1.24 + sipP * 0.42, 0, 0);
          // Keep the closed coffee cup upright in the hand (tilting gently toward face while sipping)
          coffee3pHolder.position.set(0.03, -0.02, -0.05);
          const totXCoffee = pRig.torso.rotation.x + pRig.shoulderR.rotation.x + pRig.elbowR.rotation.x;
          coffee3pHolder.rotation.set(-totXCoffee + sipP * 0.55, -pRig.shoulderR.rotation.y, -pRig.shoulderR.rotation.z);
        } else if (!state.vehTrans && !state._bikePickup && !state._bikeCrashPhase) {
          // Keep applyWalkRig's anatomically aligned poses — only tilt arms subtly with vertical pitch & level weapon
          const pitchTilt = Math.max(-0.42, Math.min(0.42, state.pitch * 0.55));
          pRig.shoulderR.rotation.x += pitchTilt;
          pRig.shoulderL.rotation.x += pitchTilt * 0.85;
          const _isPistol3p = (curWp3p.id === 'pistol');
          const _isUnaimedPistol = (!state.aiming && _isPistol3p);
          wp3pHolder.position.set(_isPistol3p ? (_isUnaimedPistol ? 0.08 : 0.04) : 0, curWp3p.id === 'rpg' ? 0.06 : -0.02, curWp3p.id === 'rpg' ? 0.08 : (_isUnaimedPistol ? -0.26 : (_isPistol3p ? -0.12 : -0.05)));
          const totX = pRig.torso.rotation.x + pRig.shoulderR.rotation.x + pRig.elbowR.rotation.x;
          wp3pHolder.rotation.set(state.pitch - totX, 0, 0);
        }

        // Update dropped weapon physics & auto-pickup when walking over it
        if (state._droppedWeapon) {
          const dw = state._droppedWeapon;
          const dwG = getGroundHeight(dw.x, dw.z, dw.y);
          if (!dw.settled) {
            const dwCol = resolveCol(dw.x + dw.vx * dt, dw.z + dw.vz * dt, 0.3, dwG);
            dw.x = dwCol.x; dw.z = dwCol.z;
            if (dwCol.hit) { dw.vx *= -0.35; dw.vz *= -0.35; }
            dw.vy -= 18 * dt;
            dw.y += dw.vy * dt;
            if (dw.y <= dwG + 0.14) {
              dw.y = dwG + 0.14;
              dw.vy = Math.abs(dw.vy) > 1.8 ? Math.abs(dw.vy) * 0.32 : 0;
              dw.vx *= Math.exp(-dt * 2.8);
              dw.vz *= Math.exp(-dt * 2.8);
            }
            dw.spin += Math.max(1.5, Math.hypot(dw.vx, dw.vz) * 1.4) * dt;
            dw.mesh.position.set(dw.x, dw.y, dw.z);
            dw.mesh.rotation.set(Math.PI / 2, dw.spin, 0);
            if (Math.hypot(dw.vx, dw.vz) < 0.25 && dw.y <= dwG + 0.16 && Math.abs(dw.vy) < 0.3) {
              dw.settled = true;
              dw.ring.visible = true;
            }
          } else {
            dw.ring.position.set(dw.x, dwG + 0.05, dw.z);
            dw.ring.rotation.z += dt * 1.8;
          }
          // Auto-pickup when player finishes getting up and walks close
          if (!state._bikeCrashPhase && Math.hypot(state.x - dw.x, state.z - dw.z) < 2.2) {
            scene.remove(dw.mesh);
            scene.remove(dw.ring);
            const pIdx = dw.idx;
            const pName = dw.name;
            state._droppedWeapon = null;
            if (typeof equipWeapon === 'function') equipWeapon(pIdx, false);
            AudioSys.chime();
            showToast(`Picked up ${pName}`);
          }
        }
        if (state._bikePickup) {
          // Physical animation: bend down beside the fallen bike, grab bars/seat, heave it upright & mount!
          // If holding a pistol/weapon, hands separate cleanly: right hand holds the gun outward & free,
          // left hand grabs and lifts the bike while the exact same body/leg animation plays without stance twist.
          const pk = state._bikePickup;
          const bv = pk.bike;
          pk.t += dt;
          const p = Math.min(1, pk.t / pk.dur);
          const r = playerGroup.userData;
          const gYB = getGroundHeight(bv.x, bv.z, bv.y || 0);
          const hasGun = !!(curWp3p && curWp3p.id !== 'fists' && !state._droppedWeapon);
          if (wp3pHolder) wp3pHolder.visible = hasGun;

          // Position player cleanly beside the bike facing it
          const standCol = resolveCol(pk.standX, pk.standZ, 0.45, gYB);
          state.x = standCol.x; state.z = standCol.z; state.y = gYB;
          const faceYaw = Math.atan2(-(bv.x - state.x), -(bv.z - state.z));
          playerGroup.position.set(state.x, gYB, state.z);
          playerGroup.rotation.order = 'YXZ';
          playerGroup.rotation.set(0, faceYaw, 0);

          // Clear residual weapon-ready stance rotations so the gun stance never overrides pickup
          if (r && r.pelvis) {
            r.pelvis.rotation.set(0, 0, 0);
            if (r.head) r.head.rotation.set(0, 0, 0);
            if (r.footL) r.footL.rotation.set(0, 0, 0);
            if (r.footR) r.footR.rotation.set(0, 0, 0);
          }

          if (p < 0.30) {
            // Stage 1: crouch down & reach hands down toward the fallen bike
            const k = p / 0.30;
            const e = k * k * (3 - 2 * k);
            if (r && r.pelvis) {
              r.pelvis.position.y = 0.78 - e * 0.24;
              r.torso.rotation.set(-0.72 * e, 0, 0);
              r.neck.rotation.set(0.45 * e, 0, 0);
              r.hipL.rotation.set(0.88 * e, 0, -0.18 * e); r.kneeL.rotation.set(-1.18 * e, 0, 0);
              r.hipR.rotation.set(0.88 * e, 0, 0.18 * e); r.kneeR.rotation.set(-1.18 * e, 0, 0);
              r.shoulderL.rotation.set(1.22 * e, 0.15 * e, 0.22 * e); r.elbowL.rotation.set(0.45 * e, 0, 0);
              if (hasGun) {
                // Separate right hand cleanly outward to hold the pistol while left hand reaches for the bike
                r.shoulderR.rotation.set(0.85 * e, -0.28 * e, -0.42 * e); r.elbowR.rotation.set(0.32 * e, 0, 0);
              } else {
                r.shoulderR.rotation.set(1.22 * e, -0.15 * e, -0.22 * e); r.elbowR.rotation.set(0.45 * e, 0, 0);
              }
            }
          } else if (p < 0.80) {
            // Stage 2: heave the heavy bike UP off the asphalt while extending legs & back!
            const k = (p - 0.30) / 0.50;
            const e = 1 - Math.pow(1 - k, 3); // heavy lift easeOutCubic
            bv.roll = pk.startRoll * (1 - e);
            bv._rollLift = Math.abs(Math.sin(bv.roll)) * 0.24;
            if (bv.mesh) {
              bv.mesh.rotation.order = 'YXZ';
              bv.mesh.rotation.z = bv.roll;
              bv.mesh.position.set(bv.x, gYB + bv._rollLift, bv.z);
            }
            if (r && r.pelvis) {
              r.pelvis.position.y = 0.54 + e * 0.24;
              r.torso.rotation.set(-0.72 * (1 - e * 0.85), 0, Math.sin(k * Math.PI) * 0.08 * pk.side);
              r.neck.rotation.set(0.45 * (1 - e * 0.8), 0, 0);
              r.hipL.rotation.set(0.88 * (1 - e), 0, -0.18 * (1 - e)); r.kneeL.rotation.set(-1.18 * (1 - e), 0, 0);
              r.hipR.rotation.set(0.88 * (1 - e), 0, 0.18 * (1 - e)); r.kneeR.rotation.set(-1.18 * (1 - e), 0, 0);
              r.shoulderL.rotation.set(1.22 * (1 - e * 0.35), 0.15 * (1 - e), 0.22 * (1 - e));
              r.elbowL.rotation.set(0.45 + Math.sin(k * Math.PI) * 0.35, 0, 0);
              if (hasGun) {
                r.shoulderR.rotation.set(0.85 * (1 - e * 0.25), -0.28 * (1 - e * 0.35), -0.42 * (1 - e * 0.25));
                r.elbowR.rotation.set(0.32 + Math.sin(k * Math.PI) * 0.18, 0, 0);
              } else {
                r.shoulderR.rotation.set(1.22 * (1 - e * 0.35), -0.15 * (1 - e), -0.22 * (1 - e));
                r.elbowR.rotation.set(0.45 + Math.sin(k * Math.PI) * 0.35, 0, 0);
              }
            }
          } else {
            // Stage 3: bike upright settle bounce before hopping on
            const k = (p - 0.80) / 0.20;
            bv.roll = Math.sin(k * Math.PI) * 0.08 * (-pk.side);
            bv._rollLift = Math.abs(Math.sin(bv.roll)) * 0.24;
            if (bv.mesh) {
              bv.mesh.rotation.z = bv.roll;
              bv.mesh.position.set(bv.x, gYB + bv._rollLift, bv.z);
            }
            if (r && r.pelvis) {
              r.pelvis.position.y = 0.78;
              r.torso.rotation.set(-0.10 * (1 - k), 0, 0);
              r.neck.rotation.set(0.09 * (1 - k), 0, 0);
              r.shoulderL.rotation.set(0.75 * (1 - k), 0, 0); r.elbowL.rotation.set(0.4 * (1 - k), 0, 0);
              if (hasGun) {
                r.shoulderR.rotation.set(0.64 * (1 - k), -0.18 * (1 - k), -0.32 * (1 - k));
                r.elbowR.rotation.set(0.32 * (1 - k), 0, 0);
              } else {
                r.shoulderR.rotation.set(0.75 * (1 - k), 0, 0); r.elbowR.rotation.set(0.4 * (1 - k), 0, 0);
              }
            }
          }

          if (hasGun && wp3pHolder && r && r.torso && r.shoulderR && r.elbowR) {
            const isPistol = curWp3p.id === 'pistol';
            wp3pHolder.position.set(isPistol ? 0.04 : 0, curWp3p.id === 'rpg' ? 0.06 : -0.02, curWp3p.id === 'rpg' ? 0.08 : (isPistol ? -0.16 : -0.05));
            const totX = r.torso.rotation.x + r.shoulderR.rotation.x + r.elbowR.rotation.x;
            wp3pHolder.rotation.set(-totX * 0.65, 0, 0);
          }

          if (p >= 1) {
            bv._fallen = false;
            bv.roll = 0; bv._rollLift = 0; bv._wheelieAngle = 0; bv._wheelieVel = 0; bv._wheelieLift = 0; bv._bikeTip = 0;
            if (bv.mesh) { bv.mesh.rotation.z = 0; bv.mesh.position.set(bv.x, gYB, bv.z); }
            state._bikePickup = null;
            if (wp3pHolder) wp3pHolder.visible = true;
            resetRiderPose();
            AudioSys.hit();
            _finishEnterVehicle(bv);
          }
        } else if (state._bikeCrashPhase) {
          // =========================================================================
          // BRAND-NEW TWO-STAGE FALL ANIMATION:
          //   1) 'slide_roll': natural asymmetric tucked shoulder-tumble along road
          //   2) 'getup': fluid push-up from belly -> half-kneeling lunge -> stand!
          // =========================================================================
          const r = playerGroup.userData;
          const gY = getGroundHeight(state.x, state.z, state.y);
          state._bikeCrashT = (state._bikeCrashT || 0) + dt;
          if (wp3pHolder) wp3pHolder.visible = false;

          if (state._bikeCrashPhase === 'slide_roll') {
            const cvx = state._bikeCrashVx || 0, cvz = state._bikeCrashVz || 0;
            const cSpd = Math.hypot(cvx, cvz);
            const bc = resolveCol(state.x + cvx * dt, state.z + cvz * dt, 0.5, state.y);
            state.x = bc.x; state.z = bc.z;
            if (bc.hit) {
              state._bikeCrashVx = -cvx * 0.28;
              state._bikeCrashVz = -cvz * 0.28;
              state._bikeCrashSpinVel = -(state._bikeCrashSpinVel || 0) * 0.6;
            } else {
              const drag = Math.exp(-dt * (cSpd > 6 ? 1.48 : 2.10));
              state._bikeCrashVx = cvx * drag;
              state._bikeCrashVz = cvz * drag;
            }

            // Natural decelerating tumble with slight lateral drift (not a stiff stick!)
            state._bikeCrashSpin = (state._bikeCrashSpin || 0) + (state._bikeCrashSpinVel || 0) * dt;
            state._bikeCrashSpinVel = (state._bikeCrashSpinVel || 0) * Math.exp(-dt * 1.42);
            const spdNorm = Math.min(1, cSpd / 18);
            const dynPitch = -Math.PI / 2 + Math.sin(state._bikeCrashSpin * 1.3) * 0.22 * spdNorm;
            const yawDrift = Math.sin(state._bikeCrashT * 2.2) * 0.28 * spdNorm * (state._bikeCrashSide || 1);

            state.y = gY + 0.23 + Math.abs(Math.sin(state._bikeCrashSpin)) * 0.09 * Math.max(0.35, spdNorm);
            playerGroup.position.set(state.x, state.y, state.z);
            playerGroup.rotation.order = 'YXZ';
            playerGroup.rotation.y = (state._bikeCrashHeading || state.yaw) + yawDrift;
            playerGroup.rotation.x = dynPitch; // belly/chest oriented toward asphalt
            playerGroup.rotation.z = state._bikeCrashSpin;

            // Dynamic tucked crash limbs that protect head & react to roll phase!
            const rollWave = Math.sin(state._bikeCrashSpin * 2);
            if (r && r.hipL) {
              r.torso.rotation.set(-0.28 * spdNorm, rollWave * 0.16, 0.12 * (state._bikeCrashSide || 1));
              r.neck.rotation.set(0.34, -rollWave * 0.18, 0);
              // Asymmetric knees tucked defensively
              r.hipL.rotation.set(0.62 + rollWave * 0.28, 0, -0.18); r.kneeL.rotation.set(-1.12 - rollWave * 0.22, 0, 0);
              r.hipR.rotation.set(0.32 - rollWave * 0.24, 0, 0.20);  r.kneeR.rotation.set(-0.78 + rollWave * 0.25, 0, 0);
              // Arms curled protecting chest/face during tumble, flaring lightly as speed drops
              r.shoulderL.rotation.set(1.52 - (1 - spdNorm) * 0.25, 0.35, 0.42 + rollWave * 0.22);
              r.elbowL.rotation.set(1.18, 0, 0);
              r.shoulderR.rotation.set(1.38 - (1 - spdNorm) * 0.20, -0.35, -0.42 - rollWave * 0.22);
              r.elbowR.rotation.set(1.05, 0, 0);
            }

            if (cSpd > 1.8 && Math.random() < 0.46) {
              emitSmoke(state.x + (Math.random()-0.5)*0.55, gY + 0.12, state.z + (Math.random()-0.5)*0.55, 0xd6d3d1);
            }

            if (cSpd < 0.65) {
              state._bikeCrashPhase = 'getup';
              state._bikeCrashGetupT = 0;
              state._bikeCrashVx = 0; state._bikeCrashVz = 0;
              let nr = ((state._bikeCrashSpin || 0) % (Math.PI * 2));
              if (nr > Math.PI) nr -= Math.PI * 2;
              if (nr < -Math.PI) nr += Math.PI * 2;
              state._bikeCrashStartSpin = nr;
            }
          } else if (state._bikeCrashPhase === 'getup') {
            // Smooth connected push-up from belly -> half-kneeling lunge -> stand!
            state._bikeCrashGetupT = (state._bikeCrashGetupT || 0) + dt;
            const dur = 1.60;
            const p = Math.min(1, state._bikeCrashGetupT / dur);
            const startS = state._bikeCrashStartSpin || 0;

            playerGroup.rotation.order = 'YXZ';
            playerGroup.rotation.y = state._bikeCrashHeading || state.yaw;

            if (p < 0.28) {
              const k = p / 0.28;
              const e = k * k * (3 - 2 * k);
              playerGroup.position.set(state.x, gY + 0.22, state.z);
              playerGroup.rotation.x = -Math.PI / 2;
              playerGroup.rotation.z = startS * (1 - e);
              if (r && r.shoulderL) {
                r.torso.rotation.set(-0.08 * e, 0, 0);
                r.neck.rotation.set(0.32 * e, 0, 0);
                r.shoulderL.rotation.set(1.25, 0.12, 0.24); r.elbowL.rotation.set(0.85 + 0.35 * e, 0, 0);
                r.shoulderR.rotation.set(1.25, -0.12, -0.24); r.elbowR.rotation.set(0.85 + 0.35 * e, 0, 0);
                r.hipL.rotation.set(0.12 * e, 0, -0.08); r.kneeL.rotation.set(-0.25 * (1 + e), 0, 0);
                r.hipR.rotation.set(0.08 * e, 0, 0.08); r.kneeR.rotation.set(-0.20 * (1 + e), 0, 0);
              }
            } else if (p < 0.66) {
              const k = (p - 0.28) / 0.38;
              const e = k * k * (3 - 2 * k);
              playerGroup.position.set(state.x, gY + 0.22 * (1 - e), state.z);
              playerGroup.rotation.x = (-Math.PI / 2) * (1 - e);
              playerGroup.rotation.z = 0;
              if (r && r.shoulderL) {
                r.torso.rotation.set(-0.32 * Math.sin(k * Math.PI * 0.6), 0, 0);
                r.neck.rotation.set(0.35 * (1 - e * 0.3), 0, 0);
                r.shoulderL.rotation.set(1.15 - e * 0.65, 0.10 * (1 - e), 0.22 * (1 - e));
                r.elbowL.rotation.set(1.20 - e * 0.85, 0, 0);
                r.shoulderR.rotation.set(1.15 - e * 0.72, -0.10 * (1 - e), -0.22 * (1 - e));
                r.elbowR.rotation.set(1.20 - e * 0.90, 0, 0);
                r.hipR.rotation.set(1.28 * e, 0, 0.12); r.kneeR.rotation.set(-1.35 * e, 0, 0);
                r.hipL.rotation.set(0.25 * e, 0, -0.12); r.kneeL.rotation.set(-1.45 * e, 0, 0);
              }
            } else {
              const k = (p - 0.66) / 0.34;
              const e = k * k * (3 - 2 * k);
              playerGroup.position.set(state.x, gY, state.z);
              playerGroup.rotation.y = (state._bikeCrashHeading || state.yaw) * (1 - e) + state.yaw * e;
              playerGroup.rotation.x = 0;
              playerGroup.rotation.z = 0;
              if (r && r.shoulderL) {
                r.torso.rotation.set(-0.18 * (1 - e), 0, 0);
                r.neck.rotation.set(0.22 * (1 - e), 0, 0);
                r.shoulderL.rotation.set(0.50 * (1 - e), 0, 0); r.elbowL.rotation.set(0.35 * (1 - e), 0, 0);
                r.shoulderR.rotation.set(0.43 * (1 - e), 0, 0); r.elbowR.rotation.set(0.30 * (1 - e), 0, 0);
                r.hipR.rotation.set(1.28 * (1 - e), 0, 0.12 * (1 - e)); r.kneeR.rotation.set(-1.35 * (1 - e), 0, 0);
                r.hipL.rotation.set(0.25 * (1 - e), 0, -0.12 * (1 - e)); r.kneeL.rotation.set(-1.45 * (1 - e), 0, 0);
              }
            }

            if (p >= 1) {
              state._bikeCrashPhase = null;
              state._bikeCrashT = 0;
              state.y = gY;
              if (wp3pHolder) wp3pHolder.visible = true;
              resetRiderPose();
            }
          }
        } else {
          playerGroup.position.set(state.x, state.y, state.z);
          playerGroup.rotation.x = 0;
          playerGroup.rotation.z = 0;
          playerGroup.rotation.y = state.yaw;
        }

        const eyeH = state.stance==='prone'?0.76:(state.stance==='crouch'?1.24:1.68);
        // Auto-switch to 1P when walking ON FOOT into any business or under any roof; restore on exit
        if (!window._autoRoofRay) {
          window._autoRoofRay = new THREE.Raycaster();
          window._autoRoofOrigin = new THREE.Vector3();
          window._autoRoofUp = new THREE.Vector3(0, 1, 0);
        }
        state._roofCheckT = (state._roofCheckT || 0) - dt;
        const _inKnownBiz = (typeof isPlayerInsideCafe === 'function' && isPlayerInsideCafe())
          || (typeof SHOP_POS !== 'undefined' && Math.hypot(state.x - SHOP_POS.x, state.z - SHOP_POS.z) < 8.5)
          || (typeof MOD_POS !== 'undefined' && Math.hypot(state.x - MOD_POS.x, state.z - MOD_POS.z) < 10.5)
          || (typeof BASE_ARMORY_POS !== 'undefined' && Math.hypot(state.x - BASE_ARMORY_POS.x, state.z - BASE_ARMORY_POS.z) < 8.5);
        if (_inKnownBiz) {
          state._underRoofCache = true;
          state._roofCheckT = 0.25;
        } else if (state._roofCheckT <= 0) {
          state._roofCheckT = 0.25;
          let _hitRoof = false;
          try {
            window._autoRoofOrigin.set(state.x, state.y + eyeH + 0.15, state.z);
            window._autoRoofRay.set(window._autoRoofOrigin, window._autoRoofUp);
            window._autoRoofRay.near = 0.25;
            window._autoRoofRay.far = 8.5;
            let _roofTargets = _vhAutoRoofTargets;
            const _cbLen = (typeof customBuildings !== 'undefined') ? customBuildings.length : 0;
            if (!_roofTargets || _vhAutoRoofCount !== _cbLen) {
              _roofTargets = [];
              if (typeof customBuildings !== 'undefined') {
                for (let _cbi = 0; _cbi < customBuildings.length; _cbi++) {
                  const _cb = customBuildings[_cbi];
                  if (_cb && _cb.bldg && (_cb.bldg.roofGroup || _cb.bldg.group)) _roofTargets.push(_cb.bldg.roofGroup || _cb.bldg.group);
                }
              }
              _vhAutoRoofTargets = _roofTargets;
              _vhAutoRoofCount = _cbLen;
            }
            const _rHits = _roofTargets.length ? window._autoRoofRay.intersectObjects(_roofTargets, true) : [];
            for (let _ri = 0; _ri < _rHits.length; _ri++) {
              const _h = _rHits[_ri];
              const _o = _h && _h.object;
              if (!_o || !_o.visible) continue;
              if (_o.material && _o.material.transparent && _o.material.opacity < 0.35) continue;
              let _skip = false, _p = _o;
              while (_p) {
                if (_p === playerGroup || _p === vmGroup || (typeof bxArms !== 'undefined' && _p === bxArms)) { _skip = true; break; }
                _p = _p.parent;
              }
              if (_skip) continue;
              if (_h.distance >= 0.35 && _h.distance <= 8.5) { _hitRoof = true; break; }
            }
          } catch (_) {}
          state._underRoofCache = _hitRoof;
        }
        const _shouldAuto1P = !!(_inKnownBiz || state._underRoofCache);
        if (_shouldAuto1P && !state._autoInterior1P) {
          state._preInteriorCamMode = state.cameraMode;
          state._autoInterior1P = true;
          if (state.cameraMode !== '1P') {
            state.cameraMode = '1P';
            if (typeof window.getActiveVhFov === 'function') window.vhFov = window.getActiveVhFov();
            if (typeof updateCrosshair === 'function') updateCrosshair();
          }
        } else if (!_shouldAuto1P && state._autoInterior1P) {
          state._autoInterior1P = false;
          const _prevMode = state._preInteriorCamMode || '3P';
          if (state.cameraMode !== _prevMode) {
            state.cameraMode = _prevMode;
            if (typeof window.getActiveVhFov === 'function') window.vhFov = window.getActiveVhFov();
            if (typeof updateCrosshair === 'function') updateCrosshair();
          }
        }
        const _baseFov1P=((typeof window.getActiveVhFov==='function')?window.getActiveVhFov():Math.max(45,Math.min(95,window.vhFov||58)));
        const targetFov=state.aiming?(WEAPONS[state.weaponIdx].id==='sniper'?24:(WEAPONS[state.weaponIdx].id==='fists'?Math.max(55,_baseFov1P-14):46)):_baseFov1P;
        if(Math.abs(targetFov-camera.fov)>0.02){ camera.fov+=(targetFov-camera.fov)*Math.min(1,dt*14); camera.updateProjectionMatrix(); } else if(camera.fov!==targetFov){ camera.fov=targetFov; camera.updateProjectionMatrix(); }

        if(state.cameraMode==='1P'){
          const curWp1p = WEAPONS[state.weaponIdx];
          const hideVmForScope = state.aiming && curWp1p.id === 'sniper';
          playerGroup.visible=false; vmGroup.visible=!hideVmForScope;
          camera.position.set(state.x,state.y+eyeH,state.z);
          camera.rotation.order='YXZ';
          camera.rotation.y=state.yaw;
          camera.rotation.x=state.pitch;
          const bobX=Math.cos(state.walkPhase*0.5)*0.015*(len/7),bobY=Math.abs(Math.sin(state.walkPhase*0.5))*0.015*(len/7);
          const ads=state.aiming?1:0, rKick=state.recoilAnim; state.recoilAnim=Math.max(0,state.recoilAnim-dt*7.5);
          if(state.inspectAnim>0)state.inspectAnim=Math.max(0,state.inspectAnim-dt*1.2);
          const pKick=state.punchAnim>0?Math.sin(state.punchAnim*Math.PI):0;
          const slideKick = Math.sin(Math.min(1, rKick) * Math.PI) * 0.095;
      if(wp1pMesh && wp1pMesh.userData && wp1pMesh.userData.slideGroup) wp1pMesh.userData.slideGroup.position.z = slideKick;
          if(wp3pMesh && wp3pMesh.userData && wp3pMesh.userData.slideGroup) wp3pMesh.userData.slideGroup.position.z = slideKick;
          const _bTilt = Math.sin(Math.min(1, rKick) * Math.PI) * 0.075;
          const _tAng = Math.min(1, rKick) * 0.42;
          if(wp1pMesh && wp1pMesh.userData && wp1pMesh.userData.barrelGroup) wp1pMesh.userData.barrelGroup.rotation.x = _bTilt;
          if(wp1pMesh && wp1pMesh.userData && wp1pMesh.userData.triggerGroup) wp1pMesh.userData.triggerGroup.rotation.x = -_tAng;
          if(wp1pMesh && wp1pMesh.userData && wp1pMesh.userData.smgBolt) wp1pMesh.userData.smgBolt.position.z = slideKick * 0.72;
          if(wp3pMesh && wp3pMesh.userData && wp3pMesh.userData.smgBolt) wp3pMesh.userData.smgBolt.position.z = slideKick * 0.72;
          if(wp1pMesh && wp1pMesh.userData && wp1pMesh.userData.rifleBolt) wp1pMesh.userData.rifleBolt.position.z = slideKick * 0.85;
          if(wp3pMesh && wp3pMesh.userData && wp3pMesh.userData.rifleBolt) wp3pMesh.userData.rifleBolt.position.z = slideKick * 0.85;
          if(wp1pMesh && wp1pMesh.userData && wp1pMesh.userData.shotgunPump) wp1pMesh.userData.shotgunPump.position.z = slideKick * 1.15;
          if(wp3pMesh && wp3pMesh.userData && wp3pMesh.userData.shotgunPump) wp3pMesh.userData.shotgunPump.position.z = slideKick * 1.15;
          const boltLift = Math.sin(Math.min(1, rKick) * Math.PI);
          if(wp1pMesh && wp1pMesh.userData && wp1pMesh.userData.sniperBolt){ wp1pMesh.userData.sniperBolt.rotation.z = -boltLift * 0.85; wp1pMesh.userData.sniperBolt.position.z = 0.02 + boltLift * 0.08; }
          if(wp3pMesh && wp3pMesh.userData && wp3pMesh.userData.sniperBolt){ wp3pMesh.userData.sniperBolt.rotation.z = -boltLift * 0.85; wp3pMesh.userData.sniperBolt.position.z = 0.02 + boltLift * 0.08; }

          let rpgOffX=0, rpgOffY=0, rpgOffZ=0, rpgRotX=0, rpgRotY=0;
          if(curWp1p.id==='rpg'){
            const rkg1 = wp1pMesh && wp1pMesh.userData ? wp1pMesh.userData.rpgRocketGroup : null;
            const rkg3 = wp3pMesh && wp3pMesh.userData ? wp3pMesh.userData.rpgRocketGroup : null;
            if(state.reloading){
              const p = state.reloadProg;
              if(p < 0.28){
                const t = p / 0.28;
                rpgOffY = -0.10 * t; rpgRotX = -0.34 * t; rpgRotY = 0.26 * t;
                if(rkg1) rkg1.visible = false;
                if(rkg3) rkg3.visible = false;
              } else if(p < 0.72){
                rpgOffY = -0.10; rpgRotX = -0.34; rpgRotY = 0.26;
                if(rkg1) rkg1.visible = true;
                if(rkg3) rkg3.visible = true;
                if(p < 0.46){
                  const t = (p - 0.28) / 0.18;
                  const wy = -0.26 * (1 - t);
                  if(rkg1) rkg1.position.set(0, wy, -0.56);
                  if(rkg3) rkg3.position.set(0, wy, -0.56);
                } else {
                  const t = (p - 0.46) / 0.26;
                  const wz = -0.56 * (1 - t);
                  if(rkg1) rkg1.position.set(0, 0, wz);
                  if(rkg3) rkg3.position.set(0, 0, wz);
                }
              } else {
                const t = (p - 0.72) / 0.28;
                rpgOffY = -0.10 * (1 - t); rpgRotX = -0.34 * (1 - t); rpgRotY = 0.26 * (1 - t);
                if(rkg1){ rkg1.visible = true; rkg1.position.set(0, 0, 0); }
                if(rkg3){ rkg3.visible = true; rkg3.position.set(0, 0, 0); }
              }
            } else {
              const hasShell = curWp1p.ammo > 0;
              if(rkg1){ rkg1.visible = hasShell; rkg1.position.set(0, 0, 0); }
              if(rkg3){ rkg3.visible = hasShell; rkg3.position.set(0, 0, 0); }
            }
          }

          if(curWp1p.id==='rpg'){
            const rx = state.aiming ? 0.30 : 0.28;
            const ry = state.aiming ? -0.26 : -0.24;
            const rz = state.aiming ? -0.46 : -0.48;
            vmGroup.position.set(rx+bobX+rpgOffX, ry-bobY+(state.stance==='crouch'?-0.04:0)+rpgOffY, rz+rKick*0.09+rpgOffZ);
          } else if(curWp1p.id==='smg' && state.aiming){
            vmGroup.position.set(bobX*0.14, -0.118-bobY*0.14+(state.stance==='crouch'?-0.02:0), -0.34+rKick*0.055);
          } else if(curWp1p.id==='rifle' && state.aiming){
            vmGroup.position.set(bobX*0.14, -0.125-bobY*0.14+(state.stance==='crouch'?-0.02:0), -0.30+rKick*0.06);
          } else if(curWp1p.id==='shotgun' && state.aiming){
            vmGroup.position.set(bobX*0.14, -0.102-bobY*0.14+(state.stance==='crouch'?-0.02:0), -0.34+rKick*0.07);
          } else if(curWp1p.id==='pistol'){
            const asp1p = camera.aspect || 1;
            const narrow1p = asp1p < 1.0;
            if(state.aiming){
              // Align straight along the Glock white U-notch + glowing front sight dot without blocking view
              vmGroup.position.set(bobX*0.08, -0.092-bobY*0.08+(state.stance==='crouch'?-0.02:0), (narrow1p?-0.47:-0.42)+rKick*0.048);
            } else {
              // Aspect-aware hipfire placement shifted cleanly forward & right to avoid clipping
              const hipX = narrow1p ? Math.max(0.082, asp1p * 0.156) : 0.225;
              const hipY = narrow1p ? -0.146 : -0.175;
              const hipZ = narrow1p ? -0.52 : -0.46;
              vmGroup.position.set(hipX+bobX*0.55, hipY-bobY*0.55+(state.stance==='crouch'?-0.03:0), hipZ+rKick*0.065);
            }
          } else {
            const asp1p = camera.aspect || 1;
            const narrow1p = asp1p < 1.0;
            const hipX = narrow1p ? Math.max(0.070, asp1p * 0.150) : 0.24;
            const hipY = narrow1p ? -0.165 : -0.22;
            vmGroup.position.set(hipX*(1-ads)+bobX+(state.punchType==='hook'?-0.12*pKick:0),hipY*(1-ads)-0.08*ads-bobY+(state.stance==='crouch'?-0.04:0),(narrow1p?-0.48:-0.42)+rKick*0.08-pKick*0.26);
          }
          vmGroup.rotation.set(rKick*0.18+(state.punchType==='hook'?0.18*pKick:0)+rpgRotX,state.inspectAnim*1.1+(state.punchType==='hook'?-0.45*pKick:0)+rpgRotY,0);
        } else {
          vmGroup.visible=false;
          // Slightly right, slightly higher, diagonal over-the-shoulder 3P camera (1P untouched)
          const shoulderX = state.aiming ? 1.18 : 1.42;
          const shoulderY = eyeH + (state.aiming ? 0.32 : 0.62);
          const sx=state.x+rgtX*shoulderX, sy=state.y+shoulderY, sz=state.z+rgtZ*shoulderX;
          const dirX=Math.sin(state.yaw)*Math.cos(state.pitch), dirY=-Math.sin(state.pitch), dirZ=Math.cos(state.yaw)*Math.cos(state.pitch);
          const _inShopInt = (typeof isPlayerInsideCafe === 'function' && isPlayerInsideCafe())
            || (typeof SHOP_POS !== 'undefined' && Math.hypot(state.x - SHOP_POS.x, state.z - SHOP_POS.z) < 8.5)
            || (typeof MOD_POS !== 'undefined' && Math.hypot(state.x - MOD_POS.x, state.z - MOD_POS.z) < 10.5);
          const aimDist = state.aiming ? 2.9 : (_inShopInt ? 2.65 : 5.4);
          const hitD=raycastWallDist(sx,sz,dirX,dirZ,aimDist,sy);
          const safeD=Math.max(0.75,hitD-0.25);
          // Snap inward IMMEDIATELY on wall contact so camera never clips through walls; smooth outward
          if (safeD < state.smoothCamDist) state.smoothCamDist = safeD;
          else state.smoothCamDist += (safeD - state.smoothCamDist)*Math.min(1,dt*12);
          const camPos=new THREE.Vector3(sx+dirX*state.smoothCamDist, Math.max(0.4, sy+dirY*state.smoothCamDist), sz+dirZ*state.smoothCamDist);
          if(state.shakeAmp>0){camPos.x+=(Math.random()-0.5)*state.shakeAmp;camPos.y+=(Math.random()-0.5)*state.shakeAmp;state.shakeAmp=Math.max(0,state.shakeAmp-dt*1.4);}
          camera.position.lerp(camPos,Math.min(1,dt*18));
          // Diagonal forward gaze toward player's forward line so view stays natural & clear
          const lookRightOff = state.aiming ? 0.52 : 0.28;
          const lookTarget=new THREE.Vector3(
            state.x + rgtX * lookRightOff - dirX * 19,
            state.y + eyeH * 0.90 - dirY * 19,
            state.z + rgtZ * lookRightOff - dirZ * 19
          );
          camera.lookAt(lookTarget);

          const distToHead = Math.hypot(camera.position.x - state.x, camera.position.z - state.z);
          playerGroup.visible = distToHead > 1.85;
        }
        {
          const _nearPolD = getNearestPoliceCarDist();
          AudioSys.drive(0, false, false, state.wanted > 0 && _nearPolD < AudioSys.SIREN_MAX_DIST, totT, _nearPolD);
        }
      }

      pickups.forEach(p=>{if(p.active&&Math.hypot(p.x-state.x,p.z-state.z)<2.3){p.active=false;p.mesh.visible=false;p.timer=25;state.cash+=p.amount;saveProgress();AudioSys.chime();updateHud();showToast(`Picked up cash bundle +$${p.amount}`);}});

      const am=getActiveMission();
      if(am&&am.target){
        const dx=am.target[0]-state.x, dz=am.target[1]-state.z, dist=Math.hypot(dx,dz);
        if(dist>5 && state.cameraMode==='3P'){
          gpsArrow.visible=true;
          const bob = Math.sin(totT * 3.8) * 0.12;
          const baseH = state.inVehicle ? 3.15 : 2.72;
          gpsArrow.position.set(state.x, state.y + baseH + bob, state.z);
          gpsArrow.rotation.set(0, Math.atan2(-dx, -dz), 0);
        } else {
          gpsArrow.visible=false;
        }
      } else {
        gpsArrow.visible=false;
      }

      if(now - state.lastHoverCheck > 120){
        state.lastHoverCheck = now;
        updateTargetHover();
      }
    }

    const inInt = interiorZones.find(z=>state.x>=z.minX&&state.x<=z.maxX&&state.z>=z.minZ&&state.z<=z.maxZ);
    const locEl=$('locPill');
    if(inInt){locEl.textContent=inInt.label;locEl.classList.add('show');}
    else{const distC=Math.hypot(state.x,state.z);locEl.textContent=distC<75?'Downtown':distC<165?'Coastal Boulevard':'Outer District';locEl.classList.add('show');}

    if(state.wanted>0){
      let anyNear=false;
      policeUnits.forEach(u=>{if(!u.dead&&Math.hypot(u.carObj.x-state.x,u.carObj.z-state.z)<95)anyNear=true;});
      if(chopper.active&&Math.hypot(chopper.x-state.x,chopper.z-state.z)<140)anyNear=true;
      if(!anyNear){state.evading=true;state.evadeTimer+=dt;if(state.evadeTimer>14){state.wanted=0;state.heat=0;state.evading=false;state.evadeTimer=0;UtilityAI.CrimeSystem.active=false;UtilityAI.CrimeSystem.searchMode=false;chopper.active=false;chopper.mesh.visible=false;barricadeSpawned=false;if(state.cafeJob && state.cafeJob.stolenCashPending > 0){const loot=Math.round(state.cafeJob.stolenCashPending);state.cash=(state.cash||0)+loot;state.regPocket=Math.max(0,(state.regPocket||0)-loot);state.cafeJob.stolenCashPending=0;state.cafeJob.tookMoneyFromReg=false;state.cafeJob.theftWantedTriggered=false;saveProgress();updateHud();if(typeof updateCashRegisterUI==='function')updateCashRegisterUI();showToast(`Evaded police! $${loot} from the register moved to your personal wallet!`);}else{showToast('Evaded the police!');}}}
      else{state.evading=false;state.evadeTimer=0;}
      if(state.wanted>=3&&!chopper.active&&chopper.respawnTimer<=0){chopper.active=true;chopper.hp=chopper.maxHp;chopper.mesh.visible=true;chopper.x=BASE_HELI_POS.x;chopper.z=BASE_HELI_POS.z;chopper.y=6;showToast('Police chopper launched from the military base!');}
      spawnRoadblockIfNeeded();
    } else {
      barricadeSpawned=false;
      if(chopper.active){chopper.active=false;chopper.mesh.visible=false;}
    }
    if(chopper.respawnTimer>0)chopper.respawnTimer-=dt;
    if(chopper.active){
      chopper.rotor.rotation.y+=dt*28;
      const dx=state.x-chopper.x,dz=state.z-chopper.z,dist=Math.hypot(dx,dz);
      if(dist>22){chopper.x+=(dx/dist)*18*dt;chopper.z+=(dz/dist)*18*dt;}
      chopper._hitTiltX = (chopper._hitTiltX || 0) * Math.exp(-dt * 6.5);
      chopper._hitTiltZ = (chopper._hitTiltZ || 0) * Math.exp(-dt * 6.5);
      chopper.y=23+Math.sin(totT*1.6)*1.8; chopper.mesh.position.set(chopper.x,chopper.y,chopper.z); chopper.mesh.rotation.y=Math.atan2(-dx,-dz); chopper.mesh.rotation.x=chopper._hitTiltX; chopper.mesh.rotation.z=chopper._hitTiltZ;
      chopper.shootCd-=dt;
      if(chopper.shootCd<=0&&dist<75&&!state.dead&&state.wanted>0){chopper.shootCd=2.1;const mPos=new THREE.Vector3(chopper.x,chopper.y-0.5,chopper.z),hitC=hasLineOfSight(chopper.x,chopper.z,state.x,state.z,1.2)&&_enemyHitRoll(dist,75,0.78),pPos=new THREE.Vector3(state.x,state.y+1.2,state.z);if(!hitC)pPos.add(_missOffset(dist,2.2));spawnTracer(mPos,pPos,0xff4444);if(hitC)damagePlayer(state.inVehicle?(state.inVehicle.vehType==='tank'?16:5):11, false, 'chopper');}
    }

    policeUnits.forEach(u=>{
      const c=u.carObj;
      if(c.dead){c.respawnTimer-=dt;if(c.respawnTimer<=0){c.dead=false;c.hp=c.spec.maxHp;c._stolenByPlayer=false;restoreCarVisuals(c);const sp=findPoliceEdgeSpawn();c.x=sp.x;c.z=sp.z;c.vx=c.vz=0;UtilityAI.resetPoliceUnitAi(u);u._driverInside=true;u._tooFarFromCar=false;u.dismounted=false;u.crewCount=rollPoliceCrewCount(state.wanted);u.officer.visible=false;c.mesh.position.set(c.x,0,c.z);}return;}
      if(u.dead){u.respawnTimer-=dt;if(u.respawnTimer<10.5 && u.officer)u.officer.visible=false;if(u.respawnTimer<=0){u.dead=false;u.hp=u.maxHp;UtilityAI.resetPoliceUnitAi(u);u.dismounted=false;u._driverInside=true;u._tooFarFromCar=false;u.crewCount=rollPoliceCrewCount(state.wanted);u.officer.visible=false;u.officer.rotation.x=0;u.officer.position.y=0;}return;}
      if(state.inVehicle===c){ c._stolenByPlayer=true; u.dismounted=false; u._driverInside=false; u._tooFarFromCar=false; u.officer.visible=false; if(c.redBar)c.redBar.material.color.setHex(0x334155); if(c.blueBar)c.blueBar.material.color.setHex(0x334155); return; }
      if(c._stolenByPlayer){ u.dismounted=false; u._driverInside=false; u.officer.visible=false; if(c.redBar)c.redBar.material.color.setHex(0x334155); if(c.blueBar)c.blueBar.material.color.setHex(0x334155); return; }
      if(state.wanted===0){
        if(c.redBar)c.redBar.material.color.setHex(0x334155);
        if(c.blueBar)c.blueBar.material.color.setHex(0x334155);
        if(u.dismounted && !u.dead){
          // Return dismounted officer back to their cruiser and drive away
          const rdx=c.x-u.ox, rdz=c.z-u.oz, rd=Math.hypot(rdx,rdz);
          if(rd>2.6){
            const rSpd=4.6;
            const rCol=resolveCol(u.ox+(rdx/rd)*rSpd*dt, u.oz+(rdz/rd)*rSpd*dt, 0.5, 0);
            u.ox=rCol.x; u.oz=rCol.z;
            u.officer.visible=true;
            u.officer.position.set(u.ox, getGroundHeight(u.ox, u.oz, 0), u.oz);
            u.officer.rotation.y=Math.atan2(-rdx,-rdz);
            applyWalkRig(u.officer.userData, totT*7.0, 0.85, totT);
          } else {
            u.dismounted=false; u._driverInside=true; u._tooFarFromCar=false; u.officer.visible=false;
            _setCarDoorTarget(c, -1, 0);
          }
        } else {
          u.dismounted=false; u._driverInside=true; u._tooFarFromCar=false; u.officer.visible=false;
        }
        return;
      }
      if(!c.dead){const flash=Math.sin(totT*18)>0; if(c.redBar)c.redBar.material.color.setHex(flash?0xff1111:0x330000); if(c.blueBar)c.blueBar.material.color.setHex(!flash?0x2288ff:0x001133);}
      const dx=state.x-c.x,dz=state.z-c.z,dist=Math.hypot(dx,dz);
      // Living police update ONLY their own personal vision state (and broadcast via PoliceRadioSystem!)
      UtilityAI.PoliceRadioSystem.ensureUnitRegistered(u, 'patrol');
      if(!state.dead && dist < 78 && hasLineOfSight(u.dismounted ? u.ox : c.x, u.dismounted ? u.oz : c.z, state.x, state.z, 1.35)){
        UtilityAI.CrimeSystem.notifyPoliceVisual(state.x, state.z, u, { reporterKind: 'patrol' });
      } else if (u._hasVisual && (totT - (u._lastSeenT || -999)) >= UtilityAI.CFG.radio.visualFreshSec) {
        UtilityAI.CrimeSystem.notifyPoliceLostVisual(u, { reporterKind: 'patrol' });
      }
      // No close spawn near player — cruisers drive from map edges
      const playerVeh = state.inVehicle;
      const playerStopped = playerVeh ? (playerVeh.speed < 2.2) : (currentPlayerSpeed < 2.2);
      const dismountDist = u.dismounted ? 120 : 14.5;
      const officerCarDist = Math.hypot((u.ox || c.x) - c.x, (u.oz || c.z) - c.z);
      if (u.dismounted && officerCarDist > 25) u._tooFarFromCar = true;
      // If wanted chase moves far away while officer is on foot, officer runs back to cruiser to resume driving!
      if (u.dismounted && dist > 38 && playerVeh) {
        const rdx=c.x-u.ox, rdz=c.z-u.oz, rd=Math.hypot(rdx,rdz);
        if (rd > 2.6) {
          const rSpd=5.2;
          const rCol=resolveCol(u.ox+(rdx/rd)*rSpd*dt, u.oz+(rdz/rd)*rSpd*dt, 0.5, 0);
          u.ox=rCol.x; u.oz=rCol.z;
          u.officer.visible=true;
          u.officer.position.set(u.ox, getGroundHeight(u.ox, u.oz, 0), u.oz);
          u.officer.rotation.y=Math.atan2(-rdx,-rdz);
          applyWalkRig(u.officer.userData, totT*7.5, 0.9, totT);
          return;
        } else {
          u.dismounted=false; u._driverInside=true; u._tooFarFromCar=false; u.officer.visible=false;
          _setCarDoorTarget(c, -1, 0);
        }
      }

      // No ghost cars: once officer dismounts (_driverInside = false), car stays parked & officer stays on foot!
      if((!playerVeh && (dist < dismountDist || u.dismounted)) || u._tooFarFromCar || u._driverInside === false){
        c.vx *= Math.max(0, 1 - dt * 7.5);
        c.vz *= Math.max(0, 1 - dt * 7.5);
        const stopCol = resolveCol(c.x + c.vx * dt, c.z + c.vz * dt, 1.8, 0);
        c.x = stopCol.x; c.z = stopCol.z;
        c.mesh.position.set(c.x, getGroundHeight(c.x, c.z, c.y || 0), c.z);
        c.mesh.rotation.y = c.yaw;
        if(c.blMat && c.blMat.color) c.blMat.color.setHex(0xff1e1e);
        if(!u.dismounted){
          u.dismounted = true;
          u._driverInside = false; // Driver exited — vehicle cannot drive itself!
          u._doorAnim = 0.65; // Realistic door opening on vehicle exit
          u.officer.visible = true;
          u.ox = c.x + Math.cos(c.yaw) * 1.65; u.oz = c.z - Math.sin(c.yaw) * 1.65;
          _setCarDoorTarget(c, -1, 0.95);
          // Start immediately behind the patrol car shooting at the player for a few seconds
          const carCov = (window.UtilityAI && UtilityAI.getVehicleCoverSpot) ? UtilityAI.getVehicleCoverSpot(c, state.x, state.z) : null;
          if(carCov){
            u._cover = carCov;
            u._aiState = 'peek';
            u._peekTimer = 1.8 + Math.random() * 0.9;
            u._carCoverHold = 4.0 + Math.random() * 1.5;
            u._coverSearchCd = u._carCoverHold;
            u.shootCd = 0.15;
          }
        }
        if(u._doorAnim > 0){
          u._doorAnim -= dt;
          const outT = 1 - Math.max(0, u._doorAnim / 0.65);
          u.ox = c.x + Math.cos(c.yaw) * (1.45 + outT * 0.95);
          u.oz = c.z - Math.sin(c.yaw) * (1.45 + outT * 0.95);
          u.officer.position.set(u.ox, getGroundHeight(u.ox, u.oz, 0), u.oz);
          u.officer.rotation.y = c.yaw;
          applyWalkRig(u.officer.userData, totT * 5.0, 0.35, totT, { seated: outT < 0.35 });
          return;
        }
        u.officer.visible = true;
        initAiTraits(u, 'police');
        const lethal = shouldPoliceShootPlayer(u);
        if(u._hitReact>0) u._hitReact = Math.max(0, u._hitReact - dt*4);
        if(u._recoil>0) u._recoil = Math.max(0, u._recoil - dt*6);
        const odx = state.x - u.ox, odz = state.z - u.oz, od = Math.hypot(odx, odz);
        let pSpd = 0, ptac = null;
        if(lethal){
          ptac = stepTacticalAi(u, u.ox, u.oz, u.officer, policeUnits, true, 'police', 'pistol', dt, totT);
          u.ox = ptac.x; u.oz = ptac.z; pSpd = ptac.spd;
          if(u._aiState === 'idle' && od > 7.5){
            const oCol = resolveCol(u.ox + (odx / od) * 5.2 * dt, u.oz + (odz / od) * 5.2 * dt, 0.5, 0);
            u.ox = oCol.x; u.oz = oCol.z; pSpd = 5.2;
            u.officer.rotation.y = Math.atan2(-odx, -odz);
          }
        } else {
          // 1-2 stars (and low temper): officer runs to arrest without shooting
          if(od > 1.85){
            const oCol = resolveCol(u.ox + (odx / od) * 5.4 * dt, u.oz + (odz / od) * 5.4 * dt, 0.5, 0);
            u.ox = oCol.x; u.oz = oCol.z; pSpd = 5.4;
          }
          u.officer.rotation.y = Math.atan2(-odx, -odz);
        }
        u.officer.position.set(u.ox, getGroundHeight(u.ox, u.oz, 0), u.oz);
        attachAiWeaponProp(u.officer, 'pistol');
        _setCarDoorTarget(c, -1, 0.95);
        const pAim = lethal && ptac ? ptac.aiming : false;
        const pStance = lethal && ptac ? ptac.stance : 'stand';
        applyWalkRig(u.officer.userData, totT * 7.5, pSpd > 0 ? 0.85 : 0.08, totT, { weaponType: lethal ? 'pistol' : null, aiming: pAim, hitReact: u._hitReact || 0 });
        if(lethal && u.officer.visible && od < 120 && u.officer.userData && u.officer.userData.pelvis){
          if(!u._rfState) u._rfState = { ready:0, hold:0, stance:'stand', trans:0, y:null, tx:0, legs:null };
          applyRiflePose(u.officer, u.officer.userData._aiWpProp, 'pistol', u._rfState, dt, {
            stance: pStance, spd: pSpd, vy: 0, pitch: 0, aiming: pAim, recoilAnim: u._recoil || 0, phase: totT * 7.5, t: totT
          });
        }
        u.shootCd -= dt;
        if(lethal && ptac && u.shootCd <= 0 && ptac.wantShoot && od < 78){ u.officer.rotation.y = Math.atan2(-odx, -odz);
          u.shootCd = Math.max(0.68, 1.18 - ((u.temper || 5) - 1) * 0.045);
          u._recoil = 1;
          const acc = _fighterAccMult(u.fighter) * (ptac.blindFire ? 0.1 : 1.0);
          const pVehBlk = isShotBlockedByVehicle(u.ox, u.oz, state.x, state.z, u.carObj);
          const hitP = !pVehBlk && ptac.los && _enemyHitRoll(od, 78, acc);
          const pTgt = pVehBlk ? new THREE.Vector3(pVehBlk.x, pVehBlk.y, pVehBlk.z) : new THREE.Vector3(state.x, state.y + 1.2, state.z);
          if(!hitP && !pVehBlk) pTgt.add(_missOffset(od, ptac.blindFire ? 3.0 : 1.0));
          const pMuzY = pStance === 'crouch' ? 1.05 : 1.4;
          spawnTracer(new THREE.Vector3(u.ox, pMuzY, u.oz), pTgt, 0xfde047);
          if(pVehBlk) emitSmoke(pVehBlk.x, pVehBlk.y, pVehBlk.z, 0xd1d5db);
          UtilityAI.notifyGunfire(u.ox, u.oz, 'police', UtilityAI.CFG.gunfireHearRadius, u);
          if(hitP) damagePlayer(8);
        }
        if(od < 2.2 && !playerVeh){ AI.arrest += dt; if(AI.arrest > 2.5){ damagePlayer(999, true); AI.arrest = 0; } }
        return;
      }

      u.dismounted = false; u.officer.visible = false; if(!state.vehDoorAnim || state.vehDoorAnim.car !== c) _setCarDoorTarget(c, -1, 0);

      // Post-collision recovery: lose steering control, skid/spin briefly & slow down so player can evade!
      if(u._stunTimer && u._stunTimer > 0){
        u._stunTimer = Math.max(0, u._stunTimer - dt);
        c.yaw += (u._spinVel || 0) * dt;
        u._spinVel = (u._spinVel || 0) * Math.exp(-dt * 2.8);
        c.vx *= Math.exp(-dt * 2.2);
        c.vz *= Math.exp(-dt * 2.2);
        if(c.blMat && c.blMat.color) c.blMat.color.setHex(0xff1e1e);
        const sCol = resolveCol(c.x + c.vx * dt, c.z + c.vz * dt, 1.8, 0);
        c.x = sCol.x; c.z = sCol.z;
        if(sCol.hit){ c.vx *= -0.3; c.vz *= -0.3; u._spinVel *= -0.5; }
        c.mesh.position.set(c.x, getGroundHeight(c.x, c.z, c.y || 0), c.z);
        c.mesh.rotation.y = c.yaw;
        const sSpd = Math.hypot(c.vx, c.vz);
        c.wheels.forEach(w => w.children[0].rotation.x -= sSpd * dt * 2.2);
        if(sSpd > 2.5 && Math.random() < 0.35) emitSmoke(c.x, (c.y || 0) + 0.5, c.z, 0xe2e8f0);
        return;
      }

      // NO group wallhack: each cruiser uses ONLY its own LOS or delayed/decaying radio report LKP!
      const _pTgt = UtilityAI.CrimeSystem.getPoliceTarget(u);
      let goalX = _pTgt.x, goalZ = _pTgt.z;
      const distToLkp = Math.hypot(goalX - c.x, goalZ - c.z);
      const role = u._tacticalRole || 'pursue';
      if(!_pTgt.hasVisual && _pTgt.searching){
        // Predict escape slightly based on decayed direction & speed from radio report
        if ((_pTgt.estSpeed || 0) > 1.5 && (_pTgt.reliability || 0) > 0.25) {
          const predDist = Math.min(28, (_pTgt.estSpeed || 0) * 1.4);
          goalX += (_pTgt.dirX || 0) * predDist;
          goalZ += (_pTgt.dirZ || 0) * predDist;
        }
        // Divide search zones among units so cruisers spread out instead of clumping
        const sRad = Math.min(58, Math.max(14, _pTgt.searchRadius || 18));
        if(distToLkp < sRad + 10){
          if(!u._radioArrivedReported){
            u._radioArrivedReported = true;
            if (typeof pushRadioFeed === 'function' && u._callsign) {
              pushRadioFeed(u._callsign + ': On scene, starting search.', 'search');
            }
          }
          const sAng = (u._searchSectorAngle || 0) + totT * 0.36;
          goalX += Math.cos(sAng) * sRad * 0.72;
          goalZ += Math.sin(sAng) * sRad * 0.72;
        }
      } else if(_pTgt.hasVisual && playerVeh && !playerStopped && dist > 12){
        // Tactical roles during active pursuit: pursue / intercept ahead / flank offset
        const leadT = role === 'intercept' ? Math.min(1.65, dist / 22) : Math.min(0.85, dist / 30);
        goalX += (playerVeh.vx || 0) * leadT;
        goalZ += (playerVeh.vz || 0) * leadT;
        if (role === 'flank' && dist > 20) {
          const fAng = Math.atan2(-(playerVeh.vx || 0), -(playerVeh.vz || 0)) + Math.PI * 0.45;
          goalX += Math.sin(fAng) * 14;
          goalZ += Math.cos(fAng) * 14;
        }
      }

      // Road-network pathfinding for distant chases so cruisers don't drive straight through buildings!
      let aimX = goalX, aimZ = goalZ;
      const goalDist = Math.hypot(goalX - c.x, goalZ - c.z);
      if (goalDist > 34) {
        const needNewRoute = !u._roadRoute || (totT - (u._roadRouteT || -999)) > 2.8 || (u._roadRouteIdx >= (u._roadRoute ? u._roadRoute.length : 0));
        if (needNewRoute) {
          u._roadRoute = UtilityAI.findPoliceRoadRoute(c.x, c.z, goalX, goalZ);
          u._roadRouteIdx = 0;
          u._roadRouteT = totT;
        }
        if (u._roadRoute && u._roadRoute.length > 0) {
          while (u._roadRouteIdx < u._roadRoute.length - 1 &&
                 Math.hypot(u._roadRoute[u._roadRouteIdx].x - c.x, u._roadRoute[u._roadRouteIdx].z - c.z) < 16) {
            u._roadRouteIdx++;
          }
          const wp = u._roadRoute[Math.min(u._roadRouteIdx, u._roadRoute.length - 1)];
          aimX = wp.x; aimZ = wp.z;
        }
      }
      const adx = aimX - c.x, adz = aimZ - c.z;
      const weave = (dist > 28 && !playerStopped && _pTgt.hasVisual) ? Math.sin(totT * 1.1 + u.weaveSeed) * 0.12 : 0;
      const desiredYaw = Math.atan2(-adx, -adz) + weave;
      let diff = desiredYaw - c.yaw; while(diff > Math.PI) diff -= Math.PI * 2; while(diff < -Math.PI) diff += Math.PI * 2;
      const turnRate = (Math.abs(diff) > 0.9 || dist < 16) ? 5.6 : 3.8;
      c.yaw += diff * Math.min(1, dt * turnRate);

      // Speed control: stop/brake smoothly instead of orbiting!
      const maxChaseSpd = Math.min(24, 11 + state.wanted * 2.3);
      let targetSpd = maxChaseSpd;
      if(!playerVeh){
        targetSpd = (dist < 22) ? Math.max(4.5, (dist - 10) * 1.4) : Math.min(21, maxChaseSpd);
      } else if(playerStopped){
        if(dist < 5.6) targetSpd = 0;
        else if(dist < 16) targetSpd = Math.max(2.5, (dist - 5.2) * 1.5);
        else targetSpd = Math.min(22, maxChaseSpd);
      } else if(Math.abs(diff) > 1.25){
        // Slow down sharply to execute a tight U-turn instead of wide circling
        targetSpd = 6.0;
      } else if(Math.abs(diff) > 0.65){
        targetSpd = maxChaseSpd * 0.58;
      }

      const accelLerp = (targetSpd < Math.hypot(c.vx, c.vz)) ? 4.8 : 0.78;
      c.vx += (-Math.sin(c.yaw) * targetSpd - c.vx) * Math.min(1, dt * accelLerp);
      c.vz += (-Math.cos(c.yaw) * targetSpd - c.vz) * Math.min(1, dt * accelLerp);
      if(c.blMat && c.blMat.color) c.blMat.color.setHex(targetSpd < 4 ? 0xff1e1e : 0x7f1d1d);

      const col = resolveCol(c.x + c.vx * dt, c.z + c.vz * dt, 1.8, 0);
      if(col.hit){
        c.x = col.x; c.z = col.z;
        const steerSign = (diff >= 0) ? 1 : -1;
        c.yaw += steerSign * 1.1;
        c.vx *= -0.25; c.vz *= -0.25;
        u._roadRoute = null; // replan route when blocked
      } else {
        c.x = col.x; c.z = col.z;
      }

      // Solid separation & Newtonian ramming impact with cooldown (no 20x/sec spam!)
      if(playerVeh && dist > 0.001 && dist < 4.6){
        const nxP = dx / dist, nzP = dz / dist;
        const overlap = 4.6 - dist;
        c.x -= nxP * overlap * 0.92;
        c.z -= nzP * overlap * 0.92;
        const impactSpd = Math.hypot(c.vx - (playerVeh.vx || 0), c.vz - (playerVeh.vz || 0));
        if(now >= (u._ramCd || 0) && impactSpd > 5.0){
          u._ramCd = now + 2200; // 2.2s cooldown before the cruiser can ram again
          const mCop = (c.spec.mass || 1700) * 1.35;
          const mPl = (playerVeh.spec.mass || 1450) * 1.35;
          const copRatio = Math.min(0.85, Math.max(0.25, mPl / (mPl + mCop)));
          const plRatio = 1 - copRatio;
          // Transfer force to player (unless tank)
          if(playerVeh.vehType !== 'tank'){
            playerVeh.hp -= Math.min(18, impactSpd * 0.65);
            playerVeh.vx = (playerVeh.vx || 0) + nxP * Math.min(7.5, impactSpd * 0.45 * plRatio);
            playerVeh.vz = (playerVeh.vz || 0) + nzP * Math.min(7.5, impactSpd * 0.45 * plRatio);
            if(playerVeh.hp <= 0) explodeVehicle(playerVeh);
          }
          // Equal & opposite recoil + brief loss of control & slowdown on the ramming police cruiser!
          const recoil = Math.min(12.0, Math.max(3.5, impactSpd * (0.55 + copRatio * 0.65)));
          c.vx = -nxP * recoil;
          c.vz = -nzP * recoil;
          c.hp -= Math.min(26, impactSpd * (0.7 + copRatio * 0.9));
          u._stunTimer = Math.min(1.85, 0.85 + impactSpd * 0.032 + copRatio * 0.35);
          u._spinVel = (Math.random() < 0.5 ? -1 : 1) * Math.min(2.6, 0.85 + impactSpd * 0.075);
          emitSmoke((c.x + playerVeh.x) * 0.5, (c.y || 0) + 1.0, (c.z + playerVeh.z) * 0.5, 0xfbbf24);
          AudioSys.impact(Math.min(0.4, impactSpd * 0.016));
          state.shakeAmp = Math.max(state.shakeAmp, Math.min(0.24, impactSpd * 0.01));
          if(c.hp <= 0) explodeVehicle(c);
        } else {
          // Already on cooldown or gentle touch: damp velocity & slide off without spamming damage
          c.vx *= 0.35; c.vz *= 0.35;
        }
      } else if(!playerVeh && dist < 3.2){
        damagePlayer(18 * dt);
        AI.arrest += dt;
        if(AI.arrest > 2.5){ damagePlayer(999, true); AI.arrest = 0; }
        c.vx *= 0.2; c.vz *= 0.2;
      }

      c.mesh.position.set(c.x, getGroundHeight(c.x, c.z, c.y || 0), c.z);
      c.mesh.rotation.y = c.yaw;
      const curSpdPol = Math.hypot(c.vx, c.vz);
      c.wheels.forEach(w => w.children[0].rotation.x -= curSpdPol * dt * 2.2);
    });

    barricadeOfficers.forEach(u=>{
      if(u.dead){u.respawnTimer-=dt;if(u.respawnTimer<12.5 && u.officer)u.officer.visible=false;if(u.respawnTimer<=0){u.dead=false;u.hp=u.maxHp;UtilityAI.resetBarricadeOfficerAi(u);if(u.officer)u.officer.visible=true;u.officer.rotation.x=0;u.officer.position.y=0;}return;}
      initAiTraits(u, 'barricade');
      const btac = stepTacticalAi(u, u.x, u.z, u.officer, barricadeOfficers, false, 'barricade', 'rifle', dt, totT);
      u.x = btac.x; u.z = btac.z; u.officer.position.set(u.x, getGroundHeight(u.x, u.z, 0), u.z);
      const d = btac.d;
      if(btac.wantGrenade && spawnAiGrenade(u.x, 1.35, u.z, state.x, state.z, u.fighter, u.courage)){ u.grenades--; u._grenCd=9; u._suppressed=0; }
      u.shootCd -= dt;
      if(state.wanted>0 && btac.wantShoot && u.shootCd<=0){ u.officer.rotation.y = Math.atan2(-(state.x-u.x), -(state.z-u.z));
        const _bTem = Math.max(0.72, 1.12 - ((u.temper || 5) - 1) * 0.035); u.shootCd = (btac.wpKind==='shotgun' ? 1.25 : 1.05) * _bTem; u._recoil=1;
        const acc = _fighterAccMult(u.fighter) * (btac.blindFire ? 0.1 : 1.0);
        const bMuzY = btac.stance==='prone'?0.52:(btac.stance==='crouch'?1.05:1.4);
        const pellets = btac.wpKind==='shotgun' ? 4 : 1;
        for(let pi=0;pi<pellets;pi++){
          const bVehBlk = isShotBlockedByVehicle(u.x, u.z, state.x, state.z, null);
          const hitB = !bVehBlk && btac.los && _enemyHitRoll(d, btac.wpKind==='shotgun'?35:80, acc);
          const bTgt = bVehBlk ? new THREE.Vector3(bVehBlk.x, bVehBlk.y, bVehBlk.z) : new THREE.Vector3(state.x,state.y+1.2,state.z);
          if(!hitB && !bVehBlk) bTgt.add(_missOffset(d, btac.blindFire?3.0:(btac.wpKind==='shotgun'?2.2:1.0)));
          spawnTracer(new THREE.Vector3(u.x,bMuzY,u.z),bTgt,btac.wpKind==='shotgun'?0xfb923c:0x60a5fa);
          if(bVehBlk && pi===0) emitSmoke(bVehBlk.x, bVehBlk.y, bVehBlk.z, 0xd1d5db);
          UtilityAI.notifyGunfire(u.x, u.z, 'barricade', UtilityAI.CFG.gunfireHearRadius, u);
          if(hitB) damagePlayer(btac.wpKind==='shotgun'?4:(state.inVehicle?4:9));
        }
      }
      if(u._recoil>0) u._recoil=Math.max(0,u._recoil-dt*6);
      if(u.officer.userData&&u.officer.userData.pelvis){attachAiWeaponProp(u.officer,'rifle');if(u._hitReact>0)u._hitReact=Math.max(0,u._hitReact-dt*4);applyWalkRig(u.officer.userData,totT*(btac.spd>0?8.5:2.2),btac.spd>0?0.8:0.06,totT,{weaponType:btac.wpKind,aiming:btac.aiming,hitReact:u._hitReact||0});if(u.officer.visible&&d<120){if(!u._rfState)u._rfState={ready:0,hold:0,stance:'stand',trans:0,y:null,tx:0,legs:null};applyRiflePose(u.officer,u.officer.userData._aiWpProp,btac.wpKind,u._rfState,dt,{stance:btac.stance,spd:btac.spd,vy:0,pitch:0,aiming:btac.aiming,recoilAnim:u._recoil||0,phase:totT*8.5,t:totT});}}
    });

    window._vhAiFrame = ((window._vhAiFrame || 0) + 1) & 1023;
    const _aiFrame = window._vhAiFrame;
    let _activeCafeCount = 0;
    for (let _ci = 0; _ci < npcs.length; _ci++) {
      const _co = npcs[_ci];
      if (_co && !_co.dead && _co.state === 'CAFE_VISIT') _activeCafeCount++;
    }
    if (typeof updateCafeWorkerBehavior === 'function') updateCafeWorkerBehavior(dt, totT);
    if (typeof updateCafeBossEvent === 'function') updateCafeBossEvent(dt, totT);
    if (typeof updateBrinksCollector === 'function') updateBrinksCollector(dt, totT);
    npcs.forEach((n, _npcIdx)=>{
      if(n.dead){
        n.respawnTimer-=dt;
        if(n.respawnTimer<14.0 && n.mesh){ scene.remove(n.mesh); n.mesh=null; }
        if(n.respawnTimer<=0){
          const deadX=n.x, deadZ=n.z;
          let rx=deadX+90, rz=deadZ;
          for(let tries=0; tries<40; tries++){
            const ang=Math.random()*Math.PI*2;
            const rad=78+Math.random()*95;
            const candX=Math.max(-200,Math.min(200,deadX+Math.cos(ang)*rad));
            const candZ=Math.max(-200,Math.min(200,deadZ+Math.sin(ang)*rad));
            const safe=resolveCol(candX,candZ,1.2,0);
            if(Math.hypot(safe.x-deadX,safe.z-deadZ)>=75 && !_isSpawnOnRoad(safe.x,safe.z) && !safe.hit){
              rx=safe.x; rz=safe.z; break;
            }
            if(tries===39 && Math.hypot(safe.x-deadX,safe.z-deadZ)>=75){ rx=safe.x; rz=safe.z; }
          }
          if(n.mesh){ scene.remove(n.mesh); n.mesh=null; }
          const newMesh=n.isChild
            ? createRandomPersonMesh({ skirt:false, beard:false, hasShades:Math.random()<0.25, heightScale:0.5 })
            : createRandomPersonMesh();
          newMesh.position.set(rx,0,rz);
          scene.add(newMesh);
          n.mesh=newMesh;
          if(n.familyShoeColor!=null){ _setPersonShoeColor(newMesh, n.familyShoeColor); }
          const newShirt=(newMesh.userData && newMesh.userData.config) ? newMesh.userData.config.shirtHex : n.tpl.shirt;
          const pa=Math.random()*Math.PI*2, plen=8+Math.random()*18;
          n.tpl={
            ...n.tpl,
            name: (n.tpl && n.tpl.role==='City Resident') ? CIV_NAMES[Math.floor(Math.random()*CIV_NAMES.length)] : n.tpl.name,
            shirt: newShirt,
            pos:[rx,rz],
            path:[[rx,rz],[rx+Math.cos(pa)*plen,rz+Math.sin(pa)*plen],[rx-Math.sin(pa)*plen,rz+Math.cos(pa)*plen]]
          };
          n.x=rx; n.z=rz; n.y=0; n.targetIdx=1;
          n.dead=false; n.hp=n.maxHp; n.stun=0; n.down=false;
          n.state='PATROL';
          n._hadCoffee=false; n._cafeCd=0; n._orderAccepted=false; n._cafeOrder=null; n._lastOrderMsg=null;
          n._leaveTarget=null; n._isCafeSwapIncoming=false; n._navLock=null; n._evacuateCafe=false;
          n.joy=0.45+Math.random()*0.35;
          UtilityAI.resetCivilianAi(n);
        }
        return;
      }
      if(n.stun>0){ n.stun-=dt; const r=n.mesh.userData; applyWalkRig(r,n.phase,0,totT); const k=Math.min(1,n.stun*2.5);
        if(n.down&&n.stun>0.4){ n.mesh.rotation.x+=(Math.PI/2-n.mesh.rotation.x)*Math.min(1,dt*12); n.mesh.position.y=0.22; }
        else { n.mesh.rotation.x*=Math.max(0,1-dt*9); n.mesh.position.y=0; if(n.hitKind==='upper'){r.neck.rotation.x=0.7*k;r.torso.rotation.x=0.3*k;} else if(n.hitKind==='hook'){r.neck.rotation.y=0.9*k*n.hitSide;r.torso.rotation.z=0.25*k*n.hitSide;} else {r.neck.rotation.x=0.45*k;r.torso.rotation.x=0.22*k;} }
        if(n.stun<=0){ n.stun=0; n.down=false; n.mesh.rotation.x=0; n.mesh.position.y=0; r.neck.rotation.set(0,0,0); } return; }
      initAiTraits(n,'npc');
      n._underFire = Math.max(0, (n._underFire || 0) - dt);
      n._coverSearchCd = Math.max(0, (n._coverSearchCd || 0) - dt);
      n._climbCd = Math.max(0, (n._climbCd || 0) - dt);
      // Active climb / jump-over vehicle maneuver
      if (n._carClimb) {
        const cl = n._carClimb;
        const v = cl.veh;
        const vSpd = (v && !v.dead) ? Math.hypot(v.vx || 0, v.vz || 0) : 0;
        if (!v || v.dead || vSpd > 5.5) {
          n._carClimb = null;
          n._climbCd = 1.6;
        } else {
          cl.progress = Math.min(1, cl.progress + dt / cl.duration);
          const t = cl.progress;
          const cx = cl.startX + (cl.exitX - cl.startX) * t;
          const cz = cl.startZ + (cl.exitZ - cl.startZ) * t;
          const wallSafe = resolveCol(cx, cz, 0.42, n.y || 0);
          n.x = wallSafe.x;
          n.z = wallSafe.z;
          const surfY = getVehicleSurfaceHeightAt(n.x, n.z, v);
          const jumpArc = Math.sin(t * Math.PI) * 0.42;
          const targetY = surfY !== null ? (surfY + (t < 0.22 || t > 0.78 ? jumpArc : 0.03)) : (jumpArc * 0.9);
          n.y = (n.y || 0) + (targetY - (n.y || 0)) * Math.min(1, dt * 18);
          n.mesh.position.set(n.x, n.y, n.z);
          n.mesh.rotation.y = Math.atan2(-cl.dirX, -cl.dirZ);
          n.phase += dt * 9.5;
          if (n.mesh.visible) {
            applyWalkRig(n.mesh.userData, n.phase, 0.85, totT, { carClimb: true, climbT: t });
          }
          if (t >= 1) {
            n._carClimb = null;
            n._climbCd = 2.6;
            n.y = 0;
            n.mesh.position.y = 0;
          }
          return;
        }
      }
      // Gravity settle if returning from climbing over a vehicle
      if ((n.y || 0) > 0) {
        n.y = Math.max(0, n.y - dt * 9.5);
        n.mesh.position.y = n.y;
      }
      if (n._underFire <= 0) n._suppressed = Math.max(0, (n._suppressed || 0) - dt * 0.65);
      const _ndx = state.x - n.x, _ndz = state.z - n.z;
      const _nd2 = _ndx * _ndx + _ndz * _ndz;
      // Visible to every state below (were scoped inside the eval block and crashed the frame)
      const _nd0 = Math.sqrt(_nd2);
      let _losC;
      const _nLos = () => _losC ?? (_losC = !state.dead && _nd2 < 4225 && hasLineOfSight(n.x, n.z, state.x, state.z, 1.3));
      const _inCafeTrip = (n.state === 'CAFE_VISIT' || n.state === 'CAFE_LINGER' || n.state === 'CAFE_LEAVE');
      const _inCombatState = (n.state === 'FIGHT' || n.state === 'FLEE' || n.state === 'SEEK_COVER' || n.state === 'CALL_POLICE' || n.state === 'PROTECT_FAMILY' || n.state === 'ASSIST_POLICE' || n.state === 'ROGUE_ATTACK');
      const _hpDropped = (n._lastEvalHp !== undefined && n.hp !== undefined && n.hp < n._lastEvalHp);
      n._lastEvalHp = n.hp;
      if (n._threatX != null) {
        n._threatAge = n._underFire > 0 ? 0 : (n._threatAge || 0) + dt;
        if (n._threatAge > 6.5) { n._threatX = n._threatZ = null; n._cover = null; n._threatAge = 0; }
      }
      const _hasDanger = (n._underFire > 0 || n._threatX != null || n._fearSource != null || (state.wanted > 0 && _nd2 < 4225));
      const _urgentEvent = (_hpDropped || _hasDanger || _inCombatState);
      if (n._planLockT === undefined) n._planLockT = Math.random() * 3.0;
      else n._planLockT = Math.max(0, n._planLockT - dt);

      // 3-tier AI LOD: near=full, mid=staggered (1/4), far=low-freq check (1/32), urgent events wake immediately!
      const _isFarSleep = (_nd2 > 12100 && !_urgentEvent && !_inCafeTrip);
      const _isFarWakeTick = ((_aiFrame + _npcIdx) & 31) === 0;
      const _isMidStagger = (_nd2 > 2025 && !_urgentEvent);
      const _isMyTurn = ((_aiFrame + _npcIdx) & 3) === 0;
      const _needEval = _urgentEvent || (_isFarSleep ? _isFarWakeTick : (n._planLockT <= 0 && (!_isMidStagger || _isMyTurn)));

      if (_needEval) {
        const _nHpR = (n.maxHp && n.hp !== undefined) ? (n.hp / n.maxHp) : 1;
        const _nAct = UtilityAI.evaluateUnit(n, n.x, n.z, 'npc', npcs, false, _nd0, _nLos(), _nHpR, Math.min(6, totT - (n._evalAt ?? (totT - dt))));
        n._evalAt = totT;
        // Lock calm plan for 3.2-6.0s so NPCs don't over-think or flutter every frame
        if (!_urgentEvent) {
          n._planLockT = 3.2 + ((_npcIdx * 0.37) % 2.8);
        } else {
          n._planLockT = 0;
        }
        // Sync legacy state field cleanly with Utility AI decision (emergencies always override; calm states respect cafe trip)
        if (_nAct === 'FIGHT' && n.state !== 'FIGHT') { n.state = 'FIGHT'; n.fleeTimer = 6; n._cafeCd = 20; }
        else if (_nAct === 'FLEE' && n.state !== 'FLEE') { n.state = 'FLEE'; n.fleeTimer = 5; n._cafeCd = 20; }
        else if (_nAct === 'SEEK_COVER') { n.state = 'SEEK_COVER'; }
        else if (_nAct === 'CALL_POLICE') { n.state = 'CALL_POLICE'; }
        else if (_nAct === 'PROTECT_FAMILY') { n.state = 'PROTECT_FAMILY'; }
        else if (_nAct === 'ASSIST_POLICE') { n.state = 'ASSIST_POLICE'; }
        else if (_nAct === 'ROGUE_ATTACK') { n.state = 'ROGUE_ATTACK'; }
        else if (!_inCafeTrip) {
          if (_nAct === 'PLAY') { n.state = 'PLAY'; }
          else if (_nAct === 'SOCIALIZE') { if ((n._socialTimer || 0) <= 0) n._socialTimer = 2.6 + Math.random() * 2.4; n.state = 'SOCIALIZE'; }
          else if (_nAct === 'LOOK_AROUND') { if ((n._lookTimer || 0) <= 0) n._lookTimer = 2.0 + Math.random() * 2.0; n.state = 'LOOK_AROUND'; }
          else if (_nAct === 'PATROL' && (n.state === 'SEEK_COVER' || n.state === 'CALL_POLICE' || n.state === 'PROTECT_FAMILY' || n.state === 'ASSIST_POLICE' || n.state === 'ROGUE_ATTACK' || n.state === 'PLAY' || n.state === 'SOCIALIZE' || n.state === 'LOOK_AROUND')) { n.state = 'PATROL'; }
        }
      }
      if (n.state === 'FLEE' && n._fearSource) { UtilityAI.spreadFearContagion(n, n.x, n.z, n._fearSource, 0.78); }
      const _prevNx = n.x, _prevNz = n.z;
    // Dynamic Joy decay & Cafe visit when patrolling NPC passes near Cafe seeking Joy
      if (n.joy === undefined) n.joy = 0.48 + Math.random() * 0.35;
      if (n._cafeCd === undefined) n._cafeCd = Math.random() * 8;
      else n._cafeCd = Math.max(0, n._cafeCd - dt);
      if (n._cafeCd <= 0 && n._hadCoffee && n.state !== 'CAFE_VISIT') {
        n._hadCoffee = false;
      }
      if (n.state === 'PATROL' && !n.isChild && ((_aiFrame + _npcIdx) & 7) === 0) {
        const _cafeDt = dt * 8;
        const _isTrainingNow = Boolean(state.cafeJob && state.cafeJob.stage === 'training');
        const _isShiftNow = Boolean(state.cafeJob && (state.cafeJob.stage === 'training' || state.cafeJob.stage === 'employed'));
        const _isSoloShift = _isShiftNow && Boolean(state.cafeJob.workerSentOff);
        const _joyDecayRate = _isShiftNow ? 0.045 : 0.024;
        n.joy = Math.max(0.05, n.joy - _cafeDt * _joyDecayRate);
        const cafeDoorOut = getCafeWorldPos(1.5, 0, 6.45);
        const _distCafe = Math.hypot(cafeDoorOut.x - n.x, cafeDoorOut.z - n.z);
        const _passingNearCafe = (_distCafe < 28);
        if (!n._hadCoffee && n._cafeCd <= 0 && (_passingNearCafe || n.joy < (_isShiftNow ? 0.92 : 0.84))) {
          // Anyone passing near the café enters unless they got Joy recently; farther NPCs use Joy-based pull
          let _shouldEnter = _passingNearCafe;
          if (!_shouldEnter) {
            let _visitProbPerSec = 0;
            if (_distCafe < 55) _visitProbPerSec = _isShiftNow ? 0.85 : 0.24;
            else if (_distCafe < 100) _visitProbPerSec = _isShiftNow ? 0.42 : 0.09;
            else if (_distCafe < 160) _visitProbPerSec = _isShiftNow ? 0.18 : 0.03;
            else _visitProbPerSec = _isShiftNow ? 0.06 : 0.008;
            _shouldEnter = (Math.random() < _visitProbPerSec * _cafeDt);
          }
          if (_shouldEnter && (_isShiftNow || _isSoloShift)) {
            let _insideNow = 0;
            for (let _ic = 0; _ic < npcs.length; _ic++) {
              const _nc = npcs[_ic];
              if (_nc && !_nc.dead && isPointInsideCafe(_nc.x, _nc.z)) _insideNow++;
            }
            if (_insideNow >= 3) _shouldEnter = false;
          }

          if (_shouldEnter) {
            if (!_isTrainingNow && !isCafeStaffed()) {
              n._cafeCd = 6;
            } else {
              const joyGain = (1.0 - n.joy);
              const roadRisk = getCafeJoyRisk(n);
              const maxActive = _isShiftNow ? 3 : 5;
              const activeCafe = _activeCafeCount;
              if (activeCafe < maxActive && (_passingNearCafe || _isTrainingNow || joyGain > roadRisk * 0.55)) {
                _activeCafeCount++;
                n.state = 'CAFE_VISIT';
                n._cafeStep = 0; // locked on café via crosswalks + perimeter waypoints
                n._cafeSlot = activeCafe % 2;
                const slotX = (activeCafe % 2 === 1) ? -2.45 : -1.65;
                n._cafePath = buildCafeEntryPath(n.x, n.z, slotX);
                n._cafeWpIdx = 0;
                n._cafeWaitTimer = 0;
                n._cafeHappyTimer = 0;
                n._cafeUnstaffedPenalized = false;
              } else {
                n._cafeCd = 3 + Math.random() * 4;
              }
            }
          }
        }
      }
      if (n._evacuateCafe) {
        // Priority 1: Sprint straight out the cafe front door before any street AI pathfinding!
        const evacTarget = (n._evacPhase === 'to_door')
          ? getCafeWorldPos(1.5, 0, 3.6)
          : getCafeWorldPos(1.5, 0, 7.2);
        const edx = evacTarget.x - n.x, edz = evacTarget.z - n.z;
        const ed = Math.hypot(edx, edz);
        if (ed < 0.75) {
          if (n._evacPhase === 'to_door') {
            n._evacPhase = 'out_door';
          } else {
            n._evacuateCafe = false;
            n._evacPhase = null;
            n._navLock = null;
          }
        } else {
          const eSpd = 6.2;
          n.x += (edx / ed) * Math.min(ed, eSpd * dt);
          n.z += (edz / ed) * Math.min(ed, eSpd * dt);
          n.mesh.position.set(n.x, n.y || 0, n.z);
          n.mesh.rotation.y = Math.atan2(-edx, -edz);
          n._curSpd = eSpd;
        }
      }
      else if (n.state === 'CAFE_VISIT') {
        const _cLoc = worldToCafeLocal(n.x, n.z);
        const _insideCafe = (_cLoc.lx >= -4.9 && _cLoc.lx <= 4.9 && _cLoc.lz >= -4.9 && _cLoc.lz <= 4.9);
        const _staffedNow = isCafeStaffed() || Boolean(state.cafeJob && state.cafeJob.stage === 'training');
        if (!_staffedNow && n._cafeStep !== 5) {
          if (_insideCafe) {
            // Entered while unstaffed: apply Joy penalty once and send back out
            if (!n._cafeUnstaffedPenalized) {
              n._cafeUnstaffedPenalized = true;
              n.joy = Math.max(0.05, (n.joy === undefined ? 0.5 : n.joy) - 0.25);
            }
            n._cafeStep = 5;
            n._cafePath = buildCafeExitPath();
            n._cafeWpIdx = 0;
            n._cafeCd = 20;
          } else {
            // Still outside -> give up on entering without penalty
            n.state = 'PATROL';
            n._cafeStep = 0;
            n._cafeCd = 12;
          }
        }
        const doorCenter = getCafeWorldPos(1.5, 0, 5.0);
        // Automatically swing the glass front door open when an NPC walks near it
        if (cafeFrontDoorRef && Math.hypot(doorCenter.x - n.x, doorCenter.z - n.z) < 2.6) {
          cafeFrontDoorRef.state.open = true;
        }
        const walkCafeTo = (tgt, spd) => {
          const dx = tgt.x - n.x, dz = tgt.z - n.z, d = Math.hypot(dx, dz);
          if (d < 0.65) { n._cafeStuckT = 0; return true; }
          const prevX = n.x, prevZ = n.z;
          const col = resolveColAndVehicles(n.x + (dx / d) * spd * dt, n.z + (dz / d) * spd * dt, 0.40, n.y || 0);
          n.x = col.x; n.z = col.z;
          const moved = Math.hypot(n.x - prevX, n.z - prevZ);
          if (moved < 0.015) {
            n._cafeStuckT = (n._cafeStuckT || 0) + dt;
            if (n._cafeStuckT > 2.2) {
              n._cafeStuckT = 0;
              // Gently nudge toward target waypoint so NPCs never stay jammed in doorway/counter
              n.x = n.x + (dx / d) * Math.min(d, 0.75);
              n.z = n.z + (dz / d) * Math.min(d, 0.75);
              n.mesh.position.set(n.x, n.y || 0, n.z);
              return true;
            }
          } else {
            n._cafeStuckT = 0;
          }
          n.mesh.position.set(n.x, n.y || 0, n.z);
          n.mesh.rotation.y = Math.atan2(-dx, -dz);
          n.phase += dt * spd * 2.1;
          if (n.mesh.visible && n.mesh.userData) applyWalkRig(n.mesh.userData, n.phase, 0.72, totT);
          return false;
        };
        if (n._cafeStep === 0) {
          // Follow exact perimeter waypoints around walls -> sidewalk -> front door -> counter
          const wp = n._cafePath && n._cafePath[n._cafeWpIdx];
          if (!wp) {
            n._cafeStep = 3;
            n._cafeWaitTimer = 0;
          } else {
            const isInside = n._cafeWpIdx >= n._cafePath.length - 3;
            if (walkCafeTo(wp, isInside ? 2.0 : 2.55)) {
              n._cafeWpIdx++;
              if (n._cafeWpIdx >= n._cafePath.length) {
                n._cafeStep = 3;
                n._cafeWaitTimer = 0;
              }
            }
          }
        } else if (n._cafeStep === 3) {
          // Standing politely in front of counter waiting for coffee
          n.mesh.rotation.y = Math.PI / 2;
          n.mesh.position.set(n.x, Math.sin(totT * 1.8 + n.phase) * 0.012, n.z);
          if (n.mesh.visible && n.mesh.userData) applyWalkRig(n.mesh.userData, 0, 0, totT);
          n._cafeWaitTimer += dt;
          // If the café worker is behind the counter: animate cup handover ONLY when player is inside the cafe!
          if (isCafeWorkerBehindCounter() && !n._hadCoffee && n._cafeWaitTimer >= 3.5) {
            if (isPlayerInsideCafe()) {
              if (!activeWorkerHandover) startWorkerHandoverAnim(n);
            } else {
              n.joy = 1.0;
              n._hadCoffee = true;
              n._cafeStep = 4;
              n._cafeHappyTimer = 1.5;
              n._cafeCd = _getCafeRepeatCooldown();
              _assignCafeLocationSwap(n);
              if (Math.hypot(state.x - CAFE_POS.x, state.z - CAFE_POS.z) <= 50 && cafeCashRegisterRef && cafeCashRegisterRef.addAmount) {
                const saleAmt = (n._cafeOrder && n._cafeOrder.price) || 12;
                try { cafeCashRegisterRef.addAmount(saleAmt); } catch(_){}
              }
            }
          } else if (n._cafeWaitTimer > 32) {
            n._cafeStep = 5;
            n._cafePath = buildCafeExitPath();
            n._cafeWpIdx = 0;
            n._cafeCd = 22;
          }
        } else if (n._cafeStep === 4) {
          // Served! Enjoying coffee briefly with high joy before heading out via front door
          n.mesh.rotation.y = Math.PI / 2;
          if (n.mesh.visible && n.mesh.userData) applyWalkRig(n.mesh.userData, 0, 0, totT);
          n._cafeHappyTimer -= dt;
          if (n._cafeHappyTimer <= 0) {
            n._cafeStep = 5;
            n._cafePath = buildCafeExitPath();
            n._cafeWpIdx = 0;
          }
        } else if (n._cafeStep === 5) {
          // Follow exact exit waypoints back out through the front door (with hard anti-stuck timeout)
          n._cafeExitTimer = (n._cafeExitTimer || 0) + dt;
          if (n._cafeExitTimer > 12) {
            const outDoor = getCafeWorldPos(1.5, 0, 7.6);
            n.x = outDoor.x; n.z = outDoor.z; n.mesh.position.set(n.x, n.y || 0, n.z);
            n._cafeExitTimer = 0; n._cafeStep = 0; n.state = 'PATROL';
            if ((n._cafeCd || 0) <= 0) n._cafeCd = 20;
            return;
          }
          const wp = n._cafePath && n._cafePath[n._cafeWpIdx];
          if (!wp) {
            n.state = 'PATROL';
            n._cafeStep = 0;
            if ((n._cafeCd || 0) <= 0) n._cafeCd = 24;
          } else if (walkCafeTo(wp, 2.2)) {
            n._cafeWpIdx++;
            if (n._cafeWpIdx >= n._cafePath.length) {
              n._cafeStep = 0;
              if (n._postCoffeeMode === 'LINGER') {
                n.state = 'CAFE_LINGER';
                n._lingerSpot = getCafeWorldPos(1.5 + (Math.random() - 0.5) * 5.0, 0, 7.2 + Math.random() * 2.2);
              } else if (n._postCoffeeMode === 'LEAVE_100M' && n._leaveTarget) {
                n.state = 'CAFE_LEAVE';
              } else {
                n.state = 'PATROL';
              }
              n._postCoffeeMode = null;
              if (!n._hadCoffee && (n._cafeCd || 0) <= 0) n._cafeCd = 24;
            }
          }
        }
      } else if (n.state === 'CAFE_LINGER') {
        n._lingerTimer = (n._lingerTimer || 0) - dt;
        const sp = n._lingerSpot || getCafeWorldPos(1.5, 0, 7.6);
        const dx = sp.x - n.x, dz = sp.z - n.z, d = Math.hypot(dx, dz);
        if (d > 0.9) {
          const mv = UtilityAI.steerContext(n, n.x, n.z, sp.x, sp.z, null, null, 1.85, dt);
          n.x = mv.x; n.z = mv.z;
          n.mesh.position.set(n.x, n.y || 0, n.z);
          n.mesh.rotation.y = Math.atan2(-mv.dirX, -mv.dirZ);
          n.phase += dt * 3.8;
          if (n.mesh.visible && n.mesh.userData) applyWalkRig(n.mesh.userData, n.phase, 0.55, totT);
        } else {
          n.mesh.position.set(n.x, Math.sin(totT * 1.6 + n.phase) * 0.01, n.z);
          if (n.mesh.visible && n.mesh.userData) applyWalkRig(n.mesh.userData, 0, 0, totT);
        }
        if (n._lingerTimer <= 0) {
          n.state = 'PATROL';
        }
      } else if (n.state === 'CAFE_LEAVE') {
        const tgt = n._leaveTarget;
        if (!tgt) {
          n.state = 'PATROL';
        } else {
          const d = Math.hypot(tgt.x - n.x, tgt.z - n.z);
          const _arriveDist = n._isCafeSwapIncoming ? 8.5 : 4.5;
          if (d < _arriveDist) {
            n.state = 'PATROL';
            n._leaveTarget = null;
            n._isCafeSwapIncoming = false;
            n._navLock = null;
          } else {
            // Walk ~100m away using 10s locked path + collision/crosswalk-aware steering
            const mv = UtilityAI.followLockedPath(n, n.x, n.z, tgt.x, tgt.z, null, null, 2.75, dt, 'normal');
            n.x = mv.x; n.z = mv.z;
            n.mesh.position.set(n.x, n.y || 0, n.z);
            n.mesh.rotation.y = Math.atan2(-mv.dirX, -mv.dirZ);
            n.phase += dt * 5.6;
            if (n.mesh.visible && n.mesh.userData) applyWalkRig(n.mesh.userData, n.phase, 0.72, totT);
          }
        }
      } else if(n.state==='FIGHT'){
        n.fleeTimer-=dt;
        const dx=state.x-n.x,dz=state.z-n.z,d=Math.max(0.1,Math.hypot(dx,dz));
        n.mesh.rotation.y=Math.atan2(-dx,-dz);
        n.punchCd=(n.punchCd||0)-dt;
        if(d>2.05 && !(n._punchAnim>0)){
          const fChSpd = (n.fighter||5)>=7 ? 5.8 : 5.1;
          const col=resolveColAndVehicles(n.x+(dx/d)*fChSpd*dt,n.z+(dz/d)*fChSpd*dt,0.5,n.y||0);
          n.x=col.x;n.z=col.z;n.mesh.position.set(n.x,n.y||0,n.z);
        } else if(n.punchCd<=0 && !(n._punchAnim>0) && !state.dead && d<=2.45){
          n.punchCd=(n.fighter||5)>=7 ? 0.78 : 0.95;
          n._punchAnim=1.0;
          n._punchDealt=false;
          n._punchSide=(n._punchSide===1?-1:1);
        }
        if(n._punchAnim>0){
          n._punchAnim=Math.max(0,n._punchAnim-dt*2.8);
          const pp=1-n._punchAnim;
          if(!n._punchDealt && pp>=0.40){
            n._punchDealt=true;
            if(!state.dead && Math.hypot(state.x-n.x,state.z-n.z)<=2.75 && !(state.inVehicle&&(state.inVehicle.vehType==='tank'||state.inVehicle.vehType==='apc'))){
              const npcDmg=(n.fighter||5)>=7?10:7;
              damagePlayer(npcDmg);
              AudioSys.hit();
              state.shakeAmp=Math.max(state.shakeAmp||0,0.09);
              emitSmoke((state.x+n.x)*0.5,(state.y||0)+1.25,(state.z+n.z)*0.5,0xfbbf24);
            }
          }
        }
        if(n.fleeTimer<=0||d>38||state.dead){ n.state='PATROL'; n._punchAnim=0; n._punchDealt=false; }
      }
      else if(n.state==='FLEE'){initAiTraits(n,'npc');n.fleeTimer-=dt;const _frp=getRealityPerception(n,n.x,n.z,false);if(_frp.courage<=3&&!_frp.facingTank&&n._freezeTimer===undefined)n._freezeTimer=0.45;if(n._freezeTimer>0){n._freezeTimer-=dt;}else{const _fxSrc=(n._fearSource&&n._fearSource.x!==undefined)?n._fearSource.x:state.x, _fzSrc=(n._fearSource&&n._fearSource.z!==undefined)?n._fearSource.z:state.z; const dx=n.x-_fxSrc,dz=n.z-_fzSrc,d=Math.max(0.1,Math.hypot(dx,dz));const smartAng=n.fighter>=6?((n._uid%2===0?1:-1)*0.48):0;const bx=dx/d,bz=dz/d,fx=bx*Math.cos(smartAng)-bz*Math.sin(smartAng),fz=bx*Math.sin(smartAng)+bz*Math.cos(smartAng);const fSpd=_frp.facingTank?8.1:(n.fighter>=7?7.4:(n.fighter<=3?5.8:6.6));const mv=UtilityAI.followLockedPath(n,n.x,n.z,n.x+fx*16,n.z+fz*16,_fxSrc,_fzSrc,fSpd,dt,'gunfire');n.x=mv.x;n.z=mv.z;n.mesh.position.set(n.x,0,n.z);n.mesh.rotation.y=Math.atan2(-mv.dirX,-mv.dirZ);}if(n.fleeTimer<=0&&!UtilityAI.isPathLocked(n)){n.state='PATROL';n._freezeTimer=undefined;}}
      else if(n.state==='PLAY' && n.isChild){
        const anchorX = (n.familyLeader && !n.familyLeader.dead) ? n.familyLeader.x : n.x;
        const anchorZ = (n.familyLeader && !n.familyLeader.dead) ? n.familyLeader.z : n.z;
        n._playAngle = (n._playAngle || 0) + dt * (1.2 + (n.joy || 0.5) * 0.9);
        const orbitR = 3.2 + (n._nearbyChildren || 0) * 0.8;
        const tx = anchorX + Math.cos(n._playAngle) * orbitR;
        const tz = anchorZ + Math.sin(n._playAngle) * orbitR;
        const dx = tx - n.x, dz = tz - n.z, d = Math.max(0.1, Math.hypot(dx, dz));
        const pSpd = 4.4 + (n.joy || 0.5) * 2.6; // Run faster when happy (also boosts fun!)
        const col = resolveColAndVehicles(n.x + (dx / d) * pSpd * dt, n.z + (dz / d) * pSpd * dt, 0.42, n.y || 0);
        n.x = col.x; n.z = col.z; n.mesh.position.set(n.x, n.y || 0, n.z);
        n.mesh.rotation.y = Math.atan2(-dx, -dz);
      }
      else if(n.state==='SOCIALIZE'){
        n._socialTimer = Math.max(0, (n._socialTimer || 0) - dt);
        if (n._socialTimer <= 0) { n._socialCd = 7 + Math.random() * 7; n.state = 'PATROL'; }
        // Find best nearby partner (prefer family members)
        let partner = null, bestScore = 999;
        for (let pi = 0; pi < npcs.length; pi++) {
          const o = npcs[pi];
          if (!o || o === n || o.dead || o.state === 'FLEE' || o.state === 'FIGHT' || o.state === 'SEEK_COVER') continue;
          const dd = Math.hypot(o.x - n.x, o.z - n.z);
          if (dd > 6.0) continue;
          const isFam = (n.familyId != null && o.familyId === n.familyId);
          const sc = isFam ? dd * 0.5 : dd;
          if (sc < bestScore) { bestScore = sc; partner = o; }
        }
        if (partner) {
          n.mesh.rotation.y = Math.atan2(-(partner.x - n.x), -(partner.z - n.z));
          // Share recent event rumor with imperfect accuracy & decayed coordinates (NEVER live player pos!)
          if (n._longTermMem && n._longTermMem.length > 0 && !n._rumorSharedThisChat) {
            n._rumorSharedThisChat = true;
            const latest = n._longTermMem[n._longTermMem.length - 1];
            if (latest && (totT - latest.ts) < 40) {
              const jitter = 10 + Math.random() * 14;
              const jAng = Math.random() * Math.PI * 2;
              UtilityAI.recordLongTermMemory(partner, {
                attackerKind: latest.attackerKind,
                eventType: latest.eventType,
                areaX: latest.areaX + Math.cos(jAng) * jitter,
                areaZ: latest.areaZ + Math.sin(jAng) * jitter,
                ts: latest.ts,
                wasInVehicle: latest.wasInVehicle,
                fleeDirX: latest.fleeDirX,
                fleeDirZ: latest.fleeDirZ,
                severity: latest.severity * 0.72,
                rumorAccuracy: Math.max(0.2, (latest.rumorAccuracy || 1.0) * 0.65),
                isRumor: true
              });
            }
          }
        }
        if (n._socialTimer <= 0) n._rumorSharedThisChat = false;
      }
      else if(n.state==='LOOK_AROUND'){
        n._lookTimer = Math.max(0, (n._lookTimer || 0) - dt);
        n.mesh.rotation.y += Math.sin(totT * 1.4 + n.id) * dt * 0.7;
        if (n._lookTimer <= 0) { n._lookCd = 7 + Math.random() * 8; n.state = 'PATROL'; }
      }
      else if(n.state==='CALL_POLICE'){
        n.mesh.rotation.y=Math.atan2(-(state.x-n.x),-(state.z-n.z));
        UtilityAI.executeCallPolice(n, 'npc', dt, (n.tpl && n.tpl.name) || 'Civilian');
      }
      else if(n.state==='ASSIST_POLICE'){
        const dx=state.x-n.x, dz=state.z-n.z, d=Math.max(0.1,Math.hypot(dx,dz));
        n.mesh.rotation.y=Math.atan2(-dx,-dz);
        if(n.armed){
          if(d>26){
            const mv=UtilityAI.steerContext(n,n.x,n.z,state.x,state.z,state.x,state.z,4.8,dt);
            n.x=mv.x; n.z=mv.z; n.mesh.position.set(n.x,0,n.z);
          }
          attachAiWeaponProp(n.mesh,'pistol');
          if(n._recoil>0) n._recoil=Math.max(0,n._recoil-dt*6);
          if(n.mesh.visible && d<120){ if(!n._rfState) n._rfState={}; applyRiflePose(n.mesh, n.mesh.userData._aiWpProp, 'pistol', n._rfState, dt, { stance:'stand', spd:d>26?4.8:0, vy:0, pitch:0, aiming:true, recoilAnim:n._recoil||0, phase:totT*7.5, t:totT }); }
          if(n._shootCd<=0 && d<55 && _nLos() && !state.dead){
            n._recoil=1;
            n._shootCd=Math.max(0.9,1.5-((n.temper||5)-1)*0.04);
            const acc=_fighterAccMult(n.fighter);
            const hitA=_enemyHitRoll(d,55,acc);
            const aTgt=new THREE.Vector3(state.x,state.y+1.2,state.z);
            if(!hitA) aTgt.add(_missOffset(d,1.4));
            spawnTracer(new THREE.Vector3(n.x,1.35,n.z),aTgt,0x22c55e);
            if(hitA) damagePlayer(5);
          }
        } else {
          // Rare unarmed hero closes in to assist police with melee
          if(d>2.1){
            const mv=UtilityAI.steerContext(n,n.x,n.z,state.x,state.z,state.x,state.z,5.6,dt);
            n.x=mv.x; n.z=mv.z; n.mesh.position.set(n.x,0,n.z);
          } else if(n._shootCd<=0 && !state.dead){
            n._shootCd=0.9;
            damagePlayer(6);
          }
        }
      }
      else if(n.state==='ROGUE_ATTACK' && n._rogueTarget){
        const rt=n._rogueTarget;
        const rtx=rt.kind==='police'?rt.ref.ox:rt.ref.x;
        const rtz=rt.kind==='police'?rt.ref.oz:rt.ref.z;
        const dx=rtx-n.x, dz=rtz-n.z, d=Math.max(0.1,Math.hypot(dx,dz));
        n.mesh.rotation.y=Math.atan2(-dx,-dz);
        attachAiWeaponProp(n.mesh,'pistol');
        if(n._recoil>0) n._recoil=Math.max(0,n._recoil-dt*6);
        if(n.mesh.visible && d<120){ if(!n._rfState) n._rfState={}; applyRiflePose(n.mesh, n.mesh.userData._aiWpProp, 'pistol', n._rfState, dt, { stance:'stand', spd:0, vy:0, pitch:0, aiming:true, recoilAnim:n._recoil||0, phase:totT*2, t:totT }); }
        if(n._shootCd<=0 && !rt.ref.dead && d<34){
          n._recoil=1;
          n._shootCd=1.05;
          const hitR=Math.random()<0.45;
          spawnTracer(new THREE.Vector3(n.x,1.35,n.z),new THREE.Vector3(rtx,1.2,rtz),0xf43f5e);
          if(hitR){
            rt.ref.hp=(rt.ref.hp||100)-16;
            if(rt.ref.hp<=0){ rt.ref.dead=true; rt.ref.respawnTimer=18; }
          }
          addWanted(1,true);
          UtilityAI.notifyGunfire(n.x,n.z,'npc',48,n);
        }
      }
      else if(n.state==='PROTECT_FAMILY' && n._uaiFamTarget){
        const ft=n._uaiFamTarget, fdx=ft.x-n.x, fdz=ft.z-n.z, fd=Math.hypot(fdx,fdz);
        const _fTx = (n._fearSource && n._fearSource.x !== undefined) ? n._fearSource.x : state.x;
        const _fTz = (n._fearSource && n._fearSource.z !== undefined) ? n._fearSource.z : state.z;
        const _dFamThreat = Math.hypot(ft.x - _fTx, ft.z - _fTz);
        const _facingTankP = !!(state.inVehicle && state.inVehicle.vehType === 'tank');

        if(ft.isDead){
          // Fallen relative: move to check on them
          if(fd>2.0){
            const mv=UtilityAI.steerContext(n,n.x,n.z,ft.x,ft.z,_fTx,_fTz,5.6,dt);
            n.x=mv.x; n.z=mv.z; n.mesh.position.set(n.x,0,n.z);
            n.mesh.rotation.y=Math.atan2(-mv.dirX,-mv.dirZ);
          } else {
            n.mesh.rotation.y=Math.atan2(-(state.x-n.x),-(state.z-n.z));
            n._checkTimer=(n._checkTimer||0)+dt;
            if(n._checkTimer>1.1 && n._checkedIds && ft.ref){ n._checkedIds.add(ft.ref._uid); n._checkTimer=0; }
          }
        } else if(!n.isChild && !_facingTankP && (_dFamThreat <= UtilityAI.CFG.familyFightDist || _nd0 <= UtilityAI.CFG.familyFightDist)){
          // Threat got too close to family -> adult members switch TOGETHER to FIGHT!
          if(n.familyId != null){
            for(let fi=0; fi<npcs.length; fi++){
              const fm = npcs[fi];
              if(!fm || fm.dead || fm.familyId !== n.familyId || fm.isChild) continue;
              if((fm.empathy === undefined ? 1 : fm.empathy) <= 0) continue;
              fm.state = 'FIGHT';
              fm.fleeTimer = 10;
              fm._attackedByPlayerT = (typeof totT === 'number') ? totT : 0;
            }
          }
          n.state = 'FIGHT';
          n.fleeTimer = 10;
        } else {
          // Stage 1: Regroup together and walk/run away from the threat toward safety!
          const ax = n.x - _fTx, az = n.z - _fTz, aLen = Math.max(0.1, Math.hypot(ax, az));
          const safeSpotX = (n.isFamilyLeader ? (n.x + (ax / aLen) * 16) : (ft.x + (ax / aLen) * 8));
          const safeSpotZ = (n.isFamilyLeader ? (n.z + (az / aLen) * 16) : (ft.z + (az / aLen) * 8));
          const gX = fd > 3.2 ? ft.x : safeSpotX;
          const gZ = fd > 3.2 ? ft.z : safeSpotZ;
          const pfSpd = n.isChild ? 6.0 : 5.4;
          const mv = UtilityAI.steerContext(n, n.x, n.z, gX, gZ, _fTx, _fTz, pfSpd, dt);
          n.x = mv.x; n.z = mv.z; n.mesh.position.set(n.x, 0, n.z);
          n.mesh.rotation.y = Math.atan2(-mv.dirX, -mv.dirZ);
        }
      }
      else if(n.state==='SEEK_COVER'){
        if(!n._cover && n._coverSearchCd<=0){
          const tx=n._threatX!==null?n._threatX:state.x, tz=n._threatZ!==null?n._threatZ:state.z;
          const cv=UtilityAI.findSmartCover(n.x,n.z,tx,tz,28,n,npcs);
          n._coverSearchCd=1.6;
          if(cv){ n._cover=cv; n._uaiCachedCover=cv; n._uaiCachedCoverT=UtilityAI.CFG.coverCacheTtl; UtilityAI.lockPath(n,n.x,n.z,cv.x,cv.z,tx,tz,'gunfire',UtilityAI.CFG.pathLockDuration,cv.path); }
        }
        if(n._cover){
          const _txC=n._threatX!==null?n._threatX:state.x, _tzC=n._threatZ!==null?n._threatZ:state.z;
          const _dCovT=Math.hypot(n._cover.x-_txC, n._cover.z-_tzC);
          const _minSafe=n.isChild?16:12;
          // Live flank/exposure check: if threat flanked cover OR is way too close, drop cover and relocate!
          if(_dCovT<_minSafe || (_nd0<_minSafe && _nLos())){
            n._cover=null; n._coverSearchCd=0.2;
          }
        }
        if(n._cover){
          const cdx=n._cover.x-n.x, cdz=n._cover.z-n.z, cd=Math.hypot(cdx,cdz);
          if(cd>1.1){
            let gx=n._cover.x, gz=n._cover.z;
            if(n._cover.path && n._cover.path.length>0){
              const pi=n._cover.pathIdx||0;
              const wp=n._cover.path[Math.min(pi,n._cover.path.length-1)];
              if(Math.hypot(wp.x-n.x,wp.z-n.z)<2.2 && pi<n._cover.path.length-1) n._cover.pathIdx=pi+1;
              const wp2=n._cover.path[Math.min(n._cover.pathIdx||0,n._cover.path.length-1)];
              gx=wp2.x; gz=wp2.z;
            }
            const mv=UtilityAI.steerContext(n,n.x,n.z,gx,gz,n._threatX,n._threatZ,6.1,dt);
            n.x=mv.x; n.z=mv.z; n.mesh.position.set(n.x,0,n.z);
            n.mesh.rotation.y=Math.atan2(-mv.dirX,-mv.dirZ);
          } else {
            n.mesh.rotation.y=Math.atan2(-(state.x-n.x),-(state.z-n.z));
          }
        } else {
          const dx=n.x-state.x, dz=n.z-state.z, d=Math.max(0.1,Math.hypot(dx,dz));
          const col=UtilityAI.steerContext(n,n.x,n.z,n.x+(dx/d)*14,n.z+(dz/d)*14,state.x,state.z,6.0,dt);
          n.x=col.x; n.z=col.z; n.mesh.position.set(n.x,n.y||0,n.z);
          n.mesh.rotation.y=Math.atan2(-dx,-dz);
        }
      }
      else if(n.familyId!=null&&n.familyLeader&&!n.familyLeader.dead&&n.familyLeader.state==='PATROL'){const fo=n.familyOffset||[1.3,-0.7],tx=n.familyLeader.x+fo[0],tz=n.familyLeader.z+fo[1],dx=tx-n.x,dz=tz-n.z,d=Math.hypot(dx,dz);if(d>0.9){const pSpd=d>4.5?3.1:2.25;const mv=UtilityAI.steerContext(n,n.x,n.z,tx,tz,null,null,pSpd,dt);n.x=mv.x;n.z=mv.z;n.mesh.position.set(n.x,0,n.z);n.mesh.rotation.y=Math.atan2(-mv.dirX,-mv.dirZ);}}
      else{const pt=n.tpl.path[n.targetIdx%n.tpl.path.length],dx=pt[0]-n.x,dz=pt[1]-n.z,d=Math.hypot(dx,dz);if(d<1.5){n.targetIdx=(n.targetIdx+1)%n.tpl.path.length;}const gpt=n.tpl.path[n.targetIdx%n.tpl.path.length];const mv=UtilityAI.followLockedPath(n,n.x,n.z,gpt[0],gpt[1],null,null,2.2,dt,'normal');n.x=mv.x;n.z=mv.z;n.mesh.position.set(n.x,0,n.z);n.mesh.rotation.y=Math.atan2(-mv.dirX,-mv.dirZ);}
      // Watchdog: an NPC that should be moving but is not gets a free direction
      const _st = n.state;
      const _wants = _st === 'FLEE' || _st === 'CAFE_LEAVE'
        || (_st === 'PATROL' && !(n.familyLeader && n.familyLeader !== n && !n.familyLeader.dead))
        || (_st === 'SEEK_COVER' && (!n._cover || Math.hypot(n._cover.x - n.x, n._cover.z - n.z) > 1.6))
        || (_st === 'FIGHT' && Math.hypot(state.x - n.x, state.z - n.z) > 3.5);
      if (!_wants) { n._wdT = 0; n._escT = 0; n._wdX = n.x; n._wdZ = n.z; }
      else if (n._escT > 0) {
        n._escT -= dt;
        const c = resolveColAndVehicles(_prevNx + n._escX * 3.5 * dt, _prevNz + n._escZ * 3.5 * dt, 0.45, n.y || 0);
        n.x = c.x; n.z = c.z; n.mesh.position.set(n.x, n.y || 0, n.z);
        n.mesh.rotation.y = Math.atan2(-n._escX, -n._escZ);
        n.phase += dt * 6; if (n.mesh.visible) applyWalkRig(n.mesh.userData, n.phase, 0.75, totT);
        if (c.hit) n._escT = 0;
        n._wdT = 0; n._wdX = n.x; n._wdZ = n.z;
      } else {
        if (n._wdX === undefined) { n._wdX = n.x; n._wdZ = n.z; }
        n._wdT = (n._wdT || 0) + dt;
        if (n._wdT >= 1.5) {
          if (Math.hypot(n.x - n._wdX, n.z - n._wdZ) < 0.9) {
            const a0 = Math.random() * Math.PI * 2;
            for (let k = 0; k < 12; k++) {
              const a = a0 + k * Math.PI / 6, ex = Math.cos(a), ez = Math.sin(a);
              if ([0.8, 1.8, 3].some(r => resolveColAndVehicles(n.x + ex * r, n.z + ez * r, 0.45, n.y || 0).hit)) continue;
              n._escX = ex; n._escZ = ez; n._escT = 1.1; break;
            }
            n._navLock = null; n._cover = null; n._cwLock = null; n._steerDirX = 0; n._steerDirZ = 0; n._unstuckT = 0;
          }
          n._wdT = 0; n._wdX = n.x; n._wdZ = n.z;
        }
      }
      n._curSpd = Math.hypot(n.x - _prevNx, n.z - _prevNz) / Math.max(0.001, dt);
      if ((n.state === 'CAFE_VISIT' || n.state === 'CAFE_LINGER' || n._curSpd < 0.35) && _nd2 < 2025) {
        let _spx = 0, _spz = 0;
        for (let _oj = 0; _oj < npcs.length; _oj++) {
          if (_oj === _npcIdx) continue;
          const _on = npcs[_oj];
          if (!_on || _on.dead) continue;
          const _odx = n.x - _on.x, _odz = n.z - _on.z;
          const _od2 = _odx * _odx + _odz * _odz;
          if (_od2 < 0.7225 && _od2 > 0.0001) {
            const _od = Math.sqrt(_od2);
            const _ov = (0.85 - _od) * 0.5;
            _spx += (_odx / _od) * _ov;
            _spz += (_odz / _od) * _ov;
          }
        }
        if (_spx !== 0 || _spz !== 0) {
          const _sc = resolveCol(n.x + _spx * Math.min(1, dt * 6), n.z + _spz * Math.min(1, dt * 6), 0.42, n.y || 0);
          n.x = _sc.x; n.z = _sc.z;
          n.mesh.position.set(n.x, n.y || 0, n.z);
        }
      }
      if (n.isChild) { UtilityAI.updateChildJoy(n, n.x, n.z, n._curSpd, (n.state === 'FLEE' || n.state === 'SEEK_COVER'), dt); }
      const nd=Math.hypot(n.x-state.x,n.z-state.z);
      if(n.mesh.visible && (nd<95 || (nd<145 && (_perfFrame&1)===0))){
        const _cafeStanding = (n.state==='CAFE_VISIT' && (n._cafeStep===3 || n._cafeStep===4)) || (n.state==='CAFE_LINGER' && n._curSpd < 0.18);
        const _isPhysStopped = (_cafeStanding || (n._curSpd < 0.14 && n.state !== 'FIGHT' && n.state !== 'FLEE' && n.state !== 'PLAY'));
        const nSpdRatio = _isPhysStopped ? 0 : (n.state==='FLEE'?0.95:(n.state==='PLAY'?0.88:((n.state==='SOCIALIZE'||n.state==='LOOK_AROUND')?0.05:(n.state==='FIGHT'?(n._punchAnim>0?0.12:0.78):0.58))));
        if (!_isPhysStopped) {
          n.phase+=dt*(n.state==='FLEE'?11:(n.state==='PLAY'?10.2:(n.state==='FIGHT'?8.5:((n.state==='SOCIALIZE'||n.state==='LOOK_AROUND')?1.8:6.5))));
        }
        if (n.mesh.visible && _nd2 < 4900 && !_cafeStanding) applyWalkRig(n.mesh.userData, _isPhysStopped ? 0 : n.phase, nSpdRatio, totT);
        // Punch animation (guard + full swing + torso twist) for civilian during FIGHT
        if(n.state==='FIGHT' && n.mesh.userData && n.mesh.userData.shoulderR){
          const r=n.mesh.userData;
          if(n._punchAnim>0){
            const pp=1-n._punchAnim;
            const swing=pp<0.32 ? -(pp/0.32)*0.32 : (pp<0.66 ? Math.sin(((pp-0.32)/0.34)*Math.PI*0.5)*1.0 : Math.cos(((pp-0.66)/0.34)*Math.PI*0.5)*1.0);
            const ext=Math.max(0,swing);
            const side=n._punchSide||1;
            r.torso.rotation.y += -0.42*side*swing;
            r.torso.rotation.x += -0.18*ext;
            if(side===1){
              r.shoulderR.rotation.set(0.95+0.88*swing,0.18*ext,-0.12);
              r.elbowR.rotation.set(Math.max(0.06,1.15-1.08*ext),0,0);
              r.shoulderL.rotation.set(1.08,-0.25,0.22);
              r.elbowL.rotation.set(1.22,0,0);
            } else {
              r.shoulderL.rotation.set(0.95+0.88*swing,-0.18*ext,0.12);
              r.elbowL.rotation.set(Math.max(0.06,1.15-1.08*ext),0,0);
              r.shoulderR.rotation.set(1.08,0.25,-0.22);
              r.elbowR.rotation.set(1.22,0,0);
            }
          } else {
            // Guard stance during fight
            r.shoulderR.rotation.set(1.08,0.22,-0.18); r.elbowR.rotation.set(1.18,0,0);
            r.shoulderL.rotation.set(1.12,-0.22,0.18); r.elbowL.rotation.set(1.18,0,0);
          }
        }
      }
    });

    vehicles.forEach(v=>{
      if(v._homeX===undefined){ v._homeX=v.x; v._homeY=v.y||0; v._homeZ=v.z; v._homeYaw=v.yaw||0; v._origColor=(v.body&&v.body.material&&v.body.material.color)?v.body.material.color.getHex():null; }
      if(v.dead && !v.isPolice){
        v.respawnTimer=(v.respawnTimer||18)-dt;
        if(v.respawnTimer<=0){
          v.dead=false; v.hp=v.spec.maxHp; v.x=v._homeX; v.y=v._homeY; v.z=v._homeZ; v.yaw=v._homeYaw; v.vx=v.vz=v.vy=0; v.pitch=0; v.roll=0; v._flipped=false; v._flipTimer=0; v._flipDir=0; v._tipAccum=0; v._rollVel=0; v._tumbling=false; v._rollAccum=0; v._settleFace=0;
          restoreCarVisuals(v);
          UtilityAI.resetTrafficDriverAi(v);
          if(v.chassis){ v.chassis.rotation.x=0; v.chassis.rotation.z=0; } v.mesh.rotation.z=0; v._rollLift=0;
          v.mesh.position.set(v.x,v.y,v.z); v.mesh.rotation.y=v.yaw;
        }
        return;
      }
      if(!v.isTraffic && !v.dead && state.inVehicle!==v){
        const rSpd = Math.hypot(v.vx || 0, v.vz || 0);
        if(rSpd > 0.08){
          // Directional friction: front/rear hit ≈ 1.05 (slides easily), side/door hit ≈ 4.50 (high grip, flip risk!)
          const _vFx = -Math.sin(v.yaw || 0), _vFz = -Math.cos(v.yaw || 0);
          const _vSx = _vFz, _vSz = -_vFx;
          const _vSp = rSpd || 1;
          const _sideFrac = Math.abs((v.vx / _vSp) * _vSx + (v.vz / _vSp) * _vSz);
          if ((v._driftSlideTimer || 0) > 0) v._driftSlideTimer = Math.max(0, v._driftSlideTimer - dt);
          if (Math.abs(v._spinVel || 0) > 0.02) {
            v.yaw = (v.yaw || 0) + v._spinVel * dt;
            v._spinVel *= Math.exp(-dt * 2.2);
          } else {
            v._spinVel = 0;
          }
          const _inDrift = (v._driftSlideTimer || 0) > 0;
          const drag = isTwoWheeler(v) ? (v._fallen ? 3.4 : 1.65) : (_inDrift ? (0.85 + _sideFrac * 1.15) : (1.05 + _sideFrac * 3.45));
          const damp = Math.exp(-dt * drag);
          if (_inDrift && !isTwoWheeler(v) && rSpd > 2.8) {
            leaveSkid(v.x, v.z, v.yaw || 0, 0.95);
            if (Math.random() < 0.45) emitSmoke(v.x + (Math.random() - 0.5) * 1.2, (v.y || 0) + 0.2, v.z + (Math.random() - 0.5) * 1.2, 0xe2e8f0);
          }
          // Integrate impact roll/tip physics for cars hit from the side!
          if(!isTwoWheeler(v) && (Math.abs(v._rollVel || 0) > 0.02 || Math.abs(v.roll || 0) > 0.01)){
            v._rollVel = (v._rollVel || 0) * Math.exp(-dt * 1.45);
            v.roll = (v.roll || 0) + v._rollVel * dt;
            if(!v._flipped){
              if(Math.abs(v.roll) > 0.92){
                v._flipped = true;
                v._flipSign = Math.sign(v.roll);
                v._rollVel *= 0.45;
              } else {
                v._rollVel -= v.roll * dt * 8.5; // spring back if not past tipping point
              }
            } else {
              const targetFlip = (v._flipSign || 1) * Math.PI * 0.5;
              v.roll += (targetFlip - v.roll) * Math.min(1, dt * 4.5);
            }
            v.mesh.rotation.z = v.roll;
            v._rollLift = Math.abs(Math.sin(v.roll)) * 0.65;
          }
          const colR = isTwoWheeler(v) ? 0.75 : 1.65;
          const mv = resolveCol(v.x + v.vx * dt, v.z + v.vz * dt, colR, v.y || 0);
          v.x = mv.x; v.z = mv.z;
          if(mv.hit){
            v.vx *= -0.25; v.vz *= -0.25;
            if(isTwoWheeler(v) && rSpd > 6){ v._fallen = true; v.roll = Math.sign(v.roll || 1) * 1.42; }
          } else {
            v.vx *= damp; v.vz *= damp;
          }
          v.speed = Math.hypot(v.vx, v.vz);
          v._prevVf = v.speed;
          v.y = getGroundHeight(v.x, v.z, v.y || 0);
          if(isTwoWheeler(v)){
            if(!v._fallen){
              v._wheelieAngle = (v._wheelieAngle || 0) * Math.exp(-dt * 5.0);
              v.roll = (v.roll || 0) * Math.exp(-dt * 4.5);
              v._wheelieLift = ((v.mesh.userData && v.mesh.userData.wbHalf) || 0.72) * Math.sin(v._wheelieAngle || 0);
              if(v.chassis) v.chassis.rotation.x = v._wheelieAngle || 0;
            } else if(v.speed > 1.8){
              // Fallen bike sliding on its side: narrow scrape mark + orange sparks/smoke!
              const slideYaw = Math.atan2(-v.vx, -v.vz);
              leaveSkid(v.x, v.z, slideYaw, 0.28);
              if(Math.random() < 0.45) emitSmoke(v.x + (Math.random()-0.5)*0.6, (v.y||0)+0.18, v.z + (Math.random()-0.5)*0.6, Math.random()<0.4 ? 0xf97316 : 0xe2e8f0);
            }
            v.mesh.rotation.z = v.roll || 0;
            v._rollLift = Math.abs(Math.sin(v.roll || 0)) * 0.24 + (v._wheelieLift || 0);
            if(v.wheels) v.wheels.forEach(w => { if(w.children[0]) w.children[0].rotation.x -= v.speed * dt * 2.85; });
          } else if(v.wheels){
            v.wheels.forEach(w => { if(w.children[0]) w.children[0].rotation.x -= v.speed * dt * 2.4; });
          }
          v.mesh.position.set(v.x, v.y + (v._rollLift || 0), v.z);
          v.mesh.rotation.y = v.yaw;
        } else if(v.speed !== 0 || Math.abs(v.vx||0) > 0 || Math.abs(v.vz||0) > 0){
          v.vx = 0; v.vz = 0; v.speed = 0; v._prevVf = 0; v.drifting = false;
        }
        return;
      }
      if(!v.isTraffic||v.dead||state.inVehicle===v||(state.vehTrans&&state.vehTrans.car===v))return;
      if((v._pushedTimer || 0) > 0){
        v._pushedTimer = Math.max(0, v._pushedTimer - dt);
        if((v._driftSlideTimer || 0) > 0) v._driftSlideTimer = Math.max(0, v._driftSlideTimer - dt);
        if(Math.abs(v._spinVel || 0) > 0.02){
          v.yaw = (v.yaw || 0) + v._spinVel * dt;
          v._spinVel *= Math.exp(-dt * 2.2);
        } else {
          v._spinVel = 0;
        }
        const pSpd = Math.hypot(v.vx || 0, v.vz || 0);
        if(pSpd > 0.2){
          const pmv = resolveCol(v.x + v.vx * dt, v.z + v.vz * dt, 1.65, v.y || 0);
          v.x = pmv.x; v.z = pmv.z;
          const pDamp = Math.exp(-dt * ((v._driftSlideTimer || 0) > 0 ? 1.05 : 1.45));
          if(pmv.hit){ v.vx *= -0.25; v.vz *= -0.25; } else { v.vx *= pDamp; v.vz *= pDamp; }
          v.speed = Math.hypot(v.vx, v.vz);
          v.y = getGroundHeight(v.x, v.z, v.y || 0);
          if((v._driftSlideTimer || 0) > 0 && pSpd > 2.8){
            leaveSkid(v.x, v.z, v.yaw || 0, 0.95);
            if(Math.random() < 0.45) emitSmoke(v.x + (Math.random() - 0.5) * 1.2, (v.y || 0) + 0.2, v.z + (Math.random() - 0.5) * 1.2, 0xe2e8f0);
          }
          v.mesh.position.set(v.x, v.y + (v._rollLift || 0), v.z);
          v.mesh.rotation.y = v.yaw;
        }
      }
      UtilityAI.stepTrafficDriver(v, dt, totT);
    });

    // Moving / pushed vehicles (not driven by player) push, damage, and can kill people in their path
    for (let vi = 0; vi < vehicles.length; vi++) {
      const pv = vehicles[vi];
      if (!pv || pv.dead || pv === state.inVehicle) continue;
      const pvSpd = Math.hypot(pv.vx || 0, pv.vz || 0);
      if (pvSpd < 1.8) continue;
      const pvxN = pv.vx / pvSpd, pvzN = pv.vz / pvSpd;
      const hitRad = isTwoWheeler(pv) ? 1.0 : 1.95;
      const pushDist = Math.min(2.6, 0.75 + pvSpd * 0.11);
      const dmg = Math.max(8, Math.round(pvSpd * 5.2));
      const fromPlayer = !!(pv._lastHitByPlayerT && (totT - pv._lastHitByPlayerT) < 5.0);

      for (let ni = 0; ni < npcs.length; ni++) {
        const n = npcs[ni];
        if (!n || n.dead || totT < (n._carHitCd || 0)) continue;
        if (Math.hypot(n.x - pv.x, n.z - pv.z) < hitRad) {
          n._carHitCd = totT + 0.55;
          const sc = resolveCol(n.x + pvxN * pushDist, n.z + pvzN * pushDist, 0.45, n.y || 0);
          n.x = sc.x; n.z = sc.z;
          n.hp -= dmg;
          n.state = 'FLEE'; n.fleeTimer = 8;
          emitSmoke(n.x, (n.y || 0) + 1.0, n.z, 0xef4444);
          if (fromPlayer) { AudioSys.impact(Math.min(0.45, pvSpd * 0.025)); addWanted(1); }
          if (n.hp <= 0) {
            n.dead = true; n.respawnTimer = 16;
            n.mesh.position.set(n.x, 0.22, n.z);
            n.mesh.rotation.x = Math.PI / 2;
            if (fromPlayer) { state.cash += 150; saveProgress(); showToast('Bystander knocked down! +$150'); }
          } else {
            n.mesh.position.set(n.x, getGroundHeight(n.x, n.z, n.y || 0), n.z);
          }
        }
      }
      for (let si = 0; si < baseSoldiers.length; si++) {
        const s = baseSoldiers[si];
        if (!s || s.dead || totT < (s._carHitCd || 0)) continue;
        if (Math.hypot(s.x - pv.x, s.z - pv.z) < hitRad) {
          s._carHitCd = totT + 0.55;
          const sc = resolveCol(s.x + pvxN * pushDist, s.z + pvzN * pushDist, 0.45, s.y || 0);
          s.x = sc.x; s.z = sc.z;
          s.hp -= dmg;
          emitSmoke(s.x, (s.y || 0) + 1.0, s.z, 0xef4444);
          if (fromPlayer) { AudioSys.impact(Math.min(0.45, pvSpd * 0.025)); addWanted(1); }
          if (s.hp <= 0) {
            s.dead = true; s.respawnTimer = 18;
            s.mesh.position.set(s.x, 0.22, s.z);
            s.mesh.rotation.x = Math.PI / 2;
            if (fromPlayer) { state.cash += 200; saveProgress(); showToast('Soldier knocked down! +$200'); }
          } else {
            s.mesh.position.set(s.x, getGroundHeight(s.x, s.z, s.y || 0), s.z);
          }
        }
      }
      for (let pi = 0; pi < policeUnits.length; pi++) {
        const u = policeUnits[pi];
        if (!u || !u.dismounted || u.dead || totT < (u._carHitCd || 0)) continue;
        if (Math.hypot(u.ox - pv.x, u.oz - pv.z) < hitRad) {
          u._carHitCd = totT + 0.55;
          const sc = resolveCol(u.ox + pvxN * pushDist, u.oz + pvzN * pushDist, 0.45, u.y || 0);
          u.ox = sc.x; u.oz = sc.z;
          u.hp -= dmg;
          emitSmoke(u.ox, (u.y || 0) + 1.0, u.oz, 0x38bdf8);
          if (fromPlayer) { AudioSys.impact(Math.min(0.45, pvSpd * 0.025)); addWanted(1); }
          if (u.hp <= 0) {
            u.dead = true; u.respawnTimer = 15;
            u.officer.position.set(u.ox, 0.22, u.oz);
            u.officer.rotation.x = Math.PI / 2;
            if (fromPlayer) { state.cash += 200; saveProgress(); showToast('Officer knocked down! +$200'); }
          } else {
            u.officer.position.set(u.ox, getGroundHeight(u.ox, u.oz, u.y || 0), u.oz);
          }
        }
      }
      for (let bi = 0; bi < barricadeOfficers.length; bi++) {
        const u = barricadeOfficers[bi];
        if (!u || u.dead || totT < (u._carHitCd || 0)) continue;
        if (Math.hypot(u.x - pv.x, u.z - pv.z) < hitRad) {
          u._carHitCd = totT + 0.55;
          const sc = resolveCol(u.x + pvxN * pushDist, u.z + pvzN * pushDist, 0.45, u.y || 0);
          u.x = sc.x; u.z = sc.z;
          u.hp -= dmg;
          emitSmoke(u.x, (u.y || 0) + 1.0, u.z, 0x38bdf8);
          if (fromPlayer) { AudioSys.impact(Math.min(0.45, pvSpd * 0.025)); addWanted(1); }
          if (u.hp <= 0) {
            u.dead = true; u.respawnTimer = 18;
            u.mesh.position.set(u.x, 0.22, u.z);
            u.mesh.rotation.x = Math.PI / 2;
            if (fromPlayer) { state.cash += 250; saveProgress(); showToast('Roadblock officer knocked down! +$250'); }
          } else {
            u.mesh.position.set(u.x, getGroundHeight(u.x, u.z, u.y || 0), u.z);
          }
        }
      }
    }

    // Universal 70% Velocity Transfer & Directional Friction/Flip Crash Solver
    // Applies symmetrically to: player <-> any car, traffic <-> anyone, police <-> anyone!
    if (typeof vehicles !== 'undefined' && vehicles.length > 1) {
      for (let i = 0; i < vehicles.length; i++) {
        const a = vehicles[i];
        if (!a || a.dead) continue;
        const avx = (a === state.inVehicle) ? (a.vx || 0) : (a.isTraffic ? (-Math.sin(a.yaw || 0) * (a._tSpd || 0)) : (a.vx || 0));
        const avz = (a === state.inVehicle) ? (a.vz || 0) : (a.isTraffic ? (-Math.cos(a.yaw || 0) * (a._tSpd || 0)) : (a.vz || 0));
        const _aTwo = isTwoWheeler(a);
        for (let j = i + 1; j < vehicles.length; j++) {
          const b = vehicles[j];
          if (!b || b.dead) continue;
          if (a === state.inVehicle || b === state.inVehicle) continue;
          const dx = b.x - a.x, dz = b.z - a.z;
          if (Math.abs(dx) >= 4.25 || Math.abs(dz) >= 4.25) continue;
          const minD = (_aTwo || isTwoWheeler(b)) ? 2.4 : 4.25;
          const d2 = dx * dx + dz * dz;
          if (d2 <= 0.0001 || d2 >= minD * minD) continue;
          const d = Math.sqrt(d2);
          const nx = dx / d, nz = dz / d; // points from A -> B

          const bvx = (b === state.inVehicle) ? (b.vx || 0) : (b.isTraffic ? (-Math.sin(b.yaw || 0) * (b._tSpd || 0)) : (b.vx || 0));
          const bvz = (b === state.inVehicle) ? (b.vz || 0) : (b.isTraffic ? (-Math.cos(b.yaw || 0) * (b._tSpd || 0)) : (b.vz || 0));

          // Relative velocity closing along collision normal
          const rvx = avx - bvx, rvz = avz - bvz;
          const closing = rvx * nx + rvz * nz;

          // Physical separation so cars never interpenetrate (clamped to prevent pileup pops)
          const overlap = Math.min(0.35, minD - d);
          const sepA = (a.vehType === 'tank') ? 0.08 : 0.5;
          const sepB = (b.vehType === 'tank') ? 0.08 : (1 - sepA);
          const rSepA = isTwoWheeler(a) ? 0.9 : 1.55;
          const rSepB = isTwoWheeler(b) ? 0.9 : 1.55;
          const safeSepA = resolveCol(a.x - nx * overlap * sepA, a.z - nz * overlap * sepA, rSepA, a.y || 0);
          const safeSepB = resolveCol(b.x + nx * overlap * sepB, b.z + nz * overlap * sepB, rSepB, b.y || 0);
          a.x = safeSepA.x; a.z = safeSepA.z;
          b.x = safeSepB.x; b.z = safeSepB.z;

          if (closing <= 2.4) continue;
          if (!window._vehPairCooldowns) { window._vehPairCooldowns = new Map(); window._vehUidSeq = 1; }
          if (!a._vehUid) a._vehUid = window._vehUidSeq++;
          if (!b._vehUid) b._vehUid = window._vehUidSeq++;
          const _pkLo = a._vehUid < b._vehUid ? a._vehUid : b._vehUid;
          const _pkHi = a._vehUid < b._vehUid ? b._vehUid : a._vehUid;
          const pairKey = _pkLo * 1024 + _pkHi;
          const _cdUntil = window._vehPairCooldowns.get(pairKey) || 0;
          if (now < _cdUntil) continue;
          window._vehPairCooldowns.set(pairKey, now + 260);
          if (window._vehPairCooldowns.size > 64) {
            window._vehPairCooldowns.forEach((exp, k) => { if (now >= exp) window._vehPairCooldowns.delete(k); });
          }

          // Determine attacker (faster mover) vs victim
          const aSpd = Math.hypot(avx, avz), bSpd = Math.hypot(bvx, bvz);
          const atk = aSpd >= bSpd ? a : b;
          const vic = aSpd >= bSpd ? b : a;
          const vnx = (atk === a) ? nx : -nx;
          const vnz = (atk === a) ? nz : -nz;
          const atkVx = (atk === a) ? avx : bvx;
          const atkVz = (atk === a) ? avz : bvz;
          const atkSpdAlong = Math.max(0, atkVx * vnx + atkVz * vnz);
          if (atkSpdAlong < 2.2) continue;

          // Stronger velocity transfer so rammed vehicles get pushed visibly farther
          const transfer = 0.85;
          const cappedPush = Math.min(22.0, atkSpdAlong * transfer);
          const pushVx = vnx * cappedPush;
          const pushVz = vnz * cappedPush;

          // Victim orientation: front/rear (sideFactor ~ 0) vs side/doors (sideFactor ~ 1)
          const vicFx = -Math.sin(vic.yaw || 0), vicFz = -Math.cos(vic.yaw || 0);
          const vicSx = vicFz, vicSz = -vicFx;
          const sideDot = vnx * vicSx + vnz * vicSz;
          const sideFactor = Math.abs(sideDot); // 0 = front/rear, 1 = pure side (doors)

          if (vic.vehType !== 'tank') {
            vic.vx = (vic.vx || 0) + pushVx;
            vic.vz = (vic.vz || 0) + pushVz;
            if (atk === state.inVehicle) vic._lastHitByPlayerT = totT;
            if (vic.isTraffic) vic._pushedTimer = Math.max(vic._pushedTimer || 0, 2.2);
            if (atkSpdAlong > 3.5 && !isTwoWheeler(vic)) {
              const _sSpin = (Math.abs(sideDot) > 0.12) ? Math.sign(sideDot) : (Math.random() < 0.5 ? 1 : -1);
              vic._spinVel = (vic._spinVel || 0) + _sSpin * Math.min(4.6, 0.8 + atkSpdAlong * 0.17);
              vic._driftSlideTimer = Math.max(vic._driftSlideTimer || 0, Math.min(2.4, 0.7 + atkSpdAlong * 0.08));
            }
            // Side hit (doors): moderate roll/tip torque without erratic popping
            if (sideFactor > 0.45 && atkSpdAlong > 7.5 && !isTwoWheeler(vic)) {
              const tipTorque = (sideFactor * Math.min(18, atkSpdAlong) * 0.14) * (Math.sign(sideDot) || 1);
              vic._rollVel = (vic._rollVel || 0) + tipTorque;
              vic.speed = Math.hypot(vic.vx, vic.vz);
              // Break traffic lane briefly when slammed sideways hard!
              if (vic.isTraffic && atkSpdAlong > 9.5) {
                vic._tSpd *= 0.25;
                vic._panicTimer = 6.0;
                vic.yaw += (Math.sign(sideDot) || 1) * sideFactor * Math.min(0.45, atkSpdAlong * 0.02);
              }
            }
            // Knock a traffic car into physics slide when slammed hard
            if (vic.isTraffic && vic.driver && vic !== state.inVehicle && atkSpdAlong > 5.0) {
              if (atk === state.inVehicle) {
                vic.driver._attackedByPlayerT = totT;
                if (window.UtilityAI && UtilityAI.recordThreat) {
                  UtilityAI.recordThreat(vic.driver, 'player', state.x, state.z, { isDirectHit: true, severity: 0.9 });
                }
              }
              vic._tSpd = Math.max(0, (vic._tSpd || 0) * 0.35);
            }
          }

          // Slow attacker down proportionally (keeps ~30% remaining momentum along impact)
          if (atk.vehType !== 'tank') {
            const keep = 0.30;
            atk.vx = (atk.vx || 0) - vnx * atkSpdAlong * (1 - keep);
            atk.vz = (atk.vz || 0) - vnz * atkSpdAlong * (1 - keep);
            if (atk.isTraffic) atk._tSpd = Math.max(0, (atk._tSpd || 0) * keep);
          }

          // Visual feedback (smoke/camera shake) for noticeable impacts
          if (atkSpdAlong > 6.5) {
            emitSmoke((a.x + b.x) * 0.5, 0.85, (a.z + b.z) * 0.5, 0xe2e8f0);
            if (a === state.inVehicle || b === state.inVehicle) {
              state.shakeAmp = Math.max(state.shakeAmp || 0, Math.min(0.22, atkSpdAlong * 0.012));
              AudioSys.hit();
            }
          }
        }
      }
    }

    // FIX: Rockets now check direct collisions with vehicles (ignoring ownerVeh), soldiers, police, barricade officers & NPCs
    for(let i=rockets.length-1;i>=0;i--){
      const r=rockets[i]; r.life-=dt;
      const rp=r.mesh.position;
      rp.addScaledVector(r.dir, r.speed*dt);
      emitSmoke(rp.x, rp.y, rp.z, 0xe2e8f0);

      let directHit = false;
      for(let j=0;j<vehicles.length;j++){
        const tv=vehicles[j];
        if(tv.dead || tv===r.ownerVeh) continue;
        if(Math.hypot(tv.x-rp.x, (tv.y+1.25)-rp.y, tv.z-rp.z) < 2.75){ directHit=true; break; }
      }
      if(!directHit){
        for(let j=0;j<baseSoldiers.length;j++){
          const s=baseSoldiers[j]; if(s.dead) continue;
          if(Math.hypot(s.x-rp.x, (s.y+1.1)-rp.y, s.z-rp.z) < 1.25){ directHit=true; break; }
        }
      }
      if(!directHit){
        for(let j=0;j<policeUnits.length;j++){
          const u=policeUnits[j]; if(!u.dismounted||u.dead) continue;
          if(Math.hypot(u.ox-rp.x, (u.y+1.1)-rp.y, u.oz-rp.z) < 1.25){ directHit=true; break; }
        }
      }
      if(!directHit){
        for(let j=0;j<barricadeOfficers.length;j++){
          const u=barricadeOfficers[j]; if(u.dead) continue;
          if(Math.hypot(u.x-rp.x, (u.y+1.1)-rp.y, u.z-rp.z) < 1.25){ directHit=true; break; }
        }
      }
      if(!directHit){
        for(let j=0;j<npcs.length;j++){
          const n=npcs[j]; if(n.dead) continue;
          if(Math.hypot(n.x-rp.x, (n.y+1.1)-rp.y, n.z-rp.z) < 1.25){ directHit=true; break; }
        }
      }
      if(!directHit && chopper && chopper.active && chopper.hp>0){
        if(Math.hypot(chopper.x-rp.x, chopper.y-rp.y, chopper.z-rp.z) < 4.8){ damageChopper(220); directHit=true; }
      }

      if(directHit || r.life<=0 || rp.y<=0.25 || raycastWallDist(rp.x, rp.z, r.dir.x, r.dir.z, 1.8, Math.max(0.2, rp.y))<1.7){
        triggerExplosionAt(rp.x, Math.max(0.4, rp.y), rp.z, 11, 220);
        r.mesh.traverse(c=>{if(c.geometry){c.geometry.dispose();c.material.dispose();}}); scene.remove(r.mesh); rockets.splice(i,1);
      }
    }

    if (window._baseRadar) window._baseRadar.rotation.y += dt * 0.75;
    if (window._baseFlag) window._baseFlag.rotation.y = Math.sin(totT * 3.1) * 0.16;
    if (window._baseMastLight) window._baseMastLight.visible = (Math.floor(totT * 2) % 2 === 0);

    const inBase = (state.x > BASE_MIN_X + 2 && state.x < BASE_MAX_X - 2 && state.z > BASE_MIN_Z + 2 && state.z < BASE_MAX_Z - 2);
    if (!baseGate.broken && baseGate.mesh) {
      const gd = Math.hypot(state.x - BASE_MIN_X, state.z);
      if (state.inVehicle && gd < 8.5 && state.inVehicle.speed > 10) {
        baseGate.broken = true; baseGate.hp = 0;
        baseGate.mesh.rotation.x = Math.PI / 2; baseGate.mesh.position.y = 0.25;
        if (baseGate.colIdx >= 0 && colliders[baseGate.colIdx]) { colliders[baseGate.colIdx].minY = 999; colliders[baseGate.colIdx].maxY = 1000; }
        triggerExplosionAt(BASE_MIN_X, 1.8, 0, 5, 0);
        showToast('💥 You breached the base electric gate!');
      }
    }
    if (inBase && !baseAlerted && !state.dead) {
      baseAlerted = true;
      if (state.wanted < 2) addWanted(2, true);
      showToast('⚠️ Entered the military base! Soldiers spotted you and are chasing!');
    } else if (!inBase && state.x < BASE_MIN_X - 30) {
      baseAlerted = false;
    }
    if (state.inVehicle && Math.hypot(state.x - BASE_GARAGE_POS.x, state.z - BASE_GARAGE_POS.z) < 9.5 && state.inVehicle.hp < state.inVehicle.spec.maxHp) {
      state.inVehicle.hp = Math.min(state.inVehicle.spec.maxHp, state.inVehicle.hp + 45 * dt);
    }
    baseSoldiers.forEach(s => {
      if (s.dead) { s.respawnTimer -= dt; if (s.respawnTimer < 14.5 && s.mesh) s.mesh.visible = false; if (s.respawnTimer <= 0) { s.dead = false; s.hp = s.maxHp; UtilityAI.resetBaseSoldierAi(s); s.x = s.homeX; s.z = s.homeZ; if (s.mesh) s.mesh.visible = true; s.mesh.rotation.x = 0; s.mesh.position.set(s.x, 0, s.z); } return; }
      const d = Math.hypot(state.x - s.x, state.z - s.z);
      if (s._recoil > 0) s._recoil = Math.max(0, s._recoil - dt * 6);
      if (s._hitReact > 0) s._hitReact = Math.max(0, s._hitReact - dt * 4);
      initAiTraits(s, 'soldier');
      let sAiming = false, sSpd = 0, sStance = 'stand';
      if (inBase && !state.dead && (d < 95 || s._underFire > 0)) {
        const stac = stepTacticalAi(s, s.x, s.z, s.mesh, baseSoldiers, false, 'soldier', 'rifle', dt, totT);
        s.x = stac.x; s.z = stac.z; s.mesh.position.set(s.x, 0, s.z);
        sSpd = stac.spd; sStance = stac.stance; sAiming = stac.aiming;
        if (sSpd > 0) s.phase += dt * 9.5;
        attachAiWeaponProp(s.mesh,'rifle');
        applyWalkRig(s.mesh.userData, sSpd > 0 ? s.phase : (totT * 2), sSpd > 0 ? 0.85 : 0.05, totT, { weaponType:'rifle', aiming:sAiming, hitReact:s._hitReact||0 });
        if (stac.wantGrenade && spawnAiGrenade(s.x, 1.35, s.z, state.x, state.z, s.fighter, s.courage)) { s.grenades--; s._grenCd = 9; s._suppressed = 0; }
        s.shootCd -= dt;
        if (s.shootCd <= 0 && stac.wantShoot && d < 88) { s.mesh.rotation.y = Math.atan2(-(state.x-s.x), -(state.z-s.z));
          s.shootCd = Math.max(0.95, 1.65 - ((s.temper || 5) - 1) * 0.055) + Math.random()*0.65;
          s._recoil = 1;
          const acc = _fighterAccMult(s.fighter) * (stac.blindFire ? 0.1 : 1.0);
          const sVehBlk = isShotBlockedByVehicle(s.x, s.z, state.x, state.z, null);
          const hitS = !sVehBlk && stac.los && _enemyHitRoll(d, 88, acc);
          const sTgt = sVehBlk ? new THREE.Vector3(sVehBlk.x, sVehBlk.y, sVehBlk.z) : new THREE.Vector3(state.x, state.y + 1.2, state.z);
          if (!hitS && !sVehBlk) sTgt.add(_missOffset(d, stac.blindFire ? 3.2 : 1.35));
          const sMuzY = sStance === 'prone' ? 0.52 : (sStance === 'crouch' ? 1.05 : 1.4);
          spawnTracer(new THREE.Vector3(s.x, sMuzY, s.z), sTgt, 0xfde047);
          if (sVehBlk) emitSmoke(sVehBlk.x, sVehBlk.y, sVehBlk.z, 0xd1d5db);
          UtilityAI.notifyGunfire(s.x, s.z, 'soldier', UtilityAI.CFG.gunfireHearRadius, s);
          if (hitS) damagePlayer(state.inVehicle ? 3 : 6);
        }
      } else {
        UtilityAI.evaluateUnit(s, s.x, s.z, 'soldier', baseSoldiers, false, d, false, (s.maxHp && s.hp!==undefined)?(s.hp/s.maxHp):1, dt);
        attachAiWeaponProp(s.mesh,'rifle');
        applyWalkRig(s.mesh.userData, totT * 2 + s.phase, 0.05, totT, { weaponType:'rifle', aiming:false });
      }
      if (s.mesh.visible && d < 120 && s.mesh.userData && s.mesh.userData.pelvis && s.mesh.userData._aiWpKind === 'rifle') {
        if (!s._rfState) s._rfState = { ready:0, hold:0, stance:'stand', trans:0, y:null, tx:0, legs:null };
        applyRiflePose(s.mesh, s.mesh.userData._aiWpProp, 'rifle', s._rfState, dt, {
          stance:sStance, spd:sSpd, vy:0, pitch:0, aiming:sAiming, recoilAnim:s._recoil||0, phase:s.phase, t:totT
        });
      }
    });

    state._lastAiX = state.x; state._lastAiZ = state.z;
    for(let i=0;i<shockwavePool.length;i++){const sw=shockwavePool[i];if(sw.life>0){sw.life-=dt;const p=1-sw.life/0.55;sw.m.scale.setScalar(1+p*sw.maxScale);sw.m.material.opacity=Math.max(0,(1-p)*0.85);if(sw.life<=0)sw.m.visible=false;}}
    vhExtras();
    if (typeof CAFE_POS !== 'undefined' && typeof cafeDonutsWorld !== 'undefined' && cafeDonutsWorld.length > 0 && ((window._vhAiFrame || 0) & 7) === 0) {
      const _cdx = state.x - CAFE_POS.x, _cdz = state.z - CAFE_POS.z;
      const _showDonuts = Boolean(state.inEspressoShop || state.inCashRegister || (_cdx * _cdx + _cdz * _cdz <= 1024));
      if (window._vhDonutsVis !== _showDonuts) {
        window._vhDonutsVis = _showDonuts;
        for (let _di = 0; _di < cafeDonutsWorld.length; _di++) {
          const _dn = cafeDonutsWorld[_di];
          if (_dn && _dn.group) _dn.group.visible = _showDonuts;
        }
      }
    }
    if (window._vhSunX === undefined || Math.abs(state.x - window._vhSunX) > 1.2 || Math.abs(state.z - window._vhSunZ) > 1.2) {
      window._vhSunX = state.x; window._vhSunZ = state.z;
      sunLight.position.set(state.x+65,95,state.z+50);
      sunLight.target.position.set(state.x,0,state.z);
    }
    updateAiGrenades(dt);
    boxingUpdate(dt);
    rifleUpdate(dt);
    if (!window._pistolLaserLine) {
      const lGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 1, -4)]);
      window._pistolLaserLine = new THREE.Line(lGeo, new THREE.LineBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.72 }));
      window._pistolLaserLine.frustumCulled = false;
      scene.add(window._pistolLaserLine);
      window._pistolLaserDot = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 10), new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
      scene.add(window._pistolLaserDot);
      window._pistolTacLight = new THREE.SpotLight(0xfffbeb, 0, 22, Math.PI / 5.5, 0.45, 1.4);
      scene.add(window._pistolTacLight);
      scene.add(window._pistolTacLight.target);
    }
    {
      const _curW = WEAPONS[state.weaponIdx];
      const _isPistolOut = _curW && _curW.id === 'pistol' && !state.dead && !state.inVehicle && !state.inWallShop && !state.inEspressoShop;
      const _activeGun = state.cameraMode === '1P' ? wp1pMesh : wp3pMesh;
      const _hasLaser = _isPistolOut && state.pistolAttachments.laser && _activeGun && _activeGun.userData && _activeGun.userData.laserPoint;
      const _hasLight = _isPistolOut && state.pistolAttachments.light && _activeGun && _activeGun.userData && _activeGun.userData.tacLightGroup;
      if (_hasLaser) {
        _activeGun.updateWorldMatrix(true, true);
        _activeGun.userData.laserPoint.getWorldPosition(_vhTmpV1);
        _activeGun.getWorldQuaternion(_vhTmpQ1);
        _vhTmpV2.set(0, 0, -1).applyQuaternion(_vhTmpQ1).normalize();
        const _hitD = Math.min(28, raycastWallDist(_vhTmpV1.x, _vhTmpV1.z, _vhTmpV2.x, _vhTmpV2.z, 28, _vhTmpV1.y));
        _vhTmpV3.copy(_vhTmpV1).addScaledVector(_vhTmpV2, _hitD);
        const _pa = window._pistolLaserLine.geometry.attributes.position.array;
        _pa[0]=_vhTmpV1.x; _pa[1]=_vhTmpV1.y; _pa[2]=_vhTmpV1.z; _pa[3]=_vhTmpV3.x; _pa[4]=_vhTmpV3.y; _pa[5]=_vhTmpV3.z;
        window._pistolLaserLine.geometry.attributes.position.needsUpdate = true;
        window._pistolLaserLine.visible = true;
        window._pistolLaserDot.visible = _hitD < 27.9;
        window._pistolLaserDot.position.copy(_vhTmpV3);
      } else {
        window._pistolLaserLine.visible = false;
        window._pistolLaserDot.visible = false;
      }
      if (_hasLight) {
        if (!_hasLaser) _activeGun.updateWorldMatrix(true, true);
        (_activeGun.userData.laserPoint || _activeGun).getWorldPosition(_vhTmpV1);
        _activeGun.getWorldQuaternion(_vhTmpQ1);
        _vhTmpV2.set(0, 0, -1).applyQuaternion(_vhTmpQ1).normalize();
        window._pistolTacLight.position.copy(_vhTmpV1);
        window._pistolTacLight.target.position.copy(_vhTmpV1).addScaledVector(_vhTmpV2, 10);
        window._pistolTacLight.intensity = 2.6;
        window._pistolTacLight.visible = true;
      } else {
        window._pistolTacLight.intensity = 0;
        window._pistolTacLight.visible = false;
      }
    }
    UtilityAI.CrimeSystem.tick(dt);
    UtilityAI.drawDebugOverlay();
    } catch (_frameErr) {
      const _msg = _frameErr && _frameErr.message ? _frameErr.message : String(_frameErr);
      if (_msg !== _lastErrMsg) {
        _lastErrMsg = _msg;
        console.error('[VH frame error]', _frameErr);
      }
    }
    // Always tick FX pools, HUD/context buttons, culling & render so nothing freezes mid-air or blocks interactions
    try {
      for (let _si = 0; _si < smokePool.length; _si++) {
        const s = smokePool[_si];
        if (s.life > 0) {
          s.life -= dt;
          s.mesh.position.x += s.vx * dt; s.mesh.position.y += s.vy * dt; s.mesh.position.z += s.vz * dt;
          s.mesh.scale.multiplyScalar(1 + dt * 2.4);
          s.mesh.material.opacity = Math.max(0, s.life * 1.4);
          if (s.life <= 0) s.mesh.visible = false;
        }
      }
      for (let _ti = 0; _ti < tracerPool.length; _ti++) {
        const tr = tracerPool[_ti];
        if (tr.life > 0) { tr.life -= dt; if (tr.life <= 0) tr.line.visible = false; }
      }
    } catch (_) {}
    try { updateSmartCullingAndLOD(now); } catch (_) {}
    try { if (now - lastHudT > 110) { lastHudT = now; updateContextButtons(); drawMinimap(); updateHud(); } } catch (_) {}
    try {
      if (Number.isFinite(camera.position.x) && Number.isFinite(camera.position.y) && Number.isFinite(camera.position.z)) {
        _lastValidCamX = camera.position.x; _lastValidCamY = camera.position.y; _lastValidCamZ = camera.position.z;
      } else {
        camera.position.set(_lastValidCamX, _lastValidCamY, _lastValidCamZ);
      }
      if (!Number.isFinite(camera.fov) || camera.fov < 10 || camera.fov > 130) {
        camera.fov = (typeof window.getActiveVhFov === 'function') ? window.getActiveVhFov() : Math.max(45, Math.min(95, window.vhFov || 58));
        camera.updateProjectionMatrix();
      }
      if (!_glLost) renderer.render(scene, camera);
    } catch (_) {}
  }

