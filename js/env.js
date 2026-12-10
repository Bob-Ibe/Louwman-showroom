/* Louwman Exclusive: de twee omgevingen uit de 720S-reportage, nagebouwd in 3D */
(function () {
  'use strict';
  var T = THREE;
  function tex(w, h, draw, rx, ry) {
    var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (rx) t.repeat.set(rx, ry || rx); return t;
  }
  function speckle(x, w, h, n, a) { for (var i = 0; i < n; i++) { x.fillStyle = 'rgba(' + (Math.random() < .5 ? '255,255,255,' : '0,0,0,') + (Math.random() * a).toFixed(3) + ')'; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }
  function grad(x, x0, y0, x1, y1, st) { var g = x.createLinearGradient(x0, y0, x1, y1); st.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g; }
  function glow(x, cx, cy, rx, ry, col, a) { x.save(); x.translate(cx, cy); x.scale(rx, ry); var g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); x.globalAlpha = a == null ? 1 : a; x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill(); x.restore(); }
  function std(col, rough, metal, extra) { var m = new T.MeshStandardMaterial({ color: col, roughness: rough == null ? .9 : rough, metalness: metal || 0 }); if (extra) for (var k in extra) m[k] = extra[k]; return m; }
  function add(g, geo, mat, x, y, z) { var m = new T.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); g.add(m); return m; }
  function ground(g, t, size, mat) { var geo = new T.PlaneGeometry(size, size); geo.rotateX(-Math.PI / 2); mat.map = t; var m = add(g, geo, mat, 0, -.002, 0); m.renderOrder = -2; return m; }
  function dome(g, draw) {
    var c = document.createElement('canvas'); c.width = 1024; c.height = 512; draw(c.getContext('2d'), 1024, 512);
    var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    var sg = new T.SphereGeometry(420, 40, 24); sg.scale(1, 1, -1);
    var m = add(g, sg, new T.MeshBasicMaterial({ map: t, side: T.DoubleSide, fog: false, depthWrite: false })); m.renderOrder = -6; return c;
  }
  function envFrom(base, draw) { /* reflectiekaart: de lucht plus wat er om de auto staat */
    var c = document.createElement('canvas'); c.width = 1024; c.height = 512; var x = c.getContext('2d'); x.drawImage(base, 0, 0); draw(x, 1024, 512);
    var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.mapping = T.EquirectangularReflectionMapping; return t;
  }
  function tree(g, x, z, h, col) {
    var tr = new T.Group(); add(tr, new T.CylinderGeometry(.09, .15, h * .55, 7), std(0x2b231d, 1), 0, h * .275, 0);
    for (var i = 0; i < 5; i++) { var b = add(tr, new T.IcosahedronGeometry(h * (.2 + Math.random() * .1), 2), std(col, 1), (Math.random() - .5) * h * .3, h * (.6 + Math.random() * .3), (Math.random() - .5) * h * .3); b.scale.y = .85; }
    tr.position.set(x, 0, z); g.add(tr);
  }
  function facade(wall, frame, glass, cols, rows, arcade) {
    return function (x, w, h) {
      x.fillStyle = wall; x.fillRect(0, 0, w, h); speckle(x, w, h, 9000, .1);
      x.fillStyle = 'rgba(0,0,0,.14)'; for (var y = 0; y < h; y += 6) x.fillRect(0, y, w, 1);
      var cw = w / cols, rh = h * (arcade ? .82 : 1) / rows;
      for (var r = 0; r < rows; r++) for (var c2 = 0; c2 < cols; c2++) {
        var px = c2 * cw + cw * .22, py = r * rh + rh * .16, ww = cw * .56, wh = rh * .68;
        x.fillStyle = frame; x.fillRect(px - 3, py - 3, ww + 6, wh + 6); x.fillStyle = glass; x.fillRect(px, py, ww, wh);
        x.fillStyle = 'rgba(255,255,255,' + (.05 + Math.random() * .16) + ')'; x.fillRect(px, py, ww, wh * .5);
        x.fillStyle = frame; x.fillRect(px + ww / 2 - 1.5, py, 3, wh); x.fillRect(px, py + wh * .35, ww, 3);
      }
      if (arcade) { x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(0, h * .82, w, h * .18); x.fillStyle = wall; for (var k = 0; k <= cols; k += 2) x.fillRect(k * cw - cw * .12, h * .82, cw * .24, h * .18); }
    };
  }

  /* ---------- 1. onder het tramviaduct, Den Haag ---------- */
  function viaduct(g) {
    var sky = dome(g, function (x, w, h) {
      x.fillStyle = grad(x, 0, 0, 0, h, [[0, '#aeb6bd'], [.3, '#cfd3d4'], [.5, '#e6e2d9'], [.5, '#4a4541'], [1, '#2a2725']]); x.fillRect(0, 0, w, h);
      for (var i = 0; i < 26; i++) glow(x, Math.random() * w, h * (.12 + Math.random() * .3), 90 + Math.random() * 130, 16 + Math.random() * 22, 'rgba(255,255,255,.5)', .5);
    });
    ground(g, tex(512, 512, function (x, w, h) {
      x.fillStyle = '#3b3632'; x.fillRect(0, 0, w, h); speckle(x, w, h, 16000, .12);
      for (var r = 0; r < 4; r++) for (var c = 0; c < 3; c++) { x.fillStyle = 'rgba(' + (Math.random() < .5 ? '255,240,225' : '0,0,0') + ',' + (Math.random() * .07).toFixed(3) + ')'; x.fillRect(c * 171 + (r % 2 ? 85 : 0) - 86, r * 128, 171, 128); x.fillRect(c * 171 + (r % 2 ? 85 : 0) + 426, r * 128, 171, 128); }
      x.fillStyle = 'rgba(12,10,9,.9)'; for (r = 0; r < 4; r++) { x.fillRect(0, r * 128, w, 3); for (c = 0; c < 4; c++) x.fillRect(c * 171 + (r % 2 ? 85 : 0), r * 128, 3, 128); }
    }, 46), 220, std(0xffffff, .5, .05, { envMapIntensity: .55 }));
    /* het viaduct: stalen ringen met een net van diagonalen, op V-pijlers */
    var VZ = -6.2, VY = 8.7, VR = 4.5, steel = std(0xc3c6c8, .45, .7);
    var net = tex(256, 256, function (x, w, h) { x.clearRect(0, 0, w, h); x.strokeStyle = '#d9dbdc'; x.lineWidth = 16; x.lineCap = 'square'; for (var i = -1; i <= 1; i++) { x.beginPath(); x.moveTo(i * w, 0); x.lineTo(i * w + w, h); x.stroke(); x.beginPath(); x.moveTo(i * w + w, 0); x.lineTo(i * w, h); x.stroke(); } }, 9, 32);
    var tube = add(g, new T.CylinderGeometry(VR, VR, 190, 48, 1, true), new T.MeshStandardMaterial({ map: net, transparent: true, alphaTest: .35, side: T.DoubleSide, roughness: .5, metalness: .6 }), 0, VY, VZ); tube.rotation.z = Math.PI / 2;
    for (var i = -11; i <= 11; i++) { var ring = add(g, new T.TorusGeometry(VR, .16, 8, 48), steel, i * 8.3, VY, VZ); ring.rotation.y = Math.PI / 2; }
    add(g, new T.BoxGeometry(190, .5, 5.6), std(0x3a3b3d, .8), 0, VY - 2.3, VZ);
    add(g, new T.BoxGeometry(190, .5, 1.1), std(0xcfd2d4, .5, .5), 0, VY + VR - .2, VZ);
    var conc = std(0x77726b, .95), shade = new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .3, depthWrite: false });
    [-63, -21, 21, 63].forEach(function (cx) {
      [-1, 1].forEach(function (sd) { var col = add(g, new T.CylinderGeometry(.5, .9, 6.6, 14), conc, cx, 3.15, VZ + sd * 1.45); col.rotation.x = -sd * .38; });
      add(g, new T.CylinderGeometry(1.5, 1.7, .5, 18), conc, cx, .25, VZ);
    });
    var sh = new T.PlaneGeometry(190, 15); sh.rotateX(-Math.PI / 2); add(g, sh, new T.MeshBasicMaterial({ map: tex(8, 64, function (x, w, h) { x.fillStyle = grad(x, 0, 0, 0, h, [[0, 'rgba(0,0,0,0)'], [.35, 'rgba(0,0,0,1)'], [.65, 'rgba(0,0,0,1)'], [1, 'rgba(0,0,0,0)']]); x.fillRect(0, 0, w, h); }), transparent: true, opacity: .34, depthWrite: false }), 0, .006, VZ);
    void shade;
    /* bakstenen gebouw met arcade, erachter en ernaast */
    var brick = tex(1024, 512, facade('#6a3f2e', '#e9e4da', '#1c2126', 12, 5, true), 1, 1);
    add(g, new T.BoxGeometry(74, 26, 18), std(0xffffff, .95, 0, { map: brick }), -22, 13, -32);
    var brick2 = tex(1024, 512, facade('#73483a', '#ddd6ca', '#20262b', 9, 6, false), 1, 1);
    add(g, new T.BoxGeometry(40, 32, 20), std(0xffffff, .95, 0, { map: brick2 }), 58, 16, -38);
    add(g, new T.BoxGeometry(60, 20, 18), std(0xffffff, .95, 0, { map: brick2 }), -30, 10, 46);
    /* glazen torens */
    var glassT = function (a, b) { return tex(512, 1024, function (x, w, h) { x.fillStyle = a; x.fillRect(0, 0, w, h); for (var r = 0; r < 44; r++) for (var c = 0; c < 12; c++) { x.fillStyle = 'rgba(' + (Math.random() < .5 ? '255,255,255' : '20,30,40') + ',' + (.04 + Math.random() * .2).toFixed(3) + ')'; x.fillRect(c * w / 12 + 3, r * h / 44 + 3, w / 12 - 6, h / 44 - 6); } x.fillStyle = b; for (r = 0; r < 44; r++) x.fillRect(0, r * h / 44, w, 2); for (c = 0; c < 12; c++) x.fillRect(c * w / 12, 0, 2, h); }, 1, 1); };
    add(g, new T.BoxGeometry(22, 88, 22), std(0xffffff, .3, .5, { map: glassT('#8d9aa3', '#e8ecee') }), 86, 44, 4);
    add(g, new T.BoxGeometry(26, 66, 24), std(0xffffff, .3, .5, { map: glassT('#7b8a94', '#d7dde0') }), 104, 33, -48);
    add(g, new T.BoxGeometry(24, 74, 22), std(0xffffff, .3, .5, { map: glassT('#96a3ab', '#eef1f2') }), -96, 37, 12);
    add(g, new T.BoxGeometry(30, 52, 22), std(0xffffff, .3, .5, { map: glassT('#84919a', '#dfe4e6') }), 40, 26, 70);
    for (i = 0; i < 9; i++) { tree(g, -34 + i * 9.5, 13.5 + (i % 2) * .8, 6.5 + Math.random() * 2, i % 3 ? 0x6f7a3a : 0x8c8436); }
    for (i = 0; i < 5; i++) tree(g, -28 + i * 13, -19, 7, 0x66733a);
    for (i = 0; i < 6; i++) { add(g, new T.CylinderGeometry(.06, .08, 5.2, 6), std(0x2a2c2e, .6, .6), -40 + i * 16, 2.6, 9); add(g, new T.BoxGeometry(.5, .12, .22), std(0x2a2c2e, .6, .6), -40 + i * 16, 5.2, 8.8); }
    return envFrom(sky, function (x, w, h) {
      /* -Z ligt op u = .25: daar staan het viaduct en het bakstenen gebouw */
      x.fillStyle = '#5a382b'; x.fillRect(w * .1, h * .5 - 62, w * .3, 62);
      x.fillStyle = '#6f777c'; x.fillRect(w * .46, h * .5 - 150, w * .06, 150); x.fillRect(w * .92, h * .5 - 130, w * .06, 130); x.fillRect(w * .66, h * .5 - 80, w * .07, 80);
      x.fillStyle = '#5f6a33'; for (var i = 0; i < 12; i++) { x.beginPath(); x.arc(w * (.64 + i * .02), h * .5 - 14, 16, 0, 7); x.fill(); }
      x.fillStyle = 'rgba(70,72,74,.92)'; x.fillRect(w * .02, 26, w * .46, 150);
      x.strokeStyle = 'rgba(225,228,230,.35)'; x.lineWidth = 5; for (i = 0; i < 26; i++) { x.beginPath(); x.moveTo(w * .02 + i * 22, 26); x.lineTo(w * .02 + i * 22 + 60, 176); x.stroke(); x.beginPath(); x.moveTo(w * .02 + i * 22 + 60, 26); x.lineTo(w * .02 + i * 22, 176); x.stroke(); }
      for (i = 0; i < 6; i++) glow(x, w * .04 + i * 78 + 23, 100, 60, 50, 'rgba(245,246,246,.6)', .7);
    });
  }

  /* ---------- 2. de gouden wand bij nacht ---------- */
  function goldwall(g) {
    var sky = dome(g, function (x, w, h) {
      x.fillStyle = grad(x, 0, 0, 0, h, [[0, '#020203'], [.5, '#06060a'], [.5, '#050505'], [1, '#000']]); x.fillRect(0, 0, w, h);
      for (var i = 0; i < 160; i++) { x.fillStyle = 'rgba(255,255,255,' + (.15 + Math.random() * .5) + ')'; x.fillRect(Math.random() * w, Math.random() * h * .42, 1.3, 1.3); }
    });
    ground(g, tex(512, 512, function (x, w, h) {
      x.fillStyle = '#1d1a17'; x.fillRect(0, 0, w, h); speckle(x, w, h, 14000, .1);
      for (var r = 0; r < 16; r++) for (var c = 0; c < 8; c++) { x.fillStyle = 'rgba(' + (Math.random() < .5 ? '255,230,200' : '0,0,0') + ',' + (Math.random() * .06).toFixed(3) + ')'; x.fillRect(c * 64 + (r % 2 ? 32 : 0) - 32, r * 32, 64, 32); x.strokeStyle = 'rgba(0,0,0,.75)'; x.lineWidth = 2; x.strokeRect(c * 64 + (r % 2 ? 32 : 0) - 32, r * 32, 64, 32); }
    }, 70), 220, std(0xffffff, .58, .08, { envMapIntensity: .7 }));
    /* gevouwen gouden gevel met fijne ribbels */
    var rib = tex(256, 64, function (x, w, h) { x.fillStyle = '#fff3d6'; x.fillRect(0, 0, w, h); for (var i = 0; i < w; i += 4) { x.fillStyle = 'rgba(0,0,0,.3)'; x.fillRect(i, 0, 1.4, h); x.fillStyle = 'rgba(255,240,170,.22)'; x.fillRect(i + 2, 0, 1, h); } }, 1, 1);
    var WZ = -12, cols = 12, rows = 3, Wd = 54, Hh = 6.6, P = [], pos = [], uv = [], col = [], r, c;
    for (r = 0; r <= rows; r++) { P.push([]); for (c = 0; c <= cols; c++) P[r].push([(c / cols - .5) * Wd + (r % 2 ? 1.8 : 0) + (Math.random() - .5) * 1.8, r / rows * Hh + (r === rows ? (Math.random() - .5) * .9 : 0), WZ - Math.random() * 2.2 - ((c + r) % 2 ? 1.6 : 0)]); }
    /* licht van onderaf: elk vlak krijgt zijn eigen helderheid, zoals de strijklichten op de echte gevel */
    function tri(a, b, d) {
      var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1; if (nz < 0) l = -l;
      var up = Math.max(0, (-ny / l) * .75 + (nz / l) * .35 + (nx / l) * .28), cy = (a[1] + b[1] + d[1]) / 3, k = (.16 + up * 1.25) * (1.08 - cy / Hh * .55);
      [a, b, d].forEach(function (p) { pos.push(p[0], p[1], p[2]); uv.push(p[0] * .55 + p[1] * .12, p[1] * .08); var f = k * (1.1 - p[1] / Hh * .35); col.push(1.0 * f, (.56 + .1 * Math.min(1, f)) * f, .07 * f); });
    }
    for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) { var a = P[r][c], b = P[r][c + 1], d = P[r + 1][c], e = P[r + 1][c + 1]; if ((r + c) % 2) { tri(a, b, e); tri(a, e, d); } else { tri(a, b, d); tri(b, e, d); } }
    var wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); wg.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); wg.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    add(g, wg, new T.MeshBasicMaterial({ map: rib, vertexColors: true, side: T.DoubleSide }));
    add(g, new T.BoxGeometry(Wd + 4, Hh - .6, 6), std(0x050505, 1), 0, (Hh - .6) / 2, WZ - 6.6);
    [-13, 13].forEach(function (lx) { var l = new T.PointLight(0xffb640, 34, 26, 1.6); l.position.set(lx, 1.6, WZ + 5); g.add(l); });
    var gl = new T.PlaneGeometry(Wd, 11); gl.rotateX(-Math.PI / 2);
    add(g, gl, new T.MeshBasicMaterial({ map: tex(8, 64, function (x, w, h) { x.fillStyle = grad(x, 0, 0, 0, h, [[0, 'rgba(255,180,60,.75)'], [1, 'rgba(255,180,60,0)']]); x.fillRect(0, 0, w, h); }), transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: .22 }), 0, .008, WZ + 5.5);
    var grass = new T.PlaneGeometry(220, 60); grass.rotateX(-Math.PI / 2); add(g, grass, std(0x10180c, 1), 0, .004, 44);
    for (var i = 0; i < 9; i++) tree(g, -50 + i * 12 + Math.random() * 4, 24 + Math.random() * 8, 7 + Math.random() * 3, 0x0b0f08);
    for (i = 0; i < 4; i++) tree(g, 34 + i * 7, -12 - Math.random() * 6, 7, 0x0c0e08);
    return envFrom(sky, function (x, w, h) {
      /* de gouden wand vult de -Z-kant van de reflectie */
      x.fillStyle = grad(x, 0, h * .5 - 150, 0, h * .5, [[0, 'rgba(255,190,70,0)'], [.25, 'rgba(255,196,80,.95)'], [1, 'rgba(214,150,30,1)']]); x.fillRect(w * .06, h * .5 - 150, w * .38, 150);
      for (var i = 0; i < 9; i++) { x.fillStyle = 'rgba(' + (i % 2 ? '255,225,140' : '150,96,10') + ',.5)'; x.beginPath(); x.moveTo(w * .06 + i * 44, h * .5); x.lineTo(w * .06 + i * 44 + 30, h * .5 - 140); x.lineTo(w * .06 + i * 44 + 62, h * .5); x.fill(); }
      glow(x, w * .25, h * .56, 260, 40, 'rgba(255,170,50,.6)', .7);
      glow(x, w * .75, h * .2, 150, 40, 'rgba(150,170,210,.35)', .6);
    });
  }

  var ENVS = [
    { name: 'Tramviaduct, Den Haag', bg: 0xcfd1d0, fog: [0xcfd0cd, 60, 300], key: [0xfff3e2, 1.5, [-9, 16, 12]], rim: .35, hemi: [0xf2f4f6, 0x4a433d, 1.05], exp: .9, shadow: .8, build: viaduct },
    { name: 'Gouden wand bij nacht', bg: 0x030304, fog: [0x030304, 30, 150], key: [0xffe6c0, 1.15, [6, 6, 9]], rim: .6, hemi: [0x8794b0, 0x1a1408, .22], exp: 1.0, shadow: .9, build: goldwall }
  ];
  var built = [], root, pm, cur = null;
  window.BVEnv = {
    ENVS: ENVS,
    init: function (renderer, scene) { root = new T.Group(); scene.add(root); pm = new T.PMREMGenerator(renderer); },
    show: function (i) {
      if (!built[i]) { var g = new T.Group(); root.add(g); var src = ENVS[i].build(g); built[i] = { g: g, env: pm.fromEquirectangular(src).texture }; }
      built.forEach(function (b, n) { if (b) b.g.visible = n === i; });
      cur = built[i]; return built[i].env;
    },
    /* alles wat tussen de camera en de auto in staat even weg, zodat er nooit een boom of pijler voor de auto hangt */
    cull: function (px, pz) {
      if (!cur) return; var d = Math.hypot(px, pz) || 1, nx = -pz / d * 2.7, nz = px / d * 2.7, tri = [[px, pz], [nx, nz], [-nx, -nz]], box = new T.Box3();
      cur.g.children.forEach(function (o) {
        var u = o.userData; if (u.bb === undefined) { box.setFromObject(o); u.bb = box.isEmpty() || box.max.y < .4 || (box.min.x < 0 && box.max.x > 0 && box.min.z < 0 && box.max.z > 0) ? null : [box.min.x - .5, box.max.x + .5, box.min.z - .5, box.max.z + .5]; }
        if (!u.bb) return; var b = u.bb, hit = true, i, j, e, ax, az, mn, mx, t, q;
        if (Math.max(tri[0][0], tri[1][0], tri[2][0]) < b[0] || Math.min(tri[0][0], tri[1][0], tri[2][0]) > b[1] || Math.max(tri[0][1], tri[1][1], tri[2][1]) < b[2] || Math.min(tri[0][1], tri[1][1], tri[2][1]) > b[3]) hit = false;
        for (i = 0; hit && i < 3; i++) { e = tri[(i + 1) % 3]; ax = -(e[1] - tri[i][1]); az = e[0] - tri[i][0]; mn = 1e9; mx = -1e9; for (j = 0; j < 3; j++) { t = tri[j][0] * ax + tri[j][1] * az; mn = Math.min(mn, t); mx = Math.max(mx, t); } var bn = 1e9, bx = -1e9; for (j = 0; j < 4; j++) { q = b[j & 1] * ax + b[2 + (j >> 1)] * az; bn = Math.min(bn, q); bx = Math.max(bx, q); } if (mx < bn || mn > bx) hit = false; }
        o.visible = !hit;
      });
    }
  };
})();
