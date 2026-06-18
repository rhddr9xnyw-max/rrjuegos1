/* ============================================================
   RRJuegos – Main Script
   Features: particles, audio engine, search, categories,
   favorites, history, game page, animations, PWA
   ============================================================ */

'use strict';

// ══════════════════════════════════════════════════════
//  CONFIG
// ══════════════════════════════════════════════════════
const CONFIG = {
  GAMES_JSON:    'games.json',
  LS_FAVORITES:  'rrj_favorites',
  LS_RECENT:     'rrj_recent',
  LS_SOUND:      'rrj_sound',
  LS_VOLUME:     'rrj_volume',
  MAX_RECENT:    10,
  PARTICLE_COUNT: 55,
  POPULAR_LIMIT:  8,
  NEW_LIMIT:      4,
  SEARCH_DELAY:   220,
};

// ══════════════════════════════════════════════════════
//  STATE
// ══════════════════════════════════════════════════════
const state = {
  games:      [],
  filtered:   [],
  favorites:  new Set(),
  recent:     [],
  currentCat: 'all',
  searchQuery:'',
  soundOn:    true,
  volume:     0.4,
  isGamePage: false,
};

// ══════════════════════════════════════════════════════
//  AUDIO ENGINE  (Web Audio API – no external deps)
// ══════════════════════════════════════════════════════
const Audio = (() => {
  let ctx = null;

  function getCtx() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function playTone(opts = {}) {
    if (!state.soundOn) return;
    try {
      const ac  = getCtx();
      const osc = ac.createOscillator();
      const env = ac.createGain();
      const vol = state.volume;

      osc.connect(env);
      env.connect(ac.destination);

      osc.type = opts.type || 'sine';
      osc.frequency.setValueAtTime(opts.freq || 440, ac.currentTime);
      if (opts.freqEnd) {
        osc.frequency.exponentialRampToValueAtTime(
          opts.freqEnd, ac.currentTime + (opts.dur || 0.12)
        );
      }

      env.gain.setValueAtTime(0, ac.currentTime);
      env.gain.linearRampToValueAtTime(vol * (opts.amp || 0.4), ac.currentTime + 0.005);
      env.gain.exponentialRampToValueAtTime(
        0.0001, ac.currentTime + (opts.dur || 0.12)
      );

      osc.start(ac.currentTime);
      osc.stop(ac.currentTime + (opts.dur || 0.12) + 0.01);
    } catch (e) { /* silent fail */ }
  }

  function playChord(freqs, dur = 0.18, type = 'sine') {
    freqs.forEach((f, i) =>
      setTimeout(() => playTone({ freq: f, dur, type, amp: 0.3 }), i * 40)
    );
  }

  return {
    click()   { playTone({ freq: 880, freqEnd: 660, dur: 0.08, type: 'sine', amp: 0.35 }); },
    hover()   { playTone({ freq: 1200, freqEnd: 900, dur: 0.05, type: 'sine', amp: 0.12 }); },
    open()    { playChord([440, 550, 660, 880], 0.14, 'sine'); },
    success() { playChord([523, 659, 784, 1047], 0.18, 'sine'); },
    error()   { playTone({ freq: 200, freqEnd: 160, dur: 0.15, type: 'sawtooth', amp: 0.2 }); },
  };
})();

// ══════════════════════════════════════════════════════
//  PARTICLES  (canvas background)
// ══════════════════════════════════════════════════════
const Particles = (() => {
  let canvas, ctx, particles = [], raf;

  const COLORS = ['#0066ff', '#00d4ff', '#4488ff', '#0044cc'];

  function resize() {
    canvas.width  = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  function createParticle() {
    const size = Math.random() * 2.5 + 0.5;
    return {
      x:    Math.random() * window.innerWidth,
      y:    Math.random() * window.innerHeight,
      size,
      speedX: (Math.random() - 0.5) * 0.4,
      speedY: -(Math.random() * 0.5 + 0.1),
      opacity: Math.random() * 0.5 + 0.1,
      color:   COLORS[Math.floor(Math.random() * COLORS.length)],
      life:    1,
      decay:   Math.random() * 0.004 + 0.001,
    };
  }

  function tick() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Replenish
    while (particles.length < CONFIG.PARTICLE_COUNT) particles.push(createParticle());

    particles.forEach((p, i) => {
      p.x += p.speedX;
      p.y += p.speedY;
      p.life -= p.decay;

      if (p.life <= 0 || p.y < -10) {
        particles[i] = createParticle();
        particles[i].y = window.innerHeight + 5;
        return;
      }

      ctx.save();
      ctx.globalAlpha = p.life * p.opacity;
      ctx.fillStyle   = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur  = 8;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    raf = requestAnimationFrame(tick);
  }

  return {
    init() {
      canvas = document.getElementById('particles-canvas');
      if (!canvas) return;
      ctx = canvas.getContext('2d');
      resize();
      window.addEventListener('resize', resize);
      particles = Array.from({ length: CONFIG.PARTICLE_COUNT }, createParticle);
      tick();
    },
    destroy() { cancelAnimationFrame(raf); },
  };
})();

// ══════════════════════════════════════════════════════
//  RIPPLE EFFECT
// ══════════════════════════════════════════════════════
function createRipple(x, y) {
  const container = document.getElementById('ripple-container');
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'ripple';
  const size = 60;
  el.style.cssText = `
    width:${size}px; height:${size}px;
    left:${x - size/2}px; top:${y - size/2}px;
  `;
  container.appendChild(el);
  setTimeout(() => el.remove(), 700);
}

// ══════════════════════════════════════════════════════
//  TOAST
// ══════════════════════════════════════════════════════
let toastTimer;
function showToast(msg, duration = 2800) {
  const t = document.getElementById('toast');
  if (!t) return;
  clearTimeout(toastTimer);
  t.textContent = msg;
  t.classList.add('show');
  toastTimer = setTimeout(() => t.classList.remove('show'), duration);
}

// ══════════════════════════════════════════════════════
//  LOCAL STORAGE HELPERS
// ══════════════════════════════════════════════════════
const Store = {
  getFavorites() {
    try { return new Set(JSON.parse(localStorage.getItem(CONFIG.LS_FAVORITES) || '[]')); }
    catch { return new Set(); }
  },
  saveFavorites(set) {
    localStorage.setItem(CONFIG.LS_FAVORITES, JSON.stringify([...set]));
  },
  getRecent() {
    try { return JSON.parse(localStorage.getItem(CONFIG.LS_RECENT) || '[]'); }
    catch { return []; }
  },
  saveRecent(arr) {
    localStorage.setItem(CONFIG.LS_RECENT, JSON.stringify(arr));
  },
  getSoundOn() {
    const v = localStorage.getItem(CONFIG.LS_SOUND);
    return v === null ? true : v === 'true';
  },
  setSoundOn(v) { localStorage.setItem(CONFIG.LS_SOUND, v); },
};

// ══════════════════════════════════════════════════════
//  FAVORITES
// ══════════════════════════════════════════════════════
function toggleFavorite(id, event) {
  if (event) { event.stopPropagation(); event.preventDefault(); }
  id = Number(id);
  if (state.favorites.has(id)) {
    state.favorites.delete(id);
    showToast('❌ Eliminado de favoritos');
    Audio.click();
  } else {
    state.favorites.add(id);
    showToast('❤️ Añadido a favoritos');
    Audio.success();
  }
  Store.saveFavorites(state.favorites);
  updateFavCount();
  refreshFavButtons(id);
  if (!state.isGamePage) renderFavorites();
}

function updateFavCount() {
  document.querySelectorAll('#fav-count').forEach(el => {
    const n = state.favorites.size;
    el.textContent = n > 0 ? n : '';
  });
}

function refreshFavButtons(id) {
  document.querySelectorAll(`[data-fav-id="${id}"]`).forEach(btn => {
    btn.classList.toggle('active', state.favorites.has(id));
  });
  // Game page fav-btn
  const fb = document.getElementById('fav-btn');
  if (fb && fb.dataset.gameId == id) {
    fb.classList.toggle('active', state.favorites.has(id));
  }
}

// ══════════════════════════════════════════════════════
//  RECENT HISTORY
// ══════════════════════════════════════════════════════
function addToRecent(id) {
  id = Number(id);
  state.recent = [id, ...state.recent.filter(x => x !== id)].slice(0, CONFIG.MAX_RECENT);
  Store.saveRecent(state.recent);
}

// ══════════════════════════════════════════════════════
//  GAME CARD BUILDER
// ══════════════════════════════════════════════════════
function buildGameCard(game, delay = 0) {
  const isFav = state.favorites.has(game.id);
  const stars  = '★'.repeat(Math.round(game.rating)) + '☆'.repeat(5 - Math.round(game.rating));
  const thumb  = `assets/images/${game.slug}.jpg`;

  const card = document.createElement('div');
  card.className = 'game-card';
  card.style.animationDelay = `${delay}ms`;
  card.dataset.gameId = game.id;
  card.setAttribute('role', 'button');
  card.setAttribute('tabindex', '0');
  card.setAttribute('aria-label', `Jugar a ${game.name}`);

  card.innerHTML = `
    <div class="card-image-wrap">
      <img src="${thumb}" alt="${game.name}" loading="lazy"
           onerror="this.src='assets/images/hero-banner.jpg'"/>
      ${game.featured ? '<span class="card-badge badge-featured">Destacado</span>' : ''}
      ${game.new ? '<span class="card-badge badge-new">Nuevo</span>' : ''}
      <button class="card-fav-btn ${isFav ? 'active' : ''}"
              data-fav-id="${game.id}"
              aria-label="${isFav ? 'Quitar de favoritos' : 'Añadir a favoritos'}">
        <svg viewBox="0 0 24 24" fill="${isFav ? 'currentColor' : 'none'}"
             stroke="currentColor" stroke-width="2">
          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
        </svg>
      </button>
      <div class="card-play-overlay">
        <div class="play-btn-circle">
          <svg viewBox="0 0 24 24" fill="currentColor">
            <polygon points="5 3 19 12 5 21 5 3"/>
          </svg>
        </div>
      </div>
    </div>
    <div class="card-body">
      <div class="card-name">${game.name}</div>
      <div class="card-meta">
        <span class="card-cat">${game.category}</span>
        <span class="card-rating">
          <svg viewBox="0 0 24 24"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
          ${game.rating}
        </span>
      </div>
    </div>`;

  // Events
  card.addEventListener('click', e => {
    if (e.target.closest('.card-fav-btn')) {
      toggleFavorite(game.id, e);
      return;
    }
    createRipple(e.clientX, e.clientY);
    Audio.open();
    openGame(game);
  });

  card.addEventListener('keydown', e => {
    if (e.key === 'Enter') openGame(game);
  });

  card.addEventListener('mouseenter', () => {
    Audio.hover();
  });

  return card;
}

// ══════════════════════════════════════════════════════
//  NAVIGATION
// ══════════════════════════════════════════════════════
function openGame(game) {
  addToRecent(game.id);
  const url = `game.html?id=${game.id}`;
  // Page exit animation
  document.body.style.opacity = '0';
  document.body.style.transition = 'opacity 0.3s ease';
  setTimeout(() => { window.location.href = url; }, 280);
}

// ══════════════════════════════════════════════════════
//  RENDER SECTIONS
// ══════════════════════════════════════════════════════
function renderGrid(containerId, games, maxItems) {
  const el = document.getElementById(containerId);
  if (!el) return;
  el.innerHTML = '';
  const list = maxItems ? games.slice(0, maxItems) : games;
  if (list.length === 0) return;
  list.forEach((g, i) => el.appendChild(buildGameCard(g, i * 50)));
}

function renderPopular() {
  const popular = [...state.games]
    .sort((a, b) => b.rating - a.rating)
    .slice(0, CONFIG.POPULAR_LIMIT);
  renderGrid('popular-grid', popular);
}

function renderNew() {
  const newGames = state.games.filter(g => g.new);
  renderGrid('new-grid', newGames.length ? newGames : state.games.slice(0, CONFIG.NEW_LIMIT));
}

function renderAll() {
  const el = document.getElementById('all-grid');
  const noRes = document.getElementById('no-results');
  if (!el) return;
  el.innerHTML = '';

  if (state.filtered.length === 0) {
    if (noRes) noRes.style.display = 'block';
    return;
  }
  if (noRes) noRes.style.display = 'none';

  state.filtered.forEach((g, i) => el.appendChild(buildGameCard(g, i * 40)));

  // Count badge
  const cnt = document.getElementById('game-count');
  if (cnt) cnt.textContent = `${state.filtered.length} juego${state.filtered.length !== 1 ? 's' : ''}`;
}

function renderFavorites() {
  const el = document.getElementById('favorites-grid');
  const empty = document.getElementById('favorites-empty');
  if (!el) return;
  el.innerHTML = '';
  const favGames = state.games.filter(g => state.favorites.has(g.id));
  if (favGames.length === 0) {
    if (empty) empty.style.display = 'block';
    return;
  }
  if (empty) empty.style.display = 'none';
  favGames.forEach((g, i) => el.appendChild(buildGameCard(g, i * 50)));
}

function renderRecent() {
  const el = document.getElementById('recent-grid');
  const empty = document.getElementById('recent-empty');
  if (!el) return;
  el.innerHTML = '';
  const recentGames = state.recent
    .map(id => state.games.find(g => g.id === id))
    .filter(Boolean);
  if (recentGames.length === 0) {
    if (empty) empty.style.display = 'block';
    return;
  }
  if (empty) empty.style.display = 'none';
  recentGames.forEach((g, i) => el.appendChild(buildGameCard(g, i * 40)));
}

function renderHeroCarousel() {
  const el = document.getElementById('hero-carousel');
  if (!el) return;
  const featured = state.games.filter(g => g.featured).slice(0, 3);
  el.innerHTML = '';
  featured.forEach(g => {
    const card = document.createElement('div');
    card.className = 'carousel-card';
    const thumb = `assets/images/${g.slug}.jpg`;
    card.innerHTML = `
      <img src="${thumb}" alt="${g.name}" loading="lazy"
           onerror="this.src='assets/images/hero-banner.jpg'"/>
      <div class="carousel-card-name">${g.name}</div>`;
    card.addEventListener('click', () => { Audio.click(); openGame(g); });
    el.appendChild(card);
  });
}

// ══════════════════════════════════════════════════════
//  FILTERING & SEARCH
// ══════════════════════════════════════════════════════
function applyFilters() {
  let result = [...state.games];

  if (state.currentCat !== 'all') {
    result = result.filter(g => g.category === state.currentCat);
  }

  if (state.searchQuery) {
    const q = state.searchQuery.toLowerCase();
    result = result.filter(g =>
      g.name.toLowerCase().includes(q) ||
      g.category.toLowerCase().includes(q) ||
      (g.tags || []).some(t => t.toLowerCase().includes(q)) ||
      g.description.toLowerCase().includes(q)
    );
  }

  state.filtered = result;

  // Update section eyebrow / title
  const eyebrow = document.getElementById('all-eyebrow');
  const title   = document.getElementById('all-title');
  if (state.searchQuery && eyebrow && title) {
    eyebrow.textContent = '🔍 RESULTADOS';
    title.textContent = `Búsqueda: "${state.searchQuery}"`;
  } else if (state.currentCat !== 'all' && title && eyebrow) {
    eyebrow.textContent = '🏷️ CATEGORÍA';
    title.textContent = state.currentCat;
  } else if (eyebrow && title) {
    eyebrow.textContent = '🎯 CATÁLOGO';
    title.textContent = 'Todos los Juegos';
  }

  renderAll();
}

function resetFilters() {
  state.currentCat  = 'all';
  state.searchQuery = '';
  const inp = document.getElementById('search-input');
  if (inp) inp.value = '';
  document.querySelectorAll('.cat-pill').forEach(p => {
    p.classList.toggle('active', p.dataset.cat === 'all');
  });
  applyFilters();
}

// ══════════════════════════════════════════════════════
//  SEARCH UI
// ══════════════════════════════════════════════════════
let searchDebounce;

function setupSearch() {
  const input   = document.getElementById('search-input');
  const results = document.getElementById('search-results');
  const clear   = document.getElementById('search-clear');
  if (!input) return;

  input.addEventListener('input', () => {
    const q = input.value.trim();
    if (clear) clear.style.display = q ? 'block' : 'none';

    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => {
      if (q.length >= 1) {
        showSearchDropdown(q, results);
      } else {
        if (results) results.classList.remove('active');
        state.searchQuery = '';
        applyFilters();
      }
    }, CONFIG.SEARCH_DELAY);
  });

  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      state.searchQuery = input.value.trim();
      if (results) results.classList.remove('active');
      applyFilters();
      document.getElementById('all-games')?.scrollIntoView({ behavior: 'smooth' });
    }
    if (e.key === 'Escape') {
      if (results) results.classList.remove('active');
    }
  });

  if (clear) {
    clear.addEventListener('click', () => {
      input.value = '';
      clear.style.display = 'none';
      if (results) results.classList.remove('active');
      state.searchQuery = '';
      applyFilters();
      input.focus();
    });
  }

  document.addEventListener('click', e => {
    if (!e.target.closest('.nav-search') && results) {
      results.classList.remove('active');
    }
  });
}

function showSearchDropdown(q, container) {
  if (!container) return;
  const query = q.toLowerCase();
  const matches = state.games
    .filter(g =>
      g.name.toLowerCase().includes(query) ||
      g.category.toLowerCase().includes(query)
    )
    .slice(0, 6);

  if (matches.length === 0) {
    container.classList.remove('active');
    return;
  }

  container.innerHTML = '';
  matches.forEach(g => {
    const thumb = `assets/images/${g.slug}.jpg`;
    const item = document.createElement('div');
    item.className = 'search-result-item';
    item.innerHTML = `
      <img src="${thumb}" alt="${g.name}"
           onerror="this.src='assets/images/hero-banner.jpg'"/>
      <div class="search-result-info">
        <div class="search-result-name">${highlight(g.name, q)}</div>
        <div class="search-result-cat">${g.category}</div>
      </div>`;
    item.addEventListener('click', () => {
      Audio.click();
      container.classList.remove('active');
      openGame(g);
    });
    container.appendChild(item);
  });

  container.classList.add('active');
}

function highlight(text, query) {
  const re = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
  return text.replace(re, '<mark style="background:rgba(0,102,255,0.3);color:#fff;border-radius:2px">$1</mark>');
}

// ══════════════════════════════════════════════════════
//  CATEGORY PILLS
// ══════════════════════════════════════════════════════
function setupCategories() {
  document.querySelectorAll('.cat-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      Audio.click();
      const cat = btn.dataset.cat;
      state.currentCat = cat;
      document.querySelectorAll('.cat-pill').forEach(p => {
        p.classList.toggle('active', p.dataset.cat === cat);
      });
      applyFilters();
      document.getElementById('all-games')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
}

// ══════════════════════════════════════════════════════
//  FOOTER CATEGORY LINKS
// ══════════════════════════════════════════════════════
function setupFooterLinks() {
  document.querySelectorAll('.footer-col a[data-cat]').forEach(a => {
    a.addEventListener('click', e => {
      e.preventDefault();
      const cat = a.dataset.cat;
      state.currentCat = cat;
      document.querySelectorAll('.cat-pill').forEach(p => {
        p.classList.toggle('active', p.dataset.cat === cat);
      });
      applyFilters();
      document.getElementById('all-games')?.scrollIntoView({ behavior: 'smooth' });
    });
  });
}

// ══════════════════════════════════════════════════════
//  SOUND TOGGLE
// ══════════════════════════════════════════════════════
function setupSound() {
  state.soundOn = Store.getSoundOn();
  updateSoundUI();

  document.querySelectorAll('#sound-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      state.soundOn = !state.soundOn;
      Store.setSoundOn(state.soundOn);
      updateSoundUI();
      if (state.soundOn) Audio.click();
      showToast(state.soundOn ? '🔊 Sonido activado' : '🔇 Sonido desactivado');
    });
  });
}

function updateSoundUI() {
  document.querySelectorAll('#sound-icon-on').forEach(el => {
    el.style.display = state.soundOn ? '' : 'none';
  });
  document.querySelectorAll('#sound-icon-off').forEach(el => {
    el.style.display = state.soundOn ? 'none' : '';
  });
}

// ══════════════════════════════════════════════════════
//  NAVBAR SCROLL
// ══════════════════════════════════════════════════════
function setupNavbar() {
  const nav = document.getElementById('navbar');
  if (!nav) return;
  window.addEventListener('scroll', () => {
    nav.classList.toggle('scrolled', window.scrollY > 20);
  }, { passive: true });

  const hamburger = document.getElementById('nav-hamburger');
  const mobileMenu = document.getElementById('mobile-menu');
  if (hamburger && mobileMenu) {
    hamburger.addEventListener('click', () => {
      mobileMenu.classList.toggle('open');
      Audio.click();
    });
  }
}

// ══════════════════════════════════════════════════════
//  ANIMATED STATS (Hero counter)
// ══════════════════════════════════════════════════════
function animateStats() {
  document.querySelectorAll('.stat-number[data-target]').forEach(el => {
    const target = parseInt(el.dataset.target, 10);
    const duration = 1800;
    const start = performance.now();

    function update(now) {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // ease-out-cubic
      el.textContent = Math.round(eased * target);
      if (progress < 1) requestAnimationFrame(update);
    }
    requestAnimationFrame(update);
  });
}

// ══════════════════════════════════════════════════════
//  SCROLL REVEAL
// ══════════════════════════════════════════════════════
function setupScrollReveal() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

  document.querySelectorAll('.section, .section-header').forEach(el => {
    el.classList.add('reveal');
    observer.observe(el);
  });
}

// ══════════════════════════════════════════════════════
//  CLEAR ACTIONS
// ══════════════════════════════════════════════════════
function setupClearButtons() {
  const clearFav = document.getElementById('clear-favorites');
  if (clearFav) {
    clearFav.addEventListener('click', () => {
      if (!confirm('¿Eliminar todos los favoritos?')) return;
      state.favorites.clear();
      Store.saveFavorites(state.favorites);
      updateFavCount();
      renderFavorites();
      showToast('🗑️ Favoritos eliminados');
      Audio.click();
    });
  }

  const clearRec = document.getElementById('clear-recent');
  if (clearRec) {
    clearRec.addEventListener('click', () => {
      if (!confirm('¿Limpiar el historial?')) return;
      state.recent = [];
      Store.saveRecent(state.recent);
      renderRecent();
      showToast('🗑️ Historial limpiado');
      Audio.click();
    });
  }
}

// ══════════════════════════════════════════════════════
//  SEE ALL BUTTON
// ══════════════════════════════════════════════════════
function setupSeeAll() {
  const btn = document.querySelector('.see-all-btn');
  if (btn) {
    btn.addEventListener('click', () => {
      Audio.click();
      document.getElementById('all-games')?.scrollIntoView({ behavior: 'smooth' });
    });
  }
}

// ══════════════════════════════════════════════════════
//  HERO INTERSECTION (trigger stat animation once)
// ══════════════════════════════════════════════════════
function setupHeroObserver() {
  const hero = document.getElementById('hero');
  if (!hero) return;
  let done = false;
  const io = new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !done) { done = true; animateStats(); }
  }, { threshold: 0.3 });
  io.observe(hero);
}

// ══════════════════════════════════════════════════════
//  ██████████  GAME PAGE  ██████████
// ══════════════════════════════════════════════════════
function initGamePage() {
  state.isGamePage = true;
  const params = new URLSearchParams(window.location.search);
  const id = parseInt(params.get('id'), 10);

  if (!id) {
    showToast('⚠️ Juego no encontrado');
    setTimeout(() => { window.location.href = 'index.html'; }, 1500);
    return;
  }

  loadGames().then(() => {
    const game = state.games.find(g => g.id === id);
    if (!game) {
      showToast('⚠️ Juego no encontrado');
      setTimeout(() => { window.location.href = 'index.html'; }, 1500);
      return;
    }

    addToRecent(game.id);
    populateGamePage(game);
  });
}

function populateGamePage(game) {
  // Page title
  document.title = `${game.name} – RRJuegos`;
  const metaDesc = document.getElementById('page-desc');
  if (metaDesc) metaDesc.content = game.description;

  // Breadcrumb
  const bc = document.getElementById('breadcrumb-name');
  if (bc) bc.textContent = game.name;

  // Header
  const gname = document.getElementById('game-name');
  if (gname) gname.textContent = game.name;

  const gcat = document.getElementById('game-category-badge');
  if (gcat) gcat.textContent = game.category;

  const grating = document.getElementById('game-rating-display');
  if (grating) {
    const full  = Math.round(game.rating);
    const empty = 5 - full;
    grating.innerHTML =
      '<span class="star" style="color:#ffd700">★</span>'.repeat(full) +
      '<span class="star" style="color:#3a3a5c">★</span>'.repeat(empty) +
      `<span style="font-size:12px;color:#a0a8c0;margin-left:4px">${game.rating}</span>`;
  }

  // Sidebar
  const cover = document.getElementById('game-cover');
  if (cover) {
    cover.src = `assets/images/${game.slug}.jpg`;
    cover.alt = game.name;
    cover.onerror = () => { cover.src = 'assets/images/hero-banner.jpg'; };
  }

  const sname = document.getElementById('sidebar-game-name');
  if (sname) sname.textContent = game.name;

  const desc = document.getElementById('game-desc');
  if (desc) desc.textContent = game.description;

  const tags = document.getElementById('game-tags');
  if (tags && game.tags) {
    tags.innerHTML = game.tags.map(t => `<span class="game-tag">#${t}</span>`).join('');
  }

  // External link
  const extLink = document.getElementById('external-link');
  if (extLink) extLink.href = game.url;

  // Fav button
  const favBtn = document.getElementById('fav-btn');
  if (favBtn) {
    favBtn.dataset.gameId = game.id;
    favBtn.classList.toggle('active', state.favorites.has(game.id));
    favBtn.addEventListener('click', (e) => {
      toggleFavorite(game.id, e);
      favBtn.classList.toggle('active', state.favorites.has(game.id));
      const svg = favBtn.querySelector('svg');
      if (svg) svg.setAttribute('fill', state.favorites.has(game.id) ? 'currentColor' : 'none');
    });
  }

  // Share button
  const shareBtn = document.getElementById('share-btn');
  if (shareBtn) {
    shareBtn.addEventListener('click', () => {
      const url = window.location.href;
      if (navigator.share) {
        navigator.share({ title: game.name, text: game.description, url })
          .catch(() => copyToClipboard(url));
      } else {
        copyToClipboard(url);
      }
      Audio.click();
    });
  }

  // Fullscreen button
  const fsBtn = document.getElementById('fullscreen-btn');
  if (fsBtn) {
    fsBtn.addEventListener('click', () => {
      const wrapper = document.getElementById('game-frame-wrapper');
      if (!wrapper) return;
      if (!document.fullscreenElement) {
        wrapper.requestFullscreen?.() ||
        wrapper.webkitRequestFullscreen?.() ||
        wrapper.mozRequestFullScreen?.();
      } else {
        document.exitFullscreen?.();
      }
      Audio.click();
    });
  }

  // Load iframe
  const iframe = document.getElementById('game-iframe');
  const loading = document.getElementById('game-loading');
  if (iframe) {
    Audio.open();
    iframe.src = game.url;
    iframe.addEventListener('load', () => {
      if (loading) loading.style.display = 'none';
    });
    // Fallback hide loading after 6s
    setTimeout(() => {
      if (loading) loading.style.display = 'none';
    }, 6000);
  }

  // Related games
  renderRelated(game);
}

function renderRelated(game) {
  const container = document.getElementById('related-list');
  if (!container) return;
  const related = state.games
    .filter(g => g.id !== game.id && g.category === game.category)
    .slice(0, 4);
  if (related.length === 0) {
    state.games.filter(g => g.id !== game.id).slice(0, 4).forEach(g => related.push(g));
  }

  container.innerHTML = '';
  related.forEach(g => {
    const thumb = `assets/images/${g.slug}.jpg`;
    const item = document.createElement('div');
    item.className = 'related-item';
    item.innerHTML = `
      <img src="${thumb}" alt="${g.name}"
           onerror="this.src='assets/images/hero-banner.jpg'"/>
      <div class="related-info">
        <div class="related-name">${g.name}</div>
        <div class="related-cat">${g.category}</div>
      </div>`;
    item.addEventListener('click', () => {
      Audio.click();
      createRipple(item.offsetLeft + 26, item.offsetTop + 19);
      document.body.style.opacity = '0';
      document.body.style.transition = 'opacity 0.3s ease';
      setTimeout(() => { window.location.href = `game.html?id=${g.id}`; }, 280);
    });
    container.appendChild(item);
  });
}

// ══════════════════════════════════════════════════════
//  COPY TO CLIPBOARD
// ══════════════════════════════════════════════════════
function copyToClipboard(text) {
  navigator.clipboard?.writeText(text)
    .then(() => showToast('🔗 Enlace copiado al portapapeles'))
    .catch(() => showToast('⚠️ No se pudo copiar el enlace'));
}

// ══════════════════════════════════════════════════════
//  LOAD GAMES DATA
// ══════════════════════════════════════════════════════
async function loadGames() {
  if (state.games.length > 0) return; // already loaded
  try {
    const res  = await fetch(CONFIG.GAMES_JSON);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    state.games = await res.json();
  } catch (err) {
    console.error('Error cargando games.json:', err);
    showToast('⚠️ Error cargando juegos');
  }
}

// ══════════════════════════════════════════════════════
//  PWA – SERVICE WORKER REGISTRATION
// ══════════════════════════════════════════════════════
function registerSW() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./service-worker.js')
        .then(reg => {
          console.log('[PWA] Service Worker registrado:', reg.scope);
          // Check for update
          reg.addEventListener('updatefound', () => {
            const newWorker = reg.installing;
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                showToast('🔄 Nueva versión disponible – recarga la página', 5000);
              }
            });
          });
        })
        .catch(err => console.warn('[PWA] SW error:', err));
    });
  }
}

// ══════════════════════════════════════════════════════
//  KEYBOARD SHORTCUTS
// ══════════════════════════════════════════════════════
function setupKeyboard() {
  document.addEventListener('keydown', e => {
    // Ctrl/Cmd + K → focus search
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
      e.preventDefault();
      const inp = document.getElementById('search-input');
      if (inp) { inp.focus(); inp.select(); }
    }
    // Escape → close search dropdown
    if (e.key === 'Escape') {
      const res = document.getElementById('search-results');
      if (res) res.classList.remove('active');
    }
  });
}

// ══════════════════════════════════════════════════════
//  MAIN INIT
// ══════════════════════════════════════════════════════
async function init() {
  // Load persistent state
  state.favorites = Store.getFavorites();
  state.recent    = Store.getRecent();
  state.soundOn   = Store.getSoundOn();

  // Start background effects
  Particles.init();

  // Detect page
  const isGame = document.body.classList.contains('game-page');

  // Always setup sound
  setupSound();
  setupNavbar();
  setupKeyboard();

  if (isGame) {
    // ── Game page ──
    initGamePage();
  } else {
    // ── Index page ──
    await loadGames();
    state.filtered = [...state.games];

    setupSearch();
    setupCategories();
    setupFooterLinks();
    setupClearButtons();
    setupSeeAll();
    setupScrollReveal();
    setupHeroObserver();

    // Render all sections
    renderPopular();
    renderNew();
    renderAll();
    renderFavorites();
    renderRecent();
    renderHeroCarousel();
    updateFavCount();

    // Trigger hero stat animation after short delay
    setTimeout(animateStats, 600);
  }

  // Register PWA
  registerSW();

  // Log
  console.log('%c🎮 RRJuegos loaded', 'color:#0066ff;font-size:16px;font-weight:bold');
}

// ══════════════════════════════════════════════════════
//  BOOT
// ══════════════════════════════════════════════════════
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
