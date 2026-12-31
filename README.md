# Tibetan Restaurant Demo — Restaurant Hall

A small restaurant menu site built like a place you walk into, not a
page you scroll. You open the cover, step into the hall, tap a counter
menu, and your order lands on the TV on the wall. The drinks fridge,
the pay terminal, and the About poster all work the same way: tap the
thing itself and you step closer to it.

This is a generic portfolio demo. It uses a sample Tibetan menu with
demo prices, and it is not connected to any real restaurant, phone
number, or ordering service.

## What it does

- Cover that splits open like a curtain into the hall
- Drag to look left and right around the room
- Two counter menus (momos, plates and more) that fly to your table
- Momo styles and fillings, sauce choices, plate combinations
- Order lines, subtotal, tax, and total on the wall TV
- Drinks fridge with shelves you step up to
- Pay terminal that expands in place into an order summary
- Copy order button, clear-order confirmation, About overlay
- Separate phone and laptop layouts, keyboard controls, and
  reduced-motion support

## My role: design and QA

I directed the design and did the testing on real devices, with AI
assistance for the code. Most of the work was checking how it actually
felt on a phone, not just how it looked on a laptop.

Things real-device testing caught and fixed along the way:

- A pop-up sitting too far right on a full-screen laptop
- Cover content sitting off-centre
- Fonts on the phone not matching the laptop version
- Tapping the fridge opening the pay terminal instead
- Blocked price notes and pop-up text getting cut off on the phone
- Close buttons that could render blank on fallback fonts

Each fix was checked again on the phone and the laptop before moving
on. That loop — test like a real user, write down what broke, fix it,
retest — is the main thing I learned from this project.

## How the code is organised

Plain HTML, CSS, and JavaScript. No framework and no build step.

- `index.html` — page structure only
- `assets/styles/` — numbered style files, loaded in order
- `assets/scripts/` — numbered script files, loaded in order
- `assets/images/` — cover emblem, hall art, and menu photos
- `assets/README.md` — a plain-words map of every file

To run it, open `index.html` in a browser, or serve the folder with
any static host.


## Project case study

See [docs/PROJECT-CASE-STUDY.md](docs/PROJECT-CASE-STUDY.md) for my QA/design role, testing method, bugs found, and fixes.
