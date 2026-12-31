/* ============================================================
   10-item-details.js
   In simple words: The big detail cards: dish ingredients/calories, fridge drink card, extra-sauce flavours.
   Careful: Tapping a photo never adds anything by itself.
   Classic scripts, loaded in number order from index.html.
   They share one global scope (no modules), so a name declared
   in an earlier file is available in later files. Do not
   reorder the <script> tags.
   ============================================================ */
"use strict";

  /* ---------- Item detail card ----------
     Tap a dish photo: the card flips up bigger with the photo,
     what's inside where ingredients are known — blank
     otherwise, never invented), the price, and the same
     Add / stepper or Select button as the grid. Tapping the
     photo never adds or selects anything by itself. */
  var itemDetailEl = document.getElementById('itemDetail');
  var detailItemId = null;
  var detailReturnFocus = null;
  function detailChoiceKind(item){
    if (!item.choice) return null;
    return item.id.indexOf('dish-') === 0 ? 'chickenDish'
      : item.id.indexOf('comp-') === 0 ? 'compSalad' : 'sauce';
  }
  /* Estimated calories for the detail card: approx, typical
     serving. Momos follow
     the picked size and style; plates include the chosen
     chicken dish, so the number tracks what you would order. */
  function calorieEstimate(item){
    var base = CALORIE_ESTIMATES[item.id];
    if (base == null) return null;
    var total = base, serving = '';
    if (item.momo) {
      var half = sizeOf(item.id) === 'half';
      var extra = STYLE_CALORIE_EXTRA[currentStyle.id] || 0;
      total = Math.round((base + extra) * (half ? 0.5 : 1) / 10) * 10;
      serving = (half ? 'half plate (4 pcs)' : 'full plate (8 pcs)') +
        ', ' + currentStyle.name.toLowerCase();
    } else if (item.plate) {
      total = base + (CALORIE_ESTIMATES[currentChickenDish.id] || 0);
      serving = 'with ' + currentChickenDish.name.toLowerCase();
    } else if (item.id === 'frozen-momos') {
      serving = 'per 8 pcs, varies by filling';
    } else if (item.choice && item.id.indexOf('dish-') === 0) {
      serving = 'chicken portion';
    } else if (item.choice) {
      serving = 'complimentary serving';
    } else if (item.id.indexOf('pop-') === 0 || item.id === 'pop') {
      serving = 'one can';
    } else if (item.id === 'water') {
      serving = 'one bottle';
    } else if (/lassi/.test(item.id)) {
      serving = 'one glass';
    }
    return {total:total, serving:serving};
  }
  function calorieHtml(item){
    var est = calorieEstimate(item);
    if (!est) return '';
    return '<div class="detail-calories">' +
      '<span class="calories-badge">Estimated calories &asymp; ' + est.total + ' Cal</span>' +
      (est.serving ? '<span class="calories-serving">' + escapeHtml(est.serving) + '</span>' : '') +
      '<span class="calories-note">Approximate estimate.</span>' +
      '</div>';
  }
  function openItemDetail(id, sourceEl){
    var found = findItem(id);
    if (!found) return;
    var item = found.item;
    if (item.extraSauce) { openExtraSauceDetail(sourceEl); return; }
    detailItemId = id;
    detailReturnFocus = sourceEl || document.activeElement;
    var photoEl = document.getElementById('detailPhoto');
    if (item.id.indexOf('pop-') === 0 || item.id === 'water') {
      photoEl.className = 'detail-photo pop-photo';
      photoEl.innerHTML = '<img src="assets/images/menu/' + escapeHtml(item.img) +
        '.webp" alt="' + escapeHtml(item.name) + (item.id === 'water' ? '' : ' can') +
        '" width="480" height="816" decoding="async">';
    } else {
      photoEl.className = 'detail-photo';
      photoEl.innerHTML = dishPhoto(item, true,
        item.momo ? ' data-detail-momo-photo="1"'
          : item.plate ? ' data-detail-plate-photo="1"' : '',
        item.momo ? momoPhoto(item)
          : item.plate ? platePhoto(item) : null);
    }
    document.getElementById('detailName').textContent = item.name;
    document.getElementById('detailInside').innerHTML = (item.ingredients
      ? '<span class="inside-label">Ingredients</span>' + escapeHtml(item.ingredients)
      : item.desc === 'Complimentary'
        ? '<span class="inside-note">Complimentary \u2014 comes with your momos.</span>'
        : item.desc
          ? escapeHtml(item.desc)
          : '') +
      '<div data-detail-calories>' + calorieHtml(item) + '</div>';
    document.getElementById('detailExtra').innerHTML = item.momo
      ? '<div class="detail-style-note" data-detail-style></div>' +
        '<div class="size-toggle" role="group" aria-label="' + escapeHtml(item.name) + ' size">' +
        '<button type="button" data-detail-size="half">Half</button>' +
        '<button type="button" data-detail-size="full">Full</button></div>'
      : '';
    var kind = detailChoiceKind(item);
    document.getElementById('detailBuy').innerHTML = kind === 'chickenDish'
      ? '<button type="button" class="choice-state" data-detail-choice aria-pressed="false" ' +
        'aria-label="Choose ' + escapeHtml(item.name) + ' for your next plate"></button>'
      : kind
      ? '<button type="button" class="choice-add" data-detail-choice aria-pressed="false"></button>'
      : item.info
        ? '<span class="ask">Ask in store</span>'
        : '<span class="price" data-detail-price></span>' +
          '<button type="button" class="add-item-btn" data-detail-add ' +
          'aria-label="Add ' + escapeHtml(item.name) + ' to your order">Add item</button>' +
          '<div class="qty-stepper" data-detail-stepper hidden role="group" aria-label="Quantity for ' +
          escapeHtml(item.name) + '">' +
          '<button type="button" data-detail-dec aria-label="Remove one ' + escapeHtml(item.name) +
          ' from your order">&minus;</button><b data-detail-badge>0</b>' +
          '<button type="button" data-detail-inc aria-label="Add one ' + escapeHtml(item.name) +
          ' to your order">+</button></div>';
    itemDetailEl.querySelectorAll('[data-detail-size]').forEach(function(btn){
      btn.addEventListener('click', function(){
        momoSize[id] = btn.getAttribute('data-detail-size');
        renderMenu();
      });
    });
    var addBtn = itemDetailEl.querySelector('[data-detail-add]');
    if (addBtn) addBtn.addEventListener('click', function(){
      var hadFocus = document.activeElement === addBtn;
      addItem(id);
      if (hadFocus) {
        var inc = itemDetailEl.querySelector('[data-detail-inc]');
        if (inc) inc.focus({preventScroll:true});
      }
    });
    var incBtn = itemDetailEl.querySelector('[data-detail-inc]');
    if (incBtn) incBtn.addEventListener('click', function(){ addItem(id); });
    var decBtn = itemDetailEl.querySelector('[data-detail-dec]');
    if (decBtn) decBtn.addEventListener('click', function(){
      var hadFocus = document.activeElement === decBtn;
      removeItem(id);
      if (hadFocus && qtyForItem(id) === 0 && addBtn)
        addBtn.focus({preventScroll:true});
    });
    var choiceBtn = itemDetailEl.querySelector('[data-detail-choice]');
    if (choiceBtn) choiceBtn.addEventListener('click', function(){
      chooseChoice(kind, item);
    });
    itemDetailEl.classList.remove('show');
    itemDetailEl.hidden = false;
    stage.classList.add('detail-open');
    void itemDetailEl.offsetWidth;   /* restart the flip each open */
    itemDetailEl.classList.add('show');
    updateItemDetail();
    document.getElementById('detailClose').focus({preventScroll:true});
  }
  function updateItemDetail(){
    if (!detailItemId || itemDetailEl.hidden) return;
    var found = findItem(detailItemId);
    if (!found) return;
    var item = found.item;
    var priceEl = itemDetailEl.querySelector('[data-detail-price]');
    if (priceEl) priceEl.textContent = money(item.momo
      ? (sizeOf(item.id) === 'half' ? item.halfPrice : item.price) + currentStyle.extra
      : item.price);
    var q = qtyForItem(item.id);
    var addBtn = itemDetailEl.querySelector('[data-detail-add]');
    var stepper = itemDetailEl.querySelector('[data-detail-stepper]');
    if (addBtn) addBtn.hidden = q > 0;
    if (stepper) {
      stepper.hidden = q === 0;
      stepper.querySelector('[data-detail-badge]').textContent = q;
      stepper.querySelector('[data-detail-dec]').disabled = q === 0;
    }
    itemDetailEl.querySelectorAll('[data-detail-size]').forEach(function(btn){
      var on = btn.getAttribute('data-detail-size') === sizeOf(item.id);
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    var calEl = itemDetailEl.querySelector('[data-detail-calories]');
    if (calEl) calEl.innerHTML = calorieHtml(item);
    var styleEl = itemDetailEl.querySelector('[data-detail-style]');
    if (styleEl) styleEl.textContent = 'Style: ' + currentStyle.name +
      (currentStyle.extra ? ' \u00b7 extra ' + money(currentStyle.extra) : '');
    var momoImg = itemDetailEl.querySelector('[data-detail-momo-photo]');
    if (momoImg) {
      var src = 'assets/images/menu/' + momoPhoto(item) + '.jpg';
      if (momoImg.getAttribute('src') !== src) momoImg.setAttribute('src', src);
      momoImg.alt = item.name + ', ' + currentStyle.name + ' photo';
    }
    var plateImg = itemDetailEl.querySelector('[data-detail-plate-photo]');
    if (plateImg) {
      var plateSrc = 'assets/images/menu/' + platePhoto(item) + '.jpg';
      if (plateImg.getAttribute('src') !== plateSrc) plateImg.setAttribute('src', plateSrc);
      plateImg.alt = item.name + ' — ' + currentChickenDish.name + ' photo';
    }
    var choiceBtn = itemDetailEl.querySelector('[data-detail-choice]');
    if (choiceBtn) {
      var kind = detailChoiceKind(item);
      var chosen = currentChoice(kind);
      var on = !!chosen && chosen.id === item.id;
      choiceBtn.textContent = kind === 'chickenDish'
        ? (on ? '\u2713 Selected for next plate' : 'Choose for next plate')
        : (on ? '\u2713 Selected \u2014 comes with momo' : 'Add');
      choiceBtn.classList.toggle('on', on);
      choiceBtn.setAttribute('aria-pressed', String(on));
    }
  }
  function closeItemDetail(restoreFocus){
    if (itemDetailEl.hidden) return;
    itemDetailEl.hidden = true;
    itemDetailEl.classList.remove('show');
    stage.classList.remove('detail-open');
    detailItemId = null;
    if (restoreFocus !== false && detailReturnFocus &&
        document.contains(detailReturnFocus) && detailReturnFocus.focus)
      detailReturnFocus.focus({preventScroll:true});
    detailReturnFocus = null;
  }
  document.getElementById('detailClose').addEventListener('click', function(){ closeItemDetail(); });
  document.getElementById('detailBack').addEventListener('click', function(){ closeItemDetail(); });
  itemDetailEl.addEventListener('click', function(e){
    if (e.target === itemDetailEl) closeItemDetail();   /* tap outside the card */
  });

  /* ---------- Fridge drink detail card ----------
     Same card as the menu detail, for the fridge: tap a
     drink's photo / name / price up close and it flips up
     with what's inside where known (blank otherwise, never
     invented, no wording about listing), the estimated
     calories, the price, and its own Add / stepper. Viewing
     never adds; the shelf Add above the drink is untouched
     and stays in sync through updateFridgeQty. */
  var fridgeDetailEl = document.getElementById('fridgeDetail');
  var fridgeDetailId = null;
  var fridgeDetailReturnFocus = null;
  function openFridgeDetail(id, sourceEl){
    if (panelOpen !== 'fridge' || fridgeDetailId) return;
    var found = findItem(id);
    if (!found) return;
    var item = found.item;
    fridgeDetailId = id;
    fridgeDetailReturnFocus = sourceEl || document.activeElement;
    var photoEl = document.getElementById('fridgeDetailPhoto');
    if (item.id.indexOf('pop-') === 0 || item.id === 'water') {
      photoEl.className = 'detail-photo pop-photo';
      photoEl.innerHTML = '<img src="assets/images/menu/' + escapeHtml(item.img) +
        '.webp" alt="' + escapeHtml(item.name) + (item.id === 'water' ? '' : ' can') +
        '" width="480" height="816" decoding="async">';
    } else {
      photoEl.className = 'detail-photo';
      photoEl.innerHTML = dishPhoto(item, true);
    }
    document.getElementById('fridgeDetailName').textContent = item.name;
    document.getElementById('fridgeDetailInside').innerHTML = (item.ingredients
      ? '<span class="inside-label">Ingredients</span>' + escapeHtml(item.ingredients)
      : item.desc ? escapeHtml(item.desc) : '') +
      '<div data-fridge-detail-calories>' + calorieHtml(item) + '</div>';
    document.getElementById('fridgeDetailBuy').innerHTML =
      '<span class="price">' + money(item.price) + '</span>' +
      '<button type="button" class="add-item-btn" data-fridge-detail-add ' +
      'aria-label="Add ' + escapeHtml(item.name) + ' to your order">Add item</button>' +
      '<div class="qty-stepper" data-fridge-detail-stepper hidden role="group" ' +
      'aria-label="Quantity for ' + escapeHtml(item.name) + '">' +
      '<button type="button" data-fridge-detail-dec aria-label="Remove one ' +
      escapeHtml(item.name) + ' from your order">&minus;</button>' +
      '<b data-fridge-detail-badge>0</b>' +
      '<button type="button" data-fridge-detail-inc aria-label="Add one ' +
      escapeHtml(item.name) + ' to your order">+</button></div>';
    var addBtn = fridgeDetailEl.querySelector('[data-fridge-detail-add]');
    addBtn.addEventListener('click', function(){
      var hadFocus = document.activeElement === addBtn;
      addItem(id);
      if (hadFocus) {
        var inc = fridgeDetailEl.querySelector('[data-fridge-detail-inc]');
        if (inc) inc.focus({preventScroll:true});
      }
    });
    fridgeDetailEl.querySelector('[data-fridge-detail-inc]')
      .addEventListener('click', function(){ addItem(id); });
    var decBtn = fridgeDetailEl.querySelector('[data-fridge-detail-dec]');
    decBtn.addEventListener('click', function(){
      var hadFocus = document.activeElement === decBtn;
      removeItem(id);
      if (hadFocus && qtyForItem(id) === 0)
        addBtn.focus({preventScroll:true});
    });
    fridgeDetailEl.classList.remove('show');
    fridgeDetailEl.hidden = false;
    stage.classList.add('detail-open');
    void fridgeDetailEl.offsetWidth;   /* restart the flip each open */
    fridgeDetailEl.classList.add('show');
    updateFridgeDetail();
    document.getElementById('fridgeDetailClose').focus({preventScroll:true});
  }
  function updateFridgeDetail(){
    if (!fridgeDetailId || fridgeDetailEl.hidden) return;
    var q = qtyForItem(fridgeDetailId);
    var addBtn = fridgeDetailEl.querySelector('[data-fridge-detail-add]');
    var stepper = fridgeDetailEl.querySelector('[data-fridge-detail-stepper]');
    if (addBtn) addBtn.hidden = q > 0;
    if (stepper) {
      stepper.hidden = q === 0;
      stepper.querySelector('[data-fridge-detail-badge]').textContent = q;
      stepper.querySelector('[data-fridge-detail-dec]').disabled = q === 0;
    }
  }
  function closeFridgeDetail(restoreFocus){
    if (fridgeDetailEl.hidden) return;
    fridgeDetailEl.hidden = true;
    fridgeDetailEl.classList.remove('show');
    stage.classList.remove('detail-open');
    fridgeDetailId = null;
    if (restoreFocus !== false && fridgeDetailReturnFocus &&
        document.contains(fridgeDetailReturnFocus) && fridgeDetailReturnFocus.focus)
      fridgeDetailReturnFocus.focus({preventScroll:true});
    fridgeDetailReturnFocus = null;
  }
  document.getElementById('fridgeDetailClose')
    .addEventListener('click', function(){ closeFridgeDetail(); });
  document.getElementById('fridgeDetailBack')
    .addEventListener('click', function(){ closeFridgeDetail(); });
  fridgeDetailEl.addEventListener('click', function(e){
    if (e.target === fridgeDetailEl) closeFridgeDetail();   /* tap outside the card */
  });

  /* ---------- Extra Sauce flavour pop-up ----------
     Tapping Extra Sauce pops up the same six flavours as the
     complimentary pick. Each extra is $0.99 with its own
     stepper, and lands on the TV as its own line named
     "Extra <flavour>" — so two extra Tibetan and one extra
     Kiddos sit side by side. The complimentary sauce that
     comes with the momos is a separate free line and is
     never touched by this pop-up. */
  var extraSauceEl = document.getElementById('extraSauceDetail');
  var extraSauceListEl = document.getElementById('extraSauceList');
  var extraSauceOpen = false;
  var extraSauceBuilt = false;
  var extraSauceReturnFocus = null;
  function extraSauceFlavours(){
    var sec = MENUS[1].sections.filter(function(s){ return s.choice === 'sauce'; })[0];
    return sec ? sec.items : [];
  }
  function extraSauceQty(sauceId){ return qtyOf('extra-sauce|' + sauceId); }
  function buildExtraSauceDetail(){
    if (extraSauceBuilt) return;
    extraSauceBuilt = true;
    extraSauceListEl.innerHTML = extraSauceFlavours().map(function(sauce){
      var cal = CALORIE_ESTIMATES[sauce.id];
      return '<div class="extra-sauce-row">' +
        '<img src="assets/images/menu/' + escapeHtml(sauce.img) + '.jpg" alt="" ' +
          'width="480" height="360" decoding="async">' +
        '<div class="extra-sauce-info"><div class="name">' + escapeHtml(sauce.name) + '</div>' +
        '<div class="meta">$0.99 each' + (cal != null ? ' · ≈' + cal + ' Cal est.' : '') + '</div></div>' +
        '<button type="button" class="add-item-btn extra-sauce-add" data-extra-add="' +
          escapeHtml(sauce.id) + '" aria-label="Add one Extra ' + escapeHtml(sauce.name) +
          ', $0.99, to your order">Add</button>' +
        '<div class="qty-stepper" data-extra-stepper="' + escapeHtml(sauce.id) +
          '" hidden role="group" aria-label="Quantity for Extra ' + escapeHtml(sauce.name) + '">' +
        '<button type="button" data-extra-dec="' + escapeHtml(sauce.id) +
          '" aria-label="Remove one Extra ' + escapeHtml(sauce.name) + ' from your order">&minus;</button>' +
        '<b data-extra-badge="' + escapeHtml(sauce.id) + '">0</b>' +
        '<button type="button" data-extra-inc="' + escapeHtml(sauce.id) +
          '" aria-label="Add one Extra ' + escapeHtml(sauce.name) + ', $0.99, to your order">+</button>' +
        '</div></div>';
    }).join('');
    extraSauceListEl.querySelectorAll('[data-extra-add]').forEach(function(btn){
      btn.addEventListener('click', function(){
        var id = btn.getAttribute('data-extra-add');
        var hadFocus = document.activeElement === btn;
        addExtraSauce(id);
        if (hadFocus) {
          var inc = extraSauceListEl.querySelector('[data-extra-inc="' + id + '"]');
          if (inc) inc.focus({preventScroll:true});
        }
      });
    });
    extraSauceListEl.querySelectorAll('[data-extra-inc]').forEach(function(btn){
      btn.addEventListener('click', function(){
        addExtraSauce(btn.getAttribute('data-extra-inc'));
      });
    });
    extraSauceListEl.querySelectorAll('[data-extra-dec]').forEach(function(btn){
      btn.addEventListener('click', function(){
        var id = btn.getAttribute('data-extra-dec');
        var hadFocus = document.activeElement === btn;
        removeExtraSauce(id);
        if (hadFocus && extraSauceQty(id) === 0) {
          var add = extraSauceListEl.querySelector('[data-extra-add="' + id + '"]');
          if (add) add.focus({preventScroll:true});
        }
      });
    });
  }
  function updateExtraSauceDetail(){
    if (!extraSauceBuilt || extraSauceEl.hidden) return;
    extraSauceFlavours().forEach(function(sauce){
      var q = extraSauceQty(sauce.id);
      var addBtn = extraSauceListEl.querySelector('[data-extra-add="' + sauce.id + '"]');
      var stepper = extraSauceListEl.querySelector('[data-extra-stepper="' + sauce.id + '"]');
      if (addBtn) addBtn.hidden = q > 0;
      if (stepper) {
        stepper.hidden = q === 0;
        stepper.querySelector('[data-extra-badge]').textContent = q;
        stepper.querySelector('[data-extra-dec]').disabled = q === 0;
      }
    });
  }
  function addExtraSauce(sauceId){
    var found = findItem(sauceId);
    if (!found) return;
    var key = 'extra-sauce|' + sauceId;
    if (!order[key])
      order[key] = {name:'Extra ' + found.item.name, price:0.99, qty:0};
    order[key].qty++;
    renderMenu();
    renderOrder();
    toast('Added Extra ' + found.item.name + ' — on the TV');
  }
  function removeExtraSauce(sauceId){
    var key = 'extra-sauce|' + sauceId;
    if (!order[key]) return;
    var name = order[key].name;
    order[key].qty--;
    if (order[key].qty <= 0) delete order[key];
    renderMenu();
    renderOrder();
    toast('Removed one ' + name);
  }
  function openExtraSauceDetail(sourceEl){
    buildExtraSauceDetail();
    closeItemDetail(false);
    extraSauceOpen = true;
    extraSauceReturnFocus = sourceEl || document.activeElement;
    extraSauceEl.classList.remove('show');
    extraSauceEl.hidden = false;
    stage.classList.add('detail-open');
    void extraSauceEl.offsetWidth;   /* restart the flip each open */
    extraSauceEl.classList.add('show');
    updateExtraSauceDetail();
    document.getElementById('extraSauceClose').focus({preventScroll:true});
  }
  function closeExtraSauceDetail(restoreFocus){
    if (extraSauceEl.hidden) return;
    extraSauceOpen = false;
    extraSauceEl.hidden = true;
    extraSauceEl.classList.remove('show');
    stage.classList.remove('detail-open');
    if (restoreFocus !== false && extraSauceReturnFocus &&
        document.contains(extraSauceReturnFocus) && extraSauceReturnFocus.focus)
      extraSauceReturnFocus.focus({preventScroll:true});
    extraSauceReturnFocus = null;
  }
  document.getElementById('extraSauceClose').addEventListener('click', function(){ closeExtraSauceDetail(); });
  document.getElementById('extraSauceDone').addEventListener('click', function(){ closeExtraSauceDetail(); });
  extraSauceEl.addEventListener('click', function(e){
    if (e.target === extraSauceEl) closeExtraSauceDetail();   /* tap outside the card */
  });
