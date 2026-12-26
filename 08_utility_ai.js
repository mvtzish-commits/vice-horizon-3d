  // =========================================================================
  // MODULAR UTILITY AI ENGINE v2 (IAUS + Reality Perception / Theory of Mind)
  // Tracks: Who is armed | Who I fear | Pre-emptive strike | Shooter trust
  //         Armed empathetic civs ASSIST_POLICE | Rare 0-empathy ROGUE_ATTACK
  // Accessible live via window.UtilityAI
  // =========================================================================
  const UtilityAI = window.UtilityAI = (function() {
    const CFG = {
      enabled: true,
      debug: false,
      evalInterval: 0.14,
      inertiaBonus: 0.12,
      minHoldTime: 0.45,
      threatMemoryTtl: 6.5,     // Seconds before a threat stimulus fades
      callPoliceCooldown: 24,
      callPoliceDuration: 2.5,
      coverCacheTtl: 0.9,
      rogueAttackChance: 0.14,  // Low chance when 0 empathy + temper>=8 + armed + police nearby
      rogueRollCooldown: 12,    // Seconds between rogue snap rolls per passing encounter
      rogueRadius: 17,          // Distance (m) at which passing police can trigger rogue roll
      assistPoliceRadius: 58,   // Distance (m) at which armed empathetic civ helps police
      gunfireHearRadius: 55,    // How far civilians perceive police/soldier gunfire
      contagionRadius: 19,      // Social contagion radius for herd flee
      contagionCooldown: 1.4,   // Seconds between fear broadcasts per panicked unit
      lkpMemorySec: 9.0,        // Seconds units remember Last Known Position without LOS
      longTermMemoryTtl: 65.0,  // Seconds civilians retain long-term event memory
      rumorShareRadius: 6.0,    // Distance for sharing rumors during SOCIALIZE
      radio: {
        baseDelaySec: 0.35,     // Base dispatch delay before nearby units receive report
        delayPer100m: 0.85,     // Extra delay per 100m between reporter & receiver
        queueLoadPenalty: 0.30, // Extra delay per queued urgent/recent transmission
        maxQueueSize: 18,
        reportTtlSec: 18.0,     // Time until a radio report expires completely
        visualFreshSec: 2.6,    // How long a unit's own direct LOS stays fresh
        dedupeWindowSec: 2.2,   // Deduplicate identical unit+type reports within window
        dedupeDistM: 12.0,      // Spatial deduplication radius (meters)
        baseSearchRadius: 14.0, // Initial search radius around LKP
        searchExpandRate: 2.2,  // Meters/sec search area expansion as info ages
        maxSearchRadius: 68.0,  // Maximum search radius
        directionDecaySec: 10.0,// Flee direction confidence decay window
        minReliability: 0.12,   // Floor before report is treated as stale
        uiCooldownSec: 2.4      // Minimum seconds between HUD radio lines
      },
      childJoyPeerRadius: 20,   // Distance within which other children boost joy
      roadPenalty: 2.8,         // Heavy penalty for walking on road (dropped only in immediate danger!)
      roadPenaltyDanger: 0.20,  // Low road penalty when fleeing immediate gunfire/tank danger
      crosswalkMaxTime: 6.0,    // Max seconds allowed on a crosswalk before escalating penalty kicks in
      crosswalkPenalty: 3.4,    // Base Utility AI penalty after staying > 6s on a crosswalk
      crosswalkExitLockTime: 1.25, // Seconds NPC must keep moving away after finishing a crossing
      navCellSize: 4.0,         // Coarse A* grid cell size (meters)
      navMaxNodes: 160,         // Max A* expansions per path query (keeps FPS high)
      pathLockDuration: 10.0,   // Min seconds an agent stays locked onto a chosen path
      gunfireEscapeDist: 105,   // Target escape distance away from gunfire/attack
      gunfireRelockMinDist: 16, // Only replace active escape lock if new threat shifted >= 16m
      forwardBiasChance: 0.70,  // 70% chance to keep moving in current facing direction
      wallTurnBackChance: 0.70, // 70% chance to turn back when close to outer city/base wall
      cityWallMargin: 28,       // Distance (m) from outer perimeter wall that triggers turn-back bias
      approachSoftPen: 8.5,     // Soft penalty (never hard-ban!) when cover approach runs toward threat
      dispatchDelaySec: 5.0,    // Police dispatch delay after a witness reports a crime
      witnessTipChance: 0.60,   // 60% chance another witness with direct LOS updates police on flee direction
      witnessLosRange: 44,      // Max visual range for a witness to see a crime/fleeing suspect
      tipCooldownSec: 10.0,     // Per-witness cooldown before tipping again
      familyFightDist: 11.0,    // If threat closes within 11m of family, family switches together to FIGHT!
      debugMaxDist: 115,
      debugMaxLabels: 42,
      actionWeights: {
        FLEE: 1.00,
        FIGHT: 1.00,
        PROTECT_FAMILY: 1.12,
        SEEK_COVER: 1.04,
        CALL_POLICE: 0.94,
        ASSIST_POLICE: 0.88,
        ROGUE_ATTACK: 1.15,
        PLAY: 0.62,
        SOCIALIZE: 0.44,
        LOOK_AROUND: 0.36,
        PATROL: 0.22
      }
    };

    const clamp01 = (v) => v <= 0 ? 0 : (v >= 1 ? 1 : v);
    const Curves = {
      clamp01,
      linear: (x, m = 1, b = 0) => clamp01(m * clamp01(x) + b),
      quad: (x, p = 2) => Math.pow(clamp01(x), p),
      invQuad: (x, p = 2) => 1 - Math.pow(clamp01(x), p),
      logistic: (x, k = 10, mid = 0.5) => clamp01(1 / (1 + Math.exp(-k * (clamp01(x) - mid)))),
      smoothstep: (x, e0 = 0, e1 = 1) => {
        const t = clamp01((x - e0) / (Math.max(1e-5, e1 - e0)));
        return t * t * (3 - 2 * t);
      }
    };

    function combineScores(arr) {
      if (!arr || arr.length === 0) return 0;
      let mult = 1;
      for (let i = 0; i < arr.length; i++) mult *= clamp01(arr[i]);
      const modFactor = 1 - (1 / arr.length);
      const makeUp = (1 - mult) * modFactor;
      return clamp01(mult + makeUp * mult);
    }
    function _combine2(a, b) {
      const mult = clamp01(a) * clamp01(b);
      return clamp01(mult + (1 - mult) * 0.5 * mult);
    }
    function _combine3(a, b, c) {
      const mult = clamp01(a) * clamp01(b) * clamp01(c);
      return clamp01(mult + (1 - mult) * (2 / 3) * mult);
    }

    const ACTION_META = {
      FLEE:           { color: '#f97316', label: 'FLEE' },
      FIGHT:          { color: '#ef4444', label: 'FIGHT' },
      PROTECT_FAMILY: { color: '#a855f7', label: 'PROTECT_FAMILY' },
      SEEK_COVER:     { color: '#3b82f6', label: 'SEEK_COVER' },
      CALL_POLICE:    { color: '#06b6d4', label: 'CALL_POLICE' },
      ASSIST_POLICE:  { color: '#22c55e', label: 'ASSIST_POLICE' },
      ROGUE_ATTACK:   { color: '#f43f5e', label: 'ROGUE_ATTACK' },
      PLAY:           { color: '#facc15', label: 'PLAY' },
      SOCIALIZE:      { color: '#14b8a6', label: 'SOCIALIZE' },
      LOOK_AROUND:    { color: '#818cf8', label: 'LOOK_AROUND' },
      PATROL:         { color: '#94a3b8', label: 'PATROL' }
    };

    // Per-unit Threat Memory: knows WHAT/WHO each threat is
    function recordThreat(u, sourceKind, x, z, opts = {}) {
      if (!u || u.dead) return;
      if (!u._threatLog) u._threatLog = [];
      const now = (typeof totT === 'number') ? totT : 0;
      // Update existing entry from same sourceKind if close in time
      let found = null;
      for (let i = 0; i < u._threatLog.length; i++) {
        const t = u._threatLog[i];
        if (t.kind === sourceKind && t.ref === (opts.ref || null)) { found = t; break; }
      }
      if (found) {
        found.x = x; found.z = z; found.ts = now;
        found.isDirectHit = found.isDirectHit || !!opts.isDirectHit;
        found.isGunfire = found.isGunfire || !!opts.isGunfire;
        found.isArmed = found.isArmed || !!opts.isArmed;
        found.isTank = !!opts.isTank;
        found.severity = Math.max(found.severity || 0, opts.severity || 0.5);
      } else {
        u._threatLog.push({
          kind: sourceKind,
          ref: opts.ref || null,
          x, z, ts: now,
          isDirectHit: !!opts.isDirectHit,
          isGunfire: !!opts.isGunfire,
          isArmed: !!opts.isArmed,
          isTank: !!opts.isTank,
          severity: opts.severity || 0.5
        });
        if (u._threatLog.length > 6) u._threatLog.shift();
      }
      // Record structured Long-Term Memory (non-omniscient: remembers event context, NOT live player pos)
      if (u && !u.dead) {
        const evtType = opts.eventType || (opts.isDirectHit ? 'attack' : (opts.isGunfire ? 'gunfire' : (opts.familyHarm ? 'family_harm' : 'crime')));
        const inVeh = !!(typeof state !== 'undefined' && state && state.inVehicle);
        const uxM = (u.ox !== undefined && u.ox !== null) ? u.ox : (u.x || 0);
        const uzM = (u.oz !== undefined && u.oz !== null) ? u.oz : (u.z || 0);
        const fdx = uxM - x, fdz = uzM - z, fd = Math.hypot(fdx, fdz) || 1;
        recordLongTermMemory(u, {
          attackerKind: sourceKind || 'unknown',
          eventType: evtType,
          areaX: x,
          areaZ: z,
          ts: now,
          wasInVehicle: opts.wasInVehicle !== undefined ? !!opts.wasInVehicle : inVeh,
          fleeDirX: opts.fleeDirX !== undefined ? opts.fleeDirX : (fdx / fd),
          fleeDirZ: opts.fleeDirZ !== undefined ? opts.fleeDirZ : (fdz / fd),
          reportedToPolice: !!opts.reportedToPolice,
          severity: opts.severity || 0.5,
          victimFamilyId: opts.victimFamilyId !== undefined ? opts.victimFamilyId : null,
          rumorAccuracy: opts.rumorAccuracy !== undefined ? opts.rumorAccuracy : 1.0,
          isRumor: !!opts.isRumor
        });
      }
      // Attack or gunfire in area overrides current path lock and locks a new farthest escape route
      if ((opts.isDirectHit || opts.isGunfire) && typeof triggerEscapePathLock === 'function') {
        const uxT = (u.ox !== undefined && u.ox !== null) ? u.ox : u.x;
        const uzT = (u.oz !== undefined && u.oz !== null) ? u.oz : u.z;
        if (typeof uxT === 'number' && typeof uzT === 'number' && !u.inVehicle) {
          triggerEscapePathLock(u, uxT, uzT, x, z, opts.isDirectHit ? 'attack' : 'gunfire', !!opts.isDirectHit);
        }
      }
    }

    function recordLongTermMemory(u, entry) {
      if (!u || !entry) return;
      if (!u._longTermMem) u._longTermMem = [];
      const now = (typeof totT === 'number') ? totT : (entry.ts || 0);
      pruneLongTermMemory(u, now);
      // Merge with close matching event to avoid flooding memory
      for (let i = 0; i < u._longTermMem.length; i++) {
        const m = u._longTermMem[i];
        if (m.attackerKind === entry.attackerKind && m.eventType === entry.eventType &&
            Math.hypot(m.areaX - entry.areaX, m.areaZ - entry.areaZ) < 16 && (now - m.ts) < 12) {
          m.areaX = (m.areaX + entry.areaX) * 0.5;
          m.areaZ = (m.areaZ + entry.areaZ) * 0.5;
          m.ts = Math.max(m.ts, entry.ts || now);
          m.severity = Math.max(m.severity || 0, entry.severity || 0.5);
          m.wasInVehicle = m.wasInVehicle || !!entry.wasInVehicle;
          m.reportedToPolice = m.reportedToPolice || !!entry.reportedToPolice;
          m.rumorAccuracy = Math.max(m.rumorAccuracy || 0.5, entry.rumorAccuracy || 0.5);
          return m;
        }
      }
      const saved = {
        id: 'ltm_' + Math.floor(now * 1000) + '_' + Math.floor(Math.random() * 9999),
        attackerKind: entry.attackerKind || 'unknown',
        eventType: entry.eventType || 'crime',
        areaX: entry.areaX,
        areaZ: entry.areaZ,
        ts: entry.ts !== undefined ? entry.ts : now,
        wasInVehicle: !!entry.wasInVehicle,
        fleeDirX: entry.fleeDirX || 0,
        fleeDirZ: entry.fleeDirZ || 0,
        reportedToPolice: !!entry.reportedToPolice,
        severity: clamp01(entry.severity !== undefined ? entry.severity : 0.5),
        victimFamilyId: entry.victimFamilyId !== undefined ? entry.victimFamilyId : null,
        rumorAccuracy: clamp01(entry.rumorAccuracy !== undefined ? entry.rumorAccuracy : 1.0),
        isRumor: !!entry.isRumor
      };
      u._longTermMem.push(saved);
      if (u._longTermMem.length > 8) u._longTermMem.shift();
      return saved;
    }

    function pruneLongTermMemory(u, now) {
      if (!u || !u._longTermMem) return;
      const emp = (u.empathy === undefined ? 5 : u.empathy);
      const temper = (u.temper === undefined ? 5 : u.temper);
      // Higher empathy/temper or family harm makes memories persist slightly longer
      const persMult = 0.75 + (emp / 10) * 0.25 + (temper / 10) * 0.25;
      for (let i = u._longTermMem.length - 1; i >= 0; i--) {
        const m = u._longTermMem[i];
        const famMult = (m.victimFamilyId != null && m.victimFamilyId === u.familyId) ? 1.5 : 1.0;
        const sevMult = 0.65 + (m.severity || 0.5) * 0.7;
        const ttl = CFG.longTermMemoryTtl * persMult * famMult * sevMult;
        if (now - m.ts > ttl) u._longTermMem.splice(i, 1);
      }
    }

    // Broadcast gunfire with explicit shooter attribution (police / barricade / soldier / player)
    function notifyGunfire(sx, sz, shooterKind, maxDist = CFG.gunfireHearRadius, ref = null) {
      for (let i = 0; i < npcs.length; i++) {
        const n = npcs[i];
        if (!n || n.dead) continue;
        const dd = Math.hypot(n.x - sx, n.z - sz);
        if (dd > maxDist) continue;
        initAiTraits(n, 'npc');
        recordThreat(n, shooterKind, sx, sz, {
          isGunfire: true,
          isArmed: true,
          severity: clamp01(1 - dd / (maxDist + 10)),
          ref
        });
      }
    }

    // Social Contagion: fleeing/panicked characters spread fear to nearby civs/children (no text bubbles)
    function spreadFearContagion(u, ux, uz, fearSource, strength = 0.72) {
      if (!u || !fearSource || (u._contagionCd || 0) > 0) return;
      u._contagionCd = CFG.contagionCooldown;
      const rad = CFG.contagionRadius * (u.isChild ? 1.15 : 1.0);
      for (let i = 0; i < npcs.length; i++) {
        const o = npcs[i];
        if (!o || o === u || o.dead) continue;
        const dd = Math.hypot(o.x - ux, o.z - uz);
        if (dd > rad) continue;
        initAiTraits(o, o.isChild ? 'child' : 'npc');
        const distFactor = clamp01(1 - dd / rad);
        const fearMult = o.fearMult || (o.isChild ? 1.45 : 1.0);
        const propagated = clamp01(strength * distFactor * fearMult);
        if (propagated > 0.25) {
          recordThreat(o, fearSource.kind || 'gunfire', fearSource.x, fearSource.z, {
            isGunfire: !!fearSource.isGunfire,
            isTank: !!fearSource.isTank,
            severity: propagated * 0.82
          });
        }
      }
    }

    function countNearbyChildren(unit, ux, uz, radius = CFG.childJoyPeerRadius) {
      let cnt = 0;
      for (let i = 0; i < npcs.length; i++) {
        const o = npcs[i];
        if (!o || o === unit || o.dead || !o.isChild) continue;
        if (Math.hypot(o.x - ux, o.z - uz) <= radius) cnt++;
      }
      return cnt;
    }

    // Dynamic child joy: boosted by other nearby children AND by running faster!
    function updateChildJoy(u, ux, uz, spd, hasThreat, dt) {
      if (!u.isChild) return 0;
      const peers = countNearbyChildren(u, ux, uz, CFG.childJoyPeerRadius);
      const peerBoost = Math.min(0.45, peers * 0.16);
      const speedBoost = clamp01((spd || 0) / 7.0) * 0.42;
      const targetJoy = hasThreat
        ? Math.max(0.05, 0.22 - (u._uaiPerception ? u._uaiPerception.fearScore * 0.2 : 0.1))
        : clamp01(0.32 + peerBoost + speedBoost);
      const rate = targetJoy > (u.joy || 0) ? 1.4 : 0.55;
      u.joy = clamp01((u.joy === undefined ? 0.5 : u.joy) + (targetJoy - (u.joy === undefined ? 0.5 : u.joy)) * Math.min(1, dt * rate));
      u._nearbyChildren = peers;
      return u.joy;
    }

    function getNearestPoliceOfficer(ux, uz, maxDist) {
      let best = null, bestD = maxDist;
      for (let i = 0; i < policeUnits.length; i++) {
        const p = policeUnits[i];
        if (!p || p.dead || !p.dismounted) continue;
        const dd = Math.hypot(p.ox - ux, p.oz - uz);
        if (dd < bestD) { bestD = dd; best = { kind: 'police', ref: p, x: p.ox, z: p.oz, dist: dd }; }
      }
      for (let i = 0; i < barricadeOfficers.length; i++) {
        const b = barricadeOfficers[i];
        if (!b || b.dead) continue;
        const dd = Math.hypot(b.x - ux, b.z - uz);
        if (dd < bestD) { bestD = dd; best = { kind: 'barricade', ref: b, x: b.x, z: b.z, dist: dd }; }
      }
      return best;
    }

    // Trust in shooter: normal civilians trust police/soldiers and won't attack them!
    function computeTrust(unit, shooterKind) {
      if (shooterKind === 'police' || shooterKind === 'barricade' || shooterKind === 'soldier') {
        const emp = unit.empathy === undefined ? 1 : unit.empathy;
        if (emp <= 0) return 0.1; // 0-empathy has near-zero institutional trust
        return clamp01(0.65 + (emp / 10) * 0.35);
      }
      return 0.0; // No trust in hostile player/unknown shooter
    }

    function findFamilyInDanger(unit, ux, uz, isPol, tx, tz) {
      if (!unit) return null;
      const baseEmp = (unit.empathy === undefined) ? 1 : unit.empathy;
      if (baseEmp <= 0) return null;
      if (unit.familyId == null) return null;
      let best = null, bestUrgency = 0;
      for (let i = 0; i < npcs.length; i++) {
        const o = npcs[i];
        if (!o || o === unit || o.familyId !== unit.familyId) continue;
        const dd = Math.hypot(o.x - ux, o.z - uz);
        if (dd > 32) continue;
        const effEmp = getEffectiveEmpathy(unit, o);
        if (effEmp <= 3) continue;
        const oThreatDist = Math.hypot(o.x - tx, o.z - tz);
        const oHurt = (o.hp !== undefined && o.maxHp) ? (1 - clamp01(o.hp / o.maxHp)) : 0;
        let urgency = 0;
        if (o.dead && !(unit._checkedIds && unit._checkedIds.has(o._uid))) {
          urgency = 0.95 * (1 - dd / 38);
        } else if (!o.dead && (oThreatDist < 22 || oHurt > 0.25 || o.state === 'FLEE' || o.state === 'FIGHT')) {
          urgency = clamp01(0.45 + 0.4 * (1 - oThreatDist / 26) + 0.35 * oHurt + (o.isChild ? 0.25 : 0));
        }
        if (urgency > bestUrgency) {
          bestUrgency = urgency;
          best = { ref: o, x: o.x, z: o.z, dist: dd, effEmp, urgency, isDead: !!o.dead };
        }
      }
      return best;
    }

    // Build full Reality Perception snapshot (Reality Perception)
    function assessReality(u, ux, uz, kind, d, los, hpRatio, dt) {
      const now = (typeof totT === 'number') ? totT : 0;
      const rp = getRealityPerception(u, ux, uz, kind === 'police');
      const baseEmp = u.empathy === undefined ? 1 : u.empathy;
      const fighterN = clamp01(((u.fighter || 5) - 1) / 9);
      const temperN = clamp01(((u.temper || 5) - 1) / 9);
      const empathyN = clamp01(baseEmp / 10);
      const playerArmed = !!(state.inVehicle || (WEAPONS[state.weaponIdx] && WEAPONS[state.weaponIdx].id !== 'fists'));
      const attackedByPlayerRecent = (now - (u._attackedByPlayerT || -999)) < 7.0;

      // Prune expired threats
      if (!u._threatLog) u._threatLog = [];
      for (let i = u._threatLog.length - 1; i >= 0; i--) {
        if (now - u._threatLog[i].ts > CFG.threatMemoryTtl) u._threatLog.splice(i, 1);
      }

      // Evaluate WHO I fear most (can be distant police gunfire OR player tank OR attacker!)
      let fearSource = null, fearScore = 0;
      for (let i = 0; i < u._threatLog.length; i++) {
        const t = u._threatLog[i];
        const td = Math.hypot(t.x - ux, t.z - uz);
        const recency = clamp01(1 - (now - t.ts) / CFG.threatMemoryTtl);
        const distFalloff = t.isGunfire ? Curves.smoothstep(68 - td, 0, 56) : Curves.smoothstep(45 - td, 0, 38);
        const trust = computeTrust(u, t.kind);
        // Gunfire causes fear even from trusted police, though slightly calmer than untrusted shooter
        const _fm = u.fearMult || (u.isChild ? 1.45 : 1.0);
        let f = (t.isTank ? 1.0 : (t.isGunfire ? 0.65 : 0.45)) * _fm * (1 - rp.cNorm * 0.55) * distFalloff * recency;
        if (t.isDirectHit && t.kind === 'player' && !t.isTank) f *= 0.72; // Direct punch triggers anger/fight more than distant gunfire
        if (trust > 0.7) f *= 0.85;
        if (f > fearScore) {
          fearScore = clamp01(f);
          fearSource = { kind: t.kind, x: t.x, z: t.z, dist: td, isGunfire: t.isGunfire, isTank: t.isTank, trust };
        }
      }

      // Also check player tank directly
      if (rp.facingTank && d < 52 && !state.dead) {
        const tankFear = clamp01(0.88 * Curves.smoothstep(55 - d, 0, 42) * (1 - rp.cNorm * 0.25));
        if (tankFear >= fearScore) {
          fearScore = tankFear;
          fearSource = { kind: 'tank', x: state.x, z: state.z, dist: d, isTank: true, isGunfire: false, trust: 0 };
        }
      }

      // Trust toward the dominant shooter/threat
      const shooterTrust = fearSource ? computeTrust(u, fearSource.kind) : (kind === 'npc' ? 0.8 : 0.5);

      // Should I strike FIRST (Pre-emptive strike)?
      let preemptiveScore = 0;
      if (kind === 'npc' && !state.dead && d < 22 && los) {
        const threatSignal = (playerArmed ? 0.55 : 0.2) + (state.wanted > 0 ? 0.3 : 0) + (attackedByPlayerRecent ? 0.45 : 0);
        const aggression = clamp01(fighterN * 0.45 + rp.cNorm * 0.35 + temperN * 0.30);
        preemptiveScore = _combine3(clamp01(threatSignal), aggression, Curves.smoothstep(24 - d, 0, 18));
        if (rp.facingTank) preemptiveScore *= 0.08;
      }

      // Check armed empathetic civilian helping police (armed empathetic civilian helping police)
      const nearCop = (kind === 'npc') ? getNearestPoliceOfficer(ux, uz, 48) : null;
      // Very rare civilian intervention in police work (typically 0-2 in the whole city):
      // Unarmed requires extreme courage/fighter/empathy + rare roll; armed gets a modest boost.
      const _hr = (u._heroHelperRoll === undefined) ? 1 : u._heroHelperRoll;
      const _baseC = u.courage || 5, _baseF = u.fighter || 5, _baseT = u.temper || 5;
      const _qualifiedHero = rp.isArmed
        ? (_baseC >= 8 && _baseF >= 7 && baseEmp >= 7 && _hr < 0.65)
        : (_baseC >= 9 && _baseF >= 9 && baseEmp >= 8 && _baseT >= 6 && _hr < 0.35);
      const canAssistPolice = (
        kind === 'npc' &&
        !u.isChild &&
        _qualifiedHero &&
        state.wanted > 0 &&
        !state.dead &&
        d < CFG.assistPoliceRadius &&
        los &&
        !!nearCop &&
        !rp.facingTank
      );

      // Rare rogue roll: 0 empathy + temper >= 8 + armed + passing police officer!
      u._rogueRollCd = Math.max(0, (u._rogueRollCd || 0) - dt);
      if (u._rogueTarget && (u._rogueTarget.ref.dead || Math.hypot((u._rogueTarget.kind === 'police' ? u._rogueTarget.ref.ox : u._rogueTarget.ref.x) - ux, (u._rogueTarget.kind === 'police' ? u._rogueTarget.ref.oz : u._rogueTarget.ref.z) - uz) > 36)) {
        u._rogueTarget = null;
      }
      if (kind === 'npc' && !u.isChild && !u._rogueTarget && baseEmp === 0 && (u.temper || 5) >= 8 && rp.isArmed && u._rogueRollCd <= 0) {
        const passCop = getNearestPoliceOfficer(ux, uz, CFG.rogueRadius);
        if (passCop) {
          u._rogueRollCd = CFG.rogueRollCooldown;
          if (Math.random() < CFG.rogueAttackChance) {
            u._rogueTarget = passCop;
            showToast('⚠️ Aggressive civilian drew a weapon on an officer!');
          }
        }
      }

      // Key distinction requested: distant police gunfire fear does NOT stop fighting back against player who punched me!
      const fearIsDistantOther = !!(fearSource && fearSource.kind !== 'player' && fearSource.kind !== 'tank' && fearSource.dist > 14);
      const canFightPlayerDespiteFear = attackedByPlayerRecent && !rp.facingTank && (fearIsDistantOther || !fearSource);

      return {
        rp, baseEmp, fighterN, temperN, empathyN,
        playerArmed, attackedByPlayerRecent,
        fearSource, fearScore, fearIsDistantOther,
        shooterTrust, preemptiveScore,
        canAssistPolice, nearCop,
        rogueTarget: u._rogueTarget,
        canFightPlayerDespiteFear
      };
    }

    function buildContext(u, ux, uz, kind, list, isPol, d, los, hpRatio, dt) {
      const reality = assessReality(u, ux, uz, kind, d, los, hpRatio, dt);
      const rp = reality.rp;
      const underFire = (u._underFire || 0) > 0;
      const suppressed = clamp01((u._suppressed || 0) / 5);
      const tx = (u._threatX !== null && u._threatX !== undefined) ? u._threatX : state.x;
      const tz = (u._threatZ !== null && u._threatZ !== undefined) ? u._threatZ : state.z;
      const nowT = (typeof totT === 'number') ? totT : 0;
      const civRemembersPlayer = (
        underFire ||
        reality.attackedByPlayerRecent ||
        (nowT - (u._sawPlayerShootT || -999)) < CFG.threatMemoryTtl ||
        (nowT - (u._sawCrimeT || -999)) < CFG.threatMemoryTtl
      );
      // Clear stale _sawCrime once the civilian forgets (player left/drove away)
      if (kind === 'npc' && u._sawCrime && (nowT - (u._sawCrimeT || -999)) >= CFG.threatMemoryTtl) {
        u._sawCrime = false;
      }
      const playerHostile = !state.dead && (
        kind === 'npc'
          ? (civRemembersPlayer || (rp.facingTank && d < 46 && los))
          : (state.wanted > 0 || underFire || (kind === 'soldier' && (baseAlerted || (typeof inBase !== 'undefined' && inBase))) || (los && d < 75))
      );
      const anyThreat = playerHostile || !!reality.fearSource || !!reality.rogueTarget;
      const famTarget = (kind === 'npc' && anyThreat) ? findFamilyInDanger(u, ux, uz, isPol, tx, tz) : null;
      const hasCover = !!(u._cover || (u._uaiCachedCover && u._uaiCachedCoverT > 0));
      return {
        u, ux, uz, kind, list, isPol, d, los, hpRatio: clamp01(hpRatio),
        tx, tz, rp, cNorm: rp.cNorm, fighterN: reality.fighterN, temperN: reality.temperN, empathyN: reality.empathyN,
        isArmed: rp.isArmed, facingTank: rp.facingTank, underFire, suppressed,
        playerHostile, anyThreat, famTarget, hasCover, reality,
        callReady: (u._callPoliceCd || 0) <= 0
      };
    }

    const Actions = [
      {
        id: 'FLEE',
        score(ctx) {
          if (!ctx.anyThreat) return 0;
          // If player directly punched me and fear is only distant police gunfire -> fight back instead of fleeing!
          if (ctx.reality.canFightPlayerDespiteFear && ctx.kind === 'npc') {
            return clamp01(0.18 + (1 - ctx.cNorm) * 0.25) * CFG.actionWeights.FLEE;
          }
          const fearFromMemory = ctx.reality.fearScore;
          const fearBase = clamp01((1 - ctx.cNorm) * 0.78 + (ctx.underFire ? 0.35 : 0) + (1 - ctx.hpRatio) * 0.45 + ctx.suppressed * 0.25);
          const fear = Math.max(fearFromMemory, ctx.playerHostile ? fearBase : fearFromMemory);
          const prox = ctx.reality.fearSource
            ? Curves.smoothstep(60 - ctx.reality.fearSource.dist, 0, 48)
            : Curves.smoothstep((ctx.kind === 'npc' ? 48 : 65) - ctx.d, 0, 42);
          let raw = _combine2(fear, Math.max(0.18, prox));
          if (ctx.facingTank) {
            raw = Math.max(raw, ctx.kind === 'soldier' ? 0.42 + (1 - ctx.cNorm) * 0.4 : 0.78 + (1 - ctx.cNorm) * 0.2);
          }
          if (ctx.kind === 'npc') raw = clamp01(raw * (ctx.isArmed ? 0.80 : 1.15));
          else if (ctx.kind === 'police') raw = clamp01(raw * (ctx.facingTank ? 1.05 : 0.52));
          else if (ctx.kind === 'barricade') raw = clamp01(raw * (ctx.facingTank ? 1.0 : 0.46));
          else if (ctx.kind === 'soldier') raw = clamp01(raw * (ctx.facingTank ? 0.92 : 0.34));
          return raw * CFG.actionWeights.FLEE;
        }
      },
      {
        id: 'FIGHT',
        score(ctx) {
          // Children almost never fight (unless cornered/low odds, still heavily penalized)
          if (ctx.u.isChild) return (ctx.reality.attackedByPlayerRecent && ctx.u.fighter >= 2 ? 0.14 : 0);
          // Never attack trusted police/soldiers just because they are firing nearby!
          if (ctx.kind === 'npc' && !ctx.reality.attackedByPlayerRecent && ctx.reality.fearSource && ctx.reality.shooterTrust >= 0.7) {
            return 0;
          }
          if (!ctx.playerHostile && !ctx.reality.canFightPlayerDespiteFear) return 0;
          const rangeOk = ctx.isArmed
            ? Curves.smoothstep(92 - ctx.d, 0, 55)
            : Curves.smoothstep(32 - ctx.d, 0, 26);
          const readiness = clamp01(ctx.fighterN * 0.55 + ctx.cNorm * 0.35 + ctx.temperN * 0.2 + ctx.reality.preemptiveScore * 0.28);
          const losBoost = ctx.los ? 1.0 : (ctx.kind === 'npc' ? 0.55 : 0.72);
          let raw = _combine3(readiness, Math.max(0.15, rangeOk), losBoost);
          // Player directly punched NPC -> strong fight-back drive even if distant gunfire caused fear
          if (ctx.reality.canFightPlayerDespiteFear && ctx.kind === 'npc') {
            raw = Math.max(raw, clamp01(0.56 + ctx.fighterN * 0.3 + ctx.temperN * 0.14));
          }
          if (ctx.facingTank) raw *= (ctx.kind === 'soldier' ? 0.52 : 0.16);
          if (ctx.kind === 'npc') {
            if (!ctx.isArmed && ctx.cNorm < 0.40 && !ctx.reality.canFightPlayerDespiteFear) raw *= 0.25;
            if (ctx.u.state === 'FIGHT') raw = Math.max(raw, 0.58 + ctx.fighterN * 0.22);
          } else {
            raw = clamp01(raw + 0.24 + (ctx.isArmed ? 0.08 : 0));
          }
          if (ctx.hpRatio < 0.25) raw *= 0.65;
          return raw * CFG.actionWeights.FIGHT;
        }
      },
      {
        id: 'ASSIST_POLICE',
        score(ctx) {
          if (!ctx.reality.canAssistPolice) return 0;
          const emp = clamp01(ctx.reality.baseEmp / 10);
          const brave = clamp01(0.4 + ctx.cNorm * 0.6);
          const distOk = Curves.smoothstep(CFG.assistPoliceRadius - ctx.d, 0, 40);
          return _combine3(emp, brave, distOk) * CFG.actionWeights.ASSIST_POLICE;
        }
      },
      {
        id: 'ROGUE_ATTACK',
        score(ctx) {
          if (ctx.kind !== 'npc' || !ctx.reality.rogueTarget) return 0;
          return clamp01(0.85 + ctx.temperN * 0.15) * CFG.actionWeights.ROGUE_ATTACK;
        }
      },
      {
        id: 'PROTECT_FAMILY',
        score(ctx) {
          if (!ctx.famTarget || ctx.empathyN <= 0) return 0;
          const empFactor = clamp01(ctx.famTarget.effEmp / 10);
          const urgency = ctx.famTarget.urgency;
          const courageHold = ctx.underFire ? (0.45 + ctx.cNorm * 0.55) : 1.0;
          let raw = _combine3(empFactor, urgency, courageHold);
          if (ctx.famTarget.isDead && ctx.famTarget.effEmp >= 5) raw = Math.max(raw, 0.72 * empFactor + 0.15);
          if (ctx.facingTank && ctx.cNorm < 0.6) raw *= 0.55;
          return raw * CFG.actionWeights.PROTECT_FAMILY;
        }
      },
      {
        id: 'SEEK_COVER',
        score(ctx) {
          if (!ctx.anyThreat) return 0;
          if (ctx.reality.canFightPlayerDespiteFear && ctx.kind === 'npc') return 0.12;
          const threatFire = (ctx.underFire ? 0.85 : 0) + ctx.suppressed * 0.45 + (1 - ctx.hpRatio) * 0.5 + (ctx.reality.fearSource && ctx.reality.fearSource.isGunfire ? 0.55 : 0) + (ctx.los && state.wanted >= 2 ? 0.35 : 0);
          if (threatFire <= 0.12) return 0;
          const need = clamp01(threatFire);
          const rangeFactor = ctx.isArmed ? Curves.smoothstep(95 - ctx.d, 0, 50) : Curves.smoothstep(55 - ctx.d, 0, 40);
          let raw = _combine2(need, Math.max(0.25, rangeFactor));
          if (ctx.hasCover) raw = clamp01(raw + 0.10);
          if (ctx.kind === 'npc' && ctx.underFire) raw = clamp01(raw * 0.92);
          if (ctx.kind !== 'npc' && (ctx.underFire || ctx.suppressed > 0.35)) raw = clamp01(raw + 0.18);
          return raw * CFG.actionWeights.SEEK_COVER;
        }
      },
      {
        id: 'CALL_POLICE',
        score(ctx) {
          if (!ctx.playerHostile || !ctx.callReady || ctx.hpRatio < 0.2) return 0;
          if (ctx.reality.canFightPlayerDespiteFear && ctx.kind === 'npc') return 0;
          if (ctx.d < 7.5 && ctx.kind === 'npc') return 0;
          let needCall = 0;
          if (ctx.kind === 'npc') {
            if (state.wanted >= 2 || ctx.u.isChild) return 0;
            if (!ctx.u._sawCrime && !ctx.los && !ctx.underFire && !(ctx.reality.fearSource && ctx.reality.fearSource.isGunfire)) return 0;
            needCall = state.wanted === 0 ? 0.95 : 0.55;
          } else if (ctx.kind === 'police' || ctx.kind === 'barricade') {
            if (state.wanted >= 2) return 0; // Fleeing from police never raises wanted above 2 stars!
            needCall = 0.58;
          } else if (ctx.kind === 'soldier') {
            needCall = !baseAlerted ? 0.90 : (state.wanted < 4 && ctx.suppressed > 0.45 ? 0.55 : 0.18);
          }
          const safeDist = Curves.smoothstep(ctx.d, 6, 22);
          const calmEnough = ctx.underFire ? 0.45 : 0.95;
          let raw = _combine3(needCall, safeDist, calmEnough);
          if (ctx.kind === 'npc' && ctx.cNorm < 0.35 && ctx.d < 16) raw *= 0.55;
          return raw * CFG.actionWeights.CALL_POLICE;
        }
      },
      {
        id: 'PLAY',
        score(ctx) {
          if (!ctx.u.isChild || ctx.anyThreat) return 0;
          const j = (ctx.u.joy === undefined ? 0.5 : ctx.u.joy);
          const peerBonus = Math.min(0.35, (ctx.u._nearbyChildren || 0) * 0.18);
          return clamp01(j * 0.72 + peerBonus) * CFG.actionWeights.PLAY;
        }
      },
      {
        id: 'SOCIALIZE',
        score(ctx) {
          if (ctx.anyThreat || ctx.kind !== 'npc') return 0;
          if ((ctx.u._socialTimer || 0) > 0) return 0.72 * CFG.actionWeights.SOCIALIZE;
          if ((ctx.u._socialCd || 0) > 0) return 0;
          const empBonus = ((ctx.u.empathy === undefined ? 5 : ctx.u.empathy) / 10) * 0.16;
          const hasNews = !!(ctx.u._longTermMem && ctx.u._longTermMem.length > 0);
          let best = 0;
          const _rsR2 = CFG.rumorShareRadius * CFG.rumorShareRadius;
          for (let i = 0; i < npcs.length; i++) {
            const o = npcs[i];
            if (!o || o === ctx.u || o.dead || o.state === 'FLEE' || o.state === 'FIGHT' || o.state === 'SEEK_COVER') continue;
            const _sdx = o.x - ctx.ux, _sdz = o.z - ctx.uz;
            if (_sdx * _sdx + _sdz * _sdz < _rsR2) {
              const isFam = (ctx.u.familyId != null && o.familyId === ctx.u.familyId);
              const famBoost = isFam ? 0.26 : 0;
              const newsBoost = hasNews ? 0.12 : 0;
              const s = clamp01(0.56 + famBoost + empBonus + newsBoost);
              if (s > best) best = s;
            }
          }
          return best * CFG.actionWeights.SOCIALIZE;
        }
      },
      {
        id: 'LOOK_AROUND',
        score(ctx) {
          if (ctx.anyThreat || ctx.kind !== 'npc' || ctx.u.isChild) return 0;
          if ((ctx.u._lookTimer || 0) > 0) return 0.68 * CFG.actionWeights.LOOK_AROUND;
          if ((ctx.u._lookCd || 0) > 0) return 0;
          return 0.55 * CFG.actionWeights.LOOK_AROUND;
        }
      },
      {
        id: 'PATROL',
        score(ctx) {
          if (!ctx.anyThreat) return CFG.actionWeights.PATROL + 0.35;
          return CFG.actionWeights.PATROL * 0.4;
        }
      }
    ];

    function evaluateUnit(u, ux, uz, kind, list, isPol, d, los, hpRatio, dt) {
      if (!u || !CFG.enabled) return 'PATROL';
      initAiTraits(u, kind);
      u._callPoliceCd = Math.max(0, (u._callPoliceCd || 0) - dt);
      u._shootCd = Math.max(0, (u._shootCd || 0) - dt);
      u._contagionCd = Math.max(0, (u._contagionCd || 0) - dt);
      u._socialCd = Math.max(0, (u._socialCd || 0) - dt);
      u._lookCd = Math.max(0, (u._lookCd || 0) - dt);
      if (los && !state.dead) { u._lkpX = state.x; u._lkpZ = state.z; u._lkpT = (typeof totT === 'number') ? totT : 0; }
      if (u._uaiCachedCoverT > 0) u._uaiCachedCoverT = Math.max(0, u._uaiCachedCoverT - dt);
      u._uaiHoldT = Math.max(0, (u._uaiHoldT || 0) - dt);
      if (u._uaiTimer === undefined) {
        u._uaiTimer = ((u._uid || 0) % 7) * (CFG.evalInterval / 7);
        u._uaiAction = 'PATROL';
        u._uaiScore = 0.5;
        u._uaiScores = {};
        u._uaiTop3 = [];
      }
      u._uaiRole = kind;
      u._uaiTimer -= dt;
      if (u._uaiTimer > 0 && u._uaiAction) {
        return u._uaiAction;
      }
      u._uaiTimer = CFG.evalInterval;

      const ctx = buildContext(u, ux, uz, kind, list, isPol, d, los, hpRatio, dt);
      const scores = u._uaiScores || (u._uaiScores = {});
      let bestId = 'PATROL', bestScore = -1;
      let t1Id = 'PATROL', t1S = -1, t2Id = '', t2S = -1, t3Id = '', t3S = -1;

      for (let i = 0; i < Actions.length; i++) {
        const act = Actions[i];
        let s = clamp01(act.score(ctx));
        if (act.id === u._uaiAction && s > 0.05) {
          s = clamp01(s + CFG.inertiaBonus);
        }
        scores[act.id] = s;
        if (s > bestScore) { bestScore = s; bestId = act.id; }
        if (s > t1S) {
          t3Id = t2Id; t3S = t2S;
          t2Id = t1Id; t2S = t1S;
          t1Id = act.id; t1S = s;
        } else if (s > t2S) {
          t3Id = t2Id; t3S = t2S;
          t2Id = act.id; t2S = s;
        } else if (s > t3S) {
          t3Id = act.id; t3S = s;
        }
      }

      const curScore = scores[u._uaiAction] || 0;
      const isEmergency =
        (bestId === 'FLEE' && ctx.facingTank) ||
        (bestId === 'ROGUE_ATTACK') ||
        (bestId === 'FIGHT' && ctx.reality.canFightPlayerDespiteFear) ||
        (bestId === 'SEEK_COVER' && ctx.underFire && bestScore > curScore + 0.2);
      if (u._uaiAction && bestId !== u._uaiAction && u._uaiHoldT > 0 && !isEmergency && bestScore < curScore + 0.16) {
        bestId = u._uaiAction;
        bestScore = curScore;
      } else if (bestId !== u._uaiAction) {
        u._uaiHoldT = CFG.minHoldTime;
      }

      u._uaiAction = bestId;
      u._uaiScore = bestScore;
      let top3 = u._uaiTop3;
      if (!top3 || top3.length !== 3) {
        top3 = u._uaiTop3 = [{ id: '', score: 0 }, { id: '', score: 0 }, { id: '', score: 0 }];
      }
      top3[0].id = t1Id; top3[0].score = t1S;
      top3[1].id = t2Id; top3[1].score = t2S;
      top3[2].id = t3Id; top3[2].score = t3S;
      u._uaiFamTarget = ctx.famTarget;
      u._fearSource = ctx.reality.fearSource;
      let perc = u._uaiPerception;
      if (!perc) perc = u._uaiPerception = {};
      perc.fearKind = ctx.reality.fearSource ? ctx.reality.fearSource.kind.toUpperCase() : 'NONE';
      perc.fearScore = ctx.reality.fearScore;
      perc.trust = ctx.reality.shooterTrust;
      perc.preemptive = ctx.reality.preemptiveScore;
      perc.armed = ctx.isArmed;
      perc.target = bestId === 'ROGUE_ATTACK' ? 'POL' : (bestId === 'ASSIST_POLICE' ? 'PLR' : (bestId === 'FIGHT' ? 'PLR' : '-'));
      return bestId;
    }

    // =====================================================================
    // CRIME, WITNESS, 5s DISPATCH DELAY & LKP POLICE INVESTIGATION SYSTEM
    // No omniscient reactions: only direct LOS witnesses or gunfire hearers react!
    // =====================================================================
    // =====================================================================
    // POLICE RADIO DISPATCH SYSTEM (Realistic Delay, Decay & No Wallhack!)
    // =====================================================================
    let _lastRadioUiT = -999;
    function pushRadioFeed(msg, kind = 'info') {
      return; // Police radio popup messages disabled
      if (typeof document === 'undefined') return;
      const now = (typeof totT === 'number') ? totT : 0;
      if (now - _lastRadioUiT < (CFG.radio ? CFG.radio.uiCooldownSec : 2.4) && kind !== 'urgent') return;
      _lastRadioUiT = now;
      const el = document.getElementById('policeRadioFeed');
      if (!el) return;
      const div = document.createElement('div');
      div.className = 'radio-msg ' + kind;
      div.textContent = '📻 ' + msg;
      el.appendChild(div);
      while (el.children.length > 3) el.removeChild(el.firstChild);
      setTimeout(() => { div.classList.add('show'); }, 16);
      setTimeout(() => {
        div.classList.remove('show');
        setTimeout(() => { if (div.parentNode) div.parentNode.removeChild(div); }, 260);
      }, 4200);
    }

    const PoliceRadioSystem = window.PoliceRadioSystem = {
      units: new Map(),      // unitId -> { id, callsign, unit, kind }
      reports: [],           // active & recent reports
      deliveries: [],        // delayed per-unit radio delivery queue
      _nextReportId: 1,
      _nextUnitIdx: 1,
      _lastUnitReportKey: {}, // dedupeKey -> ts

      ensureUnitRegistered(u, kind = 'patrol') {
        if (!u) return null;
        if (!u._radioId) {
          const n = this._nextUnitIdx++;
          const numStr = n < 10 ? ('0' + n) : String(n);
          u._radioId = (kind === 'barricade' ? 'BAR_' : 'PAT_') + numStr;
          u._callsign = (kind === 'barricade' ? 'Roadblock ' : 'Unit ') + numStr;
          u._hasVisual = false;
          u._lastSeenX = null; u._lastSeenZ = null; u._lastSeenT = -999;
          u._lastSeenDirX = 0; u._lastSeenDirZ = 0; u._lastSeenSpeed = 0;
          u._radioOrder = null;
          u._radioArrivedReported = false;
          u._searchSectorAngle = ((n * 2.39996) % (Math.PI * 2));
          u._tacticalRole = ['pursue', 'intercept', 'flank'][(n - 1) % 3];
        }
        if (!this.units.has(u._radioId)) {
          this.units.set(u._radioId, { id: u._radioId, callsign: u._callsign, unit: u, kind });
        }
        return u._radioId;
      },

      getUnitPos(u) {
        if (!u) return { x: 0, z: 0 };
        if (u.dismounted) return { x: u.ox || 0, z: u.oz || 0 };
        if (u.carObj) return { x: u.carObj.x || 0, z: u.carObj.z || 0 };
        return { x: u.x || 0, z: u.z || 0 };
      },

      _directionLabelHe(dx, dz) {
        if (Math.hypot(dx, dz) < 0.15) return '';
        if (Math.abs(dx) > Math.abs(dz)) return dx > 0 ? 'East' : 'West';
        return dz > 0 ? 'South' : 'North';
      },

      broadcastReport(reporter, type, x, z, opts = {}) {
        const now = (typeof totT === 'number') ? totT : 0;
        const rcfg = CFG.radio;
        const repId = reporter ? this.ensureUnitRegistered(reporter, opts.reporterKind || 'patrol') : 'DISPATCH';
        const callsign = (reporter && reporter._callsign) ? reporter._callsign : 'Dispatch';

        // Duplicate prevention
        const dKey = repId + ':' + type;
        const lastEntry = this._lastUnitReportKey[dKey];
        if (lastEntry && (now - lastEntry.ts) < rcfg.dedupeWindowSec &&
            Math.hypot(lastEntry.x - x, lastEntry.z - z) < rcfg.dedupeDistM && !opts.force) {
          return null;
        }
        this._lastUnitReportKey[dKey] = { ts: now, x, z };

        const urgency = (type === 'backup_request' || type === 'visual_contact') ? 2 : (type === 'suspect_direction' ? 1 : 0);
        const dirX = opts.dirX || 0, dirZ = opts.dirZ || 0, estSpeed = opts.estSpeed || 0;
        const report = {
          id: 'RPT_' + (this._nextReportId++),
          type, // 'visual_contact' | 'lost_visual' | 'suspect_direction' | 'backup_request' | 'search_area'
          reporterId: repId,
          callsign,
          x, z,
          dirX, dirZ, estSpeed,
          eventId: opts.eventId || null,
          sentAt: now,
          receivedAt: null,
          status: 'new', // 'new' | 'received' | 'handling' | 'expired'
          reliability: 1.0,
          searchRadius: rcfg.baseSearchRadius,
          urgency
        };
        this.reports.push(report);
        if (this.reports.length > 24) this.reports.shift();

        // Emit subtle Hebrew radio message
        if (!opts.silent) {
          if (type === 'visual_contact') {
            pushRadioFeed(`${callsign}: ${opts.reacquired ? 'Visual reacquired!' : 'Suspect spotted!'}`, 'urgent');
          } else if (type === 'lost_visual') {
            pushRadioFeed(`${callsign}: Lost visual, sending last known location.`, 'search');
          } else if (type === 'suspect_direction') {
            const dName = this._directionLabelHe(dirX, dirZ);
            if (dName) pushRadioFeed(`${callsign}: Suspect fleeing ${dName}.`, 'urgent');
          } else if (type === 'backup_request') {
            pushRadioFeed(`Dispatch: ${callsign} requesting backup, units en route.`, 'dispatch');
          } else if (type === 'search_area') {
            pushRadioFeed(`Dispatch: Sweeping last reported area.`, 'dispatch');
          }
        }

        // Queue delayed deliveries to all OTHER active units based on distance + radio load + urgency
        const activeLoad = this.deliveries.length;
        const rPos = reporter ? this.getUnitPos(reporter) : { x, z };
        const queueCap = rcfg.maxQueueSize;
        const targets = [];
        if (typeof policeUnits !== 'undefined') {
          for (let i = 0; i < policeUnits.length; i++) {
            const p = policeUnits[i];
            if (p && !p.dead && p !== reporter) targets.push({ u: p, kind: 'patrol' });
          }
        }
        if (typeof barricadeOfficers !== 'undefined') {
          for (let i = 0; i < barricadeOfficers.length; i++) {
            const b = barricadeOfficers[i];
            if (b && !b.dead && b !== reporter) targets.push({ u: b, kind: 'barricade' });
          }
        }
        for (let i = 0; i < targets.length; i++) {
          const tgt = targets[i];
          const tid = this.ensureUnitRegistered(tgt.u, tgt.kind);
          const tPos = this.getUnitPos(tgt.u);
          const dist = Math.hypot(tPos.x - rPos.x, tPos.z - rPos.z);
          const urgencyMult = urgency === 2 ? 0.55 : (urgency === 1 ? 0.8 : 1.0);
          const delay = Math.max(0.15, (rcfg.baseDelaySec + (dist / 100) * rcfg.delayPer100m + Math.min(2.0, activeLoad * rcfg.queueLoadPenalty)) * urgencyMult);
          if (this.deliveries.length >= queueCap && urgency < 2) continue;
          this.deliveries.push({
            report,
            targetId: tid,
            targetUnit: tgt.u,
            deliverAt: now + delay,
            urgency
          });
        }
        // Sort urgent transmissions to front of queue
        this.deliveries.sort((a, b) => (b.urgency - a.urgency) || (a.deliverAt - b.deliverAt));
        return report;
      },

      getReliability(report, now) {
        if (!report) return 0;
        const age = Math.max(0, now - report.sentAt);
        return clamp01(1 - age / CFG.radio.reportTtlSec);
      },

      getSearchRadius(report, now) {
        if (!report) return CFG.radio.baseSearchRadius;
        const age = Math.max(0, now - report.sentAt);
        return Math.min(CFG.radio.maxSearchRadius, CFG.radio.baseSearchRadius + age * CFG.radio.searchExpandRate);
      },

      tick(dt) {
        if (!this.deliveries.length && !this.reports.length) return;
        const now = (typeof totT === 'number') ? totT : 0;
        const rcfg = CFG.radio;

        // 1. Deliver queued radio transmissions when their delay expires
        for (let i = this.deliveries.length - 1; i >= 0; i--) {
          const d = this.deliveries[i];
          if (now >= d.deliverAt) {
            const u = d.targetUnit;
            const r = d.report;
            if (u && !u.dead && r.status !== 'expired') {
              const rel = this.getReliability(r, now);
              if (rel >= rcfg.minReliability) {
                const cur = u._radioOrder;
                const shouldReplace = !cur || cur.status === 'expired' || r.sentAt > cur.sentAt || (r.urgency > (cur.urgency || 0) && (now - cur.sentAt) < 4.0);
                if (shouldReplace) {
                  r.status = 'received';
                  r.receivedAt = r.receivedAt || now;
                  u._radioOrder = {
                    reportId: r.id,
                    type: r.type,
                    x: r.x, z: r.z,
                    dirX: r.dirX, dirZ: r.dirZ, estSpeed: r.estSpeed,
                    sentAt: r.sentAt,
                    receivedAt: now,
                    urgency: r.urgency,
                    status: 'handling',
                    reporterId: r.reporterId
                  };
                  u._radioArrivedReported = false;
                }
              }
            }
            this.deliveries.splice(i, 1);
          }
        }

        // 2. Decay reliability & expire old reports
        for (let i = this.reports.length - 1; i >= 0; i--) {
          const r = this.reports[i];
          const age = now - r.sentAt;
          r.reliability = this.getReliability(r, now);
          r.searchRadius = this.getSearchRadius(r, now);
          if (age >= rcfg.reportTtlSec) {
            r.status = 'expired';
            this.reports.splice(i, 1);
          }
        }

        // 3. Expire stale unit radio orders
        this.units.forEach(entry => {
          const u = entry.unit;
          if (!u || !u._radioOrder) return;
          if (now - u._radioOrder.sentAt >= rcfg.reportTtlSec) {
            u._radioOrder.status = 'expired';
            u._radioOrder = null;
          }
        });

        // 4. Prune dedupe table periodically
        const keys = Object.keys(this._lastUnitReportKey);
        if (keys.length > 48) {
          for (let i = 0; i < keys.length; i++) {
            if (now - this._lastUnitReportKey[keys[i]].ts > rcfg.reportTtlSec) {
              delete this._lastUnitReportKey[keys[i]];
            }
          }
        }
      },

      getUnitTarget(unit) {
        const now = (typeof totT === 'number') ? totT : 0;
        const rcfg = CFG.radio;
        if (unit) {
          this.ensureUnitRegistered(unit);
          // Personal direct LOS ONLY (NO global wallhack!)
          if (unit._hasVisual && (now - (unit._lastSeenT || -999)) < rcfg.visualFreshSec) {
            return {
              x: unit._lastSeenX,
              z: unit._lastSeenZ,
              dirX: unit._lastSeenDirX || 0,
              dirZ: unit._lastSeenDirZ || 0,
              estSpeed: unit._lastSeenSpeed || 0,
              hasVisual: true,
              searching: false,
              reliability: 1.0,
              searchRadius: 0,
              source: 'visual'
            };
          }
          // Personal last-seen spot immediately after losing visual
          if (unit._lastSeenX !== null && (now - (unit._lastSeenT || -999)) < rcfg.reportTtlSec) {
            const age = Math.max(0, now - unit._lastSeenT);
            const rel = clamp01(1 - age / rcfg.reportTtlSec);
            const dirRel = clamp01(1 - age / rcfg.directionDecaySec);
            const rOrd = unit._radioOrder;
            // If another unit sent a NEWER radio report than our own LKP, follow the newer radio report!
            if (!rOrd || unit._lastSeenT >= rOrd.sentAt) {
              return {
                x: unit._lastSeenX,
                z: unit._lastSeenZ,
                dirX: (unit._lastSeenDirX || 0) * dirRel,
                dirZ: (unit._lastSeenDirZ || 0) * dirRel,
                estSpeed: (unit._lastSeenSpeed || 0) * dirRel,
                hasVisual: false,
                searching: true,
                reliability: rel,
                searchRadius: Math.min(rcfg.maxSearchRadius, rcfg.baseSearchRadius + age * rcfg.searchExpandRate),
                source: 'own_lkp'
              };
            }
          }
          // Radio report received by this unit (delayed, decaying LKP)
          if (unit._radioOrder && unit._radioOrder.status !== 'expired') {
            const ro = unit._radioOrder;
            const age = Math.max(0, now - ro.sentAt);
            const rel = clamp01(1 - age / rcfg.reportTtlSec);
            const dirRel = clamp01(1 - age / rcfg.directionDecaySec);
            return {
              x: ro.x,
              z: ro.z,
              dirX: (ro.dirX || 0) * dirRel,
              dirZ: (ro.dirZ || 0) * dirRel,
              estSpeed: (ro.estSpeed || 0) * dirRel,
              hasVisual: false,
              searching: true,
              reliability: rel,
              searchRadius: Math.min(rcfg.maxSearchRadius, rcfg.baseSearchRadius + age * rcfg.searchExpandRate),
              source: 'radio'
            };
          }
        }
        // Fallback when no unit passed or no report exists: only return CrimeSystem LKP, NEVER live state.x/state.z!
        if (CrimeSystem.active) {
          const age = Math.max(0, now - (CrimeSystem.lastReportT || now));
          const rel = clamp01(1 - age / rcfg.reportTtlSec);
          return {
            x: CrimeSystem.reportedX,
            z: CrimeSystem.reportedZ,
            dirX: 0, dirZ: 0, estSpeed: 0,
            hasVisual: false,
            searching: true,
            reliability: rel,
            searchRadius: Math.min(rcfg.maxSearchRadius, rcfg.baseSearchRadius + age * rcfg.searchExpandRate),
            source: 'dispatch_lkp'
          };
        }
        return { x: CrimeSystem.reportedX || 0, z: CrimeSystem.reportedZ || 0, hasVisual: false, searching: false, reliability: 0, searchRadius: 0, source: 'none' };
      }
    };

    const CrimeSystem = {
      active: false,
      reportedX: 0,
      reportedZ: 0,
      lastReportT: -999,
      lastPoliceSeenT: -999,
      lastTipToastT: -999,
      dispatchQueue: [], // [{ x, z, pts, timer, kind, label }]
      seenCrimeEvents: new Map(), // eventId -> { id, kind, x, z, ts, pts, wantedApplied, witnesses }
      _nextEventId: 1,
      searchMode: false,

      _createCrimeEvent(cx, cz, kind, pts) {
        const now = (typeof totT === 'number') ? totT : 0;
        const id = 'EVT_' + (this._nextEventId++) + '_' + Math.floor(now * 10);
        const evt = { id, kind, x: cx, z: cz, ts: now, pts: pts || 1, wantedApplied: false, witnesses: [] };
        this.seenCrimeEvents.set(id, evt);
        // Prune old crime events (>60s)
        if (this.seenCrimeEvents.size > 48) {
          this.seenCrimeEvents.forEach((v, k) => {
            if (now - v.ts > 60) this.seenCrimeEvents.delete(k);
          });
        }
        return evt;
      },

      // Check who actually saw a crime (alley punch, assault, etc.) with direct LOS
      // Deduplicates Wanted level per unique Event ID!
      emitWitnessableCrime(cx, cz, kind = 'melee', pts = 1) {
        const evt = this._createCrimeEvent(cx, cz, kind, pts);
        let sawAny = false;
        const applyWantedOnce = () => {
          if (!evt.wantedApplied) {
            evt.wantedApplied = true;
            addWanted(pts, true);
          }
        };
        // 1. Police/Barricade officers with direct LOS react immediately (wanted added ONLY ONCE per event!)
        for (let i = 0; i < policeUnits.length; i++) {
          const p = policeUnits[i];
          if (!p || p.dead) continue;
          const px = p.dismounted ? p.ox : (p.carObj ? p.carObj.x : 0);
          const pz = p.dismounted ? p.oz : (p.carObj ? p.carObj.z : 0);
          if (Math.hypot(px - cx, pz - cz) <= 52 && hasLineOfSight(px, pz, cx, cz, 1.35)) {
            this.notifyPoliceVisual(cx, cz, p, { eventId: evt.id });
            applyWantedOnce();
            evt.witnesses.push({ kind: 'police', id: p._radioId || i });
            sawAny = true;
          }
        }
        for (let i = 0; i < barricadeOfficers.length; i++) {
          const b = barricadeOfficers[i];
          if (!b || b.dead) continue;
          if (Math.hypot(b.x - cx, b.z - cz) <= 52 && hasLineOfSight(b.x, b.z, cx, cz, 1.35)) {
            this.notifyPoliceVisual(cx, cz, b, { eventId: evt.id, reporterKind: 'barricade' });
            applyWantedOnce();
            evt.witnesses.push({ kind: 'barricade', id: b._radioId || i });
            sawAny = true;
          }
        }
        // 2. Civilians within witnessLosRange with direct LOS (NOT through walls!)
        for (let i = 0; i < npcs.length; i++) {
          const n = npcs[i];
          if (!n || n.dead) continue;
          const dd = Math.hypot(n.x - cx, n.z - cz);
          if (dd > CFG.witnessLosRange) continue;
          if (!hasLineOfSight(n.x, n.z, cx, cz, 1.35)) continue;
          initAiTraits(n, n.isChild ? 'child' : 'npc');
          n._sawCrime = true;
          n._sawCrimeX = cx; n._sawCrimeZ = cz;
          n._sawCrimeT = (typeof totT === 'number') ? totT : 0;
          n._sawPlayerShootT = (typeof totT === 'number') ? totT : 0;
          recordThreat(n, 'player', cx, cz, { isDirectHit: false, severity: 0.72, eventType: kind });
          evt.witnesses.push({ kind: 'npc', id: n.id || i });
          sawAny = true;
        }
        return sawAny;
      },

      queueReport(x, z, pts, label, kind = 'npc') {
        if (this.dispatchQueue.length >= 2) return;
        this.reportedX = x;
        this.reportedZ = z;
        this.lastReportT = (typeof totT === 'number') ? totT : 0;
        this.dispatchQueue.push({ x, z, pts: pts || 1, timer: CFG.dispatchDelaySec, label, kind });
        showToast('📱 ' + (label || 'Eyewitness') + ' reported to police! (Units in 5s)');
      },

      notifyPoliceVisual(px, pz, reporterUnit = null, opts = {}) {
        const now = (typeof totT === 'number') ? totT : 0;
        this.active = true;
        this.reportedX = px;
        this.reportedZ = pz;
        this.searchMode = false;
        this.lastPoliceSeenT = now;

        // Per-unit vision state (NO global wallhack for non-seeing units!)
        if (reporterUnit) {
          PoliceRadioSystem.ensureUnitRegistered(reporterUnit, opts.reporterKind || 'patrol');
          const wasSeeing = !!reporterUnit._hasVisual && (now - (reporterUnit._lastSeenT || -999)) < CFG.radio.visualFreshSec;
          const prevX = reporterUnit._lastSeenX, prevZ = reporterUnit._lastSeenZ, prevT = reporterUnit._lastSeenT || now;
          const dtSeen = Math.max(0.05, now - prevT);
          let dirX = 0, dirZ = 0, estSpeed = 0;
          if (typeof state !== 'undefined' && state && state.inVehicle) {
            const vx = state.inVehicle.vx || 0, vz = state.inVehicle.vz || 0;
            estSpeed = Math.hypot(vx, vz);
            if (estSpeed > 0.5) { dirX = vx / estSpeed; dirZ = vz / estSpeed; }
          } else if (prevX !== null && prevZ !== null && dtSeen < 2.5) {
            const mvx = (px - prevX) / dtSeen, mvz = (pz - prevZ) / dtSeen;
            estSpeed = Math.hypot(mvx, mvz);
            if (estSpeed > 0.5) { dirX = mvx / estSpeed; dirZ = mvz / estSpeed; }
          }
          reporterUnit._hasVisual = true;
          reporterUnit._lastSeenX = px;
          reporterUnit._lastSeenZ = pz;
          reporterUnit._lastSeenT = now;
          reporterUnit._lastSeenDirX = dirX;
          reporterUnit._lastSeenDirZ = dirZ;
          reporterUnit._lastSeenSpeed = estSpeed;
          reporterUnit._radioArrivedReported = false;

          // Broadcast over radio (with realistic delay to other units!)
          PoliceRadioSystem.broadcastReport(reporterUnit, 'visual_contact', px, pz, {
            dirX, dirZ, estSpeed,
            reacquired: !wasSeeing && (now - (reporterUnit._lastLostVisT || -999)) < 30,
            eventId: opts.eventId || null,
            reporterKind: opts.reporterKind || 'patrol'
          });
          if (estSpeed > 7.5) {
            PoliceRadioSystem.broadcastReport(reporterUnit, 'suspect_direction', px, pz, {
              dirX, dirZ, estSpeed,
              reporterKind: opts.reporterKind || 'patrol'
            });
          }
        }
      },

      notifyPoliceLostVisual(reporterUnit, opts = {}) {
        if (!reporterUnit || !reporterUnit._hasVisual) return;
        const now = (typeof totT === 'number') ? totT : 0;
        reporterUnit._hasVisual = false;
        reporterUnit._lastLostVisT = now;
        const lx = reporterUnit._lastSeenX !== null ? reporterUnit._lastSeenX : this.reportedX;
        const lz = reporterUnit._lastSeenZ !== null ? reporterUnit._lastSeenZ : this.reportedZ;
        PoliceRadioSystem.broadcastReport(reporterUnit, 'lost_visual', lx, lz, {
          dirX: reporterUnit._lastSeenDirX || 0,
          dirZ: reporterUnit._lastSeenDirZ || 0,
          estSpeed: reporterUnit._lastSeenSpeed || 0,
          reporterKind: opts.reporterKind || 'patrol'
        });
      },

      notifyPoliceDeath(dx, dz) {
        this.active = true;
        this.reportedX = dx;
        this.reportedZ = dz;
        this.searchMode = true;
        this.lastPoliceSeenT = -999; // clear live visual so incoming reinforcements must search LKP!
        PoliceRadioSystem.broadcastReport(null, 'backup_request', dx, dz, { force: true });
      },

      hasPoliceVisualNow(unit = null) {
        const now = (typeof totT === 'number') ? totT : 0;
        if (unit) {
          return !!unit._hasVisual && (now - (unit._lastSeenT || -999)) < CFG.radio.visualFreshSec;
        }
        return (now - this.lastPoliceSeenT) < CFG.radio.visualFreshSec;
      },

      getPoliceTarget(unit = null) {
        return PoliceRadioSystem.getUnitTarget(unit);
      },

      tick(dt) {
        const now = (typeof totT === 'number') ? totT : 0;
        PoliceRadioSystem.tick(dt);

        // 1. Process 5-second dispatch delay queue
        for (let i = this.dispatchQueue.length - 1; i >= 0; i--) {
          const r = this.dispatchQueue[i];
          r.timer -= dt;
          if (r.timer <= 0) {
            this.active = true;
            this.reportedX = r.x;
            this.reportedZ = r.z;
            this.lastReportT = now;
            if (r.kind === 'soldier') {
              baseAlerted = true;
              if (state.wanted < 2) addWanted(r.pts, true);
              showToast('📻 Military reinforcements dispatched to reported location!');
            } else {
              if (state.wanted < 2) addWanted(r.pts, true);
              showToast('🚨 Police units dispatched to last reported location!');
              PoliceRadioSystem.broadcastReport(null, 'search_area', r.x, r.z, { force: true });
            }
            this.dispatchQueue.splice(i, 1);
          }
        }

        if (state.wanted <= 0 && !this.active) return;
        if (state.wanted <= 0 && this.dispatchQueue.length === 0) {
          this.active = false;
          return;
        }

        // 2. Per-unit direct LOS check & Lost Visual transitions (NO shared live wallhack!)
        for (let i = 0; i < policeUnits.length; i++) {
          const p = policeUnits[i];
          if (!p || p.dead) continue;
          const px = p.dismounted ? p.ox : (p.carObj ? p.carObj.x : 0);
          const pz = p.dismounted ? p.oz : (p.carObj ? p.carObj.z : 0);
          const canSee = !state.dead && Math.hypot(px - state.x, pz - state.z) <= 78 && hasLineOfSight(px, pz, state.x, state.z, 1.35);
          if (canSee) {
            this.notifyPoliceVisual(state.x, state.z, p, { reporterKind: 'patrol' });
          } else if (p._hasVisual && (now - (p._lastSeenT || -999)) >= CFG.radio.visualFreshSec) {
            this.notifyPoliceLostVisual(p, { reporterKind: 'patrol' });
          }
        }
        for (let i = 0; i < barricadeOfficers.length; i++) {
          const b = barricadeOfficers[i];
          if (!b || b.dead) continue;
          const canSee = !state.dead && Math.hypot(b.x - state.x, b.z - state.z) <= 78 && hasLineOfSight(b.x, b.z, state.x, state.z, 1.35);
          if (canSee) {
            this.notifyPoliceVisual(state.x, state.z, b, { reporterKind: 'barricade' });
          } else if (b._hasVisual && (now - (b._lastSeenT || -999)) >= CFG.radio.visualFreshSec) {
            this.notifyPoliceLostVisual(b, { reporterKind: 'barricade' });
          }
        }

        // 3. 60% Witness Tip System: civilians with direct LOS tip police with LKP via radio (no wallhack!)
        if (this.active && !this.hasPoliceVisualNow() && !state.dead) {
          for (let i = 0; i < npcs.length; i++) {
            const n = npcs[i];
            if (!n || n.dead || n.isChild) continue;
            n._tipCd = Math.max(0, (n._tipCd || 0) - dt);
            const dd = Math.hypot(n.x - state.x, n.z - state.z);
            if (dd <= CFG.witnessLosRange && hasLineOfSight(n.x, n.z, state.x, state.z, 1.35)) {
              n._witLastX = state.x;
              n._witLastZ = state.z;
              n._witLastT = now;
              if (n._tipCd <= 0) {
                n._tipCd = CFG.tipCooldownSec;
                if (Math.random() < CFG.witnessTipChance) {
                  this.reportedX = n._witLastX;
                  this.reportedZ = n._witLastZ;
                  this.lastReportT = now;
                  PoliceRadioSystem.broadcastReport(null, 'search_area', n._witLastX, n._witLastZ, { silent: true });
                  if (now - this.lastTipToastT > 6.5) {
                    this.lastTipToastT = now;
                    showToast('👀 An eyewitness updated police on your last known location');
                  }
                }
              }
            }
          }
        }
      }
    };
    function executeCallPolice(u, kind, dt, label) {
      u._callTimer = (u._callTimer || 0) + dt;
      if (u._callTimer >= CFG.callPoliceDuration) {
        u._callTimer = 0;
        u._callPoliceCd = CFG.callPoliceCooldown + Math.random() * 6;
        const rx = (u._sawCrimeX !== undefined ? u._sawCrimeX : (u._lkpX !== null ? u._lkpX : state.x));
        const rz = (u._sawCrimeZ !== undefined ? u._sawCrimeZ : (u._lkpZ !== null ? u._lkpZ : state.z));
        if (kind === 'soldier') {
          CrimeSystem.queueReport(rx, rz, 1, label || 'Soldier', 'soldier');
        } else if (kind === 'police' || kind === 'barricade') {
          CrimeSystem.queueReport(rx, rz, 1, label || 'Officer', 'police');
        } else {
          CrimeSystem.queueReport(rx, rz, 1, label || 'Civilian', 'npc');
        }
        return true;
      }
      return false;
    }

    // =====================================================================
    // SMART ESCAPE & HIDING: Road/Crosswalk Cost + Coarse A* + Context Steer
    // =====================================================================
    const MAIN_ROADS = [0, 96, -96];
    const OUTER_ROADS = [-180, -120, 120, 180];
    const CROSSWALK_CENTERS = [[0, 0], [96, 0], [-96, 0], [0, 96], [0, -96]];

    function getCrosswalkInfo(x, z) {
      for (let i = 0; i < CROSSWALK_CENTERS.length; i++) {
        const ix = CROSSWALK_CENTERS[i][0], iz = CROSSWALK_CENTERS[i][1];
        // Horizontal zebra strips at iz ± 13.5 spanning ix ± 9.8 (pedestrian crosses along X)
        if (Math.abs(x - ix) <= 10.2) {
          if (Math.abs(z - (iz + 13.5)) <= 2.6) return { ix, iz, cx: ix, cz: iz + 13.5, axis: 'x', halfLen: 10.2 };
          if (Math.abs(z - (iz - 13.5)) <= 2.6) return { ix, iz, cx: ix, cz: iz - 13.5, axis: 'x', halfLen: 10.2 };
        }
        // Vertical zebra strips at ix ± 13.5 spanning iz ± 9.8 (pedestrian crosses along Z)
        if (Math.abs(z - iz) <= 10.2) {
          if (Math.abs(x - (ix + 13.5)) <= 2.6) return { ix, iz, cx: ix + 13.5, cz: iz, axis: 'z', halfLen: 10.2 };
          if (Math.abs(x - (ix - 13.5)) <= 2.6) return { ix, iz, cx: ix - 13.5, cz: iz, axis: 'z', halfLen: 10.2 };
        }
      }
      return null;
    }

    function isOnCrosswalk(x, z) {
      return getCrosswalkInfo(x, z) !== null;
    }

    function isOnRoad(x, z) {
      for (let i = 0; i < MAIN_ROADS.length; i++) {
        const o = MAIN_ROADS[i];
        if (Math.abs(x - o) < 10.6 || Math.abs(z - o) < 10.6) return true;
      }
      for (let i = 0; i < OUTER_ROADS.length; i++) {
        const p = OUTER_ROADS[i];
        if ((Math.abs(x - p) < 6.0 && Math.abs(z) < 170) || (Math.abs(z - p) < 6.0 && Math.abs(x) < 170)) return true;
      }
      return false;
    }

    function isImmediateDanger(u) {
      if (!u) return false;
      if ((u._underFire || 0) > 0) return true;
      if (u._fearSource) {
        if (u._fearSource.isTank && u._fearSource.dist < 38) return true;
        if (u._fearSource.isGunfire && u._fearSource.dist < 28) return true;
      }
      if (state.inVehicle && state.inVehicle.vehType === 'tank' && Math.hypot(state.x - (u.x || 0), state.z - (u.z || 0)) < 34) return true;
      return false;
    }

    function getSurfacePenalty(x, z, u = null) {
      if (isOnCrosswalk(x, z)) {
        // After 6 seconds on a crosswalk, apply an escalating penalty so NPCs urgently clear it!
        if (u && (u._cwTimer || 0) >= CFG.crosswalkMaxTime) {
          return CFG.crosswalkPenalty + (u._cwTimer - CFG.crosswalkMaxTime) * 0.9;
        }
        // During post-crosswalk exit lock, strongly discourage immediately stepping back onto it
        if (u && (u._cwExitLock || 0) > 0) return 5.5;
        return 0;
      }
      if (isOnRoad(x, z)) return isImmediateDanger(u) ? CFG.roadPenaltyDanger : CFG.roadPenalty;
      return 0; // Sidewalk / off-road
    }

    // Full-world coarse 2D walkability grid covering BOTH city (-224..224) AND military base (240..652)
    const NavGrid = {
      ready: false,
      cell: 4.0,
      minX: -224,
      maxX: 652,
      minZ: -224,
      maxZ: 224,
      cols: 0,
      rows: 0,
      blocked: null,
      build() {
        this.cell = CFG.navCellSize || 4.0;
        this.cols = Math.ceil((this.maxX - this.minX) / this.cell);
        this.rows = Math.ceil((this.maxZ - this.minZ) / this.cell);
        this.blocked = new Uint8Array(this.cols * this.rows);
        const pad = 0.85; // slightly wider clearance so agents don't scrape walls/corners
        for (let i = 0; i < colliders.length; i++) {
          const c = colliders[i];
          if (c.minY > 0.65 || c.maxY < 0.72) continue;
          const x0 = Math.max(0, Math.floor((c.minX - pad - this.minX) / this.cell));
          const x1 = Math.min(this.cols - 1, Math.floor((c.maxX + pad - this.minX) / this.cell));
          const z0 = Math.max(0, Math.floor((c.minZ - pad - this.minZ) / this.cell));
          const z1 = Math.min(this.rows - 1, Math.floor((c.maxZ + pad - this.minZ) / this.cell));
          for (let gz = z0; gz <= z1; gz++) {
            const row = gz * this.cols;
            for (let gx = x0; gx <= x1; gx++) this.blocked[row + gx] = 1;
          }
        }
        this.ready = true;
      },
      toCell(x, z) {
        return {
          gx: Math.max(0, Math.min(this.cols - 1, Math.floor((x - this.minX) / this.cell))),
          gz: Math.max(0, Math.min(this.rows - 1, Math.floor((z - this.minZ) / this.cell)))
        };
      },
      toWorld(gx, gz) {
        return {
          x: this.minX + (gx + 0.5) * this.cell,
          z: this.minZ + (gz + 0.5) * this.cell
        };
      },
      isFree(gx, gz) {
        if (gx < 0 || gz < 0 || gx >= this.cols || gz >= this.rows) return false;
        return this.blocked[gz * this.cols + gx] === 0;
      },
      findNearestFree(gx, gz) {
        if (this.isFree(gx, gz)) return { gx, gz };
        for (let r = 1; r <= 5; r++) {
          for (let dz = -r; dz <= r; dz++) {
            for (let dx = -r; dx <= r; dx++) {
              if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
              if (this.isFree(gx + dx, gz + dz)) return { gx: gx + dx, gz: gz + dz };
            }
          }
        }
        return { gx, gz };
      },
      smoothPath(sx, sz, raw) {
        if (!raw || raw.length <= 2) return raw;
        const out = [];
        let ax = sx, az = sz, i = 0;
        while (i < raw.length) {
          let furthest = i;
          const maxLook = Math.min(raw.length - 1, i + 5);
          for (let j = maxLook; j > i; j--) {
            if (hasLineOfSight(ax, az, raw[j].x, raw[j].z, 1.0)) {
              furthest = j;
              break;
            }
          }
          out.push(raw[furthest]);
          ax = raw[furthest].x; az = raw[furthest].z;
          i = furthest + 1;
        }
        return out;
      },
      findPath(sx, sz, goalX, goalZ, threatX, threatZ, u = null) {
        if (!this.ready) this.build();
        const s0 = this.toCell(sx, sz);
        const g0 = this.toCell(goalX, goalZ);
        const s = this.findNearestFree(s0.gx, s0.gz);
        const g = this.findNearestFree(g0.gx, g0.gz);
        if (s.gx === g.gx && s.gz === g.gz) return [{ x: goalX, z: goalZ }];

        if (hasLineOfSight(sx, sz, goalX, goalZ, 1.05) && getSurfacePenalty((sx + goalX) * 0.5, (sz + goalZ) * 0.5) === 0) {
          return [{ x: goalX, z: goalZ }];
        }

        const cols = this.cols;
        const totalCells = cols * this.rows;
        if (!this._gScore || this._gScore.length !== totalCells) {
          this._gScore = new Float32Array(totalCells);
          this._cameFrom = new Int32Array(totalCells);
          this._closedStamp = new Uint32Array(totalCells);
          this._seenStamp = new Uint32Array(totalCells);
          this._stamp = 0;
          this._heapK = [];
          this._heapF = [];
          this._DIRS = [
            [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
            [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]
          ];
        }
        let stamp = (++this._stamp) >>> 0;
        if (stamp === 0) {
          this._closedStamp.fill(0);
          this._seenStamp.fill(0);
          stamp = this._stamp = 1;
        }
        const gScore = this._gScore;
        const cameFrom = this._cameFrom;
        const closedStamp = this._closedStamp;
        const seenStamp = this._seenStamp;
        const heapK = this._heapK;
        const heapF = this._heapF;
        const DIRS = this._DIRS;
        heapK.length = 0;
        heapF.length = 0;

        const startKey = s.gz * cols + s.gx;
        const goalKey = g.gz * cols + g.gx;
        const startF = Math.hypot(g.gx - s.gx, g.gz - s.gz);
        seenStamp[startKey] = stamp;
        gScore[startKey] = 0;
        cameFrom[startKey] = -1;
        heapK.push(startKey);
        heapF.push(startF);

        let bestKey = startKey, bestH = startF;
        let iters = 0;
        const maxIters = Math.max(220, CFG.navMaxNodes);
        const minX = this.minX, minZ = this.minZ, cell = this.cell, blocked = this.blocked, rows = this.rows;
        const hasThreat = (threatX !== null && threatZ !== null);

        while (heapK.length > 0 && iters++ < maxIters) {
          // Pop minimum-f node from binary min-heap
          const curKey = heapK[0];
          const lastIdx = heapK.length - 1;
          if (lastIdx > 0) {
            const lk = heapK.pop(), lf = heapF.pop();
            let hi = 0;
            while (true) {
              const li = (hi << 1) + 1, ri = li + 1;
              let sm = hi;
              if (li < lastIdx && heapF[li] < (sm === hi ? lf : heapF[sm])) sm = li;
              if (ri < lastIdx && heapF[ri] < (sm === hi ? lf : heapF[sm])) sm = ri;
              if (sm === hi) { heapK[hi] = lk; heapF[hi] = lf; break; }
              heapK[hi] = heapK[sm]; heapF[hi] = heapF[sm];
              hi = sm;
            }
          } else {
            heapK.pop(); heapF.pop();
          }

          if (curKey === goalKey) { bestKey = curKey; break; }
          if (closedStamp[curKey] === stamp) continue;
          closedStamp[curKey] = stamp;

          const curGz = Math.floor(curKey / cols), curGx = curKey - curGz * cols;
          const ch = Math.hypot(g.gx - curGx, g.gz - curGz);
          if (ch < bestH) { bestH = ch; bestKey = curKey; }

          const curG = gScore[curKey];
          for (let d = 0; d < 8; d++) {
            const dir = DIRS[d];
            const dx = dir[0], dz = dir[1];
            const nx = curGx + dx, nz = curGz + dz;
            if (nx < 0 || nz < 0 || nx >= cols || nz >= rows) continue;
            const nk = nz * cols + nx;
            if (closedStamp[nk] === stamp) continue;
            if (nk !== goalKey && blocked[nk] !== 0) continue;
            // Prevent diagonal corner clipping through walls!
            if (dx !== 0 && dz !== 0 && (blocked[curGz * cols + (curGx + dx)] !== 0 || blocked[(curGz + dz) * cols + curGx] !== 0)) continue;

            const wx = minX + (nx + 0.5) * cell;
            const wz = minZ + (nz + 0.5) * cell;
            const surfPen = getSurfacePenalty(wx, wz, u) * 1.35;
            let expPen = 0;
            if (hasThreat) {
              const tdx = wx - threatX, tdz = wz - threatZ;
              const td2 = tdx * tdx + tdz * tdz;
              if (td2 < 676) expPen = (1 - Math.sqrt(td2) / 26) * 0.45;
            }

            const tentG = curG + dir[2] + surfPen + expPen;
            if (seenStamp[nk] !== stamp || tentG < gScore[nk]) {
              seenStamp[nk] = stamp;
              cameFrom[nk] = curKey;
              gScore[nk] = tentG;
              const nf = tentG + Math.hypot(g.gx - nx, g.gz - nz);
              // Push to binary min-heap
              let ci = heapK.length;
              heapK.push(nk); heapF.push(nf);
              while (ci > 0) {
                const pi = (ci - 1) >> 1;
                if (heapF[pi] <= nf) break;
                heapK[ci] = heapK[pi]; heapF[ci] = heapF[pi];
                ci = pi;
              }
              heapK[ci] = nk; heapF[ci] = nf;
            }
          }
        }

        const path = [];
        let ck = bestKey;
        let guard = 0;
        while (ck !== -1 && ck !== startKey && guard++ < 120) {
          const gz = Math.floor(ck / cols), gx = ck - gz * cols;
          path.push(this.toWorld(gx, gz));
          ck = cameFrom[ck];
        }
        path.reverse();
        const endW = this.toWorld(g.gx, g.gz);
        path.push({ x: endW.x, z: endW.z });
        return this.smoothPath(sx, sz, path);
      }
    };
    // =========================================================================
    // 10-Second Path Lock System (Normal Route Lock + Gunfire/Attack Escape Lock)
    // =========================================================================
    function _getNavNow() {
      return (typeof totT === 'number') ? totT : 0;
    }

    function _clampNavGoal(gx, gz, ux) {
      // Keep city agents inside city bounds (-218..218) and military-base agents inside base bounds (246..646)
      const inBase = (ux >= 235);
      const minX = inBase ? 246 : -218;
      const maxX = inBase ? 646 : 218;
      const minZ = -218;
      const maxZ = 218;
      return {
        x: Math.max(minX, Math.min(maxX, gx)),
        z: Math.max(minZ, Math.min(maxZ, gz))
      };
    }

    function _getZoneBounds(ux) {
      const inBase = (ux >= 235);
      return inBase
        ? { minX: 246, maxX: 646, minZ: -218, maxZ: 218, cx: 446, cz: 0 }
        : { minX: -218, maxX: 218, minZ: -218, maxZ: 218, cx: 0, cz: 0 };
    }

    function _isNearOuterWall(ux, uz) {
      const b = _getZoneBounds(ux);
      const dLeft = ux - b.minX;
      const dRight = b.maxX - ux;
      const dTop = uz - b.minZ;
      const dBot = b.maxZ - uz;
      return Math.min(dLeft, dRight, dTop, dBot) <= (CFG.cityWallMargin || 28);
    }

    function _getFacingDir(u, fallbackX = 0, fallbackZ = 1) {
      if (u && (Math.abs(u._steerDirX || 0) > 0.05 || Math.abs(u._steerDirZ || 0) > 0.05)) {
        const l = Math.hypot(u._steerDirX, u._steerDirZ) || 1;
        return { x: u._steerDirX / l, z: u._steerDirZ / l };
      }
      if (u && u.mesh && u.mesh.rotation) {
        const ry = u.mesh.rotation.y || 0;
        // Game facing convention: mesh.rotation.y = Math.atan2(-dirX, -dirZ)
        return { x: -Math.sin(ry), z: -Math.cos(ry) };
      }
      const fl = Math.hypot(fallbackX, fallbackZ) || 1;
      return { x: fallbackX / fl, z: fallbackZ / fl };
    }

    function pickBiasedNavGoal(u, ux, uz, defaultGoalX, defaultGoalZ, dist = 36) {
      if (!NavGrid.ready) NavGrid.build();
      const b = _getZoneBounds(ux);
      const nearWall = _isNearOuterWall(ux, uz);
      const fwd = _getFacingDir(u, defaultGoalX - ux, defaultGoalZ - uz);
      const fwdAng = Math.atan2(fwd.z, fwd.x);

      let chosenReason = 'normal';
      let targetX = defaultGoalX, targetZ = defaultGoalZ;

      if (nearWall) {
        // Near outer wall: 70% chance to turn BACK (opposite facing / inward from wall)
        if (Math.random() < (CFG.wallTurnBackChance || 0.70)) {
          const backX = -fwd.x, backZ = -fwd.z;
          const inX = b.cx - ux, inZ = b.cz - uz;
          const inL = Math.hypot(inX, inZ) || 1;
          // Blend opposite facing with slight inward pull so they reliably step away from the wall
          const mixX = backX * 0.72 + (inX / inL) * 0.28;
          const mixZ = backZ * 0.72 + (inZ / inL) * 0.28;
          const backAng = Math.atan2(mixZ, mixX) + (Math.random() - 0.5) * 0.55;
          targetX = ux + Math.cos(backAng) * dist;
          targetZ = uz + Math.sin(backAng) * dist;
          chosenReason = 'wall_turn';
        }
      } else {
        // Normal open area: 70% chance to keep moving in the direction they are already facing
        if (Math.random() < (CFG.forwardBiasChance || 0.70)) {
          const keepAng = fwdAng + (Math.random() - 0.5) * 0.45; // +/- ~13 deg natural cone
          targetX = ux + Math.cos(keepAng) * dist;
          targetZ = uz + Math.sin(keepAng) * dist;
          chosenReason = 'forward';
        }
      }

      const clamped = _clampNavGoal(targetX, targetZ, ux);
      const c0 = NavGrid.toCell(clamped.x, clamped.z);
      const freeC = NavGrid.findNearestFree(c0.gx, c0.gz);
      const w = NavGrid.toWorld(freeC.gx, freeC.gz);
      return { x: w.x, z: w.z, reason: chosenReason, nearWall };
    }

    function pickFarthestEscapeGoal(ux, uz, tx, tz, targetDist = CFG.gunfireEscapeDist, u = null) {
      if (!NavGrid.ready) NavGrid.build();
      let awayX = ux - tx, awayZ = uz - tz;
      const awayLen = Math.hypot(awayX, awayZ);
      if (awayLen < 0.05) {
        const rAng = ((u && u._uid ? u._uid : Math.floor(Math.random() * 100)) * 2.39996);
        awayX = Math.cos(rAng); awayZ = Math.sin(rAng);
      } else {
        awayX /= awayLen; awayZ /= awayLen;
      }

      const baseAng = Math.atan2(awayZ, awayX);
      // Sample angles strongly biased away from the gunfire/attack, plus wider diagonals if blocked
      const angleOffsets = [0, 0.28, -0.28, 0.56, -0.56, 0.85, -0.85, 1.15, -1.15, 1.48, -1.48];
      const distSteps = [targetDist, targetDist * 0.82, targetDist * 0.65, targetDist * 0.48];

      let best = null;
      let bestScore = -1e9;
      for (let ai = 0; ai < angleOffsets.length; ai++) {
        const ang = baseAng + angleOffsets[ai];
        const dx = Math.cos(ang), dz = Math.sin(ang);
        for (let di = 0; di < distSteps.length; di++) {
          const dist = distSteps[di];
          const clamped = _clampNavGoal(ux + dx * dist, uz + dz * dist, ux);
          const cell = NavGrid.toCell(clamped.x, clamped.z);
          const freeCell = NavGrid.findNearestFree(cell.gx, cell.gz);
          const cand = NavGrid.toWorld(freeCell.gx, freeCell.gz);

          const distFromThreat = Math.hypot(cand.x - tx, cand.z - tz);
          const distFromSelf = Math.hypot(cand.x - ux, cand.z - uz);
          if (distFromSelf < 10) continue;

          // Check that the escape start isn't pointing directly toward the threat
          const dirDot = ((cand.x - ux) * awayX + (cand.z - uz) * awayZ) / Math.max(0.1, distFromSelf);
          const surfPen = getSurfacePenalty(cand.x, cand.z, u) * 3.5;

          // Primary reward: maximize distance away from gunfire/attack area
          const score = distFromThreat * 1.45 + dirDot * 22.0 + distFromSelf * 0.25 - surfPen;
          if (score > bestScore) {
            bestScore = score;
            best = { x: cand.x, z: cand.z };
          }
        }
      }
      if (!best) {
        const fallback = _clampNavGoal(ux + awayX * 55, uz + awayZ * 55, ux);
        best = fallback;
      }
      return best;
    }

    function lockPath(u, ux, uz, goalX, goalZ, threatX = null, threatZ = null, reason = 'normal', duration = CFG.pathLockDuration, precomputedPath = null) {
      if (!u) return null;
      const now = _getNavNow();
      const clamped = _clampNavGoal(goalX, goalZ, ux);
      const path = (precomputedPath && precomputedPath.length > 0)
        ? precomputedPath
        : NavGrid.findPath(ux, uz, clamped.x, clamped.z, threatX, threatZ, u);
      const safePath = (path && path.length > 0) ? path : [{ x: clamped.x, z: clamped.z }];
      const lockDur = Math.max(CFG.pathLockDuration, duration || CFG.pathLockDuration);
      u._navLock = {
        path: safePath,
        pathIdx: 0,
        goalX: clamped.x,
        goalZ: clamped.z,
        threatX: (threatX !== undefined && threatX !== null) ? threatX : null,
        threatZ: (threatZ !== undefined && threatZ !== null) ? threatZ : null,
        reason,
        isEscape: (reason === 'attack' || reason === 'gunfire' || reason === 'escape'),
        lockStart: now,
        lockUntil: now + lockDur
      };
      return u._navLock;
    }

    function isPathLocked(u) {
      if (!u || !u._navLock || !u._navLock.path || u._navLock.path.length === 0) return false;
      return _getNavNow() < u._navLock.lockUntil;
    }

    function triggerEscapePathLock(u, ux, uz, tx, tz, reason = 'gunfire', isDirectHit = false) {
      if (!u || u.dead) return null;
      const now = _getNavNow();
      const cur = u._navLock;
      if (cur && cur.isEscape && now < cur.lockUntil) {
        // Debounce rapid repeated hits so A* isn't spammed every frame
        if ((now - cur.lockStart) < 0.75) return cur;
        if (!isDirectHit && cur.threatX !== null && cur.threatZ !== null) {
          const threatShift = Math.hypot(tx - cur.threatX, tz - cur.threatZ);
          const curGoalSafe = Math.hypot(cur.goalX - tx, cur.goalZ - tz);
          const selfDist = Math.hypot(ux - tx, uz - tz);
          // Keep current locked escape route if the gunfire is in roughly the same area
          // or if our locked goal is already much farther away than we are
          if (threatShift < CFG.gunfireRelockMinDist || curGoalSafe > selfDist + 32) {
            return cur;
          }
        }
      }
      if (window._escFrame !== now) { window._escFrame = now; window._escCount = 0; }
      if (!isDirectHit && window._escCount >= 3) return cur || null;
      window._escCount++;
      const goal = pickFarthestEscapeGoal(ux, uz, tx, tz, CFG.gunfireEscapeDist, u);
      const lock = lockPath(u, ux, uz, goal.x, goal.z, tx, tz, reason, CFG.pathLockDuration);
      if (lock && u.state !== 'FIGHT' && u.state !== 'ROGUE_ATTACK' && u.state !== 'ASSIST_POLICE') {
        // Keep NPC fleeing long enough to honor the locked escape route
        u.fleeTimer = Math.max(u.fleeTimer || 0, CFG.pathLockDuration);
      }
      return lock;
    }

    function followLockedPath(u, ux, uz, fallbackGoalX, fallbackGoalZ, threatX, threatZ, spd, dt, reason = 'normal') {
      const now = _getNavNow();
      let lock = u._navLock;
      if (!lock || !lock.path || lock.path.length === 0) {
        if (reason !== 'normal' && reason !== 'forward' && reason !== 'wall_turn' && threatX !== null && threatZ !== null) {
          lock = triggerEscapePathLock(u, ux, uz, threatX, threatZ, reason, reason === 'attack');
        } else {
          const bg = pickBiasedNavGoal(u, ux, uz, fallbackGoalX, fallbackGoalZ, 36);
          lock = lockPath(u, ux, uz, bg.x, bg.z, threatX, threatZ, bg.reason, CFG.pathLockDuration);
        }
      } else if (now >= lock.lockUntil) {
        // Lock expired: safe to re-plan toward the new desired goal
        if (reason !== 'normal' && reason !== 'forward' && reason !== 'wall_turn' && threatX !== null && threatZ !== null) {
          const goal = pickFarthestEscapeGoal(ux, uz, threatX, threatZ, CFG.gunfireEscapeDist, u);
          lock = lockPath(u, ux, uz, goal.x, goal.z, threatX, threatZ, reason, CFG.pathLockDuration);
        } else {
          const bg = pickBiasedNavGoal(u, ux, uz, fallbackGoalX, fallbackGoalZ, 36);
          lock = lockPath(u, ux, uz, bg.x, bg.z, threatX, threatZ, bg.reason, CFG.pathLockDuration);
        }
      }

      if (!lock || !lock.path || lock.path.length === 0) {
        return steerContext(u, ux, uz, fallbackGoalX, fallbackGoalZ, threatX, threatZ, spd, dt);
      }

      // Advance along the locked waypoints
      let pIdx = Math.min(lock.pathIdx || 0, lock.path.length - 1);
      let wp = lock.path[pIdx];
      while (Math.hypot(wp.x - ux, wp.z - uz) < 2.8 && pIdx < lock.path.length - 1) {
        pIdx++;
        wp = lock.path[pIdx];
      }
      lock.pathIdx = pIdx;

      // If we reached the end of the current segment while still locked, keep moving continuously!
      if (pIdx >= lock.path.length - 1 && Math.hypot(wp.x - ux, wp.z - uz) < 3.2 && now < lock.lockUntil) {
        if (lock.isEscape && lock.threatX !== null && lock.threatZ !== null) {
          const ext = pickFarthestEscapeGoal(ux, uz, lock.threatX, lock.threatZ, CFG.gunfireEscapeDist, u);
          const extPath = NavGrid.findPath(ux, uz, ext.x, ext.z, lock.threatX, lock.threatZ, u);
          lock.path = (extPath && extPath.length > 0) ? extPath : [{ x: ext.x, z: ext.z }];
          lock.pathIdx = 0;
          lock.goalX = ext.x;
          lock.goalZ = ext.z;
          wp = lock.path[0];
        } else if (u.tpl && Array.isArray(u.tpl.path) && u.tpl.path.length > 1) {
          // Normal patrol lock: chain smoothly using forward bias (70%) or wall turn-back bias (70%)
          u.targetIdx = ((u.targetIdx || 0) + 1) % u.tpl.path.length;
          const npt = u.tpl.path[u.targetIdx];
          const bg = pickBiasedNavGoal(u, ux, uz, npt[0], npt[1], 34);
          const nextPath = NavGrid.findPath(ux, uz, bg.x, bg.z, null, null, u);
          lock.path = (nextPath && nextPath.length > 0) ? nextPath : [{ x: bg.x, z: bg.z }];
          lock.pathIdx = 0;
          lock.goalX = bg.x;
          lock.goalZ = bg.z;
          lock.reason = bg.reason;
          wp = lock.path[0];
        } else {
          // Reached final non-patrol destination (e.g., CAFE_LEAVE): steer cleanly & allow lock release
          u._navLock = null;
          return steerContext(u, ux, uz, fallbackGoalX, fallbackGoalZ, threatX, threatZ, spd, dt);
        }
      }

      const useTx = (lock.threatX !== null) ? lock.threatX : threatX;
      const useTz = (lock.threatZ !== null) ? lock.threatZ : threatZ;
      return steerContext(u, ux, uz, wp.x, wp.z, useTx, useTz, spd, dt);
    }

    // AAA EQS-Style Multi-Candidate Tactical Position Selection (Game AI Pro Ch. 26)
    // Enforces minimum distance from threat, true multi-height LOS concealment,
    // player camera-cone avoidance, hard vs half cover, crowd spacing & soft approach.
    let _coverBudgetT = -1, _coverBudgetUsed = 0;
    function findSmartCover(ux, uz, tx, tz, maxDist = 46, unit = null, allies = null) {
      const _curT = (typeof totT === 'number') ? totT : 0;
      if (_curT !== _coverBudgetT) { _coverBudgetT = _curT; _coverBudgetUsed = 0; }
      if (_coverBudgetUsed >= 2) return null;
      _coverBudgetUsed++;
      const isChild = !!(unit && unit.isChild);
      const isCiv = !!(unit && (unit._aiKind === 'npc' || isChild));
      const facingTank = !!(state.inVehicle && state.inVehicle.vehType === 'tank');
      const minThreatDist = facingTank ? 30 : (isChild ? 24 : (isCiv ? 19 : 13));
      const searchRad = Math.max(maxDist, isCiv ? 48 : 38);

      const dxUT = tx - ux, dzUT = tz - uz;
      const distUT = Math.hypot(dxUT, dzUT) || 1;
      const dirTX = dxUT / distUT, dirTZ = dzUT / distUT; // toward threat
      const awayX = -dirTX, awayZ = -dirTZ;               // away from threat

      // Camera/player forward vector for cameraCenter penalty (never hide directly in front of player!)
      let camFwdX = 0, camFwdZ = -1;
      if (typeof state.yaw === 'number') {
        camFwdX = -Math.sin(state.yaw);
        camFwdZ = -Math.cos(state.yaw);
      }

      const candidates = [];
      const pad = 1.25;

      // 1. Generate candidates from building/wall colliders via spatial hash
      const nearCoverCols = ColliderGrid.query(ux - searchRad - 14, uz - searchRad - 14, ux + searchRad + 14, uz + searchRad + 14, _colCoverBuf);
      for (let i = 0; i < nearCoverCols.length; i++) {
        const c = nearCoverCols[i];
        if (c.minY > 0.6 || c.maxY < 0.72) continue;
        const cx = (c.minX + c.maxX) * 0.5;
        const cz = (c.minZ + c.maxZ) * 0.5;
        if (Math.hypot(cx - ux, cz - uz) > searchRad + 14) continue;
        const hw = (c.maxX - c.minX) * 0.5;
        const hd = (c.maxZ - c.minZ) * 0.5;
        if (hw > 28 && hd > 28) continue;
        const isHardCover = (c.maxY - c.minY) >= 2.1;

        const sides = [
          { x: c.minX - pad, z: cz, nx: -1, nz: 0, edgeLen: hd, px: 0, pz: 1 },
          { x: c.maxX + pad, z: cz, nx:  1, nz: 0, edgeLen: hd, px: 0, pz: 1 },
          { x: cx, z: c.minZ - pad, nx: 0, nz: -1, edgeLen: hw, px: 1, pz: 0 },
          { x: cx, z: c.maxZ + pad, nx: 0, nz:  1, edgeLen: hw, px: 1, pz: 0 }
        ];
        for (let j = 0; j < 4; j++) {
          const s = sides[j];
          // Must face roughly away from the threat (behind the cover!)
          const cdx = s.x - tx, cdz = s.z - tz;
          const cd = Math.hypot(cdx, cdz) || 1;
          const normDot = s.nx * (cdx / cd) + s.nz * (cdz / cd);
          if (normDot < 0.35) continue;

          // Spread along long walls so NPCs don't stack in one spot
          const spread = (Math.random() - 0.5) * Math.min(s.edgeLen * 1.1, 6.0);
          const sx = s.x + s.px * spread;
          const sz = s.z + s.pz * spread;
          const dAgent = Math.hypot(sx - ux, sz - uz);
          if (dAgent > searchRad) continue;
          candidates.push({
            x: sx, z: sz,
            peekX: s.x + s.px * (Math.min(s.edgeLen + 0.9, 2.5) * (spread >= 0 ? 1 : -1)),
            peekZ: s.z + s.pz * (Math.min(s.edgeLen + 0.9, 2.5) * (spread >= 0 ? 1 : -1)),
            dAgent, dThreat: Math.hypot(sx - tx, sz - tz),
            isHard: isHardCover, normDot
          });
        }
      }

      // 2. Generate candidates from stationary vehicles (half cover — penalized if too close or vs tank)
      if (typeof vehicles !== 'undefined' && !facingTank) {
        for (let vi = 0; vi < vehicles.length; vi++) {
          const v = vehicles[vi];
          if (!v || v.dead || v === state.inVehicle) continue;
          if (Math.hypot(v.vx || 0, v.vz || 0) > 3.0) continue;
          if (Math.hypot(v.x - ux, v.z - uz) > searchRad + 4) continue;
          const dVT = Math.hypot(v.x - tx, v.z - tz);
          if (dVT < minThreatDist * 0.85) continue; // never hide behind a car right next to the player!
          const hw = (v.spec.width || 2.0) * 0.5 + 1.05;
          const hl = (v.spec.length || 4.4) * 0.5 + 1.05;
          const cy = Math.cos(v.yaw || 0), sy = Math.sin(v.yaw || 0);
          const sides = [
            { lx: -hw, lz: 0, nx: -1, nz: 0, px: 0, pz: 1, el: hl },
            { lx:  hw, lz: 0, nx:  1, nz: 0, px: 0, pz: 1, el: hl },
            { lx: 0, lz: -hl, nx: 0, nz: -1, px: 1, pz: 0, el: hw },
            { lx: 0, lz:  hl, nx: 0, nz:  1, px: 1, pz: 0, el: hw }
          ];
          for (let si = 0; si < 4; si++) {
            const s = sides[si];
            const wnx = s.nx * cy + s.nz * sy, wnz = -s.nx * sy + s.nz * cy;
            const wx = v.x + (s.lx * cy + s.lz * sy);
            const wz = v.z + (-s.lx * sy + s.lz * cy);
            const cdx = wx - tx, cdz = wz - tz;
            const cd = Math.hypot(cdx, cdz) || 1;
            const normDot = wnx * (cdx / cd) + wnz * (cdz / cd);
            if (normDot < 0.45) continue;
            const dAgent = Math.hypot(wx - ux, wz - uz);
            if (dAgent > searchRad) continue;
            const wpx = s.px * cy + s.pz * sy, wpz = -s.px * sy + s.pz * cy;
            candidates.push({
              x: wx, z: wz,
              peekX: wx + wpx * (s.el + 0.6), peekZ: wz + wpz * (s.el + 0.6),
              dAgent, dThreat: Math.hypot(wx - tx, wz - tz),
              isHard: false, isVehicle: true, vehicleRef: v, normDot
            });
          }
        }
      }

      if (candidates.length === 0) return null;

      // Score every candidate using AAA Tactical Position Selection (EQS-style)
      let best = null, bestScore = -1e9;
      let fallback = null, fallbackScore = -1e9;

      for (let i = 0; i < candidates.length; i++) {
        const c = candidates[i];
        // Multi-height concealment check (vehicles aren't in colliders, so treat the protected car side as low cover)
        const hidLow = c.isVehicle ? true : !hasLineOfSight(c.x, c.z, tx, tz, 1.0);
        const hidHigh = c.isVehicle ? false : !hasLineOfSight(c.x, c.z, tx, tz, 1.55);
        // Check slight flanking offsets so thin corners don't pass falsely
        const sideX = -dirTZ * 0.65, sideZ = dirTX * 0.65;
        const hidFlank = c.isVehicle ? (c.normDot >= 0.60) : (!hasLineOfSight(c.x + sideX, c.z + sideZ, tx, tz, 1.25) || !hasLineOfSight(c.x - sideX, c.z - sideZ, tx, tz, 1.25));

        // Must break LOS at least at crouch height
        if (!hidLow) continue;

        let score = 0;
        // 1. Hard distance reward (strongly favors spots FARTHER from threat than minThreatDist)
        score += Math.min(c.dThreat, 55) * (isCiv ? 1.15 : 0.72);
        if (c.dThreat < minThreatDist) {
          score -= (minThreatDist - c.dThreat) * 4.5; // Heavy penalty for hiding too close!
        }

        // 2. Concealment quality: full/hard building cover >> low wall > vehicle cover
        score += (c.isHard ? 16 : (c.isVehicle ? 2 : 5));
        score += (hidHigh ? 14 : 0);
        score += (hidFlank ? 6 : -4);
        score += c.normDot * 6.5;

        // 3. Camera cone avoidance (don't run/hide right in front of the player's aim!)
        const t2cx = (c.x - tx) / (c.dThreat || 1), t2cz = (c.z - tz) / (c.dThreat || 1);
        const camDot = t2cx * camFwdX + t2cz * camFwdZ;
        if (camDot > 0.55) score -= (camDot - 0.55) * (isCiv ? 28 : 16);

        // 4. Distance from agent (prefer reachable without walking across the whole map)
        score -= c.dAgent * (isCiv ? 0.35 : 0.55);

        // 5. Soft approach penalty (NEVER hard-ban: if great cover requires briefly moving toward player, still allow it!)
        const toCovX = (c.x - ux) / (c.dAgent || 1), toCovZ = (c.z - uz) / (c.dAgent || 1);
        const approachDot = toCovX * dirTX + toCovZ * dirTZ;
        if (approachDot > 0.25) score -= approachDot * CFG.approachSoftPen;

        // 6. Light road penalty (prefers sidewalks & crosswalks)
        score -= getSurfacePenalty(c.x, c.z, unit) * 5.5;

        // 7. Anti-crowding penalty (spread squad/civilians across distinct cover!)
        if (allies) {
          for (let a = 0; a < allies.length; a++) {
            const o = allies[a];
            if (!o || o === unit || o.dead || !o._cover) continue;
            const cdO = Math.hypot(o._cover.x - c.x, o._cover.z - c.z);
            if (cdO < 4.0) score -= (4.0 - cdO) * 6.5;
          }
        }

        // 8. Family cohesion bonus for children/parents
        if (isChild && unit.familyLeader && !unit.familyLeader.dead) {
          const dFam = Math.hypot(c.x - unit.familyLeader.x, c.z - unit.familyLeader.z);
          if (dFam < 18) score += (18 - dFam) * 0.55;
        }

        if (c.dThreat >= minThreatDist && score > bestScore) {
          bestScore = score; best = c;
        }
        if (score > fallbackScore) {
          fallbackScore = score; fallback = c;
        }
      }

      const chosen = best || fallback;
      if (!chosen) return null;

      // Ensure chosen cover spot is not stuck inside a collider
      const safe = resolveCol(chosen.x, chosen.z, 0.55, 0);
      const path = NavGrid.findPath(ux, uz, safe.x, safe.z, tx, tz, unit);
      return {
        x: safe.x, z: safe.z,
        peekX: chosen.peekX, peekZ: chosen.peekZ,
        dist: Math.hypot(safe.x - ux, safe.z - uz),
        dThreat: Math.hypot(safe.x - tx, safe.z - tz),
        isHard: chosen.isHard,
        isVehicle: !!chosen.isVehicle,
        vehicleRef: chosen.vehicleRef || null,
        path,
        pathIdx: 0,
        blocked: true
      };
    }

    function getVehicleCoverSpot(v, tx, tz) {
      if (!v || v.dead) return null;
      const hw = ((v.spec && v.spec.width) || 2.0) * 0.5 + 1.05;
      const hl = ((v.spec && v.spec.length) || 4.4) * 0.5 + 1.05;
      const cy = Math.cos(v.yaw || 0), sy = Math.sin(v.yaw || 0);
      const sides = [
        { lx: -hw, lz: 0, nx: -1, nz: 0, px: 0, pz: 1, el: hl },
        { lx:  hw, lz: 0, nx:  1, nz: 0, px: 0, pz: 1, el: hl },
        { lx: 0, lz: -hl, nx: 0, nz: -1, px: 1, pz: 0, el: hw },
        { lx: 0, lz:  hl, nx: 0, nz:  1, px: 1, pz: 0, el: hw }
      ];
      let best = null, bestDot = -2;
      for (let i = 0; i < 4; i++) {
        const s = sides[i];
        const wnx = s.nx * cy + s.nz * sy, wnz = -s.nx * sy + s.nz * cy;
        const wx = v.x + (s.lx * cy + s.lz * sy);
        const wz = v.z + (-s.lx * sy + s.lz * cy);
        const cdx = wx - tx, cdz = wz - tz;
        const cd = Math.hypot(cdx, cdz) || 1;
        const dot = wnx * (cdx / cd) + wnz * (cdz / cd);
        if (dot > bestDot) {
          bestDot = dot;
          const wpx = s.px * cy + s.pz * sy, wpz = -s.px * sy + s.pz * cy;
          best = { x: wx, z: wz, peekX: wx + wpx * (s.el + 0.55), peekZ: wz + wpz * (s.el + 0.55) };
        }
      }
      if (!best) return null;
      const safe = resolveCol(best.x, best.z, 0.55, 0);
      return {
        x: safe.x, z: safe.z,
        peekX: best.peekX, peekZ: best.peekZ,
        dist: 0,
        dThreat: Math.hypot(safe.x - tx, safe.z - tz),
        isHard: false,
        isVehicle: true,
        vehicleRef: v,
        path: null,
        pathIdx: 0,
        blocked: true
      };
    }

    // 12-direction Context Steering + Separation (anti-bottleneck) + Wall-Sliding + Stuck Auto-Recovery
    const _STEER_DIRS = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      _STEER_DIRS.push({ x: Math.cos(a), z: Math.sin(a) });
    }

    const _sepGrid = {
      cellSize: 4.0,
      lastT: -1,
      cells: new Map(),
      _activeKeys: [],
      _key(cx, cz) { return (cx + 512) * 1024 + (cz + 512); },
      _insert(o, x, z) {
        if (!o || o.dead) return;
        const k = this._key(Math.floor(x / this.cellSize), Math.floor(z / this.cellSize));
        let b = this.cells.get(k);
        if (!b) { b = []; this.cells.set(k, b); }
        if (b.length === 0) this._activeKeys.push(k);
        b.push(o, x, z);
      },
      ensureBuilt() {
        const nowT = (typeof totT === 'number') ? totT : 0;
        if (this.lastT === nowT) return;
        this.lastT = nowT;
        const ak = this._activeKeys;
        for (let i = 0; i < ak.length; i++) {
          const b = this.cells.get(ak[i]);
          if (b) b.length = 0;
        }
        ak.length = 0;
        for (let i = 0; i < npcs.length; i++) this._insert(npcs[i], npcs[i].x, npcs[i].z);
        for (let i = 0; i < baseSoldiers.length; i++) this._insert(baseSoldiers[i], baseSoldiers[i].x, baseSoldiers[i].z);
        for (let i = 0; i < barricadeOfficers.length; i++) this._insert(barricadeOfficers[i], barricadeOfficers[i].x, barricadeOfficers[i].z);
        for (let i = 0; i < policeUnits.length; i++) if (policeUnits[i].dismounted) this._insert(policeUnits[i], policeUnits[i].ox, policeUnits[i].oz);
      }
    };
    const _sepOut = { x: 0, z: 0 };

    function computeSeparation(u, ux, uz) {
      _sepGrid.ensureBuilt();
      let sx = 0, sz = 0;
      const sepR = 1.65, sepR2 = sepR * sepR;
      const cx0 = Math.floor(ux / _sepGrid.cellSize);
      const cz0 = Math.floor(uz / _sepGrid.cellSize);
      for (let dcx = -1; dcx <= 1; dcx++) {
        for (let dcz = -1; dcz <= 1; dcz++) {
          const b = _sepGrid.cells.get(_sepGrid._key(cx0 + dcx, cz0 + dcz));
          if (!b || !b.length) continue;
          for (let i = 0; i < b.length; i += 3) {
            const o = b[i];
            if (!o || o === u || o.dead) continue;
            const dx = ux - b[i + 1], dz = uz - b[i + 2];
            const d2 = dx * dx + dz * dz;
            if (d2 > 0.0001 && d2 < sepR2) {
              const d = Math.sqrt(d2);
              const push = (1 - d / sepR);
              sx += (dx / d) * push;
              sz += (dz / d) * push;
            }
          }
        }
      }
      const len = Math.hypot(sx, sz);
      if (len > 1.0) { sx /= len; sz /= len; }
      _sepOut.x = sx;
      _sepOut.z = sz;
      return _sepOut;
    }

    // Evaluates whether going around a blocking vehicle's front bumper or rear trunk is easy,
    // returning { sideX, sideZ, cost } or null if both sides are blocked.
    function findVehicleBypass(ux, uz, dirX, dirZ, v) {
      const obb = getVehicleNpcOBB(v);
      if (!obb) return null;
      const fwx = -obb.sin, fwz = -obb.cos; // vehicle forward (-Z local)
      const rwx = obb.sin,  rwz = obb.cos;  // vehicle rear (+Z local)
      const ox = ux - v.x, oz = uz - v.z;
      const lz = ox * obb.sin + oz * obb.cos; // NPC projection along car length
      const frontDist = Math.abs(lz - (-obb.hlFront - 0.85));
      const rearDist  = Math.abs((obb.hlRear + 0.85) - lz);
      const opts = [
        { sdx: fwx, sdz: fwz, d: frontDist },
        { sdx: rwx, sdz: rwz, d: rearDist }
      ].sort((a, b) => a.d - b.d);
      for (let oi = 0; oi < opts.length; oi++) {
        const opt = opts[oi];
        // Check that sidestepping along the car side toward that bumper is clear of walls & other vehicles
        const p1 = resolveColAndVehicles(ux + opt.sdx * 1.15, uz + opt.sdz * 1.15, 0.44, 0, v);
        if (p1.hit) continue;
        const p2 = resolveColAndVehicles(ux + opt.sdx * Math.min(2.4, opt.d + 0.4), uz + opt.sdz * Math.min(2.4, opt.d + 0.4), 0.44, 0, v);
        if (p2.hit) continue;
        return { sideX: opt.sdx, sideZ: opt.sdz, cost: opt.d };
      }
      return null;
    }

    // Starts a smooth climb/jump-over maneuver across a stationary vehicle OBB
    function startNpcCarClimb(u, ux, uz, dirX, dirZ, v) {
      if (!u || !v || v.dead || u._carClimb || (u._climbCd || 0) > 0) return false;
      const vSpd = Math.hypot(v.vx || 0, v.vz || 0);
      if (vSpd > 2.2) return false;
      const obb = getVehicleNpcOBB(v);
      if (!obb || obb.isBike || (obb.isHeli && (v.y || 0) > 1.2)) return false;
      const dLen = Math.hypot(dirX, dirZ) || 1;
      const dxN = dirX / dLen, dzN = dirZ / dLen;
      // Raycast step across vehicle OBB to find exact exit coordinate on opposite side
      let exitX = ux + dxN * 2.4, exitZ = uz + dzN * 2.4;
      let startedInside = false, foundExit = false;
      const maxProbe = Math.max(obb.hw, obb.hlFront, obb.hlRear) * 2.6 + 1.8;
      for (let t = 0.25; t <= maxProbe; t += 0.25) {
        const px = ux + dxN * t, pz = uz + dzN * t;
        const surf = getVehicleSurfaceHeightAt(px, pz, v);
        if (surf !== null) startedInside = true;
        else if (startedInside) {
          exitX = px + dxN * 0.55;
          exitZ = pz + dzN * 0.55;
          foundExit = true;
          break;
        }
      }
      if (!foundExit) {
        // Fallback: straight across based on oriented extents
        const span = Math.max(obb.hw * 2, 2.2) + 1.1;
        exitX = ux + dxN * span;
        exitZ = uz + dzN * span;
      }
      const totalDist = Math.hypot(exitX - ux, exitZ - uz);
      if (totalDist < 0.8 || totalDist > 8.2) return false;
      const speed = Math.max(2.9, Math.min(4.2, totalDist * 1.15));
      u._carClimb = {
        veh: v,
        dirX: dxN, dirZ: dzN,
        startX: ux, startZ: uz,
        exitX, exitZ,
        dist: totalDist,
        progress: 0,
        duration: Math.max(0.75, totalDist / speed)
      };
      u._vehBlockT = 0;
      u._steerDirX = dxN; u._steerDirZ = dzN;
      return true;
    }

    function steerContext(u, ux, uz, goalX, goalZ, tx, tz, spd, dt) {
      // Crosswalk Timer + Straight-Line Commitment + Post-Crossing Exit Lock
      // Once a pedestrian steps onto a crosswalk, they MUST cross straight to the opposite
      // sidewalk without clipping through ANY part of stopped vehicles.
      // When blocked by a vehicle, they prefer going around it when easy, or jump/climb over it!
      const cwInfo = getCrosswalkInfo(ux, uz);
      if (u._cwExitLock > 0) u._cwExitLock = Math.max(0, u._cwExitLock - dt);
      if (u._climbCd > 0) u._climbCd = Math.max(0, u._climbCd - dt);

      if (cwInfo) {
        u._cwTimer = (u._cwTimer || 0) + dt;
        if (!u._cwLock) {
          // Lock crossing direction straight toward the OPPOSITE side from where we entered
          let dirX = 0, dirZ = 0, targetX = ux, targetZ = uz;
          if (cwInfo.axis === 'x') {
            const rel = ux - cwInfo.cx;
            dirX = (rel <= 0) ? 1 : -1;
            targetX = cwInfo.cx + dirX * (cwInfo.halfLen + 3.2);
            targetZ = cwInfo.cz;
          } else {
            const rel = uz - cwInfo.cz;
            dirZ = (rel <= 0) ? 1 : -1;
            targetX = cwInfo.cx;
            targetZ = cwInfo.cz + dirZ * (cwInfo.halfLen + 3.2);
          }
          u._cwLock = {
            axis: cwInfo.axis, dirX, dirZ,
            cx: cwInfo.cx, cz: cwInfo.cz,
            tx: targetX, tz: targetZ
          };
        }
        // Straight-line brisk crossing override (with exact vehicle OBB collision + bypass/climb!)
        const lx = u._cwLock.tx - ux, lz = u._cwLock.tz - uz;
        const lDist = Math.hypot(lx, lz);
        if (lDist > 0.4) {
          const crossSpd = Math.max(spd, 2.4) * (u._cwTimer >= CFG.crosswalkMaxTime ? 1.45 : 1.15);
          const dxN = u._cwLock.dirX, dzN = u._cwLock.dirZ;
          const alignErr = (u._cwLock.axis === 'x') ? (u._cwLock.cz - uz) : (u._cwLock.cx - ux);
          let stepX = dxN * crossSpd + (u._cwLock.axis === 'x' ? 0 : Math.max(-2.0, Math.min(2.0, alignErr * 2.2)));
          let stepZ = dzN * crossSpd + (u._cwLock.axis === 'z' ? 0 : Math.max(-2.0, Math.min(2.0, alignErr * 2.2)));
          const sMag = Math.hypot(stepX, stepZ) || 1;
          stepX /= sMag; stepZ /= sMag;
          u._steerDirX = stepX; u._steerDirZ = stepZ;
          const mvCw = resolveColAndVehicles(ux + stepX * crossSpd * dt, uz + stepZ * crossSpd * dt, 0.46, u.y || 0);
          if (!mvCw.hit) {
            u._vehBlockT = Math.max(0, (u._vehBlockT || 0) - dt * 1.5);
            return { x: mvCw.x, z: mvCw.z, dirX: stepX, dirZ: stepZ, hit: false };
          }
          // Blocked by a vehicle while crossing the crosswalk!
          if (mvCw.hitVeh) {
            u._vehBlockT = (u._vehBlockT || 0) + dt;
            const bv = mvCw.hitVeh;
            const bypass = findVehicleBypass(ux, uz, dxN, dzN, bv);
            // If going around isn't easy on the crosswalk (blocked both sides or big detour) -> jump/climb over!
            const hardToBypass = (!bypass || bypass.cost > 2.65);
            if ((hardToBypass && u._vehBlockT >= 0.22) || u._vehBlockT >= 0.72) {
              if (startNpcCarClimb(u, mvCw.x, mvCw.z, dxN, dzN, bv)) {
                return { x: mvCw.x, z: mvCw.z, dirX: dxN, dirZ: dzN, hit: false };
              }
            }
            // Otherwise, smoothly walk around the vehicle's bumper/trunk (no clipping!)
            if (bypass) {
              const bx = bypass.sideX * 0.88 + dxN * 0.22;
              const bz = bypass.sideZ * 0.88 + dzN * 0.22;
              const bLen = Math.hypot(bx, bz) || 1;
              const bdx = bx / bLen, bdz = bz / bLen;
              const mvBp = resolveColAndVehicles(ux + bdx * crossSpd * dt, uz + bdz * crossSpd * dt, 0.46, u.y || 0);
              u._steerDirX = bdx; u._steerDirZ = bdz;
              return { x: mvBp.x, z: mvBp.z, dirX: bdx, dirZ: bdz, hit: mvBp.hit };
            }
            // Hold just outside the bumper/trunk without clipping inside
            return { x: mvCw.x, z: mvCw.z, dirX: dxN, dirZ: dzN, hit: true };
          }
        }
      } else if (u._cwLock) {
        // Check if we actually reached the opposite sidewalk or still in the road edge
        const remAlong = (u._cwLock.tx - ux) * u._cwLock.dirX + (u._cwLock.tz - uz) * u._cwLock.dirZ;
        if (remAlong > 0.8 && !isOnRoad(ux, uz) === false) {
          const crossSpd = Math.max(spd, 2.6) * ((u._cwTimer || 0) >= CFG.crosswalkMaxTime ? 1.4 : 1.1);
          const mvEnd = resolveColAndVehicles(ux + u._cwLock.dirX * crossSpd * dt, uz + u._cwLock.dirZ * crossSpd * dt, 0.46, u.y || 0);
          u._steerDirX = u._cwLock.dirX; u._steerDirZ = u._cwLock.dirZ;
          if (mvEnd.hitVeh) {
            u._vehBlockT = (u._vehBlockT || 0) + dt;
            const bypass = findVehicleBypass(ux, uz, u._cwLock.dirX, u._cwLock.dirZ, mvEnd.hitVeh);
            if ((!bypass || bypass.cost > 2.8) && u._vehBlockT >= 0.30) {
              startNpcCarClimb(u, mvEnd.x, mvEnd.z, u._cwLock.dirX, u._cwLock.dirZ, mvEnd.hitVeh);
            } else if (bypass) {
              const mvBp = resolveColAndVehicles(ux + bypass.sideX * crossSpd * dt, uz + bypass.sideZ * crossSpd * dt, 0.46, u.y || 0);
              return { x: mvBp.x, z: mvBp.z, dirX: bypass.sideX, dirZ: bypass.sideZ, hit: mvBp.hit };
            }
          }
          return { x: mvEnd.x, z: mvEnd.z, dirX: u._cwLock.dirX, dirZ: u._cwLock.dirZ, hit: mvEnd.hit };
        }
        // Safely crossed! Start mandatory >= 1.25s forward exit lock so they never bounce back
        u._cwExitDirX = u._cwLock.dirX;
        u._cwExitDirZ = u._cwLock.dirZ;
        u._cwExitLock = CFG.crosswalkExitLockTime;
        u._cwLock = null;
        u._cwTimer = 0;
      } else {
        u._cwTimer = 0;
      }

      // While in post-crosswalk exit lock, force moving away from the crosswalk (>= 1s)
      if (!u._cwLock && (u._cwExitLock || 0) > 0 && (u._cwExitDirX || u._cwExitDirZ)) {
        const gdxE = goalX - ux, gdzE = goalZ - uz;
        const gDotE = gdxE * u._cwExitDirX + gdzE * u._cwExitDirZ;
        if (gDotE < 0.2) {
          goalX = ux + u._cwExitDirX * 6.0;
          goalZ = uz + u._cwExitDirZ * 6.0;
        }
      }

      // Stuck detection & auto-unstuck recovery
      if (u._stuckCheckT === undefined) {
        u._stuckCheckT = 0; u._stuckRefX = ux; u._stuckRefZ = uz;
        u._stuckCount = 0; u._unstuckT = 0; u._unstuckSign = (u._uid % 2 === 0 ? 1 : -1);
      }
      u._stuckCheckT += dt;
      if (u._stuckCheckT >= 0.45 && spd > 0.8) {
        const moved = Math.hypot(ux - u._stuckRefX, uz - u._stuckRefZ);
        if (moved < 0.35) {
          u._stuckCount = (u._stuckCount || 0) + 1;
          u._unstuckT = 0.72;
          if (u._stuckCount % 3 === 0) u._unstuckSign *= -1;
          if (u._stuckCount >= 2 && u._cover) {
            u._cover = null;
            u._coverSearchCd = 0.85;
            u._stuckCount = 0;
          }
          // Keep _navLock intact unless genuinely hard-stuck (~2.7s immovable); then re-route to SAME locked goal
          if (u._stuckCount >= 3 && u._navLock && u._navLock.goalX !== undefined) {
            const np = NavGrid.findPath(ux, uz, u._navLock.goalX, u._navLock.goalZ, u._navLock.threatX, u._navLock.threatZ, u);
            if (np && np.length > 0) {
              u._navLock.path = np;
              u._navLock.pathIdx = 0;
            }
            u._stuckCount = 0;
          }
        } else {
          u._stuckCount = 0;
        }
        u._stuckRefX = ux; u._stuckRefZ = uz; u._stuckCheckT = 0;
      }

      const gdx = goalX - ux, gdz = goalZ - uz;
      const gLen = Math.hypot(gdx, gdz) || 1;
      let idx = gdx / gLen, idz = gdz / gLen;

      // If recovering from stuck, temporarily rotate desired vector tangentially away from wall!
      if (u._unstuckT > 0) {
        u._unstuckT = Math.max(0, u._unstuckT - dt);
        const ang = u._unstuckSign * 1.75; // ~100 deg wall-escape slide
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const rx = idx * ca - idz * sa, rz = idx * sa + idz * ca;
        idx = rx; idz = rz;
      }

      // Add anti-bottleneck separation vector
      const sep = computeSeparation(u, ux, uz);
      let prefX = idx + sep.x * 0.75;
      let prefZ = idz + sep.z * 0.75;
      const pLen = Math.hypot(prefX, prefZ) || 1;
      prefX /= pLen; prefZ /= pLen;

      let bestX = prefX, bestZ = prefZ, bestScore = -1e9;
      const probeNear = 1.45, probeFar = 2.85;
      const momX = u._steerDirX || prefX, momZ = u._steerDirZ || prefZ;
      // Pre-filter nearby moving vehicles once instead of scanning all vehicles 12x per agent
      const _mvBuf = steerContext._mvBuf || (steerContext._mvBuf = []);
      _mvBuf.length = 0;
      if (typeof vehicles !== 'undefined') {
        for (let vi = 0; vi < vehicles.length; vi++) {
          const v = vehicles[vi];
          if (!v || v.dead) continue;
          const vdx = v.x - ux, vdz = v.z - uz;
          if (vdx * vdx + vdz * vdz > 36.0) continue; // > 4.5 + probeNear
          const vvx = v.vx || 0, vvz = v.vz || 0;
          if (vvx * vvx + vvz * vvz > 3.24) _mvBuf.push(v.x, v.z);
        }
      }
      const _mvLen = _mvBuf.length;

      for (let i = 0; i < _STEER_DIRS.length; i++) {
        const dir = _STEER_DIRS[i];
        const nx1 = ux + dir.x * probeNear, nz1 = uz + dir.z * probeNear;
        const nx2 = ux + dir.x * probeFar, nz2 = uz + dir.z * probeFar;
        // Interest + smooth momentum (prevents left-right jitter)
        let score = (dir.x * prefX + dir.z * prefZ) * 1.15 + (dir.x * momX + dir.z * momZ) * 0.25;
        // Strong road avoidance unless in immediate gunfire/tank danger (crosswalks & sidewalks = 0!)
        score -= getSurfacePenalty(nx1, nz1, u) * 0.95;
        // Two-stage wall + exact vehicle OBB feelers (covers stopped cars, front bumper & rear trunk!)
        const col1 = resolveColAndVehicles(nx1, nz1, 0.55, u.y || 0);
        if (col1.hit) score -= (col1.hitVeh ? 3.1 : 2.8);
        else {
          const col2 = resolveColAndVehicles(nx2, nz2, 0.52, u.y || 0);
          if (col2.hit) score -= (col2.hitVeh ? 1.45 : 1.05);
        }
        // Moving vehicle extra safety buffer (pre-filtered coords, squared distance check)
        for (let mi = 0; mi < _mvLen; mi += 2) {
          const vdx = _mvBuf[mi] - nx1, vdz = _mvBuf[mi + 1] - nz1;
          if (vdx * vdx + vdz * vdz < 20.25) score -= 1.85;
        }
        if (score > bestScore) { bestScore = score; bestX = dir.x; bestZ = dir.z; }
      }

      // Smooth steering direction slightly
      const blend = Math.min(1, dt * 11);
      const sx = momX + (bestX - momX) * blend;
      const sz = momZ + (bestZ - momZ) * blend;
      const sLen = Math.hypot(sx, sz) || 1;
      u._steerDirX = sx / sLen;
      u._steerDirZ = sz / sLen;

      const mv = resolveColAndVehicles(ux + u._steerDirX * spd * dt, uz + u._steerDirZ * spd * dt, 0.48, u.y || 0);
      if (!mv.hit) {
        u._vehBlockT = Math.max(0, (u._vehBlockT || 0) - dt * 1.2);
      } else if (mv.hitVeh) {
        u._vehBlockT = (u._vehBlockT || 0) + dt;
        // Mostly go around! Only climb/jump over if stuck against vehicle with no easy bypass
        const bv = mv.hitVeh;
        const bypass = findVehicleBypass(ux, uz, idx, idz, bv);
        if (u._vehBlockT >= 0.85 && (!bypass || bypass.cost > 2.9)) {
          if (startNpcCarClimb(u, mv.x, mv.z, idx, idz, bv)) {
            return { x: mv.x, z: mv.z, dirX: idx, dirZ: idz, hit: false };
          }
        }
      }
      // Instant perpendicular wall/vehicle-slide fallback if this frame still collided
      if (mv.hit) {
        const slideA = resolveColAndVehicles(ux + (-u._steerDirZ) * spd * dt * 0.85, uz + u._steerDirX * spd * dt * 0.85, 0.48, u.y || 0);
        const slideB = resolveColAndVehicles(ux + u._steerDirZ * spd * dt * 0.85, uz + (-u._steerDirX) * spd * dt * 0.85, 0.48, u.y || 0);
        const da = (slideA.x - goalX) ** 2 + (slideA.z - goalZ) ** 2;
        const db = (slideB.x - goalX) ** 2 + (slideB.z - goalZ) ** 2;
        const pick = da <= db ? slideA : slideB;
        if (!pick.hit) return { x: pick.x, z: pick.z, dirX: u._steerDirX, dirZ: u._steerDirZ, hit: false };
      }
      return { x: mv.x, z: mv.z, dirX: u._steerDirX, dirZ: u._steerDirZ, hit: mv.hit };
    }

    // =====================================================================
    // CIVILIAN TRAFFIC DRIVER AI (Unified Utility AI + Lane/Turn + 2-Hit Ram)
    // Drivers share the same UtilityAI brain with lower fear inside a car,
    // strict right-hand lane keeping (never oncoming), right/left turns at
    // intersections, high crash avoidance penalty, and 2-hit ramming (max 30m reverse).
    // =====================================================================
    const INTER_COORDS = [-96, 0, 96];

    function initTrafficDriver(v) {
      if (v.driver) return v.driver;
      const d = {
        id: 'drv_' + (v.spec && v.spec.name || Math.random()),
        x: v.x, z: v.z, y: 0, hp: 100, maxHp: 100, dead: false,
        state: 'PATROL', fleeTimer: 0, isDriver: true, veh: v
      };
      initAiTraits(d, 'npc');
      d.fearMult = 0.62; // Lower fear inside a car (steel shell!)
      d.armed = false;   // Regular traffic drivers don't shoot out windows randomly
      d._ramPhase = null; // null | 'charge' | 'reverse'
      d._ramHitsLeft = 2;
      d._ramRevDist = 0;
      d._ramStartX = 0; d._ramStartZ = 0;
      v.driver = d;
      // Personality & Mass Driving Profile (Stage A: connects UtilityAI traits directly to vehicle feel)
      const _mass = (v.spec && v.spec.mass) ? v.spec.mass : 1450;
      const _massF = Math.max(0.55, Math.min(1.45, 1450 / _mass));
      const _tN = Math.max(0, Math.min(1, (d.temper || 5) / 10));
      const _eN = Math.max(0, Math.min(1, ((d.empathy === undefined ? 5 : d.empathy) / 10)));
      const _cN = Math.max(0, Math.min(1, (d.courage || 5) / 10));
      v._drvMassF = _massF;
      v._drvCruise = 8.2 + _tN * 4.8 + (_cN - 0.5) * 1.2;
      v._drvAccel = (1.6 + _tN * 1.8) * _massF;
      v._drvBrake = (4.6 + _eN * 2.4) * (0.75 + _massF * 0.25);
      v._drvLookDist = 9.0 + _eN * 5.0 - _tN * 1.8;
      v._drvYieldWait = 1.6 + _eN * 2.2 - _tN * 0.8;
      v._drvPitch = 0;
      v._drvRoll = 0;
      v._prevTSpd = (typeof v._tSpd === 'number') ? v._tSpd : v._drvCruise;
      v._tSpd = (typeof v._tSpd === 'number') ? v._tSpd : v._drvCruise;
      v._turnCooldown = 0;
      v._roadCoord = (v.laneAxis === 'z')
        ? (INTER_COORDS.reduce((b, c) => Math.abs(v.x - c) < Math.abs(v.x - b) ? c : b, 0))
        : (INTER_COORDS.reduce((b, c) => Math.abs(v.z - c) < Math.abs(v.z - b) ? c : b, 0));
      v._turning = null; // { targetAxis, targetDir, targetRoad, t }
      return d;
    }

    function laneCenterOffset(axis, dir) {
      // Right-hand driving rule matching city spawn:
      // +z -> x-4, -z -> x+4, +x -> z+4, -x -> z-4
      if (axis === 'z') return dir > 0 ? -4.0 : 4.0;
      return dir > 0 ? 4.0 : -4.0;
    }

    function pickIntersectionTurn(v, ix, iz) {
      const fwdX = v.laneAxis === 'x' ? v.laneDir : 0;
      const fwdZ = v.laneAxis === 'z' ? v.laneDir : 0;
      // Right turn vector in XZ plane (assuming +Y up): (-fz, fx); Left: (fz, -fx)
      const options = [
        { axis: v.laneAxis, dir: v.laneDir, w: 0.42 }, // straight
        { axis: (v.laneAxis === 'z' ? 'x' : 'z'), dir: (v.laneAxis === 'z' ? -fwdZ : fwdX), w: 0.30 }, // right
        { axis: (v.laneAxis === 'z' ? 'x' : 'z'), dir: (v.laneAxis === 'z' ? fwdZ : -fwdX), w: 0.28 }  // left
      ];
      // Filter out options that go off the main city grid (-96..96)
      const valid = options.filter(o => {
        const nextX = ix + (o.axis === 'x' ? o.dir * 60 : 0);
        const nextZ = iz + (o.axis === 'z' ? o.dir * 60 : 0);
        return Math.abs(nextX) <= 180 && Math.abs(nextZ) <= 180;
      });
      const pool = valid.length > 0 ? valid : options;
      const totW = pool.reduce((s, o) => s + o.w, 0);
      let r = Math.random() * totW;
      for (let i = 0; i < pool.length; i++) {
        r -= pool[i].w;
        if (r <= 0) return pool[i];
      }
      return pool[0];
    }

    function stepTrafficDriver(v, dt, totT) {
      const drv = initTrafficDriver(v);
      drv.x = v.x; drv.z = v.z; drv.hp = Math.max(0, (v.hp / (v.spec.maxHp || 170)) * 100);
      drv._underFire = Math.max(0, (drv._underFire || 0) - dt);
      drv._callPoliceCd = Math.max(0, (drv._callPoliceCd || 0) - dt);
      if (v._panicTimer > 0) {
        v._panicTimer -= dt;
        if (v._panicTimer <= 0) { v._panicTimer = 0; v._panicLevel = 0; }
      }
      v._turnCooldown = Math.max(0, (v._turnCooldown || 0) - dt);

      const dToPlayer = Math.hypot(state.x - v.x, state.z - v.z);
      const losPlayer = !state.dead && dToPlayer < 60 && hasLineOfSight(v.x, v.z, state.x, state.z, 1.4);
      const act = evaluateUnit(drv, v.x, v.z, 'npc', npcs, false, dToPlayer, losPlayer, drv.hp / 100, dt);

      // If driver has active threat from player's vehicle ram/attack, allow 2-hit FIGHT ram!
      const playerInVeh = !!state.inVehicle;
      if (act === 'FIGHT' && playerInVeh && !state.dead && drv._ramHitsLeft > 0) {
        if (!drv._ramPhase) {
          drv._ramPhase = 'charge';
          drv._ramRevDist = 0;
        }
        const dx = state.x - v.x, dz = state.z - v.z;
        const dist = Math.max(0.1, Math.hypot(dx, dz));
        const targetYaw = Math.atan2(-dx, -dz);

        if (drv._ramPhase === 'charge') {
          let diff = targetYaw - v.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          v.yaw += diff * Math.min(1, dt * 4.5);
          const ramSpd = 21.5;
          v._tSpd += (ramSpd - v._tSpd) * Math.min(1, dt * 3.8);
          const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw);
          const col = resolveCol(v.x + fx * v._tSpd * dt, v.z + fz * v._tSpd * dt, 1.85, 0);
          v.x = col.x; v.z = col.z;
          // Impact with player vehicle ONLY decrements _ramHitsLeft; walls trigger reverse/replan!
          const _distToPl = Math.hypot(state.x - v.x, state.z - v.z);
          const hitPlayerVeh = (_distToPl < 4.8 && !!state.inVehicle);
          if (hitPlayerVeh) {
            drv._ramWallHits = 0;
            if (state.inVehicle.vehType !== 'tank') {
              state.inVehicle.hp = Math.max(10, state.inVehicle.hp - 22);
              state.shakeAmp = Math.max(state.shakeAmp || 0, 0.16);
              AudioSys.hit();
              emitSmoke((v.x + state.x) * 0.5, 0.9, (v.z + state.z) * 0.5, 0xe2e8f0);
            }
            drv._ramHitsLeft = Math.max(0, drv._ramHitsLeft - 1);
            if (drv._ramHitsLeft > 0) {
              drv._ramPhase = 'reverse';
              drv._ramStartX = v.x; drv._ramStartZ = v.z;
              drv._ramRevDist = 0;
              v._tSpd = -2.0;
            } else {
              // Done with rams against player -> flee!
              drv._ramPhase = null;
              drv._uaiAction = 'FLEE';
              v._panicTimer = 10;
            }
          } else if (col.hit) {
            // Wall/obstacle hit: DO NOT decrement _ramHitsLeft; brake & reverse/replan!
            drv._ramWallHits = (drv._ramWallHits || 0) + 1;
            v._tSpd = 0;
            if (drv._ramWallHits >= 2) {
              drv._ramPhase = null;
              drv._ramWallHits = 0;
              drv._uaiAction = 'FLEE';
              v._panicTimer = 8;
            } else {
              drv._ramPhase = 'reverse';
              drv._ramStartX = v.x; drv._ramStartZ = v.z;
              drv._ramRevDist = 0;
              v._tSpd = -2.0;
            }
          }
        } else if (drv._ramPhase === 'reverse') {
          // Reverse away as far as possible, max 30m between collisions
          const bx = Math.sin(v.yaw), bz = Math.cos(v.yaw);
          const revSpd = -10.5;
          const nextX = v.x + bx * Math.abs(revSpd) * dt;
          const nextZ = v.z + bz * Math.abs(revSpd) * dt;
          const col = resolveCol(nextX, nextZ, 1.85, 0);
          // Check obstacle behind
          let blockedBack = col.hit;
          if (!blockedBack) {
            for (let oi = 0; oi < vehicles.length; oi++) {
              const ov = vehicles[oi];
              if (!ov || ov === v || ov.dead) continue;
              if (Math.hypot(ov.x - nextX, ov.z - nextZ) < 4.2) { blockedBack = true; break; }
            }
          }
          if (!blockedBack) {
            v.x = col.x; v.z = col.z;
            drv._ramRevDist = Math.hypot(v.x - drv._ramStartX, v.z - drv._ramStartZ);
          }
          v._tSpd = blockedBack ? 0 : revSpd;
          if (blockedBack || drv._ramRevDist >= 30.0) {
            drv._ramPhase = 'charge';
            v._tSpd = 2.0;
          }
        }
        v.mesh.position.set(v.x, 0, v.z);
        v.mesh.rotation.y = v.yaw;
        if (v.mesh.visible && dToPlayer < 110) v.wheels.forEach(w => w.children[0].rotation.x -= v._tSpd * dt * 2);
        return;
      } else {
        drv._ramPhase = null;
      }

      // Strict Orthogonal Road Graph: [-96, 0, 96] x [-96, 0, 96]
      // Cars ALWAYS travel from one intersection node (_segFrom) to an adjacent node (_segTo)
      // along a single axis (NEVER diagonal across sidewalks/buildings!)
      const GRID_COORDS = [-96, 0, 96];
      const snapGrid = (val) => GRID_COORDS.reduce((b, c) => Math.abs(val - c) < Math.abs(val - b) ? c : b, 0);
      if (!v._segFrom || !v._segTo) {
        const sx = snapGrid(v.x), sz = snapGrid(v.z);
        v._roadCoord = v.laneAxis === 'z' ? sx : sz;
        v._segFrom = [sx, sz];
        const nx = v.laneAxis === 'x' ? sx + v.laneDir * 96 : sx;
        const nz = v.laneAxis === 'z' ? sz + v.laneDir * 96 : sz;
        v._segTo = [Math.max(-96, Math.min(96, nx)), Math.max(-96, Math.min(96, nz))];
        if (v._segFrom[0] === v._segTo[0] && v._segFrom[1] === v._segTo[1]) {
          v.laneDir *= -1;
          v._segTo = [v.laneAxis === 'x' ? sx + v.laneDir * 96 : sx, v.laneAxis === 'z' ? sz + v.laneDir * 96 : sz];
        }
      }

      const wpNode = v._segTo;
      let fwdX = v.laneAxis === 'x' ? v.laneDir : 0;
      let fwdZ = v.laneAxis === 'z' ? v.laneDir : 0;

      // Exact position along current road axis relative to target intersection center
      const ixDistAhead = (v.laneAxis === 'x' ? (wpNode[0] - v.x) * fwdX : (wpNode[1] - v.z) * fwdZ);

      // Stage B: Smooth quadratic Bezier intersection turn (no teleport snap onto the new lane!)
      if (!v._turnCurve && ixDistAhead <= 9.5) {
        const ix = wpNode[0], iz = wpNode[1];
        const prevX = v._segFrom[0], prevZ = v._segFrom[1];
        const prevAxis = v.laneAxis, prevDir = v.laneDir;
        const neighbors = [];
        for (let d = 0; d < 4; d++) {
          const dx = d === 0 ? 96 : (d === 1 ? -96 : 0);
          const dz = d === 2 ? 96 : (d === 3 ? -96 : 0);
          const nx = ix + dx, nz = iz + dz;
          if (Math.abs(nx) > 96 || Math.abs(nz) > 96) continue;
          neighbors.push({ x: nx, z: nz, axis: dx !== 0 ? 'x' : 'z', dir: dx !== 0 ? (dx > 0 ? 1 : -1) : (dz > 0 ? 1 : -1) });
        }
        const nonBack = neighbors.filter(nb => !(nb.x === prevX && nb.z === prevZ));
        const pool = nonBack.length > 0 ? nonBack : neighbors;
        const preferredTurn = pickIntersectionTurn(v, ix, iz);
        const pick = pool.find(nb => nb.axis === preferredTurn.axis && nb.dir === preferredTurn.dir)
          || pool[Math.floor(Math.random() * pool.length)];

        v._segFrom = [ix, iz];
        v._segTo = [pick.x, pick.z];
        v.laneAxis = pick.axis;
        v.laneDir = pick.dir;
        v._roadCoord = (pick.axis === 'z') ? ix : iz;
        fwdX = v.laneAxis === 'x' ? v.laneDir : 0;
        fwdZ = v.laneAxis === 'z' ? v.laneDir : 0;
        const entryOff = laneCenterOffset(v.laneAxis, v.laneDir);
        const isStraight = (pick.axis === prevAxis && pick.dir === prevDir);
        if (!isStraight) {
          // Exit anchor 9.5m past intersection center squarely on the new right-hand lane
          const p2x = (v.laneAxis === 'z') ? (v._roadCoord + entryOff) : (ix + v.laneDir * 9.5);
          const p2z = (v.laneAxis === 'z') ? (iz + v.laneDir * 9.5) : (v._roadCoord + entryOff);
          // Control point sits at the natural intersection corner where incoming & outgoing lane lines meet
          const cx = (prevAxis === 'z') ? v.x : p2x;
          const cz = (prevAxis === 'x') ? v.z : p2z;
          const estLen = Math.max(8.0, 0.55 * (Math.hypot(cx - v.x, cz - v.z) + Math.hypot(p2x - cx, p2z - cz)) + 0.45 * Math.hypot(p2x - v.x, p2z - v.z));
          v._turnCurve = { p0x: v.x, p0z: v.z, cx, cz, p2x, p2z, t: 0, len: estLen };
          v._turning = true;
        } else {
          v._turnCurve = null;
          v._turning = null;
        }
        v._yieldWait = 0;
      }

      // Stop-line check: yield to car already inside intersection OR approaching from the RIGHT
      let yieldStop = false;
      const atStopLine = (ixDistAhead > 11.5 && ixDistAhead < 20.0);
      if (atStopLine && act !== 'FLEE') {
        const rightX = -fwdZ, rightZ = fwdX;
        for (let oi = 0; oi < vehicles.length; oi++) {
          const ov = vehicles[oi];
          if (!ov || ov === v || ov.dead) continue;
          const dOvIx = Math.hypot(ov.x - wpNode[0], ov.z - wpNode[1]);
          if (dOvIx < 11.5) { yieldStop = true; break; }
          if (dOvIx < 24.0) {
            const ovSpd = ov.isTraffic ? Math.abs(ov._tSpd || 0) : Math.hypot(ov.vx || 0, ov.vz || 0);
            if (ovSpd > 1.2) {
              const relX = ov.x - wpNode[0], relZ = ov.z - wpNode[1];
              const onMyRight = (relX * rightX + relZ * rightZ) > 6.5;
              if (onMyRight) {
                const ovFx = -Math.sin(ov.yaw || 0), ovFz = -Math.cos(ov.yaw || 0);
                // Yield ONLY if approaching the intersection center along a converging path
                const distNorm = Math.max(0.1, dOvIx);
                const approachCos = (ovFx * (-relX) + ovFz * (-relZ)) / distNorm;
                if (approachCos > 0.62) { yieldStop = true; break; }
              }
            }
          }
        }
        if (yieldStop) {
          v._yieldWait = (v._yieldWait || 0) + dt;
          const myIdx = (v._vehIdx !== undefined ? v._vehIdx : (v._vehIdx = Math.max(0, vehicles.indexOf(v))));
          if (v._yieldWait > (v._drvYieldWait || 2.6) + (myIdx % 4) * 0.35) { yieldStop = false; v._yieldWait = 0; }
        } else {
          v._yieldWait = 0;
        }
      } else {
        v._yieldWait = 0;
      }

      // Collision avoidance + calm, slow detour around stuck pedestrians/obstacles
      let blockedAhead = yieldStop;
      let detourTarget = 0;       // desired lateral shift relative to right-hand lane center
      let bypassActive = false;   // true when calmly creeping around an obstacle
      const rightVecX = -fwdZ, rightVecZ = fwdX;
      const baseLaneOff = laneCenterOffset(v.laneAxis, v.laneDir);
      const baseLaneCoord = v._roadCoord + baseLaneOff;
      const lookDist = (act === 'FLEE' || v._panicTimer > 0) ? Math.max(10.0, (v._drvLookDist || 11.5) * 1.08) : (v._drvLookDist || 11.5);

      // Helper: compute a safe lateral bypass shift that stays INSIDE road width (±8.4m from road center)
      const calcBypassShift = (obsX, obsZ, clearance) => {
        const obsCoord = (v.laneAxis === 'z') ? obsX : obsZ;
        const obsFromCenter = obsCoord - v._roadCoord;
        // Prefer steering away from the side where the person is standing
        const dirAway = (obsFromCenter >= baseLaneOff) ? -1 : 1;
        let shift = (obsFromCenter - baseLaneOff) + dirAway * clearance;
        // Clamp final coordinate to stay strictly inside the asphalt road (never climb sidewalks!)
        const minShift = -8.2 - baseLaneOff;
        const maxShift =  8.2 - baseLaneOff;
        if (baseLaneOff + shift < -8.2 || baseLaneOff + shift > 8.2) {
          shift = (obsFromCenter - baseLaneOff) - dirAway * clearance;
        }
        return Math.max(minShift, Math.min(maxShift, Math.max(-5.2, Math.min(5.2, shift))));
      };

      // 1. Player on foot or in vehicle ahead
      const pAhead = (state.x - v.x) * fwdX + (state.z - v.z) * fwdZ;
      const pLatSigned = (state.x - v.x) * rightVecX + (state.z - v.z) * rightVecZ;
      const pLat = Math.abs(pLatSigned);
      let obsFound = false, obsX = 0, obsZ = 0, obsAhead = 999, obsClear = 3.2;

      if (!state.inVehicle && pAhead > 0.8 && pAhead < 13.0 && pLat < 2.8) {
        obsFound = true; obsX = state.x; obsZ = state.z; obsAhead = pAhead; obsClear = 3.1;
      } else if (state.inVehicle && pAhead > 1.2 && pAhead < lookDist && pLat < 2.5) {
        blockedAhead = true;
      }

      // 2. Vehicles ahead in our lane
      if (!blockedAhead) {
        for (let oi = 0; oi < vehicles.length; oi++) {
          const ov = vehicles[oi];
          if (ov === v || ov.dead) continue;
          const oAhead = (ov.x - v.x) * fwdX + (ov.z - v.z) * fwdZ;
          const oLat = Math.abs((ov.x - v.x) * rightVecX + (ov.z - v.z) * rightVecZ);
          if (oAhead > 1.5 && oAhead < lookDist + 0.5 && oLat < 2.3) {
            blockedAhead = true;
            // If a stopped/stuck vehicle sits in front of us outside a yield line, calmly go around after 1.6s
            const oSpd = ov.isTraffic ? Math.abs(ov._tSpd || 0) : Math.hypot(ov.vx || 0, ov.vz || 0);
            if (!yieldStop && oSpd < 1.2 && !obsFound) {
              obsFound = true; obsX = ov.x; obsZ = ov.z; obsAhead = oAhead; obsClear = 3.6;
            }
            break;
          }
        }
      }

      // 3. Pedestrians ahead (even stuck on a crosswalk!) -> calmly slow down & steer around them!
      if (!yieldStop && act !== 'FLEE') {
        for (let ni = 0; ni < npcs.length; ni++) {
          const n = npcs[ni];
          if (!n || n.dead) continue;
          const nAhead = (n.x - v.x) * fwdX + (n.z - v.z) * fwdZ;
          const nLat = Math.abs((n.x - v.x) * rightVecX + (n.z - v.z) * rightVecZ);
          if (nAhead > 0.6 && nAhead < 13.0 && nLat < 2.75 && nAhead < obsAhead) {
            obsFound = true; obsX = n.x; obsZ = n.z; obsAhead = nAhead; obsClear = 3.0;
          }
        }
      }

      if (obsFound && !yieldStop) {
        v._detourTimer = (v._detourTimer || 0) + dt;
        const needShift = calcBypassShift(obsX, obsZ, obsClear);
        // Immediately begin calm gentle steering around a pedestrian; wait 1.5s for a stopped car
        if (obsClear < 3.4 || v._detourTimer > 1.5) {
          detourTarget = needShift;
          bypassActive = true;
          // Only fully stop if right on top of the person (< 3.4m) AND not yet shifted clear
          const curOff = ((v.laneAxis === 'z') ? v.x : v.z) - baseLaneCoord;
          const obsOff = ((v.laneAxis === 'z') ? obsX : obsZ) - baseLaneCoord;
          const stillDirectlyInPath = Math.abs(curOff - obsOff) < 1.9;
          if (obsAhead < 3.4 && stillDirectlyInPath) {
            blockedAhead = true;
          } else {
            blockedAhead = false;
          }
        }
      } else {
        v._detourTimer = Math.max(0, (v._detourTimer || 0) - dt * 1.5);
      }

      // Smoothly blend lateral detour offset (calm, unhurried lane drift)
      v._detourOff = (v._detourOff || 0);
      v._detourOff += (detourTarget - v._detourOff) * Math.min(1, dt * (bypassActive ? 2.6 : 1.8));
      const desiredLaneCoord = baseLaneCoord + v._detourOff;
      let latErr = 0;
      if (v.laneAxis === 'z') latErr = desiredLaneCoord - v.x;
      else latErr = desiredLaneCoord - v.z;
      latErr = Math.max(-4.5, Math.min(4.5, latErr));

      const isDirectHitPanic = (v._panicLevel === 2 && v._panicTimer > 0);
      const isNearShotPanic = (!isDirectHitPanic && (act === 'FLEE' || v._panicTimer > 0));
      const maxCarSpd = Math.max(28.0, (v.spec && v.spec.maxSpeed) || 34.0);
      const _drvC = v._drvCruise || 10.5;
      const _drvM = v._drvMassF || 1.0;
      const baseCruise = isDirectHitPanic
        ? (v._turning ? 16.0 : maxCarSpd)
        : (isNearShotPanic ? (v._turning ? 11.0 : 18.5) : (v._turning ? Math.max(5.5, _drvC * 0.65) : _drvC));
      const calmBypassSpd = isDirectHitPanic ? 12.0 : (isNearShotPanic ? 8.5 : 4.6);
      const targetTSpd = blockedAhead ? 0 : (bypassActive || Math.abs(v._detourOff) > 0.45 ? Math.min(baseCruise, calmBypassSpd) : baseCruise);
      const accelRate = blockedAhead
        ? (v._drvBrake || 6.2)
        : (isDirectHitPanic ? (4.8 * _drvM) : (isNearShotPanic ? (3.2 * _drvM) : (bypassActive ? (1.8 * _drvM) : (v._drvAccel || 2.6))));
      const _prevTSpd = v._tSpd;
      v._tSpd += (targetTSpd - v._tSpd) * Math.min(1, dt * accelRate);
      const _longAccel = (v._tSpd - _prevTSpd) / Math.max(0.016, dt);
      if (v.blMat && v.blMat.color) v.blMat.color.setHex(blockedAhead ? 0xff1e1e : (bypassActive ? 0xf59e0b : 0x7f1d1d));

      // Don't fight active crash drift-spin rotation
      const _inCrashSpin = ((v._pushedTimer || 0) > 0.1 || Math.abs(v._spinVel || 0) > 0.08);
      let steerDirX = fwdX, steerDirZ = fwdZ;
      if (v._turnCurve && !_inCrashSpin) {
        const tc = v._turnCurve;
        tc.t = Math.min(1, tc.t + (v._tSpd * dt) / Math.max(4.0, tc.len));
        const u = 1 - tc.t;
        const nextX = u * u * tc.p0x + 2 * u * tc.t * tc.cx + tc.t * tc.t * tc.p2x;
        const nextZ = u * u * tc.p0z + 2 * u * tc.t * tc.cz + tc.t * tc.t * tc.p2z;
        const tanX = 2 * u * (tc.cx - tc.p0x) + 2 * tc.t * (tc.p2x - tc.cx);
        const tanZ = 2 * u * (tc.cz - tc.p0z) + 2 * tc.t * (tc.p2z - tc.cz);
        const tanLen = Math.hypot(tanX, tanZ);
        if (tanLen > 0.05) { steerDirX = tanX / tanLen; steerDirZ = tanZ / tanLen; }
        const col = resolveCol(nextX, nextZ, 1.8, 0);
        if (col.hit) {
          v._tSpd = 0;
          v.vx = 0;
          v.vz = 0;
        } else {
          v.vx = (col.x - v.x) / Math.max(0.016, dt);
          v.vz = (col.z - v.z) / Math.max(0.016, dt);
          v.speed = Math.hypot(v.vx, v.vz);
          v.x = col.x; v.z = col.z;
        }
        if (tc.t >= 1) {
          v._turnCurve = null;
          v._turning = null;
        }
      } else {
        if (_inCrashSpin) {
          v._turnCurve = null;
          v._turning = null;
        } else {
          // Stage C: Real vx/vz velocity-vector propulsion with directional tire grip & momentum
          const desVx = fwdX * v._tSpd + (v.laneAxis === 'z' ? latErr * 1.55 : 0);
          const desVz = fwdZ * v._tSpd + (v.laneAxis === 'x' ? latErr * 1.55 : 0);
          const _curYaw = v.yaw || 0;
          const _cFx = -Math.sin(_curYaw), _cFz = -Math.cos(_curYaw);
          const _cRx = _cFz, _cRz = -_cFx;

          if (typeof v.vx !== 'number') v.vx = desVx;
          if (typeof v.vz !== 'number') v.vz = desVz;

          const _fwdCur = v.vx * _cFx + v.vz * _cFz;
          const _latCur = v.vx * _cRx + v.vz * _cRz;
          const _fwdDes = desVx * _cFx + desVz * _cFz;
          const _latDes = desVx * _cRx + desVz * _cRz;

          // Heavy cars respond slightly slower longitudinally; tire grip resists sideways slip
          const _longGain = Math.min(1, dt * (blockedAhead ? (v._drvBrake || 6.2) : (2.8 + (v._drvMassF || 1.0) * 1.9)));
          const _tireGrip = (isDirectHitPanic || isNearShotPanic) ? 3.8 : 6.2;
          const _latGain = Math.min(1, dt * _tireGrip);

          const _newFwd = _fwdCur + (_fwdDes - _fwdCur) * _longGain;
          const _newLat = _latCur + (_latDes - _latCur) * _latGain;
          v.vx = _cFx * _newFwd + _cRx * _newLat;
          v.vz = _cFz * _newFwd + _cRz * _newLat;

          const col = resolveCol(v.x + v.vx * dt, v.z + v.vz * dt, 1.8, 0);
          if (col.hit) {
            const _lc = v._roadCoord + laneCenterOffset(v.laneAxis, v.laneDir);
            if (v.laneAxis === 'z') v.x += (_lc - v.x) * 0.45;
            else v.z += (_lc - v.z) * 0.45;
            v.vx *= -0.15;
            v.vz *= -0.15;
            v._tSpd = 0;
          } else {
            v.x = col.x; v.z = col.z;
          }
          v.speed = Math.hypot(v.vx, v.vz);
        }
      }

      const _oldYaw = v.yaw || 0;
      if (!_inCrashSpin) {
        const targetYaw = Math.atan2(-steerDirX, -steerDirZ);
        let yDiff = targetYaw - v.yaw;
        while (yDiff > Math.PI) yDiff -= Math.PI * 2;
        while (yDiff < -Math.PI) yDiff += Math.PI * 2;
        const _turnRate = 3.2 + (v._drvMassF || 1.0) * 2.2;
        v.yaw += yDiff * Math.min(1, dt * _turnRate);
      }
      let _dYaw = (v.yaw || 0) - _oldYaw;
      while (_dYaw > Math.PI) _dYaw -= Math.PI * 2;
      while (_dYaw < -Math.PI) _dYaw += Math.PI * 2;
      const _yawRate = _dYaw / Math.max(0.016, dt);

      // Weighty chassis suspension tilt (pitch on accel/brake, roll on cornering)
      const _weightInv = 1 / Math.max(0.55, v._drvMassF || 1.0);
      const _tgtPitch = Math.max(-0.075, Math.min(0.075, _longAccel * 0.0042 * _weightInv));
      const _tgtRoll = Math.max(-0.09, Math.min(0.09, -_yawRate * v._tSpd * 0.0028 * _weightInv));
      v._drvPitch = (v._drvPitch || 0) + (_tgtPitch - (v._drvPitch || 0)) * Math.min(1, dt * 6.5);
      v._drvRoll = (v._drvRoll || 0) + (_tgtRoll - (v._drvRoll || 0)) * Math.min(1, dt * 6.5);

      v.mesh.position.set(v.x, (v._rollLift || 0), v.z);
      v.mesh.rotation.y = v.yaw;
      if (!v._flipped && Math.abs(v._rollVel || 0) < 0.05) {
        v.mesh.rotation.x = v._drvPitch;
        v.mesh.rotation.z = v._drvRoll;
      }
      if (v.mesh.visible && dToPlayer < 110) v.wheels.forEach(w => w.children[0].rotation.x -= v._tSpd * dt * 2);
    }

    let _dbgCanvas = null, _dbgCtx = null;
    const _projV = new THREE.Vector3();

    function ensureDebugCanvas() {
      if (!_dbgCanvas) {
        _dbgCanvas = document.getElementById('uaiDebugCanvas');
        if (_dbgCanvas) _dbgCtx = _dbgCanvas.getContext('2d');
      }
      if (!_dbgCanvas) return null;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.floor(window.innerWidth * dpr);
      const h = Math.floor(window.innerHeight * dpr);
      if (_dbgCanvas.width !== w || _dbgCanvas.height !== h) {
        _dbgCanvas.width = w;
        _dbgCanvas.height = h;
      }
      _dbgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return _dbgCtx;
    }

    function toggleDebug(force) {
      CFG.debug = (typeof force === 'boolean') ? force : !CFG.debug;
      const btn = document.getElementById('btnUaiDebug');
      if (btn) btn.classList.toggle('on', CFG.debug);
      const cv = document.getElementById('uaiDebugCanvas');
      if (cv) cv.style.display = CFG.debug ? 'block' : 'none';
      showToast(CFG.debug ? '🧠 Utility AI Debug: ON (U)' : '🧠 Utility AI Debug: OFF');
      return CFG.debug;
    }

    let _lastDbgDrawT = 0;
    function drawDebugOverlay() {
      if (!CFG.debug || !camera) return;
      const _dbgNow = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      if (_dbgNow - _lastDbgDrawT < 120) return;
      _lastDbgDrawT = _dbgNow;
      const ctx = ensureDebugCanvas();
      if (!ctx) return;
      const vw = window.innerWidth, vh = window.innerHeight;
      ctx.clearRect(0, 0, vw, vh);

      const candidates = [];
      const pushUnit = (u, x, y, z, name, roleTag) => {
        if (!u || u.dead || !u._uaiAction) return;
        const dist = Math.hypot(x - state.x, z - state.z);
        if (dist > CFG.debugMaxDist) return;
        _projV.set(x, y + 2.45, z).project(camera);
        if (_projV.z < -1 || _projV.z > 1) return;
        const sx = (_projV.x * 0.5 + 0.5) * vw;
        const sy = (-_projV.y * 0.5 + 0.5) * vh;
        if (sx < -70 || sx > vw + 70 || sy < -50 || sy > vh + 50) return;
        candidates.push({ u, sx, sy, dist, name, roleTag });
      };

      for (let i = 0; i < npcs.length; i++) {
        const n = npcs[i];
        if (n.mesh && n.mesh.visible) pushUnit(n, n.x, n.y || 0, n.z, (n.tpl && n.tpl.name) || 'NPC', 'CIV');
      }
      for (let i = 0; i < policeUnits.length; i++) {
        const p = policeUnits[i];
        if (p.dismounted && p.officer && p.officer.visible) pushUnit(p, p.ox, getGroundHeight(p.ox, p.oz, 0), p.oz, 'POL', 'POL');
      }
      for (let i = 0; i < barricadeOfficers.length; i++) {
        const b = barricadeOfficers[i];
        if (b.officer && b.officer.visible) pushUnit(b, b.x, getGroundHeight(b.x, b.z, 0), b.z, 'BAR', 'BAR');
      }
      for (let i = 0; i < baseSoldiers.length; i++) {
        const s = baseSoldiers[i];
        if (s.mesh && s.mesh.visible) pushUnit(s, s.x, s.y || 0, s.z, 'SOL', 'SOL');
      }
      if (typeof vehicles !== 'undefined') {
        for (let i = 0; i < vehicles.length; i++) {
          const v = vehicles[i];
          if (v && v.isTraffic && !v.dead && state.inVehicle !== v && v.driver && v.mesh && v.mesh.visible) {
            pushUnit(v.driver, v.x, (v.y || 0) + 0.5, v.z, 'DRV', 'DRV');
          }
        }
      }

      candidates.sort((a, b) => a.dist - b.dist);
      const count = Math.min(candidates.length, Math.min(CFG.debugMaxLabels || 10, 10));

      ctx.direction = 'ltr';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const placedRects = [];

      for (let i = 0; i < count; i++) {
        const c = candidates[i];
        const u = c.u;
        const act = u._uaiAction || 'PATROL';
        const meta = ACTION_META[act] || ACTION_META.PATROL;
        const sc = (u._uaiScore || 0).toFixed(2);
        const top = u._uaiTop3 || [];
        const runnerStr = top.slice(1, 3).map(r => `${r.id.slice(0, 4)}:${r.score.toFixed(2)}`).join(' ');
        const p = u._uaiPerception || { fearKind: 'NONE', trust: 0, preemptive: 0, armed: false, target: '-' };
        const wFlag = p.armed ? 'W' : '-';
        const rTag = u.isChild ? 'CLD' : c.roleTag;
        const line1 = `[${rTag}:${wFlag}] ${act} ${sc}`;
        const line2 = `${runnerStr} F${u.fighter||5}/C${u.courage||5}/E${u.empathy===undefined?1:u.empathy}/T${u.temper||5}`;
        const hasLkp = (u._lkpT > 0 && ((typeof totT === 'number' ? totT : 0) - u._lkpT) < CFG.lkpMemorySec);
        const line3 = u.isChild
          ? `JOY:${Math.round((u.joy||0)*100)}% FEAR:${p.fearKind.slice(0,4)} PEER:${u._nearbyChildren||0}`
          : (u.isDriver && u._ramPhase
              ? `RAM:${u._ramPhase.toUpperCase()} LEFT:${u._ramHitsLeft} REV:${Math.round(u._ramRevDist||0)}m`
              : `FEAR:${p.fearKind.slice(0,4)} TGT:${p.target} TR:${p.trust.toFixed(1)} ${hasLkp?'LKP':'-'}`);

        const bw = 152, bh = 40;
        let bx = c.sx - bw * 0.5, by = c.sy - bh;
        // Stack overlapping pills vertically for crisp readability
        for (let ri = 0; ri < placedRects.length; ri++) {
          const r = placedRects[ri];
          if (Math.abs(bx - r.x) < bw * 0.85 && Math.abs(by - r.y) < bh + 2) {
            by = r.y - (bh + 3);
          }
        }
        placedRects.push({ x: bx, y: by });

        ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
        ctx.strokeStyle = meta.color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(bx, by, bw, bh, 5) : ctx.rect(bx, by, bw, bh);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = meta.color;
        ctx.fillRect(bx + 2, by + bh - 3, Math.max(0, (bw - 4) * clamp01(u._uaiScore || 0)), 2);

        ctx.font = 'bold 9.5px monospace';
        ctx.fillStyle = meta.color;
        ctx.fillText(line1, c.sx, by + 9);

        ctx.font = '8px monospace';
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(line2, c.sx, by + 20);

        const _lkRem = (u._navLock && typeof totT === 'number') ? (u._navLock.lockUntil - totT) : 0;
        const _lkTag = u._navLock ? (u._navLock.isEscape ? ' ESC' : (u._navLock.reason === 'wall_turn' ? ' WALL' : (u._navLock.reason === 'forward' ? ' FWD' : ''))) : '';
        const _line3Out = _lkRem > 0
          ? `${line3} | LOCK ${_lkRem.toFixed(1)}s${_lkTag}`
          : line3;
        ctx.font = '8px monospace';
        ctx.fillStyle = (_lkRem > 0 && u._navLock.isEscape) ? '#fb923c' : '#fde047';
        ctx.fillText(_line3Out, c.sx, by + 30);

        // Draw active 10s locked navigation path in Debug Mode
        if (u._navLock && u._navLock.path && u._navLock.path.length > 0 && _lkRem > 0) {
          const lockColor = u._navLock.isEscape ? '#f97316' : '#38bdf8';
          ctx.strokeStyle = lockColor;
          ctx.lineWidth = u._navLock.isEscape ? 2.0 : 1.3;
          ctx.globalAlpha = u._navLock.isEscape ? 0.85 : 0.55;
          ctx.beginPath();
          const uxL = (c.roleTag === 'POL' ? u.ox : u.x), uzL = (c.roleTag === 'POL' ? u.oz : u.z);
          _projV.set(uxL, 0.35, uzL).project(camera);
          if (_projV.z >= -1 && _projV.z <= 1) {
            ctx.moveTo((_projV.x * 0.5 + 0.5) * vw, (-_projV.y * 0.5 + 0.5) * vh);
            for (let pi = (u._navLock.pathIdx || 0); pi < u._navLock.path.length; pi++) {
              const wp = u._navLock.path[pi];
              _projV.set(wp.x, 0.35, wp.z).project(camera);
              if (_projV.z >= -1 && _projV.z <= 1) {
                ctx.lineTo((_projV.x * 0.5 + 0.5) * vw, (-_projV.y * 0.5 + 0.5) * vh);
              }
            }
            ctx.stroke();
            const endWp = u._navLock.path[u._navLock.path.length - 1];
            _projV.set(endWp.x, 0.45, endWp.z).project(camera);
            if (_projV.z >= -1 && _projV.z <= 1) {
              ctx.fillStyle = lockColor;
              ctx.beginPath();
              ctx.arc((_projV.x * 0.5 + 0.5) * vw, (-_projV.y * 0.5 + 0.5) * vh, 4.5, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.globalAlpha = 1;
        }

        // Draw A* escape/cover path when active in Debug Mode
        if (u._cover && u._cover.path && u._cover.path.length > 0 && (act === 'SEEK_COVER' || act === 'FLEE')) {
          ctx.strokeStyle = meta.color;
          ctx.lineWidth = 1.4;
          ctx.globalAlpha = 0.65;
          ctx.beginPath();
          const ux0 = (c.roleTag === 'POL' ? u.ox : u.x), uz0 = (c.roleTag === 'POL' ? u.oz : u.z);
          _projV.set(ux0, 0.35, uz0).project(camera);
          if (_projV.z >= -1 && _projV.z <= 1) {
            ctx.moveTo((_projV.x * 0.5 + 0.5) * vw, (-_projV.y * 0.5 + 0.5) * vh);
            for (let pi = (u._cover.pathIdx || 0); pi < u._cover.path.length; pi++) {
              const wp = u._cover.path[pi];
              _projV.set(wp.x, 0.35, wp.z).project(camera);
              if (_projV.z >= -1 && _projV.z <= 1) {
                ctx.lineTo((_projV.x * 0.5 + 0.5) * vw, (-_projV.y * 0.5 + 0.5) * vh);
              }
            }
            ctx.stroke();
            const endWp = u._cover.path[u._cover.path.length - 1];
            _projV.set(endWp.x, 0.45, endWp.z).project(camera);
            if (_projV.z >= -1 && _projV.z <= 1) {
              ctx.fillStyle = meta.color;
              ctx.beginPath();
              ctx.arc((_projV.x * 0.5 + 0.5) * vw, (-_projV.y * 0.5 + 0.5) * vh, 4, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.globalAlpha = 1;
        }
      }

      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(12, vh - 34, 286, 22, 6) : ctx.rect(12, vh - 34, 286, 22);
      ctx.fill();
      ctx.stroke();
      ctx.font = 'bold 10px monospace';
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText(`UTILITY AI v2 DEBUG • ${count} agents (U)`, 20, vh - 23);
    }

    // =====================================================================
    // POLICE ROAD NETWORK PATHFINDING ([-96, 0, 96] x [-96, 0, 96] Grid)
    // =====================================================================
    function findPoliceRoadRoute(sx, sz, tx, tz) {
      const G = [-96, 0, 96];
      const snap = (val) => G.reduce((b, c) => Math.abs(val - c) < Math.abs(val - b) ? c : b, 0);
      const startNode = [snap(sx), snap(sz)];
      const goalNode = [snap(tx), snap(tz)];
      const key = (n) => n[0] + ',' + n[1];
      if (startNode[0] === goalNode[0] && startNode[1] === goalNode[1]) {
        return [{ x: tx, z: tz }];
      }
      // BFS shortest path over the 3x3 city road graph (max 9 nodes — super fast!)
      const queue = [[startNode]];
      const visited = new Set([key(startNode)]);
      let bestPath = null;
      while (queue.length > 0) {
        const path = queue.shift();
        const cur = path[path.length - 1];
        if (cur[0] === goalNode[0] && cur[1] === goalNode[1]) {
          bestPath = path;
          break;
        }
        const dirs = [[96, 0], [-96, 0], [0, 96], [0, -96]];
        for (let i = 0; i < 4; i++) {
          const nx = cur[0] + dirs[i][0], nz = cur[1] + dirs[i][1];
          if (Math.abs(nx) > 96 || Math.abs(nz) > 96) continue;
          const nk = nx + ',' + nz;
          if (visited.has(nk)) continue;
          visited.add(nk);
          queue.push(path.concat([[nx, nz]]));
        }
      }
      const wps = [];
      if (bestPath) {
        for (let i = 0; i < bestPath.length; i++) {
          wps.push({ x: bestPath[i][0], z: bestPath[i][1] });
        }
      }
      wps.push({ x: tx, z: tz });
      return wps;
    }

    // =====================================================================
    // CENTRALIZED AI MEMORY RESET ON RESPAWN (Part 7)
    // Clears transient combat/threat/nav/vision/social state while keeping personality!
    // =====================================================================
    function resetUnitAiMemory(u, kind = 'npc') {
      if (!u) return;
      u._threatLog = [];
      u._longTermMem = [];
      u._fearSource = null;
      u._uaiAction = 'PATROL';
      u._uaiTimer = 0;
      u._uaiHoldT = 0;
      u._uaiScore = 0.5;
      u._uaiScores = {};
      u._uaiTop3 = [];
      u._navLock = null;
      u._cover = null;
      u._uaiCachedCover = null;
      u._uaiCachedCoverT = 0;
      u._rogueTarget = null;
      u._rogueRollCd = 0;
      u._ramHitsLeft = (kind === 'driver' ? 2 : 0);
      u._ramPhase = null;
      u._ramRevDist = 0;
      u._ramWallHits = 0;
      u._lkpX = null; u._lkpZ = null; u._lkpT = -999;
      u._socialTimer = 0; u._socialCd = 0;
      u._lookTimer = 0; u._lookCd = 0;
      u._lastSeenX = null; u._lastSeenZ = null; u._lastSeenT = -999;
      u._hasVisual = false;
      u._lastSeenDirX = 0; u._lastSeenDirZ = 0; u._lastSeenSpeed = 0;
      u._lastLostVisT = -999;
      u._underFire = 0; u._suppressed = 0;
      u._threatX = null; u._threatZ = null; u._threatAge = 0;
      u._sawCrime = false; u._sawCrimeT = -999;
      u._sawPlayerShootT = -999; u._attackedByPlayerT = -999;
      u._callTimer = 0; u._callPoliceCd = 0;
      u._radioOrder = null; u._radioArrivedReported = false;
      u._roadRoute = null; u._roadRouteIdx = 0; u._roadRouteT = -999;
      u._curSpd = 0;
      u._planLockT = 0;
    }

    const resetCivilianAi = (n) => resetUnitAiMemory(n, 'npc');
    const resetTrafficDriverAi = (v) => {
      if (!v) return;
      v._turning = null; v._yieldWait = 0; v._turnCooldown = 0;
      v._panicTimer = 0; v._panicLevel = 0; v._segFrom = null; v._segTo = null;
      if (v.driver) resetUnitAiMemory(v.driver, 'driver');
    };
    const resetPoliceUnitAi = (u) => {
      if (!u) return;
      resetUnitAiMemory(u, 'police');
      u._stunTimer = 0; u._spinVel = 0; u._ramCd = 0;
    };
    const resetBarricadeOfficerAi = (u) => resetUnitAiMemory(u, 'barricade');
    const resetBaseSoldierAi = (s) => resetUnitAiMemory(s, 'soldier');

    return {
      CFG, Curves, combineScores, Actions, ACTION_META,
      recordThreat, recordLongTermMemory, pruneLongTermMemory,
      notifyGunfire, spreadFearContagion, countNearbyChildren, updateChildJoy,
      PoliceRadioSystem, CrimeSystem, findPoliceRoadRoute,
      resetUnitAiMemory, resetCivilianAi, resetTrafficDriverAi, resetPoliceUnitAi, resetBarricadeOfficerAi, resetBaseSoldierAi,
      stepTrafficDriver, initTrafficDriver, isOnRoad, isOnCrosswalk, getSurfacePenalty, NavGrid, findSmartCover, getVehicleCoverSpot, steerContext,
      pickFarthestEscapeGoal, pickBiasedNavGoal, lockPath, isPathLocked, triggerEscapePathLock, followLockedPath,
      assessReality, computeTrust, evaluateUnit, executeCallPolice, toggleDebug, drawDebugOverlay
    };
  })();

  function stepTacticalAi(u, ux, uz, mesh, list, isPol, kind, baseWp, dt, totT) {
    initAiTraits(u, kind);
    u._underFire = Math.max(0, (u._underFire || 0) - dt);
    u._grenCd = Math.max(0, (u._grenCd || 0) - dt);
    u._coverSearchCd = Math.max(0, (u._coverSearchCd || 0) - dt);
    u._carCoverHold = Math.max(0, (u._carCoverHold || 0) - dt);
    if (u._underFire <= 0) u._suppressed = Math.max(0, (u._suppressed || 0) - dt * 0.65);

    const dx = state.x - ux, dz = state.z - uz, d = Math.hypot(dx, dz);
    const los = !state.dead && d < 95 && hasLineOfSight(ux, uz, state.x, state.z, 1.25) && hasLineOfSight(ux, uz, state.x, state.z, 1.55);
    const _rp = getRealityPerception(u, ux, uz, isPol);
    const courage = _rp.courage;
    const cNorm = _rp.cNorm; // 0=coward, 1=brave (adjusted for family, weapon, and tank)
    const hpRatio = (u.maxHp && u.hp !== undefined) ? (u.hp / u.maxHp) : 1;
    const uaiAct = UtilityAI.evaluateUnit(u, ux, uz, kind, list, isPol, d, los, hpRatio, dt);
    let nx = ux, nz = uz, spd = 0, stance = 'stand', aiming = false, blindFire = false;
    let wpKind = baseWp;

    // Unified Utility AI override: FLEE (e.g., vs tank / low courage / low HP)
    if (uaiAct === 'FLEE' && !state.dead && d < 75) {
      const fLen = Math.max(0.1, d);
      const bx = -dx / fLen, bz = -dz / fLen;
      const fSpd = _rp.facingTank ? 7.4 : 6.1;
      const mv = UtilityAI.followLockedPath(u, ux, uz, ux + bx * 14, uz + bz * 14, state.x, state.z, fSpd, dt, 'gunfire');
      nx = mv.x; nz = mv.z; spd = fSpd;
      mesh.rotation.y = Math.atan2(-mv.dirX, -mv.dirZ);
      stance = 'stand';
      return { x: nx, z: nz, spd, stance, aiming: false, blindFire: false, wpKind, los, d, wantShoot: false, wantGrenade: false, uaiAct };
    }

    // Unified Utility AI override: CALL_POLICE (radio backup)
    if (uaiAct === 'CALL_POLICE' && !state.dead) {
      mesh.rotation.y = Math.atan2(-dx, -dz);
      stance = 'crouch';
      UtilityAI.executeCallPolice(u, kind, dt, kind === 'soldier' ? 'Soldier' : 'Officer');
      return { x: nx, z: nz, spd: 0, stance, aiming: false, blindFire: false, wpKind, los, d, wantShoot: false, wantGrenade: false, uaiAct };
    }
    // Roadblock officer: shotgun up to 30m when player is in vehicle, rifle beyond
    if (kind === 'barricade' && state.inVehicle && d <= 30) wpKind = 'shotgun';

    // Flinch after near-miss -> duck back (cowards stay down longer, brave peek faster)
    if (u._duckDelay > 0) {
      u._duckDelay -= dt;
      if (u._duckDelay <= 0 && (u._aiState === 'peek' || u._aiState === 'in_cover')) {
        u._aiState = 'duck';
        u._duckTimer = (1.9 - cNorm * 1.15) + Math.random() * 0.7;
      }
    }

    // Distance priority: if player is close (<=45m) with LOS, fire first! Only check allies first from afar
    const playerCloseThreat = !state.dead && d <= 45 && los;
    if (playerCloseThreat && u._aiState === 'check_buddy') {
      u._checkTarget = null;
      u._aiState = 'idle';
    }
    if (!playerCloseThreat && u._aiState !== 'check_buddy' && !u._checkTarget && Math.random() < dt * 0.9) {
      const b = findDeadBuddyFor(u, list, ux, uz, isPol);
      if (b) { u._checkTarget = b; u._aiState = 'check_buddy'; u._checkTimer = 1.0; }
    }

    if (u._aiState === 'check_buddy' && u._checkTarget) {
      const bd = Math.hypot(u._checkTarget.x - ux, u._checkTarget.z - uz);
      if (bd > 2.2) {
        const mv = resolveCol(ux + ((u._checkTarget.x - ux) / bd) * 5.0 * dt, uz + ((u._checkTarget.z - uz) / bd) * 5.0 * dt, 0.5, 0);
        nx = mv.x; nz = mv.z; spd = 5.0;
        mesh.rotation.y = Math.atan2(-(u._checkTarget.x - ux), -(u._checkTarget.z - uz));
        stance = 'stand';
      } else {
        stance = 'crouch';
        u._checkTimer -= dt;
        if (u._checkTimer <= 0) {
          u._checkedIds.add(u._checkTarget.ref._uid);
          u._checkTarget = null;
          u._aiState = 'idle';
        }
      }
      return { x: nx, z: nz, spd, stance, aiming: false, blindFire: false, wpKind, los, d, wantShoot: false, wantGrenade: false };
    }

    // Under fire — top priority is finding cover from the incoming fire direction
    const inCombat = !state.dead && (u._underFire > 0 || (los && d < 88));
    // After holding behind a car for a few seconds: good fighters (6+) seek better full cover (building/wall)
    if (inCombat && u._cover && u._cover.isVehicle && u._carCoverHold <= 0 && u._coverSearchCd <= 0 && (u.fighter || 5) >= 6) {
      const tx = u._threatX !== null ? u._threatX : state.x;
      const tz = u._threatZ !== null ? u._threatZ : state.z;
      const better = UtilityAI.findSmartCover(ux, uz, tx, tz, 34, u, list);
      u._coverSearchCd = 4.0;
      if (better && better.isHard) {
        u._cover = better;
        u._aiState = 'move_cover';
        u._moveCoverElapsed = 0;
      }
    }
    if (inCombat && u._aiState !== 'move_cover' && u._aiState !== 'in_cover' && u._aiState !== 'peek' && u._aiState !== 'duck') {
      if (u._coverSearchCd <= 0) {
        const tx = u._threatX !== null ? u._threatX : state.x;
        const tz = u._threatZ !== null ? u._threatZ : state.z;
        const cv = UtilityAI.findSmartCover(ux, uz, tx, tz, 30, u, list);
        u._coverSearchCd = 1.6;
        if (cv) {
          u._cover = cv;
          u._aiState = 'move_cover';
          u._moveCoverElapsed = 0;
        } else {
          u._aiState = 'prone_open';
        }
      }
    }

    let wantShoot = false, wantGrenade = false;
    if (u._aiState === 'move_cover' && u._cover) {
      u._moveCoverElapsed = (u._moveCoverElapsed || 0) + dt;
      const cdx = u._cover.x - ux, cdz = u._cover.z - uz, cd = Math.hypot(cdx, cdz);
      if (cd > 1.15) {
        if (u._moveCoverElapsed <= 1.75) {
          // First 1.5-2s: fast sprint to cover along A* path + Context Steering
          let gx = u._cover.x, gz = u._cover.z;
          if (u._cover.path && u._cover.path.length > 0) {
            const pIdx = u._cover.pathIdx || 0;
            const wp = u._cover.path[Math.min(pIdx, u._cover.path.length - 1)];
            if (Math.hypot(wp.x - ux, wp.z - uz) < 2.2 && pIdx < u._cover.path.length - 1) u._cover.pathIdx = pIdx + 1;
            const wp2 = u._cover.path[Math.min(u._cover.pathIdx || 0, u._cover.path.length - 1)];
            gx = wp2.x; gz = wp2.z;
          }
          const mv = UtilityAI.steerContext(u, ux, uz, gx, gz, u._threatX, u._threatZ, 5.8, dt);
          nx = mv.x; nz = mv.z; spd = 5.8;
          mesh.rotation.y = Math.atan2(-mv.dirX, -mv.dirZ);
          stance = 'stand';
        } else if (u._moveCoverElapsed <= 5.0) {
          // After ~1.75s still not in cover: backpedal toward cover facing you while firing!
          const mv = resolveCol(ux + (cdx / cd) * 4.0 * dt, uz + (cdz / cd) * 4.0 * dt, 0.5, 0);
          nx = mv.x; nz = mv.z; spd = 4.0;
          mesh.rotation.y = Math.atan2(-dx, -dz);
          stance = 'stand';
          if (los) { wantShoot = true; aiming = true; blindFire = false; }
        } else {
          // Failed to reach cover in time: abandon cover and fight in place
          u._cover = null;
          u._moveCoverElapsed = 0;
          u._aiState = 'prone_open';
          if (los) { mesh.rotation.y = Math.atan2(-dx, -dz); wantShoot = true; aiming = true; }
        }
      } else {
        u._moveCoverElapsed = 0;
        u._aiState = 'duck';
        u._duckTimer = 0.7 + Math.random() * 0.7;
      }
    } else if (u._aiState === 'duck' && u._cover) {
      const cdx = u._cover.x - ux, cdz = u._cover.z - uz, cd = Math.hypot(cdx, cdz);
      if (cd > 0.6) {
        const mv = resolveCol(ux + (cdx / cd) * 3.8 * dt, uz + (cdz / cd) * 3.8 * dt, 0.5, 0);
        nx = mv.x; nz = mv.z; spd = 3.8;
      }
      stance = 'crouch';
      mesh.rotation.y = Math.atan2(-dx, -dz);
      u._duckTimer -= dt;
      // Courage tied in: brave/reckless throws grenades earlier and under less suppression
      const grenSuppNeed = courage >= 8 ? 2 : 3;
      const grenMinD = courage >= 8 ? 10 : (courage <= 4 ? 18 : 14);
      if (u.grenades > 0 && u._grenCd <= 0 && u._suppressed >= grenSuppNeed && d >= grenMinD && d <= 33) {
        wantGrenade = true;
      }
      if (u._duckTimer <= 0) {
        u._aiState = 'peek';
        u._peekTimer = (1.1 + cNorm * 1.3) + Math.random() * 0.9;
      }
    } else if (u._aiState === 'peek' && u._cover) {
      const pdx = u._cover.peekX - ux, pdz = u._cover.peekZ - uz, pd = Math.hypot(pdx, pdz);
      if (pd > 0.65) {
        const mv = resolveCol(ux + (pdx / pd) * 3.6 * dt, uz + (pdz / pd) * 3.6 * dt, 0.5, 0);
        nx = mv.x; nz = mv.z; spd = 3.6;
      }
      stance = wpKind === 'pistol' ? 'crouch' : (d > 50 ? 'crouch' : 'stand');
      aiming = los;
      if (los) { mesh.rotation.y = Math.atan2(-dx, -dz); wantShoot = true; }
      u._peekTimer -= dt;
      if (u._peekTimer <= 0 || !inCombat) {
        u._aiState = inCombat ? 'duck' : 'idle';
        u._duckTimer = (1.6 - cNorm * 0.9) + Math.random() * 0.7;
      }
    } else if (inCombat) {
      // No nearby cover -> only aim & shoot with true LOS; never through walls!
      if (los) {
        mesh.rotation.y = Math.atan2(-dx, -dz);
        aiming = true;
        wantShoot = true;
      } else {
        aiming = false;
        wantShoot = false;
      }
      if (wpKind === 'pistol') {
        stance = d > 22 ? 'crouch' : 'stand';
      } else {
        stance = (u._underFire > 0 || (los && d > 50)) ? 'prone' : (los && d > 22 ? 'crouch' : 'stand');
      }
      const grenSuppNeed2 = courage >= 8 ? 2 : 3;
      const grenMinD2 = courage >= 8 ? 10 : (courage <= 4 ? 18 : 14);
      if (u.grenades > 0 && u._grenCd <= 0 && u._suppressed >= grenSuppNeed2 && d >= grenMinD2 && d <= 33) {
        wantGrenade = true;
      }
    } else {
      u._aiState = 'idle';
      u._cover = null;
    }

    // Ensure soldiers and officers always face the player while aiming or firing
    if (!state.dead && (wantShoot || aiming)) {
      mesh.rotation.y = Math.atan2(-dx, -dz);
    }

    return { x: nx, z: nz, spd, stance, aiming, blindFire, wpKind, los, d, wantShoot, wantGrenade };
  }

    function getPoseDef(weaponId, stance, aim) {
      const isADS = aim === 'ads';
      const isLong = weaponId === 'smg' || weaponId === 'rifle' || weaponId === 'shotgun' || weaponId === 'sniper';
      const base = {
        stand: {
          pelvisPos: [0, 0.78, 0],
          pelvisRot: [0, isLong ? (isADS ? 0.14 : -0.10) : (isADS ? 0.10 : -0.14), 0],
          // Lean forward into the weapon & angle shoulder forward slightly so buttstock meets front clavicle cleanly
          torsoRot: [isADS ? -0.18 : -0.07, isLong ? (isADS ? 0.12 : 0.04) : (isADS ? 0.0 : -0.06), 0],
          neckRot: [isADS ? 0.11 : 0.04, isLong ? (isADS ? -0.18 : -0.02) : 0.04, 0],
          headRot: [isADS ? 0.05 : 0.0, 0, isADS && isLong ? 0.10 : 0],
          hipL: [0.24, 0.12, -0.05], kneeL: [-0.30, 0, 0], footL: [0.06, 0, 0],
          hipR: [-0.22, -0.12, 0.05], kneeR: [-0.14, 0, 0], footR: [0.36, 0, 0]
        },
        crouch: {
          pelvisPos: [0, 0.45, 0.02],
          pelvisRot: [0.06, isLong ? (isADS ? 0.14 : -0.08) : 0.10, 0],
          torsoRot: [isADS ? -0.22 : -0.10, isLong ? (isADS ? 0.10 : 0.04) : 0.0, 0],
          neckRot: [0.12, isLong ? (isADS ? -0.16 : -0.02) : 0.0, 0],
          headRot: [0.05, 0, isADS && isLong ? 0.08 : 0],
          hipL: [1.18, 0.14, -0.05], kneeL: [-1.22, 0, 0], footL: [-0.02, 0, 0],
          hipR: [-0.22, -0.10, 0.06], kneeR: [-1.32, 0, 0], footR: [0.60, 0, 0]
        },
        prone: {
          pelvisPos: [0, 0.13, 0.28], pelvisRot: [-1.46, 0, 0],
          torsoRot: [0.22, 0, 0], neckRot: [0.62, 0, 0], headRot: [0.54, 0, 0],
          hipL: [-0.04, 0, -0.14], kneeL: [-0.08, 0, 0], footL: [0.65, 0, 0],
          hipR: [-0.04, 0, 0.14], kneeR: [-0.08, 0, 0], footR: [0.65, 0, 0]
        }
      }[stance];

      const yOff = stance === 'stand' ? 0 : stance === 'crouch' ? -0.35 : -1.03;
      const zOff = stance === 'prone' ? -0.28 : 0;

      // Weapon-specific realistic hand placement (used directly for pistol/rpg; long guns anchor exact buttpad onto front chest!)
      let handR = [0.04, 1.37 + yOff, -0.50 + zOff];
      let buttWeldLocal = null; // local to torso! Front of chest is z ≈ -0.195
      let twoHanded = isADS;
      let armLFree = { s: [-0.08, -0.08, 0.16], e: [0.22, 0, 0] };
      let desc = '';

      if (weaponId === 'pistol') {
        handR = isADS ? [0.04, 1.35 + yOff, -0.54 + zOff] : [0.34, 1.09 + yOff, -0.38 + zOff];
        desc = isADS ? 'Two-handed grip extended at eye level, U-Notch sights on target.' : 'Relaxed one-hand chest/hip hold — pistol aimed at target.';
      } else if (weaponId === 'smg') {
        twoHanded = true;
        buttWeldLocal = isADS ? [0.23, 0.49, -0.205] : [0.30, 0.26, -0.235];
        desc = isADS ? 'Collapsible stock braced forward, left hand on foregrip, suppressed barrel locked on target.' : 'Compact low hold — SMG remains aimed at target.';
      } else if (weaponId === 'rifle') {
        twoHanded = true;
        // Exact front clavicle/chest weld (z = -0.205 clears chest thickness completely!)
        buttWeldLocal = isADS ? [0.24, 0.49, -0.205] : [0.30, 0.25, -0.235];
        desc = isADS ? 'Stock braced on front chest/clavicle with arms extended forward.' : 'Low-ready/hip tactical hold — barrel aimed at target.';
      } else if (weaponId === 'shotgun') {
        twoHanded = true;
        buttWeldLocal = isADS ? [0.24, 0.48, -0.208] : [0.31, 0.21, -0.245];
        desc = isADS ? 'Stable forward shoulder mount + full pump action.' : 'Hip-fire stance, stock forward and barrel aimed at target.';
      } else if (weaponId === 'sniper') {
        twoHanded = true;
        buttWeldLocal = isADS ? [0.24, 0.50, -0.205] : [0.31, 0.23, -0.238];
        desc = isADS
          ? (stance === 'prone' ? 'Full prone with bipod deployed, stock braced forward.' : 'Stock braced on chest, looking through 10x scope with bolt cycle.')
          : 'Tactical patrol hold in front of body — barrel aimed without scoping.';
      } else if (weaponId === 'rpg') {
        twoHanded = true;
        // True over-the-right-shoulder tube position (clears top of shoulder & head cleanly!)
        handR = isADS ? [0.34, 1.47 + yOff, -0.34 + zOff] : [0.38, 1.37 + yOff, -0.30 + zOff];
        desc = isADS ? 'Launcher resting over right shoulder, eye aligned with PGO-7 sight.' : 'Launcher shouldered at ready — warhead aimed at target.';
      }

      if (stance === 'prone' && !isADS) {
        armLFree = { s: [1.38, -0.18, 0.16], e: [0.75, 0, 0] };
      } else if (stance === 'crouch' && !isADS) {
        armLFree = { s: [0.68, -0.12, 0.12], e: [0.38, 0, 0] };
      }

      const stHe = stance === 'stand' ? 'Standing' : stance === 'crouch' ? 'Crouching' : 'Prone';
      const amHe = isADS ? 'Aiming Down Sights (ADS)' : 'Aimed at Target (Ready)';
      return { ...base, handR, twoHanded, armLFree, title: `${WEAPON_META[weaponId].name} • ${stHe} — ${amHe}`, desc };
    }

    // Analytic 2-Bone IK Solver
    const _vSh = new THREE.Vector3(), _vLoc = new THREE.Vector3(), _qInv = new THREE.Quaternion();
    const _dir = new THREE.Vector3(), _bDir = new THREE.Vector3(), _uAx = new THREE.Vector3();
    const _mBas = new THREE.Matrix4(), _qUp = new THREE.Quaternion(), _qFo = new THREE.Quaternion(), _qUpInv = new THREE.Quaternion();
    const _yDown = new THREE.Vector3(0, -1, 0);
    const _ikElbowRel = new THREE.Vector3(), _ikUpDir = new THREE.Vector3(), _ikXHint = new THREE.Vector3(), _ikZHint = new THREE.Vector3(), _ikUpNeg = new THREE.Vector3(), _ikForeDir = new THREE.Vector3();
    function solveArmIK(armObj, parentTorso, targetWorld, poleWorld) {
      const L1 = 0.27, L2 = 0.26;
      parentTorso.updateWorldMatrix(true, false);
      _vSh.copy(armObj.shoulder.position);
      parentTorso.getWorldQuaternion(_qInv).invert();
      _vLoc.copy(targetWorld); parentTorso.worldToLocal(_vLoc);
      _dir.subVectors(_vLoc, _vSh);
      const dist = Math.max(0.12, Math.min(L1 + L2 - 0.012, _dir.length()));
      _dir.normalize();
      const cosA = Math.max(-1, Math.min(1, (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist)));
      const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
      _bDir.copy(poleWorld).applyQuaternion(_qInv).normalize();
      _uAx.copy(_bDir).addScaledVector(_dir, -_bDir.dot(_dir));
      if (_uAx.lengthSq() < 0.0001) _uAx.set(0, -1, 0);
      _uAx.normalize();
      _ikElbowRel.copy(_dir).multiplyScalar(L1 * cosA).addScaledVector(_uAx, L1 * sinA);
      _ikUpDir.copy(_ikElbowRel).normalize();
      _ikXHint.copy(_uAx).cross(_ikUpDir).normalize();
      _ikZHint.copy(_ikUpDir).cross(_ikXHint).normalize();
      _ikUpNeg.copy(_ikUpDir).negate();
      _mBas.makeBasis(_ikXHint, _ikUpNeg, _ikZHint);
      _qUp.setFromRotationMatrix(_mBas);
      armObj.shoulder.quaternion.copy(_qUp);
      _ikForeDir.copy(_dir).multiplyScalar(dist).sub(_ikElbowRel).normalize();
      _qUpInv.copy(_qUp).invert();
      _ikForeDir.applyQuaternion(_qUpInv).normalize();
      _qFo.setFromUnitVectors(_yDown, _ikForeDir);
      armObj.elbow.quaternion.copy(_qFo);
    }

    // =========================================================================

  const _arLookM = new THREE.Matrix4(), _arGQ = new THREE.Quaternion(), _arRQ = new THREE.Quaternion(), _arRE = new THREE.Euler();
  const _arTgtW = new THREE.Vector3(), _arHandRW = new THREE.Vector3(), _arSupW = new THREE.Vector3();
  const _arInvQ = new THREE.Quaternion(), _arPos = new THREE.Vector3(), _arQuat = new THREE.Quaternion();
  const _arUp = new THREE.Vector3(0, 1, 0);
  const _arWeldW = new THREE.Vector3(), _arButtOffW = new THREE.Vector3(), _arGripOff = new THREE.Vector3();
  const _arPoleR = new THREE.Vector3(), _arPoleL = new THREE.Vector3(), _arLPos = new THREE.Vector3();
  const _arLv = (v, arr, a) => { v.x += (arr[0] - v.x) * a; v.y += (arr[1] - v.y) * a; v.z += (arr[2] - v.z) * a; };

  function applyRiflePose(group, wpHolder, wpId, rs, dt, opts) {
    const meta = WEAPON_META[wpId];
    if (!meta || !group || !group.userData || !group.userData.pelvis) return;
    const o = opts || {};
    let stance = o.stance || 'stand';
    if (wpId === 'pistol' && !o.isPlayer && stance === 'prone') stance = 'stand';
    const aim = (o.aiming || (o.recoilAnim || 0) > 0) ? 'ads' : 'ready';
    const def = getPoseDef(wpId, stance, aim);
    const alpha = Math.min(1, Math.max(0.08, 1 - Math.exp(-Math.max(0.008, dt || 0.016) * 11.5)));
    const t = o.t !== undefined ? o.t : performance.now() / 1000;
    const spd = o.spd || 0, phase = o.phase || 0;
    const breath = Math.sin(t * 1.9) * (aim === 'ads' ? 0.007 : 0.013);
    const rImp = Math.pow(Math.max(0, Math.min(1, o.recoilAnim || 0)), 1.45);
    const pitch = Math.max(-0.55, Math.min(0.55, o.pitch || 0));

    if (!rs._ar) {
      rs._ar = {
        pelvisPos: new THREE.Vector3(...def.pelvisPos),
        pelvisRot: new THREE.Vector3(...def.pelvisRot),
        torsoRot: new THREE.Vector3(...def.torsoRot),
        neckRot: new THREE.Vector3(...def.neckRot),
        headRot: new THREE.Vector3(...def.headRot),
        hipL: new THREE.Vector3(...def.hipL), kneeL: new THREE.Vector3(...def.kneeL), footL: new THREE.Vector3(...def.footL),
        hipR: new THREE.Vector3(...def.hipR), kneeR: new THREE.Vector3(...def.kneeR), footR: new THREE.Vector3(...def.footR),
        handR: new THREE.Vector3(...def.handR),
        armLS: new THREE.Vector3(-0.08, -0.08, 0.16),
        armLE: new THREE.Vector3(0.22, 0, 0)
      };
    }
    const c = rs._ar;
    _arLv(c.pelvisPos, def.pelvisPos, alpha); _arLv(c.pelvisRot, def.pelvisRot, alpha);
    _arLv(c.torsoRot, def.torsoRot, alpha); _arLv(c.neckRot, def.neckRot, alpha); _arLv(c.headRot, def.headRot, alpha);
    _arLv(c.hipL, def.hipL, alpha); _arLv(c.kneeL, def.kneeL, alpha); _arLv(c.footL, def.footL, alpha);
    _arLv(c.hipR, def.hipR, alpha); _arLv(c.kneeR, def.kneeR, alpha); _arLv(c.footR, def.footR, alpha);
    _arLv(c.handR, def.handR, alpha);

    const u = group.userData;
    const walkAmp = Math.min(1, spd / 3.8);
    const sh = Math.sin(phase) * 0.28 * walkAmp;
    u.pelvis.position.set(c.pelvisPos.x, c.pelvisPos.y + breath * 0.3 + Math.abs(Math.cos(phase)) * 0.02 * walkAmp, c.pelvisPos.z + rImp * 0.03 * meta.recoilKick);
    u.pelvis.rotation.set(c.pelvisRot.x, c.pelvisRot.y, c.pelvisRot.z);
    u.torso.rotation.set(c.torsoRot.x + rImp * 0.055 * meta.recoilKick + breath * 0.35, c.torsoRot.y, c.torsoRot.z);
    u.neck.rotation.set(c.neckRot.x, c.neckRot.y, c.neckRot.z);
    u.head.rotation.set(c.headRot.x - rImp * 0.02, c.headRot.y, c.headRot.z);
    u.hipL.rotation.set(c.hipL.x + (stance !== 'prone' ? sh : 0), c.hipL.y, c.hipL.z);
    u.kneeL.rotation.set(c.kneeL.x - (stance !== 'prone' ? Math.max(0, Math.sin(phase + 0.4)) * 0.22 * walkAmp : 0), c.kneeL.y, c.kneeL.z);
    u.footL.rotation.set(c.footL.x, c.footL.y, c.footL.z);
    u.hipR.rotation.set(c.hipR.x - (stance !== 'prone' ? sh : 0), c.hipR.y, c.hipR.z);
    u.kneeR.rotation.set(c.kneeR.x - (stance !== 'prone' ? Math.max(0, Math.sin(phase + Math.PI + 0.4)) * 0.22 * walkAmp : 0), c.kneeR.y, c.kneeR.z);
    u.footR.rotation.set(c.footR.x, c.footR.y, c.footR.z);

    group.updateMatrixWorld(true);
    // Target point ahead of character along facing direction + aim pitch
    const yBase = stance === 'prone' ? 0.35 : stance === 'crouch' ? 1.00 : 1.35;
    _arTgtW.set(0, yBase + Math.sin(pitch) * 6.0, -6.0 * Math.cos(pitch));
    group.localToWorld(_arTgtW);

    if (def.buttWeldLocal && meta.buttLocal) {
      _arWeldW.set(def.buttWeldLocal[0], def.buttWeldLocal[1], def.buttWeldLocal[2]);
      u.torso.localToWorld(_arWeldW);
      _arWeldW.y += breath * 0.45;
      _arLookM.lookAt(_arWeldW, _arTgtW, _arUp);
      _arGQ.setFromRotationMatrix(_arLookM);
      _arRE.set(rImp * meta.recoilLift * 0.72, 0, 0);
      _arRQ.setFromEuler(_arRE);
      _arQuat.copy(_arGQ).multiply(_arRQ);
      _arButtOffW.set(meta.buttLocal[0], meta.buttLocal[1], meta.buttLocal[2]).multiplyScalar(meta.scale).applyQuaternion(_arQuat);
      _arPos.copy(_arWeldW).sub(_arButtOffW);
      _arGripOff.set(meta.gripOff[0], meta.gripOff[1], meta.gripOff[2]).multiplyScalar(meta.scale).applyQuaternion(_arQuat);
      _arHandRW.copy(_arPos).add(_arGripOff);
    } else {
      _arHandRW.copy(c.handR);
      _arHandRW.y += breath * 0.6 + rImp * 0.025 * meta.recoilKick;
      _arHandRW.z += rImp * 0.052 * meta.recoilKick;
      group.localToWorld(_arHandRW);
      _arLookM.lookAt(_arHandRW, _arTgtW, _arUp);
      _arGQ.setFromRotationMatrix(_arLookM);
      _arRE.set(rImp * meta.recoilLift, 0, aim === 'ready' && wpId === 'pistol' ? -0.14 : 0);
      _arRQ.setFromEuler(_arRE);
      _arQuat.copy(_arGQ).multiply(_arRQ);
      _arGripOff.set(meta.gripOff[0], meta.gripOff[1], meta.gripOff[2]).multiplyScalar(meta.scale).applyQuaternion(_arQuat);
      _arPos.copy(_arHandRW).sub(_arGripOff);
    }

    if (stance === 'prone') _arPoleR.set(0.85, -0.55, 0.35); else _arPoleR.set(0.72, -0.78, 0.18);
    _arPoleR.applyQuaternion(group.quaternion);
    solveArmIK({ shoulder: u.shoulderR, elbow: u.elbowR }, u.torso, _arHandRW, _arPoleR);

    if (def.twoHanded) {
      const pumpSlide = (wpId === 'shotgun') ? Math.sin(Math.min(1, rImp) * Math.PI) * 0.115 : 0;
      _arSupW.set(meta.supportOff[0], meta.supportOff[1], meta.supportOff[2] + pumpSlide)
        .multiplyScalar(meta.scale).applyQuaternion(_arQuat).add(_arPos);
      if (stance === 'prone') _arPoleL.set(-0.85, -0.55, 0.35); else _arPoleL.set(-0.48, -0.82, 0.22);
      _arPoleL.applyQuaternion(group.quaternion);
      solveArmIK({ shoulder: u.shoulderL, elbow: u.elbowL }, u.torso, _arSupW, _arPoleL);
    } else {
      _arLv(c.armLS, def.armLFree.s, alpha); _arLv(c.armLE, def.armLFree.e, alpha);
      u.shoulderL.rotation.set(c.armLS.x + breath * 0.5, c.armLS.y, c.armLS.z);
      u.elbowL.rotation.set(c.armLE.x, c.armLE.y, c.armLE.z);
    }

    if (wpHolder) {
      group.updateMatrixWorld(true);
      _arLPos.copy(_arPos);
      u.handR.worldToLocal(_arLPos);
      wpHolder.position.copy(_arLPos);
      u.handR.getWorldQuaternion(_arInvQ).invert().multiply(_arQuat);
      wpHolder.quaternion.copy(_arInvQ);
      // Animate mechanical parts on the held weapon
      const ud = wpHolder.userData;
      const targetMesh = (ud && (ud.slideGroup || ud.smgBolt || ud.rifleBolt || ud.shotgunPump || ud.sniperBolt)) ? wpHolder : (wpHolder.children && wpHolder.children[0]);
      if (targetMesh && targetMesh.userData) {
        const tud = targetMesh.userData;
        const ps = Math.sin(Math.min(1, rImp) * Math.PI);
        if (tud.slideGroup) tud.slideGroup.position.z = ps * 0.068;
        if (tud.barrelGroup) tud.barrelGroup.rotation.x = ps * 0.075;
        if (tud.triggerGroup) tud.triggerGroup.rotation.x = -ps * 0.42;
        if (tud.smgBolt) tud.smgBolt.position.z = ps * 0.065;
        if (tud.rifleBolt) tud.rifleBolt.position.z = ps * 0.09;
        if (tud.shotgunPump) tud.shotgunPump.position.z = ps * 0.115;
        if (tud.sniperBolt) { tud.sniperBolt.rotation.z = ps * 0.95; tud.sniperBolt.position.z = 0.03 + ps * 0.11; }
        if (tud.bipodGroup) {
          const bipodT = (stance === 'prone' && wpId === 'sniper') ? 0 : Math.PI * 0.48;
          tud.bipodGroup.rotation.x += (bipodT - tud.bipodGroup.rotation.x) * 0.15;
        }
      }
    }
  }

  function rifleUpdate(dt){
    const wp=WEAPONS[state.weaponIdx], w=RF[wp.id];
    if(!w||!playerGroup.visible||state.dead||state.inVehicle||state.vehTrans||state.obsAction||state.parachuteOpen||state._bikePickup||state._bikeCrashPhase){
      if(state.stance!==rf.stance) rf.stance=state.stance;
      rf.y=null; rf.legs=null; rf.hold=0; rf.ready=0; rf.trans=0; return;
    }
    applyRiflePose(playerGroup,wp3pHolder,wp.id,rf,dt,{
      stance:state.stance, spd:bx.spd, vy:state.vy, pitch:state.pitch,
      aiming:state.aiming, recoilAnim:state.recoilAnim, reloading:state.reloading,
      phase:state.walkPhase, isPlayer:true
    });
  }
  function bindMultiTap(id, handler){
    const el = $(id); if(!el) return;
    let lastTouchTs = 0;
    el.addEventListener('touchstart', (e)=>{
      e.preventDefault();
      e.stopPropagation();
      lastTouchTs = performance.now();
      el.classList.add('active');
      handler(e);
    }, {passive:false});
    el.addEventListener('touchend', ()=> el.classList.remove('active'));
    el.addEventListener('touchcancel', ()=> el.classList.remove('active'));
    el.addEventListener('click', (e)=>{
      if(performance.now() - lastTouchTs < 550) return;
      handler(e);
    });
  }
  bindMultiTap('btnCrouch', ()=>{ AudioSys.init(); setPlayerStance(state.stance==='crouch'?'stand':'crouch'); });
  const PRONE_BTN_DEFAULT_HTML = $('btnProne').innerHTML;
  const COFFEE_BTN_HTML = '<svg width="26" height="28" viewBox="0 0 28 30" fill="none"><path d="M7 9H21L19.4 25.5C19.3 26.3 18.6 27 17.8 27H10.2C9.4 27 8.7 26.3 8.6 25.5L7 9Z" fill="#f5efe2" stroke="#1f2937" stroke-width="1.4"/><path d="M8.1 14H19.9L19.2 21H8.8L8.1 14Z" fill="#b28759"/><rect x="5.5" y="6.2" width="17" height="3.2" rx="1.2" fill="#f59e0b" stroke="#1f2937" stroke-width="1.1"/><path d="M8.5 6.2L10 3.5H18L19.5 6.2H8.5Z" fill="#fbbf24" stroke="#1f2937" stroke-width="1"/></svg>';
  function syncCoffeeControlsUI() {
    const bp = $('btnProne');
    if (!bp) return;
    if (state.heldCoffee || state.heldDonut) {
      if (bp.dataset.mode !== 'coffee') {
        bp.innerHTML = state.heldDonut ? '🍩' : COFFEE_BTN_HTML;
        bp.setAttribute('aria-label', state.heldDonut ? 'Eat Donut' : 'Drink Coffee');
        bp.style.borderColor = state.heldDonut ? '#f472b6' : '#fbbf24';
        bp.style.background = state.heldDonut ? 'rgba(190, 24, 93, 0.78)' : 'rgba(180, 83, 9, 0.72)';
        bp.dataset.mode = 'coffee';
      }
    } else if (bp.dataset.mode === 'coffee') {
      bp.innerHTML = PRONE_BTN_DEFAULT_HTML;
      bp.setAttribute('aria-label', 'Prone');
      bp.style.borderColor = '';
      bp.style.background = '';
      bp.dataset.mode = 'prone';
    }
  }
  bindMultiTap('btnProne', ()=>{
    AudioSys.init();
    if (state.heldCoffee || state.heldDonut) { startDrinkCoffee(); return; }
    setPlayerStance(state.stance==='prone'?'stand':'prone');
  });

  function setOnFootControlsVisible(show){
    const vis = show ? 'flex' : 'none';
    ['btnShootLeft','btnShootRight','btnAim','btnReload','btnJump','weaponTray','stanceControls'].forEach(id=>{
      const el=$(id); if(el) el.style.display=vis;
    });
    if(!show && window._vhHudCtrl) window._vhHudCtrl.resetInputs();
  }
  function setDrivingControlsVisible(show){
    const vis = show ? 'flex' : 'none';
    const v = state.inVehicle;
    const isHeli = !!(show && v && v.vehType === 'chopper');
    const isArmed = !!(show && v && (v.vehType === 'tank' || v.vehType === 'apc' || v.vehType === 'chopper'));
    ['btnExitCar','btnRadio'].forEach(id=>{ const el=$(id); if(el) el.style.display=vis; });
    if($('speedo')) $('speedo').style.display = show ? 'block' : 'none';
    ['btnDrift','btnNitro','btnHorn'].forEach(id=>{ const el=$(id); if(el) el.style.display = (show && !isHeli) ? 'flex' : 'none'; });
    if ($('btnHeliUp')) $('btnHeliUp').style.display = isHeli ? 'flex' : 'none';
    if ($('btnHeliDown')) $('btnHeliDown').style.display = isHeli ? 'flex' : 'none';
    if ($('btnVehFire')) $('btnVehFire').style.display = isArmed ? 'flex' : 'none';
  }

  window.addEventListener('keydown', e=>{
    keys[e.code]=true; if(!state.started||state.dead)return;
    if(e.code==='KeyP'){ if($('vhMenu').classList.contains('open')) $('vhGo').click(); else $('vhGear').click(); return; }
    if(e.code==='Tab'){ e.preventDefault(); if($('vhMap').classList.contains('open')) $('vhMapClose').click(); else $('minimap').click(); return; }
    if(e.code==='Escape'){ $('vhMenu').classList.remove('open'); if($('vhDevMenu'))$('vhDevMenu').classList.remove('open'); $('vhMap').classList.remove('open'); }
    if(state.inWallShop){
      if(e.code==='ArrowLeft'||e.code==='KeyA') moveShopCursor(-1);
      else if(e.code==='ArrowRight'||e.code==='KeyD') moveShopCursor(1);
      else if(e.code==='Enter'||e.code==='KeyE') buyOrEquipWallWeapon();
      else if(e.code==='Escape') closeWallShop();
      return;
    }
    const _inTextInput = !!(document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA'));
    if(state.inCashRegister){
      if(e.code==='Escape' || (e.code==='KeyR' && !e.repeat)) closeCashRegister();
      return;
    }
    if(state.inEspressoShop){
      if(e.code==='Escape' || (e.code==='KeyC' && !e.repeat)) closeEspressoShop();
      else if(state.cafeShopMode==='donuts' && e.code==='ArrowRight') stepCafeDonut(-1);
      else if(state.cafeShopMode==='donuts' && e.code==='ArrowLeft') stepCafeDonut(1);
      else if(state.cafeShopMode==='donuts' && e.code==='Enter') buySelectedDonut();
      return;
    }
    if(state.activeModal){
      if(e.code==='Escape'){ state._lastOpenedNpcViaSale=false; closeModals(); return; }
      if(!_inTextInput && !e.repeat && state.activeModal==='npc'){
        if(e.code==='KeyT'){ state._lastOpenedNpcViaSale=false; closeModals(); return; }
        if(e.code==='KeyS' && state._lastOpenedNpcViaSale){ state._lastOpenedNpcViaSale=false; closeModals(); return; }
      }
      return;
    }
    if(e.code==='KeyC' && !e.repeat){
      if(!state.inVehicle && isNearEspresso() && canAccessCafeEspresso()){ openEspressoShop(); return; }
      toggleCamera();
      return;
    }
    if(e.code==='KeyT' && !e.repeat && !_inTextInput && !state.inVehicle){
      if(isNearBrinksCollector()){ state._lastOpenedNpcViaSale=false; openBrinksChat(); return; }
      if(isNearCafeWorker() && !(state.wanted > 0)){ state._lastOpenedNpcViaSale=false; openCafeWorkerChat(); return; }
      const _npcT = npcs.find(n=>!n.dead&&Math.hypot(n.x-state.x,n.z-state.z)<3.6);
      if(_npcT){ state._lastOpenedNpcViaSale=false; openNpcChat(_npcT); return; }
    }
    if(e.code==='KeyS' && !e.repeat && !_inTextInput && !state.inVehicle){
      const _saleBtn = $('ctxSale');
      if(_saleBtn && _saleBtn.classList.contains('show')){
        state._lastOpenedNpcViaSale = true;
        sellHeldCoffeeToCustomer();
        return;
      }
    }
    if(e.code==='KeyU'||e.code==='F8'){ UtilityAI.toggleDebug(); return; }
    if(e.code==='KeyE' && !e.repeat){
      if(state.inVehicle){
        if(state.inVehicle.vehType==='chopper') return; // E descends in chopper
        if(Math.hypot(MOD_POS.doorX-state.x,MOD_POS.doorZ-state.z)<7.5){ openModShop(); return; }
        return; // F enters/exits vehicles
      }
      smartInteract();
    }
    if(e.code==='KeyF' && !e.repeat){
      if(state.inVehicle){
        if(Math.hypot(MOD_POS.doorX-state.x,MOD_POS.doorZ-state.z)<7.5){ openModShop(); return; }
        exitVehicle();
        return;
      }
      const car = findBestEnterableVehicle();
      if(car && !state.vehTrans){ enterVehicle(car); return; }
    }
    if(e.code==='KeyX')setPlayerStance(state.stance==='prone'?'stand':'prone');
    if(e.code==='KeyZ')setPlayerStance(state.stance==='crouch'?'stand':'crouch');
    if(e.code==='KeyG')performPunch();
    if(e.code==='KeyM')startMission(activeMissionIdx<0?0:activeMissionIdx+1);
    if(e.code==='KeyB')openWallShop();
    if(e.code==='KeyN')applyTimePreset(state.timeMode+1);
    if(e.code==='KeyV')applyWeather(weatherMode+1);
    if(e.code==='KeyH'&&state.inVehicle){AudioSys.horn();npcs.forEach(n=>{if(!n.dead&&Math.hypot(n.x-state.x,n.z-state.z)<14){initAiTraits(n,'npc');if(n.temper>=8){n.state='FIGHT';n.fleeTimer=8;}else if(n.temper>=4){n.state='FLEE';n.fleeTimer=3;}}});}
    if(e.code==='KeyR' && !e.repeat){
      const _curWp = WEAPONS[state.weaponIdx];
      const _hasGun = !!(_curWp && _curWp.id !== 'fists');
      if(!_hasGun && !state.inVehicle && isNearCashRegister() && canAccessCafeRegister()){
        openCashRegister();
        return;
      }
      startReload();
    }
    if(e.code==='KeyI')triggerInspect();
    if(e.code.startsWith('Digit')){ const idx=parseInt(e.code.replace('Digit',''),10)-1; if(idx>=0&&idx<WEAPONS.length&&WEAPONS[idx].owned)equipWeapon(idx); }
  });
  window.addEventListener('keyup', e=>{ keys[e.code]=false; });
  const _isTouchMobile = () => {
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const noHover = window.matchMedia && window.matchMedia('(hover: none)').matches;
    if (coarse && noHover) return true;
    return (('ontouchstart' in window) || navigator.maxTouchPoints > 0) && window.innerWidth <= 1024;
  };
  function _syncDesktopMode(){
    const isDesktop = !_isTouchMobile();
    document.body.classList.toggle('vh-desktop', isDesktop);
  }
  _syncDesktopMode();
  window.addEventListener('resize', _syncDesktopMode);
  canvas.addEventListener('mousedown', e=>{
    if(!state.started||state.activeModal||state.dead||state.inWallShop)return; AudioSys.init();
    // On touch/mobile devices, tapping the right side of the canvas must NEVER shoot or punch!
    // Only the dedicated Fire button triggers firing/punching.
    if(_isTouchMobile()) return;
    if(e.button===0){
      if(state.inVehicle) window._vehFireHeld = true;
      else { touch.fireLeftHeld=true; tryFire(); }
      if(document.pointerLockElement!==canvas&&window.innerWidth>768){try{canvas.requestPointerLock();}catch(_){}}
    }
    else if(e.button===2){ state.aiming=true; updateCrosshair(); }
  });
  window.addEventListener('mouseup', e=>{
    if(e.button===0){ touch.fireLeftHeld=false; window._vehFireHeld=false; }
    if(e.button===2){state.aiming=false;updateCrosshair();}
  });
  canvas.addEventListener('contextmenu', e=>e.preventDefault());
  window.addEventListener('wheel', e=>{
    if(!state.started||state.dead||state.activeModal||state.inVehicle||state.inWallShop)return;
    const dir=e.deltaY>0?1:-1;
    for(let i=1;i<=WEAPONS.length;i++){
      const nxt=(state.weaponIdx+dir*i+WEAPONS.length)%WEAPONS.length;
      if(WEAPONS[nxt].owned){ equipWeapon(nxt,true); break; }
    }
  },{passive:true});
  let _mouseDragLook = false, _lastMx = 0, _lastMy = 0;
  function applyLookDelta(dx, dy, baseSens){
    const s = baseSens * (window.vhSens || 1);
    const minP = state.cameraMode==='1P' ? -1.15 : -0.72;
    const maxP = state.cameraMode==='1P' ? 1.15 : 0.72;
    if(state.inVehicle){
      if(Math.abs(dx)>0 || Math.abs(dy)>0){
        state.camYawOff = (state.camYawOff || 0) - dx * s;
        while(state.camYawOff > Math.PI) state.camYawOff -= Math.PI*2;
        while(state.camYawOff < -Math.PI) state.camYawOff += Math.PI*2;
        state.pitch=Math.max(minP,Math.min(maxP,state.pitch-dy*s));
        state.lastLookInputTime = performance.now();
      }
    } else {
      state.yaw-=dx*s;
      state.pitch=Math.max(minP,Math.min(maxP,state.pitch-dy*s));
    }
  }
  function _requestGamePointerLock(){
    if(_isTouchMobile() || window.innerWidth <= 768) return;
    if(document.pointerLockElement === canvas || document.pointerLockElement === _lookZoneEl) return;
    try {
      const p = canvas.requestPointerLock && canvas.requestPointerLock();
      if(p && typeof p.catch === 'function') p.catch(()=>{});
    } catch(_){}
  }
  const _lookZoneEl = $('lookZone');
  if(_lookZoneEl){
    _lookZoneEl.addEventListener('mousedown', e=>{
      if(!state.started||state.activeModal||state.dead||state.inWallShop)return;
      AudioSys.init();
      _mouseDragLook = true;
      _lastMx = e.clientX;
      _lastMy = e.clientY;
      if(state.inVehicle) state.lastLookInputTime = performance.now();
      if(e.button===0 && !_isTouchMobile()){
        if(state.inVehicle) window._vehFireHeld = true;
        else { touch.fireLeftHeld=true; tryFire(); }
        _requestGamePointerLock();
      } else if(e.button===2){
        state.aiming=true; updateCrosshair();
      }
    });
    _lookZoneEl.addEventListener('contextmenu', e=>e.preventDefault());
  }
  document.addEventListener('pointerlockchange', ()=>{
    _mouseDragLook = false;
  });
  window.addEventListener('mouseup', ()=>{ _mouseDragLook = false; });
  window.addEventListener('mousemove', e=>{
    if(!state.started||state.activeModal||state.dead||state.inWallShop)return;
    if(document.pointerLockElement===canvas || document.pointerLockElement===_lookZoneEl){
      applyLookDelta(e.movementX, e.movementY, state.aiming?0.0018:0.0028);
    } else if(_mouseDragLook){
      const dx = e.clientX - _lastMx, dy = e.clientY - _lastMy;
      _lastMx = e.clientX; _lastMy = e.clientY;
      applyLookDelta(dx, dy, state.aiming?0.0032:0.0052);
    }
  });

  const joyZone=$('joystickZone'), joyKnob=$('joystickKnob');
  let joyId=null, joyC={x:0,y:0};
  function isFloatingJoyMode(){ return window.innerWidth > window.innerHeight && window.innerHeight <= 560; }
  function showFloatingJoyAt(cx, cy){
    const halfW = (joyZone.offsetWidth || 110) * 0.5;
    const halfH = (joyZone.offsetHeight || 110) * 0.5;
    joyZone.style.left = Math.max(0, Math.min(window.innerWidth - halfW*2, cx - halfW)) + 'px';
    joyZone.style.top = Math.max(0, Math.min(window.innerHeight - halfH*2, cy - halfH)) + 'px';
    joyZone.style.bottom = 'auto';
    joyZone.classList.remove('floating-idle');
    joyZone.classList.add('floating-active');
    joyC = { x: cx, y: cy };
  }
  function hideFloatingJoy(){
    joyZone.classList.remove('floating-active');
    joyZone.classList.add('floating-idle');
  }
  function syncJoyMode(){
    if(isFloatingJoyMode()){
      if(joyId === null) hideFloatingJoy();
    } else {
      joyZone.classList.remove('floating-idle', 'floating-active');
      joyZone.style.left = '';
      joyZone.style.top = '';
      joyZone.style.bottom = '';
    }
  }
  window._autoSprintLocked = false;
  window._joySprinting = false;
  window._joySprintFullSince = 0;
  function clearJoySprintLock(){
    window._autoSprintLocked = false;
    window._joySprinting = false;
    window._joySprintFullSince = 0;
    joyZone.classList.remove('sprint-locked', 'sprint-active');
  }
  function moveJoy(cx,cy){
    const dx=cx-joyC.x,dy=cy-joyC.y,rawD=Math.hypot(dx,dy),maxR=38,cl=Math.min(rawD,maxR),a=Math.atan2(dy,dx);
    const joyOuterR=Math.max(maxR+14,(joyZone.offsetHeight||110)*0.5);
    const sprintEnterUp=-(joyOuterR+12);
    joyKnob.style.transform=`translate(${Math.cos(a)*cl}px,${Math.sin(a)*cl}px)`;
    touch.moveX=(Math.cos(a)*cl)/maxR;
    touch.moveY=(Math.sin(a)*cl)/maxR;
    const isOutsideSprintUp = (dy <= sprintEnterUp && rawD > joyOuterR && Math.abs(dx) <= joyOuterR * 0.95);
    if (isOutsideSprintUp) {
      window._joySprinting = true;
      if (!window._joySprintFullSince) window._joySprintFullSince = performance.now();
      joyZone.classList.add('sprint-active');
      if (!window._autoSprintLocked && (performance.now() - window._joySprintFullSince) >= 1500) {
        window._autoSprintLocked = true;
        joyZone.classList.add('sprint-locked');
      }
    } else {
      // Back inside joystick area (or not pulled past the top outside edge) -> stop sprinting / cancel lock
      if (window._autoSprintLocked) {
        clearJoySprintLock();
      } else {
        window._joySprinting = false;
        window._joySprintFullSince = 0;
        joyZone.classList.remove('sprint-active');
      }
    }
  }
  joyZone.addEventListener('touchstart', e=>{ if(isFloatingJoyMode()) return; e.preventDefault(); AudioSys.init(); if(window._autoSprintLocked) clearJoySprintLock(); const t=e.changedTouches[0]; joyId=t.identifier; const r=joyZone.getBoundingClientRect(); joyC={x:r.left+r.width/2,y:r.top+r.height/2}; moveJoy(t.clientX,t.clientY); }, {passive:false});
  joyZone.addEventListener('touchmove', e=>{ if(isFloatingJoyMode()) return; e.preventDefault(); for(const t of e.changedTouches)if(t.identifier===joyId)moveJoy(t.clientX,t.clientY); }, {passive:false});
  const endJoy=e=>{ for(const t of e.changedTouches)if(t.identifier===joyId){ joyId=null; if(window._autoSprintLocked && !state.inVehicle){ joyKnob.style.transform='translate(0px,-38px)'; touch.moveX=0; touch.moveY=-1; window._joySprinting=true; joyZone.classList.add('sprint-locked','sprint-active'); } else { joyKnob.style.transform='translate(0,0)'; touch.moveX=0; touch.moveY=0; clearJoySprintLock(); if(isFloatingJoyMode())hideFloatingJoy(); } } };
  joyZone.addEventListener('touchend',endJoy); joyZone.addEventListener('touchcancel',endJoy);

  const lookZone=$('lookZone');
  lookZone.addEventListener('touchstart', e=>{
    if(state.activeModal||state.dead||state.inWallShop)return;
    AudioSys.init();
    for(const t of e.changedTouches){
      if(isFloatingJoyMode() && t.clientX < window.innerWidth * 0.5 && joyId === null){
        if(window._autoSprintLocked) clearJoySprintLock();
        joyId = t.identifier;
        showFloatingJoyAt(t.clientX, t.clientY);
        moveJoy(t.clientX, t.clientY);
      } else if(touch.lookId === null){
        touch.lookId=t.identifier; touch.lookX=t.clientX; touch.lookY=t.clientY;
        if(state.inVehicle) state.lastLookInputTime=performance.now();
      }
    }
  }, {passive:true});
  lookZone.addEventListener('touchmove', e=>{
    for(const t of e.changedTouches)if(t.identifier===joyId && isFloatingJoyMode()){
      moveJoy(t.clientX, t.clientY);
    }
    for(const t of e.changedTouches)if(t.identifier===touch.lookId){
      const dx=t.clientX-touch.lookX,dy=t.clientY-touch.lookY;
      touch.lookX=t.clientX;touch.lookY=t.clientY;
      const s=(state.aiming?0.004:0.0062)*(window.vhSens||1);
      const minP = state.cameraMode==='1P' ? -1.15 : -0.72;
      const maxP = state.cameraMode==='1P' ? 1.15 : 0.72;
      if(state.inVehicle){
        state.camYawOff = (state.camYawOff || 0) - dx * s;
        while(state.camYawOff > Math.PI) state.camYawOff -= Math.PI*2;
        while(state.camYawOff < -Math.PI) state.camYawOff += Math.PI*2;
        state.pitch=Math.max(minP,Math.min(maxP,state.pitch-dy*s));
        state.lastLookInputTime = performance.now();
      } else {
        state.yaw-=dx*s;
        state.pitch=Math.max(minP,Math.min(maxP,state.pitch-dy*s));
      }
    }
  }, {passive:true});
  const endLook=e=>{ for(const t of e.changedTouches){ if(t.identifier===touch.lookId)touch.lookId=null; if(t.identifier===joyId && isFloatingJoyMode()){ joyId=null; if(window._autoSprintLocked && !state.inVehicle){ joyKnob.style.transform='translate(0px,-38px)'; touch.moveX=0; touch.moveY=-1; window._joySprinting=true; joyZone.classList.add('sprint-locked','sprint-active'); } else { joyKnob.style.transform='translate(0,0)'; touch.moveX=0; touch.moveY=0; clearJoySprintLock(); hideFloatingJoy(); } } } };
  lookZone.addEventListener('touchend',endLook); lookZone.addEventListener('touchcancel',endLook);

  const btnShootR=$('btnShootRight');
  btnShootR.addEventListener('touchstart', e=>{ e.preventDefault(); e.stopPropagation(); AudioSys.init(); const t=e.changedTouches[0]; touch.fireRightId=t.identifier; touch.fireRightX=t.clientX; touch.fireRightY=t.clientY; btnShootR.classList.add('firing'); tryFire(); }, {passive:false});
  btnShootR.addEventListener('touchmove', e=>{
    e.preventDefault(); e.stopPropagation();
    for(const t of e.changedTouches)if(t.identifier===touch.fireRightId){
      const dx=t.clientX-touch.fireRightX,dy=t.clientY-touch.fireRightY;
      touch.fireRightX=t.clientX;touch.fireRightY=t.clientY;
      const s=(state.aiming?0.0045:0.0068)*(window.vhSens||1);
      const minP = state.cameraMode==='1P' ? -1.15 : -0.72;
      const maxP = state.cameraMode==='1P' ? 1.15 : 0.72;
      if(state.inVehicle){
        state.camYawOff = (state.camYawOff || 0) - dx * s;
        while(state.camYawOff > Math.PI) state.camYawOff -= Math.PI*2;
        while(state.camYawOff < -Math.PI) state.camYawOff += Math.PI*2;
        state.pitch=Math.max(minP,Math.min(maxP,state.pitch-dy*s));
        state.lastLookInputTime = performance.now();
      } else {
        state.yaw-=dx*s;
        state.pitch=Math.max(minP,Math.min(maxP,state.pitch-dy*s));
      }
    }
  }, {passive:false});
  const endFireR=e=>{ for(const t of e.changedTouches)if(t.identifier===touch.fireRightId){touch.fireRightId=null;btnShootR.classList.remove('firing');} };
  btnShootR.addEventListener('touchend',endFireR); btnShootR.addEventListener('touchcancel',endFireR);
  btnShootR.addEventListener('mousedown', e=>{ e.stopPropagation(); AudioSys.init(); touch.fireLeftHeld=true; btnShootR.classList.add('firing'); tryFire(); });
  btnShootR.addEventListener('mouseup', ()=>{ touch.fireLeftHeld=false; btnShootR.classList.remove('firing'); });

  const btnShootL=$('btnShootLeft');
  btnShootL.addEventListener('touchstart', e=>{ e.preventDefault(); e.stopPropagation(); AudioSys.init(); touch.fireLeftHeld=true; btnShootL.classList.add('firing'); tryFire(); }, {passive:false});
  btnShootL.addEventListener('touchend', ()=>{ touch.fireLeftHeld=false; btnShootL.classList.remove('firing'); });
  btnShootL.addEventListener('touchcancel', ()=>{ touch.fireLeftHeld=false; btnShootL.classList.remove('firing'); });

