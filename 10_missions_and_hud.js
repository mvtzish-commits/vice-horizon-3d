  // =========================================================================
  // 10. MISSIONS, RADIO, VEHICLES & MINIMAP
  // =========================================================================
  const MISSIONS=[
    {id:'cafe_job',title:'Mission 1: Cafe Job',step:'Get hired at the cafe by talking to the worker and submitting your resume.',reward:25,target:[CAFE_POS.doorX,CAFE_POS.doorZ]},
    {id:'sell_cups',title:'Mission 2: Sell 20 Cups',step:'Sell 20 coffee cups at the cafe (0/20).',reward:25,target:[CAFE_POS.doorX,CAFE_POS.doorZ]},
    {id:'buy_gun',title:'Mission 3: Buy a Weapon',step:'Buy any weapon at the Gun Shop.',reward:25,target:[SHOP_POS.doorX,SHOP_POS.doorZ]},
    {id:'rob_cafe',title:'Mission 4: Rob the Cafe',step:'Steal cash from the cafe register and escape.',reward:25,target:[CAFE_POS.doorX,CAFE_POS.doorZ]},
    {id:'brinks_meet',title:'Mission 5: Cash Pickup',step:'Fill the register with $1000+ and wait for the meeting',reward:25,target:[CAFE_POS.doorX,CAFE_POS.doorZ]}
  ];
  let activeMissionIdx=-1, missionDoneMask=0;
  function _syncMissionStepUI(){
    const m=getActiveMission(); if(!m)return;
    $('missionTitleTxt').textContent=m.title;
    if(m.id==='sell_cups'){
      const sold=Math.min(20,(state.missionCupsSold||0));
      $('missionStep').textContent=`Sell 20 coffee cups at the cafe (${sold}/20).`;
    } else {
      $('missionStep').textContent=m.step;
    }
  }
  function getActiveMission(){ return activeMissionIdx>=0?MISSIONS[activeMissionIdx]:null; }
  function startMission(idx){ activeMissionIdx=idx%MISSIONS.length; const m=MISSIONS[activeMissionIdx]; $('missionBox').classList.add('show'); _syncMissionStepUI(); showToast('Active mission: '+m.title); }
  function completeActiveMission(){ const m=getActiveMission(); if(!m)return; missionDoneMask|=(1<<activeMissionIdx); state.cash+=m.reward; saveProgress(); AudioSys.chime(); showToast(`Mission complete! +$${m.reward}`); activeMissionIdx=(activeMissionIdx+1)%MISSIONS.length; _syncMissionStepUI(); updateHud(); }
  function missionEvent(ev,val=0){
    const m=getActiveMission(); if(!m)return;
    if(ev==='sell_cup'){
      state.missionCupsSold=(state.missionCupsSold||0)+Math.max(1,val||1);
      if(m.id==='sell_cups'){
        _syncMissionStepUI();
        if(state.missionCupsSold>=20)completeActiveMission();
      }
      return;
    }
    if(ev==='cafe_hired'&&m.id==='cafe_job')completeActiveMission();
    if(ev==='buy_weapon'&&m.id==='buy_gun')completeActiveMission();
    if(ev==='rob_cafe'&&m.id==='rob_cafe')completeActiveMission();
    if(ev==='brinks_talk'&&m.id==='brinks_meet')completeActiveMission();
  }

  const RADIO_STATIONS=[{name:'OFF',freq:0},{name:'VICE FM',freq:220},{name:'SYNTH 88',freq:330},{name:'BASS CITY',freq:146}];
  let radioIdx=0, radioTimer=0;
  function cycleRadio(){ radioIdx=(radioIdx+1)%RADIO_STATIONS.length; const st=RADIO_STATIONS[radioIdx]; $('btnRadio').innerHTML='<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#f8fafc" stroke-width="2" stroke-linecap="round"><rect x="3" y="9" width="18" height="11" rx="2"/><path d="M7 9l10-5"/><circle cx="8.5" cy="14.5" r="2"/><path d="M13.5 13h4M13.5 16h4"/></svg><span>'+st.name+'</span>'; showToast('Radio: '+st.name); }
  function tickRadio(dt){ const st=RADIO_STATIONS[radioIdx]; if(!state.inVehicle||!st||st.freq===0||AudioSys.muted||!AudioSys.ctx)return; radioTimer-=dt; if(radioTimer<=0){ radioTimer=0.42; const n=AudioSys.ctx.currentTime,o=AudioSys.ctx.createOscillator(),g=AudioSys.ctx.createGain(); o.type='triangle'; const notes=[1,1.25,1.5,1.33]; o.frequency.setValueAtTime(st.freq*notes[Math.floor(Math.random()*notes.length)],n); g.gain.setValueAtTime(0.018,n); g.gain.exponentialRampToValueAtTime(0.0008,n+0.32); o.connect(g); g.connect(AudioSys.ctx.destination); o.start(n); o.stop(n+0.34); } }

  function _setCarDoorTarget(v, side, ang){
    if(!v) return;
    if(side < 0) v._doorLTarget = ang;
    else v._doorRTarget = ang;
  }
  function _finishEnterVehicle(v){
    playerGroup.scale.set(1, 1, 1);
    state.vehTrans = null;
    if (v.isTraffic) { v.isTraffic = false; v._wasTraffic = true; v._tSpd = 0; }
    state.inVehicle = v; v._prevVf = 0; state.camYawOff = 0; state.lastLookInputTime = 0;
    state.yaw = v.yaw; state.pitch = (v.vehType==='tank'?0.08:0.06);
    state.aiming = false; state.stance = 'stand'; syncStanceButtons();
    $('sniperScope').style.display = 'none';
    setOnFootControlsVisible(false); setDrivingControlsVisible(true);
    $('carMeta').textContent = `${v.spec.name} • ${Math.round((v.spec.mass||1400)*1.35)} kg`;
    updateCrosshair(); missionEvent('enter_car'); showToast(`Entered ${v.spec.name}`);
  }
  function enterVehicle(v, instant=false){
    if(v.dead){showToast('Vehicle disabled');return;}
    if(state.vehTrans) return;
    hideTargetInfo();
    state.parachuteOpen = false;
    if(typeof parachuteGroup!=='undefined') parachuteGroup.visible = false;
    if(isTwoWheeler(v)){
      if(state._bikePickup) return;
      if(v._fallen){
        const rxB = Math.cos(v.yaw), rzB = -Math.sin(v.yaw);
        const sideB = Math.sign(v.roll || 1) || 1;
        state._bikePickup = {
          bike: v, t: 0, dur: 1.15, startRoll: v.roll, side: sideB,
          standX: v.x - rxB * sideB * 0.85,
          standZ: v.z - rzB * sideB * 0.85
        };
        state.aiming = false;
        $('sniperScope').style.display = 'none';
        $('ctxCar').classList.remove('show');
        return;
      }
      v.roll = 0; v._wheelieAngle = 0; v._wheelieVel = 0; v._wheelieLift = 0; v._bikeTip = 0;
    } if(!instant && v.vehType!=='tank' && v.vehType!=='apc' && v.vehType!=='chopper' && !isTwoWheeler(v)){
      // Enter smoothly from whichever side the player is actually standing on (NO crossing through the car!)
      const rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw);
      const sideDot = (state.x - v.x) * rx + (state.z - v.z) * rz;
      const side = (sideDot >= 0) ? 1 : -1;
      state.vehTrans = {
        type: 'enter', car: v, phase: 'walk', t: 0, side,
        startX: state.x, startZ: state.z, startY: state.y, startYaw: state.yaw
      };
      state.aiming = false;
      $('sniperScope').style.display = 'none';
      $('ctxCar').classList.remove('show');
      return;
    }
    _finishEnterVehicle(v);
  }
  function exitVehicle(){
    const v=state.inVehicle; if(!v) return;
    hideTargetInfo(); window._vehFireHeld=false; state.inVehicle=null;
    cockpitGroup.visible=false; setDrivingControlsVisible(false);
    if(v.vehType!=='tank' && v.vehType!=='apc' && v.vehType!=='chopper' && !isTwoWheeler(v)){
      _setCarDoorTarget(v, -1, 1.05);
      AudioSys.hit();
      const hwE = (v.spec.width || 2.1) * 0.5;
      const tryLX = v.x - Math.cos(v.yaw) * (hwE + 1.15), tryLZ = v.z + Math.sin(v.yaw) * (hwE + 1.15);
      const colL = resolveCol(tryLX, tryLZ, 0.55, v.y);
      const eSide = colL.hit ? 1 : -1;
      _setCarDoorTarget(v, eSide, 1.05);
      state.vehTrans = {
        type: 'exit', car: v, phase: 'stepout', t: 0, side: eSide,
        startX: v.x, startZ: v.z, startY: v.y
      };
      playerGroup.visible = true;
      return;
    }
    const sx=v.x-Math.cos(v.yaw)*(v.spec.width*0.5+1.4), sz=v.z+Math.sin(v.yaw)*(v.spec.width*0.5+1.4);
    const safe=resolveCol(sx,sz,0.65,v.y);
    state.x=safe.x; state.z=safe.z;
    state.y=(v.vehType==='chopper'&&v.y>getGroundHeight(state.x,state.z,v.y)+1.2)?v.y:getGroundHeight(state.x,state.z,v.y);
    state.vy=0; state._maxFallVy=0;
    resetRiderPose(); playerGroup.visible = true;
    setOnFootControlsVisible(true); updateCrosshair();
  }
  function toggleCamera(){
    if(state.inVehicle){ state.cameraMode=state.cameraMode==='3P'?'1P':'3P'; cockpitGroup.visible=(state.cameraMode==='1P' && state.inVehicle.vehType!=='tank' && state.inVehicle.vehType!=='chopper' && !isTwoWheeler(state.inVehicle)); }
    else { state.cameraMode=state.cameraMode==='3P'?'1P':'3P'; if(state.cameraMode==='1P')state.aiming=false; }
    state.pitch = Math.max(state.cameraMode==='1P'?-1.15:-0.72, Math.min(state.cameraMode==='1P'?1.15:0.72, state.pitch));
    state.smoothCamDist = state.aiming ? 3.2 : 5.6;
    const b=$('btnCamTop'); if(b){b.textContent=state.cameraMode==='1P'?'FPP':'TPP'; b.classList.toggle('fpp',state.cameraMode==='1P');}
    updateCrosshair(); showToast(state.cameraMode==='1P'?'First-Person Camera':'Third-Person Camera');
  }
  function updateCrosshair(){
    const ch=$('crosshair'), wp=WEAPONS[state.weaponIdx], isRpg=!state.inVehicle&&wp.id==='rpg';
    const isArmedVeh = !!(state.inVehicle && state.inVehicle.isMilitary && (state.inVehicle.vehType==='tank'||state.inVehicle.vehType==='apc'||state.inVehicle.vehType==='chopper'));
    ch.classList.toggle('rpg', isRpg || (state.inVehicle && state.inVehicle.vehType==='tank'));
    ch.classList.toggle('ads', !isRpg && !state.inVehicle && state.aiming && !(state.cameraMode==='1P' && wp.id==='fists'));
    if(state.inWallShop||state.inEspressoShop||state.inCashRegister){ch.style.display='none';return;}
    if(!isArmedVeh){ ch.style.left='50%'; ch.style.top='50%'; }
    ch.style.display=(state.inVehicle && state.cameraMode==='1P' && !isArmedVeh)?'none':'block';
    $('sniperScope').style.display=(!state.inVehicle&&state.aiming&&wp.id==='sniper')?'block':'none';
    if(window._vhHudCtrl) window._vhHudCtrl.sync();
  }

  function findBestEnterableVehicle(){
    const fx = -Math.sin(state.yaw || 0), fz = -Math.cos(state.yaw || 0);
    let bestCar = null, bestScore = -999;
    for(let i=0;i<vehicles.length;i++){
      const v = vehicles[i];
      if(!v || v.dead) continue;
      const dx = v.x - state.x, dz = v.z - state.z;
      const d = Math.hypot(dx, dz);
      if(d >= 5.2) continue;
      const align = (d > 0.001) ? ((dx / d) * fx + (dz / d) * fz) : 1.0;
      const score = align * 2.4 - d * 0.28;
      if(score > bestScore){ bestScore = score; bestCar = v; }
    }
    return bestCar;
  }

  function smartInteract(){
    if(state.inVehicle){
      if(Math.hypot(MOD_POS.doorX-state.x,MOD_POS.doorZ-state.z)<7.5){ openModShop(); return; }
      exitVehicle(); return;
    }
    const nearElev = elevators.find(e=>Math.hypot(e.x-state.x,e.z-state.z)<2.8 && Math.abs(e.y-state.y)<1.8);
    if(nearElev){ const nf=(nearElev.floor%nearElev.floors)+1; nearElev.floor=nf; state.x=nearElev.bldgX; state.z=nearElev.bldgZ-4.5; state.y=nearElev.baseY+(nf-1)*nearElev.fh; state.vy=0; AudioSys.chime(); showToast(`${nearElev.bldgName} • Floor ${nf}`); return; }
    const nearDoor = doors.find(d=>Math.hypot(d.x-state.x,d.z-state.z)<3.0 && Math.abs(d.y-state.y)<2.2);
    if(nearDoor){ nearDoor.isOpen=!nearDoor.isOpen; nearDoor.targetAngle=nearDoor.isOpen?nearDoor.openAngle:0; AudioSys.hit(); showToast(nearDoor.isOpen?`${nearDoor.label} opened`:`${nearDoor.label} closed`); return; }
    const nearProp = interactProps.find(p=>Math.hypot(p.x-state.x,p.z-state.z)<3.0 && Math.abs(p.y-state.y)<2.2);
    if(nearProp){
      if(nearProp.type==='bed'){state.hp=100;state.armor=100;saveProgress();AudioSys.chime();updateHud();showToast('Rested and game saved!');}
      else if(nearProp.type==='fridge'){state.hp=Math.min(100,state.hp+35);AudioSys.chime();updateHud();showToast('Ate from the fridge (+35 HP)');}
      else if(nearProp.type==='shower'){state.hp=Math.min(100,state.hp+25);state.armor=Math.min(100,state.armor+35);AudioSys.chime();updateHud();showToast('Refreshed in the shower!');}
      else if(nearProp.type==='tv'){nearProp.on=!nearProp.on;nearProp.tvMesh.material.emissive.setHex(nearProp.on?0x38bdf8:0x000000);AudioSys.hit();showToast(nearProp.on?'TV turned on':'TV turned off');}
      else if(nearProp.type==='gold'){if(state.goldReady){state.goldReady=false;state.goldTimer=90;state.cash+=3000;saveProgress();addWanted(3,true);AudioSys.chime();missionEvent('rob_bank');updateHud();showToast('Robbed the vault! +$3,000');}else showToast(`Vault refills in ${Math.ceil(state.goldTimer)} seconds`);}
      return;
    }
    if(Math.hypot(BASE_ARMORY_POS.x-state.x,BASE_ARMORY_POS.z-state.z)<8.5){
      WEAPONS.forEach(w=>{ w.owned=true; if(w.id!=='fists'){ w.ammo=w.magSize; w.reserve=w.magSize*6; } });
      AudioSys.chime(); saveProgress(); updateHud();
      showToast('Base Armory: all weapons and ammo supplied for free!'); return;
    }
    if(isNearCashRegister() || isNearEspresso()){
      if(isNearCashRegister() && isNearEspresso()){
        const rp = getCafeWorldPos(CAFE_REGISTER_LOCAL.x, 0, CAFE_REGISTER_LOCAL.z);
        const ep = getCafeWorldPos(-1.6, 0, -3.25);
        if(Math.hypot(rp.x - state.x, rp.z - state.z) <= Math.hypot(ep.x - state.x, ep.z - state.z)){ openCashRegister(); return; }
        openEspressoShop(); return;
      }
      if(isNearCashRegister()){ openCashRegister(); return; }
      openEspressoShop(); return;
    }
    if(Math.hypot((SHOP_POS.x-1.1)-state.x,(SHOP_POS.z+1.15)-state.z)<3.8||Math.hypot(SHOP_POS.x-state.x,SHOP_POS.z-state.z)<5.2){missionEvent('open_shop');openWallShop();return;}
    if(Math.hypot(MOD_POS.doorX-state.x,MOD_POS.doorZ-state.z)<6.5){openModShop();return;}
    const npc=npcs.find(n=>!n.dead&&Math.hypot(n.x-state.x,n.z-state.z)<3.6); if(npc){openNpcChat(npc);return;}
    const car=findBestEnterableVehicle(); if(car)enterVehicle(car);
  }

  let _ctxEls = null;
  function updateContextButtons(){
    if(!_ctxEls) _ctxEls = { cCar:$('ctxCar'), cNpc:$('ctxNpc'), cSale:$('ctxSale'), cShop:$('ctxShop'), cReg:$('ctxRegister'), cMod:$('ctxMod'), cDoor:$('ctxDoor'), cProp:$('ctxProp'), cElev:$('ctxElev') };
    const {cCar,cNpc,cSale,cShop,cReg,cMod,cDoor,cProp,cElev} = _ctxEls;
    [cCar,cNpc,cSale,cShop,cReg,cMod,cDoor,cProp,cElev].forEach(b=>b.classList.remove('show'));
    if(state.inWallShop || state.inEspressoShop || state.inCashRegister)return;
    if(state.inVehicle){
      if(Math.hypot(MOD_POS.doorX-state.x,MOD_POS.doorZ-state.z)<7.5){
        cMod.textContent='GARAGE';
        cMod.classList.add('show');
      }
      return;
    }
    const nearElev = elevators.find(e=>Math.hypot(e.x-state.x,e.z-state.z)<2.8 && Math.abs(e.y-state.y)<1.8);
    if(nearElev){cElev.textContent=`LIFT F${nearElev.floor}`;cElev.classList.add('show');}
    const nearDoor = doors.find(d=>Math.hypot(d.x-state.x,d.z-state.z)<3.0 && Math.abs(d.y-state.y)<2.2);
    if(nearDoor){cDoor.textContent=nearDoor.isOpen?'CLOSE':'OPEN';cDoor.classList.add('show');}
    const nearProp = interactProps.find(p=>Math.hypot(p.x-state.x,p.z-state.z)<3.0 && Math.abs(p.y-state.y)<2.2);
    if(nearProp){cProp.textContent='USE';cProp.classList.add('show');}
    if(Math.hypot(BASE_ARMORY_POS.x-state.x,BASE_ARMORY_POS.z-state.z)<8.5){ cShop.textContent='ARMORY'; cShop.classList.add('show'); }
    else if(isNearEspresso() && canAccessCafeEspresso()){ cShop.textContent='COFFEE'; cShop.classList.add('show'); }
    if(isNearCashRegister() && canAccessCafeRegister()){ cReg.textContent='Register'; cReg.classList.add('show'); }
    else if(Math.hypot((SHOP_POS.x-1.1)-state.x,(SHOP_POS.z+1.15)-state.z)<3.8||Math.hypot(SHOP_POS.x-state.x,SHOP_POS.z-state.z)<5.2){ cShop.textContent='SHOP'; cShop.classList.add('show'); }
    if(Math.hypot(MOD_POS.doorX-state.x,MOD_POS.doorZ-state.z)<6.5){
      cMod.textContent='CAR ONLY';
      cMod.classList.add('show');
    }
    const npc=npcs.find(n=>!n.dead&&Math.hypot(n.x-state.x,n.z-state.z)<3.6);
    if((npc || (isNearCafeWorker() && !(state.wanted > 0)) || isNearBrinksCollector())){cNpc.textContent='TALK';cNpc.classList.add('show');}
    const _nearCust = canPlayerSellAtCafe() ? isNearCafeCustomer() : null;
    if(_nearCust && !activeHandover){
      const _heldForSale = getHeldCafeItem();
      const _canSellNow = !_heldForSale || (!!_nearCust._orderAccepted && doesHeldItemMatchOrder(_heldForSale, _nearCust._cafeOrder));
      if(_canSellNow){cSale.textContent='Sale';cSale.classList.add('show');}
    }
    const car=findBestEnterableVehicle(); if(car && !state.vehTrans){if(!cCar.querySelector('svg'))cCar.innerHTML='<svg width="30" height="30" viewBox="0 0 32 32" fill="none" stroke="#f8fafc" stroke-width="2.2"><circle cx="16" cy="16" r="11"/><circle cx="16" cy="16" r="2.6" fill="#f8fafc"/><path d="M5.5 14.5h8.2M18.3 14.5h8.2M16 18.6v8.2"/></svg><span>DRIVE</span>';cCar.classList.add('show');}
  }

  function updateHud(){
    const wp=WEAPONS[state.weaponIdx]; $('cashText').textContent='$'+Math.floor(state.cash||0).toLocaleString();
    const hpRounded=Math.max(0,Math.round(state.hp||0)), armRounded=Math.max(0,Math.round(state.armor||0));
    $('hpBar').style.width=hpRounded+'%'; $('armBar').style.width=armRounded+'%';
    $('hpTxt').textContent=hpRounded; $('armTxt').textContent=armRounded;
    $('barsWrap').classList.toggle('low-hp', hpRounded<=30 && !state.dead);
    $('weaponName').textContent=wp.name;
    $('ammoText').textContent=wp.id==='fists'?'∞':`${wp.ammo} / ${wp.reserve}`;
    $('nitroFill').style.width=Math.max(0,Math.min(100,state.nitro||0))+'%';
    const stars=$('wantedStars').children;
    for(let i=0;i<5;i++){stars[i].classList.toggle('on',i<state.wanted);stars[i].classList.toggle('evading',i<state.wanted&&state.evading);}
    $('evadePill').classList.toggle('show',state.wanted>0&&state.evading);
    if(state.inVehicle && state.inVehicle.vehType==='chopper'){
      const gNow=getGroundHeight(state.inVehicle.x,state.inVehicle.z,state.inVehicle.y);
      const alt=Math.max(0,Math.round(state.inVehicle.y-gNow));
      $('carMeta').textContent=`${state.inVehicle.spec.name} • Alt ${alt} m`;
    }
    if(window._vhHudCtrl) window._vhHudCtrl.sync();
    if(typeof syncVhLv === 'function') syncVhLv();
  }

  const mmCanvas=$('minimap'), mmCtx=mmCanvas.getContext('2d');
  function drawMapOnCanvas(cvs,scale,zoom,showAll){
    const ctx=(cvs===mmCanvas?mmCtx:cvs.getContext('2d')),w=cvs.width,h=cvs.height; ctx.clearRect(0,0,w,h); ctx.fillStyle='#0d1526'; ctx.fillRect(0,0,w,h);
    ctx.save(); ctx.translate(w/2,h/2); if(!zoom)ctx.rotate(state.yaw);
    const toM=v=>v*scale;
    ctx.fillStyle='#252f42';
    [-96,0,96].forEach(o=>{ ctx.fillRect(toM(o-state.x)-toM(10),toM(-WORLD_HALF-state.z),toM(20),toM(WORLD_HALF*2)); ctx.fillRect(toM(-WORLD_HALF-state.x),toM(o-state.z)-toM(10),toM(WORLD_HALF*2),toM(20)); });
    ctx.strokeStyle='#facc1566'; ctx.lineWidth=1.2; ctx.strokeRect(toM(-WORLD_HALF-state.x),toM(-WORLD_HALF-state.z),toM(WORLD_HALF*2),toM(WORLD_HALF*2));
    ctx.fillStyle='#3f4d2d66'; ctx.fillRect(toM(BASE_MIN_X-state.x),toM(BASE_MIN_Z-state.z),toM(400),toM(400));
    ctx.strokeStyle='#eab308aa'; ctx.lineWidth=1.4; ctx.strokeRect(toM(BASE_MIN_X-state.x),toM(BASE_MIN_Z-state.z),toM(400),toM(400));
    ctx.fillStyle='#252f42';
    ctx.fillRect(toM(BASE_MIN_X-state.x),toM(-9-state.z),toM(400),toM(18));
    ctx.fillRect(toM(BASE_CX-9-state.x),toM(BASE_MIN_Z-state.z),toM(18),toM(400));
    // [Stage A] Base armory marker removed
    ctx.fillStyle='#38bdf8'; ctx.beginPath(); ctx.arc(toM(BASE_HELI_POS.x-state.x),toM(BASE_HELI_POS.z-state.z),4,0,Math.PI*2); ctx.fill();
    // [Stage A] House, building, police, bank, and gun shop markers removed
    ctx.fillStyle='#a855f7';ctx.beginPath();ctx.arc(toM(MOD_POS.x-state.x),toM(MOD_POS.z-state.z),4.5,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#ef4444';ctx.beginPath();ctx.arc(toM(SHOP_POS.x-state.x),toM(SHOP_POS.z-state.z),4.5,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#fde68a';ctx.beginPath();ctx.arc(toM(CAFE_POS.x-state.x),toM(CAFE_POS.z-state.z),4.5,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#f59e0b';ctx.fillRect(toM(HQ_POS.x-state.x)-5,toM(HQ_POS.z-state.z)-5,10,10);
    const am=getActiveMission();
    if(am&&am.target){const tx=toM(am.target[0]-state.x),tz=toM(am.target[1]-state.z);ctx.strokeStyle='#facc15';ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(tx,tz,7,0,Math.PI*2);ctx.stroke();}
    vehicles.forEach(v=>{if(v.dead)return;const vx=toM(v.x-state.x),vz=toM(v.z-state.z);if(!showAll&&(Math.abs(vx)>w*0.52||Math.abs(vz)>h*0.52))return;ctx.fillStyle=v.isPolice?'#38bdf8':(v.isTraffic?'#94a3b8':'#f59e0b');ctx.fillRect(vx-2.5,vz-2.5,5,5);});
    if(chopper.active){const hx=toM(chopper.x-state.x),hz=toM(chopper.z-state.z);ctx.strokeStyle='#ef4444';ctx.lineWidth=2;ctx.beginPath();ctx.arc(hx,hz,6,0,Math.PI*2);ctx.stroke();}
    ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(0,-6);ctx.lineTo(4.5,5);ctx.lineTo(-4.5,5);ctx.closePath();ctx.fill();
    ctx.restore();
  }
  function drawMinimap(){ drawMapOnCanvas(mmCanvas,0.56,false,false); }

  // =========================================================================
  // 11. MAIN LOOP
  // =========================================================================
  let lastT=performance.now(), totT=0, lastHudT=0, currentPlayerSpeed=0;
  const barricadeOfficers=[];
  let barricadeSpawned=false;
  const roadblockCars=[];
  function spawnRoadblockIfNeeded(){
    if(state.wanted<3||barricadeSpawned)return;
    barricadeSpawned=true;
    const ang=state.yaw, dist=34, bx=state.x-Math.sin(ang)*dist, bz=state.z-Math.cos(ang)*dist;
    const rbSpec={name:'Police Roadblock',label:'Roadblock Cruiser',color:0x0f172a,length:4.7,width:2.15,height:1.25,mass:1700,cgY:0.45,maxSpeed:44,accel:32,brake:34,grip:8.4,driftGrip:1.5,turnRate:2.55,rollFactor:0.068,maxHp:260};
    [-3.6,3.6].forEach(off=>{
      const px=bx+Math.cos(ang)*off, pz=bz-Math.sin(ang)*off;
      const b=createCarMesh(rbSpec,true); b.g.position.set(px,0,pz); b.g.rotation.y=ang;
      const vObj={spec:rbSpec,mesh:b.g,chassis:b.chassis,body:b.body,wheels:b.wheels,blMat:b.blMat,redBar:b.redBar,blueBar:b.blueBar,x:px,z:pz,y:0,yaw:ang,vx:0,vz:0,vy:0,speed:0,steer:0,roll:0,pitch:0,_prevVf:0,drifting:false,hp:260,dead:false,respawnTimer:0,isTraffic:false,isPolice:true,isRoadblock:true,_wreckShown:false};
      vehicles.push(vObj); roadblockCars.push(vObj);
      const offMesh=createSpecialPersonMesh(Math.random()<0.38?'police_heavy':'police',{skinHex:Math.random()<0.5?0xe8be94:0xd8a47f,hasShades:true}); offMesh.position.set(px+Math.cos(ang)*1.8,0,pz-Math.sin(ang)*1.8); scene.add(offMesh);
      barricadeOfficers.push({mesh:offMesh,officer:offMesh,x:px+Math.cos(ang)*1.8,z:pz-Math.sin(ang)*1.8,y:0,hp:110,maxHp:110,dead:false,respawnTimer:0,shootCd:1.2});
    });
    showToast('Police roadblock set up ahead!');
  }

  function vhHit(dm,hs,kill){
    showDmgNum(dm,hs);
    if(kill){ state.heat=Math.min(100,state.heat+15); if(state.wanted<5&&state.heat>=state.wanted*20+20)state.wanted++; }
  }

  // =========================================================================
  // SMART OPTIMIZATION: Expanded-FOV Frustum Culling, Grace Period & Dist LOD
  // =========================================================================
  const _cullCam = new THREE.PerspectiveCamera(90, 1, 0.05, 420);
  const _cullFrustum = new THREE.Frustum();
  const _cullMat = new THREE.Matrix4();
  const _cullSphere = new THREE.Sphere();
  const _cullVec = new THREE.Vector3();
  let _perfFrame = 0;
  let _shadowSyncFrame = 0;
  window._vhPerf = { culled: 0, visible: 0, fps: 60 };

  function _setCastShadowRec(obj, val){
    if(!obj || obj._shadowCached === val) return;
    obj._shadowCached = val;
    if(obj.isMesh) obj.castShadow = val;
    if(obj.children){
      for(let i=0;i<obj.children.length;i++) _setCastShadowRec(obj.children[i], val);
    }
  }

  function _applyCullGrace(mesh, x, y, z, radius, maxDist, now, forceKeep, shadowOk){
    if(!mesh) return false;
    const dx = x - camera.position.x;
    const dy = y - camera.position.y;
    const dz = z - camera.position.z;
    const distSq = dx*dx + dy*dy + dz*dz;
    const inNear = distSq < 256; // <16m always kept visible (zero pop-in on fast turns)
    const inMax = distSq <= maxDist * maxDist;

    let visibleNow = forceKeep;
    if(!visibleNow && inMax){
      if(inNear){
        visibleNow = true;
      } else {
        _cullVec.set(x, y, z);
        _cullSphere.set(_cullVec, radius);
        visibleNow = _cullFrustum.intersectsSphere(_cullSphere);
      }
    }

    if(visibleNow){
      mesh.visible = true;
      mesh._visGrace = now + 650; // 650ms grace period before hiding outside margin
      window._vhPerf.visible++;
    } else if(now > (mesh._visGrace || 0)){
      mesh.visible = false;
      window._vhPerf.culled++;
    } else {
      window._vhPerf.visible++;
    }

    // Distance-based shadow LOD with hysteresis (no flickering)
    if(shadowOk && (_shadowSyncFrame === 0)){
      if(distSq < 4225) _setCastShadowRec(mesh, true);       // < 65m ON
      else if(distSq > 5625) _setCastShadowRec(mesh, false); // > 75m OFF
    }
    return mesh.visible;
  }

  function updateSmartCullingAndLOD(now){
    _perfFrame = (_perfFrame + 1) & 3;
    _shadowSyncFrame = (_shadowSyncFrame + 1) % 10;
    window._vhPerf.culled = 0;
    window._vhPerf.visible = 0;

    // Expanded FOV (+24°) & far (+35m) creates a safety buffer so objects render before entering the screen
    _cullCam.fov = Math.min(130, camera.fov + 24);
    _cullCam.aspect = camera.aspect;
    _cullCam.near = camera.near;
    _cullCam.far = camera.far + 35;
    _cullCam.position.copy(camera.position);
    _cullCam.quaternion.copy(camera.quaternion);
    _cullCam.updateProjectionMatrix();
    _cullCam.updateMatrixWorld(true);
    _cullMat.multiplyMatrices(_cullCam.projectionMatrix, _cullCam.matrixWorldInverse);
    _cullFrustum.setFromProjectionMatrix(_cullMat);

    // Vehicles
    for(let i=0;i<vehicles.length;i++){
      const v = vehicles[i];
      if(!v || !v.mesh) continue;
      _applyCullGrace(v.mesh, v.x, v.y + 1.4, v.z, v.vehType==='chopper'?7.5:5.5, 260, now, v===state.inVehicle, true);
    }

    // NPCs
    for(let i=0;i<npcs.length;i++){
      const n = npcs[i];
      if(!n || !n.mesh) continue;
      _applyCullGrace(n.mesh, n.x, n.y + 1.1, n.z, 2.2, 175, now, false, true);
    }

    // Base Soldiers
    for(let i=0;i<baseSoldiers.length;i++){
      const s = baseSoldiers[i];
      if(!s || !s.mesh) continue;
      _applyCullGrace(s.mesh, s.x, s.y + 1.1, s.z, 2.2, 195, now, false, true);
    }

    // Barricade Officers
    for(let i=0;i<barricadeOfficers.length;i++){
      const u = barricadeOfficers[i];
      if(!u || !u.officer) continue;
      _applyCullGrace(u.officer, u.x, u.y + 1.1, u.z, 2.2, 185, now, false, true);
    }

    // Pickups
    for(let i=0;i<pickups.length;i++){
      const p = pickups[i];
      if(!p || !p.mesh || !p.active) continue;
      _applyCullGrace(p.mesh, p.x, (p.y||0) + 0.8, p.z, 1.8, 140, now, false, false);
    }
  }

  function getNearestPoliceCarDist() {
    let minD = Infinity;
    if (typeof policeUnits !== 'undefined' && Array.isArray(policeUnits)) {
      for (let i = 0; i < policeUnits.length; i++) {
        const u = policeUnits[i];
        if (!u || u.dead) continue;
        if (u.carObj && !u.carObj.dead) {
          const d = Math.hypot(u.carObj.x - state.x, u.carObj.z - state.z);
          if (d < minD) minD = d;
        }
        if (u.dismounted && typeof u.ox === 'number' && typeof u.oz === 'number') {
          const dOff = Math.hypot(u.ox - state.x, u.oz - state.z);
          if (dOff < minD) minD = dOff;
        }
      }
    }
    return minD;
  }

  let _lastValidCamX = 0, _lastValidCamY = 2, _lastValidCamZ = 6, _lastErrMsg = '';
