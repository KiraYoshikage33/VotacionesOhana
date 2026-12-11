/* Presentación de la gala · Premios Ohana. Sin dependencias: funciona abriendo el archivo, sin internet. */
(function () {
  'use strict';
  var D = JSON.parse(document.getElementById('deck-data').textContent);
  var $ = function (s, r) {
    return (r || document).querySelector(s);
  };
  var $$ = function (s, r) {
    return Array.prototype.slice.call((r || document).querySelectorAll(s));
  };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function h(html) {
    var t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  }
  function pad(n) {
    return (n < 10 ? '0' : '') + n;
  }

  // ---------------------------------------------------------------- colores de la edición
  function hex(c) {
    c = c.replace('#', '');
    return [0, 2, 4].map(function (i) {
      return parseInt(c.substr(i, 2), 16);
    });
  }
  function mix(a, b, t) {
    return (
      'rgb(' +
      a
        .map(function (v, i) {
          return Math.round(v + (b[i] - v) * t);
        })
        .join(',') +
      ')'
    );
  }
  var B = hex(D.brand),
    WH = [255, 255, 255],
    BK = [0, 0, 0];
  var css = document.documentElement.style;
  css.setProperty('--brand', D.brand);
  css.setProperty('--b950', mix(B, BK, 0.62));
  css.setProperty('--ink', mix(B, BK, 0.86));
  css.setProperty('--deep', mix(B, BK, 0.93));
  css.setProperty('--b900', mix(B, BK, 0.45));
  css.setProperty('--b800', mix(B, BK, 0.28));
  css.setProperty('--b600', mix(B, WH, 0.12));
  css.setProperty('--b400', mix(B, WH, 0.38));
  css.setProperty('--b300', mix(B, WH, 0.52));
  css.setProperty('--logo-mask', 'url("' + D.logo + '")');
  var TONE = {
    lila: [mix(B, WH, 0.42), mix(B, BK, 0.08)],
    verde: ['#a6d8b4', '#3f7e55'],
    dorado: ['#fbe39a', '#b9861a'],
    gris: ['#6f6f76', '#2a2a2e'],
  };
  function tint(el, tone) {
    var c = TONE[tone] || TONE.lila;
    el.style.setProperty('--c1', c[0]);
    el.style.setProperty('--c2', c[1]);
  }

  // ---------------------------------------------------------------- piezas
  function numeral(cls, stroke) {
    if (!D.numeral) return '';
    var s = stroke || 5.5;
    return (
      '<svg class="' + (cls || '') + '" viewBox="' + -s + ' ' + -s + ' ' + (D.numeral.width + s * 2) + ' ' + (100 + s * 2) +
      '" fill="none" stroke="#fff" stroke-width="' + s + '" aria-hidden="true">' + D.numeral.paths + '</svg>'
    );
  }
  function logo(draw, extra) {
    return '<div class="logo">' + numeral(draw ? 'draw' : '') + '<img src="' + D.logo + '" alt="">' + (extra || '') + '</div>';
  }
  var ICON = {
    video: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
    audio: '<svg viewBox="0 0 24 24"><path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3z"/></svg>',
    image: '<svg viewBox="0 0 24 24"><path d="M21 19V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2zM8.5 13.5l2.5 3 3.5-4.5 4.5 6H5z"/></svg>',
  };
  var PLAY = '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>';
  var PAUSE = '<svg viewBox="0 0 24 24"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>';

  function kind(n) {
    return n.s && (n.t === 'image' || n.t === 'video' || n.t === 'audio') ? n.t : 'text';
  }
  function card(n, i, key, delay) {
    var t = kind(n),
      m = '';
    if (t === 'image') m = '<img class="media" src="' + esc(n.s) + '" alt="" decoding="async">';
    else if (t === 'video')
      m = n.th
        ? '<img class="media" src="' + esc(n.th) + '" alt="">'
        : '<video class="media" src="' + esc(n.s) + '#t=1" preload="metadata" muted playsinline></video>';
    else if (t === 'audio') m = '<div class="disc"></div>';
    return (
      '<div class="card ' + t + '" data-i="' + i + '" style="animation-delay:' + delay + 's">' +
      m +
      (t === 'image' || t === 'video' ? '<div class="shade"></div>' : '') +
      (ICON[t] ? '<span class="badge">' + ICON[t] + '</span>' : '') +
      (key ? '<span class="key">' + key + '</span>' : '') +
      '<div class="label">' + esc(n.l) + '</div></div>'
    );
  }

  // ---------------------------------------------------------------- diapositivas
  var slides = [{ k: 'intro' }];
  D.cats.forEach(function (c, i) {
    slides.push({ k: 'cat', c: c, i: i });
  });
  slides.push({ k: 'end' });

  function renderIntro() {
    var letters = 'PREMIOS OHANA'
      .split('')
      .map(function (ch, i) {
        return '<span style="animation-delay:' + (1.1 + i * 0.05).toFixed(2) + 's">' + (ch === ' ' ? '&nbsp;' : ch) + '</span>';
      })
      .join('');
    return (
      '<section class="slide intro">' +
      logo(true, '<div class="shine"></div>') +
      '<h1 class="bebas">' + letters + '</h1>' +
      '<div class="season bebas gold-text up" style="animation-delay:1.9s">' + esc(D.season) + '</div>' +
      (D.ordinal ? '<div class="edition up" style="animation-delay:2.3s">' + esc(D.ordinal) + ' edición</div>' : '') +
      '<div class="hint">Pulsa → para empezar</div></section>'
    );
  }
  function renderCat(s) {
    var c = s.c,
      many = c.fin.length > 4,
      name = c.name.toUpperCase();
    return (
      '<section class="slide cat">' +
      '<div class="counter up" style="animation-delay:.25s">CATEGORÍA<br><b>' + pad(s.i + 1) + '</b> / ' + pad(D.cats.length) + '</div>' +
      '<div class="hdr up" style="animation-delay:.1s"><div class="word bebas">OHANA</div>' + logo(false) + '<div class="word bebas">' + esc(D.year) + '</div></div>' +
      '<div class="title bebas up" style="animation-delay:.35s"><span class="stroke' + (name.length > 20 ? ' long' : '') + '">' + esc(name) + '</span></div>' +
      (c.desc ? '<div class="desc fade" style="animation-delay:1.2s">' + esc(c.desc) + '</div>' : '') +
      '<div class="cards' + (many ? ' many' : '') + '">' +
      c.fin
        .map(function (n, i) {
          return card(n, i, i < 9 ? String(i + 1) : '', 0.95 + i * 0.13);
        })
        .join('') +
      '</div></section>'
    );
  }
  function renderEnd() {
    return (
      '<section class="slide end">' +
      '<div class="up" style="animation-delay:.2s">' + logo(true) + '</div>' +
      '<h2 class="bebas gold-text up" style="animation-delay:.6s">' + esc(D.endTitle) + '</h2>' +
      '<p class="up" style="animation-delay:1s">' + esc(D.endMessage) + '</p></section>'
    );
  }
  function render(s) {
    return s.k === 'intro' ? renderIntro() : s.k === 'end' ? renderEnd() : renderCat(s);
  }

  // ---------------------------------------------------------------- montaje
  document.body.innerHTML =
    '<div id="bg"><div class="tone gold"></div><div class="glow"></div><div class="beams"></div>' +
    numeral('watermark', 2.2) +
    '<div class="vignette"></div><div class="grain"></div></div>' +
    '<canvas id="dust" class="layer"></canvas>' +
    '<div id="viewport"><div id="stage"></div></div>' +
    '<div id="hud"><button data-a="prev" title="Anterior (←)">←</button><span class="count"></span>' +
    '<button data-a="index" title="Índice (I)">☰ Índice</button>' +
    '<button data-a="others" title="Los que se quedaron fuera (E)">Fuera de la final</button>' +
    '<button data-a="reveal" class="gold" title="Desvelar ganador (G)">★ Desvelar ganador</button>' +
    '<button data-a="fs" title="Pantalla completa (F)">⛶</button><button data-a="next" title="Siguiente (→)">→</button></div>' +
    '<div id="help"><kbd>←</kbd> <kbd>→</kbd> moverse · <kbd>1</kbd>–<kbd>4</kbd> abrir nominado · <kbd>E</kbd> fuera de la final<br>' +
    (D.reveal ? '<kbd>G</kbd> desvelar ganador · ' : '') + '<kbd>I</kbd> índice · <kbd>F</kbd> pantalla completa · <kbd>Esc</kbd> cerrar</div>' +
    '<div id="others" class="overlay"><button class="x" title="Cerrar (Esc)">×</button><div class="sheet"></div></div>' +
    '<div id="index" class="overlay"><button class="x" title="Cerrar (Esc)">×</button><div class="sheet"></div></div>' +
    '<div id="lb" class="overlay"><div class="ambient"></div><button class="x" title="Cerrar (Esc)">×</button>' +
    '<button class="nav prev" title="Anterior">‹</button><button class="nav next" title="Siguiente">›</button><div class="box"></div></div>' +
    '<canvas id="fx" class="layer"></canvas>';

  var stage = $('#stage'),
    lb = $('#lb'),
    others = $('#others'),
    index = $('#index'),
    hud = $('#hud'),
    cur = -1,
    scale = 1;

  function fit() {
    scale = Math.min(innerWidth / 1920, innerHeight / 1080);
    stage.style.cssText = 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) scale(' + scale + ')';
    [dust, fx].forEach(function (c) {
      c.width = innerWidth * devicePixelRatio;
      c.height = innerHeight * devicePixelRatio;
    });
  }

  function live() {
    return stage.querySelector('.slide:not(.leave)');
  }
  function go(to, instant) {
    to = Math.max(0, Math.min(slides.length - 1, to));
    if (to === cur) return;
    closeAll();
    var dir = to > cur ? 1 : -1,
      old = live();
    if (old) {
      stopMedia(old);
      old.classList.add('leave');
      if (dir < 0) old.classList.add('back');
      setTimeout(function () {
        old.remove();
      }, 650);
    }
    cur = to;
    var s = slides[to],
      el = h(render(s)),
      tone = s.k === 'cat' ? s.c.tone : 'lila';
    if (!instant) {
      el.classList.add('enter');
      if (dir < 0) el.classList.add('back');
    }
    // El fondo solo cambia en las categorías doradas (MVP); el resto mantiene el color de la edición
    document.body.classList.toggle('tone-dorado', tone === 'dorado');
    bits = [];
    tint(el, tone);
    stage.appendChild(el);
    if (s.k === 'cat')
      $$('.cards .card', el).forEach(function (cd, i) {
        cd.onclick = function () {
          openLB(s.c.fin, i, s.c.name);
        };
      });
    try {
      history.replaceState(null, '', '#' + (to + 1));
    } catch (e) {}
    updateHud();
    if (s.k === 'end') setTimeout(function () { confetti(240, true); }, 1000);
  }
  function updateHud() {
    var s = slides[cur];
    $('.count', hud).textContent = cur + 1 + ' / ' + slides.length;
    $('[data-a=others]', hud).hidden = !(s.k === 'cat' && s.c.out.length);
    $('[data-a=reveal]', hud).hidden = !(s.k === 'cat' && D.reveal && s.c.fin.some(function (n) { return n.w; }));
  }

  // ---------------------------------------------------------------- visor (foto, vídeo, audio)
  var lbList = [],
    lbI = 0,
    lbCtx = '';
  function stopMedia(root) {
    $$('video,audio', root).forEach(function (m) {
      m.pause();
    });
    $$('.player', root).forEach(function (p) {
      if (p._stop) p._stop();
    });
  }
  function openLB(list, i, ctx) {
    lbList = list;
    lbI = i;
    lbCtx = ctx;
    showLB(false);
    lb.classList.add('open');
  }
  function closeLB() {
    stopMedia(lb);
    lb.classList.remove('open');
    setTimeout(function () {
      if (!lb.classList.contains('open')) $('.box', lb).innerHTML = '';
    }, 500);
  }
  function lbStep(d) {
    if (lbList.length < 2) return;
    lbI = (lbI + d + lbList.length) % lbList.length;
    showLB(true);
  }
  function showLB(animate) {
    var n = lbList[lbI],
      box = $('.box', lb),
      amb = $('.ambient', lb),
      t = kind(n),
      cap = '<div class="cap"><small>' + esc(lbCtx) + '</small>' + esc(n.l) + '</div>';
    stopMedia(box);
    amb.style.backgroundImage = 'none';
    if (t === 'image') {
      box.innerHTML = '<img src="' + esc(n.s) + '" alt="">' + cap;
      amb.style.backgroundImage = 'url(' + JSON.stringify(n.s) + ')';
    } else if (t === 'video') {
      box.innerHTML = '<video src="' + esc(n.s) + '" controls autoplay playsinline' + (n.th ? ' poster="' + esc(n.th) + '"' : '') + '></video>' + cap;
      if (n.th) amb.style.backgroundImage = 'url(' + JSON.stringify(n.th) + ')';
    } else if (t === 'audio') {
      var bars = '';
      for (var k = 0; k < 28; k++) bars += '<i></i>';
      box.innerHTML =
        '<div class="player"><div class="vinyl"><img src="' + D.logo + '" alt=""></div><div class="eq">' + bars + '</div>' +
        '<div class="row"><button class="play">' + PLAY + '</button><div class="bar"><b></b></div><div class="time">0:00</div></div>' +
        '<audio src="' + esc(n.s) + '" preload="auto"></audio></div>' + cap;
      player($('.player', box));
    } else {
      box.innerHTML = '<div class="big-text">' + esc(n.l) + '</div><div class="cap"><small>' + esc(lbCtx) + '</small></div>';
    }
    $$('.nav', lb).forEach(function (b) {
      b.hidden = lbList.length < 2;
    });
    if (animate && box.animate)
      box.animate([{ opacity: 0, transform: 'translateY(24px) scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 550, easing: 'cubic-bezier(.16,1,.3,1)' });
  }
  function player(p) {
    var a = $('audio', p),
      btn = $('.play', p),
      bar = $('.bar', p),
      fill = $('b', bar),
      time = $('.time', p),
      bars = $$('.eq i', p),
      raf = 0;
    function fmt(s) {
      s = Math.max(0, Math.floor(s || 0));
      return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
    }
    function tick() {
      fill.style.width = ((a.currentTime / (a.duration || 1)) * 100).toFixed(2) + '%';
      time.textContent = fmt(a.currentTime) + ' / ' + fmt(a.duration);
      if (!a.paused) {
        var t = performance.now() / 1000;
        bars.forEach(function (b, i) {
          var v = 0.2 + 0.8 * Math.abs(Math.sin(t * (2.3 + i * 0.31) + i * 1.7) * Math.sin(t * 1.4 + i * 0.6));
          b.style.height = (10 + v * 90).toFixed(1) + '%';
        });
      }
      raf = requestAnimationFrame(tick);
    }
    btn.onclick = function () {
      if (a.paused) a.play(); else a.pause();
    };
    a.onplay = function () {
      p.classList.add('playing');
      btn.innerHTML = PAUSE;
    };
    a.onpause = a.onended = function () {
      p.classList.remove('playing');
      btn.innerHTML = PLAY;
      bars.forEach(function (b) {
        b.style.height = '10%';
      });
    };
    bar.onclick = function (e) {
      var r = bar.getBoundingClientRect();
      if (a.duration) a.currentTime = ((e.clientX - r.left) / r.width) * a.duration;
    };
    p._stop = function () {
      cancelAnimationFrame(raf);
      a.pause();
    };
    tick();
    a.play().catch(function () {});
  }
  function toggleMedia() {
    var m = $('.box video, .box audio', lb);
    if (m) {
      if (m.paused) m.play(); else m.pause();
    }
  }

  // ---------------------------------------------------------------- fuera de la final e índice
  function openOthers() {
    var s = slides[cur];
    if (s.k !== 'cat' || !s.c.out.length) return;
    var sh = $('.sheet', others);
    sh.innerHTML =
      '<h3 class="bebas">' + esc(s.c.name) + '</h3><div class="sub">Se quedaron fuera de la final</div><div class="grid">' +
      s.c.out.map(function (n, i) { return card(n, i, '', 0.08 + i * 0.05); }).join('') +
      '</div>';
    tint(sh, s.c.tone);
    $$('.card', sh).forEach(function (cd, i) {
      cd.onclick = function () {
        openLB(s.c.out, i, s.c.name + ' · fuera de la final');
      };
    });
    others.classList.add('open');
  }
  function openIndex() {
    var sh = $('.sheet', index);
    sh.innerHTML =
      '<h3 class="bebas">Índice</h3><div class="sub">' + esc(D.title) + '</div><div class="idx">' +
      slides
        .map(function (s, i) {
          var label = s.k === 'intro' ? 'Portada' : s.k === 'end' ? D.endTitle : s.c.name;
          var small = s.k === 'cat' ? 'CATEGORÍA ' + pad(s.i + 1) : '·';
          return '<button data-i="' + i + '" class="' + (i === cur ? 'on' : '') + '" style="animation-delay:' + (i * 0.02).toFixed(2) + 's"><small>' + small + '</small>' + esc(label) + '</button>';
        })
        .join('') +
      '</div>';
    $$('button[data-i]', sh).forEach(function (b) {
      b.onclick = function () {
        go(+b.getAttribute('data-i'));
      };
    });
    index.classList.add('open');
  }
  function closeAll() {
    if (lb.classList.contains('open')) closeLB();
    others.classList.remove('open');
    index.classList.remove('open');
  }
  [lb, others, index].forEach(function (o) {
    $('.x', o).onclick = function () {
      if (o === lb) closeLB(); else o.classList.remove('open');
    };
    o.addEventListener('click', function (e) {
      if (e.target === o || e.target.classList.contains('sheet') || e.target.classList.contains('ambient')) {
        if (o === lb) closeLB(); else o.classList.remove('open');
      }
    });
  });
  $('.nav.prev', lb).onclick = function () { lbStep(-1); };
  $('.nav.next', lb).onclick = function () { lbStep(1); };

  // ---------------------------------------------------------------- ganador
  function reveal() {
    var s = slides[cur],
      el = live();
    if (!el || s.k !== 'cat' || !D.reveal) return;
    if (el.classList.contains('revealed')) {
      el.classList.remove('revealed');
      var old = $('.spot', el);
      if (old) old.remove();
      return;
    }
    var wins = s.c.fin.filter(function (n) { return n.w; });
    if (!wins.length) return;
    var wi = s.c.fin.indexOf(wins[0]),
      cd = $$('.cards .card', el)[wi],
      sr = stage.getBoundingClientRect(),
      cr = cd.getBoundingClientRect(),
      w = cd.offsetWidth,
      hh = cd.offsetHeight,
      x = (cr.left + cr.width / 2 - sr.left) / scale - w / 2,
      y = (cr.top + cr.height / 2 - sr.top) / scale - hh / 2;
    var spot = h(
      '<div class="spot"><div class="rays"></div><div class="crown bebas gold-text">' + (wins.length > 1 ? '¡GANADORES!' : '¡GANADOR!') + '</div>' +
      '<div class="name">' + esc(wins.map(function (n) { return n.l; }).join(' y ')) + '</div></div>',
    );
    if (D.trophy) {
      spot.appendChild(h('<img class="trophy l" src="' + D.trophy + '" alt="">'));
      spot.appendChild(h('<img class="trophy r" src="' + D.trophy + '" alt="">'));
    }
    var clone = cd.cloneNode(true);
    clone.className = 'winner' + (cd.classList.contains('text') ? ' text' : '');
    clone.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + hh + 'px;pointer-events:auto;cursor:pointer';
    clone.onclick = function () {
      openLB(s.c.fin, wi, s.c.name);
    };
    spot.insertBefore(clone, spot.children[1]);
    el.appendChild(spot);
    el.classList.add('revealed');
    var tw = 470,
      th = Math.round((tw * hh) / w);
    if (th > 560) {
      th = 560;
      tw = Math.round((th * w) / hh);
    }
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        clone.style.left = 960 - tw / 2 + 'px';
        clone.style.top = 330 + (560 - th) / 2 + 'px';
        clone.style.width = tw + 'px';
        clone.style.height = th + 'px';
      });
    });
    setTimeout(function () { confetti(340); }, 650);
  }

  // ---------------------------------------------------------------- partículas y confeti
  var dust = $('#dust'),
    dctx = dust.getContext('2d'),
    fx = $('#fx'),
    fctx = fx.getContext('2d'),
    motes = [],
    bits = [];
  for (var i = 0; i < 70; i++)
    motes.push({ x: Math.random(), y: Math.random(), r: 0.6 + Math.random() * 2.2, v: 0.00004 + Math.random() * 0.00012, a: Math.random() * 6.28, s: 0.4 + Math.random() });
  function confetti(n, rain) {
    var Wd = innerWidth,
      Ht = innerHeight,
      cols = ['#ffffff', '#f2c94c', '#fff1b8', '#c8901c', D.brand, mix(B, WH, 0.5)];
    for (var i = 0; i < n; i++)
      bits.push(
        rain
          ? { x: Math.random() * Wd, y: -20 - Math.random() * Ht, vx: (Math.random() - 0.5) * 1.2, vy: 1.2 + Math.random() * 2.2, g: 0.01 }
          : { x: Wd / 2 + (Math.random() - 0.5) * Wd * 0.25, y: Ht * 0.6, vx: (Math.random() - 0.5) * 30, vy: -12 - Math.random() * 24, g: 0.42 },
      );
    bits.slice(-n).forEach(function (b) {
      b.w = 6 + Math.random() * 9;
      b.h = 10 + Math.random() * 14;
      b.r = Math.random() * 6.28;
      b.vr = (Math.random() - 0.5) * 0.3;
      b.f = Math.random() * 6.28;
      b.c = cols[(Math.random() * cols.length) | 0];
    });
  }
  var last = performance.now();
  function frame(now) {
    var dt = Math.min(50, now - last);
    last = now;
    var dpr = devicePixelRatio,
      Wd = dust.width,
      Ht = dust.height;
    dctx.clearRect(0, 0, Wd, Ht);
    var warm = /tone-dorado/.test(document.body.className);
    motes.forEach(function (m) {
      m.y -= m.v * dt;
      m.a += 0.001 * dt;
      if (m.y < -0.02) {
        m.y = 1.02;
        m.x = Math.random();
      }
      var tw = 0.35 + 0.65 * Math.abs(Math.sin(m.a * m.s));
      dctx.beginPath();
      dctx.fillStyle = (warm ? 'rgba(255,245,210,' : 'rgba(255,255,255,') + (0.08 + 0.4 * tw) + ')';
      dctx.arc((m.x + Math.sin(m.a) * 0.01) * Wd, m.y * Ht, m.r * dpr, 0, 6.283);
      dctx.fill();
    });
    fctx.clearRect(0, 0, fx.width, fx.height);
    if (bits.length) {
      var k = dt / 16.7;
      bits = bits.filter(function (b) {
        b.vy += b.g * k;
        b.vx *= Math.pow(0.985, k);
        if (b.g > 0.1) b.vy *= Math.pow(0.985, k);
        b.x += b.vx * k;
        b.y += b.vy * k;
        b.r += b.vr * k;
        b.f += 0.12 * k;
        fctx.save();
        fctx.translate(b.x * dpr, b.y * dpr);
        fctx.rotate(b.r);
        fctx.scale(1, Math.cos(b.f));
        fctx.fillStyle = b.c;
        fctx.fillRect((-b.w / 2) * dpr, (-b.h / 2) * dpr, b.w * dpr, b.h * dpr);
        fctx.restore();
        return b.y < innerHeight + 60;
      });
    }
    requestAnimationFrame(frame);
  }

  // ---------------------------------------------------------------- mandos
  function fullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(function () {});
  }
  hud.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    var a = b.getAttribute('data-a');
    if (a === 'prev') go(cur - 1);
    else if (a === 'next') go(cur + 1);
    else if (a === 'index') openIndex();
    else if (a === 'others') openOthers();
    else if (a === 'reveal') reveal();
    else if (a === 'fs') fullscreen();
    b.blur();
  });
  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var k = e.key;
    if (k === 'f' || k === 'F') return fullscreen();
    if (lb.classList.contains('open')) {
      if (k === 'Escape') closeLB();
      else if (k === 'ArrowRight' || k === 'PageDown') lbStep(1);
      else if (k === 'ArrowLeft' || k === 'PageUp') lbStep(-1);
      else if (k === ' ' || k === 'k' || k === 'Enter') toggleMedia();
      else return;
      return e.preventDefault();
    }
    if (others.classList.contains('open') || index.classList.contains('open')) {
      if (k === 'Escape' || k === 'e' || k === 'E' || k === 'i' || k === 'I') {
        others.classList.remove('open');
        index.classList.remove('open');
        e.preventDefault();
      }
      return;
    }
    var s = slides[cur];
    if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'PageDown' || k === ' ' || k === 'Enter') go(cur + 1);
    else if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'PageUp' || k === 'Backspace') go(cur - 1);
    else if (k === 'Home') go(0);
    else if (k === 'End') go(slides.length - 1);
    else if (k === 'e' || k === 'E') openOthers();
    else if (k === 'i' || k === 'I') openIndex();
    else if (k === 'g' || k === 'G') reveal();
    else if (/^[1-9]$/.test(k) && s.k === 'cat' && s.c.fin[+k - 1]) openLB(s.c.fin, +k - 1, s.c.name);
    else return;
    e.preventDefault();
  });
  var idleT;
  function wake() {
    document.body.classList.remove('idle');
    clearTimeout(idleT);
    idleT = setTimeout(function () {
      document.body.classList.add('idle');
    }, 2600);
  }
  addEventListener('mousemove', wake);
  addEventListener('resize', fit);

  fit();
  wake();
  requestAnimationFrame(frame);
  var start = parseInt((location.hash || '').slice(1), 10);
  go(start > 0 ? start - 1 : 0, start > 1);
})();
