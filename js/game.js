// Studio — 3D "walk around" interface, built on a vendored copy of
// Three.js (js/vendor/three.module.min.js — no CDN, no build step).
// Falls back to fallback.html if WebGL / ES modules aren't available.
import * as THREE from "./vendor/three.module.min.js";

function supportsWebGL() {
  try {
    var c = document.createElement("canvas");
    return !!(window.WebGLRenderingContext &&
      (c.getContext("webgl") || c.getContext("experimental-webgl")));
  } catch (e) {
    return false;
  }
}

var canvas = document.getElementById("gameCanvas");
if (!canvas || !supportsWebGL()) {
  window.location.replace("fallback.html");
} else {
  init();
}

function init() {
  "use strict";

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function dist2D(x1, z1, x2, z2) { return Math.hypot(x1 - x2, z1 - z2); }

  // ---------------------------------------------------------------
  // Renderer / scene / camera
  // ---------------------------------------------------------------
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
  renderer.setPixelRatio(dpr);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  if ("outputColorSpace" in renderer) renderer.outputColorSpace = THREE.SRGBColorSpace;

  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0c0d13);
  scene.fog = new THREE.Fog(0x0c0d13, 4, 15);

  var camera = new THREE.PerspectiveCamera(50, 1, 0.1, 60);

  // ---------------------------------------------------------------
  // Room bounds (fixed world size — a perspective camera doesn't
  // need letterboxing the way the old 2D canvas did; instead we
  // widen the FOV a little on tall/narrow screens so the room still
  // reads well).
  // ---------------------------------------------------------------
  var bounds = { xMin: -3.8, xMax: 3.8, zMin: -2.9, zMax: 2.9 };
  var ROOM_W = 9.4, ROOM_D = 7.2;

  // ---------------------------------------------------------------
  // Lighting
  // ---------------------------------------------------------------
  var hemi = new THREE.HemisphereLight(0x596178, 0x0a0b10, 1.1);
  scene.add(hemi);

  var sun = new THREE.DirectionalLight(0xfff2d9, 1.4);
  sun.position.set(4, 6.5, 3.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -7;
  sun.shadow.camera.right = 7;
  sun.shadow.camera.top = 7;
  sun.shadow.camera.bottom = -7;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 16;
  sun.shadow.bias = -0.003;
  scene.add(sun);

  var fill = new THREE.PointLight(0xffd166, 0.5, 10, 2);
  fill.position.set(-2, 2.4, 2.5);
  scene.add(fill);

  // ---------------------------------------------------------------
  // Ground + garden walls
  // ---------------------------------------------------------------
  var floorMat = new THREE.MeshStandardMaterial({ color: 0x142117, roughness: 1, metalness: 0 });
  var floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_D), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  var grid = new THREE.GridHelper(Math.max(ROOM_W, ROOM_D), 22, 0x2c3f2c, 0x1c2a1e);
  grid.position.y = 0.005;
  grid.material.transparent = true;
  grid.material.opacity = 0.4;
  scene.add(grid);

  // ---------------------------------------------------------------
  // Bushes & flowers (defined before the gate below, which plants a
  // couple of bushes as vines on the gate posts)
  // ---------------------------------------------------------------
  var bushMats = [
    new THREE.MeshStandardMaterial({ color: 0x2f5c3a, roughness: 0.85 }),
    new THREE.MeshStandardMaterial({ color: 0x3a6b45, roughness: 0.85 })
  ];
  function makeBush(x, z, scale) {
    scale = scale || 1;
    var group = new THREE.Group();
    var lumps = 2 + Math.round(Math.random());
    for (var i = 0; i < lumps; i++) {
      var r = (0.22 + Math.random() * 0.12) * scale;
      var lump = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), bushMats[i % bushMats.length]);
      lump.position.set((Math.random() - 0.5) * 0.22 * scale, r * 0.75, (Math.random() - 0.5) * 0.22 * scale);
      lump.rotation.set(Math.random(), Math.random(), Math.random());
      lump.castShadow = true;
      lump.receiveShadow = true;
      group.add(lump);
    }
    group.position.set(x, 0, z);
    scene.add(group);
    return group;
  }

  var flowerColors = [0xffb6d9, 0xfff2a8, 0xf4f1ea, 0xc9a6ff];
  var flowerStemMat = new THREE.MeshStandardMaterial({ color: 0x2f5c3a, roughness: 0.8 });
  function makeFlowerPatch(x, z, count) {
    for (var i = 0; i < count; i++) {
      var fx = x + (Math.random() - 0.5) * 0.55;
      var fz = z + (Math.random() - 0.5) * 0.55;
      var h = 0.1 + Math.random() * 0.06;
      var stem = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, h, 5), flowerStemMat);
      stem.position.set(fx, h / 2, fz);
      scene.add(stem);
      var bloomColor = flowerColors[Math.floor(Math.random() * flowerColors.length)];
      var bloom = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.045, 0),
        new THREE.MeshStandardMaterial({ color: bloomColor, roughness: 0.4, emissive: bloomColor, emissiveIntensity: 0.25 })
      );
      bloom.position.set(fx, h, fz);
      bloom.castShadow = true;
      scene.add(bloom);
    }
  }

  var wallMat = new THREE.MeshStandardMaterial({ color: 0x33362f, roughness: 0.95 });
  var wallCapMat = new THREE.MeshStandardMaterial({ color: 0x46493f, roughness: 0.85 });
  var wallH = 1.7;

  function addWall(w, d, x, z) {
    var wall = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), wallMat);
    wall.position.set(x, wallH / 2, z);
    wall.receiveShadow = true;
    wall.castShadow = true;
    scene.add(wall);
    var cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.08, d + 0.08), wallCapMat);
    cap.position.set(x, wallH + 0.04, z);
    cap.castShadow = true;
    scene.add(cap);
  }
  addWall(ROOM_W, 0.2, 0, -ROOM_D / 2);
  addWall(0.2, ROOM_D, -ROOM_W / 2, 0);
  addWall(0.2, ROOM_D, ROOM_W / 2, 0);

  // Garden gate at the entrance (front edge is open — this just frames it)
  var gatePostMat = new THREE.MeshStandardMaterial({ color: 0x3a3d34, roughness: 0.9 });
  [-1.15, 1.15].forEach(function (gx) {
    var post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.6, 0.22), gatePostMat);
    post.position.set(gx, 0.8, bounds.zMax + 0.35);
    post.castShadow = true;
    scene.add(post);
    var vine = makeBush(gx, bounds.zMax + 0.35, 0.4);
    vine.position.y = 1.55;
    scene.add(vine);
  });
  var lintel = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.18, 0.22), gatePostMat);
  lintel.position.set(0, 1.65, bounds.zMax + 0.35);
  lintel.castShadow = true;
  scene.add(lintel);

  var matEdge = new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.12 });
  var mat = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.5), matEdge);
  mat.rotation.x = -Math.PI / 2;
  mat.position.set(0, 0.008, bounds.zMax - 0.35);
  scene.add(mat);

  // Perimeter hedge — sits in the margin between the playable bounds and
  // the walls, so it never needs collision (the player can't reach it).
  for (var hx = -3.8; hx <= 3.8; hx += 1.05) {
    makeBush(hx + (Math.random() - 0.5) * 0.2, -ROOM_D / 2 + 0.5, 1);
  }
  for (var hz = -2.6; hz <= 2.6; hz += 1.1) {
    makeBush(-ROOM_W / 2 + 0.5, hz + (Math.random() - 0.5) * 0.2, 0.9);
    makeBush(ROOM_W / 2 - 0.5, hz + (Math.random() - 0.5) * 0.2, 0.9);
  }
  makeFlowerPatch(-ROOM_W / 2 + 0.85, -1.2, 5);
  makeFlowerPatch(ROOM_W / 2 - 0.85, -1.2, 5);
  makeFlowerPatch(-ROOM_W / 2 + 0.85, 1.6, 5);
  makeFlowerPatch(ROOM_W / 2 - 0.85, 1.6, 5);

  // ---------------------------------------------------------------
  // Solid obstacles — things the player walks around, not through.
  // ---------------------------------------------------------------
  var obstacles = [];
  var fountainAnimators = [];

  // ---------------------------------------------------------------
  // Fountain (centerpiece, sits in the direct path from the entrance)
  // ---------------------------------------------------------------
  var FOUNTAIN = { x: 0, z: 0.5 };
  (function buildFountain() {
    var group = new THREE.Group();
    group.position.set(FOUNTAIN.x, 0, FOUNTAIN.z);
    scene.add(group);

    var stoneMat = new THREE.MeshStandardMaterial({ color: 0x3a3d38, roughness: 0.85 });
    var basin = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 0.22, 28), stoneMat);
    basin.position.y = 0.11;
    basin.castShadow = true;
    basin.receiveShadow = true;
    group.add(basin);

    var waterMat = new THREE.MeshStandardMaterial({
      color: 0x2f7f8c, roughness: 0.25, metalness: 0.15,
      emissive: 0x1c5560, emissiveIntensity: 0.4
    });
    var water = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.02, 28), waterMat);
    water.position.y = 0.21;
    group.add(water);

    var column = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.5, 12), stoneMat);
    column.position.y = 0.47;
    column.castShadow = true;
    group.add(column);

    var orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xdad7c9, roughness: 0.4, emissive: 0x8a8674, emissiveIntensity: 0.2 })
    );
    orb.position.y = 0.82;
    orb.castShadow = true;
    group.add(orb);

    var dropletMat = new THREE.MeshBasicMaterial({ color: 0x9fe8ef, transparent: true });
    var DROPLET_COUNT = 6;
    var droplets = [];
    for (var i = 0; i < DROPLET_COUNT; i++) {
      var d = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), dropletMat.clone());
      group.add(d);
      droplets.push({ mesh: d, angle: (i / DROPLET_COUNT) * Math.PI * 2, phase: Math.random() });
    }

    obstacles.push({ x: FOUNTAIN.x, z: FOUNTAIN.z, r: 0.85 });

    fountainAnimators.push(function (t, dt) {
      water.position.y = 0.21 + Math.sin(t * 1.4) * 0.004;
      water.rotation.y += dt * 0.12;
      droplets.forEach(function (d) {
        var lt = (t * 0.55 + d.phase) % 1;
        var r = lerp(0.03, 0.32, lt);
        var arc = Math.sin(Math.PI * lt);
        d.mesh.position.set(Math.cos(d.angle) * r, 0.82 - 0.1 + arc * 0.45, Math.sin(d.angle) * r);
        d.mesh.material.opacity = 0.85 * (1 - lt * 0.6);
        d.mesh.scale.setScalar(1 - lt * 0.4);
      });
    });
  })();

  // A couple of freestanding bushes the player has to walk around.
  [[-1.9, 1.3, 0.42], [1.9, 1.3, 0.42], [-1.6, 2.55, 0.36], [1.6, 2.55, 0.36]].forEach(function (b) {
    makeBush(b[0], b[1], 1.1);
    obstacles.push({ x: b[0], z: b[1], r: b[2] });
  });

  function pushOutOfObstacles(x, z, extraR) {
    for (var i = 0; i < obstacles.length; i++) {
      var o = obstacles[i];
      var dx = x - o.x, dz = z - o.z;
      var d = Math.hypot(dx, dz);
      var minD = o.r + extraR;
      if (d < minD) {
        if (d < 0.0001) { dx = 1; dz = 0; d = 0.0001; }
        x = o.x + (dx / d) * minD;
        z = o.z + (dz / d) * minD;
      }
    }
    return { x: x, z: z };
  }

  // ---------------------------------------------------------------
  // Fireflies — ambient, no collision, purely decorative motion.
  // ---------------------------------------------------------------
  var fireflies = [];
  var fireflyMat = new THREE.MeshBasicMaterial({ color: 0xfff2b0 });
  for (var fi = 0; fi < 8; fi++) {
    var mesh = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), fireflyMat);
    scene.add(mesh);
    fireflies.push({
      mesh: mesh,
      home: { x: lerp(bounds.xMin + 0.6, bounds.xMax - 0.6, Math.random()), z: lerp(bounds.zMin + 0.6, bounds.zMax - 0.6, Math.random()) },
      phase: Math.random() * Math.PI * 2,
      freqX: 0.3 + Math.random() * 0.3,
      freqZ: 0.25 + Math.random() * 0.3,
      freqY: 0.4 + Math.random() * 0.3,
      amp: 0.6 + Math.random() * 0.5
    });
  }

  // ---------------------------------------------------------------
  // Stations
  // ---------------------------------------------------------------
  var STATION_R = 0.62;
  var INTERACT_RADIUS = 1.55;

  var stations = [
    { id: "work", label: "Work", href: "work.html", x: -2.55, z: -1.55, color: 0xff8c5a, shape: "work" },
    { id: "words", label: "Words", href: "words.html", x: 0, z: -2.15, color: 0x5ad1c9, shape: "words" },
    { id: "contact", label: "Contact", href: "contact.html", x: 2.55, z: -1.55, color: 0xc9a6ff, shape: "contact" }
  ];

  var labelsContainer = document.getElementById("stationLabels");

  stations.forEach(function (s) {
    var group = new THREE.Group();
    group.position.set(s.x, 0, s.z);
    scene.add(group);

    var pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(STATION_R * 0.86, STATION_R, 0.16, 28),
      new THREE.MeshStandardMaterial({ color: 0x1f2330, roughness: 0.9, metalness: 0.05 })
    );
    pedestal.position.y = 0.08;
    pedestal.castShadow = true;
    pedestal.receiveShadow = true;
    group.add(pedestal);

    var iconMat = new THREE.MeshStandardMaterial({
      color: s.color, roughness: 0.42, metalness: 0.12,
      emissive: s.color, emissiveIntensity: 0.16
    });

    if (s.shape === "work") {
      var top = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.09, 0.52), iconMat);
      top.position.set(0, 0.34, 0);
      top.rotation.z = -0.13;
      top.rotation.x = 0.05;
      top.castShadow = true;
      group.add(top);

      var accent = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 16, 16),
        new THREE.MeshStandardMaterial({ color: 0xffe3cf, roughness: 0.3, emissive: 0xffb27a, emissiveIntensity: 0.5 })
      );
      accent.position.set(0.2, 0.44, 0.08);
      accent.castShadow = true;
      group.add(accent);
    } else if (s.shape === "words") {
      var spine = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.07, 0.46), iconMat);
      spine.position.set(0, 0.3, 0);
      spine.castShadow = true;
      group.add(spine);

      [-1, 1].forEach(function (side) {
        var page = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.035, 0.42), iconMat);
        page.position.set(side * 0.25, 0.29, 0);
        page.rotation.y = side * 0.4;
        page.castShadow = true;
        group.add(page);
      });
    } else if (s.shape === "contact") {
      var ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.3, 0.075, 12, 28, Math.PI * 1.55),
        iconMat
      );
      ring.rotation.set(-0.2, 0, Math.PI * 0.22);
      ring.position.set(0, 0.38, 0);
      ring.castShadow = true;
      group.add(ring);

      var dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 16, 16),
        new THREE.MeshStandardMaterial({ color: s.color, roughness: 0.3, emissive: s.color, emissiveIntensity: 0.4 })
      );
      dot.position.set(0.04, 0.1, 0.24);
      dot.castShadow = true;
      group.add(dot);
    }

    var ringGeo = new THREE.TorusGeometry(INTERACT_RADIUS, 0.018, 8, 64);
    var ringMesh = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
      color: s.color, transparent: true, opacity: 0
    }));
    ringMesh.rotation.x = Math.PI / 2;
    ringMesh.position.y = 0.012;
    group.add(ringMesh);
    s.rangeRing = ringMesh;

    s.anchor = new THREE.Vector3(s.x, 0.85, s.z);

    var labelEl = document.createElement("div");
    labelEl.className = "station-label";
    labelEl.innerHTML = '<span class="name">' + s.label + '</span><span class="hint">↵ Enter</span>';
    labelsContainer.appendChild(labelEl);
    s.labelEl = labelEl;
  });

  // ---------------------------------------------------------------
  // Player
  // ---------------------------------------------------------------
  var PLAYER_R = 0.26;
  var playerStart = { x: 0, z: 1.8 };
  var player = {
    x: playerStart.x, z: playerStart.z,
    vx: 0, vz: 0,
    speed: 3.3,
    heading: 0,
    bob: 0
  };

  var playerGroup = new THREE.Group();
  scene.add(playerGroup);

  var bodyMat = new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.5, metalness: 0.05 });
  var body = new THREE.Mesh(new THREE.SphereGeometry(PLAYER_R, 24, 18), bodyMat);
  body.scale.y = 0.88;
  body.position.y = 0.26;
  body.castShadow = true;
  playerGroup.add(body);

  var eyeMat = new THREE.MeshStandardMaterial({ color: 0x14161f, roughness: 0.4 });
  [-0.09, 0.09].forEach(function (ex) {
    var eye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 10), eyeMat);
    eye.position.set(ex, 0.3, 0.22);
    playerGroup.add(eye);
  });

  // ---------------------------------------------------------------
  // Camera follow rig
  // ---------------------------------------------------------------
  var FOLLOW_BACK = 4.4, FOLLOW_HEIGHT = 4.1, FOLLOW_LOOK_UP = 0.4;
  var camDistScale = 1;
  var camPos = new THREE.Vector3(player.x, FOLLOW_HEIGHT, player.z + FOLLOW_BACK);
  var camLook = new THREE.Vector3(player.x, FOLLOW_LOOK_UP, player.z);
  camera.position.copy(camPos);

  // ---------------------------------------------------------------
  // Resize — on narrow/portrait screens a wider FOV alone still crops
  // the room at the sides, so we also dolly the follow-cam back to
  // bring more of the floor width into frame.
  // ---------------------------------------------------------------
  function resize() {
    var w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    var aspect = w / h;
    camera.aspect = aspect;
    camera.fov = aspect < 1 ? clamp(50 + (1 - aspect) * 16, 50, 62) : 50;
    camera.updateProjectionMatrix();
    camDistScale = aspect < 1 ? clamp(1 / aspect, 1, 1.85) : 1;
  }
  window.addEventListener("resize", resize);
  window.addEventListener("orientationchange", resize);
  resize();

  // ---------------------------------------------------------------
  // Input — keyboard
  // ---------------------------------------------------------------
  var keys = {};
  var target = null;
  var activeStation = null;
  var leaving = false;

  window.addEventListener("keydown", function (e) {
    if (leaving) return;
    var k = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].indexOf(k) !== -1) {
      keys[k] = true;
      target = null;
      dismissIntro();
      e.preventDefault();
    } else if (k === "enter" || k === " ") {
      if (activeStation) go(activeStation);
      e.preventDefault();
    }
  });
  window.addEventListener("keyup", function (e) { keys[e.key.toLowerCase()] = false; });

  // ---------------------------------------------------------------
  // Input — pointer (mouse + touch + pen via a floor raycast)
  // ---------------------------------------------------------------
  var raycaster = new THREE.Raycaster();
  var pointerNDC = new THREE.Vector2();
  var floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  var hitPoint = new THREE.Vector3();

  function stationAt(x, z) {
    for (var i = 0; i < stations.length; i++) {
      if (dist2D(x, z, stations[i].x, stations[i].z) <= STATION_R + 0.15) return stations[i];
    }
    return null;
  }

  canvas.addEventListener("pointerdown", function (e) {
    if (leaving) return;
    dismissIntro();
    var rect = canvas.getBoundingClientRect();
    pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNDC, camera);
    if (!raycaster.ray.intersectPlane(floorPlane, hitPoint)) return;

    var px = clamp(hitPoint.x, bounds.xMin, bounds.xMax);
    var pz = clamp(hitPoint.z, bounds.zMin, bounds.zMax);

    var station = stationAt(px, pz);
    if (station) {
      var d = dist2D(player.x, player.z, station.x, station.z);
      if (d <= INTERACT_RADIUS) { go(station); return; }
      var toward = Math.atan2(station.x - player.x, station.z - player.z);
      target = { x: station.x - Math.sin(toward) * (STATION_R * 0.5), z: station.z - Math.cos(toward) * (STATION_R * 0.5) };
      return;
    }
    target = pushOutOfObstacles(px, pz, PLAYER_R + 0.05);
  });

  // ---------------------------------------------------------------
  // Enter button
  // ---------------------------------------------------------------
  var enterBtn = document.getElementById("enterBtn");
  enterBtn.addEventListener("click", function () { if (activeStation) go(activeStation); });

  function go(station) {
    if (leaving) return;
    leaving = true;
    markVisited(station.id);
    canvas.style.transition = "opacity 0.25s ease";
    canvas.style.opacity = "0";
    setTimeout(function () { window.location.href = station.href; }, 220);
  }

  // ---------------------------------------------------------------
  // Progress tracker — which stations has this visitor opened.
  // ---------------------------------------------------------------
  var VISITED_KEY = "studioVisited";
  var CELEBRATED_KEY = "studioCelebrated";
  var pipEls = Array.prototype.slice.call(document.querySelectorAll(".progress-pips .pip"));

  function getVisited() {
    try {
      return JSON.parse(localStorage.getItem(VISITED_KEY) || "[]");
    } catch (err) { return []; }
  }
  function markVisited(id) {
    var visited = getVisited();
    if (visited.indexOf(id) === -1) {
      visited.push(id);
      try { localStorage.setItem(VISITED_KEY, JSON.stringify(visited)); } catch (err) {}
    }
  }
  function renderPips() {
    var visited = getVisited();
    pipEls.forEach(function (pip) {
      pip.classList.toggle("visited", visited.indexOf(pip.dataset.station) !== -1);
    });
    return visited;
  }

  var toastEl = document.getElementById("toast");
  function showToast(text) {
    toastEl.textContent = text;
    toastEl.classList.add("visible");
    setTimeout(function () { toastEl.classList.remove("visible"); }, 3200);
  }

  (function checkCelebration() {
    var visited = renderPips();
    var allVisited = ["work", "words", "contact"].every(function (id) { return visited.indexOf(id) !== -1; });
    var alreadyCelebrated = false;
    try { alreadyCelebrated = localStorage.getItem(CELEBRATED_KEY) === "1"; } catch (err) {}
    if (allVisited && !alreadyCelebrated) {
      try { localStorage.setItem(CELEBRATED_KEY, "1"); } catch (err) {}
      setTimeout(function () {
        showToast("You've explored the whole garden ✦");
        spawnSparkleBurst(FOUNTAIN.x, 1.0, FOUNTAIN.z);
      }, 900);
    }
  })();

  // ---------------------------------------------------------------
  // Sparkle burst — a one-time celebration particle effect.
  // ---------------------------------------------------------------
  var sparkleParticles = [];
  var sparkleColors = [0xffd166, 0xff8c5a, 0x5ad1c9, 0xc9a6ff];
  function spawnSparkleBurst(x, y, z) {
    for (var i = 0; i < 18; i++) {
      var color = sparkleColors[i % sparkleColors.length];
      var mesh = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.05, 0),
        new THREE.MeshBasicMaterial({ color: color, transparent: true })
      );
      mesh.position.set(x, y, z);
      scene.add(mesh);
      var theta = Math.random() * Math.PI * 2;
      var phi = Math.random() * Math.PI * 0.6 + 0.2;
      var speed = 1.4 + Math.random() * 1.1;
      sparkleParticles.push({
        mesh: mesh,
        vx: Math.sin(phi) * Math.cos(theta) * speed,
        vy: Math.cos(phi) * speed,
        vz: Math.sin(phi) * Math.sin(theta) * speed,
        life: 0,
        maxLife: 0.9 + Math.random() * 0.5
      });
    }
  }
  function updateSparkles(dt) {
    for (var i = sparkleParticles.length - 1; i >= 0; i--) {
      var p = sparkleParticles[i];
      p.life += dt;
      var t = p.life / p.maxLife;
      if (t >= 1) {
        scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        p.mesh.material.dispose();
        sparkleParticles.splice(i, 1);
        continue;
      }
      p.vy -= dt * 1.6;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.material.opacity = 1 - t;
      p.mesh.scale.setScalar(1 - t * 0.5);
    }
  }

  // ---------------------------------------------------------------
  // Intro overlay
  // ---------------------------------------------------------------
  var introOverlay = document.getElementById("introOverlay");
  var introStart = document.getElementById("introStart");
  var hudHint = document.getElementById("hudHint");
  var seenKey = "studioIntroSeen";
  var introDismissed = false;

  try {
    if (localStorage.getItem(seenKey)) { introOverlay.hidden = true; introDismissed = true; }
  } catch (err) {}

  function dismissIntro() {
    if (introDismissed) return;
    introDismissed = true;
    introOverlay.hidden = true;
    try { localStorage.setItem(seenKey, "1"); } catch (err) {}
  }
  introStart.addEventListener("click", dismissIntro);
  introOverlay.addEventListener("pointerdown", function (e) { if (e.target === introOverlay) dismissIntro(); });

  setTimeout(function () { hudHint.style.opacity = "0.35"; }, 4500);

  // ---------------------------------------------------------------
  // Update
  // ---------------------------------------------------------------
  var last = performance.now();

  function update(dt) {
    if (leaving) return;

    var dx = 0, dz = 0;
    if (keys["arrowleft"] || keys["a"]) dx -= 1;
    if (keys["arrowright"] || keys["d"]) dx += 1;
    if (keys["arrowup"] || keys["w"]) dz -= 1;
    if (keys["arrowdown"] || keys["s"]) dz += 1;

    if (dx !== 0 || dz !== 0) {
      var len = Math.hypot(dx, dz) || 1;
      player.vx = (dx / len) * player.speed;
      player.vz = (dz / len) * player.speed;
      target = null;
    } else if (target) {
      var tdx = target.x - player.x, tdz = target.z - player.z;
      var tdist = Math.hypot(tdx, tdz);
      if (tdist < 0.08) {
        target = null; player.vx = 0; player.vz = 0;
      } else {
        player.vx = (tdx / tdist) * player.speed;
        player.vz = (tdz / tdist) * player.speed;
      }
    } else {
      player.vx = 0; player.vz = 0;
    }

    player.x = clamp(player.x + player.vx * dt, bounds.xMin, bounds.xMax);
    player.z = clamp(player.z + player.vz * dt, bounds.zMin, bounds.zMax);
    var resolved = pushOutOfObstacles(player.x, player.z, PLAYER_R);
    player.x = resolved.x;
    player.z = resolved.z;

    var moving = player.vx !== 0 || player.vz !== 0;
    if (moving) {
      var targetHeading = Math.atan2(player.vx, player.vz);
      var diff = targetHeading - player.heading;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      player.heading += diff * Math.min(1, dt * 10);
      player.bob += dt * 11;
    } else {
      player.bob = lerp(player.bob, Math.round(player.bob / (Math.PI * 2)) * Math.PI * 2, 0.2);
    }

    playerGroup.position.set(player.x, Math.max(0, Math.sin(player.bob)) * 0.06, player.z);
    playerGroup.rotation.y = player.heading;

    var nearest = null, nearestD = Infinity;
    for (var i = 0; i < stations.length; i++) {
      var d = dist2D(player.x, player.z, stations[i].x, stations[i].z);
      if (d <= INTERACT_RADIUS && d < nearestD) { nearest = stations[i]; nearestD = d; }
    }
    activeStation = nearest;
    enterBtn.classList.toggle("visible", !!activeStation);
    enterBtn.textContent = activeStation ? "Enter " + activeStation.label : "Enter";

    var t = performance.now() / 1000;
    stations.forEach(function (s) {
      var isActive = activeStation === s;
      var targetOpacity = isActive ? 0.28 + Math.sin(t * 5) * 0.06 : 0;
      s.rangeRing.material.opacity = lerp(s.rangeRing.material.opacity, targetOpacity, 0.15);
      s.labelEl.classList.toggle("active", isActive);
    });

    fountainAnimators.forEach(function (fn) { fn(t, dt); });

    fireflies.forEach(function (f) {
      f.mesh.position.set(
        f.home.x + Math.sin(t * f.freqX + f.phase) * f.amp,
        0.55 + Math.sin(t * f.freqY + f.phase * 0.7) * 0.18,
        f.home.z + Math.cos(t * f.freqZ + f.phase * 1.3) * f.amp
      );
    });

    updateSparkles(dt);

    var desiredCamPos = {
      x: player.x,
      y: FOLLOW_HEIGHT * camDistScale,
      z: player.z + FOLLOW_BACK * camDistScale
    };
    var followLerp = 1 - Math.pow(0.001, dt);
    camPos.x = lerp(camPos.x, desiredCamPos.x, followLerp);
    camPos.y = lerp(camPos.y, desiredCamPos.y, followLerp);
    camPos.z = lerp(camPos.z, desiredCamPos.z, followLerp);
    camLook.x = lerp(camLook.x, player.x, followLerp);
    camLook.z = lerp(camLook.z, player.z, followLerp);
    camera.position.copy(camPos);
    camera.lookAt(camLook.x, FOLLOW_LOOK_UP, camLook.z);
  }

  // ---------------------------------------------------------------
  // Label projection (world -> screen)
  // ---------------------------------------------------------------
  var projected = new THREE.Vector3();
  function updateLabels() {
    var rect = canvas.getBoundingClientRect();
    stations.forEach(function (s) {
      projected.copy(s.anchor).project(camera);
      if (projected.z > 1) { s.labelEl.style.display = "none"; return; }
      s.labelEl.style.display = "";
      var x = (projected.x * 0.5 + 0.5) * rect.width;
      var y = (-projected.y * 0.5 + 0.5) * rect.height;
      s.labelEl.style.transform = "translate(-50%, -100%) translate(" + x.toFixed(1) + "px, " + y.toFixed(1) + "px)";
    });
  }

  // ---------------------------------------------------------------
  // Loop
  // ---------------------------------------------------------------
  function frame(now) {
    var dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    update(dt);
    updateLabels();
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
