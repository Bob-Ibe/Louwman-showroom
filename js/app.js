/* Buena Vida Experience: showroom, geluid, instappen en huren */
(function () {
  'use strict';
  var T = THREE, CARS = window.BV_CARS;
  var $ = function (s) { return document.querySelector(s); };
  var el = function (tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  var stageEl = $('#showroom'), canvas = $('#stage');
  var cur = 0, car = null, mirror = null, mode = 'show';
  var WAICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18a8 8 0 0 1-4.3-1.2l-.3-.2-2.7.7.7-2.6-.2-.3A8 8 0 1 1 12 20Z"/></svg>';

  /* ---------- three: basis ---------- */
  var renderer, ok = true;
  /* lukt 3D niet meteen, dan nog twee keer met lichtere instellingen */
  [{ antialias: true, powerPreference: 'high-performance' }, { antialias: true }, { antialias: false, powerPreference: 'low-power' }].some(function (o) {
    o.canvas = canvas; try { renderer = new T.WebGLRenderer(o); return true; } catch (e) { renderer = null; return false; }
  });
  ok = !!renderer;
  /* nooit een foto in plaats van de 3D-auto: zeg eerlijk dat 3D uitstaat */
  function no3D() {
    var d = document.createElement('div'); d.setAttribute('role', 'status');
    d.style.cssText = 'position:absolute;left:50%;top:49%;transform:translate(-50%,-50%);z-index:6;width:min(340px,82%);padding:22px;text-align:center;background:rgba(12,12,12,.92);border:1px solid rgba(255,255,255,.25);color:#fff;font-size:16px;line-height:1.5';
    d.innerHTML = '<p style="margin:0 0 14px">De 3D-auto kan niet laden, omdat 3D in deze browser uitstaat. Sluit de browser helemaal af en open de pagina opnieuw, of probeer een andere browser.</p><button type="button" class="btn btn-dark">Probeer opnieuw</button>';
    d.querySelector('button').onclick = function () { location.reload(); }; stageEl.appendChild(d);
  }
  var scene, camera, pivot, floorShadow, glowTex, panoScene, panoCam, panoMesh, sprites = [];
  var keyL, rimL, hemiL, showEnv, showGroup, mirrorLines = null, ENVS = window.BVEnv ? window.BVEnv.ENVS : [], envIdx = 0;
  var WA = '';  /* WhatsApp-nummer van de beslisser bij Louwman, bijvoorbeeld '31612345678'. Leeg = e-mail */
  var drive = { on: false, stopping: false, amt: 0, v: 0, slider: 0, s: 0, acc: 0, ramp: null, top: 300 };
  var orbit = { az: 2.35, el: .2, zoom: 1, auto: true, idle: 0 };
  var look = { lon: 0, lat: -6 };

  function envTexture() {
    var c = document.createElement('canvas'); c.width = 2048; c.height = 1024; var x = c.getContext('2d'); x.scale(2, 2);
    var g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#17181c'); g.addColorStop(.45, '#0a0a0c'); g.addColorStop(.55, '#050506'); g.addColorStop(1, '#000');
    x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
    function soft(cx, cy, w, h, col, a, hard) {
      var r = x.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(0, col); r.addColorStop(hard || .55, col); r.addColorStop(1, 'rgba(0,0,0,0)');
      x.save(); x.translate(cx, cy); x.scale(w, h); x.globalAlpha = a; x.fillStyle = r; x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill(); x.restore();
    }
    soft(512, 34, 300, 44, '#ffffff', .95); soft(120, 64, 130, 26, '#ffffff', .9); soft(900, 64, 130, 26, '#ffffff', .9);
    for (var i = 0; i < 8; i++) soft(64 + i * 128, 118 + (i % 2) * 16, 52, 3, '#ffffff', 1, .8);
    for (i = 0; i < 6; i++) soft(90 + i * 170, 162, 62, 2.4, '#fff3e6', .95, .8);
    soft(260, 196, 150, 20, '#fff4ea', .8); soft(770, 196, 150, 20, '#eaf2ff', .8); soft(512, 218, 60, 12, '#ffffff', .6);
    soft(40, 226, 70, 14, '#ffd9bf', .55); soft(990, 226, 70, 14, '#ffd9bf', .55);
    var t = new T.CanvasTexture(c); t.mapping = T.EquirectangularReflectionMapping; t.colorSpace = T.SRGBColorSpace; return t;
  }
  function radialTexture(stops) {
    var c = document.createElement('canvas'); c.width = c.height = 256; var x = c.getContext('2d');
    var g = x.createRadialGradient(128, 128, 0, 128, 128, 128); stops.forEach(function (s) { g.addColorStop(s[0], s[1]); });
    x.fillStyle = g; x.fillRect(0, 0, 256, 256); var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  }

  function initThree() {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    /* valt het 3D-beeld weg (grafische kaart overbelast), dan netjes opnieuw laden in plaats van een zwart vlak */
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); }); canvas.addEventListener('webglcontextrestored', function () { location.reload(); });
    renderer.localClippingEnabled = true;
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02; renderer.outputColorSpace = T.SRGBColorSpace;
    scene = new T.Scene(); scene.background = new T.Color(0x070708); scene.fog = new T.Fog(0x070708, 13, 30);
    camera = new T.PerspectiveCamera(32, 1, .1, 1200);
    var pm = new T.PMREMGenerator(renderer); showEnv = scene.environment = pm.fromEquirectangular(envTexture()).texture; pm.dispose();
    showGroup = new T.Group(); scene.add(showGroup);
    var key = keyL = new T.DirectionalLight(0xffffff, 1.05); key.position.set(-4, 7, 5); scene.add(key);
    var rim = rimL = new T.DirectionalLight(0xffd6b8, .9); rim.position.set(5, 3, -6); scene.add(rim);
    hemiL = new T.HemisphereLight(0xffffff, 0x101010, .35); scene.add(hemiL);

    var floor = new T.Mesh(new T.CircleGeometry(34, 72), new T.MeshStandardMaterial({ color: 0x09090b, roughness: .62, metalness: .1, transparent: true, opacity: .8, envMapIntensity: .2 }));
    floor.rotation.x = -Math.PI / 2; floor.renderOrder = 1; showGroup.add(floor);
    var pool = new T.Mesh(new T.PlaneGeometry(16, 16), new T.MeshBasicMaterial({ map: radialTexture([[0, 'rgba(255,240,228,.10)'], [.45, 'rgba(255,240,228,.03)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    pool.rotation.x = -Math.PI / 2; pool.position.y = .004; pool.renderOrder = 2; showGroup.add(pool);
    var ring = new T.Mesh(new T.RingGeometry(3.72, 3.75, 120), new T.MeshBasicMaterial({ color: 0xd2b29c, transparent: true, opacity: .75 }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = .006; ring.renderOrder = 3; showGroup.add(ring);
    var ring2 = new T.Mesh(new T.RingGeometry(3.9, 3.905, 120), new T.MeshBasicMaterial({ color: 0xd2b29c, transparent: true, opacity: .3 }));
    ring2.rotation.x = -Math.PI / 2; ring2.position.y = .006; ring2.renderOrder = 3; showGroup.add(ring2);
    floorShadow = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: radialTexture([[0, 'rgba(0,0,0,.95)'], [.55, 'rgba(0,0,0,.75)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false }));
    floorShadow.rotation.x = -Math.PI / 2; floorShadow.position.y = .008; floorShadow.renderOrder = 4; scene.add(floorShadow);
    pivot = new T.Group(); scene.add(pivot);
    if (window.BVDrive) window.BVDrive.init(renderer, scene);
    if (window.BVEnv) { window.BVEnv.init(renderer, scene); applyLook(envIdx); }
    glowTex = radialTexture([[0, 'rgba(255,255,255,1)'], [.2, 'rgba(255,190,90,.9)'], [.5, 'rgba(255,80,20,.35)'], [1, 'rgba(0,0,0,0)']]);

    panoScene = new T.Scene(); panoCam = new T.PerspectiveCamera(78, 1, .1, 100);
    var sg = new T.SphereGeometry(20, 64, 40); sg.scale(-1, 1, 1);
    panoMesh = new T.Mesh(sg, new T.MeshBasicMaterial({ color: 0xffffff })); panoScene.add(panoMesh);
  }

  function disposeGroup(g) {
    g.traverse(function (o) {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) { if (m.map) m.map.dispose(); m.dispose(); });
    });
  }
  function loadCar3D() {
    if (!ok) return;
    if (car) { pivot.remove(car.group); pivot.remove(mirror); disposeGroup(car.group); sprites = []; mirror = null; }
    var cc = CARS[cur];
    if (cc.scan) {
      var md = window.BV_MODELS && window.BV_MODELS[cc.id];
      if (!md) { car = null; showLoader(cc.brand + ' ' + cc.model + ' wordt geladen'); var want = cc.id, mk = cc.id + (window.matchMedia && window.matchMedia('(max-width: 760px)').matches ? '-m' : ''), rec = window.BVLoad('js/models/' + mk + '.js?v=' + 30, (window.BV_SIZES || {})[mk]); trackLoad(rec, function (ok) { if (!ok) { hideLoader(); cc.scan = false; } if (CARS[cur].id === want) loadCar3D(); }); return; }
      hideLoader(); car = window.BVCar.buildScan(cc.id, md);
    } else car = window.BVCar.build(cc.id);
    pivot.add(car.group);
    mirror = car.group.clone(); mirror.scale.y = -1; mirror.visible = false; pivot.add(mirror);
    car.exhausts.forEach(function (ex) {
      var s = new T.Sprite(new T.SpriteMaterial({ map: glowTex, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }));
      s.position.copy(ex.pos); s.userData.dir = ex.dir; s.userData.base = ex.pos.clone(); s.renderOrder = 6; car.group.add(s); sprites.push(s);
    });
    floorShadow.scale.set(car.L * 1.12, car.W * 1.25, 1);
    engine.lights = 0; engine.lightsT = 0;
    mirrorLines = mirror.getObjectByName('bvlines'); car.mwheels = []; mirror.traverse(function (o) { if (o.name === 'bvwheel') car.mwheels.push(o); }); car.mdoors = []; mirror.traverse(function (o) { if (o.name === 'bvdoor') car.mdoors.push(o); }); car.door = 0; car.doorT = 0; drive.wait = false; drive.gasAfter = false; $('#btnDoor').hidden = !(car.doors && car.doors.length);
    car.rv = { t: 0 }; car.uni.s.value.x = -99; car.uni.l.value.set(-99, -99); car.lines.visible = true; if (mirrorLines) mirrorLines.visible = true;
    floorShadow.material.opacity = 0;
  }
  var loaderEl = $('#loader'), loaderT = null, ldPct = $('#ldPct'), ldRec = null, ldRaf = 0, ldT0 = 0, ldVal = (loaderEl && parseFloat(loaderEl.style.getPropertyValue('--p'))) || 0;
  function setPct(v) { ldVal = v; if (loaderEl) loaderEl.style.setProperty('--p', v.toFixed(1)); if (ldPct) ldPct.textContent = Math.round(v) + '%'; }
  function showLoader(txt) { if (!loaderEl) return; clearTimeout(loaderT); $('#ldText').textContent = txt; if (loaderEl.hidden) setPct(0); loaderEl.hidden = false; loaderEl.classList.remove('done'); void loaderEl.offsetWidth; loaderEl.classList.add('on'); }
  function hideLoader() { ldRec = null; if (!loaderEl || loaderEl.hidden) return; setPct(100); loaderEl.classList.add('done'); loaderT = setTimeout(function () { loaderEl.hidden = true; loaderEl.classList.remove('on', 'done'); }, 450); }
  /* percentage: echte voortgang van het ophalen; lukt meten niet, dan loopt het rustig op */
  function ldTick() {
    ldRaf = 0; var r = ldRec; if (!r || r.done) return;
    var g = r.size && r.loaded ? Math.min(94, r.loaded / r.size * 94) : 88 * (1 - Math.exp(-(performance.now() - ldT0) / 3500));
    if (g > ldVal) setPct(ldVal + (g - ldVal) * .25 + .05);
    ldRaf = requestAnimationFrame(ldTick);
  }
  function trackLoad(rec, cb) {
    ldRec = rec; ldT0 = performance.now();
    var fin = function () { if (ldRec === rec) { ldRec = null; if (rec.ok) setPct(Math.max(ldVal, 97)); } setTimeout(function () { cb(rec.ok); }, rec.ok ? 50 : 0); };
    if (rec.done) { fin(); return; }
    rec.cb = function () { if (rec.done) { rec.cb = null; fin(); } };
    if (!ldRaf) ldRaf = requestAnimationFrame(ldTick);
  }
  if (loaderEl && window.BV_EAGLE) loaderEl.style.setProperty('--eagle', 'url(' + window.BV_EAGLE + ')');
  function ez(t) { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }
  function finishReveal() {
    if (!car || !car.rv) return;
    car.uni.s.value.x = 99; car.lines.visible = false; if (mirrorLines) mirrorLines.visible = false;
    floorShadow.material.opacity = ENVS[envIdx] ? ENVS[envIdx].shadow : 1; car.rv = null; if (!drive.on && !drive.wait) car.doorT = 1;
  }
  function stepReveal(dt) {
    var r = car.rv; r.t += dt; var sd = 4.2, x0 = -car.L / 2 - .3, e2 = ez((r.t - .9) / sd), sf = x0 + e2 * (car.L + 2.2);
    car.uni.l.value.set(x0 + ez(r.t / 1.45) * (car.L + 1.4), sf); car.uni.s.value.x = sf;
    floorShadow.material.opacity = ez((r.t - 1.2) / (sd - .4));
    if (r.t >= sd + .95) { finishReveal(); engine.lights = Math.max(engine.lights, .8); }
  }

  /* ---------- buiten rijden ---------- */
  function applyLook(i) {
    var e = i == null ? null : ENVS[i];
    scene.background.setHex(e ? e.bg : 0x070708);
    scene.fog.color.setHex(e ? e.fog[0] : 0x070708); scene.fog.near = e ? e.fog[1] : 13; scene.fog.far = e ? e.fog[2] : 30;
    keyL.color.setHex(e ? e.key[0] : 0xffffff); keyL.intensity = e ? e.key[1] : 1.05; if (e) keyL.position.fromArray(e.key[2]); else keyL.position.set(-4, 7, 5);
    rimL.intensity = e ? e.rim : .9;
    hemiL.color.setHex(e ? e.hemi[0] : 0xffffff); hemiL.groundColor.setHex(e ? e.hemi[1] : 0x101010); hemiL.intensity = e ? e.hemi[2] : .35;
    renderer.toneMappingExposure = e ? e.exp : 1.02;
    scene.environment = e ? window.BVEnv.show(i) : showEnv;
    showGroup.visible = !e; if (mirror) mirror.visible = !e;
    floorShadow.material.opacity = e ? e.shadow : 1;
  }
  function flash(cb) { var f = $('#flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); setTimeout(cb, 110); }
  /* moment waarop de eerste brul van het startgeluid voorbij is (seconden) */
  function brulTime(c) {
    var e = c.env.start, pk = 0, i; for (i = 1; i < e.length; i++) if (e[i] > e[pk]) pk = i;
    for (i = pk; i < e.length - 1 && e[i] > .55 * e[pk]; i++);
    return Math.min(4, Math.max(1.6, Math.min(i, pk + 24) / 20));
  }
  function unlock() { /* telefoons spelen geluid alleen af na een tik: zet het hier vast klaar voor het moment dat de deuren dicht zijn */
    ['start', 'rev'].forEach(function (k) { var a = audio[k]; if (!a || !a.paused) return; var src = 'audio/' + CARS[cur].id + '-' + k + '.mp3'; if (a.getAttribute('src') !== src) a.setAttribute('src', src); try { a.muted = true; var pr = a.play(); if (pr && pr.then) pr.then(function () { if (playing !== k) { a.pause(); a.currentTime = 0; } a.muted = false; }, function () { a.muted = false; }); } catch (e) { a.muted = false; } });
  }
  function startDrive() {
    if (!ok || !window.BVDrive || drive.on || mode !== 'show') return;
    if (car && car.doors && car.doors.length && car.door > .04) { if (!drive.wait) { unlock(); synthStart(); synthStop(); } finishReveal(); car.doorT = 0; drive.wait = true; orbit.auto = false; syncButtons(); return; }
    drive.wait = false;
    drive.starting = true; drive.pendingGas = false; drive.brul = brulTime(CARS[cur]); drive.startT = 0;
    drive.on = true; drive.stopping = false; drive.v = 0; drive.slider = 0; drive.acc = 0; drive.ramp = null; $('#speed').value = 0;
    drive.top = parseInt(specVal(CARS[cur], 'Topsnelheid'), 10) || 300;
    engine.on = true; engine.lightsT = 1; $('#tacho').classList.add('live'); finishReveal();
    stageEl.classList.add('is-driving'); $('#drivebar').hidden = false;
    orbit.auto = false; orbit.goto = { az: 2.5, el: .17 };
    play('start', true);
    synthStart(); syncButtons();
  }
  function stopDrive(instant) {
    if (!drive.on) return;
    if (!instant && drive.v > .03) { drive.stopping = true; drive.slider = 0; drive.ramp = null; $('#speed').value = 0; return; }
    drive.on = false; drive.stopping = false; drive.starting = false; drive.pendingGas = false; drive.v = 0; drive.acc = 0;
    stopSound(); engine.on = false; engine.lightsT = 0; $('#tacho').classList.remove('live'); synthStop();
    stageEl.classList.remove('is-driving'); $('#drivebar').hidden = true; if (car) car.group.rotation.z = 0;
    if (instant) drive.amt = 0;
    orbit.auto = true; orbit.goto = null; syncButtons(); if (car && !instant) car.doorT = 1;
  }
  function gas() {
    if (drive.wait) { drive.gasAfter = true; return; }
    if (drive.starting) { drive.pendingGas = true; syncButtons(); return; }
    play('rev', true); drive.stopping = false;
    drive.ramp = { from: drive.slider, t: 0, dur: Math.max(4, CARS[cur].env.rev.length / 20 * .9) };
  }
  var syn = null;
  function synthStart() {
    try {
      if (!syn) {
        var AC = window.AudioContext || window.webkitAudioContext, c = new AC(); syn = { c: c };
        syn.master = c.createGain(); syn.master.gain.value = 0; syn.master.connect(c.destination);
        syn.o1 = c.createOscillator(); syn.o1.type = 'sawtooth'; syn.o2 = c.createOscillator(); syn.o2.type = 'square';
        syn.lp = c.createBiquadFilter(); syn.lp.type = 'lowpass'; syn.lp.frequency.value = 300; syn.eg = c.createGain(); syn.eg.gain.value = 0;
        var g2 = c.createGain(); g2.gain.value = .45; syn.o1.connect(syn.lp); syn.o2.connect(g2); g2.connect(syn.lp); syn.lp.connect(syn.eg); syn.eg.connect(syn.master);
        var buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = buf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        syn.n = c.createBufferSource(); syn.n.buffer = buf; syn.n.loop = true; syn.bp = c.createBiquadFilter(); syn.bp.type = 'bandpass'; syn.bp.Q.value = .6; syn.wg = c.createGain(); syn.wg.gain.value = 0;
        syn.n.connect(syn.bp); syn.bp.connect(syn.wg); syn.wg.connect(syn.master); syn.o1.start(); syn.o2.start(); syn.n.start();
      }
      syn.c.resume(); syn.master.gain.setTargetAtTime(1, syn.c.currentTime, .25);
    } catch (e) { syn = null; }
  }
  /* echte opname van de motor, doorlopend; de toon volgt het toerental */
  function loadLoop(id) {
    if (!syn || syn.loopId === id) return;
    if (syn.src) { try { syn.src.stop(); } catch (e) { } syn.src = null; }
    syn.loopId = id;
    if (!syn.lg) { syn.lg = syn.c.createGain(); syn.lg.gain.value = 0; syn.lg.connect(syn.master); }
    var use = function () {
      var d = window.BV_LOOPS && window.BV_LOOPS[id]; if (!d || syn.loopId !== id) return;
      var bin = atob(d), u8 = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      syn.c.decodeAudioData(u8.buffer, function (buf) { if (syn.loopId !== id) return; var src = syn.c.createBufferSource(); src.buffer = buf; src.loop = true; src.playbackRate.value = .55; src.connect(syn.lg); src.start(); syn.src = src; }, function () { });
    };
    if (window.BV_LOOPS && window.BV_LOOPS[id]) return use();
    var sc = document.createElement('script'); sc.src = 'js/loops/' + id + '.js?v=2'; sc.onload = use; document.head.appendChild(sc);
  }
  function synthStop() { if (syn) syn.master.gain.setTargetAtTime(0, syn.c.currentTime, .12); }
  function synthUpdate(rl, v, thr) {
    if (!syn) return; var t = syn.c.currentTime, f = 34 + rl * 150;
    syn.o1.frequency.setTargetAtTime(f, t, .05); syn.o2.frequency.setTargetAtTime(f / 2, t, .05); syn.lp.frequency.setTargetAtTime(240 + rl * 1400, t, .08);
    if (syn.src) { syn.src.playbackRate.setTargetAtTime(.5 + rl * 1.05, t, .07); syn.lg.gain.setTargetAtTime((playing === 'start' ? .1 : .3) + thr * .26, t, .1); }
    syn.eg.gain.setTargetAtTime(syn.src ? 0 : (playing ? .012 : .045) + thr * .035, t, .1); syn.wg.gain.setTargetAtTime(v * v * .15, t, .15); syn.bp.frequency.setTargetAtTime(350 + v * 1400, t, .15);
  }

  /* ---------- camera ---------- */
  function resize() {
    if (!ok) return;
    var w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    if (w > 900) camera.setViewOffset(w, h, -w * .09, -h * .03, w, h); else camera.setViewOffset(w, h, 0, h * .04, w, h);
    camera.updateProjectionMatrix(); panoCam.aspect = w / h; panoCam.fov = w < h ? 92 : 78; panoCam.updateProjectionMatrix();
  }
  function placeCamera(shake) {
    var L = car ? car.L : 4.6, H = car ? car.H : 1.2, asp = camera.aspect;
    var hf = Math.atan(Math.tan(camera.fov * Math.PI / 360) * asp), need = asp < 1 ? L * .5 : L * .88;
    var dist = Math.min(22, Math.max(L * 1.15, need / Math.tan(hf))) * orbit.zoom;
    var ty = H * (asp < 1 ? .30 : .36), ce = Math.cos(orbit.el);
    camera.position.set(Math.cos(orbit.az) * ce * dist + (Math.random() - .5) * shake, ty + Math.sin(orbit.el) * dist + (Math.random() - .5) * shake, Math.sin(orbit.az) * ce * dist);
    camera.lookAt(0, ty, 0);
  }

  /* ---------- bediening met muis en vinger ---------- */
  var drag = null, pinch = null, pts = {};
  canvas.addEventListener('pointerdown', function (e) {
    pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    drag = { x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch' };
    orbit.auto = false; orbit.idle = 0; $('#hintIn').classList.add('gone');
    if (e.pointerType !== 'touch') canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!drag || !pts[e.pointerId]) return;
    pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    var ids = Object.keys(pts);
    if (ids.length === 2 && mode === 'show') {
      var d = Math.hypot(pts[ids[0]].x - pts[ids[1]].x, pts[ids[0]].y - pts[ids[1]].y);
      if (pinch) orbit.zoom = Math.min(1.6, Math.max(.55, orbit.zoom * pinch / d)); pinch = d; return;
    }
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; orbit.idle = 0;
    if (mode === 'pano') { look.lon -= dx * .16; look.lat = Math.max(-80, Math.min(80, look.lat + dy * .16)); }
    else { orbit.az += dx * .006; if (!drag.touch) orbit.el = Math.max(.03, Math.min(1.2, orbit.el + dy * .004)); }
  });
  function up(e) { delete pts[e.pointerId]; pinch = null; if (!Object.keys(pts).length) drag = null; }
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', function (e) { if (e.pointerType === 'touch') up(e); });
  canvas.addEventListener('wheel', function (e) {
    if (mode === 'pano') { e.preventDefault(); panoCam.fov = Math.max(45, Math.min(100, panoCam.fov + e.deltaY * .03)); panoCam.updateProjectionMatrix(); return; }
    if (!e.ctrlKey && Math.abs(e.deltaY) < 40 && !e.shiftKey) return; /* trackpad: gewoon scrollen */
    if (e.ctrlKey) { e.preventDefault(); orbit.zoom = Math.min(1.6, Math.max(.55, orbit.zoom * (1 + e.deltaY * .01))); }
  }, { passive: false });

  /* ---------- geluid ---------- */
  var audio = { start: new Audio(), rev: new Audio() }, playing = null;
  audio.start.preload = audio.rev.preload = 'none';
  var engine = { level: 0, lights: 0, lightsT: 0, on: false };
  function stopSound() { ['start', 'rev'].forEach(function (k) { audio[k].pause(); try { audio[k].currentTime = 0; } catch (e) { } }); playing = null; syncButtons(); }
  function play(kind, force) {
    if (!force && playing === kind && !audio[kind].paused) { stopSound(); return; }
    stopSound();
    var a = audio[kind], src = 'audio/' + CARS[cur].id + '-' + kind + '.mp3';
    if (a.getAttribute('src') !== src) a.setAttribute('src', src);
    playing = kind; engine.on = true; engine.lightsT = 1; $('#tacho').classList.add('live');
    var p = a.play(); if (p && p.catch) p.catch(function () { playing = null; syncButtons(); });
    syncButtons();
  }
  ['start', 'rev'].forEach(function (k) { audio[k].addEventListener('ended', function () { if (playing === k) playing = null; syncButtons(); }); });
  function syncButtons() {
    $('#btnStart').classList.toggle('on', drive.on || playing === 'start'); $('#btnRev').classList.toggle('on', playing === 'rev' || !!drive.pendingGas); $('#btnRevIn').classList.toggle('on', playing === 'rev');
    document.querySelectorAll('[data-sound]').forEach(function (b) { b.classList.toggle('on', playing === b.dataset.sound); });
    $('#btnStart').querySelector('span').textContent = drive.on || (!ok && playing === 'start') ? 'Stop' : 'Start motor';
  }
  function targetLevel() {
    if (!playing) return engine.on ? .06 : 0;
    var a = audio[playing], env = CARS[cur].env[playing], i = Math.floor(a.currentTime * 20);
    return Math.max(.06, env[Math.min(env.length - 1, i)] || 0);
  }

  /* ---------- toerenteller ---------- */
  var needle, maxK = 9;
  function drawTacho() {
    var red = CARS[cur].redline; maxK = Math.ceil(red / 1000) + 1;
    var s = '', a0 = -210, sweep = 240, i;
    function pt(a, r) { var q = a * Math.PI / 180; return (100 + Math.cos(q) * r).toFixed(1) + ' ' + (100 + Math.sin(q) * r).toFixed(1); }
    s += '<circle cx="100" cy="100" r="96" fill="rgba(8,8,10,.72)" stroke="rgba(255,255,255,.14)"/>';
    var ar = a0 + sweep * (red / 1000) / maxK;
    s += '<path d="M' + pt(ar, 86) + ' A86 86 0 0 1 ' + pt(a0 + sweep, 86) + '" fill="none" stroke="#ff4b1f" stroke-width="6"/>';
    for (i = 0; i <= maxK; i++) {
      var a = a0 + sweep * i / maxK;
      s += '<path d="M' + pt(a, 90) + ' L' + pt(a, 76) + '" stroke="#fff" stroke-width="2.4"/>';
      s += '<text x="' + pt(a, 62).split(' ')[0] + '" y="' + (parseFloat(pt(a, 62).split(' ')[1]) + 5) + '" fill="#e8e2dd" font-family="Saira Condensed,Arial Narrow,sans-serif" font-size="15" font-weight="700" text-anchor="middle">' + i + '</text>';
      if (i < maxK) { var b = a + sweep / maxK / 2; s += '<path d="M' + pt(b, 90) + ' L' + pt(b, 83) + '" stroke="rgba(255,255,255,.5)" stroke-width="1.2"/>'; }
    }
    s += '<g id="needle"><path d="M100 100 L100 22" stroke="#ff4b1f" stroke-width="3.4" stroke-linecap="round"/></g><circle cx="100" cy="100" r="9" fill="#d2b29c"/>';
    $('#tachoSvg').innerHTML = s; needle = $('#needle');
  }
  function setRpm(level) {
    var red = CARS[cur].redline, rpm = engine.on ? 850 + (red - 850) * Math.pow(Math.max(0, level - .06) / .94, .85) : 0;
    var ang = -120 + 240 * (rpm / 1000) / maxK;
    if (needle) needle.setAttribute('transform', 'rotate(' + ang.toFixed(1) + ' 100 100)');
    $('#rpm').textContent = (Math.round(rpm / 50) * 50).toLocaleString('nl-NL');
  }

  /* ---------- auto kiezen ---------- */
  function waLink(c, extra) {
    var t = 'Goedendag, ik wil graag de ' + c.brand + ' ' + c.model + ' komen bekijken in de showroom van Louwman Exclusive.' + (extra || '') + ' Wanneer kan ik terecht?';
    return { url: WA ? 'https://wa.me/' + WA + '?text=' + encodeURIComponent(t) : 'mailto:info@louwmanexclusive.nl?subject=' + encodeURIComponent('Bezichtiging ' + c.brand + ' ' + c.model) + '&body=' + encodeURIComponent(t), text: t };
  }
  function specVal(c, key) { for (var i = 0; i < c.specs.length; i++) if (c.specs[i][0].indexOf(key) === 0) return c.specs[i][1]; return ''; }
  function shortPk(c) { return specVal(c, 'Vermogen').split('(')[0].trim(); }

  function select(i, scroll) {
    if (drive.on) stopDrive(true);
    cur = (i + CARS.length) % CARS.length; var c = CARS[cur];
    stopSound(); engine.on = false; engine.level = 0; $('#tacho').classList.remove('live');
    if (mode !== 'show') leave(true);
    stageEl.classList.add('is-switching');
    setTimeout(function () {
      $('#carBrand').textContent = c.brand; $('#carModel').textContent = c.model; $('#carTag').textContent = c.tag;
      $('#chips').innerHTML = '<li><b>' + shortPk(c) + '</b><span>Vermogen</span></li><li><b>' + specVal(c, '0-100') + '</b><span>0 tot 100</span></li><li><b>' + specVal(c, 'Topsnelheid') + '</b><span>Top</span></li><li><b>' + c.price.replace(',-', '') + '</b><span>Prijs</span></li>';
      stageEl.classList.remove('is-switching');
    }, 180);
    loadCar3D(); drawTacho(); setRpm(0);
    orbit.auto = true; orbit.zoom = 1; orbit.el = .2;
    document.querySelectorAll('.thumb').forEach(function (t, k) { t.classList.toggle('active', k === cur); t.setAttribute('aria-selected', k === cur); if (k === cur && t.scrollIntoView) { var p = t.parentNode; p.scrollTo({ left: t.offsetLeft - p.clientWidth / 2 + t.clientWidth / 2, behavior: 'smooth' }); } });
    fillDetail(c);
    if (scroll) stageEl.scrollIntoView({ behavior: 'smooth' });
  }

  var galleryList = [], lbIndex = 0;
  function fillDetail(c) {
    $('#dEngine').textContent = c.engine;
    $('#dName').textContent = c.brand + ' ' + c.model; $('#dTag').textContent = c.tag;
    $('#dSpecs').innerHTML = c.specs.map(function (s) { return '<div><dt>' + s[0] + '</dt><dd>' + s[1] + '</dd></div>'; }).join('');
    $('#dPrice').textContent = c.price;
    galleryList = c.ext.concat(c.int);
    var g = $('#gallery'); g.innerHTML = ''; g.scrollLeft = 0;
    galleryList.forEach(function (src, k) { var b = el('button'); b.setAttribute('aria-label', 'Foto ' + (k + 1) + ' vergroten'); var im = el('img'); im.loading = 'lazy'; im.src = src; im.alt = c.brand + ' ' + c.model; b.appendChild(im); b.onclick = function () { openLb(k); }; g.appendChild(b); });
    $('#rName').textContent = c.model; $('#rFrom').textContent = c.price;
    $('#rSendLabel').textContent = WA ? 'Stuur bericht via WhatsApp' : 'Stuur bericht per e-mail';
    updateRent(); drawWave();
  }
  function updateRent() {
    var c = CARS[cur], d = $('#rDate').value, extra = '';
    if (d) { var dt = new Date(d + 'T12:00:00'); extra += ' Mijn voorkeur is ' + dt.toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + '.'; }
    var w = waLink(c, extra); $('#rSend').href = w.url; $('#rPreview').textContent = w.text;
  }
  $('#rDate').addEventListener('input', updateRent);
  $('#rentForm').addEventListener('submit', function (e) { e.preventDefault(); });
  try { $('#rDate').min = new Date().toISOString().slice(0, 10); } catch (e) { }

  function drawWave() {
    var cv = $('#wave'), x = cv.getContext('2d'), env = CARS[cur].env.rev, w = cv.width, h = cv.height, n = env.length, bw = w / n;
    x.clearRect(0, 0, w, h);
    var prog = playing === 'rev' ? audio.rev.currentTime * 20 : -1;
    for (var i = 0; i < n; i++) { var v = Math.max(.05, env[i]) * h * .92; x.fillStyle = i <= prog ? '#ff4b1f' : 'rgba(210,178,156,.55)'; x.fillRect(i * bw, (h - v) / 2, Math.max(1, bw - 1.2), v); }
  }

  /* ---------- lijsten opbouwen ---------- */
  function buildLists() {
    var th = $('#thumbs'), cards = $('#cards');
    CARS.forEach(function (c, i) {
      var b = el('button', 'thumb', '<img src="' + c.cut.replace('-cut', '-thumb') + '" alt=""><span>' + c.brand + '</span><b>' + c.model + '</b>');
      b.setAttribute('role', 'tab'); b.onclick = function () { select(i); }; th.appendChild(b);
      var w = waLink(c);
      var card = el('article', 'card', '<div class="card-img"><img src="' + c.cut + '" alt="' + c.brand + ' ' + c.model + '" loading="lazy"></div><small>' + c.brand + '</small><h3>' + c.model + '</h3><p>' + c.tag + '</p>' +
        '<div class="card-row"><span>' + shortPk(c) + ' · ' + specVal(c, 'Topsnelheid') + '</span><span><b>' + c.price + '</b></span></div>' +
        '<div class="card-btns"><button class="btn btn-dark">Bekijk in 3D</button><a class="btn btn-wa" target="_blank" rel="noopener" href="' + w.url + '">' + WAICON + '<span>Bezichtigen</span></a></div>');
      card.querySelector('.card-img').onclick = card.querySelector('button').onclick = function () { select(i, true); };
      cards.appendChild(card);
    });
  }

  /* ---------- lightbox ---------- */
  function openLb(k) { lbIndex = k; $('#lbImg').src = galleryList[k]; $('#lightbox').hidden = false; }
  function stepLb(d) { lbIndex = (lbIndex + d + galleryList.length) % galleryList.length; $('#lbImg').src = galleryList[lbIndex]; }
  $('#lbClose').onclick = function () { $('#lightbox').hidden = true; };
  $('#lightbox').addEventListener('click', function (e) { if (e.target === this) this.hidden = true; });
  $('#lbPrev').onclick = function () { stepLb(-1); }; $('#lbNext').onclick = function () { stepLb(1); };

  /* ---------- instappen ---------- */
  var panoTex = null, photoIdx = 0, photoTimer = null;
  function loadPano(id, done) {
    window.BV_PANO = window.BV_PANO || {};
    function use() { var im = new Image(); im.onload = function () { var t = new T.Texture(im); t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; done(t); }; im.onerror = function () { done(null); }; im.src = window.BV_PANO[id]; }
    if (window.BV_PANO[id]) return use();
    var s = document.createElement('script'); s.src = 'js/pano/' + id + '.js'; s.onload = use; s.onerror = function () { done(null); }; document.head.appendChild(s);
  }
  function showPhotos(c) {
    var box = $('#insidePhotos'), list = c.int.length ? c.int : c.ext; box.innerHTML = '';
    list.forEach(function (src, k) { var im = el('img'); im.src = src; im.alt = 'Interieur ' + c.brand + ' ' + c.model; if (!k) im.className = 'on'; box.appendChild(im); });
    var imgs = box.querySelectorAll('img'); photoIdx = 0;
    function go(d) { imgs[photoIdx].classList.remove('on'); photoIdx = (photoIdx + d + imgs.length) % imgs.length; imgs[photoIdx].classList.add('on'); }
    if (imgs.length > 1) {
      var p = el('button', 'arrow arrow-prev', '<svg viewBox="0 0 24 24"><path d="M15 4 7 12l8 8"/></svg>'), n = el('button', 'arrow arrow-next', '<svg viewBox="0 0 24 24"><path d="m9 4 8 8-8 8"/></svg>');
      p.setAttribute('aria-label', 'Vorige foto'); n.setAttribute('aria-label', 'Volgende foto');
      p.onclick = function () { go(-1); restart(); }; n.onclick = function () { go(1); restart(); }; box.appendChild(p); box.appendChild(n);
    }
    function restart() { clearInterval(photoTimer); photoTimer = setInterval(function () { go(1); }, 5000); }
    restart(); box.classList.add('show');
  }
  function enter() {
    if (mode !== 'show' || drive.on) return;
    finishReveal();
    var c = CARS[cur], fade = $('#fade'); fade.classList.add('on'); orbit.auto = false;
    var arrive = function (tex) {
      if (tex) { if (panoTex) panoTex.dispose(); panoTex = tex; panoMesh.material.map = tex; panoMesh.material.needsUpdate = true; look.lon = 0; look.lat = -8; mode = 'pano'; $('#hintIn').textContent = 'Sleep om rond te kijken'; }
      else { mode = 'photos'; showPhotos(c); $('#hintIn').textContent = 'Echte foto\'s van het interieur'; }
      $('#hintIn').classList.remove('gone');
      $('#insideName').textContent = c.brand + ' ' + c.model; $('#inside').hidden = false; stageEl.classList.add('is-inside');
      setTimeout(function () { fade.classList.remove('on'); }, 80);
    };
    setTimeout(function () { if (c.pano && ok) loadPano(c.id, arrive); else arrive(null); }, 460);
  }
  function leave(instant) {
    if (mode === 'show') return;
    var fade = $('#fade');
    var out = function () { mode = 'show'; clearInterval(photoTimer); $('#insidePhotos').classList.remove('show'); $('#insidePhotos').innerHTML = ''; $('#inside').hidden = true; stageEl.classList.remove('is-inside'); fade.classList.remove('on'); orbit.auto = true; };
    if (instant) return out(); fade.classList.add('on'); setTimeout(out, 460);
  }

  /* ---------- knoppen ---------- */
  $('#btnStart').onclick = function () { if (!ok || !window.BVDrive) return play('start'); if (drive.on) stopDrive(); else startDrive(); };
  $('#btnRev').onclick = function () { if (!ok || !window.BVDrive) return play('rev'); if (!drive.on) startDrive(); gas(); };
  $('#btnRevIn').onclick = function () { play('rev'); };
  $('#speed').addEventListener('input', function () { drive.slider = this.value / 100; drive.ramp = null; drive.stopping = false; if (!drive.on && this.value > 0) startDrive(); });
  document.querySelectorAll('[data-sound]').forEach(function (b) { b.onclick = function () { play(b.dataset.sound); }; });
  $('#btnEnv').onclick = function () { envIdx = (envIdx + 1) % ENVS.length; flash(function () { applyLook(envIdx); $('#envName').textContent = ENVS[envIdx].name.split(',')[0].replace(' bij nacht', ''); }); };
  $('#btnDoor').onclick = function () { if (!car || !car.doors || drive.on || drive.wait) return; finishReveal(); car.doorT = car.doorT ? 0 : 1; };
  $('#btnIn').onclick = enter; $('#btnOut').onclick = function () { leave(); };
  $('#prev').onclick = function () { select(cur - 1); }; $('#next').onclick = function () { select(cur + 1); };
  document.addEventListener('keydown', function (e) {
    if (!$('#lightbox').hidden) { if (e.key === 'Escape') $('#lightbox').hidden = true; if (e.key === 'ArrowLeft') stepLb(-1); if (e.key === 'ArrowRight') stepLb(1); return; }
    if (/INPUT|SELECT|TEXTAREA/.test((e.target.tagName || ''))) return;
    if (e.key === 'Escape') { leave(); stopDrive(); }
    if (mode === 'show' && !drive.on && e.key === 'ArrowLeft') select(cur - 1);
    if (mode === 'show' && !drive.on && e.key === 'ArrowRight') select(cur + 1);
  });

  /* ---------- lus ---------- */
  var last = performance.now(), visible = true, shade = $('.stage-shade'), tachoEl = $('#tacho'), waveTick = 0;
  if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (!visible && drive.on) stopDrive(true); }, { threshold: .02 }).observe(stageEl);
  /* geen geluid meer als de bezoeker naar een ander tabblad of programma gaat */
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) return;
    if (drive.on) stopDrive(true); else stopSound();
    if (syn) syn.master.gain.setValueAtTime(0, syn.c.currentTime);
  });
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(.05, (now - last) / 1000); last = now;
    var tl = targetLevel(); engine.level += (tl - engine.level) * Math.min(1, dt * (tl > engine.level ? 22 : 7));
    engine.lights += (engine.lightsT - engine.lights) * Math.min(1, dt * 3);
    var lv = engine.level, hot = Math.max(0, lv - .1), v = 0, mps = 0;
    if (drive.on) {
      if (drive.starting) {
        drive.startT += dt; var at = playing === 'start' ? audio.start.currentTime : drive.startT;
        if (at >= drive.brul || drive.startT > drive.brul + 1.5) { drive.starting = false; if (drive.pendingGas) { drive.pendingGas = false; gas(); } syncButtons(); }
      }
      if (drive.ramp) { var rp = drive.ramp; rp.t += dt; var rq = ez(rp.t / rp.dur); drive.slider = rp.from + (1 - rp.from) * rq; $('#speed').value = Math.round(drive.slider * 100); if (rp.t >= rp.dur) drive.ramp = null; }
      var dv = (drive.starting ? 0 : drive.slider) - drive.v, pv = drive.v; drive.v += dv * Math.min(1, dt * (drive.stopping ? 3.2 : dv > 0 ? 1.5 : 2.2));
      drive.acc += ((drive.v - pv) / Math.max(dt, .001) - drive.acc) * Math.min(1, dt * 6);
      v = drive.v; mps = v * drive.top / 3.6; drive.s += mps * dt;
      var gg = v * 6.999, gl = v < .012 ? .06 : .3 + .66 * (gg - Math.floor(gg));
      lv = Math.max(lv, gl); hot = Math.max(hot, Math.min(1, Math.max(0, drive.acc) * 2.4));
      $('#kmh').textContent = Math.round(v * drive.top);
      synthUpdate(gl, v, Math.min(1, Math.max(0, drive.acc) * 3));
      if (drive.stopping && v < .03) stopDrive();
    }
    setRpm(lv);
    tachoEl.style.transform = hot > .3 ? 'translate(' + ((Math.random() - .5) * hot * 3).toFixed(1) + 'px,' + ((Math.random() - .5) * hot * 3).toFixed(1) + 'px)' : '';
    shade.style.boxShadow = (hot > .05 ? 'inset 0 0 ' + (120 + hot * 160) + 'px rgba(255,75,31,' + (hot * .3).toFixed(3) + ')' : 'inset 0 0 0 transparent') + (v > .05 ? ',inset 0 0 ' + Math.round(120 + v * 220) + 'px rgba(0,0,0,' + (v * .34).toFixed(3) + ')' : '');
    if (playing === 'rev' && (waveTick++ % 3 === 0)) drawWave(); else if (!playing && waveTick) { waveTick = 0; drawWave(); }
    if (!ok || !visible) return;
    if (!car) { if (mode === 'show') { placeCamera(0); renderer.render(scene, camera); } return; }
    if (mode === 'pano') {
      var lo = look.lon * Math.PI / 180, la = look.lat * Math.PI / 180, sh = hot * .012;
      panoCam.position.set((Math.random() - .5) * sh * 6, (Math.random() - .5) * sh * 6, 0);
      panoCam.lookAt(panoCam.position.x + Math.cos(la) * Math.cos(lo), panoCam.position.y + Math.sin(la), Math.cos(la) * Math.sin(lo));
      panoCam.rotation.z += (Math.random() - .5) * sh;
      renderer.render(panoScene, panoCam); return;
    }
    if (mode === 'photos') return;
    orbit.idle += dt; if (!orbit.auto && orbit.idle > 7 && !drag && !drive.on) orbit.auto = true;
    if (orbit.auto && !drag) orbit.az += dt * .14;
    if (drag) orbit.goto = null;
    if (orbit.goto) { var da = Math.atan2(Math.sin(orbit.goto.az - orbit.az), Math.cos(orbit.goto.az - orbit.az)); orbit.az += da * Math.min(1, dt * 2.2); orbit.el += (orbit.goto.el - orbit.el) * Math.min(1, dt * 2.2); if (Math.abs(da) < .01) orbit.goto = null; }
    if (car.rv) stepReveal(dt);
    if (car.doors && car.doors.length) {
      var dd = car.doorT - car.door; if (Math.abs(dd) > .0005) { car.door += Math.sign(dd) * Math.min(Math.abs(dd), dt / (car.doorT ? 1.5 : 1.05)); var de = ez(car.door); for (var di = 0; di < car.doors.length; di++) { var dq = car.doors[di]; dq.quaternion.setFromAxisAngle(dq.userData.ax, dq.userData.ang * de); if (car.door <= 0) dq.position.set(0, 0, 0); else dq.position.copy(dq.userData.p).applyQuaternion(dq.quaternion).multiplyScalar(-1).add(dq.userData.p); if (car.mdoors[di]) { car.mdoors[di].quaternion.copy(dq.quaternion); car.mdoors[di].position.copy(dq.position); } } }
      if (drive.wait && car.door <= .001) { var ga = drive.gasAfter; drive.gasAfter = false; startDrive(); if (ga) gas(); }
    }
    if (drive.on) {
      var wsp = Math.min(mps / car.wr, 26) * dt; for (var wi = 0; wi < car.wheels.length; wi++) { var wq = car.wheels[wi]; wq.rotation.z += (wq.userData.sgn || (wi % 2 ? -1 : 1)) * wsp; if (car.mwheels[wi]) car.mwheels[wi].rotation.z = wq.rotation.z; }
      car.group.rotation.z = Math.max(-.014, Math.min(.014, -drive.acc * .03));
    }
    drive.amt += ((drive.on ? 1 : 0) - drive.amt) * Math.min(1, dt * 2.4); if (window.BVDrive) window.BVDrive.update(dt, v, mps, drive.amt, now / 1000);
    var fovT = 32 + (drive.on ? 7 * v * v : 0); if (Math.abs(camera.fov - fovT) > .03) { camera.fov += (fovT - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix(); }
    car.head.emissiveIntensity = engine.lights * 2.4; car.tail.emissiveIntensity = engine.lights * (1.1 + hot * 3); car.screen.emissiveIntensity = engine.lights * .9;
    var vib = hot + v * v * .7; car.group.position.y = vib * (Math.random() - .5) * .006; car.group.rotation.x = vib * (Math.random() - .5) * .004;
    for (var i = 0; i < sprites.length; i++) {
      var s = sprites[i], f = Math.pow(hot, 1.6), sc = .12 + f * .85 + Math.random() * f * .2;
      s.material.opacity = Math.min(1, f * 1.6); s.scale.set(sc, sc, 1);
      s.position.copy(s.userData.base).addScaledVector(s.userData.dir, f * .22);
    }
    placeCamera(hot * .02 + v * v * .022);
    if (window.BVEnv && window.BVEnv.cull) window.BVEnv.cull(camera.position.x, camera.position.z);
    renderer.render(scene, camera);
  }

  window.BVX = { orbit: orbit, select: function (i) { select(i); }, engine: engine, drive: drive, car: function () { return car; }, sound: function () { return syn ? { loop: syn.loopId, src: !!syn.src, rate: syn.src ? +syn.src.playbackRate.value.toFixed(2) : 0, gain: syn.lg ? +syn.lg.gain.value.toFixed(2) : 0, state: syn.c.state } : null; }, snap: function (dtMs) { visible = true; last = performance.now() - (dtMs || 16); frame(performance.now()); return canvas.toDataURL('image/jpeg', .8); } };
  /* ---------- start ---------- */
  buildLists();
  if (ok) { initThree(); resize(); window.addEventListener('resize', resize); if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas); }
  else { stageEl.classList.add('no-3d'); no3D(); hideLoader(); }
  select(0);
  requestAnimationFrame(frame);
  setTimeout(function () { }, 6000);
})();
