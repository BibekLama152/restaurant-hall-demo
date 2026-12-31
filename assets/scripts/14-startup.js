/* ============================================================
   14-startup.js
   In simple words: Startup calls: build fridge shelves (laptop), face the counter, render the empty order.
   Careful: Runs before the terminal/walls files, as before.
   Classic scripts, loaded in number order from index.html.
   They share one global scope (no modules), so a name declared
   in an earlier file is available in later files. Do not
   reorder the <script> tags.
   ============================================================ */
"use strict";

/* The phone has no fridge (drinks live in Menu 2), so its
   shelves, photos and listeners are never built there. Turning
   a phone sideways into laptop layout builds them then, once. */
var fridgeBuilt = false;
function buildFridgeOnce(){
  if (fridgeBuilt) return;
  fridgeBuilt = true;
  buildFridge();
  updateFridgeQty();
}
if (!isPhone()) buildFridgeOnce();
phoneMq.addEventListener('change', function(e){ if (!e.matches) buildFridgeOnce(); });
setView(1);
renderOrder();
