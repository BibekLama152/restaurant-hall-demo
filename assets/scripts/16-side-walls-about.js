/* ============================================================
   16-side-walls-about.js
   In simple words: The About us overlay from the wall poster / table flyer.
   Classic scripts, loaded in number order from index.html.
   They share one global scope (no modules), so a name declared
   in an earlier file is available in later files. Do not
   reorder the <script> tags.
   ============================================================ */
"use strict";

/* ---------- About us overlay ----------
   panelOpen === 'about' while it is up, so the hall drag,
   menus, TV, fridge and booth all stay parked behind it the
   same way they do behind any other panel. Escape and the
   Tab focus trap are handled in 13-keyboard-controls.js (Escape falls
   through to closeActivePanel, which routes here). */
var aboutViewEl = document.getElementById('aboutView');
var aboutReturnFocus = null;
var aboutOpenedAt = 0;
/* Curtain reset (closePanelsImmediate in 06) hides About without
   closeAbout's focus restore; this drops the saved spot so no
   stale element lingers until the next open overwrites it. */
function resetAboutReturnFocus(){ aboutReturnFocus = null; }
function openAbout(sourceEl){
  if (!inside || coverMoving || panelOpen || animating || tvMotion) return;
  cancelDrag();
  cancelSideHold();
  aboutReturnFocus = sourceEl || document.activeElement;
  panelOpen = 'about';
  hallEl.inert = true;   /* modal: nothing behind About is reachable */
  aboutOpenedAt = Date.now();
  aboutViewEl.hidden = false;
  aboutViewEl.classList.remove('show');
  void aboutViewEl.offsetWidth;   /* restart the flip each open */
  aboutViewEl.classList.add('show');
  document.getElementById('aboutClose').focus({preventScroll:true});
}
closeAbout = function(done){
  if (panelOpen !== 'about') { if (done) done(); return; }
  aboutViewEl.hidden = true;
  aboutViewEl.classList.remove('show');
  panelOpen = null;
  hallEl.inert = false;   /* before focus returns into the hall */
  if (aboutReturnFocus && document.contains(aboutReturnFocus) &&
      aboutReturnFocus.focus)
    aboutReturnFocus.focus({preventScroll:true});
  aboutReturnFocus = null;
  /* Back on a side wall: re-arm the gentle pan home, exactly
     as a bare tap there would. */
  scheduleSideReturn();
  if (done) done();
};
document.querySelectorAll('[data-about-open]').forEach(function(btn){
  btn.addEventListener('click', function(){ openAbout(btn); });
});
document.getElementById('aboutClose')
  .addEventListener('click', function(){ closeAbout(); });
document.getElementById('aboutBack')
  .addEventListener('click', function(){ closeAbout(); });
aboutViewEl.addEventListener('click', function(e){
  /* The tap that opened About can never also close it: on the
     phone its click lands on this overlay, which now covers
     the frame — same 400ms guard as the TV/fridge/booth. */
  if (Date.now() - aboutOpenedAt < 400) return;
  if (e.target === aboutViewEl) closeAbout();   /* tap outside the card */
});
