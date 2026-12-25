  // =========================================================================
  // 12. UI BINDINGS & INIT
  // =========================================================================
  const _startGameHandler = (e) => {
    if (state.started) return;
    if (e && typeof e.preventDefault === 'function' && e.type === 'touchend') e.preventDefault();
    state.started = true;
    const ov = $('startOverlay'); if (ov) { ov.style.display = 'none'; ov.style.pointerEvents = 'none'; }
    const hd = $('hud'); if (hd) hd.style.display = 'block';
    try { AudioSys.init(); } catch(_){}
    try { setDrivingControlsVisible(false); } catch(_){}
    try { setOnFootControlsVisible(true); } catch(_){}
    try {
      const startWp = (WEAPONS[state.weaponIdx] && WEAPONS[state.weaponIdx].owned) ? state.weaponIdx : 0;
      equipWeapon(startWp, false);
    } catch(_){}
    try {
      startMission((typeof window._savedMissionIdx === 'number' && window._savedMissionIdx < MISSIONS.length) ? window._savedMissionIdx : 0);
    } catch(_){}
    try { updateHud(); } catch(_){}
    try { if (typeof vhWake === 'function') vhWake(); } catch(_){}
  };
  const _startBtnEl = $('startBtn');
  if (_startBtnEl) {
    _startBtnEl.addEventListener('click', _startGameHandler);
    _startBtnEl.addEventListener('touchend', _startGameHandler, { passive: false });
    _startBtnEl.addEventListener('pointerup', _startGameHandler);
  }
  $('respawnBtn').addEventListener('click', ()=>{
    state.dead=false; state.hp=100; state.armor=100; state.wanted=0; state.heat=0; state.evading=false;
    state.x=0; state.y=0; state.z=4; state.vy=0; state._lastAiX=0; state._lastAiZ=4;
    state.stance='stand'; syncStanceButtons(); hideTargetInfo();
    AI.arrest=0;
    if(typeof chopper!=='undefined' && chopper){ chopper.active=false; chopper.respawnTimer=0; if(chopper.mesh) chopper.mesh.visible=false; }
    policeUnits.forEach(u=>{
      u.dismounted=false; u.shootCd=1.2; u._stunTimer=0; u._spinVel=0; u._ramCd=0;
      if(u.officer) u.officer.visible=false;
      const c=u.carObj;
      if(c){
        c.vx=0; c.vz=0; c.speed=0;
        if(c.redBar) c.redBar.material.color.setHex(0x334155);
        if(c.blueBar) c.blueBar.material.color.setHex(0x334155);
        if(c._homeX!==undefined){ c.x=c._homeX; c.y=c._homeY||0; c.z=c._homeZ; c.yaw=c._homeYaw||0; c.mesh.position.set(c.x,c.y,c.z); }
      }
    });
    barricadeOfficers.forEach(u=>{ u.shootCd=1.2; if(u.dead && u.mesh){ if(u.mesh.parent) u.mesh.parent.remove(u.mesh); if(typeof disposeObject3D==='function') disposeObject3D(u.mesh); } });
    playerGroup.rotation.set(0,state.yaw,0);
    vhReleaseAll(); baseAlerted=false; state.vehTrans=null; playerGroup.scale.set(1,1,1);
    state.reloading=false; $('reloadWrap').style.display='none';
    state.parachuteOpen=false; parachuteGroup.visible=false; state.obsAction=null; state._maxFallVy=0;
    state._bikeCrashPhase=null; state._bikePickup=null; state._droppedWeapon=null;
    state.heldCoffee=null; state.heldDonut=null; state.heldTray=null;
    state.inCashRegister=false; state.inEspressoShop=false; state.inWallShop=false;
    state.armorTier=0; state.armorHits=0; state.armorMaxHits=0;
    if (typeof UtilityAI !== 'undefined' && UtilityAI.CrimeSystem) { UtilityAI.CrimeSystem.active = false; }
    if (typeof closeModals === 'function') closeModals();
    $('wastedOverlay').classList.remove('open');
    setOnFootControlsVisible(true);
    updateHud();
  });
  bindMultiTap('btnCamTop', ()=>{AudioSys.init();toggleCamera();});
  bindMultiTap('btnExitCar', exitVehicle);
  bindMultiTap('btnRadio', cycleRadio);
  bindMultiTap('btnHorn', ()=>{AudioSys.horn();npcs.forEach(n=>{if(!n.dead&&Math.hypot(n.x-state.x,n.z-state.z)<14){initAiTraits(n,'npc');if(n.temper>=8){n.state='FIGHT';n.fleeTimer=8;}else if(n.temper>=4){n.state='FLEE';n.fleeTimer=3;}}});});
  $('btnNitro').addEventListener('touchstart', e=>{e.preventDefault();window._nitroHeld=true;$('btnNitro').classList.add('active');},{passive:false});
  $('btnNitro').addEventListener('touchend', ()=>{window._nitroHeld=false;$('btnNitro').classList.remove('active');});
  $('btnNitro').addEventListener('mousedown', ()=>{window._nitroHeld=true;$('btnNitro').classList.add('active');});
  $('btnNitro').addEventListener('mouseup', ()=>{window._nitroHeld=false;$('btnNitro').classList.remove('active');});
  function bindHold(id, flag){
    const el=$(id); if(!el)return;
    const on=e=>{e.preventDefault();window[flag]=true;el.classList.add('active');};
    const off=()=>{window[flag]=false;el.classList.remove('active');};
    el.addEventListener('touchstart',on,{passive:false}); el.addEventListener('touchend',off); el.addEventListener('touchcancel',off);
    el.addEventListener('mousedown',on); window.addEventListener('mouseup',off);
  }
  bindHold('btnHeliUp','_heliUpHeld');
  bindHold('btnHeliDown','_heliDownHeld');
  bindHold('btnVehFire','_vehFireHeld');
  const btnDr=$('btnDrift');
  btnDr.addEventListener('touchstart',e=>{e.preventDefault();touch.driftHeld=true;btnDr.classList.add('active');},{passive:false});
  btnDr.addEventListener('touchend',()=>{touch.driftHeld=false;btnDr.classList.remove('active');});
  btnDr.addEventListener('mousedown',()=>{touch.driftHeld=true;btnDr.classList.add('active');});
  btnDr.addEventListener('mouseup',()=>{touch.driftHeld=false;btnDr.classList.remove('active');});
  bindMultiTap('btnAim',()=>{if(state.dead||state.activeModal||state.inWallShop||state.inVehicle)return;state.aiming=!state.aiming;$('btnAim').classList.toggle('active',state.aiming);updateCrosshair();});
  bindMultiTap('btnReload',startReload);
  bindMultiTap('btnJump',()=>{if(!state.inVehicle){const gY=getGroundHeight(state.x,state.z,state.y);if(state.y<=gY+0.08){state.vy=7.8;state.stance='stand';syncStanceButtons();}else if(!state.parachuteOpen&&state.y>gY+4.5&&state.vy<-4.0){state.parachuteOpen=true;parachuteGroup.visible=true;AudioSys.chime();showToast('🪂 Parachute deployed!');}}});
  $('btnPrevWp').addEventListener('click',()=>{for(let i=1;i<=WEAPONS.length;i++){const p=(state.weaponIdx-i+WEAPONS.length)%WEAPONS.length;if(WEAPONS[p].owned){equipWeapon(p,true);break;}}});
  $('btnInspect').addEventListener('click',triggerInspect);
  $('timeBtn').addEventListener('click',()=>applyTimePreset(state.timeMode+1));
  $('weatherBtn').addEventListener('click',()=>applyWeather(weatherMode+1));
  $('audioBtn').addEventListener('click',()=>{AudioSys.muted=!AudioSys.muted;AudioSys.setMuted(AudioSys.muted);$('audioBtn').textContent=AudioSys.muted?'🔇':'🔊';});
  $('missionBtn').addEventListener('click',()=>startMission(activeMissionIdx<0?0:activeMissionIdx+1));
  $('missionSkipBtn').addEventListener('click',e=>{e.stopPropagation();startMission(activeMissionIdx<0?0:activeMissionIdx+1);});
  $('shopQuickBtn').addEventListener('click',()=>{AudioSys.init();missionEvent('open_shop');openWallShop();});
  $('ctxCar').addEventListener('click',()=>{const c=findBestEnterableVehicle();if(c)enterVehicle(c);});
  $('ctxNpc').addEventListener('click',()=>{if(isNearBrinksCollector()){openBrinksChat();return;}if(isNearCafeWorker()){openCafeWorkerChat();return;}const n=npcs.find(p=>!p.dead&&Math.hypot(p.x-state.x,p.z-state.z)<3.6);if(n)openNpcChat(n);});
  $('ctxShop').addEventListener('click',()=>{ if(isNearEspresso()){ if(canAccessCafeEspresso()) openEspressoShop(); }else{missionEvent('open_shop');openWallShop();} });
  $('ctxRegister').addEventListener('click',()=>{ if(isNearCashRegister()) openCashRegister(); });
  $('ctxMod').addEventListener('click',openModShop);
  $('ctxDoor').addEventListener('click',smartInteract);
  $('ctxProp').addEventListener('click',smartInteract);
  $('ctxElev').addEventListener('click',smartInteract);
  $('closeModBtn').addEventListener('click',closeModals);
  $('closeNpcBtn').addEventListener('click',closeModals);
  $('npcSendBtn').addEventListener('click',()=>sendNpcMsg($('npcInput').value));
  $('npcInput').addEventListener('keydown',e=>{if(e.key==='Enter')sendNpcMsg($('npcInput').value);});

  const MINIMAP_CFG={size:132,scale:0.56,zoom:false,showAll:false,quality:isMobile?'low':'high'};
  window.vhSens=parseFloat(localStorage.getItem('vh_sens')||'1')||1;
  window.vhFov1P=Math.max(45,Math.min(95,parseFloat(localStorage.getItem('vh_fov_1p')||'90')||90));
  window.vhFov3P=Math.max(45,Math.min(95,parseFloat(localStorage.getItem('vh_fov_3p')||localStorage.getItem('vh_fov')||'58')||58));
  window.getActiveVhFov=function(){const is1P=(typeof state!=='undefined'&&state&&state.cameraMode==='1P');const raw=is1P?window.vhFov1P:window.vhFov3P;return Math.max(45,Math.min(95,raw||(is1P?90:58)));};
  window.vhFov=window.getActiveVhFov();
  let vhQuality=localStorage.getItem('vh_q')||MINIMAP_CFG.quality, vhShow=localStorage.getItem('vh_sh')!=='0';
  function applyVH(){
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,vhQuality==='low'?1:1.6));
    $('vhQ').textContent='GFX: '+(vhQuality==='low'?'LOW':'HIGH');
    $('vhSh').textContent='SHADOWS: '+(vhShow?'ON':'OFF');
    sunLight.castShadow=vhShow;
  }
  applyVH();
  $('vhGear').onclick=()=>{$('vhS').value=window.vhSens;const curFov=window.getActiveVhFov();window.vhFov=curFov;const fEl=$('vhFov');if(fEl){fEl.value=curFov;const fv=$('vhFovVal');if(fv)fv.textContent=Math.round(curFov)+'°';}$('vhMenu').classList.add('open');if(document.pointerLockElement)document.exitPointerLock();};
  $('vhGo').onclick=()=>$('vhMenu').classList.remove('open');
  $('vhS').oninput=e=>{window.vhSens=+e.target.value;localStorage.setItem('vh_sens',window.vhSens);};
  if($('vhFov'))$('vhFov').oninput=e=>{const v=+e.target.value;const is1P=(typeof state!=='undefined'&&state&&state.cameraMode==='1P');if(is1P){window.vhFov1P=v;localStorage.setItem('vh_fov_1p',v);}else{window.vhFov3P=v;localStorage.setItem('vh_fov_3p',v);localStorage.setItem('vh_fov',v);}window.vhFov=v;const fv=$('vhFovVal');if(fv)fv.textContent=Math.round(v)+'°';syncViewportSize();};
  $('vhQ').onclick=()=>{vhQuality=vhQuality==='low'?'high':'low';localStorage.setItem('vh_q',vhQuality);applyVH();};
  $('vhSh').onclick=()=>{vhShow=!vhShow;localStorage.setItem('vh_sh',vhShow?'1':'0');applyVH();};
  (function initDevMenu(){
    const devMenu = $('vhDevMenu');
    const devBtn = $('vhDevBtn');
    const devBack = $('vhDevBack');
    const vehToggle = $('vhDevVehToggle');
    const vehList = $('vhDevVehList');
    const vehArrow = $('vhDevVehArrow');
    const wpToggle = $('vhDevWpToggle');
    const wpList = $('vhDevWpList');
    const wpArrow = $('vhDevWpArrow');
    const moneyToggle = $('vhDevMoneyToggle');
    const moneyList = $('vhDevMoneyList');
    const moneyArrow = $('vhDevMoneyArrow');
    if(!devMenu || !devBtn) return;

    function closeAllPanels(){
      [ [vehToggle, vehList, vehArrow], [wpToggle, wpList, wpArrow], [moneyToggle, moneyList, moneyArrow] ].forEach(([t,p,a])=>{
        if(t) t.classList.remove('open');
        if(p) p.classList.remove('open');
        if(a) a.textContent = '▾';
      });
    }

    function togglePanel(btn, panel, arrow){
      const willOpen = !panel.classList.contains('open');
      closeAllPanels();
      if(willOpen){
        btn.classList.add('open');
        panel.classList.add('open');
        if(arrow) arrow.textContent = '▴';
      }
    }

    function populateVehicles(){
      vehList.innerHTML = '';
      const seen = new Set();
      vehicles.forEach((v, idx)=>{
        if(!v || !v.spec || !v.spec.name) return;
        const key = (v.spec.name || '').trim();
        if(seen.has(key)) return;
        seen.add(key);
        const btn = document.createElement('button');
        btn.textContent = v.spec.name;
        btn.dataset.vidx = String(idx);
        vehList.appendChild(btn);
      });
    }

    function populateWeaponsAndArmor(){
      wpList.innerHTML = '';
      const wpHdr = document.createElement('div');
      wpHdr.className = 'vh-dev-subhdr';
      wpHdr.textContent = 'Weapons';
      wpList.appendChild(wpHdr);
      WEAPONS.forEach((w, idx)=>{
        const btn = document.createElement('button');
        btn.textContent = w.name;
        btn.dataset.wpidx = String(idx);
        wpList.appendChild(btn);
      });
      if(typeof ARMOR_TIERS !== 'undefined'){
        const arHdr = document.createElement('div');
        arHdr.className = 'vh-dev-subhdr';
        arHdr.textContent = 'Vests & Armor';
        wpList.appendChild(arHdr);
        Object.keys(ARMOR_TIERS).forEach(tierId=>{
          const t = ARMOR_TIERS[tierId];
          const btn = document.createElement('button');
          btn.className = 'vh-armor-btn';
          btn.textContent = t.name;
          btn.dataset.armor = tierId;
          wpList.appendChild(btn);
        });
      }
    }

    devBtn.onclick = ()=>{
      populateVehicles();
      populateWeaponsAndArmor();
      closeAllPanels();
      $('vhMenu').classList.remove('open');
      devMenu.classList.add('open');
    };
    if(devBack) devBack.onclick = ()=>{
      devMenu.classList.remove('open');
      $('vhMenu').classList.add('open');
    };
    if(vehToggle) vehToggle.onclick = ()=>{ populateVehicles(); togglePanel(vehToggle, vehList, vehArrow); };
    if(wpToggle) wpToggle.onclick = ()=>{ populateWeaponsAndArmor(); togglePanel(wpToggle, wpList, wpArrow); };
    if(moneyToggle) moneyToggle.onclick = ()=> togglePanel(moneyToggle, moneyList, moneyArrow);

    if(vehList) vehList.addEventListener('click', e=>{
      const b = e.target.closest('button[data-vidx]');
      if(!b) return;
      const protoCar = vehicles[+b.dataset.vidx];
      if(protoCar && protoCar.spec){
        const spX = state.x - Math.sin(state.yaw) * 5.5;
        const spZ = state.z - Math.cos(state.yaw) * 5.5;
        const safeSp = resolveCol(spX, spZ, 2.2, state.y);
        const spY = getGroundHeight(safeSp.x, safeSp.z, state.y);
        let spawnedCar = null;
        const specClone = { ...protoCar.spec };
        const isHeavyUnique = (protoCar.vehType === 'chopper' || protoCar.vehType === 'tank' || protoCar.vehType === 'apc');
        try {
          if (!isHeavyUnique && typeof isTwoWheeler === 'function' && isTwoWheeler(protoCar) && typeof createTwoWheelerMesh === 'function') {
            const built = createTwoWheelerMesh(specClone);
            built.g.position.set(safeSp.x, spY, safeSp.z);
            built.g.rotation.y = state.yaw;
            scene.add(built.g);
            spawnedCar = {
              spec: specClone, mesh: built.g, chassis: built.chassis, body: built.body,
              wheels: built.wheels, steerPivot: built.steerPivot, dashBar: built.dashBar,
              blMat: built.blMat, vehType: protoCar.vehType,
              x: safeSp.x, z: safeSp.z, y: spY, yaw: state.yaw, vx: 0, vz: 0, vy: 0,
              speed: 0, steer: 0, roll: 0, pitch: 0, _prevVf: 0, drifting: false,
              hp: specClone.maxHp || 160, dead: false, respawnTimer: 0,
              isTraffic: false, isPolice: false, isMilitary: false, _devSpawned: true, _wreckShown: false
            };
            vehicles.push(spawnedCar);
          } else if (!isHeavyUnique && typeof createCarMesh === 'function') {
            const built = createCarMesh(specClone, !!protoCar.isPolice);
            built.g.position.set(safeSp.x, spY, safeSp.z);
            built.g.rotation.y = state.yaw;
            scene.add(built.g);
            spawnedCar = {
              spec: specClone, mesh: built.g, chassis: built.chassis, body: built.body,
              wheels: built.wheels, blMat: built.blMat, redBar: built.redBar, blueBar: built.blueBar,
              x: safeSp.x, z: safeSp.z, y: spY, yaw: state.yaw, vx: 0, vz: 0, vy: 0,
              speed: 0, steer: 0, roll: 0, pitch: 0, _prevVf: 0, drifting: false,
              hp: specClone.maxHp || 240, dead: false, respawnTimer: 0,
              isTraffic: false, isPolice: !!protoCar.isPolice, isMilitary: !!protoCar.isMilitary,
              _origColor: specClone.color, _devSpawned: true, _wreckShown: false
            };
            vehicles.push(spawnedCar);
          }
        } catch (_) { spawnedCar = null; }
        if (!spawnedCar) {
          // Fallback for unique military vehicles (chopper/tank/apc)
          protoCar.dead = false;
          protoCar.hp = protoCar.spec.maxHp;
          protoCar._flipped = false; protoCar._rollVel = 0; protoCar._tumbling = false; protoCar._rollAccum = 0; protoCar._settleFace = 0; protoCar.roll = 0; protoCar._rollLift = 0;
          if(protoCar.chassis){ protoCar.chassis.rotation.x = 0; protoCar.chassis.rotation.z = 0; }
          protoCar.mesh.rotation.z = 0;
          protoCar.x = safeSp.x; protoCar.z = safeSp.z; protoCar.y = spY; protoCar.yaw = state.yaw;
          protoCar.vx = protoCar.vz = protoCar.vy = 0;
          protoCar.mesh.position.set(protoCar.x, protoCar.y, protoCar.z);
          spawnedCar = protoCar;
        }
        enterVehicle(spawnedCar);
        showToast(`Spawned ${spawnedCar.spec.name}`);
      }
      devMenu.classList.remove('open');
      $('vhMenu').classList.remove('open');
    });

    if(wpList) wpList.addEventListener('click', e=>{
      const wb = e.target.closest('button[data-wpidx]');
      if(wb){
        const idx = +wb.dataset.wpidx;
        const w = WEAPONS[idx];
        if(w){
          w.owned = true;
          if(w.id !== 'fists'){
            w.ammo = w.magSize;
            w.reserve = Math.max(w.reserve || 0, w.magSize * 5);
          }
          equipWeapon(idx, true);
          saveProgress();
          updateHud();
          if(typeof AudioSys !== 'undefined' && AudioSys.chime) AudioSys.chime();
          showToast(`Selected: ${w.name}`);
        }
        return;
      }
      const ab = e.target.closest('button[data-armor]');
      if(ab){
        const tierId = ab.dataset.armor;
        const tier = ARMOR_TIERS[tierId];
        if(tier){
          state.armorTier = tierId;
          state.armorHits = 0;
          state.armorMaxHits = tier.maxHits;
          state.armor = 100;
          if(typeof attachBodyArmorToPerson === 'function') attachBodyArmorToPerson(playerGroup, tierId);
          saveProgress();
          updateHud();
          if(typeof AudioSys !== 'undefined' && AudioSys.chime) AudioSys.chime();
          showToast(`Equipped: ${tier.name}`);
        }
      }
    });

    if(moneyList) moneyList.addEventListener('click', e=>{
      const mb = e.target.closest('button[data-addcash]');
      if(!mb) return;
      const amt = +mb.dataset.addcash;
      if(!isFinite(amt) || amt <= 0) return;
      state.cash = (state.cash || 0) + amt;
      saveProgress();
      updateHud();
      if(typeof AudioSys !== 'undefined' && AudioSys.chime) AudioSys.chime();
      showToast(`Added $${amt.toLocaleString()}`);
    });
  })();
  // =========================================================================
  // CUSTOM HUD / BUTTON LAYOUT EDITOR (Drag, Resize, Save per-button)
  // =========================================================================
  (function initCustomHudEditor() {
    const HUD_KEY = 'vh_hud_layout_v1';
    const EDITABLE_BTNS = [
      { id: 'vhGear',         label: 'Settings' },
      { id: 'minimap',        label: 'Map' },
      { id: 'barsWrap',       label: 'Health & Armor' },
      { id: 'wantedStars',    label: 'Wanted Stars' },
      { id: 'locPill',        label: 'Zone Name' },
      { id: 'btnUaiDebug',    label: 'AI' },
      { id: 'timeBtn',        label: 'Time / Sun' },
      { id: 'weatherBtn',     label: 'Weather' },
      { id: 'audioBtn',       label: 'Audio' },
      { id: 'missionBtn',     label: 'Mission Button' },
      { id: 'shopQuickBtn',   label: 'Quick Shop' },
      { id: 'btnRotateFs',    label: 'Fullscreen' },
      { id: 'btnShootRight',  label: 'Fire / Punch (Right)' },
      { id: 'btnShootLeft',   label: 'Fire / Punch (Left)' },
      { id: 'btnAim',         label: 'Aim / Block' },
      { id: 'btnReload',      label: 'Reload' },
      { id: 'btnJump',        label: 'Jump' },
      { id: 'btnCrouch',      label: 'Crouch' },
      { id: 'btnProne',       label: 'Prone' },
      { id: 'btnCamTop',      label: 'FPP/TPP View' },
      { id: 'btnInspect',     label: 'Inspect Weapon' },
      { id: 'btnPrevWp',      label: 'Switch Weapon' },
      { id: 'joystickZone',   label: 'Move Joystick' },
      { id: 'weaponTray',     label: 'Weapon Wheel' },
      { id: 'btnExitCar',     label: 'Exit Vehicle' },
      { id: 'btnHorn',        label: 'Horn' },
      { id: 'btnRadio',       label: 'Radio' },
      { id: 'btnDrift',       label: 'Drift' },
      { id: 'btnVehFire',     label: 'Vehicle Fire' },
      { id: 'btnHeliUp',      label: 'Heli Up' },
      { id: 'btnHeliDown',    label: 'Heli Down' },
      { id: 'ctxCar',         label: 'Enter Vehicle' },
      { id: 'ctxNpc',         label: 'TALK' },
      { id: 'ctxSale',        label: 'Sale' },
      { id: 'ctxShop',        label: 'Shop / Cafe' },
      { id: 'ctxRegister',    label: 'Register' },
      { id: 'ctxMod',         label: 'Garage' },
      { id: 'ctxDoor',        label: 'Door' },
      { id: 'ctxProp',        label: 'Use' },
      { id: 'ctxElev',        label: 'Elevator' }
    ];
    let layout = {};
    try { layout = JSON.parse(localStorage.getItem(HUD_KEY) || '{}') || {}; } catch (_) { layout = {}; }
    let editing = false;
    let selectedId = null;
    let dragInfo = null;

    let styleEl = document.getElementById('vhCustomHudStyle');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'vhCustomHudStyle';
      document.head.appendChild(styleEl);
    }

    function applyHudLayout() {
      const rules = [];
      for (const [id, cfg] of Object.entries(layout)) {
        if (!cfg) continue;
        const parts = [];
        if (typeof cfg.lx === 'number' && typeof cfg.ly === 'number') {
          parts.push('position: fixed !important');
          parts.push(`left: ${(cfg.lx * 100).toFixed(2)}vw !important`);
          parts.push(`top: ${(cfg.ly * 100).toFixed(2)}vh !important`);
          parts.push('right: auto !important');
          parts.push('bottom: auto !important');
          parts.push('margin: 0 !important');
        }
        if (typeof cfg.scale === 'number' && cfg.scale !== 1) {
          parts.push(`transform: scale(${cfg.scale.toFixed(2)}) !important`);
          parts.push('transform-origin: center center !important');
        }
        if (parts.length) rules.push(`#${id} { ${parts.join('; ')}; }`);
      }
      styleEl.textContent = rules.join('\n');
    }

    function saveHudLayout() {
      try { localStorage.setItem(HUD_KEY, JSON.stringify(layout)); } catch (_) {}
      applyHudLayout();
    }

    function updateToolbar() {
      const meta = EDITABLE_BTNS.find(b => b.id === selectedId);
      const nameEl = $('vhHudSelName');
      const sizeEl = $('vhHudSize');
      const sizeVal = $('vhHudSizeVal');
      if (nameEl) nameEl.textContent = meta ? meta.label : 'Select a button';
      const sc = (selectedId && layout[selectedId] && typeof layout[selectedId].scale === 'number')
        ? layout[selectedId].scale : 1;
      const pct = Math.round(sc * 100);
      if (sizeEl) sizeEl.value = String(pct);
      if (sizeVal) sizeVal.textContent = pct + '%';
      EDITABLE_BTNS.forEach(b => {
        const el = $(b.id);
        if (el) el.classList.toggle('vh-hud-selected', b.id === selectedId);
      });
    }

    function setEditing(on) {
      editing = on;
      document.body.classList.toggle('vh-hud-editing', on);
      EDITABLE_BTNS.forEach(b => {
        const el = $(b.id);
        if (el) el.classList.toggle('vh-editable-btn', on);
      });
      if (on) {
        $('vhMenu').classList.remove('open');
        if (document.pointerLockElement) document.exitPointerLock();
        if (!selectedId) selectedId = 'btnShootRight';
        updateToolbar();
      } else {
        dragInfo = null;
        EDITABLE_BTNS.forEach(b => {
          const el = $(b.id);
          if (el) el.classList.remove('vh-hud-selected');
        });
        saveHudLayout();
        if (typeof updateContextButtons === 'function') updateContextButtons();
      }
    }

    document.addEventListener('pointerdown', (e) => {
      if (!editing) return;
      if (e.target.closest && e.target.closest('#vhHudBar')) return;
      const hit = e.target.closest && e.target.closest('.vh-editable-btn');
      if (!hit || !hit.id) return;
      e.preventDefault();
      e.stopPropagation();
      selectedId = hit.id;
      const r = hit.getBoundingClientRect();
      dragInfo = {
        id: hit.id,
        pointerId: e.pointerId,
        offX: e.clientX - r.left,
        offY: e.clientY - r.top,
        w: r.width,
        h: r.height
      };
      try { hit.setPointerCapture(e.pointerId); } catch (_) {}
      updateToolbar();
    }, true);

    document.addEventListener('pointermove', (e) => {
      if (!editing || !dragInfo || e.pointerId !== dragInfo.pointerId) return;
      e.preventDefault();
      e.stopPropagation();
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      const nx = Math.max(0, Math.min(vw - 24, e.clientX - dragInfo.offX));
      const ny = Math.max(0, Math.min(vh - 24, e.clientY - dragInfo.offY));
      const prev = layout[dragInfo.id] || {};
      layout[dragInfo.id] = { ...prev, lx: nx / vw, ly: ny / vh, scale: prev.scale || 1 };
      applyHudLayout();
    }, true);

    const endDrag = (e) => {
      if (!editing || !dragInfo || (e.pointerId !== undefined && e.pointerId !== dragInfo.pointerId)) return;
      dragInfo = null;
      saveHudLayout();
    };
    document.addEventListener('pointerup', endDrag, true);
    document.addEventListener('pointercancel', endDrag, true);

    document.addEventListener('click', (e) => {
      if (!editing) return;
      if (e.target.closest && e.target.closest('#vhHudBar')) return;
      if (e.target.closest && e.target.closest('.vh-editable-btn')) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);

    if ($('vhHudEdit')) $('vhHudEdit').addEventListener('click', () => setEditing(true));
    if ($('vhHudSave')) $('vhHudSave').addEventListener('click', () => {
      setEditing(false);
      if (typeof showToast === 'function') showToast('HUD layout saved!');
    });
    if ($('vhHudSize')) $('vhHudSize').addEventListener('input', (e) => {
      if (!selectedId) return;
      const sc = Math.max(0.55, Math.min(1.85, (+e.target.value) / 100));
      layout[selectedId] = { ...(layout[selectedId] || {}), scale: sc };
      if ($('vhHudSizeVal')) $('vhHudSizeVal').textContent = Math.round(sc * 100) + '%';
      applyHudLayout();
    });
    if ($('vhHudResetOne')) $('vhHudResetOne').addEventListener('click', () => {
      if (!selectedId) return;
      delete layout[selectedId];
      saveHudLayout();
      updateToolbar();
      if (typeof showToast === 'function') showToast('Button reset to default');
    });
    if ($('vhHudResetAll')) $('vhHudResetAll').addEventListener('click', () => {
      layout = {};
      saveHudLayout();
      updateToolbar();
      if (typeof showToast === 'function') showToast('All buttons reset to default');
    });

    // Make the #vhHudBar toolbar itself freely draggable so it never blocks top buttons
    const hudBar = $('vhHudBar');
    if (hudBar) {
      let barDrag = null;
      const barHandle = hudBar.querySelector('.vh-hb-title') || hudBar;
      barHandle.addEventListener('pointerdown', (e) => {
        if (!editing) return;
        e.preventDefault();
        e.stopPropagation();
        const r = hudBar.getBoundingClientRect();
        barDrag = { pid: e.pointerId, offX: e.clientX - r.left, offY: e.clientY - r.top };
        try { barHandle.setPointerCapture(e.pointerId); } catch (_) {}
      });
      barHandle.addEventListener('pointermove', (e) => {
        if (!barDrag || e.pointerId !== barDrag.pid) return;
        e.preventDefault();
        e.stopPropagation();
        const vw = Math.max(1, window.innerWidth);
        const vh = Math.max(1, window.innerHeight);
        const r = hudBar.getBoundingClientRect();
        const nx = Math.max(4, Math.min(vw - r.width - 4, e.clientX - barDrag.offX));
        const ny = Math.max(4, Math.min(vh - r.height - 4, e.clientY - barDrag.offY));
        hudBar.style.left = nx + 'px';
        hudBar.style.top = ny + 'px';
        hudBar.style.transform = 'none';
      });
      const endBarDrag = (e) => {
        if (barDrag && (e.pointerId === undefined || e.pointerId === barDrag.pid)) barDrag = null;
      };
      barHandle.addEventListener('pointerup', endBarDrag);
      barHandle.addEventListener('pointercancel', endBarDrag);
    }

    applyHudLayout();
  })();

  $('vhReset').onclick=()=>{localStorage.removeItem('vh3d_save_v4');localStorage.removeItem('vh3d_save_v3');localStorage.removeItem('vh3d_saved_car_v1');location.reload();};
  if($('vhResetSettings')) $('vhResetSettings').onclick=()=>{Object.keys(localStorage).forEach(k=>{if(k.startsWith('vh_'))localStorage.removeItem(k);});location.reload();};
  $('minimap').onclick=()=>{drawMapOnCanvas($('vhBig'),1.32,true,true);$('vhMap').classList.add('open');};
  $('vhMapClose').onclick=()=>$('vhMap').classList.remove('open');
  function syncViewportSize(){
    const vv = window.visualViewport;
    const w = Math.max(1, Math.round((vv ? vv.width : window.innerWidth) || window.innerWidth));
    const h = Math.max(1, Math.round((vv ? vv.height : window.innerHeight) || window.innerHeight));
    camera.aspect = w / h;
    const baseFov = (typeof window.getActiveVhFov === 'function') ? window.getActiveVhFov() : Math.max(45, Math.min(95, window.vhFov || 58));
    if(!state.aiming && Math.abs(camera.fov - baseFov) > 0.5) camera.fov = baseFov;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, true);
    if(typeof syncJoyMode === 'function') syncJoyMode();
    if(state.inVehicle && state.inVehicle.isMilitary) updateCrosshair();
  }
  window.addEventListener('resize', syncViewportSize);
  window.addEventListener('orientationchange', ()=>{
    setTimeout(syncViewportSize, 80);
    setTimeout(syncViewportSize, 280);
  });
  if(window.visualViewport){
    window.visualViewport.addEventListener('resize', syncViewportSize);
  }
  syncViewportSize();

  const _btnRotFs = $('btnRotateFs');
  if(_btnRotFs){
    _btnRotFs.addEventListener('click', async ()=>{
      try{
        if(!document.fullscreenElement){
          const el = document.documentElement;
          const req = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
          if(req) await req.call(el);
          if(screen.orientation && screen.orientation.lock){
            try{ await screen.orientation.lock('landscape'); }catch(_){}
          }
          _btnRotFs.textContent = '🗗';
          showToast('Fullscreen • Rotate your phone to landscape');
        } else {
          const ex = document.exitFullscreen || document.webkitExitFullscreen;
          if(ex) await ex.call(document);
          if(screen.orientation && screen.orientation.unlock){
            try{ screen.orientation.unlock(); }catch(_){}
          }
          _btnRotFs.textContent = '⛶';
        }
      }catch(_){
        showToast('Rotate your phone to landscape for a wider field of view');
      }
      setTimeout(syncViewportSize, 120);
    });
  }

  // =========================================================================
  // 13. VICE HUD CONTROLLER
  // =========================================================================
  (function initViceHudController() {
    const ctxLayer = $('vhContextLayer');
    const ctxReload = ctxLayer ? ctxLayer.querySelector('[data-ctx="reload"]') : null;
    const hudCtrl = {
      resetInputs() {
        touch.fireLeftHeld = false;
        window._nitroHeld = false;
        window._vehFireHeld = false;
        state.aiming = false;
        $('btnAim').classList.remove('active');
        $('btnNitro').classList.remove('active');
        $('btnShootLeft').classList.remove('firing');
        $('btnShootRight').classList.remove('firing');
      },
      sync() {
        if (!ctxLayer || !ctxReload) return;
        const onFoot = state.started && !state.dead && !state.inVehicle && !state.inWallShop && !state.activeModal;
        const wp = WEAPONS[state.weaponIdx];
        const needsReload = onFoot && wp && wp.id !== 'fists' && (wp.ammo === 0 || state.reloading);
        ctxReload.classList.toggle('is-visible', !!needsReload);
      }
    };
    window._vhHudCtrl = hudCtrl;
    if (ctxReload) ctxReload.addEventListener('click', () => { AudioSys.init(); startReload(); });
  })();

  window._vhLevel = 1;
  const vhLvEl = $('vhLv');
  let _lastLvKey = '';
  function syncVhLv() {
    if (!vhLvEl) return;
    let doneCount = 0;
    if (typeof missionDoneMask === 'number') {
      let m = missionDoneMask;
      while (m) { doneCount += (m & 1); m >>= 1; }
    }
    window._vhLevel = 1 + Math.floor(Math.max(0, state.cash || 0) / 1000) + doneCount;
    const pct = Math.round(Math.min(100, (Math.max(0, state.cash || 0) % 1000) / 10));
    const key = window._vhLevel + ':' + pct;
    if (key === _lastLvKey) return;
    _lastLvKey = key;
    vhLvEl.innerHTML = `Level ${window._vhLevel}<i style="width:${pct}%"></i>`;
  }

  // ===== VH_PLUS: add-on layer =====
  const vhP = { cash: state.cash, hp: state.hp, wake: null };
  const vhEl = (css, parent) => { const d=document.createElement('div'); d.style.cssText=css; parent.appendChild(d); return d; };
  const vhDist = vhEl('font-size:.66rem;font-weight:800;color:#fde047;margin-top:2px', $('missionBox'));
  const vhMoney = vhEl('position:fixed;top:40%;left:50%;transform:translateX(-50%);z-index:31;pointer-events:none;font-weight:900;font-size:1.3rem;color:#4ade80;text-shadow:0 2px 6px #000;opacity:0;transition:opacity .25s;direction:ltr', document.body);
  let vhMoneyT=null;

  const vhStarPos = new Float32Array(900);
  for(let i=0;i<900;i+=3){ const a=Math.random()*Math.PI*2, h=0.12+Math.random()*0.85, r=Math.sqrt(1-h*h)*330; vhStarPos[i]=Math.cos(a)*r; vhStarPos[i+1]=h*330; vhStarPos[i+2]=Math.sin(a)*r; }
  const vhStarGeo = new THREE.BufferGeometry(); vhStarGeo.setAttribute('position', new THREE.BufferAttribute(vhStarPos,3));
  const vhStars = new THREE.Points(vhStarGeo, new THREE.PointsMaterial({color:0xffffff,size:1.8,sizeAttenuation:false,fog:false,transparent:true,opacity:0.85}));
  vhStars.frustumCulled=false; scene.add(vhStars);

  const vhHead = new THREE.SpotLight(0xfff4cc, 0, 46, 0.55, 0.6, 1.2); scene.add(vhHead); scene.add(vhHead.target);

  function vhClearRoadblocks(){
    for(let i=roadblockCars.length-1;i>=0;i--){
      const v=roadblockCars[i];
      if(v===state.inVehicle || (state.vehTrans&&state.vehTrans.car===v)) continue;
      scene.remove(v.mesh); const k=vehicles.indexOf(v); if(k>=0) vehicles.splice(k,1); roadblockCars.splice(i,1);
    }
    barricadeOfficers.forEach(u=>scene.remove(u.officer)); barricadeOfficers.length=0;
  }

  function vhExtras(){
    if(state.wanted===0 && (roadblockCars.length||barricadeOfficers.length)) vhClearRoadblocks();
    vhStars.visible = state.timeMode===2 && weatherMode===0;
    vhStars.position.set(camera.position.x, 0, camera.position.z);
    const v=state.inVehicle;
    if(v && v.vehType!=='chopper' && (state.timeMode>0||weatherMode>0)){
      const fx=-Math.sin(v.yaw), fz=-Math.cos(v.yaw);
      vhHead.position.set(v.x+fx*2, v.y+1.4, v.z+fz*2);
      vhHead.target.position.set(v.x+fx*18, v.y, v.z+fz*18);
      vhHead.intensity = state.timeMode===2 ? 2.4 : 1.1;
      vhHead.visible = true;
    } else { vhHead.intensity = 0; vhHead.visible = false; }
    const gain=Math.floor(state.cash-vhP.cash); vhP.cash=state.cash;
    if(gain!==0){ vhMoney.textContent=(gain>0?'+$':'-$')+Math.abs(gain).toLocaleString(); vhMoney.style.color=gain>0?'#4ade80':'#f87171'; vhMoney.style.opacity=1; clearTimeout(vhMoneyT); vhMoneyT=setTimeout(()=>vhMoney.style.opacity=0,900); }
    if(state.hp<vhP.hp-0.5 && navigator.vibrate) navigator.vibrate(state.hp<=0?220:35);
    vhP.hp=state.hp;
    const _mb = $('missionBox');
    if (_mb && _mb.offsetParent !== null) {
      const m=getActiveMission();
      const _dTxt = m ? 'Distance: '+Math.round(Math.hypot(m.target[0]-state.x,m.target[1]-state.z))+' m' : '';
      if (_dTxt !== vhP._lastDistTxt) { vhP._lastDistTxt = _dTxt; vhDist.textContent = _dTxt; }
    }
  }

  function vhPaused(){
    const p = !!state.activeModal || $('vhMenu').classList.contains('open') || ($('vhDevMenu') && $('vhDevMenu').classList.contains('open')) || $('vhMap').classList.contains('open');
    if(p && AudioSys.ctx){ AudioSys.engGain.gain.value=0; AudioSys.screechGain.gain.value=0; AudioSys.sirenGain.gain.value=0; }
    return p;
  }

  function vhReleaseAll(){
    Object.keys(keys).forEach(k=>keys[k]=false);
    touch.moveX=0; touch.moveY=0; touch.lookId=null; touch.fireRightId=null; touch.fireLeftHeld=false; touch.driftHeld=false;
    joyId=null; joyKnob.style.transform='translate(0,0)';
    window._nitroHeld=window._vehFireHeld=window._heliUpHeld=window._heliDownHeld=false;
  }
  window.addEventListener('blur', vhReleaseAll);

  function vhSilenceAudio(suspend){
    try {
      if (AudioSys && AudioSys.ctx) {
        if (AudioSys.engGain) AudioSys.engGain.gain.value = 0;
        if (AudioSys.screechGain) AudioSys.screechGain.gain.value = 0;
        if (AudioSys.sirenGain) AudioSys.sirenGain.gain.value = 0;
        if (suspend && AudioSys.ctx.state === 'running') AudioSys.ctx.suspend().catch(()=>{});
      }
    } catch(_){}
  }
  async function vhWake(){
    try{ if(state.started && navigator.wakeLock && !document.hidden) vhP.wake=await navigator.wakeLock.request('screen'); }catch(_){}
    try{ if(AudioSys && AudioSys.ctx && !AudioSys.muted && AudioSys.ctx.state === 'suspended') AudioSys.ctx.resume().catch(()=>{}); }catch(_){}
  }
  $('startBtn').addEventListener('click', vhWake);
  document.addEventListener('visibilitychange', ()=>{ if(document.hidden){ vhReleaseAll(); vhSilenceAudio(true); } else { vhWake(); } });
  window.addEventListener('pagehide', ()=>{ vhReleaseAll(); vhSilenceAudio(true); });

  if($('btnWpAttachDown')) {
    $('btnWpAttachDown').addEventListener('click', () => {
      const wp = WEAPONS[state.weaponIdx];
      if (!wp || wp.id === 'fists') { showToast('No attachments for fists.'); return; }
      if (wp.id === 'pistol') {
        const ownedLaser = !!(state.pistolAttachments && state.pistolAttachments.laser);
        const ownedLight = !!(state.pistolAttachments && state.pistolAttachments.light);
        const validModes = [0];
        if (ownedLaser) validModes.push(1);
        if (ownedLight) validModes.push(2);
        if (validModes.length === 1) { showToast('Buy pistol attachments at the Gun Shop first.'); return; }
        if (!state.weaponAttachments) state.weaponAttachments = {};
        if (!state.weaponAttachments.pistol) state.weaponAttachments.pistol = { mode: 0, laser: false, light: false, scope: false };
        const att = state.weaponAttachments.pistol;
        const curIdx = validModes.indexOf(att.mode);
        att.mode = validModes[(curIdx + 1) % validModes.length];
        att.laser = (att.mode === 1);
        att.light = (att.mode === 2);
        att.scope = false;
        if (typeof applyPistolAttachmentVisibility === 'function') {
          if (typeof wp1pMesh !== 'undefined' && wp1pMesh) applyPistolAttachmentVisibility(wp1pMesh, att.laser, att.light);
          if (typeof wp3pMesh !== 'undefined' && wp3pMesh) applyPistolAttachmentVisibility(wp3pMesh, att.laser, att.light);
        }
        const names = ['No Attachment', 'Red Laser', 'Tactical Light', 'Sight'];
        if (typeof AudioSys !== 'undefined') AudioSys.hit();
        showToast(`${wp.name}: ${names[att.mode]}`);
        return;
      }
      if (!state.weaponAttachments) state.weaponAttachments = {};
      if (!state.weaponAttachments[wp.id]) state.weaponAttachments[wp.id] = { mode: 0, laser: false, light: false, scope: false };
      const att = state.weaponAttachments[wp.id];
      att.mode = (att.mode + 1) % 4; // 0=none, 1=laser, 2=light, 3=scope
      att.laser = (att.mode === 1);
      att.light = (att.mode === 2);
      att.scope = (att.mode === 3);
      const names = ['No Attachment', 'Red Laser', 'Tactical Light', 'Sight'];
      if (typeof AudioSys !== 'undefined') AudioSys.hit();
      showToast(`${wp.name}: ${names[att.mode]}`);
    });
  }
  if($('btnUaiDebug')) $('btnUaiDebug').addEventListener('click', ()=>UtilityAI.toggleDebug());
  equipWeapon(state.weaponIdx, false);
  updateHud();
  animate();
})();
