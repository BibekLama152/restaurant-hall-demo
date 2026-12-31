# Restaurant Hall Demo — Project Case Study

Live demo: https://bibeklama152.github.io/restaurant-hall-demo/
Code: https://github.com/BibekLama152/restaurant-hall-demo

## What it is

An interactive restaurant website concept built like a small physical hall instead of a normal scrolling page. Visitors enter through a cover, look around the room, open menus from the counter, add food and drinks to an order, review the order on the room TV, and copy the order summary.

This public version is anonymized for portfolio use. The restaurant name, logo, phone number, social links, and delivery links were removed.

## My role

I worked as the QA tester and designer/product owner:

- Defined the physical-hall idea and user flow
- Tested on a real phone and laptop
- Found layout, touch, animation, and ordering problems
- Decided what felt clear, confusing, cheap, or finished
- Checked menu content, prices, sauces, styles, and order totals
- Asked for fixes and retested them

AI assisted with development. I do not claim I hand-wrote every line of code.

## Main features

- Animated cover with double-tap/double-click entry
- Phone and laptop layouts with different room views
- Drag/head-turn room movement
- Two counter menus that open into full-page menu grids
- Momo filling, size, cooking style, sauce, and salad choices
- Chicken plate dish choices
- Drink fridge on laptop and drink menu on phone
- Separate quantity for each item variant
- Extra sauce flavours
- TV order review with quantity controls
- Subtotal, 13% Ontario HST, and total
- Copy-order summary
- About panel
- Keyboard, focus, contrast, and reduced-motion checks

## QA problems found and fixed

| Problem found in testing | Fix |
|---|---|
| Menu pictures did not load on the first live version | Uploaded all menu images and verified them live |
| Steamed and Fried versions shared one quantity | Each filling + size + style became a separate order item |
| Phone price note was blocked in the order booth | Made the phone booth screen scrollable |
| Copy-order pop-up text was cut off on phone | Moved and resized the pop-up |
| Added-item pop-up sat too far right on laptop | Positioned it above the booth |
| Fridge visit could trigger the booth afterwards | Cancelled queued booth taps when moving to fridge/menu/TV |
| Phone menus and social tag took too much space | Shortened menus and shrank/moved the tag |
| Nested clickable elements hurt accessibility | Separated containers and step-closer buttons |
| Close icons looked uneven | Replaced text glyphs with consistent SVG icons |
| Public portfolio copy still identified the restaurant | Removed name, logo, phone, social, and delivery links |

## Testing method

- Real-device testing on phone and laptop
- Repeated tap/click paths: cover → hall → menu → add item → TV → copy/clear
- Variant testing: switch cooking style and confirm quantity resets correctly
- Regression testing after each visual or animation change
- Responsive checks for phone portrait and laptop landscape
- Accessibility checks for focus, labels, contrast, tap targets, and reduced motion
- Live-link checks after publishing, including image loading

## What I learned

- A page can pass automated checks and still feel wrong under a real finger.
- Phone and laptop need separate layout decisions, not only smaller text.
- Ordering logic needs variant-level testing, not only “Add button works.”
- Animation is part of usability: overlap, delay, and jumpiness change trust.
- Good QA documentation should record the problem, fix, and retest result.

## Tools

HTML, CSS, JavaScript, GitHub, GitHub Pages, browser/device testing, AI-assisted development.
