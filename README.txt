VICE HORIZON 3D — Optimized 8-File ES Modules Package
=====================================================

Files (8 total):
  1. index.html                 — Main entry page
  2. css/styles.css             — HUD & layout styles (cleaned)
  3. js/three-loader.js         — Three.js r128 loader & mobile flag
  4. js/modules/dynamic-sky.js  — Fixed GLSL sky dome shader (vnoise)
  5. js/modules/rendering.js    — NeonBloom, RainFX, PlanarRefl, InstancedFoliage,
                                  ContactShadows, DynamicCubemapFX, VolumetricLightsFX
  6. js/modules/vehicle-fx.js   — AudioSys, WheelSuspension, VH_PBR, VehicleDamageFX,
                                  ParticleDebrisSystem, DecalSystem
  7. js/game.js                 — Core game engine, AI, physics, HUD & loop
  8. README.txt                 — This file

Includes all fixes & optimizations:
- Fixed dynamic-sky.js GLSL noise() -> vnoise()
- Fixed 1P strafe ReferenceError (mx/mz -> vx/vz)
- Fixed startup bindDeps ordering, isMobile scope, deferred scene.add & NeonBloom _glLost
- Fixed desktop car-entry crash/stall (128px single-face round-robin DynamicCubemapFX)
- Fixed fast head-turn lag (halved SSAO/God Ray samples, clamped look deltas)
- Memoized $() DOM cache, DPR cap (1.25 desktop / 1.0 mobile), 2x shadow throttling
- 4x smaller planar reflections, 4-tier Adaptive Quality Governor (_vhPerfGov)
- Deleted dead Stage A code & upgraded playerGroup to createPersonMesh

Run locally via HTTP server:
  python3 -m http.server 8080


Additional Critical Fixes Applied (Car-Entry Crash & Lag Patch):
- Fixed WheelSuspension.step ReferenceError (isTwoWheeler was never bound from game.js)
  which silently aborted the rest of animate() on every frame while driving/moving cars.
- Fixed ParticleDebrisSystem._safeSceneAdd and DecalSystem._safeSceneAddDecal infinite
  recursions (RangeError: Maximum call stack size exceeded) -> scene.add(m).
- Fixed VehicleDamageFX missing bindings (isTwoWheeler, resolveCol, disposeObject3D,
  ParticleDebrisSystem) and capped MAX_FLYING debris (12 mobile / 20 desktop).
- Disabled DynamicCubemapFX runtime CubeCamera by default to eliminate car-entry shader
  recompilation stalls (needsUpdate = true) and WebGL feedback-loop crashes.
- Switched AudioSys default 3D PannerNode from HRTF to equalpower to reduce audio CPU lag.
- Halved PlanarRefl RT resolution (256px PC / 128px mobile), throttled road updates,
  and stopped reflections when _vhPerfGov tier >= 1.
- Disabled heavy NeonBloom SSAO by default (and GodRays on mobile), keeping crisp bloom +
  color grading + FXAA fast on both PC and phone.
- Removed duplicate DynamicSky.update call per frame and isolated WheelSuspension.step
  errors with try/catch guards.

Additional Fixes Applied (GC & Shader Recompilation Stutter Patch):
- Eliminated runtime light.visible shader recompilation stalls by keeping
  muzzlePtLight, custom building lights (cb.bldg.lights), _pistolTacLight,
  and vhHead permanently visible and toggling .intensity instead.
- Added renderer.compile(scene, camera) pre-compilation when starting the game
  to prevent first-view shader compile hitches.
- Reused pre-allocated scratch vectors/quaternions (_vhTmpV4..V8, _vhTmpQ2)
  across animate() shop cameras, drive-by aiming, tank/APC/chopper turret
  tracking, crosshair projection, and NPC/police/soldier/chopper shot tracers
  to eliminate per-frame GC allocation spikes.
