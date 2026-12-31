/* ============================================================
   15-pay-terminal.js
   In simple words: Pay terminal walk-up: order summary, Copy order and Back on the counter screen.
   Careful: One motion, one clock: writes --booth-p from the camera spring.
   Classic scripts, loaded in number order from index.html.
   They share one global scope (no modules), so a name declared
   in an earlier file is available in later files. Do not
   reorder the <script> tags.
   ============================================================ */
"use strict";

(function(){
  var posEl = document.getElementById('posBtn');
  var screenEl = document.getElementById('posScreen');
  if (!posEl || !screenEl) return;
  var linesEl = document.getElementById('boothLines');
  var boothSubtotalEl = document.getElementById('boothSubtotal');
  var boothHstEl = document.getElementById('boothHst');
  var boothTotalEl = document.getElementById('boothTotal');
  var copyBtn = document.getElementById('boothCopy');
  var boothBackBtn = document.getElementById('boothBack');
  var statusEl = document.getElementById('boothStatus');

  var boothOpen = false;
  var frameCacheBooth = {};   /* solved framing per screen size */
  var boothOrderSignature = null;

  /* ---- One spring, one progress value ---- */
  var boothP = 0;
  var boothMotion = null;
  var BOOTH_AXES = [
    ['yaw', 0.5], ['dolly', 1], ['sx', 1], ['sy', 1], ['zoom', 30]
  ];
  function setBoothP(p){
    boothP = Math.max(-0.03, Math.min(1.03, p));
    stage.style.setProperty('--booth-p', boothP.toFixed(4));
  }
  function camSnapshot(source){
    return {yaw:source.yaw, dolly:source.dolly, sx:source.sx,
            sy:source.sy, zoom:source.zoom};
  }
  function beginBoothMotion(toP){
    var start = camSnapshot(cam);
    var target = camSnapshot(camTarget);
    var delta = {}, span2 = 0;
    BOOTH_AXES.forEach(function(axis){
      var d = (target[axis[0]] - start[axis[0]]) * axis[1];
      delta[axis[0]] = d;
      span2 += d * d;
    });
    boothMotion = {fromP:boothP, toP:toP, start:start,
                   delta:delta, span2:span2};
    stage.classList.add('booth-motion', 'booth-used');
    syncBoothMotion();
  }
  syncBoothMotion = function(){
    if (!boothMotion) return;
    if (boothMotion.span2 < 0.0001) {
      setBoothP(boothMotion.toP);
      return;
    }
    /* Signed projection, not distance: a spring overshoot
       carries the glass a touch past full size with the
       camera, and reversing mid-flight retraces the same
       values instead of snapping to a new timed curve. */
    var travelled = 0;
    BOOTH_AXES.forEach(function(axis){
      travelled += (cam[axis[0]] - boothMotion.start[axis[0]]) *
        axis[1] * boothMotion.delta[axis[0]];
    });
    var ratio = travelled / boothMotion.span2;
    setBoothP(boothMotion.fromP +
      (boothMotion.toP - boothMotion.fromP) * ratio);
  };
  function finishBoothMotion(toP){
    boothMotion = null;
    setBoothP(toP);
    stage.classList.remove('booth-motion');
  }
  setBoothP(0);

  function renderBoothOrder(){
    var keys = Object.keys(order).filter(function(k){ return order[k].qty > 0; });
    var totals = orderTotals();
    /* Same order as last time: write nothing. Rebuilding the
       lines on the tap re-lays-out the screen's text in the
       same frame the expansion starts. renderOrder keeps this
       current whenever the order changes (syncBoothOrder), so
       a changed order is also already laid out before a tap. */
    var signature = keys.map(function(k){
      var o = order[k];
      return k + ':' + o.qty + ':' + o.price + ':' + (o.included ? 1 : 0);
    }).join('|') + '=' + totals.total;
    if (signature === boothOrderSignature) {
      if (statusEl.textContent) statusEl.textContent = '';
      if (copyBtn.textContent !== 'Copy order')
        copyBtn.textContent = 'Copy order';
      return;
    }
    boothOrderSignature = signature;
    if (!keys.length) {
      linesEl.innerHTML = '<div class="booth-empty">No order yet — ' +
        'add something from a menu first.</div>';
    } else {
      linesEl.innerHTML = keys.map(function(k){
        var o = order[k];
        return '<div class="booth-line"><span>' + o.qty + ' &times; ' +
          escapeHtml(o.name) +
          (o.included ? ' (included)' : '') +
          '</span><span class="amt">' + money(o.qty * o.price) + '</span></div>';
      }).join('');
    }
    boothSubtotalEl.textContent = money(totals.subtotal);
    boothHstEl.textContent = money(totals.hst);
    boothTotalEl.textContent = money(totals.total);
    copyBtn.disabled = !keys.length;
    statusEl.textContent = '';
    copyBtn.textContent = 'Copy order';
  }
  syncBoothOrder = renderBoothOrder;

  /* Frame the EXPANDED screen: same measured-probe solve the
     TV uses (12-order-tv.js frameTV), aimed at the terminal.
     booth-measuring pins --booth-p to 1 for the probe only,
     all inside this one synchronous call, so no intermediate
     size is ever painted. Solved framing is cached per
     screen size; prewarm solves it before the terminal is
     tappable, so the first tap probes nothing either. */
  function frameBooth(force, prewarm){
    var W = window.innerWidth, H = window.innerHeight;
    var key = frameKey();
    var cached = frameCacheBooth[key];
    if (cached && !force) {
      if (prewarm) return true;
      camTarget.yaw = 0; camTarget.dolly = 10;
      camTarget.zoom = cached.zoom;
      camTarget.sx = cached.sx; camTarget.sy = cached.sy;
      return true;
    }
    var saved = camSnapshot(cam);
    var savedTarget = camSnapshot(camTarget);
    var wasOpen = stage.classList.contains('booth-close');
    function probe(sx, sy, zoom){
      cam.yaw = 0; cam.dolly = 10;
      cam.sx = sx; cam.sy = sy; cam.zoom = zoom;
      renderCam(0);
      var r = posEl.getBoundingClientRect();
      return {cx:r.left + r.width / 2, cy:r.top + r.height / 2, w:r.width, h:r.height};
    }
    try {
      stage.classList.add('booth-measuring', 'booth-close');
      var base  = probe(0, 0, 1);
      var zoom2 = probe(0, 0, 2);
      var shift = probe(10, 10, 1);
      if (!base.w || !base.h) return false;
      /* Land the expanded screen large, with the hall still
         around it — walking up to the terminal, not a
         full-screen tab. On a laptop it is capped at 36% of
         the frame and centred right of middle, so its left
         edge clears the fridge instead of sitting over it;
         a portrait phone keeps 86%, centred. Height never
         passes 78%, so header, totals and
         Copy/Back sit inside the viewport. */
      var portraitPhone = isPhone() && W <= H;
      var centreX = isPhone() ? W / 2 : W * 0.55;
      var targetW = portraitPhone ? W * 0.86 : (isPhone() ? W * 0.40 : W * 0.36);
      var targetH = H * 0.78;
      var zoom = Math.max(1, Math.min(3.2,
        Math.min(targetW / base.w, targetH / base.h)));
      var slopeX = zoom2.cx - base.cx, originX = base.cx - slopeX;
      var slopeY = zoom2.cy - base.cy, originY = base.cy - slopeY;
      var perX = (shift.cx - base.cx) / 10, perY = (shift.cy - base.cy) / 10;
      if (!perX || !perY) return false;
      var sx = (centreX - originX - zoom * slopeX) / perX;
      var sy = (H * 0.47 - originY - zoom * slopeY) / perY;
      /* Verify against the real expanded pose and correct:
         the linear solve is close, but perspective makes it
         land a touch large and off-centre at some sizes.
         Probe the solved pose, shrink to fit if it
         overflows, then shift to the exact centre. */
      for (var i = 0; i < 3; i++) {
        var r = probe(sx, sy, zoom);
        if (r.w > targetW || r.h > targetH) {
          zoom *= Math.min(targetW / r.w, targetH / r.h) * 0.995;
          continue;
        }
        var dx = centreX - r.cx, dy = H * 0.47 - r.cy;
        if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) break;
        sx += dx / perX;
        sy += dy / perY;
      }
      camTarget.yaw = 0;
      camTarget.dolly = 10;
      camTarget.zoom = zoom;
      camTarget.sx = sx;
      camTarget.sy = sy;
      frameCacheBooth[key] = {zoom:camTarget.zoom, sx:camTarget.sx, sy:camTarget.sy};
      return true;
    } catch (err) {
      return false;
    } finally {
      /* Restore the exact pose the probe borrowed. There are
         no booth transitions to re-arm: removing
         booth-measuring simply hands --booth-p back to the
         spring value it already held. */
      if (!wasOpen) stage.classList.remove('booth-close');
      cam.yaw = saved.yaw; cam.dolly = saved.dolly;
      cam.sx = saved.sx; cam.sy = saved.sy; cam.zoom = saved.zoom;
      if (prewarm) {
        camTarget.yaw = savedTarget.yaw; camTarget.dolly = savedTarget.dolly;
        camTarget.sx = savedTarget.sx; camTarget.sy = savedTarget.sy;
        camTarget.zoom = savedTarget.zoom;
      }
      renderCam(0);
      void posEl.offsetWidth;
      stage.classList.remove('booth-measuring');
      void posEl.offsetWidth;
    }
  }

  /* ---- Prewarm: finish before the terminal is tappable ----
     Fonts, order layout, framing probe and two painted
     frames of the expanded screen are all paid before the
     first tap, never during it. A blocked attempt (curtain
     travelling, a panel open, camera busy, tab hidden) is
     retried, not dropped — the old one-shot idle callback
     could be skipped by a quick entry and never run again,
     leaving the first tap to pay for everything. Until the
     warm finishes for the current screen size the terminal
     reports aria-disabled; a tap in that window queues one
     open, which fires the moment the warm lands. */
  var boothWarmKey = '';
  var boothWarmTimer = null;
  var boothWarmGen = 0;
  var boothWarmActive = false;
  var boothWarmAttempts = 0;
  var boothQueuedOpen = false;
  var boothQueuedAt = 0;
  var boothQueuedTimer = null;
  /* A queued tap is only the tap you just made, waiting out
     the warm — never a standing order. Going somewhere else
     (fridge, menu, TV) or simply waiting too long cancels
     it, so the booth can never pop up unasked after you
     step back from the fridge. */
  function cancelBoothQueue(){
    boothQueuedOpen = false;
    boothQueuedAt = 0;
    if (boothQueuedTimer) {
      clearTimeout(boothQueuedTimer);
      boothQueuedTimer = null;
    }
  }
  var boothFontsPromise = null;
  var boothFontsTimedOut = false;
  var boothFontsSettled = false;
  var boothFontsLateArrived = false;

  function boothReady(){ return boothWarmKey === frameKey(); }
  function syncBoothReadyUI(){
    var approach = document.getElementById('posApproach');
    if (boothOpen) approach.removeAttribute('aria-disabled');
    else approach.setAttribute('aria-disabled', boothReady() ? 'false' : 'true');
  }
  function boothFontsReady(){
    if (boothFontsPromise) return boothFontsPromise;
    if (!document.fonts || !document.fonts.load) {
      boothFontsPromise = Promise.resolve();
      return boothFontsPromise;
    }
    var loads = [
      '700 32px "Barlow Condensed"',
      '600 16px "Barlow"',
      '400 16px "Barlow"'
    ].map(function(spec){
      try { return document.fonts.load(spec).catch(function(){}); }
      catch (err) { return Promise.resolve(); }
    });
    var allLoaded = Promise.all(loads);
    /* A font that arrives after the timeout still swaps the
       screen's text: re-warm once it lands, before the next
       tap, instead of letting it re-lay-out mid-expansion. */
    allLoaded.then(function(){
      boothFontsSettled = true;
      if (boothFontsTimedOut) {
        boothFontsLateArrived = true;
        /* Re-warm quietly: the terminal stays ready (no
           aria-disabled flicker back on); a tap during this
           repaint queues in openBooth instead of landing
           mid-measuring. If the first warm has not finished
           yet, finishBoothWarm picks the flag up. */
        if (boothWarmKey && !boothOpen) prewarmBoothFrame(false, true);
      }
    });
    boothFontsPromise = Promise.race([
      allLoaded,
      new Promise(function(resolve){
        setTimeout(function(){
          if (!boothFontsSettled) boothFontsTimedOut = true;
          resolve();
        }, 1000);
      })
    ]);
    return boothFontsPromise;
  }
  function boothWarmBlocked(){
    return boothOpen || panelOpen || animating || tvMotion ||
      coverMoving || document.hidden;
  }
  function finishBoothWarm(key){
    boothWarmActive = false;
    boothWarmAttempts = 0;
    if (key !== frameKey()) {
      boothWarmKey = '';
      syncBoothReadyUI();
      prewarmBoothFrame(true);
      return;
    }
    boothWarmKey = key;
    syncBoothReadyUI();
    if (boothQueuedOpen) {
      /* If you went somewhere else while the warm ran — the
         fridge, a menu, the TV — that trip wins and the
         queued booth tap is dropped, not held until you
         step back and then sprung on you. */
      boothFontsLateArrived = false;
      if (panelOpen || animating) { cancelBoothQueue(); return; }
      scheduleQueuedBoothOpen();
      return;
    }
    if (boothFontsLateArrived && !boothOpen) {
      boothFontsLateArrived = false;
      prewarmBoothFrame(false, true);
    }
  }
  function scheduleQueuedBoothOpen(){
    if (boothQueuedTimer) return;
    boothQueuedTimer = setTimeout(function(){
      boothQueuedTimer = null;
      if (!boothQueuedOpen || boothOpen) return;
      if (!inside || coverMoving) { cancelBoothQueue(); return; }
      /* You went to the fridge/menu/TV instead, or the tap
         is stale: drop it. Retrying until the overlay
         cleared is what made the booth pop up after
         stepping back from the fridge. */
      if (panelOpen || animating ||
          (tvMotion && tvMotion.mode !== 'out') ||
          Date.now() - boothQueuedAt > 4000) {
        cancelBoothQueue();
        return;
      }
      cancelBoothQueue();
      openBooth();
    }, 200);
  }
  function retryBoothWarm(gen){
    if (gen !== boothWarmGen) return;
    /* Never gate the terminal forever on a probe that keeps
       failing (zero-size layout): after a generous run of
       retries with nothing else in the way, open on the
       fallback framing instead. Blocked retries — a panel
       open, the curtain travelling — do not count toward
       giving up; they simply wait their turn. */
    if (!boothWarmBlocked()) boothWarmAttempts++;
    if (boothWarmAttempts > 30 && !boothWarmBlocked()) {
      finishBoothWarm(frameKey());
      return;
    }
    var delay = boothWarmBlocked() ? 700 :
      Math.min(700, 120 + boothWarmAttempts * 60);
    boothWarmTimer = setTimeout(function(){
      boothWarmTimer = null;
      runBoothWarm(gen);
    }, delay);
  }
  function runBoothWarm(gen){
    if (gen !== boothWarmGen) return;
    boothWarmActive = true;
    if (boothOpen) { finishBoothWarm(frameKey()); return; }
    if (boothWarmBlocked()) { retryBoothWarm(gen); return; }
    renderBoothOrder();
    boothFontsReady().then(function(){
      if (gen !== boothWarmGen) return;
      if (boothWarmBlocked()) { retryBoothWarm(gen); return; }
      var key = frameKey();
      if (!frameBooth(false, true)) { retryBoothWarm(gen); return; }
      renderBoothOrder();
      void screenEl.scrollHeight;          /* content layout, settled */
      void posEl.getBoundingClientRect();  /* rest-pose layer, settled */
      /* Paint the expanded screen for two frames so its
         layer and text raster exist at full size before
         anyone can tap it. Behind the shut cover it paints
         normally under the curtain; in the hall it paints
         invisible (booth-warming) rather than flashing big
         on the counter. If the cover starts moving mid-warm,
         hide it before the next frame can show it. */
      stage.classList.add('booth-measuring', 'booth-close');
      if (inside || coverMoving) stage.classList.add('booth-warming');
      void posEl.offsetWidth;
      var frames = 0;
      function paintFrame(){
        /* Superseded (tab hid mid-warm and restarted): the
           restart already cleared these classes, and this
           stale frame must not clear the new warm's. */
        if (gen !== boothWarmGen) return;
        if (inside || coverMoving) stage.classList.add('booth-warming');
        frames++;
        if (frames < 3) { requestAnimationFrame(paintFrame); return; }
        if (!boothOpen) stage.classList.remove('booth-close');
        void posEl.offsetWidth;   /* commit the exact rest pose */
        stage.classList.remove('booth-measuring', 'booth-warming');
        void posEl.offsetWidth;
        finishBoothWarm(key);
      }
      requestAnimationFrame(paintFrame);
    });
  }
  prewarmBoothFrame = function(urgent, forceWarm){
    if (boothOpen) {
      boothWarmKey = frameKey();
      syncBoothReadyUI();
      return;
    }
    if (boothReady() && !forceWarm) { syncBoothReadyUI(); return; }
    syncBoothReadyUI();
    if (boothWarmTimer) {
      if (!urgent) return;
      clearTimeout(boothWarmTimer);
      boothWarmTimer = null;
      runBoothWarm(boothWarmGen);
      return;
    }
    if (boothWarmActive) return;   /* already warming; it retries itself */
    boothWarmAttempts = 0;
    var gen = ++boothWarmGen;
    if (urgent) {
      runBoothWarm(gen);
    } else {
      boothWarmActive = true;
      boothWarmTimer = setTimeout(function(){
        boothWarmTimer = null;
        runBoothWarm(gen);
      }, 30);
    }
  };
  document.addEventListener('visibilitychange', function(){
    /* A warm parked on rAF in a hidden tab restarts cleanly
       when the tab returns, instead of waiting on frames
       that will never fire. */
    if (!document.hidden && boothWarmActive && !boothWarmTimer &&
        !boothReady() && !boothOpen) {
      stage.classList.remove('booth-close', 'booth-measuring', 'booth-warming');
      runBoothWarm(++boothWarmGen);
    }
  });

  function setScreenLive(live){
    screenEl.inert = !live;
    /* Sibling approach button over the glass: hidden while the
       screen is live, so Copy / Back underneath
       are never nested inside another interactive element. */
    var approach = document.getElementById('posApproach');
    approach.hidden = live;
    approach.tabIndex = live ? -1 : 0;
    approach.setAttribute('aria-expanded', live ? 'true' : 'false');
    syncBoothReadyUI();
  }

  function openBooth(){
    if (boothOpen || coverMoving || !inside) return;
    /* Up close to the fridge/TV or in a menu, the booth
       screen beside you is scenery: a tap on it does
       nothing and queues nothing. Queueing here is what
       made the booth pop up after stepping back from
       the fridge. */
    if (panelOpen || animating) return;
    /* Not warmed for this screen size yet (or quietly
       repainting after a late font): queue this one open
       and finish the warm first, so the expansion never
       starts cold or mid-measuring. The queue is short
       lived and cancelled by going anywhere else
       (cancelBoothQueue). */
    if (!boothReady() || boothWarmActive) {
      boothQueuedOpen = true;
      boothQueuedAt = Date.now();
      prewarmBoothFrame(true);
      if (boothReady()) scheduleQueuedBoothOpen();
      return;
    }
    /* Reversing a retreat is allowed, like tapping the TV on
       the way out; any other camera trip owns the springs. */
    if (tvMotion && tvMotion.mode !== 'out') return;
    cancelDrag();
    cancelSideHold();
    slowReturn = false;
    fluidReturn = false;
    view = 1;
    updateViewUI();
    renderBoothOrder();
    screenEl.scrollTop = 0;   /* phone screen scrolls: start at the top */
    if (!frameBooth()) {
      camTarget.yaw = 0; camTarget.dolly = 10;
      camTarget.zoom = isPhone() ? 2 : 1.8;
      camTarget.sx = 0; camTarget.sy = 0;
    }
    if (document.activeElement && document.activeElement.blur)
      document.activeElement.blur();
    boothOpen = true;
    panelOpen = 'booth';
    boothOpenedAt = Date.now();
    syncHallBar();               /* left chip becomes Back, Order stays */
    hideTable();                 /* fades out as you leave it */
    setScreenLive(true);         /* buttons wake before travel, like the TV */
    stage.classList.add('booth-close');
    /* Same frame, same spring: progress starts from wherever
       the glass currently is (rest, or mid-retreat) and the
       camera tick drives it from here. */
    beginBoothMotion(1);
    beginTVMotion('in', function(){
      finishBoothMotion(1);
      if (!isPhone() && panelOpen === 'booth' && inside) {
        copyBtn.focus({preventScroll:true});
      }
    });
    wakeCamera();
  }

  /* Step back to the hall: the screen shrinks in place while
     the camera springs home, reversing from wherever the
     approach had reached. `done` walks straight on (the
     Order chip heading for the TV). */
  closeBooth = function(done){
    if (!boothOpen) { if (done && !tvMotion) done(); return; }
    boothOpen = false;
    panelOpen = null;
    syncHallBar();               /* back in the hall: Cover and Order again */
    cancelSideHold();
    slowReturn = false;
    fluidReturn = false;
    stage.classList.remove('booth-close');
    setScreenLive(false);
    if (done) hideTable(); else bringTableBack();
    camTarget.yaw = 0; camTarget.dolly = 0;
    camTarget.sx = 0; camTarget.sy = 0; camTarget.zoom = 1;
    beginBoothMotion(0);
    beginTVMotion('out', function(){
      finishBoothMotion(0);
      if (typeof prewarmTVFrame === 'function') prewarmTVFrame();
      prewarmBoothFrame(false);
      if (done) done();
    });
    wakeCamera();
    if (!done && !isPhone())
      document.getElementById('posApproach').focus({preventScroll:true});
  };

  /* Cover return: screen back to its idle counter state at
     once, no travel behind the curtain. */
  resetBooth = function(){
    boothOpen = false;
    cancelBoothQueue();
    boothMotion = null;
    stage.classList.remove('booth-close', 'booth-motion');
    if (!boothWarmActive)
      stage.classList.remove('booth-measuring', 'booth-warming');
    setBoothP(0);
    setScreenLive(false);
  };

  /* Finger down expedites any warm still pending, so the
     tap itself starts clean either way. */
  posEl.addEventListener('pointerdown', function(){
    if (!boothOpen && !panelOpen) prewarmBoothFrame(true);
  }, {passive:true});
  posEl.addEventListener('click', function(e){
    if (boothOpen) return;       /* taps on the live screen are its buttons' */
    e.stopPropagation();
    openBooth();
  });
  /* Approach button is a real <button>: keyboard arrives as click. */

  boothBackBtn.addEventListener('click', function(e){
    e.stopPropagation();
    closeBooth();
  });

  copyBtn.addEventListener('click', function(e){
    e.stopPropagation();
    copyOrderText(copyBtn, function(){
      copyBtn.textContent = 'Copied \u2713';
      statusEl.textContent = 'Order copied — paste it anywhere.';
      setTimeout(function(){
        if (boothOpen) copyBtn.textContent = 'Copy order';
      }, 1800);
    }, function(){ statusEl.textContent = 'Copy not available here.'; });
  });

  /* Rotated/resized: the warm and framing belong to the old
     size. Up close, re-aim the camera at the expanded
     screen (progress re-projects onto the new target if
     still travelling); otherwise re-warm for the new size
     before the next tap. */
  var boothResizeTimer = null;
  function boothReframe(){
    clearTimeout(boothResizeTimer);
    boothResizeTimer = setTimeout(function(){
      if (boothOpen) {
        frameCacheBooth = {};
        if (frameBooth(true)) {
          boothWarmKey = frameKey();
          if (boothMotion) beginBoothMotion(1);
          else setBoothP(1);
          wakeCamera();
        } else {
          boothWarmKey = '';
        }
        syncBoothReadyUI();
        return;
      }
      boothWarmKey = '';
      syncBoothReadyUI();
      prewarmBoothFrame(false);
    }, 160);
  }
  window.addEventListener('resize', boothReframe);
  phoneMq.addEventListener('change', boothReframe);

  renderBoothOrder();   /* the content is on the glass from the start */
  syncBoothReadyUI();   /* not tappable until the warm lands */
  boothFontsReady();    /* fonts load alongside the cover */
  prewarmBoothFrame(false);  /* fresh page: warm behind the shut cover */
})();
