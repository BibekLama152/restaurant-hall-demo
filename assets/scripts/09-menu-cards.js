/* ============================================================
   09-menu-cards.js
   In simple words: Drawing both counter menus: touch feel, quantities, photos, included sauce/salad choices, menu cards.
   Careful: Split from the old 09-menu-cards.js / 10-item-details.js / 11-adding-and-fridge-shelves.js; load order unchanged.
   Classic scripts, loaded in number order from index.html.
   They share one global scope (no modules), so a name declared
   in an earlier file is available in later files. Do not
   reorder the <script> tags.
   ============================================================ */
"use strict";

/* ---------- Menu rendering ---------- */
  var menuBody = document.getElementById('menuBody');

  /* Phone touch feel: while a finger is down, ONLY the one
     menu card under that finger grows a touch with a white
     edge (.touching in 04-menu-panel.css) — never the panel, the
     grid, or every card. Dragging to scroll keeps that same
     card lit the whole way: the browser cancels the pointer
     when scrolling takes over, so touch events (which keep
     firing through the scroll) carry the tracking instead.
     The card under the finger is re-read on every touchmove,
     so the light stays on the card the finger started on
     while it travels with the finger, and moves to the next
     card — or off entirely — only when the finger actually
     leaves it. Lifting the finger clears it. */
  var touchingFingers = {};   /* finger key -> {card, x, y, movedAt} */
  function cardUnderFinger(x, y){
    var el = document.elementFromPoint(x, y);
    var card = el && el.closest ? el.closest('.menu-grid .item') : null;
    return card && menuBody.contains(card) ? card : null;
  }
  function syncTouching(){
    var lit = [];
    Object.keys(touchingFingers).forEach(function(key){
      var card = touchingFingers[key].card;
      if (card && lit.indexOf(card) === -1) lit.push(card);
    });
    menuBody.querySelectorAll('.menu-grid .item.touching').forEach(function(card){
      if (lit.indexOf(card) === -1) card.classList.remove('touching');
    });
    lit.forEach(function(card){ card.classList.add('touching'); });
  }
  function trackFinger(key, x, y){
    touchingFingers[key] = {card:cardUnderFinger(x, y), x:x, y:y,
                            movedAt:Date.now()};
    syncTouching();
  }
  function releaseFinger(key){
    if (!(key in touchingFingers)) return;
    delete touchingFingers[key];
    syncTouching();
  }
  menuBody.addEventListener('touchstart', function(e){
    if (!isPhone()) return;
    for (var i = 0; i < e.changedTouches.length; i++){
      var t = e.changedTouches[i];
      trackFinger('t' + t.identifier, t.clientX, t.clientY);
    }
  }, {passive:true});
  /* On window, not menuBody: the finger may slide off the
     panel mid-drag, and the light must still follow/clear. */
  window.addEventListener('touchmove', function(e){
    for (var i = 0; i < e.changedTouches.length; i++){
      var t = e.changedTouches[i];
      var key = 't' + t.identifier;
      if (!(key in touchingFingers)) continue;
      if (!isPhone()) { releaseFinger(key); continue; }
      trackFinger(key, t.clientX, t.clientY);
    }
  }, {passive:true});
  ['touchend','touchcancel'].forEach(function(type){
    window.addEventListener(type, function(e){
      for (var i = 0; i < e.changedTouches.length; i++)
        releaseFinger('t' + e.changedTouches[i].identifier);
    }, {passive:true});
  });
  /* If the menu keeps gliding under a finger that has stopped
     moving (scroll catch-up), the card can leave the finger
     with no touchmove to say so. Re-read what is under the
     last finger position once moves pause — during an active
     drag touchmove above is already keeping it exact, and
     re-reading mid-drag at a stale position would flicker. */
  var touchingScrollTimer = null;
  menuBody.addEventListener('scroll', function(){
    if (!Object.keys(touchingFingers).length) return;
    clearTimeout(touchingScrollTimer);
    touchingScrollTimer = setTimeout(function(){
      Object.keys(touchingFingers).forEach(function(key){
        var f = touchingFingers[key];
        if (Date.now() - f.movedAt < 60) return;
        f.card = cardUnderFinger(f.x, f.y);
      });
      syncTouching();
    }, 70);
  }, {passive:true});
  /* Mouse/pen at a phone size get the same one-card mark via
     pointer events; touch pointers are left to the touch
     tracking above so a scroll's pointercancel cannot
     clear a card the finger is still on. */
  menuBody.addEventListener('pointerdown', function(e){
    if (!isPhone() || e.pointerType === 'touch') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    trackFinger('p' + e.pointerId, e.clientX, e.clientY);
  }, {passive:true});
  window.addEventListener('pointermove', function(e){
    var key = 'p' + e.pointerId;
    if (!(key in touchingFingers)) return;
    if (!isPhone()) { releaseFinger(key); return; }
    trackFinger(key, e.clientX, e.clientY);
  }, {passive:true});
  ['pointerup','pointercancel'].forEach(function(type){
    window.addEventListener(type, function(e){
      releaseFinger('p' + e.pointerId);
    }, {passive:true});
  });

  function qtyOf(key){ return order[key] ? order[key].qty : 0; }

  /* Real dish photos from the web, saved with the site so they
     always load. Fixed 4:3 frame, so a photo arriving late
     never moves the card. Never loading="lazy": the panel is
     built hidden and swapped in, and lazy photos inside it
     stayed blank on the phone. Touching a stand already warms
     that menu's photos (warmMenuPhotos below), so eager here
     costs nothing extra. */
  function dishPhoto(item, eager, attrs, imgOverride){
    return '<img src="assets/images/menu/' + escapeHtml(imgOverride || item.img) + '.jpg" alt="' + escapeHtml(item.name) + ' photo" ' +
      'width="480" height="360" decoding="async"' + (attrs || '') + '>';
  }
  /* Like the momo style: the chosen chicken dish is what the
     plate cards below show — but never the plain chicken
     photo repeated on every card. Each plate shows that
     chicken WITH its base: Chilli with rice, Chilli with
     chowmein, Chilli with salad (and the rice-&-salad /
     chowmein-&-salad plates too) are all different photos,
     and picking Honey Crispy or Sweet & Sour swaps every
     one to that chicken with the same base. Only the
     picture changes — the plate name, price and Add stay
     exactly as they are, and a plate already added keeps
     the dish it was added with. */
  function platePhoto(item, dishId){
    var dish = (dishId || currentChickenDish.id).replace('dish-', '');
    var base = item.id.replace('plate-', '');
    return 'plate-' + dish + '-' + base;
  }
  /* Warm one chicken dish's five plate photos as the finger
     lands on its choice card, so the swap is instant without
     preloading all fifteen. */
  var warmedPlateDishes = {};
  function warmPlatePhotos(dishId){
    if (warmedPlateDishes[dishId]) return;
    warmedPlateDishes[dishId] = true;
    MENUS[2].sections.forEach(function(sec){
      (sec.items || []).forEach(function(it){
        if (!it.plate) return;
        var im = new Image();
        im.decoding = 'async';
        im.src = 'assets/images/menu/' + platePhoto(it, dishId) + '.jpg';
      });
    });
  }
  /* One order line per exact variant: a momo is its filling +
     half/full + cooking style, and a plate is its base + the
     chicken dish picked for it. Switching style (or size, or
     chicken dish) therefore shows that variant's own quantity
     — Steamed Beef x1 never makes Fried Beef look ordered;
     Fried starts at Add/0, and switching back to Steamed
     shows the 1 again. Other items have no variants, except
     Extra Sauce, whose card total still counts every flavour. */
  function orderKeyForItem(item){
    if (item.momo) return item.id + '|' + sizeOf(item.id) + '|' + currentStyle.id;
    if (item.plate) return item.id + '|' + currentChickenDish.id;
    return item.id;
  }
  function qtyForItem(id){
    var found = findItem(id);
    if (found && (found.item.momo || found.item.plate))
      return qtyOf(orderKeyForItem(found.item));
    return Object.keys(order).reduce(function(sum, k){
      return (k === id || k.indexOf(id + '|') === 0) ? sum + order[k].qty : sum;
    }, 0);
  }
  /* The complimentary sauce and salad are their own $0 order
     lines, not words tacked onto the momo's name where they got
     cut off. One included sauce and one included salad per momo:
     to change one, minus the old, plus the new — or just tap the
     new one's photo and it swaps in place. */
  function momoCount(){
    return Object.keys(order).reduce(function(sum, k){
      return sum + (order[k].momo ? order[k].qty : 0);
    }, 0);
  }
  function includedTotal(kind){
    return Object.keys(order).reduce(function(sum, k){
      return sum + (order[k].included === kind ? order[k].qty : 0);
    }, 0);
  }
  function canAddIncluded(kind){
    /* One per momo; before any momo, one can be picked ahead. */
    return includedTotal(kind) < Math.max(1, momoCount());
  }
  function bumpIncluded(kind, item, delta){
    if (delta > 0 && !canAddIncluded(kind)) return false;
    if (!order[item.id]) {
      if (delta < 0) return false;
      order[item.id] = {name:item.name, price:0, qty:0, included:kind};
    }
    order[item.id].qty += delta;
    if (order[item.id].qty <= 0) delete order[item.id];
    return true;
  }
  /* Take one included line down, preferring the kind the momo
     was ordered with, else whichever is there. */
  function dropIncluded(kind, preferredId){
    var id = preferredId && order[preferredId] ? preferredId
      : Object.keys(order).filter(function(k){ return order[k].included === kind; })[0];
    if (!id) return;
    var found = findItem(id);
    if (found) bumpIncluded(kind, found.item, -1);
  }
  /* Tap a sauce / salad photo: it becomes the included one for
     every momo already ordered, keeping its line where the old
     one sat on the TV. With no momo yet it is simply chosen, and
     lands on the TV the moment a momo is added. */
  function swapIncluded(kind, item){
    setChoice(kind, {id:item.id, name:item.name});
    var target = momoCount() > 0 ? momoCount() : includedTotal(kind);
    if (!target) return;
    var rebuilt = {}, placed = false;
    Object.keys(order).forEach(function(k){
      if (order[k].included === kind) {
        if (!placed) {
          rebuilt[item.id] = {name:item.name, price:0, qty:target, included:kind};
          placed = true;
        }
        return;
      }
      if (order[k].momo) {
        if (kind === 'sauce') order[k].sauceId = item.id;
        else order[k].saladId = item.id;
      }
      rebuilt[k] = order[k];
    });
    if (!placed) rebuilt[item.id] = {name:item.name, price:0, qty:target, included:kind};
    order = rebuilt;
  }
  /* The chicken dish works just like the momo cooking style
     (steamed, fried, ...): it is not complimentary and not a
     one-only pick — choosing one only sets what goes on the
     NEXT plate, included in that plate's price. Add a plate,
     then choose another dish for the next plate, so Chilli,
     Honey Crispy and Sweet & Sour plates can sit in one order
     together. Plates already on the TV never change. There is
     deliberately no second stepper here: one choice, like the
     style chips, then Add on the plate below. */
  function selectChickenDish(item){
    warmPlatePhotos(item.id);
    setChoice('chickenDish', {id:item.id, name:item.name});
    renderMenu();
    renderOrder();
    toast(item.name + ' selected for your next plate — Add a plate below');
  }

  /* Pick a complimentary sauce / salad, or the chicken dish
     for the next plate. Shared by the grid cards and the
     detail card, so both do exactly the same thing. */
  function chooseChoice(kind, item){
    if (kind === 'chickenDish') { selectChickenDish(item); return; }
    var hadOrder = momoCount() > 0 || includedTotal(kind) > 0;
    swapIncluded(kind, item);
    renderMenu();
    renderOrder();
    if (hadOrder) toast((kind === 'sauce' ? 'Sauce' : 'Salad') +
      ' changed to ' + item.name + ' — on the TV');
  }

  /* Build the grid once per menu, then update it in place.
     Adding a dish, switching style, or picking a complimentary
     sauce only changes text and rings inside their fixed slots —
     the DOM, the scroll position, and every card stay exactly
     where they were. That is what stops the menu jumping. */
  var menuCache = {};   /* cacheKey -> detached menu DOM, photos decoded */
  function renderMenu(){
    var menu = MENUS[currentMenu];
    document.getElementById('menuOver').textContent = menu.over;
    document.getElementById('menuTitle').textContent = menu.title;
    /* Laptop: no drinks in the menu — they are in the fridge.
       Phone: no fridge, so the drinks stay in the menu. The
       cache key carries which one was built, so crossing
       between phone and laptop sizes rebuilds it right. */
    var showDrinks = isPhone();
    var cacheKey = currentMenu + (showDrinks ? ':phone' : ':laptop');
    if (menuBody.getAttribute('data-menu') !== cacheKey) {
      /* Stash the menu being left, restore the one coming back:
         its cards and decoded photos return as they were, so
         repeat open/close cycles never repaint blank cards. */
      var oldKey = menuBody.getAttribute('data-menu');
      if (oldKey && menuBody.firstChild) {
        var stash = document.createDocumentFragment();
        while (menuBody.firstChild) stash.appendChild(menuBody.firstChild);
        menuCache[oldKey] = stash;
      }
      if (menuCache[cacheKey]) {
        menuBody.appendChild(menuCache[cacheKey]);
        delete menuCache[cacheKey];
        menuBody.setAttribute('data-menu', cacheKey);
      } else {
      var ae = document.activeElement;
      var focusSel = null;
      if (ae && menuBody.contains(ae)) {
        ['data-inc-item','data-dec-item','data-add-item','data-choice-add',
         'data-style','data-drink-group','data-choice','data-size','data-detail'].forEach(function(attr){
          if (ae.getAttribute(attr)) focusSel = '[' + attr + '="' + ae.getAttribute(attr) + '"]';
        });
      }
      var html = '';
      /* One paid card: photo (or its own can, for a pop), full
         name, price, Add item that becomes the - count + stepper. */
      /* The photo opens the detail card. On the laptop only,
         the five momo fillings with ingredients get an
         Ingredients badge; on the phone there is no badge —
         tapping the photo or card is enough, like the drinks.
         Other photos carry no ingredient promise. Estimated
         calories live on the detail card only, never on the
         card face. */
      function photoButton(item, imgHtml, cls){
        return '<button type="button" class="photo' + (cls ? ' ' + cls : '') +
          '" data-detail="' + escapeHtml(item.id) + '" aria-haspopup="dialog" aria-label="See ' +
          (item.ingredients ? 'ingredients for ' : 'details for ') + escapeHtml(item.name) + '">' +
          imgHtml +
          (item.ingredients && !showDrinks
            ? '<span class="photo-pill ingredients-pill" aria-hidden="true">Ingredients</span>' : '') +
          '</button>';
      }
      function paidCard(item){
        /* Extra Sauce: photo and button both open the flavour
           pop-up — there is no generic Add that never says
           which sauce you get. */
        var photo = item.extraSauce
          ? '<button type="button" class="photo" data-extra-sauce-open ' +
            'aria-haspopup="dialog" aria-label="Extra Sauce — choose a flavour, $0.99 each">' +
            dishPhoto(item) + '</button>'
          : item.img && (item.id.indexOf('pop-') === 0 || item.id === 'water')
          ? photoButton(item, '<img src="assets/images/menu/' + escapeHtml(item.img) +
            '.webp" alt="' + escapeHtml(item.name) + (item.id === 'water' ? '' : ' can') +
            '" width="480" height="816" decoding="async">', 'pop-photo')
          : photoButton(item, dishPhoto(item, false,
              item.momo ? ' data-momo-photo="' + escapeHtml(item.id) + '"'
                : item.plate ? ' data-plate-photo="' + escapeHtml(item.id) + '"' : '',
              item.momo ? momoPhoto(item)
                : item.plate ? platePhoto(item) : null));
        return '<div class="item">' + photo +
          '<div class="info">' +
            '<div class="name">' + escapeHtml(item.name) + '</div>' +
            (item.plate
              ? '<div class="meta" data-plate-dish>with ' + escapeHtml(currentChickenDish.name) + '</div>'
              : item.extraSauce
              ? '<div class="meta" data-extra-sauce-meta>Choose a flavour</div>'
              : '') +
            (item.momo
              ? '<div class="size-toggle" role="group" aria-label="' + escapeHtml(item.name) + ' size">' +
                '<button type="button" data-size="' + escapeHtml(item.id) + ':half">Half</button>' +
                '<button type="button" data-size="' + escapeHtml(item.id) + ':full">Full</button></div>'
              : '') +
            '<div class="buy"><span class="price" data-price="' + escapeHtml(item.id) + '"></span>' +
            (item.extraSauce
              ? '<button type="button" class="add-item-btn extra-sauce-btn" data-extra-sauce-open ' +
                'aria-haspopup="dialog" aria-label="Extra Sauce — choose a flavour, $0.99 each">Choose flavour</button>'
              : '<button type="button" class="add-item-btn" data-add-item="' + escapeHtml(item.id) + '" ' +
                'aria-label="Add ' + escapeHtml(item.name) + ' to your order">Add item</button>' +
                '<div class="qty-stepper" data-stepper="' + escapeHtml(item.id) + '" hidden role="group" aria-label="Quantity for ' + escapeHtml(item.name) + '">' +
                '<button type="button" data-dec-item="' + escapeHtml(item.id) + '" aria-label="Remove one ' + escapeHtml(item.name) + ' from your order">&minus;</button>' +
                '<b data-badge="' + escapeHtml(item.id) + '">0</b>' +
                '<button type="button" data-inc-item="' + escapeHtml(item.id) + '" aria-label="Add one ' + escapeHtml(item.name) + ' to your order">+</button>' +
                '</div>') +
            '</div>' +
          '</div></div>';
      }
      menu.sections.forEach(function(sec){
        if (!showDrinks && sec.name === 'Drinks') return;
        html += '<div class="menu-sec">' + escapeHtml(sec.name) + '</div>';
        if (sec.choice === 'sauce')
          html += '<div class="choice-note">Choose 1 complimentary sauce</div>';
        if (sec.choice === 'compSalad')
          html += '<div class="choice-note">Only one can be selected</div>';
        if (sec.name === 'Extra Sauce')
          html += '<div class="choice-note">Want more? Tap Extra Sauce and choose a flavour — ' +
            '$0.99 each. Your complimentary sauce stays free.</div>';
        if (sec.choice === 'chickenDish')
          html += '<div class="choice-note">Just like steamed or fried for momos: ' +
            'pick a dish and the plates below change to that chicken with rice, ' +
            'chowmein or salad. Add a plate, then pick another dish for the next plate. ' +
            'Included in the plate price — you can order all three.</div>';
        if (sec.name === 'Choose Your Momo')
          html += showDrinks
            ? '<div class="choice-note">Tap a momo to see what\'s inside.</div>'
            : '<div class="choice-note">Tap the <b>Ingredients</b> badge on a momo to see what\'s inside.</div>';
        if (sec.styles) {
          html += '<div class="styles" role="group" aria-label="Cooking style">';
          STYLES.forEach(function(s){
            html += '<button type="button" class="style-chip" data-style="' + escapeHtml(s.id) + '">' +
              '<img src="assets/images/menu/' + escapeHtml(s.img) + '.jpg" alt="" width="480" height="360" decoding="async">' +
              '<span>' + escapeHtml(s.name) + '</span><small>' + (s.extra ? 'extra +' + money(s.extra) : 'Included') + '</small></button>';
          });
          html += '</div>';
          return;
        }
        if (sec.drinks) {
          /* Pop / Water / Lassi chips, like Choose Your Style at
             the top; only the picked group shows below them. */
          html += '<div class="styles drink-groups" role="group" aria-label="Drink kind">';
          DRINK_GROUPS.forEach(function(g){
            html += '<button type="button" class="style-chip" data-drink-group="' + escapeHtml(g.id) + '">' +
              '<img src="assets/images/menu/' + escapeHtml(g.img) + '.jpg" alt="" width="480" height="360" decoding="async">' +
              '<span>' + escapeHtml(g.name) + '</span><small data-drink-group-note="' + escapeHtml(g.id) + '">' +
              escapeHtml(g.note) + '</small></button>';
          });
          html += '</div>';
          DRINK_GROUPS.forEach(function(g){
            html += '<div class="menu-grid drink-grid" data-drink-grid="' + escapeHtml(g.id) + '">';
            g.items.forEach(function(item){ html += paidCard(item); });
            html += '</div>';
          });
          return;
        }
        html += '<div class="menu-grid">';
        sec.items.forEach(function(item){
          if (item.choice && sec.choice === 'chickenDish') {
            /* Same card anatomy as a paid dish: photo, name,
               meta line, then one choice button pinned to the
               bottom — a single pick, like the style chips. */
            html += '<div class="item choice-card">' + photoButton(item, dishPhoto(item)) +
              '<div class="info"><div class="name">' + escapeHtml(item.name) + '</div>' +
              '<div class="meta">Included in plate price</div>' +
              '<div class="buy choice-buy">' +
              '<button type="button" class="choice-state" ' +
              'data-choice="' + escapeHtml(sec.choice + ':' + item.id) + '" ' +
              'data-choice-state="' + escapeHtml(sec.choice + ':' + item.id) + '" aria-pressed="false" ' +
              'aria-label="Choose ' + escapeHtml(item.name) + ' for your next plate"></button>' +
              '</div></div></div>';
          } else if (item.choice) {
            /* Sauce / salad: only one of each can be selected.
               No stepper — the button reads Add, or Selected on
               the chosen card; tapping another card's Add swaps
               the selection to it. The photo only opens details.
               Same anatomy as every other card, so the button
               can never sit over the name. */
            html += '<div class="item choice-card">' + photoButton(item, dishPhoto(item)) +
              '<div class="info"><div class="name">' + escapeHtml(item.name) + '</div>' +
              '<div class="meta">Complimentary</div>' +
              '<div class="buy choice-buy">' +
              '<button type="button" class="choice-add" data-choice-add="' + escapeHtml(sec.choice + ':' + item.id) + '" ' +
              'aria-pressed="false" aria-label="Select ' + escapeHtml(item.name) + ' as your complimentary ' +
              (sec.choice === 'sauce' ? 'sauce' : 'salad') + '">Add</button>' +
              '</div></div></div>';
          } else if (item.info) {
            html += '<div class="item">' + photoButton(item, dishPhoto(item)) +
              '<div class="info"><div class="name">' + escapeHtml(item.name) + '</div>' +
              '<div class="buy"><span class="ask">Ask in store</span></div></div></div>';
          } else {
            html += paidCard(item);
          }
        });
        html += '</div>';
      });
      menuBody.innerHTML = html;
      menuBody.setAttribute('data-menu', cacheKey);
      menuBody.querySelectorAll('[data-style]').forEach(function(chip){
        var styleOf = function(){
          return STYLES.filter(function(s){ return s.id === chip.getAttribute('data-style'); })[0];
        };
        /* Warm this style's five photos as the finger lands, so
           the swap is instant without preloading every style. */
        chip.addEventListener('pointerdown', function(){ warmStylePhotos(styleOf()); }, {passive:true});
        chip.addEventListener('focus', function(){ warmStylePhotos(styleOf()); });
        chip.addEventListener('click', function(){
          currentStyle = styleOf();
          warmStylePhotos(currentStyle);
          renderMenu();
        });
      });
      menuBody.querySelectorAll('[data-drink-group]').forEach(function(chip){
        chip.addEventListener('click', function(){
          drinkGroup = chip.getAttribute('data-drink-group');
          renderMenu();   /* in place: chips ring, one grid shows */
        });
      });
      menuBody.querySelectorAll('[data-choice],[data-choice-add]').forEach(function(card){
        var choiceAttr = card.getAttribute('data-choice') || card.getAttribute('data-choice-add');
        card.addEventListener('click', function(){
          var parts = choiceAttr.split(':');
          var found = findItem(parts[1]);
          if (found) chooseChoice(parts[0], found.item);
        });
      });
      menuBody.querySelectorAll('[data-detail]').forEach(function(btn){
        btn.addEventListener('click', function(){
          openItemDetail(btn.getAttribute('data-detail'), btn);
        });
      });
      /* Phone only: tapping anywhere on the card (name, price,
         empty space) opens the same ingredients/calories card
         as tapping the photo, like the fridge drinks. The
         card's own controls — Add, stepper, Half/Full, choice
         buttons — keep doing their own job and never open it;
         the photo button above already handled its own tap. */
      if (showDrinks) {
        menuBody.querySelectorAll('.item').forEach(function(card){
          card.addEventListener('click', function(e){
            if (e.target.closest &&
                e.target.closest('button,a,input,select,textarea')) return;
            var detailBtn = card.querySelector('[data-detail]');
            if (detailBtn) {
              openItemDetail(detailBtn.getAttribute('data-detail'), detailBtn);
              return;
            }
            var extraBtn = card.querySelector('[data-extra-sauce-open]');
            if (extraBtn) openExtraSauceDetail(extraBtn);
          });
        });
      }
      menuBody.querySelectorAll('[data-extra-sauce-open]').forEach(function(btn){
        btn.addEventListener('click', function(){ openExtraSauceDetail(btn); });
      });
      /* Warm a chicken dish's plate photos as the finger lands
         on its choice card, like the momo style chips. */
      menuBody.querySelectorAll('[data-choice]').forEach(function(btn){
        var parts = btn.getAttribute('data-choice').split(':');
        if (parts[0] !== 'chickenDish') return;
        btn.addEventListener('pointerdown', function(){ warmPlatePhotos(parts[1]); }, {passive:true});
        btn.addEventListener('focus', function(){ warmPlatePhotos(parts[1]); });
      });
      menuBody.querySelectorAll('[data-size]').forEach(function(btn){
        btn.addEventListener('click', function(){
          var parts = btn.getAttribute('data-size').split(':');
          momoSize[parts[0]] = parts[1];
          renderMenu();
        });
      });
      menuBody.querySelectorAll('[data-add-item]').forEach(function(btn){
        btn.addEventListener('click', function(){
          var id = btn.getAttribute('data-add-item');
          var hadFocus = document.activeElement === btn;
          addItem(id);
          /* The Add button just became the stepper: hand focus
             to its + so keyboard users are not dropped */
          if (hadFocus) {
            var inc = menuBody.querySelector('[data-inc-item="' + id + '"]');
            if (inc) inc.focus({preventScroll:true});
          }
        });
      });
      menuBody.querySelectorAll('[data-inc-item]').forEach(function(btn){
        btn.addEventListener('click', function(){ addItem(btn.getAttribute('data-inc-item')); });
      });
      menuBody.querySelectorAll('[data-dec-item]').forEach(function(btn){
        btn.addEventListener('click', function(){
          var id = btn.getAttribute('data-dec-item');
          var hadFocus = document.activeElement === btn;
          removeItem(id);
          /* Back at zero the stepper becomes Add item again */
          if (hadFocus && qtyForItem(id) === 0) {
            var add = menuBody.querySelector('[data-add-item="' + id + '"]');
            if (add) add.focus({preventScroll:true});
          }
        });
      });
      if (focusSel) {
        var refocus = menuBody.querySelector(focusSel);
        if (refocus) refocus.focus({preventScroll:true});
      }
      }
    }
    /* In-place update: text and state only, never layout. */
    menuBody.querySelectorAll('[data-style]').forEach(function(chip){
      var on = chip.getAttribute('data-style') === currentStyle.id;
      chip.classList.toggle('on', on);
      chip.setAttribute('aria-pressed', String(on));
    });
    menuBody.querySelectorAll('[data-drink-group]').forEach(function(chip){
      var on = chip.getAttribute('data-drink-group') === drinkGroup;
      chip.classList.toggle('on', on);
      chip.setAttribute('aria-pressed', String(on));
    });
    menuBody.querySelectorAll('[data-drink-grid]').forEach(function(grid){
      grid.hidden = grid.getAttribute('data-drink-grid') !== drinkGroup;
    });
    /* A group you already added from says so on its chip, so
       switching groups never hides drinks already on the TV. */
    menuBody.querySelectorAll('[data-drink-group-note]').forEach(function(el){
      var g = DRINK_GROUPS.filter(function(x){
        return x.id === el.getAttribute('data-drink-group-note'); })[0];
      if (!g) return;
      var n = g.items.reduce(function(sum, item){ return sum + qtyForItem(item.id); }, 0);
      if (g.id === 'pop') n += qtyForItem('pop');   /* pre-selector Pop line */
      el.textContent = n ? n + ' in order' : g.note;
    });
    menuBody.querySelectorAll('[data-choice]').forEach(function(card){
      var parts = card.getAttribute('data-choice').split(':');
      var chosen = currentChoice(parts[0]);
      var on = !!chosen && chosen.id === parts[1];
      var cardEl = card.closest('.item') || card;
      cardEl.classList.toggle('on', on);
      card.setAttribute('aria-pressed', String(on));
      var state = cardEl.querySelector('[data-choice-state]');
      if (parts[0] === 'chickenDish' && state) {
        state.textContent = on ? '\u2713 Selected for next plate' : 'Choose for next plate';
      }
    });
    /* Every plate card names the dish the next Add will carry. */
    menuBody.querySelectorAll('[data-plate-dish]').forEach(function(el){
      el.textContent = 'with ' + currentChickenDish.name;
    });
    menuBody.querySelectorAll('[data-choice-add]').forEach(function(btn){
      var parts = btn.getAttribute('data-choice-add').split(':');
      var chosen = currentChoice(parts[0]);
      var on = !!chosen && chosen.id === parts[1];
      btn.textContent = on ? '\u2713 Selected' : 'Add';
      btn.setAttribute('aria-pressed', String(on));
      var cardEl = btn.closest('.item');
      if (cardEl) cardEl.classList.toggle('on', on);
    });
    /* Choosing a style refreshes every momo photo to that style,
       in place — same card, same scroll position. Every filling
       keeps its own picture: steamed beef, steamed chicken and
       steamed bean/vegan are three different box photos. */
    menuBody.querySelectorAll('[data-momo-photo]').forEach(function(img){
      var found = findItem(img.getAttribute('data-momo-photo'));
      if (!found) return;
      var src = 'assets/images/menu/' + momoPhoto(found.item) + '.jpg';
      if (img.getAttribute('src') !== src) img.setAttribute('src', src);
      img.alt = found.item.name + ', ' + currentStyle.name + ' photo';
    });
    /* Same for the plates: choosing a chicken dish swaps every
       plate card's picture to that chicken with its base
       (rice / chowmein / salad), in place — name, price and
       Add untouched, scroll position kept. */
    menuBody.querySelectorAll('[data-plate-photo]').forEach(function(img){
      var found = findItem(img.getAttribute('data-plate-photo'));
      if (!found) return;
      var src = 'assets/images/menu/' + platePhoto(found.item) + '.jpg';
      if (img.getAttribute('src') !== src) img.setAttribute('src', src);
      img.alt = found.item.name + ' — ' + currentChickenDish.name + ' photo';
    });
    /* Extra Sauce card says how many extra flavours are already
       on the TV; tapping it reopens the flavour pop-up. */
    var extraQty = qtyForItem('extra-sauce');
    menuBody.querySelectorAll('[data-extra-sauce-meta]').forEach(function(el){
      el.textContent = extraQty
        ? extraQty + ' extra in order — tap to change'
        : 'Choose a flavour';
    });
    menuBody.querySelectorAll('.extra-sauce-btn').forEach(function(btn){
      btn.textContent = extraQty ? extraQty + ' in order · Change' : 'Choose flavour';
    });
    menuBody.querySelectorAll('[data-size]').forEach(function(btn){
      var parts = btn.getAttribute('data-size').split(':');
      var on = sizeOf(parts[0]) === parts[1];
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    menuBody.querySelectorAll('[data-price]').forEach(function(el){
      var found = findItem(el.getAttribute('data-price'));
      if (found) el.textContent = money(found.item.momo
        ? (sizeOf(found.item.id) === 'half' ? found.item.halfPrice : found.item.price) + currentStyle.extra
        : found.item.price);
    });
    menuBody.querySelectorAll('[data-badge]').forEach(function(el){
      el.textContent = qtyForItem(el.getAttribute('data-badge'));
    });
    menuBody.querySelectorAll('[data-add-item]').forEach(function(btn){
      var id = btn.getAttribute('data-add-item');
      var q = qtyForItem(id);
      btn.hidden = q > 0;
      var stepper = menuBody.querySelector('[data-stepper="' + id + '"]');
      if (stepper) stepper.hidden = q === 0;
    });
    menuBody.querySelectorAll('[data-dec-item]').forEach(function(btn){
      btn.disabled = qtyForItem(btn.getAttribute('data-dec-item')) === 0;
    });
    updateItemDetail();   /* the open detail card stays in sync */
    updateFridgeDetail(); /* and the fridge drink card, if open */
    updateExtraSauceDetail();   /* and the flavour pop-up, if open */
  }

