/* ============================================================
   05-hall-camera.js
   In simple words: Looking left/right, drag, camera springs, side-view hold and slow return.
   Careful: The room is anchored; only your view turns.
   Classic scripts, loaded in number order from index.html.
   They share one global scope (no modules), so a name declared
   in an earlier file is available in later files. Do not
   reorder the <script> tags.
   ============================================================ */
"use strict";

/* ---------- Camera: turn your head inside an anchored room ----------
     Side to side only. Yaw/dolly/shift are springs; pitch and roll
     are locked out entirely — dragging up or down does nothing,
     and the horizon never tilts. The room is fixed in the world:
     yaw rotates it around the camera point where you stand, so
     your view sweeps across the walls and near things (the
     fridge) leave the frame when you look the other way, instead
     of the whole room orbiting and travelling with you. Dragging
     turns your head with a little lag; letting go flings it with
     inertia and it settles with a soft overshoot. The middle is
     home: a side view holds for 1.3 seconds, then slow-pans back
     to centre — fridge included. */
  var viewNameEl = document.getElementById('viewName');
  var lookLeft = document.getElementById('lookLeft');
  var lookRight = document.getElementById('lookRight');
  var dots = [0,1,2].map(function(i){ return document.getElementById('dot' + i); });
  /* The right view still turns 24 degrees to face the grass wall.
     The left view stops much sooner: only far enough that about
     three tile columns of blank wall show left of the window —
     no long stretch of empty tile. How many degrees that is
     depends on how wide your screen is (a wider screen already
     sees farther left), so leftYawLimit() measures it from the
     room geometry instead of using one fixed angle. */
  var RIGHT_VIEW_YAW = 24;
  /* Stepping up to the fridge turns 17 degrees: its front is
     angled 20 degrees anticlockwise out of the back wall
     (08-fridge-cabinet.css), so the camera turns farther left
     to meet it square — a shallower turn met it obliquely,
     screen slanted, far column squeezed behind the cavity
     wall. The sideways shift in the framing solve does the
     centring; this turn keeps both columns facing you. */
  var FRIDGE_YAW = -17;
  /* The room's right boundary: your head turns inside the box and
     stops short of its wall. Nothing — drag, fling, spring
     overshoot, idle sway — may carry the view past its boundary,
     and the walls run past where you stand, so even at the
     hardest turn the frame is wall, floor and ceiling edge to
     edge — never void. */
  var MAX_YAW = 28;
  /* Phone portrait has no side panels: you face the counter and
     only turn your head a few degrees, enough for the counter
     front to parallax against the kitchen behind it. */
  var phoneMq = window.matchMedia('(max-aspect-ratio: 1/1), (max-height: 520px)');
  var phoneNow = phoneMq.matches;
  function isPhone(){ return phoneNow; }
  /* Left turn limit, in degrees. The window's near edge sits on
     the left wall just beside where you stand; three tile
     columns (64px each in the wall pattern) past that edge is
     where the left edge of your screen should stop. Work out
     the direction of that wall point from your eye, subtract
     half your screen's field of view, and what is left is how
     far you may turn left before a fourth tile column appears. */
  var cachedLeftYaw = null;
  /* The camera transform needs the focal length in px. Resolved
     once per screen size here and reused by renderCam, instead
     of handing the browser a var()/calc() pair to re-resolve on
     every frame of a pan or TV walk-up. */
  var cachedPerspPx = null;
  function measureLeftYawLimit(){
    if (isPhone()) return 5.5;
    var cs = getComputedStyle(hallEl);
    function roomPx(name){
      var v = parseFloat(cs.getPropertyValue(name)) || 0;
      var unit = cs.getPropertyValue(name);
      if (unit.indexOf('vw') !== -1) return v * window.innerWidth / 100;
      return v * window.innerHeight / 100;   /* dvh/vh room sizes */
    }
    var bw = roomPx('--bw'), depth = roomPx('--depth'), persp = roomPx('--persp');
    if (persp) cachedPerspPx = Math.round(persp);
    if (!bw || !depth || !persp) return 13;
    var stopZ = -depth * 0.03 + 3 * 64;      /* 3 tiles past the window */
    var bearing = Math.atan2(bw / 2, persp - stopZ);
    var halfFov = Math.atan2(window.innerWidth / 2, persp);
    var limit = (bearing - halfFov) * 180 / Math.PI;
    /* Keep a perceptible turn on ultrawide screens (where the
       third tile is already in frame facing the counter) and a
       sane cap on squarer ones. */
    return Math.max(5, Math.min(18, limit));
  }
  /* Measured once per screen size, then reused. The old code
     read computed styles inside this on every camera frame and
     every drag move, which forced style/layout work in the
     middle of the pan — the main source of the clunk. Resize
     and phone/laptop switches clear the cache (below). */
  function leftYawLimit(){
    if (cachedLeftYaw === null) cachedLeftYaw = measureLeftYawLimit();
    return cachedLeftYaw;
  }
  function viewYaw(v){
    return v === 0 ? -leftYawLimit() : (v === 2 ? RIGHT_VIEW_YAW : 0);
  }
  /* Yaw boundaries for the rendered camera. Free looking stops
     at the third tile on the left; the fridge close-up (and its
     step back) may still use its deeper square-on angle. */
  /* One bounds object, refilled in place: no fresh object and
     no style read per frame. */
  var yawBoundBox = {min:-5.5, max:5.5};
  function yawBounds(){
    if (isPhone()) { yawBoundBox.min = -5.5; yawBoundBox.max = 5.5; }
    else {
      /* Class check included: the framing probe measures the
         fridge-open pose before panelOpen is set, and the yaw
         clamp must let it reach the square-on angle or the
         solved framing lands off-centre. */
      var fridgeClose = panelOpen === 'fridge' ||
        stage.classList.contains('fridge-open');
      yawBoundBox.min = fridgeClose ? FRIDGE_YAW - 4 : -leftYawLimit();
      yawBoundBox.max = MAX_YAW;
    }
    return yawBoundBox;
  }
  function clampYaw(yaw){
    var b = yawBounds();
    return Math.max(b.min, Math.min(b.max, yaw));
  }
  /* Dragging past a boundary meets resistance instead of a
     wall: the target eases a little past the stop (never the
     rendered view, which clampYaw holds at the third tile /
     room wall), so your hand feels the edge give, and letting
     go settles back onto the stop. */
  function softClampYaw(yaw){
    var b = yawBounds();
    if (yaw < b.min) return b.min - 2.4 * (1 - Math.exp((yaw - b.min) / 8));
    if (yaw > b.max) return b.max + 2.4 * (1 - Math.exp((b.max - yaw) / 8));
    return yaw;
  }
  /* Screen size changed: forget the measured left stop. The
     next look re-measures once. Debounced so a resize drag or
     rotation does not re-measure on every intermediate size;
     the resize handler in 12-order-tv.js re-aims the left view
     just after this runs. */
  var limitRefreshTimer = null;
  function refreshCameraLimits(){
    clearTimeout(limitRefreshTimer);
    limitRefreshTimer = setTimeout(function(){
      cachedLeftYaw = null;
      cachedPerspPx = null;
      leftYawLimit();
      wakeCamera();
    }, 120);
  }
  window.addEventListener('resize', refreshCameraLimits);
  phoneMq.addEventListener('change', function(e){
    phoneNow = e.matches;
    cachedLeftYaw = null;
    cachedPerspPx = null;
    leftYawLimit();
  });
  function syncPhoneHint(){
    document.querySelector('.look-hint').textContent = isPhone()
      ? 'Tap a menu · TV to order'
      : 'Drag to look · tap a menu · tap the TV to walk closer';
    /* On a laptop the drinks live in the fridge, not in Menu 2;
       on the phone there is no fridge, so they stay in the menu. */
    var stand2 = document.querySelector('.stand.s2');
    if (stand2) stand2.setAttribute('aria-label', isPhone()
      ? 'Menu 2, rice, chowmein, salads and drinks — tap and it comes to you'
      : 'Menu 2, rice, chowmein and salads — drinks are in the fridge — tap and it comes to you');
  }
  syncPhoneHint();
  var reducedMotionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
  var reducedMotion = reducedMotionMq.matches;
  reducedMotionMq.addEventListener('change', function(e){
    reducedMotion = e.matches;
    wakeCamera();
  });

  /* zoom is the walk-in: 1 standing in the hall, ~2-3.5 with your
     nose near the TV. It scales the whole room around you while
     sx/sy steer the TV to centre and dolly adds real parallax, so
     the counter sweeps past and out of frame as you go — you move
     closer, the TV never leaves the wall, and your anchored table
     is already gone before you get there (see hideTable). */
  var cam       = {yaw:0, dolly:0, sx:0, sy:0, zoom:1};
  var camVel    = {yaw:0, dolly:0, sx:0, sy:0, zoom:0};
  var camTarget = {yaw:0, dolly:0, sx:0, sy:0, zoom:1};
  /* TV approach/retreat is not a timed, locked travel. It is
     the previous demo's spring camera with a new target, so
     Back (or Order/TV while retreating) can reverse it at any
     moment and the current velocity carries through. tvMotion
     only records which way the TV trip is headed and what to
     do once it is effectively there; it never locks Back. */
  var tvMotion = null;

  var shownView = -1;
  function updateViewUI(){
    if (view === shownView) return;   /* drag calls this every pointermove */
    shownView = view;
    viewNameEl.textContent = viewNames[view];
    dots.forEach(function(d,i){ d.classList.toggle('on', i === view); });
    lookLeft.disabled = view === 0;
    lookRight.disabled = view === 2;
    /* Side views teach the way home: tap the edge you came
       from. Centre keeps the original hint (the phone keeps
       its own, from syncPhoneHint). */
    if (!isPhone()) {
      document.querySelector('.look-hint').textContent =
        view === 0 ? 'Tap the right edge to return to the counter · drag to look' :
        view === 2 ? 'Tap the left edge to return to the counter · drag to look' :
        'Drag to look · tap a menu · tap the TV to walk closer';
    }
  }
  function resetCamera(){
    camTarget.yaw = viewYaw(view);
    camTarget.dolly = 0;
    camTarget.sx = 0; camTarget.sy = 0; camTarget.zoom = 1;
  }
  /* Phone menu travel: the hall must sit perfectly still
     behind the one moving card, wherever your head happens
     to be turned. Freeze the camera in its current pose — no
     spring home, no pan ghosting under the card — and let the
     card do all the travelling. (The TV does the opposite:
     the camera itself springs toward it, below.) */
  function freezeCamera(){
    camTarget.yaw = cam.yaw; camTarget.dolly = cam.dolly;
    camTarget.sx = cam.sx; camTarget.sy = cam.sy; camTarget.zoom = cam.zoom;
    camVel.yaw = camVel.dolly = camVel.sx = camVel.sy = camVel.zoom = 0;
    slowReturn = false;
    fluidReturn = false;
    cancelSideHold();
  }
  /* Middle is home. Landing on a side view starts a 1.3-second
     hold, then a slow pan back to centre. Touching anything —
     dragging, opening a menu or the TV, leaving to the cover —
     cancels the hold; an arrow back to centre starts the same
     slow pan immediately instead of waiting. */
  var sideHoldTimer = null, slowReturn = false;
  /* fluidReturn is the quicker, eased trip home: an edge tap,
     an arrow back to centre, or stepping out of the fridge.
     slowReturn stays the idle drift home after a side hold. */
  var fluidReturn = false;
  function cancelSideHold(){
    if (sideHoldTimer) { clearTimeout(sideHoldTimer); sideHoldTimer = null; }
  }
  function startSlowReturn(){
    cancelSideHold();
    view = 1;
    updateViewUI();
    fluidReturn = false;
    slowReturn = true;
    resetCamera();               /* yaw target 0, panned to slowly */
    wakeCamera();
    if (document.activeElement && document.activeElement.id === 'fridgeApproach') {
      var stand = document.querySelector('.stand.s1');
      if (stand) stand.focus({preventScroll:true});
    }
  }
  /* Straight back to the counter in one eased motion. Used by
     the directional edge tap and the arrows; never while a
     panel owns the camera. */
  function recenterCamera(){
    if (panelOpen || tvMotion) return;
    cancelSideHold();
    view = 1;
    updateViewUI();
    slowReturn = false;
    fluidReturn = true;
    resetCamera();               /* yaw target 0, eased to by tick */
    wakeCamera();
  }
  function scheduleSideReturn(delay){
    cancelSideHold();
    if (!inside || panelOpen || tvMotion || Math.abs(camTarget.yaw) < 1) return;
    sideHoldTimer = setTimeout(function(){
      sideHoldTimer = null;
      if (!inside || coverMoving || panelOpen || drag || animating) return;
      startSlowReturn();
    }, delay || 1300);   /* 1.3 seconds held once you are there */
  }
  function setView(v){
    if (tvMotion) return;   /* TV springs own the camera until they land */
    var prev = view;
    view = isPhone() ? 1 : Math.max(0, Math.min(2, v));
    updateViewUI();
    if (!panelOpen) {
      if (view !== 1) {
        slowReturn = false;
        fluidReturn = false;
        resetCamera();
        scheduleSideReturn(2100);   /* travel there, hold 1.3 seconds */
      } else {
        cancelSideHold();
        slowReturn = false;
        if (prev !== 1) fluidReturn = true;   /* arrow home: eased pan */
        resetCamera();
      }
    }
    wakeCamera();
  }
  function nearestView(yaw){
    var d0 = Math.abs(viewYaw(0) - yaw);
    var d1 = Math.abs(yaw);
    var d2 = Math.abs(RIGHT_VIEW_YAW - yaw);
    return d0 <= d1 && d0 <= d2 ? 0 : (d2 < d1 ? 2 : 1);
  }
  lookLeft.addEventListener('click', function(){ if (!panelOpen) setView(view - 1); });
  lookRight.addEventListener('click', function(){
    /* At the open fridge, the right arrow closes it and returns
       you to centre instead of doing nothing. */
    if (panelOpen === 'fridge') { closeFridge(null, true); return; }
    if (!panelOpen) setView(view + 1);
  });

  /* Drag to look vs tap the TV / a menu / the fridge: one gesture
     state machine owns both, so they can never fight.
     - One pointer at a time (tracked by pointerId); a second
       finger or palm can neither hijack nor end the gesture.
     - Only sideways movement counts. A tap whose finger slides
       up or down a little is still a tap — the room never moves
       vertically, so vertical slide must not swallow the tap.
     - One drag-vs-tap threshold for everything, 9px sideways:
       inside it the gesture is still a tap and the room does
       not move at all, so the camera is exactly where it was
       when the tap fires.
     - Past 9px it is a room drag, wherever it started — on the
       TV, a menu, the fridge, the booth,
       the About frame or the edge tap zone alike: the room
       turns from the dead-zone edge (no jump), and the click
       that follows the release is consumed exactly once, so
       dragging to turn can never fire the thing under your
       finger. No short timer that a slow phone can outrun, and
       the next pointerdown clears any stale suppression. */
  var drag = null, suppressClick = false, suppressTimer = null;
  function clearSuppress(){
    suppressClick = false;
    if (suppressTimer) { clearTimeout(suppressTimer); suppressTimer = null; }
  }
  function cancelDrag(){
    drag = null;
    scene.classList.remove('dragging');
  }
  scene.addEventListener('pointerdown', function(e){
    if (!inside || coverMoving || panelOpen || drag) return;
    /* Mid-retreat from the TV, only a tap on the TV itself may
       interrupt — reversing straight back in. A drag, menu or
       fridge tap must not fight the springs or freeze the room
       half-zoomed; they work again the moment it lands. */
    if (tvMotion && !(e.target.closest && e.target.closest('.tv'))) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    clearSuppress();
    cancelSideHold();            /* your hand is on the room now */
    slowReturn = false;
    fluidReturn = false;
    drag = {
      id:e.pointerId, x:e.clientX,
      yaw:camTarget.yaw,
      /* .pos (booth) and the About frames opt in too:
         same tap handling as
         TV/menu/fridge, and the same 9px drag threshold
         protecting them from a turn-drag. */
      el:(e.target.closest && e.target.closest(
        '.tv,.stand,.fridge,.pos,.about-frame-btn')) || null,
      moved:false, deadZone:0, vel:0,
      lastYaw:camTarget.yaw, lastT:performance.now()
    };
    drag.interactive = !!drag.el;
  }, {passive:true});
  window.addEventListener('pointermove', function(e){
    if (!drag || e.pointerId !== drag.id || panelOpen || tvMotion) return;
    var dx = e.clientX - drag.x;
    var threshold = 9;           /* drag-vs-tap, everywhere */
    if (!drag.moved) {
      if (Math.abs(dx) <= threshold) return;   /* still a tap, so far */
      drag.moved = true;
      drag.deadZone = dx > 0 ? threshold : -threshold;
      drag.lastYaw = drag.yaw;
      drag.lastT = performance.now();
      scene.classList.add('dragging');
    }
    var yaw = drag.yaw - (dx - drag.deadZone) * (isPhone() ? 0.045 : 0.11);
    /* Soft boundary: left eases at the third tile, right at the
       room's wall, however far you keep dragging. The rendered
       view itself never passes the stop (see renderCam). */
    yaw = softClampYaw(yaw);
    camTarget.yaw = yaw;
    /* Velocity sampled against real elapsed time, so the fling
       feels the same at 60Hz and 120Hz and on touch or mouse:
       a short exponential average, capped so a flick can never
       slam the room into its wall. */
    var now = performance.now(), dt = Math.max(1, now - drag.lastT) / 1000;
    var instVel = (yaw - drag.lastYaw) / dt;
    drag.vel += (instVel - drag.vel) * (1 - Math.exp(-dt * 14));
    drag.vel = Math.max(-60, Math.min(60, drag.vel));
    drag.lastYaw = yaw; drag.lastT = now;
    view = nearestView(yaw);
    updateViewUI();
    wakeCamera();
  }, {passive:true});
  function endDrag(e){
    if (!drag || (e && e.pointerId !== undefined && e.pointerId !== drag.id)) return;
    var wasDrag = drag.moved, vel = drag.vel, tappedEl = drag.el;
    var cancelled = !!(e && e.type === 'pointercancel');
    cancelDrag();
    if (!wasDrag) {
      /* A plain tap. Activate what was tapped right here, on
         release: if the finger rolled off the TV's edge before
         lifting, the browser aims the following click at a common
         ancestor instead of the TV and the tap would vanish.
         A 32px margin around the element forgives that roll;
         the real click that follows is then consumed once. */
      if (tappedEl && !cancelled && e) {
        var r = tappedEl.getBoundingClientRect();
        if (e.clientX >= r.left - 32 && e.clientX <= r.right + 32 &&
            e.clientY >= r.top - 32 && e.clientY <= r.bottom + 32) {
          var onLink = tappedEl.tagName === 'A' &&
            e.clientX >= r.left && e.clientX <= r.right &&
            e.clientY >= r.top && e.clientY <= r.bottom;
          if (!onLink) {
            tappedEl.click();
            suppressClick = true;
            if (suppressTimer) clearTimeout(suppressTimer);
            suppressTimer = setTimeout(clearSuppress, 600);
          }
        }
      }
      /* Directional tap to recenter: only while turned to a
         side, and only on the bare edge you came from — facing
         right, the left edge; facing left, the right edge.
         Facing the counter it does nothing, and a tap that
         landed on the TV/fridge/booth/About frame above
         always wins over the edge zone. */
      if (!tappedEl && !cancelled && e && !panelOpen && !tvMotion) {
        var edge = Math.max(64, Math.min(140, window.innerWidth * 0.16));
        var sideYaw = isPhone() ? 2.5 : 6;
        if ((cam.yaw > sideYaw && e.clientX <= edge) ||
            (cam.yaw < -sideYaw &&
             e.clientX >= window.innerWidth - edge)) {
          recenterCamera();
          return;
        }
      }
      /* Whatever opened cancels this hold itself; a tap on bare
         room at a side view re-arms it, so you are never left
         stuck facing the fridge. */
      scheduleSideReturn();
      return;
    }
    suppressClick = true;
    if (suppressTimer) clearTimeout(suppressTimer);
    suppressTimer = setTimeout(clearSuppress, 600);
    if (panelOpen) return;   /* the TV/menu owns the camera now */
    /* Fling, then settle: snap gently if a view is near, else stay
       at the free angle you left your head at. A cancelled
       gesture (browser took it over) never flings. */
    /* Gentle inertia: the head carries a little past release,
       then eases to rest — never a hard throw. Reduced motion
       gets no fling at all. */
    var fling = (cancelled || reducedMotion) ? 0 :
      Math.max(-38, Math.min(38, vel)) * 0.34;
    var target = clampYaw(camTarget.yaw + fling);
    if (isPhone()) target = 0;               /* settle back facing the counter */
    else {
      var near = nearestView(target);
      if (Math.abs(viewYaw(near) - target) < 7.5) target = viewYaw(near);
    }
    camTarget.yaw = target;
    view = nearestView(target);
    updateViewUI();
    scheduleSideReturn(1700);    /* settle, hold 1.3 seconds, pan home */
  }
  window.addEventListener('pointerup', endDrag, {passive:true});
  window.addEventListener('pointercancel', endDrag, {passive:true});
  scene.addEventListener('click', function(e){
    if (suppressClick) {
      clearSuppress();
      e.preventDefault(); e.stopPropagation();
    }
  }, true);

  /* Spring integrator + render. The loop sleeps once the camera
     has settled (and pauses in a hidden tab); any interaction
     wakes it. Idle sway fades out a few seconds after the last
     touch so a still hall costs no frames. */
  var lastT = performance.now();
  var rafId = null, lastActivity = performance.now();
  var lastRoomTransform = '', lastTableTransform = '', lastPhoneMode = null;
  var lastCounterDepth = '', lastTableDepth = '';
  function renderCam(sway){
    var yawShown = clampYaw(cam.yaw + sway);
    /* Yaw around the camera, not around the room. The scene's
       perspective puts your eye --persp in front of the screen
       plane, so translateZ(--persp) rotateY translateZ(-(--persp))
       turns the anchored room about the vertical axis through
       your head: directions sweep evenly, near objects parallax
       past far ones and out of frame, and nothing translates
       sideways as a whole. (Rotating about the room's own centre
       orbited the hall around a point in front of you — the
       fridge stayed glued to the frame edge and the side walls
       swung their near ends into view, ending in black.)
       rotateY only: no pitch, no roll, ever. sx/sy exist solely
       to steer the TV/fridge to centre during the walk-up, and
       at yaw 0 the sandwich is the identity, so their measured
       framing probes solve exactly as before. */
    /* Phone: the room is flat (10-motion-phone-paint.css), so the camera is
       one plain 2D transform — pan for the head turn, shift and
       scale for the TV walk-up. No rotateY, no dolly, nothing
       for the GPU to tear into strips. frameTV's probes solve
       against this exactly as they did against the 3D pose. */
    var perspZ = cachedPerspPx ? cachedPerspPx + 'px' : 'var(--persp)';
    var perspBack = cachedPerspPx ? (-cachedPerspPx) + 'px'
                                  : 'calc(var(--persp) * -1)';
    var transform = isPhone()
      ? 'translate3d(' + (cam.sx - yawShown * 1.15).toFixed(2) + 'vmin,' +
          cam.sy.toFixed(2) + 'vmin,0)' +
        ' scale(' + cam.zoom.toFixed(4) + ')'
      : 'translate3d(' + cam.sx.toFixed(2) + 'vmin,' + cam.sy.toFixed(2) + 'vmin,' +
          cam.dolly.toFixed(2) + 'vmin)' +
        ' scale(' + cam.zoom.toFixed(4) + ')' +
        ' translateZ(' + perspZ + ')' +
        ' rotateY(' + yawShown.toFixed(2) + 'deg)' +
        ' translateZ(' + perspBack + ')';
    /* Phone: ONE transform on the scene (walls + shell + table
       together). Writing the same pose to two room layers made
       the phone composite both at scale every frame of the TV
       walk-up — the tearing/ghost tiles in the video. Laptop
       keeps the two 3D room layers. Switching modes clears the
       other mode's transforms so nothing is left doubled. */
    var phone = isPhone();
    if (phone !== lastPhoneMode) {
      lastPhoneMode = phone;
      lastRoomTransform = ''; lastTableTransform = '';
      lastCounterDepth = ''; lastTableDepth = '';
      scene.style.transform = '';
      rooms[0].style.transform = '';
      if (tableRoom) tableRoom.style.transform = '';
      if (counterEl) counterEl.style.transform = '';
      if (fgTableEl) fgTableEl.style.transform = '';
    }
    /* Same pose as last frame: write nothing. Laptop: the
       table layer takes the exact same camera pose as the
       walls/floor layer. The table's own translateZ (02) puts
       its base at one point on the floor in front of the
       counter, so yawing both layers around your head leaves
       the table standing on that floor point: turn right and
       it sweeps left across the floorboards — faster than the
       counter behind it, because it is nearer — and far
       enough right it leaves the frame altogether, like a
       real table you have turned away from. It is never
       screen-fixed and never carried with your view. */
    if (transform !== lastRoomTransform) {
      lastRoomTransform = transform;
      if (phone) scene.style.transform = transform;
      else {
        rooms[0].style.transform = transform;
        if (tableRoom) {
          lastTableTransform = transform;
          tableRoom.style.transform = transform;
        }
      }
    }
    /* Phone depth cue, transform-only: the flat room scales as
       one layer, so the nearer counter and nearest table get a
       small extra drift/scale against the back wall as zoom
       rises — the previous room's parallax, without restoring
       its preserve-3d planes. Both layers are promoted once
       the cover settles (10-motion-phone-paint.css), never toggled during
       the approach, and the zoom drift returns to exactly no
       offset at zoom 1 (menu landings measure the tabletop
       rect itself, wherever the pan has carried it).
       The table stands on the floor, nearest of all: the
       scene transform above pans everything by
       -yawShown * 1.15vmin as you turn your head, and the
       table adds its own extra shift the same way
       (-yawShown * 1.85vmin on screen; divided by zoom here
       because it sits inside the scaled scene). Net, it
       sweeps across the floor about 2.6x as fast as the
       counter and floorboards behind it — the same strong
       near-object parallax the laptop's anchored floor point
       gives, so the table plainly stays planted on its spot
       while your view turns past it, instead of travelling
       with the pan like part of the backdrop.
       It is not screen-fixed and not carried with the view:
       turn right and the table (About flyer riding on it)
       slides left over the floorboards, turn back and it
       returns to centre. The walk-up depth drift/scale
       below still applies on top, while it fades out. */
    if (phone && counterEl && fgTableEl) {
      var depth = Math.max(0, Math.min(2.2, cam.zoom - 1));
      var counterDepth = depth < 0.001 ? '' :
        'translate3d(0,' + (depth * 0.55).toFixed(3) +
          'vmin,0) scale(' + (1 + depth * 0.018).toFixed(4) + ')';
      var tableParallax = -yawShown * 1.85 / cam.zoom;
      var tableDepth = (depth < 0.001 && Math.abs(tableParallax) < 0.001) ? '' :
        'translateX(-50%) translate3d(' + tableParallax.toFixed(3) + 'vmin,' +
          (depth * 2.1).toFixed(3) + 'vmin,0) scale(' +
          (1 + depth * 0.055).toFixed(4) + ')';
      if (counterDepth !== lastCounterDepth) {
        lastCounterDepth = counterDepth;
        counterEl.style.transform = counterDepth;
      }
      if (tableDepth !== lastTableDepth) {
        lastTableDepth = tableDepth;
        fgTableEl.style.transform = tableDepth;
      }
    }
    /* Walking up to the TV/fridge/booth still fades the table
       out as you leave it behind (hideTable); the camera pose
       above is what carries it across the floor meanwhile. */
  }
  /* "Settled" is a sub-pixel remainder: tick snaps it to the
     target and sleeps, rather than repainting the room
     through the springs' long invisible tail. */
  function camSettled(){
    return Math.abs(camTarget.yaw - cam.yaw) < 0.03 && Math.abs(camVel.yaw) < 0.08 &&
      Math.abs(camTarget.dolly - cam.dolly) < 0.03 && Math.abs(camVel.dolly) < 0.08 &&
      Math.abs(camTarget.sx - cam.sx) < 0.03 && Math.abs(camVel.sx) < 0.08 &&
      Math.abs(camTarget.sy - cam.sy) < 0.03 && Math.abs(camVel.sy) < 0.08 &&
      Math.abs(camTarget.zoom - cam.zoom) < 0.0015 && Math.abs(camVel.zoom) < 0.006;
  }
  /* "Arrived" for the TV trip is looser than camSettled: the
     springs' last invisible tail must not keep menus/drag
     locked out, but position and velocity both have to be
     small so a fast pass through the target never counts. */
  function tvMotionNearTarget(){
    return Math.abs(camTarget.yaw - cam.yaw) < 0.08 && Math.abs(camVel.yaw) < 0.25 &&
      Math.abs(camTarget.dolly - cam.dolly) < 0.08 && Math.abs(camVel.dolly) < 0.35 &&
      Math.abs(camTarget.sx - cam.sx) < 0.08 && Math.abs(camVel.sx) < 0.35 &&
      Math.abs(camTarget.sy - cam.sy) < 0.08 && Math.abs(camVel.sy) < 0.35 &&
      Math.abs(camTarget.zoom - cam.zoom) < 0.004 && Math.abs(camVel.zoom) < 0.025;
  }
  function beginTVMotion(mode, done){
    tvMotion = {mode:mode, done:done || null};
  }
  function cancelTVMotion(){
    tvMotion = null;
  }
  /* The paint budget is CONSTANT, phone and laptop alike
     (10-motion-phone-paint.css): blend grain, backdrop blur, drop-shadow
     filters and breathing halos are off at rest and in motion.
     The old .camera-moving toggle parked them only while the
     camera travelled, so every TV walk-up began and ended with
     a full-room repaint — the hitch and the ghosted double
     order text while the new raster caught up. Nothing about
     the room's paint may change between the first and last
     frame of a trip; travel is transform-only. */
  function snapCamToTarget(){
    cam.yaw = camTarget.yaw; cam.dolly = camTarget.dolly;
    cam.sx = camTarget.sx; cam.sy = camTarget.sy; cam.zoom = camTarget.zoom;
    camVel.yaw = camVel.dolly = camVel.sx = camVel.sy = camVel.zoom = 0;
  }
  function tick(t){
    rafId = null;
    if (document.hidden) return;               /* paused; visibilitychange wakes */
    /* Real elapsed time, substepped. The old dt cap (33ms)
       made a dropped frame slow the whole trip down — at
       20fps the walk-up ran in slow motion and stuttered.
       Now a long frame integrates the full interval in
       <=1/120s steps, so the trip takes the same wall-clock
       time however the frames land, and the springs stay
       stable at any step size. */
    var dt = Math.min(0.05, Math.max(0.001, (t - lastT) / 1000));
    lastT = t;
    if (reducedMotion) {
      snapCamToTarget();
    } else {
      /* Laptop TV/fridge travel is critically damped: the
         screen grows straight to its framed size and stops.
         The old under-damped springs overshot — the TV grew
         past its frame, shrank back, and the order text
         doubled against itself on the way. Head turns keep
         the previous demo's softer spring; the phone keeps
         its ported motion untouched. Reversing mid-flight
         still keeps every axis's velocity. */
      var walkUp = !isPhone() &&
        (tvMotion || panelOpen === 'order' || panelOpen === 'fridge' || panelOpen === 'booth');
      /* Drag follow is a touch loose (the room trails your hand
         and catches up), free turns settle near-critically with
         barely any overshoot, and the trip home eases in. */
      var yawStiff = drag ? 92 : (slowReturn ? 6 :
        (walkUp ? 72 : (fluidReturn ? 30 : 48)));
      var yawDamp = drag ? 17.5 : (slowReturn ? 4.4 :
        (walkUp ? 17 : (fluidReturn ? 10.6 : 12.8)));
      var shiftStiff = walkUp ? 64 : 50, shiftDamp = walkUp ? 16 : 12;
      var zoomStiff = walkUp ? 46 : 34, zoomDamp = walkUp ? 13.6 : 10.5;
      var steps = Math.max(1, Math.ceil(dt / (1 / 120)));
      var h = dt / steps;
      for (var i = 0; i < steps; i++) {
        camVel.yaw += ((camTarget.yaw - cam.yaw) * yawStiff - camVel.yaw * yawDamp) * h;
        cam.yaw += camVel.yaw * h;
        camVel.dolly += ((camTarget.dolly - cam.dolly) * shiftStiff - camVel.dolly * shiftDamp) * h;
        cam.dolly += camVel.dolly * h;
        camVel.sx += ((camTarget.sx - cam.sx) * shiftStiff - camVel.sx * shiftDamp) * h;
        cam.sx += camVel.sx * h;
        camVel.sy += ((camTarget.sy - cam.sy) * shiftStiff - camVel.sy * shiftDamp) * h;
        cam.sy += camVel.sy * h;
        camVel.zoom += ((camTarget.zoom - cam.zoom) * zoomStiff -
                        camVel.zoom * zoomDamp) * h;
        cam.zoom += camVel.zoom * h;
      }
    }
    /* Boundary, enforced on the rendered camera itself: a spring
       overshoot hits the wall and stops instead of passing it. */
    var bounds = yawBounds();
    /* Soft landing on the boundary: a fling or spring overshoot
       meets the stop and eases back off it instead of stopping
       dead. While your hand is dragging past it, the target's
       resistance (softClampYaw) does the work, so no rebound. */
    if (cam.yaw > bounds.max) {
      cam.yaw = bounds.max;
      if (camVel.yaw > 0) camVel.yaw = drag ? 0 : -camVel.yaw * 0.16;
    }
    if (cam.yaw < bounds.min) {
      cam.yaw = bounds.min;
      if (camVel.yaw < 0) camVel.yaw = drag ? 0 : -camVel.yaw * 0.16;
    }
    if (slowReturn && Math.abs(cam.yaw) < 0.4 && Math.abs(camVel.yaw) < 0.8)
      slowReturn = false;        /* home again */
    if (fluidReturn && Math.abs(cam.yaw) < 0.4 && Math.abs(camVel.yaw) < 0.8)
      fluidReturn = false;       /* home again */
    /* No idle sway: it kept the whole 3D room repainting for
       seconds after every touch and shimmered the TV text.
       A still hall costs no frames. */
    /* Land cleanly instead of trailing: once a TV trip is
       effectively there, snap the last invisible fraction and
       stop — the old exponential tail kept re-rasterising the
       room at full zoom for seconds after arrival. Same for
       any settled camera: snap, render once, sleep. */
    var tvLanded = !!(tvMotion && tvMotionNearTarget());
    if (tvLanded || (!drag && camSettled())) snapCamToTarget();
    var settled = camSettled();
    renderCam(0);
    /* The booth screen has no clock of its own: its expansion
       is projected from this same spring pose, in this same
       frame, before any landed callback can focus or chain. */
    if (typeof syncBoothMotion === 'function') syncBoothMotion();
    if (tvLanded) {
      var tvDone = tvMotion.done;
      tvMotion = null;             /* landed: hall controls live again */
      if (tvDone) tvDone();
    }
    if ((drag || !settled) && rafId === null) {
      rafId = requestAnimationFrame(tick);
    }
    /* else: settled — sleep until wakeCamera() */
  }
  wakeCamera = function(){
    /* On the cover there is nothing to animate: the curtain
       moves, the room behind it must not burn frames. */
    if (!inside) return;
    lastActivity = performance.now();
    if (rafId === null && !document.hidden) {
      lastT = performance.now();
      rafId = requestAnimationFrame(tick);
    }
  };
  document.addEventListener('visibilitychange', function(){
    if (!document.hidden) wakeCamera();
  });
  renderCam(0);   /* one still pose behind the cover, then sleep */
