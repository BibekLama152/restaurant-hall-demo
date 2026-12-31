/* ============================================================
   12-order-tv.js
   In simple words: Order lines/totals on the TV, expand, clear, copy, and walking up to the TV.
   Classic scripts, loaded in number order from index.html.
   They share one global scope (no modules), so a name declared
   in an earlier file is available in later files. Do not
   reorder the <script> tags.
   ============================================================ */
"use strict";

/* ---------- Order: one screen, on the TV, near or far ---------- */
  var tvEl = document.getElementById('tvBtn');
  var tvLines = document.getElementById('tvLines');
  var tvTotal = document.getElementById('tvTotal');
  var tvSubtotal = document.getElementById('tvSubtotal');
  var tvHst = document.getElementById('tvHst');
  var tvCount = document.getElementById('tvCount');
  var orderCountEl = document.getElementById('orderCount');
  var copyBtn = document.getElementById('copyOrder');
  var clearBtn = document.getElementById('clearOrder');
  var expandBtn = document.getElementById('expandTv');
  var tvExpanded = false;
  var tvFocusTimer = null;
  function clearTVFocusTimer(){
    if (tvFocusTimer) { clearTimeout(tvFocusTimer); tvFocusTimer = null; }
  }

  /* The whole order lives on the TV screen at all times — every
     line, its + / − buttons, the total, Copy. From across the
     room you glimpse the same screen; up close you read and tap
     the same screen. Nothing is swapped in when you approach. */
  var lastOrderSig = null;
  var lastFeedbackCount = null;   /* first render never pops */
  function renderOrder(){
    /* Keep the booth glass current when the order changes, so
       its first tap never pays a lines rebuild mid-approach. */
    if (typeof syncBoothOrder === 'function') syncBoothOrder();
    var keys = Object.keys(order).filter(function(k){ return order[k].qty > 0; });
    var count = orderCount(), totals = orderTotals();
    var close = panelOpen === 'order';
    /* Rebuilding the lines must not drop keyboard focus to <body>:
       remember which +/- button had it and hand it back. */
    var ae = document.activeElement;
    var focusQty = ae && tvLines.contains(ae)
      ? (ae.getAttribute('data-inc') ? 'inc:' + ae.getAttribute('data-inc')
        : ae.getAttribute('data-dec') ? 'dec:' + ae.getAttribute('data-dec') : null)
      : null;
    tvLines.inert = !close;
    tvEl.querySelector('.tv-foot').inert = !close;
    /* Sibling approach button over the glass, hidden up close
       so the order controls underneath are the live ones. */
    var tvApproach = document.getElementById('tvApproach');
    tvApproach.hidden = close;
    tvApproach.tabIndex = close ? -1 : 0;
    if (tvCount.textContent != count) tvCount.textContent = count;
    if (orderCountEl.textContent != count) orderCountEl.textContent = count;
    /* Add feedback, whichever surface added it (menu, fridge,
       detail card, TV stepper): badge pop + one light haptic
       tick. Only on an increase, never on a remove or render. */
    if (lastFeedbackCount !== null && count > lastFeedbackCount) {
      [orderCountEl, tvCount].forEach(function(badge){
        badge.classList.remove('bump');
        void badge.offsetWidth;   /* restart the pop */
        badge.classList.add('bump');
      });
      if (!reducedMotion && navigator.vibrate) {
        try { navigator.vibrate(10); } catch (err) {}
      }
    }
    lastFeedbackCount = count;
    if (typeof fridgeBuilt !== 'undefined' && fridgeBuilt)
      updateFridgeQty();   /* shelf badges match the TV, always */
    var sub = money(totals.subtotal), hst = money(totals.hst), tot = money(totals.total);
    if (tvSubtotal.textContent !== sub) tvSubtotal.textContent = sub;
    if (tvHst.textContent !== hst) tvHst.textContent = hst;
    if (tvTotal.textContent !== tot) tvTotal.textContent = tot;
    copyBtn.disabled = count === 0;
    copyBtn.tabIndex = close ? 0 : -1;
    clearBtn.disabled = count === 0;
    clearBtn.tabIndex = close ? 0 : -1;
    expandBtn.tabIndex = close ? 0 : -1;
    /* Same lines: the DOM already shows this exact screen,
       near or far. Rebuilding it on the TV tap (innerHTML +
       listeners) was main-thread work in the first frame of
       the travel; only the steppers' tab stops follow the
       close state, updated in place. */
    var sig = keys.map(function(k){
      var o = order[k];
      return k + ':' + o.qty + ':' + o.price + ':' + (o.included || '');
    }).join(',');
    if (sig === lastOrderSig && tvLines.childElementCount) {
      tvLines.querySelectorAll('[data-inc],[data-dec]').forEach(function(b){
        b.tabIndex = close ? 0 : -1;
      });
      return;
    }
    lastOrderSig = sig;

    if (!keys.length) {
      tvLines.innerHTML = '<div class="tv-empty">Nothing here yet.<br>' +
        'Tap a counter menu and pick a dish.</div>';
      if (focusQty && close) expandBtn.focus({preventScroll:true});
      return;
    }
    tvLines.innerHTML = keys.map(function(k){
      var o = order[k];
      /* Included sauce / salad: own line, $0.00, count only —
         only one of each can be selected, it follows the momo
         count, and the selection swaps in the menu. No stepper. */
      return '<div class="tv-line"><div class="info">' +
        '<div class="name">' + escapeHtml(o.name) + '</div>' +
        '<div class="unit">' + (o.included ? 'Included with momo' : money(o.price) + ' each') + '</div></div>' +
        (o.included
          ? '<div class="qty included-qty"><b>' + o.qty + '</b></div>'
          : '<div class="qty">' +
            '<button type="button" tabindex="' + (close ? 0 : -1) + '" data-dec="' + escapeHtml(k) + '" aria-label="' + (o.qty === 1 ? 'Remove ' : 'One less ') + escapeHtml(o.name) + '">&minus;</button>' +
            '<b>' + o.qty + '</b>' +
            '<button type="button" tabindex="' + (close ? 0 : -1) + '" data-inc="' + escapeHtml(k) + '"' +
              ' aria-label="One more ' + escapeHtml(o.name) + '">+</button>' +
            '</div>') +
        '<div class="line-total">' + money(o.qty * o.price) + '</div></div>';
    }).join('');
    tvLines.querySelectorAll('[data-inc]').forEach(function(b){
      b.addEventListener('click', function(e){
        e.stopPropagation();
        var entry = order[b.getAttribute('data-inc')];
        if (!entry) return;
        if (entry.included && !canAddIncluded(entry.included)) return;
        entry.qty++;
        if (entry.momo) {
          if (includedTotal('sauce') < momoCount() && entry.sauceId) {
            var sauce = findItem(entry.sauceId);
            if (sauce) bumpIncluded('sauce', sauce.item, 1);
          }
          if (includedTotal('compSalad') < momoCount() && entry.saladId) {
            var salad = findItem(entry.saladId);
            if (salad) bumpIncluded('compSalad', salad.item, 1);
          }
        }
        renderOrder(); renderMenu();
      });
    });
    tvLines.querySelectorAll('[data-dec]').forEach(function(b){
      b.addEventListener('click', function(e){
        e.stopPropagation();
        var k = b.getAttribute('data-dec');
        var entry = order[k];
        if (!entry) return;
        entry.qty--;
        if (entry.momo) {
          if (includedTotal('sauce') > momoCount()) dropIncluded('sauce', entry.sauceId);
          if (includedTotal('compSalad') > momoCount()) dropIncluded('compSalad', entry.saladId);
        }
        if (entry.qty <= 0) delete order[k];
        renderOrder(); renderMenu();
      });
    });
    tvLines.querySelectorAll('[data-inc],[data-dec]').forEach(function(b){
      b.tabIndex = close ? 0 : -1;
    });
    if (focusQty && close) {
      var sel = focusQty.indexOf('inc:') === 0
        ? '[data-inc="' + focusQty.slice(4) + '"]'
        : '[data-dec="' + focusQty.slice(4) + '"]';
      var again = tvLines.querySelector(sel);
      (again || expandBtn).focus({preventScroll:true});
    }
  }

  /* Walk closer to the TV. The TV stays on the wall and nothing
     opens — the camera travels. Framing is measured, not guessed:
     probe the TV's real screen rect at a few camera settings,
     solve the linear screen-space response, and land it centred
     at about half your screen on any window size or zoom.
     Expand is NOT part of this: expanding never moves the camera
     closer. It stretches the screen itself downward (see the
     expand handler), so the framing here is identical whether
     the screen is stretched or not. measureOnly probes the same
     geometry just to size that stretch, touching no targets. */
  function frameTV(measureOnly, prewarm){
    var W = window.innerWidth, H = window.innerHeight;
    var cacheKey = frameKey() + (tvExpanded ? ':expanded' : '');
    var cached = frameCache.tv[cacheKey];
    if (prewarm && cached && cached.sx !== undefined) return true;
    if (cached && measureOnly && cached.stretch) {
      tvEl.style.setProperty('--tv-stretch', cached.stretch.toFixed(3));
      return true;
    }
    /* Expand stretch was solved with the normal framing (below),
       so measuring it never needs its own probe round. */
    var normalCached = frameCache.tv[frameKey()];
    if (measureOnly && normalCached && normalCached.stretch) {
      tvEl.style.setProperty('--tv-stretch', normalCached.stretch.toFixed(3));
      return true;
    }
    if (cached && !measureOnly && !prewarm && cached.sx !== undefined) {
      if (cached.stretch)
        tvEl.style.setProperty('--tv-stretch', cached.stretch.toFixed(3));
      camTarget.yaw = 0; camTarget.dolly = 10;
      camTarget.zoom = cached.zoom;
      camTarget.sx = cached.sx; camTarget.sy = cached.sy;
      return true;
    }
    var saved = {yaw:cam.yaw, dolly:cam.dolly,
                 sx:cam.sx, sy:cam.sy, zoom:cam.zoom};
    var savedTarget = {yaw:camTarget.yaw, dolly:camTarget.dolly,
                       sx:camTarget.sx, sy:camTarget.sy, zoom:camTarget.zoom};
    function probe(sx, sy, zoom){
      cam.yaw = 0; cam.dolly = 10;
      cam.sx = sx; cam.sy = sy; cam.zoom = zoom;
      renderCam(0);
      var r = tvEl.getBoundingClientRect();
      return {cx:r.left + r.width / 2, cy:r.top + r.height / 2, w:r.width, h:r.height};
    }
    var base  = probe(0, 0, 1);          /* standing, zoom 1 */
    var zoom2 = probe(0, 0, 2);          /* centre response to zoom */
    var shift = probe(10, 10, 1);        /* centre response to sx/sy (vmin) */
    cam.yaw = saved.yaw; cam.dolly = saved.dolly;
    cam.sx = saved.sx; cam.sy = saved.sy; cam.zoom = saved.zoom;
    renderCam(0);
    if (!base.w || !base.h) return false;
    /* Previous framing: phone TV lands at 86% of screen width
       with its centre at 43% height — close enough to read,
       with wall still around it so it reads as walking up to
       the TV rather than the TV popping to fill the phone. */
    var targetW = isPhone() ? W * 0.86
                            : Math.min(W * 0.58, H * 1.55);
    var zoom = Math.max(1.6, Math.min(4.2, targetW / base.w));
    var centreY = 0.43;
    var framedH = 0, stretchNow = 1;
    /* How far the screen stretches when expanded: it grows
       both up and down from the centre of the screen — header
       rising clear of the top, footer dropping clear of the
       bottom (the Step back hint hides while expanded; the
       Back chip stays), width pinned, several more order
       lines in view. The expanded screen fills the height
       between 56px margins, so its header clears the Back
       chip. Solved on every framing (not
       only while expanded) and cached, so the Expand tap
       applies a number instead of probing. The framed height
       comes from the probes' own height response to zoom —
       dolly perspective makes the real screen taller than
       zoom*base.h, and solving from that underestimate is
       what used to stop the stretch short. On a resize
       re-frame while expanded, base.h is the stretched
       height, so divide the current stretch back out. */
    var hSlope = zoom2.h - base.h, hOrigin = base.h - hSlope;
    framedH = (hOrigin + zoom * hSlope) /
      ((measureOnly || !tvExpanded) ? 1 : currentStretch());
    stretchNow = Math.max(1.05, Math.min(2.6, (H - 112) / framedH));
    if (tvExpanded) tvEl.style.setProperty('--tv-stretch', stretchNow.toFixed(3));
    if (measureOnly) {
      frameCache.tv[cacheKey] = {stretch:stretchNow};
      return true;
    }
    /* centre = origin + zoom*slope + shiftPerVmin * s  (per axis) */
    var slopeX = zoom2.cx - base.cx, originX = base.cx - slopeX;
    var slopeY = zoom2.cy - base.cy, originY = base.cy - slopeY;
    var perX = (shift.cx - base.cx) / 10, perY = (shift.cy - base.cy) / 10;
    if (!perX || !perY) return false;
    camTarget.yaw = 0;
    camTarget.dolly = 10;
    camTarget.zoom = zoom;
    camTarget.sx = (W / 2 - originX - zoom * slopeX) / perX;
    /* Aim the screen's centre at centreY normally, and at
       the exact centre of the screen while expanded (resize
       mid-expand), so the stretched screen grows both up and
       down from centre with header and footer clear. perY and
       centreY are cached so the Expand tap can shift sy by
       the same centre move without probing. */
    camTarget.sy = (H * (tvExpanded ? 0.5 : centreY)
                    - originY - zoom * slopeY) / perY;
    frameCache.tv[cacheKey] = {zoom:camTarget.zoom, sx:camTarget.sx,
      sy:camTarget.sy, stretch:stretchNow, perY:perY, centreY:centreY,
      framedH:framedH};
    if (prewarm) {
      /* Solved and cached only — the camera stays where it was,
         so the first TV tap starts moving in the same frame
         instead of probing three poses first. */
      camTarget.yaw = savedTarget.yaw; camTarget.dolly = savedTarget.dolly;
      camTarget.sx = savedTarget.sx; camTarget.sy = savedTarget.sy;
      camTarget.zoom = savedTarget.zoom;
    }
    return true;
  }
  /* Idle prewarm: everything the TV travel needs is solved
     before the tap, never during it. Laptop: the camera
     framing probes run idle and cache. Phone: the TV's
     close-up pose is measured idle (camera home) and cached,
     and menu photos warm staggered. A resize drops both. */
  var tvPrewarmTimer = null;
  function prewarmTVFrame(){
    clearTimeout(tvPrewarmTimer);
    var idle = window.requestIdleCallback || function(cb){ return setTimeout(cb, 300); };
    tvPrewarmTimer = setTimeout(function(){
      tvPrewarmTimer = null;
      idle(function(){
        if (!inside || coverMoving || panelOpen || animating || tvMotion) return;
        /* Solved + cached idle; the camera stays where it was,
           so the first TV tap starts moving in the same frame
           instead of probing three poses first. */
        frameTV(false, true);
        if (!isPhone() && typeof frameFridge === 'function')
          frameFridge(true);   /* fridge tap probes nothing either */
        if (isPhone()) {
          warmMenuPhotos(1);
          setTimeout(function(){
            if (inside && !panelOpen && !animating && !tvMotion) warmMenuPhotos(2);
          }, 1600);
        }
      });
    }, 450);
  }
  function currentStretch(){
    var v = parseFloat(tvEl.style.getPropertyValue('--tv-stretch'));
    return v > 0 ? v : 1.5;
  }

  /* ---------- TV expand: real height, grows from centre ----------
     The walk-up itself is the camera's springs
     (05-hall-camera.js) on phone and laptop alike: you move
     near the same TV on the wall, the whole room sweeping
     past you — the TV never scales, flies, or pops in on its
     own. Expand is separate: the screen's real height
     transitions over .75s (10-motion-phone-paint.css) while the camera
     shift (sy) springs the screen's centre to the centre of
     your view, so it grows both up and down — header rising
     clear, footer dropping clear, width pinned, more order
     lines visible, no text squashed by a scaleY. Toggling
     again — or stepping back — reverses both from wherever
     they currently are. */
  function cancelTVExpandMotion(){
    /* No WAAPI scale to cancel any more; just clear any inline
       transform an older build may have left on the element. */
    tvEl.style.transform = '';
    tvEl.style.transformOrigin = '';
    tvEl.style.willChange = 'auto';
  }
  function toggleTVExpand(toExpanded){
    tvExpanded = toExpanded;
    expandBtn.setAttribute('aria-pressed', tvExpanded ? 'true' : 'false');
    expandBtn.setAttribute('aria-label', tvExpanded
      ? 'Shrink the TV screen back to its normal length'
      : 'Stretch the TV screen longer, up and down');
    expandBtn.title = tvExpanded ? 'Shorter' : 'Expand';
    if (tvExpanded) frameTV(true);   /* cached stretch */
    /* Centre the growing screen: the height growth alone
       (top fixed in the room) would carry the screen's centre
       half the extra length downward, so shift the camera up
       by that much, less the centre's own move from centreY
       to the middle of the screen — net, the screen grows
       both up and down from centre. Shift back on shrink.
       Zoom and sx never change, so the width stays pinned. */
    var framed = frameCache.tv[frameKey()];
    if (framed && framed.perY && framed.framedH) {
      var centreShift = ((0.5 - (framed.centreY || 0.43)) *
          window.innerHeight -
        ((framed.stretch || 1) - 1) * framed.framedH / 2) / framed.perY;
      camTarget.sy += tvExpanded ? centreShift : -centreShift;
      wakeCamera();
    }
    stage.classList.toggle('tv-expanded', tvExpanded);
  }
  /* Rotated/resized up close: re-solve the framing target and
     let the springs carry you onto it — position and velocity
     are preserved, so a resize never snaps the TV. */
  function tvReframe(){
    cancelTVExpandMotion();
    if (!frameTV()) return;
    if (reducedMotion) {
      cam.yaw = camTarget.yaw; cam.dolly = camTarget.dolly;
      cam.sx = camTarget.sx; cam.sy = camTarget.sy; cam.zoom = camTarget.zoom;
      camVel.yaw = camVel.dolly = camVel.sx = camVel.sy = camVel.zoom = 0;
      renderCam(0);
    }
    wakeCamera();
  }

  function openOrderNow(){
    if (panelOpen || animating) return;
    var reversing = !!(tvMotion && tvMotion.mode === 'out');
    cancelDrag();          /* no room drag may fight the walk-in */
    cancelSideHold();
    slowReturn = false;    /* turn at normal speed, not the slow pan */
    fluidReturn = false;
    view = 1;
    updateViewUI();
    resetExpand();
    if (!frameTV()) {
      /* Measuring failed (zero-size rect mid-layout): still walk
         in on a sane framing instead of silently doing nothing.
         The resize handler re-frames exactly once layout settles. */
      camTarget.yaw = 0; camTarget.dolly = 10;
      if (isPhone()) { camTarget.zoom = 2.15; camTarget.sx = -52; camTarget.sy = 135; }
      else { camTarget.zoom = 2.4; camTarget.sx = -16; camTarget.sy = 6; }
    }
    /* Reversing a retreat keeps the original return focus;
       a fresh walk-up remembers where focus should go back to. */
    if (!reversing) tvReturnFocus = document.activeElement;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    panelOpen = 'order';
    syncHallBar();   /* left chip becomes Back, Order hides */
    tvOpenedAt = Date.now();
    hideTable();     /* fades out as you leave it, phone and laptop */
    stage.classList.add('tv-close');
    renderOrder();   /* buttons wake before travel, no rebuild */
    /* Same frame, previous-demo style: the spring target is
       already set, chrome/table fades start with the class
       changes above, and wakeCamera puts the first spring
       step into the very next painted frame. No timed travel,
       no double-rAF wait, no velocity reset — if this tap is
       reversing a retreat, the momentum carries through. */
    clearTVFocusTimer();
    beginTVMotion('in', function(){
      /* Laptop/keyboard: focus lands on Expand when the
         camera lands — never mid-travel, where the focus
         ring repaint competes with the approach. Phone: no
         programmatic focus — the webview scrolls the focused
         button into view inside the scaled scene and the
         whole TV jumps up as you arrive. */
      if (!isPhone() && panelOpen === 'order' && inside)
        expandBtn.focus({preventScroll:true});
    });
    wakeCamera();
  }
  function openOrder(){
    if (panelOpen || animating || coverMoving) return;
    /* Walk straight there from wherever you are looking. The
       framing is solved for facing the counter, and the camera
       springs turn and zoom together, so the TV sweeps to centre
       as you approach. No queued walk that a drag, a menu, or a
       timer could cancel, delay, or fire at the wrong moment —
       tapping the TV always does the same thing, including
       reversing a retreat that is still under way. */
    openOrderNow();
  }
  /* Window resized / rotated / zoomed while up close: re-measure
     and re-frame the same screen instead of drifting off it. */
  var resizeTimer = null;
  window.addEventListener('resize', function(){
    wakeCamera();
    /* Debounced: a resize drag or rotation fires this dozens of
       times. Nothing snaps mid-flight on each one — once the
       size settles, land any flight on the new layout, drop the
       cached framing, and re-frame once. */
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function(){
      if (activeAnim) activeAnim.finish();
      frameCache.tv = {}; frameCache.fridge = {};
      if (panelOpen === 'order') tvReframe();
      if (panelOpen === 'fridge' && frameFridge()) wakeCamera();
      /* The left stop is measured from the screen width, so a
         resize while looking left re-aims at the third tile. */
      if (!panelOpen && !tvMotion && view === 0) { camTarget.yaw = viewYaw(0); wakeCamera(); }
      if (panelOpen === 'menu') renderMenu();   /* drinks follow phone/laptop */
      prewarmTVFrame();
    }, 140);
  });
  phoneMq.addEventListener('change', function(e){
    frameCache.tv = {}; frameCache.fridge = {};
    syncPhoneHint();
    if (panelOpen === 'menu') renderMenu();   /* drinks follow phone/laptop */
    if (e.matches && panelOpen === 'fridge') closeFridge(null, true);
    else if (panelOpen === 'order') tvReframe();   /* same TV, new framing */
    else if (e.matches && !panelOpen) setView(1);
    wakeCamera();
  });
  /* Approach button is a real <button>: keyboard arrives as click. */
  tvEl.addEventListener('click', function(){ if (panelOpen !== 'order') openOrder(); });
  document.getElementById('orderBtn').addEventListener('click', function(){
    if (panelOpen === 'fridge') closeFridge(function(){ openOrder(); }, true);
    else if (panelOpen === 'booth' && closeBooth) closeBooth(function(){ openOrder(); });
    else openOrder();
  });
  document.getElementById('menuToTv').addEventListener('click', function(){ returnMenu(openOrder, false); });

  /* Expand stretches the screen itself both up and down from
     the centre of your view: header rises, footer drops, width
     pinned, more order lines showing. You do not move closer —
     zoom never changes, only the vertical camera shift. */
  expandBtn.addEventListener('click', function(e){
    e.stopPropagation();
    if (panelOpen !== 'order') return;
    toggleTVExpand(!tvExpanded);
  });
  /* Clear asks first. The popup is the only thing live while it
     is up (see the focus trap); Cancel — or tapping outside the
     card, or Escape — leaves the order exactly as it was. Only
     the Clear order button wipes it. */
  var clearConfirmEl = document.getElementById('clearConfirm');
  var clearCancelBtn = document.getElementById('clearCancel');
  var clearConfirmBtn = document.getElementById('clearConfirmBtn');
  var clearConfirmOpen = false;
  function hideClearConfirm(){
    clearConfirmOpen = false;
    clearConfirmEl.hidden = true;
  }
  function openClearConfirm(){
    clearConfirmOpen = true;
    clearConfirmEl.hidden = false;
    clearCancelBtn.focus({preventScroll:true});   /* safe choice first */
  }
  function cancelClearConfirm(){
    hideClearConfirm();
    clearBtn.focus({preventScroll:true});
  }
  clearBtn.addEventListener('click', function(e){
    e.stopPropagation();
    if (panelOpen !== 'order' || !orderCount()) return;
    openClearConfirm();
  });
  clearCancelBtn.addEventListener('click', function(e){
    e.stopPropagation();
    cancelClearConfirm();
  });
  clearConfirmBtn.addEventListener('click', function(e){
    e.stopPropagation();
    hideClearConfirm();
    order = {};
    renderOrder(); renderMenu();
    expandBtn.focus({preventScroll:true});   /* Clear just disabled itself */
    toast('Order cleared');
  });
  clearConfirmEl.addEventListener('click', function(e){
    /* Tapping the dimmed area around the card cancels, and never
       steps you back from the TV. */
    if (e.target === clearConfirmEl) cancelClearConfirm();
  });
  copyBtn.addEventListener('click', function(e){
    e.stopPropagation();
    if (panelOpen !== 'order') return;
    copyOrderText(copyBtn, function(){
      toast('Order copied — paste it anywhere');
      copyBtn.textContent = 'Copied \u2713';
      setTimeout(function(){ copyBtn.textContent = 'Copy'; }, 1800);
    }, function(){ toast('Copy not available here'); });
  });
