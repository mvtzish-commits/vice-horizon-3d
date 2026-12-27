// Dynamic Sky Dome Module (VICE HORIZON 3D)
(function() {
  'use strict';
  const isMobile = !!window.VH_IS_MOBILE;
  const DynamicSky = (() => {
    const PRESETS = [
      // 0: Day (crisp coastal azure zenith -> airy cyan-blue -> warm luminous horizon)
      {
        zenith:     0x0f4fa8,
        mid:        0x3fa0e8,
        horizon:    0xc6e6ff,
        sunsetBand: 0xfff0d4,
        ground:     0x263a52,
        cloudLight: 0xffffff,
        cloudShade: 0x769ec9,
        sunColor:   0xfff4cf,
        sunDir:     [65, 58, 50],
        sunGlow:    0.54,
        bandStr:    0.18,
        nightMul:   0.0
      },
      // 1: Layered Sunset (Vice-City twilight indigo -> electric magenta/violet -> coral/amber horizon)
      {
        zenith:     0x121640,
        mid:        0x722b73,
        horizon:    0xef6c4d,
        sunsetBand: 0xffb84d,
        ground:     0x1b152a,
        cloudLight: 0xffcc96,
        cloudShade: 0x3a204d,
        sunColor:   0xffa040,
        sunDir:     [65, 24, 50],
        sunGlow:    0.96,
        bandStr:    0.90,
        nightMul:   0.20
      },
      // 2: Night (deep midnight cobalt -> rich teal-indigo horizon for neon readability)
      {
        zenith:     0x020512,
        mid:        0x081330,
        horizon:    0x162d54,
        sunsetBand: 0x244270,
        ground:     0x040710,
        cloudLight: 0x6286b8,
        cloudShade: 0x091124,
        sunColor:   0xa8ccff,
        sunDir:     [65, 54, 50],
        sunGlow:    0.42,
        bandStr:    0.24,
        nightMul:   1.0
      }
    ];

    const WEATHER_CFG = [
      { cover: 0.44, density: 0.85, speed: 1.0, darken: 1.00, haze: 0.00 }, // Clear
      { cover: 0.68, density: 1.15, speed: 1.75, darken: 0.66, haze: 0.35 }, // Rain
      { cover: 0.82, density: 1.38, speed: 2.55, darken: 0.44, haze: 0.58 }  // Storm
    ];

    const vertShader = [
      'varying vec3 vDir;',
      'void main() {',
      '  vDir = normalize(position);',
      '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
      '}'
    ].join('\n');

    const fragShader = [
      'precision highp float;',
      'varying vec3 vDir;',
      'uniform float uTime;',
      'uniform vec3 uZenith;',
      'uniform vec3 uMid;',
      'uniform vec3 uHorizon;',
      'uniform vec3 uSunsetBand;',
      'uniform vec3 uGround;',
      'uniform vec3 uCloudLight;',
      'uniform vec3 uCloudShade;',
      'uniform vec3 uSunColor;',
      'uniform vec3 uSunDir;',
      'uniform float uSunGlow;',
      'uniform float uBandStr;',
      'uniform float uCloudCover;',
      'uniform float uCloudDensity;',
      'uniform float uDarken;',
      'uniform float uHaze;',
      '',
      'float hash21(vec2 p) {',
      '  p = fract(p * vec2(123.34, 456.21));',
      '  p += dot(p, p + 45.32);',
      '  return fract(p.x * p.y);',
      '}',
      '',
      'float vnoise(vec2 p) {',
      '  vec2 i = floor(p);',
      '  vec2 f = fract(p);',
      '  f = f * f * (3.0 - 2.0 * f);',
      '  float a = hash21(i);',
      '  float b = hash21(i + vec2(1.0, 0.0));',
      '  float c = hash21(i + vec2(0.0, 1.0));',
      '  float d = hash21(i + vec2(1.0, 1.0));',
      '  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);',
      '}',
      '',
      'float fbm(vec2 p) {',
      '  float v = 0.0;',
      '  float a = 0.5;',
      '  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);',
      '  for (int i = 0; i < 3; i++) {',
      '    v += a * vnoise(p);',
      '    p = rot * p * 2.04 + vec2(1.7, 9.2);',
      '    a *= 0.5;',
      '  }',
      '  return v;',
      '}',
      '',
      'float fbm2(vec2 p) {',
      '  float v = 0.0;',
      '  float a = 0.5;',
      '  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);',
      '  for (int i = 0; i < 2; i++) {',
      '    v += a * vnoise(p);',
      '    p = rot * p * 2.02;',
      '    a *= 0.5;',
      '  }',
      '  return v;',
      '}',
      '',
      'void main() {',
      '  vec3 dir = normalize(vDir);',
      '  vec3 sDir = normalize(uSunDir);',
      '  float elev = clamp(dir.y, -1.0, 1.0);',
      '  float up = max(elev, 0.0);',
      '',
      '  // 1. Multi-stop vertical sky gradient',
      '  vec3 skyCol = mix(uHorizon, uMid, smoothstep(0.0, 0.34, up));',
      '  skyCol = mix(skyCol, uZenith, smoothstep(0.22, 0.86, up));',
      '',
      '  // 2. Layered horizon / sunset bands',
      '  float sunAmt = max(dot(dir, sDir), 0.0);',
      '  float sunAzimuth = pow(max(dot(normalize(vec2(dir.x, dir.z) + 1e-4), normalize(vec2(sDir.x, sDir.z) + 1e-4)), 0.0), 2.2);',
      '  float band1 = exp(-pow((elev - 0.03) / 0.11, 2.0));',
      '  float band2 = exp(-pow((elev - 0.14 + sin(dir.x * 2.5 + uTime * 0.04) * 0.012) / 0.14, 2.0));',
      '  float bandMask = band1 * (0.55 + 0.45 * sunAzimuth) + band2 * 0.32 * sunAzimuth;',
      '  skyCol = mix(skyCol, uSunsetBand, clamp(bandMask * uBandStr, 0.0, 0.92));',
      '',
      '  // 3. Soft solar / lunar atmospheric scattering halo',
      '  float haloBroad = pow(sunAmt, 5.5) * 0.42 * uSunGlow;',
      '  float haloTight = pow(sunAmt, 36.0) * 0.58 * uSunGlow;',
      '  skyCol += uSunColor * (haloBroad + haloTight) * (1.0 - uHaze * 0.65);',
      '',
      '  // Overcast weather darkening & atmospheric haze',
      '  skyCol *= mix(1.0, 0.55, uHaze);',
      '  skyCol = mix(skyCol, uHorizon * 0.68, uHaze * 0.45 * (1.0 - up * 0.55));',
      '',
      '  // 4. Below-horizon ground bounce',
      '  if (elev < 0.0) {',
      '    skyCol = mix(mix(uHorizon, uSunsetBand, uBandStr * 0.28) * uDarken, uGround, smoothstep(0.0, -0.35, elev));',
      '  }',
      '',
      '  // 5. Procedural moving layered clouds (two parallax fBM decks)',
      '  if (elev > 0.008) {',
      '    vec2 cuv = dir.xz / (elev + 0.19);',
      '    vec2 drift1 = vec2(uTime * 0.022, uTime * 0.011);',
      '    vec2 drift2 = vec2(uTime * 0.011, -uTime * 0.007);',
      '',
      '    float nBase = fbm(cuv * 0.92 + drift1);',
      '    float nDetail = fbm2(cuv * 1.95 + drift2 + vec2(nBase * 0.45, -nBase * 0.3));',
      '    float cloudRaw = mix(nBase, nDetail, 0.38);',
      '',
      '    float thr = mix(0.60, 0.24, uCloudCover);',
      '    float cloudAlpha = smoothstep(thr, thr + 0.28, cloudRaw) * uCloudDensity;',
      '',
      '    if (cloudAlpha > 0.02) {',
      '      // Directional cloud shading sampled toward the sun',
      '      vec2 sunStep = normalize(sDir.xz + 1e-4) * 0.18;',
      '      float nLit = fbm2((cuv + sunStep) * 0.92 + drift1);',
      '      float lightFactor = clamp((cloudRaw - nLit) * 2.4 + 0.52, 0.0, 1.0);',
      '      lightFactor = mix(lightFactor, 1.0, pow(sunAmt, 4.0) * 0.55);',
      '',
      '      vec3 cCol = mix(uCloudShade, uCloudLight, lightFactor);',
      '      // Warm silver lining / sunset rim near sun',
      '      cCol += uSunColor * pow(sunAmt, 7.0) * (1.0 - cloudAlpha * 0.45) * 0.45 * uSunGlow;',
      '      cCol *= uDarken;',
      '',
      '      // Smooth horizon fade & slight distance haze blend',
      '      float horizonFade = smoothstep(0.012, 0.21, elev);',
      '      cloudAlpha = clamp(cloudAlpha * horizonFade, 0.0, 0.92);',
      '      skyCol = mix(skyCol, cCol, cloudAlpha);',
      '    }',
      '  }',
      '',
      '  // 6. Subtle anti-banding dither',
      '  float dither = (hash21(gl_FragCoord.xy + fract(uTime)) - 0.5) * 0.004;',
      '  skyCol = max(skyCol + dither, vec3(0.0));',
      '',
      '  gl_FragColor = vec4(skyCol, 1.0);',
      '}'
    ].join('\n');

    let mesh = null;
    let uniforms = null;
    let attachedScene = null;
    let lastMs = 0;
    let cloudTime = 12.0;

    // Current interpolated state
    const cur = {
      zenith:     new THREE.Color(PRESETS[0].zenith),
      mid:        new THREE.Color(PRESETS[0].mid),
      horizon:    new THREE.Color(PRESETS[0].horizon),
      sunsetBand: new THREE.Color(PRESETS[0].sunsetBand),
      ground:     new THREE.Color(PRESETS[0].ground),
      cloudLight: new THREE.Color(PRESETS[0].cloudLight),
      cloudShade: new THREE.Color(PRESETS[0].cloudShade),
      sunColor:   new THREE.Color(PRESETS[0].sunColor),
      sunDir:     new THREE.Vector3(...PRESETS[0].sunDir).normalize(),
      sunGlow:    PRESETS[0].sunGlow,
      bandStr:    PRESETS[0].bandStr,
      cloudCover: WEATHER_CFG[0].cover,
      cloudDensity: WEATHER_CFG[0].density,
      cloudSpeed: WEATHER_CFG[0].speed,
      darken:     WEATHER_CFG[0].darken,
      haze:       WEATHER_CFG[0].haze
    };

    const tgt = {
      zenith:     cur.zenith.clone(),
      mid:        cur.mid.clone(),
      horizon:    cur.horizon.clone(),
      sunsetBand: cur.sunsetBand.clone(),
      ground:     cur.ground.clone(),
      cloudLight: cur.cloudLight.clone(),
      cloudShade: cur.cloudShade.clone(),
      sunColor:   cur.sunColor.clone(),
      sunDir:     cur.sunDir.clone(),
      sunGlow:    cur.sunGlow,
      bandStr:    cur.bandStr,
      cloudCover: cur.cloudCover,
      cloudDensity: cur.cloudDensity,
      cloudSpeed: cur.cloudSpeed,
      darken:     cur.darken,
      haze:       cur.haze
    };

    let dirty = true;

    function _colorClose(a, b) {
      return Math.abs(a.r - b.r) < 1e-4 && Math.abs(a.g - b.g) < 1e-4 && Math.abs(a.b - b.b) < 1e-4;
    }

    function syncUniforms() {
      if (!uniforms) return;
      uniforms.uZenith.value.copy(cur.zenith);
      uniforms.uMid.value.copy(cur.mid);
      uniforms.uHorizon.value.copy(cur.horizon);
      uniforms.uSunsetBand.value.copy(cur.sunsetBand);
      uniforms.uGround.value.copy(cur.ground);
      uniforms.uCloudLight.value.copy(cur.cloudLight);
      uniforms.uCloudShade.value.copy(cur.cloudShade);
      uniforms.uSunColor.value.copy(cur.sunColor);
      uniforms.uSunDir.value.copy(cur.sunDir);
      uniforms.uSunGlow.value = cur.sunGlow;
      uniforms.uBandStr.value = cur.bandStr;
      uniforms.uCloudCover.value = cur.cloudCover;
      uniforms.uCloudDensity.value = cur.cloudDensity;
      uniforms.uDarken.value = cur.darken;
      uniforms.uHaze.value = cur.haze;
    }

    function init(targetScene) {
      if (mesh) return mesh;
      attachedScene = targetScene;
      uniforms = {
        uTime:         { value: cloudTime },
        uZenith:       { value: cur.zenith.clone() },
        uMid:          { value: cur.mid.clone() },
        uHorizon:      { value: cur.horizon.clone() },
        uSunsetBand:   { value: cur.sunsetBand.clone() },
        uGround:       { value: cur.ground.clone() },
        uCloudLight:   { value: cur.cloudLight.clone() },
        uCloudShade:   { value: cur.cloudShade.clone() },
        uSunColor:     { value: cur.sunColor.clone() },
        uSunDir:       { value: cur.sunDir.clone() },
        uSunGlow:      { value: cur.sunGlow },
        uBandStr:      { value: cur.bandStr },
        uCloudCover:   { value: cur.cloudCover },
        uCloudDensity: { value: cur.cloudDensity },
        uDarken:       { value: cur.darken },
        uHaze:         { value: cur.haze }
      };
      const geo = new THREE.SphereGeometry(355, isMobile ? 24 : 32, isMobile ? 16 : 20);
      const mat = new THREE.ShaderMaterial({
        vertexShader: vertShader,
        fragmentShader: fragShader,
        uniforms: uniforms,
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: true,
        fog: false
      });
      mesh = new THREE.Mesh(geo, mat);
      mesh.name = 'DynamicSkyDome';
      mesh.frustumCulled = false;
      mesh.renderOrder = -100;
      mesh.matrixAutoUpdate = true;
      // Keep sky dome centered on whichever camera renders (main camera or PlanarRefl virtual camera)
      mesh.onBeforeRender = function(_r, _s, cam) {
        if (cam && cam.position && this.position.distanceToSquared(cam.position) > 1e-4) {
          this.position.copy(cam.position);
          this.updateMatrixWorld(true);
        }
      };
      if (targetScene) targetScene.add(mesh);
      return mesh;
    }

    function applyPreset(idx, instant) {
      const p = PRESETS[((idx % PRESETS.length) + PRESETS.length) % PRESETS.length];
      tgt.zenith.setHex(p.zenith);
      tgt.mid.setHex(p.mid);
      tgt.horizon.setHex(p.horizon);
      tgt.sunsetBand.setHex(p.sunsetBand);
      tgt.ground.setHex(p.ground);
      tgt.cloudLight.setHex(p.cloudLight);
      tgt.cloudShade.setHex(p.cloudShade);
      tgt.sunColor.setHex(p.sunColor);
      tgt.sunDir.set(p.sunDir[0], p.sunDir[1], p.sunDir[2]).normalize();
      tgt.sunGlow = p.sunGlow;
      tgt.bandStr = p.bandStr;
      dirty = true;
      if (instant) {
        cur.zenith.copy(tgt.zenith);
        cur.mid.copy(tgt.mid);
        cur.horizon.copy(tgt.horizon);
        cur.sunsetBand.copy(tgt.sunsetBand);
        cur.ground.copy(tgt.ground);
        cur.cloudLight.copy(tgt.cloudLight);
        cur.cloudShade.copy(tgt.cloudShade);
        cur.sunColor.copy(tgt.sunColor);
        cur.sunDir.copy(tgt.sunDir);
        cur.sunGlow = tgt.sunGlow;
        cur.bandStr = tgt.bandStr;
        syncUniforms();
        dirty = false;
      }
    }

    function applyWeather(wm, instant) {
      const w = WEATHER_CFG[((wm % WEATHER_CFG.length) + WEATHER_CFG.length) % WEATHER_CFG.length];
      tgt.cloudCover = w.cover;
      tgt.cloudDensity = w.density;
      tgt.cloudSpeed = w.speed;
      tgt.darken = w.darken;
      tgt.haze = w.haze;
      dirty = true;
      if (instant) {
        cur.cloudCover = tgt.cloudCover;
        cur.cloudDensity = tgt.cloudDensity;
        cur.cloudSpeed = tgt.cloudSpeed;
        cur.darken = tgt.darken;
        cur.haze = tgt.haze;
        syncUniforms();
        dirty = false;
      }
    }

    function update(targetScene, cam) {
      if (!mesh && targetScene) init(targetScene);
      if (!mesh || !uniforms) return;
      if (cam && cam.position) {
        mesh.position.copy(cam.position);
      }
      const nowMs = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      // Deduplicate redundant calls inside the same frame (animate / DynamicCubemapFX / renderMainFrame)
      if (lastMs > 0 && (nowMs - lastMs) < 2.0) return;
      let dt = lastMs > 0 ? Math.min(0.1, Math.max(0.0, (nowMs - lastMs) * 0.001)) : 0.016;
      lastMs = nowMs;

      cur.cloudSpeed += (tgt.cloudSpeed - cur.cloudSpeed) * Math.min(1, dt * 2.0);
      cloudTime += dt * cur.cloudSpeed;
      uniforms.uTime.value = cloudTime;

      if (dirty) {
        const k = 1.0 - Math.exp(-dt * 2.2);
        cur.zenith.lerp(tgt.zenith, k);
        cur.mid.lerp(tgt.mid, k);
        cur.horizon.lerp(tgt.horizon, k);
        cur.sunsetBand.lerp(tgt.sunsetBand, k);
        cur.ground.lerp(tgt.ground, k);
        cur.cloudLight.lerp(tgt.cloudLight, k);
        cur.cloudShade.lerp(tgt.cloudShade, k);
        cur.sunColor.lerp(tgt.sunColor, k);
        cur.sunDir.lerp(tgt.sunDir, k).normalize();
        cur.sunGlow += (tgt.sunGlow - cur.sunGlow) * k;
        cur.bandStr += (tgt.bandStr - cur.bandStr) * k;
        cur.cloudCover += (tgt.cloudCover - cur.cloudCover) * k;
        cur.cloudDensity += (tgt.cloudDensity - cur.cloudDensity) * k;
        cur.darken += (tgt.darken - cur.darken) * k;
        cur.haze += (tgt.haze - cur.haze) * k;
        if (
          _colorClose(cur.zenith, tgt.zenith) &&
          _colorClose(cur.mid, tgt.mid) &&
          _colorClose(cur.horizon, tgt.horizon) &&
          _colorClose(cur.sunsetBand, tgt.sunsetBand) &&
          _colorClose(cur.ground, tgt.ground) &&
          _colorClose(cur.cloudLight, tgt.cloudLight) &&
          _colorClose(cur.cloudShade, tgt.cloudShade) &&
          _colorClose(cur.sunColor, tgt.sunColor) &&
          Math.abs(cur.sunDir.x - tgt.sunDir.x) < 1e-4 &&
          Math.abs(cur.sunDir.y - tgt.sunDir.y) < 1e-4 &&
          Math.abs(cur.sunDir.z - tgt.sunDir.z) < 1e-4 &&
          Math.abs(cur.sunGlow - tgt.sunGlow) < 1e-4 &&
          Math.abs(cur.bandStr - tgt.bandStr) < 1e-4 &&
          Math.abs(cur.cloudCover - tgt.cloudCover) < 1e-4 &&
          Math.abs(cur.cloudDensity - tgt.cloudDensity) < 1e-4 &&
          Math.abs(cur.darken - tgt.darken) < 1e-4 &&
          Math.abs(cur.haze - tgt.haze) < 1e-4
        ) {
          cur.zenith.copy(tgt.zenith); cur.mid.copy(tgt.mid); cur.horizon.copy(tgt.horizon);
          cur.sunsetBand.copy(tgt.sunsetBand); cur.ground.copy(tgt.ground);
          cur.cloudLight.copy(tgt.cloudLight); cur.cloudShade.copy(tgt.cloudShade);
          cur.sunColor.copy(tgt.sunColor); cur.sunDir.copy(tgt.sunDir);
          cur.sunGlow = tgt.sunGlow; cur.bandStr = tgt.bandStr;
          cur.cloudCover = tgt.cloudCover; cur.cloudDensity = tgt.cloudDensity;
          cur.darken = tgt.darken; cur.haze = tgt.haze;
          dirty = false;
        }
        syncUniforms();
      }
    }

    return { init, applyPreset, applyWeather, update, getMesh: () => mesh };
  })();
  window.DynamicSky = DynamicSky;
})();
