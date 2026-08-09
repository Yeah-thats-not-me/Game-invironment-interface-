// Studio — lightweight canvas "walk around" interface.
// No dependencies, no build step. Falls back to fallback.html if canvas
// isn't supported.
(function () {
  "use strict";

  var canvas = document.getElementById("gameCanvas");
  if (!canvas || !canvas.getContext) {
    window.location.replace("fallback.html");
    return;
  }
  var ctx = canvas.getContext("2d");
  if (!ctx) {
    window.location.replace("fallback.html");
    return;
  }

  // ---------------------------------------------------------------
  // World setup — the room's own aspect ratio adapts to the screen's,
  // so a tall phone gets a tall room and a wide monitor gets a wide
  // room, instead of one fixed shape letterboxed into everything.
  // ---------------------------------------------------------------
  var WORLD_W = 1000; // logical width stays constant
  var WORLD_H = 720;  // recomputed on resize to match screen aspect
  var scale = 1, offsetX = 0, offsetY = 0;
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var ROOM_PAD = 60;
  var bounds = { left: 0, right: 0, top: 0, bottom: 0 };
  var firstResize = true;

  // Stations & player are laid out as fractions (0..1) of the room's
  // play area, then converted to world pixels on every resize.
  var stations = [
    {
      id: "work", label: "Work", href: "work.html",
      fx: 0.22, fy: 0.34, color: "#ff8c5a", shape: "work"
    },
    {
      id: "words", label: "Words", href: "words.html",
      fx: 0.5, fy: 0.62, color: "#5ad1c9", shape: "words"
    },
    {
      id: "contact", label: "Contact", href: "contact.html",
      fx: 0.78, fy: 0.34, color: "#c9a6ff", shape: "contact"
    }
  ];
  var playerStart = { fx: 0.5, fy: 0.86 };
  var STATION_R_FRAC = 0.075;
  var INTERACT_R_FRAC = 0.13;
  var INTERACT_RADIUS = 105;

  // ---------------------------------------------------------------
  // Player
  // ---------------------------------------------------------------
  var player = {
    x: 500, y: 660, r: 16,
    vx: 0, vy: 0,
    speed: 300,
    facing: 1,
    bob: 0
  };
  var target = null; // {x,y} tap-to-move destination
  var keys = {};
  var activeStation = null;
  var leaving = false;

  function layout() {
    var w = window.innerWidth;
    var h = window.innerHeight;
    var aspect = clamp(w / h, 0.55, 1.75);
    WORLD_H = Math.round(WORLD_W / aspect);

    bounds = {
      left: ROOM_PAD, right: WORLD_W - ROOM_PAD,
      top: ROOM_PAD, bottom: WORLD_H - ROOM_PAD
    };

    var minSpan = Math.min(bounds.right - bounds.left, bounds.bottom - bounds.top);
    var r = minSpan * STATION_R_FRAC;
    INTERACT_RADIUS = minSpan * INTERACT_R_FRAC;

    stations.forEach(function (s) {
      s.x = lerp(bounds.left, bounds.right, s.fx);
      s.y = lerp(bounds.top, bounds.bottom, s.fy);
      s.r = r;
    });

    if (firstResize) {
      player.x = lerp(bounds.left, bounds.right, playerStart.fx);
      player.y = lerp(bounds.top, bounds.bottom, playerStart.fy);
      firstResize = false;
    } else {
      player.x = clamp(player.x, bounds.left, bounds.right);
      player.y = clamp(player.y, bounds.top, bounds.bottom);
    }
    if (target) {
      target.x = clamp(target.x, bounds.left, bounds.right);
      target.y = clamp(target.y, bounds.top, bounds.bottom);
    }
  }

  function resize() {
    var w = window.innerWidth;
    var h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";

    layout();

    scale = Math.min(w / WORLD_W, h / WORLD_H);
    offsetX = (w - WORLD_W * scale) / 2;
    offsetY = (h - WORLD_H * scale) / 2;
  }
  window.addEventListener("resize", resize);
  window.addEventListener("orientationchange", resize);
  resize();

  function screenToWorld(sx, sy) {
    return {
      x: (sx - offsetX) / scale,
      y: (sy - offsetY) / scale
    };
  }

  // ---------------------------------------------------------------
  // Input — keyboard
  // ---------------------------------------------------------------
  window.addEventListener("keydown", function (e) {
    if (leaving) return;
    var k = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].indexOf(k) !== -1) {
      keys[k] = true;
      target = null; // keyboard cancels tap-to-move
      dismissIntro();
      e.preventDefault();
    } else if (k === "enter" || k === " ") {
      if (activeStation) { go(activeStation); }
      e.preventDefault();
    }
  });
  window.addEventListener("keyup", function (e) {
    keys[e.key.toLowerCase()] = false;
  });

  // ---------------------------------------------------------------
  // Input — pointer (mouse + touch + pen, unified)
  // ---------------------------------------------------------------
  canvas.addEventListener("pointerdown", function (e) {
    if (leaving) return;
    dismissIntro();
    var p = screenToWorld(e.clientX, e.clientY);

    // Tapping directly on a station: if already in range, enter it;
    // otherwise walk toward it.
    var station = stationAt(p.x, p.y);
    if (station) {
      var d = dist(player.x, player.y, station.x, station.y);
      if (d <= INTERACT_RADIUS) {
        go(station);
        return;
      }
      target = { x: station.x, y: station.y + station.r * 0.6 };
      return;
    }

    target = { x: clamp(p.x, bounds.left, bounds.right), y: clamp(p.y, bounds.top, bounds.bottom) };
  });

  function stationAt(x, y) {
    for (var i = 0; i < stations.length; i++) {
      if (dist(x, y, stations[i].x, stations[i].y) <= stations[i].r) return stations[i];
    }
    return null;
  }

  // ---------------------------------------------------------------
  // Enter button
  // ---------------------------------------------------------------
  var enterBtn = document.getElementById("enterBtn");
  enterBtn.addEventListener("click", function () {
    if (activeStation) go(activeStation);
  });

  function go(station) {
    if (leaving) return;
    leaving = true;
    canvas.style.transition = "opacity 0.25s ease";
    canvas.style.opacity = "0";
    setTimeout(function () {
      window.location.href = station.href;
    }, 220);
  }

  // ---------------------------------------------------------------
  // Intro overlay (first visit only)
  // ---------------------------------------------------------------
  var introOverlay = document.getElementById("introOverlay");
  var introStart = document.getElementById("introStart");
  var hudHint = document.getElementById("hudHint");
  var seenKey = "studioIntroSeen";
  var introDismissed = false;

  try {
    if (localStorage.getItem(seenKey)) {
      introOverlay.hidden = true;
      introDismissed = true;
    }
  } catch (err) { /* localStorage unavailable — just show intro once */ }

  function dismissIntro() {
    if (introDismissed) return;
    introDismissed = true;
    introOverlay.hidden = true;
    try { localStorage.setItem(seenKey, "1"); } catch (err) {}
  }
  introStart.addEventListener("click", dismissIntro);
  introOverlay.addEventListener("pointerdown", function (e) {
    if (e.target === introOverlay) dismissIntro();
  });

  var hintFaded = false;
  function fadeHintOnce() {
    if (hintFaded) return;
    hintFaded = true;
    setTimeout(function () {
      hudHint.style.opacity = "0.35";
    }, 4500);
  }
  fadeHintOnce();

  // ---------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------
  function dist(x1, y1, x2, y2) { return Math.hypot(x1 - x2, y1 - y2); }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  // ---------------------------------------------------------------
  // Update
  // ---------------------------------------------------------------
  var last = performance.now();

  function update(dt) {
    if (leaving) return;

    var dx = 0, dy = 0;
    if (keys["arrowleft"] || keys["a"]) dx -= 1;
    if (keys["arrowright"] || keys["d"]) dx += 1;
    if (keys["arrowup"] || keys["w"]) dy -= 1;
    if (keys["arrowdown"] || keys["s"]) dy += 1;

    if (dx !== 0 || dy !== 0) {
      var len = Math.hypot(dx, dy) || 1;
      player.vx = (dx / len) * player.speed;
      player.vy = (dy / len) * player.speed;
      target = null;
    } else if (target) {
      var tdx = target.x - player.x;
      var tdy = target.y - player.y;
      var tdist = Math.hypot(tdx, tdy);
      if (tdist < 6) {
        target = null;
        player.vx = 0; player.vy = 0;
      } else {
        player.vx = (tdx / tdist) * player.speed;
        player.vy = (tdy / tdist) * player.speed;
      }
    } else {
      player.vx = 0; player.vy = 0;
    }

    if (player.vx !== 0) player.facing = player.vx > 0 ? 1 : -1;

    player.x = clamp(player.x + player.vx * dt, bounds.left, bounds.right);
    player.y = clamp(player.y + player.vy * dt, bounds.top, bounds.bottom);

    if (player.vx !== 0 || player.vy !== 0) {
      player.bob += dt * 10;
    } else {
      player.bob = lerp(player.bob, Math.round(player.bob / (Math.PI * 2)) * Math.PI * 2, 0.2);
    }

    // proximity
    var nearest = null, nearestD = Infinity;
    for (var i = 0; i < stations.length; i++) {
      var d = dist(player.x, player.y, stations[i].x, stations[i].y);
      if (d <= INTERACT_RADIUS && d < nearestD) { nearest = stations[i]; nearestD = d; }
    }
    activeStation = nearest;
    enterBtn.classList.toggle("visible", !!activeStation);
    enterBtn.textContent = activeStation ? "Enter " + activeStation.label : "Enter";
  }

  // ---------------------------------------------------------------
  // Draw
  // ---------------------------------------------------------------
  function draw() {
    var w = canvas.width, h = canvas.height;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w / dpr, h / dpr);

    // outside-room background
    ctx.fillStyle = "#0c0d13";
    ctx.fillRect(0, 0, w / dpr, h / dpr);

    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    drawRoom();
    stations.forEach(drawStation);
    if (target) drawTargetMarker(target);
    drawPlayer();

    ctx.restore();
  }

  function drawRoom() {
    // floor
    var grd = ctx.createLinearGradient(0, 0, 0, WORLD_H);
    grd.addColorStop(0, "#1a1d29");
    grd.addColorStop(1, "#15171f");
    ctx.fillStyle = grd;
    roundRect(ctx, ROOM_PAD - 20, ROOM_PAD - 20, WORLD_W - (ROOM_PAD - 20) * 2, WORLD_H - (ROOM_PAD - 20) * 2, 28);
    ctx.fill();

    // grid
    ctx.strokeStyle = "rgba(255,255,255,0.035)";
    ctx.lineWidth = 1;
    var step = 40;
    ctx.save();
    ctx.beginPath();
    roundRect(ctx, ROOM_PAD - 20, ROOM_PAD - 20, WORLD_W - (ROOM_PAD - 20) * 2, WORLD_H - (ROOM_PAD - 20) * 2, 28);
    ctx.clip();
    for (var x = ROOM_PAD - 20; x <= WORLD_W - ROOM_PAD + 20; x += step) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, WORLD_H); ctx.stroke();
    }
    for (var y = ROOM_PAD - 20; y <= WORLD_H - ROOM_PAD + 20; y += step) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(WORLD_W, y); ctx.stroke();
    }
    ctx.restore();

    // wall border
    ctx.strokeStyle = "#2c3142";
    ctx.lineWidth = 3;
    roundRect(ctx, ROOM_PAD - 20, ROOM_PAD - 20, WORLD_W - (ROOM_PAD - 20) * 2, WORLD_H - (ROOM_PAD - 20) * 2, 28);
    ctx.stroke();

    // entrance mat
    ctx.fillStyle = "rgba(255,209,102,0.10)";
    roundRect(ctx, WORLD_W / 2 - 70, WORLD_H - ROOM_PAD - 6, 140, 40, 8);
    ctx.fill();
  }

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function drawStation(s) {
    var isActive = activeStation === s;
    var t = performance.now() / 1000;
    var pulse = isActive ? 1 + Math.sin(t * 5) * 0.04 : 1;

    // interaction range ring (subtle, only when active)
    if (isActive) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, INTERACT_RADIUS, 0, Math.PI * 2);
      ctx.strokeStyle = hexAlpha(s.color, 0.25);
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 8]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // floor shadow / base
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + s.r * 0.55, s.r * 0.85 * pulse, s.r * 0.28 * pulse, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fill();

    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.scale(pulse, pulse);
    drawStationIcon(s);
    ctx.restore();

    // label
    ctx.font = "600 20px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = isActive ? "#ffffff" : "#c7cbdb";
    ctx.fillText(s.label, s.x, s.y + s.r + 34);

    if (isActive) {
      ctx.font = "500 13px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
      ctx.fillStyle = hexAlpha(s.color, 0.9);
      ctx.fillText("↵ Enter", s.x, s.y + s.r + 54);
    }
  }

  function drawStationIcon(s) {
    var c = s.color;
    ctx.fillStyle = hexAlpha(c, 0.16);
    ctx.strokeStyle = c;
    ctx.lineWidth = 3;

    if (s.shape === "work") {
      // drafting table: tilted square + circle accent
      ctx.save();
      ctx.rotate(-0.06);
      roundRect(ctx, -s.r * 0.6, -s.r * 0.5, s.r * 1.2, s.r * 0.85, 8);
      ctx.fill(); ctx.stroke();
      ctx.restore();
      ctx.beginPath();
      ctx.arc(s.r * 0.28, -s.r * 0.1, s.r * 0.16, 0, Math.PI * 2);
      ctx.fillStyle = c; ctx.fill();
    } else if (s.shape === "words") {
      // open book
      ctx.beginPath();
      ctx.moveTo(0, -s.r * 0.45);
      ctx.quadraticCurveTo(-s.r * 0.65, -s.r * 0.6, -s.r * 0.65, -s.r * 0.1);
      ctx.quadraticCurveTo(-s.r * 0.65, s.r * 0.5, 0, s.r * 0.35);
      ctx.quadraticCurveTo(s.r * 0.65, s.r * 0.5, s.r * 0.65, -s.r * 0.1);
      ctx.quadraticCurveTo(s.r * 0.65, -s.r * 0.6, 0, -s.r * 0.45);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -s.r * 0.4); ctx.lineTo(0, s.r * 0.3);
      ctx.strokeStyle = c; ctx.lineWidth = 2;
      ctx.stroke();
    } else if (s.shape === "contact") {
      // rounded speech / receiver shape
      ctx.beginPath();
      ctx.arc(0, 0, s.r * 0.55, 0.15 * Math.PI, 1.85 * Math.PI);
      ctx.lineWidth = 3;
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.arc(s.r * 0.02, s.r * 0.75, s.r * 0.1, 0, Math.PI * 2);
      ctx.fillStyle = c; ctx.fill();
    }
  }

  function hexAlpha(hex, a) {
    var r = parseInt(hex.slice(1, 3), 16);
    var g = parseInt(hex.slice(3, 5), 16);
    var b = parseInt(hex.slice(5, 7), 16);
    return "rgba(" + r + "," + g + "," + b + "," + a + ")";
  }

  function drawTargetMarker(t) {
    var pulse = 1 + Math.sin(performance.now() / 200) * 0.15;
    ctx.beginPath();
    ctx.arc(t.x, t.y, 8 * pulse, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,209,102,0.6)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawPlayer() {
    var bobY = Math.sin(player.bob) * 3;
    // shadow
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + player.r * 0.9, player.r * 0.9, player.r * 0.32, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.fill();

    ctx.save();
    ctx.translate(player.x, player.y + bobY);

    // body
    ctx.beginPath();
    ctx.arc(0, 0, player.r, 0, Math.PI * 2);
    ctx.fillStyle = "#ffd166";
    ctx.fill();
    ctx.strokeStyle = "#14161f";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // facing indicator
    ctx.beginPath();
    ctx.arc(player.facing * player.r * 0.45, -player.r * 0.15, 2.6, 0, Math.PI * 2);
    ctx.arc(player.facing * player.r * 0.15, -player.r * 0.15, 2.6, 0, Math.PI * 2);
    ctx.fillStyle = "#14161f";
    ctx.fill();

    ctx.restore();
  }

  // ---------------------------------------------------------------
  // Loop
  // ---------------------------------------------------------------
  function frame(now) {
    var dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
