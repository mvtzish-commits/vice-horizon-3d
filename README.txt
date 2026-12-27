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
