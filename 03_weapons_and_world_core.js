    // =========================================================================
    // 2. UPGRADED 5-WEAPON FACTORY (Drop-in replacement for VICE HORIZON 3D!)
    // =========================================================================
    function buildWeaponMesh(wp, is1P = false) {
      const g = new THREE.Group();
      const id = (wp && wp.id) || 'pistol';

      let _wm = window._vhSharedWeaponMats;
      if (!_wm) {
        _wm = {
          gunSteel:   new THREE.MeshStandardMaterial({ color: 0x262e3a, metalness: 0.86, roughness: 0.28, bumpMap: TEX_BRUSHED, bumpScale: 0.0012 }),
          gunEdge:    new THREE.MeshStandardMaterial({ color: 0x3b485b, metalness: 0.88, roughness: 0.22 }),
          polyMat:    new THREE.MeshStandardMaterial({ color: 0x161b23, metalness: 0.08, roughness: 0.72 }),
          stippleMat: new THREE.MeshStandardMaterial({ color: 0x0e1218, metalness: 0.06, roughness: 0.92, bumpMap: TEX_STIPPLE, bumpScale: 0.0045 }),
          chrome:     new THREE.MeshStandardMaterial({ color: 0xdbe3ee, metalness: 0.94, roughness: 0.16, bumpMap: TEX_BRUSHED, bumpScale: 0.0008 }),
          olive:      new THREE.MeshStandardMaterial({ color: 0x455a2c, metalness: 0.18, roughness: 0.65, bumpMap: TEX_STIPPLE, bumpScale: 0.0018 }),
          oliveDark:  new THREE.MeshStandardMaterial({ color: 0x2f3f1d, metalness: 0.22, roughness: 0.72 }),
          woodDark:   new THREE.MeshStandardMaterial({ map: TEX_WOOD_DARK, roughness: 0.58, metalness: 0.06 }),
          woodLight:  new THREE.MeshStandardMaterial({ map: TEX_WOOD_LIGHT, roughness: 0.55, metalness: 0.06 }),
          brass:      new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.88, roughness: 0.22 }),
          shellRed:   new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.36 }),
          boreMat:    new THREE.MeshBasicMaterial({ color: 0x030508 }),
          sightWht:   new THREE.MeshBasicMaterial({ color: 0xf8fafc }),
          tritium:    new THREE.MeshBasicMaterial({ color: 0x4ade80 }),
          cyanLens:   new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0891b2, emissiveIntensity: 0.55, metalness: 0.9, roughness: 0.08 })
        };
        for (const _k in _wm) _wm[_k]._vhShared = true;
        window._vhSharedWeaponMats = _wm;
      }
      const { gunSteel, gunEdge, polyMat, stippleMat, chrome, olive, oliveDark, woodDark, woodLight, brass, shellRed, boreMat, sightWht, tritium, cyanLens } = _wm;

      // Default anchors
      const muzzlePoint = new THREE.Object3D();
      const ejectionPoint = new THREE.Object3D();
      const laserPoint = new THREE.Object3D();
      const backblastPoint = new THREE.Object3D();
      const opticAnchor = new THREE.Object3D(); // exact eye position for functional ADS scope!

      if (id === 'pistol') {
        // ---- UPGRADED GLOCK 17 GEN5 ----
        const slideGroup = new THREE.Group();
        const sShape = new THREE.Shape();
        const sw = 0.0265, sh = 0.052, ch = 0.0065;
        sShape.moveTo(-sw, 0); sShape.lineTo(sw, 0); sShape.lineTo(sw, sh - ch);
        sShape.lineTo(sw - ch, sh); sShape.lineTo(-sw + ch, sh); sShape.lineTo(-sw, sh - ch); sShape.closePath();
        const slideGeo = new THREE.ExtrudeGeometry(sShape, { depth: 0.312, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.0018, bevelSegments: 2 });
        slideGeo.translate(0, 0.018, -0.164);
        slideGroup.add(new THREE.Mesh(slideGeo, gunSteel));

        const noseBevel = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.020, 0.022), gunEdge);
        noseBevel.position.set(0, 0.028, -0.164); noseBevel.rotation.x = 0.38; slideGroup.add(noseBevel);
        const backPlate = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.046, 0.008), stippleMat);
        backPlate.position.set(0, 0.043, 0.151); slideGroup.add(backPlate);
        for (let i = 0; i < 7; i++) {
          const ser = new THREE.Mesh(new THREE.BoxGeometry(0.0568, 0.036, 0.0052), stippleMat);
          ser.position.set(0, 0.042, 0.064 + i * 0.0118); ser.rotation.x = -0.14; slideGroup.add(ser);
        }
        for (let i = 0; i < 5; i++) {
          const fser = new THREE.Mesh(new THREE.BoxGeometry(0.0568, 0.032, 0.0048), stippleMat);
          fser.position.set(0, 0.041, -0.146 + i * 0.0115); fser.rotation.x = -0.14; slideGroup.add(fser);
        }
        const mosPlate = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.0045, 0.072), gunEdge);
        mosPlate.position.set(0, 0.0718, 0.068); slideGroup.add(mosPlate);
        const portRec = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.028, 0.070), boreMat);
        portRec.position.set(0.0235, 0.052, -0.024); slideGroup.add(portRec);
        const extractor = new THREE.Mesh(new THREE.BoxGeometry(0.0065, 0.011, 0.036), gunEdge);
        extractor.position.set(0.0278, 0.047, 0.028); slideGroup.add(extractor);

        // White U-notch rear + Green tritium front sight
        const rBase = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.0085, 0.020), stippleMat); rBase.position.set(0, 0.075, 0.128); slideGroup.add(rBase);
        [-0.0145, 0.0145].forEach(px => {
          const rp = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.018, 0.017), stippleMat); rp.position.set(px, 0.086, 0.128); slideGroup.add(rp);
        });
        const uBot = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.0032, 0.002), sightWht); uBot.position.set(0, 0.080, 0.1375); slideGroup.add(uBot);
        [-0.0082, 0.0082].forEach(ux => {
          const ul = new THREE.Mesh(new THREE.BoxGeometry(0.0032, 0.014, 0.002), sightWht); ul.position.set(ux, 0.0865, 0.1375); slideGroup.add(ul);
        });
        const fPost = new THREE.Mesh(new THREE.BoxGeometry(0.0076, 0.022, 0.018), stippleMat); fPost.position.set(0, 0.083, -0.150); slideGroup.add(fPost);
        const fDot = new THREE.Mesh(new THREE.CircleGeometry(0.0034, 14), sightWht); fDot.position.set(0, 0.0875, -0.1404); slideGroup.add(fDot);
        const fPip = new THREE.Mesh(new THREE.CircleGeometry(0.0017, 12), tritium); fPip.position.set(0, 0.0875, -0.1399); slideGroup.add(fPip);
        g.add(slideGroup);

        // Tilting Barrel
        const barrelGroup = new THREE.Group(); barrelGroup.position.set(0, 0.044, -0.165);
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.255, 16), chrome);
        barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0, 0.105); barrelGroup.add(barrel);
        const mRing = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.0165, 0.018, 16), gunSteel);
        mRing.rotation.x = Math.PI / 2; mRing.position.set(0, 0, -0.010); barrelGroup.add(mRing);
        const bore = new THREE.Mesh(new THREE.CircleGeometry(0.0112, 14), boreMat);
        bore.position.set(0, 0, -0.0195); bore.rotation.y = Math.PI; barrelGroup.add(bore);
        const hood = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.025, 0.068), chrome);
        hood.position.set(0.004, 0.012, 0.141); barrelGroup.add(hood);
        g.add(barrelGroup);

        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.049, 0.032, 0.294), polyMat); frame.position.set(0, 0.001, -0.002); g.add(frame);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.013, 0.122), polyMat); rail.position.set(0, -0.020, -0.095); g.add(rail);
        for (let i = 0; i < 4; i++) {
          const sl = new THREE.Mesh(new THREE.BoxGeometry(0.0475, 0.006, 0.008), stippleMat); sl.position.set(0, -0.024, -0.056 - i * 0.024); g.add(sl);
        }
        const tGuardBot = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.010, 0.095), polyMat); tGuardBot.position.set(0, -0.067, 0.008); g.add(tGuardBot);
        const tGuardFront = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.054, 0.012), polyMat); tGuardFront.position.set(0, -0.041, -0.035); g.add(tGuardFront);
        const triggerGroup = new THREE.Group(); triggerGroup.position.set(0, -0.015, 0.022);
        const trig = new THREE.Mesh(new THREE.BoxGeometry(0.0115, 0.042, 0.015), stippleMat); trig.position.set(0, -0.020, 0.004); trig.rotation.x = 0.25; triggerGroup.add(trig);
        const trigS = new THREE.Mesh(new THREE.BoxGeometry(0.0042, 0.024, 0.0065), shellRed); trigS.position.set(0, -0.024, -0.002); trigS.rotation.x = 0.25; triggerGroup.add(trigS);
        g.add(triggerGroup);

        const beaver = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.028, 0.062), polyMat); beaver.position.set(0, -0.001, 0.132); beaver.rotation.x = -0.36; g.add(beaver);
        const grip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.176, 0.088), polyMat); grip.position.set(0, -0.098, 0.106); grip.rotation.x = 0.26; g.add(grip);
        const gripP = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.126, 0.064), stippleMat); gripP.position.set(0, -0.100, 0.106); gripP.rotation.x = 0.26; g.add(gripP);
        const magBase = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.020, 0.104), stippleMat); magBase.position.set(0, -0.194, 0.132); magBase.rotation.x = 0.26; g.add(magBase);
        const brassTip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.006, 0.018), brass); brassTip.position.set(0, -0.187, 0.178); brassTip.rotation.x = 0.26; g.add(brassTip);

        // Rail-mounted Tactical Light / Laser Module (purchasable in Weapon Shop)
        const tacLightGroup = new THREE.Group();
        const tlBody = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.036, 0.108), gunSteel); tlBody.position.set(0, -0.042, -0.112); tacLightGroup.add(tlBody);
        const tacBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.030, 14), stippleMat); tacBezel.rotation.x = Math.PI / 2; tacBezel.position.set(0, -0.042, -0.168); tacLightGroup.add(tacBezel);
        const tacLens = new THREE.Mesh(new THREE.CircleGeometry(0.0155, 14), new THREE.MeshBasicMaterial({ color: 0xfffbeb })); tacLens.position.set(0, -0.042, -0.184); tacLens.rotation.y = Math.PI; tacLightGroup.add(tacLens);
        const laserNode = new THREE.Mesh(new THREE.CircleGeometry(0.005, 10), new THREE.MeshBasicMaterial({ color: 0xef4444 })); laserNode.position.set(0, -0.056, -0.167); laserNode.rotation.y = Math.PI; tacLightGroup.add(laserNode);
        g.add(tacLightGroup);

        muzzlePoint.position.set(0, 0.044, -0.190);
        ejectionPoint.position.set(0.032, 0.056, -0.024);
        laserPoint.position.set(0, -0.056, -0.172);
        opticAnchor.position.set(0, 0.088, 0.155);
        g.userData = { slideGroup, barrelGroup, triggerGroup, tacLightGroup, tacBezel, tacLens, laserNode, muzzlePoint, ejectionPoint, laserPoint, opticAnchor };
        applyPistolAttachmentVisibility(g);

      } else if (id === 'smg') {
        // ---- EXACT ORIGINAL SMG FROM USER FILE (UNMODIFIED GEOMETRY & MATERIALS) ----
        const metal = new THREE.MeshStandardMaterial({ color: 0x3b485a, metalness: 0.78, roughness: 0.26 });
        const dark = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.45, roughness: 0.58 });

        const upper = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.068, 0.38), metal); upper.position.set(0, 0.030, -0.01); g.add(upper);
        const topTube = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.38, 12), metal);
        topTube.rotation.x = Math.PI/2; topTube.position.set(0, 0.058, -0.01); g.add(topTube);
        const lower = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.052, 0.30), dark); lower.position.set(0, -0.022, 0.03); g.add(lower);

        const smgBolt = new THREE.Group();
        const port = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.026, 0.075), chrome); port.position.set(0.041, 0.042, -0.02); smgBolt.add(port);
        const chHandle = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.014, 0.018), dark); chHandle.position.set(-0.052, 0.062, -0.17); smgBolt.add(chHandle);
        g.add(smgBolt);

        const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.034, 0.19, 12), dark);
        shroud.rotation.x = Math.PI/2; shroud.position.set(0, 0.032, -0.25); g.add(shroud);
        for (let i = 0; i < 4; i++) {
          const vent = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.012, 0.014), chrome);
          vent.position.set(0, 0.034, -0.20 - i * 0.034); g.add(vent);
        }
        const lowerRail = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.014, 0.14), metal); lowerRail.position.set(0, -0.008, -0.24); g.add(lowerRail);
        const fgrip = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.11, 8), dark); fgrip.position.set(0, -0.068, -0.25); g.add(fgrip);

        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.12, 10), dark);
        barrel.rotation.x = Math.PI/2; barrel.position.set(0, 0.038, -0.34); g.add(barrel);
        const supp = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.17, 14), dark);
        supp.rotation.x = Math.PI/2; supp.position.set(0, 0.038, -0.45); g.add(supp);
        [-0.38, -0.52].forEach(sz => {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0275, 0.0035, 6, 14), chrome);
          ring.position.set(0, 0.038, sz); g.add(ring);
        });

        const mag1 = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.10, 0.062), dark); mag1.position.set(0, -0.085, -0.09); mag1.rotation.x = 0.08; g.add(mag1);
        const mag2 = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.10, 0.060), metal); mag2.position.set(0, -0.172, -0.108); mag2.rotation.x = 0.24; g.add(mag2);
        const mag3 = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.075, 0.058), dark); mag3.position.set(0, -0.246, -0.132); mag3.rotation.x = 0.40; g.add(mag3);

        const grip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.15, 0.070), dark); grip.position.set(0, -0.10, 0.125); grip.rotation.x = 0.22; g.add(grip);
        const tGuard = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.012, 0.08), dark); tGuard.position.set(0, -0.074, 0.045); g.add(tGuard);
        const trig = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.036, 0.014), chrome); trig.position.set(0, -0.048, 0.055); trig.rotation.x = 0.24; g.add(trig);

        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.012, 0.28), dark); rail.position.set(0, 0.088, -0.01); g.add(rail);
        const rearBase = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.022, 0.032), dark); rearBase.position.set(0, 0.095, 0.115); g.add(rearBase);
        const rearRing = new THREE.Mesh(new THREE.TorusGeometry(0.0155, 0.0042, 8, 18), metal);
        rearRing.position.set(0, 0.118, 0.115); g.add(rearRing);
        [-0.021, 0.021].forEach(ex => {
          const ear = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.028, 0.024), dark);
          ear.position.set(ex, 0.114, 0.115); g.add(ear);
        });
        const frontBase = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.048, 0.032), dark); frontBase.position.set(0, 0.078, -0.295); g.add(frontBase);
        const frontHood = new THREE.Mesh(new THREE.TorusGeometry(0.0185, 0.0038, 8, 18), dark);
        frontHood.position.set(0, 0.118, -0.295); g.add(frontHood);
        const frontPost = new THREE.Mesh(new THREE.BoxGeometry(0.0055, 0.018, 0.006), metal);
        frontPost.position.set(0, 0.109, -0.295); g.add(frontPost);
        const tritiumDot = new THREE.Mesh(new THREE.SphereGeometry(0.0048, 8, 8), new THREE.MeshBasicMaterial({ color: 0x4ade80 }));
        tritiumDot.position.set(0, 0.118, -0.295); g.add(tritiumDot);

        const stL = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.24, 6), metal);
        stL.rotation.x = Math.PI/2; stL.position.set(-0.034, 0.048, 0.29); g.add(stL);
        const stR = stL.clone(); stR.position.x = 0.034; g.add(stR);
        const stEnd = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.12, 0.032), dark); stEnd.position.set(0, 0.025, 0.41); g.add(stEnd);

        muzzlePoint.position.set(0, 0.038, -0.540);
        ejectionPoint.position.set(0.048, 0.044, -0.02);
        laserPoint.position.set(0, -0.008, -0.32);
        opticAnchor.position.set(0, 0.118, 0.19);
        g.userData = { smgBolt, muzzlePoint, ejectionPoint, laserPoint, opticAnchor };

      } else if (id === 'rifle') {
        // ---- UPGRADED AR-X TACTICAL ASSAULT RIFLE ----
        const upper = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.068, 0.42), gunSteel); upper.position.set(0, 0.045, 0.0); g.add(upper);
        const upperRound = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.41, 14), gunEdge); upperRound.rotation.x = Math.PI / 2; upperRound.position.set(0, 0.068, 0.0); g.add(upperRound);
        const lower = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.064, 0.34), polyMat); lower.position.set(0, -0.010, 0.04); g.add(lower);
        // Brass deflector & forward assist
        const deflector = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.026, 0.032), gunEdge); deflector.position.set(0.042, 0.048, 0.072); deflector.rotation.y = 0.4; g.add(deflector);
        const fwdAssist = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.012, 0.034, 10), stippleMat); fwdAssist.rotation.z = Math.PI / 2; fwdAssist.position.set(0.046, 0.044, 0.13); g.add(fwdAssist);

        // Moving Bolt Carrier Group + Charging Handle
        const rifleBolt = new THREE.Group();
        const boltCarrier = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.030, 0.098), chrome); boltCarrier.position.set(0.037, 0.048, -0.02); rifleBolt.add(boltCarrier);
        const chHandle = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.014, 0.024), gunEdge); chHandle.position.set(0, 0.078, 0.195); rifleBolt.add(chHandle);
        g.add(rifleBolt);

        // M-LOK tactical free-float handguard with vents
        const hguard = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.078, 0.38), gunSteel); hguard.position.set(0, 0.036, -0.37); g.add(hguard);
        for (let i = 0; i < 5; i++) {
          const slot = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.014, 0.036), boreMat);
          slot.position.set(0, 0.036, -0.24 - i * 0.062); g.add(slot);
          const botSlot = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.008, 0.036), boreMat);
          botSlot.position.set(0, -0.002, -0.24 - i * 0.062); g.add(botSlot);
        }
        // Full-length top Picatinny rail
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.014, 0.72), gunEdge); topRail.position.set(0, 0.088, -0.17); g.add(topRail);
        for (let i = 0; i < 16; i++) {
          const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.007, 0.014), stippleMat);
          tooth.position.set(0, 0.097, -0.50 + i * 0.042); g.add(tooth);
        }

        // Fluted barrel, gas block, ported muzzle brake & dark bore
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.021, 0.32, 16), chrome); barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.040, -0.64); g.add(barrel);
        const gasBlock = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.046, 0.042), stippleMat); gasBlock.position.set(0, 0.048, -0.56); g.add(gasBlock);
        const brake = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.038, 0.088), stippleMat); brake.position.set(0, 0.040, -0.80); g.add(brake);
        const bore = new THREE.Mesh(new THREE.CircleGeometry(0.013, 14), boreMat); bore.position.set(0, 0.040, -0.845); bore.rotation.y = Math.PI; g.add(bore);

        // Curved 30rd PMAG magazine with ribs
        const mag1 = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.135, 0.086), stippleMat); mag1.position.set(0, -0.092, -0.092); mag1.rotation.x = 0.12; g.add(mag1);
        const mag2 = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.12, 0.084), polyMat); mag2.position.set(0, -0.195, -0.118); mag2.rotation.x = 0.30; g.add(mag2);
        const magFloor = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.016, 0.094), gunEdge); magFloor.position.set(0, -0.252, -0.138); magFloor.rotation.x = 0.30; g.add(magFloor);

        // Stippled pistol grip + vertical foregrip + PEQ-15 laser box
        const grip = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.155, 0.072), stippleMat); grip.position.set(0, -0.098, 0.145); grip.rotation.x = 0.28; g.add(grip);
        const fgrip = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.022, 0.125, 12), stippleMat); fgrip.position.set(0, -0.068, -0.37); g.add(fgrip);
        const peq = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.036, 0.115), olive); peq.position.set(0.052, 0.045, -0.38); g.add(peq);
        const peqLens = new THREE.Mesh(new THREE.CircleGeometry(0.006, 10), new THREE.MeshBasicMaterial({ color: 0xef4444 })); peqLens.position.set(0.056, 0.046, -0.439); peqLens.rotation.y = Math.PI; g.add(peqLens);

        // Adjustable crane stock + buffer tube + buttpad
        const bufTube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.24, 12), gunEdge); bufTube.rotation.x = Math.PI / 2; bufTube.position.set(0, 0.042, 0.30); g.add(bufTube);
        const stockBody = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.128, 0.19), stippleMat); stockBody.position.set(0, 0.018, 0.39); g.add(stockBody);
        const cheekSlope = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.19, 10), polyMat); cheekSlope.rotation.x = Math.PI / 2; cheekSlope.position.set(0, 0.056, 0.39); g.add(cheekSlope);
        const buttPad = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.136, 0.024), boreMat); buttPad.position.set(0, 0.018, 0.49); g.add(buttPad);

        // Holographic EOTech-style Red Dot Optic
        const opticBase = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.022, 0.12), stippleMat); opticBase.position.set(0, 0.106, -0.02); g.add(opticBase);
        const opticHood = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.010, 0.088), gunEdge); opticHood.position.set(0, 0.168, -0.02); g.add(opticHood);
        [-0.028, 0.028].forEach(ox => {
          const wall = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.058, 0.088), gunEdge); wall.position.set(ox, 0.138, -0.02); g.add(wall);
        });
        const holoGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.048, 0.048), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.16, side: THREE.DoubleSide }));
        holoGlass.position.set(0, 0.138, -0.02); g.add(holoGlass);
        const redDot = new THREE.Mesh(new THREE.SphereGeometry(0.0048, 10, 10), new THREE.MeshBasicMaterial({ color: 0xef4444 })); redDot.position.set(0, 0.138, -0.02); g.add(redDot);
        const fFlip = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.036, 0.012), stippleMat); fFlip.position.set(0, 0.118, -0.52); g.add(fFlip);

        muzzlePoint.position.set(0, 0.040, -0.855);
        ejectionPoint.position.set(0.048, 0.050, -0.01);
        laserPoint.position.set(0.056, 0.046, -0.442);
        opticAnchor.position.set(0, 0.138, 0.12);
        g.userData = { rifleBolt, muzzlePoint, ejectionPoint, laserPoint, opticAnchor };

      } else if (id === 'shotgun') {
        // ---- UPGRADED TACTICAL 12-GAUGE PUMP SHOTGUN ----
        const recv = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.110, 0.36), gunSteel); recv.position.set(0, 0.026, 0.05); g.add(recv);
        const recvTop = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.041, 0.36, 12), gunEdge); recvTop.rotation.x = Math.PI / 2; recvTop.position.set(0, 0.055, 0.05); g.add(recvTop);
        const ejectPort = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.044, 0.115), chrome); ejectPort.position.set(0.043, 0.042, 0.01); g.add(ejectPort);

        // Side-saddle carrying 5 detailed red 12ga shells with brass bases
        const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.072, 0.25), stippleMat); saddle.position.set(-0.049, 0.020, 0.04); g.add(saddle);
        for (let i = 0; i < 5; i++) {
          const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.0115, 0.0115, 0.066, 10), shellRed);
          sh.position.set(-0.061, 0.024, -0.052 + i * 0.046); g.add(sh);
          const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0122, 0.0122, 0.018, 10), brass);
          cap.position.set(-0.061, -0.008, -0.052 + i * 0.046); g.add(cap);
        }

        // Heavy barrel + perforated steel heat shield + hollow bore
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.029, 0.62, 18), gunSteel); barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.052, -0.38); g.add(barrel);
        const bore = new THREE.Mesh(new THREE.CircleGeometry(0.019, 16), boreMat); bore.position.set(0, 0.052, -0.692); bore.rotation.y = Math.PI; g.add(bore);
        const mRim = new THREE.Mesh(new THREE.TorusGeometry(0.0225, 0.0042, 8, 18), chrome); mRim.position.set(0, 0.052, -0.690); g.add(mRim);

        const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.42, 14, 1, true, -Math.PI * 0.6, Math.PI * 1.2), gunEdge);
        shield.rotation.z = Math.PI / 2; shield.rotation.y = Math.PI / 2; shield.position.set(0, 0.056, -0.34); g.add(shield);
        for (let i = 0; i < 6; i++) {
          const vent = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.008, 0.020), boreMat);
          vent.position.set(0, 0.084, -0.18 - i * 0.062); g.add(vent);
        }

        const magTube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.50, 14), chrome); magTube.rotation.x = Math.PI / 2; magTube.position.set(0, -0.008, -0.33); g.add(magTube);
        const tubeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.032, 14), stippleMat); tubeCap.rotation.x = Math.PI / 2; tubeCap.position.set(0, -0.008, -0.585); g.add(tubeCap);
        const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.094, 0.026), stippleMat); clamp.position.set(0, 0.022, -0.52); g.add(clamp);

        // Moving Ribbed Wood Pump Forend
        const shotgunPump = new THREE.Group();
        const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.040, 0.23, 16), woodDark); pump.rotation.x = Math.PI / 2; pump.position.set(0, -0.008, -0.28); shotgunPump.add(pump);
        for (let i = 0; i < 6; i++) {
          const rib = new THREE.Mesh(new THREE.TorusGeometry(0.0425, 0.0042, 6, 16), stippleMat);
          rib.position.set(0, -0.008, -0.36 + i * 0.032); shotgunPump.add(rib);
        }
        g.add(shotgunPump);

        // Ghost ring rear sight + amber front bead
        const rearGhost = new THREE.Mesh(new THREE.TorusGeometry(0.017, 0.0042, 8, 18), gunEdge); rearGhost.position.set(0, 0.112, 0.16); g.add(rearGhost);
        const fBase = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.026, 0.024), stippleMat); fBase.position.set(0, 0.088, -0.65); g.add(fBase);
        const bead = new THREE.Mesh(new THREE.SphereGeometry(0.0078, 10, 10), new THREE.MeshBasicMaterial({ color: 0xfbbf24 })); bead.position.set(0, 0.106, -0.65); g.add(bead);

        // Sculpted wood stock + rubber recoil pad
        const stock = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.125, 0.36), woodLight); stock.position.set(0, -0.046, 0.37); stock.rotation.x = -0.18; g.add(stock);
        const pad = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.132, 0.032), stippleMat); pad.position.set(0, -0.078, 0.545); pad.rotation.x = -0.18; g.add(pad);

        muzzlePoint.position.set(0, 0.052, -0.700);
        ejectionPoint.position.set(0.050, 0.044, 0.01);
        laserPoint.position.set(0, -0.008, -0.600);
        opticAnchor.position.set(0, 0.112, 0.25);
        g.userData = { shotgunPump, muzzlePoint, ejectionPoint, laserPoint, opticAnchor };

      } else if (id === 'sniper') {
        // ---- UPGRADED SR-50 HEAVY BOLT-ACTION SNIPER ----
        const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.102, 0.54), olive); chassis.position.set(0, -0.008, 0.22); g.add(chassis);
        const foreChassis = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.072, 0.42), oliveDark); foreChassis.position.set(0, 0.002, -0.32); g.add(foreChassis);
        // Adjustable cheek riser & rubber buttpad
        const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.054, 0.20), stippleMat); cheek.position.set(0, 0.066, 0.34); g.add(cheek);
        const pad = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.138, 0.040), stippleMat); pad.position.set(0, -0.008, 0.49); g.add(pad);
        const grip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.145, 0.070), stippleMat); grip.position.set(0, -0.095, 0.12); grip.rotation.x = 0.24; g.add(grip);

        const recv = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.102, 0.40), gunSteel); recv.position.set(0, 0.042, -0.08); g.add(recv);
        const ejectCut = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.036, 0.12), boreMat); ejectCut.position.set(0.040, 0.054, -0.06); g.add(ejectCut);

        // Animated Bolt-Action Handle (lifts + pulls back!)
        const sniperBolt = new THREE.Group();
        sniperBolt.position.set(0, 0.050, 0.03);
        const boltBody = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.14, 12), chrome); boltBody.rotation.x = Math.PI / 2; boltBody.position.set(0.02, 0, -0.04); sniperBolt.add(boltBody);
        const boltStem = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.076, 8), chrome); boltStem.rotation.z = Math.PI / 2; boltStem.position.set(0.054, 0, 0); sniperBolt.add(boltStem);
        const boltKnob = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), stippleMat); boltKnob.position.set(0.092, -0.008, 0); sniperBolt.add(boltKnob);
        g.add(sniperBolt);

        // Heavy Fluted Barrel + Oversized Dual-Chamber Muzzle Brake
        const bOut = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.027, 0.88, 18), gunSteel); bOut.rotation.x = Math.PI / 2; bOut.position.set(0, 0.050, -0.64); g.add(bOut);
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2 + Math.PI / 4;
          const flute = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.62, 6), chrome);
          flute.rotation.x = Math.PI / 2;
          flute.position.set(Math.cos(a) * 0.022, 0.050 + Math.sin(a) * 0.022, -0.60);
          g.add(flute);
        }
        const brake = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.052, 0.135), stippleMat); brake.position.set(0, 0.050, -1.07); g.add(brake);
        [-0.030, 0.030].forEach(bx => {
          const slot = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.032, 0.042), boreMat);
          slot.position.set(bx, 0.050, -1.045); g.add(slot);
          const slot2 = slot.clone(); slot2.position.z = -1.095; g.add(slot2);
        });
        const bore = new THREE.Mesh(new THREE.CircleGeometry(0.015, 14), boreMat); bore.position.set(0, 0.050, -1.140); bore.rotation.y = Math.PI; g.add(bore);

        const mag = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.145, 0.125), gunEdge); mag.position.set(0, -0.078, -0.14); g.add(mag);

        // High-Power Tactical Scope with Rings, Knurled Brass Turrets & Coated Cyan Lens
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.014, 0.36), gunEdge); topRail.position.set(0, 0.098, -0.06); g.add(topRail);
        [-0.15, 0.02].forEach(rz => {
          const ring = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.054, 0.030), stippleMat); ring.position.set(0, 0.120, rz); g.add(ring);
        });
        const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.034, 0.42, 18), stippleMat); scope.rotation.x = Math.PI / 2; scope.position.set(0, 0.148, -0.07); g.add(scope);
        const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.038, 0.105, 18), gunEdge); bell.rotation.x = Math.PI / 2; bell.position.set(0, 0.148, -0.28); g.add(bell);
        const eyeCup = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.036, 0.078, 16), polyMat); eyeCup.rotation.x = Math.PI / 2; eyeCup.position.set(0, 0.148, 0.15); g.add(eyeCup);
        const turretTop = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.040, 12), brass); turretTop.position.set(0, 0.190, -0.06); g.add(turretTop);
        const turretSide = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.038, 12), brass); turretSide.rotation.z = Math.PI / 2; turretSide.position.set(0.048, 0.148, -0.06); g.add(turretSide);
        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.044, 18), cyanLens); lens.position.set(0, 0.148, -0.334); lens.rotation.y = Math.PI; g.add(lens);

        // Deployable Bipod (auto-folds down in Prone stance!)
        const bipodGroup = new THREE.Group();
        bipodGroup.position.set(0, -0.032, -0.49);
        [-1, 1].forEach(side => {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.25, 8), stippleMat);
          leg.position.set(side * 0.055, -0.105, 0); leg.rotation.z = side * -0.28; bipodGroup.add(leg);
          const foot = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.016, 0.034), gunEdge);
          foot.position.set(side * 0.092, -0.220, 0); bipodGroup.add(foot);
        });
        g.add(bipodGroup);

        muzzlePoint.position.set(0, 0.050, -1.148);
        ejectionPoint.position.set(0.052, 0.054, -0.05);
        laserPoint.position.set(0, 0.005, -0.52);
        opticAnchor.position.set(0, 0.148, 0.22);
        g.userData = { sniperBolt, bipodGroup, muzzlePoint, ejectionPoint, laserPoint, opticAnchor };

      } else if (id === 'rpg') {
        // ---- UPGRADED RPG-7 ANTI-TANK LAUNCHER ----
        const tubeOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.96, 20), olive); tubeOuter.rotation.x = Math.PI / 2; tubeOuter.position.set(0, 0.045, 0.02); g.add(tubeOuter);
        const boreF = new THREE.Mesh(new THREE.CircleGeometry(0.050, 18), boreMat); boreF.position.set(0, 0.045, -0.462); boreF.rotation.y = Math.PI; g.add(boreF);
        [-0.46, 0.50].forEach(rz => {
          const rim = new THREE.Mesh(new THREE.TorusGeometry(0.060, 0.010, 8, 20), gunEdge); rim.position.set(0, 0.045, rz); g.add(rim);
        });
        // Flared Venturi Rear Exhaust Cone (double-sided hollow dark inside)
        const rearMat = new THREE.MeshStandardMaterial({ color: 0x1e2530, metalness: 0.72, roughness: 0.42, side: THREE.DoubleSide });
        const rear = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.062, 0.24, 20, 1, true), rearMat);
        rear.rotation.x = Math.PI / 2; rear.position.set(0, 0.045, 0.61); g.add(rear);
        const rearRim = new THREE.Mesh(new THREE.TorusGeometry(0.102, 0.008, 8, 20), stippleMat); rearRim.position.set(0, 0.045, 0.73); g.add(rearRim);

        // Laminated Wood Heat Shield + 3 Stamped Steel Bands
        const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.074, 0.36, 20), woodDark); shield.rotation.x = Math.PI / 2; shield.position.set(0, 0.045, 0.14); g.add(shield);
        [-0.03, 0.14, 0.31].forEach(bz => {
          const band = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.0075, 6, 20), chrome); band.position.set(0, 0.045, bz); g.add(band);
        });

        // Removable PG-7V Warhead Rocket (actually flies out on shot!)
        const rpgRocketGroup = new THREE.Group();
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 0.24, 12), stippleMat); shaft.rotation.x = Math.PI / 2; shaft.position.set(0, 0.045, -0.50); rpgRocketGroup.add(shaft);
        const headMid = new THREE.Mesh(new THREE.CylinderGeometry(0.080, 0.038, 0.15, 16), oliveDark); headMid.rotation.x = -Math.PI / 2; headMid.position.set(0, 0.045, -0.66); rpgRocketGroup.add(headMid);
        const headBand = new THREE.Mesh(new THREE.TorusGeometry(0.080, 0.006, 6, 16), brass); headBand.position.set(0, 0.045, -0.73); rpgRocketGroup.add(headBand);
        const headTip = new THREE.Mesh(new THREE.ConeGeometry(0.080, 0.24, 16), new THREE.MeshStandardMaterial({ color: 0x9a3412, metalness: 0.4, roughness: 0.38 })); headTip.rotation.x = -Math.PI / 2; headTip.position.set(0, 0.045, -0.85); rpgRocketGroup.add(headTip);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.024, 0.060, 12), brass); cap.rotation.x = Math.PI / 2; cap.position.set(0, 0.045, -0.98); rpgRocketGroup.add(cap);
        g.add(rpgRocketGroup);

        // Side-mounted PGO-7 Optical Sight
        const sightMount = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.056, 0.085), stippleMat); sightMount.position.set(-0.072, 0.078, -0.14); g.add(sightMount);
        const sightTube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.022, 0.18, 14), gunEdge); sightTube.rotation.x = Math.PI / 2; sightTube.position.set(-0.092, 0.122, -0.14); g.add(sightTube);
        const sightLens = new THREE.Mesh(new THREE.CircleGeometry(0.019, 14), cyanLens); sightLens.position.set(-0.092, 0.122, -0.232); sightLens.rotation.y = Math.PI; g.add(sightLens);

        // Dual Wood Grips + Trigger Guard
        const gripF = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.16, 0.074), woodLight); gripF.position.set(0, -0.090, -0.20); gripF.rotation.x = 0.20; g.add(gripF);
        const gripR = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.145, 0.070), woodLight); gripR.position.set(0, -0.084, 0.05); gripR.rotation.x = 0.08; g.add(gripR);
        const tGuard = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.010, 0.068), stippleMat); tGuard.position.set(0, -0.068, -0.26); g.add(tGuard);

        muzzlePoint.position.set(0, 0.045, -1.00);
        backblastPoint.position.set(0, 0.045, 0.74);
        ejectionPoint.position.set(0, 0.045, 0.74);
        laserPoint.position.set(-0.092, 0.122, -0.235);
        opticAnchor.position.set(-0.092, 0.122, 0.0);
        g.userData = { rpgRocketGroup, muzzlePoint, backblastPoint, ejectionPoint, laserPoint, opticAnchor };
      } else if (!is1P) {
        const fist = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), new THREE.MeshStandardMaterial({ color: 0xe8be94 }));
        g.add(fist);
      }
      if (is1P && id !== 'fists') {
        const skin = new THREE.MeshStandardMaterial({ color: 0xe8be94 });
        const handR = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), skin); handR.position.set(0.02, -0.12, 0.12); g.add(handR);
        const handL = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 8), skin); handL.position.set(-0.06, -0.06, -0.16); g.add(handL);
      }
      g.add(muzzlePoint, ejectionPoint, laserPoint, backblastPoint, opticAnchor);
            return g;
    }

  function makeBldgTex(bg, lit1, lit2) {
    const c=document.createElement('canvas'); c.width=128; c.height=256;
    const g=c.getContext('2d'); g.fillStyle=bg; g.fillRect(0,0,128,256);
    for(let y=10;y<248;y+=16) for(let x=8;x<120;x+=18){ const r=Math.random(); g.fillStyle=r>0.42?(r>0.7?lit2:lit1):'#0f172a'; g.fillRect(x,y,11,9); }
    return new THREE.CanvasTexture(c);
  }
  const texs=[makeBldgTex('#1e293b','#fde68a','#bae6fd'),makeBldgTex('#27272a','#fca5a5','#fde047'),makeBldgTex('#172554','#38bdf8','#f8fafc'),makeBldgTex('#1f2937','#fcd34d','#a78bfa')];

  function makeBrickTex(base='#8c3b2b', alt='#732f22', mortar='#c9c0b1', rx=3, ry=2) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = mortar; g.fillRect(0, 0, 256, 256);
    const bh = 24, bw = 56, pad = 4;
    for (let row = 0; row * bh < 256; row++) {
      const off = (row % 2) * (bw / 2);
      for (let col = -1; col * bw < 256 + bw; col++) {
        g.fillStyle = ((row + col) % 3 === 0) ? alt : base;
        if (Math.random() < 0.18) g.fillStyle = '#64261b';
        g.fillRect(col * bw + off + pad * 0.5, row * bh + pad * 0.5, bw - pad, bh - pad);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    return t;
  }

  function makeAwningTex(colorA='#b91c1c', colorB='#fef3c7', stripes=8) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const g = c.getContext('2d');
    const sw = 256 / stripes;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = (i % 2 === 0) ? colorA : colorB;
      g.fillRect(i * sw, 0, sw + 1, 128);
    }
    g.fillStyle = 'rgba(0,0,0,0.22)';
    g.fillRect(0, 108, 256, 20);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  }

  function makeFacadeTex(wallHex='#cbd5e1', frameHex='#334155', winHex='#1e3a5f', litHex='#fde68a', cols=4, rows=6) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = wallHex; g.fillRect(0, 0, 256, 256);
    const cw = 256 / cols, rh = 256 / rows;
    for (let r = 0; r < rows; r++) {
      g.fillStyle = 'rgba(0,0,0,0.12)';
      g.fillRect(0, r * rh, 256, 4);
      for (let cl = 0; cl < cols; cl++) {
        const wx = cl * cw + cw * 0.16, wy = r * rh + rh * 0.18;
        const ww = cw * 0.68, wh = rh * 0.64;
        g.fillStyle = frameHex;
        g.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
        const lit = Math.random() < 0.24;
        g.fillStyle = lit ? litHex : winHex;
        g.fillRect(wx, wy, ww, wh);
        g.fillStyle = 'rgba(255,255,255,0.14)';
        g.fillRect(wx, wy, ww * 0.4, wh);
        g.fillStyle = frameHex;
        g.fillRect(wx + ww * 0.5 - 1, wy, 2, wh);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  function makeGarageMetalTex(base='#272640', rib='#1b1930', stripe='#7e22ce') {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 12) {
      g.fillStyle = rib; g.fillRect(x, 0, 4, 256);
    }
    g.fillStyle = stripe; g.fillRect(0, 198, 256, 18);
    g.fillStyle = '#0f172a'; g.fillRect(0, 216, 256, 40);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  function addBarredWindow(x, y, z, rotY, w=2.2, h=1.8, glowHex=0xfef3c7) {
    const wg = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w+0.28, h+0.28, 0.22), new THREE.MeshStandardMaterial({color:0x1e293b,roughness:0.6}));
    wg.add(frame);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color:glowHex}));
    glass.position.z = 0.12;
    wg.add(glass);
    const barMat = new THREE.MeshStandardMaterial({color:0x0f172a,metalness:0.7,roughness:0.4});
    for (let i = -2; i <= 2; i++) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, h+0.05, 6), barMat);
      bar.position.set(i * (w / 5), 0, 0.16);
      wg.add(bar);
    }
    const sill = new THREE.Mesh(new THREE.BoxGeometry(w+0.36, 0.12, 0.34), new THREE.MeshStandardMaterial({color:0x64748b}));
    sill.position.set(0, -h/2 - 0.1, 0.12);
    wg.add(sill);
    wg.position.set(x, y, z);
    wg.rotation.y = rotY;
    scene.add(wg);
  }

  function addPottedPlant(x, y, z) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, 0.52, 8), new THREE.MeshStandardMaterial({color:0x9a3412,roughness:0.8}));
    pot.position.set(x, y + 0.26, z); scene.add(pot);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.65, 6), new THREE.MeshStandardMaterial({color:0x5c3a21}));
    trunk.position.set(x, y + 0.72, z); scene.add(trunk);
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), new THREE.MeshStandardMaterial({color:0x15803d,roughness:0.85,flatShading:true}));
    bush.position.set(x, y + 1.18, z); scene.add(bush);
  }

  const cityFacadeMats = [
    new THREE.MeshStandardMaterial({ map: makeFacadeTex('#cbd5e1', '#1e293b', '#0c4a6e', '#fef08a', 4, 6), roughness: 0.55, metalness: 0.18 }),
    new THREE.MeshStandardMaterial({ map: makeFacadeTex('#e7e0d2', '#44403c', '#1e293b', '#fde68a', 4, 5), roughness: 0.78 }),
    new THREE.MeshStandardMaterial({ map: makeFacadeTex('#94a3b8', '#0f172a', '#164e63', '#bae6fd', 5, 7), roughness: 0.45, metalness: 0.28 }),
    new THREE.MeshStandardMaterial({ map: makeFacadeTex('#a86b56', '#3f2e28', '#1e293b', '#fed7aa', 4, 5), roughness: 0.82 })
  ];
  const roofDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.88 });
  const acUnitMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.5, metalness: 0.35 });

  function addOuterDistrict(){
    const roadMat=new THREE.MeshStandardMaterial({color:0x252c38,roughness:0.94});
    const lineMat=new THREE.MeshBasicMaterial({color:0x64748b,transparent:true,opacity:0.55});
    for(let p=-180;p<=180;p+=60){
      if(Math.abs(p)<90)continue;
      const roadA=new THREE.Mesh(new THREE.PlaneGeometry(12,340),roadMat); roadA.rotation.x=-Math.PI/2; roadA.position.set(p,0.025,0); scene.add(roadA);
      const roadB=new THREE.Mesh(new THREE.PlaneGeometry(340,12),roadMat); roadB.rotation.x=-Math.PI/2; roadB.position.set(0,0.026,p); scene.add(roadB);
      const stripeA=new THREE.Mesh(new THREE.PlaneGeometry(0.22,330),lineMat); stripeA.rotation.x=-Math.PI/2; stripeA.position.set(p,0.04,0); scene.add(stripeA);
      const stripeB=new THREE.Mesh(new THREE.PlaneGeometry(330,0.22),lineMat); stripeB.rotation.x=-Math.PI/2; stripeB.position.set(0,0.041,p); scene.add(stripeB);
    }
    // [Stage A] Outer district towers removed — roads only
  }

  function makeNoiseTex(baseHex, speckA, speckB, tileRepeat, size=128) {
    const c=document.createElement('canvas'); c.width=c.height=size;
    const g=c.getContext('2d'); g.fillStyle=baseHex; g.fillRect(0,0,size,size);
    for(let i=0;i<900;i++){
      g.fillStyle=Math.random()>0.5?speckA:speckB;
      g.fillRect(Math.random()*size,Math.random()*size,2,2);
    }
    const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(tileRepeat,tileRepeat);
    return t;
  }
  const asphaltTex = makeNoiseTex('#232934','#171b23','#313a4a',18);
  const concreteTex = makeNoiseTex('#6e7b8c','#5b6778','#8291a3',8);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1100, 640), new THREE.MeshLambertMaterial({map:asphaltTex}));
  ground.position.set(220, 0, 0);
  ground.rotation.x=-Math.PI/2; scene.add(ground);

  const mainRoadMat = new THREE.MeshStandardMaterial({color:0x1e2430,roughness:0.92,metalness:0.05});
  const edgeLineMat = new THREE.MeshBasicMaterial({color:0xe2e8f0,transparent:true,opacity:0.65});
  [0,96,-96].forEach(o=>{
    const rz=new THREE.Mesh(new THREE.PlaneGeometry(22,WORLD_HALF*2),mainRoadMat); rz.rotation.x=-Math.PI/2; rz.position.set(o,0.015,0); scene.add(rz);
    const rx=new THREE.Mesh(new THREE.PlaneGeometry(WORLD_HALF*2,22),mainRoadMat); rx.rotation.x=-Math.PI/2; rx.position.set(0,0.018,o); scene.add(rx);
    [-10.2,10.2].forEach(off=>{
      const ez=new THREE.Mesh(new THREE.PlaneGeometry(0.28,WORLD_HALF*2),edgeLineMat); ez.rotation.x=-Math.PI/2; ez.position.set(o+off,0.032,0); scene.add(ez);
      const ex=new THREE.Mesh(new THREE.PlaneGeometry(WORLD_HALF*2,0.28),edgeLineMat); ex.rotation.x=-Math.PI/2; ex.position.set(0,0.034,o+off); scene.add(ex);
    });
  });
  {
    const cwGeo = new THREE.PlaneGeometry(1.1, 3.2);
    cwGeo.rotateX(-Math.PI / 2);
    const cwMats = [];
    const _cwDummy = new THREE.Object3D();
    [[0,0],[96,0],[-96,0],[0,96],[0,-96]].forEach(([ix,iz])=>{
      for(let k=-8;k<=8;k+=2.4){
        _cwDummy.rotation.set(0,0,0); _cwDummy.position.set(ix+k,0.038,iz+13.5); _cwDummy.updateMatrix(); cwMats.push(_cwDummy.matrix.clone());
        _cwDummy.position.set(ix+k,0.038,iz-13.5); _cwDummy.updateMatrix(); cwMats.push(_cwDummy.matrix.clone());
        _cwDummy.rotation.set(0,Math.PI/2,0); _cwDummy.position.set(ix+13.5,0.038,iz+k); _cwDummy.updateMatrix(); cwMats.push(_cwDummy.matrix.clone());
        _cwDummy.position.set(ix-13.5,0.038,iz+k); _cwDummy.updateMatrix(); cwMats.push(_cwDummy.matrix.clone());
      }
    });
    const cwInst = new THREE.InstancedMesh(cwGeo, edgeLineMat, cwMats.length);
    cwMats.forEach((m,i)=>cwInst.setMatrixAt(i,m));
    cwInst.instanceMatrix.needsUpdate = true;
    scene.add(cwInst);
  }
  const oceanRing=new THREE.Mesh(new THREE.RingGeometry(480,760,48),new THREE.MeshBasicMaterial({color:0x0c4a6e,transparent:true,opacity:0.55})); oceanRing.position.set(220,-0.2,0);
  oceanRing.rotation.x=-Math.PI/2; oceanRing.position.y=-0.2; scene.add(oceanRing);
  addOuterDistrict();

  const dashMat=new THREE.MeshBasicMaterial({color:0xfacc15});
  {
    const dGeo = new THREE.PlaneGeometry(0.45, 5);
    dGeo.rotateX(-Math.PI / 2);
    const dMats = [];
    const _dDummy = new THREE.Object3D();
    for(let i=-200;i<=200;i+=12){ if(Math.abs(i)<12)continue; [0,96,-96].forEach(o=>{
      _dDummy.rotation.set(0,0,0); _dDummy.position.set(o,0.03,i); _dDummy.updateMatrix(); dMats.push(_dDummy.matrix.clone());
      _dDummy.rotation.set(0,Math.PI/2,0); _dDummy.position.set(i,0.03,o); _dDummy.updateMatrix(); dMats.push(_dDummy.matrix.clone());
    }); }
    const dInst = new THREE.InstancedMesh(dGeo, dashMat, dMats.length);
    dMats.forEach((m,i)=>dInst.setMatrixAt(i,m));
    dInst.instanceMatrix.needsUpdate = true;
    scene.add(dInst);
  }

  [[0,-WORLD_HALF,WORLD_HALF*2,4],[0,WORLD_HALF,WORLD_HALF*2,4],[-WORLD_HALF,0,4,WORLD_HALF*2]].forEach(([x,z,w,d])=>{
    const m=new THREE.Mesh(new THREE.BoxGeometry(w,4,d), new THREE.MeshLambertMaterial({color:0x334155})); m.position.set(x,2,z); scene.add(m); addCol(x,z,w,d,0,4.0);
  });

  const SHOP_POS={x:24,z:-26,doorX:24,doorZ:-17};
  const MOD_POS={x:-28,z:-26,doorX:-28,doorZ:-16};
  let shopRing=null, modRing=null;
  const wallWeaponMeshes = [], wallWeaponPositions = [];
  const armorStandMeshes = [], armorStandPositions = [];
  const SHOP_ARMOR_KEYS = ['civilian', 'police', 'military'];
  const ammoDisplayMeshes = [], ammoDisplayPositions = [], ammoGlowLights = [], ammoGlowDiscs = [];
  const SHOP_AMMO_KEYS = ['9mm', 'shotgun', 'sniper', '556'];
  const SHOP_ATTACH_KEYS = ['laser', 'light'];
  const PISTOL_ATTACHMENTS = {
    laser: { id: 'laser', name: 'Pistol Laser Sight', desc: 'Red laser beam mounted on the Glock 17 rail for improved accuracy and aiming.', price: 350, statLabel: 'Accuracy +35%' },
    light: { id: 'light', name: 'Pistol Tactical Light', desc: 'Powerful LED light on the lower rail that illuminates ahead at night.', price: 280, statLabel: 'Light +100%' }
  };
  const AMMO_CATALOG = {
    '9mm': {
      id: '9mm',
      name: '9mm Luger Ammo',
      desc: 'Fits: 9mm Pistol and SMG (+30 rounds)',
      weaponIds: ['pistol', 'smg'],
      price: 120,
      rounds: 30,
      color: 0xf59e0b,
      localX: -3.2,
      localZ: 0.1
    },
    'shotgun': {
      id: 'shotgun',
      name: '12 GA Shotgun Ammo',
      desc: 'Fits: Shotgun (+30 rounds)',
      weaponIds: ['shotgun'],
      price: 180,
      rounds: 30,
      color: 0xef4444,
      localX: -1.55,
      localZ: 0.1
    },
    'sniper': {
      id: 'sniper',
      name: '.308 Sniper Ammo',
      desc: 'Fits: Sniper Rifle (+30 rounds)',
      weaponIds: ['sniper'],
      price: 260,
      rounds: 30,
      color: 0x38bdf8,
      localX: -0.65,
      localZ: 0.1
    },
    '556': {
      id: '556',
      name: '5.56mm NATO Ammo',
      desc: 'Fits: Assault Rifle (+30 rounds)',
      weaponIds: ['rifle'],
      price: 220,
      rounds: 30,
      color: 0x84cc16,
      localX: 1.0,
      localZ: 0.1
    }
  };
  function createAmmoLabelTex(title, subtitle, roundsText, bgHex, stripeHex, textHex) {
      const c = document.createElement('canvas');
      c.width = 512; c.height = 256;
      const g = c.getContext('2d');
      g.fillStyle = bgHex;
      g.fillRect(0, 0, 512, 256);

      // Top & bottom tactical stripes
      g.fillStyle = stripeHex;
      g.fillRect(0, 0, 512, 34);
      g.fillRect(0, 214, 512, 42);

      // Border frame
      g.strokeStyle = 'rgba(255,255,255,0.22)';
      g.lineWidth = 6;
      g.strokeRect(12, 44, 488, 160);

      // Main caliber title
      g.fillStyle = textHex;
      g.font = 'bold 88px Inter, Arial, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(title, 256, 114);

      // Subtitle
      g.font = 'bold 30px Inter, Arial, sans-serif';
      g.fillStyle = 'rgba(255,255,255,0.88)';
      g.fillText(subtitle, 256, 174);

      // Bottom strip text
      g.fillStyle = '#0f172a';
      g.font = 'bold 24px Inter, Arial, sans-serif';
      g.fillText(roundsText, 256, 236);

      const tex = new THREE.CanvasTexture(c);
      tex.anisotropy = 4;
      return tex;
    }

    // Shared helper to track wireframe materials cleanly
    function makeStdMat(opts) {
      return new THREE.MeshStandardMaterial(opts);
    }

    // =========================================================================
    // 1. 9mm LUGER AMMO ASSET (Box + exposed 9mm brass cartridges)
    // =========================================================================
    function createAmmo9mm(THREE) {
      const group = new THREE.Group();
      group.name = 'Ammo_9mm_Asset';

      const matBox = makeStdMat({ color: 0x263244, roughness: 0.72, metalness: 0.08 });
      const matLabel = makeStdMat({
        map: createAmmoLabelTex('9mm', 'LUGER • FMJ', '50 ROUNDS • 115 GR', '#263244', '#f59e0b', '#fbbf24'),
        roughness: 0.6
      });
      const matBrass = makeStdMat({ color: 0xd4a84f, roughness: 0.32, metalness: 0.85 });
      const matCopper = makeStdMat({ color: 0xc2703d, roughness: 0.34, metalness: 0.82 });

      // Main compact cardboard box (0.28 x 0.12 x 0.16)
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.12, 0.16),
        [matBox, matBox, matLabel, matBox, matLabel, matLabel]
      );
      box.position.set(0, 0.06, 0);
      box.castShadow = true; box.receiveShadow = true;
      group.add(box);

      // Subtle rim band
      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.284, 0.018, 0.164), makeStdMat({ color: 0xf59e0b, roughness: 0.5 }));
      rim.position.set(0, 0.098, 0);
      group.add(rim);

      // 3 standalone 9mm brass cartridges displayed in front-right
      for (let i = 0; i < 3; i++) {
        const r = new THREE.Group();
        const casing = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.048, 12), matBrass);
        casing.position.y = 0.024; casing.castShadow = true; r.add(casing);
        const bullet = new THREE.Mesh(new THREE.SphereGeometry(0.0138, 12, 10), matCopper);
        bullet.scale.set(1, 1.35, 1); bullet.position.y = 0.052; bullet.castShadow = true; r.add(bullet);
        r.position.set(-0.08 + i * 0.042, 0, 0.135);
        group.add(r);
      }
      return group;
    }

    // =========================================================================
    // 2. 12-GAUGE SHOTGUN SHELLS ASSET (Box + red ribbed hull shells)
    // =========================================================================
    function createAmmoShotgun(THREE) {
      const group = new THREE.Group();
      group.name = 'Ammo_Shotgun_Asset';

      const matBox = makeStdMat({ color: 0x3b1f22, roughness: 0.74, metalness: 0.06 });
      const matLabel = makeStdMat({
        map: createAmmoLabelTex('12 GA', 'BUCKSHOT • 00', '25 SHELLS • 2 3/4"', '#4a1d1f', '#ef4444', '#fca5a5'),
        roughness: 0.62
      });
      const matRedHull = makeStdMat({ color: 0xdc2626, roughness: 0.45, metalness: 0.1 });
      const matBrass = makeStdMat({ color: 0xd8b058, roughness: 0.28, metalness: 0.88 });
      const matCrimp = makeStdMat({ color: 0x7f1d1d, roughness: 0.7 });

      // Taller chunky shotgun box (0.30 x 0.18 x 0.19)
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.30, 0.18, 0.19),
        [matBox, matBox, matLabel, matBox, matLabel, matLabel]
      );
      box.position.set(0, 0.09, 0);
      box.castShadow = true; box.receiveShadow = true;
      group.add(box);

      // 3 chunky red 12GA shotgun shells (brass base + red plastic hull)
      for (let i = 0; i < 3; i++) {
        const s = new THREE.Group();
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.023, 0.032, 14), matBrass);
        base.position.y = 0.016; base.castShadow = true; s.add(base);
        const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.0215, 0.0215, 0.078, 14), matRedHull);
        hull.position.y = 0.071; hull.castShadow = true; s.add(hull);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.021, 0.008, 14), matCrimp);
        cap.position.y = 0.112; s.add(cap);
        s.position.set(-0.075 + i * 0.056, 0, 0.155);
        group.add(s);
      }
      return group;
    }

    // =========================================================================
    // 3. SNIPER .308 / .338 PRECISION AMMO ASSET (Heavy case + long rounds)
    // =========================================================================
    function createAmmoSniper(THREE) {
      const group = new THREE.Group();
      group.name = 'Ammo_Sniper_Asset';

      const matCase = makeStdMat({ color: 0x2a2f33, roughness: 0.58, metalness: 0.25 });
      const matLabel = makeStdMat({
        map: createAmmoLabelTex('.308', 'MATCH • SNIPER', '20 ROUNDS • 175 GR HPBT', '#272b2f', '#38bdf8', '#7dd3fc'),
        roughness: 0.52
      });
      const matBrass = makeStdMat({ color: 0xd4a84f, roughness: 0.28, metalness: 0.88 });
      const matTip = makeStdMat({ color: 0xc2703d, roughness: 0.3, metalness: 0.85 });
      const matLatch = makeStdMat({ color: 0x111827, roughness: 0.4, metalness: 0.5 });

      // Wide reinforced sniper ammo box (0.34 x 0.15 x 0.21)
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, 0.15, 0.21),
        [matCase, matCase, matLabel, matCase, matLabel, matLabel]
      );
      box.position.set(0, 0.075, 0);
      box.castShadow = true; box.receiveShadow = true;
      group.add(box);

      // Polymer corner latches
      [-0.10, 0.10].forEach(lx => {
        const l = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.055, 0.02), matLatch);
        l.position.set(lx, 0.105, 0.108); group.add(l);
      });

      // 2 long high-caliber sniper rounds lying/standing cleanly in front
      for (let i = 0; i < 2; i++) {
        const r = new THREE.Group();
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.095, 14), matBrass);
        body.position.y = 0.0475; body.castShadow = true; r.add(body);
        const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.017, 0.022, 14), matBrass);
        neck.position.y = 0.106; r.add(neck);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.055, 14), matTip);
        tip.position.y = 0.144; tip.castShadow = true; r.add(tip);
        r.position.set(-0.045 + i * 0.068, 0, 0.165);
        group.add(r);
      }
      return group;
    }

    // =========================================================================
    // 4. 5.56x45mm NATO RIFLE AMMO ASSET (Olive tactical box + rifle rounds)
    // =========================================================================
    function createAmmo556(THREE) {
      const group = new THREE.Group();
      group.name = 'Ammo_556_Asset';

      const matOlive = makeStdMat({ color: 0x4b583a, roughness: 0.72, metalness: 0.18 });
      const matLabel = makeStdMat({
        map: createAmmoLabelTex('5.56', 'NATO • M855 GREEN', '30 ROUNDS • FMJ', '#455235', '#84cc16', '#d9f99d'),
        roughness: 0.58
      });
      const matBrass = makeStdMat({ color: 0xd4a84f, roughness: 0.30, metalness: 0.86 });
      const matCopper = makeStdMat({ color: 0xc2703d, roughness: 0.32, metalness: 0.84 });
      const matGreenTip = makeStdMat({ color: 0x65a30d, roughness: 0.4 });

      // Military olive ammo carton / metal-style mini-can (0.31 x 0.17 x 0.17)
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.31, 0.17, 0.17),
        [matOlive, matOlive, matLabel, matOlive, matLabel, matLabel]
      );
      box.position.set(0, 0.085, 0);
      box.castShadow = true; box.receiveShadow = true;
      group.add(box);

      // Top carry handle lip
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.018, 0.025), makeStdMat({ color: 0x2f3626, roughness: 0.5, metalness: 0.4 }));
      handle.position.set(0, 0.178, 0);
      group.add(handle);

      // 3 crisp 5.56mm rifle cartridges (with signature green M855 tips!)
      for (let i = 0; i < 3; i++) {
        const r = new THREE.Group();
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.013, 0.072, 12), matBrass);
        body.position.y = 0.036; body.castShadow = true; r.add(body);
        const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.016, 12), matBrass);
        neck.position.y = 0.080; r.add(neck);
        const bullet = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.036, 12), matCopper);
        bullet.position.y = 0.106; bullet.castShadow = true; r.add(bullet);
        const gTip = new THREE.Mesh(new THREE.ConeGeometry(0.0045, 0.014, 10), matGreenTip);
        gTip.position.y = 0.118; r.add(gTip);
        r.position.set(-0.07 + i * 0.046, 0, 0.145);
        group.add(r);
      }
      return group;
    }
  function buyAmmoPack(ammoKey) {
    const pack = AMMO_CATALOG[ammoKey];
    if (!pack) return false;
    if (state.cash < pack.price) {
      setWallMsg(`Not enough cash for ammo! Need $${(pack.price - state.cash).toLocaleString()} more`, 'err');
      return false;
    }
    const targets = WEAPONS.filter(w => pack.weaponIds.includes(w.id));
    if (!targets.length) return false;
    state.cash -= pack.price;
    targets.forEach(w => { w.reserve += pack.rounds; });
    saveProgress();
    AudioSys.chime();
    updateHud();
    if (typeof showToast === 'function') {
      showToast(`+${pack.rounds} ${pack.name}`);
    }
    return true;
  }

  function makeSignTex(title,bg,bc){ const sc=document.createElement('canvas');sc.width=256;sc.height=64;const s=sc.getContext('2d');s.fillStyle=bg;s.fillRect(0,0,256,64);s.strokeStyle=bc;s.lineWidth=6;s.strokeRect(3,3,250,58);s.fillStyle='#fff';s.font='bold 26px Orbitron, sans-serif';s.textAlign='center';s.textBaseline='middle';s.fillText(title,128,33);return new THREE.CanvasTexture(sc); }
  function addStreetLamp(x,z){
    const p=new THREE.Mesh(new THREE.CylinderGeometry(0.11,0.17,6.6,8),new THREE.MeshStandardMaterial({color:0x334155,metalness:0.5,roughness:0.4}));
    p.position.set(x,3.3,z); scene.add(p);
    const arm=new THREE.Mesh(new THREE.BoxGeometry(1.1,0.12,0.14),new THREE.MeshStandardMaterial({color:0x475569}));
    arm.position.set(x+0.45,6.55,z); scene.add(arm);
    const b=new THREE.Mesh(new THREE.SphereGeometry(0.28,8,8),new THREE.MeshBasicMaterial({color:0xfef08a}));
    b.position.set(x+0.92,6.42,z); scene.add(b); lampBulbs.push(b);
    const cone=new THREE.Mesh(new THREE.ConeGeometry(3.2,6.4,10,1,true),new THREE.MeshBasicMaterial({color:0xfef08a,transparent:true,opacity:0.08,side:THREE.DoubleSide,depthWrite:false}));
    cone.position.set(x+0.92,3.2,z); cone.visible=state.timeMode>0; scene.add(cone); lampCones.push(cone);
    addCol(x, z, 0.44, 0.44, 0, 6.6);
  }
  function addPalmTree(x,z){
    const g=new THREE.Group(); g.position.set(x,0,z);
    const trunkMat=new THREE.MeshLambertMaterial({color:0x7c4a21});
    const frondMat=new THREE.MeshLambertMaterial({color:0x15803d,side:THREE.DoubleSide});
    let tx=0, ty=0, tilt=(Math.random()-0.5)*0.16;
    for(let i=0;i<5;i++){
      const seg=new THREE.Mesh(new THREE.CylinderGeometry(0.22-i*0.025,0.28-i*0.025,1.45,7),trunkMat);
      seg.position.set(tx,ty+0.7,0); seg.rotation.z=tilt; g.add(seg);
      tx-=Math.sin(tilt)*1.25; ty+=1.28;
    }
    for(let f=0;f<6;f++){
      const a=(f/6)*Math.PI*2;
      const frond=new THREE.Mesh(new THREE.BoxGeometry(0.55,0.08,3.1),frondMat);
      frond.position.set(tx+Math.sin(a)*1.35,ty-0.1,Math.cos(a)*1.35);
      frond.rotation.y=a; frond.rotation.x=0.45; g.add(frond);
    }
    scene.add(g);
    addCol(x, z, 0.62, 0.62, 0, 6.5);
  }

  function buildAmmuNationInterior() {
    const x=SHOP_POS.x, z=SHOP_POS.z, w=15, d=12, h=7.5;
    addInteriorZone(x, z, w, d, 'Gun Shop');
    const fl=new THREE.Mesh(new THREE.PlaneGeometry(w,d), new THREE.MeshStandardMaterial({color:0x27303f,roughness:0.5}));
    fl.rotation.x=-Math.PI/2; fl.position.set(x,0.25,z); scene.add(fl);
    const brickTex = makeBrickTex('#8f3426', '#72281c', '#d1c7b7', 3, 2);
    const brickMat = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.88 });
    const trimWood = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.72 });
    const back=new THREE.Mesh(new THREE.BoxGeometry(w,h,0.65),brickMat); back.position.set(x,h/2,z-d/2); scene.add(back); addCol(x,z-d/2,w,0.8,0,h);
    const left=new THREE.Mesh(new THREE.BoxGeometry(0.65,h,d),brickMat); left.position.set(x-w/2,h/2,z); scene.add(left); addCol(x-w/2,z,0.8,d,0,h);
    const right=new THREE.Mesh(new THREE.BoxGeometry(0.65,h,d),brickMat); right.position.set(x+w/2,h/2,z); scene.add(right); addCol(x+w/2,z,0.8,d,0,h);
    [-w/2+1.6, w/2-1.6].forEach(px => {
      const p=new THREE.Mesh(new THREE.BoxGeometry(3.2,h,0.72), brickMat);
      p.position.set(x+px,h/2,z+d/2); scene.add(p);
    });
    [[-w/2, -d/2], [w/2, -d/2], [-w/2, d/2], [w/2, d/2]].forEach(([cx, cz]) => {
      const col=new THREE.Mesh(new THREE.BoxGeometry(0.55,h+0.4,0.55), trimWood);
      col.position.set(x+cx,h/2,z+cz); scene.add(col);
    });
    const roof=new THREE.Mesh(new THREE.BoxGeometry(w+1.2,0.85,d+1.2), new THREE.MeshStandardMaterial({color:0x5c1d18,roughness:0.78}));
    roof.position.set(x,h,z); scene.add(roof);
    const parapet=new THREE.Mesh(new THREE.BoxGeometry(w+0.8,0.55,d+0.8), trimWood);
    parapet.position.set(x,h+0.6,z); scene.add(parapet);
    const roofAc=new THREE.Mesh(new THREE.BoxGeometry(2.2,1.2,1.8), acUnitMat);
    roofAc.position.set(x-3.8,h+1.2,z-2.2); scene.add(roofAc);
    const roofVent=new THREE.Mesh(new THREE.CylinderGeometry(0.28,0.34,1.6,8), new THREE.MeshStandardMaterial({color:0x475569}));
    roofVent.position.set(x+4.2,h+1.4,z-1.5); scene.add(roofVent);
    const awningMat = new THREE.MeshStandardMaterial({ map: makeAwningTex('#b91c1c', '#fef3c7', 10), roughness: 0.72, side: THREE.DoubleSide });
    const awning = new THREE.Mesh(new THREE.BoxGeometry(w-0.4, 0.16, 2.8), awningMat);
    awning.position.set(x, 4.45, z+d/2+1.25); awning.rotation.x = 0.28; scene.add(awning);
    addBarredWindow(x-w/2-0.34, 3.6, z-1.5, -Math.PI/2, 2.6, 1.9, 0xfef08a);
    addBarredWindow(x-w/2-0.34, 3.6, z+2.6, -Math.PI/2, 2.6, 1.9, 0xfef08a);
    addBarredWindow(x+w/2+0.34, 3.6, z-1.5,  Math.PI/2, 2.6, 1.9, 0xfef08a);
    addBarredWindow(x+w/2+0.34, 3.6, z+2.6,  Math.PI/2, 2.6, 1.9, 0xfef08a);
    addBarredWindow(x-4.0, 3.8, z-d/2-0.34, Math.PI, 2.8, 1.8, 0xfef08a);
    addBarredWindow(x+4.0, 3.8, z-d/2-0.34, Math.PI, 2.8, 1.8, 0xfef08a);
    const backDoor=new THREE.Mesh(new THREE.BoxGeometry(1.8,3.0,0.18), new THREE.MeshStandardMaterial({color:0x7f1d1d,metalness:0.35,roughness:0.6}));
    backDoor.position.set(x, 1.5, z-d/2-0.34); scene.add(backDoor);
    addPottedPlant(x-2.4, 0, z+d/2+0.9);
    addPottedPlant(x+2.4, 0, z+d/2+0.9);

    const board=new THREE.Mesh(new THREE.BoxGeometry(12.6, 4.3, 0.25), new THREE.MeshStandardMaterial({color:0x3f2512,roughness:0.8}));
    board.position.set(x, 3.6, z-d/2+0.42); scene.add(board);

    const shopLight = new THREE.PointLight(0xfffbeb, 2.5, 20); window._shopLight = shopLight;
    shopLight.position.set(x, 5.2, z-d/2+3.0); scene.add(shopLight);

    const FRAME_W = 1.88, FRAME_H = 1.38;
    const TARGET_W = 1.48, TARGET_H = 0.92;
    SHOP_WEAPONS_IDX.forEach((wpIdx, slot) => {
      const wp = WEAPONS[wpIdx];
      const wx = x - 5.25 + slot * 2.1, wy = 3.6, wz = z - d/2 + 0.72;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(FRAME_W, FRAME_H, 0.1), new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.55, roughness: 0.3 }));
      frame.position.set(wx, wy, wz - 0.16); scene.add(frame);
      const backing = new THREE.Mesh(new THREE.PlaneGeometry(FRAME_W - 0.14, FRAME_H - 0.14), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 }));
      backing.position.set(wx, wy, wz - 0.105); scene.add(backing);

      const pivot = new THREE.Group();
      const wm = buildWeaponMesh(wp, false);
      wm.rotation.y = Math.PI / 2;
      wm.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(wm);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const scaleX = size.x > 0.001 ? TARGET_W / size.x : 1;
      const scaleY = size.y > 0.001 ? TARGET_H / size.y : 1;
      const normScale = Math.min(scaleX, scaleY);
      wm.scale.setScalar(normScale);
      wm.position.set(-center.x * normScale, -center.y * normScale, -center.z * normScale);
      pivot.add(wm);
      pivot.position.set(wx, wy, wz + 0.14);
      scene.add(pivot);

      wallWeaponMeshes.push(pivot);
      wallWeaponPositions.push({ x: wx, y: wy, z: wz + 0.14 });
    });

    const counter=new THREE.Mesh(new THREE.BoxGeometry(9.0,1.25,1.2), new THREE.MeshStandardMaterial({color:0x4a2c16,roughness:0.6}));
    counter.position.set(x,0.85,z-0.6); scene.add(counter); addCol(x,z-0.6,9.0,1.2,0,1.35);
    const glassTop=new THREE.Mesh(new THREE.BoxGeometry(8.8,0.12,1.15), new THREE.MeshStandardMaterial({color:0xbae6fd,transparent:true,opacity:0.45}));
    glassTop.position.set(x,1.52,z-0.6); scene.add(glassTop);

    const keeper=createPersonMesh(0x991b1b,'keeper'); keeper.position.set(x,0.25,z-2.3); scene.add(keeper);

    const sign=new THREE.Mesh(new THREE.PlaneGeometry(12,2.7), new THREE.MeshBasicMaterial({map:makeSignTex('AMMU-NATION','#991b1b','#f59e0b')}));
    sign.position.set(x,h+1.4,z+d/2+0.1); scene.add(sign);
    shopRing=new THREE.Mesh(new THREE.RingGeometry(1.8,2.5,32), new THREE.MeshBasicMaterial({color:0xef4444,side:THREE.DoubleSide}));
    shopRing.rotation.x=-Math.PI/2; shopRing.position.set(x,0.28,SHOP_POS.doorZ); scene.add(shopRing);
    const beacon=new THREE.Mesh(new THREE.CylinderGeometry(0.18,0.9,22,12,1,true), new THREE.MeshBasicMaterial({color:0xef4444,transparent:true,opacity:0.2,side:THREE.DoubleSide}));
    beacon.position.set(x,11,SHOP_POS.doorZ); scene.add(beacon);
  }


