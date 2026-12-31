/* ============================================================
   03-order-state-helpers.js
   In simple words: Shared state (order, current menu/style, open panel), money/tax helpers and the toast.
   Careful: State is session-only; nothing is saved.
   Classic scripts, loaded in number order from index.html.
   They share one global scope (no modules), so a name declared
   in an earlier file is available in later files. Do not
   reorder the <script> tags.
   ============================================================ */
"use strict";

/* ---------- State (session only — cover returns on every reopen) ---------- */
  var inside = false;
  var wakeCamera = function(){};  /* replaced by the camera loop below */
  var view = 1;                 /* 0 fridge · 1 counter · 2 grass wall */
  var viewNames = ['Fridge & window','The counter','Grass wall'];
  var order = {};               /* key -> {name, price, qty} */
  var currentMenu = 1;
  var currentStyle = STYLES[0];
  var momoSize = {};            /* momo id -> 'half' | 'full' (default full) */
  /* No photo preloads at startup: eleven dish photos competing
     with the cover was pure phone lag. A menu's photos warm up
     when its stand is touched and load eagerly with the panel
     (lazy photos in the hidden-built panel stayed blank on the
     phone); a style's photos warm up when its chip is
     touched/focused, just before the tap lands (09-menu-cards.js / 10-item-details.js / 11-adding-and-fridge-shelves.js).
     Each filling has its own photo in each style
     (momo-<filling>-<style>.jpg) — beef steamed never shows
     the chicken steamed picture. */
  function momoPhoto(item, style){
    return 'momo-' + item.id + '-' + (style || currentStyle).id;
  }
  var warmedStyles = {};
  function warmStylePhotos(style){
    if (warmedStyles[style.id]) return;
    warmedStyles[style.id] = true;
    ['beef','chicken','vegan','green','potato'].forEach(function(f){
      var im = new Image();
      im.decoding = 'async';
      im.src = 'assets/images/menu/momo-' + f + '-' + style.id + '.jpg';
    });
  }
  function sizeOf(id){ return momoSize[id] === 'half' ? 'half' : 'full'; }
  var panelOpen = null;         /* 'menu' | 'order' | 'fridge' | 'booth' | 'about' | null */
  var closeBooth = null;        /* set by 15-pay-terminal.js (pay terminal) */
  var resetBooth = null;        /* set by 15-pay-terminal.js */
  var prewarmBoothFrame = null; /* set by 15-pay-terminal.js */
  var syncBoothMotion = null;   /* set by 15-pay-terminal.js; called by camera tick */
  var syncBoothOrder = null;    /* set by 15-pay-terminal.js; called by renderOrder */
  var boothOpenedAt = 0;        /* set by 15-pay-terminal.js */
  var closeAbout = null;        /* set by 16-side-walls-about.js (About overlay) */

  function money(n){ return '$' + n.toFixed(2); }
  /* Menu data is ours today, but it is still text going into
     innerHTML: escape it so a future dish name with a quote or
     angle bracket can never break the markup or inject any. */
  function escapeHtml(v){
    return String(v).replace(/[&<>"']/g, function(c){
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
    });
  }
  function orderCount(){
    return Object.keys(order).reduce(function(s,k){ return s + order[k].qty; }, 0);
  }
  /* Ontario HST is 13%. Work in cents and round the tax once,
     so Subtotal + HST always equals the Total shown. */
  function orderTotals(){
    var subCents = Math.round(Object.keys(order).reduce(function(sum,k){
      return sum + order[k].qty * order[k].price;
    }, 0) * 100);
    var hstCents = Math.round(subCents * 0.13);
    return {subtotal:subCents / 100, hst:hstCents / 100,
            total:(subCents + hstCents) / 100};
  }

  /* ---------- Copying the order (TV + pay terminal) ----------
     One shared copy path for both Copy buttons: the order as
     plain text, then the Clipboard API with a textarea fallback.
     Each screen passes its own button (focus returns to it after
     the fallback) and its own done/fail wording. */
  function orderText(){
    var keys = Object.keys(order).filter(function(k){ return order[k].qty > 0; });
    if (!keys.length) return null;
    var totals = orderTotals();
    return 'Tibetan Restaurant Demo — my order\n' + keys.map(function(k){
      var o = order[k];
      return o.qty + ' x ' + o.name +
        (o.included ? ' (included with momo)' : '') +
        ' — ' + money(o.qty * o.price);
    }).join('\n') +
      '\nSubtotal: ' + money(totals.subtotal) +
      '\nHST (13%): ' + money(totals.hst) +
      '\nTotal: ' + money(totals.total);
  }
  function copyOrderText(focusBtn, done, fail){
    var text = orderText();
    if (!text) return;
    /* Older WebViews and non-HTTPS pages have no Clipboard API,
       and it can still reject inside an embedded frame: fall
       back to a temporary textarea and execCommand('copy'). */
    function fallbackCopy(){
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;' +
        '-webkit-user-select:text;user-select:text';
      document.body.appendChild(ta);
      var ok = false;
      try {
        ta.focus({preventScroll:true});
        ta.select();
        ta.setSelectionRange(0, text.length);
        ok = document.execCommand('copy');
      } catch (err) { ok = false; }
      ta.remove();
      if (focusBtn) focusBtn.focus({preventScroll:true});
      if (ok) done(); else fail();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fallbackCopy);
    } else {
      fallbackCopy();
    }
  }

  /* ---------- Toast ---------- */
  var toastEl = document.getElementById('toast');
  var toastTimer = null;
  function toast(msg){
    /* Laptop, fridge open: the Added pop-up sits above the pay
       terminal (the booth), a touch left of its centre, instead
       of pinned to the far right edge. The booth's screen spot
       moves with the window's shape (full-screen vs windowed),
       so measure it as the toast fires rather than guessing a
       percentage. Every other toast clears the inline spot and
       uses its stylesheet slot (03-hall-chrome.css, phone slot
       in 06-phone-layout.css). */
    var laptopMq = window.matchMedia(
      '(min-aspect-ratio: 1/1) and (min-height: 521px)');
    if (stage.classList.contains('fridge-open') && laptopMq.matches){
      var booth = document.getElementById('posBtn')
        .getBoundingClientRect();
      var stageBox = stage.getBoundingClientRect();
      var centreX = booth.left - stageBox.left + booth.width / 2 - 24;
      centreX = Math.max(190, Math.min(stageBox.width - 190, centreX));
      toastEl.style.left = centreX + 'px';
      toastEl.style.bottom =
        (stageBox.height - (booth.top - stageBox.top) + 14) + 'px';
    } else {
      toastEl.style.left = '';
      toastEl.style.bottom = '';
    }
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function(){ toastEl.classList.remove('show'); }, 2200);
  }
