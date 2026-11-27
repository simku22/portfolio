// The study model on the home page's sheet: the grounds of the 1962 Seattle World's Fair, the Space Needle erected the way it was in 1961,
// the monorail, and buildings that can be clicked to be rebuilt. Written against three.js r128 (pinned in package.json: later releases
// changed colour management and light units, and would change how the plaster looks).
//
// mount(host) draws into the canvas inside `host` and returns a function that stops it and gives the GPU back.
// mount(host, true) starts with the Needle already standing, for a visitor coming back to the page who has watched it go up once.
import * as T from 'three';

export function mount(host, built) {
    var canvas = host.querySelector('canvas'),
        fallback = host.querySelector('.fallback');
    var root = document.documentElement;
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function css(n) {
        return getComputedStyle(root).getPropertyValue(n).trim();
    }

    function noGL() {
        canvas.hidden = true;
        if (fallback) fallback.hidden = false;
    } // no WebGL: show the line drawing instead
    var renderer;
    try {
        renderer = new T.WebGLRenderer({
            canvas: canvas,
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance',
        });
    } catch (e) {
        noGL();
        return function () {};
    }
    renderer.setClearColor(0x000000, 0);
    renderer.localClippingEnabled = true;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false; // the shadow map is redrawn only on frames where a shadow has changed

    /* ---------- materials: one white study model, tower and grounds alike ----------
     Every face is the same plaster white, lit by a pale sky and one low sun, darkened towards its foot, and patterned where the real wall was.
     Glass is the one dark material. Lines are kept for cables and for the edges of roofs. */
    var up = new T.Vector3(0, -1, 0),
        rise = new T.Plane(up, 0),
        coreRise = new T.Plane(up, 0); // how much exists yet of the tophouse above its ring girder, and of the core
    var REB = {
            value: [0, 1, 2, 3].map(function () {
                return new T.Vector4(-1, 0, 0, 0);
            }),
        },
        REBH = {
            value: [0, 1, 2, 3].map(function () {
                return new T.Vector4();
            }),
        }; // up to four buildings being rebuilt at once: (which, its centre), and how tall each of its quarters stands so far
    function rebuildable(m) {
        // lets one building in a merged mesh be hidden above a height, quarter by quarter: the shader throws away its upper fragments
        m.onBeforeCompile = function (sh) {
            sh.uniforms.uReb = REB;
            sh.uniforms.uRebH = REBH;
            sh.vertexShader =
                'attribute float bid;\nvarying float vBid;\nvarying vec3 vAt;\n' +
                sh.vertexShader.replace(
                    '#include <begin_vertex>',
                    '#include <begin_vertex>\n\tvBid = bid; vAt = transformed;'
                );
            sh.fragmentShader =
                'uniform vec4 uReb[4];\nuniform vec4 uRebH[4];\nvarying float vBid;\nvarying vec3 vAt;\n' +
                sh.fragmentShader.replace(
                    'void main() {',
                    'void main() {\n\tfor (int i = 0; i < 4; i++) { if (abs(vBid - uReb[i].x) < 0.5) { vec4 h = uRebH[i]; float top = vAt.x > uReb[i].y ? (vAt.z > uReb[i].z ? h.w : h.y) : (vAt.z > uReb[i].z ? h.z : h.x); if (vAt.y > top) discard; } }'
                );
        };
        return m;
    }
    var LKEYS = ['mid', 'soft'],
        LM = {},
        LMT = {},
        LMN = {}; // lines: on the grounds, on the tophouse as it rises, and on the rest of the tower
    LKEYS.forEach(function (k) {
        LM[k] = rebuildable(new T.LineBasicMaterial());
        LMT[k] = new T.LineBasicMaterial({ clippingPlanes: [rise] });
        LMN[k] = new T.LineBasicMaterial();
    });
    var DEPTH = rebuildable(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking })); // so a building's shadow grows with it

    var EDGE = '#c2c6d0',
        TINT = '#e3e5eb',
        GLASS = '#434957',
        GLASS2 = '#5c6372';
    function pattern(draw) {
        // small tiling textures; each multiplies the plaster white
        var c = document.createElement('canvas');
        c.width = c.height = 256;
        var g = c.getContext('2d');
        g.fillStyle = '#fff';
        g.fillRect(0, 0, 256, 256);
        draw(g);
        var t = new T.CanvasTexture(c);
        t.wrapS = t.wrapT = T.RepeatWrapping;
        t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        return t;
    }
    var TEX = {
        trac: pattern(function (g) {
            // Yamasaki's precast walls: slender ribs meeting in a pointed arch at the head of every bay
            g.beginPath();
            g.moveTo(20, 256);
            g.lineTo(20, 60);
            g.quadraticCurveTo(22, 26, 128, 8);
            g.quadraticCurveTo(234, 26, 236, 60);
            g.lineTo(236, 256);
            g.closePath();
            g.fillStyle = TINT;
            g.fill();
            g.strokeStyle = EDGE;
            g.lineWidth = 5;
            g.stroke();
            g.fillStyle = '#fff';
            g.fillRect(118, 34, 20, 222);
            g.fillStyle = EDGE;
            g.fillRect(118, 34, 3, 222);
            g.fillRect(135, 34, 3, 222);
        }),
        curtain: pattern(function (g) {
            g.fillStyle = GLASS;
            g.fillRect(0, 0, 256, 256);
            g.fillStyle = GLASS2;
            g.fillRect(0, 178, 256, 78);
            g.fillStyle = '#fff';
            g.fillRect(0, 0, 22, 256);
            g.fillRect(0, 0, 256, 16);
            g.fillRect(0, 168, 256, 10);
        }), // glass between white mullions, over a spandrel
        armory: pattern(function (g) {
            g.fillStyle = TINT;
            g.fillRect(64, 0, 192, 256);
            g.fillStyle = GLASS;
            g.fillRect(112, 40, 96, 78);
            g.fillRect(112, 134, 96, 84);
            g.fillStyle = EDGE;
            g.fillRect(64, 0, 4, 256);
            g.fillRect(252, 0, 4, 256);
        }), // pilasters with tall windows between
        rib: pattern(function (g) {
            // fins, each with the shade it throws
            for (var x = 0; x < 256; x += 64) {
                var s = g.createLinearGradient(x + 7, 0, x + 40, 0);
                s.addColorStop(0, TINT);
                s.addColorStop(1, '#fff');
                g.fillStyle = s;
                g.fillRect(x + 7, 0, 33, 256);
                g.fillStyle = EDGE;
                g.fillRect(x, 0, 7, 256);
            }
        }),
        course: pattern(function (g) {
            g.fillStyle = TINT;
            for (var y = 0; y < 256; y += 32) g.fillRect(0, y, 256, 4);
        }), // coursed masonry
        seat: pattern(function (g) {
            for (var y = 0; y < 256; y += 32) {
                g.fillStyle = TINT;
                g.fillRect(0, y, 256, 14);
                g.fillStyle = EDGE;
                g.fillRect(0, y, 256, 3);
            }
        }), // bleacher rows
        roof: pattern(function (g) {
            g.fillStyle = '#eceef3';
            g.fillRect(0, 0, 256, 3);
            g.fillRect(0, 0, 3, 256);
        }), // roofing seams
        sky: pattern(function (g) {
            g.fillStyle = TINT;
            [40, 168].forEach(function (x) {
                [40, 168].forEach(function (y) {
                    g.fillRect(x, y, 72, 72);
                });
            });
        }), // a roof of skylights
        panel: pattern(function (g) {
            g.fillStyle = TINT;
            g.fillRect(0, 0, 256, 256);
            g.strokeStyle = '#fff';
            g.lineWidth = 7;
            g.beginPath();
            g.moveTo(-8, -8);
            g.lineTo(264, 264);
            g.moveTo(264, -8);
            g.lineTo(-8, 264);
            g.stroke();
        }), // the Coliseum's diamond roof panels
        core: pattern(function (g) {
            g.fillStyle = '#b4bac8';
            g.fillRect(0, 0, 256, 256);
            g.strokeStyle = '#fff';
            g.lineWidth = 16;
            g.beginPath();
            g.moveTo(0, 0);
            g.lineTo(256, 256);
            g.moveTo(256, 0);
            g.lineTo(0, 256);
            g.stroke();
            g.fillStyle = '#fff';
            g.fillRect(0, 0, 256, 14);
            g.fillRect(0, 0, 18, 256);
        }), // an open steel lattice
        win: pattern(function (g) {
            g.fillStyle = GLASS;
            g.fillRect(0, 0, 256, 256);
            g.fillStyle = '#fff';
            g.fillRect(0, 0, 26, 256);
            g.fillRect(0, 0, 256, 22);
            g.fillRect(0, 236, 256, 20);
        }), // a window between mullions
        truss: pattern(function (g) {
            g.strokeStyle = EDGE;
            g.lineWidth = 12;
            g.beginPath();
            g.moveTo(0, 250);
            g.lineTo(128, 6);
            g.lineTo(256, 250);
            g.stroke();
            g.fillStyle = EDGE;
            g.fillRect(0, 0, 256, 8);
            g.fillRect(0, 248, 256, 8);
        }), // the halo's outrigger trusses, seen from above
    };
    TEX.shaft = TEX.core;
    var FTONE = { beam: '--f-beam', train: '--f-train', glass: '--f-glass' },
        FM = {};
    function mat(key) {
        // the first letter says what the face belongs to: 't' the tophouse, which rises; 'c' the core, which rises ahead of it; 'n' the rest of the Needle; anything else, the grounds. '…/s' is smooth-shaded; '…_name' carries a pattern.
        if (FM[key]) return FM[key];
        var smooth = key.slice(-2) === '/s',
            base = smooth ? key.slice(0, -2) : key,
            cut = base.indexOf('_'),
            kind =
                base === 't' || base.slice(0, 2) === 't_'
                    ? 'top'
                    : base === 'c' || base.slice(0, 2) === 'c_'
                      ? 'core'
                      : base === 'n' || base.slice(0, 2) === 'n_'
                        ? 'needle'
                        : 'lot';
        var m = new T.MeshPhongMaterial({
            flatShading: !smooth,
            vertexColors: true,
            shininess: 0,
            specular: 0x000000,
            side: T.DoubleSide,
            polygonOffset: true,
            polygonOffsetFactor: 1.5,
            polygonOffsetUnits: 2,
            map: (cut > 0 && TEX[base.slice(cut + 1)]) || null,
            clippingPlanes: kind === 'top' ? [rise] : kind === 'core' ? [coreRise] : [],
            clipShadows: true,
        });
        m.userData.tone = FTONE[base] || '--f-bldg';
        m.userData.kind = kind;
        return (FM[key] = kind === 'lot' ? rebuildable(m) : m);
    }
    var beaconMat = new T.MeshBasicMaterial({ transparent: true }),
        shadowMat = new T.ShadowMaterial({ depthWrite: false });
    var hemi = new T.HemisphereLight(0xffffff, 0x888888, 0.7),
        sun = new T.DirectionalLight(0xffffff, 0.4),
        fill = new T.DirectionalLight(0xffffff, 0.08),
        paintTrains = function () {};
    var scene = new T.Scene();
    scene.fog = new T.Fog(0x000000, 2400, 9500); // distance softens the far side of the grounds into the sheet
    function recolor() {
        LKEYS.forEach(function (k) {
            [LM, LMT, LMN].forEach(function (set) {
                set[k].color.set(css('--l-' + k));
            });
        });
        for (var k in FM) FM[k].color.set(css(FM[k].userData.tone));
        hemi.color.set(css('--sky'));
        hemi.groundColor.set(css('--gnd'));
        hemi.intensity = parseFloat(css('--hemi-i'));
        sun.intensity = parseFloat(css('--sun-i'));
        shadowMat.color.set(css('--shadow'));
        shadowMat.opacity = parseFloat(css('--shadow-a'));
        scene.fog.color.set(css('--paper'));
        beaconMat.color.set(css('--ink'));
        paintTrains();
    }

    /* ---------- a small builder: faces by part, line segments by weight. Every vertex remembers which building it belongs to. ---------- */
    function V(x, y, z) {
        return new T.Vector3(x, y, z);
    }
    function lerp(a, b, t) {
        return a + (b - a) * t;
    }
    function unit(x) {
        return Math.min(1, Math.max(0, x));
    }
    function ease(x) {
        x = unit(x);
        return x * x * (3 - 2 * x);
    }
    var REG = [null]; // the buildings that can be rebuilt: footprint and height, by number
    function Builder(face) {
        this.L = {};
        this.Lb = {};
        this.F = {};
        this.face = face || 'bldg';
        this.id = 0;
        this.rec = null;
    }
    Builder.prototype.begin = function () {
        this.id = REG.length;
        this.rec = { id: this.id, x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9, h: 0 };
        REG.push(this.rec);
    };
    Builder.prototype.end = function () {
        this.id = 0;
        this.rec = null;
    };
    Builder.prototype.bucket = function (k) {
        return this.F[k] || (this.F[k] = { p: [], u: [], c: [], b: [], i: [] });
    };
    Builder.prototype.vert = function (F, p, u, v, s) {
        F.p.push(p.x, p.y, p.z);
        F.u.push(u, v);
        F.c.push(s, s, s);
        F.b.push(this.id);
        var r = this.rec;
        if (r) {
            if (p.x < r.x0) r.x0 = p.x;
            if (p.x > r.x1) r.x1 = p.x;
            if (p.z < r.z0) r.z0 = p.z;
            if (p.z > r.z1) r.z1 = p.z;
            if (p.y > r.h) r.h = p.y;
        }
    };
    Builder.prototype.seg = function (k, a, b) {
        (this.L[k] = this.L[k] || []).push(a.x, a.y, a.z, b.x, b.y, b.z);
        (this.Lb[k] = this.Lb[k] || []).push(this.id, this.id);
    };
    Builder.prototype.poly = function (k, pts, closed) {
        for (var i = 0; i < pts.length - 1; i++) this.seg(k, pts[i], pts[i + 1]);
        if (closed) this.seg(k, pts[pts.length - 1], pts[0]);
    };
    // rings: equal-length loops (closed unless o.open); faces join each ring to the next.
    // o.uv mirrors rings with [u, v] pairs; o.shade is one brightness, or one per ring (the cheap stand-in for ambient occlusion).
    Builder.prototype.shell = function (rings, o) {
        o = o || {};
        var n = rings[0].length,
            i,
            j,
            k = o.k || 'soft',
            self = this;
        function shade(ri) {
            return o.shade === undefined ? 1 : o.shade.length ? o.shade[ri] : o.shade;
        }
        if (!o.nofill) {
            var F = this.bucket((o.f || this.face) + (o.smooth ? '/s' : '')),
                base = F.p.length / 3;
            for (i = 0; i < rings.length; i++)
                for (j = 0; j < n; j++)
                    this.vert(
                        F,
                        rings[i][j],
                        o.uv ? o.uv[i][j][0] : 0,
                        o.uv ? o.uv[i][j][1] : 0,
                        shade(i)
                    );
            for (i = 0; i < rings.length - 1; i++)
                for (j = 0; j < (o.open ? n - 1 : n); j++) {
                    var a = base + i * n + j,
                        b = base + i * n + ((j + 1) % n),
                        c = base + (i + 1) * n + j,
                        d = base + (i + 1) * n + ((j + 1) % n);
                    F.i.push(a, b, c, b, d, c);
                }
            (o.cap || []).forEach(function (ri) {
                var ring = rings[ri],
                    cx = 0,
                    cy = 0,
                    cz = 0,
                    ci = F.p.length / 3,
                    cu = 0,
                    cv = 0;
                ring.forEach(function (p, q) {
                    cx += p.x / n;
                    cy += p.y / n;
                    cz += p.z / n;
                    if (o.uv) {
                        cu += o.uv[ri][q][0] / n;
                        cv += o.uv[ri][q][1] / n;
                    }
                });
                self.vert(F, V(cx, cy, cz), cu, cv, shade(ri));
                for (j = 0; j < n; j++)
                    F.i.push(ci, base + ri * n + j, base + ri * n + ((j + 1) % n));
            });
        }
        if (o.long)
            for (j = 0; j < n; j += o.long)
                for (i = 0; i < rings.length - 1; i++)
                    this.seg(o.kl || k, rings[i][j], rings[i + 1][j]);
        var at =
            o.ringAt === 'all'
                ? rings.map(function (_, q) {
                      return q;
                  })
                : o.ringAt || [];
        at.forEach(function (q) {
            self.poly(k, rings[q < 0 ? rings.length + q : q], !o.open);
        });
    };
    Builder.prototype.tris = function (pts, o) {
        // loose triangles, three points each
        o = o || {};
        var F = this.bucket(o.f || this.face),
            base = F.p.length / 3,
            s = o.shade === undefined ? 1 : o.shade,
            self = this;
        pts.forEach(function (p, q) {
            self.vert(F, p, 0, 0, s);
            F.i.push(base + q);
        });
    };
    Builder.prototype.rod = function (pts, w, o) {
        // a square bar swept along a line: w across, o.d deep, tapering to o.taper times its size
        o = o || {};
        var rings = [],
            n = pts.length,
            i;
        for (i = 0; i < n; i++) {
            var t = pts[Math.min(n - 1, i + 1)]
                    .clone()
                    .sub(pts[Math.max(0, i - 1)])
                    .normalize(),
                ref = Math.abs(t.y) > 0.92 ? V(1, 0, 0) : V(0, 1, 0);
            var s = new T.Vector3().crossVectors(t, ref).normalize(),
                u = new T.Vector3().crossVectors(s, t).normalize(),
                g = o.taper ? lerp(1, o.taper, i / (n - 1)) : 1,
                hw = (w / 2) * g,
                hd = ((o.d || w) / 2) * g;
            rings.push(
                [
                    [-1, -1],
                    [1, -1],
                    [1, 1],
                    [-1, 1],
                ].map(function (c) {
                    return pts[i]
                        .clone()
                        .addScaledVector(s, c[0] * hw)
                        .addScaledVector(u, c[1] * hd);
                })
            );
        }
        this.shell(rings, { cap: [0, n - 1], f: o.f, shade: o.shade, smooth: o.smooth });
    };
    Builder.prototype.box = function (x, z, w, d, y0, y1, o) {
        var q = [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
        ];
        this.shell(
            [
                q.map(function (c) {
                    return V(x + (c[0] * w) / 2, y0, z + (c[1] * d) / 2);
                }),
                q.map(function (c) {
                    return V(x + (c[0] * w) / 2, y1, z + (c[1] * d) / 2);
                }),
            ],
            Object.assign({ cap: [0, 1] }, o || {})
        );
    };
    Builder.prototype.into = function (group, lines, extra) {
        for (var f in this.F) {
            var g = new T.BufferGeometry(),
                F = this.F[f],
                m = (extra && extra[f]) || mat(f);
            g.setAttribute('position', new T.Float32BufferAttribute(F.p, 3));
            g.setAttribute('uv', new T.Float32BufferAttribute(F.u, 2));
            g.setAttribute('color', new T.Float32BufferAttribute(F.c, 3));
            g.setAttribute('bid', new T.Float32BufferAttribute(F.b, 1));
            g.setIndex(F.i);
            if (f.slice(-2) === '/s') g.computeVertexNormals();
            var mesh = new T.Mesh(g, m);
            mesh.castShadow = mesh.receiveShadow = !(extra && extra[f]);
            if (m.userData.kind === 'lot') mesh.customDepthMaterial = DEPTH;
            group.add(mesh);
        }
        for (var k in this.L) {
            var lg = new T.BufferGeometry();
            lg.setAttribute('position', new T.Float32BufferAttribute(this.L[k], 3));
            lg.setAttribute('bid', new T.Float32BufferAttribute(this.Lb[k], 1));
            group.add(new T.LineSegments(lg, lines[k]));
        }
        return group;
    };
    function circle(r, y, n, shut) {
        var a = [],
            i;
        for (i = 0; i < n + (shut ? 1 : 0); i++) {
            var t = (i / n) * Math.PI * 2;
            a.push(V(r * Math.cos(t), y, r * Math.sin(t)));
        }
        return a;
    }
    function lathe(profile, n) {
        return profile.map(function (p) {
            return circle(p[0], p[1], n);
        });
    }
    function band(r0, y0, r1, y1, n, per) {
        // a strip round the axis with its own seam, so a pattern can run round it: per tiles to a segment
        var lo = circle(r0, y0, n, true),
            hi = circle(r1, y1, n, true);
        return {
            rings: [lo, hi],
            uv: [
                lo.map(function (_, q) {
                    return [q * per, 0];
                }),
                hi.map(function (_, q) {
                    return [q * per, 1];
                }),
            ],
        };
    }

    var world = new T.Group();
    scene.add(world);
    // one sun, fixed to the site so shadows stay put while the model turns; low in the south-west, so the Needle's shadow runs out across the Gayway
    world.add(hemi);
    sun.position.set(-1150, 1500, 1250);
    sun.target.position.set(-250, 0, -450);
    world.add(sun);
    world.add(sun.target);
    sun.castShadow = true;
    fill.position.set(900, 500, 1100);
    world.add(fill); // a little light back from the viewer's side, so shaded faces keep their form
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 2;
    sun.shadow.radius = 2;
    var sc = sun.shadow.camera;
    sc.left = -1900;
    sc.right = 1900;
    sc.top = 1900;
    sc.bottom = -1900;
    sc.near = 200;
    sc.far = 5200;
    sc.updateProjectionMatrix();
    var catcher = new T.Mesh(new T.PlaneGeometry(9000, 9000), shadowMat);
    catcher.rotation.x = -Math.PI / 2;
    catcher.position.y = -0.4;
    catcher.receiveShadow = true;
    catcher.renderOrder = 1;
    world.add(catcher);
    function G(e, n, y) {
        return V(e, y || 0, -n);
    } // site coordinates: feet east and north of the Needle

    /* ---------- the base board: the fair's plan and the city grid around it, drawn flat under the model ---------- */
    var SITE = [
        [420, 1480],
        [420, 150],
        [-420, -690],
        [-930, -690],
        [-930, 150],
        [-1400, 150],
        [-1400, 1020],
        [-1180, 1020],
        [-1180, 1480],
    ]; // Mercer, Fifth, Broad, Denny, Second, Thomas, Queen Anne, Republican, Warren
    (function board() {
        var S = 2048,
            E0 = -2450,
            N0 = -2050,
            SPAN = 4400,
            k = S / SPAN,
            c = document.createElement('canvas');
        c.width = c.height = S;
        var g = c.getContext('2d'),
            W = '242,236,230',
            i,
            j;
        function X(e) {
            return (e - E0) * k;
        }
        function Y(n) {
            return S - (n - N0) * k;
        }
        function path(pts, shut) {
            g.beginPath();
            pts.forEach(function (p, q) {
                g[q ? 'lineTo' : 'moveTo'](X(p[0]), Y(p[1]));
            });
            if (shut) g.closePath();
        }
        function ring(e, n, r) {
            g.beginPath();
            g.arc(X(e), Y(n), r * k, 0, Math.PI * 2);
        }
        var av = [-2450, -2280, -1830, -1400, -930, -480, -30, 420, 870, 1320, 1770, 1950],
            st = [-2050, -2010, -1570, -1130, -690, -270, 150, 590, 1020, 1480, 1920, 2350];
        g.fillStyle = 'rgba(' + W + ',0.04)'; // city blocks between the avenues and streets
        for (i = 0; i < av.length - 1; i++)
            for (j = 0; j < st.length - 1; j++)
                g.fillRect(
                    X(av[i] + 28),
                    Y(st[j + 1] - 28),
                    (av[i + 1] - av[i] - 56) * k,
                    (st[j + 1] - st[j] - 56) * k
                );
        g.globalCompositeOperation = 'destination-out';
        g.strokeStyle = g.fillStyle = '#000';
        g.lineWidth = 62 * k;
        path([
            [-1780, -2050],
            [1950, 1680],
        ]);
        g.stroke(); // Broad Street cuts across the grid
        path(SITE, true);
        g.fill();
        g.globalCompositeOperation = 'source-over';
        g.fillStyle = 'rgba(' + W + ',0.075)';
        path(SITE, true);
        g.fill(); // the grounds
        g.strokeStyle = 'rgba(' + W + ',0.34)';
        g.lineWidth = 2;
        g.stroke();
        g.strokeStyle = 'rgba(' + W + ',0.2)';
        g.lineWidth = 1.5; // Boulevard West and East, United Nations Way, American Way, Freedom Way
        [
            [-930, 150, -930, 1480],
            [-590, 150, -590, 1020],
            [-930, 560, -150, 560],
            [-930, 150, 420, 150],
            [-1180, 1020, -590, 1020],
        ].forEach(function (w) {
            path([
                [w[0], w[1]],
                [w[2], w[3]],
            ]);
            g.stroke();
        });
        g.fillStyle = 'rgba(' + W + ',0.07)';
        ring(-687, 729, 128);
        g.fill();
        g.stroke();
        ring(-687, 729, 96);
        g.stroke(); // the International Fountain's plaza
        ring(0, 0, 92);
        g.fill();
        g.stroke(); // the Needle's plaza
        path(
            [
                [-268, 815],
                [72, 815],
                [72, 935],
                [-268, 935],
            ],
            true
        );
        g.fill();
        g.stroke(); // the stadium floor
        path(
            [
                [-668, -520],
                [-508, -520],
                [-508, -315],
                [-668, -315],
            ],
            true
        );
        g.fill();
        g.stroke(); // the Science Pavilion's court of pools
        [
            [-640, -470],
            [-600, -420],
            [-550, -480],
            [-630, -370],
            [-540, -390],
            [-585, -340],
        ].forEach(function (p) {
            ring(p[0], p[1], 9);
            g.stroke();
        });
        var t = new T.CanvasTexture(c);
        t.anisotropy = renderer.capabilities.getMaxAnisotropy();
        var plane = new T.Mesh(
            new T.PlaneGeometry(SPAN, SPAN),
            new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })
        );
        plane.rotation.x = -Math.PI / 2;
        plane.position.set(E0 + SPAN / 2, -0.7, -(N0 + SPAN / 2));
        world.add(plane);
    })();

    /* ---------- the Needle (units are feet), as it stood in 1962.
     It is modelled in the pieces it was erected in, so the timelapse can set each one where the ironworkers did:
     a lattice core that leads the way, fifteen 100 ft leg pieces, tie frames at 100, 200 and 300 ft, six ring girders with their sunburst fins, the tophouse, and the torch. ---------- */
    var SEG = 72,
        i,
        j,
        k,
        needle = new T.Group();
    world.add(needle);
    var PA = Math.PI * 1.5,
        RACK = Math.PI / 6,
        SLING = 5,
        CORE_TOP = 552,
        YAX = new T.Vector3(0, 1, 0); // steel is picked up due north of the tower; the torch's temporary rack is on the east side of the roof
    function wrap(a) {
        return Math.atan2(Math.sin(a), Math.cos(a));
    }
    function arc(r, y, a0, a1, n) {
        var a = [],
            q;
        for (q = 0; q <= n; q++) {
            var t = lerp(a0, a1, q / n);
            a.push(V(r * Math.cos(t), y, r * Math.sin(t)));
        }
        return a;
    }
    function part(build, face) {
        var b = new Builder(face || 'n');
        build(b);
        var g = b.into(new T.Group(), face === 't' ? LMT : LMN);
        needle.add(g);
        return g;
    }

    // radial distance of the legs from the axis, by height: wide at grade, pinched at the waist, flaring to carry the tophouse
    var legProfile = new T.SplineCurve(
        [
            [62, 0],
            [49, 100],
            [36, 200],
            [23.5, 300],
            [14, 372],
            [15.5, 410],
            [24, 448],
            [35, 474],
            [44, 493],
        ].map(function (p) {
            return new T.Vector2(p[0], p[1]);
        })
    ).getPoints(64);
    function rAt(y) {
        for (var q = 1; q < legProfile.length; q++)
            if (legProfile[q].y >= y) {
                var a = legProfile[q - 1],
                    b = legProfile[q];
                return lerp(a.x, b.x, (y - a.y) / (b.y - a.y || 1));
            }
        return legProfile[legProfile.length - 1].x;
    }
    var CUT = [0, 8, 16, 24, 37, 64],
        LEVELS = 5,
        legAz = [0, 1, 2].map(function (q) {
            return (q * Math.PI * 2) / 3 + Math.PI / 2;
        }); // the rings where one leg piece ends and the next begins: 100, 200, 300, about 395 and 493 ft
    var beams = [],
        legRings = [],
        legShade = legProfile.map(function (p) {
            return p.y > 430 ? lerp(1, 0.72, (p.y - 430) / 63) : 1;
        }); // the legs darken where they pass under the tophouse
    for (k = 0; k < 3; k++)
        [-1, 1].forEach(function (side) {
            // six beams, in three pairs
            var th = legAz[k],
                R = V(Math.cos(th), 0, Math.sin(th)),
                Tn = V(-Math.sin(th), 0, Math.cos(th)),
                rings = [],
                centres = [];
            legProfile.forEach(function (p, q) {
                var u = q / (legProfile.length - 1),
                    w = u < 0.58 ? u / 0.58 : (u - 0.58) / 0.42;
                var off = u < 0.58 ? lerp(5.5, 2.6, w) : lerp(2.6, 15, Math.pow(w, 1.6)); // the pair parts company above the waist
                var wd = u < 0.58 ? lerp(3.6, 2.4, w) : lerp(2.4, 3.2, w),
                    dp = u < 0.58 ? lerp(6.8, 3.8, w) : lerp(3.8, 4.8, w);
                var c = R.clone()
                    .multiplyScalar(p.x)
                    .add(Tn.clone().multiplyScalar(side * off));
                c.y = p.y;
                centres.push(c);
                rings.push(
                    [
                        [-1, -1],
                        [1, -1],
                        [1, 1],
                        [-1, 1],
                    ].map(function (e) {
                        return c
                            .clone()
                            .add(Tn.clone().multiplyScalar((e[0] * wd) / 2))
                            .add(R.clone().multiplyScalar((e[1] * dp) / 2));
                    })
                );
            });
            beams.push(centres);
            legRings.push(rings);
        });

    // the leg pieces: pieces[level][leg]. Each knows where its top is, because that is where the hook holds it.
    var wr = rAt(372),
        WAIST = [
            [wr + 0.6, 370.4],
            [wr + 3.6, 370.4],
            [wr + 3.6, 373.6],
            [wr + 0.6, 373.6],
            [wr + 0.6, 370.4],
        ],
        pieces = [];
    for (j = 0; j < LEVELS; j++)
        pieces.push(
            [0, 1, 2].map(function (q) {
                var a = CUT[j],
                    b = CUT[j + 1],
                    th = legAz[q],
                    pa = legProfile[a],
                    pb = legProfile[b];
                var g = part(function (B) {
                    [0, 1].forEach(function (s) {
                        B.shell(legRings[q * 2 + s].slice(a, b + 1), {
                            shade: legShade.slice(a, b + 1),
                        });
                    });
                    for (var n = 3; n < 38; n += 4)
                        if (n >= a && n < b)
                            B.rod([beams[q * 2][n], beams[q * 2 + 1][n]], 0.9, { d: 3.2 }); // batten plates tie the pair together
                    if (a < 32 && b > 32)
                        B.shell(
                            WAIST.map(function (p) {
                                return arc(p[0], p[1], th - Math.PI / 3, th + Math.PI / 3, 12);
                            }),
                            { open: true, smooth: true }
                        ); // its third of the ring at the waist
                });
                g.matrixAutoUpdate = false;
                return {
                    g: g,
                    th: th,
                    y0: pa.y,
                    y1: pb.y,
                    r0: pa.x,
                    r1: pb.x,
                    top: V(pb.x * Math.cos(th), pb.y, pb.x * Math.sin(th)),
                };
            })
        );
    // tie frames of box girders at 100, 200 and 300 ft, each in three parts: one pair's cross-piece, the long girder to the next pair, and that pair's struts to the core
    var ties = [8, 16, 24].map(function (idx) {
        var pts = beams.map(function (b) {
            return b[idx];
        });
        return [0, 1, 2].map(function (q) {
            var g = part(function (B) {
                B.rod([pts[2 * q], pts[2 * q + 1]], 1.6, { d: 4.5 });
                B.rod([pts[2 * q + 1], pts[(2 * q + 2) % 6]], 1.6, { d: 4.5 });
                [pts[2 * q], pts[2 * q + 1]].forEach(function (p) {
                    var a2 = Math.atan2(p.z, p.x);
                    B.rod([p, V(9.5 * Math.cos(a2), p.y, 9.5 * Math.sin(a2))], 1.3, { d: 3.5 });
                });
            });
            g.visible = false;
            return g;
        });
    });
    var tieMid = [8, 16, 24].map(function (idx) {
        var a = beams[3][idx],
            b = beams[4][idx];
        return { r: Math.hypot((a.x + b.x) / 2, (a.z + b.z) / 2), y: a.y };
    }); // the middle of each frame's north girder: where its first piece is landed
    // the stair-and-elevator core: real truss work, as it was. Three bridge-like trusses, one behind each elevator, joined by short horizontals into a six-sided shaft.
    // Six chords, a ring of horizontals every 11.5 ft, and a zigzag of diagonals up each of the three truss faces. It runs on up inside the tophouse.
    var liftAz = legAz.map(function (a) {
            return a + Math.PI / 3;
        }),
        BAY = CORE_TOP / 48;
    function corner(q, y) {
        return V(9.5 * Math.cos((q * Math.PI) / 3), y, 9.5 * Math.sin((q * Math.PI) / 3));
    }
    part(function (B) {
        var q, n;
        for (q = 0; q < 6; q++) B.rod([corner(q, 0), corner(q, CORE_TOP)], 1.3);
        for (n = 1; n <= 48; n++)
            for (q = 0; q < 6; q++) {
                B.rod([corner(q, n * BAY), corner(q + 1, n * BAY)], 0.75, { shade: 0.94 });
                if (q % 2 === 0)
                    B.rod(
                        n % 2
                            ? [corner(q, (n - 1) * BAY), corner(q + 1, n * BAY)]
                            : [corner(q + 1, (n - 1) * BAY), corner(q, n * BAY)],
                        0.7,
                        { shade: 0.9 }
                    ); // the truss faces look out between the leg pairs, at the elevators
            }
        liftAz.forEach(function (a) {
            B.rod(
                [
                    V(12.5 * Math.cos(a), 0, 12.5 * Math.sin(a)),
                    V(12.5 * Math.cos(a), 478, 12.5 * Math.sin(a)),
                ],
                0.7
            );
        }); // the elevators' guide rails
    }, 'c');
    // the ring girder in six sections, each with its share of the soffit and eight of the sunburst's white fins
    function fin(B, a) {
        var c = Math.cos(a),
            s = Math.sin(a);
        function at(r, y, side) {
            return V(r * c - side * s * 0.55, y, r * s + side * c * 0.55);
        }
        B.shell(
            [
                [at(40, 492.4, -1), at(40, 492.4, 1), at(40, 500.4, 1), at(40, 500.4, -1)],
                [at(58.5, 499.6, -1), at(58.5, 499.6, 1), at(58.5, 501.6, 1), at(58.5, 501.6, -1)],
            ],
            { cap: [0, 1] }
        );
    }
    var SOFFIT = [
        [11, 478],
        [22, 484],
        [36, 491],
        [50, 499],
        [50, 500.5],
    ];
    var sectors = [0, 1, 2, 3, 4, 5].map(function (s) {
        var a0 = (s * Math.PI) / 3,
            mid = a0 + Math.PI / 6;
        var g = part(function (B) {
            B.shell(
                SOFFIT.map(function (p) {
                    return arc(p[0], p[1], a0, a0 + Math.PI / 3, 12);
                }),
                { open: true, smooth: true, shade: [0.5, 0.56, 0.64, 0.74, 0.95] }
            );
            for (var n = 0; n < 8; n++) fin(B, a0 + (n * Math.PI) / 24);
        });
        g.matrixAutoUpdate = false;
        return {
            g: g,
            th: mid,
            y0: 478,
            y1: 501.6,
            r0: 35,
            r1: 35,
            flat: true,
            carry: 22,
            top: V(35 * Math.cos(mid), 501.6, 35 * Math.sin(mid)),
        };
    });
    // the tophouse above the ring: restaurant windows, observation windows, the swept roof and the elevator penthouse. These go up floor by floor.
    part(function (B) {
        var eat = band(46.5, 500.5, 48, 513.2, SEG, 2 / 3),
            obs = band(44, 514.8, 44, 527, SEG, 0.5);
        B.shell(eat.rings, { open: true, f: 't_win', uv: eat.uv });
        B.shell(obs.rings, { open: true, f: 't_win', uv: obs.uv });
        B.shell(
            lathe(
                [
                    [44, 527],
                    [52, 526.4],
                ],
                SEG
            ),
            { shade: 0.72 }
        );
        B.shell(
            lathe(
                [
                    [52, 526.4],
                    [51.5, 528],
                    [45, 531],
                    [37, 535],
                    [29, 540],
                    [23, 546],
                    [19.5, 552],
                    [20, 556],
                    [23, 559],
                    [23.5, 560.6],
                    [10, 561.6],
                ],
                SEG
            ),
            { smooth: true, shade: [0.9, 1, 1, 1, 1, 0.97, 0.93, 0.93, 0.97, 1, 1] }
        );
        B.box(0, 0, 20, 14, 561.2, 568.6);
        B.box(-3, 1, 8, 6, 568.6, 572.4);
    }, 't');
    // the halo: outrigger ribs beyond the derrick's reach, slid out by hand; the open deck and its rail sit on it
    var halo = part(function (B) {
        var h = band(47, 514.8, 69, 514.8, SEG, 0.5);
        B.shell(
            lathe(
                [
                    [47.5, 513.2],
                    [69, 513.2],
                ],
                SEG
            ),
            { shade: 0.72 }
        );
        B.shell(
            lathe(
                [
                    [69, 513.2],
                    [70, 514],
                    [69, 514.8],
                ],
                SEG
            ),
            { smooth: true }
        );
        B.shell(h.rings, { open: true, f: 'n_truss', uv: h.uv });
        B.shell(
            lathe(
                [
                    [59, 514.8],
                    [59, 518.6],
                ],
                36
            ),
            { nofill: true, k: 'mid', long: 1, ringAt: [1] }
        );
    });
    // the gas-torch spire and its beacon, hoisted last
    var torch = (function () {
        var g = part(function (B) {
            var sp = [],
                uv = [];
            for (i = 0; i <= 6; i++) {
                var sr = lerp(2.3, 0.3, i / 6),
                    sy = lerp(572.4, 604, i / 6);
                sp.push([
                    V(-sr, sy, -sr),
                    V(sr, sy, -sr),
                    V(sr, sy, sr),
                    V(-sr, sy, sr),
                    V(-sr, sy, -sr),
                ]);
                uv.push(
                    [0, 1, 2, 3, 4].map(function (q) {
                        return [q, i * 2];
                    })
                );
            }
            B.shell(sp, { open: true, f: 'n_core', uv: uv });
        });
        var beacon = new T.Mesh(new T.SphereGeometry(2.4, 12, 8), beaconMat);
        beacon.position.y = 606;
        g.add(beacon);
        g.matrixAutoUpdate = false;
        return {
            g: g,
            th: RACK,
            y0: 572.4,
            y1: 606,
            r0: 0,
            r1: 0,
            flat: true,
            carry0: -16,
            carry: -5,
            landDr: 16,
            landDy: -11,
            top: V(0, 606, 0),
        };
    })();
    // at grade: the round entrance pavilion under a thin canopy
    var pavilion = part(function (B) {
        B.shell(
            lathe(
                [
                    [27, 0],
                    [27, 13],
                ],
                48
            ),
            { smooth: true, shade: [0.76, 1] }
        );
        B.shell(
            lathe(
                [
                    [27, 13],
                    [45, 13.4],
                ],
                48
            ),
            { shade: 0.7 }
        );
        B.shell(
            lathe(
                [
                    [45, 13.4],
                    [45, 15],
                ],
                48
            ),
            { smooth: true }
        );
        B.shell(
            lathe(
                [
                    [45, 15],
                    [12, 16.6],
                ],
                48
            ),
            { smooth: true }
        );
    });
    var lifts = liftAz.map(function (a, q) {
        // three elevator cabs
        var b = new Builder('n');
        b.box(0, 0, 5, 5, 0, 8.5);
        var g = b.into(new T.Group(), LMN);
        g.position.set(15 * Math.cos(a), 0, 15 * Math.sin(a));
        g.rotation.y = -a;
        g.userData.phase = q / 3;
        g.traverse(function (o) {
            o.castShadow = false;
        });
        needle.add(g);
        return g;
    });
    // floats: the plank platforms the ironworkers hung at each splice to bolt and weld from
    var floats = [0, 1, 2, 3].map(function (lv) {
        return [0, 1, 2].map(function (q) {
            var p = pieces[lv][q],
                g = part(function (B) {
                    B.box(p.r1 + 6.5, 0, 5, 14, p.y1 - 8, p.y1 - 7);
                    [-6.5, 6.5].forEach(function (z) {
                        B.seg('soft', V(p.r1 + 4.2, p.y1 - 7, z), V(p.r1 + 2.5, p.y1 + 3, z));
                        B.seg('soft', V(p.r1 + 8.8, p.y1 - 7, z), V(p.r1 + 2.5, p.y1 + 3, z));
                    });
                });
            g.rotation.y = -p.th;
            g.visible = false;
            return g;
        });
    });

    /* ---------- building it, the way it was built between April and December 1961
     (Civil Engineering, July 2024, after Mansfield's "Space Needle USA" and U.S. Steel's report; George Gulacsik's dated photographs in the Seattle Public Library).
     A tracked crane rides in, sets the first of the core, and lifts a derrick onto it. From then on the derrick does the work. It stands on the core, which always leads;
     it upends each leg piece from the ground north of the tower, hoists it, swings it round and lowers it onto its leg; and it is raised with every new section of core.
     Six ring girders carry the sunburst. The tophouse closes in above them. The torch goes up last and waits off-centre while the derrick is lowered away down the core.
     Every hook position is taken from the piece on the hook, so crane and steel cannot drift apart. There was no scaffold cage: only floats at the splices. ---------- */
    var works = new T.Group();
    world.add(works);
    function machineMats() {
        // a machine's own materials, so that it can fade in and out without taking the buildings with it
        var f = new T.MeshPhongMaterial({
                flatShading: true,
                vertexColors: true,
                shininess: 0,
                specular: 0x000000,
                side: T.DoubleSide,
                transparent: true,
            }),
            l = new T.LineBasicMaterial({ transparent: true }),
            meshes = [];
        f.color.set(css('--f-bldg'));
        l.color.set(css('--l-mid'));
        return {
            rig: function (b, group) {
                b.into(group, { mid: l, soft: l }, { bldg: f, beam: f });
                group.children.forEach(function (o) {
                    if (o.isMesh && meshes.indexOf(o) < 0) meshes.push(o);
                });
                return group;
            },
            fade: function (a) {
                f.opacity = l.opacity = a;
                meshes.forEach(function (o) {
                    o.castShadow = a > 0.6;
                });
            },
            dispose: function () {
                f.dispose();
                l.dispose();
            },
        };
    }
    function bearing(a, b) {
        return Math.atan2(-(b.z - a.z), b.x - a.x);
    } // the turn that points a machine from a towards b
    function prop(build, h) {
        var b = new Builder();
        build(b);
        var g = b.into(new T.Group(), LM);
        g.visible = false;
        works.add(g);
        return { g: g, h: h };
    }
    // loose loads, drawn standing at their own origin with x pointing away from the tower: a panel of core truss, a tie girder, a bundle of floor steel
    var panel = prop(function (b) {
        [-4.75, 4.75].forEach(function (z) {
            b.rod([V(0, 0, z), V(0, 3 * BAY, z)], 1.3);
        });
        for (var n = 0; n <= 3; n++) {
            b.rod([V(0, n * BAY, -4.75), V(0, n * BAY, 4.75)], 0.75);
            if (n)
                b.rod(
                    [
                        V(0, (n - 1) * BAY, n % 2 ? -4.75 : 4.75),
                        V(0, n * BAY, n % 2 ? 4.75 : -4.75),
                    ],
                    0.7
                );
        }
    }, 3 * BAY);
    var girder = prop(function (b) {
            b.box(0, 0, 1.6, 44, 0, 4.5);
        }, 4.5),
        bundle = prop(function (b) {
            b.box(0, 0, 3, 20, 0, 2.5);
        }, 2.5);

    // the derrick: a ring base that sits in the core, an A-frame mast, and a 75 ft boom that luffs and swings full circle. Its reach stops short of the halo, as the real one's did.
    var DBOOM = 75,
        derrick = new T.Group(),
        jib = new T.Group(),
        dboom = new T.Group(),
        dpend = new T.Group(),
        dfall = new T.Group(),
        dhook = new T.Group();
    (function () {
        var b = new Builder();
        b.box(0, 0, 10, 10, 0, 3, { shade: 0.85 });
        b.into(derrick, LM);
        b = new Builder();
        b.rod([V(-3, 3, -2.5), V(-3.6, 30, 0)], 1.1);
        b.rod([V(-3, 3, 2.5), V(-3.6, 30, 0)], 1.1);
        b.rod([V(3, 3, 0), V(-3.6, 30, 0)], 0.8);
        b.box(-1.5, 0, 5, 5, 3, 8, { shade: 0.9 });
        b.into(jib, LM);
        b = new Builder();
        b.rod([V(0, 0, 0), V(DBOOM, 0, 0)], 2.4, { taper: 0.5 });
        b.into(dboom, LM);
        dboom.position.set(3, 3, 0);
        b = new Builder();
        b.box(0.5, 0, 1, 0.45, -0.22, 0.22);
        b.into(dpend, LM);
        dpend.position.set(-3.6, 30, 0); // the boom line: a unit length, stretched and turned to reach the boom tip
        b = new Builder();
        b.box(0, 0, 0.6, 0.6, -1, 0);
        b.into(dfall, LM); // the hoist line: a unit length, stretched to suit
        b = new Builder();
        b.box(0, 0, 3, 3, -4, 0);
        b.into(dhook, LM);
        jib.add(dboom);
        jib.add(dpend);
        jib.add(dfall);
        jib.add(dhook);
        derrick.add(jib);
        works.add(derrick);
    })();
    function poseDerrick(az, luff, hy) {
        // which way it faces, the boom's angle, and the hook's height above the derrick's foot
        var tx = 3 + DBOOM * Math.cos(luff),
            ty = 3 + DBOOM * Math.sin(luff),
            y = Math.min(hy, ty - 5);
        jib.rotation.y = -az;
        dboom.rotation.z = luff;
        dpend.rotation.z = Math.atan2(ty - 30, tx + 3.6);
        dpend.scale.x = Math.hypot(tx + 3.6, ty - 30);
        dfall.position.set(tx, ty, 0);
        dfall.scale.y = ty - y;
        dhook.position.set(tx, y, 0);
    }
    function aimDerrick(x, y, z) {
        // put the hook at a point on the tower; the boom's angle follows from how far out that point is
        var r = Math.min(71, Math.max(10.5, Math.hypot(x, z)));
        poseDerrick(Math.atan2(z, x), Math.acos((r - 3) / DBOOM), y - derrick.position.y);
    }
    // the tracked crane: it rides in, sets the first two sections of core and the derrick, and waits by its yard until the job is done
    var CBOOM = 140,
        C_FROM = G(200, 62),
        C_PARK = G(94, -16),
        YARD = G(140, 50),
        crawl = (function () {
            var c = {
                    base: new T.Group(),
                    house: new T.Group(),
                    boom: new T.Group(),
                    fall: new T.Group(),
                    hook: new T.Group(),
                    mats: machineMats(),
                },
                b;
            b = new Builder('beam');
            b.box(0, -7, 28, 4.5, 0, 4.5, { shade: 0.86 });
            b.box(0, 7, 28, 4.5, 0, 4.5, { shade: 0.86 });
            b.box(0, 0, 16, 10, 2, 5.5);
            c.mats.rig(b, c.base);
            b = new Builder();
            b.box(-3, 0, 19, 11, 5.5, 14.5);
            b.box(-13, 0, 6, 12, 5.5, 11.5, { shade: 0.85 });
            b.rod([V(-8, 14.5, 0), V(-13, 32, 0)], 1.2);
            c.mats.rig(b, c.house);
            b = new Builder();
            b.rod([V(0, 0, 0), V(CBOOM, 0, 0)], 3.4, { taper: 0.45 });
            c.mats.rig(b, c.boom);
            b = new Builder();
            b.box(0, 0, 0.6, 0.6, -1, 0);
            c.mats.rig(b, c.fall);
            b = new Builder();
            b.box(0, 0, 3.5, 3.5, -4, 0);
            c.mats.rig(b, c.hook);
            c.boom.position.set(6, 9.5, 0);
            c.house.add(c.boom);
            c.house.add(c.fall);
            c.house.add(c.hook);
            c.base.add(c.house);
            works.add(c.base);
            c.head = bearing(C_FROM, C_PARK);
            c.base.rotation.y = c.head;
            c.aim = function (x, y, z) {
                // put the hook at a point on the site
                var dx = x - c.base.position.x,
                    dz = z - c.base.position.z,
                    luff = Math.acos(
                        Math.min(0.94, Math.max(0.17, (Math.hypot(dx, dz) - 6) / CBOOM))
                    );
                var tx = 6 + CBOOM * Math.cos(luff),
                    ty = 9.5 + CBOOM * Math.sin(luff),
                    hy = Math.min(y, ty - 6);
                c.house.rotation.y = Math.atan2(-dz, dx) - c.head;
                c.boom.rotation.z = luff;
                c.fall.position.set(tx, ty, 0);
                c.fall.scale.y = ty - hy;
                c.hook.position.set(tx, hy, 0);
            };
            return c;
        })();

    // the programme of lifts, in order. Each takes a fraction of a second; a real one took most of an hour.
    var SCHED = [],
        RIDE = 1.2,
        tAt = RIDE,
        CORE = [],
        coreH = 0,
        TIE = [],
        FLOOR = [];
    function plan(by, dur, o) {
        o.by = by;
        o.t0 = tAt;
        o.dur = dur;
        o.t1 = tAt += dur;
        SCHED.push(o);
        return o;
    }
    function coreLift(by, dur, h) {
        // a section of core truss goes on, and the core grows by it
        var l = plan(by, dur, { prop: panel, at: coreH, az: PA + 2.2, r: 12, pr: 55, carry: 12 });
        CORE.push({ t: l.t1, from: coreH, h: h });
        coreH = h;
    }
    coreLift('crawler', 0.4, 33);
    coreLift('crawler', 0.4, 66);
    var DSET = plan('crawler', 0.5, { derrick: true }); // the tracked crane has reached its limit: it lifts the derrick onto the core
    coreLift('derrick', 0.3, 165);
    for (j = 0; j < LEVELS; j++) {
        for (k = 0; k < 3; k++)
            pieces[j][k].lift = plan('derrick', 0.42 + 0.03 * j, { piece: pieces[j][k], pr: 55 }); // the far leg first, so that no piece swings over a taller neighbour
        if (j < 3) {
            TIE.push(
                plan('derrick', 0.28, {
                    prop: girder,
                    at: tieMid[j].y - 2.2,
                    az: PA,
                    r: tieMid[j].r,
                    pr: 55,
                    carry: 10,
                }).t1
            );
            coreLift('derrick', 0.3, [264, 363, 478][j]);
        }
    }
    coreLift('derrick', 0.3, CORE_TOP);
    var RING0 = tAt;
    [1, 0, 2, 3, 5, 4].forEach(function (s) {
        plan('derrick', 0.3, { piece: sectors[s], pr: 57 });
    }); // round from the far side, so the hoisting lane to the north closes last
    [
        [47, 501],
        [45, 515],
        [34, 536],
    ].forEach(function (f, n) {
        FLOOR.push(
            plan('derrick', 0.34, {
                prop: bundle,
                at: f[1],
                az: PA + 0.9 + n * 1.3,
                r: f[0],
                pr: 63,
                carry: 14,
            }).t1
        );
    }); // steel for the restaurant floor, the observation deck, the roof
    plan('derrick', 0.5, { piece: torch, pr: 63 });
    var T_LOWER = tAt,
        T_TORCH = T_LOWER + 0.7,
        BUILD = { clear: T_TORCH + 0.3, gone: T_TORCH + 1.6 };
    (function () {
        // each derrick lift starts with the hook where the last one left it
        var prev = { az: PA, r: 30, y: 110 };
        SCHED.forEach(function (l) {
            if (l.by !== 'derrick') return;
            l.from = prev;
            prev = l.piece
                ? {
                      az: l.piece.th,
                      r: l.piece.r1 + (l.piece.landDr || 0),
                      y: l.piece.y1 + (l.piece.landDy || 0) + SLING,
                  }
                : { az: l.az, r: l.r, y: l.at + l.prop.h + SLING };
        });
    })();

    var hookAt = new T.Vector3(),
        M5 = new T.Matrix4(),
        AX = new T.Vector3();
    function place(p, dth, dr, dy, tau) {
        // a piece in its final position, then turned about the tower, moved out and up, and tipped about its top; leaves the hook's place in hookAt
        var c = Math.cos(p.th),
            s = Math.sin(p.th),
            m = p.g.matrix;
        m.makeRotationY(-dth);
        M5.makeTranslation(p.top.x + c * dr, p.top.y + dy, p.top.z + s * dr);
        m.multiply(M5);
        if (tau) {
            M5.makeRotationAxis(AX.set(-s, 0, c), tau);
            m.multiply(M5);
        }
        M5.makeTranslation(-p.top.x, -p.top.y, -p.top.z);
        m.multiply(M5);
        p.g.visible = true;
        hookAt
            .set(p.top.x + c * dr, p.top.y + dy + SLING, p.top.z + s * dr)
            .applyAxisAngle(YAX, -dth);
    }
    function fly(p, u, pr) {
        // a piece of the tower, u of the way through its lift: hauled in lying down, upended, hoisted, swung round, set
        var L = p.y1 - p.y0,
            lean = p.r0 - p.r1,
            c0 = p.carry0 === undefined ? p.carry || 8 : p.carry0,
            c1 = p.carry === undefined ? 8 : p.carry;
        var slide = 60 * (1 - ease(u / 0.18)),
            trip = p.flat ? 1 : ease((u - 0.18) / 0.18),
            hoist = p.flat ? ease((u - 0.18) / 0.46) : ease((u - 0.36) / 0.28),
            swing = ease((u - 0.64) / 0.22),
            set = ease((u - 0.86) / 0.14);
        var tau = p.flat ? 0 : Math.atan2(L, lean) * (1 - trip); // lying flat on the ground, top end towards the tower, until the hook takes that end up
        var dy =
            trip < 1
                ? Math.max(4, L * Math.cos(tau) - lean * Math.sin(tau) + 3) - p.y1
                : lerp(lerp(lerp(3 - p.y0, c0, hoist), c1, swing), p.landDy || 0, set);
        place(
            p,
            wrap(PA - p.th) * (1 - swing),
            lerp(pr - p.r1, p.landDr || 0, swing) + slide,
            dy,
            tau
        );
    }
    function settle(p, bt) {
        // a piece that has landed. The torch waits on its rack until the derrick is out of the way.
        if (p === torch) {
            var off = 1 - ease((bt - T_TORCH) / 0.3);
            place(p, 0, 16 * off, -11 * off, 0);
        } else {
            p.g.matrix.identity();
            p.g.visible = true;
        }
    }
    function carry(l, u) {
        // a loose load on the derrick's hook
        var hoist = ease((u - 0.18) / 0.46),
            swing = ease((u - 0.64) / 0.22),
            set = ease((u - 0.86) / 0.14),
            slide = 60 * (1 - ease(u / 0.18));
        var az = PA + wrap(l.az - PA) * swing,
            r = lerp(l.pr, l.r, swing) + slide,
            y = lerp(lerp(0, l.at + l.carry, hoist), l.at, set),
            g = l.prop.g;
        g.position.set(r * Math.cos(az), y, r * Math.sin(az));
        g.rotation.y = -az;
        g.visible = true;
        hookAt.set(g.position.x, y + l.prop.h + SLING, g.position.z);
    }
    function haul(l, u) {
        // the tracked crane's lifts: from its yard straight across to the foot of the tower
        var hoist = ease((u - 0.2) / 0.3),
            go = ease((u - 0.5) / 0.34),
            set = ease((u - 0.84) / 0.16),
            slide = 50 * (1 - ease(u / 0.2));
        var top = l.derrick ? 66 : l.at,
            h = l.derrick ? 30 : l.prop.h,
            y = lerp(lerp(0, top + 9, hoist), top, set),
            g = l.derrick ? derrick : l.prop.g;
        g.position.set(lerp(YARD.x, 0, go), y, lerp(YARD.z - slide, 0, go));
        g.visible = true;
        if (!l.derrick) g.rotation.y = 0.6;
        hookAt.set(g.position.x, y + h + SLING, g.position.z);
    }
    function construct(bt) {
        // bt: seconds the build has been on screen. The whole site is a function of that one number, so it can be replayed from any moment.
        var done = bt >= BUILD.gone,
            act = null,
            core = 0,
            u = 0,
            e,
            f;
        panel.g.visible = girder.g.visible = bundle.g.visible = false;
        CORE.forEach(function (c) {
            if (bt >= c.t) core = lerp(c.from, c.h, ease((bt - c.t) / 0.18));
        });
        coreRise.constant = done ? 700 : core > 0 ? core + 0.01 : -10; // well clear of the steel until it starts: at the edge of a face, antialiasing can let a clipped pixel through
        rise.constant = done
            ? 700
            : bt < FLOOR[0]
              ? 490
              : bt < FLOOR[1]
                ? lerp(490, 513.3, ease((bt - FLOOR[0]) / 0.3))
                : bt < FLOOR[2]
                  ? lerp(513.3, 527.2, ease((bt - FLOOR[1]) / 0.3))
                  : lerp(527.2, 572.6, ease((bt - FLOOR[2]) / 0.45));
        SCHED.forEach(function (l) {
            if (bt >= l.t0 && bt < l.t1) act = l;
            else if (l.piece) {
                if (bt < l.t0) l.piece.g.visible = false;
                else settle(l.piece, bt);
            }
        });
        if (act) {
            u = (bt - act.t0) / act.dur;
            if (act.by === 'crawler') haul(act, u);
            else if (act.piece) fly(act.piece, u, act.pr);
            else carry(act, u);
        }

        // the derrick: on the tracked crane's hook, then on the core, then lowered away inside it
        var onCore = bt >= DSET.t1;
        derrick.visible = !done && bt >= DSET.t0 && bt < T_LOWER + 0.7;
        if (onCore) {
            derrick.position.set(0, Math.max(66, core) - 70 * ease((bt - T_LOWER - 0.2) / 0.5), 0); // lowered into the core, where it was taken apart and passed out through a panel left unwelded
            if (bt >= T_LOWER)
                poseDerrick(RACK + Math.PI, lerp(1.4, 1.535, ease((bt - T_LOWER) / 0.2)), 60);
            else if (act && act.by === 'derrick') {
                if (u < 0.18) {
                    // the empty hook comes back down to the next piece
                    e = ease(u / 0.18);
                    f = act.from;
                    var az = f.az + wrap(PA - f.az) * e,
                        r = lerp(f.r, act.pr, e),
                        y = lerp(
                            f.y,
                            (act.piece
                                ? act.piece.flat
                                    ? act.piece.y1 - act.piece.y0 + 3
                                    : 4
                                : act.prop.h) + SLING,
                            e
                        );
                    aimDerrick(r * Math.cos(az), y, r * Math.sin(az));
                } else aimDerrick(hookAt.x, hookAt.y, hookAt.z);
            }
        } else poseDerrick(0.5, 1.4, 60);

        // the tracked crane
        var come = unit(bt / RIDE),
            go = ease((bt - BUILD.clear + 0.3) / 1.5);
        crawl.base.visible = !done;
        crawl.mats.fade(Math.min(ease(bt / 0.4), 1 - ease((bt - BUILD.gone + 0.6) / 0.55))); // it fades in as it sets off and fades out as it goes
        crawl.base.position
            .copy(C_FROM)
            .lerp(C_PARK, 1 - Math.pow(1 - come, 3))
            .lerp(C_FROM, go * go);
        if (act && act.by === 'crawler') {
            if (u < 0.2)
                crawl.aim(
                    YARD.x,
                    lerp(105, (act.derrick ? 30 : act.prop.h) + SLING, ease(u / 0.2)),
                    YARD.z
                );
            else crawl.aim(hookAt.x, hookAt.y, hookAt.z);
        } else {
            e = 1 + 0.55 * go;
            crawl.aim(
                crawl.base.position.x + (YARD.x - C_PARK.x) * e,
                lerp(105, 34, go),
                crawl.base.position.z + (YARD.z - C_PARK.z) * e
            );
        } // at rest: boom over the yard, hook run up. As it leaves, the boom comes down.

        // what follows from the lifts
        ties.forEach(function (frame, n) {
            frame.forEach(function (g, s) {
                g.visible = bt >= TIE[n] + [0.16, 0, 0.08][s];
            });
        }); // the north girder lands first; the others follow round
        floats.forEach(function (row, lv) {
            row.forEach(function (g, q) {
                g.visible = !done && bt >= pieces[lv][q].lift.t1 && bt < T_LOWER + (3 - lv) * 0.15;
            });
        });
        var out = lerp(0.68, 1, ease((bt - T_LOWER) / 0.55)),
            up = ease((bt - RING0) / 1.6);
        halo.visible = bt >= T_LOWER;
        halo.scale.set(out, 1, out);
        pavilion.visible = up > 0;
        pavilion.scale.y = Math.max(0.001, up);
        lifts.forEach(function (c) {
            c.visible = bt >= BUILD.clear;
        });
        works.visible = !done;
    }
    construct(reduce || built ? 1e9 : 0);

    /* ---------- the fairgrounds as they stood in 1962, placed from the Official Guide Book map, the buildings' surveyed positions and aerial photographs ---------- */
    var X = new Builder('bldg'),
        TILE = { trac: 9, curtain: 8, rib: 18, armory: 20, course: 40 },
        RISE = { curtain: 12, rib: 18, course: 16 };
    function lot(fn) {
        var mine = !X.rec;
        if (mine) X.begin();
        fn();
        if (mine) X.end();
    } // everything built inside one lot is one building: click it and it is rebuilt as one
    function block(e, n, w, d, h, o) {
        // a building: w east to west, d north to south, turned by o.turn; walls patterned by o.tex; o.over makes the roof a slab that oversails the walls
        o = o || {};
        var co = Math.cos(o.turn || 0),
            si = Math.sin(o.turn || 0),
            y0 = o.base || 0,
            ov = o.over || 0,
            top = ov ? h + 2.4 : h;
        function at(u, v, y) {
            return G(e + u * co - v * si, n + u * si + v * co, y);
        }
        function loop(grow, y, shut) {
            var q = [
                [-1, -1],
                [1, -1],
                [1, 1],
                [-1, 1],
            ];
            if (shut) q.push(q[0]);
            return q.map(function (c) {
                return at(c[0] * (w / 2 + grow), c[1] * (d / 2 + grow), y);
            });
        }
        var tw = TILE[o.tex] || 1,
            th = RISE[o.tex] || h - y0,
            run = 0,
            per = [0, w, d, w, d],
            us = per.map(function (len) {
                run += len;
                return Math.round(run / tw);
            }); // whole bays to a wall
        lot(function () {
            X.shell([loop(0, y0, true), loop(0, h, true)], {
                open: true,
                f: o.tex ? 'w_' + o.tex : 'bldg',
                shade: [y0 ? 1 : 0.76, 1],
                uv: [
                    us.map(function (u) {
                        return [u, 0];
                    }),
                    us.map(function (u) {
                        return [u, Math.max(1, Math.round((h - y0) / th))];
                    }),
                ],
            });
            if (ov) X.shell([loop(ov, h), loop(ov, top)], { cap: [0] });
            X.shell([loop(ov, top)], {
                cap: [0],
                f: 'w_' + (o.roof || 'roof'),
                uv: [
                    [
                        [0, 0],
                        [(w + 2 * ov) / 30, 0],
                        [(w + 2 * ov) / 30, (d + 2 * ov) / 30],
                        [0, (d + 2 * ov) / 30],
                    ],
                ],
            });
            X.poly('soft', loop(ov, top), true);
            if (w > 70 && d > 70 && !ov) X.poly('soft', loop(-5, top + 0.2), true); // parapet
        });
    }
    function ring(e, n, r, y, m) {
        return circle(r, y, m).map(function (p) {
            return V(p.x + e, p.y, p.z - n);
        });
    }
    var ICO1 = new T.IcosahedronGeometry(1, 1).attributes.position,
        ICO2 = new T.IcosahedronGeometry(1, 2).attributes.position;
    function tree(e, n, r) {
        // model trees: a ball on a pin
        var out = [],
            q;
        for (q = 0; q < ICO1.count; q++)
            out.push(
                G(e + ICO1.getX(q) * r, n + ICO1.getZ(q) * r, r * 1.5 + ICO1.getY(q) * r * 1.12)
            );
        X.tris(out, { shade: 0.94 });
        X.seg('soft', G(e, n, 0), G(e, n, r * 0.6));
    }
    function geodesic(e, n, r, y0) {
        // the upper part of a faceted sphere
        var out = [],
            q;
        for (q = 0; q < ICO2.count; q += 3) {
            var tri = [0, 1, 2].map(function (c) {
                return V(ICO2.getX(q + c) * r, ICO2.getY(q + c) * r, ICO2.getZ(q + c) * r);
            });
            if (tri[0].y + tri[1].y + tri[2].y < -r * 0.5) continue;
            tri.forEach(function (v) {
                out.push(G(e + v.x, n + v.z, y0 + Math.max(0, v.y + r * 0.12)));
            });
        }
        X.tris(out);
    }
    function vaults(e, n, count, span, len, h) {
        // a row of small barrel-vaulted canopies, side by side
        lot(function () {
            for (var q = 0; q <= count; q++) {
                var x = e + (q - count / 2) * span;
                [-1, 1].forEach(function (end) {
                    X.seg('soft', G(x, n + (end * len) / 2, 0), G(x, n + (end * len) / 2, h));
                });
                if (q === count) break;
                var r0 = [],
                    r1 = [],
                    a;
                for (a = 0; a <= 8; a++) {
                    var xx = x + span / 2 - (span / 2) * Math.cos((a / 8) * Math.PI),
                        y = h + span * 0.42 * Math.sin((a / 8) * Math.PI);
                    r0.push(G(xx, n - len / 2, y));
                    r1.push(G(xx, n + len / 2, y));
                }
                X.shell([r0, r1], { open: true, smooth: true });
            }
        });
    }
    function tent(e, n, r, wall, peak, folds) {
        // a pleated circular roof on a drum
        lot(function () {
            var foot = ring(e, n, r * 0.86, 0, 48),
                head = ring(e, n, r * 0.86, wall, 48),
                eave = [],
                top = [],
                q,
                m = folds * 2;
            for (q = 0; q < m; q++) {
                var a = (q / m) * Math.PI * 2,
                    rr = q % 2 ? r : r * 0.9;
                eave.push(G(e + rr * Math.cos(a), n + rr * Math.sin(a), wall + (q % 2 ? 0 : 3)));
                top.push(G(e + 3 * Math.cos(a), n + 3 * Math.sin(a), peak));
            }
            X.shell([foot, head], { smooth: true, shade: [0.76, 1] });
            X.shell([eave, top], { cap: [1] });
        });
    }

    lot(function () {
        (function coliseum(e, n, half, apex, mid, low) {
            // Washington State Coliseum: four hyperbolic paraboloids. Ridges run from the peak to abutments at the middle of each side; the corners hang low and free.
            var m = 10,
                hi = half - 20;
            function roofY(a, b) {
                a = Math.abs(a);
                b = Math.abs(b);
                return apex * (1 - a) * (1 - b) + mid * (a * (1 - b) + b * (1 - a)) + low * a * b;
            }
            [
                [1, 1],
                [-1, 1],
                [-1, -1],
                [1, -1],
            ].forEach(function (q) {
                var rows = [],
                    uv = [],
                    a,
                    b;
                for (a = 0; a <= m; a++) {
                    var row = [],
                        ur = [];
                    for (b = 0; b <= m; b++) {
                        row.push(
                            G(
                                e + (q[0] * half * a) / m,
                                n + (q[1] * half * b) / m,
                                roofY(a / m, b / m)
                            )
                        );
                        ur.push([a * 1.5, b * 1.5]);
                    }
                    rows.push(row);
                    uv.push(ur);
                }
                function inner(r) {
                    return r.slice(0, m).map(function (x) {
                        return x.slice(0, m);
                    });
                }
                X.shell(inner(rows), { open: true, smooth: true, f: 'w_panel', uv: inner(uv) }); // aluminium panels, laid on the diagonal
                X.shell(rows.slice(m - 1), { open: true, smooth: true }); // the broad white fascia
                X.shell(
                    rows.slice(0, m).map(function (r) {
                        return r.slice(m - 1);
                    }),
                    { open: true, smooth: true }
                );
                [
                    rows[m],
                    rows.map(function (r) {
                        return r[m];
                    }),
                ].forEach(function (eave) {
                    X.shell(
                        [
                            eave.map(function (p) {
                                return p.clone().setY(p.y - 3.5);
                            }),
                            eave,
                        ],
                        { open: true, shade: 0.9 }
                    );
                    X.poly('soft', eave);
                });
            });
            [
                [1, 0],
                [-1, 0],
                [0, 1],
                [0, -1],
            ].forEach(function (sd) {
                X.rod([G(e, n, apex + 1.4), G(e + sd[0] * half, n + sd[1] * half, mid + 1.4)], 6, {
                    d: 3,
                }); // ridge beam
                [-1, 1].forEach(function (s2) {
                    // the abutment: two concrete legs splayed from the ridge's foot
                    X.rod(
                        [
                            G(e + sd[0] * (half - 6), n + sd[1] * (half - 6), mid - 3),
                            G(
                                e + sd[0] * (half + 42) + sd[1] * s2 * 34,
                                n + sd[1] * (half + 42) + sd[0] * s2 * 34,
                                0
                            ),
                        ],
                        6,
                        { d: 5, taper: 1.5 }
                    );
                });
                var foot = [],
                    top = [],
                    uvF = [],
                    uvT = [],
                    q; // glass walls, set back under the eaves
                for (q = 0; q <= 16; q++) {
                    var t = (q / 8 - 1) * hi,
                        de = sd[0] ? sd[0] * hi : t,
                        dn = sd[1] ? sd[1] * hi : t,
                        y = roofY(de / half, dn / half) - 1.5;
                    foot.push(G(e + de, n + dn, 0));
                    top.push(G(e + de, n + dn, y));
                    uvF.push([q * 2.5, 0]);
                    uvT.push([q * 2.5, y / 12]);
                }
                X.shell([foot, top], { open: true, f: 'w_curtain', uv: [uvF, uvT] });
            });
            X.box(e, -n, 14, 14, apex, apex + 7);
        })(-1153, 583, 180, 110, 46, 22);
    });
    // the long flat-roofed exhibit halls that flanked it
    block(-1150, 900, 460, 70, 22, { tex: 'curtain', over: 8 });
    block(-1185, 268, 400, 70, 22, { tex: 'curtain', over: 8 });

    function arch(e, n) {
        // one of Yamasaki's five 100 ft arches: four legs, ribs springing to a point, a pointed arch on every side
        var c = [
                [-14, -14],
                [14, -14],
                [14, 14],
                [-14, 14],
            ],
            apex = G(e, n, 100);
        c.forEach(function (q, qi) {
            var foot = G(e + q[0], n + q[1], 0),
                spring = foot.clone().setY(46),
                nx = c[(qi + 1) % 4],
                spring2 = G(e + nx[0], n + nx[1], 46),
                crown = spring.clone().lerp(spring2, 0.5).setY(84);
            X.rod([foot, spring], 1.7);
            X.rod(
                new T.QuadraticBezierCurve3(spring, spring.clone().setY(86), apex).getPoints(10),
                1.5
            );
            X.rod(
                new T.QuadraticBezierCurve3(spring, spring.clone().setY(76), crown).getPoints(8),
                1.2
            );
            X.rod(
                new T.QuadraticBezierCurve3(spring2, spring2.clone().setY(76), crown).getPoints(8),
                1.2
            );
        });
    }
    lot(function () {
        (function sciencePavilion(e, n) {
            // United States Science Pavilion: six halls round a court of pools, open to the north where the arches stand
            [
                [-150, 95, 130, 150],
                [-185, -60, 100, 130],
                [-140, -175, 130, 100],
                [-10, -190, 110, 80],
                [150, -60, 130, 280],
                [140, 150, 150, 120],
            ].forEach(function (b) {
                block(e + b[0], n + b[1], b[2], b[3], 50, { tex: 'trac' });
            });
            [
                [-45, 42],
                [0, 72],
                [45, 42],
                [-22, 112],
                [24, 112],
            ].forEach(function (p) {
                arch(e + p[0], n + p[1]);
            });
        })(-590, -400);
    });

    lot(function () {
        (function armory(e, n) {
            // the Food Circus, in the old armory: a tall hall under a low gable, wrapped in lower wings
            block(e, n, 200, 270, 44, { tex: 'armory' });
            block(e, n, 160, 230, 56, { base: 44 });
            var s = [G(e - 80, n - 115, 56), G(e, n - 115, 72), G(e + 80, n - 115, 56)],
                t = [G(e - 80, n + 115, 56), G(e, n + 115, 72), G(e + 80, n + 115, 56)];
            X.shell([s, t], {
                open: true,
                f: 'w_roof',
                uv: [
                    [
                        [0, 0],
                        [3, 0],
                        [6, 0],
                    ],
                    [
                        [0, 8],
                        [3, 8],
                        [6, 8],
                    ],
                ],
            });
            X.tris(s.concat(t));
            X.seg('soft', s[1], t[1]);
        })(-417, 474);
    });

    lot(function () {
        (function internationalFountain(e, n) {
            // a wide bowl, a domed nozzle head, and its jets caught mid-air
            X.shell(
                [
                    ring(e, n, 96, 0, 64),
                    ring(e, n, 96, 5, 64),
                    ring(e, n, 90, 5, 64),
                    ring(e, n, 36, 1.2, 64),
                ],
                { smooth: true, shade: [0.8, 1, 1, 0.9] }
            );
            var dome = [],
                q;
            for (q = 0; q <= 5; q++)
                dome.push(
                    ring(
                        e,
                        n,
                        16 * Math.cos(((q / 5) * Math.PI) / 2) + 0.01,
                        1 + 16 * Math.sin(((q / 5) * Math.PI) / 2),
                        24
                    )
                );
            X.shell(dome, { smooth: true });
            for (q = 0; q < 28; q++) {
                var a = (q / 28) * Math.PI * 2,
                    far2 = 54 + 22 * (q % 2);
                X.rod(
                    new T.QuadraticBezierCurve3(
                        G(e + 9 * Math.cos(a), n + 9 * Math.sin(a), 13),
                        G(
                            e + far2 * 0.5 * Math.cos(a),
                            n + far2 * 0.5 * Math.sin(a),
                            140 - 44 * (q % 2)
                        ),
                        G(e + far2 * Math.cos(a), n + far2 * Math.sin(a), 3)
                    ).getPoints(14),
                    0.8
                );
            }
        })(-687, 729);
    });

    lot(function () {
        (function stadium(e, n) {
            // Memorial Stadium: two covered stands; the water-ski show's pool lay between them
            [-1, 1].forEach(function (side) {
                var rows = [],
                    uv = [],
                    q;
                for (q = 0; q <= 6; q++) {
                    rows.push([
                        G(e - 185, n + side * (92 + q * 14), q * 8),
                        G(e + 185, n + side * (92 + q * 14), q * 8),
                    ]);
                    uv.push([
                        [0, q * 2],
                        [8, q * 2],
                    ]);
                }
                X.shell(rows, { open: true, f: 'w_seat', uv: uv });
                X.shell([[rows[6][0].clone().setY(0), rows[6][1].clone().setY(0)], rows[6]], {
                    open: true,
                    shade: [0.76, 1],
                });
                [0, 1].forEach(function (end) {
                    X.tris([rows[0][end], rows[6][end], rows[6][end].clone().setY(0)], {
                        shade: 0.9,
                    });
                });
                var roof = [
                    [-185, 128],
                    [185, 128],
                    [185, 196],
                    [-185, 196],
                ].map(function (p) {
                    return G(e + p[0], n + side * p[1], 66);
                });
                X.shell(
                    [
                        roof,
                        roof.map(function (p) {
                            return p.clone().setY(68);
                        }),
                    ],
                    { ringAt: [1], cap: [0, 1] }
                );
                for (q = 0; q <= 6; q++)
                    X.rod(
                        [
                            G(e - 185 + (q * 370) / 6, n + side * 192, 0),
                            G(e - 185 + (q * 370) / 6, n + side * 192, 66),
                        ],
                        1.4
                    );
            });
        })(-98, 875);
    });

    // the civic row on Mercer Street: Playhouse, Exhibition Hall (the fine arts show), Opera House with its fly tower, Arena; porticoes face the grounds
    lot(function () {
        block(-890, 1262, 150, 150, 50, { tex: 'course' });
        block(-890, 1174, 150, 26, 30, { tex: 'armory' });
    });
    block(-640, 1255, 300, 150, 38, { tex: 'curtain', over: 8 });
    lot(function () {
        block(-330, 1275, 230, 240, 78, { tex: 'course' });
        block(-330, 1325, 130, 90, 112, { base: 78 });
        block(-330, 1140, 230, 30, 34, { tex: 'armory' });
    });
    block(-70, 1270, 250, 190, 56, { tex: 'rib' });
    // foreign pavilions, Show Street, the Japanese Village
    [
        [-1055, 1120, 200, 110, 24],
        [-1055, 1280, 200, 100, 24],
        [-1055, 1410, 200, 80, 22],
        [170, 1330, 150, 90, 24],
        [330, 1390, 110, 120, 28],
        [300, 1210, 120, 80, 22],
        [340, 800, 90, 150, 22],
        [330, 665, 80, 80, 20],
    ].forEach(function (b) {
        block(b[0], b[1], b[2], b[3], b[4], { tex: 'curtain', over: 6 });
    });
    // commerce and industry: the halls north and south of American Way, the skylit hall west of the Food Circus, and the Interiors, Fashion and Commerce building, 500 ft along Broad Street
    block(-380, -110, 300, 140, 32, { tex: 'rib' });
    block(-730, -30, 260, 230, 32, { tex: 'rib' });
    block(-760, 290, 280, 90, 26, { tex: 'curtain', over: 6, roof: 'sky' });
    block(30, -160, 500, 80, 30, { turn: Math.PI / 4, tex: 'rib' });
    vaults(-700, 505, 6, 20, 70, 13);
    vaults(-835, 895, 7, 20, 60, 13); // shop canopies on the Boulevards of the World
    // the round pavilions south of the Needle, as the aerial photographs show them: a geodesic dome at the Broad Street corner, a pleated tent, a ribbed dome, a drum behind a crescent wall
    lot(function () {
        X.shell([ring(-270, -420, 50, 0, 40), ring(-270, -420, 50, 7, 40)], {
            smooth: true,
            shade: 0.74,
        });
        geodesic(-270, -420, 52, 7);
    });
    tent(-232, -285, 46, 16, 34, 16);
    lot(function () {
        (function ribbedDome(e, n, r) {
            var d = [],
                q;
            for (q = 0; q <= 6; q++)
                d.push(
                    ring(
                        e,
                        n,
                        r * Math.cos(((q / 6) * Math.PI) / 2) + 0.01,
                        6 + r * 0.8 * Math.sin(((q / 6) * Math.PI) / 2),
                        32
                    )
                );
            X.shell([ring(e, n, r, 0, 32), d[0]], { smooth: true, shade: [0.76, 1] });
            X.shell(d, { smooth: true, shade: 0.93 });
            for (q = 0; q < 12; q++) {
                var a = (q / 12) * Math.PI * 2,
                    rib = [];
                for (var t = 0; t <= 6; t++)
                    rib.push(
                        G(
                            e + (r * Math.cos(((t / 6) * Math.PI) / 2) + 0.4) * Math.cos(a),
                            n + (r * Math.cos(((t / 6) * Math.PI) / 2) + 0.4) * Math.sin(a),
                            6.3 + r * 0.8 * Math.sin(((t / 6) * Math.PI) / 2)
                        )
                    );
                X.rod(rib, 1);
            }
        })(-165, -200, 28);
    });
    lot(function () {
        (function crescent(e, n) {
            X.shell([ring(e, n, 30, 0, 40), ring(e, n, 30, 14, 40)], {
                smooth: true,
                shade: [0.76, 1],
                cap: [1],
            });
            X.shell([ring(e, n, 13, 14, 24), ring(e, n, 13, 22, 24)], { smooth: true, cap: [1] });
            var foot = [],
                top = [],
                q;
            for (q = 0; q <= 14; q++) {
                var a = Math.PI * (-0.35 + (0.9 * q) / 14);
                foot.push(G(e + 38 * Math.cos(a), n + 38 * Math.sin(a), 0));
                top.push(
                    G(
                        e + 38 * Math.cos(a),
                        n + 38 * Math.sin(a),
                        12 + 18 * Math.sin((q / 14) * Math.PI)
                    )
                );
            }
            X.shell([foot, top], { open: true, smooth: true, shade: [0.8, 1] });
        })(-118, -118);
    });
    [
        [-330, -265],
        [-395, -300],
    ].forEach(function (p) {
        // two small pavilions under pyramid roofs
        lot(function () {
            block(p[0], p[1], 34, 34, 11);
            var q = [
                [-1, -1],
                [1, -1],
                [1, 1],
                [-1, 1],
            ].map(function (c) {
                return G(p[0] + c[0] * 21, p[1] + c[1] * 21, 11);
            });
            X.shell([
                q,
                q.map(function () {
                    return G(p[0], p[1], 25);
                }),
            ]);
        });
    });
    // Gayway sheds and a carousel
    [
        [70, 440, 120, 60, 18],
        [40, 665, 110, 70, 18],
        [180, 690, 80, 60, 16],
    ].forEach(function (b) {
        block(b[0], b[1], b[2], b[3], b[4]);
    });
    tent(150, 505, 26, 9, 22, 12);

    lot(function () {
        (function electricPower(e, n) {
            // Pavilion of Electric Power, at the foot of the Needle
            X.shell([ring(e, n, 46, 0, 48), ring(e, n, 46, 24, 48), ring(e, n, 30, 30, 48)], {
                smooth: true,
                shade: [0.76, 1, 1],
                cap: [2],
            });
            for (var q = 0; q < 14; q++) {
                var a = Math.PI * (0.15 + (0.7 * q) / 13);
                X.rod(
                    new T.QuadraticBezierCurve3(
                        G(e + 46 * Math.cos(a), n + 46 * Math.sin(a), 0),
                        G(e + 66 * Math.cos(a), n + 66 * Math.sin(a), 40),
                        G(e + 54 * Math.cos(a), n + 54 * Math.sin(a), 62)
                    ).getPoints(8),
                    1.1
                );
            }
        })(-230, 30);
    });

    lot(function () {
        (function horiuchiMural(e, n) {
            // the Seattle Mural: a curved wall behind its stage
            var foot = [],
                top = [],
                q;
            for (q = 0; q <= 12; q++) {
                var a = Math.PI * (0.35 + (0.3 * q) / 12);
                foot.push(G(e + 110 * Math.cos(a), n - 110 * Math.sin(a) + 100, 0));
                top.push(foot[q].clone().setY(17));
            }
            X.shell([foot, top], { open: true, smooth: true, shade: [0.8, 1] });
        })(-294, 255);
    });

    lot(function () {
        for (i = 0; i < 24; i++) X.rod([G(-905, 215 + i * 29, 0), G(-905, 215 + i * 29, 50)], 0.8);
    }); // Plaza of the States: a file of flagpoles along Boulevard West
    for (i = 0; i < 12; i++)
        tree(
            -687 + 150 * Math.cos((i / 12) * Math.PI * 2 + 0.26),
            729 + 150 * Math.sin((i / 12) * Math.PI * 2 + 0.26),
            11 + (i % 3)
        );
    for (i = 0; i < 6; i++) {
        tree(-566, 190 + i * 62, 10 + (i % 2) * 2);
        tree(-285, 340 + i * 52, 10 + ((i + 1) % 2) * 2);
    }
    for (i = 0; i < 9; i++) tree(-850 + i * 58, -665, 11 + (i % 3)); // the lawn south of the Science Pavilion
    for (i = 0; i < 8; i++) tree(-540 + i * 56, 122, 10 + (i % 2) * 3); // along American Way
    var grounds = X.into(new T.Group(), LM);
    world.add(grounds);
    REG.forEach(function (r) {
        if (r) r.box = new T.Box3(V(r.x0, 0, r.z0), V(r.x1, r.h, r.z1));
    });

    /* ---------- the Gayway's Giant Wheel, turning ---------- */
    var wheel = new T.Group(),
        wheelMount = new T.Group();
    (function () {
        var B = new Builder(),
            F = new Builder(),
            R = 44,
            q;
        [-3, 3].forEach(function (z) {
            var rim = circle(R, 0, 48).map(function (p) {
                return V(p.x, p.z, z);
            });
            B.rod(rim.concat([rim[0]]), 0.9);
        });
        for (q = 0; q < 16; q++) {
            var a = (q / 16) * Math.PI * 2,
                cx = R * Math.cos(a),
                cy = R * Math.sin(a);
            B.rod([V(0, 0, -3), V(cx, cy, -3)], 0.5);
            B.rod([V(0, 0, 3), V(cx, cy, 3)], 0.5);
            B.box(cx, 0, 5.2, 4.8, cy - 6, cy - 1);
        }
        B.into(wheel, LM);
        wheel.traverse(function (o) {
            o.castShadow = false;
        }); // small things that never stop moving cast no shadow, so the shadow map can rest
        [-9, 9].forEach(function (z) {
            F.rod([V(0, 0, z), V(-24, -54, z)], 1.8);
            F.rod([V(0, 0, z), V(24, -54, z)], 1.8);
        });
        F.rod([V(0, 0, -9), V(0, 0, 9)], 2);
        F.into(wheelMount, LM);
    })();
    wheelMount.position.copy(G(290, 430, 54));
    wheelMount.rotation.y = 0.9;
    wheelMount.add(wheel);
    world.add(wheelMount);

    /* ---------- the Skyride: bucket cars on a cable from the Gayway across the middle of the grounds ---------- */
    var SKY_A = G(400, 560),
        SKY_B = G(-935, 640),
        SPANS = 6,
        skyAcross = V(-(SKY_B.z - SKY_A.z), 0, SKY_B.x - SKY_A.x).normalize(),
        buckets = [];
    function skyAt(t, side) {
        var f = t * SPANS - Math.floor(t * SPANS),
            p = SKY_A.clone()
                .lerp(SKY_B, t)
                .addScaledVector(skyAcross, side * 6);
        p.y = 62 - 34 * f * (1 - f);
        return p;
    }
    (function () {
        var B = new Builder(),
            q,
            line;
        [-1, 1].forEach(function (side) {
            line = [];
            for (q = 0; q <= 120; q++) line.push(skyAt(Math.min(q / 120, 0.99999), side));
            B.poly('mid', line);
        });
        for (q = 0; q <= SPANS; q++) {
            var base = SKY_A.clone().lerp(SKY_B, q / SPANS);
            B.rod([base, base.clone().setY(66)], 1.8);
            B.rod(
                [
                    base.clone().setY(64).addScaledVector(skyAcross, -8),
                    base.clone().setY(64).addScaledVector(skyAcross, 8),
                ],
                1.2
            );
        }
        world.add(B.into(new T.Group(), LM));
        for (q = 0; q < 16; q++) {
            var car = new Builder();
            car.seg('mid', V(0, 0, 0), V(0, -4, 0));
            car.shell(
                [
                    [V(-2.2, -4, -2.2), V(2.2, -4, -2.2), V(2.2, -4, 2.2), V(-2.2, -4, 2.2)],
                    [V(-1.8, -9, -1.8), V(1.8, -9, -1.8), V(1.8, -9, 1.8), V(-1.8, -9, 1.8)],
                ],
                { cap: [1] }
            );
            var g = car.into(new T.Group(), LM);
            g.traverse(function (o) {
                o.castShadow = false;
            });
            g.userData = { side: q % 2 ? 1 : -1, at: Math.floor(q / 2) / 8 };
            world.add(g);
            buckets.push(g);
        }
    })();
    function runSkyride(t) {
        buckets.forEach(function (g) {
            var u = (g.userData.at + t * 0.012) % 1;
            g.position.copy(skyAt(g.userData.side > 0 ? u : 1 - u, g.userData.side));
        });
    }
    runSkyride(0);

    /* ---------- the Alweg beamway: north up Fifth Avenue, then a quarter turn west into the terminal beside the Gayway. Two beams, T pylons every 85 ft. ---------- */
    var BEAM = 25,
        PATH = (function () {
            var E0 = 420,
                N0 = -1750,
                NT = 20,
                R = 260,
                L1 = NT - N0,
                L2 = (Math.PI / 2) * R,
                L3 = 230;
            return {
                L: L1 + L2 + L3,
                at: function (s) {
                    // where the centre line is at distance s, and which way it heads
                    if (s <= L1) return { e: E0, n: N0 + s, te: 0, tn: 1 };
                    if (s <= L1 + L2) {
                        var a = (s - L1) / R;
                        return {
                            e: E0 - R + R * Math.cos(a),
                            n: NT + R * Math.sin(a),
                            te: -Math.sin(a),
                            tn: Math.cos(a),
                        };
                    }
                    return { e: E0 - R - (s - L1 - L2), n: NT + R, te: -1, tn: 0 };
                },
            };
        })(),
        LEN = PATH.L,
        s;
    function P(sa, u, y) {
        var p = PATH.at(sa);
        return G(p.e + u * p.tn, p.n - u * p.te, y);
    } // u is feet to the right of the line
    function slab(b, sa, sb, ua, ub, ya, yb, o) {
        // a box that follows the line
        var rings = [],
            n = Math.max(1, Math.round((sb - sa) / 20)),
            q;
        for (q = 0; q <= n; q++) {
            var at = lerp(sa, sb, q / n);
            rings.push([P(at, ua, ya), P(at, ub, ya), P(at, ub, yb), P(at, ua, yb)]);
        }
        b.shell(rings, Object.assign({ cap: [0, n] }, o || {}));
    }
    var W = new Builder('beam');
    [-7, 7].forEach(function (u) {
        slab(W, 0, LEN, u - 1.5, u + 1.5, BEAM - 5, BEAM);
    });
    for (s = LEN - 4; s > 0; s -= 85) {
        slab(W, s - 2, s + 2, -2, 2, 0, BEAM - 8, { cap: [], shade: 0.9 });
        slab(W, s - 2, s + 2, -11, 11, BEAM - 8, BEAM - 5);
    }
    // terminal: two side platforms under one thin canopy
    [
        [-25, -12.5],
        [12.5, 25],
    ].forEach(function (u) {
        slab(W, LEN - 200, LEN + 6, u[0], u[1], BEAM - 1.5, BEAM);
    });
    slab(W, LEN - 208, LEN + 12, -29, 29, BEAM + 17, BEAM + 18.5);
    for (s = LEN - 196; s <= LEN; s += 39)
        [-24, 24].forEach(function (u) {
            slab(W, s - 0.6, s + 0.6, u - 0.6, u + 0.6, 0, BEAM + 17, { cap: [] });
        });
    world.add(W.into(new T.Group(), LM));

    /* ---------- the trains: four articulated cars each, 122 ft nose to nose; each keeps to its own beam and the cars follow the curve one by one ---------- */
    var CAR = 30.5,
        HALF = 14.7,
        section = [
            [-5.1, -4.2],
            [-5.1, 4.6],
            [-4.3, 7.2],
            [-2.2, 8.3],
            [2.2, 8.3],
            [4.3, 7.2],
            [5.1, 4.6],
            [5.1, -4.2],
        ];
    function carBody(nose) {
        // nose: 1 for the leading cab, -1 for the trailing cab, 0 for a middle car
        var B = new Builder('train'),
            st = [],
            q;
        for (q = 0; q <= 10; q++) st.push(-HALF + q * ((2 * HALF) / 10));
        B.shell(
            st.map(function (d) {
                var k2 =
                        nose > 0 && d > HALF - 11
                            ? (d - (HALF - 11)) / 11
                            : nose < 0 && d < -HALF + 11
                              ? (-HALF + 11 - d) / 11
                              : 0,
                    fw = 1 - 0.62 * k2 * k2,
                    fh = 1 - 0.5 * k2 * k2;
                return section.map(function (p) {
                    return V(d, BEAM + (p[1] > 0 ? p[1] * fh : p[1]), p[0] * fw);
                });
            }),
            { cap: [0, 10] }
        );
        [-1, 1].forEach(function (side) {
            var z = side * 5.2;
            B.shell(
                st.map(function (d) {
                    return [V(d, BEAM - 0.2, z), V(d, BEAM + 1.9, z)];
                }),
                { f: 'band', open: true }
            );
            for (q = 0; q < 5; q++) {
                // windows
                if ((nose > 0 && q === 4) || (nose < 0 && q === 0)) continue;
                var a = -11.2 + q * 4.6,
                    b = a + 3.5;
                B.shell(
                    [
                        [V(a, BEAM + 2.8, z), V(b, BEAM + 2.8, z)],
                        [V(a, BEAM + 5.5, side * 5.05), V(b, BEAM + 5.5, side * 5.05)],
                    ],
                    { f: 'glass', open: true }
                );
            }
        });
        return B;
    }
    function makeTrain(u0, tone) {
        var bandMat = new T.MeshBasicMaterial({ side: T.DoubleSide }),
            cars = [0, 1, 2, 3].map(function (c) {
                var g = carBody(c === 3 ? 1 : c === 0 ? -1 : 0).into(new T.Group(), LM, {
                    band: bandMat,
                });
                world.add(g);
                return g;
            });
        return {
            paint: function () {
                bandMat.color.set(css(tone));
            },
            place: function (at) {
                cars.forEach(function (g, c) {
                    var p = PATH.at(at + (c - 1.5) * CAR);
                    g.position.copy(G(p.e + u0 * p.tn, p.n - u0 * p.te));
                    g.rotation.y = Math.atan2(p.tn, p.te);
                });
            },
        };
    }
    var S_AWAY = -420,
        S_IN = LEN - 68; // out of sight down Fifth Avenue, and berthed at the terminal
    var trains = [makeTrain(7, '--band-a'), makeTrain(-7, '--band-b')]; // told apart by their bands, where they were Red and Blue
    paintTrains = function () {
        trains.forEach(function (t) {
            t.paint();
        });
    };
    trains.forEach(function (t) {
        t.place(S_AWAY);
    });
    recolor();

    /* ---------- camera: kept level, like a view camera with the lens shifted, so verticals stay vertical.
     The framing follows the shape of the screen. A wide screen gets the skyline, with the tower to the right of the name.
     An upright phone gets a higher, more distant view, so the grounds open out below the name instead of being cropped to a sliver. ---------- */
    var camera = new T.PerspectiveCamera(22, 1, 50, 16000),
        TAN = Math.tan((11 * Math.PI) / 180);
    var eye = 320,
        craned = false,
        dist = 2000,
        cw = 0,
        ch = 0,
        frames = 0,
        sharp = Math.min(window.devicePixelRatio || 1, 2);
    function frameUp() {
        var wide = ease((cw / ch - 0.6) / 0.95); // 0 on an upright phone, 1 from about 3:2 outwards
        var groundAt = lerp(0.8, 0.78, wide),
            span = Math.min(lerp(0.4, 0.7, wide), groundAt - 74 / ch); // where grade sits, and the share of the sheet the tower fills: never so much that the spire reaches the index
        if (!craned) eye = lerp(820, 320, wide);
        var visH = 605 / span,
            centreY = (groundAt - 0.5) * visH;
        dist = visH / (2 * TAN);
        camera.aspect = cw / ch;
        camera.setViewOffset(
            cw,
            ch,
            -cw * lerp(0.05, 0.2, wide),
            -(centreY - eye) * (ch / visH),
            cw,
            ch
        );
        camera.updateProjectionMatrix();
        camera.position.set(0, eye, dist);
        camera.lookAt(0, eye, 0);
        scene.fog.near = dist * 1.08;
        scene.fog.far = dist * 4.3;
    }
    var BUDGET = 5.2e6; // drawing-buffer pixels: enough for a sharp sheet, not so many that a laptop GPU labours over a 4K window
    function resize(force) {
        var w = Math.max(1, host.clientWidth),
            h = Math.max(1, host.clientHeight);
        if (force !== true && w === cw && h === ch) return;
        cw = w;
        ch = h;
        renderer.setPixelRatio(Math.min(sharp, Math.sqrt(BUDGET / (cw * ch))));
        renderer.setSize(cw, ch, false);
        frameUp();
    }
    var watchSize = 'ResizeObserver' in window ? new ResizeObserver(resize) : null;
    if (watchSize) watchSize.observe(host);
    else window.addEventListener('resize', resize);
    resize(true);
    renderer.compile(scene, camera); // build the shaders now, so the first frames of the build do not stutter

    /* ---------- turning it by hand: sideways to walk around it, up and down to ride the crane ----------
     Three rules keep it from lurching. Taking hold never moves the model: whatever the idle drift has added is folded into the angle first.
     A drag is one thing or the other, a turn or a crane, decided after the first few pixels. And letting go coasts only a little. */
    var yaw = -0.73,
        spin = 0,
        restFrom = performance.now(),
        dragging = false,
        moved = false,
        axis = '',
        lastX = 0,
        lastY = 0,
        downX = 0,
        downY = 0,
        lastMove = 0; // looking north-west across the grounds, as the 1962 aerials do
    function drift(now) {
        // a slow sway for parallax; it always starts from rest, a while after the model was last touched
        var since = (now - restFrom) / 1000 - 2.5;
        if (reduce || dragging || since <= 0) return 0;
        var e = Math.min(1, since / 3);
        return 0.2 * Math.sin(since * 0.11) * e * e * (3 - 2 * e);
    }
    canvas.addEventListener('pointerdown', function (e) {
        yaw += drift(performance.now());
        spin = 0; // keep exactly what is on screen
        dragging = true;
        moved = false;
        axis = '';
        lastX = downX = e.clientX;
        lastY = downY = e.clientY;
        lastMove = performance.now();
        canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', function (e) {
        if (!dragging) return;
        var now = performance.now(),
            dx = e.clientX - lastX,
            dy = e.clientY - lastY,
            dt = Math.max(8, now - lastMove);
        lastX = e.clientX;
        lastY = e.clientY;
        lastMove = now;
        if (!axis) {
            // a small dead zone, then commit to one axis; the pixels spent deciding are not applied
            if (Math.abs(e.clientX - downX) + Math.abs(e.clientY - downY) < 6) return;
            moved = true;
            axis =
                e.pointerType !== 'mouse' ||
                Math.abs(e.clientX - downX) >= Math.abs(e.clientY - downY)
                    ? 'turn'
                    : 'crane';
            return;
        }
        if (axis === 'turn') {
            yaw += dx * 0.0045;
            spin += ((dx * 0.0045 * 16.7) / dt - spin) * 0.4;
        } else {
            eye = Math.max(25, Math.min(950, eye + dy * 1.2));
            craned = true;
            frameUp();
        } // far enough up to see the grounds as the aerial photographs do
    });
    function letGo() {
        if (!dragging) return;
        dragging = false;
        if (performance.now() - lastMove > 90 || axis !== 'turn') spin = 0; // a held, still pointer has no momentum to give
        spin = Math.max(-0.02, Math.min(0.02, spin));
        restFrom = performance.now();
    }
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) {
        canvas.addEventListener(n, letGo);
    });

    /* ---------- the timetable ---------- */
    var clock = built ? BUILD.gone + 1 : 0,
        visible = true,
        started = reduce || !!built,
        lastFrame = null; // clock: seconds the model has actually been on screen, so the build waits for an audience
    var berth = 0,
        sched = null,
        lastStop = 0;
    function swap(now) {
        // the berthed train runs back downtown as the other one comes in
        if (sched || !started) return; // no trains while the tower is still going up
        if (reduce) {
            trains[berth].place(S_AWAY);
            berth = 1 - berth;
            trains[berth].place(S_IN);
            frames = 0;
            return;
        }
        sched = { t0: now, out: berth, inn: 1 - berth };
        berth = 1 - berth;
    }
    if (reduce || built) trains[0].place(S_IN);
    function raise() {
        // build the Needle again, from the tracked crane riding in
        clock = 0;
        started = false;
        sched = null;
        berth = 0;
        trains.forEach(function (tr) {
            tr.place(S_AWAY);
        });
        construct(0);
    }

    /* ---------- rebuilding one building. It comes down to the ground and a tower crane stands in the middle of its lot.
     The crane takes each load from the pile beside its mast, hoists it, slews, runs its trolley out and lowers the load onto one part of the building,
     and that part rises by one course as the load lands. The bigger the building, the more parts and courses it is built in, and the longer each lift takes:
     a small pavilion is two lifts and about a second; the Coliseum is sixteen and about seven. ---------- */
    var rebuilds = [],
        ROUND = [0, 1, 3, 2];
    function rebuild(id) {
        var b = REG[id],
            slot = [0, 1, 2, 3].filter(function (q) {
                return !rebuilds.some(function (r) {
                    return r.slot === q;
                });
            })[0];
        if (
            !b ||
            slot === undefined ||
            rebuilds.some(function (r) {
                return r.b === b;
            })
        )
            return;
        var w = b.x1 - b.x0,
            d = b.z1 - b.z0,
            H = b.h + 30,
            cells = w * d < 6000 ? 1 : w * d < 40000 ? 2 : 4,
            courses = Math.min(4, Math.max(cells === 1 ? 2 : 1, Math.ceil(b.h / 24)));
        var reach =
                cells === 4
                    ? Math.hypot(w, d) / 4
                    : cells === 2
                      ? Math.max(w, d) / 4
                      : Math.max(9, Math.min(w, d) / 4),
            R = reach + 14,
            s = Math.min(26, Math.max(7, Math.min(w, d) / 6)),
            q;
        var r = {
            slot: slot,
            b: b,
            t: 0,
            w: w,
            d: d,
            H: H,
            cells: cells,
            courses: courses,
            each: 0.3 + Math.min(0.16, R / 900 + b.h / 1500),
            cx: (b.x0 + b.x1) / 2,
            cz: (b.z0 + b.z1) / 2,
            mast: new T.Group(),
            arm: new T.Group(),
            trolley: new T.Group(),
            fall: new T.Group(),
            hook: new T.Group(),
            load: new T.Group(),
            mats: machineMats(),
        };
        q = new Builder();
        q.rod([V(0, 0, 0), V(0, H + 12, 0)], 2.8);
        r.mats.rig(q, r.mast);
        q = new Builder();
        q.rod([V(-R * 0.32, 0, 0), V(R, 0, 0)], 2);
        q.box(-R * 0.27, 0, 7, 4.5, -6, 0, { shade: 0.85 });
        q.box(4, 0, 4, 3.5, -5, 0, { shade: 0.9 });
        q.seg('mid', V(0, 12, 0), V(R * 0.92, 0, 0));
        q.seg('mid', V(0, 12, 0), V(-R * 0.3, 0, 0));
        r.mats.rig(q, r.arm);
        q = new Builder();
        q.box(0, 0, 3, 2.4, -1.6, 0);
        r.mats.rig(q, r.trolley);
        q = new Builder();
        q.box(0, 0, 0.5, 0.5, -1, 0);
        r.mats.rig(q, r.fall); // a unit length of hoist line, stretched to suit
        q = new Builder();
        q.box(0, 0, 2.4, 2.4, -3, 0);
        r.mats.rig(q, r.hook);
        q = new Builder();
        q.box(0, 0, s, s * 0.45, -8.4, -7);
        q.seg('mid', V(0, -3, 0), V(-s * 0.4, -7, 0));
        q.seg('mid', V(0, -3, 0), V(s * 0.4, -7, 0));
        r.mats.rig(q, r.load);
        r.hook.add(r.load);
        r.arm.add(r.trolley);
        r.arm.add(r.fall);
        r.arm.add(r.hook);
        r.arm.position.y = H;
        r.mast.add(r.arm);
        r.mast.position.set(r.cx, 0, r.cz);
        world.add(r.mast);
        rebuilds.push(r);
        runRebuilds(0);
    }
    function landing(r, n) {
        // where the nth load is set down, measured from the mast, and which quarters of the building it raises
        if (n < 0) return { x: 12, z: 0, q: [] }; // before the first: the pile beside the mast
        if (r.cells === 4) {
            var c = ROUND[n % 4];
            return { x: ((c & 1 ? 1 : -1) * r.w) / 4, z: ((c & 2 ? 1 : -1) * r.d) / 4, q: [c] };
        } // a big lot, quarter by quarter
        if (r.cells === 2) {
            var s = n % 2 ? 1 : -1;
            return r.w >= r.d
                ? { x: (s * r.w) / 4, z: 0, q: s > 0 ? [1, 3] : [0, 2] }
                : { x: 0, z: (s * r.d) / 4, q: s > 0 ? [2, 3] : [0, 1] };
        } // a middling one, in two halves along its length
        var a = (n * Math.PI) / 2 + 0.8,
            m = Math.max(9, Math.min(r.w, r.d) / 4);
        return { x: m * Math.cos(a), z: m * Math.sin(a), q: [0, 1, 2, 3] }; // a small one, a whole course at a time
    }
    function runRebuilds(dt) {
        for (var n = rebuilds.length - 1; n >= 0; n--) {
            var r = rebuilds[n];
            r.t += dt;
            var total = r.courses * r.cells,
                i = Math.min(total, Math.floor(r.t / r.each)),
                u = r.t / r.each - i,
                hc = (r.b.h + 2) / r.courses,
                hs = [0, 0, 0, 0],
                q,
                az,
                rad,
                y;
            for (q = 0; q < i; q++)
                landing(r, q).q.forEach(function (c) {
                    hs[c] += hc;
                });
            if (i < total) {
                var to = landing(r, i),
                    from = landing(r, i - 1),
                    top = (Math.floor(i / r.cells) + 1) * hc,
                    was = i ? (Math.floor((i - 1) / r.cells) + 1) * hc + 7 : 9;
                var back = ease(u / 0.22),
                    hoist = ease((u - 0.22) / 0.28),
                    swing = ease((u - 0.5) / 0.34),
                    set = ease((u - 0.84) / 0.16),
                    fa = Math.atan2(from.z, from.x);
                if (u < 0.22) {
                    az = fa + wrap(-fa) * back;
                    rad = lerp(Math.hypot(from.x, from.z), 12, back);
                    y = lerp(was, 9, back);
                } // the empty hook comes back to the pile
                else {
                    az = Math.atan2(to.z, to.x) * swing;
                    rad = lerp(12, Math.hypot(to.x, to.z), swing);
                    y = lerp(lerp(9, top + 18, hoist), top + 7, set);
                } // hoist, slew and run out, lower
                to.q.forEach(function (c) {
                    hs[c] += hc * set;
                }); // the course comes up to meet the load as it is lowered
                r.load.visible = u >= 0.22;
            } else {
                var last = landing(r, total - 1);
                az = Math.atan2(last.z, last.x);
                rad = Math.hypot(last.x, last.z);
                y = r.b.h + 20;
                r.load.visible = false;
            }
            r.arm.rotation.y = -az;
            r.trolley.position.set(rad, -1, 0);
            r.fall.position.set(rad, -2.6, 0);
            r.fall.scale.y = Math.max(0.1, r.H - 2.6 - y);
            r.hook.position.set(rad, y - r.H, 0);
            REB.value[r.slot].set(r.b.id, r.cx, r.cz, 0);
            REBH.value[r.slot].set(hs[0], hs[1], hs[2], hs[3]);
            r.mats.fade(Math.min(ease(r.t / 0.25), 1 - ease((r.t - total * r.each - 0.1) / 0.45))); // the crane fades in over the cleared lot and out over the finished roof
            if (r.t > total * r.each + 0.55) {
                // topped out and struck
                REB.value[r.slot].set(-1, 0, 0, 0);
                world.remove(r.mast);
                r.mast.traverse(function (o) {
                    if (o.geometry) o.geometry.dispose();
                });
                r.mats.dispose();
                rebuilds.splice(n, 1);
            }
        }
    }
    var ray = new T.Raycaster(),
        aim = new T.Vector2(),
        sight = new T.Ray(),
        inv = new T.Matrix4(),
        at = new T.Vector3(),
        towerBox = new T.Box3(V(-64, 0, -64), V(64, 606, 64));
    function sightline(e) {
        // the line of sight through the pointer, in the model's own turning frame
        var box = canvas.getBoundingClientRect();
        aim.set(
            ((e.clientX - box.left) / box.width) * 2 - 1,
            1 - ((e.clientY - box.top) / box.height) * 2
        );
        ray.setFromCamera(aim, camera);
        sight.copy(ray.ray).applyMatrix4(inv.copy(world.matrixWorld).invert());
    }
    function near() {
        // the first lot the line of sight enters: 'tower', a building's number, or nothing. Fifty box tests: cheap enough for every mouse move.
        var best = 0,
            d = Infinity,
            q,
            dd;
        if (sight.intersectBox(towerBox, at)) {
            best = 'tower';
            d = at.distanceToSquared(sight.origin);
        }
        for (q = 1; q < REG.length; q++)
            if (
                sight.intersectBox(REG[q].box, at) &&
                (dd = at.distanceToSquared(sight.origin)) < d
            ) {
                d = dd;
                best = q;
            }
        return best;
    }
    function pick(e) {
        // what a click means: the exact surface under it, or failing that the lot it falls within
        sightline(e);
        var hit = ray.intersectObjects([grounds, needle], true).filter(function (h) {
            for (var o = h.object; o; o = o.parent) if (!o.visible) return false;
            return h.object.isMesh;
        })[0]; // only what can be seen can be clicked
        if (!hit) return near();
        for (var o = hit.object; o; o = o.parent) if (o === needle) return 'tower';
        return hit.object.geometry.attributes.bid.getX(hit.face.a) || near();
    }
    if (!reduce)
        canvas.addEventListener('pointermove', function (e) {
            // a mouse over something that can be rebuilt gets a pointing hand
            if (e.pointerType !== 'mouse' || dragging) return;
            sightline(e);
            canvas.classList.toggle('hit', !!near());
        });
    canvas.addEventListener('click', function (e) {
        // the tower: build it again. A building: rebuild it. Anything else: send the next train.
        if (moved) return;
        var what = reduce ? 0 : pick(e);
        if (what === 'tower') raise();
        else if (what > 0) rebuild(what);
        else swap(performance.now());
    });

    /* ---------- keeping pace: if frames are arriving late, draw fewer pixels. Judged a second at a time, so one hitch changes nothing.
     The first cut is a trial: if it buys no speed, the screen itself is slow (a phone saving power, say), so the pixels are given back and the watch ends. ---------- */
    var watch = { n: 0, late: 0, sum: 0, stage: 0, from: 0, mean: 0 }; // stage 0 watching, 1 a cut on trial, 2 cuts known to help, 3 stood down
    function pace(gap) {
        if (watch.stage === 3 || frames <= 20) return;
        watch.n++;
        watch.sum += Math.min(gap, 200);
        if (gap > 24) watch.late++;
        if (watch.n < 30 && !(watch.sum > 1500 && watch.n >= 4)) return;
        var mean = watch.sum / watch.n,
            late = watch.late > watch.n * 0.6,
            ratio = renderer.getPixelRatio();
        watch.n = watch.late = watch.sum = 0;
        if (watch.stage === 1) {
            if (mean > watch.mean * 0.85) {
                sharp = watch.from;
                watch.stage = 3;
                resize(true);
                return;
            }
            watch.stage = 2;
        }
        if (!late || ratio <= 1) return;
        if (watch.stage === 0) {
            watch.stage = 1;
            watch.from = sharp;
            watch.mean = mean;
            sharp = Math.max(1, ratio - 0.5);
        } else sharp = Math.max(1, ratio - 0.25);
        resize(true);
    }

    /* ---------- draw ---------- */
    var watchSight =
        'IntersectionObserver' in window
            ? new IntersectionObserver(function (es) {
                  visible = es[0].isIntersecting;
              })
            : null;
    if (watchSight) watchSight.observe(host);
    function outQuart(x) {
        return 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 4);
    }
    function frame(now) {
        if (!alive) return;
        raf = requestAnimationFrame(frame);
        if (!visible || document.hidden) {
            lastFrame = null;
            return;
        }
        var live =
            dragging || spin || sched || rebuilds.length || (!reduce && clock < BUILD.gone + 0.4);
        if (!live && lastFrame !== null && now - lastFrame < 10.5) return; // idle on a fast screen: sixty a second is plenty
        var gap = lastFrame === null ? 0 : now - lastFrame,
            dt = Math.min(0.1, gap / 1000),
            step = dt * 60,
            t = (clock += dt);
        lastFrame = now;
        if (gap) {
            frames++;
            pace(gap);
        }

        if (!reduce) {
            if (t < BUILD.gone + 0.2) construct(t);
            if (t >= BUILD.clear && !started) {
                started = true;
                sched = { t0: now, out: -1, inn: 0 };
            } // the first train comes in once the torch is on
        }
        if (sched) {
            var a = (now - sched.t0) / 6200,
                b = Math.min(1, (now - sched.t0) / 5200);
            trains[sched.inn].place(lerp(S_AWAY, S_IN, outQuart(a)));
            if (sched.out >= 0) trains[sched.out].place(lerp(S_IN, S_AWAY, b * b * b));
            if (a >= 1) {
                sched = null;
                lastStop = now;
            }
        } else if (started && !reduce && now - lastStop > 16000) swap(now);
        var busy = rebuilds.length > 0;
        if (busy) runRebuilds(dt);

        lifts.forEach(function (c) {
            // three cabs; the real ride takes 41 seconds
            var p = (t / 11 + c.userData.phase) % 1,
                upw = p < 0.5 ? p * 2 : 2 - p * 2;
            c.position.y = 2 + 476 * (upw * upw * (3 - 2 * upw));
        });
        beaconMat.opacity = reduce ? 1 : 0.35 + 0.65 * Math.abs(Math.sin(t * 1.6));
        if (!reduce) {
            wheel.rotation.z = t * 0.2;
            runSkyride(t);
        }

        if (!dragging && spin) {
            yaw += spin * step;
            spin *= Math.pow(0.88, step);
            if (Math.abs(spin) < 0.0002) spin = 0;
        }
        world.rotation.y = yaw + drift(now);
        scene.updateMatrixWorld();
        sun.shadow.updateMatrices(sun); // the sun turns with the model, so a shadow map drawn earlier still holds, but only if its projection follows the turn
        if (frames < 4 || sched || busy || (!reduce && t < BUILD.gone + 0.4))
            renderer.shadowMap.needsUpdate = true; // shadows change only while something is being built or a train is moving
        renderer.render(scene, camera);
        if (!shown) {
            shown = true;
            canvas.classList.add('on');
        }
    }
    var shown = false;
    canvas.addEventListener('webglcontextrestored', function () {
        frames = 0;
    }); // a phone that took the GPU away and gave it back needs its shadows redrawn
    var alive = true,
        raf = requestAnimationFrame(frame);
    return function unmount() {
        // the page is being swapped out: stop drawing, and give the memory and the GPU back
        alive = false;
        cancelAnimationFrame(raf);
        if (watchSize) watchSize.disconnect();
        else window.removeEventListener('resize', resize);
        if (watchSight) watchSight.disconnect();
        scene.traverse(function (o) {
            if (o.geometry) o.geometry.dispose();
            [].concat(o.material || []).forEach(function (m) {
                if (m.map) m.map.dispose();
                m.dispose();
            });
        });
        renderer.dispose();
        renderer.forceContextLoss();
    };
}
