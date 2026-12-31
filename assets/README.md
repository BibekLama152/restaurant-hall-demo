# Tibetan Restaurant Demo — code map

The code is split into drawers by purpose. Start with
`index.html` for the page structure, then open the drawer you need.
Every file also starts with a short "In simple words" header.

## Page structure

- `index.html` — cover, hall, menu panel, detail cards, About overlay.
  It only links the style/script drawers below; it holds no style or
  script itself.

## Styles (`assets/styles/`, load in number order)

Later files deliberately override earlier ones (for example the theme
layer repaints the room layer). Keep the number order in `index.html`.

1. `01-foundation.css` — colours, reset, focus ring, full-screen stage.
2. `02-hall-room.css` — room walls/floor/ceiling, fridge, counter, TV,
   table shapes.
3. `03-hall-chrome.css` — Cover/Order bar, look arrows, step-back
   hints, toast.
4. `04-menu-panel.css` — menu panel and dish cards.
5. `05-cover-curtain.css` — cover curtain, emblem, Enter hint, eyelids.
6. `06-phone-layout.css` — phone portrait/landscape room layout.
7. `07-materials-theme.css` — materials, light, grain, surface finish.
8. `08-fridge-cabinet.css` — phone counter fixes, open-front fridge
   box, drink quantity stepper.
9. `09-fridge-shelves.css` — final fridge shelf layout.
10. `10-motion-phone-paint.css` — light-pan/phone paint budget, the
    flat 2D phone room (no preserve-3d on phones; side walls painted
    into the back wall; signature animation kept as sequential
    transform-only phases), and reduced-motion rules.
11. `11-pay-terminal.css` — pay terminal screen that expands in place.
12. `12-side-walls-about.css` — centred neon sign (right wall),
    About poster (left wall), About overlay, and the phone piece:
    About flyer lying flat on the table.

## Scripts (`assets/scripts/`, load in number order)

These are classic scripts sharing one global scope, not modules. A name
declared in an earlier file can be used in later files, so keep the
number order in `index.html` and do not reuse a top-level name in two
files. They load with `defer`, which keeps that order while downloading
in parallel.

1. `01-page-elements.js` — grabs page elements; clones the cover for
   the curtain split.
2. `02-menu-data.js` — dish/drink names, prices, and photo names.
   Edit the menu here.
3. `03-order-state-helpers.js` — shared order/menu state, money and
   tax helpers, the one shared Copy-order path (TV + pay terminal),
   toast messages.
4. `04-cover-curtain.js` — entering/leaving the hall, cover peek,
   Cover button.
5. `05-hall-camera.js` — looking left/right, drag, camera springs.
6. `06-menu-flight.js` — menu flying to/from the table, closing panels.
7. `07-fridge-closeup.js` — stepping up to the fridge and back.
8. `08-close-and-step-back.js` — closing panels, tap outside
   TV/fridge/terminal to step back, top bar sync.
9. `09-menu-cards.js` — drawing both counter menus: touch feel,
   quantities, photos, included sauce/salad choices.
10. `10-item-details.js` — big detail cards: dish ingredients and
    calories, fridge drink card, extra-sauce flavours.
11. `11-adding-and-fridge-shelves.js` — adding/removing order items,
    building fridge shelves, warming photos, opening a counter menu.
12. `12-order-tv.js` — order lines/totals on the TV, expand, clear,
    copy, walking up to the TV.
13. `13-keyboard-controls.js` — keyboard controls and focus trap.
14. `14-startup.js` — startup calls.
15. `15-pay-terminal.js` — pay terminal walk-up, order summary and
    Copy order.
16. `16-side-walls-about.js` — the About overlay.

## Images (`assets/images/`)

- `cover/cover-momo.jpg` — the painted cover emblem (laptop, CSS-masked).
- `cover/cover-momo-alpha.webp` — same emblem pre-masked with alpha (phone).
- `hall/counter-plant.svg` — the grass in the counter pot.
- `menu/` — dish and drink photos. Menu data refers to them by file name
  without the extension (for example `img:'beef-momo'` loads
  `assets/images/menu/beef-momo.jpg`; pop cans load as `.webp`).
  Momo style photos (`momo-beef-fried.jpg` …) and plate combo photos
  (`plate-chilli-rice.jpg` …) are picked by name-building in
  `09-menu-cards.js`, so they never appear as full names in the data.

## Safe editing tips

- Change a price or dish name in `assets/scripts/02-menu-data.js` only.
- Change colours in `assets/styles/01-foundation.css` first; check
  `assets/styles/07-materials-theme.css` if a surface still looks
  unchanged, because the theme layer paints over the room layer.
- Phone-only layout lives in `assets/styles/06-phone-layout.css`, with
  later phone counter/fridge fixes in `08-fridge-cabinet.css` and the
  flat phone room in `10-motion-phone-paint.css`.
- After editing any style/script file, bump the `?v=` number on its
  tag in `index.html` (all tags share one number), or phones keep
  serving the cached old file.
- After editing, test the full flow on phone and laptop widths: cover →
  hall → both menus → add items → TV order → fridge (laptop) → pay
  terminal → About → Cover.
