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
  // Floor + room shell
  // ---------------------------------------------------------------
  var floorMat = new THREE.MeshStandardMaterial({ color: 0x181b26, roughness: 1, metalness: 0 });
  var floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_D), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  var grid = new THREE.GridHelper(Math.max(ROOM_W, ROOM_D), 22, 0x2c3142, 0x1f2330);
  grid.position.y = 0.005;
  grid.material.transparent = true;
  grid.material.opacity = 0.5;
  scene.add(grid);

  var wallMat = new THREE.MeshStandardMaterial({ color: 0x21242f, roughness: 0.95 });
  var wallH = 1.7;
  var backWall = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W, wallH, 0.15), wallMat);
  backWall.position.set(0, wallH / 2, -ROOM_D / 2);
  backWall.receiveShadow = true;
  scene.add(backWall);

  var leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.15, wallH, ROOM_D), wallMat);
  leftWall.position.set(-ROOM_W / 2, wallH / 2, 0);
  leftWall.receiveShadow = true;
  scene.add(leftWall);

  var rightWall = leftWall.clone();
  rightWall.position.x = ROOM_W / 2;
  scene.add(rightWall);

  var matEdge = new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.12 });
  var mat = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.5), matEdge);
  mat.rotation.x = -Math.PI / 2;
  mat.position.set(0, 0.008, bounds.zMax - 0.35);
  scene.add(mat);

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
  var playerStart = { x: 0, z: 2.35 };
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
  var body = new THREE.Mesh(new THREE.SphereGeometry(0.26, 24, 18), bodyMat);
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
    target = { x: px, z: pz };
  });

  // ---------------------------------------------------------------
  // Enter button
  // ---------------------------------------------------------------
  var enterBtn = document.getElementById("enterBtn");
  enterBtn.addEventListener("click", function () { if (activeStation) go(activeStation); });

  function go(station) {
    if (leaving) return;
    leaving = true;
    canvas.style.transition = "opacity 0.25s ease";
    canvas.style.opacity = "0";
    setTimeout(function () { window.location.href = station.href; }, 220);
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
