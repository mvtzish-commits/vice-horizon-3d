  // =========================================================================
  // 6. NPCs & POLICE
  // =========================================================================
  const npcs=[];
  [
    {name:'Daniel',role:'Vehicle Specialist',shirt:0x22c55e,pos:[10,-6],path:[[10,-6],[10,-20]],greeting:'You can also grab the police cruiser parked here with the flashing lights!',quick:['Where is the gun shop?', 'How do I escape police?', 'Can I get a cash tip?'],bonus:false},
    {name:'Noa',role:'Gun Shop Rep',shirt:0xec4899,pos:[18,-13],path:[[18,-13],[26,-13]],greeting:'Step inside the gun shop — all weapons are displayed neatly on the wall!',quick:['Where is the garage?', 'Can I get a cash tip?'],bonus:false},
    {name:'Ron',role:'Drift Mechanic',shirt:0xf97316,pos:[-16,-14],path:[[-16,-14],[-26,-14]],greeting:'The custom garage is right behind me — drive in with a car for paint and upgrades!',quick:['How do I drift?', 'Goodbye'],bonus:false}
  ].forEach((tpl,i)=>{ const m=createRandomPersonMesh({ shirtHex: tpl.shirt }); m.position.set(tpl.pos[0],0,tpl.pos[1]); scene.add(m); npcs.push({id:i,tpl,mesh:m,x:tpl.pos[0],z:tpl.pos[1],y:0,targetIdx:1,state:'PATROL',fleeTimer:0,phase:Math.random()*5,hp:100,maxHp:100,dead:false,respawnTimer:0}); });

  const EXTRA_CIVILIAN_COLORS=[0x38bdf8,0xf472b6,0xa3e635,0xfbbf24,0xc084fc,0xfb7185,0x2dd4bf,0xe5e7eb];
  const CIV_NAMES=['Itai','Maya','Noam','Lia','Eitan','Noa','Ari','Mika'];
  const _isSpawnOnRoad = (rx, rz) => {
    const MR = [0, 96, -96], OR = [-180, -120, 120, 180];
    for (let mi = 0; mi < MR.length; mi++) {
      const o = MR[mi];
      if (Math.abs(rx - o) < 11.4 || Math.abs(rz - o) < 11.4) return true;
    }
    for (let oi = 0; oi < OR.length; oi++) {
      const p = OR[oi];
      if ((Math.abs(rx - p) < 6.8 && Math.abs(rz) < 172) || (Math.abs(rz - p) < 6.8 && Math.abs(rx) < 172)) return true;
    }
    return false;
  };
  for(let i=0;i<34;i++){
    let x = 34, z = 34;
    for(let tries=0; tries<28; tries++){
      const angle=Math.random()*Math.PI*2, radius=34+Math.random()*125;
      const candX=Math.cos(angle)*radius, candZ=Math.sin(angle)*radius;
      const safe=resolveCol(candX,candZ,1.2,0);
      if(!_isSpawnOnRoad(safe.x, safe.z) && !safe.hit){ x=safe.x; z=safe.z; break; }
      if(tries===27){ x=safe.x; z=safe.z; }
    }
    const mesh=createRandomPersonMesh(); mesh.position.set(x,0,z); scene.add(mesh);
    const shirt=(mesh.userData && mesh.userData.config) ? mesh.userData.config.shirtHex : EXTRA_CIVILIAN_COLORS[i%EXTRA_CIVILIAN_COLORS.length];
    const a=Math.random()*Math.PI*2, len=7+Math.random()*17;
    const tpl={name:CIV_NAMES[i%CIV_NAMES.length],role:'City Resident',shirt,pos:[x,z],path:[[x,z],[x+Math.cos(a)*len,z+Math.sin(a)*len],[x-Math.sin(a)*len,z+Math.cos(a)*len]],greeting:'Welcome to the city!',quick:['Where is the garage?'],bonus:false};
    npcs.push({id:npcs.length,tpl,mesh,x,z,y:0,targetIdx:1,state:'PATROL',fleeTimer:0,phase:Math.random()*5,hp:100,maxHp:100,dead:false,respawnTimer:0});
  }
  // Family mode: group civilians into families of 2-3 walking together to the same targets
  (function assignNpcFamilies(){
    const FAMILY_SHOE_COLORS = [
      0xef4444, // Bright red
      0x38bdf8, // Sky blue
      0x84cc16, // Lime green
      0xfacc15, // Yellow
      0xa855f7, // Purple
      0xf8fafc, // White
      0xf97316, // Orange
      0xec4899, // Pink
      0x14b8a6, // Turquoise
      0x3b82f6, // Blue
      0xf43f5e, // Pink-red
      0xeab308, // Gold
      0x22c55e, // Green
      0x6366f1  // Indigo
    ];
    let nextFamId = 1;
    let i = 3; // Keep the 3 fixed characters in place
    while (i < npcs.length) {
      const famSize = (Math.random() < 0.68) ? (Math.random() < 0.45 ? 3 : 2) : 1;
      const leader = npcs[i];
      if (famSize >= 2 && i + 1 < npcs.length) {
        const fid = nextFamId++;
        const shoeColor = FAMILY_SHOE_COLORS[(fid - 1) % FAMILY_SHOE_COLORS.length];
        leader.familyId = fid;
        leader.familyShoeColor = shoeColor;
        leader.isFamilyLeader = true;
        leader.familyOffset = [0, 0];
        if (leader.mesh && leader.mesh.userData && leader.mesh.userData.shoeMat) {
          _setPersonShoeColor(leader.mesh, shoeColor);
        }
        for (let m = 1; m < famSize && i + m < npcs.length; m++) {
          const member = npcs[i + m];
          member.familyId = fid;
          member.familyShoeColor = shoeColor;
          member.isFamilyLeader = false;
          member.familyLeader = leader;
          member.familyOffset = [m === 1 ? 1.35 : -1.35, -0.75 * m];
          if (member.mesh && member.mesh.userData && member.mesh.userData.shoeMat) {
            _setPersonShoeColor(member.mesh, shoeColor);
          }
          const sx = leader.x + member.familyOffset[0];
          const sz = leader.z + member.familyOffset[1];
          let safe = resolveCol(sx, sz, 1.0, 0);
          if (_isSpawnOnRoad(safe.x, safe.z)) {
            const alt = resolveCol(leader.x - member.familyOffset[0], leader.z - member.familyOffset[1], 1.0, 0);
            if (!_isSpawnOnRoad(alt.x, alt.z)) safe = alt;
            else { safe = { x: leader.x, z: leader.z }; }
          }
          member.x = safe.x; member.z = safe.z;
          member.mesh.position.set(member.x, 0, member.z);
          // Walking together on the same path
          member.tpl = Object.assign({}, member.tpl, { path: leader.tpl.path });
          member.targetIdx = leader.targetIdx;
        }
      }
      i += famSize;
    }
    // Add children (half size) to existing families — same damage model, family-colored shoes
    const CHILD_SHIRTS = [0x38bdf8, 0xfacc15, 0xf472b6, 0x4ade80, 0xfb923c, 0xc084fc];
    const CHILD_NAMES = ['Yoni','Tamar','Ido','Noya','Omer','Ella','Guy','Romi'];
    const famLeaders = npcs.filter(n => n.isFamilyLeader && n.familyId != null);
    let childIdx = 0;
    famLeaders.forEach((leader) => {
      const childCount = Math.random() < 0.45 ? 2 : 1;
      for (let c = 0; c < childCount; c++) {
        const shirt = CHILD_SHIRTS[(childIdx + c) % CHILD_SHIRTS.length];
        const mesh = createRandomPersonMesh({ shirtHex: shirt, skirt: false, beard: false, hasShades: Math.random() < 0.25, heightScale: 0.5 });
        if (leader.familyShoeColor != null) {
          _setPersonShoeColor(mesh, leader.familyShoeColor);
        }
        const ox = (c === 0 ? 0.9 : -0.9), oz = 0.85 + c * 0.4;
        let safe = resolveCol(leader.x + ox, leader.z + oz, 0.5, 0);
        if (_isSpawnOnRoad(safe.x, safe.z)) {
          const alt = resolveCol(leader.x - ox, leader.z - oz, 0.5, 0);
          safe = !_isSpawnOnRoad(alt.x, alt.z) ? alt : { x: leader.x, z: leader.z };
        }
        mesh.position.set(safe.x, 0, safe.z);
        scene.add(mesh);
        const tpl = {
          name: CHILD_NAMES[childIdx % CHILD_NAMES.length],
          role: 'Child',
          shirt,
          pos: [safe.x, safe.z],
          path: leader.tpl.path,
          greeting: 'Hey!',
          quick: [],
          bonus: false
        };
        const childObj = {
          id: npcs.length,
          tpl,
          mesh,
          x: safe.x, z: safe.z, y: 0,
          targetIdx: leader.targetIdx,
          state: 'PATROL',
          fleeTimer: 0,
          phase: Math.random() * 5,
          hp: 100, maxHp: 100, // Same damage model as everyone else
          dead: false, respawnTimer: 0,
          isChild: true,
          _aiKind: 'child',
          joy: 0.55 + Math.random() * 0.25,
          fearMult: 1.45,
          familyId: leader.familyId,
          familyShoeColor: leader.familyShoeColor,
          isFamilyLeader: false,
          familyLeader: leader,
          familyOffset: [ox, oz]
        };
        npcs.push(childObj);
        childIdx++;
      }
    });
  })();

  function findOpenRoadSpawn(baseX, baseZ, minR=52, maxR=88){
    for(let tries=0; tries<12; tries++){
      const a=Math.random()*Math.PI*2, r=minR+Math.random()*(maxR-minR);
      const px=Math.max(-WORLD_HALF+16, Math.min(WORLD_HALF-16, baseX+Math.cos(a)*r));
      const pz=Math.max(-WORLD_HALF+16, Math.min(WORLD_HALF-16, baseZ+Math.sin(a)*r));
      if(!resolveCol(px,pz,3.0,0).hit) return {x:px,z:pz};
    }
    return {x:0, z:Math.max(-120, Math.min(120, baseZ+(Math.random()<0.5?60:-60)))};
  }

  function findPoliceEdgeSpawn(){
    // 4 map corners (all outside the military base!)
    const edges = [
      {x:-172, z:-172}, // Northwest
      {x:-172, z: 172}, // Southwest
      {x: -10, z:-178}, // North edge (outside base)
      {x: -10, z: 178}  // South edge (outside base)
    ];
    const pick = edges[Math.floor(Math.random() * edges.length)];
    const px = pick.x + (Math.random() - 0.5) * 14;
    const pz = pick.z + (Math.random() - 0.5) * 14;
    const safe = resolveCol(px, pz, 3.0, 0);
    return { x: safe.x, z: safe.z };
  }
  function rollPoliceCrewCount(wantedLevel){
    if (wantedLevel >= 4) return 3; // 4+ stars -> 3 officers per cruiser
    return Math.random() < 0.30 ? 2 : 1; // 30% of cruisers have 2 officers
  }
  function shouldPoliceShootPlayer(u){
    initAiTraits(u, 'police');
    const w = state.wanted || 0;
    if (w >= 3) return true; // 3+ stars: all fire
    const wpId = (WEAPONS[state.weaponIdx] && WEAPONS[state.weaponIdx].id) || 'fists';
    const hasGun = wpId !== 'fists';
    const fleeing = (typeof currentPlayerSpeed !== 'undefined' && currentPlayerSpeed > 3.2);
    if (w === 2) {
      // 2 stars: mostly arrest; high-temper officers (>=7) may shoot if player flees/armed/fights
      if (u.temper >= 7 && (hasGun || fleeing || (u._underFire || 0) > 0)) return true;
      return false;
    }
    if (w === 1) {
      // 1 star (street fight): rarely shoot, arrest only (only extreme temper 9+ if directly provoked)
      if (u.temper >= 9 && (u._underFire || 0) > 0) return true;
      return false;
    }
    return false;
  }

  const policeUnits=[];
  const AI={last:null,arrest:0,hp:100,hurtAt:0};
  const polChaseSpec={name:'Police Cruiser',label:'Police Cruiser',color:0x0f172a,length:4.7,width:2.15,height:1.25,mass:1700,cgY:0.45,maxSpeed:27,accel:11,brake:30,grip:8.4,driftGrip:1.5,turnRate:2.55,rollFactor:0.068,maxHp:260};
  for(let i=0;i<2;i++){
    const sp=findPoliceEdgeSpawn();
    const b=createCarMesh(polChaseSpec,true); b.g.position.set(sp.x,0,sp.z);
    const carObj={spec:{...polChaseSpec,pos:[sp.x,sp.z]},mesh:b.g,chassis:b.chassis,body:b.body,wheels:b.wheels,blMat:b.blMat,redBar:b.redBar,blueBar:b.blueBar,x:sp.x,z:sp.z,y:0,yaw:0,vx:0,vz:0,vy:0,speed:0,steer:0,roll:0,pitch:0,_prevVf:0,drifting:false,hp:polChaseSpec.maxHp,dead:false,respawnTimer:0,isTraffic:false,isPolice:true,isChaser:true,_wreckShown:false};
    vehicles.push(carObj);
    const off=createSpecialPersonMesh(Math.random()<0.38?'police_heavy':'police',{skinHex:Math.random()<0.5?0xe8be94:0xd8a47f,hasShades:true}); off.visible=false; scene.add(off);
    policeUnits.push({carObj,officer:off,ox:sp.x,oz:sp.z,y:0,oyaw:0,dismounted:false,_driverInside:true,_doorAnim:0,_tooFarFromCar:false,crewCount:rollPoliceCrewCount(state.wanted),hp:115,maxHp:115,dead:false,shootCd:0.75,respawnTimer:0,knockVx:0,knockVz:0,weaveSeed:i*2.7+Math.random()*2});
  }

  function npcReply(npc,text){
    const t=text.toLowerCase();
    if(t.includes('gun')||t.includes('weapon')||t.includes('shop')||t.includes('armory')) return 'Head to the gun shop (red beam) or tap 🛒 — the camera will focus on each wall model!';
    if(t.includes('garage')||t.includes('mod')) return 'The custom garage is northwest (purple beam)! Make sure to drive there inside a car.';
    if(t.includes('escape')||t.includes('police')||t.includes('cop')) return 'Get away from officers or hide behind a building — at high speed it is hard for them to hit you.';
    if(t.includes('drift')) return 'Hold Space on PC or the Brake/Drift button on mobile while turning.';
    if(t.includes('tip')||t.includes('cash')||t.includes('money')){ if(!npc.tpl.bonus){npc.tpl.bonus=true;state.cash+=300;saveProgress();AudioSys.chime();updateHud();return 'Here is $300!';} return 'You already got a tip from me!'; }
    return `Loud and clear — ${npc.tpl.name} here!`;
  }

  // =========================================================================
  // 7. INPUT & STANCE CONTROLS
  // =========================================================================
  const keys={};
  const touch={moveX:0,moveY:0,lookId:null,lookX:0,lookY:0,fireRightId:null,fireRightX:0,fireRightY:0,fireLeftHeld:false,driftHeld:false};

  function syncStanceButtons(){
    $('btnCrouch').classList.toggle('active', state.stance==='crouch');
    $('btnProne').classList.toggle('active', state.stance==='prone');
  }
  function setPlayerStance(next){
    if(state.inVehicle)return;
    state.stance=next;
    if(next!=='stand') state.aiming=false;
    syncStanceButtons();
    if(next==='prone') showToast('Prone');
    else if(next==='crouch') showToast('Crouch');
    updateCrosshair();
  }
  // ===== Boxing System =====
  const bxP=(name,side,kind,keys,dur,dmg,cost,o={})=>Object.assign({name,side,kind,keys,dur,dmg,cost,at:0.42,reach:2.2,push:0.15,stun:0.35},o);
  // [x(side), y(rel shoulder), z(forward neg), elbow dir x,y,z, twist, tilt, drop]
  const STRAIGHT=(y,yaw,lean)=>[[0.12,0.15,-0.28, 0.25,-1,0.15, -0.1,-0.14,0],[0.04,y,-0.95, 0.7,-0.35,0, yaw,lean,-0.03]];
  const HOOK=(yaw)=>[[0.55,0.05,-0.12, 1,-0.15,0.3, -0.45,-0.14,-0.05],[0.40,0.11,-0.50, 1,0.05,-0.1, 0.2,-0.18,-0.04],[-0.14,0.11,-0.40, 0.6,0.1,-1, yaw,-0.2,-0.03]];
  const UPPER=(yaw)=>[[0.30,-0.38,-0.16, 0.5,-0.4,1, -0.35,-0.34,-0.16],[0.12,-0.20,-0.42, 0.3,-1,0.2, 0.25,-0.22,-0.08],[0.02,0.26,-0.44, 0.25,-1,-0.1, yaw,-0.02,0.03]];
  const BX={
    jab:   bxP('Jab',-1,'straight',STRAIGHT(0.07,0.42,-0.22),0.30,12,5,{lunge:0.35}),
    cross: bxP('Cross',1,'straight',STRAIGHT(0.05,0.72,-0.32),0.38,22,9,{push:0.35,lunge:0.35}),
    lhook: bxP('Left Hook',-1,'hook',HOOK(0.8),0.44,26,11,{stun:0.55,reach:1.9,at:0.48}),
    rhook: bxP('Right Hook',1,'hook',HOOK(0.9),0.48,30,13,{stun:0.6,reach:1.9,push:0.4,at:0.48}),
    lupper:bxP('Left Uppercut',-1,'upper',UPPER(0.45),0.46,28,12,{stun:0.7,reach:1.7,at:0.5}),
    rupper:bxP('Right Uppercut',1,'upper',UPPER(0.65),0.50,36,15,{stun:0.9,reach:1.7,push:0.4,at:0.5}),
    body:  bxP('Body Shot',-1,'hook',[[0.45,-0.25,-0.15, 1,-0.3,0.5, -0.35,-0.38,-0.18],[-0.04,-0.22,-0.55, 1,-0.3,-0.4, 0.6,-0.42,-0.18]],0.40,20,9,{stun:0.8}),
    pjab:  bxP('Ground Jab',-1,'straight',[[0.2,0.12,-0.15, 1,0.2,0.3, -0.2,0.1,0.05],[0.05,0.04,-0.8, 1,0,0, 0.3,0.18,0.07]],0.40,9,7,{reach:1.9}),
    pcross:bxP('Ground Cross',1,'straight',[[0.22,0.15,-0.1, 1,0.2,0.3, -0.3,0.2,0.08],[0.02,0.05,-0.82, 1,0,0, 0.45,0.26,0.1]],0.46,14,9,{reach:1.9}),
    psweep:bxP('Ankle Sweep',1,'hook',[[0.7,0.1,-0.15, 1,0.5,0, -0.4,0.15,0.06],[-0.2,-0.08,-0.6, 0.3,0.4,-1, 0.6,0.15,0.08]],0.62,22,15,{stun:1.6,down:1,reach:2})
  };
  const G_LEAD=[0.11,0.13,-0.37, 0.12,-1,0.12], G_REAR=[0.09,0.15,-0.25, 0.2,-1,0.15], G_PRONE=[0.22,-0.16,-0.36, 1,0,0.3];
  const bx={cur:null,t:0,done:false,queued:0,stam:100,combo:0,comboT:0,press:0,gaps:[],step:0,stop:0,combat:0,tgt:null,spd:0,px:0,pz:0,perfect:false,stance:'stand'};
  const bxHud=document.createElement('div');
  bxHud.style.cssText='position:fixed;left:50%;top:22%;transform:translateX(-50%);z-index:30;pointer-events:none;direction:ltr;text-align:center;color:#fff;font:900 15px sans-serif;text-shadow:0 2px 4px #000;display:none';
  bxHud.innerHTML='<div></div><div style="width:130px;height:6px;margin:4px auto;background:#0008;border-radius:4px;overflow:hidden"><div style="height:100%"></div></div>';
  document.body.appendChild(bxHud);
  function bxUsable(){ return !(state.inVehicle||state.dead||state.activeModal||state.reloading||state.inWallShop||state.obsAction||state.vehTrans||state.parachuteOpen||state._bikePickup||state._bikeCrashPhase) && WEAPONS[state.weaponIdx].id==='fists'; }
  function bxTarget(range){
    let best=null,score=1e9; const fx=-Math.sin(state.yaw),fz=-Math.cos(state.yaw);
    if(Math.abs(state.y)>2.2)return null;
    const consider=(n,tx,tz,kind)=>{
      if(!n||n.dead)return;
      const dx=tx-state.x,dz=tz-state.z,d=Math.hypot(dx,dz); if(d>range)return;
      const dot=d>0.05?(dx*fx+dz*fz)/d:1; if(dot<0.45)return;
      const m=resolveCol(state.x+dx/2,state.z+dz/2,0.1,0); if(Math.hypot(m.x-state.x-dx/2,m.z-state.z-dz/2)>0.05)return;
      const s=d+(1-dot)*2-(n===bx.tgt?0.4:0); if(s<score){score=s;best={n,d,kind,tx,tz};}
    };
    npcs.forEach(n=>consider(n,n.x,n.z,'npc'));
    if(typeof policeUnits!=='undefined') policeUnits.forEach(u=>{ if(u.dismounted) consider(u,u.ox,u.oz,'police'); });
    if(typeof barricadeOfficers!=='undefined') barricadeOfficers.forEach(u=>consider(u,u.x,u.z,'barricade'));
    if(typeof baseSoldiers!=='undefined') baseSoldiers.forEach(s=>consider(s,s.x,s.z,'soldier'));
    return best;
  }
  function bxChoose(){
    const found=bxTarget(3.6), d=found?found.d:9, s=bx.step++;
    const pick=a=>a[s%a.length];
    if(state.stance==='prone') return pick(['pjab','pcross','pjab','psweep']);
    if(state.stance==='crouch') return pick(['jab','body','cross','rupper']);
    const avg=bx.gaps.length?bx.gaps.reduce((a,b)=>a+b,0)/bx.gaps.length:0.4;
    let id=avg<0.27?pick(['jab','jab','cross','jab','cross','lhook'])
      :avg<0.55?pick(['jab','cross','lhook','cross','lupper','rhook'])
      :pick(['jab','cross','body','rupper','lhook','cross']);
    if(d<1.05&&id==='jab')id='body'; if(d<1.05&&id==='cross')id='rupper';
    return id;
  }
  function bxStart(){
    const id=bxChoose(), p=BX[id];
    if(bx.stam<p.cost || bx.stam<=0){ bx.cur=null; bx.queued=0; return; }
    bx.cur=p; bx.t=0; bx.done=false; bx.queued=0; bx.stance=state.stance; bx.tired=false;
    bx.dur=p.dur*(bx.combo>=6?0.88:1);
    bx.stam=Math.max(0,bx.stam-p.cost); bx.combat=3.5;
    const f=bxTarget(p.reach+(p.lunge||0.3)); bx.tgt=f?f.n:null;
    AudioSys.shot('fists',p.dmg>25?0.35:0.2);
  }
  function performPunch(){
    if(WEAPONS[state.weaponIdx].id!=='fists'){ if(!(state.inVehicle||state.dead||state.activeModal||state.reloading||state.inWallShop)){ state.aiming=!state.aiming; updateCrosshair(); } return; }
    if(!bxUsable())return;
    const now=performance.now(), gap=(now-bx.press)/1000; bx.press=now;
    if(gap<1.2){ bx.gaps.push(gap); if(bx.gaps.length>3)bx.gaps.shift(); } else { bx.gaps=[]; bx.step=0; }
    if(!bx.cur){ if(bx.stam<5)return; bx.perfect=false; bxStart(); return; }
    if(bx.stam<5){ bx.queued=0; return; }
    if(bx.queued) bx.stam=Math.max(0,bx.stam-3); // Button mashing drains stamina
    bx.queued=1; bx.perfect=bx.t/bx.dur>bx.cur.at;
  }
  function bxImpact(){
    const p=bx.cur, f=bxTarget(p.reach); if(!f){ if(bx.combo)bx.comboT=Math.min(bx.comboT,0.5); return; }
    const n=f.n, kind=f.kind||'npc', tx=f.tx, tz=f.tz;
    bx.combo++; bx.comboT=2; bx.tgt=n;
    const crit=Math.random()<(bx.perfect?0.25:0.08);
    const dm=Math.round(p.dmg*(bx.tired?0.5:1)*(bx.perfect?1.25:1)*(crit?1.5:1)*(1+Math.min(bx.combo,10)*0.04));
    const big=p.dmg>=28||crit;
    const dx=(tx-state.x)/(f.d||1), dz=(tz-state.z)/(f.d||1);
    if(kind==='police'||kind==='barricade'||kind==='soldier'){
      n.hp-=dm;
      n._attackedByPlayerT = totT;
      n._threatX = state.x; n._threatZ = state.z;
      if(kind==='police'){
        const c=resolveCol(n.ox+dx*p.push,n.oz+dz*p.push,0.5,0); n.ox=c.x; n.oz=c.z;
        if(n.officer){ n.officer.position.set(n.ox,0,n.oz); n.officer.rotation.order='YXZ'; n.officer.rotation.y=Math.atan2(dx,dz); }
        addWanted(1);
        showTargetInfo(`Officer • ${Math.max(0,Math.round(n.hp))} HP`);
        if(n.hp<=0){ n.dead=true; n.respawnTimer=14; if(n.officer){ n.officer.rotation.x=Math.PI/2; n.officer.position.y=0.22; } if(window.UtilityAI&&UtilityAI.CrimeSystem)UtilityAI.CrimeSystem.notifyPoliceDeath(n.ox,n.oz); state.cash+=220; saveProgress(); AudioSys.chime(); showToast('Officer neutralized! +$220'); }
      } else if(kind==='barricade'){
        const c=resolveCol(n.x+dx*p.push,n.z+dz*p.push,0.5,0); n.x=c.x; n.z=c.z;
        if(n.officer){ n.officer.position.set(n.x,0,n.z); n.officer.rotation.order='YXZ'; n.officer.rotation.y=Math.atan2(dx,dz); }
        addWanted(2,true);
        showTargetInfo(`Roadblock Officer • ${Math.max(0,Math.round(n.hp))} HP`);
        if(n.hp<=0){ n.dead=true; n.respawnTimer=16; if(n.officer){ n.officer.rotation.x=Math.PI/2; n.officer.position.y=0.22; } if(window.UtilityAI&&UtilityAI.CrimeSystem)UtilityAI.CrimeSystem.notifyPoliceDeath(n.x,n.z); state.cash+=240; saveProgress(); AudioSys.chime(); showToast('Roadblock officer neutralized! +$240'); }
      } else {
        const c=resolveCol(n.x+dx*p.push,n.z+dz*p.push,0.5,0); n.x=c.x; n.z=c.z;
        if(n.mesh){ n.mesh.position.set(n.x,0,n.z); n.mesh.rotation.order='YXZ'; n.mesh.rotation.y=Math.atan2(dx,dz); }
        addWanted(1);
        showTargetInfo(`${n.name||'Soldier'} • ${Math.max(0,Math.round(n.hp))} HP`);
        if(n.hp<=0){ n.dead=true; n.respawnTimer=18; if(n.mesh){ n.mesh.rotation.x=Math.PI/2; n.mesh.position.y=0.22; } state.cash+=200; saveProgress(); AudioSys.chime(); showToast('Soldier neutralized! +$200'); }
      }
      emitSmoke(tx,state.stance==='prone'?0.3:state.stance==='crouch'?1.0:1.5,tz,crit?0xef4444:0xfbbf24); if(big)emitSmoke(tx,1.3,tz,0xffffff);
      flashHit(); AudioSys.hit(); bx.stop=big?0.09:0.04; state.shakeAmp=Math.max(state.shakeAmp,big?0.14:0.05);
      if(navigator.vibrate)navigator.vibrate(big?45:18);
      vhHit(dm,false,n.hp<=0); updateHud();
      return;
    }
    // NO omniscient wanted level! Only witnesses with direct LOS (or police who see it) react!
    if (bx.combo === 1 && window.UtilityAI && UtilityAI.CrimeSystem) {
      UtilityAI.CrimeSystem.emitWitnessableCrime(n.x, n.z, 'melee', 1);
    }
    initAiTraits(n, 'npc');
    n.hp-=dm;
    n._attackedByPlayerT = totT;
    n._threatX = state.x; n._threatZ = state.z;
    if (window.UtilityAI && UtilityAI.recordThreat) {
      UtilityAI.recordThreat(n, 'player', state.x, state.z, {
        isDirectHit: true,
        isMelee: true,
        isArmed: (WEAPONS[state.weaponIdx] && WEAPONS[state.weaponIdx].id !== 'fists'),
        isTank: !!(state.inVehicle && state.inVehicle.vehType === 'tank'),
        severity: 0.95
      });
    }
    // Fighter + courage (with reality perception: family/weapon/tank) + temper determine fight-back chance
    const _nrp = getRealityPerception(n, n.x, n.z, false);
    const courageBonus = (_nrp.courage - 5) * 0.032;
    const temperBonus = ((n.temper || 5) - 5) * 0.04;
    const fightChance = _nrp.facingTank ? 0.02 : (n.fighter >= 10 ? 1.0 : Math.max(0.02, Math.min(0.96, (n.fighter >= 6 ? (0.35 + (n.fighter - 6) * 0.14) : (n.fighter * 0.05)) + courageBonus + temperBonus)));
    if (n.hp > 0 && Math.random() < fightChance) { n.state = 'FIGHT'; n.fleeTimer = 14; }
    else { n.state = 'FLEE'; n.fleeTimer = 4; }
    // Family mode: nearby family members (empathy > 0) defend their relative!
    if (n.familyId != null) {
      for (let fi = 0; fi < npcs.length; fi++) {
        const fam = npcs[fi];
        if (!fam || fam === n || fam.dead || fam.familyId !== n.familyId) continue;
        if (Math.hypot(fam.x - n.x, fam.z - n.z) > 22) continue;
        initAiTraits(fam, 'npc');
        const effEmp = getEffectiveEmpathy(fam, n);
        if (effEmp <= 0) continue; // 0 empathy: does not defend family
        const frp = getRealityPerception(fam, fam.x, fam.z, false);
        const famDefendChance = frp.facingTank ? 0.01 : Math.min(0.95, 0.25 + effEmp * 0.055 + (frp.courage - 5) * 0.035);
        if (Math.random() < famDefendChance) { fam.state = 'FIGHT'; fam.fleeTimer = 14; }
        else { fam.state = 'FLEE'; fam.fleeTimer = 6; }
      }
    }
    const c=resolveCol(n.x+dx*p.push,n.z+dz*p.push,0.5,0); n.x=c.x; n.z=c.z; n.mesh.position.set(n.x,0,n.z);
    n.mesh.rotation.order='YXZ'; n.mesh.rotation.y=Math.atan2(dx,dz);
    n.stun=Math.max(n.stun||0,p.stun); n.down=!!(p.down||(crit&&p.dmg>25)); if(n.down)n.stun=Math.max(n.stun,1.8); n.hitSide=p.side; n.hitKind=p.kind;
    emitSmoke(n.x,state.stance==='prone'?0.3:state.stance==='crouch'?1.0:1.5,n.z,crit?0xef4444:0xfbbf24); if(big)emitSmoke(n.x,1.3,n.z,0xffffff);
    flashHit(); AudioSys.hit(); bx.stop=big?0.09:0.04; state.shakeAmp=Math.max(state.shakeAmp,big?0.14:0.05);
    if(navigator.vibrate)navigator.vibrate(big?45:18);
    showTargetInfo((crit?'CRIT! ':bx.perfect?'PERFECT! ':'')+p.name);
    if(n.hp<=0){ n.dead=true; n.stun=0; n.respawnTimer=16; n.mesh.rotation.x=Math.PI/2; n.mesh.position.y=0.22; }
    vhHit(dm,false,n.hp<=0); updateHud();
  }
  // First-person hands
  const bxArms=new THREE.Group(); camera.add(bxArms);
  const bxHands=[-1,1].map(side=>{ const g=new THREE.Group();
    const skin=new THREE.MeshStandardMaterial({color:0xe8be94,roughness:0.7}), glove=new THREE.MeshStandardMaterial({color:0xb91c1c,roughness:0.45});
    const fist=new THREE.Mesh(new THREE.SphereGeometry(0.075,14,12),glove); fist.scale.set(1,0.9,1.2); g.add(fist);
    const arm=new THREE.Mesh(new THREE.CylinderGeometry(0.042,0.06,0.42,10),skin); arm.rotation.x=Math.PI/2; arm.position.z=0.27; g.add(arm);
    bxArms.add(g); return {g,side}; });
  // Keyframes: [x,y,z,rx,ry] for right hand
  const BX1={guard:[0.23,-0.24,-0.52,0.5,0.15],
    straight:[[0.27,-0.24,-0.42,0.4,0.1],[0.03,-0.07,-0.92,0.05,0.1]],
    hook:[[0.5,-0.18,-0.45,0.2,-0.3],[-0.12,-0.08,-0.62,0.05,1.3]],
    upper:[[0.25,-0.55,-0.45,0.9,0.1],[0.05,0.03,-0.62,1.25,0.2]],
    over:[[0.42,0.14,-0.42,-0.1,0],[-0.04,-0.14,-0.82,-0.55,0.35]]};
  const bxMix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k);
  // Wind-up -> explosive strike -> return to guard
  function bxCurve(g,w,h,u,at){
    const w1=at*0.45;
    if(u<w1) return bxMix(g,w,Math.sin(u/w1*Math.PI/2));
    if(u<at) return bxMix(w,h,Math.pow((u-w1)/(at-w1),2));
    const k=(u-at)/(1-at); return bxMix(h,g,k<0.2?0:((k-0.2)/0.8)**2*(3-2*(k-0.2)/0.8));
  }
  // IK: places fist exactly at target point
  const L1=0.27, L2=0.26, V=()=>new THREE.Vector3();
  const ikT=V(), ikA=V(), ikP=V(), ikW=V(), ikX=V(), mW=new THREE.Matrix4(), mL=new THREE.Matrix4();
  function bxArmFor(group,r,k,s,a){
    const sh=r['shoulder'+k], el=r['elbow'+k];
    // Reference point: chest center in character axes
    ikA.set(0,0.56,0); r.torso.localToWorld(ikA); group.worldToLocal(ikA);
    ikT.set(a[0]*s,a[1],a[2]).add(ikA); group.localToWorld(ikT); r.torso.worldToLocal(ikT).sub(sh.position);
    ikP.set(a[3]*s,a[4],a[5]).add(ikA); group.localToWorld(ikP); r.torso.worldToLocal(ikP);
    ikW.copy(ikA); group.worldToLocal(ikW); ikP.sub(r.torso.worldToLocal(ikW));
    const d=Math.max(0.19,Math.min(L1+L2-0.002,ikT.length())); ikT.normalize();
    ikP.addScaledVector(ikT,-ikP.dot(ikT)).normalize();
    const e=Math.PI-Math.acos(Math.max(-1,Math.min(1,(L1*L1+L2*L2-d*d)/(2*L1*L2))));
    const q=Math.acos(Math.max(-1,Math.min(1,(L1*L1+d*d-L2*L2)/(2*L1*d)))), c=Math.cos(q), n=Math.sin(q);
    const v1=V().set(0,-c,-n), v2=V().set(0,-n,c); mL.makeBasis(v1,v2,V().crossVectors(v1,v2));
    mW.makeBasis(ikT,ikP,ikX.crossVectors(ikT,ikP)); mW.multiply(mL.transpose());
    sh.quaternion.setFromRotationMatrix(mW); el.rotation.set(e,0,0);
  }
  function bxArm(r,k,s,a){ bxArmFor(playerGroup,r,k,s,a); }
  const bxGloveMat=new THREE.MeshStandardMaterial({color:0xb91c1c,roughness:0.45});
  let bxGloves=null;
  function bxThird(p,u,fight){
    const r=playerGroup.userData, show=fight&&playerGroup.visible;
    if(!bxGloves&&r.handL) bxGloves=[r.handL,r.handR].map(h=>{const m=new THREE.Mesh(new THREE.SphereGeometry(0.095,14,12),bxGloveMat); m.scale.set(1,1.1,1); h.add(m); return m;});
    if(bxGloves) bxGloves.forEach(m=>m.visible=show);
    wp3pHolder.visible=!show;
    if(!show)return;
    const prone=state.stance==='prone', t=performance.now()/1000, side=p?p.side:1;
    const lead=prone?G_PRONE:G_LEAD, rear=prone?G_PRONE:G_REAR;
    const own=side<0?lead:rear, base=[...own, prone?0:-0.4*side, prone?0:-0.14, 0];
    let q=base;
    if(p){ // Guard -> charge -> mid -> impact -> fast return
      const k=p.keys, pts=[base,...k], at=p.at;
      if(u<at){ const x=u/at*(pts.length-1), i=Math.min(pts.length-2,Math.floor(x)); let f=x-i; if(i===pts.length-2)f=f*f*(3-2*f); q=bxMix(pts[i],pts[i+1],f); }
      else { const f=Math.max(0,Math.min(1,(u-at-0.14)/(0.86-at))); q=bxMix(k[k.length-1],base,f*f*(3-2*f)); }
    }
    const yaw=q[6]*side, bounce=(prone||p)?0:Math.sin(t*6.5)*0.015;
    if(!prone){ r.torso.rotation.set(q[7],yaw*0.65,0); r.pelvis.rotation.y=yaw*0.35; }
    else { r.torso.rotation.x+=q[7]; r.torso.rotation.y+=yaw; }
    r.pelvis.position.y+=q[8]+bounce-(state.stance==='stand'?0.06:0);
    if(!prone) r.neck.rotation.set(-0.1,-yaw*0.85,0);
    if(state.stance==='stand'&&bx.spd<0.6&&Math.abs(state.vy)<1){ // Left foot forward, knees bent
      const drive=p&&p.side>0?Math.max(0,q[6]):0;
      r.hipL.rotation.set(0.5,0,-0.09); r.kneeL.rotation.set(-0.62,0,0); r.footL.rotation.set(0.12,0,0);
      r.hipR.rotation.set(-0.14-drive*0.2,0,0.13); r.kneeR.rotation.set(-0.5+drive*0.2,0,0); r.footR.rotation.set(0.55+drive*0.3,0,0);
    }
    playerGroup.updateMatrixWorld(true);
    [['L',-1],['R',1]].forEach(([k,s])=>bxArm(r,k,s,(p&&s===side)?q:(s<0?lead:rear)));
  }
  function boxingUpdate(dt){
    const moved=Math.hypot(state.x-bx.px,state.z-bx.pz)/Math.max(dt,0.001); bx.px=state.x; bx.pz=state.z; if(moved<40)bx.spd+=(moved-bx.spd)*Math.min(1,dt*10);
    const ok=bxUsable(), p0=bx.cur;
    if(p0&&(!ok||state.stance!==bx.stance)){ bx.cur=null; bx.queued=0; }
    if(bx.combat>0)bx.combat-=dt;
    if(bx.comboT>0){ bx.comboT-=dt; if(bx.comboT<=0){bx.combo=0;bx.step=0;} }
    if(!bx.cur) bx.stam=Math.min(100,bx.stam+30*dt);
    let u=0;
    if(bx.cur){
      const p=bx.cur;
      if(bx.stop>0) bx.stop-=dt; else bx.t+=dt;
      u=Math.min(1,bx.t/bx.dur);
      if(p.lunge&&u<p.at&&bx.tgt&&!bx.tgt.dead){ const _tx=(bx.tgt.ox!==undefined?bx.tgt.ox:bx.tgt.x),_tz=(bx.tgt.oz!==undefined?bx.tgt.oz:bx.tgt.z); const dx=_tx-state.x,dz=_tz-state.z,d=Math.hypot(dx,dz); if(d>1.2){ const m=Math.min(d-1.2,p.lunge*dt/(bx.dur*p.at)); const c=resolveCol(state.x+dx/d*m,state.z+dz/d*m,0.5,state.y); state.x=c.x; state.z=c.z; } }
      if(!bx.done&&u>=p.at){ bx.done=true; bxImpact(); }
      if(bx.queued&&u>=Math.min(0.92,p.at+0.25)) { bxStart(); u=0; }
      else if(u>=1) bx.cur=null;
    }
    const isFistsAim=ok&&state.cameraMode==='1P'&&!!state.aiming;
    const p=bx.cur, fight=ok&&(bx.combat>0||!!p||isFistsAim);
    bxHud.style.display=fight?'block':'none';
    if(fight){ bxHud.firstChild.textContent=(bx.combo>1?`Combo ×${bx.combo} · `:'')+(bx.stam<15?'Tired!':p?p.name:'Guard'); const bar=bxHud.lastChild.firstChild; bar.style.width=bx.stam+'%'; bar.style.background=bx.stam>35?'#22c55e':'#ef4444'; }
    bxThird(p,u,fight);
    // First person
    bxArms.visible=fight&&state.cameraMode==='1P'&&!state.inVehicle&&!state.dead&&!state.activeModal&&!state.inWallShop&&!state.inEspressoShop;
    if(ok) vmGroup.visible=false;
    if(bxArms.visible) bxHands.forEach(({g,side})=>{
      let v=BX1.guard;
      if(p&&side===p.side){ const k=BX1[p.kind]; v=bxCurve(BX1.guard,k[0],k[1],u,p.at); }
      const bob=Math.sin(performance.now()/140+side)*0.008;
      g.position.set(v[0]*side,v[1]+bob,v[2]); g.rotation.set(v[3],v[4]*side,0);
    });
  }
  // ===== Long Weapon Animations (Third Person) =====
  // Per weapon: [butt z, support hand z, is pistol]
  const WEAPON_META = {
    pistol:  { name: 'Glock 17 Gen5 Pistol', scale: 0.94, gripOff: [0, -0.092, 0.10], supportOff: [-0.02, -0.08, 0.10], buttLocal: null, recoilKick: 1.0, recoilLift: 0.16 },
    smg:     { name: 'Suppressed SMG',  scale: 0.84, gripOff: [0, -0.10, 0.125], supportOff: [0, -0.068, -0.25], buttLocal: [0, 0.025, 0.41], recoilKick: 0.56, recoilLift: 0.06 },
    rifle:   { name: 'AR-X Assault Rifle',      scale: 0.78, gripOff: [0, -0.098, 0.145], supportOff: [0, -0.068, -0.28], buttLocal: [0, 0.018, 0.49], recoilKick: 0.72, recoilLift: 0.075 },
    shotgun: { name: '12GA Pump Shotgun',   scale: 0.78, gripOff: [0, -0.072, 0.165], supportOff: [0, -0.012, -0.28], buttLocal: [0, -0.068, 0.545], recoilKick: 1.85, recoilLift: 0.22 },
    sniper:  { name: 'SR-50 Sniper Rifle',   scale: 0.76, gripOff: [0, -0.095, 0.12], supportOff: [0, -0.025, -0.24], buttLocal: [0, -0.008, 0.49], recoilKick: 1.95, recoilLift: 0.19 },
    rpg:     { name: 'RPG-7 Launcher',          scale: 0.80, gripOff: [0, -0.090, -0.20], supportOff: [0, -0.084, 0.05], buttLocal: null, recoilKick: 1.3, recoilLift: 0.06 }
  };
  const RF = WEAPON_META;
  const rf={ready:0,hold:0,stance:'stand',trans:0,y:null,tx:0,legs:null};
  const rfE=new THREE.Euler(0,0,0,'YXZ'), rfQ=new THREE.Quaternion(), rfQ2=new THREE.Quaternion();
  const rfO=new THREE.Vector3(), rfO2=new THREE.Vector3(), rfR=new THREE.Vector3(), rfL=new THREE.Vector3(), rfA=new THREE.Vector3();
  // ===== Tactical AI System (cover, suppression, peek, grenades, empathy, fighter) =====
  const aiGrenades = [];
  const _grenGeo = new THREE.SphereGeometry(0.16, 8, 8);
  const _grenMat = new THREE.MeshStandardMaterial({ color: 0x3f4d2d, roughness: 0.55, metalness: 0.35 });
  const _grenRingGeo = new THREE.RingGeometry(0.65, 0.9, 20);
  const _grenRingMat = new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.75 });
  let _aiTraitCounter = 0;

  function initAiTraits(e, kind) {
    if (!e || e._traitsInit) return;
    e._traitsInit = true;
    const idx = _aiTraitCounter++;
    const _lowSkew = (min, max) => min + Math.floor(Math.pow(Math.random(), 1.65) * (max - min + 1));
    // 0 empathy: rare (no bonus even toward family); tunable in UtilityAI.CFG
    e.empathy = (Math.random() < 0.03) ? 0 : _lowSkew(1, 10);
    e.temper = 1 + Math.floor(Math.random() * 10); // 1..10 (temper / irritability)
    const _kind = (e.isChild ? 'child' : (kind || 'npc'));
    e._aiKind = _kind;
    e.armed = (_kind === 'soldier' || _kind === 'police' || _kind === 'barricade') ? true : (_kind === 'child' ? false : (Math.random() < 0.14));
    e._threatLog = [];
    e._attackedByPlayerT = -999;
    e._fearSource = null;
    e._combatTarget = null;
    e._rogueTarget = null;
    e._rogueRollCd = 0;
    e._shootCd = 0;
    if (kind === 'soldier') {
      e.fighter = _lowSkew(5, 10); // Fewer soldiers with max fighter
      e.courage = _lowSkew(4, 10); // Fewer soldiers with high courage
      e.grenades = (idx % 2 === 0) ? 2 : 0; // Half of soldiers get 2 grenades, half get 0
    } else if (kind === 'barricade') {
      e.fighter = _lowSkew(4, 9);
      e.courage = _lowSkew(3, 9);
      e.grenades = (idx % 2 === 0) ? 1 : 0; // One in two gets 1 grenade
    } else if (kind === 'police') {
      e.fighter = _lowSkew(3, 8);
      e.courage = _lowSkew(3, 8);
      e.grenades = 0;
    } else if (_kind === 'child') {
      e.fighter = Math.random() < 0.88 ? 1 : 2;  // Almost never fighters
      e.courage = Math.random() < 0.72 ? 1 : (Math.random() < 0.75 ? 2 : 3); // Most have very low courage
      e.empathy = 1 + Math.floor(Math.random() * 4); // Lower empathy
      e.fearMult = 1.45;
      e.joy = (typeof e.joy === 'number') ? e.joy : (0.55 + Math.random() * 0.25);
      e.grenades = 0;
    } else {
      e.fighter = _lowSkew(1, 10); // Skewed low: strong fighters are rarer
      e.courage = _lowSkew(1, 10);
      e.fearMult = 1.0;
      e.grenades = 0;
    }
    e._contagionCd = 0;
    e._lkpX = null; e._lkpZ = null; e._lkpT = -999;
    e._socialTimer = 0; e._socialCd = 3 + Math.random() * 6;
    e._lookTimer = 0; e._lookCd = 4 + Math.random() * 8;
    e._playAngle = Math.random() * Math.PI * 2;
    e._curSpd = 0;
    e._heroHelperRoll = Math.random();
    e._aiState = 'idle'; // idle | move_cover | in_cover | peek | duck | check_buddy | prone_open | pursue
    e._cover = null;
    e._coverSearchCd = 0;
    e._underFire = 0;
    e._suppressed = 0;
    e._peekTimer = 0;
    e._duckTimer = 0;
    e._duckDelay = 0;
    e._grenCd = 2.5 + Math.random() * 3;
    e._checkTarget = null;
    e._checkTimer = 0;
    e._checkedIds = new Set();
    e._threatX = null;
    e._threatZ = null;
    e._uid = idx;
  }

  function _fighterAccMult(fighter) {
    const f = Math.max(1, Math.min(10, fighter || 5));
    if (f <= 3) return 0.06 + (f - 1) * 0.04; // 0.06..0.14 - misses a lot even up close
    if (f <= 6) return 0.18 + (f - 4) * 0.06; // 0.18..0.30
    return 0.36 + (f - 7) * 0.06; // 0.36..0.54 - accurate yet fairer
  }


  function spawnAiGrenade(sx, sy, sz, tx, tz, fighter, courage) {
    const dist = Math.hypot(tx - sx, tz - sz);
    const minThrow = (courage || 5) >= 8 ? 10 : ((courage || 5) <= 4 ? 18 : 13);
    if (dist < minThrow || dist > 34) return false; // High courage risks throwing closer; cautious waits for safe range
    // Max error up to ~10m for low fighter value, smaller for high
    const maxErr = Math.max(1.8, 10.5 - (fighter || 5) * 0.85);
    const errAng = Math.random() * Math.PI * 2;
    const errMag = Math.random() * maxErr;
    const gx = tx + Math.cos(errAng) * errMag;
    const gz = tz + Math.sin(errAng) * errMag;
    const mesh = new THREE.Mesh(_grenGeo, _grenMat);
    mesh.position.set(sx, sy, sz);
    scene.add(mesh);
    const ring = new THREE.Mesh(_grenRingGeo, _grenRingMat.clone());
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(gx, 0.08, gz);
    scene.add(ring);
    const dur = Math.max(0.95, Math.min(1.65, dist / 18));
    aiGrenades.push({
      mesh, ring,
      sx, sy, sz, gx, gz,
      t: 0, dur,
      arcH: Math.min(8.5, 2.8 + dist * 0.16)
    });
    return true;
  }

  function updateAiGrenades(dt) {
    for (let i = aiGrenades.length - 1; i >= 0; i--) {
      const g = aiGrenades[i];
      g.t += dt;
      const u = Math.min(1, g.t / g.dur);
      const x = g.sx + (g.gx - g.sx) * u;
      const z = g.sz + (g.gz - g.sz) * u;
      const y = g.sy * (1 - u) + 0.2 * u + Math.sin(u * Math.PI) * g.arcH;
      g.mesh.position.set(x, y, z);
      g.mesh.rotation.x += dt * 10;
      g.ring.material.opacity = 0.4 + Math.abs(Math.sin(g.t * 14)) * 0.55;
      if (u >= 1) {
        triggerExplosionAt(g.gx, 0.35, g.gz, 8.5, 95);
        scene.remove(g.mesh);
        scene.remove(g.ring);
        g.ring.material.dispose();
        aiGrenades.splice(i, 1);
      }
    }
  }

  function alertTrafficOnShot(v, level, shotX, shotZ, duration) {
    if (!v || !v.isTraffic || v.dead || state.inVehicle === v) return;
    const targetLvl = (level === 'hit') ? 2 : 1;
    const prevLvl = (v._panicTimer > 0) ? (v._panicLevel || 0) : 0;
    if (targetLvl >= prevLvl) {
      v._panicLevel = targetLvl;
      v._panicTimer = Math.max(v._panicTimer || 0, duration || (targetLvl === 2 ? 14.0 : 8.0));
    }
    if (v.driver) {
      v.driver._underFire = Math.max(v.driver._underFire || 0, targetLvl === 2 ? 8.0 : 4.0);
      v.driver._threatX = shotX;
      v.driver._threatZ = shotZ;
      if (targetLvl === 2 && window.UtilityAI && UtilityAI.recordThreat) {
        UtilityAI.recordThreat(v.driver, 'player', shotX, shotZ, {
          isDirectHit: true, isGunfire: true, isArmed: true, severity: 1.0
        });
      }
    }
  }

  function notifyAiNearMiss(origin, dir, maxDist) {
    const checkUnit = (u, ux, uz, uy, kind) => {
      if (!u || u.dead) return;
      initAiTraits(u, kind);
      const vx = ux - origin.x, vy = (uy + 1.25) - origin.y, vz = uz - origin.z;
      const proj = vx * dir.x + vy * dir.y + vz * dir.z;
      if (proj < 0 || proj > maxDist) return;
      const cx = origin.x + dir.x * proj - ux;
      const cy = origin.y + dir.y * proj - (uy + 1.25);
      const cz = origin.z + dir.z * proj - uz;
      const perp = Math.hypot(cx, cy, cz);
      if (perp < 2.8) {
        u._underFire = 3.8;
        u._suppressed = Math.min(6, (u._suppressed || 0) + 1);
        u._threatX = origin.x;
        u._threatZ = origin.z;
        u._sawPlayerShootT = (typeof totT === 'number') ? totT : 0;
        if (window.UtilityAI && UtilityAI.recordThreat) {
          UtilityAI.recordThreat(u, 'player', origin.x, origin.z, {
            isDirectHit: false, isGunfire: true, isArmed: true,
            isTank: !!(state.inVehicle && state.inVehicle.vehType === 'tank'),
            severity: 0.85
          });
        }
        // Near-miss while peeking -> ducks back into cover after ~1s
        if (u._aiState === 'peek' && u._duckDelay <= 0) {
          u._duckDelay = 0.95;
        }
      }
    };
    for (let i = 0; i < baseSoldiers.length; i++) {
      const s = baseSoldiers[i]; checkUnit(s, s.x, s.z, s.y || 0, 'soldier');
    }
    for (let i = 0; i < barricadeOfficers.length; i++) {
      const b = barricadeOfficers[i]; checkUnit(b, b.x, b.z, b.y || 0, 'barricade');
    }
    for (let i = 0; i < policeUnits.length; i++) {
      const p = policeUnits[i]; if (p.dismounted) checkUnit(p, p.ox, p.oz, 0, 'police');
    }
    for (let i = 0; i < npcs.length; i++) {
      const n = npcs[i]; checkUnit(n, n.x, n.z, n.y || 0, 'npc');
    }
    if (typeof vehicles !== 'undefined') {
      for (let i = 0; i < vehicles.length; i++) {
        const tv = vehicles[i];
        if (!tv || !tv.isTraffic || tv.dead || tv === state.inVehicle) continue;
        const dOrigin = Math.hypot(tv.x - origin.x, tv.z - origin.z);
        if (dOrigin < 30) {
          alertTrafficOnShot(tv, 'near', origin.x, origin.z, 8.0);
          continue;
        }
        const vx = tv.x - origin.x, vy = (tv.y || 0) + 1.1 - origin.y, vz = tv.z - origin.z;
        const proj = vx * dir.x + vy * dir.y + vz * dir.z;
        if (proj >= 0 && proj <= maxDist) {
          const cx = origin.x + dir.x * proj - tv.x;
          const cy = origin.y + dir.y * proj - ((tv.y || 0) + 1.1);
          const cz = origin.z + dir.z * proj - tv.z;
          if (Math.hypot(cx, cy, cz) < 8.5) {
            alertTrafficOnShot(tv, 'near', origin.x, origin.z, 8.0);
          }
        }
      }
    }
  }

  // Family mode: boosted empathy toward family (except 0 empathy — 1% of NPCs!)
  function getEffectiveEmpathy(unit, target) {
    if (!unit) return 0;
    const base = (unit.empathy === undefined) ? 1 : unit.empathy;
    if (base <= 0) return 0; // 0 empathy: unaffected by family mode
    if (target && unit.familyId != null && target.familyId === unit.familyId) {
      return Math.min(10, base + 4);
    }
    return base;
  }

  function countNearbyFamily(unit, ux, uz, radius = 22) {
    if (!unit || unit.familyId == null) return 0;
    let cnt = 0;
    for (let i = 0; i < npcs.length; i++) {
      const o = npcs[i];
      if (!o || o === unit || o.dead || o.familyId !== unit.familyId) continue;
      if (Math.hypot(o.x - ux, o.z - uz) <= radius) cnt++;
    }
    return cnt;
  }

  // Reality perception: nearby family boosts courage; weapon boosts confidence — but not against a tank!
  function getRealityPerception(unit, ux, uz, isPol) {
    const baseC = (unit && unit.courage) ? unit.courage : 5;
    const famNearby = countNearbyFamily(unit, ux, uz, 22);
    const famBonus = famNearby > 0 ? Math.min(3.5, 1.5 + (famNearby - 1) * 1.0) : 0;
    const facingTank = !!(state.inVehicle && state.inVehicle.vehType === 'tank');
    const isArmed = !!(unit && (unit.armed || isPol || unit._aiKind === 'soldier' || unit._aiKind === 'barricade' || (unit.mesh && unit.mesh.userData && unit.mesh.userData._aiWpProp)));
    const wpBonus = facingTank ? -4.5 : (isArmed ? 2.2 : 0);
    const courage = Math.max(1, Math.min(10, baseC + famBonus + wpBonus));
    return { courage, cNorm: (courage - 1) / 9, famNearby, isArmed, facingTank };
  }

  function findDeadBuddyFor(unit, list, ux, uz, isPol) {
    const baseEmp = (unit.empathy === undefined) ? 1 : unit.empathy;
    if (baseEmp <= 0) return null; // 0 empathy: always ignores even family
    for (let i = 0; i < list.length; i++) {
      const o = list[i];
      if (!o || o === unit || !o.dead) continue;
      if (isPol && !o.dismounted) continue;
      initAiTraits(o, isPol ? 'police' : (o._aiKind || 'soldier'));
      const effEmp = getEffectiveEmpathy(unit, o);
      if (effEmp <= 4) continue; // Fewer NPCs check on downed allies (unless family boosted empathy)
      if (unit._checkedIds && unit._checkedIds.has(o._uid)) continue;
      const ox = isPol ? o.ox : o.x, oz = isPol ? o.oz : o.z;
      const dd = Math.hypot(ox - ux, oz - uz);
      if (dd < 24) {
        const underFire = (unit._underFire || 0) > 0;
        const isFam = (unit.familyId != null && o.familyId === unit.familyId);
        // Only very high empathy (9+, or 8+ for family) runs under fire
        if (underFire && effEmp < (isFam ? 8 : 9)) continue;
        if (underFire && Math.random() > (effEmp / 14)) continue;
        return { ref: o, x: ox, z: oz };
      }
    }
    return null;
  }

