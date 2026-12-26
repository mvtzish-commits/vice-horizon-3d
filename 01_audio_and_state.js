(function() {
  'use strict';
  const $ = id => document.getElementById(id);

  // =========================================================================
  // 1. AUDIO SYNTH
  // =========================================================================
  const AudioSys = {
    ctx:null, muted:false, engOsc:null, engSub:null, engGain:null, screechGain:null, sirenOsc:null, sirenGain:null,
    init() {
      if (this.ctx) { if (this.ctx.state==='suspended') this.ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      this.ctx = new AC();
      this.engOsc=this.ctx.createOscillator(); this.engOsc.type='sawtooth';
      this.engSub=this.ctx.createOscillator(); this.engSub.type='triangle';
      this.engGain=this.ctx.createGain(); this.engGain.gain.value=0;
      const f=this.ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=320;
      this.engOsc.connect(f); this.engSub.connect(f); f.connect(this.engGain); this.engGain.connect(this.ctx.destination);
      this.engOsc.start(); this.engSub.start();

      const buf=this.ctx.createBuffer(1,this.ctx.sampleRate,this.ctx.sampleRate), d=buf.getChannelData(0);
      for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1;
      const ns=this.ctx.createBufferSource(); ns.buffer=buf; ns.loop=true;
      const bf=this.ctx.createBiquadFilter(); bf.type='bandpass'; bf.frequency.value=1480; bf.Q.value=8;
      this.screechGain=this.ctx.createGain(); this.screechGain.gain.value=0;
      ns.connect(bf); bf.connect(this.screechGain); this.screechGain.connect(this.ctx.destination); ns.start();

      this.sirenOsc=this.ctx.createOscillator(); this.sirenOsc.type='triangle';
      this.sirenOsc.frequency.value=760;
      this.sirenLfo=this.ctx.createOscillator(); this.sirenLfo.type='sine';
      this.sirenLfo.frequency.value=1.85;
      this.sirenLfoGain=this.ctx.createGain(); this.sirenLfoGain.gain.value=260;
      this.sirenLfo.connect(this.sirenLfoGain); this.sirenLfoGain.connect(this.sirenOsc.frequency);
      this.sirenGain=this.ctx.createGain(); this.sirenGain.gain.value=0;
      this.sirenOsc.connect(this.sirenGain); this.sirenGain.connect(this.ctx.destination);
      this.sirenOsc.start(); this.sirenLfo.start();
    },
    setMuted(m) { this.muted=m; if(m&&this.ctx){this.engGain.gain.value=0;this.screechGain.gain.value=0;this.sirenGain.gain.value=0;} },
    _noiseBuf: null,
    _noise(dur, freq, q, vol) {
      if(this.muted||!this.ctx)return;
      const n=this.ctx.currentTime, sr=this.ctx.sampleRate;
      if(!this._noiseBuf || this._noiseBuf.sampleRate !== sr){
        const bufLen=Math.max(1,Math.floor(sr*1.0));
        const b=this.ctx.createBuffer(1,bufLen,sr), d=b.getChannelData(0);
        for(let i=0;i<bufLen;i++) d[i]=(Math.random()*2-1);
        this._noiseBuf=b;
      }
      const src=this.ctx.createBufferSource(); src.buffer=this._noiseBuf;
      const flt=this.ctx.createBiquadFilter(); flt.type='bandpass'; flt.frequency.value=freq; flt.Q.value=q;
      const g=this.ctx.createGain(); g.gain.setValueAtTime(vol,n); g.gain.exponentialRampToValueAtTime(0.001,n+dur);
      src.connect(flt); flt.connect(g); g.connect(this.ctx.destination); src.start(n,0,Math.min(dur,this._noiseBuf.duration)); src.stop(n+dur+0.02);
    },
    shot(id, vol=0.22) {
      if(this.muted||!this.ctx)return;
      const now=this.ctx.currentTime, o=this.ctx.createOscillator(), g=this.ctx.createGain();
      o.type=id==='shotgun'||id==='rifle'||id==='rpg'?'sawtooth':id==='smg'?'square':'triangle';
      const sf=id==='sniper'?180:id==='rpg'?125:id==='shotgun'?135:id==='smg'?275:id==='rifle'?215:id==='fists'?110:310;
      const dur=id==='sniper'?0.34:id==='rpg'?0.38:id==='shotgun'?0.24:id==='smg'?0.068:id==='rifle'?0.115:0.095;
      o.frequency.setValueAtTime(sf,now); o.frequency.exponentialRampToValueAtTime(id==='rpg'?52:30,now+dur);
      g.gain.setValueAtTime(vol,now); g.gain.exponentialRampToValueAtTime(0.001,now+dur+0.02);
      o.connect(g); g.connect(this.ctx.destination); o.start(now); o.stop(now+dur+0.03);
      if(id!=='fists') this._noise(id==='sniper'?0.22:id==='shotgun'?0.19:id==='rpg'?0.28:0.09, id==='sniper'?1900:id==='shotgun'?900:id==='rpg'?480:1600, id==='rpg'?0.9:1.4, vol*(id==='sniper'?1.05:0.75));
    },
    horn() {
      if(this.muted||!this.ctx)return;
      const n=this.ctx.currentTime;
      [392, 493.88].forEach(fr=>{
        const o=this.ctx.createOscillator(), g=this.ctx.createGain();
        o.type='sawtooth'; o.frequency.setValueAtTime(fr,n);
        const f=this.ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=1200;
        g.gain.setValueAtTime(0.065,n); g.gain.setValueAtTime(0.065,n+0.22); g.gain.exponentialRampToValueAtTime(0.001,n+0.34);
        o.connect(f); f.connect(g); g.connect(this.ctx.destination); o.start(n); o.stop(n+0.36);
      });
    },
    nitro() { this._noise(0.18, 650, 0.8, 0.09); },
    impact(vol=0.22) { this._noise(0.16, 220, 0.9, vol); },
    hit() { if(this.muted||!this.ctx)return; const n=this.ctx.currentTime,o=this.ctx.createOscillator(),g=this.ctx.createGain(); o.type='sine'; o.frequency.setValueAtTime(980,n); o.frequency.exponentialRampToValueAtTime(520,n+0.05); g.gain.setValueAtTime(0.14,n); g.gain.exponentialRampToValueAtTime(0.001,n+0.06); o.connect(g); g.connect(this.ctx.destination); o.start(n); o.stop(n+0.07); },
    boom() { if(this.muted||!this.ctx)return; const n=this.ctx.currentTime,o=this.ctx.createOscillator(),g=this.ctx.createGain(); o.type='sawtooth'; o.frequency.setValueAtTime(92,n); o.frequency.exponentialRampToValueAtTime(16,n+0.7); g.gain.setValueAtTime(0.48,n); g.gain.exponentialRampToValueAtTime(0.001,n+0.72); o.connect(g); g.connect(this.ctx.destination); o.start(n); o.stop(n+0.75); this._noise(0.65,360,0.6,0.45); },
    chime() { if(this.muted||!this.ctx)return; const n=this.ctx.currentTime,o=this.ctx.createOscillator(),g=this.ctx.createGain(); o.type='sine'; o.frequency.setValueAtTime(587,n); o.frequency.setValueAtTime(880,n+0.08); g.gain.setValueAtTime(0.14,n); g.gain.exponentialRampToValueAtTime(0.001,n+0.25); o.connect(g); g.connect(this.ctx.destination); o.start(n); o.stop(n+0.26); },
    SIREN_MAX_DIST: 50,
    drive(spd, drift, braking, sirenOn, t, sirenDist) {
      if(this.muted||!this.ctx)return; const n=this.ctx.currentTime;
      const _inInterior = !!(
        (typeof state !== 'undefined' && (state.inWallShop || state.inEspressoShop || state.inCashRegister || state.inShop)) ||
        (typeof isPlayerInsideCafe === 'function' && isPlayerInsideCafe())
      );
      const _extMult = _inInterior ? 0.20 : 1.0;
      if(spd>0.25){
        const gearMod = (spd % 14) / 14;
        const baseFreq = 48 + Math.min(spd,55)*2.35 + gearMod*22;
        this.engOsc.frequency.setTargetAtTime(baseFreq,n,0.05);
        this.engSub.frequency.setTargetAtTime(baseFreq*0.5,n,0.06);
        this.engGain.gain.setTargetAtTime(Math.min(0.105, 0.055 + spd*0.0011) * _extMult,n,0.08);
      } else this.engGain.gain.setTargetAtTime(0,n,0.08);
      this.screechGain.gain.setTargetAtTime(((drift||braking&&spd>7)?0.072:0) * _extMult,n,0.04);
      const maxSirenDist = this.SIREN_MAX_DIST;
      const distVal = (typeof sirenDist === 'number' && Number.isFinite(sirenDist)) ? sirenDist : Infinity;
      if(sirenOn && distVal >= 0 && distVal < maxSirenDist){
        const falloff = 1 - distVal / maxSirenDist;
        const gainVal = 0.048 * falloff * falloff * _extMult;
        this.sirenGain.gain.setTargetAtTime(gainVal, n, 0.08);
      } else {
        this.sirenGain.gain.setTargetAtTime(0, n, 0.12);
      }
    }
  };

  // =========================================================================
  // 2. DATA & STATE
  // =========================================================================
  const WEAPONS = [
    { id:'fists', name:'Fists', price:0, ammoPrice:0, owned:true, damage:28, fireRate:0.4, magSize:999, ammo:999, reserve:999, range:4.5, spread:0.02, pellets:1, recoil:0.03, reloadTime:0.1, stats:{dmg:28,rate:55,rng:15}, color:0xe2b180 },
    { id:'pistol', name:'9mm Pistol', price:250, ammoPrice:120, owned:false, damage:34, fireRate:0.22, magSize:12, ammo:12, reserve:72, range:78, spread:0.012, pellets:1, recoil:0.04, reloadTime:0.95, stats:{dmg:48,rate:55,rng:65}, color:0x64748b },
    { id:'smg', name:'SMG', price:800, ammoPrice:180, owned:false, damage:24, fireRate:0.082, magSize:30, ammo:30, reserve:150, range:68, spread:0.026, pellets:1, recoil:0.028, reloadTime:1.25, stats:{dmg:40,rate:96,rng:55}, color:0x334155 },
    { id:'shotgun', name:'Pump Shotgun', price:1400, ammoPrice:220, owned:false, damage:24, fireRate:0.65, magSize:6, ammo:6, reserve:36, range:36, spread:0.068, pellets:6, recoil:0.09, reloadTime:1.5, stats:{dmg:95,rate:28,rng:34}, color:0x92400e },
    { id:'rifle', name:'AR-X Assault Rifle', price:2200, ammoPrice:280, owned:false, damage:44, fireRate:0.11, magSize:28, ammo:28, reserve:140, range:115, spread:0.01, pellets:1, recoil:0.038, reloadTime:1.35, stats:{dmg:84,rate:82,rng:96}, color:0x1e293b },
    { id:'sniper', name:'SR-50 Sniper Rifle', price:3200, ammoPrice:320, owned:false, damage:125, fireRate:0.95, magSize:5, ammo:5, reserve:25, range:220, spread:0.001, pellets:1, recoil:0.11, reloadTime:1.7, stats:{dmg:100,rate:22,rng:100}, color:0x3f6212 },
    { id:'rpg', name:'RPG-7 Launcher', price:4500, ammoPrice:450, owned:false, damage:220, fireRate:1.3, magSize:1, ammo:1, reserve:8, range:170, spread:0.003, pellets:1, recoil:0.08, reloadTime:1.9, stats:{dmg:100,rate:16,rng:88}, color:0x7c2d12 }
  ];

  const SHOP_WEAPONS_IDX = [1, 2, 3, 4, 5, 6];

  const VEHICLE_SPECS = [
    { name:'INFERNO GT', label:'Supercar', color:0xef4444, spoiler:true, length:4.5, width:2.1, height:1.05, mass:1150, cgY:0.35, maxSpeed:49, accel:37, brake:38, grip:9.0, driftGrip:1.55, turnRate:2.55, rollFactor:0.055, maxHp:190, pos:[27,29], rot:Math.PI },
    { name:'MUSCLE VIPER', label:'Drift', color:0xf59e0b, scoop:true, length:4.7, width:2.15, height:1.25, mass:1550, cgY:0.48, maxSpeed:42, accel:31, brake:32, grip:7.2, driftGrip:1.12, turnRate:2.55, rollFactor:0.088, maxHp:230, pos:[34,29], rot:Math.PI },
    { name:'COMET TUNER', label:'Tuner', color:0x22d3ee, spoiler:true, length:4.3, width:2.0, height:1.12, mass:1250, cgY:0.38, maxSpeed:46, accel:34, brake:34, grip:8.1, driftGrip:1.28, turnRate:2.8, rollFactor:0.068, maxHp:200, pos:[41,29], rot:Math.PI },
    { name:'TITAN SUV', label:'SUV', color:0x475569, rack:true, length:5.0, width:2.35, height:1.75, mass:2400, cgY:0.78, maxSpeed:33, accel:22, brake:26, grip:6.3, driftGrip:2.1, turnRate:2.0, rollFactor:0.14, maxHp:340, pos:[48,29], rot:Math.PI }
  ];

  const state = {
    started:false, dead:false,
    x:0, y:0, z:4, vy:0, yaw:0, pitch:0,
    hp:100, armor:100, cash:0,
    wanted:0, heat:0, lastWantedBump:0, evading:false, evadeTimer:0, lastDamageT:-10,
    cameraMode:'3P', inVehicle:null,
    weaponIdx:0, aiming:false,
    reloading:false, reloadProg:0, fireCd:0, muzzleTimer:0,
    drawAnim:0, recoilAnim:0, inspectAnim:0, walkPhase:0,
    stance:'stand', punchAnim:0, punchType:'jab', punchAt:0,
    obsAction:null, obsCooldown:0,
    activeModal:null, timeMode:1,
    inWallShop:false, shopMode:'weapons', shopWallCursor:0, shopArmorCursor:0, shopAmmoCursor:0, shopAttachCursor:0, shopRecoil:0, pistolAttachments:{ laser:false, light:false }, inEspressoShop:false, cafeShopMode:'espresso', cafeDonutCursor:0, heldDonut:null, heldCoffee:null, coffeeDrinkAnim:0, inCashRegister:false, regPrevCamMode:'3P', regSessionTaken:0, regSessionAdded:0, regPocket:0, regDepositMode:false,
    playerTraits:{ empathy:5, fighter:5, courage:5, temper:5 },
    cafeOwned:false, cafeIncomeTimer:0,
    cafeJob:{ stage:'idle', interviewDone:false, trainingDone:false, workerSentOff:false, donutsEmpty:false, donutDepleteTimer:-1, donutDeliveryTimer:-1, bossTalkDone:false },
    nitro:100, nitroActive:false, driftScore:0, driftTimer:0,
    airTimer:0, maxAirY:0, shakeAmp:0, goldReady:true, goldTimer:0,
    smoothCamDist: 5.6, smoothCamY: 2.75,
    aimZoomFactor: 1.0,
    targetInfoUntil: 0,
    lastHoverCheck: 0
  };

  function saveProgress(){ try{localStorage.setItem('vh3d_save_v4',JSON.stringify({cash:state.cash,owned:WEAPONS.map(w=>w.owned),ammo:WEAPONS.map(w=>[w.ammo,w.reserve]),missionIdx:activeMissionIdx,pistolAttachments:state.pistolAttachments,cafeOwned:!!state.cafeOwned}));}catch(_){} }
  function loadProgress(){ try{const r=localStorage.getItem('vh3d_save_v4')||localStorage.getItem('vh3d_save_v3');if(!r)return;const d=JSON.parse(r);if(typeof d.cash==='number')state.cash=d.cash; if(Array.isArray(d.ammo))d.ammo.forEach((a,i)=>{if(WEAPONS[i]&&a){WEAPONS[i].ammo=a[0];WEAPONS[i].reserve=a[1];}});if(Array.isArray(d.owned))d.owned.forEach((o,i)=>{if(WEAPONS[i]&&o)WEAPONS[i].owned=true;});if(typeof d.missionIdx==='number'&&d.missionIdx>=0)window._savedMissionIdx=d.missionIdx;if(d.pistolAttachments&&typeof d.pistolAttachments==='object'){state.pistolAttachments.laser=!!d.pistolAttachments.laser;state.pistolAttachments.light=!!d.pistolAttachments.light;}if(typeof d.cafeOwned==='boolean')state.cafeOwned=d.cafeOwned;}catch(_){} }
  loadProgress();

  // =========================================================================
  // 3. THREE.JS SCENE
  // =========================================================================
  const canvas = $('gameCanvas');
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || window.innerWidth < 760;
  const renderer = new THREE.WebGLRenderer({canvas, antialias:!isMobile, powerPreference:'high-performance', alpha:false});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, isMobile?1.35:1.8));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = isMobile ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;
  let _glLost = false;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); _glLost = true; }, false);
  canvas.addEventListener('webglcontextrestored', () => {
    _glLost = false;
    try { renderer.shadowMap.needsUpdate = true; } catch (_) {}
  }, false);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(68, window.innerWidth/window.innerHeight, 0.05, 380);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  const hemiLight = new THREE.HemisphereLight(0xfde68a, 0x1e293b, 1.1); scene.add(hemiLight);
  const sunLight = new THREE.DirectionalLight(0xffedd5, 1.25); sunLight.position.set(80, 120, 60);
  sunLight.castShadow = true; sunLight.shadow.mapSize.set(isMobile?512:1024, isMobile?512:1024);
  sunLight.shadow.camera.left = -45; sunLight.shadow.camera.right = 45;
  sunLight.shadow.camera.top = 45; sunLight.shadow.camera.bottom = -45;
  sunLight.shadow.bias = -0.00035; scene.add(sunLight); scene.add(sunLight.target);

  const WEATHER = [{name:'Clear',icon:'☀️',rain:0,fog:0},{name:'Rain',icon:'🌧️',rain:1,fog:0.0012},{name:'Storm',icon:'⛈️',rain:2,fog:0.0022}];
  let weatherMode = 0;
  const rainCount = isMobile ? 150 : 320;
  const rainPositions = new Float32Array(rainCount*2*3);
  for(let i=0;i<rainCount;i++){
    const x=(Math.random()-0.5)*150, y=Math.random()*45+2, z=(Math.random()-0.5)*150;
    const k=i*6; rainPositions[k]=x; rainPositions[k+1]=y; rainPositions[k+2]=z;
    rainPositions[k+3]=x-0.12; rainPositions[k+4]=y-1.5; rainPositions[k+5]=z-0.08;
  }
  const rainGeometry = new THREE.BufferGeometry();
  rainGeometry.setAttribute('position', new THREE.BufferAttribute(rainPositions,3).setUsage(THREE.DynamicDrawUsage));
  const rainMaterial = new THREE.LineBasicMaterial({color:0x9bdcff, transparent:true, opacity:0.58});
  const rainField = new THREE.LineSegments(rainGeometry, rainMaterial);
  rainField.visible = false; scene.add(rainField);
  function applyWeather(next){
    weatherMode=(next+WEATHER.length)%WEATHER.length;
    const w=WEATHER[weatherMode], preset=TIME_PRESETS[state.timeMode];
    rainField.visible=w.rain>0;
    rainMaterial.opacity=w.rain===2?0.78:0.48;
    scene.fog.density=preset.fogD+w.fog;
    $('weatherBtn').textContent=w.icon;
    showToast('Weather: '+w.name);
  }
  function tickWeather(dt){
    if(!rainField.visible)return;
    const a=rainGeometry.attributes.position.array, speed=weatherMode===2?48:31;
    for(let i=0;i<rainCount;i++){
      const k=i*6;
      a[k+1]-=speed*dt; a[k+4]-=speed*dt;
      if(a[k+1]<0){
        const x=state.x+(Math.random()-0.5)*110, z=state.z+(Math.random()-0.5)*110, y=28+Math.random()*22;
        a[k]=x; a[k+1]=y; a[k+2]=z;
        a[k+3]=x-0.12; a[k+4]=y-1.5; a[k+5]=z-0.08;
      }
    }
    rainGeometry.attributes.position.needsUpdate=true;
  }

  const TIME_PRESETS = [
    {icon:'☀️',bg:0x38bdf8,fog:0x60a5fa,fogD:0.0024,hemiSky:0xffffff,hemiGnd:0x334155,hemiI:1.2,sunCol:0xfffbeb,sunI:1.3,lampI:0},
    {icon:'🌅',bg:0x1f293d,fog:0x2c3650,fogD:0.0036,hemiSky:0xfde68a,hemiGnd:0x1e293b,hemiI:1.05,sunCol:0xfdba74,sunI:1.2,lampI:0.6},
    {icon:'🌙',bg:0x050814,fog:0x080d1d,fogD:0.0046,hemiSky:0x3b82f6,hemiGnd:0x090d16,hemiI:0.6,sunCol:0x93c5fd,sunI:0.4,lampI:1.6}
  ];
  const lampBulbs=[], lampCones=[];
  function applyTimePreset(idx){
    state.timeMode=idx%TIME_PRESETS.length; const p=TIME_PRESETS[state.timeMode];
    scene.background=new THREE.Color(p.bg); scene.fog=new THREE.FogExp2(p.fog,p.fogD+(weatherMode===2?0.0022:weatherMode===1?0.0012:0));
    hemiLight.color.setHex(p.hemiSky); hemiLight.groundColor.setHex(p.hemiGnd); hemiLight.intensity=p.hemiI;
    sunLight.color.setHex(p.sunCol); sunLight.intensity=p.sunI;
    $('timeBtn').textContent=p.icon;
    lampBulbs.forEach(b=>b.material.color.setHex(p.lampI>0.3?0xfef08a:0x64748b));
    lampCones.forEach(c=>c.visible=p.lampI>0.3);
  }
  applyTimePreset(0);

  const WORLD_HALF=220, colliders=[], floorZones=[], stairZones=[], doors=[], interiorZones=[], interactProps=[], elevators=[];
  const ColliderGrid = {
    cellSize: 24,
    cells: new Map(),
    dirty: true,
    lastLen: 0,
    stamp: 1,
    _key(cx, cz) { return (cx + 512) * 1024 + (cz + 512); },
    markDirty() { this.dirty = true; },
    rebuild() {
      this.cells.clear();
      const inv = 1 / this.cellSize;
      for (let i = 0, len = colliders.length; i < len; i++) {
        const c = colliders[i];
        c._qStamp = 0;
        const x0 = Math.floor(c.minX * inv), x1 = Math.floor(c.maxX * inv);
        const z0 = Math.floor(c.minZ * inv), z1 = Math.floor(c.maxZ * inv);
        for (let cx = x0; cx <= x1; cx++) {
          for (let cz = z0; cz <= z1; cz++) {
            const k = this._key(cx, cz);
            let bucket = this.cells.get(k);
            if (!bucket) { bucket = []; this.cells.set(k, bucket); }
            bucket.push(c);
          }
        }
      }
      this.lastLen = colliders.length;
      this.dirty = false;
    },
    query(minX, minZ, maxX, maxZ, outArr) {
      if (this.dirty || this.lastLen !== colliders.length) this.rebuild();
      const out = outArr || [];
      out.length = 0;
      const st = ++this.stamp;
      const inv = 1 / this.cellSize;
      const x0 = Math.floor(minX * inv), x1 = Math.floor(maxX * inv);
      const z0 = Math.floor(minZ * inv), z1 = Math.floor(maxZ * inv);
      for (let cx = x0; cx <= x1; cx++) {
        for (let cz = z0; cz <= z1; cz++) {
          const bucket = this.cells.get(this._key(cx, cz));
          if (!bucket) continue;
          for (let i = 0, bl = bucket.length; i < bl; i++) {
            const c = bucket[i];
            if (c._qStamp !== st) {
              c._qStamp = st;
              out.push(c);
            }
          }
        }
      }
      return out;
    }
  };
  const _colQueryBuf = [];
  const _colCoverBuf = [];
  function addCol(x,z,w,d,minY=0,maxY=999,doorRef=null){ colliders.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,minY,maxY,doorRef,_qStamp:0}); ColliderGrid.dirty = true; }
  function addFloorZone(x,z,w,d,y){ floorZones.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,y}); }
  function addStairZone(x,z,w,d,yLow,yHigh,dir){ stairZones.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,yLow,yHigh,dir}); }
  function addInteriorZone(x,z,w,d,label){ interiorZones.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,label}); }

  function getGroundHeight(x, z, curY) {
    let best = -999, foundZone = false;
    for (const s of stairZones) {
      if (x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ) {
        let t = 0;
        if (s.dir === 'z-') t = (s.maxZ - z) / (s.maxZ - s.minZ);
        else if (s.dir === 'z+') t = (z - s.minZ) / (s.maxZ - s.minZ);
        else if (s.dir === 'x-') t = (s.maxX - x) / (s.maxX - s.minX);
        else if (s.dir === 'x+') t = (x - s.minX) / (s.maxX - s.minX);
        t = Math.max(0, Math.min(1, t));
        const sy = s.yLow + (s.yHigh - s.yLow) * t;
        if (sy <= curY + 1.25 && sy > best) { best = sy; foundZone = true; }
      }
    }
    for (const f of floorZones) {
      if (x >= f.minX && x <= f.maxX && z >= f.minZ && z <= f.maxZ) {
        if (f.y <= curY + 1.15 && f.y > best) { best = f.y; foundZone = true; }
      }
    }
    return foundZone ? best : 0;
  }

  function raycastWallDist(ox,oz,dx,dz,maxDist,y=1.2){
    let best=maxDist;
    const ex=ox+dx*maxDist, ez=oz+dz*maxDist;
    const minSX=ox<ex?ox:ex, maxSX=ox>ex?ox:ex, minSZ=oz<ez?oz:ez, maxSZ=oz>ez?oz:ez;
    const nearCols = ColliderGrid.query(minSX, minSZ, maxSX, maxSZ, _colQueryBuf);
    for(let i=0,len=nearCols.length;i<len;i++){
      const c=nearCols[i];
      if(c.maxX<minSX||c.minX>maxSX||c.maxZ<minSZ||c.minZ>maxSZ) continue;
      if(c.doorRef&&c.doorRef.isOpen) continue;
      if(y<c.minY||y>c.maxY) continue;
      let tmin=0,tmax=best;
      if(Math.abs(dx)<1e-6){if(ox<c.minX||ox>c.maxX)continue;}
      else{const invX=1/dx;let t1=(c.minX-ox)*invX,t2=(c.maxX-ox)*invX;if(t1>t2){const t=t1;t1=t2;t2=t;}if(t1>tmin)tmin=t1;if(t2<tmax)tmax=t2;if(tmin>tmax)continue;}
      if(Math.abs(dz)<1e-6){if(oz<c.minZ||oz>c.maxZ)continue;}
      else{const invZ=1/dz;let t1=(c.minZ-oz)*invZ,t2=(c.maxZ-oz)*invZ;if(t1>t2){const t=t1;t1=t2;t2=t;}if(t1>tmin)tmin=t1;if(t2<tmax)tmax=t2;if(tmin>tmax)continue;}
      if(tmin>0.01&&tmin<best) best=tmin;
    }
    return best;
  }
  function hasLineOfSight(x1,z1,x2,z2,y=1.2){
    const dx=x2-x1,dz=z2-z1;
    const minSX=x1<x2?x1:x2, maxSX=x1>x2?x1:x2, minSZ=z1<z2?z1:z2, maxSZ=z1>z2?z1:z2;
    const nearCols = ColliderGrid.query(minSX, minSZ, maxSX, maxSZ, _colQueryBuf);
    for(let i=0,len=nearCols.length;i<len;i++){
      const c=nearCols[i];
      if(c.maxX<minSX||c.minX>maxSX||c.maxZ<minSZ||c.minZ>maxSZ) continue;
      if(c.doorRef && c.doorRef.isOpen) continue;
      if(y < c.minY || y > c.maxY) continue;
      let tmin=0,tmax=1;
      if(Math.abs(dx)<1e-6){if(x1<c.minX||x1>c.maxX)continue;}
      else{const invX=1/dx;let t1=(c.minX-x1)*invX,t2=(c.maxX-x1)*invX;if(t1>t2){const t=t1;t1=t2;t2=t;}if(t1>tmin)tmin=t1;if(t2<tmax)tmax=t2;if(tmin>tmax)continue;}
      if(Math.abs(dz)<1e-6){if(z1<c.minZ||z1>c.maxZ)continue;}
      else{const invZ=1/dz;let t1=(c.minZ-z1)*invZ,t2=(c.maxZ-z1)*invZ;if(t1>t2){const t=t1;t1=t2;t2=t;}if(t1>tmin)tmin=t1;if(t2<tmax)tmax=t2;if(tmin>tmax)continue;}
      if(tmin>0.005&&tmin<0.995)return false;
    }
    return true;
  }

  function resolveCol(x,z,r,py=0){
    let nx=x,nz=z,hit=false,sumNx=0,sumNz=0;
    const r2=r*r;
    const nearCols = ColliderGrid.query(x-r-1, z-r-1, x+r+1, z+r+1, _colQueryBuf);
    for(let i=0,len=nearCols.length;i<len;i++){
      const c=nearCols[i];
      if(nx+r<c.minX||nx-r>c.maxX||nz+r<c.minZ||nz-r>c.maxZ)continue;
      if(c.doorRef&&c.doorRef.isOpen)continue;
      if(py+1.45<c.minY||py+0.15>c.maxY)continue;
      const cx=nx<c.minX?c.minX:(nx>c.maxX?c.maxX:nx);
      const cz=nz<c.minZ?c.minZ:(nz>c.maxZ?c.maxZ:nz);
      const dx=nx-cx,dz=nz-cz,d2=dx*dx+dz*dz;
      if(d2<r2){
        hit=true;
        if(d2>1e-6){
          const d=Math.sqrt(d2), ux=dx/d, uz=dz/d;
          nx+=ux*(r-d); nz+=uz*(r-d);
          sumNx+=ux; sumNz+=uz;
        } else {
          const dl=Math.abs(nx-c.minX), dr=Math.abs(c.maxX-nx), dt=Math.abs(nz-c.minZ), db=Math.abs(c.maxZ-nz);
          const m=Math.min(dl,dr,dt,db);
          if(m===dl){nx=c.minX-r; sumNx-=1;}
          else if(m===dr){nx=c.maxX+r; sumNx+=1;}
          else if(m===dt){nz=c.minZ-r; sumNz-=1;}
          else{nz=c.maxZ+r; sumNz+=1;}
        }
      }
    }
    const nl=Math.hypot(sumNx,sumNz);
    return {x:nx,z:nz,hit,nx:nl>0?sumNx/nl:0,nz:nl>0?sumNz/nl:0};
  }

  // Exact Oriented Bounding Box (OBB) for NPC-vs-vehicle collision & climbing
  // Matches createCarMesh front bumper (-Z), rear bumper/trunk (+Z), side skirts (±X), and tiered hood/roof/trunk heights.
  function getVehicleNpcOBB(v) {
    if (!v || !v.spec) return null;
    const W = v.spec.width || 2.0;
    const L = v.spec.length || 4.4;
    const H = v.spec.height || 1.3;
    const yaw = v.yaw || 0;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const isBike = (typeof isTwoWheeler === 'function') ? isTwoWheeler(v) : (v.vehType === 'bike' || v.vehType === 'moto');
    const isMil = (v.vehType === 'tank' || v.vehType === 'apc');
    const isHeli = (v.vehType === 'heli');
    let hw, hlFront, hlRear, hoodH, roofH;
    if (isBike) {
      hw = W * 0.5 + 0.05;
      hlFront = L * 0.5 + 0.08;
      hlRear = L * 0.5 + 0.08;
      hoodH = Math.max(0.65, H * 0.72);
      roofH = Math.max(hoodH, H);
    } else if (isMil) {
      hw = W * 0.5 + 0.08;
      hlFront = L * 0.5 + 0.14;
      hlRear = L * 0.5 + 0.14;
      hoodH = H * 0.58;
      roofH = H + 0.06;
    } else if (isHeli) {
      hw = W * 0.5 + 0.10;
      hlFront = L * 0.5 + 0.12;
      hlRear = L * 0.5 + 0.12;
      hoodH = H * 0.55;
      roofH = H;
    } else {
      // Standard cars / SUV / police / traffic: front bumper & grille at -L*0.51-0.04 / -L*0.49-0.12,
      // rear bumper & trunk at +L*0.49+0.12 / +L*0.52+0.02
      const lowerH = H * 0.48;
      const cabH = H * 0.44;
      hw = W * 0.51 + 0.05;
      hlFront = L * 0.51 + 0.14;
      hlRear = L * 0.51 + 0.14;
      hoodH = Math.max(0.76, 0.60 + lowerH * 0.52);
      roofH = Math.max(hoodH + 0.28, 0.60 + lowerH * 0.50 + cabH * 0.96);
    }
    if (v._flipped) {
      hw = Math.max(hw, H * 0.52 + 0.05);
      roofH = Math.max(roofH, W * 0.92);
      hoodH = Math.min(hoodH, roofH * 0.85);
    }
    return { W, L, H, hw, hlFront, hlRear, hoodH, roofH, isBike, isMil, isHeli, cos, sin };
  }

  function getVehicleSurfaceHeightAt(x, z, v) {
    const obb = getVehicleNpcOBB(v);
    if (!obb) return null;
    const ox = x - v.x;
    const oz = z - v.z;
    // Transform world offset into vehicle local space (inverse of +yaw rotation)
    const lx = ox * obb.cos + oz * (-obb.sin);
    const lz = ox * obb.sin + oz * obb.cos;
    if (Math.abs(lx) > obb.hw + 0.08 || lz < -obb.hlFront - 0.08 || lz > obb.hlRear + 0.08) return null;
    const baseY = v.y || 0;
    if (obb.isBike || obb.isHeli) return baseY + obb.roofH;
    if (obb.isMil) {
      const tLen = obb.L * 0.30;
      return baseY + (Math.abs(lz) <= tLen ? obb.roofH : obb.hoodH);
    }
    if (v._flipped) return baseY + obb.roofH * 0.88;
    const L = obb.L;
    const fBumperZ = -obb.hlFront;
    const hoodEndZ = -L * 0.23;
    const roofStartZ = -L * 0.08;
    const roofEndZ = L * 0.20;
    const rearWinEndZ = L * 0.33;
    const rBumperZ = obb.hlRear;
    if (lz < hoodEndZ) {
      const t = Math.max(0, Math.min(1, (lz - fBumperZ) / Math.max(0.01, hoodEndZ - fBumperZ)));
      return baseY + (0.60 + (obb.hoodH - 0.60) * t);
    }
    if (lz < roofStartZ) {
      const t = Math.max(0, Math.min(1, (lz - hoodEndZ) / Math.max(0.01, roofStartZ - hoodEndZ)));
      return baseY + (obb.hoodH + (obb.roofH - obb.hoodH) * t);
    }
    if (lz <= roofEndZ) return baseY + obb.roofH;
    if (lz <= rearWinEndZ) {
      const t = Math.max(0, Math.min(1, (lz - roofEndZ) / Math.max(0.01, rearWinEndZ - roofEndZ)));
      return baseY + (obb.roofH + (obb.hoodH - obb.roofH) * t);
    }
    const t = Math.max(0, Math.min(1, (lz - rearWinEndZ) / Math.max(0.01, rBumperZ - rearWinEndZ)));
    return baseY + (obb.hoodH + (0.64 - obb.hoodH) * t);
  }

  function resolveNpcVehicles(x, z, r, py = 0, ignoreVeh = null) {
    let nx = x, nz = z, hit = false, sumNx = 0, sumNz = 0, hitVeh = null;
    if (typeof vehicles === 'undefined' || !vehicles) {
      return { x: nx, z: nz, hit: false, nx: 0, nz: 0, hitVeh: null };
    }
    const r2 = r * r;
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (!v || v.dead || v === ignoreVeh) continue;
      // Ignore airborne helicopters / vehicles far above or below NPC
      const vy = v.y || 0;
      if (vy > py + 1.55) continue;
      const obb = getVehicleNpcOBB(v);
      if (!obb) continue;
      if (vy + obb.roofH < py + 0.16) continue;
      // Fast bounding-circle rejection
      const maxExt = Math.max(obb.hw, obb.hlFront, obb.hlRear) + r + 0.35;
      const ox = nx - v.x;
      const oz = nz - v.z;
      if (Math.abs(ox) > maxExt || Math.abs(oz) > maxExt) continue;
      // Transform to vehicle local space (matching v.yaw)
      const lx = ox * obb.cos - oz * obb.sin;
      const lz = ox * obb.sin + oz * obb.cos;
      // Allow walking on top if NPC feet are already near/above the surface
      if (py > 0.25) {
        const surf = getVehicleSurfaceHeightAt(nx, nz, v);
        if (surf !== null && py >= surf - 0.28) continue;
      }
      // Clamp point to asymmetric OBB [-hw, hw] x [-hlFront, hlRear]
      const clx = lx < -obb.hw ? -obb.hw : (lx > obb.hw ? obb.hw : lx);
      const clz = lz < -obb.hlFront ? -obb.hlFront : (lz > obb.hlRear ? obb.hlRear : lz);
      const dlx = lx - clx;
      const dlz = lz - clz;
      const d2 = dlx * dlx + dlz * dlz;
      if (d2 < r2) {
        hit = true;
        if (!hitVeh) hitVeh = v;
        let ulx = 0, ulz = 0, push = 0;
        if (d2 > 1e-6) {
          const d = Math.sqrt(d2);
          ulx = dlx / d;
          ulz = dlz / d;
          push = r - d;
        } else {
          // Inside vehicle OBB: push out to nearest exact face (left, right, front bumper, rear trunk)
          const dLeft = Math.abs(lx - (-obb.hw));
          const dRight = Math.abs(obb.hw - lx);
          const dFront = Math.abs(lz - (-obb.hlFront));
          const dRear = Math.abs(obb.hlRear - lz);
          const m = Math.min(dLeft, dRight, dFront, dRear);
          if (m === dLeft) { ulx = -1; push = dLeft + r; }
          else if (m === dRight) { ulx = 1; push = dRight + r; }
          else if (m === dFront) { ulz = -1; push = dFront + r; }
          else { ulz = 1; push = dRear + r; }
        }
        // Rotate local normal back to world space
        const wnx = ulx * obb.cos + ulz * obb.sin;
        const wnz = -ulx * obb.sin + ulz * obb.cos;
        nx += wnx * push;
        nz += wnz * push;
        sumNx += wnx;
        sumNz += wnz;
      }
    }
    const nl = Math.hypot(sumNx, sumNz);
    return { x: nx, z: nz, hit, nx: nl > 0 ? sumNx / nl : 0, nz: nl > 0 ? sumNz / nl : 0, hitVeh };
  }

  function resolveColAndVehicles(x, z, r, py = 0, ignoreVeh = null) {
    const c = resolveCol(x, z, r, py);
    const vc = resolveNpcVehicles(c.x, c.z, r, py, ignoreVeh);
    if (!vc.hit) return { x: c.x, z: c.z, hit: c.hit, nx: c.nx, nz: c.nz, hitVeh: null, hitWall: c.hit };
    // Re-check static walls once after vehicle push-out so NPC isn't pushed into a building
    const c2 = resolveCol(vc.x, vc.z, r, py);
    const hit = c.hit || vc.hit || c2.hit;
    return {
      x: c2.x, z: c2.z, hit,
      nx: vc.nx || c2.nx || c.nx,
      nz: vc.nz || c2.nz || c.nz,
      hitVeh: vc.hitVeh,
      hitWall: c.hit || c2.hit
    };
  }

