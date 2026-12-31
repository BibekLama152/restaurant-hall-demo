/* ============================================================
   07-fridge-closeup.js
   In simple words: Stepping up to the fridge shelves and stepping back.
   Careful: Laptop only; phones keep drinks in Menu 2.
   Classic scripts, loaded in number order from index.html.
   They share one global scope (no modules), so a name declared
   in an earlier file is available in later files. Do not
   reorder the <script> tags.
   ============================================================ */
"use strict";

/* ---------- The fridge: step up to the open-front cooler ----------
     No menu pops. Like the TV, the fridge stays where it stands
     and you move: the camera turns to it and steps closer until
     it fills your view and you are looking at the shelves
     inside, each drink with its picture
     and its own Add button. */
  function setFridgeInteractive(open){
    /* The step-closer button is a sibling of the shelves, not
       their parent: far away it covers the glass, up close it
       hides and the drink buttons underneath go live. */
    var approach = document.getElementById('fridgeApproach');
    approach.hidden = open;
    approach.tabIndex = open ? -1 : 0;
    document.getElementById('fridgeInterior').inert = !open;
    approach.setAttribute('aria-expanded', open ? 'true' : 'false');
    fridgeEl.querySelectorAll('[data-fridge-add],[data-fridge-remove],[data-fridge-add-main],[data-fridge-view]').forEach(function(b){
      b.tabIndex = open ? 0 : -1;
    });
    updateFridgeQty();
  }
  /* Framing probes force layout (transform write, rect read,
     three times). The solved framing only depends on the window
     size, so cache it per size and reuse it on every repeat
     walk-up; a resize clears the cache and re-probes once. */
  var frameCache = {tv:{}, fridge:{}};
  function frameKey(){ return window.innerWidth + 'x' + window.innerHeight; }

  /* Frame the fridge the same measured way as the TV: probe its
     real rect at a few camera settings facing it, solve the
     screen-space response, and land it centred in front of you.
     Stepped 1.5 steps closer again: the cabinet's top rail and
     vent base may run past the frame, while both drink columns —
     Add buttons, names and prices included — stay fully inside
     it. The probe
     runs with the fridge in its stepped-up pose: measuring it
     from the hall and then letting it jump closer on open is
     what used to leave it cropped and off to the left. Adding
     the class for the probe paints nothing — it comes off
     again in the same frame. */
  function frameFridge(prewarm){
    var W = window.innerWidth, H = window.innerHeight;
    var cached = frameCache.fridge[frameKey()];
    if (cached) {
      if (prewarm) return true;
      camTarget.yaw = FRIDGE_YAW; camTarget.dolly = 10;
      camTarget.zoom = cached.zoom;
      camTarget.sx = cached.sx; camTarget.sy = cached.sy;
      return true;
    }
    var wasOpen = stage.classList.contains('fridge-open');
    if (!wasOpen) stage.classList.add('fridge-open');
    var saved = {yaw:cam.yaw, dolly:cam.dolly, sx:cam.sx, sy:cam.sy, zoom:cam.zoom};
    var savedTarget = {yaw:camTarget.yaw, dolly:camTarget.dolly,
                       sx:camTarget.sx, sy:camTarget.sy, zoom:camTarget.zoom};
    /* Measure the whole assembly — cabinet front, shelves and
       the side/top panels that project past the fridge element's
       own box. Framing off the element box alone solved for a
       smaller, offset rectangle, so the real cabinet landed
       wider than the frame and its right edge clipped. */
    var faces = fridgeEl.querySelectorAll(
      '.fridge-cabinet,.fridge-interior,.fridge-side,.fridge-top');
    function probe(sx, sy, zoom){
      cam.yaw = FRIDGE_YAW; cam.dolly = 10;
      cam.sx = sx; cam.sy = sy; cam.zoom = zoom;
      renderCam(0);
      var left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
      faces.forEach(function(face){
        var r = face.getBoundingClientRect();
        if (!r.width && !r.height) return;
        left = Math.min(left, r.left); top = Math.min(top, r.top);
        right = Math.max(right, r.right); bottom = Math.max(bottom, r.bottom);
      });
      if (!isFinite(left)) return {cx:0, cy:0, w:0, h:0};
      return {cx:(left + right) / 2, cy:(top + bottom) / 2,
              w:right - left, h:bottom - top};
    }
    var base  = probe(0, 0, 1);
    var zoom2 = probe(0, 0, 2);
    var shift = probe(10, 10, 1);
    if (!base.w || !base.h) {
      cam.yaw = saved.yaw; cam.dolly = saved.dolly;
      cam.sx = saved.sx; cam.sy = saved.sy; cam.zoom = saved.zoom;
      renderCam(0);
      if (!wasOpen) stage.classList.remove('fridge-open');
      return false;
    }
    /* Another 1.5 steps closer than the 104% framing: the
       cabinet now fills 115% of the height (78.5% of the width
       at most), so the drinks stand about 11% larger. The empty
       top rail and vent base crop farther past the frame, while
       the shelves sit 5.5% below the cabinet top and 12% above
       its base. The width cap keeps both columns clear of the
       side edges on a squarer window. The camera sits a touch
       higher than dead centre — the fridge framed 2.5% of the
       height lower — so the top shelf's Canada Dry / Coca-Cola
       Add buttons land fully inside the frame instead of
       clipping at the top edge, while the bottom shelf's names
       and prices still clear the step-back hint. */
    var targetH = H * 1.15;
    var targetW = W * 0.785;
    var centreY = H * 0.515;
    var hSlope = zoom2.h - base.h, hOrigin = base.h - hSlope;
    var wSlope = zoom2.w - base.w, wOrigin = base.w - wSlope;
    var zoomH = hSlope > 0 ? (targetH - hOrigin) / hSlope : targetH / base.h;
    var zoomW = wSlope > 0 ? (targetW - wOrigin) / wSlope : targetW / base.w;
    var zoom = Math.max(1.2, Math.min(4.4, Math.min(zoomH, zoomW)));
    var slopeX = zoom2.cx - base.cx, originX = base.cx - slopeX;
    var slopeY = zoom2.cy - base.cy, originY = base.cy - slopeY;
    var perX = (shift.cx - base.cx) / 10, perY = (shift.cy - base.cy) / 10;
    if (!perX || !perY) {
      cam.yaw = saved.yaw; cam.dolly = saved.dolly;
      cam.sx = saved.sx; cam.sy = saved.sy; cam.zoom = saved.zoom;
      renderCam(0);
      if (!wasOpen) stage.classList.remove('fridge-open');
      return false;
    }
    var sx = (W / 2 - originX - zoom * slopeX) / perX;
    var sy = (centreY - originY - zoom * slopeY) / perY;
    /* The linear solve extrapolates past its probes and the
       perspective response is not linear, so it landed the
       fridge off-centre at some window sizes. Verify at the
       solved pose and correct from the measured error, twice:
       dead centre, straight, shelves fully in frame. Idle
       prewarm pays this, never the tap. */
    for (var i = 0; i < 2; i++) {
      var got = probe(sx, sy, zoom);
      if (!got.h) break;
      /* Respect both bounds while correcting: height alone
         would undo the width cap on a narrow window and clip
         a drink column at the frame edge. */
      zoom = Math.max(1.2, Math.min(4.4,
        zoom * Math.min(targetH / got.h, targetW / got.w)));
      sx -= (got.cx - W / 2) / perX;
      sy -= (got.cy - centreY) / perY;
    }
    var fin = probe(sx, sy, zoom);
    sx -= (fin.cx - W / 2) / perX;
    sy -= (fin.cy - centreY) / perY;
    cam.yaw = saved.yaw; cam.dolly = saved.dolly;
    cam.sx = saved.sx; cam.sy = saved.sy; cam.zoom = saved.zoom;
    renderCam(0);
    if (!wasOpen) stage.classList.remove('fridge-open');
    camTarget.yaw = FRIDGE_YAW;
    camTarget.dolly = 10;
    camTarget.zoom = zoom;
    camTarget.sx = sx;
    camTarget.sy = sy;
    frameCache.fridge[frameKey()] = {zoom:zoom, sx:sx, sy:sy};
    if (prewarm) {
      /* Solved and cached idle only — the camera stays where
         it was, so the first fridge tap starts moving in the
         same frame instead of probing three poses first. */
      camTarget.yaw = savedTarget.yaw; camTarget.dolly = savedTarget.dolly;
      camTarget.sx = savedTarget.sx; camTarget.sy = savedTarget.sy;
      camTarget.zoom = savedTarget.zoom;
    }
    return true;
  }
  function openFridge(){
    if (panelOpen || animating || tvMotion) return;
    fridgeClosing = false;
    cancelDrag();
    cancelSideHold();
    slowReturn = false;
    fluidReturn = false;
    view = 0;
    updateViewUI();
    if (!frameFridge()) {
      camTarget.yaw = FRIDGE_YAW; camTarget.dolly = 10;
      camTarget.zoom = 1.95; camTarget.sx = 6; camTarget.sy = 0;
    }
    fridgeReturnFocus = document.activeElement;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    panelOpen = 'fridge';
    syncHallBar();   /* left chip becomes Back, Order stays */
    fridgeOpenedAt = Date.now();
    hideTable();   /* gone before you reach the fridge, no ghost */
    stage.classList.add('fridge-open');   /* shelves live as you arrive */
    setFridgeInteractive(true);
    updateFridgeQty();
    wakeCamera();
    /* Focus lands after the camera does — a focus ring
       repainting mid-approach is one more thing competing
       with the travel. */
    setTimeout(function(){
      if (panelOpen === 'fridge') {
        var firstAdd = fridgeEl.querySelector(
          '[data-fridge-add-main]:not([hidden]),[data-fridge-add]');
        if (firstAdd) firstAdd.focus({preventScroll:true});
      }
    }, reducedMotion ? 60 : 1250);
  }
  /* One-motion exit: backing out of the fridge — Back chip,
     tap outside, Escape, the right arrow — animates the camera
     straight back to the middle counter view in one continuous
     fluid motion. No step back to the side wall, no pause
     there, no second pan home. The one exception is done:
     walking straight on to the TV keeps the old hand-off, so
     TV behaviour is untouched. panelOpen stays 'fridge' while
     the camera travels, so a menu tap mid-retreat cannot
     measure a stand against a moving room. */
  var fridgeClosing = false;
  function closeFridge(done, immediateReturn){
    if (panelOpen !== 'fridge') { if (done) done(); return; }
    if (fridgeClosing && !done) return;   /* already on the way out */
    fridgeClosing = true;
    closeFridgeDetail(false);   /* never step back with a drink card up */
    stage.classList.remove('fridge-open');   /* step back from the shelves */
    /* Table returns late in the step-back — unless done is
       walking straight on to the TV, where it must stay gone
       the whole way instead of flashing back in between
       (hideTable also cancels any return already scheduled
       by an earlier close tap). */
    if (done) hideTable(); else bringTableBack();
    setFridgeInteractive(false);
    cancelSideHold();
    slowReturn = false;
    if (done) {
      fluidReturn = false;
      view = 0;
      updateViewUI();
      resetCamera();            /* step back, then done walks on */
    } else {
      view = 1;                 /* home is the target from frame one */
      updateViewUI();
      fluidReturn = true;       /* eased springs finish the trip */
      resetCamera();            /* yaw 0, dolly/shift/zoom home */
    }
    wakeCamera();
    if (fridgeCloseTimer) clearTimeout(fridgeCloseTimer);
    fridgeCloseTimer = setTimeout(function(){
      fridgeCloseTimer = null;
      fridgeClosing = false;
      if (panelOpen !== 'fridge') return;
      panelOpen = null;
      syncHallBar();   /* back in the hall: Cover and Order again */
      if (done) {
        done();
        if (!panelOpen) bringTableBack();   /* next stop never opened */
        return;
      }
      /* Already facing the counter — nothing left to schedule.
         Focus lands on a counter menu, in the middle of the
         view you are actually looking at. */
      var focusEl = (fridgeReturnFocus && fridgeReturnFocus.focus &&
          fridgeReturnFocus !== fridgeEl &&
          fridgeReturnFocus.id !== 'fridgeApproach' &&
          document.contains(fridgeReturnFocus))
        ? fridgeReturnFocus
        : document.querySelector('.stand.s1');
      if (focusEl) focusEl.focus({preventScroll:true});
    }, reducedMotion ? 30 : 700);
  }
