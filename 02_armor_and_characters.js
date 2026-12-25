  // =========================================================================
  // [Stage D] Tactical body armor system (createBodyArmor + 100%/50% block + headshot)
  // =========================================================================
function createCorduraTexture(hexBase) {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 256;
      const g = c.getContext('2d');
      g.fillStyle = hexBase;
      g.fillRect(0, 0, 256, 256);
      // subtle nylon weave pattern
      for (let y = 0; y < 256; y += 4) {
        for (let x = 0; x < 256; x += 4) {
          const light = ((x + y) / 4) % 2 === 0;
          g.fillStyle = light ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.055)';
          g.fillRect(x, y, 2, 2);
        }
      }
      // subtle stitch lines
      g.strokeStyle = 'rgba(0,0,0,0.12)';
      g.lineWidth = 2;
      g.strokeRect(6, 6, 244, 244);
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(2, 2);
      tex.anisotropy = 4;
      return tex;
    }

    // =========================================================================
    // STANDALONE REUSABLE ASSET FACTORY: createBodyArmor(THREE, options)
    // Pure asset only — no character, no movement, no scene assumptions.
    // Local Origin: center-bottom of the main plate carrier (y = 0 at base).
    // Returns: { group, materials, setColor(baseHex, trimHex) }
    // =========================================================================
    function createBodyArmor(THREE, options = {}) {
      const baseColor = options.color || '#5c6648';       // olive default (matches 21746.jpg)
      const trimColor = options.trimColor || '#383d32';   // webbing / buckles / straps
      const accentColor = options.accentColor || '#1f2328';
      const patchColor = options.patchColor || '#d4b483';

      const group = new THREE.Group();
      group.name = 'TacticalBodyArmorAsset';

      const matFabric = new THREE.MeshStandardMaterial({
        map: createCorduraTexture(baseColor),
        roughness: 0.86,
        metalness: 0.04
      });
      const matTrim = new THREE.MeshStandardMaterial({
        color: trimColor,
        roughness: 0.78,
        metalness: 0.08
      });
      const matHardware = new THREE.MeshStandardMaterial({
        color: accentColor,
        roughness: 0.42,
        metalness: 0.52
      });
      const matPatch = new THREE.MeshStandardMaterial({
        color: patchColor,
        roughness: 0.9,
        metalness: 0.02
      });

      function addPart(w, h, d, x, y, z, mat, rx = 0, ry = 0, rz = 0) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        mesh.position.set(x, y, z);
        if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
        mesh.castShadow = (w >= 0.16 && h >= 0.18);
        mesh.receiveShadow = true;
        group.add(mesh);
        return mesh;
      }

      // 1. Contoured Front & Back Ballistic Plate Carrier Panels
      // Main lower/mid torso plates
      addPart(0.36, 0.34, 0.065, 0, 0.24, +0.135, matFabric); // front lower plate
      addPart(0.36, 0.34, 0.065, 0, 0.24, -0.135, matFabric); // back lower plate
      // Tapered upper chest/upper back plates (SAPI silhouette)
      addPart(0.28, 0.14, 0.062, 0, 0.45, +0.132, matFabric); // front upper chest
      addPart(0.28, 0.14, 0.062, 0, 0.45, -0.132, matFabric); // back upper
      // Beveled side shoulder chamfers
      addPart(0.06, 0.11, 0.056, -0.148, 0.415, +0.131, matFabric, 0, 0, 0.58);
      addPart(0.06, 0.11, 0.056, +0.148, 0.415, +0.131, matFabric, 0, 0, -0.58);
      addPart(0.06, 0.11, 0.056, -0.148, 0.415, -0.131, matFabric, 0, 0, 0.58);
      addPart(0.06, 0.11, 0.056, +0.148, 0.415, -0.131, matFabric, 0, 0, -0.58);

      // Inner dark foam comfort liner (visible through arm/neck openings)
      addPart(0.32, 0.42, 0.02, 0, 0.28, +0.10, matHardware);
      addPart(0.32, 0.42, 0.02, 0, 0.28, -0.10, matHardware);

      // 2. Shoulder Straps & Padded Covers + Front Buckles
      [-0.125, +0.125].forEach((sx) => {
        // Top curved arch pad
        addPart(0.072, 0.032, 0.30, sx, 0.535, 0, matFabric);
        // Front vertical strap tab
        addPart(0.058, 0.09, 0.032, sx, 0.495, +0.142, matTrim);
        // Back vertical strap tab
        addPart(0.058, 0.09, 0.032, sx, 0.495, -0.142, matTrim);
        // Quick-release polymer shoulder buckle
        addPart(0.064, 0.036, 0.022, sx, 0.468, +0.168, matHardware);
      });

      // 3. Cummerbund / Side Waist Straps (connecting front & back)
      [-0.188, +0.188].forEach((sideX) => {
        addPart(0.036, 0.165, 0.245, sideX, 0.185, 0, matFabric);
        // MOLLE horizontal side webbing rows
        [0.14, 0.185, 0.23].forEach((wy) => {
          addPart(0.044, 0.022, 0.225, sideX, wy, 0, matTrim);
        });
        // Front & back quick-release side clips
        addPart(0.048, 0.055, 0.028, sideX, 0.185, +0.115, matHardware);
        addPart(0.048, 0.055, 0.028, sideX, 0.185, -0.115, matHardware);
      });

      // 4. MOLLE Webbing Grid Strips (Front & Back)
      [0.12, 0.18, 0.24, 0.30, 0.36].forEach((wy) => {
        addPart(0.35, 0.022, 0.014, 0, wy, +0.172, matTrim);
        addPart(0.35, 0.022, 0.014, 0, wy, -0.172, matTrim);
      });
      // Upper chest Velcro loop panel + tactical name patch
      addPart(0.24, 0.085, 0.016, 0, 0.435, +0.169, matTrim);
      addPart(0.11, 0.042, 0.018, 0, 0.435, +0.172, matPatch);

      // 5. Three Front Rifle Magazine Pouches (with flaps & pull tabs)
      [-0.105, 0, +0.105].forEach((px) => {
        addPart(0.088, 0.155, 0.052, px, 0.185, +0.195, matFabric);
        // Pouch flap
        addPart(0.092, 0.048, 0.056, px, 0.246, +0.198, matTrim);
        // Pull tab
        addPart(0.022, 0.036, 0.012, px, 0.214, +0.228, matHardware);
      });

      // 6. Upper Chest Admin Pouch + Radio/PTT on Left Shoulder + Side Utility Pouch
      // Admin pouch above mag pouches
      addPart(0.22, 0.068, 0.036, 0, 0.338, +0.188, matFabric);
      addPart(0.20, 0.014, 0.038, 0, 0.352, +0.190, matHardware); // zipper seam
      // Radio antenna & PTT comms box on left shoulder (x = +0.13)
      addPart(0.038, 0.052, 0.028, +0.125, 0.415, +0.178, matHardware);
      addPart(0.014, 0.11, 0.014, +0.155, 0.56, -0.08, matHardware); // radio whip antenna
      // Side utility / medical pouch (right waist)
      addPart(0.062, 0.125, 0.105, -0.225, 0.185, -0.015, matFabric);
      addPart(0.066, 0.032, 0.108, -0.225, 0.238, -0.015, matTrim);

      // 7. Rear Drag Handle & Hydration / Back Utility Panel
      addPart(0.14, 0.024, 0.024, 0, 0.485, -0.176, matTrim); // drag handle bar
      addPart(0.024, 0.042, 0.022, -0.062, 0.468, -0.172, matTrim);
      addPart(0.024, 0.042, 0.022, +0.062, 0.468, -0.172, matTrim);
      // Rear pack panel
      addPart(0.24, 0.24, 0.048, 0, 0.28, -0.192, matFabric);
      addPart(0.22, 0.022, 0.052, 0, 0.36, -0.194, matTrim);
      addPart(0.22, 0.022, 0.052, 0, 0.21, -0.194, matTrim);

      // 8. Lower Abdomen / Groin Ballistic Flap
      addPart(0.25, 0.095, 0.034, 0, 0.038, +0.142, matFabric, 0.08, 0, 0);
      addPart(0.22, 0.018, 0.012, 0, 0.045, +0.162, matTrim, 0.08, 0, 0);

      // Color / Wireframe helper API for seamless game customization
      function setColor(newBase, newTrim) {
        matFabric.map.dispose();
        matFabric.map = createCorduraTexture(newBase);
        matFabric.needsUpdate = true;
        if (newTrim) matTrim.color.set(newTrim);
      }
      function setWireframe(on) {
        [matFabric, matTrim, matHardware, matPatch].forEach((m) => { m.wireframe = on; });
      }

      return {
        group,
        materials: { matFabric, matTrim, matHardware, matPatch },
        setColor,
        setWireframe
      };
    }

    // =========================================================================

  const ARMOR_TIERS = {
    civilian: { id: 'civilian', name: 'Civilian Vest (Tan)', color: '#9c8767', trim: '#66563f', price: 450, fullHits: 5, halfHits: 5, maxHits: 10 },
    police:   { id: 'police',   name: 'Police Vest (Black)', color: '#26292f', trim: '#14161a', price: 900, fullHits: 5, halfHits: 10, maxHits: 15 },
    military: { id: 'military', name: 'Military Vest (Olive)', color: '#5c6648', trim: '#383d32', price: 1600, fullHits: 5, halfHits: 20, maxHits: 25 }
  };

  function disposeObject3D(obj) {
    if (!obj || typeof obj.traverse !== 'function') return;
    obj.traverse(ch => {
      if (ch.geometry && !ch.geometry._vhShared && typeof ch.geometry.dispose === 'function') {
        try { ch.geometry.dispose(); } catch (_) {}
      }
      if (ch.material) {
        const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
        mats.forEach(m => {
          if (m && !m._vhShared && typeof m.dispose === 'function') {
            try { if (m.map && !m.map._vhShared) m.map.dispose(); m.dispose(); } catch (_) {}
          }
        });
      }
    });
  }
  function removeBodyArmorFromPerson(personGroup) {
    if (!personGroup || !personGroup.userData || !personGroup.userData.torso) return;
    const old = personGroup.userData._armorObj;
    if (old && old.group) {
      personGroup.userData.torso.remove(old.group);
      disposeObject3D(old.group);
    }
    personGroup.userData._armorObj = null;
    personGroup.userData._armorTier = null;
    personGroup.userData._armorHits = 0;
  }

  function attachBodyArmorToPerson(personGroup, tierId) {
    const tier = ARMOR_TIERS[tierId];
    if (!tier || !personGroup || !personGroup.userData || !personGroup.userData.torso) return null;
    removeBodyArmorFromPerson(personGroup);
    const armorObj = createBodyArmor(THREE, { color: tier.color, trimColor: tier.trim });
    // Sleek, form-fitting scale matched precisely to createPersonMesh torso cylinder (0.26/0.22 * [1.16, 1, 0.72])
    armorObj.group.scale.set(1.44, 1.015, 1.18);
    armorObj.group.position.set(0, 0.095, 0);
    armorObj.group.rotation.y = Math.PI; // mag pouches face -Z (character front)
    personGroup.userData.torso.add(armorObj.group);
    personGroup.userData._armorObj = armorObj;
    personGroup.userData._armorTier = tierId;
    personGroup.userData._armorHits = 0;
    return armorObj;
  }

  function applyArmorDamage(personGroup, rawDmg, isHeadshot) {
    if (!personGroup || !personGroup.userData) return { dmg: rawDmg, blocked: false, broken: false, mode: 'none' };
    const tierId = personGroup.userData._armorTier;
    if (isHeadshot || !tierId || !ARMOR_TIERS[tierId]) {
      return { dmg: rawDmg, blocked: false, broken: false, mode: isHeadshot ? 'headshot' : 'none' };
    }
    const tier = ARMOR_TIERS[tierId];
    personGroup.userData._armorHits = (personGroup.userData._armorHits || 0) + 1;
    const hits = personGroup.userData._armorHits;
    let outDmg = rawDmg;
    let mode = 'half';
    if (hits <= 5) {
      outDmg = 0;
      mode = 'full';
    } else {
      outDmg = rawDmg * 0.5;
      mode = 'half';
    }
    let broken = false;
    if (hits >= tier.maxHits) {
      removeBodyArmorFromPerson(personGroup);
      broken = true;
    }
    return { dmg: outDmg, blocked: true, broken, mode, hits, maxHits: tier.maxHits, tier };
  }

  function buyAndEquipPlayerArmor(tierId) {
    const tier = ARMOR_TIERS[tierId];
    if (!tier) return;
    if (state.cash < tier.price) {
      const msg = `Not enough cash for ${tier.name} ($${tier.price})`;
      if ($('wsMsg')) $('wsMsg').textContent = `Dealer: "${msg}"`;
      showToast(msg);
      return;
    }
    state.cash -= tier.price;
    state.armorTier = tierId;
    state.armorHits = 0;
    state.armorMaxHits = tier.maxHits;
    state.armor = 100;
    attachBodyArmorToPerson(playerGroup, tierId);
    saveProgress();
    updateHud();
    if (typeof AudioSys !== 'undefined' && AudioSys.chime) AudioSys.chime();
    const okMsg = `Purchased & equipped: ${tier.name} (5 full blocks + 50% for ${tier.halfHits} more hits)`;
    if ($('wsMsg')) $('wsMsg').textContent = `Dealer: "${okMsg}"`;
    showToast(okMsg);
  }

// START_EXPORT_CODE — Standalone Low-Poly Asset Factory for VICE HORIZON 3D
    // Optimized: Shared Geometry & Material caches + Modular Randomizer
    // =========================================================================
    const PERSON_PALETTES = {
      shirts: [
        0xef4444, // Coral red
        0xf59e0b, // Mustard yellow
        0x10b981, // Emerald green
        0x8b5cf6, // Purple
        0xec4899, // Fuchsia pink
        0x3b82f6, // Royal blue
        0xf97316, // Orange
        0xe2e8f0, // Off-white
        0x14b8a6, // Turquoise
        0x991b1b, // Burgundy
        0x0ea5e9, // Sky blue (player)
        0x84cc16  // Lime
      ],
      pants: [
        0x1e293b, // Dark jeans
        0x111827, // Black
        0x1d4ed8, // Blue jeans
        0x374151, // Charcoal gray
        0x3f2e22, // Dark brown
        0x475569  // Khaki gray
      ],
      hair: [
        0x14110f, // Black
        0x2e1f15, // Dark brown
        0x5c361e, // Chestnut brown
        0xd4a64a, // Blonde
        0xe8d9b5, // Platinum blonde
        0x8c3318, // Redhead
        0x6b7280  // Gray
      ],
      skin: [
        0xf3cfb0, // Light
        0xe8be94, // Medium-light (original)
        0xd8a47f, // Tanned
        0xb57b52, // Medium-brown
        0x7a4e32  // Dark
      ],
      shoes: [
        0x090d16, // Black
        0x27272a, // Dark gray
        0x451a03, // Brown
        0xe5e7eb  // White sneakers
      ],
      femaleHairStyles: ['long', 'ponytail', 'bob', 'bun', 'wavy'],
      maleHairStyles: ['spiky', 'slick', 'cap', 'curly', 'buzz']
    };

    const CHARACTER_PRESETS = [
      // 5 women
      { id: 'maya',   name: 'Maya',  gender: 'female', shirtHex: 0xef4444, pantsHex: 0x1e293b, skinHex: 0xe8be94, hairHex: 0x14110f, hairStyle: 'long',     shoeHex: 0x090d16, hasShades: true,  skirt: false, beard: false, heightScale: 0.96 },
      { id: 'noa',    name: 'Noa',  gender: 'female', shirtHex: 0xf59e0b, pantsHex: 0x1d4ed8, skinHex: 0xf3cfb0, hairHex: 0xd4a64a, hairStyle: 'ponytail', shoeHex: 0xe5e7eb, hasShades: false, skirt: true,  beard: false, heightScale: 0.95 },
      { id: 'tamar',  name: 'Tamar',   gender: 'female', shirtHex: 0x10b981, pantsHex: 0x374151, skinHex: 0xd8a47f, hairHex: 0x5c361e, hairStyle: 'bob',      shoeHex: 0x27272a, hasShades: true,  skirt: false, beard: false, heightScale: 0.97 },
      { id: 'roni',   name: 'Roni',  gender: 'female', shirtHex: 0x8b5cf6, pantsHex: 0x111827, skinHex: 0xf3cfb0, hairHex: 0x8c3318, hairStyle: 'bun',      shoeHex: 0x451a03, hasShades: false, skirt: true,  beard: false, heightScale: 0.94 },
      { id: 'yael',   name: 'Yael',   gender: 'female', shirtHex: 0xec4899, pantsHex: 0x1d4ed8, skinHex: 0xb57b52, hairHex: 0x14110f, hairStyle: 'wavy',     shoeHex: 0xe5e7eb, hasShades: true,  skirt: false, beard: false, heightScale: 0.96 },
      // 5 men
      { id: 'daniel', name: 'Daniel', gender: 'male',   shirtHex: 0x3b82f6, pantsHex: 0x111827, skinHex: 0xe8be94, hairHex: 0x14110f, hairStyle: 'spiky',    shoeHex: 0x090d16, hasShades: true,  skirt: false, beard: false, heightScale: 1.02 },
      { id: 'omer',   name: 'Omer',  gender: 'male',   shirtHex: 0xf97316, pantsHex: 0x374151, skinHex: 0xd8a47f, hairHex: 0x2e1f15, hairStyle: 'slick',    shoeHex: 0x451a03, hasShades: false, skirt: false, beard: true,  heightScale: 1.04 },
      { id: 'itai',   name: 'Itai',  gender: 'male',   shirtHex: 0xe2e8f0, pantsHex: 0x1d4ed8, skinHex: 0xf3cfb0, hairHex: 0xd4a64a, hairStyle: 'cap',      shoeHex: 0x27272a, hasShades: true,  skirt: false, beard: false, heightScale: 1.00 },
      { id: 'aviv',   name: 'Aviv',  gender: 'male',   shirtHex: 0x14b8a6, pantsHex: 0x3f2e22, skinHex: 0x7a4e32, hairHex: 0x14110f, hairStyle: 'curly',    shoeHex: 0xe5e7eb, hasShades: false, skirt: false, beard: false, heightScale: 1.03 },
      { id: 'guy',    name: 'Guy',   gender: 'male',   shirtHex: 0x991b1b, pantsHex: 0x27272a, skinHex: 0xb57b52, hairHex: 0x2e1f15, hairStyle: 'buzz',     shoeHex: 0x090d16, hasShades: true,  skirt: false, beard: true,  heightScale: 1.05 }
    ];

    // Shared geometry cache — all NPCs share the same GPU buffers
    const PERSON_GEO_CACHE = Object.create(null);
    function getPersonGeo(key, factory) {
      if (!PERSON_GEO_CACHE[key]) PERSON_GEO_CACHE[key] = factory();
      return PERSON_GEO_CACHE[key];
    }

    // Shared material cache — reduces shader switches and memory
    const PERSON_MAT_CACHE = Object.create(null);
    function getPersonMat(key, factory) {
      if (!PERSON_MAT_CACHE[key]) PERSON_MAT_CACHE[key] = factory();
      return PERSON_MAT_CACHE[key];
    }

    function stdMat(hex, roughness, metalness = 0, flat = true) {
      const k = `s_${hex}_${roughness}_${metalness}_${flat ? 1 : 0}`;
      return getPersonMat(k, () => new THREE.MeshStandardMaterial({
        color: hex,
        roughness,
        metalness,
        flatShading: flat
      }));
    }

    function pickRand(arr) {
      return arr[Math.floor(Math.random() * arr.length)];
    }

    function createHairGroup(hairStyle, hairHex, capHex) {
      const hg = new THREE.Group();
      const hMat = stdMat(hairHex, 0.88, 0, true);

      if (hairStyle === 'long') {
        const top = new THREE.Mesh(getPersonGeo('h_cap', () => new THREE.SphereGeometry(0.218, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.58)), hMat);
        top.position.y = 0.03;
        hg.add(top);
        const back = new THREE.Mesh(getPersonGeo('h_long_b', () => new THREE.BoxGeometry(0.36, 0.44, 0.14)), hMat);
        back.position.set(0, -0.14, 0.14);
        hg.add(back);
        const sideL = new THREE.Mesh(getPersonGeo('h_long_s', () => new THREE.BoxGeometry(0.08, 0.34, 0.18)), hMat);
        sideL.position.set(-0.18, -0.08, 0.02);
        const sideR = sideL.clone();
        sideR.position.x = 0.18;
        hg.add(sideL, sideR);
      } else if (hairStyle === 'ponytail') {
        const top = new THREE.Mesh(getPersonGeo('h_cap', () => new THREE.SphereGeometry(0.218, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.58)), hMat);
        top.position.y = 0.03;
        hg.add(top);
        const tail = new THREE.Mesh(getPersonGeo('h_pony', () => new THREE.CylinderGeometry(0.06, 0.09, 0.28, 6)), hMat);
        tail.position.set(0, -0.04, 0.24);
        tail.rotation.x = 0.45;
        hg.add(tail);
      } else if (hairStyle === 'bob') {
        const top = new THREE.Mesh(getPersonGeo('h_cap', () => new THREE.SphereGeometry(0.218, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.58)), hMat);
        top.position.y = 0.03;
        hg.add(top);
        const bobBack = new THREE.Mesh(getPersonGeo('h_bob', () => new THREE.CylinderGeometry(0.225, 0.24, 0.24, 8, 1, false, Math.PI * 0.15, Math.PI * 1.7)), hMat);
        bobBack.rotation.y = Math.PI;
        bobBack.position.y = -0.05;
        hg.add(bobBack);
      } else if (hairStyle === 'bun') {
        const top = new THREE.Mesh(getPersonGeo('h_cap', () => new THREE.SphereGeometry(0.218, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.58)), hMat);
        top.position.y = 0.03;
        hg.add(top);
        const bun = new THREE.Mesh(getPersonGeo('h_bun', () => new THREE.IcosahedronGeometry(0.105, 0)), hMat);
        bun.position.set(0, 0.20, 0.12);
        hg.add(bun);
      } else if (hairStyle === 'wavy') {
        const top = new THREE.Mesh(getPersonGeo('h_cap', () => new THREE.SphereGeometry(0.218, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.58)), hMat);
        top.position.y = 0.03;
        hg.add(top);
        const waveL = new THREE.Mesh(getPersonGeo('h_wave', () => new THREE.BoxGeometry(0.11, 0.26, 0.22)), hMat);
        waveL.position.set(-0.18, -0.04, 0.06);
        waveL.rotation.z = 0.12;
        const waveR = waveL.clone();
        waveR.position.x = 0.18;
        waveR.rotation.z = -0.12;
        const waveB = new THREE.Mesh(getPersonGeo('h_wave_b', () => new THREE.BoxGeometry(0.32, 0.26, 0.12)), hMat);
        waveB.position.set(0, -0.05, 0.16);
        hg.add(waveL, waveR, waveB);
      } else if (hairStyle === 'spiky') {
        const base = new THREE.Mesh(getPersonGeo('h_short', () => new THREE.SphereGeometry(0.212, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.52)), hMat);
        base.position.y = 0.04;
        hg.add(base);
        const spikeGeo = getPersonGeo('h_spike', () => new THREE.ConeGeometry(0.065, 0.13, 5));
        const offsets = [[0, 0.23, -0.08, -0.35], [-0.09, 0.22, -0.03, -0.15], [0.09, 0.22, -0.03, -0.15], [0, 0.24, 0.05, 0.2]];
        offsets.forEach(([x, y, z, rx]) => {
          const sp = new THREE.Mesh(spikeGeo, hMat);
          sp.position.set(x, y, z);
          sp.rotation.x = rx;
          hg.add(sp);
        });
      } else if (hairStyle === 'slick') {
        const base = new THREE.Mesh(getPersonGeo('h_short', () => new THREE.SphereGeometry(0.212, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.52)), hMat);
        base.position.y = 0.04;
        hg.add(base);
        const crest = new THREE.Mesh(getPersonGeo('h_slick', () => new THREE.BoxGeometry(0.28, 0.09, 0.28)), hMat);
        crest.position.set(0, 0.17, 0.02);
        crest.rotation.x = 0.12;
        hg.add(crest);
      } else if (hairStyle === 'cap') {
        const cMat = stdMat(capHex || 0x172554, 0.72, 0.05, true);
        const cap = new THREE.Mesh(getPersonGeo('h_bcap', () => new THREE.CylinderGeometry(0.21, 0.205, 0.14, 8)), cMat);
        cap.position.y = 0.14;
        hg.add(cap);
        const visor = new THREE.Mesh(getPersonGeo('h_visor', () => new THREE.BoxGeometry(0.24, 0.028, 0.16)), stdMat(0x090d16, 0.6, 0.05, true));
        visor.position.set(0, 0.09, -0.21);
        hg.add(visor);
      } else if (hairStyle === 'curly') {
        const puffGeo = getPersonGeo('h_puff', () => new THREE.IcosahedronGeometry(0.11, 0));
        const puffs = [[0, 0.20, 0], [-0.11, 0.16, 0.04], [0.11, 0.16, 0.04], [0, 0.16, 0.12], [-0.08, 0.16, -0.09], [0.08, 0.16, -0.09]];
        puffs.forEach(([x, y, z]) => {
          const p = new THREE.Mesh(puffGeo, hMat);
          p.position.set(x, y, z);
          hg.add(p);
        });
      } else {
        // buzz / default
        const base = new THREE.Mesh(getPersonGeo('h_buzz', () => new THREE.SphereGeometry(0.208, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.48)), hMat);
        base.position.y = 0.03;
        hg.add(base);
      }
      return hg;
    }

    /**
     * Creates a lightweight low-poly character 100% compatible with the original VICE HORIZON rig.
     * Supports original call: createPersonMesh(0x0ea5e9, 'player')
     * Or full customization via opts: gender, hairStyle, hairHex, skinHex, pantsHex, shoeHex, hasShades, skirt, beard, heightScale
     */
    function createPersonMesh(shirtHex, role = 'civ', opts = {}) {
      const g = new THREE.Group();
      const gender = opts.gender || 'male';
      const isFemale = gender === 'female';

      const skinHex = opts.skinHex !== undefined ? opts.skinHex : (role === 'keeper' ? 0xd8a47f : 0xe8be94);
      const pantsHex = opts.pantsHex !== undefined ? opts.pantsHex : (role === 'police' ? 0x0f172a : 0x1e293b);
      const shoeHex = opts.shoeHex !== undefined ? opts.shoeHex : 0x090d16;
      const hairHex = opts.hairHex !== undefined ? opts.hairHex : 0x271c15;
      const hairStyle = opts.hairStyle || (role === 'police' || role === 'keeper' ? 'cap' : (isFemale ? 'long' : 'buzz'));
      const hasShades = opts.hasShades !== undefined ? opts.hasShades : true;
      const skirt = Boolean(isFemale && opts.skirt);
      const beard = Boolean(!isFemale && opts.beard);
      const heightScale = opts.heightScale || (isFemale ? 0.96 : 1.0);

      const skinMat = stdMat(skinHex, 0.72, 0, true);
      const shirtMat = stdMat(shirtHex, 0.65, 0, true);
      const pantsMat = stdMat(pantsHex, 0.82, 0, true);
      const shoeMat = stdMat(shoeHex, 0.55, 0.05, true);
      const jointMat = stdMat(0x111827, 0.55, 0.12, true);

      const pelvis = new THREE.Group();
      pelvis.position.set(0, 0.78, 0);
      g.add(pelvis);

      const belt = new THREE.Mesh(
        getPersonGeo('belt', () => new THREE.CylinderGeometry(0.22, 0.21, 0.095, 8)),
        jointMat
      );
      pelvis.add(belt);

      if (skirt) {
        const skirtMesh = new THREE.Mesh(
          getPersonGeo('skirt', () => new THREE.CylinderGeometry(0.21, 0.30, 0.30, 8)),
          pantsMat
        );
        skirtMesh.position.y = -0.17;
        pelvis.add(skirtMesh);
      }

      const hipBallGeo = getPersonGeo('hipBall', () => new THREE.SphereGeometry(0.082, 6, 5));
      const thighGeo = getPersonGeo('thigh', () => new THREE.CylinderGeometry(0.088, 0.074, 0.34, 6));
      const kneeBallGeo = getPersonGeo('kneeBall', () => new THREE.SphereGeometry(0.068, 6, 5));
      const shinGeo = getPersonGeo('shin', () => new THREE.CylinderGeometry(0.072, 0.060, 0.33, 6));
      const shoeGeo = getPersonGeo('shoe', () => new THREE.BoxGeometry(0.14, 0.085, 0.25));

      function makeLeg(sideX) {
        const hip = new THREE.Group();
        hip.position.set(sideX, -0.04, 0);
        const hipMat = skirt ? skinMat : pantsMat;
        hip.add(new THREE.Mesh(hipBallGeo, hipMat));
        const thigh = new THREE.Mesh(thighGeo, hipMat);
        thigh.position.y = -0.17;
        hip.add(thigh);

        const knee = new THREE.Group();
        knee.position.set(0, -0.34, 0);
        knee.add(new THREE.Mesh(kneeBallGeo, skirt ? skinMat : jointMat));
        const shin = new THREE.Mesh(shinGeo, skirt ? skinMat : pantsMat);
        shin.position.y = -0.165;
        knee.add(shin);

        const foot = new THREE.Group();
        foot.position.set(0, -0.34, 0);
        const shoe = new THREE.Mesh(shoeGeo, shoeMat);
        shoe.position.set(0, -0.025, -0.05);
        foot.add(shoe);
        knee.add(foot);
        hip.add(knee);
        return { hip, knee, foot };
      }
      const legOffset = isFemale ? 0.13 : 0.145;
      const legLObj = makeLeg(-legOffset);
      const legRObj = makeLeg(legOffset);
      pelvis.add(legLObj.hip, legRObj.hip);

      const torso = new THREE.Group();
      torso.position.set(0, 0.05, 0);
      pelvis.add(torso);

      const chestGeo = isFemale
        ? getPersonGeo('chest_f', () => new THREE.CylinderGeometry(0.22, 0.185, 0.60, 8))
        : getPersonGeo('chest_m', () => new THREE.CylinderGeometry(0.255, 0.215, 0.62, 8));
      const chest = new THREE.Mesh(chestGeo, shirtMat);
      chest.scale.set(isFemale ? 1.06 : 1.16, 1, 0.72);
      chest.position.y = 0.305;
      torso.add(chest);

      if (role === 'police') {
        const polBadge = new THREE.Mesh(
          getPersonGeo('badge', () => new THREE.CylinderGeometry(0.04, 0.04, 0.02, 6)),
          getPersonMat('badge_mat', () => new THREE.MeshBasicMaterial({ color: 0xfacc15 }))
        );
        polBadge.rotation.x = Math.PI / 2;
        polBadge.position.set(0.14, 0.47, -0.21);
        torso.add(polBadge);
      }

      const shBallGeo = getPersonGeo('shBall', () => new THREE.SphereGeometry(0.076, 6, 5));
      const upArmGeo = getPersonGeo('upArm', () => new THREE.CylinderGeometry(0.068, 0.058, 0.265, 6));
      const elBallGeo = getPersonGeo('elBall', () => new THREE.SphereGeometry(0.056, 6, 5));
      const foArmGeo = getPersonGeo('foArm', () => new THREE.CylinderGeometry(0.055, 0.048, 0.245, 6));
      const handGeo = getPersonGeo('hand', () => new THREE.IcosahedronGeometry(0.06, 0));

      function makeArm(sideX) {
        const shoulder = new THREE.Group();
        shoulder.rotation.order = 'YXZ';
        shoulder.position.set(sideX, 0.55, 0);
        shoulder.add(new THREE.Mesh(shBallGeo, shirtMat));
        const upperArm = new THREE.Mesh(upArmGeo, shirtMat);
        upperArm.position.y = -0.132;
        shoulder.add(upperArm);

        const elbow = new THREE.Group();
        elbow.rotation.order = 'YXZ';
        elbow.position.set(0, -0.265, 0);
        elbow.add(new THREE.Mesh(elBallGeo, skinMat));
        const forearm = new THREE.Mesh(foArmGeo, skinMat);
        forearm.position.y = -0.122;
        elbow.add(forearm);

        const hand = new THREE.Group();
        hand.position.set(0, -0.255, 0);
        hand.add(new THREE.Mesh(handGeo, skinMat));
        elbow.add(hand);
        shoulder.add(elbow);
        return { shoulder, elbow, hand };
      }
      const armOffset = isFemale ? 0.305 : 0.35;
      const armLObj = makeArm(-armOffset);
      const armRObj = makeArm(armOffset);
      torso.add(armLObj.shoulder, armRObj.shoulder);

      const neck = new THREE.Group();
      neck.position.set(0, 0.625, 0);
      const neckCyl = new THREE.Mesh(
        getPersonGeo('neck', () => new THREE.CylinderGeometry(0.072, 0.084, 0.12, 6)),
        skinMat
      );
      neckCyl.position.y = 0.05;
      neck.add(neckCyl);
      torso.add(neck);

      const head = new THREE.Group();
      head.position.set(0, 0.205, 0);
      head.add(new THREE.Mesh(
        getPersonGeo('head', () => new THREE.SphereGeometry(0.20, 8, 6)),
        skinMat
      ));

      if (hasShades) {
        const shades = new THREE.Mesh(
          getPersonGeo('shades', () => new THREE.BoxGeometry(0.25, 0.06, 0.055)),
          stdMat(0x05070a, 0.12, 0.75, true)
        );
        shades.position.set(0, 0.01, -0.18);
        head.add(shades);
      } else {
        const eyeGeo = getPersonGeo('eye', () => new THREE.BoxGeometry(0.036, 0.036, 0.025));
        const eyeMat = stdMat(0x111827, 0.4, 0, true);
        const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
        eyeL.position.set(-0.065, 0.01, -0.185);
        const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
        eyeR.position.set(0.065, 0.01, -0.185);
        head.add(eyeL, eyeR);
      }

      if (beard) {
        const beardMesh = new THREE.Mesh(
          getPersonGeo('beard', () => new THREE.BoxGeometry(0.23, 0.10, 0.14)),
          stdMat(hairHex, 0.92, 0, true)
        );
        beardMesh.position.set(0, -0.115, -0.10);
        head.add(beardMesh);
      }

      const capColor = role === 'police' ? 0x172554 : (role === 'keeper' ? 0x7f1d1d : opts.capHex || shirtHex);
      head.add(createHairGroup(hairStyle, hairHex, capColor));
      neck.add(head);

      g.scale.setScalar(heightScale);

      g.userData = {
        legL: legLObj.hip, legR: legRObj.hip,
        armL: armLObj.shoulder, armR: armRObj.shoulder,
        pelvis, torso, neck, head,
        hipL: legLObj.hip, kneeL: legLObj.knee, footL: legLObj.foot,
        hipR: legRObj.hip, kneeR: legRObj.knee, footR: legRObj.foot,
        shoulderL: armLObj.shoulder, elbowL: armLObj.elbow, handL: armLObj.hand,
        shoulderR: armRObj.shoulder, elbowR: armRObj.elbow, handR: armRObj.hand,
        shoeMat,
        config: { shirtHex, role, gender, skinHex, pantsHex, shoeHex, hairHex, hairStyle, hasShades, skirt, beard, heightScale }
      };
      return g;
    }

    /**
     * Creates a fully random character (any field can be pinned via overrides)
     * Example: createRandomPersonMesh({ gender: 'female', hairHex: 0x14110f })
     */
    function createRandomPersonMesh(overrides = {}) {
      const gender = overrides.gender || (Math.random() < 0.5 ? 'female' : 'male');
      const hairStyles = gender === 'female' ? PERSON_PALETTES.femaleHairStyles : PERSON_PALETTES.maleHairStyles;
      const shirtHex = overrides.shirtHex !== undefined ? overrides.shirtHex : pickRand(PERSON_PALETTES.shirts);
      const opts = {
        gender,
        pantsHex: overrides.pantsHex !== undefined ? overrides.pantsHex : pickRand(PERSON_PALETTES.pants),
        hairHex: overrides.hairHex !== undefined ? overrides.hairHex : pickRand(PERSON_PALETTES.hair),
        skinHex: overrides.skinHex !== undefined ? overrides.skinHex : pickRand(PERSON_PALETTES.skin),
        shoeHex: overrides.shoeHex !== undefined ? overrides.shoeHex : pickRand(PERSON_PALETTES.shoes),
        hairStyle: overrides.hairStyle || pickRand(hairStyles),
        hasShades: overrides.hasShades !== undefined ? overrides.hasShades : Math.random() < 0.55,
        skirt: overrides.skirt !== undefined ? overrides.skirt : (gender === 'female' && Math.random() < 0.4),
        beard: overrides.beard !== undefined ? overrides.beard : (gender === 'male' && Math.random() < 0.35),
        capHex: overrides.capHex !== undefined ? overrides.capHex : pickRand(PERSON_PALETTES.shirts),
        heightScale: overrides.heightScale !== undefined ? overrides.heightScale : (gender === 'female' ? 0.94 + Math.random() * 0.05 : 0.99 + Math.random() * 0.06)
      };
      return createPersonMesh(shirtHex, overrides.role || 'civ', opts);
    }
    // END_EXPORT_CODE

  function _setPersonShoeColor(mesh, hex) {
    if (!mesh || !mesh.userData) return;
    const newMat = stdMat(hex, 0.55, 0.05, true);
    ['footL', 'footR'].forEach((k) => {
      const ft = mesh.userData[k];
      if (!ft || !ft.children) return;
      ft.children.forEach((ch) => { if (ch.isMesh) ch.material = newMat; });
    });
    mesh.userData.shoeMat = newMat;
  }

// START_EXPORT_CODE — Special Roles Low-Poly Factory for VICE HORIZON 3D
    // Optimized: Shared Geometry & Material caches + Original Rig Compatible
    // =========================================================================
    const SPECIAL_GEO_CACHE = Object.create(null);
    function getSpecGeo(key, factory) {
      if (!SPECIAL_GEO_CACHE[key]) SPECIAL_GEO_CACHE[key] = factory();
      return SPECIAL_GEO_CACHE[key];
    }

    const SPECIAL_MAT_CACHE = Object.create(null);
    function getSpecMat(key, factory) {
      if (!SPECIAL_MAT_CACHE[key]) SPECIAL_MAT_CACHE[key] = factory();
      return SPECIAL_MAT_CACHE[key];
    }

    function specStdMat(hex, roughness, metalness = 0, flat = true) {
      const k = `sm_${hex}_${roughness}_${metalness}_${flat ? 1 : 0}`;
      return getSpecMat(k, () => new THREE.MeshStandardMaterial({
        color: hex,
        roughness,
        metalness,
        flatShading: flat
      }));
    }

    const SPECIAL_CHARACTER_PRESETS = [
      { id: 'police',      name: 'Officer',            role: 'police',      swatch: '#1e3a8a', skinHex: 0xe8be94, hasShades: true  },
      { id: 'police_heavy',name: 'Police Officer (Heavy)', role: 'police_heavy',swatch: '#1d4ed8', skinHex: 0xd8a47f, hasShades: true  },
      { id: 'brinks',      name: 'Brinks Guard',     role: 'brinks',      swatch: '#0f172a', skinHex: 0xc99672, hasShades: false },
      { id: 'soldier',     name: 'Soldier',            role: 'soldier',     swatch: '#4d5d32', skinHex: 0xd8a47f, hasShades: false }
    ];

    /**
     * Creates a special low-poly role character fully compatible with the original VICE HORIZON rig.
     * role: 'police' | 'police_heavy' | 'brinks' | 'soldier'
     */
    function createSpecialPersonMesh(role = 'police', opts = {}) {
      const g = new THREE.Group();
      const isHeavy = role === 'police_heavy';
      const isPolice = role === 'police' || isHeavy;
      const isBrinks = role === 'brinks';
      const isSoldier = role === 'soldier';

      const skinHex = opts.skinHex !== undefined ? opts.skinHex : (isSoldier ? 0xd8a47f : 0xe8be94);
      const shirtHex = opts.shirtHex !== undefined
        ? opts.shirtHex
        : (isPolice ? 0x1e3a8a : isBrinks ? 0x1f2937 : 0x4d5d32);
      const pantsHex = opts.pantsHex !== undefined
        ? opts.pantsHex
        : (isPolice ? 0x0f172a : isBrinks ? 0x111827 : 0x3b4728);
      const shoeHex = opts.shoeHex !== undefined
        ? opts.shoeHex
        : (isSoldier ? 0x2c2419 : 0x090d16);
      const hasShades = opts.hasShades !== undefined ? opts.hasShades : isPolice;

      const skinMat = specStdMat(skinHex, 0.72, 0, true);
      const shirtMat = specStdMat(shirtHex, 0.68, 0, true);
      const pantsMat = specStdMat(pantsHex, 0.82, 0, true);
      const shoeMat = specStdMat(shoeHex, 0.55, 0.08, true);
      const beltMat = specStdMat(0x111827, 0.45, 0.2, true);
      const goldMat = getSpecMat('sp_gold', () => new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
      const accentDarkMat = specStdMat(0x0b1120, 0.55, 0.15, true);

      const pelvis = new THREE.Group();
      pelvis.position.set(0, 0.78, 0);
      g.add(pelvis);

      // Belt (wider for heavy officer)
      const beltGeo = isHeavy
        ? getSpecGeo('belt_heavy', () => new THREE.CylinderGeometry(0.31, 0.295, 0.105, 8))
        : getSpecGeo('belt_std', () => new THREE.CylinderGeometry(0.225, 0.215, 0.10, 8));
      const belt = new THREE.Mesh(beltGeo, beltMat);
      pelvis.add(belt);

      // Small front belt buckle
      const buckle = new THREE.Mesh(
        getSpecGeo('buckle', () => new THREE.BoxGeometry(0.085, 0.06, 0.03)),
        goldMat
      );
      buckle.position.set(0, 0, isHeavy ? -0.305 : -0.225);
      pelvis.add(buckle);

      // Holster / pouches on belt for officer and soldier
      if (isPolice || isSoldier) {
        const pouchGeo = getSpecGeo('pouch', () => new THREE.BoxGeometry(0.08, 0.10, 0.06));
        const pL = new THREE.Mesh(pouchGeo, accentDarkMat);
        pL.position.set(isHeavy ? -0.29 : -0.22, -0.02, -0.06);
        const pR = pL.clone();
        pR.position.x = isHeavy ? 0.29 : 0.22;
        pelvis.add(pL, pR);
      }

      // Legs
      const thighScale = isHeavy ? 1.24 : 1.0;
      const hipBallGeo = getSpecGeo('hipBall', () => new THREE.SphereGeometry(0.084, 6, 5));
      const thighGeo = getSpecGeo('thigh', () => new THREE.CylinderGeometry(0.09, 0.076, 0.34, 6));
      const kneeBallGeo = getSpecGeo('kneeBall', () => new THREE.SphereGeometry(0.07, 6, 5));
      const shinGeo = getSpecGeo('shin', () => new THREE.CylinderGeometry(0.074, 0.062, 0.33, 6));
      const shoeGeo = isSoldier
        ? getSpecGeo('boot', () => new THREE.BoxGeometry(0.155, 0.115, 0.27))
        : getSpecGeo('shoe', () => new THREE.BoxGeometry(0.145, 0.085, 0.255));

      function makeLeg(sideX) {
        const hip = new THREE.Group();
        hip.position.set(sideX, -0.04, 0);
        const hb = new THREE.Mesh(hipBallGeo, pantsMat);
        hb.scale.set(thighScale, 1, thighScale);
        hip.add(hb);

        const thigh = new THREE.Mesh(thighGeo, pantsMat);
        thigh.position.y = -0.17;
        thigh.scale.set(thighScale, 1, thighScale);
        hip.add(thigh);

        const knee = new THREE.Group();
        knee.position.set(0, -0.34, 0);
        knee.add(new THREE.Mesh(kneeBallGeo, isSoldier ? accentDarkMat : beltMat));
        const shin = new THREE.Mesh(shinGeo, pantsMat);
        shin.position.y = -0.165;
        shin.scale.set(isHeavy ? 1.12 : 1.0, 1, isHeavy ? 1.12 : 1.0);
        knee.add(shin);

        const foot = new THREE.Group();
        foot.position.set(0, -0.34, 0);
        const shoe = new THREE.Mesh(shoeGeo, shoeMat);
        shoe.position.set(0, isSoldier ? -0.01 : -0.025, -0.05);
        foot.add(shoe);
        knee.add(foot);
        hip.add(knee);
        return { hip, knee, foot };
      }

      const legOffset = isHeavy ? 0.18 : 0.145;
      const legLObj = makeLeg(-legOffset);
      const legRObj = makeLeg(legOffset);
      pelvis.add(legLObj.hip, legRObj.hip);

      // Upper body (Torso)
      const torso = new THREE.Group();
      torso.position.set(0, 0.05, 0);
      pelvis.add(torso);

      const chestGeo = isHeavy
        ? getSpecGeo('chest_heavy', () => new THREE.CylinderGeometry(0.285, 0.305, 0.62, 8))
        : getSpecGeo('chest_std', () => new THREE.CylinderGeometry(0.255, 0.215, 0.62, 8));
      const chest = new THREE.Mesh(chestGeo, shirtMat);
      chest.scale.set(isHeavy ? 1.24 : 1.16, 1, isHeavy ? 0.92 : 0.72);
      chest.position.y = 0.31;
      torso.add(chest);

      // Slight natural belly for heavy officer
      if (isHeavy) {
        const belly = new THREE.Mesh(
          getSpecGeo('belly', () => new THREE.IcosahedronGeometry(0.255, 1)),
          shirtMat
        );
        belly.scale.set(1.22, 0.88, 0.95);
        belly.position.set(0, 0.22, -0.105);
        torso.add(belly);
      }

      // Police badge / tactical vest / Brinks emblem
      if (isPolice) {
        const badge = new THREE.Mesh(
          getSpecGeo('badge', () => new THREE.CylinderGeometry(0.042, 0.042, 0.02, 6)),
          goldMat
        );
        badge.rotation.x = Math.PI / 2;
        badge.position.set(0.14, 0.46, isHeavy ? -0.255 : -0.205);
        torso.add(badge);

        // Small shoulder radio
        const radio = new THREE.Mesh(
          getSpecGeo('radio', () => new THREE.BoxGeometry(0.05, 0.11, 0.04)),
          accentDarkMat
        );
        radio.position.set(isHeavy ? -0.16 : -0.14, 0.48, isHeavy ? -0.23 : -0.19);
        torso.add(radio);

        // Front shirt buttons / dark tie
        const tie = new THREE.Mesh(
          getSpecGeo('tie', () => new THREE.BoxGeometry(0.05, 0.30, 0.025)),
          accentDarkMat
        );
        tie.position.set(0, 0.42, isHeavy ? -0.265 : -0.20);
        torso.add(tie);
      } else if (isBrinks) {
        // Brinks security vest with blue-silver ID stripe
        const vest = new THREE.Mesh(
          getSpecGeo('vest_brinks', () => new THREE.BoxGeometry(0.56, 0.40, 0.38)),
          specStdMat(0x0f172a, 0.65, 0.1, true)
        );
        vest.position.set(0, 0.34, 0);
        torso.add(vest);

        const stripe = new THREE.Mesh(
          getSpecGeo('brinks_stripe', () => new THREE.BoxGeometry(0.575, 0.055, 0.39)),
          specStdMat(0x38bdf8, 0.4, 0.25, true)
        );
        stripe.position.set(0, 0.39, 0);
        torso.add(stripe);

        const patch = new THREE.Mesh(
          getSpecGeo('patch', () => new THREE.BoxGeometry(0.11, 0.065, 0.02)),
          specStdMat(0xf8fafc, 0.5, 0.1, true)
        );
        patch.position.set(0.15, 0.46, -0.20);
        torso.add(patch);
      } else if (isSoldier) {
        // Tactical armor vest + front mag pouches
        const armorMat = specStdMat(0x364222, 0.85, 0.08, true);
        const vest = new THREE.Mesh(
          getSpecGeo('vest_soldier', () => new THREE.BoxGeometry(0.58, 0.44, 0.42)),
          armorMat
        );
        vest.position.set(0, 0.34, 0);
        torso.add(vest);

        const magGeo = getSpecGeo('mag', () => new THREE.BoxGeometry(0.085, 0.12, 0.06));
        [-0.14, 0, 0.14].forEach((mx) => {
          const mag = new THREE.Mesh(magGeo, specStdMat(0x273018, 0.88, 0.1, true));
          mag.position.set(mx, 0.26, -0.22);
          torso.add(mag);
        });
      }

      // Arms
      const armScale = isHeavy ? 1.16 : 1.0;
      const shBallGeo = getSpecGeo('shBall', () => new THREE.SphereGeometry(0.078, 6, 5));
      const upArmGeo = getSpecGeo('upArm', () => new THREE.CylinderGeometry(0.07, 0.06, 0.265, 6));
      const elBallGeo = getSpecGeo('elBall', () => new THREE.SphereGeometry(0.058, 6, 5));
      const foArmGeo = getSpecGeo('foArm', () => new THREE.CylinderGeometry(0.056, 0.049, 0.245, 6));
      const handGeo = getSpecGeo('hand', () => new THREE.IcosahedronGeometry(0.062, 0));

      function makeArm(sideX) {
        const shoulder = new THREE.Group();
        shoulder.rotation.order = 'YXZ';
        shoulder.position.set(sideX, 0.55, 0);

        const sb = new THREE.Mesh(shBallGeo, shirtMat);
        sb.scale.setScalar(armScale);
        shoulder.add(sb);

        const upperArm = new THREE.Mesh(upArmGeo, shirtMat);
        upperArm.position.y = -0.132;
        upperArm.scale.set(armScale, 1, armScale);
        shoulder.add(upperArm);

        const elbow = new THREE.Group();
        elbow.rotation.order = 'YXZ';
        elbow.position.set(0, -0.265, 0);

        const forearmMat = isSoldier || isBrinks ? shirtMat : skinMat;
        elbow.add(new THREE.Mesh(elBallGeo, forearmMat));
        const forearm = new THREE.Mesh(foArmGeo, forearmMat);
        forearm.position.y = -0.122;
        forearm.scale.set(isHeavy ? 1.12 : 1.0, 1, isHeavy ? 1.12 : 1.0);
        elbow.add(forearm);

        const hand = new THREE.Group();
        hand.position.set(0, -0.255, 0);
        const handMesh = new THREE.Mesh(handGeo, isSoldier ? specStdMat(0x27272a, 0.85, 0.1, true) : skinMat);
        hand.add(handMesh);
        elbow.add(hand);
        shoulder.add(elbow);
        return { shoulder, elbow, hand };
      }

      const armOffset = isHeavy ? 0.425 : 0.36;
      const armLObj = makeArm(-armOffset);
      const armRObj = makeArm(armOffset);
      torso.add(armLObj.shoulder, armRObj.shoulder);

      // Brinks cash briefcase attached to right hand (moves with arm!)
      let prop = null;
      if (isBrinks) {
        const caseGroup = new THREE.Group();
        const metalMat = specStdMat(0x94a3b8, 0.32, 0.65, true);
        const trimMat = specStdMat(0x1e293b, 0.4, 0.4, true);

        const body = new THREE.Mesh(
          getSpecGeo('case_body', () => new THREE.BoxGeometry(0.11, 0.30, 0.42)),
          metalMat
        );
        body.position.set(0.02, -0.22, -0.02);
        caseGroup.add(body);

        const handle = new THREE.Mesh(
          getSpecGeo('case_handle', () => new THREE.BoxGeometry(0.035, 0.085, 0.14)),
          trimMat
        );
        handle.position.set(0.02, -0.05, -0.02);
        caseGroup.add(handle);

        // Metallic reinforcement straps
        const bandGeo = getSpecGeo('case_band', () => new THREE.BoxGeometry(0.118, 0.305, 0.035));
        [-0.12, 0.08].forEach((bz) => {
          const band = new THREE.Mesh(bandGeo, trimMat);
          band.position.set(0.02, -0.22, bz);
          caseGroup.add(band);
        });

        // Small gold lock
        const latch = new THREE.Mesh(
          getSpecGeo('case_latch', () => new THREE.BoxGeometry(0.122, 0.035, 0.05)),
          goldMat
        );
        latch.position.set(0.02, -0.10, -0.02);
        caseGroup.add(latch);

        armRObj.hand.add(caseGroup);
        armRObj.shoulder.rotation.z = 0.08;
        prop = caseGroup;
      }

      // Neck and head
      const neck = new THREE.Group();
      neck.position.set(0, 0.63, 0);
      const neckCyl = new THREE.Mesh(
        getSpecGeo('neck', () => new THREE.CylinderGeometry(0.075, 0.088, 0.12, 6)),
        skinMat
      );
      neckCyl.scale.set(isHeavy ? 1.25 : 1.0, 1, isHeavy ? 1.25 : 1.0);
      neckCyl.position.y = 0.05;
      neck.add(neckCyl);
      torso.add(neck);

      const head = new THREE.Group();
      head.position.set(0, 0.21, 0);
      const headMesh = new THREE.Mesh(
        getSpecGeo('head', () => new THREE.SphereGeometry(0.20, 8, 6)),
        skinMat
      );
      if (isHeavy) headMesh.scale.set(1.08, 0.98, 1.06);
      head.add(headMesh);

      // Double chin / stubble for heavy officer
      if (isHeavy) {
        const mustache = new THREE.Mesh(
          getSpecGeo('mustache', () => new THREE.BoxGeometry(0.13, 0.032, 0.04)),
          specStdMat(0x2e1f15, 0.9, 0, true)
        );
        mustache.position.set(0, -0.055, -0.195);
        head.add(mustache);
      }

      if (hasShades) {
        const shades = new THREE.Mesh(
          getSpecGeo('shades', () => new THREE.BoxGeometry(0.255, 0.06, 0.055)),
          specStdMat(0x05070a, 0.12, 0.78, true)
        );
        shades.position.set(0, 0.01, -0.182);
        head.add(shades);
      } else {
        const eyeGeo = getSpecGeo('eye', () => new THREE.BoxGeometry(0.036, 0.036, 0.025));
        const eyeMat = specStdMat(0x111827, 0.4, 0, true);
        const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
        eyeL.position.set(-0.065, 0.01, -0.186);
        const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
        eyeR.position.set(0.065, 0.01, -0.186);
        head.add(eyeL, eyeR);
      }

      // Headgear by role
      if (isPolice || isBrinks) {
        const capHex = isPolice ? 0x172554 : 0x0f172a;
        const cap = new THREE.Mesh(
          getSpecGeo('cap_top', () => new THREE.CylinderGeometry(0.215, 0.205, 0.135, 8)),
          specStdMat(capHex, 0.65, 0.08, true)
        );
        cap.position.y = 0.145;
        if (isHeavy) cap.scale.set(1.06, 1, 1.04);
        head.add(cap);

        const visor = new THREE.Mesh(
          getSpecGeo('cap_visor', () => new THREE.BoxGeometry(0.245, 0.028, 0.155)),
          beltMat
        );
        visor.position.set(0, 0.09, -0.215);
        head.add(visor);

        const capBadge = new THREE.Mesh(
          getSpecGeo('cap_badge', () => new THREE.CylinderGeometry(0.028, 0.028, 0.02, 6)),
          isPolice ? goldMat : specStdMat(0x38bdf8, 0.35, 0.3, true)
        );
        capBadge.rotation.x = Math.PI / 2;
        capBadge.position.set(0, 0.16, -0.21);
        head.add(capBadge);
      } else if (isSoldier) {
        // Low-poly soldier helmet + tactical goggles
        const helmet = new THREE.Mesh(
          getSpecGeo('helmet', () => new THREE.SphereGeometry(0.235, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.58)),
          specStdMat(0x3f4d28, 0.85, 0.08, true)
        );
        helmet.position.y = 0.035;
        head.add(helmet);

        const rim = new THREE.Mesh(
          getSpecGeo('helmet_rim', () => new THREE.CylinderGeometry(0.242, 0.246, 0.035, 8)),
          specStdMat(0x2f3b1e, 0.88, 0.08, true)
        );
        rim.position.y = 0.06;
        head.add(rim);

        const goggleStrap = new THREE.Mesh(
          getSpecGeo('goggle_strap', () => new THREE.BoxGeometry(0.24, 0.055, 0.05)),
          specStdMat(0x111827, 0.6, 0.2, true)
        );
        goggleStrap.position.set(0, 0.13, -0.21);
        head.add(goggleStrap);
      }

      neck.add(head);

      const scaleY = isHeavy ? 0.99 : (isSoldier ? 1.03 : 1.01);
      g.scale.setScalar(scaleY);

      g.userData = {
        legL: legLObj.hip, legR: legRObj.hip,
        armL: armLObj.shoulder, armR: armRObj.shoulder,
        pelvis, torso, neck, head,
        hipL: legLObj.hip, kneeL: legLObj.knee, footL: legLObj.foot,
        hipR: legRObj.hip, kneeR: legRObj.knee, footR: legRObj.foot,
        shoulderL: armLObj.shoulder, elbowL: armLObj.elbow, handL: armLObj.hand,
        shoulderR: armRObj.shoulder, elbowR: armRObj.elbow, handR: armRObj.hand,
        shoeMat,
        role,
        prop
      };
      return g;
    }
    // END_EXPORT_CODE

  function createLegacyPersonMesh(shirtHex, role='civ') {
    const g = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({ color: role==='keeper'?0xd8a47f:0xe8be94, roughness: 0.7 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.65 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: role==='police'?0x0f172a:0x1e293b, roughness: 0.8 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.5 });
    const jointMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.55, metalness: 0.15 });

    const pelvis = new THREE.Group();
    pelvis.position.set(0, 0.78, 0);
    g.add(pelvis);

    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.22, 0.1, 12), jointMat);
    pelvis.add(belt);

    function makeLeg(sideX) {
      const hip = new THREE.Group();
      hip.position.set(sideX, -0.04, 0);
      const hipBall = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), pantsMat);
      hip.add(hipBall);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.078, 0.34, 10), pantsMat);
      thigh.position.y = -0.17;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.set(0, -0.34, 0);
      const kneeBall = new THREE.Mesh(new THREE.SphereGeometry(0.074, 10, 8), jointMat);
      knee.add(kneeBall);
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.064, 0.33, 10), pantsMat);
      shin.position.y = -0.165;
      knee.add(shin);

      const foot = new THREE.Group();
      foot.position.set(0, -0.34, 0);
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.09, 0.27), shoeMat);
      shoe.position.set(0, -0.025, -0.05);
      foot.add(shoe);
      knee.add(foot);
      hip.add(knee);
      return { hip, knee, foot };
    }
    const legLObj = makeLeg(-0.15);
    const legRObj = makeLeg(0.15);
    pelvis.add(legLObj.hip);
    pelvis.add(legRObj.hip);

    const torso = new THREE.Group();
    torso.position.set(0, 0.05, 0);
    pelvis.add(torso);

    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.62, 12), shirtMat);
    chest.scale.set(1.16, 1, 0.72);
    chest.position.y = 0.31;
    torso.add(chest);

    if (role === 'police') {
      const polBadge = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.02, 8), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
      polBadge.rotation.x = Math.PI/2;
      polBadge.position.set(0.15, 0.48, -0.22);
      torso.add(polBadge);
    }

    function makeArm(sideX) {
      const shoulder = new THREE.Group();
      shoulder.rotation.order = 'YXZ';
      shoulder.position.set(sideX, 0.56, 0);
      const shoulderBall = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 8), shirtMat);
      shoulder.add(shoulderBall);
      const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.064, 0.27, 10), shirtMat);
      upperArm.position.y = -0.135;
      shoulder.add(upperArm);

      const elbow = new THREE.Group();
      elbow.rotation.order = 'YXZ';
      elbow.position.set(0, -0.27, 0);
      const elbowBall = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 8), skinMat);
      elbow.add(elbowBall);
      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.25, 10), skinMat);
      forearm.position.y = -0.125;
      elbow.add(forearm);

      const hand = new THREE.Group();
      hand.position.set(0, -0.26, 0);
      const handMesh = new THREE.Mesh(new THREE.SphereGeometry(0.064, 8, 8), skinMat);
      hand.add(handMesh);
      elbow.add(hand);
      shoulder.add(elbow);
      return { shoulder, elbow, hand };
    }
    const armLObj = makeArm(-0.36);
    const armRObj = makeArm(0.36);
    torso.add(armLObj.shoulder);
    torso.add(armRObj.shoulder);

    const neck = new THREE.Group();
    neck.position.set(0, 0.64, 0);
    const neckCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.088, 0.12, 8), skinMat);
    neckCyl.position.y = 0.05;
    neck.add(neckCyl);
    torso.add(neck);

    const head = new THREE.Group();
    head.position.set(0, 0.21, 0);
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.205, 14, 12), skinMat);
    head.add(headMesh);
    const shades = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.065, 0.06), new THREE.MeshStandardMaterial({ color: 0x05070a, roughness: 0.1, metalness: 0.8 }));
    shades.position.set(0, 0.01, -0.185);
    head.add(shades);

    if (role === 'police' || role === 'keeper') {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.205, 0.14, 12), new THREE.MeshStandardMaterial({ color: role==='police'?0x172554:0x7f1d1d }));
      cap.position.y = 0.16;
      head.add(cap);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.03, 0.16), new THREE.MeshStandardMaterial({ color: 0x090d16 }));
      visor.position.set(0, 0.1, -0.22);
      head.add(visor);
    } else {
      const hair = new THREE.Mesh(new THREE.SphereGeometry(0.215, 12, 8, 0, Math.PI*2, 0, Math.PI*0.55), new THREE.MeshStandardMaterial({ color: 0x271c15, roughness: 0.9 }));
      hair.position.y = 0.04;
      head.add(hair);
    }
    neck.add(head);

    g.userData = {
      legL: legLObj.hip, legR: legRObj.hip,
      armL: armLObj.shoulder, armR: armRObj.shoulder,
      pelvis, torso, neck, head,
      hipL: legLObj.hip, kneeL: legLObj.knee, footL: legLObj.foot,
      hipR: legRObj.hip, kneeR: legRObj.knee, footR: legRObj.foot,
      shoulderL: armLObj.shoulder, elbowL: armLObj.elbow, handL: armLObj.hand,
      shoulderR: armRObj.shoulder, elbowR: armRObj.elbow, handR: armRObj.hand,
      shoeMat
    };
        if (role === 'police') attachBodyArmorToPerson(g, 'police');
    return g;
  }

  function attachAiWeaponProp(personMesh, kind) {
    if (!personMesh || !personMesh.userData || !personMesh.userData.handR) return;
    if (personMesh.userData._aiWpProp && personMesh.userData._aiWpKind === kind) return;
    if (personMesh.userData._aiWpProp && personMesh.userData._aiWpProp.parent) {
      personMesh.userData._aiWpProp.parent.remove(personMesh.userData._aiWpProp);
    }
    const wpId = (WEAPON_META && WEAPON_META[kind]) ? kind : (kind === 'pistol' ? 'pistol' : 'rifle');
    const holder = buildWeaponMesh({ id: wpId }, false);
    const meta = (typeof WEAPON_META !== 'undefined' && WEAPON_META[wpId]) ? WEAPON_META[wpId] : { scale: 0.85 };
    holder.scale.setScalar(meta.scale);
    holder.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    if (wpId === 'pistol' && typeof applyPistolAttachmentVisibility === 'function') {
      applyPistolAttachmentVisibility(holder, false, false);
    }
    personMesh.userData.handR.add(holder);
    personMesh.userData._aiWpProp = holder;
    personMesh.userData._aiWpKind = wpId;
  }

  function applyWalkRig(ud, phase, speedRatio, t, opts) {
    if (!ud || !ud.pelvis) return;
    const o = opts || {};
    const sw = Math.sin(phase) * speedRatio;
    const absL = Math.max(0, Math.sin(phase + 0.5)) * speedRatio;
    const absR = Math.max(0, Math.sin(phase + Math.PI + 0.5)) * speedRatio;
    const breath = Math.sin(t * 2.2) * 0.015;

    // Lower body layer
    if (o.seated) {
      ud.pelvis.position.y = 0.50;
      ud.pelvis.rotation.set(0, 0, 0);
      ud.torso.rotation.set(0.08, 0, 0);
      ud.neck.rotation.set(-0.04, 0, 0);
      ud.head.rotation.set(0, 0, 0);
      ud.hipL.rotation.set(1.42, 0, 0.06);
      ud.hipR.rotation.set(1.42, 0, -0.06);
      ud.kneeL.rotation.set(-1.38, 0, 0);
      ud.kneeR.rotation.set(-1.38, 0, 0);
      ud.footL.rotation.set(0.05, 0, 0);
      ud.footR.rotation.set(0.05, 0, 0);
      ud.shoulderL.rotation.set(1.05, 0.18, 0.18);
      ud.shoulderR.rotation.set(1.05, -0.18, -0.18);
      ud.elbowL.rotation.set(0.65, 0, 0);
      ud.elbowR.rotation.set(0.65, 0, 0);
      return;
    }

    if (o.parachute) {
      const sway = Math.sin(t * 2.8) * 0.12;
      ud.pelvis.position.y = 0.78 + Math.sin(t * 2.2) * 0.04;
      ud.pelvis.rotation.set(0.08, 0, sway * 0.4);
      ud.torso.rotation.set(-0.08, 0, -sway * 0.25);
      ud.neck.rotation.set(0.08, 0, 0);
      ud.head.rotation.set(0.12, 0, 0);
      ud.hipL.rotation.set(0.32 + Math.sin(t * 2.1) * 0.08, 0, 0.12);
      ud.hipR.rotation.set(0.24 - Math.sin(t * 2.1) * 0.08, 0, -0.12);
      ud.kneeL.rotation.set(-0.48, 0, 0);
      ud.kneeR.rotation.set(-0.42, 0, 0);
      ud.footL.rotation.set(-0.18, 0, 0);
      ud.footR.rotation.set(-0.18, 0, 0);
      // Arms raised high holding parachute cords
      ud.shoulderL.rotation.set(2.65, 0, 0.28 + sway * 0.3);
      ud.shoulderR.rotation.set(2.65, 0, -0.28 + sway * 0.3);
      ud.elbowL.rotation.set(0.42, 0, 0);
      ud.elbowR.rotation.set(0.42, 0, 0);
      return;
    }

    if (o.carClimb) {
      const ct = o.climbT !== undefined ? o.climbT : 0.5;
      const arc = Math.sin(ct * Math.PI);
      const stride = Math.sin(phase * 1.45) * 0.42;
      ud.pelvis.position.y = 0.72 + arc * 0.08;
      ud.pelvis.rotation.set(0.18 + arc * 0.14, 0, 0);
      ud.torso.rotation.set(0.28 + arc * 0.18, 0, 0);
      ud.neck.rotation.set(-0.22, 0, 0);
      ud.head.rotation.set(0.06, 0, 0);
      // Tucked climbing / vaulting legs
      ud.hipL.rotation.set(0.95 + stride * 0.75, 0, 0.08);
      ud.hipR.rotation.set(0.75 - stride * 0.75, 0, -0.08);
      ud.kneeL.rotation.set(-1.15 - arc * 0.25, 0, 0);
      ud.kneeR.rotation.set(-0.95 - arc * 0.25, 0, 0);
      ud.footL.rotation.set(0.25, 0, 0);
      ud.footR.rotation.set(0.20, 0, 0);
      // Arms raised forward for balance / vault push
      ud.shoulderL.rotation.set(1.65 + arc * 0.35, 0.12, 0.30);
      ud.shoulderR.rotation.set(1.65 + arc * 0.35, -0.12, -0.30);
      ud.elbowL.rotation.set(0.72, 0, 0);
      ud.elbowR.rotation.set(0.72, 0, 0);
      return;
    }

    ud.pelvis.position.y = 0.78 + Math.abs(Math.cos(phase)) * 0.04 * speedRatio + breath;
    ud.pelvis.rotation.set(0, 0, 0);
    ud.torso.rotation.set(-0.06 * speedRatio, -sw * 0.14, 0);
    ud.neck.rotation.set(0.04 * speedRatio, sw * 0.08, 0);
    ud.head.rotation.set(0, 0, 0);

    ud.hipL.rotation.set(sw * 0.68, 0, 0);
    ud.hipR.rotation.set(-sw * 0.68, 0, 0);
    ud.kneeL.rotation.set(-0.08 - absL * 0.72, 0, 0);
    ud.kneeR.rotation.set(-0.08 - absR * 0.72, 0, 0);
    ud.footL.rotation.set(Math.max(-0.2, -sw * 0.2), 0, 0);
    ud.footR.rotation.set(Math.max(-0.2, sw * 0.2), 0, 0);

    // Upper body layer (weapon poses, recoil, reload & hit react)
    const wpKind = o.weaponType || null;
    const recoil = o.recoil || 0;
    const rel = o.reloadProg || 0;
    const hit = o.hitReact || 0;

    // NOTE: In Three.js facing -Z with YXZ order:
    //   rotation.x > 0 raises arm FORWARD toward -Z.
    //   On LEFT arm (sideX = -0.36): rotation.y < 0 swings INWARD (+X) across chest toward the weapon!
    //   On RIGHT arm (sideX = +0.36): rotation.y > 0 swings INWARD (-X) toward center chest!
    if (wpKind === 'pistol') {
      const aimLift = o.aiming ? 0.14 : 0;
      ud.pelvis.rotation.y = -0.14;
      ud.torso.rotation.y += -0.14;
      ud.neck.rotation.y += 0.14;
      ud.head.rotation.y += 0.14;
      ud.shoulderR.rotation.set(1.30 + aimLift + recoil * 0.22, 0.18, -0.04);
      ud.elbowR.rotation.set(0.18 + recoil * 0.10, 0, 0);
      if (rel > 0) {
        const drop = Math.sin(rel * Math.PI);
        ud.shoulderL.rotation.set(0.55 + 0.55 * (1 - drop), -0.45, -0.06);
        ud.elbowL.rotation.set(0.95 - 0.35 * drop, 0, 0);
        ud.shoulderR.rotation.z = -0.22 * drop;
      } else {
        // Left hand swings INWARD (-0.56 rad) to support the right wrist/pistol grip
        ud.shoulderL.rotation.set(1.22 + aimLift * 0.9 + recoil * 0.14, -0.56, 0);
        ud.elbowL.rotation.set(0.32, 0, 0);
      }
    } else if (wpKind === 'rifle' || wpKind === 'shotgun' || wpKind === 'sniper') {
      const aimLift = o.aiming ? 0.14 : 0;
      ud.pelvis.rotation.y = -0.18;
      ud.torso.rotation.x += -0.08;
      ud.torso.rotation.y += -0.22;
      ud.neck.rotation.y += 0.22;
      ud.head.rotation.y += 0.18;
      ud.shoulderR.rotation.set(1.06 + aimLift + recoil * 0.18, 0.14, -0.04);
      ud.elbowR.rotation.set(0.62 - (o.aiming ? 0.10 : 0) + recoil * 0.12, 0, 0);
      if (rel > 0) {
        const drop = Math.sin(rel * Math.PI);
        ud.shoulderL.rotation.set(0.52 + 0.45 * (1 - drop), -0.48, -0.04);
        ud.elbowL.rotation.set(1.05, 0, 0);
        ud.torso.rotation.z += -0.05 * drop;
      } else {
        // Left hand swings strongly INWARD (-0.68 rad) to cradle the rifle handguard
        ud.shoulderL.rotation.set(1.08 + aimLift * 0.9 + recoil * 0.12, -0.68, 0);
        ud.elbowL.rotation.set(0.42, 0, 0);
      }
    } else if (wpKind === 'rpg') {
      ud.pelvis.rotation.y = -0.16;
      ud.torso.rotation.x += 0.08;
      ud.torso.rotation.y += -0.20;
      ud.neck.rotation.y += 0.20;
      ud.head.rotation.y += 0.16;
      // Right arm raised high to rest RPG-7 tube on shoulder
      ud.shoulderR.rotation.set(1.52 + recoil * 0.22, 0.10, -0.05);
      ud.elbowR.rotation.set(0.68, 0, 0);
      // Left arm swings INWARD (-0.58 rad) to hold forward vertical handle
      ud.shoulderL.rotation.set(1.26 + recoil * 0.12, -0.58, 0);
      ud.elbowL.rotation.set(0.48, 0, 0);
    } else {
      // Natural unarmed arms hanging close to sides (no outward flare)
      ud.shoulderL.rotation.set(-sw * 0.48, 0, 0.02);
      ud.shoulderR.rotation.set(sw * 0.48, 0, -0.02);
      ud.elbowL.rotation.set(0.14 + Math.max(0, -sw) * 0.42, 0, 0);
      ud.elbowR.rotation.set(0.14 + Math.max(0, sw) * 0.42, 0, 0);
    }

    if (hit > 0) {
      const hK = Math.sin(hit * Math.PI);
      ud.torso.rotation.x += 0.34 * hK;
      ud.head.rotation.x += 0.25 * hK;
      ud.shoulderL.rotation.x -= 0.3 * hK;
      ud.shoulderR.rotation.x -= 0.2 * hK;
    }
  }

    function createStippleTex() {
      const c = document.createElement('canvas'); c.width = 128; c.height = 128;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#363636'; ctx.fillRect(0, 0, 128, 128);
      for (let y = 0; y < 128; y += 4) {
        for (let x = 0; x < 128; x += 4) {
          const jx = (x + (y % 8 === 0 ? 0 : 2)) % 128;
          const v = 85 + Math.floor(Math.random() * 115);
          ctx.fillStyle = `rgb(${v},${v},${v})`; ctx.fillRect(jx, y, 2.2, 2.2);
        }
      }
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 3);
      return t;
    }
    function createBrushedTex() {
      const c = document.createElement('canvas'); c.width = 128; c.height = 128;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#707070'; ctx.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 160; i++) {
        const v = 90 + Math.floor(Math.random() * 52);
        ctx.fillStyle = `rgba(${v},${v},${v},0.45)`;
        ctx.fillRect(0, Math.random() * 128, 128, 1 + Math.random() * 1.4);
      }
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      return t;
    }
    function createWoodTex(base = '#6f3216', grain = '#3d1909') {
      const c = document.createElement('canvas'); c.width = 256; c.height = 128;
      const ctx = c.getContext('2d');
      ctx.fillStyle = base; ctx.fillRect(0, 0, 256, 128);
      for (let i = 0; i < 42; i++) {
        ctx.strokeStyle = grain;
        ctx.globalAlpha = 0.16 + Math.random() * 0.25;
        ctx.lineWidth = 1 + Math.random() * 2.5;
        ctx.beginPath();
        const y0 = Math.random() * 128;
        ctx.moveTo(0, y0);
        for (let x = 0; x <= 256; x += 24) {
          ctx.lineTo(x, y0 + Math.sin(x * 0.04 + i) * (2 + Math.random() * 3));
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      return t;
    }

    const TEX_STIPPLE = createStippleTex();
    const TEX_BRUSHED = createBrushedTex();
    const TEX_WOOD_DARK = createWoodTex('#6d3014', '#311306');
    const TEX_WOOD_LIGHT = createWoodTex('#964b21', '#4d210b');
    function applyPistolAttachmentVisibility(mesh, forceLaser, forceLight) {
      if (!mesh || !mesh.userData || !mesh.userData.tacLightGroup) return;
      const hasLaser = (forceLaser !== undefined) ? !!forceLaser : !!(state.pistolAttachments && state.pistolAttachments.laser);
      const hasLight = (forceLight !== undefined) ? !!forceLight : !!(state.pistolAttachments && state.pistolAttachments.light);
      mesh.userData.tacLightGroup.visible = hasLaser || hasLight;
      if (mesh.userData.tacLens) mesh.userData.tacLens.visible = hasLight;
      if (mesh.userData.tacBezel) mesh.userData.tacBezel.visible = hasLight;
      if (mesh.userData.laserNode) mesh.userData.laserNode.visible = hasLaser;
    }

