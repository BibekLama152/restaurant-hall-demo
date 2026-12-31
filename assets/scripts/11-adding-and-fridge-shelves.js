/* ============================================================
   11-adding-and-fridge-shelves.js
   In simple words: Adding/removing order items, building fridge shelves, warming photos, opening a counter menu.
   Careful: Item index is built once at load.
   Classic scripts, loaded in number order from index.html.
   They share one global scope (no modules), so a name declared
   in an earlier file is available in later files. Do not
   reorder the <script> tags.
   ============================================================ */
"use strict";

  /* Built once: every add/remove/price update looks items up,
     and scanning both menus each time was wasted phone work. */
  var ITEM_INDEX = {};
  POP_VARIETIES.forEach(function(item){ ITEM_INDEX[item.id] = {item:item, menu:null}; });
  Object.keys(MENUS).forEach(function(m){
    MENUS[m].sections.forEach(function(sec){
      (sec.items || []).forEach(function(item){
        if (!ITEM_INDEX[item.id]) ITEM_INDEX[item.id] = {item:item, menu:MENUS[m]};
      });
    });
  });
  function findItem(id){ return ITEM_INDEX[id] || null; }
  function addItem(id){
    var found = findItem(id);
    if (!found) return;
    var item = found.item;
    if (item.extraSauce) { openExtraSauceDetail(); return; }
    var key = orderKeyForItem(item), name = item.name, price = item.price;
    if (item.momo) {
      /* Size and style ride along on the momo line. The
         complimentary sauce and salad get their own included
         $0 lines right under it — house defaults auto-selected
         if none was picked yet. */
      if (!currentSauce) currentSauce = DEFAULT_SAUCE;
      if (!currentCompSalad) currentCompSalad = DEFAULT_COMP_SALAD;
      var size = sizeOf(id);
      name = item.name + (size === 'half' ? ' — Half' : '') + ' · ' + currentStyle.name;
      price = (size === 'half' ? item.halfPrice : item.price) + currentStyle.extra;
    } else if (item.plate) {
      name = item.name + ' · ' + currentChickenDish.name;
    }
    if (!order[key]) order[key] = {name:name, price:price, qty:0};
    order[key].qty++;
    if (item.momo) {
      order[key].momo = true;
      order[key].sauceId = currentSauce.id;
      order[key].saladId = currentCompSalad.id;
      /* One included sauce and salad per momo, unless one was
         already picked ahead with its + button. */
      if (includedTotal('sauce') < momoCount())
        bumpIncluded('sauce', currentSauce, 1);
      if (includedTotal('compSalad') < momoCount())
        bumpIncluded('compSalad', currentCompSalad, 1);
    }
    renderMenu();
    updateFridgeQty();
    renderOrder();
    var tv = document.getElementById('tvBtn');
    if (!reducedMotion && tv.animate)
      tv.animate([{boxShadow:'0 18px 34px rgba(0,0,0,.6),0 0 0 4px rgba(226,84,78,.9)',offset:.3}],
        {duration:550, easing:'ease'});
    toast(item.momo
      ? 'Added ' + item.name + ' + sauce & salad — on the TV'
      : 'Added ' + name + ' — on the TV');
  }
  /* The minus on a dish card: take one back off the exact
     variant currently picked — filling + half/full + style
     for a momo, base + chicken dish for a plate — and no
     other. If that variant is at zero there is nothing to
     remove here, even when another style of the same filling
     is on the TV; switch back to that style to take it down.
     Removing a momo takes its included sauce and salad down
     with it. */
  function removeItem(id){
    var found = findItem(id);
    if (!found) return;
    var item = found.item;
    if (item.extraSauce) { openExtraSauceDetail(); return; }
    var key = orderKeyForItem(item);
    var entry = order[key];
    if (!entry) return;
    entry.qty--;
    if (entry.momo) {
      if (includedTotal('sauce') > momoCount()) dropIncluded('sauce', entry.sauceId);
      if (includedTotal('compSalad') > momoCount()) dropIncluded('compSalad', entry.saladId);
    }
    if (entry.qty <= 0) delete order[key];
    renderMenu();
    updateFridgeQty();
    renderOrder();
    toast('Removed one ' + item.name);
  }
  /* The fridge, Canva-clean: five shelves, two sections each,
     ONE drink standing in each section — no crowded rows.
     Shelf 1 Canada Dry + Coca-Cola, shelf 2 Fuze Iced Tea +
     Pepsi together, shelf 3 Sprite + Water, shelf 4 Sweet +
     Salted Lassi (moved one step up), shelf 5 Mango + Banana
     Lassi with room to actually see them. In every section:
     Add above the drink, the drink on its shelf, its name,
     then the price below the shelf line. Added, Add becomes
     the - count + stepper in that same top slot. The drink
     itself (photo, name and price) is its own button: tap it
     and the detail card flips up with what's inside where
     known and the estimated calories — it never adds; only
     the Add / stepper above it orders. */
  function buildFridge(){
    var interior = document.getElementById('fridgeInterior');
    function drink(id){ return DRINKS.filter(function(d){ return d.id === id; })[0]; }
    function pop(id){ return POP_VARIETIES.filter(function(d){ return d.id === id; })[0]; }
    var shelves = [
      [pop('pop-canada-dry'), pop('pop-coke')],
      [pop('pop-fuze'), pop('pop-pepsi')],
      [pop('pop-sprite'), drink('water')],
      [drink('sweet-lassi'), drink('salted-lassi')],
      [drink('mango-lassi'), drink('banana-lassi')]
    ];
    function singleDrink(item){
      if (/lassi/.test(item.id))
        return '<span class="drink-stage lassi-stage"><span class="drink-photo">' +
          dishPhoto(item, true) + '</span></span>';
      /* Cans and the water bottle share one cut-out canvas and
         standing height, so every shelf lines up. */
      return '<span class="drink-stage"><img class="pop-can" src="assets/images/menu/' +
        escapeHtml(item.img) + '.webp" alt="' + escapeHtml(item.name) +
        (item.id === 'water' ? '' : ' can') +
        '" width="480" height="816" decoding="async"></span>';
    }
    shelves.forEach(function(items, shelfIndex){
      var shelf = document.createElement('div');
      shelf.className = 'drink-shelf cols-' + items.length;
      shelf.setAttribute('role', 'group');
      shelf.setAttribute('aria-label', 'Shelf ' + (shelfIndex + 1) + ' of 5: ' +
        items.map(function(i){ return i.short || i.name.replace('Plain ', ''); }).join(' and '));
      items.forEach(function(item){
        var isLassi = /lassi/.test(item.id);
        var display = item.short || item.name.replace('Plain ', '');
        var card = document.createElement('div');
        card.className = 'drink-card' + (isLassi ? ' lassi' : '');
        card.innerHTML =
          '<div class="drink-top">' +
            '<button type="button" class="drink-add-main" data-fridge-add-main="' + escapeHtml(item.id) + '" tabindex="-1" ' +
              'aria-label="Add ' + escapeHtml(item.name) + ' to your order">Add</button>' +
            '<div class="drink-stepper" hidden role="group" aria-label="Quantity for ' + escapeHtml(item.name) + '">' +
              '<button type="button" class="drink-step" data-fridge-remove="' + escapeHtml(item.id) + '" tabindex="-1" disabled ' +
                'aria-label="Remove one ' + escapeHtml(item.name) + ' from your order">&minus;</button>' +
              '<span class="drink-qty" aria-live="polite">Add</span>' +
              '<button type="button" class="drink-step" data-fridge-add="' + escapeHtml(item.id) + '" tabindex="-1" ' +
                'aria-label="Add one ' + escapeHtml(item.name) + ' to your order">+</button>' +
            '</div>' +
          '</div>' +
          '<button type="button" class="drink-view" data-fridge-view="' + escapeHtml(item.id) +
            '" tabindex="-1" aria-haspopup="dialog" aria-label="See calories and details for ' +
            escapeHtml(item.name) + '">' +
            singleDrink(item) +
            '<span class="drink-rail">' +
            '<span class="drink-name">' + escapeHtml(display) + '</span>' +
            '<span class="drink-price-below">' + money(item.price) + '</span></span>' +
          '</button>';
        shelf.appendChild(card);
      });
      interior.appendChild(shelf);
    });
    interior.querySelectorAll('[data-fridge-view]').forEach(function(btn){
      btn.addEventListener('click', function(e){
        e.stopPropagation();   /* viewing never adds, never steps back */
        openFridgeDetail(btn.getAttribute('data-fridge-view'), btn);
      });
    });
    interior.querySelectorAll('[data-fridge-add-main]').forEach(function(btn){
      btn.addEventListener('click', function(e){
        e.stopPropagation();
        var id = btn.getAttribute('data-fridge-add-main');
        var hadFocus = document.activeElement === btn;
        addItem(id);
        if (hadFocus) {
          var inc = interior.querySelector('[data-fridge-add="' + id + '"]');
          if (inc) inc.focus({preventScroll:true});
        }
      });
    });
    interior.querySelectorAll('[data-fridge-add]').forEach(function(btn){
      btn.addEventListener('click', function(e){
        e.stopPropagation();
        addItem(btn.getAttribute('data-fridge-add'));
      });
    });
    interior.querySelectorAll('[data-fridge-remove]').forEach(function(btn){
      btn.addEventListener('click', function(e){
        e.stopPropagation();
        var id = btn.getAttribute('data-fridge-remove');
        var hadFocus = document.activeElement === btn;
        removeItem(id);
        if (hadFocus && qtyOf(id) === 0) {
          var add = interior.querySelector('[data-fridge-add-main="' + id + '"]');
          if (add) add.focus({preventScroll:true});
        }
      });
    });
  }
  function updateFridgeQty(){
    var open = stage.classList.contains('fridge-open');
    fridgeEl.querySelectorAll('.drink-card').forEach(function(card){
      var stepper = card.querySelector('.drink-stepper');
      var addBtn = card.querySelector('[data-fridge-add-main]');
      if (!stepper || !addBtn) return;
      var q = qtyOf(addBtn.getAttribute('data-fridge-add-main'));
      addBtn.hidden = q > 0;
      addBtn.tabIndex = open && q === 0 ? 0 : -1;
      stepper.hidden = q === 0;
      stepper.classList.toggle('has-qty', !!q);
      stepper.querySelector('.drink-qty').textContent = q;
      stepper.querySelector('[data-fridge-remove]').disabled = !q;
      stepper.querySelectorAll('button').forEach(function(b){
        b.tabIndex = open && q > 0 ? 0 : -1;
      });
    });
  }
  /* Touching a stand warms that menu's photos (only that
     menu, only on intent), so scrolling it never meets a
     blank card waiting on decode. */
  var warmedMenus = {};
  function warmMenuPhotos(n){
    if (warmedMenus[n]) return;
    warmedMenus[n] = true;
    var names = {};
    function add(name, ext){ if (name) names[name + (ext || '.jpg')] = true; }
    MENUS[n].sections.forEach(function(sec){
      if (sec.styles) STYLES.forEach(function(st){ add(st.img); });
      if (sec.drinks) DRINK_GROUPS.forEach(function(g){
        add(g.img);
        g.items.forEach(function(it){
          add(it.img, it.id.indexOf('pop-') === 0 || it.id === 'water' ? '.webp' : '.jpg');
        });
      });
      (sec.items || []).forEach(function(it){
        /* Plate cards show the chosen chicken with its base;
           warm that dish's five now, the others when their
           choice card is touched (warmPlatePhotos). */
        add(it.momo ? momoPhoto(it) : it.plate ? platePhoto(it) : it.img);
      });
    });
    Object.keys(names).forEach(function(file){
      var im = new Image();
      im.decoding = 'async';
      im.src = 'assets/images/menu/' + file;
    });
  }
  function openMenu(n, fromFridge, sourceEl){
    if (panelOpen || animating || coverMoving || tvMotion) return;
    closeItemDetail(false);   /* a fresh menu never opens mid-detail */
    closeExtraSauceDetail(false);
    ensureTable();   /* the menu lands on it — it must be there */
    cancelDrag();
    cancelSideHold();
    slowReturn = false;
    fluidReturn = false;
    currentMenu = n;
    if (isPhone()) {
      /* Phone, signature jump on a cheaper mechanism, strictly
         sequential: (1) the stand empties and one opaque card
         jumps to your table while the hall sits frozen;
         (2) during the landing pause the menu DOM builds and
         lays out behind the card; (3) the card expands to full
         screen and the opaque panel swaps in on the landing
         frame; (4) only then does the hall park. Nothing
         crossfades, nothing else moves at the same time. */
      view = 1;
      updateViewUI();
      freezeCamera();
      panelOpen = 'menu';
      hallEl.inert = true;
      menuReturnFocus = sourceEl || document.activeElement;
      menuSource = sourceEl || null;
      var smallRect = sourceEl ? sourceEl.getBoundingClientRect()
        : {left:window.innerWidth/2, top:window.innerHeight/2, width:60, height:80};
      if (menuSource) menuSource.classList.add('menu-away');
      if (document.activeElement && document.activeElement.blur)
        document.activeElement.blur();
      setFlyText();
      var largeRect = {left:0, top:0, width:window.innerWidth, height:window.innerHeight};
      animateFlyMenu(smallRect, largeRect, sourceRotation(sourceEl), true, function(){
        menuPanel.classList.remove('awaiting');
        menuPanel.classList.add('show');
        menuBody.scrollTop = 0;   /* a fresh menu always opens at the top */
        flyMenu.style.opacity = '0';       /* swap on the landing frame */
        requestAnimationFrame(function(){
          if (panelOpen === 'menu') stage.classList.add('menu-up');  /* hall parks last */
        });
        focusPanelClose(menuPanel, 60);
      }, function(){
        /* Landing pause: build + lay out the panel out of sight,
           so the swap frame paints a finished menu, not a blank.
           Scroll resets only after unhiding: setting scrollTop
           while the panel is display:none is thrown away, and
           the menu reopened at the last menu's scroll spot. */
        renderMenu();
        menuPanel.hidden = false;
        menuPanel.classList.remove('show');
        menuPanel.classList.add('awaiting');
        menuBody.scrollTop = 0;
        void menuPanel.offsetHeight;
      });
      return;
    }
    renderMenu();
    view = fromFridge ? 0 : 1;
    updateViewUI();
    /* You stay where you stand — the menu does the travelling.
       Only a slight lean-in, so its counter spot stays put for
       the flight back. */
    camTarget.yaw = fromFridge ? viewYaw(0) : 0;
    camTarget.dolly = fromFridge ? 0 : 3;
    camTarget.sx = 0;
    camTarget.sy = 0;
    camTarget.zoom = 1;   /* never inherit a close-up's zoom */
    panelOpen = 'menu';
    hallEl.inert = true;   /* modal: nothing behind the scrim is reachable */
    scrim.classList.add('show');
    menuPanel.hidden = false;
    menuPanel.classList.remove('show');
    menuPanel.classList.add('awaiting');
    menuBody.scrollTop = 0;   /* after unhiding, or it is thrown away */
    var largeRect2 = menuPanel.getBoundingClientRect();
    var smallRect2 = sourceEl ? sourceEl.getBoundingClientRect() : largeRect2;
    menuReturnFocus = sourceEl || document.activeElement;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    menuSource = sourceEl || null;
    if (menuSource) menuSource.classList.add('menu-away');
    setFlyText();
    var gen = flyGen + 1;
    animateFlyMenu(smallRect2, largeRect2, sourceRotation(sourceEl), true, function(){
      menuPanel.classList.remove('awaiting');
      menuPanel.classList.add('show');
      menuBody.scrollTop = 0;   /* a fresh menu always opens at the top */
      if (reducedMotion) { flyMenu.style.opacity = '0'; }
      else {
        flyMenu.style.willChange = 'opacity';
        if (flyFade) { flyFade.onfinish = null; flyFade.cancel(); }
        flyFade = flyMenu.animate([{opacity:1},{opacity:0}],
          {duration:220, easing:'ease', fill:'forwards'});
        flyFade.onfinish = function(){
          if (gen !== flyGen) return;
          flyMenu.style.opacity = '0';
          flyMenu.style.willChange = 'auto';
          if (flyFade) { flyFade.cancel(); flyFade = null; }
        };
      }
      focusPanelClose(menuPanel, 120);
    });
  }
  document.querySelectorAll('.stand').forEach(function(stand){
    var n = parseInt(stand.getAttribute('data-menu'), 10);
    stand.addEventListener('pointerdown', function(){ warmMenuPhotos(n); }, {passive:true});
    stand.addEventListener('focus', function(){ warmMenuPhotos(n); });
    stand.addEventListener('click', function(){ openMenu(n, false, stand); });
  });
  /* No door and no menu: tapping the fridge steps you up to
     the shelves; up close, Add orders a drink and tapping
     the drink itself shows its calories — tap outside the
     fridge to step back. */
  /* The transparent approach button over the glass is a real
     <button>, so Enter/Space arrive here as a click — no
     hand-rolled key handler, and no button inside a button. */
  fridgeEl.addEventListener('click', function(){
    if (panelOpen === 'fridge') return;
    openFridge();
  });
