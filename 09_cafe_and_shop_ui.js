  // =========================================================================
  // 8. WALL GUN SHOP
  // =========================================================================
  function isNearCashRegister() {
    if (!cafeCashRegisterRef) return false;
    const p = getCafeWorldPos(CAFE_REGISTER_LOCAL.x, 0, CAFE_REGISTER_LOCAL.z);
    return Math.hypot(p.x - state.x, p.z - state.z) < 3.8 && Math.abs(state.y - 0.22) < 2.2;
  }
  let _regToastTimer = null;
  function setCashRegMsg(msg, isWarn = false) {
    const el = $('regMiniToast');
    if (!el || !msg) return;
    el.textContent = msg;
    el.classList.toggle('warn', Boolean(isWarn));
    el.classList.add('show');
    clearTimeout(_regToastTimer);
    _regToastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }
  function _setHudVisibleForRegister(visible) {
    const v = visible ? 'visible' : 'hidden';
    const pe = visible ? 'auto' : 'none';
    const lz = $('lookZone');
    if (lz) { lz.style.visibility = v; lz.style.pointerEvents = pe; }
    ['topLeftHud','topRightHud','locPill','weaponTray','btnCamTop','joystickZone','contextStack','vhContextLayer'].forEach(id => {
      const el = $(id);
      if (el) el.style.visibility = v;
    });
    setOnFootControlsVisible(visible);
  }
  function updateCashRegisterUI() {
    const pocket = Math.round(state.regPocket || 0);
    const regState = cafeCashRegisterRef ? cafeCashRegisterRef.getState() : { total: 0, open: false };
    const pEl = $('crPocket'); if (pEl) pEl.textContent = `$${pocket}`;
    const dBtn = $('crDrawerBtn'); if (dBtn) dBtn.textContent = regState.open ? 'Drawer: Open' : 'Drawer: Closed';
    const mBadge = $('crModeBadge');
    if (mBadge) mBadge.style.display = state.regDepositMode ? 'inline-flex' : 'none';
    if (cafeCashRegisterRef && cafeCashRegisterRef.setDepositModeVisual) {
      cafeCashRegisterRef.setDepositModeVisual(Boolean(state.regDepositMode));
    }
    const pill = $('regSessionPill');
    const pillTxt = $('regPillText');
    if (pill && pillTxt) {
      const showPill = !state.inCashRegister && pocket > 0;
      pill.classList.toggle('show', showPill);
      if (showPill) {
        pillTxt.innerHTML = `<span style="color:#38bdf8;">Pocket for register: $${pocket}</span>`;
      }
    }
  }
  function resetRegSession() {
    state.regPocket = 0;
    state.regSessionTaken = 0;
    state.regSessionAdded = 0;
    setCashRegMsg('Wallet reset', false);
    updateCashRegisterUI();
  }
  function openCashRegister() {
    if (!cafeCashRegisterRef) return;
    if (!canAccessCafeRegister()) {
      showToast('You do not have access to the register! Start a shift first.');
      return;
    }
    if (document.pointerLockElement) document.exitPointerLock();
    if (state.inVehicle) exitVehicle();
    hideTargetInfo();
    state.regPrevCamMode = state.cameraMode;
    state.cameraMode = '1P';
    state.inCashRegister = true;
    state.aiming = false;
    vmGroup.visible = false;
    playerGroup.visible = false;
    gpsArrow.visible = false;
    if (cafeWorker && cafeWorker.mesh) cafeWorker.mesh.visible = false;
    $('sniperScope').style.display = 'none';
    $('crosshair').style.display = 'none';
    _setHudVisibleForRegister(false);
    $('regMiniHud').classList.add('open');
    updateCashRegisterUI();
  }
  function closeCashRegister() {
    state.inCashRegister = false;
    state.regDepositMode = false;
    if (state.regPrevCamMode) state.cameraMode = state.regPrevCamMode;
    hideTargetInfo();
    if (cafeWorker && cafeWorker.mesh && !cafeWorker.dead && cafeWorker.mode !== 'GONE') cafeWorker.mesh.visible = true;
    _setHudVisibleForRegister(true);
    $('regMiniHud').classList.remove('open');
    const rt = $('regMiniToast'); if (rt) rt.classList.remove('show');
    clearTimeout(_regToastTimer);
    updateCrosshair();
    updateHud();
    updateCashRegisterUI();
  }
  function isNearEspresso() {
    const p = getCafeWorldPos(-1.6, 0, -3.25);
    return Math.hypot(p.x - state.x, p.z - state.z) < 3.4;
  }
  function isNearCafeCustomer() {
    const waiting = npcs.filter(n => !n.dead && n.state === 'CAFE_VISIT' && n._cafeStep === 3);
    if (!waiting.length) return null;
    const direct = waiting.find(n => Math.hypot(n.x - state.x, n.z - state.z) < 4.2);
    if (direct) return direct;
    const behindCounter = getCafeWorldPos(-1.8, 0, -2.0);
    if (Math.hypot(behindCounter.x - state.x, behindCounter.z - state.z) < 3.2) return waiting[0];
    return null;
  }
  function clearHeldCoffee() {
    while (coffee3pHolder.children.length) coffee3pHolder.remove(coffee3pHolder.children[0]);
    while (coffee1pHolder.children.length) coffee1pHolder.remove(coffee1pHolder.children[0]);
    coffee3pHolder.visible = false;
    coffee1pHolder.visible = false;
    coffee3pHolder.userData.cupRef = null;
    coffee1pHolder.userData.cupRef = null;
    state.heldCoffee = null;
    state.heldDonut = null;
    state.heldTray = [];
    state.coffeeDrinkAnim = 0;
    if (wp3pMesh) wp3pMesh.visible = true;
    if (wp1pMesh) wp1pMesh.visible = true;
    syncCoffeeControlsUI();
  }
  function _cafeItemKey(it) {
    if (!it) return '';
    return it.kind === 'coffee' ? ('coffee:' + it.drinkIdx) : ('donut:' + (it.flavor || 'strawberry'));
  }
  function formatCafeItemsHe(items) {
    if (!items || !items.length) return '';
    const counts = new Map();
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const k = _cafeItemKey(it);
      if (!counts.has(k)) counts.set(k, { name: it.name, count: 0 });
      counts.get(k).count++;
    }
    const parts = [];
    counts.forEach(v => {
      parts.push(v.count > 1 ? `${v.count}× ${v.name}` : v.name);
    });
    if (parts.length === 1) return parts[0];
    if (parts.length === 2) return parts[0] + ' and ' + parts[1];
    return parts.slice(0, -1).join(', ') + ', and ' + parts[parts.length - 1];
  }
  function _makeCafeItemMesh(it, isTray, is1P) {
    if (it.kind === 'coffee' && cafeEspressoRef && cafeEspressoRef.makeCup) {
      const dr = ESPRESSO_DRINKS[it.drinkIdx] || ESPRESSO_DRINKS[0];
      const c = cafeEspressoRef.makeCup(dr.lid, dr.sleeve);
      const sc = isTray ? (is1P ? 1.0 : 0.92) : (is1P ? 1.45 : 1.25);
      c.group.scale.set(sc, sc, sc);
      return { group: c.group, ref: c };
    }
    if (it.kind === 'donut' && cafeDonutRef && cafeDonutRef.makeDonut) {
      const d = cafeDonutRef.makeDonut(it.flavor || 'strawberry');
      const sc = isTray ? (is1P ? 0.48 : 0.44) : (is1P ? 0.68 : 0.55);
      d.group.scale.set(sc, sc, sc);
      return { group: d.group, ref: d };
    }
    return null;
  }
  function makeCafeTrayMesh(items, is1P = false) {
    const trayGroup = new THREE.Group();
    const count = items.length;
    const tw = count >= 3 ? 0.52 : 0.40;
    const td = 0.24;
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.55, metalness: 0.12 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.45, metalness: 0.18 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(tw, 0.018, td), baseMat);
    trayGroup.add(base);
    const frontRim = new THREE.Mesh(new THREE.BoxGeometry(tw, 0.032, 0.016), rimMat);
    frontRim.position.set(0, 0.014, td * 0.5 - 0.008);
    const backRim = frontRim.clone(); backRim.position.z = -td * 0.5 + 0.008;
    const leftRim = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.032, td), rimMat);
    leftRim.position.set(-tw * 0.5 + 0.008, 0.014, 0);
    const rightRim = leftRim.clone(); rightRim.position.x = tw * 0.5 - 0.008;
    trayGroup.add(frontRim, backRim, leftRim, rightRim);

    const spacing = count === 2 ? 0.17 : (count >= 3 ? 0.155 : 0);
    for (let i = 0; i < count; i++) {
      const it = items[i];
      const built = _makeCafeItemMesh(it, true, is1P);
      if (!built) continue;
      const ox = (i - (count - 1) * 0.5) * spacing;
      built.group.position.set(ox, it.kind === 'coffee' ? 0.01 : 0.032, 0);
      if (it.kind === 'donut') built.group.rotation.set(0.18, i * 0.5, 0);
      trayGroup.add(built.group);
    }
    return trayGroup;
  }
  function rebuildHeldCafeVisuals() {
    while (coffee3pHolder.children.length) coffee3pHolder.remove(coffee3pHolder.children[0]);
    while (coffee1pHolder.children.length) coffee1pHolder.remove(coffee1pHolder.children[0]);
    coffee3pHolder.userData.cupRef = null;
    coffee1pHolder.userData.cupRef = null;
    const tray = state.heldTray || [];
    if (!tray.length) {
      coffee3pHolder.visible = false;
      coffee1pHolder.visible = false;
      state.heldCoffee = null;
      state.heldDonut = null;
      if (wp3pMesh) wp3pMesh.visible = true;
      if (wp1pMesh) wp1pMesh.visible = true;
      syncCoffeeControlsUI();
      return;
    }
    if (tray.length === 1) {
      const it = tray[0];
      const m3 = _makeCafeItemMesh(it, false, false);
      const m1 = _makeCafeItemMesh(it, false, true);
      if (m3) {
        if (it.kind === 'coffee') m3.group.rotation.set(0.18, 0, 0);
        else m3.group.rotation.set(0.32, 0.25, 0);
        coffee3pHolder.add(m3.group);
        if (it.kind === 'coffee') coffee3pHolder.userData.cupRef = m3.ref;
      }
      if (m1) {
        if (it.kind === 'coffee') m1.group.rotation.set(0.12, -0.35, 0);
        else m1.group.rotation.set(0.55, -0.35, 0.12);
        coffee1pHolder.add(m1.group);
        if (it.kind === 'coffee') coffee1pHolder.userData.cupRef = m1.ref;
      }
    } else {
      const t3 = makeCafeTrayMesh(tray, false);
      t3.rotation.set(0.12, 0, 0);
      coffee3pHolder.add(t3);
      const t1 = makeCafeTrayMesh(tray, true);
      t1.rotation.set(0.16, -0.25, 0);
      coffee1pHolder.add(t1);
    }
    coffee3pHolder.visible = true;
    coffee1pHolder.visible = (state.cameraMode === '1P');
    if (wp3pMesh) wp3pMesh.visible = false;
    if (wp1pMesh) wp1pMesh.visible = false;
    const lastCoffee = tray.slice().reverse().find(x => x.kind === 'coffee');
    const lastDonut = tray.slice().reverse().find(x => x.kind === 'donut');
    state.heldCoffee = lastCoffee ? { drinkIdx: lastCoffee.drinkIdx, drink: ESPRESSO_DRINKS[lastCoffee.drinkIdx] } : null;
    state.heldDonut = lastDonut ? { idx: lastDonut.idx || 0, donut: cafeDonutsWorld[lastDonut.idx || 0] || { flavor: lastDonut.flavor, name: lastDonut.name, price: lastDonut.price } } : null;
    state.coffeeDrinkAnim = 0;
    syncCoffeeControlsUI();
  }
  function givePlayerCoffee(drinkIdx) {
    if (!cafeEspressoRef || !cafeEspressoRef.makeCup) return;
    if (!state.heldTray) state.heldTray = [];
    if (state.heldTray.length >= 3) {
      showToast('Tray is full! You can carry up to 3 items.');
      return;
    }
    const dr = ESPRESSO_DRINKS[drinkIdx];
    state.heldTray.push({ kind: 'coffee', drinkIdx, name: dr.name, price: dr.price });
    rebuildHeldCafeVisuals();
    const sum = formatCafeItemsHe(state.heldTray);
    showToast(state.heldTray.length > 1 ? `Added to tray: ${dr.name} (${state.heldTray.length}/3: ${sum})` : `Picked up ${dr.name}!`);
  }
  function givePlayerDonut(donutIdx) {
    if (state.cafeJob && state.cafeJob.donutsEmpty) {
      showToast('The donut display case is empty! Order more donuts first.');
      return;
    }
    if (!cafeDonutRef || !cafeDonutRef.makeDonut || !cafeDonutsWorld.length) return;
    if (!state.heldTray) state.heldTray = [];
    if (state.heldTray.length >= 3) {
      showToast('Tray is full! You can carry up to 3 items.');
      return;
    }
    const idx = Math.max(0, Math.min(cafeDonutsWorld.length - 1, donutIdx || 0));
    const dn = cafeDonutsWorld[idx];
    state.heldTray.push({ kind: 'donut', idx, flavor: dn.flavor || 'strawberry', name: dn.name, price: dn.price });
    rebuildHeldCafeVisuals();
    closeEspressoShop();
    const sum = formatCafeItemsHe(state.heldTray);
    showToast(state.heldTray.length > 1 ? `Added to tray: ${dn.name} (${state.heldTray.length}/3: ${sum})` : `Picked up ${dn.name}!`);
  }
  function startDrinkCoffee() {
    if ((!state.heldCoffee && !state.heldDonut) || state.coffeeDrinkAnim > 0) return;
    const _alreadyPaid = (state.heldCoffee && state.heldCoffee._paid) || (state.heldDonut && state.heldDonut._paid);
    if (!_alreadyPaid && typeof isCafeShiftActive === 'function' && isCafeShiftActive()) {
      const basePrice = (state.heldCoffee && state.heldCoffee.drink)
        ? (state.heldCoffee.drink.price || 12)
        : ((state.heldDonut && state.heldDonut.donut) ? (state.heldDonut.donut.price || 8) : 10);
      const discCost = Math.round(basePrice * 0.5);
      state.cash = Math.max(0, (state.cash || 0) - discCost);
      saveProgress();
      updateHud();
      showToast(`50% employee discount: paid $${discCost} out of pocket.`);
    }
    state.coffeeDrinkAnim = 0.01;
    AudioSys.hit();
  }
  const CAFE_CUSTOMER_ORDERS = [
    { kind: 'coffee', drinkIdx: 0, name: 'Matcha Latte', price: 18 },
    { kind: 'coffee', drinkIdx: 1, name: 'Golden Espresso', price: 12 },
    { kind: 'coffee', drinkIdx: 2, name: 'Strong Cappuccino', price: 15 },
    { kind: 'donut', flavor: 'strawberry', name: 'Strawberry Donut', price: 8 },
    { kind: 'donut', flavor: 'chocolate', name: 'Chocolate Donut', price: 8 }
  ];
  let activeHandover = null;
  let _autoHandoverTimer = 0;

  function generateCustomerOrder() {
    const r = Math.random();
    const count = r < 0.65 ? 1 : (r < 0.92 ? 2 : 3);
    const items = [];
    let totalPrice = 0;
    for (let i = 0; i < count; i++) {
      const pick = CAFE_CUSTOMER_ORDERS[Math.floor(Math.random() * CAFE_CUSTOMER_ORDERS.length)];
      items.push({ ...pick });
      totalPrice += pick.price;
    }
    const first = items[0];
    return {
      items,
      name: formatCafeItemsHe(items),
      price: totalPrice,
      kind: count === 1 ? first.kind : 'tray',
      drinkIdx: count === 1 ? first.drinkIdx : undefined,
      flavor: count === 1 ? first.flavor : undefined
    };
  }

  function ensureCustomerOrder(cust) {
    if (!cust) return null;
    if (!cust._cafeOrder) {
      cust._cafeOrder = generateCustomerOrder();
    }
    return cust._cafeOrder;
  }

  function openCustomerOrderChat(cust) {
    if (!cust || cust.dead) return;
    const order = ensureCustomerOrder(cust);
    activeNpc = null;
    if (document.pointerLockElement) document.exitPointerLock();
    hideTargetInfo();
    state.activeModal = 'npc';
    $('npcName').textContent = (cust.tpl && cust.tpl.name) ? cust.tpl.name : 'Customer';
    $('npcRole').textContent = 'Cafe Order';
    $('npcLog').innerHTML = '';
    const chatRow = $('npcInput') ? $('npcInput').closest('.chat-row') : null;
    if (chatRow) chatRow.style.display = 'none';
    _appendCafeMsg(`Hi, I'd like a ${order.name}`, 'npc');
    _setCafeChoices([
      {
        label: 'Got it, bro',
        cls: 'accent',
        onClick: () => {
          cust._orderAccepted = true;
          cust._lastOrderMsg = `Hi, I'd like a ${order.name}`;
          closeModals();
          if (typeof AudioSys !== 'undefined') AudioSys.chime();
          showToast(`Order accepted! Prepare ${order.name} and bring it to the customer.`);
        }
      },
      {
        label: 'We are out',
        cls: 'muted',
        onClick: () => {
          _appendCafeMsg('Too bad... alright, thanks anyway.', 'npc');
          cust._orderAccepted = false;
          cust._cafeOrder = null;
          cust._lastOrderMsg = null;
          cust._cafeStep = 4; // disappointed — exit café
          cust._cafeCd = 28 + Math.random() * 15;
          cust._postCoffeeMode = 'PATROL';
          closeModals();
          showToast('Told the customer it is out of stock and they left.');
        }
      }
    ]);
    $('npcModal').classList.add('open');
  }

  function _getCafeRepeatCooldown() {
    const _isShiftNow = Boolean(state.cafeJob && (state.cafeJob.stage === 'training' || state.cafeJob.stage === 'employed'));
    return _isShiftNow ? (32 + Math.random() * 18) : (48 + Math.random() * 24);
  }

  function _assignCafeLocationSwap(servedNpc) {
    if (!servedNpc) return;
    const cafeSpot = getCafeWorldPos(1.5, 0, 7.6);
    const cafeX = cafeSpot.x, cafeZ = cafeSpot.z;
    const eligible = [];
    const fallbackEligible = [];
    for (let i = 0; i < npcs.length; i++) {
      const c = npcs[i];
      if (!c || c === servedNpc || c.dead || c.isChild) continue;
      if (c.state !== 'PATROL' || c._evacuateCafe || c._isCafeSwapIncoming) continue;
      const dist = Math.hypot(c.x - cafeX, c.z - cafeZ);
      if (dist < 42) continue;
      fallbackEligible.push({ npc: c, dist });
      if (!c._hadCoffee && (c._cafeCd || 0) <= 0) {
        eligible.push({ npc: c, dist });
      }
    }
    const pool = eligible.length > 0 ? eligible : fallbackEligible;
    if (pool.length > 0) {
      pool.sort((a, b) => b.dist - a.dist);
      const pickPool = pool.slice(0, Math.min(4, pool.length));
      const partner = pickPool[Math.floor(Math.random() * pickPool.length)].npc;
      const partnerX = partner.x, partnerZ = partner.z;
      // Walk-swap (NO teleport): served NPC walks to distant NPC's position; distant NPC walks to café spot
      servedNpc._postCoffeeMode = 'LEAVE_100M';
      servedNpc._leaveTarget = {
        x: Math.max(-210, Math.min(210, partnerX)),
        z: Math.max(-210, Math.min(210, partnerZ))
      };
      servedNpc._navLock = null;
      servedNpc._isCafeSwapIncoming = false;

      partner.state = 'CAFE_LEAVE';
      partner._leaveTarget = {
        x: Math.max(-210, Math.min(210, cafeX)),
        z: Math.max(-210, Math.min(210, cafeZ))
      };
      partner._navLock = null;
      partner._planLockT = 0;
      partner._isCafeSwapIncoming = true;
      partner._cafeCd = 0;
      partner._hadCoffee = false;
      return;
    }
    // Fallback if no distant eligible NPC is available: walk ~100m away
    servedNpc._postCoffeeMode = 'LEAVE_100M';
    const ang = Math.random() * Math.PI * 2;
    const dist = 100;
    servedNpc._leaveTarget = {
      x: Math.max(-210, Math.min(210, cafeX + Math.cos(ang) * dist)),
      z: Math.max(-210, Math.min(210, cafeZ + Math.sin(ang) * dist))
    };
  }

  function _finalizeCustomerSale(cust, dr) {
    if (!cust || !dr) return;
    const _ownerBonus = Boolean(state.cafeOwned && isPlayerInsideCafe());
    const _cashShare = _ownerBonus ? Math.round(dr.price * 0.7) : (dr.price - Math.round(dr.price * 0.7));
    const _regShare = dr.price - _cashShare;
    state.cash = (state.cash || 0) + _cashShare;
    state.regPocket = (state.regPocket || 0) + _regShare;
    saveProgress();
    AudioSys.chime();
    updateHud();
    if (typeof updateCashRegisterUI === 'function') updateCashRegisterUI();
    if (!cust._hadCoffee && (isCafeStaffed() || (state.cafeJob && state.cafeJob.stage === 'training'))) {
      cust.joy = 1.0;
      cust._hadCoffee = true;
    }
    _assignCafeLocationSwap(cust);
    cust._cafeStep = 4; // served — exit Cafe via front door
    cust._cafeCd = _getCafeRepeatCooldown();
    cust._cafeHappyTimer = 1.4;
    cust._orderAccepted = false;
    cust._cafeOrder = null;
    cust._lastOrderMsg = null;
    showToast(_ownerBonus
      ? `Sold ${dr.name}! Owner share: +$${_cashShare} cash (70%) • Register: +$${_regShare} (30%)`
      : `Sold ${dr.name}! +$${_regShare} to register (70%) • +$${_cashShare} cash (30%)`);
    missionEvent('sell_cup', 1);
  }

  function startHandoverAnim(cust, heldItem) {
    if (!cust || !heldItem || activeHandover) return;
    let meshObj = null;
    if (heldItem.kind === 'tray' && heldItem.items && heldItem.items.length >= 2) {
      meshObj = makeCafeTrayMesh(heldItem.items, false);
    } else if (heldItem.kind === 'coffee' && cafeEspressoRef && cafeEspressoRef.makeCup) {
      const dr = ESPRESSO_DRINKS[heldItem.drinkIdx] || ESPRESSO_DRINKS[0];
      const c = cafeEspressoRef.makeCup(dr.lid, dr.sleeve);
      c.group.scale.set(1.35, 1.35, 1.35);
      meshObj = c.group;
    } else if (heldItem.kind === 'donut' && cafeDonutRef && cafeDonutRef.makeDonut) {
      const d = cafeDonutRef.makeDonut(heldItem.flavor || 'strawberry');
      d.group.scale.set(0.72, 0.72, 0.72);
      meshObj = d.group;
    }
    if (!meshObj) {
      clearHeldCoffee();
      _finalizeCustomerSale(cust, heldItem);
      return;
    }
    scene.add(meshObj);
    // Clear player's static held item right as the animated transfer begins
    clearHeldCoffee();
    activeHandover = {
      cust,
      item: heldItem,
      mesh: meshObj,
      t: 0,
      duration: 1.05
    };
  }

  function updateHandoverAnim(dt) {
    if (!activeHandover) {
      if (canPlayerSellAtCafe() && !state.dead && !state.inVehicle && !state.activeModal && !state.inEspressoShop) {
        const heldItem = getHeldCafeItem();
        if (heldItem) {
          const matchedCust = npcs.find(n =>
            n && !n.dead && n.state === 'CAFE_VISIT' && n._cafeStep === 3 &&
            n._orderAccepted && n._cafeOrder &&
            doesHeldItemMatchOrder(heldItem, n._cafeOrder)
          );
          if (matchedCust) {
            _autoHandoverTimer += dt;
            if (_autoHandoverTimer >= 0.5) {
              _autoHandoverTimer = 0;
              startHandoverAnim(matchedCust, heldItem);
            }
          } else {
            _autoHandoverTimer = 0;
          }
        } else {
          _autoHandoverTimer = 0;
        }
      } else {
        _autoHandoverTimer = 0;
      }
      return;
    }
    const h = activeHandover;
    h.t += dt / h.duration;
    const p = Math.min(1, h.t);
    const cust = h.cust;

    // Arm reach curve: extend out smoothly to midpoint (p=0.5), then relax gently (p=1.0)
    const reach = Math.sin(p * Math.PI);
    const pUd = playerGroup && playerGroup.userData;
    const cUd = cust && cust.mesh && cust.mesh.userData;

    if (pUd && pUd.shoulderR) {
      pUd.shoulderR.rotation.x = 1.42 * reach;
      pUd.shoulderR.rotation.z = -0.10 * reach;
      if (pUd.elbowR) pUd.elbowR.rotation.x = 0.25 * reach;
    }
    if (cUd && cUd.shoulderR) {
      cUd.shoulderR.rotation.x = 1.42 * reach;
      cUd.shoulderR.rotation.z = -0.10 * reach;
      if (cUd.elbowR) cUd.elbowR.rotation.x = 0.25 * reach;
    }

    // Face each other during transfer
    if (cust && !cust.dead && cust.mesh) {
      const dx = state.x - cust.x;
      const dz = state.z - cust.z;
      cust.mesh.rotation.y = Math.atan2(-dx, -dz);

      // Compute exact world positions of player's hand -> midpoint -> customer's hand
      const dist = Math.max(0.1, Math.hypot(dx, dz));
      const nx = dx / dist;
      const nz = dz / dist;
      const pHand = new THREE.Vector3(state.x - nx * 0.62, (state.y || 0.22) + 1.18, state.z - nz * 0.62);
      const cHand = new THREE.Vector3(cust.x + nx * 0.62, (cust.y || 0.22) + 1.18, cust.z + nz * 0.62);
      const mid = pHand.clone().lerp(cHand, 0.5);
      mid.y += 0.10; // slight gentle lift as the item passes hand-to-hand

      if (p < 0.5) {
        const s = p * 2;
        h.mesh.position.lerpVectors(pHand, mid, s);
      } else {
        const s = (p - 0.5) * 2;
        h.mesh.position.lerpVectors(mid, cHand, s);
      }
      h.mesh.rotation.y += dt * 1.8;
    }

    if (p >= 1) {
      scene.remove(h.mesh);
      if (pUd && pUd.shoulderR) { pUd.shoulderR.rotation.x = 0; pUd.shoulderR.rotation.z = 0; if (pUd.elbowR) pUd.elbowR.rotation.x = 0; }
      if (cUd && cUd.shoulderR) { cUd.shoulderR.rotation.x = 0; cUd.shoulderR.rotation.z = 0; if (cUd.elbowR) cUd.elbowR.rotation.x = 0; }
      activeHandover = null;
      _finalizeCustomerSale(cust, h.item);
    }
  }

  function getHeldCafeItem() {
    const tray = state.heldTray || [];
    if (tray.length > 0) {
      const totalPrice = tray.reduce((s, x) => s + (x.price || 0), 0);
      const first = tray[0];
      return {
        kind: tray.length === 1 ? first.kind : 'tray',
        items: tray.slice(),
        drinkIdx: tray.length === 1 ? first.drinkIdx : undefined,
        flavor: tray.length === 1 ? first.flavor : undefined,
        name: formatCafeItemsHe(tray),
        price: totalPrice
      };
    }
    if (state.heldCoffee && state.heldCoffee.drink) {
      const it = { kind: 'coffee', drinkIdx: state.heldCoffee.drinkIdx, name: state.heldCoffee.drink.name, price: state.heldCoffee.drink.price };
      return { ...it, items: [it] };
    }
    if (state.heldDonut && state.heldDonut.donut) {
      const it = { kind: 'donut', flavor: state.heldDonut.donut.flavor || 'strawberry', name: state.heldDonut.donut.name, price: state.heldDonut.donut.price };
      return { ...it, items: [it] };
    }
    return null;
  }

  function doesHeldItemMatchOrder(heldItem, order) {
    if (!heldItem || !order) return false;
    const heldItems = heldItem.items && heldItem.items.length ? heldItem.items : [heldItem];
    const orderItems = order.items && order.items.length ? order.items : [order];
    if (heldItems.length !== orderItems.length) return false;
    const hKeys = heldItems.map(_cafeItemKey).sort();
    const oKeys = orderItems.map(_cafeItemKey).sort();
    for (let i = 0; i < hKeys.length; i++) {
      if (hKeys[i] !== oKeys[i]) return false;
    }
    return true;
  }

  function sellHeldCoffeeToCustomer() {
    if (activeHandover || !canPlayerSellAtCafe()) return;
    const cust = isNearCafeCustomer();
    if (!cust) return;

    const heldItem = getHeldCafeItem();

    // Empty hands => open customer order dialogue ("Hi, I'd like..." -> "Got it, bro" / "We are out")
    if (!heldItem) {
      openCustomerOrderChat(cust);
      return;
    }

    // Enforce: player must have spoken to the customer AND be holding the EXACT ordered item!
    if (!cust._orderAccepted || !cust._cafeOrder) {
      showToast('Talk to the customer empty-handed first to take the order.');
      return;
    }
    if (!doesHeldItemMatchOrder(heldItem, cust._cafeOrder)) {
      showToast(`That's not what the customer ordered! Order: ${cust._cafeOrder.name}`);
      return;
    }

    // Holding the exact ordered coffee/donut => play hand-to-hand transfer animation, then complete sale!
    startHandoverAnim(cust, heldItem);
  }
  function throwHeldCoffee() {
    if (!state.heldCoffee || !cafeEspressoRef || !cafeEspressoRef.makeCup) return;
    const dr = state.heldCoffee.drink;
    const cup = cafeEspressoRef.makeCup(dr.lid, dr.sleeve);
    cup.group.scale.set(1.35, 1.35, 1.35);
    const origin = new THREE.Vector3(state.x, state.y + 1.42, state.z);
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
    origin.addScaledVector(dir, 0.75);
    cup.group.position.copy(origin);
    scene.add(cup.group);
    const vel = dir.clone().multiplyScalar(11.5);
    vel.y = Math.max(vel.y, 0.0) + 4.4;
    thrownCups.push({ cup, vel, life: 4.5, color: dr.color });
    AudioSys.hit();
    clearHeldCoffee();
    showToast(`Threw away the ${dr.name}!`);
  }
  function updateEspressoUI() {
    const status = $('espStatus');
    const btnsRow = $('espBtnsRow');
    if (espressoState.phase === 'brewing') {
      const dr = ESPRESSO_DRINKS[espressoState.drinkIdx];
      status.textContent = `Preparing ${dr.name}... placing cup and pouring`;
      btnsRow.style.opacity = '0.55';
    } else {
      status.textContent = 'Press one of the three colored buttons on the machine or below';
      btnsRow.style.opacity = '1';
    }
  }
  function updateCafeShopModeUI() {
    const isDonut = state.cafeShopMode === 'donuts' && cafeDonutsWorld.length > 0;
    const espRow = $('espBtnsRow'), dntRow = $('espDonutRow');
    if (espRow) espRow.style.display = isDonut ? 'none' : 'flex';
    if (dntRow) dntRow.style.display = isDonut ? 'flex' : 'none';
    const titleEl = $('espTitle'), statusEl = $('espStatus');
    const _dPrevEl = $('donutPrevBtn'), _dNextEl = $('donutNextBtn'), _dBuyEl = $('donutBuyBtn'), _dOrdEl = $('donutOrderBtn');
    const _emptyDonuts = Boolean(state.cafeJob && state.cafeJob.donutsEmpty);
    if (isDonut && _emptyDonuts) {
      if (_dPrevEl) _dPrevEl.style.display = 'none';
      if (_dNextEl) _dNextEl.style.display = 'none';
      if (_dBuyEl) _dBuyEl.style.display = 'none';
      const _delT = (state.cafeJob && state.cafeJob.donutDeliveryTimer > 0) ? Math.ceil(state.cafeJob.donutDeliveryTimer) : 0;
      const _bossHere = Boolean(typeof cafeBoss !== 'undefined' && cafeBoss.active);
      if (_dOrdEl) {
        _dOrdEl.style.display = 'flex';
        if (_bossHere) {
          _dOrdEl.disabled = true;
          _dOrdEl.style.opacity = '0.7';
          _dOrdEl.innerHTML = 'Boss Arriving...<small>Restocking display</small>';
        } else if (_delT > 0) {
          _dOrdEl.disabled = true;
          _dOrdEl.style.opacity = '0.75';
          _dOrdEl.innerHTML = `Delivery in ${_delT}s<small>Cafe Boss on the way</small>`;
        } else {
          _dOrdEl.disabled = false;
          _dOrdEl.style.opacity = '1';
          _dOrdEl.innerHTML = 'Order Donuts<small>Restock in 20s</small>';
        }
      }
      if (titleEl) titleEl.textContent = 'Empty Display Case';
      if (statusEl) statusEl.textContent = _bossHere
        ? 'The Cafe Boss is inside restocking the donuts!'
        : (_delT > 0 ? `Donuts ordered! Boss arrives in ${_delT}s.` : 'Out of donuts! No flavors available right now.');
    } else if (isDonut) {
      if (_dPrevEl) _dPrevEl.style.display = '';
      if (_dNextEl) _dNextEl.style.display = '';
      if (_dBuyEl) _dBuyEl.style.display = '';
      if (_dOrdEl) _dOrdEl.style.display = 'none';
      const idx = Math.max(0, Math.min(cafeDonutsWorld.length - 1, state.cafeDonutCursor || 0));
      const dn = cafeDonutsWorld[idx];
      if (titleEl) titleEl.textContent = dn.name;
      if (statusEl) statusEl.textContent = `Pick a donut (${idx + 1}/${cafeDonutsWorld.length}) • Sale: +$${dn.price}`;
      const buyBtn = $('donutBuyBtn');
      if (buyBtn) {
        buyBtn.style.background = dn.flavor === 'chocolate'
          ? 'linear-gradient(135deg,#78350f,#b45309)'
          : 'linear-gradient(135deg,#be185d,#f472b6)';
        buyBtn.innerHTML = `Take ${dn.name}<small>Hand • SALE +$${dn.price}</small>`;
      }
    } else {
      if (titleEl) titleEl.textContent = 'Espresso Machine';
      if (statusEl) statusEl.textContent = 'Press one of the colored buttons or switch to Donuts ◀';
    }
  }
  function stepCafeDonut(delta) {
    if (!cafeDonutsWorld.length) return;
    const n = cafeDonutsWorld.length;
    state.cafeDonutCursor = ((state.cafeDonutCursor || 0) + delta + n) % n;
    AudioSys.hit();
    updateCafeShopModeUI();
  }
  function buySelectedDonut() {
    if (state.cafeJob && state.cafeJob.donutsEmpty) {
      showToast('The donut display case is empty! Order more donuts first.');
      return;
    }
    if (!cafeDonutsWorld.length) return;
    // Worker mode: take the selected donut directly into hand for FREE to sell or eat!
    AudioSys.chime();
    givePlayerDonut(state.cafeDonutCursor || 0);
  }
  function openEspressoShop() {
    if (!canAccessCafeEspresso()) {
      showToast('No access to the coffee machine! Submit your resume and start a shift first.');
      return;
    }
    if (document.pointerLockElement) document.exitPointerLock();
    if (state.inVehicle) exitVehicle();
    hideTargetInfo();
    state.inEspressoShop = true; state.cafeShopMode = 'espresso'; state.aiming = false;
    vmGroup.visible = false; playerGroup.visible = false; gpsArrow.visible = false;
    $('sniperScope').style.display = 'none';
    $('crosshair').style.display = 'none';
    $('joystickZone').style.visibility = 'hidden';
    $('contextStack').style.visibility = 'hidden';
    const _vcl = $('vhContextLayer'); if (_vcl) _vcl.style.visibility = 'hidden';
    setOnFootControlsVisible(false);
    $('espressoBar').classList.add('open');
    updateEspressoUI();
    updateCafeShopModeUI();
  }
  function closeEspressoShop() {
    state.inEspressoShop = false;
    hideTargetInfo();
    $('joystickZone').style.visibility = 'visible';
    $('contextStack').style.visibility = 'visible';
    const _vcl = $('vhContextLayer'); if (_vcl) _vcl.style.visibility = 'visible';
    setOnFootControlsVisible(true);
    $('espressoBar').classList.remove('open');
    updateCrosshair();
    updateHud();
  }
  function startBrewEspresso(drinkIdx) {
    if (!cafeEspressoRef) return;
    if (espressoState.phase === 'brewing') return;
    if (drinkIdx < 0 || drinkIdx >= ESPRESSO_DRINKS.length) return;
    // Clear previous ready cup if any
    cafeEspressoRef.readyCups.forEach(rc => { rc.group.visible = false; });
    espressoState.phase = 'brewing';
    espressoState.drinkIdx = drinkIdx;
    espressoState.timer = 0;
    cafeEspressoRef.asset.brewCup.visible = true;
    cafeEspressoRef.asset.brewCup.position.y = 0.24; // drops onto drip tray
    if (state.cafeJob) {
      const curLv = Math.max(0, Math.min(10, state.cafeJob.cafeLevel || 0));
      state.cafeJob.cafeLevel = curLv;
      if (curLv < 10) {
        const reqCups = (curLv + 1) * 10; // 0->1: 10, 1->2: 20, ..., 9->10: 100 (non-cumulative)
        state.cafeJob.cupsBrewed = (state.cafeJob.cupsBrewed || 0) + 1;
        if (state.cafeJob.cupsBrewed >= reqCups) {
          state.cafeJob.cupsBrewed = 0; // Reset counter for next level
          state.cafeJob.cafeLevel = curLv + 1;
          if (!state.playerTraits) state.playerTraits = { empathy: 5, fighter: 5, courage: 5, temper: 5 };
          if (state.playerTraits.empathy < 10) state.playerTraits.empathy++;
          else if (state.playerTraits.courage < 10) state.playerTraits.courage++;
          if (state.cafeJob.cafeLevel >= 10) {
            showToast(`Congrats! You reached max Level 10 in coffee making!`);
          } else {
            const nextReq = (state.cafeJob.cafeLevel + 1) * 10;
            showToast(`Coffee skill leveled up to ${state.cafeJob.cafeLevel}/10! Next level needs ${nextReq} cups.`);
          }
        }
      }
    }
    AudioSys.hit();
    updateEspressoUI();
  }
  function drinkEspressoCup() {
    if (espressoState.phase !== 'ready' || !cafeEspressoRef) return;
    const dr = ESPRESSO_DRINKS[espressoState.drinkIdx];
    cafeEspressoRef.readyCups.forEach(rc => { rc.group.visible = false; });
    state.hp = Math.min(100, (state.hp || 0) + dr.heal);
    AudioSys.chime();
    updateHud();
    showToast(`Drank ${dr.name}! +${dr.heal} HP`);
    espressoState.phase = 'idle'; espressoState.drinkIdx = -1;
    updateEspressoUI();
  }
  function sellEspressoCup() {
    if (espressoState.phase !== 'ready' || !cafeEspressoRef) return;
    const dr = ESPRESSO_DRINKS[espressoState.drinkIdx];
    cafeEspressoRef.readyCups.forEach(rc => { rc.group.visible = false; });
    const _ownerBonus = Boolean(state.cafeOwned && isPlayerInsideCafe());
    const _cashShare = _ownerBonus ? Math.round(dr.price * 0.7) : (dr.price - Math.round(dr.price * 0.7));
    const _regShare = dr.price - _cashShare;
    state.cash = (state.cash || 0) + _cashShare;
    state.regPocket = (state.regPocket || 0) + _regShare;
    saveProgress();
    AudioSys.chime();
    updateHud();
    if (typeof updateCashRegisterUI === 'function') updateCashRegisterUI();
    showToast(_ownerBonus
      ? `Served ${dr.name}! Owner share: +$${_cashShare} cash (70%) • Register: +$${_regShare} (30%)`
      : `Served ${dr.name}! +$${_regShare} to register (70%) • +$${_cashShare} cash (30%)`);
    missionEvent('sell_cup', 1);
    espressoState.phase = 'idle'; espressoState.drinkIdx = -1;
    updateEspressoUI();
  }
  $('espCloseBtn').addEventListener('click', closeEspressoShop);
  $('ctxSale').addEventListener('click', () => { AudioSys.init(); sellHeldCoffeeToCustomer(); });
  document.querySelectorAll('#espBtnsRow .esp-drink-btn[data-drink]').forEach(btn => {
    btn.addEventListener('click', () => startBrewEspresso(+btn.dataset.drink));
  });
  const _espToDonuts = $('espToDonutsBtn');
  if (_espToDonuts) _espToDonuts.addEventListener('click', () => { state.cafeShopMode = 'donuts'; AudioSys.hit(); updateCafeShopModeUI(); });
  const _dOrderBtn = $('donutOrderBtn');
  if (_dOrderBtn) _dOrderBtn.addEventListener('click', () => {
    if (typeof orderCafeDonuts === 'function') orderCafeDonuts();
  });
  const _espToCoffee = $('espToCoffeeBtn');
  if (_espToCoffee) _espToCoffee.addEventListener('click', () => { state.cafeShopMode = 'espresso'; AudioSys.hit(); updateCafeShopModeUI(); });
  const _dPrev = $('donutPrevBtn');
  if (_dPrev) _dPrev.addEventListener('click', () => stepCafeDonut(-1));
  const _dNext = $('donutNextBtn');
  if (_dNext) _dNext.addEventListener('click', () => stepCafeDonut(1));
  const _dBuy = $('donutBuyBtn');
  if (_dBuy) _dBuy.addEventListener('click', buySelectedDonut);

  // Direct 3D raycast clicking on espresso buttons OR donuts in the glass display case
  const _espRay = new THREE.Raycaster();
  const _espMouse = new THREE.Vector2();
  const _crClose = $('crCloseBtn'); if (_crClose) _crClose.addEventListener('click', closeCashRegister);
  const _crDrawer = $('crDrawerBtn'); if (_crDrawer) _crDrawer.addEventListener('click', () => {
    if (!cafeCashRegisterRef) return;
    cafeCashRegisterRef.setDrawerOpen(!cafeCashRegisterRef.isDrawerOpen());
    updateCashRegisterUI();
  });
  const _crReset = $('crResetBtn'); if (_crReset) _crReset.addEventListener('click', resetRegSession);
  const _regPill = $('regSessionPill'); if (_regPill) _regPill.addEventListener('click', () => {
    resetRegSession();
    showToast('Register count reset');
  });
  renderer.domElement.addEventListener('pointerdown', (e) => {
    if (state.inCashRegister && cafeCashRegisterRef) {
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
      const rect = renderer.domElement.getBoundingClientRect();
      _espMouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _espMouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _espRay.setFromCamera(_espMouse, camera);
      if (cafeCashRegisterRef.drawerBtnHit) {
        const bHits = _espRay.intersectObject(cafeCashRegisterRef.drawerBtnHit, false);
        if (bHits.length > 0) {
          cafeCashRegisterRef.toggleDrawer();
          if (typeof AudioSys !== 'undefined') AudioSys.hit();
          updateCashRegisterUI();
          return;
        }
      }
      // Big touchscreen removed; player interacts with the Enter button & directly clicks bills/coins in the open drawer
      if (cafeCashRegisterRef.greenOkBtnHit) {
        const gHits = _espRay.intersectObject(cafeCashRegisterRef.greenOkBtnHit, false);
        if (gHits.length > 0) {
          state.regDepositMode = !state.regDepositMode;
          if (typeof AudioSys !== 'undefined') AudioSys.chime();
          setCashRegMsg(
            state.regDepositMode
              ? 'Deposit mode active — click a bill/coin to move from wallet to register'
              : 'Withdraw mode active — click a bill/coin to move from register to wallet',
            false
          );
          updateCashRegisterUI();
          return;
        }
      }
      if (cafeCashRegisterRef.isDrawerOpen() && cafeCashRegisterRef.slotHitTargets && cafeCashRegisterRef.slotHitTargets.length) {
        const sHits = _espRay.intersectObjects(cafeCashRegisterRef.slotHitTargets, false);
        if (sHits.length > 0 && typeof sHits[0].object.userData.regSlotDenom === 'number') {
          const denom = sHits[0].object.userData.regSlotDenom;
          if (state.regDepositMode) {
            const pocket = Math.round(state.regPocket || 0);
            if (pocket < denom) {
              setCashRegMsg(`Not enough in register wallet ($${pocket}) to deposit $${denom}`, true);
              if (typeof AudioSys !== 'undefined') AudioSys.hit();
              updateCashRegisterUI();
              return;
            }
            const res = cafeCashRegisterRef.addMoney(denom);
            if (!res.ok) {
              setCashRegMsg(res.message, true);
              if (typeof AudioSys !== 'undefined') AudioSys.hit();
            } else {
              setCashRegMsg(`Deposited $${denom} from wallet into register!`, false);
            }
          } else {
            const res = cafeCashRegisterRef.removeMoney(denom);
            if (!res.ok) {
              setCashRegMsg(res.message, true);
              if (typeof AudioSys !== 'undefined') AudioSys.hit();
            }
          }
          updateCashRegisterUI();
          return;
        }
      }
      return;
    }
    if (!state.inEspressoShop) return;
    const rect = renderer.domElement.getBoundingClientRect();
    _espMouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _espMouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    _espRay.setFromCamera(_espMouse, camera);
    if (state.cafeShopMode === 'donuts' && cafeDonutHitTargets.length) {
      const dh = _espRay.intersectObjects(cafeDonutHitTargets, false);
      if (dh.length > 0 && typeof dh[0].object.userData.cafeDonutIdx === 'number') {
        const hitIdx = dh[0].object.userData.cafeDonutIdx;
        if (state.cafeDonutCursor === hitIdx) buySelectedDonut();
        else { state.cafeDonutCursor = hitIdx; AudioSys.hit(); updateCafeShopModeUI(); }
        return;
      }
    }
    if (espressoButtonsWorld.length) {
      const hits = _espRay.intersectObjects(espressoButtonsWorld, false);
      if (hits.length > 0 && typeof hits[0].object.userData.espressoDrinkIdx === 'number') {
        startBrewEspresso(hits[0].object.userData.espressoDrinkIdx);
      }
    }
  });
  function openWallShop() {
    if (document.pointerLockElement) document.exitPointerLock();
    if (state.inVehicle) exitVehicle();
    hideTargetInfo();
    state.inWallShop = true; state.shopMode = 'weapons'; state.aiming = false;
    state.shopWallCursor = Math.max(0, SHOP_WEAPONS_IDX.indexOf(state.weaponIdx));
    vmGroup.visible = false; playerGroup.visible = false;
    gpsArrow.visible = false;
    $('sniperScope').style.display = 'none';
    $('crosshair').style.display = 'none';
    $('joystickZone').style.visibility = 'hidden';
    $('contextStack').style.visibility = 'hidden';
    const _vcl=$('vhContextLayer'); if(_vcl) _vcl.style.visibility='hidden';
    setOnFootControlsVisible(false);
    $('wallShopBar').classList.add('open');
    renderWallShopUI();
  }
  function resetAmmoDisplays() {
    ammoDisplayMeshes.forEach((pv, idx) => {
      const bp = ammoDisplayPositions[idx];
      if (!bp) return;
      pv.position.set(bp.localX, bp.localY, bp.localZ);
      pv.rotation.y = 0;
    });
    ammoGlowLights.forEach(l => { if (l) l.intensity = 0; });
    ammoGlowDiscs.forEach(d => { if (d && d.material) d.material.opacity = 0; });
  }
  function closeWallShop() {
    state.inWallShop = false;
    resetAmmoDisplays();
    hideTargetInfo();
    $('joystickZone').style.visibility = 'visible';
    $('contextStack').style.visibility = 'visible';
    const _vcl=$('vhContextLayer'); if(_vcl) _vcl.style.visibility='visible';
    setOnFootControlsVisible(true);
    $('wallShopBar').classList.remove('open');
    updateCrosshair();
    updateHud();
  }
  function moveShopCursor(dir) {
    const wLen = SHOP_WEAPONS_IDX.length;
    const aLen = SHOP_ARMOR_KEYS.length;
    const mLen = SHOP_AMMO_KEYS.length;
    const total = wLen + aLen + mLen;
    let cur = state.shopWallCursor;
    if (state.shopMode === 'armor') cur = wLen + state.shopArmorCursor;
    else if (state.shopMode === 'ammo') cur = wLen + aLen + state.shopAmmoCursor;
    const next = (cur + dir + total) % total;
    if (next < wLen) {
      state.shopMode = 'weapons'; state.shopWallCursor = next; resetAmmoDisplays();
    } else if (next < wLen + aLen) {
      state.shopMode = 'armor'; state.shopArmorCursor = next - wLen; resetAmmoDisplays();
    } else {
      state.shopMode = 'ammo'; state.shopAmmoCursor = next - wLen - aLen;
    }
    AudioSys.hit(); renderWallShopUI();
  }
  const WP_DESCS = {
    pistol: 'Reliable, accurate pistol — great for quick draws in the city.',
    smg: 'High fire rate and easy handling — perfect for chases.',
    shotgun: 'Heavy close-range power with wide pellet spread.',
    rifle: 'Accurate tactical assault rifle with long range and balanced firepower.',
    sniper: 'Sniper rifle with zoom scope — precise, devastating shots.',
    rpg: 'Explosive rocket launcher with steady sight and wide blast radius.'
  };
  function setWallMsg(txt, cls='') { const el = $('wsMsg'); el.textContent = txt; el.className = cls; }
  function renderWallShopUI(customMsg=null, customCls='') {
    if (state.shopMode === 'attachments') {
      const attKey = SHOP_ATTACH_KEYS[state.shopAttachCursor] || 'laser';
      const att = PISTOL_ATTACHMENTS[attKey];
      const owned = !!state.pistolAttachments[attKey];
      $('wsName').textContent = att.name;
      $('wsPrice').textContent = owned ? 'Mounted on Pistol ✓' : '$' + att.price.toLocaleString();
      $('wsDmgTxt').textContent = attKey === 'laser' ? 'Red Laser' : 'LED Light'; $('wsDmgBar').style.width = '100%';
      $('wsRateTxt').textContent = att.statLabel; $('wsRateBar').style.width = attKey === 'laser' ? '85%' : '100%';
      $('wsRngTxt').textContent = 'Glock 17'; $('wsRngBar').style.width = owned ? '100%' : '50%';
      $('wsBuyBtn').textContent = owned ? 'Owned ✓' : `Buy $${att.price}`;
      $('wsAmmoBtn').style.display = 'none';
      if ($('wsDemoBtn')) $('wsDemoBtn').style.display = 'none';
      if (customMsg) setWallMsg(customMsg, customCls);
      else if (owned) setWallMsg(`${att.desc} (Already mounted on pistol!)`, 'ok');
      else if (state.cash < att.price) setWallMsg(`You need $${(att.price - state.cash).toLocaleString()} more for ${att.name}`, 'err');
      else setWallMsg(att.desc, '');
      return;
    }
    if (state.shopMode === 'ammo') {
      const ammoKey = SHOP_AMMO_KEYS[state.shopAmmoCursor] || '9mm';
      const pack = AMMO_CATALOG[ammoKey];
      const targets = WEAPONS.filter(w => pack.weaponIds.includes(w.id));
      const totalReserve = targets.reduce((sum, w) => sum + (w.reserve || 0), 0);
      const wNames = targets.map(w => w.name).join(' / ');
      const stockPct = Math.min(100, Math.round((totalReserve / 180) * 100));
      $('wsName').textContent = pack.name;
      $('wsPrice').textContent = `$${pack.price.toLocaleString()} (+30)`;
      $('wsDmgTxt').textContent = wNames; $('wsDmgBar').style.width = '100%';
      $('wsRateTxt').textContent = '+30 rounds'; $('wsRateBar').style.width = '100%';
      $('wsRngTxt').textContent = `Reserve: ${totalReserve}`; $('wsRngBar').style.width = stockPct + '%';
      $('wsBuyBtn').textContent = `Buy 30 Rounds ($${pack.price})`;
      $('wsAmmoBtn').style.display = 'none';
      if ($('wsDemoBtn')) $('wsDemoBtn').style.display = 'none';
      if (customMsg) setWallMsg(customMsg, customCls);
      else if (state.cash < pack.price) setWallMsg(`You need $${(pack.price - state.cash).toLocaleString()} more for ${pack.name}`, 'err');
      else setWallMsg(pack.desc, '');
      return;
    }
    if (state.shopMode === 'armor') {
      const tierId = SHOP_ARMOR_KEYS[state.shopArmorCursor] || 'civilian';
      const tier = ARMOR_TIERS[tierId];
      const equipped = (state.armorTier === tierId && state.armor > 0);
      const durPct = Math.round((tier.maxHits / 25) * 100);
      const halfPct = Math.round((tier.halfHits / 20) * 100);
      $('wsName').textContent = tier.name;
      $('wsPrice').textContent = equipped ? `Equipped (${state.armor}%) ✓` : '$' + tier.price.toLocaleString();
      $('wsDmgTxt').textContent = '100%'; $('wsDmgBar').style.width = '100%';
      $('wsRateTxt').textContent = `${tier.maxHits} hits`; $('wsRateBar').style.width = durPct + '%';
      $('wsRngTxt').textContent = `5 full + ${tier.halfHits} half`; $('wsRngBar').style.width = halfPct + '%';
      $('wsBuyBtn').textContent = equipped ? 'Refill / Buy' : `Buy $${tier.price}`;
      $('wsAmmoBtn').style.display = 'none';
      if ($('wsDemoBtn')) $('wsDemoBtn').style.display = 'none';
      if (customMsg) setWallMsg(customMsg, customCls);
      else if (state.cash < tier.price) setWallMsg(`You need $${(tier.price - state.cash).toLocaleString()} more for ${tier.name}`, 'err');
      else setWallMsg(`Blocks 100% of first 5 body shots, then 50% for ${tier.halfHits} more shots (does not block headshots).`, '');
      return;
    }
    if ($('wsDemoBtn')) $('wsDemoBtn').style.display = 'block';
    const wpIdx = SHOP_WEAPONS_IDX[state.shopWallCursor], wp = WEAPONS[wpIdx];
    $('wsName').textContent = wp.name;
    $('wsPrice').textContent = wp.owned ? (state.weaponIdx===wpIdx ? 'Equipped ✓' : 'Owned') : '$' + wp.price.toLocaleString();
    $('wsDmgTxt').textContent = wp.stats.dmg; $('wsDmgBar').style.width = wp.stats.dmg + '%';
    $('wsRateTxt').textContent = wp.stats.rate; $('wsRateBar').style.width = wp.stats.rate + '%';
    $('wsRngTxt').textContent = wp.stats.rng; $('wsRngBar').style.width = wp.stats.rng + '%';
    $('wsBuyBtn').textContent = wp.owned ? (state.weaponIdx===wpIdx ? 'Equipped ✓' : 'Equip Weapon') : `Buy $${wp.price}`;
    $('wsAmmoBtn').textContent = `Ammo $${wp.ammoPrice}`;
    $('wsAmmoBtn').style.display = 'none';
    if (customMsg) setWallMsg(customMsg, customCls);
    else if (wp.owned) setWallMsg(`Dealer: "${WP_DESCS[wp.id]||''}" • Stock: ${wp.ammo}/${wp.reserve}`, 'ok');
    else if (state.cash < wp.price) setWallMsg(`You need $${(wp.price-state.cash).toLocaleString()} more for ${wp.name} (Balance: $${state.cash.toLocaleString()})`, 'err');
    else setWallMsg(`Dealer: "${WP_DESCS[wp.id]||''}" • Available!`, '');
  }
  function buyOrEquipWallWeapon() {
    if (state.shopMode === 'attachments') {
      const attKey = SHOP_ATTACH_KEYS[state.shopAttachCursor] || 'laser';
      const att = PISTOL_ATTACHMENTS[attKey];
      if (state.pistolAttachments[attKey]) { renderWallShopUI(`${att.name} is already mounted on the pistol!`, 'ok'); return; }
      if (state.cash < att.price) { setWallMsg(`Not enough cash! Need $${(att.price - state.cash).toLocaleString()} more`, 'err'); return; }
      state.cash -= att.price; state.pistolAttachments[attKey] = true; saveProgress();
      if (WEAPONS[state.weaponIdx] && WEAPONS[state.weaponIdx].id === 'pistol') {
        applyPistolAttachmentVisibility(wp1pMesh); applyPistolAttachmentVisibility(wp3pMesh);
      }
      AudioSys.chime(); updateHud();
      renderWallShopUI(`Nice! Mounted ${att.name} on the Glock 17!`, 'ok');
      return;
    }
    if (state.shopMode === 'ammo') {
      const ammoKey = SHOP_AMMO_KEYS[state.shopAmmoCursor] || '9mm';
      if (buyAmmoPack(ammoKey)) {
        const pack = AMMO_CATALOG[ammoKey];
        renderWallShopUI(`Added +30 rounds (${pack.name})!`, 'ok');
      }
      return;
    }
    if (state.shopMode === 'armor') {
      const tierId = SHOP_ARMOR_KEYS[state.shopArmorCursor] || 'civilian';
      buyAndEquipPlayerArmor(tierId);
      renderWallShopUI();
      return;
    }
    const wpIdx = SHOP_WEAPONS_IDX[state.shopWallCursor], wp = WEAPONS[wpIdx];
    if (!wp.owned) {
      if (state.cash < wp.price) { setWallMsg(`Not enough cash! Need $${(wp.price-state.cash).toLocaleString()} more`, 'err'); return; }
      state.cash -= wp.price; wp.owned = true; saveProgress();
      missionEvent('buy_weapon');
      AudioSys.chime(); equipWeapon(wpIdx, true); state.shopRecoil = 1.0;
      renderWallShopUI(`Purchased ${wp.name} — Balance: $${state.cash.toLocaleString()}`, 'ok');
    } else {
      equipWeapon(wpIdx, true); AudioSys.hit();
      renderWallShopUI(`Equipped ${wp.name} — ready for action!`, 'ok');
    }
  }
  $('wsPrevBtn').addEventListener('click', () => moveShopCursor(-1));
  $('wsNextBtn').addEventListener('click', () => moveShopCursor(1));
  $('wsBuyBtn').addEventListener('click', buyOrEquipWallWeapon);
  $('wsAmmoBtn').addEventListener('click', () => {
    const wp = WEAPONS[SHOP_WEAPONS_IDX[state.shopWallCursor]];
    if (state.cash < wp.ammoPrice) { setWallMsg(`Not enough cash for ammo! ($${wp.ammoPrice})`, 'err'); return; }
    state.cash -= wp.ammoPrice; wp.reserve += wp.magSize * 3; saveProgress();
    AudioSys.chime(); updateHud(); renderWallShopUI(`Added +${wp.magSize*3} rounds for ${wp.name}!`, 'ok');
  });
  $('wsDemoBtn').addEventListener('click', () => {
    const wp = WEAPONS[SHOP_WEAPONS_IDX[state.shopWallCursor]];
    state.shopRecoil = 1.0; AudioSys.shot(wp.id, 0.2);
    const p = wallWeaponPositions[state.shopWallCursor];
    emitSmoke(p.x - 0.5, p.y, p.z + 0.1, 0xfde047);
    setWallMsg(`Live preview: ${wp.name}`, '');
  });
  $('wsCloseBtn').addEventListener('click', closeWallShop);


  // =========================================================================
  // 9. COMBAT, TARGET INFO TTL, WANTED, MOD SHOP, NPC
  // =========================================================================
  let toastT=null;
  function showToast(msg){ const el=$('toast'); el.textContent=msg; el.classList.add('show'); clearTimeout(toastT); toastT=setTimeout(()=>el.classList.remove('show'),2100); }
  function flashHit(){ const h=$('hitmarker'); h.classList.add('show'); setTimeout(()=>h.classList.remove('show'),110); }

  function showTargetInfo(txt, ttlMs=850){
    const el=$('targetInfo');
    if(!el) return;
    el.textContent=txt;
    el.style.display='block';
    state.targetInfoUntil = performance.now() + ttlMs;
  }
  function hideTargetInfo(){
    const el=$('targetInfo');
    if(el) el.style.display='none';
    state.targetInfoUntil = 0;
  }
  function updateTargetHover(){
    if(state.dead || state.activeModal || state.inWallShop){
      if(state.targetInfoUntil > 0 && performance.now() > state.targetInfoUntil) hideTargetInfo();
      return;
    }
    const origin = camera.getWorldPosition(new THREE.Vector3());
    const dir = new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion);
    let bestDist = 140, foundLabel = null, bestNpc = null, bestNpcDist = 999;
    const minAimDist = state.inVehicle ? 4.2 : (state.cameraMode === '3P' ? 2.8 : 0.4);

    npcs.forEach(n=>{
      if(n.dead)return;
      const t = raySphereDist(origin,dir,n.x,n.y+1.15,n.z,0.58,bestDist);
      if(t!==null && t>=minAimDist && t<bestDist && hasLineOfSight(origin.x,origin.z,n.x,n.z,1.2)){
        bestDist=t; bestNpc=n; bestNpcDist=t; foundLabel=`${n.tpl.name} • ${Math.max(0,Math.round(n.hp))} HP`;
      }
    });
    if(bestNpc && bestNpcDist < 22 && state.aiming && !state.inVehicle && WEAPONS[state.weaponIdx] && WEAPONS[state.weaponIdx].id !== 'fists'){
      if(!bestNpc._aimFearCd || totT > bestNpc._aimFearCd){
        bestNpc._aimFearCd = totT + 0.85;
        if(window.UtilityAI && UtilityAI.recordThreat){
          UtilityAI.recordThreat(bestNpc, 'player', state.x, state.z, { isArmed: true, severity: 0.78 });
        }
        if(bestNpc.state !== 'FIGHT'){
          bestNpc.state = 'FLEE';
          bestNpc.fleeTimer = Math.max(bestNpc.fleeTimer || 0, 7.5);
        }
      }
    }
    baseSoldiers.forEach(s=>{
      if(s.dead)return;
      const t = raySphereDist(origin,dir,s.x,s.y+1.15,s.z,0.62,bestDist);
      if(t!==null && t>=minAimDist && t<bestDist && hasLineOfSight(origin.x,origin.z,s.x,s.z,1.2)){
        bestDist=t; foundLabel=`${s.name} • ${Math.max(0,Math.round(s.hp))} HP`;
      }
    });
    const _shopPaused = $('modModal').classList.contains('open') || $('wallShopBar').classList.contains('open') || $('espressoBar').classList.contains('open') || $('regMiniHud').classList.contains('open') || $('npcModal').classList.contains('open');
    if(!_shopPaused) policeUnits.forEach(u=>{
      if(!u.dismounted||u.dead)return;
      const t = raySphereDist(origin,dir,u.ox,u.y+1.15,u.oz,0.58,bestDist);
      if(t!==null && t>=minAimDist && t<bestDist && hasLineOfSight(origin.x,origin.z,u.ox,u.oz,1.2)){
        bestDist=t; foundLabel=`Officer • ${Math.max(0,Math.round(u.hp))} HP`;
      }
    });
    barricadeOfficers.forEach(u=>{
      if(u.dead)return;
      const t = raySphereDist(origin,dir,u.x,u.y+1.15,u.z,0.58,bestDist);
      if(t!==null && t>=minAimDist && t<bestDist && hasLineOfSight(origin.x,origin.z,u.x,u.z,1.2)){
        bestDist=t; foundLabel=`Roadblock Officer • ${Math.max(0,Math.round(u.hp))} HP`;
      }
    });
    vehicles.forEach(v=>{
      if(v.dead || v===state.inVehicle)return;
      const t = raySphereDist(origin,dir,v.x,v.y+1.05,v.z,2.3,bestDist);
      if(t!==null && t>=minAimDist && t<bestDist){
        bestDist=t; foundLabel=null;
      }
    });

    const ch = $('crosshair');
    if(foundLabel){
      ch.classList.add('target');
      showTargetInfo(foundLabel, 260);
    } else {
      ch.classList.remove('target');
      if(performance.now() > state.targetInfoUntil) hideTargetInfo();
    }
  }

  function damagePlayer(amount, force=false, sourceType='smallarms', isHeadshot=false){
    if(state.dead)return;
    if(!force && state.inVehicle){
      const iv = state.inVehicle;
      if(iv.vehType === 'tank'){
        // Tank is immune to regular small-arms (soldiers/police); ONLY chopper, APC & explosions damage it!
        if(sourceType !== 'chopper' && sourceType !== 'apc' && sourceType !== 'explosion'){
          emitSmoke(iv.x + (Math.random()-0.5)*1.8, iv.y + 1.8, iv.z + (Math.random()-0.5)*1.8, 0xe2e8f0);
          return;
        }
        const tankDmg = sourceType === 'chopper' ? amount * 1.45 : amount;
        iv.hp = Math.max(0, iv.hp - tankDmg);
        emitSmoke(iv.x + (Math.random()-0.5)*1.8, iv.y + 1.8, iv.z + (Math.random()-0.5)*1.8, 0xf97316);
        if(iv.hp <= 0) explodeVehicle(iv);
        return;
      }
      iv.hp = Math.max(0, iv.hp - amount * 0.85);
      emitSmoke(iv.x + (Math.random()-0.5)*1.2, iv.y + 1.2, iv.z + (Math.random()-0.5)*1.2, 0xfbbf24);
      if(iv.hp <= 0) explodeVehicle(iv);
      return;
    }
    if(!force && totT - state.lastDamageT < 0.28) return;
    state.lastDamageT = totT;
    if(!isHeadshot && state.armor>0){
      if(!state.armorTier){ state.armorTier='civilian'; state.armorHits=0; state.armorMaxHits=ARMOR_TIERS.civilian.maxHits; }
      const res = applyArmorDamage(playerGroup, amount, false);
      state.armorHits = playerGroup.userData._armorHits || 0;
      const maxH = state.armorMaxHits || (ARMOR_TIERS[state.armorTier] ? ARMOR_TIERS[state.armorTier].maxHits : 10);
      state.armor = res.broken ? 0 : Math.max(0, Math.round((1 - state.armorHits / maxH) * 100));
      amount = res.dmg;
      if(res.broken){ state.armorTier = null; state.armor = 0; showToast('Armor vest broke!'); }
      else if(res.mode === 'full'){ showToast(`Armor blocked 100% (${state.armorHits}/5)`); }
    }
    state.hp=Math.max(0,state.hp-amount);
    $('damageFlash').classList.add('show'); setTimeout(()=>$('damageFlash').classList.remove('show'),140);
    updateHud();
    if(state.hp<=0){
      state.dead=true; state.aiming=false;
      hideTargetInfo();
      $('sniperScope').style.display='none';
      if(state.inVehicle) exitVehicle();
      if(state.wanted > 0 || (state.cafeJob && state.cafeJob.stolenCashPending > 0)){
        const lootLost = Math.round((state.cafeJob && state.cafeJob.stolenCashPending) || 0);
        if(state.cafeJob){ state.cafeJob.stolenCashPending = 0; state.cafeJob.tookMoneyFromReg = false; state.cafeJob.theftWantedTriggered = false; }
        state.regPocket = 0;
        const fine = (state.cash && state.cash > 0) ? Math.floor(state.cash * 0.20) : 0;
        if(fine > 0) state.cash = Math.max(0, state.cash - fine);
        saveProgress();
        updateHud();
        if(typeof updateCashRegisterUI === 'function') updateCashRegisterUI();
        if(lootLost > 0 && fine > 0) showToast(`Busted! Police confiscated $${lootLost} from the register and $${fine} (20%) from your wallet.`);
        else if(lootLost > 0) showToast(`Busted! Police confiscated $${lootLost} stolen from the register.`);
        else if(fine > 0) showToast(`Busted! Police fined you $${fine} (20%).`);
      }
      if(document.pointerLockElement) document.exitPointerLock();
      $('wastedOverlay').classList.add('open');
    }
  }

  function raySphereDist(o,d,cx,cy,cz,r,maxD){
    const ox=o.x-cx,oy=o.y-cy,oz=o.z-cz,b=ox*d.x+oy*d.y+oz*d.z;
    if(b>0)return null;
    const disc=b*b-(ox*ox+oy*oy+oz*oz-r*r);
    if(disc<0)return null;
    const t=-b-Math.sqrt(disc);
    return t>=0&&t<=maxD?t:null;
  }

  const CAM_COMBAT_CFG = {
    heliRadius1P: 4.4,
    heliRadius3P: 5.8,
    maxHeliRange: 195,
    screenLockRadiusPx: 78,
    hitCooldownMs: 75
  };
  let lastHeliDmgAt = 0;

  function getHeliWorldCenter() {
    if (!chopper || !chopper.active || !chopper.mesh || !chopper.mesh.visible) return null;
    return new THREE.Vector3(chopper.x, chopper.y + 0.3, chopper.z);
  }

  function damageChopper(amount) {
    if (!chopper || !chopper.active || chopper.hp <= 0) return;
    chopper.hp = Math.max(0, chopper.hp - amount);
    if (chopper.mesh) {
      chopper._hitTiltZ = Math.max(-0.18, Math.min(0.18, (chopper._hitTiltZ || 0) + (Math.random() - 0.5) * 0.22));
      chopper._hitTiltX = Math.max(-0.16, Math.min(0.16, (chopper._hitTiltX || 0) - 0.09));
    }
    if (chopper.hp <= 0) {
      chopper.active = false;
      chopper.respawnTimer = 28;
      if (chopper.mesh) chopper.mesh.visible = false;
      state.cash += 500;
      saveProgress();
      showToast('Police chopper shot down! +$500');
      AudioSys.chime();
    }
  }

  function isHeliAimedByCamera(origin, dir) {
    const center = getHeliWorldCenter();
    if (!center) return false;
    const is1P = (state.cameraMode === '1P');
    const radius = is1P ? CAM_COMBAT_CFG.heliRadius1P : CAM_COMBAT_CFG.heliRadius3P;
    const dist = origin.distanceTo(center);
    if (dist > CAM_COMBAT_CFG.maxHeliRange) return false;

    const hitDist = raySphereDist(origin, dir, center.x, center.y, center.z, radius, CAM_COMBAT_CFG.maxHeliRange);
    if (hitDist !== null) return true;

    const proj = center.clone().project(camera);
    if (proj.z < -1 || proj.z > 1) return false;
    const sx = (proj.x * 0.5 + 0.5) * window.innerWidth;
    const sy = (-proj.y * 0.5 + 0.5) * window.innerHeight;
    const cx = window.innerWidth * 0.5;
    const cy = window.innerHeight * 0.5;
    const lockRadius = is1P ? CAM_COMBAT_CFG.screenLockRadiusPx * 0.85 : CAM_COMBAT_CFG.screenLockRadiusPx * 1.25;
    return Math.hypot(sx - cx, sy - cy) <= lockRadius;
  }

  function rayCarBoxDist(origin, dir, v, maxDist) {
    if (!v || !v.spec) return null;
    const hw = (v.spec.width || 2.0) * 0.5 + 0.06;
    const hl = (v.spec.length || 4.4) * 0.5 + 0.06;
    const hh = (v.spec.height || 1.48) + 0.06;
    const cy = Math.cos(-(v.yaw || 0)), sy = Math.sin(-(v.yaw || 0));
    const ox = origin.x - v.x, oy = origin.y - (v.y || 0), oz = origin.z - v.z;
    // Convert ray to vehicle local coordinate system
    const lx = ox * cy - oz * sy, lz = ox * sy + oz * cy;
    const dx = dir.x * cy - dir.z * sy, dz = dir.x * sy + dir.z * cy;
    let tmin = 0, tmax = maxDist;
    if (Math.abs(dx) < 1e-6) { if (lx < -hw || lx > hw) return null; }
    else { let t1 = (-hw - lx) / dx, t2 = (hw - lx) / dx; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; } if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2; if (tmin > tmax) return null; }
    if (Math.abs(dir.y) < 1e-6) { if (oy < 0 || oy > hh) return null; }
    else { let t1 = (0 - oy) / dir.y, t2 = (hh - oy) / dir.y; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; } if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2; if (tmin > tmax) return null; }
    if (Math.abs(dz) < 1e-6) { if (lz < -hl || lz > hl) return null; }
    else { let t1 = (-hl - lz) / dz, t2 = (hl - lz) / dz; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; } if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2; if (tmin > tmax) return null; }
    return (tmin >= 0 && tmin < maxDist) ? tmin : null;
  }
  function tryFire(){
    if(state.dead||state.activeModal||state.inVehicle||state.inWallShop||state._bikeCrashPhase||state._bikePickup)return;
    if(state.heldCoffee){ throwHeldCoffee(); return; }
    if(state.heldDonut){ startDrinkCoffee(); return; }
    const wp=WEAPONS[state.weaponIdx];
    if(state.fireCd>0||state.reloading)return;
    if(wp.id==='fists'){ performPunch(); return; }
    if(wp.ammo<=0){ startReload(); return; }
    wp.ammo--; state.fireCd=wp.fireRate; state.recoilAnim=1; state.muzzleTimer=0.06; if(wp.id==='pistol') ejectShell();
    const vol = wp.id==='sniper'?0.34:(wp.id==='rpg'?0.36:0.22);
    AudioSys.shot(wp.id,vol);
    if(wp.id==='rpg'){
      const origin=camera.getWorldPosition(new THREE.Vector3()), dir=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion);
      spawnRocket(origin.addScaledVector(dir, state.cameraMode==='3P' ? 4.2 : 1.2), dir);
      state.pitch=Math.min(0.72,state.pitch+wp.recoil*0.42);
      if(wp.ammo<=0&&wp.reserve>0)startReload();
      updateHud(); return;
    }

    const origin=camera.getWorldPosition(new THREE.Vector3()), baseDir=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion);
    const muzzleWorld=new THREE.Vector3();
    if(state.cameraMode==='1P') muzzleFlash.getWorldPosition(muzzleWorld);
    else wp3pHolder.getWorldPosition(muzzleWorld);
    let anyHit=false, anyKill=false;

    for(let p=0;p<wp.pellets;p++){
      const sp=wp.spread*(state.aiming?0.35:1);
      const dir=baseDir.clone().add(new THREE.Vector3((Math.random()-0.5)*sp,(Math.random()-0.5)*sp,(Math.random()-0.5)*sp)).normalize();
      let bestDist=raycastWallDist(origin.x,origin.z,dir.x,dir.z,wp.range,origin.y), hitNpc=null, hitPol=null, hitBar=null, hitSol=null, hitCar=null, hitHs=false;

      if (isHeliAimedByCamera(origin, dir)) {
        const center = getHeliWorldCenter();
        const nowMs = performance.now();
        if (nowMs - lastHeliDmgAt >= CAM_COMBAT_CFG.hitCooldownMs) {
          lastHeliDmgAt = nowMs;
          const hDmg = wp.damage * (wp.id === 'sniper' ? 1.55 : 1.0);
          damageChopper(hDmg);
          if (center) {
            emitSmoke(center.x + (Math.random()-0.5)*1.4, center.y, center.z + (Math.random()-0.5)*1.4, 0xf97316);
            spawnTracer(muzzleWorld, center, 0xfde047);
          }
          anyHit = true;
          flashHit();
          AudioSys.hit();
          showTargetInfo(`Police Chopper • ${Math.max(0, Math.round(chopper.hp))} HP`);
          vhHit(hDmg, false, chopper.hp <= 0);
        }
        continue;
      }

      npcs.forEach(n=>{
        if(n.dead)return;
        const tHead=raySphereDist(origin,dir,n.x,n.y+1.72,n.z,0.34,bestDist);
        const tBody=raySphereDist(origin,dir,n.x,n.y+1.05,n.z,0.52,bestDist);
        const t=tHead!==null?tHead:tBody;
        if(t!==null&&t<bestDist){bestDist=t;hitNpc=n;hitPol=null;hitBar=null;hitSol=null;hitCar=null;hitHs=tHead!==null;}
      });
      baseSoldiers.forEach(s=>{
        if(s.dead)return;
        const tHead=raySphereDist(origin,dir,s.x,s.y+1.72,s.z,0.34,bestDist);
        const tBody=raySphereDist(origin,dir,s.x,s.y+1.05,s.z,0.52,bestDist);
        const t=tHead!==null?tHead:tBody;
        if(t!==null&&t<bestDist){bestDist=t;hitNpc=null;hitPol=null;hitBar=null;hitSol=s;hitCar=null;hitHs=tHead!==null;}
      });
      policeUnits.forEach(u=>{
        if(!u.dismounted||u.dead)return;
        const tHead=raySphereDist(origin,dir,u.ox,u.y+1.72,u.oz,0.34,bestDist);
        const tBody=raySphereDist(origin,dir,u.ox,u.y+1.05,u.oz,0.52,bestDist);
        const t=tHead!==null?tHead:tBody;
        if(t!==null&&t<bestDist){bestDist=t;hitNpc=null;hitPol=u;hitBar=null;hitSol=null;hitCar=null;hitHs=tHead!==null;}
      });
      barricadeOfficers.forEach(u=>{
        if(u.dead)return;
        const tHead=raySphereDist(origin,dir,u.x,u.y+1.72,u.z,0.34,bestDist);
        const tBody=raySphereDist(origin,dir,u.x,u.y+1.05,u.z,0.52,bestDist);
        const t=tHead!==null?tHead:tBody;
        if(t!==null&&t<bestDist){bestDist=t;hitNpc=null;hitPol=null;hitBar=u;hitSol=null;hitCar=null;hitHs=tHead!==null;}
      });
      vehicles.forEach(v=>{
        if(v.dead)return;
        const t=rayCarBoxDist(origin,dir,v,bestDist);
        if(t!==null&&t<bestDist){bestDist=t;hitNpc=null;hitPol=null;hitBar=null;hitSol=null;hitCar=v;hitHs=false;}
      });

      const hitPt=origin.clone().addScaledVector(dir,bestDist);
      spawnTracer(muzzleWorld,hitPt,hitHs?0xff4d4d:0xfde047);

      if(hitNpc){
        anyHit=true; const dm=wp.damage*(hitHs?1.9:1); hitNpc.hp-=dm; hitNpc.state='FLEE'; hitNpc.fleeTimer=8;
        emitSmoke(hitPt.x,hitPt.y,hitPt.z,0xef4444); showTargetInfo(`${hitNpc.tpl.name} • ${Math.max(0,Math.round(hitNpc.hp))} HP`);
        addWanted(hitHs?2:1);
        if(hitNpc.hp<=0){hitNpc.dead=true;hitNpc.respawnTimer=16;hitNpc.mesh.rotation.x=Math.PI/2;hitNpc.mesh.position.y=0.22;anyKill=true;AudioSys.chime();showToast('Neutralized • +$150');}
        vhHit(dm,hitHs,hitNpc.hp<=0);
      } else if(hitSol){
        anyHit=true; initAiTraits(hitSol,'soldier'); hitSol._underFire=4.5; hitSol._suppressed=(hitSol._suppressed||0)+2; hitSol._threatX=state.x; hitSol._threatZ=state.z; const dm=wp.damage*(hitHs?1.85:1); hitSol.hp-=dm; hitSol._hitReact=1; emitSmoke(hitPt.x,hitPt.y,hitPt.z,0xef4444);
        showTargetInfo(`${hitSol.name} • ${Math.max(0,Math.round(hitSol.hp))} HP`); addWanted(1);
        if(hitSol.hp<=0){hitSol.dead=true;hitSol.respawnTimer=18;hitSol.mesh.rotation.x=Math.PI/2;hitSol.mesh.position.y=0.22;state.cash+=200;saveProgress();anyKill=true;AudioSys.chime();showToast('Soldier neutralized! +$200');}
        vhHit(dm,hitHs,hitSol.hp<=0);
      } else if(hitPol){
        anyHit=true; initAiTraits(hitPol,'police'); hitPol._underFire=4.5; hitPol._suppressed=(hitPol._suppressed||0)+2; hitPol._threatX=state.x; hitPol._threatZ=state.z; const dm=wp.damage*(hitHs?1.8:1); hitPol.hp-=dm; hitPol._hitReact=1; emitSmoke(hitPt.x,hitPt.y,hitPt.z,0x38bdf8);
        showTargetInfo(`Officer • ${Math.max(0,Math.round(hitPol.hp))} HP`); addWanted(1);
        if(hitPol.hp<=0){hitPol.dead=true;hitPol.respawnTimer=14;hitPol.officer.rotation.x=Math.PI/2;hitPol.officer.position.y=0.22;if(window.UtilityAI&&UtilityAI.CrimeSystem)UtilityAI.CrimeSystem.notifyPoliceDeath(hitPol.ox,hitPol.oz);state.cash+=220;saveProgress();anyKill=true;AudioSys.chime();showToast('Officer neutralized! +$220');}
        vhHit(dm,hitHs,hitPol.hp<=0);
      } else if(hitBar){
        anyHit=true; initAiTraits(hitBar,'barricade'); hitBar._underFire=4.5; hitBar._suppressed=(hitBar._suppressed||0)+2; hitBar._threatX=state.x; hitBar._threatZ=state.z; const dm=wp.damage*(hitHs?1.85:1); hitBar.hp-=dm; hitBar._hitReact=1; emitSmoke(hitPt.x,hitPt.y,hitPt.z,0x60a5fa);
        showTargetInfo(`Roadblock Officer • ${Math.max(0,Math.round(hitBar.hp))} HP`); addWanted(2,true);
        if(hitBar.hp<=0){hitBar.dead=true;hitBar.respawnTimer=16;hitBar.officer.rotation.x=Math.PI/2;hitBar.officer.position.y=0.22;if(window.UtilityAI&&UtilityAI.CrimeSystem)UtilityAI.CrimeSystem.notifyPoliceDeath(hitBar.x,hitBar.z);state.cash+=240;saveProgress();anyKill=true;AudioSys.chime();showToast('Roadblock officer neutralized! +$240');}
        vhHit(dm,hitHs,hitBar.hp<=0);
      } else if(hitCar){
        anyHit=true;
        if(hitCar.vehType==='tank'){
          showTargetInfo('Armored Tank • Immune below .50 cal');
          emitSmoke(hitPt.x,hitPt.y,hitPt.z,0xe2e8f0);
          continue;
        }
        const dm=wp.damage*1.1; hitCar.hp-=dm; emitSmoke(hitPt.x,hitPt.y,hitPt.z,0xf59e0b);
        if(hitCar.isTraffic) alertTrafficOnShot(hitCar, 'hit', state.x, state.z, 14.0);
        // Vehicle HP hidden from HUD
        if(hitCar.isPolice)addWanted(1);
        if(hitCar.hp<=0){explodeVehicle(hitCar);anyKill=true;}
        vhHit(dm,false,hitCar.hp<=0);
      } else {
        emitSmoke(hitPt.x,hitPt.y,hitPt.z,0xcbd5e1);
      }
    }
    notifyAiNearMiss(origin, baseDir, wp.range);
    if (typeof onPlayerFiredInsideCafe === 'function') onPlayerFiredInsideCafe();
    if(anyHit){flashHit();AudioSys.hit();if(anyKill)missionEvent('kill');}
    state.pitch=Math.min(state.cameraMode==='1P'?1.15:0.72,state.pitch+wp.recoil*0.26);
    if(wp.ammo<=0&&wp.reserve>0)startReload();
    updateHud();
  }

  function applyWreckVisuals(v){
    if(!v) return;
    if(v.body && v.body.material){
      if(v.body.material.color) v.body.material.color.setHex(0x111827);
      if(typeof v.body.material.roughness === 'number') v.body.material.roughness = 0.96;
      if(typeof v.body.material.metalness === 'number') v.body.material.metalness = 0.05;
    }
    const ud = v.chassis && v.chassis.userData ? v.chassis.userData : null;
    if(ud){
      if(ud.hlMeshes) ud.hlMeshes.forEach(m=>{ m.visible = false; });
      if(ud.blMeshes) ud.blMeshes.forEach(m=>{ m.visible = false; });
      if(ud.lightbarMeshes) ud.lightbarMeshes.forEach(m=>{ m.visible = false; });
      if(ud.hlMat && ud.hlMat.color) ud.hlMat.color.setHex(0x05070a);
    }
    if(v.blMat && v.blMat.color) v.blMat.color.setHex(0x05070a);
    if(v.redBar){ v.redBar.visible = false; if(v.redBar.material && v.redBar.material.color) v.redBar.material.color.setHex(0x05070a); }
    if(v.blueBar){ v.blueBar.visible = false; if(v.blueBar.material && v.blueBar.material.color) v.blueBar.material.color.setHex(0x05070a); }
    if(Array.isArray(v.wheels) && v.wheels.length > 0){
      v.wheels.forEach((w, idx)=>{
        if(!w) return;
        if(idx === 0 || idx === 3){
          // Half-wheel / shredded rim effect
          w.visible = true;
          w.scale.set(1, 0.42, 1);
          w.position.y = 0.19;
          w.rotation.z = (idx === 0) ? 0.38 : -0.34;
        } else {
          // Blown off completely
          w.visible = false;
        }
      });
    }
  }
  function restoreCarVisuals(v){
    if(!v) return;
    const origCol = (v._origColor !== null && v._origColor !== undefined) ? v._origColor : (v.isPolice ? 0x0f172a : (v.spec && v.spec.color !== undefined ? v.spec.color : 0x64748b));
    if(v.body && v.body.material){
      if(v.body.material.color) v.body.material.color.setHex(origCol);
      const ud = v.chassis && v.chassis.userData ? v.chassis.userData : null;
      if(ud){
        if(typeof ud.origRoughness === 'number' && typeof v.body.material.roughness === 'number') v.body.material.roughness = ud.origRoughness;
        if(typeof ud.origMetalness === 'number' && typeof v.body.material.metalness === 'number') v.body.material.metalness = ud.origMetalness;
      }
    }
    const ud = v.chassis && v.chassis.userData ? v.chassis.userData : null;
    if(ud){
      if(ud.hlMeshes) ud.hlMeshes.forEach(m=>{ m.visible = true; });
      if(ud.blMeshes) ud.blMeshes.forEach(m=>{ m.visible = true; });
      if(ud.lightbarMeshes) ud.lightbarMeshes.forEach(m=>{ m.visible = true; });
      if(ud.hlMat && ud.hlMat.color) ud.hlMat.color.setHex(0xfef08a);
    }
    if(v.blMat && v.blMat.color) v.blMat.color.setHex(0x7f1d1d);
    if(v.redBar){ v.redBar.visible = true; if(v.redBar.material && v.redBar.material.color) v.redBar.material.color.setHex(0xef4444); }
    if(v.blueBar){ v.blueBar.visible = true; if(v.blueBar.material && v.blueBar.material.color) v.blueBar.material.color.setHex(0x3b82f6); }
    if(Array.isArray(v.wheels) && v.wheels.length > 0){
      v.wheels.forEach(w=>{
        if(!w) return;
        w.visible = true;
        w.scale.set(1, 1, 1);
        w.position.y = 0.41;
        w.rotation.z = 0;
      });
    }
  }
  function explodeVehicle(v){
    if(v.dead)return; v.dead=true; v.hp=0; v.respawnTimer=18; AudioSys.boom();
    spawnShockwave(v.x,v.y,v.z,0xf97316,12); spawnShockwave(v.x,v.y+0.5,v.z,0xfde047,8);
    state.shakeAmp=Math.max(state.shakeAmp,0.34);
    if(state.inVehicle===v){damagePlayer(65,true);exitVehicle();}
    for(let i=0;i<16;i++)emitSmoke(v.x+(Math.random()-0.5)*3,v.y+1+Math.random()*2,v.z+(Math.random()-0.5)*3,i%2===0?0xf97316:0x1e293b);
    applyWreckVisuals(v);
    if(v.isPolice){if(window.UtilityAI&&UtilityAI.CrimeSystem)UtilityAI.CrimeSystem.notifyPoliceDeath(v.x,v.z);addWanted(2,true);state.cash+=300;saveProgress();showToast('Police cruiser destroyed! +$300');}
    missionEvent('car_boom');
  }
  function startReload(){ const wp=WEAPONS[state.weaponIdx]; if(state.reloading||state._bikeCrashPhase||state._bikePickup||wp.id==='fists'||wp.ammo>=wp.magSize||wp.reserve<=0)return; state.reloading=true; state.reloadProg=0; $('reloadWrap').style.display='block'; }
  function triggerInspect(){ if(!state.inVehicle)state.inspectAnim=1; }
  function addWanted(pts,force=false){
    if(!force && totT - state.lastWantedBump < 1.2) return;
    state.lastWantedBump = totT;
    state.heat=Math.min(100,state.heat+pts*18);
    const nw=Math.min(5,Math.max(state.wanted,Math.ceil(state.heat/20)));
    if(nw>state.wanted){state.wanted=nw;showToast(`Wanted Level: ${'★'.repeat(nw)}`);}
    state.evading=false;state.evadeTimer=0;
  }

  function openModShop(){
    const car = state.inVehicle;
    if(!car){
      showToast('To enter the garage and upgrade, arrive inside a vehicle!');
      return;
    }
    if(document.pointerLockElement)document.exitPointerLock();
    hideTargetInfo();
    state.activeModal='mod'; $('modCarTitle').textContent=`Vehicle: ${car.spec.name}`;
    missionEvent('mod_car');
    const sw=$('colorSwatches'); sw.innerHTML='';
    [0xef4444,0x22d3ee,0xf59e0b,0x22c55e,0xa855f7,0xf8fafc,0xec4899,0x0f172a].forEach(col=>{ const b=document.createElement('button'); b.className='color-swatch'; b.style.background='#'+col.toString(16).padStart(6,'0'); b.onclick=()=>{if(state.cash<150){showToast('Need $150');return;}state.cash-=150;if(car.body&&car.body.material&&car.body.material.color)car.body.material.color.setHex(col);car.spec.color=col;saveProgress();AudioSys.chime();updateHud();showToast('Paint updated!');}; sw.appendChild(b); });
    const ug=$('modUpgrades'); ug.innerHTML='';
    [{t:'Full Repair & Armor',p:250,fn:()=>{car.hp=car.spec.maxHp;car.dead=false;restoreCarVisuals(car);}},{t:'Engine & Speed Upgrade',p:650,fn:()=>{car.spec.maxSpeed+=5;car.spec.accel+=4;}},{t:'Full Nitro Turbo',p:500,fn:()=>{state.nitro=100;car.spec.maxSpeed+=3;}}].forEach(u=>{ const card=document.createElement('div'); card.className='wp-card'; card.innerHTML=`<div class="wc-row"><b>${u.t}</b><span>$${u.p}</span></div>`; const btn=document.createElement('button'); btn.className='btn-p'; btn.textContent='Install'; btn.onclick=()=>{if(state.cash<u.p){showToast('Not enough cash');return;}state.cash-=u.p;u.fn();saveProgress();AudioSys.chime();updateHud();showToast('Upgrade installed!');}; card.appendChild(btn); ug.appendChild(card); });
    $('modModal').classList.add('open');
  }
  let activeNpc=null;
  function isNearCafeWorker(){
    if(!cafeWorker || cafeWorker.dead || !cafeWorker.mesh || !cafeWorker.mesh.visible) return false;
    if(cafeWorker.mode === 'GONE' || cafeWorker.mode === 'EXIT_BACK_DOOR_IN' || cafeWorker.mode === 'EXIT_BACK_DOOR_OUT' || cafeWorker.mode === 'LEAVE_200M') return false;
    return Math.hypot(cafeWorker.x - state.x, cafeWorker.z - state.z) < 4.6 && Math.abs((cafeWorker.y || 0.22) - state.y) < 2.4;
  }
  function isPlayerArmedNow(){
    return WEAPONS.some(w => w.id !== 'fists' && w.owned);
  }
  function getPlayerResumeStats(){
    const t = state.playerTraits || { empathy: 5, fighter: 5, courage: 5, temper: 5 };
    const ownedWp = WEAPONS.find(w => w.id !== 'fists' && w.owned);
    const armed = Boolean(ownedWp);
    return {
      empathy: t.empathy,
      fighter: t.fighter,
      courage: t.courage,
      temper: t.temper,
      armed,
      weaponName: armed ? ownedWp.name : ''
    };
  }
  function _appendCafeMsg(text, who = 'npc'){
    const log = $('npcLog');
    const div = document.createElement('div');
    div.className = 'msg ' + who;
    div.textContent = text;
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
  }
  function _setCafeChoices(choices){
    const qr = $('npcQuickReplies');
    qr.className = 'qr-row cafe-choices';
    qr.innerHTML = '';
    choices.forEach(ch => {
      const b = document.createElement('button');
      b.className = 'qr-btn' + (ch.cls ? ' ' + ch.cls : '');
      b.textContent = ch.label;
      b.onclick = () => {
        if (typeof AudioSys !== 'undefined') AudioSys.hit();
        if (ch.echo !== false) _appendCafeMsg(ch.label, 'user');
        ch.onClick();
      };
      qr.appendChild(b);
    });
  }
  function _buyCafeDrinkFromChat(drinkIdx){
    const dr = ESPRESSO_DRINKS[drinkIdx];
    if (!dr) return;
    const _onShift = (typeof isCafeShiftActive === 'function' && isCafeShiftActive());
    const payPrice = _onShift ? Math.round(dr.price * 0.5) : dr.price;
    if ((state.cash || 0) < payPrice) {
      _appendCafeMsg(`You don't have enough cash (${dr.name} costs $${payPrice}).`, 'npc');
      _setCafeChoices([{ label: 'Back', cls: 'muted', onClick: () => _showCafeNode('ORDER_CATEGORY') }]);
      return;
    }
    state.cash -= payPrice;
    if (cafeCashRegisterRef && cafeCashRegisterRef.addAmount) {
      try { cafeCashRegisterRef.addAmount(payPrice); } catch(_){}
    }
    saveProgress();
    updateHud();
    if (typeof updateCashRegisterUI === 'function') updateCashRegisterUI();
    closeModals();
    givePlayerCoffee(drinkIdx);
    if (state.heldCoffee) state.heldCoffee._paid = true;
    if (typeof AudioSys !== 'undefined') AudioSys.chime();
    showToast(_onShift
      ? `Got ${dr.name} with employee discount! (-$${payPrice} to register)`
      : `Got ${dr.name}! (-$${payPrice} from pocket to register)`);
  }
  function _buyCafeDonutFromChat(flavor, label){
    const basePrice = 8;
    const _onShift = (typeof isCafeShiftActive === 'function' && isCafeShiftActive());
    const payPrice = _onShift ? Math.round(basePrice * 0.5) : basePrice;
    if ((state.cash || 0) < payPrice) {
      _appendCafeMsg(`You don't have enough cash (${label} Donut costs $${payPrice}).`, 'npc');
      _setCafeChoices([{ label: 'Back', cls: 'muted', onClick: () => _showCafeNode('ORDER_CATEGORY') }]);
      return;
    }
    let idx = cafeDonutsWorld.findIndex(d => d.flavor === flavor);
    if (idx < 0) idx = 0;
    state.cash -= payPrice;
    if (cafeCashRegisterRef && cafeCashRegisterRef.addAmount) {
      try { cafeCashRegisterRef.addAmount(payPrice); } catch(_){}
    }
    saveProgress();
    updateHud();
    if (typeof updateCashRegisterUI === 'function') updateCashRegisterUI();
    closeModals();
    givePlayerDonut(idx);
    if (state.heldDonut) state.heldDonut._paid = true;
    if (typeof AudioSys !== 'undefined') AudioSys.chime();
    showToast(_onShift
      ? `Got ${label} Donut with employee discount! (-$${payPrice} to register)`
      : `Got ${label} Donut! (-$${payPrice} from pocket to register)`);
  }
  function _renderResumeCardInLog(){
    const rs = getPlayerResumeStats();
    const log = $('npcLog');
    const card = document.createElement('div');
    card.className = 'resume-card';
    card.innerHTML = `
      <div class="resume-title">Resume — Player Profile</div>
      <div class="resume-grid">
        <div class="resume-row"><span>Empathy</span><span class="rv">${rs.empathy} / 10</span></div>
        <div class="resume-row"><span>Fighter</span><span class="rv">${rs.fighter} / 10</span></div>
        <div class="resume-row"><span>Courage</span><span class="rv">${rs.courage} / 10</span></div>
        <div class="resume-row"><span>Temper</span><span class="rv">${rs.temper} / 10</span></div>
        <div class="resume-row"><span>Cafe Job Level</span><span class="rv">${Math.min(10, (state.cafeJob && state.cafeJob.cafeLevel) || 0)} / 10</span></div>
        ${((state.cafeJob && state.cafeJob.cafeLevel) || 0) < 10 ? `<div class="resume-row"><span>Cups to Next Level</span><span class="rv">${(state.cafeJob && state.cafeJob.cupsBrewed) || 0} / ${(((state.cafeJob && state.cafeJob.cafeLevel) || 0) + 1) * 10}</span></div>` : `<div class="resume-row"><span>Cups to Next Level</span><span class="rv">MAX</span></div>`}
      </div>
      <div class="resume-armed ${rs.armed ? 'yes' : 'no'}">
        <span>Armed: ${rs.armed ? 'Yes' : 'No'}</span>
      </div>
    `;
    log.appendChild(card);
    log.scrollTop = log.scrollHeight;
  }
  function _showCafeNode(node){
    const stage = (state.cafeJob && state.cafeJob.stage) || 'idle';
    if (node === 'START_MORNING') {
      _appendCafeMsg('Good morning, would you like to buy something?', 'npc');
      _setCafeChoices([
        { label: 'Yes', cls: 'accent', onClick: () => _showCafeNode('ORDER_CATEGORY') },
        { label: 'Are you hiring?', cls: 'warn', onClick: () => _showCafeNode('INTERVIEW_INVITE') },
        { label: 'No', cls: 'muted', onClick: () => closeModals() }
      ]);
    } else if (node === 'ORDER_CATEGORY') {
      _appendCafeMsg('What would you like to order?', 'npc');
      _setCafeChoices([
        { label: 'Coffee', cls: 'accent', onClick: () => _showCafeNode('ORDER_COFFEE') },
        { label: 'Donuts', cls: 'warn', onClick: () => _showCafeNode('ORDER_DONUT') },
        { label: 'End Chat', cls: 'muted', onClick: () => closeModals() }
      ]);
    } else if (node === 'ORDER_COFFEE') {
      _appendCafeMsg('Which coffee can I make for you?', 'npc');
      _setCafeChoices([
        { label: 'Strong Cappuccino ($15)', cls: 'accent', onClick: () => _buyCafeDrinkFromChat(2) },
        { label: 'Golden Espresso ($12)', cls: 'warn', onClick: () => _buyCafeDrinkFromChat(1) },
        { label: 'Matcha Latte ($18)', cls: '', onClick: () => _buyCafeDrinkFromChat(0) },
        { label: 'Back', cls: 'muted', onClick: () => _showCafeNode('ORDER_CATEGORY') }
      ]);
    } else if (node === 'ORDER_DONUT') {
      _appendCafeMsg('Which donut would you like?', 'npc');
      _setCafeChoices([
        { label: 'Strawberry ($8)', cls: 'accent', onClick: () => _buyCafeDonutFromChat('strawberry', 'Strawberry') },
        { label: 'Chocolate ($8)', cls: 'warn', onClick: () => _buyCafeDonutFromChat('chocolate', 'Chocolate') },
        { label: 'Back', cls: 'muted', onClick: () => _showCafeNode('ORDER_CATEGORY') }
      ]);
    } else if (node === 'INTERVIEW_INVITE') {
      _appendCafeMsg('Actually yes, come for an interview in the evening.', 'npc');
      _setCafeChoices([
        {
          label: 'Sounds good, deal',
          cls: 'accent',
          onClick: () => {
            state.cafeJob.stage = 'interview_evening';
            closeModals();
            if (typeof AudioSys !== 'undefined') AudioSys.chime();
            showToast('Interview set for the evening! Return to the cafe at evening and talk to the worker.');
          }
        },
        { label: 'Never mind', cls: 'muted', onClick: () => closeModals() }
      ]);
    } else if (node === 'WAIT_FOR_EVENING') {
      _appendCafeMsg('It is still daylight, bro — come back in the evening or at night and we will talk about the job!', 'npc');
      _setCafeChoices([
        { label: 'I just came to buy something for now', cls: 'warn', onClick: () => _showCafeNode('ORDER_CATEGORY') },
        { label: 'Cool, I will be back in the evening', cls: 'muted', onClick: () => closeModals() }
      ]);
    } else if (node === 'EVENING_RETURN') {
      _appendCafeMsg('What do you say? Did you bring a resume?', 'npc');
      _setCafeChoices([
        { label: 'Yes', cls: 'accent', onClick: () => _showCafeNode('RESUME_VIEW') },
        { label: 'Nah bro, just here for coffee', cls: 'warn', onClick: () => _showCafeNode('ORDER_CATEGORY') }
      ]);
    } else if (node === 'RESUME_VIEW') {
      _renderResumeCardInLog();
      if (stage === 'employed') {
        _setCafeChoices([
          { label: 'Back', cls: 'muted', onClick: () => _showCafeNode('EMPLOYED_SHIFT') }
        ]);
      } else if (stage === 'training' || stage === 'apprentice') {
        _setCafeChoices([
          { label: 'Continue Training', cls: 'accent', onClick: () => closeModals() },
          { label: 'Back', cls: 'muted', onClick: () => _showCafeNode(stage === 'training' ? 'TRAINING_ACTIVE' : 'APPRENTICE_HUB') }
        ]);
      } else {
        _setCafeChoices([
          {
            label: 'Submit Resume',
            cls: 'accent',
            onClick: () => {
              _appendCafeMsg('Great, your resume looks solid — start your training shift. Customers come in, you serve coffee or donuts, and you get 30% of the money directly to your wallet. You must deposit the remaining 70% into the register, and do not leave with that money or the police will come to arrest you.', 'npc');
              _setCafeChoices([
                { label: 'Sounds great, let\'s go', cls: 'accent', onClick: () => _startCafeApprenticeship() }
              ]);
            }
          },
          { label: 'Just here for coffee for now', cls: 'muted', onClick: () => _showCafeNode('ORDER_CATEGORY') }
        ]);
      }
    } else if (node === 'TRAINING_ACTIVE') {
      const rem = cafeWorker ? Math.ceil(cafeWorker.trainingTimer || 0) : 0;
      const mins = Math.floor(rem / 60);
      const secs = String(rem % 60).padStart(2, '0');
      _appendCafeMsg(`I am watching your training shift — ${mins}:${secs} left. Keep running the counter!`, 'npc');
      _setCafeChoices([
        { label: 'Open Register', cls: 'accent', onClick: () => { closeModals(); if (typeof openCashRegister === 'function') openCashRegister(); } },
        { label: 'End Chat', cls: 'muted', onClick: () => closeModals() }
      ]);
    } else if (node === 'EMPLOYED_SHIFT') {
      _appendCafeMsg('Hey bro! What\'s up?', 'npc');
      _setCafeChoices([
        { label: 'Hey bro, I came to cover your shift', cls: 'accent', onClick: () => _sendCafeWorkerOutBackDoor() },
        { label: 'Order Coffee / Donuts', cls: 'warn', onClick: () => _showCafeNode('ORDER_CATEGORY') },
        { label: 'View Resume', cls: '', onClick: () => _showCafeNode('RESUME_VIEW') },
        { label: 'End Chat', cls: 'muted', onClick: () => closeModals() }
      ]);
    }
  }
  function _startCafeApprenticeship(){
    if (state.wanted > 0) { showToast('Cannot start a shift while wanted by police!'); closeModals(); return; }
    state.cafeJob.shiftStartLevel = state.cafeJob.cafeLevel || 0;
    state.cafeJob.shiftStartEmpathy = (state.playerTraits && state.playerTraits.empathy) || 5;
    state.cafeJob.stage = 'training';
    state.cafeJob.interviewDone = true;
    state.cafeJob.trainingDone = false;
    state.cafeJob.workerSentOff = false;
    missionEvent('cafe_hired');
    if (cafeWorker && !cafeWorker.dead) {
      cafeWorker.mode = 'WALK_ASIDE';
      cafeWorker.trainingTimer = 60.0; // 1 full minute watching player
      cafeWorker.canServe = false;
      cafeWorker.mesh.visible = true;
    }
    closeModals();
    if (typeof AudioSys !== 'undefined') AudioSys.chime();
    // Pull several available patrolling NPCs toward the café for a lively training rush
    let _rushCount = 0;
    const _cafeDoorRush = getCafeWorldPos(1.5, 0, 6.45);
    const _rushCands = npcs
      .filter(o => !o.dead && !o.isChild && o.state === 'PATROL')
      .sort((a, b) => Math.hypot(a.x - _cafeDoorRush.x, a.z - _cafeDoorRush.z) - Math.hypot(b.x - _cafeDoorRush.x, b.z - _cafeDoorRush.z));
    for (const c of _rushCands) {
      if (_rushCount >= 5) break;
      c.joy = 0.22;
      c._hadCoffee = false;
      c._cafeCd = 0;
      c.state = 'CAFE_VISIT';
      c._cafeStep = 0;
      c._cafeSlot = _rushCount % 2;
      const slotX = (_rushCount % 2 === 1) ? -2.45 : -1.65;
      c._cafePath = buildCafeEntryPath(c.x, c.z, slotX);
      c._cafeWpIdx = 0;
      c._cafeWaitTimer = 0;
      c._cafeHappyTimer = 0;
      c._cafeUnstaffedPenalized = false;
      _rushCount++;
    }
    showToast('Training started! The worker stepped aside to watch you for a minute.');
  }
  function _sendCafeWorkerOutBackDoor(){
    if (!cafeWorker || cafeWorker.dead) return;
    state.cafeJob.shiftStartLevel = state.cafeJob.cafeLevel || 0;
    state.cafeJob.shiftStartEmpathy = (state.playerTraits && state.playerTraits.empathy) || 5;
    state.cafeJob.workerSentOff = true;
    if ((state.cash || 0) >= 500 && !state.cafeOwned && !state.cafeJob.bossTalkDone && !state.cafeJob.donutsEmpty && (state.cafeJob.donutDepleteTimer || -1) < 0 && (state.cafeJob.donutDeliveryTimer || -1) < 0) {
      state.cafeJob.donutDepleteTimer = 8.0;
    }
    cafeWorker.mode = 'EXIT_BACK_DOOR_IN';
    cafeWorker.canServe = false;
    cafeWorker._navLock = null;
    cafeWorker.routeLockTimer = 30.0;
    const backExit = getCafeWorldPos(1.8, 0, -6.2);
    // Outward 200m straight line from back door (world -X direction)
    cafeWorker.leaveTarget = {
      x: Math.max(-210, Math.min(210, backExit.x - 200)),
      z: Math.max(-210, Math.min(210, backExit.z))
    };
    closeModals();
    if (typeof AudioSys !== 'undefined') AudioSys.chime();
    showToast('You relieved the worker! He is heading out the back door.');
  }
  function _openTrainingCompleteModal(){
    if (!cafeWorker || cafeWorker.dead) return;
    activeNpc = null;
    if (document.pointerLockElement) document.exitPointerLock();
    hideTargetInfo();
    state.activeModal = 'npc';
    $('npcName').textContent = 'Cafe Worker';
    $('npcRole').textContent = 'Training Complete';
    $('npcLog').innerHTML = '';
    const chatRow = $('npcInput') ? $('npcInput').closest('.chat-row') : null;
    if (chatRow) chatRow.style.display = 'none';
    _appendCafeMsg('Alright bro, looks like you got the hang of it — I will head out. Good luck!', 'npc');
    _setCafeChoices([
      {
        label: 'Thanks bro, good luck!',
        cls: 'accent',
        onClick: () => {
          state.cafeJob.stage = 'employed';
          state.cafeJob.trainingDone = true;
          _sendCafeWorkerOutBackDoor();
        }
      },
      {
        label: 'Cool, see you next shift',
        cls: 'muted',
        onClick: () => {
          state.cafeJob.stage = 'employed';
          state.cafeJob.trainingDone = true;
          if (cafeWorker && !cafeWorker.dead) {
            cafeWorker.mode = 'BEHIND_COUNTER';
            cafeWorker.canServe = true;
          }
          closeModals();
        }
      }
    ]);
    $('npcModal').classList.add('open');
  }

  // =========================================================================
  // BRINKS ARMORED CASH COLLECTOR (> $1000 in café register -> 10s–180s delay)
  // =========================================================================
  const brinksCollector = {
    active: false,
    mesh: null,
    x: 0, z: 0, y: 0.22,
    phase: 0,
    mode: 'IDLE', // 'IDLE' | 'ENTER_BACK_IN' | 'APPROACH_PLAYER' | 'WAIT_FOR_CASH' | 'EXIT_BACK_OUT'
    dispatchTimer: -1,
    cycleCompleted: false,
    autoOpenedIntro: false,
    autoOpenedReady: false,
    wpIdx: 0
  };
  const _brinksEnterWps = [
    () => getCafeWorldPos(1.8, 0, -6.4),
    () => getCafeWorldPos(1.8, 0, -3.95),
    () => getCafeWorldPos(1.25, 0, -2.65)
  ];
  const _brinksExitWps = [
    () => getCafeWorldPos(1.25, 0, -2.65),
    () => getCafeWorldPos(1.8, 0, -3.95),
    () => getCafeWorldPos(1.8, 0, -6.4),
    () => getCafeWorldPos(1.8, 0, -10.5),
    () => getCafeWorldPos(1.8, 0, -16.0)
  ];

  function isNearBrinksCollector() {
    if (!brinksCollector.active || !brinksCollector.mesh) return false;
    if (brinksCollector.mode !== 'WAIT_FOR_CASH' && brinksCollector.mode !== 'APPROACH_PLAYER') return false;
    return Math.hypot(brinksCollector.x - state.x, brinksCollector.z - state.z) < 4.2;
  }

  function spawnBrinksCollector() {
    if (brinksCollector.active || typeof createSpecialPersonMesh !== 'function') return;
    const sp = getCafeWorldPos(1.8, 0, -7.2);
    const m = createSpecialPersonMesh('brinks');
    m.position.set(sp.x, sp.y, sp.z);
    scene.add(m);
    brinksCollector.mesh = m;
    brinksCollector.x = sp.x;
    brinksCollector.z = sp.z;
    brinksCollector.y = sp.y;
    brinksCollector.phase = 0;
    brinksCollector.wpIdx = 0;
    brinksCollector.mode = 'ENTER_BACK_IN';
    brinksCollector.active = true;
    brinksCollector.cycleCompleted = true;
    brinksCollector.autoOpenedIntro = false;
    brinksCollector.autoOpenedReady = false;
    if (typeof AudioSys !== 'undefined') AudioSys.chime();
    showToast('A Brinks guard entered through the back door to collect the cash!');
  }

  function openBrinksChat() {
    if (!brinksCollector.active) return;
    missionEvent('brinks_talk');
    activeNpc = null;
    if (document.pointerLockElement) document.exitPointerLock();
    hideTargetInfo();
    state.activeModal = 'npc';
    $('npcName').textContent = 'Brinks Guard';
    $('npcRole').textContent = 'Armored Cash Pickup';
    $('npcLog').innerHTML = '';
    const chatRow = $('npcInput') ? $('npcInput').closest('.chat-row') : null;
    if (chatRow) chatRow.style.display = 'none';

    const regTotal = (cafeCashRegisterRef && cafeCashRegisterRef.getState)
      ? Math.round(cafeCashRegisterRef.getState().total || 0)
      : 0;
    const pocket = Math.round(state.regPocket || 0);

    _appendCafeMsg('Hello, I am here from the bank to collect the cash from the register.', 'npc');

    if (regTotal > 0) {
      _setCafeChoices([
        { label: 'Sure, bringing it to you', cls: 'accent', onClick: () => closeModals() }
      ]);
    } else if (pocket > 0) {
      _setCafeChoices([
        {
          label: 'Sure, bringing it to you',
          cls: 'accent',
          onClick: () => {
            _appendCafeMsg('Sure, bringing it to you', 'user');
            _setCafeChoices([
              {
                label: `Hand over ${pocket}`,
                cls: 'accent',
                onClick: () => {
                  const handed = Math.round(state.regPocket || 0);
                  state.regPocket = 0;
                  if (state.cafeJob) {
                    state.cafeJob.stolenCashPending = 0;
                    state.cafeJob.tookMoneyFromReg = false;
                    state.cafeJob.theftWantedTriggered = false;
                  }
                  if (typeof updateCashRegisterUI === 'function') updateCashRegisterUI();
                  if (typeof AudioSys !== 'undefined') AudioSys.chime();
                  brinksCollector.mode = 'EXIT_BACK_OUT';
                  brinksCollector.wpIdx = 0;
                  closeModals();
                  showToast(`Handed $${handed} to the Brinks guard! He is exiting through the back door.`);
                }
              },
              { label: 'Back', cls: 'muted', onClick: () => closeModals() }
            ]);
          }
        },
        { label: 'Back', cls: 'muted', onClick: () => closeModals() }
      ]);
    } else {
      _appendCafeMsg('The register is empty right now. I will return once over $1000 builds up.', 'npc');
      _setCafeChoices([
        {
          label: 'Register is empty',
          cls: 'muted',
          onClick: () => {
            brinksCollector.mode = 'EXIT_BACK_OUT';
            brinksCollector.wpIdx = 0;
            closeModals();
          }
        }
      ]);
    }
    $('npcModal').classList.add('open');
  }

  function updateBrinksCollector(dt, totT) {
    if (brinksCollector._lastFrameT === totT) return;
    brinksCollector._lastFrameT = totT;
    const regTotal = (cafeCashRegisterRef && cafeCashRegisterRef.getState)
      ? Math.round(cafeCashRegisterRef.getState().total || 0)
      : 0;
    if (!brinksCollector.active) {
      if (regTotal <= 1000) {
        brinksCollector.dispatchTimer = -1;
        if (brinksCollector.cycleCompleted && regTotal < 1000) {
          brinksCollector.cycleCompleted = false;
        }
      } else if (!brinksCollector.cycleCompleted && isCafeShiftActive()) {
        if (brinksCollector.dispatchTimer < 0) {
          // Random delay between 10 seconds and 3 minutes (180 seconds)
          brinksCollector.dispatchTimer = 10 + Math.random() * 170;
        } else {
          brinksCollector.dispatchTimer -= dt;
          if (brinksCollector.dispatchTimer <= 0) {
            brinksCollector.dispatchTimer = -1;
            spawnBrinksCollector();
          }
        }
      }
      return;
    }

    const m = brinksCollector.mesh;
    if (!m) { brinksCollector.active = false; brinksCollector.mode = 'IDLE'; return; }

    const walkBrinksTo = (tgt, spd) => {
      const dx = tgt.x - brinksCollector.x;
      const dz = tgt.z - brinksCollector.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.45) return true;
      const step = Math.min(d, spd * dt);
      brinksCollector.x += (dx / d) * step;
      brinksCollector.z += (dz / d) * step;
      m.position.set(brinksCollector.x, brinksCollector.y, brinksCollector.z);
      m.rotation.y = Math.atan2(-dx, -dz);
      brinksCollector.phase += dt * spd * 2.1;
      if (m.visible && m.userData) applyWalkRig(m.userData, brinksCollector.phase, 0.72, totT);
      return false;
    };

    if (brinksCollector.mode === 'ENTER_BACK_IN') {
      const wpFn = _brinksEnterWps[brinksCollector.wpIdx];
      if (!wpFn) {
        brinksCollector.mode = 'APPROACH_PLAYER';
      } else if (walkBrinksTo(wpFn(), 2.35)) {
        brinksCollector.wpIdx++;
        if (brinksCollector.wpIdx >= _brinksEnterWps.length) {
          brinksCollector.mode = 'APPROACH_PLAYER';
        }
      }
    } else if (brinksCollector.mode === 'APPROACH_PLAYER') {
      const spot = getCafeWorldPos(1.25, 0, -2.65);
      if (walkBrinksTo(spot, 2.2)) {
        brinksCollector.mode = 'WAIT_FOR_CASH';
        const dPlayer = Math.hypot(state.x - brinksCollector.x, state.z - brinksCollector.z);
        if (!brinksCollector.autoOpenedIntro && dPlayer < 5.0 && !state.activeModal && !state.inCashRegister && !state.inEspressoShop) {
          brinksCollector.autoOpenedIntro = true;
          openBrinksChat();
        }
      }
    } else if (brinksCollector.mode === 'WAIT_FOR_CASH') {
      const dx = state.x - brinksCollector.x;
      const dz = state.z - brinksCollector.z;
      const dPlayer = Math.hypot(dx, dz);
      m.rotation.y = Math.atan2(-dx, -dz);
      m.position.set(brinksCollector.x, brinksCollector.y + Math.sin(totT * 1.6) * 0.008, brinksCollector.z);
      if (m.visible && m.userData) applyWalkRig(m.userData, 0, 0, totT);
      if (!state.activeModal && !state.inCashRegister && !state.inEspressoShop && dPlayer < 5.0) {
        if (!brinksCollector.autoOpenedIntro) {
          brinksCollector.autoOpenedIntro = true;
          openBrinksChat();
        } else if (!brinksCollector.autoOpenedReady && regTotal === 0 && Math.round(state.regPocket || 0) > 0) {
          brinksCollector.autoOpenedReady = true;
          openBrinksChat();
        }
      }
    } else if (brinksCollector.mode === 'EXIT_BACK_OUT') {
      const wpFn = _brinksExitWps[brinksCollector.wpIdx];
      if (!wpFn) {
        scene.remove(m);
        brinksCollector.mesh = null;
        brinksCollector.active = false;
        brinksCollector.mode = 'IDLE';
      } else if (walkBrinksTo(wpFn(), 2.35)) {
        brinksCollector.wpIdx++;
        if (brinksCollector.wpIdx >= _brinksExitWps.length) {
          scene.remove(m);
          brinksCollector.mesh = null;
          brinksCollector.active = false;
          brinksCollector.mode = 'IDLE';
        }
      }
    }
  }

  function updateCafeWorkerBehavior(dt, totT){
    if (!cafeWorker || cafeWorker.dead || !cafeWorker.mesh) return;
    if (totT === _lastCafeWorkerTickT) return; // guard: tick only ONCE per frame
    _lastCafeWorkerTickT = totT;

    const w = cafeWorker;
    // Auto-return worker inside behind the counter whenever player moves > 50m away after replacing them
    const _distPlCafe = Math.hypot(state.x - CAFE_POS.x, state.z - CAFE_POS.z);
    // Passive worker income when player is > 50m away from cafe: +$200 every 4 minutes (240s) directly into register!
    if (w.mode === 'BEHIND_COUNTER' && _distPlCafe > 50 && cafeCashRegisterRef && cafeCashRegisterRef.addMoney) {
      if (!state.cafeJob) state.cafeJob = {};
      state.cafeJob.passiveIncomeTimer = (state.cafeJob.passiveIncomeTimer || 0) + dt;
      if (state.cafeJob.passiveIncomeTimer >= 240) {
        state.cafeJob.passiveIncomeTimer -= 240;
        try { cafeCashRegisterRef.addMoney(200); } catch(_){}
      }
    }
    // Cancel cafe training immediately if player leaves the cafe or gets a wanted star
    if (state.cafeJob && state.cafeJob.stage === 'training' && (!isPlayerInsideCafe() || state.wanted > 0)) {
      const _leftCafe = !isPlayerInsideCafe();
      state.cafeJob.stage = 'idle';
      state.cafeJob.trainingDone = false;
      state.cafeJob.workerSentOff = false;
      w.trainingTimer = 0;
      w.mode = 'BEHIND_COUNTER';
      w.canServe = true;
      if (w.mesh) w.mesh.visible = true;
      showToast(_leftCafe ? 'Training ended because you left the cafe.' : 'Training ended because the police are after you.');
    }
    // Theft check: leaving cafe after taking money from register -> 2 wanted stars + WIPE all shift gains & lower empathy/level!
    if (state.cafeJob && !isPlayerInsideCafe()) {
      const stoleCash = !!(state.cafeJob.tookMoneyFromReg || (state.regSessionTaken || 0) > (state.regSessionAdded || 0));
      if (stoleCash && !state.cafeJob.theftWantedTriggered) {
        state.cafeJob.theftWantedTriggered = true;
        // Revert any level/empathy gained during this shift AND penalize overall score!
        if (typeof state.cafeJob.shiftStartLevel === 'number') {
          state.cafeJob.cafeLevel = Math.max(0, Math.min(state.cafeJob.cafeLevel || 0, state.cafeJob.shiftStartLevel) - 1);
        }
        if (state.playerTraits && typeof state.cafeJob.shiftStartEmpathy === 'number') {
          state.playerTraits.empathy = Math.max(0, Math.min(state.playerTraits.empathy || 5, state.cafeJob.shiftStartEmpathy) - 1);
        }
        if (state.wanted < 2) addWanted(2, true);
        missionEvent('rob_cafe');
        showToast('🚨 Fled with register cash! 2 wanted stars — shift bonuses cleared and rating dropped.');
      }
      if (state.cafeJob.robRegisterOpenUntil && totT >= state.cafeJob.robRegisterOpenUntil) {
        state.cafeJob.robRegisterOpenUntil = 0;
      }
      state.cafeJob.continuousDutySec = 0;
      state.cafeJob.fatigueWarned = false;
    }
    // Fatigue only: >6 min continuous inside cafe/register lowers mood (level ONLY rises by actually brewing coffee!)
    if (state.cafeJob && isCafeShiftActive() && (isPlayerInsideCafe() || state.inCashRegister)) {
      state.cafeJob.continuousDutySec = (state.cafeJob.continuousDutySec || 0) + dt;
      if (state.cafeJob.continuousDutySec > 360) {
        state.joy = Math.max(0.05, (state.joy !== undefined ? state.joy : 1.0) - dt * 0.025);
        if (!state.cafeJob.fatigueWarned) {
          state.cafeJob.fatigueWarned = true;
          showToast('😓 Stayed at the register over 6 minutes straight — your mood dropped!');
        }
      }
    }
    if (_distPlCafe > 50 && (w.mode === 'GONE' || w.mode === 'LEAVE_200M' || w.mode === 'EXIT_BACK_DOOR_IN' || w.mode === 'EXIT_BACK_DOOR_OUT' || (state.cafeJob && state.cafeJob.workerSentOff))) {
      const homePos = getCafeWorldPos(-1.95, 0, -2.75);
      w.x = homePos.x; w.z = homePos.z;
      w.mode = 'BEHIND_COUNTER';
      w.canServe = true;
      w.leaveTarget = null;
      w._navLock = null;
      w.mesh.position.set(w.x, 0.22, w.z);
      w.mesh.visible = true;
      if (state.cafeJob) state.cafeJob.workerSentOff = false;
    }
    // Tick worker coffee handover animation (cancels/completes immediately if player leaves cafe!)
    if (activeWorkerHandover) {
      const h = activeWorkerHandover;
      if (!isPlayerInsideCafe() || !h.cust || h.cust.dead) {
        if (h.mesh) scene.remove(h.mesh);
        if (w.mesh && w.mesh.userData && w.mesh.userData.shoulderR) {
          w.mesh.userData.shoulderR.rotation.x = 0;
          if (w.mesh.userData.elbowR) w.mesh.userData.elbowR.rotation.x = 0;
        }
        if (h.cust && !h.cust.dead && !h.cust._hadCoffee) {
          h.cust.joy = 1.0; h.cust._hadCoffee = true;
          h.cust._cafeStep = 4; h.cust._cafeHappyTimer = 1.5; h.cust._cafeCd = _getCafeRepeatCooldown();
          _assignCafeLocationSwap(h.cust);
        }
        activeWorkerHandover = null;
      } else {
        h.t += dt;
        const p = Math.min(1, h.t / h.dur);
        const smooth = p * p * (3 - 2 * p);
        h.mesh.position.lerpVectors(h.startPos, h.endPos, smooth);
        h.mesh.position.y += Math.sin(p * Math.PI) * 0.18;
        w.mesh.rotation.y = Math.atan2(-(h.cust.x - w.x), -(h.cust.z - w.z));
        if (w.mesh.userData && w.mesh.userData.shoulderR) {
          w.mesh.userData.shoulderR.rotation.x = 1.05 * Math.sin(p * Math.PI);
          if (w.mesh.userData.elbowR) w.mesh.userData.elbowR.rotation.x = 0.25;
        }
        if (p >= 1) {
          scene.remove(h.mesh);
          if (w.mesh.userData && w.mesh.userData.shoulderR) {
            w.mesh.userData.shoulderR.rotation.x = 0;
            if (w.mesh.userData.elbowR) w.mesh.userData.elbowR.rotation.x = 0;
          }
          h.cust.joy = 1.0; h.cust._hadCoffee = true;
          h.cust._cafeStep = 4; h.cust._cafeHappyTimer = 1.5; h.cust._cafeCd = _getCafeRepeatCooldown();
          _assignCafeLocationSwap(h.cust);
          if (cafeCashRegisterRef && cafeCashRegisterRef.addAmount) {
            const saleAmt = (h.cust._cafeOrder && h.cust._cafeOrder.price) || 12;
            try { cafeCashRegisterRef.addAmount(saleAmt); } catch(_){}
          }
          activeWorkerHandover = null;
        }
      }
    }
    const moveTowardLocal = (lx, lz, spd) => {
      const tgt = getCafeWorldPos(lx, 0, lz);
      const dx = tgt.x - w.x;
      const dz = tgt.z - w.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.14) return true;
      const step = Math.min(d, spd * dt);
      w.x += (dx / d) * step;
      w.z += (dz / d) * step;
      w.mesh.position.set(w.x, 0.22, w.z);
      w.mesh.rotation.y = Math.atan2(-dx, -dz);
      w.phase = (w.phase || 0) + dt * 6.5;
      if (w.mesh.userData) applyWalkRig(w.mesh.userData, w.phase, 0.72, totT);
      return false;
    };

    if (w.mode === 'GONE') {
      w.mesh.visible = false;
      return;
    }

    if (w.mode === 'BEHIND_COUNTER') {
      const home = getCafeWorldPos(-1.95, 0, -2.75);
      const distHome = Math.hypot(home.x - w.x, home.z - w.z);
      if (distHome > 0.25) {
        moveTowardLocal(-1.95, -2.75, 2.2);
      } else if (w.mesh.visible) {
        w.phase = (w.phase || 0) + dt * 1.6;
        if (w.mesh.userData) applyWalkRig(w.mesh.userData, w.phase, 0.03, totT);
      }
      return;
    }

    if (w.mode === 'WALK_ASIDE') {
      // Right from customer view (+Z looking -Z) / Left from seller view (-Z looking +Z) => +X side near counter entrance
      const arrived = moveTowardLocal(1.25, -2.65, 2.0);
      if (arrived) w.mode = 'WATCHING_PLAYER';
      return;
    }

    if (w.mode === 'WATCHING_PLAYER') {
      // Always look at the player while managing the café during 1-minute training
      const dx = state.x - w.x;
      const dz = state.z - w.z;
      if (Math.hypot(dx, dz) > 0.05) {
        const tgtYaw = Math.atan2(-dx, -dz);
        let diff = tgtYaw - w.mesh.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        w.mesh.rotation.y += diff * Math.min(1, dt * 6);
      }
      w.phase = (w.phase || 0) + dt * 1.5;
      if (w.mesh.userData) applyWalkRig(w.mesh.userData, w.phase, 0.03, totT);

      if (w.trainingTimer > 0) {
        w.trainingTimer = Math.max(0, w.trainingTimer - dt);
        if (w.trainingTimer === 0) {
          w.mode = 'TRAINING_COMPLETE_WAIT';
          if (typeof AudioSys !== 'undefined') AudioSys.chime();
          showToast('Training minute complete! The worker is impressed.');
        }
      }
      return;
    }

    if (w.mode === 'TRAINING_COMPLETE_WAIT') {
      if (!isPlayerInsideCafe() || state.wanted > 0) {
        if (state.cafeJob) {
          state.cafeJob.stage = 'idle';
          state.cafeJob.trainingDone = false;
          state.cafeJob.workerSentOff = false;
        }
        w.trainingTimer = 0;
        w.mode = 'BEHIND_COUNTER';
        w.canServe = true;
        if (w.mesh) w.mesh.visible = true;
        return;
      }
      w.phase = (w.phase || 0) + dt * 1.5;
      if (w.mesh.userData) applyWalkRig(w.mesh.userData, w.phase, 0.03, totT);
      if (!state.activeModal && !state.inCashRegister && !state.inEspressoShop && !state.inWallShop) {
        w.mode = 'BEHIND_COUNTER';
        _openTrainingCompleteModal();
      }
      return;
    }

    if (w.mode === 'EXIT_BACK_DOOR_IN') {
      // Walk to inside of back door (1.8, -3.95) and swing it open
      if (cafeBackDoorRef) cafeBackDoorRef.state.open = true;
      const reachedIn = moveTowardLocal(1.8, -3.95, 2.25);
      if (reachedIn) w.mode = 'EXIT_BACK_DOOR_OUT';
      return;
    }

    if (w.mode === 'EXIT_BACK_DOOR_OUT') {
      if (cafeBackDoorRef) cafeBackDoorRef.state.open = true;
      const reachedOut = moveTowardLocal(1.8, -6.4, 2.25);
      if (reachedOut) {
        if (cafeBackDoorRef) cafeBackDoorRef.state.open = false;
        w._navLock = null;
        w.mode = 'LEAVE_200M';
      }
      return;
    }

    if (w.mode === 'LEAVE_200M' && w.leaveTarget) {
      const distGoal = Math.hypot(w.leaveTarget.x - w.x, w.leaveTarget.z - w.z);
      if (distGoal < 5.5) {
        w.mode = 'GONE';
        w.mesh.visible = false;
        return;
      }
      if (w.routeLockTimer > 0) w.routeLockTimer = Math.max(0, w.routeLockTimer - dt);
      // Uses UtilityAI pathing so he respects sidewalks, crosswalks, and detours around dead-ends toward the 200m straight-line goal
      const mv = UtilityAI.followLockedPath(w, w.x, w.z, w.leaveTarget.x, w.leaveTarget.z, null, null, 2.35, dt, 'normal');
      w.x = mv.x;
      w.z = mv.z;
      w.mesh.position.set(w.x, 0.22, w.z);
      w.mesh.rotation.y = Math.atan2(-mv.dirX, -mv.dirZ);
      w.phase = (w.phase || 0) + dt * 6.8;
      if (w.mesh.userData) applyWalkRig(w.mesh.userData, w.phase, 0.78, totT);
    }
  }
  function openCafeWorkerChat(){
    if (!cafeWorker || cafeWorker.dead) return;
    if (state.wanted > 0) { showToast('Cannot talk to the cafe worker while wanted by police!'); return; }
    activeNpc = null;
    if (document.pointerLockElement) document.exitPointerLock();
    hideTargetInfo();
    state.activeModal = 'npc';
    $('npcName').textContent = 'Cafe Worker';
    $('npcRole').textContent = state.cafeJob.stage === 'apprentice' ? 'Shift Manager • Training Active' : 'Barista • Coffee Counter';
    $('npcLog').innerHTML = '';
    const chatRow = $('npcInput') ? $('npcInput').closest('.chat-row') : null;
    if (chatRow) chatRow.style.display = 'none';
    const stage = (state.cafeJob && state.cafeJob.stage) || 'idle';
    if (stage === 'employed') {
      _showCafeNode('EMPLOYED_SHIFT');
    } else if (stage === 'training') {
      _showCafeNode('TRAINING_ACTIVE');
    } else if (stage === 'interview_evening') {
      // Sunset (1) or Night (2) counts as evening!
      if (state.timeMode === 1 || state.timeMode === 2) {
        _showCafeNode('EVENING_RETURN');
      } else {
        _showCafeNode('WAIT_FOR_EVENING');
      }
    } else if (state.cafeJob && state.cafeJob.stoleDuringTraining && !state.cafeJob.trainingTheftConfronted) {
      state.cafeJob.trainingTheftConfronted = true;
      state.cafeJob.stoleDuringTraining = false;
      if (!state.playerTraits) state.playerTraits = { empathy: 5, fighter: 5, courage: 5, temper: 5 };
      state.playerTraits.empathy = Math.max(0, (state.playerTraits.empathy || 5) - 2);
      state.cafeJob.cafeLevel = Math.max(0, (state.cafeJob.cafeLevel || 0) - 1);
      _appendCafeMsg('Seriously bro! You took cash from the register during training. That hurt your empathy and resume.', 'npc');
      _setCafeChoices([{ label: 'My bad...', cls: 'muted', onClick: () => closeModals() }]);
    } else if (state.cafeJob && state.cafeJob.firedCooldownUntil && totT < state.cafeJob.firedCooldownUntil) {
      const rem = Math.ceil(state.cafeJob.firedCooldownUntil - totT);
      _appendCafeMsg(`Get out, you are not hired! Come back in ${rem} seconds if you calm down.`, 'npc');
      _setCafeChoices([{ label: 'Alright, I am leaving', cls: 'muted', onClick: () => closeModals() }]);
    } else {
      // Never worked here => ALWAYS repeat the initial morning conversation (buy coffee/donuts or ask about a job)
      _showCafeNode('START_MORNING');
    }
    $('npcModal').classList.add('open');
  }
  function openNpcChat(npc){
    activeNpc=npc; if(document.pointerLockElement)document.exitPointerLock();
    hideTargetInfo();
    state.activeModal='npc'; $('npcName').textContent=npc.tpl.name; $('npcRole').textContent=npc.tpl.role;
    const chatRow = $('npcInput') ? $('npcInput').closest('.chat-row') : null;
    if (chatRow) chatRow.style.display = 'flex';
    const log=$('npcLog'); log.innerHTML='';
    if (npc._orderAccepted && npc._cafeOrder) {
      const mOrd=document.createElement('div'); mOrd.className='msg npc';
      mOrd.textContent=npc._lastOrderMsg || `Hi, I'd like a ${npc._cafeOrder.name}`;
      log.appendChild(mOrd);
      const mAcc=document.createElement('div'); mAcc.className='msg user';
      mAcc.textContent='Got it, bro';
      log.appendChild(mAcc);
      const mRem=document.createElement('div'); mRem.className='msg npc';
      mRem.textContent=`Order reminder: ${npc._cafeOrder.name}`;
      log.appendChild(mRem);
    } else {
      const m=document.createElement('div'); m.className='msg npc'; m.textContent=npc.tpl.greeting; log.appendChild(m);
    }
    const qr=$('npcQuickReplies'); qr.className='qr-row'; qr.innerHTML='';
    (npc.tpl.quick||['Where is the gun shop?']).forEach(q=>{ const b=document.createElement('button'); b.className='qr-btn'; b.textContent=q; b.onclick=()=>sendNpcMsg(q); qr.appendChild(b); });
    $('npcModal').classList.add('open');
  }
  function sendNpcMsg(txt){ if(!txt.trim()||!activeNpc)return; const log=$('npcLog'); const u=document.createElement('div'); u.className='msg user'; u.textContent=txt; log.appendChild(u); const r=document.createElement('div'); r.className='msg npc'; r.textContent=npcReply(activeNpc,txt); log.appendChild(r); log.scrollTop=log.scrollHeight; $('npcInput').value=''; }
  function closeModals(){ state.activeModal=null; $('modModal').classList.remove('open'); $('npcModal').classList.remove('open'); const chatRow = $('npcInput') ? $('npcInput').closest('.chat-row') : null; if (chatRow) chatRow.style.display = 'flex'; }



  // =========================================================================
  // CAFE BOSS DONUT DELIVERY, RESTOCK ANIMATION, TALK & BUY CAFE ($500)
  // =========================================================================
  const cafeBoss = {
    active: false,
    mesh: null,
    boxGroup: null,
    boxDonuts: [],
    x: 0, y: 0, z: 0,
    phase: 0,
    mode: 'IDLE', // ENTER -> RESTOCK -> TALK_WAIT -> EXIT -> DONE
    wpIdx: 0,
    restockT: 0,
    restockDoneCount: 0,
    talkOpened: false,
    _lastFrameT: -1
  };

  function _ensureDonutOrigTransform(dn) {
    if (!dn || !dn.group || dn._origTransformSaved) return;
    dn._origScaleX = dn.group.scale.x;
    dn._origScaleY = dn.group.scale.y;
    dn._origScaleZ = dn.group.scale.z;
    dn._origPosX = dn.group.position.x;
    dn._origPosY = dn.group.position.y;
    dn._origPosZ = dn.group.position.z;
    dn._origRotX = dn.group.rotation.x;
    dn._origRotY = dn.group.rotation.y;
    dn._origRotZ = dn.group.rotation.z;
    dn._origTransformSaved = true;
  }

  function _setDonutDisplayVisible(vis) {
    if (!Array.isArray(cafeDonutsWorld)) return;
    for (let i = 0; i < cafeDonutsWorld.length; i++) {
      const dn = cafeDonutsWorld[i];
      if (!dn || !dn.group) continue;
      _ensureDonutOrigTransform(dn);
      dn.group.visible = vis;
      if (vis) {
        dn.group.scale.set(dn._origScaleX, dn._origScaleY, dn._origScaleZ);
        dn.group.position.set(dn._origPosX, dn._origPosY, dn._origPosZ);
        dn.group.rotation.set(dn._origRotX, dn._origRotY, dn._origRotZ);
        dn._restockFrac = 1;
      }
    }
  }

  function orderCafeDonuts() {
    if (!state.cafeJob || !state.cafeJob.donutsEmpty) return;
    if (cafeBoss.active || state.cafeJob.donutDeliveryTimer > 0) {
      showToast('Donut delivery is already on the way!');
      return;
    }
    state.cafeJob.donutDeliveryTimer = 20.0;
    if (typeof AudioSys !== 'undefined') AudioSys.chime();
    showToast('Donuts ordered! The Cafe Boss will arrive in 20 seconds.');
    updateCafeShopModeUI();
  }

  function _buildBossDonutBox() {
    const box = new THREE.Group();
    const cardMat = new THREE.MeshStandardMaterial({ color: 0xf4ece1, roughness: 0.85, metalness: 0.02 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.55 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.12, 0.38), cardMat);
    box.add(base);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.035, 0.39), trimMat);
    stripe.position.y = 0.04;
    box.add(stripe);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.025, 0.36), cardMat);
    lid.position.set(0, 0.22, -0.18);
    lid.rotation.x = -1.15;
    box.add(lid);

    const miniDonuts = [];
    const flavors = [0xf472b6, 0x6b3e26, 0xfbbf24, 0xf472b6, 0x6b3e26, 0xf9a8d4];
    for (let i = 0; i < 6; i++) {
      const col = i % 3, row = Math.floor(i / 3);
      const dm = new THREE.Mesh(
        new THREE.TorusGeometry(0.055, 0.024, 8, 12),
        new THREE.MeshStandardMaterial({ color: flavors[i], roughness: 0.38 })
      );
      dm.rotation.x = Math.PI / 2;
      dm.position.set((col - 1) * 0.145, 0.078, (row - 0.5) * 0.14);
      box.add(dm);
      miniDonuts.push(dm);
    }
    return { box, miniDonuts };
  }

  function spawnCafeBossWithDonuts() {
    if (cafeBoss.active) return;
    const sp = getCafeWorldPos(0.1, 0, 10.6);
    const m = (typeof createSpecialPersonMesh === 'function')
      ? createSpecialPersonMesh('brinks')
      : new THREE.Group();
    const { box, miniDonuts } = _buildBossDonutBox();
    box.position.set(0, 1.06, -0.38);
    m.add(box);
    m.position.set(sp.x, sp.y, sp.z);
    scene.add(m);

    cafeBoss.mesh = m;
    cafeBoss.boxGroup = box;
    cafeBoss.boxDonuts = miniDonuts;
    cafeBoss.x = sp.x;
    cafeBoss.y = sp.y;
    cafeBoss.z = sp.z;
    cafeBoss.phase = 0;
    cafeBoss.mode = 'ENTER';
    cafeBoss.wpIdx = 0;
    cafeBoss.restockT = 0;
    cafeBoss.restockDoneCount = 0;
    cafeBoss.talkOpened = false;
    cafeBoss.active = true;

    if (typeof AudioSys !== 'undefined') AudioSys.chime();
    showToast('The Cafe Boss arrived with a fresh box of donuts!');
    if (state.inEspressoShop && state.cafeShopMode === 'donuts') updateCafeShopModeUI();
  }

  function _dismissCafeBoss() {
    cafeBoss.mode = 'EXIT';
    cafeBoss.wpIdx = 0;
    closeModals();
  }

  function _handleBuyCafeChoice() {
    if (state.cafeOwned) {
      _appendCafeMsg('You already own this cafe!', 'npc');
      _setCafeChoices([{ label: 'Close', cls: 'muted', onClick: _dismissCafeBoss }]);
      return;
    }
    if ((state.cash || 0) < 500) {
      _appendCafeMsg("Looks like you don't have $500 yet. Come back when you do!", 'npc');
      _setCafeChoices([{ label: 'Okay, maybe later', cls: 'muted', onClick: _dismissCafeBoss }]);
      return;
    }
    state.cash -= 500;
    state.cafeOwned = true;
    state.cafeIncomeTimer = 0;
    state.cafeJob.bossTalkDone = true;
    saveProgress();
    updateHud();
    if (typeof AudioSys !== 'undefined') AudioSys.chime();
    showToast('Congratulations! You bought the Cafe! Earning $25/min + 70% of in-cafe sales.');
    _appendCafeMsg("It's all yours! You'll earn $25/min passively, plus 70% of sales straight to your pocket while inside.", 'npc');
    _setCafeChoices([
      { label: 'Thanks boss!', cls: '', onClick: _dismissCafeBoss }
    ]);
  }

  function openCafeBossTalkModal() {
    state.cafeJob.bossTalkDone = true;
    if (state.inEspressoShop) closeEspressoShop();
    if (state.inCashRegister) closeCashRegister();
    activeNpc = null;
    if (document.pointerLockElement) document.exitPointerLock();
    hideTargetInfo();
    state.activeModal = 'npc';
    $('npcName').textContent = 'Cafe Boss';
    $('npcRole').textContent = 'Cafe Owner';
    $('npcLog').innerHTML = '';
    const chatRow = $('npcInput') ? $('npcInput').closest('.chat-row') : null;
    if (chatRow) chatRow.style.display = 'none';

    _appendCafeMsg('Hey there! You must be the new worker. How are you holding up?', 'npc');
    _setCafeChoices([
      {
        label: 'Yes',
        cls: '',
        onClick: () => {
          _appendCafeMsg('Yes', 'player');
          _appendCafeMsg("Awesome, have a great shift! Honestly, I don't really love this place anymore.", 'npc');
          _setCafeChoices([
            { label: 'Buy Cafe ($500)', cls: 'ok', onClick: _handleBuyCafeChoice },
            { label: 'Sounds good boss, have a nice shift.', cls: 'muted', onClick: _dismissCafeBoss }
          ]);
        }
      },
      {
        label: 'No',
        cls: 'muted',
        onClick: () => {
          _appendCafeMsg('No', 'player');
          _appendCafeMsg("That's fine, I couldn't handle it either. I'm thinking of selling the business.", 'npc');
          _setCafeChoices([
            { label: 'Buy Cafe ($500)', cls: 'ok', onClick: _handleBuyCafeChoice },
            { label: 'Whoa, good luck boss.', cls: 'muted', onClick: _dismissCafeBoss }
          ]);
        }
      }
    ]);
    $('npcModal').classList.add('open');
  }

  function updateCafeBossEvent(dt, totT) {
    // Passive income for owning the cafe: $25/min straight into player's cash
    if (state.cafeOwned) {
      state.cafeIncomeTimer = (state.cafeIncomeTimer || 0) + dt;
      if (state.cafeIncomeTimer >= 60) {
        state.cafeIncomeTimer -= 60;
        state.cash = (state.cash || 0) + 25;
        saveProgress();
        updateHud();
        showToast('Cafe income: +$25!');
      }
    }

    if (!state.cafeJob) return;

    // 1. 8-second countdown after replacing worker to empty the donut display case
    if (state.cafeJob.donutDepleteTimer > 0) {
      state.cafeJob.donutDepleteTimer -= dt;
      if (state.cafeJob.donutDepleteTimer <= 0) {
        state.cafeJob.donutDepleteTimer = -1;
        state.cafeJob.donutsEmpty = true;
        _setDonutDisplayVisible(false);
        state.cafeDonutCursor = 0;
        if (state.inEspressoShop && state.cafeShopMode === 'donuts') updateCafeShopModeUI();
        showToast('Oh no! The donut display case is empty!');
      }
    }

    // 2. 20-second delivery countdown after pressing Order Donuts
    if (state.cafeJob.donutDeliveryTimer > 0) {
      const prevSec = Math.ceil(state.cafeJob.donutDeliveryTimer);
      state.cafeJob.donutDeliveryTimer -= dt;
      const curSec = Math.ceil(state.cafeJob.donutDeliveryTimer);
      if (curSec !== prevSec && state.inEspressoShop && state.cafeShopMode === 'donuts') {
        updateCafeShopModeUI();
      }
      if (state.cafeJob.donutDeliveryTimer <= 0) {
        state.cafeJob.donutDeliveryTimer = -1;
        spawnCafeBossWithDonuts();
      }
    }

    // 3. Active Cafe Boss NPC state machine
    if (!cafeBoss.active || !cafeBoss.mesh) return;
    if (cafeBoss._lastFrameT === totT) return;
    cafeBoss._lastFrameT = totT;

    const enterWps = [
      getCafeWorldPos(0.1, 0, 5.2),
      getCafeWorldPos(-0.2, 0, 1.4),
      getCafeWorldPos(-0.7, 0, -0.35)
    ];
    const exitWps = [
      getCafeWorldPos(-0.2, 0, 2.2),
      getCafeWorldPos(0.1, 0, 6.2),
      getCafeWorldPos(0.1, 0, 12.2)
    ];

    const moveAlong = (wps, speed) => {
      if (cafeBoss.wpIdx >= wps.length) return true;
      const tgt = wps[cafeBoss.wpIdx];
      const dx = tgt.x - cafeBoss.x, dz = tgt.z - cafeBoss.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.25) {
        cafeBoss.wpIdx++;
        return cafeBoss.wpIdx >= wps.length;
      }
      const step = Math.min(dist, speed * dt);
      cafeBoss.x += (dx / dist) * step;
      cafeBoss.z += (dz / dist) * step;
      cafeBoss.mesh.position.set(cafeBoss.x, cafeBoss.y, cafeBoss.z);
      cafeBoss.mesh.rotation.y = Math.atan2(-dx, -dz);
      cafeBoss.phase += dt * 7.5;
      const ud = cafeBoss.mesh.userData;
      if (ud && ud.legL && ud.legR) {
        ud.legL.rotation.x = Math.sin(cafeBoss.phase) * 0.42;
        ud.legR.rotation.x = -Math.sin(cafeBoss.phase) * 0.42;
      }
      return false;
    };

    if (cafeBoss.mode === 'ENTER') {
      if (moveAlong(enterWps, 2.4)) {
        cafeBoss.mode = 'RESTOCK';
        cafeBoss.restockT = 0;
        cafeBoss.restockDoneCount = 0;
        const ud = cafeBoss.mesh.userData;
        if (ud && ud.legL && ud.legR) { ud.legL.rotation.x = 0; ud.legR.rotation.x = 0; }
      }
    } else if (cafeBoss.mode === 'RESTOCK') {
      cafeBoss.restockT += dt;
      const total = Array.isArray(cafeDonutsWorld) ? cafeDonutsWorld.length : 0;
      const dur = 2.2;
      const prog = Math.min(1, cafeBoss.restockT / dur);
      // Animated tilt/dip of the donut box toward the display case
      if (cafeBoss.boxGroup) {
        cafeBoss.boxGroup.position.y = 1.06 - Math.sin(prog * Math.PI) * 0.14;
        cafeBoss.boxGroup.rotation.x = Math.sin(prog * Math.PI) * 0.28;
      }
      const targetCount = Math.ceil(prog * total);
      while (cafeBoss.restockDoneCount < targetCount && cafeBoss.restockDoneCount < total) {
        const dn = cafeDonutsWorld[cafeBoss.restockDoneCount];
        if (dn && dn.group) {
          _ensureDonutOrigTransform(dn);
          dn.group.position.set(dn._origPosX, dn._origPosY, dn._origPosZ);
          dn.group.rotation.set(dn._origRotX, dn._origRotY, dn._origRotZ);
          dn._restockFrac = 0.05;
          dn.group.scale.set(dn._origScaleX * 0.05, dn._origScaleY * 0.05, dn._origScaleZ * 0.05);
          dn.group.visible = true;
        }
        const bi = Math.min(cafeBoss.boxDonuts.length - 1, cafeBoss.restockDoneCount);
        if (cafeBoss.boxDonuts[bi]) cafeBoss.boxDonuts[bi].visible = false;
        if (typeof AudioSys !== 'undefined') AudioSys.hit();
        cafeBoss.restockDoneCount++;
      }
      // Smooth scale-in back to each donut's exact original size, position & rotation
      for (let i = 0; i < total; i++) {
        const dn = cafeDonutsWorld[i];
        if (dn && dn.group && dn.group.visible && (dn._restockFrac || 0) < 1) {
          _ensureDonutOrigTransform(dn);
          const nf = Math.min(1, (dn._restockFrac || 0.05) + dt * 5.2);
          dn._restockFrac = nf;
          dn.group.scale.set(dn._origScaleX * nf, dn._origScaleY * nf, dn._origScaleZ * nf);
        }
      }
      if (cafeBoss.restockT >= dur + 0.35) {
        state.cafeJob.donutsEmpty = false;
        _setDonutDisplayVisible(true);
        if (cafeBoss.boxGroup) {
          cafeBoss.boxGroup.position.y = 0.92;
          cafeBoss.boxGroup.rotation.x = 0;
        }
        showToast('The Cafe Boss restocked the donut display case!');
        if (state.inEspressoShop && state.cafeShopMode === 'donuts') updateCafeShopModeUI();
        cafeBoss.mode = 'TALK_WAIT';
        if (!cafeBoss.talkOpened) {
          cafeBoss.talkOpened = true;
          openCafeBossTalkModal();
        }
      }
    } else if (cafeBoss.mode === 'EXIT') {
      if (moveAlong(exitWps, 2.5)) {
        scene.remove(cafeBoss.mesh);
        if (typeof disposeObject3D === 'function') disposeObject3D(cafeBoss.mesh);
        cafeBoss.mesh = null;
        cafeBoss.boxGroup = null;
        cafeBoss.boxDonuts = [];
        cafeBoss.active = false;
        cafeBoss.mode = 'DONE';
      }
    }
  }
