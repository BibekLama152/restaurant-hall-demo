/* ============================================================
   01-page-elements.js
   In simple words: Grabs the main page elements and clones the cover into the right curtain half.
   Careful: Runs first; later files use these element names.
   Classic scripts, loaded in number order from index.html.
   They share one global scope (no modules), so a name declared
   in an earlier file is available in later files. Do not
   reorder the <script> tags.
   ============================================================ */
"use strict";

var stage = document.getElementById('stage');
  /* The camera yaws the room around where you stand. The table
     layer is grabbed separately below, but renderCam gives it
     the exact same camera pose as the walls/floor: the table
     stands on one floor point and sweeps across the boards as
     you turn, never carried with your view. */
  var rooms = [document.getElementById('roomWalls')];
  var tableRoom = document.querySelector('.table-room');
  var counterEl = document.querySelector('.counter');
  var fgTableEl = document.querySelector('.fg-table');
  var scene = document.getElementById('scene');
  var halfRight = document.getElementById('halfRight');
  var halfLeft = document.getElementById('halfLeft');
  var hallEl = document.getElementById('hall');
  var coverContent = document.getElementById('coverContent');

  /* Clone the cover into the right curtain half so the split lines up.
     The clone is decorative: no second tab stop, no duplicate ids.
     SVG gradient ids get renamed so both halves render. */
  var clone = coverContent.cloneNode(true);
  clone.removeAttribute('id');
  clone.querySelectorAll('[id]').forEach(function(el){
    var old = el.getAttribute('id');
    el.setAttribute('id', old + '-r');
    /* Any attribute may point at the renamed id — fill, stroke,
       clip-path, mask, filter, href — rewrite them all. */
    clone.querySelectorAll('*').forEach(function(ref){
      Array.prototype.forEach.call(ref.attributes || [], function(attr){
        if (attr.value.indexOf('url(#' + old + ')') !== -1)
          ref.setAttribute(attr.name, attr.value.split('url(#' + old + ')').join('url(#' + old + '-r)'));
        else if (attr.value === '#' + old)
          ref.setAttribute(attr.name, '#' + old + '-r');
      });
    });
  });
  clone.querySelectorAll('button').forEach(function(el){ el.tabIndex = -1; });
  clone.querySelectorAll('h1').forEach(function(el){ el.remove(); });
  halfRight.appendChild(clone);
