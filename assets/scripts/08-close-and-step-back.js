/* ============================================================
   08-close-and-step-back.js
   In simple words: Closing whatever is open, and tap-outside-to-step-back from TV/fridge/terminal.
   Careful: Also syncs the top Cover/Back bar.
   Classic scripts, loaded in number order from index.html.
   They share one global scope (no modules), so a name declared
   in an earlier file is available in later files. Do not
   reorder the <script> tags.
   ============================================================ */
"use strict";

  /* Top bar follows where you are. Main hall: Cover on the left,
     Order on the right. Up close to the TV or fridge the left
     chip becomes Back and steps you out to the hall instead of
     leaving for the cover. Order hides only at the TV — you are
     already looking at it — and stays at the fridge, where it
     still walks you over to the TV. */
  var coverBtnEl = document.getElementById('coverBtn');
  var orderBtnEl = document.getElementById('orderBtn');
  function syncHallBar(){
    var closeUp = panelOpen === 'order' || panelOpen === 'fridge' || panelOpen === 'booth';
    coverBtnEl.textContent = closeUp ? '\u2190 Back' : '\u2190 Cover';
    coverBtnEl.setAttribute('aria-label',
      closeUp ? 'Back to the hall' : 'Back to the cover');
    var hideOrder = panelOpen === 'order';
    orderBtnEl.tabIndex = hideOrder ? -1 : 0;
    if (hideOrder) orderBtnEl.setAttribute('aria-hidden', 'true');
    else orderBtnEl.removeAttribute('aria-hidden');
  }
  function closeActivePanel(done){
    /* No blanket animating lock: Back during the TV approach
       must reverse the springs immediately. The menu flight
       still guards itself inside returnMenu. */
    if (panelOpen === 'menu') returnMenu(done);
    else if (panelOpen === 'order') closeOrder(done);
    else if (panelOpen === 'fridge') closeFridge(done);
    else if (panelOpen === 'booth' && closeBooth) closeBooth(done);
    else if (panelOpen === 'about' && closeAbout) closeAbout(done);
    else if (done) done();
  }
  scrim.addEventListener('click', function(){ closeActivePanel(); });
  document.getElementById('menuClose').addEventListener('click', function(){ returnMenu(); });
  document.getElementById('menuBack').addEventListener('click', function(){ returnMenu(); });

  /* Up close to the TV, a tap anywhere outside it steps you back
     to the hall — same as Step back. Taps inside the TV (its
     buttons, scrolling the order lines) never exit, and neither
     does the top bar.
     A drag or a long press outside is not a tap and does nothing. */
  var outsideTap = null, tvOpenedAt = 0;
  function outsideSafe(e){
    return e.target.closest &&
      e.target.closest('.tv,.fridge,.pos,.step-back,.fridge-back,.booth-back,.hall-bar,.clear-confirm,.fridge-detail');
  }
  stage.addEventListener('pointerdown', function(e){
    if (panelOpen !== 'order' && panelOpen !== 'fridge' && panelOpen !== 'booth') { outsideTap = null; return; }
    if (outsideSafe(e)) return;
    if (outsideTap) return;   /* one finger owns the gesture */
    outsideTap = {id:e.pointerId, x:e.clientX, y:e.clientY, t:Date.now()};
  }, {passive:true});
  stage.addEventListener('pointercancel', function(e){
    if (outsideTap && e.pointerId === outsideTap.id) outsideTap = null;
  }, {passive:true});
  stage.addEventListener('click', function(e){
    var tap = outsideTap;
    outsideTap = null;        /* every click consumes the record */
    if (panelOpen !== 'order' && panelOpen !== 'fridge' && panelOpen !== 'booth') return;
    if (outsideSafe(e)) return;
    /* The tap that walked you to the TV or fridge can never also
       walk you back out, however the browser orders its events. */
    if (Date.now() - (panelOpen === 'order' ? tvOpenedAt : panelOpen === 'booth' ? boothOpenedAt : fridgeOpenedAt) < 400) return;
    if (tap && (Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 14 ||
        Date.now() - tap.t > 700)) return;
    if (panelOpen === 'order') closeOrder();
    else if (panelOpen === 'booth') { if (closeBooth) closeBooth(); }
    else closeFridge();
  });
