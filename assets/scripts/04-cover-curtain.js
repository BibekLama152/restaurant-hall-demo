/* ============================================================
   04-cover-curtain.js
   In simple words: Entering/leaving the hall, cover peek, double-tap and the Cover button.
   Classic scripts, loaded in number order from index.html.
   They share one global scope (no modules), so a name declared
   in an earlier file is available in later files. Do not
   reorder the <script> tags.
   ============================================================ */
"use strict";

/* ---------- Cover open / close ---------- */
  var hintBtn = document.getElementById('hintBtn');
  var hintText = document.getElementById('hintText');
  var hintClones = halfRight.querySelectorAll('.hint');
  var nudgeTimer = null;

  function setHint(text){
    hintText.textContent = text;
    hintClones.forEach(function(h){ h.querySelector('span:last-child').textContent = text; });
  }
  var coverReducedMotionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
  function clearPeek(){
    clearTimeout(nudgeTimer);
    stage.classList.remove('peek');
    hintBtn.classList.remove('nudge');
    hintClones.forEach(function(h){ h.classList.remove('nudge'); });
  }
  /* A single tap parts the curtain a crack and buzzes once,
     where the phone supports it; the button still says how to
     get all the way in. It settles shut on its own. */
  function peek(){
    if (inside) return;
    if (!coverReducedMotionMq.matches) {
      stage.classList.add('peek');
      if (navigator.vibrate) { try { navigator.vibrate(18); } catch (err) {} }
    }
    setHint('Double-tap to enter');
    hintBtn.classList.add('nudge');
    hintClones.forEach(function(h){ h.classList.add('nudge'); });
    clearTimeout(nudgeTimer);
    nudgeTimer = setTimeout(function(){
      clearPeek();
      setHint('Enter — or double-tap');
    }, 1200);   /* peek holds for the full double-tap window */
  }
  function resetCoverScroll(){
    /* Focusing the hint button can scroll the left curtain half
       sideways; keep both halves pinned so the split lines up. */
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    window.scrollTo(0, 0);
    document.getElementById('halfLeft').scrollLeft = 0;
    halfRight.scrollLeft = 0;
  }
  function snapCamera(){
    ['yaw','dolly','sx','sy','zoom'].forEach(function(k){
      cam[k] = camTarget[k]; camVel[k] = 0;
    });
    slowReturn = false;
    fluidReturn = false;
    renderCam(0);
  }
  /* While the curtain travels, nothing inside may be touched:
     the hall stays inert (no pointer, no keyboard, no focus)
     and cover taps are ignored, until the cover is fully gone
     or fully back and settled. Only then does interaction
     switch on — no accidental menu/TV/fridge activation from
     a tap that landed mid-curtain. */
  var coverMoving = false, coverGen = 0, coverTimer = null;
  function coverTravelMs(){
    if (coverReducedMotionMq.matches) return 30;
    return isPhone() ? 920 : 1120;   /* curtain transition + a beat */
  }
  function settleCover(gen, done){
    clearTimeout(coverTimer);
    coverTimer = setTimeout(function(){
      if (gen !== coverGen) return;   /* superseded mid-travel */
      coverMoving = false;
      stage.classList.remove('cover-moving');
      if (done) done();
    }, coverTravelMs());
  }
  function goInside(){
    if (inside || coverMoving) return;
    inside = true;
    coverMoving = true;
    var gen = ++coverGen;
    clearPeek();
    setHint('Enter — or double-tap');
    /* The curtain leaves the tab order entirely, and the hall
       stays inert until the curtain is fully gone and settled:
       no tap or key can reach a menu, the TV, or the fridge
       while the cover is still travelling. */
    hallEl.inert = true;
    halfLeft.inert = true;
    halfRight.inert = true;
    stage.classList.add('cover-settled');  /* return cover is clean */
    stage.classList.add('cover-moving');
    resetTable();                  /* your table is waiting inside */
    resetCoverScroll();
    snapCamera();                  /* still hall, curtain does the moving */
    stage.classList.add('open');
    settleCover(gen, function(){
      if (!inside) return;
      hallEl.inert = false;         /* now, and only now, live */
      wakeCamera();
      if (typeof prewarmTVFrame === 'function') prewarmTVFrame();
      if (typeof prewarmBoothFrame === 'function') prewarmBoothFrame(true);
      hallEl.focus({preventScroll:true});   /* land inside, not on <body> */
    });
  }
  function goCover(){
    if (coverMoving) return;
    inside = false;
    coverMoving = true;
    var gen = ++coverGen;
    resetCoverScroll();
    closePanelsImmediate();
    setView(1);
    snapCamera();                  /* no pan ghosting behind the curtain */
    void stage.offsetWidth;        /* repaint before the curtain moves */
    /* Hall inert at once; the cover itself stays inert too
       until it has fully returned and settled, so a stray tap
       mid-curtain cannot bounce straight back inside. */
    hallEl.inert = true;
    halfLeft.inert = true;
    halfRight.inert = true;
    stage.classList.add('cover-moving');
    stage.classList.remove('open');
    clearPeek();
    setHint('Enter — or double-tap');
    settleCover(gen, function(){
      if (inside) return;
      halfLeft.inert = false;
      halfRight.inert = false;
      if (typeof prewarmBoothFrame === 'function') prewarmBoothFrame(true);
      hintBtn.focus({preventScroll:true});
    });
  }

  var lastTap = 0;
  stage.addEventListener('pointerdown', function(e){
    if (inside || coverMoving || !e.isPrimary || e.button > 0) return;
    if (e.target.closest('.hall') || e.target.closest('.hint')) return;
    var now = Date.now();
    if (now - lastTap <= 1200) { lastTap = 0; goInside(); }   /* delayed second tap still counts, up to 1.2s */
    else { lastTap = now; peek(); }
  }, {passive:true});
  stage.addEventListener('dblclick', function(e){
    if (!inside && !coverMoving) { e.preventDefault(); goInside(); }
  });
  hintBtn.addEventListener('click', goInside);
  hintClones.forEach(function(h){ h.addEventListener('click', goInside); });
  document.getElementById('coverBtn').addEventListener('click', function(){
    if (coverMoving) return;
    /* In a TV/fridge close-up this chip reads Back and steps
       out to the hall; only in the main hall does it leave
       for the cover. */
    if (panelOpen === 'order' || panelOpen === 'fridge' || panelOpen === 'booth') closeActivePanel();
    else goCover();
  });
