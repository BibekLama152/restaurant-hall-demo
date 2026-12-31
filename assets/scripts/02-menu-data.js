/* ============================================================
   02-menu-data.js
   In simple words: Dish/drink names, prices and photo names. Edit the menu here.
   Careful: Photo name = file in assets/images/menu/ without .jpg/.webp.
   Classic scripts, loaded in number order from index.html.
   They share one global scope (no modules), so a name declared
   in an earlier file is available in later files. Do not
   reorder the <script> tags.
   ============================================================ */
"use strict";

/* ---------- Menu data: sample demo menu prices ----------
     Full momos $9.99 (potato $8.99), half $5.99 (potato $4.99),
     chicken plates $9.99-$11.99, salads $2.50-$4.99, pop $1.50,
     water $1.00, lassis $3.99-$4.99.
     Menu 1: style, then momo (half/full), sauce, salad, drinks.
     Menu 2: chicken plates, salads, drinks, frozen momos.
     Drinks live in the fridge on laptop, in the menu on phone.
     Ingredients/descriptions: only verified menu wording
     (sample demo menu, checked Dec 30, 2026).
     Only the five momo fillings have ingredient lists; a few
     plates, salads and drinks have a description. Everything
     else is left blank on purpose — do not invent ingredients
     for sauces, salads, chicken dishes or lassis, and never
     add wording about what is or is not listed.
     Ingredients show only on the tap-to-open detail card
     (09-menu-cards.js / 10-item-details.js / 11-adding-and-fridge-shelves.js), never on the card face.
     CALORIE_ESTIMATES below are typical-serving estimates,
     always labelled "Estimated calories" with an approx value
     on the detail card only. */
  var STYLES = [
    {id:'steamed', name:'Steamed', extra:0, img:'style-steamed'},
    {id:'fried', name:'Fried', extra:0.99, img:'style-fried'},
    {id:'kothey', name:'Kothey or Pan-fried', extra:0.99, img:'style-kothey'},
    {id:'kurkure', name:'Kurkure', extra:1.50, img:'style-kurkure'},
    {id:'jhol', name:'Classic Jhol', extra:1.50, img:'style-jhol'},
    {id:'butter-jhol', name:'Butter Chicken Jhol', extra:1.50, img:'style-butter-jhol'}
  ];
  var DRINKS = [
    {id:'pop', name:'Pop', desc:'A refreshing carbonated soft drink.', price:1.50, img:'pop'},
    {id:'water', name:'Water Bottle', desc:'', price:1.00, img:'water'},
    {id:'sweet-lassi', name:'Plain Sweet Lassi', desc:'', price:3.99, img:'sweet-lassi'},
    {id:'salted-lassi', name:'Plain Salted Lassi', desc:'A refreshing yogurt-based drink with a touch of salt.', price:3.99, img:'salted-lassi'},
    {id:'mango-lassi', name:'Mango Lassi', desc:'Creamy yogurt drink blended with sweet mango puree.', price:4.99, img:'mango-lassi'},
    {id:'banana-lassi', name:'Banana Lassi', desc:'', price:4.99, img:'banana-lassi'}
  ];
  /* The pop stocked in the fridge: each kind
     is its own row on the fridge shelf, and on the phone its
     own card under Drinks > Pop — no more single "Pop" line
     that never says which one. All at the menu's Pop price. */
  var POP_VARIETIES = [
    {id:'pop-canada-dry', name:'Canada Dry Ginger Ale', short:'Canada Dry', desc:'', price:1.50, img:'pop-canada-dry'},
    {id:'pop-coke', name:'Coca-Cola', short:'Coca-Cola', desc:'', price:1.50, img:'pop-coke'},
    {id:'pop-fuze', name:'Fuze Iced Tea', short:'Fuze Iced Tea', desc:'', price:1.50, img:'pop-fuze'},
    {id:'pop-pepsi', name:'Pepsi', short:'Pepsi', desc:'', price:1.50, img:'pop-pepsi'},
    {id:'pop-sprite', name:'Sprite', short:'Sprite', desc:'', price:1.50, img:'pop-sprite'}
  ];
  /* Phone Drinks selector, picked like the momo styles:
     Pop (the five kinds), Water, or Lassi (the four). */
  var DRINK_GROUPS = [
    {id:'pop', name:'Pop', img:'pop', note:'$1.50 each', items:POP_VARIETIES},
    {id:'water', name:'Water', img:'water', note:'$1.00', items:[DRINKS[1]]},
    {id:'lassi', name:'Lassi', img:'mango-lassi', note:'From $3.99', items:DRINKS.slice(2)}
  ];
  var drinkGroup = 'pop';
  var MENUS = {
    1: {
      over:'Counter menu 1 of 2', title:'Momo Menu', styles:true,
      sections:[
        {name:'Choose Your Style', styles:true, items:[]},
        {name:'Choose Your Momo', items:[
          {id:'beef', name:'Beef Momo', desc:'', ingredients:'Ground beef mixed with red onions, green onions & cilantro.', price:9.99, halfPrice:5.99, img:'beef-momo', momo:true},
          {id:'chicken', name:'Chicken Momo', desc:'', ingredients:'Ground chicken mixed with red onions, green onions & cilantro.', price:9.99, halfPrice:5.99, img:'chicken-momo', momo:true},
          {id:'vegan', name:'Super Vegan Momo', desc:'', ingredients:'Minced spinach, cabbage, carrots, black mushroom and tofu.', price:9.99, halfPrice:5.99, img:'vegan-momo', momo:true},
          {id:'green', name:'Healthy Green Momo', desc:'', ingredients:'Chopped spinach and paneer.', price:9.99, halfPrice:5.99, img:'green-momo', momo:true},
          {id:'potato', name:'Potato Momo', desc:'', ingredients:'Mashed potato.', price:8.99, halfPrice:4.99, img:'potato-momo', momo:true}
        ]},
        {name:'Choose a Complimentary Sauce', choice:'sauce', items:[
          {id:'sauce-house', name:"House Sauce", desc:'Complimentary', img:'sauce-house', choice:true},
          {id:'sauce-tibetan', name:'Tibetan Authentic Sauce', desc:'Complimentary', img:'sauce-tibetan', choice:true},
          {id:'sauce-chef', name:"Chef's Special Sauce", desc:'Complimentary', img:'sauce-chef', choice:true},
          {id:'sauce-peoples', name:"People's Choice Sauce", desc:'Complimentary', img:'sauce-peoples', choice:true},
          {id:'sauce-teens', name:'Teens Special Sauce', desc:'Complimentary', img:'sauce-teens', choice:true},
          {id:'sauce-kiddos', name:'Kiddos Sauce', desc:'Complimentary', img:'sauce-kiddos', choice:true}
        ]},
        {name:'Extra Sauce', items:[
          /* extraSauce: tapping the card pops up the six flavours
             above, $0.99 each with a stepper per flavour; the
             complimentary pick stays free (09-menu-cards.js / 10-item-details.js / 11-adding-and-fridge-shelves.js). */
          {id:'extra-sauce', name:'Extra Sauce', desc:'', price:0.99, img:'extra-sauce', extraSauce:true}
        ]},
        {name:'Choose a Complimentary Salad', choice:'compSalad', items:[
          {id:'comp-coleslaw', name:'Tibetan Coleslaw', desc:'Complimentary', img:'coleslaw', choice:true},
          {id:'comp-tibetan-salad', name:'Tibetan Authentic Salad', desc:'Complimentary', img:'tibetan-salad', choice:true},
          {id:'comp-mixed-greens', name:'Mixed Greens Salad', desc:'Complimentary', img:'mixed-greens', choice:true}
        ]},
        {name:'Drinks', drinks:true, items:DRINKS}
      ]
    },
    2: {
      over:'Counter menu 2 of 2', title:'Plates & More', styles:false,
      sections:[
        {name:'Choose Your Chicken Dish', choice:'chickenDish', items:[
          {id:'dish-chilli', name:'Chilli Chicken', desc:'Included in your plate price. Choose it like a momo style: pick this dish, add a plate below, then pick another dish for the next plate.', img:'chilli-chicken', choice:true},
          {id:'dish-honey', name:'Honey Crispy Chicken', desc:'Included in your plate price. Choose it like a momo style: pick this dish, add a plate below, then pick another dish for the next plate.', img:'honey-chicken', choice:true},
          {id:'dish-sweet-sour', name:'Sweet & Sour Chicken', desc:'Included in your plate price. Choose it like a momo style: pick this dish, add a plate below, then pick another dish for the next plate.', img:'sweet-sour-chicken', choice:true}
        ]},
        /* Plate photos are per chicken dish AND base:
           plate-<chilli|honey|sweet-sour>-<rice|rice-salad|
           chowmein|chowmein-salad|salad>.jpg, picked in
           09-menu-cards.js / 10-item-details.js / 11-adding-and-fridge-shelves.js from the dish chosen above — the img
           here only names the base. */
        {name:'Rice', items:[
          {id:'plate-rice', name:'Chicken with Rice', desc:'', price:9.99, img:'plate-rice', plate:true},
          {id:'plate-rice-salad', name:'Chicken with Rice & Salad', desc:'', price:10.99, img:'plate-rice-salad', plate:true}
        ]},
        {name:'Chowmein', items:[
          {id:'plate-chowmein', name:'Chicken with Chowmein', desc:'Stir-fried noodles with chicken and vegetables.', price:10.99, img:'plate-chowmein', plate:true},
          {id:'plate-chowmein-salad', name:'Chicken with Chowmein & Salad', desc:'Tender chicken served with chowmein and a side of fresh salad.', price:11.99, img:'plate-chowmein-salad', plate:true}
        ]},
        {name:'Salads', items:[
          {id:'plate-salad', name:'Chicken with Salad', desc:'Chicken paired with a side salad, served as a plate order.', price:9.99, img:'plate-salad', plate:true},
          {id:'mixed-greens', name:'Mixed Greens with Dressing', desc:'Fresh mixed greens served with your choice of dressing.', price:4.99, img:'mixed-greens'},
          {id:'coleslaw', name:'Tibetan Coleslaw', desc:'Crisp slaw with a hint of Tibetan spices.', price:2.50, img:'coleslaw'},
          {id:'tibetan-salad', name:'Tibetan Authentic Salad', desc:'Traditional Tibetan salad with a mix of fresh ingredients.', price:2.50, img:'tibetan-salad'}
        ]},
        {name:'Drinks', drinks:true, items:DRINKS},
        {name:'Frozen Momos', items:[
          {id:'frozen-momos', name:'We Also Sell Frozen Momos', desc:'', img:'frozen-momos', info:true}
        ]}
      ]
    }
  };
  /* Estimated calories (approx, typical serving/recipe).
     Momos: full plate of 8, steamed; half plate
     is half, cooking styles add the extra below. Plates add
     the chosen chicken dish. Drinks: one can / bottle / glass. */
  var CALORIE_ESTIMATES = {
    beef:420, chicken:380, vegan:320, green:340, potato:360,
    'sauce-house':60, 'sauce-tibetan':50, 'sauce-chef':70,
    'sauce-peoples':60, 'sauce-teens':70, 'sauce-kiddos':50,
    'extra-sauce':60,
    'comp-coleslaw':80, 'comp-tibetan-salad':60, 'comp-mixed-greens':40,
    'dish-chilli':320, 'dish-honey':420, 'dish-sweet-sour':380,
    'plate-rice':330, 'plate-rice-salad':360,
    'plate-chowmein':380, 'plate-chowmein-salad':400, 'plate-salad':80,
    'mixed-greens':120, coleslaw:110, 'tibetan-salad':90,
    'frozen-momos':380,
    pop:140, 'pop-canada-dry':140, 'pop-coke':140, 'pop-fuze':90,
    'pop-pepsi':150, 'pop-sprite':140, water:0,
    'sweet-lassi':220, 'salted-lassi':180,
    'mango-lassi':260, 'banana-lassi':280
  };
  var STYLE_CALORIE_EXTRA = {
    steamed:0, fried:120, kothey:80, kurkure:160,
    jhol:90, 'butter-jhol':150
  };
  /* The complimentary picks and the chicken dish for the NEXT
     plate. The chicken dish is not complimentary and not a
     one-only pick: it is included in the plate price, and
     every plate ordered keeps the dish that was picked when
     it was added — so one order can hold plates with Chilli,
     Honey Crispy and Sweet & Sour side by side. Picking a
     dish never changes plates already on the TV. */
  var DEFAULT_SAUCE = {id:'sauce-house', name:"House Sauce"};
  var DEFAULT_COMP_SALAD = {id:'comp-coleslaw', name:'Tibetan Coleslaw'};
  var currentSauce = null;      /* auto-picked when a momo is added */
  var currentCompSalad = null;  /* auto-picked when a momo is added */
  var currentChickenDish = {id:'dish-chilli', name:'Chilli Chicken'}; /* for the next plate */
  function currentChoice(kind){
    return kind === 'sauce' ? currentSauce
      : kind === 'compSalad' ? currentCompSalad : currentChickenDish;
  }
  function setChoice(kind, item){
    if (kind === 'sauce') currentSauce = item;
    else if (kind === 'compSalad') currentCompSalad = item;
    else currentChickenDish = item;
  }
