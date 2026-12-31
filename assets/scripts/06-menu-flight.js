/* ============================================================
   06-menu-flight.js
   In simple words: Menu flying to/from the table, table hide/return, closing panels/TV.
   Classic scripts, loaded in number order from index.html.
   They share one global scope (no modules), so a name declared
   in an earlier file is available in later files. Do not
   reorder the <script> tags.
   ============================================================ */
"use strict";

/* ---------- Menu flies to you and back; the TV you walk to ---------- */
  var scrim = document.getElementById('scrim');
  var menuPanel = document.getElementById('menuPanel');
  var flyMenu = document.getElementById('flyMenu');
  var animating = false, activeAnim = null, flyFade = null, flyGen = 0;
  var menuReturnFocus = null, tvReturnFocus = null;
  var menuSource = null;      /* the stand the menu came from */
  var fridgeEl = document.getElementById('fridgeBtn');
  var fridgeOpenedAt = 0, fridgeCloseTimer = null, fridgeReturnFocus = null;

  /* Your table, sequenced against the camera so it can never
     ghost. Walking up to the TV or fridge: hideTable runs in
     the same frame the camera starts, and the 140ms fade is
     over — visibility hidden, nothing left to paint — while
     the camera is still only a quarter of the way in. It then
     stays fully hidden the whole time you are close.
     Stepping back: bringTableBack holds it hidden for 540ms,
     through most of the camera's retreat, then fades it in
     over 200ms in exactly its usual spot as the room reaches
     normal size. Reopening the TV/fridge mid-return cancels
     the timer and hides it again at once, so it can never
     flash back in between. Hiding only changes its opacity and
     visibility, in place; the small turn parallax is renderCam's. */
  var tableReturnTimer = null;
  function hideTable(){
    if (tableReturnTimer) { clearTimeout(tableReturnTimer); tableReturnTimer = null; }
    tableRoom.classList.add('table-gone');
  }
  function bringTableBack(){
    if (tableReturnTimer) { clearTimeout(tableReturnTimer); tableReturnTimer = null; }
    if (!tableRoom.classList.contains('table-gone')) return;
    tableReturnTimer = setTimeout(function(){
      tableReturnTimer = null;
      tableRoom.classList.remove('table-gone');
    }, reducedMotion ? 0 : 540);
  }
  /* Cover / entering: the table is simply there, no sequencing */
  function resetTable(){
    if (tableReturnTimer) { clearTimeout(tableReturnTimer); tableReturnTimer = null; }
    tableRoom.classList.remove('table-gone');
  }
  /* A menu needs its table to land on. If a step-back return is
     already scheduled it lands in time (the flight takes
     longer); only a table hidden with nothing scheduled —
     which no normal path leaves behind — comes back at once. */
  function ensureTable(){
    if (tableRoom.classList.contains('table-gone') && !tableReturnTimer)
      resetTable();
  }

  function rectCenter(r){ return {x:r.left + r.width / 2, y:r.top + r.height / 2}; }
  function sourceRotation(el){
    if (!el) return 0;
    if (el.classList.contains('s1')) return -2;
    if (el.classList.contains('s2')) return 1.6;
    return 0;
  }
  function setFlyText(){
    document.getElementById('flyOver').textContent = MENUS[currentMenu].over;
    document.getElementById('flyTitle').textContent = MENUS[currentMenu].title;
  }
  function restoreMenuSource(){
    if (menuSource) menuSource.classList.remove('menu-away');
    menuSource = null;
  }
  function focusPanelClose(panel, delay){
    var close = panel.querySelector('.close-btn');
    if (close) setTimeout(function(){
      if (panelOpen === 'menu' && inside) close.focus({preventScroll:true});
    }, delay || 350);
  }
  /* The menu does not just stretch out of the counter any more.
     It jumps: off its stand, in an arc down onto YOUR table,
     lands flat on the tabletop for a beat — the table lights up
     under it — then lifts off the table and expands into your
     hands. Putting it back runs the same trip in reverse: down
     onto the table first, then the jump home to the counter. */
  var tableLandTimer = null;
  function animateFlyMenu(smallRect, largeRect, rotation, growing, done, onLand){
    flyMenu.style.left = largeRect.left + 'px';
    flyMenu.style.top = largeRect.top + 'px';
    flyMenu.style.width = largeRect.width + 'px';
    flyMenu.style.height = largeRect.height + 'px';
    flyMenu.style.opacity = '1';
    if (reducedMotion) { flyMenu.style.opacity = '0'; if (onLand) onLand(); if (done) done(); return; }
    var sc = rectCenter(smallRect), lc = rectCenter(largeRect);
    /* Where it lands: centred on your tabletop, a little toward
       you, sized like a menu lying on the table — not yet the
       full expanded card. Measured from the tabletop itself, so
       its slight turn parallax is already accounted for. */
    var tableTop = document.querySelector('.fg-table .top');
    var tr = tableTop ? tableTop.getBoundingClientRect() : null;
    var land = (tr && tr.width)
      ? {x:tr.left + tr.width / 2, y:tr.top + tr.height * 0.42}
      : {x:lc.x, y:window.innerHeight * 0.72};
    /* Clearly smaller than the expanded menu, so the jump, the
       landing, and then the expansion each read as their own beat */
    var landScale = Math.max(0.32, Math.min(0.5,
      (tr && tr.width ? tr.width : largeRect.width) * 0.36 / largeRect.width));
    var smallScaleX = Math.max(.02, smallRect.width / largeRect.width);
    var smallScaleY = Math.max(.02, smallRect.height / largeRect.height);
    function pose(cx, cy, sx, sy, rotZ, rotX){
      /* Phone: flat card, no perspective/rotateX raster. Lying
         on the table reads as a vertical squash + slight tilt;
         in your hands it overscales a touch so its wooden
         border leaves the frame before the panel swaps in. */
      if (isPhone()) {
        var flatSy = sy * (1 - Math.min(58, rotX) / 58 * 0.38);
        return 'translate(' + (cx - lc.x).toFixed(1) + 'px,' + (cy - lc.y).toFixed(1) + 'px)' +
          ' rotate(' + rotZ + 'deg)' +
          ' scale(' + sx.toFixed(3) + ',' + flatSy.toFixed(3) + ')';
      }
      return 'translate(' + (cx - lc.x).toFixed(1) + 'px,' + (cy - lc.y).toFixed(1) + 'px)' +
        ' perspective(1100px) rotateX(' + rotX + 'deg) rotate(' + rotZ + 'deg)' +
        ' scale(' + sx.toFixed(3) + ',' + sy.toFixed(3) + ')';
    }
    var atStand = pose(sc.x, sc.y, smallScaleX, smallScaleY, rotation, 0);
    /* Mid-jump: high between counter and table, tipping toward you */
    var arcScale = landScale * 0.94;   /* stays small in the air */
    var midAir = pose(
      sc.x + (land.x - sc.x) * 0.55,
      Math.min(sc.y, land.y) - window.innerHeight * 0.18,
      arcScale, arcScale, rotation - 5, 20);
    /* Landed: lying back flat on the tabletop */
    var onTable = pose(land.x, land.y, landScale, landScale, -2, 54);
    var settled = pose(land.x, land.y + 5, landScale * 0.99, landScale * 0.99, -2, 58);
    var inHands = pose(lc.x, lc.y, isPhone() ? 1.04 : 1, isPhone() ? 1.04 : 1, 0, 0);
    /* One expansion only, after it has landed: jump small, land,
       pause on the table, then grow into your hands in a single
       motion. Returning shrinks once onto the table, pauses,
       then jumps home small. */
    /* Same path and easings, taken slower: the jump, a real
       pause sitting on the table, then the expansion — each
       beat readable instead of one fast pop. */
    var frames = growing ? [
      {transform:atStand, offset:0, easing:'cubic-bezier(.3,.65,.35,1)'},
      {transform:midAir, offset:0.3, easing:'cubic-bezier(.45,.1,.6,1)'},
      {transform:onTable, offset:0.5, easing:'ease-out'},
      {transform:settled, offset:0.68, easing:'cubic-bezier(.22,.82,.24,1)'},
      {transform:inHands, offset:1}
    ] : [
      {transform:inHands, offset:0, easing:'cubic-bezier(.4,.1,.6,1)'},
      {transform:onTable, offset:0.28, easing:'ease-out'},
      {transform:settled, offset:0.44, easing:'cubic-bezier(.3,.65,.35,1)'},
      {transform:midAir, offset:0.72, easing:'cubic-bezier(.45,.1,.6,1)'},
      {transform:atStand, offset:1}
    ];
    var duration = isPhone() ? (growing ? 1400 : 1250) : (growing ? 1750 : 1550);
    flyMenu.style.willChange = 'transform';
    animating = true;
    var gen = ++flyGen;
    if (activeAnim) { activeAnim.onfinish = null; activeAnim.cancel(); }
    /* The tabletop glows at the moment the menu lands on it */
    clearTimeout(tableLandTimer);
    stage.classList.remove('menu-on-table');
    tableLandTimer = setTimeout(function(){
      if (gen !== flyGen) return;
      if (onLand) onLand();
      stage.classList.add('menu-on-table');
      tableLandTimer = setTimeout(function(){
        stage.classList.remove('menu-on-table');
      }, 520);
    }, duration * (growing ? 0.5 : 0.28));
    activeAnim = flyMenu.animate(frames,
      {duration:duration, easing:'linear', fill:'forwards'});
    var finished = false;
    function finishFlight(){
      if (finished || gen !== flyGen) return;  /* superseded mid-flight */
      finished = true;
      var a = activeAnim; activeAnim = null; animating = false;
      flyMenu.style.willChange = 'auto';
      stage.classList.remove('menu-on-table');
      if (a) { a.onfinish = null; a.oncancel = null; a.cancel(); }
      if (done) done();
    }
    activeAnim.onfinish = finishFlight;
    /* A phone browser can cancel a WAAPI animation (tab switch,
       layer eviction) without ever firing onfinish — that left
       the menu 'in flight' forever, its stand a ghost and every
       later tap ignored. Cancel and a safety timer land it. */
    activeAnim.oncancel = finishFlight;
    setTimeout(finishFlight, duration + 450);
  }
  function closePanelsImmediate(){
    flyGen++;
    cancelDrag();
    if (activeAnim) { activeAnim.onfinish = null; activeAnim.oncancel = null; activeAnim.cancel(); activeAnim = null; }
    if (flyFade) { flyFade.onfinish = null; flyFade.cancel(); flyFade = null; }
    animating = false;
    /* The flying card leaves no trace: no size, no position, no
       composited layer held over the hall or the cover. */
    flyMenu.style.willChange = 'auto';
    flyMenu.style.opacity = '0';
    flyMenu.style.left = ''; flyMenu.style.top = '';
    flyMenu.style.width = ''; flyMenu.style.height = '';
    flyMenu.style.transform = '';
    panelOpen = null;
    hallEl.inert = !inside;
    scrim.classList.remove('show');
    menuPanel.classList.remove('show','awaiting','closing'); menuPanel.hidden = true;
    /* Every overlay leaves with the reset, About included: it
       lives outside the hall and the menu panel, so hiding those
       two never touched it and it could stay up over the cover.
       Hidden directly, not via closeAbout — no focus restore or
       side-pan re-arm while the curtain is coming back. The
       detail cards close the same way (no focus restore). */
    var aboutView = document.getElementById('aboutView');
    if (aboutView) { aboutView.hidden = true; aboutView.classList.remove('show'); }
    if (typeof resetAboutReturnFocus === 'function') resetAboutReturnFocus();
    if (typeof closeItemDetail === 'function') closeItemDetail(false);
    if (typeof closeFridgeDetail === 'function') closeFridgeDetail(false);
    if (typeof closeExtraSauceDetail === 'function') closeExtraSauceDetail(false);
    stage.classList.remove('menu-up');
    clearTimeout(tableLandTimer);
    stage.classList.remove('menu-on-table');
    if (fridgeCloseTimer) { clearTimeout(fridgeCloseTimer); fridgeCloseTimer = null; }
    stage.classList.remove('fridge-open');
    setFridgeInteractive(false);
    document.querySelectorAll('.stand.menu-away').forEach(function(st){
      st.classList.remove('menu-away');
    });
    resetExpand();
    if (typeof cancelTVExpandMotion === 'function') cancelTVExpandMotion();
    if (typeof clearTVFocusTimer === 'function') clearTVFocusTimer();
    cancelTVMotion();
    cancelSideHold();
    slowReturn = false;
    fluidReturn = false;
    stage.classList.remove('tv-close');
    stage.classList.remove('booth-close');
    if (typeof resetBooth === 'function') resetBooth();
    hideClearConfirm();
    syncHallBar();
    resetTable();
    restoreMenuSource();
    renderOrder();
    view = 1;               /* never reopen stuck facing the fridge */
    updateViewUI();
    resetCamera();
  }
  /* Put the menu back: it flies home to its counter stand — or
     back to the fridge. Then the fridge view holds for 1.3
     seconds and slow-pans back to the counter, like any side
     view — unless an arrow asked for centre, which starts the
     slow pan at once. Closing the fridge menu must never leave
     you stuck turned left: every close path (button, tap
     outside, Escape, arrow key) ends facing centre. */
  function returnMenu(done, restoreFocus, immediateReturn){
    if (panelOpen !== 'menu' || animating) { if (done) done(); return; }
    if (isPhone()) {
      /* Phone: the same trip in reverse, one surface at a
         time. The hall un-parks behind the still-opaque panel,
         next frame the card swaps in at full screen and shrinks
         onto the table, pauses, then jumps home to its stand.
         The stand reappears only as the card lands on it. */
      var backToPhone = menuReturnFocus;
      var phoneSource = menuSource;
      animating = true;
      freezeCamera();            /* hall static behind the card */
      stage.classList.remove('menu-up');   /* hall paints again, panel still covering it */
      requestAnimationFrame(function(){ requestAnimationFrame(function(){
        if (panelOpen !== 'menu') { animating = false; return; }
        var largeRect = {left:0, top:0, width:window.innerWidth, height:window.innerHeight};
        var smallRect = phoneSource ? phoneSource.getBoundingClientRect() : largeRect;
        setFlyText();
        menuPanel.classList.remove('show','awaiting');
        menuPanel.hidden = true;               /* card takes over, same frame */
        animateFlyMenu(smallRect, largeRect, sourceRotation(phoneSource), false, function(){
          flyMenu.style.opacity = '0';
          restoreMenuSource();                 /* stand back as the card lands */
          panelOpen = null;
          animating = false;
          hallEl.inert = false;
          wakeCamera();
          if (restoreFocus !== false && backToPhone && backToPhone.focus)
            backToPhone.focus({preventScroll:true});
          if (done) done();
        });
      }); });
      return;
    }
    var backTo = menuReturnFocus;
    var wasFridge = view === 0;
    var largeRect = menuPanel.getBoundingClientRect();
    var smallRect = menuSource ? menuSource.getBoundingClientRect() : largeRect;
    var rotation = sourceRotation(menuSource);
    setFlyText();
    menuPanel.classList.remove('show','awaiting');
    menuPanel.hidden = true;
    resetCamera();
    animateFlyMenu(smallRect, largeRect, rotation, false, function(){
      hallEl.inert = false;
      restoreMenuSource();
      flyMenu.style.opacity = '0';
      panelOpen = null;
      scrim.classList.remove('show');
      if (wasFridge) {
        /* Menu is home in the fridge. Hold this view 1.3 seconds,
           then slow-pan to centre — or pan now if an arrow asked. */
        resetCamera();
        if (immediateReturn) startSlowReturn();
        else scheduleSideReturn();
      }
      wakeCamera();
      if (restoreFocus !== false) {
        /* Focus follows your gaze: the fridge while you hold on
           it, the counter once the pan home begins. */
        var target = (wasFridge && immediateReturn)
          ? document.querySelector('.stand.s1') : backTo;
        if (target && target.focus) target.focus({preventScroll:true});
      }
      if (done) done();
    });
  }
  /* Step back from the TV: you retreat to where you stood and
     the screen shrinks back into the wall — it never moved. */
  /* The screen retracts to its normal length, bottom edge rising
     back up, whenever you leave it. */
  function resetExpand(){
    tvExpanded = false;
    stage.classList.remove('tv-expanded');
    if (expandBtn) {
      expandBtn.setAttribute('aria-pressed', 'false');
      expandBtn.setAttribute('aria-label', 'Stretch the TV screen longer, up and down');
      expandBtn.title = 'Expand';
    }
  }
  function closeOrder(done){
    if (panelOpen !== 'order') { if (done && !tvMotion) done(); return; }
    /* Back works at any point in the approach — no waiting for
       a timed travel to finish. Chrome, table and an expanded
       screen all start their fades/shrink in this same frame,
       the spring target simply flips home, and every axis
       keeps its current velocity, so the retreat carries the
       approach's momentum through the reversal exactly as the
       previous demo did. Tapping Order or the TV before it
       lands flips the target back in the same way. */
    if (typeof clearTVFocusTimer === 'function') clearTVFocusTimer();
    panelOpen = null;
    syncHallBar();   /* back in the hall: Cover and Order again */
    cancelSideHold();
    slowReturn = false;
    fluidReturn = false;
    resetExpand();   /* real height retracts while you retreat */
    stage.classList.remove('tv-close');
    hideClearConfirm();
    renderOrder();   /* TV buttons go back to display-only */
    bringTableBack();   /* fades in late in the retreat, same spot */
    camTarget.yaw = 0; camTarget.dolly = 0;
    camTarget.sx = 0; camTarget.sy = 0; camTarget.zoom = 1;
    beginTVMotion('out', function(){
      if (typeof prewarmTVFrame === 'function') prewarmTVFrame();
      if (done) done();
    });
    wakeCamera();    /* same frame: springs reverse from here */
    if (!isPhone() && tvReturnFocus && tvReturnFocus.focus)
      tvReturnFocus.focus({preventScroll:true});
  }
