/*
 * Bit breezes: faint streams of 0s and 1s that drift across a section like wind.
 *
 * Usage: add an empty, positioned element to the page
 *   <div class="bit-breeze" data-streams="4" data-seed="7" aria-hidden="true"></div>
 * and this script fills it with an SVG sized to the element.
 *
 * Options (data attributes, all optional):
 *   data-streams  number of streams (default 4)
 *   data-seed     any number; the same seed always draws the same streams (default: position on page)
 *   data-wisps    "false" to make every stream span the full width (default: some are shorter wisps)
 *   data-gusts    "false" to draw the streams without the drifting highlight (cheaper for very large areas)
 *
 * Color and overall strength come from CSS (.bit-breeze in index.html), so light/dark mode
 * and intensity can be tuned without touching this file.
 */
(function () {
    'use strict';

    var SVG_NS = 'http://www.w3.org/2000/svg';
    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var instanceCount = 0;

    // Small deterministic PRNG so each breeze looks the same on every page load.
    function mulberry32(seed) {
        return function () {
            seed |= 0;
            seed = (seed + 0x6D2B79F5) | 0;
            var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    function el(name, attrs) {
        var node = document.createElementNS(SVG_NS, name);
        for (var k in attrs) node.setAttribute(k, attrs[k]);
        return node;
    }

    // A wavy, wind-like curve: two layered sine waves plus a slight rise or fall.
    function streamPath(rand, w, h, x0, x1) {
        // Wavelengths have a pixel floor and amplitudes a pixel cap, so small areas get
        // long, gentle curves instead of tight ripples that tangle into each other.
        var y0 = h * (0.12 + rand() * 0.76);
        var a1 = Math.min(h * (0.04 + rand() * 0.08), 18 + rand() * 30);
        var l1 = Math.max(w * (0.45 + rand() * 0.6), 520 + rand() * 300), p1 = rand() * Math.PI * 2;
        var a2 = Math.min(h * (0.01 + rand() * 0.03), 3 + rand() * 6);
        var l2 = Math.max(w * (0.15 + rand() * 0.2), 200 + rand() * 120), p2 = rand() * Math.PI * 2;
        var slope = (rand() - 0.5) * 0.12;
        var d = '';
        for (var x = x0; x <= x1 + 0.1; x += 6) {
            var y = y0
                + a1 * Math.sin((2 * Math.PI * x) / l1 + p1)
                + a2 * Math.sin((2 * Math.PI * x) / l2 + p2)
                + slope * (x - x0);
            d += (d ? ' L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
        }
        return d;
    }

    function bits(rand, n) {
        var s = '';
        for (var i = 0; i < n; i++) s += rand() < 0.5 ? '0' : '1';
        return s;
    }

    function draw(host) {
        var w = host.clientWidth, h = host.clientHeight;
        host.innerHTML = '';
        if (w < 40 || h < 40) return;

        var id = host.__breezeId;
        var rand = mulberry32(host.__breezeSeed);
        var count = parseInt(host.getAttribute('data-streams'), 10) || 4;
        var wisps = host.getAttribute('data-wisps') !== 'false';
        var gusts = !reduceMotion && host.getAttribute('data-gusts') !== 'false';

        var svg = el('svg', { width: w, height: h, viewBox: '0 0 ' + w + ' ' + h, 'aria-hidden': 'true', focusable: 'false' });
        var defs = el('defs', {});
        svg.appendChild(defs);

        for (var i = 0; i < count; i++) {
            // Full-width streams, with every third one (when wisps are on) a shorter gust.
            var isWisp = wisps && i % 3 === 2;
            var span = isWisp ? w * (0.35 + rand() * 0.25) : w * 1.1;
            var x0 = isWisp ? rand() * (w - span) : -w * 0.05;
            var x1 = x0 + span;

            var pathId = 'bb' + id + 'p' + i;
            var fadeId = 'bb' + id + 'f' + i;
            var path = el('path', { id: pathId, d: streamPath(rand, w, h, x0, x1), fill: 'none' });
            defs.appendChild(path);

            // Fade each stream in and out at its ends so it reads as a passing breeze.
            var fade = el('linearGradient', { id: fadeId, gradientUnits: 'userSpaceOnUse', x1: x0, y1: 0, x2: x1, y2: 0 });
            [[0, 0], [0.18, 1], [0.82, 1], [1, 0]].forEach(function (s) {
                fade.appendChild(el('stop', { offset: s[0], 'stop-color': 'currentColor', 'stop-opacity': s[1] }));
            });
            defs.appendChild(fade);

            var size = 9 + rand() * 4;                // px
            var strength = 0.45 + rand() * 0.55;      // per-stream variation; overall strength is set in CSS
            var n = Math.ceil((span * 1.4) / (size * 0.62)) + 4;
            var text = bits(rand, n);

            var base = el('text', { 'font-size': size.toFixed(1), fill: 'url(#' + fadeId + ')', 'fill-opacity': strength.toFixed(2) });
            var tp = el('textPath', { href: '#' + pathId });
            tp.textContent = text;
            base.appendChild(tp);
            svg.appendChild(base);

            if (gusts) {
                // A soft brighter band that drifts along the stream: the "gust".
                var gustId = 'bb' + id + 'g' + i;
                var band = span * 0.3;
                var gust = el('linearGradient', { id: gustId, gradientUnits: 'userSpaceOnUse', x1: x0 - band, y1: 0, x2: x0, y2: 0 });
                [[0, 0], [0.5, 1], [1, 0]].forEach(function (s) {
                    gust.appendChild(el('stop', { offset: s[0], 'stop-color': 'currentColor', 'stop-opacity': s[1] }));
                });
                var dur = 16 + rand() * 14;
                gust.appendChild(el('animateTransform', {
                    attributeName: 'gradientTransform', type: 'translate',
                    from: '0 0', to: (span + band) + ' 0',
                    dur: dur.toFixed(1) + 's', begin: (-rand() * dur).toFixed(1) + 's', repeatCount: 'indefinite'
                }));
                defs.appendChild(gust);

                var over = el('text', { 'font-size': size.toFixed(1), fill: 'url(#' + gustId + ')', 'fill-opacity': (strength * 0.9).toFixed(2) });
                var tp2 = el('textPath', { href: '#' + pathId });
                tp2.textContent = text;
                over.appendChild(tp2);
                svg.appendChild(over);
            }
        }

        host.appendChild(svg);
        host.__breezeWidth = w;
    }

    function init() {
        var hosts = Array.prototype.slice.call(document.querySelectorAll('.bit-breeze'));
        if (!hosts.length) return;

        hosts.forEach(function (host, i) {
            host.__breezeId = instanceCount++;
            var seed = parseInt(host.getAttribute('data-seed'), 10);
            host.__breezeSeed = isNaN(seed) ? i + 1 : seed;
            draw(host);
        });

        // Pause the gust animation while a breeze is off-screen.
        if ('IntersectionObserver' in window && !reduceMotion) {
            var io = new IntersectionObserver(function (entries) {
                entries.forEach(function (e) {
                    var svg = e.target.querySelector('svg');
                    if (!svg || !svg.pauseAnimations) return;
                    if (e.isIntersecting) svg.unpauseAnimations(); else svg.pauseAnimations();
                });
            });
            hosts.forEach(function (h) { io.observe(h); });
        }

        // Redraw when the layout width changes (not on every scroll-triggered height change on mobile).
        var timer;
        window.addEventListener('resize', function () {
            clearTimeout(timer);
            timer = setTimeout(function () {
                hosts.forEach(function (h) {
                    if (Math.abs(h.clientWidth - (h.__breezeWidth || 0)) > 20) draw(h);
                });
            }, 200);
        });
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
