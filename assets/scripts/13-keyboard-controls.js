/* ============================================================
   13-keyboard-controls.js
   In simple words: Keyboard controls and the focus trap for menu/TV/fridge close-ups.
   Classic scripts, loaded in number order from index.html.
   They share one global scope (no modules), so a name declared
   in an earlier file is available in later files. Do not
   reorder the <script> tags.
   ============================================================ */
"use strict";

/* ---------- Focus trap (menu dialog / TV up close) ---------- */
  document.addEventListener('keydown', function(e){
    if (e.key !== 'Tab' || !panelOpen) return;
    /* The clear confirmation owns the keyboard while it is up:
       Tab cycles Cancel and Clear order, nothing behind it. */
    if (clearConfirmOpen) {
      var pair = [clearCancelBtn, clearConfirmBtn];
      var at = pair.indexOf(document.activeElement);
      e.preventDefault();
      pair[e.shiftKey ? (at <= 0 ? 1 : 0) : (at === 1 ? 0 : 1)]
        .focus({preventScroll:true});
      return;
    }
    var scope = panelOpen === 'about'
      ? document.getElementById('aboutView')
      : panelOpen === 'fridge' && fridgeDetailId
      ? fridgeDetailEl
      : panelOpen === 'menu' && extraSauceOpen
      ? extraSauceEl
      : panelOpen === 'menu' && detailItemId
      ? itemDetailEl
      : panelOpen === 'menu'
      ? menuPanel
      : document.querySelector(panelOpen === 'fridge' ? '.fridge-back'
          : panelOpen === 'booth' ? '.booth-back' : '.step-back');
    /* offsetParent is null for fixed-position controls even when
       they are on screen, so ask the element itself whether it
       is visible; older browsers fall back to having a rect. */
    function trapVisible(el){
      if (el.tabIndex < 0) return false;
      if (el.checkVisibility) {
        try { return el.checkVisibility({checkOpacity:true, checkVisibilityCSS:true}); }
        catch (err) { /* fall through to the rect check */ }
      }
      return el.getClientRects().length > 0;
    }
    var items = Array.prototype.slice.call(
      scope.querySelectorAll('button:not([disabled]),a[href]'))
      .filter(trapVisible);
    if (panelOpen === 'fridge' && !fridgeDetailId) {
      items = Array.prototype.slice.call(
        fridgeEl.querySelectorAll('button:not([disabled])'))
        .filter(trapVisible).concat(items);
    }
    if (panelOpen === 'order') {
      items = Array.prototype.slice.call(
        tvEl.querySelectorAll('button:not([disabled])'))
        .filter(trapVisible).concat(items);
    }
    if (panelOpen === 'booth') {
      items = Array.prototype.slice.call(
        document.querySelectorAll('.pos-screen a[href],.pos-screen button:not([disabled])'))
        .filter(trapVisible).concat(items);
    }
    /* The top bar stays reachable in a close-up: Back on the
       left, and Order too at the fridge (it hides at the TV,
       so trapVisible leaves it out there). */
    if ((panelOpen === 'order' || panelOpen === 'fridge' || panelOpen === 'booth') &&
        !fridgeDetailId) {
      items = [coverBtnEl, orderBtnEl].filter(trapVisible).concat(items);
    }
    if (!items.length) return;
    var first = items[0], last = items[items.length - 1];
    var insideTrap = items.indexOf(document.activeElement) !== -1;
    if (e.shiftKey && (document.activeElement === first || !insideTrap)) {
      e.preventDefault(); last.focus({preventScroll:true});
    } else if (!e.shiftKey && (document.activeElement === last || !insideTrap)) {
      e.preventDefault(); first.focus({preventScroll:true});
    }
  });

  /* ---------- Keyboard ---------- */
  document.addEventListener('keydown', function(e){
    if (coverMoving) {          /* curtain travelling: keys wait */
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape' ||
          e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Tab')
        e.preventDefault();
      return;
    }
    if (!inside) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goInside(); }
      return;
    }
    if (e.key === 'Escape') {
      if (clearConfirmOpen) cancelClearConfirm();
      else if (extraSauceOpen) closeExtraSauceDetail();
      else if (fridgeDetailId) closeFridgeDetail();
      else if (detailItemId) closeItemDetail();
      else if (panelOpen) closeActivePanel(); else goCover();
    }
    if (panelOpen) {
      /* Same escape from the fridge by keyboard: right arrow
         closes it and turns you back to centre. */
      if (panelOpen === 'fridge' && e.key === 'ArrowRight') closeFridge(null, true);
      return;
    }
    if (e.key === 'ArrowLeft') setView(view - 1);
    if (e.key === 'ArrowRight') setView(view + 1);
  });
