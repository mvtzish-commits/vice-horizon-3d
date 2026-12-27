// VICE HORIZON 3D — Consolidated Audio, PBR & Vehicle FX ES Module
// Contains: AudioSys, WheelSuspension, VH_PBR, VehicleDamageFX, ParticleDebrisSystem, DecalSystem

// --- AudioSys ---
export const { AudioSys, bindAudioDeps } = (() => {
// VICE HORIZON 3D — AudioSys ES Module
// 3D Spatial Audio (HRTF PannerNode + Doppler + Interior Acoustics)
const THREE = globalThis.THREE;

let state = null;
function bindAudioDeps(deps = {}) {
  if (deps.state !== undefined) state = deps.state;
}
const AudioSys = {
  ctx:null, muted:false,
  engOsc:null, engSub:null, engGain:null, screechGain:null,
  sirenOsc:null, sirenLfo:null, sirenLfoGain:null, sirenFilter:null, sirenGain:null, sirenPanner:null,
  trafficOsc:null, trafficSub:null, trafficFilter:null, trafficGain:null, trafficPanner:null,
  chopperOsc:null, chopperLfo:null, chopperLfoGain:null, chopperFilter:null, chopperGain:null, chopperPanner:null,
  rocketOsc:null, rocketFilter:null, rocketGain:null, rocketPanner:null,
  // Dynamic Interior Acoustics (Low-Pass Muffling + Procedural Convolution Reverb)
  outdoorFilter:null, outdoorGain:null,
  reverbConvolver:null, reverbSend:null, reverbWetGain:null,
  sfxReverbSend:null,
  _reverbIRCache: {},
  _activeAcousticId: 'exterior',
  _acousticBlend: 0,
  SPEED_OF_SOUND: 165,
  SIREN_MAX_DIST: 95,
  _listenerPos: { x:0, y:2, z:0 },
  _listenerVel: { x:0, y:0, z:0 },
  _listenerInit: false,
  _fwdVec: null,
  _upVec: null,
  _noiseBuf: null,
  ACOUSTIC_PROFILES: {
    exterior: { id:'exterior', label:'Exterior', lpfFreq:18500, lpfQ:0.65, extGain:1.0,  reverbWet:0.0,  sfxWet:0.0,  irDecay:0.45, irDamp:0.65, irPreDelay:0.004, irMetallic:0.0  },
    cafe:     { id:'cafe',     label:'Cafe',     lpfFreq:780,   lpfQ:1.05, extGain:0.28, reverbWet:0.25, sfxWet:0.18, irDecay:0.72, irDamp:0.58, irPreDelay:0.012, irMetallic:0.08 },
    garage:   { id:'garage',   label:'Garage',   lpfFreq:520,   lpfQ:1.35, extGain:0.24, reverbWet:0.42, sfxWet:0.32, irDecay:1.55, irDamp:0.34, irPreDelay:0.022, irMetallic:0.32 },
    gunshop:  { id:'gunshop',  label:'Gun Shop', lpfFreq:410,   lpfQ:1.25, extGain:0.20, reverbWet:0.32, sfxWet:0.28, irDecay:0.92, irDamp:0.42, irPreDelay:0.008, irMetallic:0.22 },
    interior: { id:'interior', label:'Interior', lpfFreq:680,   lpfQ:1.00, extGain:0.26, reverbWet:0.26, sfxWet:0.20, irDecay:0.85, irDamp:0.50, irPreDelay:0.014, irMetallic:0.10 }
  },
  _isPointInRect(px, pz, cx, cz, hw, hd) {
    return px >= cx - hw && px <= cx + hw && pz >= cz - hd && pz <= cz + hd;
  },
  getInteriorAcousticProfile() {
    const px = (typeof state !== 'undefined' && typeof state.x === 'number') ? state.x : this._listenerPos.x;
    const pz = (typeof state !== 'undefined' && typeof state.z === 'number') ? state.z : this._listenerPos.z;
    const st = (typeof state !== 'undefined') ? state : null;

    // 1) Café (interactive UI flags or walking inside café bounds)
    const inCafe = !!(
      (st && (st.inEspressoShop || st.inCashRegister)) ||
      (typeof isPlayerInsideCafe === 'function' && isPlayerInsideCafe())
    );
    if (inCafe) {
      const base = this.ACOUSTIC_PROFILES.cafe;
      let doorOpen = 0;
      if (typeof cafeFrontDoorRef !== 'undefined' && cafeFrontDoorRef && cafeFrontDoorRef.state) {
        const p = (typeof cafeFrontDoorRef.state.progress === 'number') ? cafeFrontDoorRef.state.progress : (cafeFrontDoorRef.state.open ? 1 : 0);
        doorOpen = Math.max(doorOpen, p);
      }
      if (typeof cafeBackDoorRef !== 'undefined' && cafeBackDoorRef && cafeBackDoorRef.state) {
        const p = (typeof cafeBackDoorRef.state.progress === 'number') ? cafeBackDoorRef.state.progress : (cafeBackDoorRef.state.open ? 1 : 0);
        doorOpen = Math.max(doorOpen, p);
      }
      if (doorOpen > 0.05) {
        return {
          id: base.id,
          label: base.label,
          lpfFreq: base.lpfFreq + (1650 - base.lpfFreq) * doorOpen * 0.72,
          lpfQ: base.lpfQ - 0.22 * doorOpen,
          extGain: base.extGain + (0.48 - base.extGain) * doorOpen * 0.75,
          reverbWet: base.reverbWet * (1 - 0.28 * doorOpen),
          sfxWet: base.sfxWet * (1 - 0.20 * doorOpen),
          irDecay: base.irDecay, irDamp: base.irDamp, irPreDelay: base.irPreDelay, irMetallic: base.irMetallic
        };
      }
      return base;
    }

    // 2) Garage (mod menu open or inside Garage footprint W=14, D=12 at MOD_POS)
    const inGarage = !!(
      (st && st.activeModal === 'mod') ||
      (typeof MOD_POS !== 'undefined' && this._isPointInRect(px, pz, MOD_POS.x, MOD_POS.z, 6.7, 5.7))
    );
    if (inGarage) return this.ACOUSTIC_PROFILES.garage;

    // 3) Gun Shop (shop UI flags or inside Gun Shop footprint w=15, d=12 at SHOP_POS)
    const inGunShop = !!(
      (st && (st.inWallShop || st.inShop)) ||
      (typeof SHOP_POS !== 'undefined' && this._isPointInRect(px, pz, SHOP_POS.x, SHOP_POS.z, 7.2, 5.7))
    );
    if (inGunShop) return this.ACOUSTIC_PROFILES.gunshop;

    // 4) Other enclosed interior zones (excluding open-air Military Base)
    if (typeof interiorZones !== 'undefined' && Array.isArray(interiorZones)) {
      for (let i = 0; i < interiorZones.length; i++) {
        const z = interiorZones[i];
        if (!z || z.label === 'Military Base') continue;
        if (px >= z.minX && px <= z.maxX && pz >= z.minZ && pz <= z.maxZ) {
          if (z.label === 'Gun Shop') return this.ACOUSTIC_PROFILES.gunshop;
          if (z.label === 'Garage') return this.ACOUSTIC_PROFILES.garage;
          return this.ACOUSTIC_PROFILES.interior;
        }
      }
    }

    return this.ACOUSTIC_PROFILES.exterior;
  },
  _isInterior() {
    return this.getInteriorAcousticProfile().id !== 'exterior';
  },
  _buildReverbIR(profile) {
    if (!this.ctx) return null;
    const key = profile.id || 'interior';
    const sr = this.ctx.sampleRate;
    const cached = this._reverbIRCache[key];
    if (cached && cached.sampleRate === sr) return cached;

    const decay = Math.max(0.25, profile.irDecay || 0.85);
    const damp = Math.max(0.1, Math.min(0.95, profile.irDamp || 0.5));
    const preDelaySamples = Math.floor((profile.irPreDelay || 0.01) * sr);
    const metallic = Math.max(0, Math.min(0.6, profile.irMetallic || 0.1));
    const totalLen = Math.max(preDelaySamples + 256, Math.floor((decay + (profile.irPreDelay || 0.01)) * sr));
    const buf = this.ctx.createBuffer(2, totalLen, sr);

    for (let ch = 0; ch < 2; ch++) {
      const out = buf.getChannelData(ch);
      let lp = 0;
      // Distinct early reflections for realistic room size cue
      const reflMs = key === 'garage'
        ? [18, 37, 63, 96, 134]
        : (key === 'gunshop' ? [11, 23, 39, 58] : [13, 27, 45]);
      for (let r = 0; r < reflMs.length; r++) {
        const idx = preDelaySamples + Math.floor((reflMs[r] + (ch ? 3.5 : 0)) * 0.001 * sr);
        if (idx < totalLen) {
          out[idx] += (0.42 / (1 + r * 0.55)) * (r % 2 === 0 ? 1 : -0.82);
        }
      }
      // Exponentially decaying stereo noise tail with progressive high-frequency damping
      const nLen = totalLen - preDelaySamples;
      for (let i = 0; i < nLen; i++) {
        const tNorm = i / nLen;
        const env = Math.pow(1 - tNorm, 2.25) * Math.exp(-3.4 * tNorm);
        const white = Math.random() * 2 - 1;
        const coeff = Math.max(0.08, Math.min(0.92, damp * (0.45 + 0.55 * tNorm)));
        lp = lp + (1 - coeff) * (white - lp);
        let sample = lp;
        if (metallic > 0.01) {
          const combFreq = (ch === 0 ? 131 : 173);
          sample = sample * (1 - metallic * 0.4) + Math.sin(i * 2 * Math.PI * combFreq / sr) * white * metallic * 0.35;
        }
        out[preDelaySamples + i] += sample * env * 0.55;
      }
      // Peak-normalize lightly to avoid clipping on ConvolverNode sum
      let peak = 0;
      for (let i = 0; i < totalLen; i++) {
        const a = Math.abs(out[i]);
        if (a > peak) peak = a;
      }
      if (peak > 0.01) {
        const scale = 0.68 / peak;
        for (let i = 0; i < totalLen; i++) out[i] *= scale;
      }
    }
    this._reverbIRCache[key] = buf;
    return buf;
  },
  _updateInteriorAcoustics(instant=false) {
    if (!this.ctx || !this.outdoorFilter || !this.outdoorGain) return;
    const prof = this.getInteriorAcousticProfile();
    const n = this.ctx.currentTime;
    const entering = prof.id !== 'exterior';
    const tau = instant ? 0.015 : (entering ? 0.18 : 0.24);

    if (prof.id !== this._activeAcousticId) {
      this._activeAcousticId = prof.id;
      if (this.reverbConvolver && prof.id !== 'exterior') {
        const ir = this._buildReverbIR(prof);
        if (ir) {
          if (this.reverbWetGain) {
            this.reverbWetGain.gain.setTargetAtTime(0.0, n, 0.03);
          }
          try { this.reverbConvolver.buffer = ir; } catch (_) {}
        }
      }
    }

    this.outdoorFilter.frequency.setTargetAtTime(prof.lpfFreq, n, tau);
    this.outdoorFilter.Q.setTargetAtTime(prof.lpfQ, n, tau);
    this.outdoorGain.gain.setTargetAtTime(prof.extGain, n, tau);

    if (this.reverbSend) {
      this.reverbSend.gain.setTargetAtTime(entering ? 0.52 : 0.0, n, tau);
    }
    if (this.reverbWetGain) {
      this.reverbWetGain.gain.setTargetAtTime(prof.reverbWet, n, tau);
    }
    if (this.sfxReverbSend) {
      this.sfxReverbSend.gain.setTargetAtTime(prof.sfxWet, n, tau);
    }
    this._acousticBlend = entering ? 1 : 0;
  },
  _connectOutdoor(node) {
    if (!node || !this.ctx) return;
    if (this.outdoorFilter) node.connect(this.outdoorFilter);
    else node.connect(this.ctx.destination);
  },
  _connectIndoorFx(node) {
    if (!node || !this.ctx) return;
    node.connect(this.ctx.destination);
    if (this.sfxReverbSend && this._activeAcousticId !== 'exterior') {
      node.connect(this.sfxReverbSend);
    }
  },
  _ensureNoiseBuf() {
    if (!this.ctx) return null;
    const sr = this.ctx.sampleRate;
    if (!this._noiseBuf || this._noiseBuf.sampleRate !== sr) {
      const bufLen = Math.max(1, Math.floor(sr * 1.0));
      const b = this.ctx.createBuffer(1, bufLen, sr), d = b.getChannelData(0);
      for (let i = 0; i < bufLen; i++) d[i] = (Math.random() * 2 - 1);
      this._noiseBuf = b;
    }
    return this._noiseBuf;
  },
  createPanner(x=0, y=0, z=0, opts={}) {
    if (!this.ctx || typeof this.ctx.createPanner !== 'function') return null;
    const p = this.ctx.createPanner();
    try { p.panningModel = opts.panningModel || 'equalpower'; } catch (_) { p.panningModel = 'equalpower'; }
    p.distanceModel = opts.distanceModel || 'inverse';
    p.refDistance = (opts.refDistance !== undefined) ? opts.refDistance : 8;
    p.maxDistance = (opts.maxDistance !== undefined) ? opts.maxDistance : 260;
    p.rolloffFactor = (opts.rolloffFactor !== undefined) ? opts.rolloffFactor : 1.05;
    p.coneInnerAngle = 360;
    p.coneOuterAngle = 360;
    p.coneOuterGain = 1;
    this._setPannerPos(p, x, y, z, true);
    return p;
  },
  _setPannerPos(p, x, y, z, instant=false) {
    if (!p || !this.ctx) return;
    const px = Number.isFinite(x) ? x : 0;
    const py = Number.isFinite(y) ? y : 0;
    const pz = Number.isFinite(z) ? z : 0;
    if (p.positionX) {
      const n = this.ctx.currentTime;
      if (instant) {
        p.positionX.setValueAtTime(px, n);
        p.positionY.setValueAtTime(py, n);
        p.positionZ.setValueAtTime(pz, n);
      } else {
        p.positionX.setTargetAtTime(px, n, 0.025);
        p.positionY.setTargetAtTime(py, n, 0.025);
        p.positionZ.setTargetAtTime(pz, n, 0.025);
      }
    } else if (typeof p.setPosition === 'function') {
      p.setPosition(px, py, pz);
    }
  },
  _normalizePos(pos) {
    if (!pos) return null;
    const x = (typeof pos.x === 'number' && Number.isFinite(pos.x)) ? pos.x : null;
    const y = (typeof pos.y === 'number' && Number.isFinite(pos.y)) ? pos.y : 1.2;
    const z = (typeof pos.z === 'number' && Number.isFinite(pos.z)) ? pos.z : null;
    if (x === null || z === null) return null;
    return { x, y, z };
  },
  _distToListener(pos) {
    if (!pos) return 0;
    return Math.hypot(pos.x - this._listenerPos.x, pos.y - this._listenerPos.y, pos.z - this._listenerPos.z);
  },
  computeDoppler(sx, sy, sz, svx=0, svy=0, svz=0) {
    const dx = sx - this._listenerPos.x;
    const dy = sy - this._listenerPos.y;
    const dz = sz - this._listenerPos.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.05) return 1.0;
    const ux = dx / dist, uy = dy / dist, uz = dz / dist;
    const rvx = (Number.isFinite(svx) ? svx : 0) - this._listenerVel.x;
    const rvy = (Number.isFinite(svy) ? svy : 0) - this._listenerVel.y;
    const rvz = (Number.isFinite(svz) ? svz : 0) - this._listenerVel.z;
    const vAway = rvx * ux + rvy * uy + rvz * uz;
    const c = this.SPEED_OF_SOUND;
    const denom = Math.max(c * 0.45, c + vAway);
    return Math.max(0.62, Math.min(1.55, c / denom));
  },
  _airCutoff(dist, baseFreq=14000) {
    const att = Math.exp(-Math.max(0, dist - 8) * 0.0115);
    return Math.max(380, Math.min(baseFreq, baseFreq * att));
  },
  updateListener(cam, dt) {
    if (!this.ctx || !cam) return;
    const cx = cam.position.x, cy = cam.position.y, cz = cam.position.z;
    if (!Number.isFinite(cx) || !Number.isFinite(cy) || !Number.isFinite(cz)) return;
    if (this._listenerInit && dt > 0.001) {
      const vx = (cx - this._listenerPos.x) / dt;
      const vy = (cy - this._listenerPos.y) / dt;
      const vz = (cz - this._listenerPos.z) / dt;
      const spd = Math.hypot(vx, vy, vz);
      if (spd < 110) {
        const k = Math.min(1, dt * 10);
        this._listenerVel.x += (vx - this._listenerVel.x) * k;
        this._listenerVel.y += (vy - this._listenerVel.y) * k;
        this._listenerVel.z += (vz - this._listenerVel.z) * k;
      } else {
        this._listenerVel.x = this._listenerVel.y = this._listenerVel.z = 0;
      }
    } else {
      this._listenerVel.x = this._listenerVel.y = this._listenerVel.z = 0;
      this._listenerInit = true;
    }
    this._listenerPos.x = cx; this._listenerPos.y = cy; this._listenerPos.z = cz;
    this._updateInteriorAcoustics(false);
    const L = this.ctx.listener; if (!L) return;
    if (!this._fwdVec && typeof THREE !== 'undefined') {
      this._fwdVec = new THREE.Vector3();
      this._upVec = new THREE.Vector3();
    }
    if (!this._fwdVec) return;
    this._fwdVec.set(0, 0, -1).applyQuaternion(cam.quaternion).normalize();
    this._upVec.set(0, 1, 0).applyQuaternion(cam.quaternion).normalize();
    const n = this.ctx.currentTime;
    if (L.positionX) {
      L.positionX.setTargetAtTime(cx, n, 0.015);
      L.positionY.setTargetAtTime(cy, n, 0.015);
      L.positionZ.setTargetAtTime(cz, n, 0.015);
      L.forwardX.setTargetAtTime(this._fwdVec.x, n, 0.015);
      L.forwardY.setTargetAtTime(this._fwdVec.y, n, 0.015);
      L.forwardZ.setTargetAtTime(this._fwdVec.z, n, 0.015);
      L.upX.setTargetAtTime(this._upVec.x, n, 0.015);
      L.upY.setTargetAtTime(this._upVec.y, n, 0.015);
      L.upZ.setTargetAtTime(this._upVec.z, n, 0.015);
    } else if (typeof L.setPosition === 'function') {
      L.setPosition(cx, cy, cz);
      if (typeof L.setOrientation === 'function') {
        L.setOrientation(this._fwdVec.x, this._fwdVec.y, this._fwdVec.z, this._upVec.x, this._upVec.y, this._upVec.z);
      }
    }
  },
  _silenceContinuous() {
    if (!this.ctx) return;
    if (this.engGain) this.engGain.gain.value = 0;
    if (this.engGrowlGain) this.engGrowlGain.gain.value = 0;
    if (this.turboGain) this.turboGain.gain.value = 0;
    if (this.screechGain) this.screechGain.gain.value = 0;
    if (this.sirenGain) this.sirenGain.gain.value = 0;
    if (this.trafficGain) this.trafficGain.gain.value = 0;
    if (this.chopperGain) this.chopperGain.gain.value = 0;
    if (this.rocketGain) this.rocketGain.gain.value = 0;
  },
  init() {
    if (this.ctx) { if (this.ctx.state==='suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.ctx = new AC();

    // Master dynamic outdoor bus (low-pass muffle + attenuation when indoors)
    this.outdoorFilter = this.ctx.createBiquadFilter();
    this.outdoorFilter.type = 'lowpass';
    this.outdoorFilter.frequency.value = 18500;
    this.outdoorFilter.Q.value = 0.65;
    this.outdoorGain = this.ctx.createGain();
    this.outdoorGain.gain.value = 1.0;
    this.outdoorFilter.connect(this.outdoorGain);
    this.outdoorGain.connect(this.ctx.destination);

    // Parallel procedural convolution reverb bus for Café / Garage / Gun Shop
    if (typeof this.ctx.createConvolver === 'function') {
      this.reverbConvolver = this.ctx.createConvolver();
      this.reverbConvolver.normalize = true;
      this.reverbSend = this.ctx.createGain();
      this.reverbSend.gain.value = 0.0;
      this.reverbWetGain = this.ctx.createGain();
      this.reverbWetGain.gain.value = 0.0;
      this.sfxReverbSend = this.ctx.createGain();
      this.sfxReverbSend.gain.value = 0.0;
      const defaultIR = this._buildReverbIR(this.ACOUSTIC_PROFILES.cafe);
      if (defaultIR) this.reverbConvolver.buffer = defaultIR;
      this.outdoorGain.connect(this.reverbSend);
      this.reverbSend.connect(this.reverbConvolver);
      this.sfxReverbSend.connect(this.reverbConvolver);
      this.reverbConvolver.connect(this.reverbWetGain);
      this.reverbWetGain.connect(this.ctx.destination);
    }

    this.engOsc=this.ctx.createOscillator(); this.engOsc.type='sawtooth';
    this.engSub=this.ctx.createOscillator(); this.engSub.type='triangle';
    this.engGain=this.ctx.createGain(); this.engGain.gain.value=0;
    this.engFilter=this.ctx.createBiquadFilter(); this.engFilter.type='lowpass'; this.engFilter.frequency.value=320; this.engFilter.Q.value=1.2;
    this.engOsc.connect(this.engFilter); this.engSub.connect(this.engFilter); this.engFilter.connect(this.engGain); this._connectOutdoor(this.engGain);
    this.engOsc.start(); this.engSub.start();

    // Exhaust mid-growl harmonic layer (responds to RPM + throttle load)
    this.engGrowlOsc=this.ctx.createOscillator(); this.engGrowlOsc.type='sawtooth';
    this.engGrowlFilter=this.ctx.createBiquadFilter(); this.engGrowlFilter.type='bandpass'; this.engGrowlFilter.frequency.value=360; this.engGrowlFilter.Q.value=1.8;
    this.engGrowlGain=this.ctx.createGain(); this.engGrowlGain.gain.value=0;
    this.engGrowlOsc.connect(this.engGrowlFilter); this.engGrowlFilter.connect(this.engGrowlGain); this._connectOutdoor(this.engGrowlGain);
    this.engGrowlOsc.start();

    // Turbo spool whistle layer
    this.turboOsc=this.ctx.createOscillator(); this.turboOsc.type='sine'; this.turboOsc.frequency.value=1400;
    this.turboGain=this.ctx.createGain(); this.turboGain.gain.value=0;
    this.turboOsc.connect(this.turboGain); this._connectOutdoor(this.turboGain);
    this.turboOsc.start();

    const buf=this._ensureNoiseBuf();
    const ns=this.ctx.createBufferSource(); ns.buffer=buf; ns.loop=true;
    const bf=this.ctx.createBiquadFilter(); bf.type='bandpass'; bf.frequency.value=1480; bf.Q.value=8;
    this.screechGain=this.ctx.createGain(); this.screechGain.gain.value=0;
    ns.connect(bf); bf.connect(this.screechGain); this._connectOutdoor(this.screechGain); ns.start();

    // 3D Spatial Police Siren (with Doppler + air absorption + interior muffling)
    this.sirenOsc=this.ctx.createOscillator(); this.sirenOsc.type='triangle';
    this.sirenOsc.frequency.value=760;
    this.sirenLfo=this.ctx.createOscillator(); this.sirenLfo.type='sine';
    this.sirenLfo.frequency.value=1.85;
    this.sirenLfoGain=this.ctx.createGain(); this.sirenLfoGain.gain.value=260;
    this.sirenLfo.connect(this.sirenLfoGain); this.sirenLfoGain.connect(this.sirenOsc.frequency);
    this.sirenFilter=this.ctx.createBiquadFilter(); this.sirenFilter.type='lowpass'; this.sirenFilter.frequency.value=3600;
    this.sirenGain=this.ctx.createGain(); this.sirenGain.gain.value=0;
    this.sirenPanner=this.createPanner(0,1.5,0,{refDistance:12,maxDistance:160,rolloffFactor:1.15});
    this.sirenOsc.connect(this.sirenFilter); this.sirenFilter.connect(this.sirenGain);
    if (this.sirenPanner) { this.sirenGain.connect(this.sirenPanner); this._connectOutdoor(this.sirenPanner); }
    else this._connectOutdoor(this.sirenGain);
    this.sirenOsc.start(); this.sirenLfo.start();

    // 3D Spatial Passing Traffic Engine (drive-by Doppler + interior muffling)
    this.trafficOsc=this.ctx.createOscillator(); this.trafficOsc.type='sawtooth'; this.trafficOsc.frequency.value=72;
    this.trafficSub=this.ctx.createOscillator(); this.trafficSub.type='triangle'; this.trafficSub.frequency.value=36;
    this.trafficFilter=this.ctx.createBiquadFilter(); this.trafficFilter.type='lowpass'; this.trafficFilter.frequency.value=320;
    this.trafficGain=this.ctx.createGain(); this.trafficGain.gain.value=0;
    this.trafficPanner=this.createPanner(0,1.0,0,{refDistance:7,maxDistance:85,rolloffFactor:1.35});
    this.trafficOsc.connect(this.trafficFilter); this.trafficSub.connect(this.trafficFilter);
    this.trafficFilter.connect(this.trafficGain);
    if (this.trafficPanner) { this.trafficGain.connect(this.trafficPanner); this._connectOutdoor(this.trafficPanner); }
    else this._connectOutdoor(this.trafficGain);
    this.trafficOsc.start(); this.trafficSub.start();

    // 3D Spatial Police Chopper Rotor (pulsing low thump + Doppler + interior muffling)
    this.chopperOsc=this.ctx.createOscillator(); this.chopperOsc.type='sawtooth'; this.chopperOsc.frequency.value=48;
    this.chopperLfo=this.ctx.createOscillator(); this.chopperLfo.type='sine'; this.chopperLfo.frequency.value=10.5;
    this.chopperLfoGain=this.ctx.createGain(); this.chopperLfoGain.gain.value=0.055;
    this.chopperFilter=this.ctx.createBiquadFilter(); this.chopperFilter.type='lowpass'; this.chopperFilter.frequency.value=180;
    this.chopperGain=this.ctx.createGain(); this.chopperGain.gain.value=0;
    this.chopperMod=this.ctx.createGain(); this.chopperMod.gain.value=0.06;
    this.chopperLfo.connect(this.chopperLfoGain); this.chopperLfoGain.connect(this.chopperMod.gain);
    this.chopperPanner=this.createPanner(0,22,0,{refDistance:22,maxDistance:220,rolloffFactor:0.95});
    this.chopperOsc.connect(this.chopperFilter); this.chopperFilter.connect(this.chopperMod); this.chopperMod.connect(this.chopperGain);
    if (this.chopperPanner) { this.chopperGain.connect(this.chopperPanner); this._connectOutdoor(this.chopperPanner); }
    else this._connectOutdoor(this.chopperGain);
    this.chopperOsc.start(); this.chopperLfo.start();

    // 3D Spatial Rocket Whoosh (high-speed Doppler + interior muffling)
    const rn=this.ctx.createBufferSource(); rn.buffer=buf; rn.loop=true;
    this.rocketFilter=this.ctx.createBiquadFilter(); this.rocketFilter.type='bandpass'; this.rocketFilter.frequency.value=520; this.rocketFilter.Q.value=1.2;
    this.rocketGain=this.ctx.createGain(); this.rocketGain.gain.value=0;
    this.rocketPanner=this.createPanner(0,2,0,{refDistance:10,maxDistance:160,rolloffFactor:1.1});
    rn.connect(this.rocketFilter); this.rocketFilter.connect(this.rocketGain);
    if (this.rocketPanner) { this.rocketGain.connect(this.rocketPanner); this._connectOutdoor(this.rocketPanner); }
    else this._connectOutdoor(this.rocketGain);
    rn.start();

    this._updateInteriorAcoustics(true);
  },
  setMuted(m) { this.muted=m; if(m) this._silenceContinuous(); },
  _noise(dur, freq, q, vol, pos=null, vel=null, opts=null) {
    if(this.muted||!this.ctx)return;
    const p3 = this._normalizePos(pos);
    const dist = p3 ? this._distToListener(p3) : 0;
    if (p3 && dist > ((opts && opts.maxDistance) || 220)) return;
    const delay = p3 ? Math.min((opts && opts.maxDelay !== undefined) ? opts.maxDelay : 0.14, dist / this.SPEED_OF_SOUND) : 0;
    const dop = (p3 && vel) ? this.computeDoppler(p3.x, p3.y, p3.z, vel.x||0, vel.y||0, vel.z||0) : 1.0;
    const isIndoor = this._isInterior();
    const routeOutdoor = !!(p3 && isIndoor && dist > 6);
    const n=this.ctx.currentTime + delay;
    const buf = this._ensureNoiseBuf(); if (!buf) return;
    const src=this.ctx.createBufferSource(); src.buffer=buf;
    const flt=this.ctx.createBiquadFilter(); flt.type='bandpass';
    const cut = p3 ? this._airCutoff(dist, freq * dop) : freq;
    flt.frequency.setValueAtTime(Math.max(120, cut), n);
    flt.Q.value=q;
    const g=this.ctx.createGain();
    g.gain.setValueAtTime(Math.max(0.001, vol), n);
    g.gain.exponentialRampToValueAtTime(0.001, n+dur);
    src.connect(flt); flt.connect(g);
    if (p3) {
      const panner = this.createPanner(p3.x, p3.y, p3.z, opts || { refDistance: 10, maxDistance: 220, rolloffFactor: 1.05 });
      if (panner) {
        g.connect(panner);
        if (routeOutdoor) this._connectOutdoor(panner);
        else this._connectIndoorFx(panner);
      } else {
        if (routeOutdoor) this._connectOutdoor(g);
        else this._connectIndoorFx(g);
      }
    } else {
      this._connectIndoorFx(g);
    }
    src.start(n, 0, Math.min(dur, buf.duration));
    src.stop(n + dur + 0.03);
  },
  shot(id, vol=0.22, pos=null, vel=null) {
    if(this.muted||!this.ctx)return;
    const p3 = this._normalizePos(pos);
    const dist = p3 ? this._distToListener(p3) : 0;
    if (p3 && dist > 230) return;
    const delay = p3 ? Math.min(0.16, dist / this.SPEED_OF_SOUND) : 0;
    const dop = (p3 && vel) ? this.computeDoppler(p3.x, p3.y, p3.z, vel.x||0, vel.y||0, vel.z||0) : 1.0;
    const isIndoor = this._isInterior();
    const routeOutdoor = !!(p3 && isIndoor && dist > 5);
    const now=this.ctx.currentTime + delay;
    const o=this.ctx.createOscillator(), g=this.ctx.createGain();
    o.type=id==='shotgun'||id==='rifle'||id==='rpg'?'sawtooth':id==='smg'?'square':'triangle';
    const sf=(id==='sniper'?180:id==='rpg'?125:id==='shotgun'?135:id==='smg'?275:id==='rifle'?215:id==='fists'?110:310) * dop;
    const dur=id==='sniper'?0.34:id==='rpg'?0.38:id==='shotgun'?0.24:id==='smg'?0.068:id==='rifle'?0.115:0.095;
    o.frequency.setValueAtTime(sf,now);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, (id==='rpg'?52:30)*dop), now+dur);
    g.gain.setValueAtTime(Math.max(0.001, vol), now);
    g.gain.exponentialRampToValueAtTime(0.001, now+dur+0.02);
    if (p3) {
      const lpf = this.ctx.createBiquadFilter(); lpf.type = 'lowpass';
      lpf.frequency.setValueAtTime(this._airCutoff(dist, 9500), now);
      const panner = this.createPanner(p3.x, p3.y, p3.z, { refDistance: id==='sniper'||id==='rpg'?18:11, maxDistance: 240, rolloffFactor: 1.05 });
      o.connect(lpf); lpf.connect(g);
      if (panner) {
        g.connect(panner);
        if (routeOutdoor) this._connectOutdoor(panner);
        else this._connectIndoorFx(panner);
      } else {
        if (routeOutdoor) this._connectOutdoor(g);
        else this._connectIndoorFx(g);
      }
    } else {
      o.connect(g); this._connectIndoorFx(g);
    }
    o.start(now); o.stop(now+dur+0.04);
    if(id!=='fists') this._noise(
      id==='sniper'?0.22:id==='shotgun'?0.19:id==='rpg'?0.28:0.09,
      id==='sniper'?1900:id==='shotgun'?900:id==='rpg'?480:1600,
      id==='rpg'?0.9:1.4,
      vol*(id==='sniper'?1.05:0.75),
      p3, vel,
      { refDistance: id==='sniper'||id==='rpg'?18:11, maxDistance: 240, rolloffFactor: 1.05, maxDelay: 0.16 }
    );
  },
  horn(pos=null, vel=null) {
    if(this.muted||!this.ctx)return;
    const p3 = this._normalizePos(pos);
    const dop = (p3 && vel) ? this.computeDoppler(p3.x, p3.y, p3.z, vel.x||0, vel.y||0, vel.z||0) : 1.0;
    const dist = p3 ? this._distToListener(p3) : 0;
    const n=this.ctx.currentTime;
    const panner = p3 ? this.createPanner(p3.x, p3.y, p3.z, { refDistance: 10, maxDistance: 110, rolloffFactor: 1.15 }) : null;
    if (panner) this._connectOutdoor(panner);
    [392, 493.88].forEach(fr=>{
      const o=this.ctx.createOscillator(), g=this.ctx.createGain();
      o.type='sawtooth'; o.frequency.setValueAtTime(fr * dop, n);
      const f=this.ctx.createBiquadFilter(); f.type='lowpass';
      f.frequency.value = p3 ? this._airCutoff(dist, 1600) : 1200;
      g.gain.setValueAtTime(0.065,n); g.gain.setValueAtTime(0.065,n+0.22); g.gain.exponentialRampToValueAtTime(0.001,n+0.34);
      o.connect(f); f.connect(g);
      if (panner) g.connect(panner); else this._connectOutdoor(g);
      o.start(n); o.stop(n+0.36);
    });
  },
  nitro() { this._noise(0.18, 650, 0.8, 0.09); },
  impact(vol=0.22, pos=null, vel=null) {
    this._noise(0.16, 220, 0.9, vol, pos, vel, { refDistance: 9, maxDistance: 120, rolloffFactor: 1.15, maxDelay: 0.08 });
  },
  hit() { if(this.muted||!this.ctx)return; const n=this.ctx.currentTime,o=this.ctx.createOscillator(),g=this.ctx.createGain(); o.type='sine'; o.frequency.setValueAtTime(980,n); o.frequency.exponentialRampToValueAtTime(520,n+0.05); g.gain.setValueAtTime(0.14,n); g.gain.exponentialRampToValueAtTime(0.001,n+0.06); o.connect(g); g.connect(this.ctx.destination); o.start(n); o.stop(n+0.07); },
  boom(pos=null, vel=null, scale=1.0) {
    if(this.muted||!this.ctx)return;
    const p3 = this._normalizePos(pos);
    const dist = p3 ? this._distToListener(p3) : 0;
    if (p3 && dist > 360) return;
    const delay = p3 ? Math.min(0.24, dist / this.SPEED_OF_SOUND) : 0;
    const isIndoor = this._isInterior();
    const routeOutdoor = !!(p3 && isIndoor && dist > 8);
    const n=this.ctx.currentTime + delay;
    const o=this.ctx.createOscillator(), g=this.ctx.createGain();
    o.type='sawtooth';
    o.frequency.setValueAtTime(92,n);
    o.frequency.exponentialRampToValueAtTime(16,n+0.7);
    g.gain.setValueAtTime(Math.max(0.001, 0.48 * Math.min(1.25, scale)), n);
    g.gain.exponentialRampToValueAtTime(0.001, n+0.72);
    if (p3) {
      const lpf = this.ctx.createBiquadFilter(); lpf.type = 'lowpass';
      lpf.frequency.setValueAtTime(this._airCutoff(dist, 2800), n);
      const panner = this.createPanner(p3.x, p3.y, p3.z, { refDistance: 24, maxDistance: 360, rolloffFactor: 0.9 });
      o.connect(lpf); lpf.connect(g);
      if (panner) {
        g.connect(panner);
        if (routeOutdoor) this._connectOutdoor(panner);
        else this._connectIndoorFx(panner);
      } else {
        if (routeOutdoor) this._connectOutdoor(g);
        else this._connectIndoorFx(g);
      }
    } else {
      o.connect(g); this._connectIndoorFx(g);
    }
    o.start(n); o.stop(n+0.76);
    this._noise(0.65, 360, 0.6, 0.45 * Math.min(1.25, scale), p3, vel, { refDistance: 24, maxDistance: 360, rolloffFactor: 0.9, maxDelay: 0.24 });
  },
  chime() { if(this.muted||!this.ctx)return; const n=this.ctx.currentTime,o=this.ctx.createOscillator(),g=this.ctx.createGain(); o.type='sine'; o.frequency.setValueAtTime(587,n); o.frequency.setValueAtTime(880,n+0.08); g.gain.setValueAtTime(0.14,n); g.gain.exponentialRampToValueAtTime(0.001,n+0.25); o.connect(g); g.connect(this.ctx.destination); o.start(n); o.stop(n+0.26); },
  _vehVel(v) {
    if (!v) return { x:0, y:0, z:0 };
    if (typeof v.vx === 'number' && typeof v.vz === 'number' && (Math.abs(v.vx) > 0.01 || Math.abs(v.vz) > 0.01)) {
      return { x: v.vx, y: v.vy || 0, z: v.vz };
    }
    const spd = v.speed || 0;
    const yaw = v.yaw || 0;
    return { x: -Math.sin(yaw) * spd, y: v.vy || 0, z: -Math.cos(yaw) * spd };
  },
  _findNearestPoliceSource() {
    let bestD = Infinity, bestPos = null, bestVel = null;
    if (typeof state !== 'undefined' && state.inVehicle && state.inVehicle.isPolice && state.wanted > 0) {
      const cv = state.inVehicle;
      return { d: 0, pos: { x: cv.x, y: (cv.y||0)+1.6, z: cv.z }, vel: this._vehVel(cv) };
    }
    if (typeof policeUnits !== 'undefined' && Array.isArray(policeUnits)) {
      for (let i = 0; i < policeUnits.length; i++) {
        const u = policeUnits[i];
        if (!u || u.dead) continue;
        if (u.carObj && !u.carObj.dead) {
          const c = u.carObj;
          const d = Math.hypot(c.x - this._listenerPos.x, c.z - this._listenerPos.z);
          if (d < bestD) { bestD = d; bestPos = { x: c.x, y: (c.y||0)+1.6, z: c.z }; bestVel = this._vehVel(c); }
        }
        if (u.dismounted && typeof u.ox === 'number' && typeof u.oz === 'number') {
          const dOff = Math.hypot(u.ox - this._listenerPos.x, u.oz - this._listenerPos.z);
          if (dOff < bestD) { bestD = dOff; bestPos = { x: u.ox, y: 1.5, z: u.oz }; bestVel = { x:0, y:0, z:0 }; }
        }
      }
    }
    return { d: bestD, pos: bestPos, vel: bestVel };
  },
  playBov(intensity = 0.7) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    try {
      const n = this.ctx.currentTime;
      const amt = Math.max(0.18, Math.min(1.0, intensity));
      const src = this.ctx.createBufferSource();
      src.buffer = this._ensureNoiseBuf();
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 4.2;
      bp.frequency.setValueAtTime(2900 + amt * 900, n);
      bp.frequency.exponentialRampToValueAtTime(880, n + 0.24 + amt * 0.14);
      const g = this.ctx.createGain();
      // Subtle compressor-surge flutter on lift-off
      g.gain.setValueAtTime(0.001, n);
      g.gain.linearRampToValueAtTime(0.075 * amt, n + 0.018);
      g.gain.exponentialRampToValueAtTime(0.018 * amt, n + 0.085);
      g.gain.linearRampToValueAtTime(0.048 * amt, n + 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, n + 0.29 + amt * 0.14);
      src.connect(bp); bp.connect(g); this._connectOutdoor(g);
      src.start(n); src.stop(n + 0.45);
    } catch (_) {}
  },
  playShiftPop(isUpshift = true) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    try {
      const n = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this._ensureNoiseBuf();
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(isUpshift ? 520 : 680, n);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, n);
      g.gain.linearRampToValueAtTime(isUpshift ? 0.065 : 0.045, n + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, n + (isUpshift ? 0.11 : 0.09));
      src.connect(lp); lp.connect(g); this._connectOutdoor(g);
      src.start(n); src.stop(n + 0.14);
    } catch (_) {}
  },
  drive(spd, drift, braking, sirenOn, t, sirenDist, opts) {
    if(this.muted||!this.ctx)return;
    const n=this.ctx.currentTime;
    const hasOpts = opts && typeof opts === 'object';
    const engineOn = hasOpts ? !!opts.engineOn : (spd > 0.25);
    if (engineOn) {
      const rpm = hasOpts ? Math.max(0.10, Math.min(1.0, opts.rpm || 0.12)) : Math.min(1, 0.18 + ((spd % 14) / 14) * 0.72);
      const thr = hasOpts ? Math.max(0, Math.min(1, opts.throttle || 0)) : (spd > 0.25 ? 0.55 : 0);
      const shifting = hasOpts && !!opts.shifting;
      const turbo = hasOpts ? Math.max(0, Math.min(1, opts.turboSpool || 0)) : 0;
      const rev = hasOpts && !!opts.reversing;
      const baseFreq = (rev ? 46 : 42) + rpm * 128 + (hasOpts && opts.gear > 0 ? Math.min(opts.gear, 6) * 4.5 : 0);
      const shiftCut = shifting ? 0.42 : 1.0;
      this.engOsc.frequency.setTargetAtTime(baseFreq, n, 0.038);
      this.engSub.frequency.setTargetAtTime(baseFreq * 0.5, n, 0.045);
      if (this.engFilter) {
        this.engFilter.frequency.setTargetAtTime((240 + rpm * 680 + thr * 420) * (shifting ? 0.65 : 1.0), n, 0.05);
      }
      const engTargetGain = (0.042 + rpm * 0.048 + thr * 0.032) * shiftCut;
      this.engGain.gain.setTargetAtTime(Math.min(0.125, engTargetGain), n, 0.045);
      if (this.engGrowlOsc && this.engGrowlFilter && this.engGrowlGain) {
        this.engGrowlOsc.frequency.setTargetAtTime(baseFreq * 1.505, n, 0.04);
        this.engGrowlFilter.frequency.setTargetAtTime(260 + rpm * 740, n, 0.05);
        this.engGrowlGain.gain.setTargetAtTime((0.012 + rpm * 0.032 + thr * 0.028) * shiftCut, n, 0.05);
      }
      if (this.turboOsc && this.turboGain) {
        this.turboOsc.frequency.setTargetAtTime(1250 + turbo * 2650, n, 0.06);
        this.turboGain.gain.setTargetAtTime(turbo > 0.08 ? Math.min(0.032, turbo * turbo * 0.034) : 0, n, 0.06);
      }
    } else {
      this.engGain.gain.setTargetAtTime(0, n, 0.08);
      if (this.engGrowlGain) this.engGrowlGain.gain.setTargetAtTime(0, n, 0.08);
      if (this.turboGain) this.turboGain.gain.setTargetAtTime(0, n, 0.07);
    }
    this.screechGain.gain.setTargetAtTime((drift||braking&&spd>7)?0.072:0,n,0.04);

    const maxSirenDist = this.SIREN_MAX_DIST;
    const src = this._findNearestPoliceSource();
    const distVal = src.pos ? src.d : ((typeof sirenDist === 'number' && Number.isFinite(sirenDist)) ? sirenDist : Infinity);
    if (sirenOn && distVal >= 0 && distVal < maxSirenDist) {
      let dop = 1.0;
      if (src.pos && this.sirenPanner) {
        this._setPannerPos(this.sirenPanner, src.pos.x, src.pos.y, src.pos.z);
        dop = this.computeDoppler(src.pos.x, src.pos.y, src.pos.z, src.vel.x, src.vel.y, src.vel.z);
      }
      this.sirenOsc.frequency.setTargetAtTime(760 * dop, n, 0.04);
      this.sirenLfoGain.gain.setTargetAtTime(260 * dop, n, 0.04);
      if (this.sirenFilter) this.sirenFilter.frequency.setTargetAtTime(this._airCutoff(distVal, 4200), n, 0.08);
      const falloff = 1 - distVal / maxSirenDist;
      const gainVal = (src.pos ? 0.095 : 0.048) * Math.max(0.12, falloff);
      this.sirenGain.gain.setTargetAtTime(gainVal, n, 0.08);
    } else {
      this.sirenGain.gain.setTargetAtTime(0, n, 0.12);
    }
  },
  updateWorldAudio() {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const n = this.ctx.currentTime;
    this._updateInteriorAcoustics(false);

    // 1) Nearest moving traffic vehicle (spatial pass-by + Doppler)
    if (this.trafficGain && this.trafficPanner && typeof vehicles !== 'undefined' && Array.isArray(vehicles)) {
      let bestCar = null, bestD = 75;
      const curVeh = (typeof state !== 'undefined') ? state.inVehicle : null;
      for (let i = 0; i < vehicles.length; i++) {
        const v = vehicles[i];
        if (!v || v.dead || v === curVeh || v.isPolice) continue;
        const vel = this._vehVel(v);
        const spd = Math.hypot(vel.x, vel.z);
        if (spd < 2.2) continue;
        const d = Math.hypot(v.x - this._listenerPos.x, v.z - this._listenerPos.z);
        if (d < bestD) { bestD = d; bestCar = { v, vel, spd }; }
      }
      if (bestCar) {
        const c = bestCar.v, vel = bestCar.vel, spd = bestCar.spd;
        this._setPannerPos(this.trafficPanner, c.x, (c.y||0) + 0.9, c.z);
        const dop = this.computeDoppler(c.x, (c.y||0)+0.9, c.z, vel.x, vel.y, vel.z);
        const baseFreq = (52 + Math.min(spd, 45) * 2.05) * dop;
        this.trafficOsc.frequency.setTargetAtTime(baseFreq, n, 0.04);
        this.trafficSub.frequency.setTargetAtTime(baseFreq * 0.5, n, 0.05);
        this.trafficFilter.frequency.setTargetAtTime(this._airCutoff(bestD, 620), n, 0.06);
        const gainVal = Math.min(0.11, 0.04 + spd * 0.0014);
        this.trafficGain.gain.setTargetAtTime(gainVal, n, 0.06);
      } else {
        this.trafficGain.gain.setTargetAtTime(0, n, 0.12);
      }
    }

    // 2) Police Chopper spatial rotor + Doppler
    if (this.chopperGain && this.chopperPanner && typeof chopper !== 'undefined' && chopper && chopper.active) {
      const d = Math.hypot(chopper.x - this._listenerPos.x, chopper.y - this._listenerPos.y, chopper.z - this._listenerPos.z);
      if (d < 220) {
        this._setPannerPos(this.chopperPanner, chopper.x, chopper.y, chopper.z);
        const cvx = (chopper._prevX !== undefined) ? (chopper.x - chopper._prevX) * 60 : 0;
        const cvz = (chopper._prevZ !== undefined) ? (chopper.z - chopper._prevZ) * 60 : 0;
        chopper._prevX = chopper.x; chopper._prevZ = chopper.z;
        const dop = this.computeDoppler(chopper.x, chopper.y, chopper.z, cvx, 0, cvz);
        this.chopperOsc.frequency.setTargetAtTime(48 * dop, n, 0.05);
        this.chopperLfo.frequency.setTargetAtTime(10.5 * dop, n, 0.05);
        this.chopperFilter.frequency.setTargetAtTime(this._airCutoff(d, 260), n, 0.08);
        this.chopperGain.gain.setTargetAtTime(0.95, n, 0.1);
      } else {
        this.chopperGain.gain.setTargetAtTime(0, n, 0.15);
      }
    } else if (this.chopperGain) {
      this.chopperGain.gain.setTargetAtTime(0, n, 0.15);
    }

    // 3) Nearest in-flight Rocket whoosh + Doppler
    if (this.rocketGain && this.rocketPanner && typeof rockets !== 'undefined' && Array.isArray(rockets) && rockets.length > 0) {
      let bestR = null, bestD = 150;
      for (let i = 0; i < rockets.length; i++) {
        const r = rockets[i];
        if (!r || !r.mesh) continue;
        const rp = r.mesh.position;
        const d = Math.hypot(rp.x - this._listenerPos.x, rp.y - this._listenerPos.y, rp.z - this._listenerPos.z);
        if (d < bestD) { bestD = d; bestR = r; }
      }
      if (bestR) {
        const rp = bestR.mesh.position;
        const rspd = bestR.speed || 68;
        const rvx = bestR.dir.x * rspd, rvy = bestR.dir.y * rspd, rvz = bestR.dir.z * rspd;
        this._setPannerPos(this.rocketPanner, rp.x, rp.y, rp.z);
        const dop = this.computeDoppler(rp.x, rp.y, rp.z, rvx, rvy, rvz);
        this.rocketFilter.frequency.setTargetAtTime(this._airCutoff(bestD, 620 * dop), n, 0.03);
        this.rocketGain.gain.setTargetAtTime(0.18, n, 0.04);
      } else {
        this.rocketGain.gain.setTargetAtTime(0, n, 0.08);
      }
    } else if (this.rocketGain) {
      this.rocketGain.gain.setTargetAtTime(0, n, 0.08);
    }
  }
};

return { AudioSys, bindAudioDeps };
})();

// --- WheelSuspension ---
export const { WheelSuspension, bindWheelSuspensionDeps } = (() => {
// VICE HORIZON 3D — WheelSuspension ES Module
// 4-wheel raycast spring-damper suspension physics
const THREE = globalThis.THREE;

let cfg = {};
let _getGroundHeight = () => 0;
let _isTwoWheeler = (v) => !!(v && (v.vehType === 'bike' || v.vehType === 'moto' || v.vehType === 'scooter' || v.vehType === 'bicycle' || v.vehType === 'bike500' || v.vehType === 'dirtbike'));
function bindWheelSuspensionDeps(deps = {}) {
  if (deps.cfg !== undefined) cfg = deps.cfg;
  if (deps.getGroundHeight) _getGroundHeight = deps.getGroundHeight;
  if (deps.isTwoWheeler) _isTwoWheeler = deps.isTwoWheeler;
}
const WheelSuspension = {
  getProfile(v) {
    const sp = v.spec || {};
    const name = (sp.name || '').toUpperCase();
    if (v.vehType === 'tank') {
      return { restLen: 0.34, maxTravel: 0.18, maxDroop: 0.10, springK: 92, damperC: 16.5, pitchGain: 0.007, rollGain: 0.009, heaveLimit: 0.14, curbSmooth: 18 };
    }
    if (v.vehType === 'apc') {
      return { restLen: 0.46, maxTravel: 0.30, maxDroop: 0.16, springK: 48, damperC: 9.2, pitchGain: 0.012, rollGain: 0.016, heaveLimit: 0.24, curbSmooth: 14 };
    }
    if (name.includes('INFERNO')) {
      return { restLen: 0.30, maxTravel: 0.19, maxDroop: 0.11, springK: 68, damperC: 10.6, pitchGain: 0.011, rollGain: 0.016, heaveLimit: 0.16, curbSmooth: 19 };
    }
    if (name.includes('COMET')) {
      return { restLen: 0.33, maxTravel: 0.21, maxDroop: 0.12, springK: 58, damperC: 9.2, pitchGain: 0.013, rollGain: 0.018, heaveLimit: 0.18, curbSmooth: 17 };
    }
    if (name.includes('VIPER')) {
      return { restLen: 0.36, maxTravel: 0.24, maxDroop: 0.14, springK: 48, damperC: 8.0, pitchGain: 0.017, rollGain: 0.022, heaveLimit: 0.21, curbSmooth: 15 };
    }
    if (name.includes('TITAN') || name.includes('SUV')) {
      return { restLen: 0.44, maxTravel: 0.30, maxDroop: 0.18, springK: 40, damperC: 7.2, pitchGain: 0.020, rollGain: 0.026, heaveLimit: 0.26, curbSmooth: 12 };
    }
    if (v.isPolice || name.includes('POLICE')) {
      return { restLen: 0.36, maxTravel: 0.24, maxDroop: 0.14, springK: 54, damperC: 9.0, pitchGain: 0.014, rollGain: 0.019, heaveLimit: 0.20, curbSmooth: 16 };
    }
    return { restLen: 0.36, maxTravel: 0.24, maxDroop: 0.14, springK: 50, damperC: 8.4, pitchGain: 0.014, rollGain: 0.019, heaveLimit: 0.20, curbSmooth: 15 };
  },

  ensure(v) {
    if (v._suspInit) return v.susp;
    const sp = v.spec || {};
    const W = sp.width || 2.1;
    const L = sp.length || 4.5;
    const wx = W * 0.49;
    const wz = L * 0.32;
    const coords = [[-wx, -wz], [wx, -wz], [-wx, wz], [wx, wz]]; // FL, FR, RL, RR
    const cfg = this.getProfile(v);
    v.susp = coords.map(([lx, lz], i) => {
      const wMesh = (v.wheels && v.wheels[i]) ? v.wheels[i] : null;
      const baseY = wMesh ? wMesh.position.y : 0.41;
      return { lx, lz, baseY, comp: 0, prevComp: 0, compVel: 0, grounded: true, hitY: v.y || 0, force: 0, wheelOffsetY: 0 };
    });
    v._suspCfg = cfg;
    v._suspHeave = 0;
    v._suspHeaveVel = 0;
    v._suspPitch = 0;
    v._suspPitchVel = 0;
    v._suspRoll = 0;
    v._suspRollVel = 0;
    v._suspAirDrop = 0;
    v._suspPrevGY = v.y || 0;
    v._suspInit = true;
    return v.susp;
  },

  sampleWheelGround(wx, wz, refY) {
    return _getGroundHeight(wx, wz, refY);
  },

  injectLandingImpulse(v, impactSpeed) {
    if (!v || !v._suspInit || impactSpeed <= 0.6) return;
    const imp = Math.min(1.6, impactSpeed * 0.085);
    v._suspHeaveVel -= imp * 2.4;
    for (let i = 0; i < 4; i++) {
      const w = v.susp[i];
      w.compVel += imp * 2.8;
      w.comp = Math.min(v._suspCfg.maxTravel, w.comp + imp * 0.08);
    }
    // Subtle nose-first pitch wobble depending on speed
    v._suspPitchVel -= Math.min(0.9, imp * 0.35);
  },

  step(v, dt, vf, accelF, latAccel, isFlippedOrTumbling, applyChassisRollFn) {
    if (!v || v.vehType === 'chopper' || _isTwoWheeler(v)) return { pitch: 0, roll: 0, heave: 0 };
    const susp = this.ensure(v);
    const cfg = v._suspCfg || this.getProfile(v);
    const sp = v.spec || {};
    const halfW = Math.max(0.85, (sp.width || 2.1) * 0.5);
    const halfL = Math.max(1.4, (sp.length || 4.5) * 0.32);

    // If car is flipped or barrel-rolling, reset wheel travel smoothly to neutral
    if (isFlippedOrTumbling) {
      for (let i = 0; i < 4; i++) {
        const w = susp[i];
        w.wheelOffsetY *= Math.exp(-dt * 12);
        w.comp *= Math.exp(-dt * 10);
        w.compVel = 0;
        if (v.wheels && v.wheels[i]) v.wheels[i].position.y = w.baseY + w.wheelOffsetY;
      }
      v._suspHeave *= Math.exp(-dt * 10);
      v._suspPitch *= Math.exp(-dt * 10);
      v._suspRoll *= Math.exp(-dt * 10);
      if (v.chassis) {
        v.chassis.position.y = v._suspHeave;
        v.chassis.rotation.x = v._suspPitch;
      }
      return { pitch: v._suspPitch, roll: v._suspRoll, heave: v._suspHeave };
    }

    const cosY = Math.cos(v.yaw || 0);
    const sinY = Math.sin(v.yaw || 0);
    const subSteps = dt > 0.036 ? 2 : 1;
    const h = Math.min(0.025, dt / subSteps);

    // Dynamic weight transfer targets from longitudinal accel/brake & cornering lateral G
    const squatDiveTarget = Math.max(-0.11, Math.min(0.11, (accelF || 0) * (cfg.pitchGain * 0.24)));
    const weightRollTarget = Math.max(-0.15, Math.min(0.15, -(latAccel || 0) * (cfg.rollGain * 0.16)));

    for (let s = 0; s < subSteps; s++) {
      let sumComp = 0;
      let groundedCount = 0;
      let avgHitY = 0;
      const hY = [0, 0, 0, 0];

      // 1. Cast 4 independent vertical raycasts (one per wheel corner)
      for (let i = 0; i < 4; i++) {
        const w = susp[i];
        const worldX = v.x + w.lx * cosY + w.lz * sinY;
        const worldZ = v.z - w.lx * sinY + w.lz * cosY;
        const hitY = this.sampleWheelGround(worldX, worldZ, (v.y || 0) + cfg.restLen + 0.35);
        w.hitY = hitY;
        hY[i] = hitY;
        const groundDelta = hitY - (v.y || 0);
        // Grounded if wheel ray hits within droop extension range
        if (groundDelta >= -cfg.maxDroop - 0.12) {
          w.grounded = true;
          groundedCount++;
          avgHitY += hitY;
        } else {
          w.grounded = false;
        }
      }
      avgHitY = groundedCount > 0 ? (avgHitY / groundedCount) : (v.y || 0);

      // 2. Compute per-wheel spring-damper forces (F = k * x + c * dx/dt)
      const forces = [0, 0, 0, 0];
      for (let i = 0; i < 4; i++) {
        const w = susp[i];
        w.prevComp = w.comp;
        let targetComp = 0;
        if (w.grounded) {
          // Difference between this wheel's curb/ramp height and vehicle body ground height
          const relGround = w.hitY - (v.y || 0);
          // Include dynamic chassis pitch/roll deflection so springs feel genuinely connected
          const pitchCorner = (i < 2 ? -1 : 1) * v._suspPitch * halfL;
          const rollCorner = (i % 2 === 0 ? 1 : -1) * v._suspRoll * halfW;
          targetComp = Math.max(-cfg.maxDroop, Math.min(cfg.maxTravel, relGround - v._suspHeave + pitchCorner + rollCorner));
        } else {
          // Airborne wheel droop!
          targetComp = -cfg.maxDroop;
        }
        const compErr = targetComp - w.comp;
        const fSpring = cfg.springK * compErr - cfg.damperC * w.compVel;
        w.compVel += fSpring * h;
        w.comp += w.compVel * h;
        w.comp = Math.max(-cfg.maxDroop, Math.min(cfg.maxTravel, w.comp));
        w.force = Math.max(0, (w.comp + 0.04) * cfg.springK + w.compVel * cfg.damperC * 0.45);
        forces[i] = w.comp;
        sumComp += w.comp;

        // Visual independent wheel offset so each tire rides ON curbs/ramps or droops in mid-air
        const targetWheelOff = w.grounded
          ? Math.max(-cfg.maxDroop, Math.min(cfg.maxTravel + 0.08, w.hitY - (v.y || 0)))
          : -cfg.maxDroop;
        w.wheelOffsetY += (targetWheelOff - w.wheelOffsetY) * Math.min(1, h * cfg.curbSmooth);
      }

      // 3. Solve chassis heave (vertical spring-damper), pitch (front vs rear), and roll (left vs right)
      const targetHeave = groundedCount > 0
        ? Math.max(-cfg.heaveLimit, Math.min(cfg.heaveLimit, (avgHitY - (v.y || 0)) * 0.58 + (sumComp / 4) * 0.25))
        : 0;
      const fHeave = cfg.springK * 0.85 * (targetHeave - v._suspHeave) - cfg.damperC * 1.15 * v._suspHeaveVel;
      v._suspHeaveVel += fHeave * h;
      v._suspHeave += v._suspHeaveVel * h;
      v._suspHeave = Math.max(-cfg.heaveLimit, Math.min(cfg.heaveLimit, v._suspHeave));

      // Pitch: positive rotation.x lifts nose (-Z) up. Front higher than rear -> positive pitch!
      const frontAvgY = (hY[0] + hY[1]) * 0.5;
      const rearAvgY  = (hY[2] + hY[3]) * 0.5;
      const terrainPitch = (groundedCount >= 2) ? Math.atan2(frontAvgY - rearAvgY, halfL * 2) : 0;
      const springPitch = ((forces[0] + forces[1]) - (forces[2] + forces[3])) * 0.14;
      const targetPitch = Math.max(-0.26, Math.min(0.26, terrainPitch * 0.88 + springPitch * 0.35 + squatDiveTarget));
      const fPitch = cfg.springK * 0.92 * (targetPitch - v._suspPitch) - cfg.damperC * 1.25 * v._suspPitchVel;
      v._suspPitchVel += fPitch * h;
      v._suspPitch += v._suspPitchVel * h;
      v._suspPitch = Math.max(-0.28, Math.min(0.28, v._suspPitch));

      // Roll: positive rotation.z tilts RIGHT side up & LEFT side down. Right higher than left -> positive roll!
      const leftAvgY  = (hY[0] + hY[2]) * 0.5;
      const rightAvgY = (hY[1] + hY[3]) * 0.5;
      const terrainRoll = (groundedCount >= 2) ? Math.atan2(rightAvgY - leftAvgY, halfW * 2) : 0;
      const springRoll = ((forces[1] + forces[3]) - (forces[0] + forces[2])) * 0.16;
      const targetRoll = Math.max(-0.22, Math.min(0.22, terrainRoll * 0.88 + springRoll * 0.35 + weightRollTarget));
      const fRoll = cfg.springK * 0.88 * (targetRoll - v._suspRoll) - cfg.damperC * 1.20 * v._suspRollVel;
      v._suspRollVel += fRoll * h;
      v._suspRoll += v._suspRollVel * h;
      v._suspRoll = Math.max(-0.24, Math.min(0.24, v._suspRoll));
    }

    // 4. Push independent travel offsets to each individual wheel mesh
    if (v.wheels && v.wheels.length >= 4) {
      for (let i = 0; i < 4; i++) {
        const w = susp[i];
        if (v.wheels[i]) v.wheels[i].position.y = w.baseY + w.wheelOffsetY;
      }
    }

    // 5. Apply chassis heave & pitch directly (roll is combined with rollover physics by caller)
    if (v.chassis) {
      v.chassis.position.y = v._suspHeave;
      v.chassis.rotation.x = v._suspPitch;
    }
    if (applyChassisRollFn) applyChassisRollFn(v._suspRoll);
    return { pitch: v._suspPitch, roll: v._suspRoll, heave: v._suspHeave };
  }
};

return { WheelSuspension, bindWheelSuspensionDeps };
})();

// --- VH_PBR ---
export const { VH_PBR, bindPBRDeps } = (() => {
// VICE HORIZON 3D — VH_PBR ES Module
// Procedural PBR texture generator (albedo, Sobel normal, roughness, AO)
const THREE = globalThis.THREE;

let scene = null;
function bindPBRDeps(deps = {}) {
  if (deps.scene !== undefined) scene = deps.scene;
}
const VH_PBR = (function() {
  const _cache = Object.create(null);

  function _markShared(tex) {
    if (tex) tex._vhShared = true;
    return tex;
  }

  function _configTex(canvas, rx, ry, isColor) {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx || 1, ry || 1);
    t.anisotropy = 4;
    if (isColor && typeof THREE.sRGBEncoding !== 'undefined') {
      // Keep default LinearEncoding to match existing scene color grading
    }
    return _markShared(t);
  }

  function _makeCanvas(size) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    return c;
  }

  // Deterministic tileable integer hash [0..1]
  function _hash2(ix, iy, period, seed) {
    const x = ((ix % period) + period) % period;
    const y = ((iy % period) + period) % period;
    let n = (x * 374761393 + y * 668265263 + (seed || 0) * 1442695041) | 0;
    n = (n ^ (n >>> 13)) * 1274126177;
    n = n ^ (n >>> 16);
    return (n >>> 0) / 4294967295;
  }

  // Smooth tileable value noise
  function _vnoise(u, v, period, seed) {
    const x = u * period;
    const y = v * period;
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const n00 = _hash2(ix, iy, period, seed);
    const n10 = _hash2(ix + 1, iy, period, seed);
    const n01 = _hash2(ix, iy + 1, period, seed);
    const n11 = _hash2(ix + 1, iy + 1, period, seed);
    const nx0 = n00 + (n10 - n00) * sx;
    const nx1 = n01 + (n11 - n01) * sx;
    return nx0 + (nx1 - nx0) * sy;
  }

  function _fbm(u, v, basePeriod, octaves, seed) {
    let val = 0, amp = 0.5, norm = 0, p = basePeriod;
    for (let i = 0; i < octaves; i++) {
      val += _vnoise(u, v, p, seed + i * 31) * amp;
      norm += amp;
      amp *= 0.5;
      p *= 2;
    }
    return val / norm;
  }

  function _clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }

  function _hexToRgb(hex) {
    if (typeof hex === 'number') {
      return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
    }
    const s = String(hex).replace('#', '').trim();
    const full = s.length === 3 ? s[0]+s[0]+s[1]+s[1]+s[2]+s[2] : s;
    const n = parseInt(full, 16) || 0x808080;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function _rgbStr(r, g, b) {
    return 'rgb(' + Math.max(0, Math.min(255, r | 0)) + ',' + Math.max(0, Math.min(255, g | 0)) + ',' + Math.max(0, Math.min(255, b | 0)) + ')';
  }

  // Sobel tangent-space Normal Map from toroidal heightfield [0..1]
  function heightToNormalCanvas(h, size, strength) {
    const c = _makeCanvas(size);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const d = img.data;
    const str = strength || 3.0;
    for (let y = 0; y < size; y++) {
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;
      for (let x = 0; x < size; x++) {
        const xm = (x - 1 + size) % size;
        const xp = (x + 1) % size;
        const tl = h[ym * size + xm], tc = h[ym * size + x], tr = h[ym * size + xp];
        const ml = h[y * size + xm],                          mr = h[y * size + xp];
        const bl = h[yp * size + xm], bc = h[yp * size + x], br = h[yp * size + xp];
        const dx = (tr + 2 * mr + br) - (tl + 2 * ml + bl);
        const dy = (bl + 2 * bc + br) - (tl + 2 * tc + tr);
        let nx = -dx * str;
        let ny = dy * str;
        let nz = 1.0;
        const invLen = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
        nx *= invLen; ny *= invLen; nz *= invLen;
        const idx = (y * size + x) * 4;
        d[idx]     = Math.round((nx * 0.5 + 0.5) * 255);
        d[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
        d[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  // Crevice / cavity Ambient Occlusion Map from toroidal heightfield
  function heightToAoCanvas(h, size, strength) {
    const c = _makeCanvas(size);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const d = img.data;
    const str = strength || 1.8;
    const offsets = [-4, -2, 0, 2, 4];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let sum = 0, cnt = 0;
        for (let oy = 0; oy < offsets.length; oy++) {
          const yy = (y + offsets[oy] + size) % size;
          for (let ox = 0; ox < offsets.length; ox++) {
            const xx = (x + offsets[ox] + size) % size;
            sum += h[yy * size + xx];
            cnt++;
          }
        }
        const avg = sum / cnt;
        const cur = h[y * size + x];
        // Depressions below local average receive occlusion
        const diff = Math.max(0, avg - cur);
        const ao = _clamp01(1.0 - diff * str * 2.2 - (1.0 - cur) * 0.22 * str);
        const v = Math.round((0.32 + ao * 0.68) * 255);
        const idx = (y * size + x) * 4;
        d[idx] = d[idx + 1] = d[idx + 2] = v;
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  function roughnessToCanvas(rData, size) {
    const c = _makeCanvas(size);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const d = img.data;
    for (let i = 0; i < size * size; i++) {
      const v = Math.round(_clamp01(rData[i]) * 255);
      const idx = i * 4;
      d[idx] = d[idx + 1] = d[idx + 2] = v;
      d[idx + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  // Ensure uv2 exists for Three.js r128 aoMap sampling
  function ensureUv2(target) {
    if (!target) return target;
    if (target.isBufferGeometry) {
      if (target.attributes && target.attributes.uv && !target.attributes.uv2) {
        target.setAttribute('uv2', target.attributes.uv);
      }
    } else if (typeof target.traverse === 'function') {
      target.traverse(obj => {
        if (obj.isMesh && obj.geometry && obj.geometry.attributes && obj.geometry.attributes.uv && !obj.geometry.attributes.uv2) {
          obj.geometry.setAttribute('uv2', obj.geometry.attributes.uv);
        }
      });
    }
    return target;
  }

  // Clone texture with custom repeat while sharing underlying image canvas
  function _cloneRepeat(tex, rx, ry) {
    if (tex.repeat.x === rx && tex.repeat.y === ry) return tex;
    const t = tex.clone();
    t.needsUpdate = true;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = 4;
    return _markShared(t);
  }

  function _getOrBuild(key, rx, ry, builder) {
    if (!_cache[key]) {
      _cache[key] = builder();
    }
    const base = _cache[key];
    const useRx = rx != null ? rx : 1;
    const useRy = ry != null ? ry : 1;
    return {
      map: base.map ? _cloneRepeat(base.map, useRx, useRy) : null,
      normalMap: _cloneRepeat(base.normalMap, useRx, useRy),
      roughnessMap: _cloneRepeat(base.roughnessMap, useRx, useRy),
      aoMap: _cloneRepeat(base.aoMap, useRx, useRy)
    };
  }

  // Apply a PBR set cleanly to a MeshStandardMaterial
  function apply(mat, pbr, opts) {
    if (!mat || !pbr) return mat;
    const o = opts || {};
    if (o.useMap !== false && pbr.map) mat.map = pbr.map;
    mat.normalMap = pbr.normalMap;
    const ns = o.normalScale != null ? o.normalScale : 1.0;
    mat.normalScale = new THREE.Vector2(ns, ns);
    mat.roughnessMap = pbr.roughnessMap;
    // Three.js multiplies material.roughness * roughnessMap.g
    mat.roughness = o.roughness != null ? o.roughness : 1.0;
    mat.aoMap = pbr.aoMap;
    mat.aoMapIntensity = o.aoMapIntensity != null ? o.aoMapIntensity : 0.85;
    mat.needsUpdate = true;
    return mat;
  }

  // Scale PlaneGeometry UVs to uniform world-space meters (eliminates road stretching!)
  function applyPlaneWorldUv(geo, width, height, tileSize) {
    if (!geo || !geo.attributes || !geo.attributes.uv) return geo;
    const ts = tileSize || 10;
    const sx = width / ts;
    const sy = height / ts;
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sy);
    }
    uv.needsUpdate = true;
    ensureUv2(geo);
    return geo;
  }

  // 1. ASPHALT PBR (clean isotropic mineral aggregate, matte dark, zero repeating stripes/veins)
  function getAsphalt(baseHex, speckA, speckB, rx, ry, size) {
    const S = size || 256;
    const key = 'asphalt_v2_' + baseHex + '_' + speckA + '_' + speckB + '_' + S;
    return _getOrBuild(key, rx, ry, () => {
      const cCol = _makeCanvas(S);
      const ctx = cCol.getContext('2d');
      const img = ctx.createImageData(S, S);
      const d = img.data;
      const h = new Float32Array(S * S);
      const rArr = new Float32Array(S * S);
      const bRgb = _hexToRgb(baseHex || '#202630');
      const aRgb = _hexToRgb(speckA || '#171c24');
      const sRgb = _hexToRgb(speckB || '#2b3340');
      for (let y = 0; y < S; y++) {
        const v = y / S;
        for (let x = 0; x < S; x++) {
          const u = x / S;
          // Gentle isotropic multi-scale variation (no directional bands, no marble veins)
          const macro = _fbm(u, v, 4, 2, 11);
          const med = _fbm(u, v, 16, 2, 47);
          const fine = _hash2(x, y, S, 91);
          const grain = _hash2(x * 3 + 7, y * 5 + 13, S, 211);
          const ht = _clamp01(0.20 * macro + 0.30 * med + 0.50 * fine);
          const i = y * S + x;
          h[i] = ht;
          // Hairline weathered asphalt cracks for crisp macro breakup
          const crackF = _fbm(u, v, 6, 3, 157);
          const isCrack = Math.abs(crackF - 0.5) < 0.0055 ? 1.0 : 0.0;
          if (isCrack) h[i] = _clamp01(ht * 0.42);
          // Matte mineral asphalt with subtle quartz fleck & polished tire-wear variation
          const fleck = (fine > 0.94 && grain > 0.45) ? 0.12 : 0.0;
          const wear = (macro > 0.58) ? 0.07 : 0.0;
          rArr[i] = _clamp01(0.90 - ht * 0.07 - fleck - wear + isCrack * 0.09);
          // Subtle isotropic albedo blend
          let cr = bRgb[0], cg = bRgb[1], cb = bRgb[2];
          if (fine < 0.28) {
            cr = aRgb[0] * 0.45 + bRgb[0] * 0.55;
            cg = aRgb[1] * 0.45 + bRgb[1] * 0.55;
            cb = aRgb[2] * 0.45 + bRgb[2] * 0.55;
          } else if (fine > 0.78) {
            cr = sRgb[0] * 0.45 + bRgb[0] * 0.55;
            cg = sRgb[1] * 0.45 + bRgb[1] * 0.55;
            cb = sRgb[2] * 0.45 + bRgb[2] * 0.55;
          }
          const shade = (0.90 + (macro - 0.5) * 0.15 + (med - 0.5) * 0.11) * (isCrack ? 0.58 : 1.0);
          const idx = i * 4;
          d[idx]     = Math.min(255, Math.max(0, cr * shade));
          d[idx + 1] = Math.min(255, Math.max(0, cg * shade));
          d[idx + 2] = Math.min(255, Math.max(0, cb * shade));
          d[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      return {
        map: _configTex(cCol, 1, 1, true),
        normalMap: _configTex(heightToNormalCanvas(h, S, 1.35), 1, 1, false),
        roughnessMap: _configTex(roughnessToCanvas(rArr, S), 1, 1, false),
        aoMap: _configTex(heightToAoCanvas(h, S, 0.9), 1, 1, false)
      };
    });
  }

  // 2. CONCRETE PBR (poured blotches, fine aggregate pores, hairline cracks)
  function getConcrete(baseHex, rx, ry, crackAlpha, size) {
    const S = size || 256;
    const ca = crackAlpha != null ? crackAlpha : 0.14;
    const key = 'concrete_' + baseHex + '_' + ca.toFixed(2) + '_' + S;
    return _getOrBuild(key, rx, ry, () => {
      const cCol = _makeCanvas(S);
      const ctx = cCol.getContext('2d');
      const img = ctx.createImageData(S, S);
      const d = img.data;
      const h = new Float32Array(S * S);
      const rArr = new Float32Array(S * S);
      const bRgb = _hexToRgb(baseHex || '#6e7b8c');
      for (let y = 0; y < S; y++) {
        const v = y / S;
        for (let x = 0; x < S; x++) {
          const u = x / S;
          const blotch = _fbm(u, v, 4, 3, 23);
          const grit = _fbm(u, v, 16, 2, 71);
          const micro = _hash2(x, y, S, 113);
          const pore = micro < 0.04 ? 0.25 : 0.0;
          const crackNoise = _fbm(u, v, 5, 3, 193);
          const crack = (ca > 0 && Math.abs(crackNoise - 0.5) < (0.0035 + ca * 0.009)) ? 1.0 : 0.0;
          // Subtle sidewalk/slab expansion joints (tileable)
          const joint = (x % 128 < 2 || y % 128 < 2) ? 1.0 : 0.0;
          // Soft bottom-edge weathering / urban grime gradient
          const grime = Math.max(0, 1.0 - v * 2.8) * 0.16 * (0.6 + blotch * 0.6);
          let ht = 0.50 + (blotch - 0.5) * 0.20 + (grit - 0.5) * 0.20 + (micro - 0.5) * 0.10 - pore * 0.5;
          if (crack) ht *= 0.62;
          if (joint) ht *= 0.45;
          const i = y * S + x;
          h[i] = _clamp01(ht);
          rArr[i] = _clamp01(0.82 + (0.5 - blotch) * 0.18 + (crack ? 0.15 : 0) + (joint ? 0.14 : 0) + (pore > 0 ? 0.1 : 0));
          const shade = (0.86 + blotch * 0.22 + (micro - 0.5) * 0.09 - grime) * (crack ? (1.0 - ca * 2.4) : 1.0) * (joint ? 0.72 : 1.0) * (pore > 0 ? 0.84 : 1.0);
          const idx = i * 4;
          d[idx]     = Math.min(255, Math.max(0, bRgb[0] * shade));
          d[idx + 1] = Math.min(255, Math.max(0, bRgb[1] * shade));
          d[idx + 2] = Math.min(255, Math.max(0, bRgb[2] * shade));
          d[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      return {
        map: _configTex(cCol, 1, 1, true),
        normalMap: _configTex(heightToNormalCanvas(h, S, 1.5), 1, 1, false),
        roughnessMap: _configTex(roughnessToCanvas(rArr, S), 1, 1, false),
        aoMap: _configTex(heightToAoCanvas(h, S, 0.9), 1, 1, false)
      };
    });
  }

  // 3. BRICK PBR (running-bond beveled clay bricks + recessed mortar + AO)
  function getBrick(baseHex, altHex, mortarHex, rx, ry, bw, bh, pad, size) {
    const S = size || 256;
    const BW = bw || 64;
    const BH = bh || 32;
    const PAD = pad != null ? pad : 4;
    const key = 'brick_' + baseHex + '_' + altHex + '_' + mortarHex + '_' + BW + 'x' + BH + '_' + PAD + '_' + S;
    return _getOrBuild(key, rx, ry, () => {
      const cCol = _makeCanvas(S);
      const ctx = cCol.getContext('2d');
      const img = ctx.createImageData(S, S);
      const d = img.data;
      const h = new Float32Array(S * S);
      const rArr = new Float32Array(S * S);
      const bRgb = _hexToRgb(baseHex || '#8c3b2b');
      const aRgb = _hexToRgb(altHex || '#732f22');
      const mRgb = _hexToRgb(mortarHex || '#c9c0b1');
      const halfPad = PAD * 0.5;
      const bevel = 3.0;
      for (let y = 0; y < S; y++) {
        const v = y / S;
        const row = Math.floor(y / BH);
        const off = (row % 2) * (BW * 0.5);
        const ly = y - row * BH;
        for (let x = 0; x < S; x++) {
          const u = x / S;
          const sx = (x + off) % S;
          const col = Math.floor(sx / BW);
          const lx = sx - col * BW;
          const dEdgeX = Math.min(lx - halfPad, BW - halfPad - lx);
          const dEdgeY = Math.min(ly - halfPad, BH - halfPad - ly);
          const dEdge = Math.min(dEdgeX, dEdgeY);
          const grain = _fbm(u, v, 16, 2, 53) * 0.6 + _hash2(x, y, S, 79) * 0.4;
          const i = y * S + x;
          const idx = i * 4;
          if (dEdge <= 0) {
            // Mortar joint
            h[i] = _clamp01(0.14 + grain * 0.14);
            rArr[i] = _clamp01(0.95 + (grain - 0.5) * 0.06);
            const shade = 0.88 + grain * 0.18;
            d[idx]     = Math.min(255, Math.max(0, mRgb[0] * shade));
            d[idx + 1] = Math.min(255, Math.max(0, mRgb[1] * shade));
            d[idx + 2] = Math.min(255, Math.max(0, mRgb[2] * shade));
            d[idx + 3] = 255;
          } else {
            // Brick face with beveled edges
            const bev = dEdge < bevel ? (dEdge / bevel) : 1.0;
            const brickSeed = _hash2(col, row, 64, 307);
            const useAlt = brickSeed > 0.55;
            const srcRgb = useAlt ? aRgb : bRgb;
            const varShade = 0.88 + brickSeed * 0.22 + (grain - 0.5) * 0.14;
            h[i] = _clamp01(0.28 + bev * 0.56 + (grain - 0.5) * 0.18);
            rArr[i] = _clamp01(0.82 + (1.0 - grain) * 0.14 + (1.0 - bev) * 0.08);
            d[idx]     = Math.min(255, Math.max(0, srcRgb[0] * varShade));
            d[idx + 1] = Math.min(255, Math.max(0, srcRgb[1] * varShade));
            d[idx + 2] = Math.min(255, Math.max(0, srcRgb[2] * varShade));
            d[idx + 3] = 255;
          }
        }
      }
      ctx.putImageData(img, 0, 0);
      return {
        map: _configTex(cCol, 1, 1, true),
        normalMap: _configTex(heightToNormalCanvas(h, S, 4.6), 1, 1, false),
        roughnessMap: _configTex(roughnessToCanvas(rArr, S), 1, 1, false),
        aoMap: _configTex(heightToAoCanvas(h, S, 2.2), 1, 1, false)
      };
    });
  }

  // 4. FLOOR TILE / CONCRETE SLAB PBR
  function getTile(baseHex, groutHex, step, rx, ry, size) {
    const S = size || 256;
    const ST = step || 64;
    const key = 'tile_' + baseHex + '_' + groutHex + '_' + ST + '_' + S;
    return _getOrBuild(key, rx, ry, () => {
      const cCol = _makeCanvas(S);
      const ctx = cCol.getContext('2d');
      const img = ctx.createImageData(S, S);
      const d = img.data;
      const h = new Float32Array(S * S);
      const rArr = new Float32Array(S * S);
      const bRgb = _hexToRgb(baseHex || '#4c5157');
      const gRgb = _hexToRgb(groutHex || '#33373c');
      for (let y = 0; y < S; y++) {
        const v = y / S;
        const ryIdx = Math.floor(y / ST);
        const ly = y - ryIdx * ST;
        for (let x = 0; x < S; x++) {
          const u = x / S;
          const rxIdx = Math.floor(x / ST);
          const lx = x - rxIdx * ST;
          const edge = Math.min(lx, ST - 1 - lx, ly, ST - 1 - ly);
          const grit = _fbm(u, v, 8, 2, 61) * 0.7 + _hash2(x, y, S, 173) * 0.3;
          const i = y * S + x;
          const idx = i * 4;
          if (edge < 2) {
            h[i] = _clamp01(0.18 + grit * 0.10);
            rArr[i] = 0.94;
            d[idx] = gRgb[0]; d[idx + 1] = gRgb[1]; d[idx + 2] = gRgb[2]; d[idx + 3] = 255;
          } else {
            const bev = edge < 5 ? (edge - 2) / 3 : 1.0;
            const checker = ((rxIdx + ryIdx) % 2 === 0) ? 1.04 : 0.96;
            h[i] = _clamp01(0.55 + bev * 0.30 + (grit - 0.5) * 0.10);
            rArr[i] = _clamp01(0.68 + (0.5 - grit) * 0.16);
            const shade = checker * (0.94 + grit * 0.12);
            d[idx]     = Math.min(255, Math.max(0, bRgb[0] * shade));
            d[idx + 1] = Math.min(255, Math.max(0, bRgb[1] * shade));
            d[idx + 2] = Math.min(255, Math.max(0, bRgb[2] * shade));
            d[idx + 3] = 255;
          }
        }
      }
      ctx.putImageData(img, 0, 0);
      return {
        map: _configTex(cCol, 1, 1, true),
        normalMap: _configTex(heightToNormalCanvas(h, S, 3.6), 1, 1, false),
        roughnessMap: _configTex(roughnessToCanvas(rArr, S), 1, 1, false),
        aoMap: _configTex(heightToAoCanvas(h, S, 1.8), 1, 1, false)
      };
    });
  }

  // 5. WOOD FLOOR PBR (planks + directional wood grain + beveled seams)
  function getWoodFloor(rx, ry, size) {
    const S = size || 256;
    const key = 'woodfloor_' + S;
    return _getOrBuild(key, rx, ry, () => {
      const cCol = _makeCanvas(S);
      const ctx = cCol.getContext('2d');
      const img = ctx.createImageData(S, S);
      const d = img.data;
      const h = new Float32Array(S * S);
      const rArr = new Float32Array(S * S);
      const pH = 32;
      for (let y = 0; y < S; y++) {
        const v = y / S;
        const row = Math.floor(y / pH);
        const ly = y - row * pH;
        const split = (row * 97) % S;
        const isEven = (row % 2 === 0);
        const bRgb = isEven ? [190, 153, 107] : [207, 169, 122];
        for (let x = 0; x < S; x++) {
          const u = x / S;
          const dxSplit = Math.min(Math.abs(x - split), S - Math.abs(x - split));
          const edge = Math.min(ly, pH - 1 - ly, dxSplit);
          const grain = Math.sin((u * 3 + _fbm(u, v, 8, 2, 29) * 1.4) * Math.PI * 2 + row * 1.7) * 0.5 + 0.5;
          const fine = _hash2(x, y, S, 43);
          const i = y * S + x;
          const idx = i * 4;
          if (edge < 2) {
            h[i] = 0.16;
            rArr[i] = 0.90;
            d[idx] = 132; d[idx + 1] = 100; d[idx + 2] = 64; d[idx + 3] = 255;
          } else {
            const bev = edge < 4 ? (edge - 2) / 2 : 1.0;
            h[i] = _clamp01(0.55 + bev * 0.30 + grain * 0.08 + fine * 0.04);
            rArr[i] = _clamp01(0.52 + (1.0 - grain) * 0.16);
            const shade = 0.90 + grain * 0.16;
            d[idx]     = Math.min(255, Math.max(0, bRgb[0] * shade));
            d[idx + 1] = Math.min(255, Math.max(0, bRgb[1] * shade));
            d[idx + 2] = Math.min(255, Math.max(0, bRgb[2] * shade));
            d[idx + 3] = 255;
          }
        }
      }
      ctx.putImageData(img, 0, 0);
      return {
        map: _configTex(cCol, 1, 1, true),
        normalMap: _configTex(heightToNormalCanvas(h, S, 3.4), 1, 1, false),
        roughnessMap: _configTex(roughnessToCanvas(rArr, S), 1, 1, false),
        aoMap: _configTex(heightToAoCanvas(h, S, 1.5), 1, 1, false)
      };
    });
  }

  // 6. METAL SHUTTER PBR (corrugated horizontal slats)
  function getShutter(rx, ry, size) {
    const S = size || 256;
    const key = 'shutter_' + S;
    return _getOrBuild(key, rx, ry, () => {
      const cCol = _makeCanvas(S);
      const ctx = cCol.getContext('2d');
      const img = ctx.createImageData(S, S);
      const d = img.data;
      const h = new Float32Array(S * S);
      const rArr = new Float32Array(S * S);
      for (let y = 0; y < S; y++) {
        const ly = y % 16;
        const slatProfile = ly < 3 ? 0.15 : Math.sin(((ly - 3) / 13) * Math.PI);
        for (let x = 0; x < S; x++) {
          const brush = _hash2(Math.floor(x / 4), y, S, 89) * 0.08;
          const i = y * S + x;
          h[i] = _clamp01(slatProfile * 0.85 + brush);
          rArr[i] = _clamp01(ly < 3 ? 0.78 : (0.38 + (1.0 - slatProfile) * 0.18 + brush));
          const base = ly < 3 ? 105 : Math.round(145 + slatProfile * 36 + brush * 80);
          const idx = i * 4;
          d[idx] = base; d[idx + 1] = Math.min(255, base + 4); d[idx + 2] = Math.min(255, base + 10); d[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      return {
        map: _configTex(cCol, 1, 1, true),
        normalMap: _configTex(heightToNormalCanvas(h, S, 4.2), 1, 1, false),
        roughnessMap: _configTex(roughnessToCanvas(rArr, S), 1, 1, false),
        aoMap: _configTex(heightToAoCanvas(h, S, 1.9), 1, 1, false)
      };
    });
  }

  // 7. ARMOR PLATE PBR (panel seams + corner rivets + brushed grain)
  function getArmor(size, cell, rivets) {
    const S = size || 256;
    const CL = cell || 64;
    const key = 'armor_' + S + '_' + CL + '_' + (rivets ? 1 : 0);
    return _getOrBuild(key, 2, 2, () => {
      const h = new Float32Array(S * S);
      const rArr = new Float32Array(S * S);
      for (let y = 0; y < S; y++) {
        const ly = y % CL;
        for (let x = 0; x < S; x++) {
          const lx = x % CL;
          const brush = _hash2(Math.floor(x / 6), y, S, 149) * 0.08;
          let ht = 0.56 + brush;
          let rg = 0.64 + (0.04 - brush);
          if (lx < 2 || ly < 2) {
            ht = 0.14;
            rg = 0.88;
          } else if (lx === 2 || ly === 2) {
            ht = 0.72;
            rg = 0.44;
          }
          if (rivets) {
            const rPts = [[7, 7], [CL - 7, 7], [7, CL - 7], [CL - 7, CL - 7]];
            for (let k = 0; k < 4; k++) {
              const dx = lx - rPts[k][0];
              const dy = ly - rPts[k][1];
              const d2 = dx * dx + dy * dy;
              if (d2 < 6.25) {
                ht = 0.92 - d2 * 0.04;
                rg = 0.36;
              }
            }
          }
          const i = y * S + x;
          h[i] = _clamp01(ht);
          rArr[i] = _clamp01(rg);
        }
      }
      return {
        map: null,
        normalMap: _configTex(heightToNormalCanvas(h, S, 4.0), 1, 1, false),
        roughnessMap: _configTex(roughnessToCanvas(rArr, S), 1, 1, false),
        aoMap: _configTex(heightToAoCanvas(h, S, 1.8), 1, 1, false)
      };
    });
  }

  return {
    ensureUv2,
    applyPlaneWorldUv,
    apply,
    getAsphalt,
    getConcrete,
    getBrick,
    getTile,
    getWoodFloor,
    getShutter,
    getArmor
  };
})();

return { VH_PBR, bindPBRDeps };
})();

// --- VehicleDamageFX ---
export const { VehicleDamageFX, bindVehicleDamageDeps } = (() => {
// VICE HORIZON 3D — VehicleDamageFX ES Module
// Vertex sheet-metal deformation & detachable vehicle parts
const THREE = globalThis.THREE;

let scene = null;
let _getGroundHeight = () => 0;
let _isTwoWheeler = (v) => !!(v && (v.vehType === 'bike' || v.vehType === 'moto' || v.vehType === 'scooter' || v.vehType === 'bicycle' || v.vehType === 'bike500' || v.vehType === 'dirtbike'));
let _resolveCol = null;
let _disposeObject3D = null;
let _particleDebris = null;
function bindVehicleDamageDeps(deps = {}) {
  if (deps.scene !== undefined) scene = deps.scene;
  if (deps.getGroundHeight) _getGroundHeight = deps.getGroundHeight;
  if (deps.isTwoWheeler) _isTwoWheeler = deps.isTwoWheeler;
  if (deps.resolveCol) _resolveCol = deps.resolveCol;
  if (deps.disposeObject3D) _disposeObject3D = deps.disposeObject3D;
  if (deps.ParticleDebrisSystem) _particleDebris = deps.ParticleDebrisSystem;
}
const VehicleDamageFX = (() => {
  const MAX_FLYING = globalThis.VH_IS_MOBILE ? 12 : 20;
  const flyingParts = [];
  const _vHit = new THREE.Vector3();
  const _vWorldPos = new THREE.Vector3();
  const _qWorld = new THREE.Quaternion();

  function _canDeform(v) {
    if (!v || !v.chassis || !v.chassis.userData || !v.chassis.userData.damageMeta) return false;
    if (v.vehType === 'tank' || v.vehType === 'apc' || v.vehType === 'chopper') return false;
    if (_isTwoWheeler(v)) return false;
    return true;
  }

  function _spawnDetached(v, partKey, part, dirX, dirZ, speed, isExplosion) {
    if (!part || !part.obj || part.detached) return;
    part.detached = true;
    part.hp = 0;

    if (v.mesh && v.mesh.updateMatrixWorld) v.mesh.updateMatrixWorld(true);
    part.obj.getWorldPosition(_vWorldPos);
    part.obj.getWorldQuaternion(_qWorld);
    part.obj.visible = false;

    // Clone hierarchy to fly freely in world space without affecting chassis
    const clone = part.obj.clone(true);
    clone.visible = true;
    clone.position.copy(_vWorldPos);
    clone.quaternion.copy(_qWorld);
    scene.add(clone);

    const outLen = Math.hypot(dirX, dirZ);
    const nx = outLen > 0.001 ? dirX / outLen : (Math.random() - 0.5);
    const nz = outLen > 0.001 ? dirZ / outLen : (Math.random() - 0.5);
    const baseVx = (v.vx || 0) * 0.65;
    const baseVz = (v.vz || 0) * 0.65;
    const pop = isExplosion ? (9.5 + Math.random() * 8.5) : (3.6 + Math.min(8.5, speed * 0.34));
    const spread = isExplosion ? 6.0 : 2.8;

    const entry = {
      mesh: clone,
      x: _vWorldPos.x, y: _vWorldPos.y, z: _vWorldPos.z,
      vx: baseVx + nx * pop + (Math.random() - 0.5) * spread,
      vy: isExplosion ? (7.5 + Math.random() * 7.0) : (3.2 + Math.random() * 2.8 + Math.min(4.2, speed * 0.16)),
      vz: baseVz + nz * pop + (Math.random() - 0.5) * spread,
      avx: (Math.random() - 0.5) * (isExplosion ? 12 : 8.5),
      avy: (Math.random() - 0.5) * (isExplosion ? 10 : 7.0),
      avz: (Math.random() - 0.5) * (isExplosion ? 12 : 8.5),
      life: 14.0,
      maxLife: 14.0,
      partKey,
      grounded: false
    };

    if (flyingParts.length >= MAX_FLYING) {
      const old = flyingParts.shift();
      if (old && old.mesh) {
        scene.remove(old.mesh);
        if (_disposeObject3D) _disposeObject3D(old.mesh);
      }
    }
    flyingParts.push(entry);

    const _pd = _particleDebris || globalThis.ParticleDebrisSystem;
    if (_pd && _pd.emitSparks) {
      _pd.emitSparks(_vWorldPos.x, _vWorldPos.y, _vWorldPos.z, nx, 0.7, nz, isExplosion ? 18 : 10, 9.5, 0.85);
    }
  }

  function applyImpact(v, worldHitX, worldHitY, worldHitZ, worldPushX, worldPushZ, impactSpeed) {
    if (!_canDeform(v) || v.dead) return;
    const spd = Number(impactSpeed) || 0;
    if (spd < 5.0) return;

    const nowMs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    if (nowMs - (v._vhDeformCd || 0) < 120) return;
    v._vhDeformCd = nowMs;

    const meta = v.chassis.userData.damageMeta;
    if (v.mesh && v.mesh.updateMatrixWorld) v.mesh.updateMatrixWorld(true);

    // Convert hit point into chassis local coordinates
    _vHit.set(worldHitX, worldHitY, worldHitZ);
    v.chassis.worldToLocal(_vHit);

    // Normalize push direction (pointing INTO the car) in world space, then rotate into chassis local space
    const pLen = Math.hypot(worldPushX, worldPushZ);
    const wx = pLen > 0.001 ? worldPushX / pLen : 0;
    const wz = pLen > 0.001 ? worldPushZ / pLen : 1;
    const yaw = (v.mesh ? v.mesh.rotation.y : (v.yaw || 0));
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const localDirX = wx * cy - wz * sy;
    const localDirZ = wx * sy + wz * cy;

    // 1) Localized vertex sheet-metal deformation
    const dentStrength = Math.min(0.24, 0.045 + Math.max(0, spd - 5.0) * 0.011);
    for (let mi = 0; mi < meta.deformMeshes.length; mi++) {
      const dm = meta.deformMeshes[mi];
      const mesh = dm && dm.mesh;
      if (!mesh || !mesh.geometry || !mesh.geometry._vhOrigPos) continue;
      const pos = mesh.geometry.attributes.position;
      const orig = mesh.geometry._vhOrigPos;
      const hx = _vHit.x - mesh.position.x;
      const hy = _vHit.y - mesh.position.y;
      const hz = _vHit.z - mesh.position.z;
      const R = dm.radius;
      const R2 = R * R;
      const maxD = dm.maxDisp;
      let changed = false;

      for (let i = 0; i < pos.count; i++) {
        const i3 = i * 3;
        const vx = pos.array[i3], vy = pos.array[i3 + 1], vz = pos.array[i3 + 2];
        const dx = vx - hx, dy = vy - hy, dz = vz - hz;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= R2) continue;
        const fall = 1.0 - Math.sqrt(d2) / R;
        const w = fall * fall;
        const ripple = 1.0 + 0.22 * Math.sin(i * 1.7 + spd);
        let nx = vx + localDirX * dentStrength * w * ripple;
        let ny = vy + (0.045 + (vy > 0 ? 0.03 : -0.02)) * dentStrength * w * 1.6;
        let nz = vz + localDirZ * dentStrength * w * ripple;

        const ox = orig[i3], oy = orig[i3 + 1], oz = orig[i3 + 2];
        const rx = nx - ox, ry = ny - oy, rz = nz - oz;
        const disp = Math.hypot(rx, ry, rz);
        if (disp > maxD) {
          const k = maxD / disp;
          nx = ox + rx * k;
          ny = oy + ry * k;
          nz = oz + rz * k;
        }
        pos.array[i3] = nx;
        pos.array[i3 + 1] = ny;
        pos.array[i3 + 2] = nz;
        changed = true;
      }
      if (changed) {
        pos.needsUpdate = true;
        mesh.geometry.computeVertexNormals();
      }
    }

    // 2) Damage & detach nearby bumpers / hood / doors
    const parts = meta.parts;
    const keys = Object.keys(parts);
    for (let ki = 0; ki < keys.length; ki++) {
      const key = keys[ki];
      const part = parts[key];
      if (!part || !part.obj || part.detached) continue;
      const ax = part.anchor[0], ay = part.anchor[1], az = part.anchor[2];
      const dist = Math.hypot(_vHit.x - ax, (_vHit.y - ay) * 0.65, _vHit.z - az);
      const reach = (key === 'hood') ? 2.45 : (key === 'frontBumper' || key === 'rearBumper' ? 2.35 : 2.15);
      if (dist > reach) continue;
      const prox = 1.0 - (dist / reach) * 0.55;
      const dmg = spd * (key === 'frontBumper' || key === 'rearBumper' ? 4.4 : (key === 'hood' ? 3.5 : 3.2)) * prox;
      part.hp -= dmg;

      // Progressive bending/loosening before full detachment
      const wear = Math.max(0, Math.min(1, 1 - part.hp / 100));
      if (key === 'hood') {
        part.obj.rotation.x = wear * 0.42;
        part.obj.rotation.z = (Math.sign(_vHit.x || 1)) * wear * 0.08;
      } else if (key === 'frontBumper' || key === 'rearBumper') {
        part.obj.rotation.z = (Math.sign(_vHit.x || 1)) * wear * 0.14;
        part.obj.position.y = part.origPos.y - wear * 0.09;
      } else if (key === 'doorL' || key === 'doorR') {
        const s = (key === 'doorL') ? -1 : 1;
        part.obj.rotation.z = s * wear * 0.10;
      }

      if (part.hp <= 0) {
        // Outward launch vector opposite the incoming push with slight side flare
        const outX = -wx + (key === 'doorL' ? -0.9 : (key === 'doorR' ? 0.9 : 0)) * (cy || 1);
        const outZ = -wz + (key === 'frontBumper' ? -0.6 : (key === 'rearBumper' ? 0.6 : 0));
        _spawnDetached(v, key, part, outX, outZ, spd, false);
      }
    }
  }

  function blowAllParts(v) {
    if (!_canDeform(v)) return;
    const parts = v.chassis.userData.damageMeta.parts;
    const yaw = (v.mesh ? v.mesh.rotation.y : (v.yaw || 0));
    const fwdX = -Math.sin(yaw), fwdZ = -Math.cos(yaw);
    const rightX = Math.cos(yaw), rightZ = -Math.sin(yaw);
    const dirs = {
      frontBumper: [ fwdX,  fwdZ],
      rearBumper:  [-fwdX, -fwdZ],
      hood:        [ fwdX * 0.6, fwdZ * 0.6],
      doorL:       [-rightX, -rightZ],
      doorR:       [ rightX,  rightZ]
    };
    Object.keys(parts).forEach(k => {
      const p = parts[k];
      if (!p || p.detached) return;
      const d = dirs[k] || [Math.random() - 0.5, Math.random() - 0.5];
      _spawnDetached(v, k, p, d[0], d[1], 18, true);
    });
  }

  function resetVehicle(v) {
    if (!_canDeform(v)) return;
    const meta = v.chassis.userData.damageMeta;
    for (let mi = 0; mi < meta.deformMeshes.length; mi++) {
      const dm = meta.deformMeshes[mi];
      const mesh = dm && dm.mesh;
      if (!mesh || !mesh.geometry || !mesh.geometry._vhOrigPos) continue;
      const pos = mesh.geometry.attributes.position;
      pos.array.set(mesh.geometry._vhOrigPos);
      pos.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    }
    const parts = meta.parts;
    Object.keys(parts).forEach(k => {
      const p = parts[k];
      if (!p || !p.obj) return;
      p.hp = 100;
      p.detached = false;
      p.obj.visible = true;
      p.obj.position.copy(p.origPos);
      p.obj.rotation.copy(p.origRot);
    });
    v._vhDeformCd = 0;
  }

  function update(dt) {
    for (let i = flyingParts.length - 1; i >= 0; i--) {
      const p = flyingParts[i];
      p.life -= dt;
      if (p.life <= 0) {
        if (p.mesh) {
          scene.remove(p.mesh);
          if (_disposeObject3D) _disposeObject3D(p.mesh);
        }
        flyingParts.splice(i, 1);
        continue;
      }
      p.vy -= 18.0 * dt;
      const nx = p.x + p.vx * dt;
      const nz = p.z + p.vz * dt;
      p.y += p.vy * dt;

      // Soft wall bounce
      if (_resolveCol) {
        const mc = _resolveCol(nx, nz, 0.55, p.y);
        p.x = mc.x; p.z = mc.z;
        if (mc.hit) {
          p.vx *= -0.45; p.vz *= -0.45;
          p.avx *= 0.8; p.avz *= 0.8;
        }
      } else {
        p.x = nx; p.z = nz;
      }

      const gy = (typeof _getGroundHeight === 'function' ? _getGroundHeight(p.x, p.z, p.y) : 0) + 0.14;
      if (p.y <= gy) {
        p.y = gy;
        if (Math.abs(p.vy) > 1.8) {
          p.vy = -p.vy * 0.36;
          p.vx *= 0.72; p.vz *= 0.72;
          p.avx *= 0.65; p.avy *= 0.65; p.avz *= 0.65;
        } else {
          p.vy = 0;
          p.grounded = true;
          const slideDrag = Math.exp(-dt * 4.5);
          p.vx *= slideDrag; p.vz *= slideDrag;
          p.avx *= slideDrag; p.avy *= slideDrag; p.avz *= slideDrag;
        }
      }

      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.rotation.x += p.avx * dt;
      p.mesh.rotation.y += p.avy * dt;
      p.mesh.rotation.z += p.avz * dt;

      // Smooth shrink out over last 0.8s (never mutates shared materials)
      if (p.life < 0.8) {
        const sc = Math.max(0.01, p.life / 0.8);
        p.mesh.scale.setScalar(sc);
      }
    }
  }

  return { applyImpact, blowAllParts, resetVehicle, update };
})();

return { VehicleDamageFX, bindVehicleDamageDeps };
})();

// --- ParticleDebrisSystem ---
export const { ParticleDebrisSystem, bindParticleDebrisDeps } = (() => {
// VICE HORIZON 3D — ParticleDebrisSystem ES Module
// Pooled particle sparks, smoke & debris physics
const THREE = globalThis.THREE;

let scene = null;
const _deferredMeshes = [];
function _safeSceneAdd(m) { if (scene) scene.add(m); else _deferredMeshes.push(m); }
let _getGroundHeight = () => 0;
function bindParticleDebrisDeps(deps = {}) {
  if (deps.scene !== undefined) {
    scene = deps.scene;
    if (scene && _deferredMeshes.length) { _deferredMeshes.forEach(m => scene.add(m)); _deferredMeshes.length = 0; }
  }
  if (deps.getGroundHeight) _getGroundHeight = deps.getGroundHeight;
}
const ParticleDebrisSystem = (() => {
  const _sparkGeo = new THREE.BoxGeometry(0.028, 0.028, 0.36);
  const _chipGeo = new THREE.BoxGeometry(0.09, 0.052, 0.075);
  const _glassGeo = new THREE.BufferGeometry();
  _glassGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
    -0.06, -0.04, 0.0,
     0.08, -0.01, 0.01,
     0.01,  0.075, -0.005
  ]), 3));
  _glassGeo.computeVertexNormals();

  const _sparkColors = [0xffffff, 0xfef08a, 0xfde047, 0xfb923c, 0xf97316];
  const _concreteColors = [0x94a3b8, 0x64748b, 0xcbd5e1, 0xa8a29e, 0x78716c];
  const _woodColors = [0x92400e, 0x78350f, 0xb45309, 0xd97706, 0x5c2d0e];
  const _glassColors = [0xcffafe, 0xa5f3fc, 0xe0f2fe, 0xffffff, 0xbae6fd];

  const SPARK_MAX = 96;
  const CHIP_MAX = 72;
  const GLASS_MAX = 56;
  const sparks = [], chips = [], glassShards = [];
  let spIdx = 0, chIdx = 0, glIdx = 0;

  for (let i = 0; i < SPARK_MAX; i++) {
    const m = new THREE.Mesh(_sparkGeo, new THREE.MeshBasicMaterial({
      color: 0xfde047, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    m.visible = false;
    _safeSceneAdd(m);
    sparks.push({ mesh: m, life: 0, maxLife: 0.35, vx: 0, vy: 0, vz: 0, gy: 0 });
  }
  for (let i = 0; i < CHIP_MAX; i++) {
    const m = new THREE.Mesh(_chipGeo, new THREE.MeshBasicMaterial({
      color: 0x94a3b8, transparent: true, opacity: 0
    }));
    m.visible = false;
    _safeSceneAdd(m);
    chips.push({ mesh: m, life: 0, maxLife: 0.9, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, baseScale: 1, gy: 0 });
  }
  for (let i = 0; i < GLASS_MAX; i++) {
    const m = new THREE.Mesh(_glassGeo, new THREE.MeshBasicMaterial({
      color: 0xcffafe, transparent: true, opacity: 0,
      side: THREE.DoubleSide, depthWrite: false
    }));
    m.visible = false;
    _safeSceneAdd(m);
    glassShards.push({ mesh: m, life: 0, maxLife: 1.0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, baseScale: 1, gy: 0 });
  }

  function _groundAt(x, z, y) {
    return (typeof _getGroundHeight === 'function') ? _getGroundHeight(x, z, y) : 0;
  }

  function _pickDir(nx, ny, nz, spread) {
    const len = Math.hypot(nx, ny, nz) || 1;
    const bx = nx / len, by = ny / len, bz = nz / len;
    let dx = bx + (Math.random() - 0.5) * spread * 2;
    let dy = by + (Math.random() - 0.35) * spread * 1.8 + 0.2;
    let dz = bz + (Math.random() - 0.5) * spread * 2;
    const dl = Math.hypot(dx, dy, dz) || 1;
    return [dx / dl, dy / dl, dz / dl];
  }

  function emitSparks(x, y, z, nx = 0, ny = 1, nz = 0, count = 12, speed = 10.5, spread = 0.9) {
    const n = Math.max(1, Math.min(36, Math.round(count)));
    const gy = _groundAt(x, z, y);
    for (let i = 0; i < n; i++) {
      const s = sparks[spIdx++ % SPARK_MAX];
      const d = _pickDir(nx, ny, nz, spread);
      const spd = speed * (0.45 + Math.random() * 0.95);
      s.maxLife = 0.16 + Math.random() * 0.28;
      s.life = s.maxLife;
      s.vx = d[0] * spd;
      s.vy = Math.max(0.8, d[1] * spd + 1.4);
      s.vz = d[2] * spd;
      s.gy = gy;
      s.mesh.position.set(x, y, z);
      s.mesh.material.color.setHex(_sparkColors[(Math.random() * _sparkColors.length) | 0]);
      s.mesh.material.opacity = 1.0;
      const sc = 0.65 + Math.random() * 0.95;
      s.mesh.scale.set(sc * 0.85, sc * 0.85, sc * (1.0 + spd * 0.08));
      s.mesh.lookAt(x + s.vx, y + s.vy, z + s.vz);
      s.mesh.visible = true;
    }
  }

  function emitDebris(x, y, z, nx = 0, ny = 1, nz = 0, kind = 'concrete', count = 8, speed = 6.2, spread = 0.95) {
    const n = Math.max(1, Math.min(30, Math.round(count)));
    const palette = kind === 'wood' ? _woodColors : _concreteColors;
    const gy = _groundAt(x, z, y);
    for (let i = 0; i < n; i++) {
      const c = chips[chIdx++ % CHIP_MAX];
      const d = _pickDir(nx, ny, nz, spread);
      const spd = speed * (0.4 + Math.random() * 0.95);
      c.maxLife = 0.55 + Math.random() * 0.75;
      c.life = c.maxLife;
      c.vx = d[0] * spd;
      c.vy = Math.max(1.2, d[1] * spd + 1.6);
      c.vz = d[2] * spd;
      c.rx = (Math.random() - 0.5) * 16;
      c.ry = (Math.random() - 0.5) * 16;
      c.rz = (Math.random() - 0.5) * 16;
      c.baseScale = (kind === 'wood' ? 1.15 : 0.9) * (0.55 + Math.random() * 1.15);
      c.gy = gy;
      c.mesh.position.set(x, y, z);
      c.mesh.rotation.set(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
      c.mesh.scale.set(
        c.baseScale * (kind === 'wood' ? 1.65 : (0.7 + Math.random() * 0.7)),
        c.baseScale * (0.5 + Math.random() * 0.7),
        c.baseScale * (0.65 + Math.random() * 0.7)
      );
      c.mesh.material.color.setHex(palette[(Math.random() * palette.length) | 0]);
      c.mesh.material.opacity = 1.0;
      c.mesh.visible = true;
    }
  }

  function emitGlass(x, y, z, nx = 0, ny = 1, nz = 0, count = 9, speed = 6.5, spread = 1.0) {
    const n = Math.max(1, Math.min(28, Math.round(count)));
    const gy = _groundAt(x, z, y);
    for (let i = 0; i < n; i++) {
      const g = glassShards[glIdx++ % GLASS_MAX];
      const d = _pickDir(nx, ny, nz, spread);
      const spd = speed * (0.4 + Math.random() * 0.9);
      g.maxLife = 0.6 + Math.random() * 0.85;
      g.life = g.maxLife;
      g.vx = d[0] * spd;
      g.vy = Math.max(1.0, d[1] * spd + 1.3);
      g.vz = d[2] * spd;
      g.rx = (Math.random() - 0.5) * 20;
      g.ry = (Math.random() - 0.5) * 20;
      g.rz = (Math.random() - 0.5) * 20;
      g.baseScale = 0.65 + Math.random() * 1.1;
      g.gy = gy;
      g.mesh.position.set(x, y, z);
      g.mesh.rotation.set(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
      g.mesh.scale.setScalar(g.baseScale);
      g.mesh.material.color.setHex(_glassColors[(Math.random() * _glassColors.length) | 0]);
      g.mesh.material.opacity = 0.88;
      g.mesh.visible = true;
    }
  }

  function classifyWallKind(x, y, z) {
    const h = Math.abs(Math.sin(x * 0.37 + z * 0.53) * 43758.5453) % 1;
    if ((y >= 1.55 && y <= 3.35 && h < 0.42) || (y >= 4.2 && y <= 6.2 && h < 0.35)) return 'glass';
    if (y < 1.55 && h > 0.68) return 'wood';
    if (h > 0.78) return 'wood';
    return 'concrete';
  }

  function emitBulletImpact(x, y, z, nx = 0, ny = 1, nz = 0, opts = {}) {
    const { isGround = false, isCar = false, isTank = false, vehY = 0, scale = 1.0 } = opts;
    if (isTank) {
      emitSparks(x, y, z, nx, ny, nz, 16 * scale, 12.5, 0.95);
      return;
    }
    if (isCar) {
      emitSparks(x, y, z, nx, ny, nz, 12 * scale, 10.5, 0.9);
      if ((y >= vehY + 0.92 && y <= vehY + 1.88) || Math.random() < 0.28) {
        emitGlass(x, y, z, nx, ny, nz, 8 * scale, 5.8, 1.05);
      }
      return;
    }
    if (isGround) {
      emitDebris(x, y + 0.04, z, 0, 1, 0, 'concrete', 6 * scale, 5.4, 0.85);
      return;
    }
    const kind = classifyWallKind(x, y, z);
    if (kind === 'glass') {
      emitGlass(x, y, z, nx, ny, nz, 10 * scale, 6.2, 0.95);
      emitDebris(x, y, z, nx, ny, nz, 'concrete', 3 * scale, 4.6, 0.75);
    } else if (kind === 'wood') {
      emitDebris(x, y, z, nx, ny, nz, 'wood', 8 * scale, 6.0, 0.9);
    } else {
      emitDebris(x, y, z, nx, ny, nz, 'concrete', 7 * scale, 5.8, 0.88);
      if (Math.random() < 0.25) emitSparks(x, y, z, nx, ny, nz, 4 * scale, 8.2, 0.8);
    }
  }

  function update(dt) {
    if (!dt || dt <= 0) return;
    const step = Math.min(dt, 0.05);

    for (let i = 0; i < SPARK_MAX; i++) {
      const s = sparks[i];
      if (s.life <= 0) continue;
      s.life -= step;
      if (s.life <= 0) { s.mesh.visible = false; continue; }
      s.vy -= 19.5 * step;
      s.mesh.position.x += s.vx * step;
      s.mesh.position.y += s.vy * step;
      s.mesh.position.z += s.vz * step;
      if (s.mesh.position.y <= s.gy + 0.03) {
        s.mesh.position.y = s.gy + 0.03;
        s.vy = Math.abs(s.vy) * 0.42;
        s.vx *= 0.72;
        s.vz *= 0.72;
      }
      const t = s.life / s.maxLife;
      s.mesh.material.opacity = Math.min(1, t * 1.45);
      if (t < 0.45) s.mesh.material.color.setHex(0xf97316);
      const speedSq = s.vx * s.vx + s.vy * s.vy + s.vz * s.vz;
      if (speedSq > 0.04) {
        s.mesh.lookAt(s.mesh.position.x + s.vx, s.mesh.position.y + s.vy, s.mesh.position.z + s.vz);
      }
    }

    for (let i = 0; i < CHIP_MAX; i++) {
      const c = chips[i];
      if (c.life <= 0) continue;
      c.life -= step;
      if (c.life <= 0) { c.mesh.visible = false; continue; }
      c.vy -= 22.0 * step;
      c.mesh.position.x += c.vx * step;
      c.mesh.position.y += c.vy * step;
      c.mesh.position.z += c.vz * step;
      c.mesh.rotation.x += c.rx * step;
      c.mesh.rotation.y += c.ry * step;
      c.mesh.rotation.z += c.rz * step;
      if (c.mesh.position.y <= c.gy + 0.03) {
        c.mesh.position.y = c.gy + 0.03;
        c.vy = Math.abs(c.vy) * 0.34;
        c.vx *= 0.62;
        c.vz *= 0.62;
        c.rx *= 0.55;
        c.ry *= 0.55;
        c.rz *= 0.55;
      }
      const t = c.life / c.maxLife;
      if (t < 0.35) {
        c.mesh.material.opacity = t / 0.35;
      }
    }

    for (let i = 0; i < GLASS_MAX; i++) {
      const g = glassShards[i];
      if (g.life <= 0) continue;
      g.life -= step;
      if (g.life <= 0) { g.mesh.visible = false; continue; }
      g.vy -= 18.5 * step;
      g.mesh.position.x += g.vx * step;
      g.mesh.position.y += g.vy * step;
      g.mesh.position.z += g.vz * step;
      g.mesh.rotation.x += g.rx * step;
      g.mesh.rotation.y += g.ry * step;
      g.mesh.rotation.z += g.rz * step;
      if (g.mesh.position.y <= g.gy + 0.025) {
        g.mesh.position.y = g.gy + 0.025;
        g.vy = Math.abs(g.vy) * 0.45;
        g.vx *= 0.68;
        g.vz *= 0.68;
        g.rx *= 0.6;
        g.ry *= 0.6;
        g.rz *= 0.6;
      }
      const t = g.life / g.maxLife;
      g.mesh.material.opacity = Math.min(0.88, t * 1.4);
    }
  }

  return { emitSparks, emitDebris, emitGlass, emitBulletImpact, update };
})();

return { ParticleDebrisSystem, bindParticleDebrisDeps };
})();

// --- DecalSystem ---
export const { DecalSystem, bindDecalSystemDeps } = (() => {
// VICE HORIZON 3D — DecalSystem ES Module
// Bullet holes, scorch marks & tire skid decals
const THREE = globalThis.THREE;

let scene = null;
const _deferredDecals = [];
function _safeSceneAddDecal(m) { if (scene) scene.add(m); else _deferredDecals.push(m); }
let _getGroundHeight = () => 0;
function bindDecalSystemDeps(deps = {}) {
  if (deps.scene !== undefined) {
    scene = deps.scene;
    if (scene && _deferredDecals.length) { _deferredDecals.forEach(m => scene.add(m)); _deferredDecals.length = 0; }
  }
  if (deps.getGroundHeight) _getGroundHeight = deps.getGroundHeight;
}
const DecalSystem = (() => {
  const _upY = new THREE.Vector3(0, 1, 0);
  const _upZ = new THREE.Vector3(0, 0, 1);
  const _nVec = new THREE.Vector3();
  const _target = new THREE.Vector3();
  const _pos = new THREE.Vector3();
  const _lookMat = new THREE.Matrix4();

  function makeBulletHoleTex() {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);
    // Soft soot halo
    const halo = ctx.createRadialGradient(64, 64, 6, 64, 64, 58);
    halo.addColorStop(0.0, 'rgba(10, 12, 16, 0.92)');
    halo.addColorStop(0.28, 'rgba(20, 22, 26, 0.55)');
    halo.addColorStop(0.65, 'rgba(30, 32, 36, 0.16)');
    halo.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(64, 64, 58, 0, Math.PI * 2); ctx.fill();
    // Radial fractures / cracks
    ctx.strokeStyle = 'rgba(12, 14, 18, 0.78)';
    for (let i = 0; i < 9; i++) {
      const ang = (i / 9) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const len = 24 + Math.random() * 28;
      ctx.lineWidth = 1.2 + Math.random() * 1.6;
      ctx.beginPath();
      ctx.moveTo(64 + Math.cos(ang) * 9, 64 + Math.sin(ang) * 9);
      const mid = len * 0.55;
      ctx.lineTo(64 + Math.cos(ang + (Math.random() - 0.5) * 0.25) * mid, 64 + Math.sin(ang + (Math.random() - 0.5) * 0.25) * mid);
      ctx.lineTo(64 + Math.cos(ang + (Math.random() - 0.5) * 0.3) * len, 64 + Math.sin(ang + (Math.random() - 0.5) * 0.3) * len);
      ctx.stroke();
    }
    // Chipped pale concrete rim
    ctx.strokeStyle = 'rgba(195, 200, 208, 0.52)';
    ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.arc(64, 64, 16, 0, Math.PI * 2); ctx.stroke();
    // Deep dark crater core
    const core = ctx.createRadialGradient(64, 64, 2, 64, 64, 15);
    core.addColorStop(0.0, 'rgba(3, 4, 6, 1.0)');
    core.addColorStop(0.65, 'rgba(14, 16, 20, 0.96)');
    core.addColorStop(1.0, 'rgba(40, 44, 50, 0.65)');
    ctx.fillStyle = core;
    ctx.beginPath(); ctx.arc(64, 64, 15, 0, Math.PI * 2); ctx.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function makeScorchTex() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);
    // Outer soot wash
    const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
    g.addColorStop(0.0, 'rgba(4, 5, 7, 0.95)');
    g.addColorStop(0.32, 'rgba(14, 12, 12, 0.82)');
    g.addColorStop(0.58, 'rgba(28, 22, 18, 0.48)');
    g.addColorStop(0.82, 'rgba(32, 28, 24, 0.16)');
    g.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(128, 128, 124, 0, Math.PI * 2); ctx.fill();
    // Blast streaks radiating outward
    for (let i = 0; i < 28; i++) {
      const ang = (i / 28) * Math.PI * 2 + (Math.random() - 0.5) * 0.18;
      const rInner = 16 + Math.random() * 14;
      const rOuter = 68 + Math.random() * 56;
      const w = 0.04 + Math.random() * 0.06;
      ctx.fillStyle = `rgba(10, 9, 9, ${(0.22 + Math.random() * 0.35).toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(128 + Math.cos(ang - w * 0.5) * rInner, 128 + Math.sin(ang - w * 0.5) * rInner);
      ctx.lineTo(128 + Math.cos(ang) * rOuter, 128 + Math.sin(ang) * rOuter);
      ctx.lineTo(128 + Math.cos(ang + w * 0.5) * rInner, 128 + Math.sin(ang + w * 0.5) * rInner);
      ctx.closePath();
      ctx.fill();
    }
    // Subtle warm ash / ember scorched ring inside crater
    const ash = ctx.createRadialGradient(128, 128, 18, 128, 128, 66);
    ash.addColorStop(0.0, 'rgba(6, 5, 5, 0.55)');
    ash.addColorStop(0.45, 'rgba(72, 46, 28, 0.20)');
    ash.addColorStop(0.8, 'rgba(55, 50, 46, 0.12)');
    ash.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = ash;
    ctx.beginPath(); ctx.arc(128, 128, 66, 0, Math.PI * 2); ctx.fill();
    // Asphalt impact cracks
    ctx.strokeStyle = 'rgba(2, 3, 4, 0.72)';
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
      ctx.lineWidth = 1.4 + Math.random() * 1.4;
      ctx.beginPath();
      ctx.moveTo(128 + Math.cos(ang) * 14, 128 + Math.sin(ang) * 14);
      const midR = 46 + Math.random() * 18;
      const endR = 76 + Math.random() * 26;
      ctx.lineTo(128 + Math.cos(ang + (Math.random() - 0.5) * 0.18) * midR, 128 + Math.sin(ang + (Math.random() - 0.5) * 0.18) * midR);
      ctx.lineTo(128 + Math.cos(ang + (Math.random() - 0.5) * 0.28) * endR, 128 + Math.sin(ang + (Math.random() - 0.5) * 0.28) * endR);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function makeSkidTex() {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 64, 128);
    // Soft longitudinal taper so overlapping segments blend smoothly
    const base = ctx.createLinearGradient(0, 0, 0, 128);
    base.addColorStop(0.0, 'rgba(6, 7, 10, 0.0)');
    base.addColorStop(0.14, 'rgba(6, 7, 10, 0.62)');
    base.addColorStop(0.5, 'rgba(4, 5, 8, 0.78)');
    base.addColorStop(0.86, 'rgba(6, 7, 10, 0.62)');
    base.addColorStop(1.0, 'rgba(6, 7, 10, 0.0)');
    // Dual tread rubber bands
    ctx.fillStyle = base;
    ctx.fillRect(6, 0, 18, 128);
    ctx.fillRect(40, 0, 18, 128);
    // Center fainter smear
    ctx.globalAlpha = 0.42;
    ctx.fillRect(24, 0, 16, 128);
    ctx.globalAlpha = 1.0;
    // Subtle diagonal tread scuffs
    ctx.fillStyle = 'rgba(20, 22, 28, 0.25)';
    for (let y = 10; y < 118; y += 14) {
      ctx.fillRect(8, y, 14, 3);
      ctx.fillRect(42, y + 5, 14, 3);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  const bulletTex = makeBulletHoleTex();
  const scorchTex = makeScorchTex();
  const skidTex = makeSkidTex();

  const bulletGeo = new THREE.PlaneGeometry(1, 1);
  const bulletMat = new THREE.MeshBasicMaterial({
    map: bulletTex,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3
  });

  const scorchGeo = new THREE.PlaneGeometry(1, 1);
  const scorchMat = new THREE.MeshBasicMaterial({
    map: scorchTex,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });

  const skidGeo = new THREE.PlaneGeometry(0.34, 0.96);
  const skidMat = new THREE.MeshBasicMaterial({
    map: skidTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });

  const bulletPool = [], scorchPool = [], skidPool = [];
  const BULLET_MAX = 260, SCORCH_MAX = 64, SKID_MAX = 640;
  let bulletIdx = 0, scorchIdx = 0, skidIdx = 0;

  for (let i = 0; i < BULLET_MAX; i++) {
    const m = new THREE.Mesh(bulletGeo, bulletMat);
    m.visible = false;
    m.renderOrder = 6;
    m.matrixAutoUpdate = true;
    _safeSceneAddDecal(m);
    bulletPool.push(m);
  }
  for (let i = 0; i < SCORCH_MAX; i++) {
    const m = new THREE.Mesh(scorchGeo, scorchMat);
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    m.renderOrder = 4;
    _safeSceneAddDecal(m);
    scorchPool.push(m);
  }
  for (let i = 0; i < SKID_MAX; i++) {
    const m = new THREE.Mesh(skidGeo, skidMat);
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    m.renderOrder = 3;
    _safeSceneAddDecal(m);
    skidPool.push(m);
  }

  function addBulletHole(x, y, z, nx = 0, ny = 1, nz = 0, size = 0.2) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;
    const m = bulletPool[bulletIdx++ % BULLET_MAX];
    _nVec.set(nx, ny, nz);
    if (_nVec.lengthSq() < 1e-4) _nVec.set(0, 1, 0);
    else _nVec.normalize();
    _pos.set(x + _nVec.x * 0.032, y + _nVec.y * 0.032, z + _nVec.z * 0.032);
    _target.copy(_pos).add(_nVec);
    _lookMat.lookAt(_target, _pos, Math.abs(_nVec.y) > 0.9 ? _upZ : _upY);
    m.position.copy(_pos);
    m.quaternion.setFromRotationMatrix(_lookMat);
    m.rotateZ(Math.random() * Math.PI * 2);
    const s = size * (0.85 + Math.random() * 0.35);
    m.scale.set(s, s, 1);
    m.visible = true;
  }

  function addScorchMark(x, y, z, radius = 5.5) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;
    const gy = (typeof _getGroundHeight === 'function') ? _getGroundHeight(x, z, y + 1.0) : 0;
    if (y - gy > Math.max(4.5, radius * 1.4)) return;
    const m = scorchPool[scorchIdx++ % SCORCH_MAX];
    const d = radius * 2.0 * (0.9 + Math.random() * 0.24);
    m.position.set(x, gy + 0.048, z);
    m.rotation.set(-Math.PI / 2, 0, Math.random() * Math.PI * 2);
    m.scale.set(d, d, 1);
    m.visible = true;
  }

  function addTireSkid(x, z, yaw, wScale = 1, groundY = null) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    const gy = (groundY !== null && Number.isFinite(groundY))
      ? groundY
      : ((typeof _getGroundHeight === 'function') ? _getGroundHeight(x, z, 2.0) : 0);
    const m = skidPool[skidIdx++ % SKID_MAX];
    m.position.set(x, gy + 0.042, z);
    m.rotation.set(-Math.PI / 2, 0, -yaw);
    m.scale.set(wScale, wScale < 0.6 ? 1.18 : 1.0, 1);
    m.visible = true;
  }

  function clear() {
    for (let i = 0; i < bulletPool.length; i++) bulletPool[i].visible = false;
    for (let i = 0; i < scorchPool.length; i++) scorchPool[i].visible = false;
    for (let i = 0; i < skidPool.length; i++) skidPool[i].visible = false;
    bulletIdx = 0; scorchIdx = 0; skidIdx = 0;
  }

  return { addBulletHole, addScorchMark, addTireSkid, clear, bulletPool, scorchPool, skidPool };
})();

return { DecalSystem, bindDecalSystemDeps };
})();
