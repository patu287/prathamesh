import './styles/main.css';

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DrinkStage } from './three/DrinkStage.js';
import {
  HERO_DRINKS,
  MENU_CATEGORIES,
  MENU_ITEMS,
  BREW_METHODS,
  WORK_PERKS,
  OUTLETS,
  REVIEWS,
  GALLERY_SHOTS,
} from './data/cafeData.js';

gsap.registerPlugin(ScrollTrigger);

const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Sequential left-to-right order starting on Coconut Matcha Cloud so
// 4 vertical scrolls step cleanly 01 → 02 → 03 → 04 → 05 before entering the site!
const DOCK_ORDER = [0, 1, 2, 3, 4]; // Matcha Cloud, Cold Coffee, House Latte, Bom Bon, SLN 9 Can
const TRAY_KEY = 'standby_coffee_3d_table_v1';

const state = {
  activeDrinkIdx: 0, // Starts on Coconut Matcha Cloud!
  isTransitioning: false,
  bypassHeroScrollLock: false,
  stage: null,
  menuCategory: 'all',
  menuFilter: 'all',
  menuQuery: '',
  isComposingSearch: false,
  outletId: 'bandra',
  trayOutlet: 'bandra',
  tray: loadTray(),
  lightboxGallery: [],
  lightboxIndex: 0,
  lastFocused: null,
};

function loadTray() {
  try {
    const raw = localStorage.getItem(TRAY_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveTray() {
  try {
    localStorage.setItem(TRAY_KEY, JSON.stringify(state.tray));
  } catch {
    // Ignore restricted storage errors
  }
}

function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatINR(num) {
  return `₹${Number(num).toLocaleString('en-IN')}`;
}

// ============================================================================
// TOAST
// ============================================================================
let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-visible'), 2300);
}

// ============================================================================
// LIVE MUMBAI IST CLOCK & OPEN STATUS
// ============================================================================
function getMumbaiDecimalHour() {
  const fmt = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = fmt.formatToParts(new Date());
  const h = Number(parts.find((p) => p.type === 'hour')?.value || 10);
  const m = Number(parts.find((p) => p.type === 'minute')?.value || 0);
  return h + m / 60;
}

function isOutletOpenNow(outlet) {
  const dec = getMumbaiDecimalHour();
  const adjusted = dec < 4 ? dec + 24 : dec;
  return adjusted >= outlet.openHour && adjusted < outlet.closeHour;
}

function updateLiveClock() {
  const formatted = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(new Date());

  const clock = document.getElementById('mumbaiClock');
  if (clock) clock.textContent = `MUMBAI IST · ${formatted}`;

  const open = isOutletOpenNow(OUTLETS.bandra);
  const chip = document.getElementById('liveStatusChip');
  const txt = document.getElementById('liveStatusText');
  if (chip && txt) {
    chip.classList.toggle('is-closed', !open);
    txt.textContent = open ? 'Open · 07:30–01:00' : 'Opens 7:30 AM';
  }
}

// ============================================================================
// HERO 3D DRINK SLIDER + RADIAL WAVE COLOR WASH
// ============================================================================
function splitHeadlineChars(text) {
  return [...text]
    .map((ch) =>
      ch === ' '
        ? '<span class="char is-space">&nbsp;</span>'
        : `<span class="char">${esc(ch)}</span>`
    )
    .join('');
}

function applyThemeTokens(drink) {
  const root = document.documentElement;
  root.setAttribute('data-hero-mode', drink.themeMode);
  root.style.setProperty('--hero-outer', drink.bgOuter);
  root.style.setProperty('--hero-mid', drink.bgMid);
  root.style.setProperty('--hero-glow', drink.bgGlow);
  root.style.setProperty('--hero-ink', drink.inkColor);

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', drink.bgOuter);
}

function updateHeroUI(drink, idx, { animate = false, direction = 1, origin = '50% 52%' } = {}) {
  const reduced = prefersReducedMotion();
  const waveEl = document.getElementById('heroWave');
  const wordEl = document.getElementById('heroBgWord');

  // Expanding circular radial wave color wash (Fruity-web signature!)
  if (animate && waveEl && !reduced) {
    gsap.killTweensOf(waveEl);
    waveEl.style.background = `radial-gradient(circle at 50% 56%, ${drink.bgMid} 0%, ${drink.bgOuter} 78%)`;
    waveEl.style.opacity = '1';
    gsap.fromTo(
      waveEl,
      { clipPath: `circle(0% at ${origin})` },
      {
        clipPath: `circle(155% at ${origin})`,
        duration: 0.72,
        ease: 'power3.inOut',
        onComplete: () => {
          applyThemeTokens(drink);
          gsap.set(waveEl, { opacity: 0, clipPath: 'circle(0% at 50% 50%)' });
        },
      }
    );
    // Flip text contrast slightly early so headline pops crisp as wave crosses center
    setTimeout(() => {
      document.documentElement.setAttribute('data-hero-mode', drink.themeMode);
      document.documentElement.style.setProperty('--hero-ink', drink.inkColor);
      document.documentElement.style.setProperty('--hero-glow', drink.bgGlow);
    }, 220);
  } else {
    applyThemeTokens(drink);
  }

  // Accessible heading & kicker metadata
  const sr = document.getElementById('heroSrHeading');
  if (sr) sr.textContent = `Stand By Coffee — ${drink.fullName}`;

  const slideNum = document.getElementById('heroSlideIndex');
  const kicker = document.getElementById('heroKicker');
  const tagline = document.getElementById('heroTagline');
  const dockPos = DOCK_ORDER.indexOf(idx) + 1;
  if (slideNum) slideNum.textContent = `${String(dockPos).padStart(2, '0')} / ${String(HERO_DRINKS.length).padStart(2, '0')}`;
  if (kicker) kicker.textContent = drink.kicker;
  if (tagline) tagline.textContent = drink.tagline;

  // Fallback image sync (if WebGL disabled)
  const fbImg = document.getElementById('heroFallbackImg');
  if (fbImg) {
    fbImg.src = drink.fallbackImage;
    fbImg.alt = drink.fullName;
  }

  // Colossal staggered poster headline animation
  if (wordEl) {
    if (animate && !reduced) {
      const oldChars = wordEl.querySelectorAll('.char');
      gsap.killTweensOf(oldChars);
      gsap.to(oldChars, {
        y: direction > 0 ? -70 : 70,
        opacity: 0,
        duration: 0.24,
        stagger: 0.012,
        ease: 'power2.in',
        onComplete: () => {
          wordEl.innerHTML = splitHeadlineChars(drink.headline);
          gsap.fromTo(
            wordEl.querySelectorAll('.char'),
            { y: direction > 0 ? 110 : -110, opacity: 0, rotate: direction * 4 },
            {
              y: 0,
              opacity: 1,
              rotate: 0,
              duration: 0.56,
              stagger: 0.02,
              ease: 'back.out(1.25)',
            }
          );
        },
      });
    } else {
      wordEl.innerHTML = splitHeadlineChars(drink.headline);
      if (!reduced) {
        gsap.fromTo(
          wordEl.querySelectorAll('.char'),
          { y: 70, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.65, stagger: 0.025, ease: 'power4.out' }
        );
      }
    }
  }

  // Frosted Glass Taste Meter Card (Mockup 02)
  document.getElementById('tasteSize').textContent = drink.size;
  document.getElementById('tasteTitle').textContent = drink.fullName;
  document.getElementById('tastePrice').innerHTML = `${formatINR(drink.price)}<small>*</small>`;

  const metersEl = document.getElementById('tasteMeters');
  if (metersEl) {
    metersEl.innerHTML = drink.meters
      .map(
        (m) => `
      <div class="meter-row">
        <span class="meter-label">${esc(m.label)}</span>
        <div class="meter-track" role="progressbar" aria-label="${esc(m.label)}" aria-valuenow="${m.value}" aria-valuemin="0" aria-valuemax="100">
          <div class="meter-fill" data-target="${m.value}"></div>
        </div>
      </div>
    `
      )
      .join('');
    requestAnimationFrame(() => {
      metersEl.querySelectorAll('.meter-fill').forEach((bar) => {
        bar.style.width = `${bar.dataset.target}%`;
      });
    });
  }

  // Update dock & flavour deck active state
  document.querySelectorAll('.dock-pill').forEach((btn) => {
    const active = Number(btn.dataset.drinkIdx) === idx;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  document.querySelectorAll('.flavour-card').forEach((card) => {
    card.classList.toggle('is-active', Number(card.dataset.drinkIdx) === idx);
  });

  // Update bottom scroll-step indicator (1 scroll = 1 drink; after 4 scrolls -> enter site!)
  const stepIdx = DOCK_ORDER.indexOf(idx);
  const totalTransitions = DOCK_ORDER.length - 1; // 4 scrolls across 5 drinks
  const cueBtn = document.getElementById('heroScrollCue');
  const cueLabel = document.getElementById('heroScrollLabel');
  const pips = document.querySelectorAll('#heroScrollPips .scroll-pip');
  pips.forEach((pip, i) => {
    pip.classList.toggle('is-active', i === stepIdx);
    pip.classList.toggle('is-done', i < stepIdx);
  });
  if (cueLabel) {
    if (stepIdx < totalTransitions) {
      cueLabel.textContent = `SCROLL · NEXT DRINK (${stepIdx + 1} / ${totalTransitions})`;
    } else {
      cueLabel.textContent = 'SCROLL TO EXPLORE SITE';
    }
  }
  cueBtn?.classList.toggle('is-ready-exit', stepIdx === totalTransitions);
}

function selectDrink(nextIdx, { direction = 1, origin = '50% 52%' } = {}) {
  const safe = ((nextIdx % HERO_DRINKS.length) + HERO_DRINKS.length) % HERO_DRINKS.length;
  if (safe === state.activeDrinkIdx) return;

  state.activeDrinkIdx = safe;
  const drink = HERO_DRINKS[safe];
  state.stage?.setDrink(safe, direction);
  updateHeroUI(drink, safe, { animate: true, direction, origin });
}

function stepDock(delta, arrowBtn) {
  if (arrowBtn) {
    arrowBtn.classList.remove('is-pulsing');
    void arrowBtn.offsetWidth;
    arrowBtn.classList.add('is-pulsing');
  }
  const pos = DOCK_ORDER.indexOf(state.activeDrinkIdx);
  const nextPos = (pos + delta + DOCK_ORDER.length) % DOCK_ORDER.length;
  const origin = delta > 0 ? '92% 52%' : '8% 52%';
  selectDrink(DOCK_ORDER[nextPos], { direction: delta, origin });
}

async function initHeroStage() {
  // Build 5-drink pill dock matching Mockup 02 centered order
  const dock = document.getElementById('drinkDock');
  if (dock) {
    dock.innerHTML = DOCK_ORDER.map((idx) => {
      const d = HERO_DRINKS[idx];
      const active = idx === state.activeDrinkIdx;
      return `
        <button
          type="button"
          role="tab"
          aria-selected="${active}"
          class="dock-pill ${active ? 'is-active' : ''}"
          data-drink-idx="${idx}"
        >
          <span class="dock-dot" aria-hidden="true"></span>
          <span>${esc(d.dockLabel)}</span>
        </button>
      `;
    }).join('');

    dock.querySelectorAll('.dock-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetIdx = Number(btn.dataset.drinkIdx);
        const curPos = DOCK_ORDER.indexOf(state.activeDrinkIdx);
        const nextPos = DOCK_ORDER.indexOf(targetIdx);
        const dir = nextPos >= curPos ? 1 : -1;
        selectDrink(targetIdx, { direction: dir, origin: '50% 90%' });
      });
    });
  }

  // Hydrate initial Matcha Cloud UI immediately
  updateHeroUI(HERO_DRINKS[state.activeDrinkIdx], state.activeDrinkIdx, { animate: false });

  // Arrows
  const prevBtn = document.getElementById('prevDrinkBtn');
  const nextBtn = document.getElementById('nextDrinkBtn');
  prevBtn?.addEventListener('click', () => stepDock(-1, prevBtn));
  nextBtn?.addEventListener('click', () => stepDock(1, nextBtn));

  // Hero keyboard navigation (←/→ arrows + ↓/↑/PageDown/PageUp scroll stepping!)
  const scrollIntoSite = () => {
    const heroEl = document.getElementById('home');
    const targetY = heroEl ? heroEl.offsetHeight : window.innerHeight;
    state.bypassHeroScrollLock = true;
    window.scrollTo({ top: targetY, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    setTimeout(() => {
      state.bypassHeroScrollLock = false;
    }, 900);
  };

  // Bypass scroll lock whenever user clicks any in-page anchor link (Menu, Craft, Outlets, etc.)
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', () => {
      const href = link.getAttribute('href');
      if (href && href !== '#home' && href !== '#') {
        state.bypassHeroScrollLock = true;
        setTimeout(() => {
          state.bypassHeroScrollLock = false;
        }, 950);
      }
    });
  });

  // Strictly 1 Scroll Gesture = 1 Drink → after 4 drink scrolls (reaching drink 5/5),
  // the next deliberate scroll enters the rest of the website!
  // Uses gesture-silence debouncing so long trackpad inertial tails OR rapid multi-notch
  // mouse-wheel rolls NEVER skip more than one drink per scroll gesture.
  const MIN_STEP_GAP_MS = 920;
  const GESTURE_SILENCE_MS = 260;
  const RETURN_TOP_LOCK_MS = 520;
  const WHEEL_THRESHOLD = 46;

  let lastStepAt = 0;
  let gestureLocked = false;
  let gestureUnlockTimer = null;
  let wheelAccum = 0;
  let wheelResetTimer = null;
  let wasBelowHero = window.scrollY > 24;
  let returnedTopAt = 0;

  const lockWheelGesture = (silenceMs = GESTURE_SILENCE_MS) => {
    gestureLocked = true;
    wheelAccum = 0;
    clearTimeout(gestureUnlockTimer);
    gestureUnlockTimer = setTimeout(() => {
      gestureLocked = false;
      wheelAccum = 0;
    }, silenceMs);
  };

  window.addEventListener(
    'scroll',
    () => {
      const y = window.scrollY;
      if (y > 24) {
        wasBelowHero = true;
      } else if (wasBelowHero && y <= 6) {
        wasBelowHero = false;
        returnedTopAt = performance.now();
        lockWheelGesture(300); // wait for upward scroll momentum to fully settle on drink 5
      }
    },
    { passive: true }
  );

  const stepByScroll = (delta) => {
    const pos = DOCK_ORDER.indexOf(state.activeDrinkIdx);
    const lastPos = DOCK_ORDER.length - 1; // index 4 (5th drink -> 4 scrolls completed)
    if (delta > 0) {
      if (pos < lastPos) {
        lastStepAt = performance.now();
        lockWheelGesture();
        selectDrink(DOCK_ORDER[pos + 1], { direction: 1, origin: '50% 96%' });
        return true;
      }
      return false;
    } else {
      if (pos > 0) {
        lastStepAt = performance.now();
        lockWheelGesture();
        selectDrink(DOCK_ORDER[pos - 1], { direction: -1, origin: '50% 6%' });
        return true;
      }
      return false;
    }
  };

  // Clickable bottom scroll cue pill
  document.getElementById('heroScrollCue')?.addEventListener('click', () => {
    if (performance.now() - lastStepAt < 450) return;
    const pos = DOCK_ORDER.indexOf(state.activeDrinkIdx);
    if (pos < DOCK_ORDER.length - 1) {
      stepByScroll(1);
    } else {
      scrollIntoSite();
    }
  });

  // Normalize pixel / line / page wheel deltas across mice & precision trackpads
  const getPixelDeltaY = (e) => {
    if (e.deltaMode === 1) return e.deltaY * 32; // DOM_DELTA_LINE
    if (e.deltaMode === 2) return e.deltaY * 420; // DOM_DELTA_PAGE
    return e.deltaY;
  };

  // Mouse wheel & MacBook/laptop trackpad listener (strictly 1 gesture = 1 drink!)
  window.addEventListener(
    'wheel',
    (e) => {
      if (prefersReducedMotion()) return;
      if (state.bypassHeroScrollLock) return;
      if (document.querySelector('dialog[open]')) return;

      const rawY = getPixelDeltaY(e);
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.25) return; // ignore horizontal scroll
      if (Math.abs(rawY) < 0.4) return;

      // Only intercept while docked at the top of the 3D hero showcase
      if (window.scrollY > 14) return;

      const dir = rawY > 0 ? 1 : -1;
      const pos = DOCK_ORDER.indexOf(state.activeDrinkIdx);
      const lastPos = DOCK_ORDER.length - 1;
      const now = performance.now();

      // Scrolling UP on drink 1 already at page top -> let browser handle naturally
      if (dir < 0 && pos === 0) return;

      // Inside hero stepper (drinks 1..5 scrolling down, or 2..5 scrolling up): own the wheel event!
      e.preventDefault();
      if (window.scrollY > 0) window.scrollTo(0, 0);

      // Keep extending the silence lock while ANY wheel events / inertial tail (even tiny ticks!) are streaming
      if (gestureLocked || now - lastStepAt < MIN_STEP_GAP_MS || (dir < 0 && now - returnedTopAt < RETURN_TOP_LOCK_MS)) {
        lockWheelGesture();
        return;
      }

      if (Math.abs(rawY) < 1.5) return;

      // Accumulate deliberate movement in the same direction (reset if direction flips or pauses)
      if (wheelAccum !== 0 && Math.sign(wheelAccum) !== dir) {
        wheelAccum = 0;
      }
      wheelAccum += rawY;
      clearTimeout(wheelResetTimer);
      wheelResetTimer = setTimeout(() => {
        wheelAccum = 0;
      }, 220);

      if (Math.abs(wheelAccum) < WHEEL_THRESHOLD) return;
      wheelAccum = 0;

      if (dir > 0) {
        if (pos < lastPos) {
          stepByScroll(1);
        } else {
          // Completed all 4 drink scrolls & user gave a brand-new deliberate 5th scroll -> enter site!
          lastStepAt = now;
          lockWheelGesture(320);
          scrollIntoSite();
        }
      } else if (pos > 0) {
        stepByScroll(-1);
      }
    },
    { passive: false }
  );

  // Mobile vertical touch-swipe stepping while docked at hero top (1 finger lift = 1 drink!)
  const heroSection = document.getElementById('home');
  let touchStartX = 0;
  let touchStartY = 0;
  let touchHandled = false;
  heroSection?.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      touchHandled = false;
    },
    { passive: true }
  );
  heroSection?.addEventListener(
    'touchmove',
    (e) => {
      if (prefersReducedMotion() || state.bypassHeroScrollLock) return;
      if (document.querySelector('dialog[open]') || window.scrollY > 12) return;
      if (e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - touchStartX;
      const dy = touchStartY - e.touches[0].clientY; // positive = swipe UP (scroll down)
      if (Math.abs(dy) < 16 || Math.abs(dy) < Math.abs(dx) * 1.45) return;

      const pos = DOCK_ORDER.indexOf(state.activeDrinkIdx);
      const lastPos = DOCK_ORDER.length - 1;
      const shouldLock = (dy > 0 && pos < lastPos) || (dy < 0 && pos > 0);
      if (!shouldLock) return;

      e.preventDefault();
      if (touchHandled || Math.abs(dy) < 58) return;
      if (performance.now() - lastStepAt < MIN_STEP_GAP_MS) return;
      touchHandled = true;
      stepByScroll(dy > 0 ? 1 : -1);
    },
    { passive: false }
  );

  window.addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]')) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (window.scrollY > window.innerHeight * 0.65) return;

    if (e.key === 'ArrowRight') {
      stepDock(1, nextBtn);
    } else if (e.key === 'ArrowLeft') {
      stepDock(-1, prevBtn);
    } else if (window.scrollY <= 14 && !prefersReducedMotion()) {
      const pos = DOCK_ORDER.indexOf(state.activeDrinkIdx);
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey)) {
        if (pos < DOCK_ORDER.length - 1) {
          e.preventDefault();
          if (performance.now() - lastStepAt >= 680) stepByScroll(1);
        }
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        if (pos > 0) {
          e.preventDefault();
          if (performance.now() - lastStepAt >= 680) stepByScroll(-1);
        }
      }
    }
  });

  // Hero "+ ADD TO TABLE" button
  const addBtn = document.getElementById('heroAddBtn');
  addBtn?.addEventListener('click', () => {
    const drink = HERO_DRINKS[state.activeDrinkIdx];
    addToTray(drink.id, 1, true);
    state.stage?.burstIngredients();
    addBtn.classList.add('is-added');
    addBtn.textContent = '✓ ADDED TO TABLE';
    setTimeout(() => {
      addBtn.classList.remove('is-added');
      addBtn.textContent = '+ ADD TO TABLE';
    }, 950);
  });

  // Mount Three.js WebGL PBR stage
  const canvas = document.getElementById('drinkCanvas');
  const angleEl = document.getElementById('angleReadout');
  const shadowEl = document.querySelector('.hero-floor-shadow');
  const stage = new DrinkStage(canvas, HERO_DRINKS, {
    onAngleChange: (deg) => {
      if (angleEl) angleEl.textContent = `${String(deg).padStart(3, '0')}°`;
    },
    onSwipe: (delta) => {
      stepDock(delta, delta > 0 ? nextBtn : prevBtn);
    },
    onShadowPulse: (lift) => {
      if (!shadowEl) return;
      const sc = 1 - lift * 0.08;
      const op = 0.85 - lift * 0.14;
      shadowEl.style.transform = `translateX(-50%) scale(${sc.toFixed(3)})`;
      shadowEl.style.opacity = op.toFixed(2);
    },
  });

  const ok = await stage.init();
  if (ok) {
    state.stage = stage;
    document.getElementById('burstBtn')?.addEventListener('click', () => stage.burstIngredients());
    document.getElementById('resetOrbitBtn')?.addEventListener('click', () => stage.resetView());

    // Pause WebGL render loop automatically when hero scrolls off-screen
    const heroEl = document.getElementById('home');
    if (heroEl) {
      const io = new IntersectionObserver(
        (entries) => {
          stage.setPaused(!entries[0].isIntersecting);
        },
        { threshold: 0.02 }
      );
      io.observe(heroEl);
    }
  } else {
    canvas?.classList.add('hidden');
    document.getElementById('heroFallback')?.classList.remove('hidden');
  }
}

// ============================================================================
// 5 SIGNATURE FLAVOURS 3D-TILT DECK
// ============================================================================
function initFlavoursDeck() {
  const grid = document.getElementById('flavourGrid');
  if (!grid) return;

  grid.innerHTML = DOCK_ORDER.map((idx, pos) => {
    const d = HERO_DRINKS[idx];
    return `
      <article
        class="flavour-card ${d.themeMode === 'light' ? 'is-light' : ''} ${idx === state.activeDrinkIdx ? 'is-active' : ''}"
        data-drink-idx="${idx}"
        style="--fc-outer:${d.bgOuter}; --fc-mid:${d.bgMid}; --fc-glow:${d.bgGlow}; --fc-ink:${d.inkColor}"
      >
        <div class="fc-top">
          <span>0${pos + 1}</span>
          <span class="fc-badge">${formatINR(d.price)}*</span>
        </div>
        <h3 class="fc-title">${esc(d.headline)}</h3>
        <p class="fc-sub">${esc(d.tagline)}</p>
        <div class="fc-notes">
          ${d.notes.map((n) => `<span>${esc(n)}</span>`).join('')}
        </div>
        <div class="fc-actions">
          <button type="button" class="fc-load-btn" data-spin-idx="${idx}">Spin in 3D ↑</button>
          <button type="button" class="fc-add-btn" data-add-item="${esc(d.id)}" aria-label="Add ${esc(d.fullName)} to My Table">+</button>
        </div>
      </article>
    `;
  }).join('');

  grid.querySelectorAll('[data-spin-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.spinIdx);
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      setTimeout(() => {
        if (idx === state.activeDrinkIdx) {
          state.stage?.burstIngredients();
        } else {
          selectDrink(idx, { direction: 1, origin: '50% 80%' });
        }
      }, 220);
    });
  });

  bindAddButtons(grid);

  // Perspective 3D hover tilt on fine pointers
  if (!prefersReducedMotion() && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    grid.querySelectorAll('.flavour-card').forEach((card) => {
      card.addEventListener('mousemove', (e) => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = `perspective(700px) rotateY(${(px * 12).toFixed(2)}deg) rotateX(${(-py * 10).toFixed(2)}deg) translateY(-4px)`;
      });
      card.addEventListener('mouseleave', () => {
        card.style.transform = '';
      });
    });
  }
}

// ============================================================================
// CRAFT: 3D BEAN PASSPORT + COMPACT BREW LAB + WORK PERKS
// ============================================================================
function initCraft() {
  const card = document.getElementById('passportCard');
  const glare = card?.querySelector('.passport-glare');
  if (card && !prefersReducedMotion() && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    card.addEventListener('mousemove', (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      card.style.transform = `rotateX(${((0.5 - py) * 11).toFixed(2)}deg) rotateY(${((px - 0.5) * 13).toFixed(2)}deg)`;
      if (glare) {
        glare.style.background = `radial-gradient(circle at ${(px * 100).toFixed(1)}% ${(py * 100).toFixed(1)}%, rgba(243,186,115,0.24), transparent 55%)`;
      }
    });
    card.addEventListener('mouseleave', () => {
      card.style.transform = '';
    });
  }

  const tabsEl = document.getElementById('brewTabs');
  if (tabsEl) {
    tabsEl.innerHTML = BREW_METHODS.map(
      (b, i) => `
      <button type="button" class="brew-tab ${i === 0 ? 'is-active' : ''}" role="tab" aria-selected="${i === 0}" data-brew="${esc(b.id)}">
        ${esc(b.name)}
      </button>
    `
    ).join('');
    tabsEl.querySelectorAll('.brew-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        const b = BREW_METHODS.find((x) => x.id === btn.dataset.brew) || BREW_METHODS[0];
        tabsEl.querySelectorAll('.brew-tab').forEach((t) => {
          const active = t.dataset.brew === b.id;
          t.classList.toggle('is-active', active);
          t.setAttribute('aria-selected', String(active));
        });
        document.getElementById('brewRatio').textContent = b.ratio;
        document.getElementById('brewTemp').textContent = b.temp;
        document.getElementById('brewTime').textContent = b.time;
        document.getElementById('brewBody').textContent = b.body;
        document.getElementById('brewNotes').textContent = b.notes;
      });
    });
  }

  const workEl = document.getElementById('workStrip');
  if (workEl) {
    workEl.innerHTML = WORK_PERKS.map(
      (p) => `
      <div class="work-tile">
        <strong>${esc(p.label)}</strong>
        <span>${esc(p.detail)}</span>
      </div>
    `
    ).join('');
  }
}

// ============================================================================
// ALL-DAY MENU (dedicated authentic dish photos only)
// ============================================================================
function initMenu() {
  const tabsEl = document.getElementById('menuTabs');
  const filtersEl = document.getElementById('menuFilters');
  const searchEl = document.getElementById('menuSearch');

  if (tabsEl) {
    tabsEl.innerHTML = MENU_CATEGORIES.map(
      (c, i) => `
      <button type="button" class="menu-tab ${i === 0 ? 'is-active' : ''}" role="tab" aria-selected="${i === 0}" data-cat="${esc(c.id)}">
        ${esc(c.label)}
      </button>
    `
    ).join('');
    tabsEl.querySelectorAll('.menu-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.menuCategory = btn.dataset.cat;
        tabsEl.querySelectorAll('.menu-tab').forEach((t) => {
          const active = t.dataset.cat === state.menuCategory;
          t.classList.toggle('is-active', active);
          t.setAttribute('aria-selected', String(active));
        });
        renderMenuGrid();
      });
    });
  }

  filtersEl?.querySelectorAll('.filter-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.menuFilter = btn.dataset.filter;
      filtersEl.querySelectorAll('.filter-pill').forEach((p) => {
        const active = p.dataset.filter === state.menuFilter;
        p.classList.toggle('is-active', active);
        p.setAttribute('aria-pressed', String(active));
      });
      renderMenuGrid();
    });
  });

  if (searchEl) {
    searchEl.addEventListener('compositionstart', () => {
      state.isComposingSearch = true;
    });
    searchEl.addEventListener('compositionend', () => {
      state.isComposingSearch = false;
      state.menuQuery = searchEl.value.trim();
      renderMenuGrid();
    });
    searchEl.addEventListener('input', () => {
      if (state.isComposingSearch) return;
      state.menuQuery = searchEl.value.trim();
      renderMenuGrid();
    });
  }

  const resetAll = () => {
    state.menuCategory = 'all';
    state.menuFilter = 'all';
    state.menuQuery = '';
    if (searchEl) searchEl.value = '';
    tabsEl?.querySelectorAll('.menu-tab').forEach((t) => {
      const a = t.dataset.cat === 'all';
      t.classList.toggle('is-active', a);
      t.setAttribute('aria-selected', String(a));
    });
    filtersEl?.querySelectorAll('.filter-pill').forEach((p) => {
      const a = p.dataset.filter === 'all';
      p.classList.toggle('is-active', a);
      p.setAttribute('aria-pressed', String(a));
    });
    renderMenuGrid();
  };

  document.getElementById('resetMenuBtn')?.addEventListener('click', resetAll);
  document.getElementById('emptyResetBtn')?.addEventListener('click', resetAll);

  renderMenuGrid();
}

function renderMenuGrid() {
  const grid = document.getElementById('menuGrid');
  const empty = document.getElementById('menuEmpty');
  const count = document.getElementById('menuCountLabel');
  const reset = document.getElementById('resetMenuBtn');
  if (!grid) return;

  const q = state.menuQuery.toLowerCase();
  const filtered = MENU_ITEMS.filter((item) => {
    if (state.menuCategory !== 'all' && item.category !== state.menuCategory) return false;
    if (state.menuFilter === 'veg' && item.diet !== 'veg') return false;
    if (state.menuFilter === 'egg' && item.diet !== 'egg') return false;
    if (['signature', 'vegan', 'night'].includes(state.menuFilter) && !item.tags.includes(state.menuFilter)) {
      return false;
    }
    if (q) {
      const hay = `${item.name} ${item.desc} ${item.tags.join(' ')} ${item.category}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const isFiltered = state.menuCategory !== 'all' || state.menuFilter !== 'all' || Boolean(state.menuQuery);
  if (count) count.textContent = `Showing ${filtered.length} ${filtered.length === 1 ? 'item' : 'items'}`;
  reset?.classList.toggle('hidden', !isFiltered);
  empty?.classList.toggle('hidden', filtered.length > 0);
  grid.classList.toggle('hidden', filtered.length === 0);

  grid.innerHTML = filtered
    .map((item) => {
      const dietLabel = item.diet === 'egg' ? 'Contains egg' : 'Vegetarian';
      const inTray = state.tray[item.id] || 0;
      const heroMatch = HERO_DRINKS.findIndex((h) => h.id === item.id);
      return `
      <article class="menu-card">
        <div class="menu-card-main">
          <div class="menu-card-meta">
            <span class="diet-mark ${item.diet === 'egg' ? 'is-egg' : ''}" title="${dietLabel}" role="img" aria-label="${dietLabel}"></span>
            ${item.tags.includes('signature') ? '<span class="menu-tag is-sig">Signature</span>' : ''}
            ${heroMatch >= 0 ? `<button type="button" class="menu-tag" data-jump-3d="${heroMatch}" style="cursor:pointer;border:1px solid rgba(7,42,61,0.2)">View 3D ↑</button>` : ''}
            ${item.tags.includes('vegan') ? '<span class="menu-tag">Vegan opt.</span>' : ''}
            ${item.tags.includes('night') ? '<span class="menu-tag">Late night</span>' : ''}
          </div>
          <h3>${esc(item.name)}</h3>
          <p>${esc(item.desc)}</p>
        </div>
        <div class="menu-card-right">
          <span class="menu-price">${formatINR(item.price)}</span>
          <div class="menu-card-btns">
            ${
              item.image
                ? `<button type="button" class="photo-peek-btn" data-peek-id="${esc(item.id)}" aria-label="View real photo of ${esc(item.name)}">
                    <img src="${esc(item.image)}" alt="" loading="lazy" width="44" height="44" />
                  </button>`
                : ''
            }
            <button type="button" class="add-pill-btn" data-add-item="${esc(item.id)}" aria-label="Add ${esc(item.name)} to My Table">
              ${inTray > 0 ? `+ Add (${inTray})` : '+ Add'}
            </button>
          </div>
        </div>
      </article>
    `;
    })
    .join('');

  bindAddButtons(grid);

  grid.querySelectorAll('[data-peek-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = MENU_ITEMS.find((m) => m.id === btn.dataset.peekId);
      if (item) openDishLightbox(item, btn);
    });
  });

  grid.querySelectorAll('[data-jump-3d]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.jump3d);
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      setTimeout(() => selectDrink(idx, { direction: 1, origin: '50% 80%' }), 240);
    });
  });
}

// ============================================================================
// BANDRA WEST & WORLI OUTLETS
// ============================================================================
function initOutlets() {
  const sw = document.getElementById('outletSwitcher');
  sw?.querySelectorAll('.outlet-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      state.outletId = tab.dataset.outlet;
      sw.querySelectorAll('.outlet-tab').forEach((t) => {
        const a = t.dataset.outlet === state.outletId;
        t.classList.toggle('is-active', a);
        t.setAttribute('aria-selected', String(a));
      });
      renderOutlet();
    });
  });
  renderOutlet();
}

function renderOutlet() {
  const o = OUTLETS[state.outletId] || OUTLETS.bandra;
  const open = isOutletOpenNow(o);
  const mainImg = document.getElementById('outletMainImg');
  const label = document.getElementById('outletPhotoLabel');
  const thumbs = document.getElementById('outletThumbs');
  const info = document.getElementById('outletInfo');

  if (mainImg) {
    mainImg.src = o.photos[0].src;
    mainImg.alt = o.photos[0].alt;
  }
  if (label) label.textContent = o.photos[0].label;

  if (thumbs) {
    thumbs.innerHTML = o.photos
      .map(
        (p, i) => `
      <button type="button" class="outlet-thumb ${i === 0 ? 'is-active' : ''}" data-ti="${i}" aria-label="Show ${esc(p.label)}">
        <img src="${esc(p.src)}" alt="" loading="lazy" width="240" height="150" />
      </button>
    `
      )
      .join('');
    thumbs.querySelectorAll('.outlet-thumb').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.ti);
        const p = o.photos[i];
        if (mainImg && p) {
          mainImg.style.opacity = '0.35';
          setTimeout(() => {
            mainImg.src = p.src;
            mainImg.alt = p.alt;
            mainImg.style.opacity = '1';
          }, 120);
        }
        if (label && p) label.textContent = p.label;
        thumbs.querySelectorAll('.outlet-thumb').forEach((t, idx) => t.classList.toggle('is-active', idx === i));
      });
    });
  }

  if (info) {
    info.innerHTML = `
      <div class="outlet-top-row">
        <span class="eyebrow" style="margin:0">${esc(o.badge)}</span>
        <span class="outlet-status">
          <span class="live-dot" style="background:${open ? '#248a47' : '#b83327'}" aria-hidden="true"></span>
          ${open ? 'Open now (IST)' : 'Opens 7:30 AM'}
        </span>
      </div>
      <h3>${esc(o.name)}</h3>
      <p class="outlet-vibe">${esc(o.vibe)}</p>
      <dl class="outlet-dl">
        <div class="outlet-dl-row"><dt>ADDRESS</dt><dd>${esc(o.address)}</dd></div>
        <div class="outlet-dl-row"><dt>HOURS</dt><dd>${esc(o.hours)}<small>${esc(o.hoursNote)}</small></dd></div>
        <div class="outlet-dl-row"><dt>RATING</dt><dd>${esc(o.rating)} ★ (${esc(o.ratingSource)})<small>${esc(o.subRatings)}</small></dd></div>
        <div class="outlet-dl-row"><dt>FOR TWO</dt><dd>${esc(o.costForTwo)}</dd></div>
        <div class="outlet-dl-row"><dt>PHONE</dt><dd><a href="${esc(o.phoneHref)}" style="text-decoration:underline">${esc(o.phoneDisplay)}</a></dd></div>
      </dl>
      <div class="amenity-row">
        ${o.amenities.map((a) => `<span class="amenity-chip">${esc(a)}</span>`).join('')}
      </div>
      <div class="outlet-actions">
        <a href="${esc(o.bookUrl)}" target="_blank" rel="noopener noreferrer" class="btn-solid-sm">${esc(o.bookLabel)} ↗</a>
        <a href="${esc(o.mapUrl)}" target="_blank" rel="noopener noreferrer" class="btn-outline-sm">Maps ↗</a>
        <a href="${esc(o.zomatoUrl)}" target="_blank" rel="noopener noreferrer" class="btn-outline-sm">Zomato ↗</a>
        <button type="button" class="btn-outline-sm" id="copyAddrBtn">Copy Address</button>
      </div>
    `;
    document.getElementById('copyAddrBtn')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(`Stand By Coffee (${o.shortName}) — ${o.address}`);
        showToast(`${o.shortName} address copied`);
      } catch {
        showToast(o.address);
      }
    });
  }
}

// ============================================================================
// REAL TABLETOP PHOTO STRIP & RECEIPT REVIEWS
// ============================================================================
function initCommunity() {
  const strip = document.getElementById('photoStrip');
  if (strip) {
    strip.innerHTML = GALLERY_SHOTS.map(
      (s, i) => `
      <button type="button" class="strip-tile" data-gi="${i}" aria-label="Expand photo: ${esc(s.title)}">
        <img src="${esc(s.src)}" alt="${esc(s.alt)}" loading="lazy" />
        <span class="strip-caption">${esc(s.title)}</span>
      </button>
    `
    ).join('');
    strip.querySelectorAll('[data-gi]').forEach((btn) => {
      btn.addEventListener('click', () => openGalleryLightbox(Number(btn.dataset.gi), btn));
    });
  }

  const row = document.getElementById('reviewsRow');
  if (row) {
    row.innerHTML = REVIEWS.map(
      (r) => `
      <article class="receipt-card reveal-up">
        <div class="receipt-top">
          <span>CHIT ${esc(r.orderNo)} · ${esc(r.outlet)}</span>
          <span class="receipt-stars">${esc(r.rating)} ★</span>
        </div>
        <blockquote class="receipt-quote">“${esc(r.quote)}”</blockquote>
        <div class="receipt-foot">
          <strong>${esc(r.author)}</strong>
          <span>${esc(r.source)}</span>
        </div>
      </article>
    `
    ).join('');
  }
}

// ============================================================================
// MY TABLE DRAWER (with WhatsApp pre-filled order note!)
// ============================================================================
function addToTray(itemId, delta = 1, toast = true) {
  const item = MENU_ITEMS.find((m) => m.id === itemId);
  if (!item) return;
  state.tray[itemId] = (state.tray[itemId] || 0) + delta;
  if (state.tray[itemId] <= 0) delete state.tray[itemId];
  saveTray();
  updateTrayBadge(true);
  renderTrayDrawer();
  syncMenuCounts();
  if (toast) showToast(`Added ${item.name} to My Table`);
}

function bindAddButtons(root) {
  root.querySelectorAll('[data-add-item]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.addItem;
      addToTray(id, 1, true);
      const orig = btn.classList.contains('fc-add-btn') ? '+' : null;
      btn.classList.add('is-added');
      btn.textContent = orig ? '✓' : '✓ Added';
      setTimeout(() => {
        btn.classList.remove('is-added');
        const c = state.tray[id] || 0;
        btn.textContent = orig ? '+' : c > 0 ? `+ Add (${c})` : '+ Add';
      }, 850);
    });
  });
}

function syncMenuCounts() {
  document.querySelectorAll('.menu-card [data-add-item]').forEach((btn) => {
    if (btn.classList.contains('is-added')) return;
    const n = state.tray[btn.dataset.addItem] || 0;
    btn.textContent = n > 0 ? `+ Add (${n})` : '+ Add';
  });
}

function updateTrayBadge(bump = false) {
  const total = Object.values(state.tray).reduce((a, b) => a + b, 0);
  const badge = document.getElementById('trayCount');
  if (!badge) return;
  badge.textContent = String(total);
  if (bump) {
    badge.classList.remove('is-bumped');
    void badge.offsetWidth;
    badge.classList.add('is-bumped');
    setTimeout(() => badge.classList.remove('is-bumped'), 300);
  }
}

function buildOrderNoteText() {
  const outlet = OUTLETS[state.trayOutlet] || OUTLETS.bandra;
  const entries = Object.entries(state.tray)
    .map(([id, qty]) => ({ item: MENU_ITEMS.find((m) => m.id === id), qty }))
    .filter((e) => e.item && e.qty > 0);
  if (!entries.length) {
    return `Hi Stand By Coffee (${outlet.shortName})! I'd like to ask about table availability / today's menu.`;
  }
  const sum = entries.reduce((acc, e) => acc + e.item.price * e.qty, 0);
  return [
    `Hi Stand By Coffee — ${outlet.shortName}!`,
    'Here is my saved shortlist:',
    ...entries.map((e) => `• ${e.qty}× ${e.item.name} (~${formatINR(e.item.price * e.qty)})`),
    `Sample est. total: ${formatINR(sum)}`,
  ].join('\n');
}

function renderTrayDrawer() {
  const list = document.getElementById('trayItems');
  const totalEl = document.getElementById('trayTotal');
  const clearBtn = document.getElementById('clearTrayBtn');
  const callBtn = document.getElementById('callOutletBtn');
  const waBtn = document.getElementById('whatsappOrderBtn');
  if (!list) return;

  const outlet = OUTLETS[state.trayOutlet] || OUTLETS.bandra;
  if (callBtn) {
    callBtn.href = outlet.phoneHref;
    callBtn.textContent = `Call ${outlet.shortName}`;
  }
  if (waBtn) {
    const encoded = encodeURIComponent(buildOrderNoteText());
    waBtn.href = `https://wa.me/${outlet.whatsappDigits}?text=${encoded}`;
  }

  const entries = Object.entries(state.tray)
    .map(([id, qty]) => ({ item: MENU_ITEMS.find((m) => m.id === id), qty }))
    .filter((e) => e.item && e.qty > 0);

  if (!entries.length) {
    list.innerHTML = `
      <div class="drawer-empty">
        <p><strong>Your table note is empty.</strong></p>
        <p>Tap <em>+ Add to Table</em> on any 3D drink or menu plate to build a quick list you can send on WhatsApp.</p>
      </div>
    `;
    if (totalEl) totalEl.textContent = '₹0';
    clearBtn?.classList.add('hidden');
    return;
  }

  clearBtn?.classList.remove('hidden');
  let sum = 0;
  list.innerHTML = entries
    .map(({ item, qty }) => {
      sum += item.price * qty;
      return `
      <div class="tray-row">
        <div class="tray-row-info">
          <strong>${esc(item.name)}</strong>
          <span>${formatINR(item.price)} × ${qty} = ${formatINR(item.price * qty)}</span>
        </div>
        <div class="qty-stepper" role="group" aria-label="Quantity for ${esc(item.name)}">
          <button type="button" data-qid="${esc(item.id)}" data-qd="-1" aria-label="Decrease ${esc(item.name)}">−</button>
          <span>${qty}</span>
          <button type="button" data-qid="${esc(item.id)}" data-qd="1" aria-label="Increase ${esc(item.name)}">+</button>
        </div>
      </div>
    `;
    })
    .join('');

  if (totalEl) totalEl.textContent = formatINR(sum);

  list.querySelectorAll('[data-qid]').forEach((btn) => {
    btn.addEventListener('click', () => addToTray(btn.dataset.qid, Number(btn.dataset.qd), false));
  });
}

function initTrayDrawer() {
  const dialog = document.getElementById('trayDialog');
  const openBtn = document.getElementById('openTrayBtn');
  openBtn?.addEventListener('click', () => openDialog(dialog, openBtn));

  dialog?.querySelectorAll('[data-tray-outlet]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.trayOutlet = btn.dataset.trayOutlet;
      dialog.querySelectorAll('[data-tray-outlet]').forEach((b) => {
        const a = b.dataset.trayOutlet === state.trayOutlet;
        b.classList.toggle('is-active', a);
        b.setAttribute('aria-pressed', String(a));
      });
      renderTrayDrawer();
    });
  });

  document.getElementById('copyOrderBtn')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(buildOrderNoteText());
      showToast('Order note copied');
    } catch {
      showToast('Unable to access clipboard');
    }
  });

  document.getElementById('clearTrayBtn')?.addEventListener('click', () => {
    state.tray = {};
    saveTray();
    updateTrayBadge(false);
    renderTrayDrawer();
    syncMenuCounts();
    showToast('Shortlist cleared');
  });

  updateTrayBadge(false);
  renderTrayDrawer();
}

// ============================================================================
// DIALOGS & LIGHTBOX
// ============================================================================
function openDialog(dialog, opener) {
  if (!dialog) return;
  state.lastFocused = opener || document.activeElement;
  if (!dialog.open) dialog.showModal();
  document.body.style.overflow = 'hidden';
}

function wireDialogClose(dialog, onClose) {
  if (!dialog) return;
  dialog.querySelectorAll('[data-close-dialog]').forEach((b) => b.addEventListener('click', () => dialog.close()));
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    document.body.style.overflow = '';
    onClose?.();
    state.lastFocused?.focus?.();
    state.lastFocused = null;
  });
}

function openDishLightbox(item, opener) {
  const dialog = document.getElementById('lightboxDialog');
  state.lightboxGallery = [];
  document.getElementById('lbArrows')?.classList.add('hidden');
  const img = document.getElementById('lbImg');
  img.src = item.image;
  img.alt = item.name;
  document.getElementById('lbKicker').textContent = item.diet === 'egg' ? 'CONTAINS EGG · REAL PHOTO' : 'VEGETARIAN · REAL PHOTO';
  document.getElementById('lbTitle').textContent = item.name;
  document.getElementById('lbDesc').textContent = item.desc;
  document.getElementById('lbFoot').innerHTML = `
    <span class="menu-price" style="font-size:1.2rem">${formatINR(item.price)}*</span>
    <button type="button" class="btn-solid-sm" id="lbAddBtn">+ Add to My Table</button>
  `;
  document.getElementById('lbAddBtn')?.addEventListener('click', () => {
    addToTray(item.id, 1, true);
    dialog.close();
  });
  openDialog(dialog, opener);
}

function openGalleryLightbox(index, opener) {
  const dialog = document.getElementById('lightboxDialog');
  state.lightboxGallery = GALLERY_SHOTS;
  state.lightboxIndex = index;
  document.getElementById('lbArrows')?.classList.remove('hidden');
  renderGallerySlide();
  openDialog(dialog, opener);
}

function renderGallerySlide() {
  const shot = state.lightboxGallery[state.lightboxIndex];
  if (!shot) return;
  const img = document.getElementById('lbImg');
  img.src = shot.src;
  img.alt = shot.alt;
  document.getElementById('lbKicker').textContent = `REAL PHOTO · ${String(state.lightboxIndex + 1).padStart(2, '0')} / ${String(state.lightboxGallery.length).padStart(2, '0')}`;
  document.getElementById('lbTitle').textContent = shot.title;
  document.getElementById('lbDesc').textContent = shot.sub;
  document.getElementById('lbFoot').innerHTML = '<span class="mono-label">STAND BY COFFEE · MUMBAI</span>';
}

function initDialogs() {
  wireDialogClose(document.getElementById('trayDialog'));
  const lb = document.getElementById('lightboxDialog');
  wireDialogClose(lb);

  const shift = (dir) => {
    if (!state.lightboxGallery.length) return;
    const len = state.lightboxGallery.length;
    state.lightboxIndex = (state.lightboxIndex + dir + len) % len;
    renderGallerySlide();
  };
  document.getElementById('lbPrev')?.addEventListener('click', () => shift(-1));
  document.getElementById('lbNext')?.addEventListener('click', () => shift(1));
  lb?.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') shift(-1);
    if (e.key === 'ArrowRight') shift(1);
  });

  const mobile = document.getElementById('mobileNavDialog');
  const openMobile = document.getElementById('openMobileNavBtn');
  wireDialogClose(mobile, () => openMobile?.setAttribute('aria-expanded', 'false'));
  openMobile?.addEventListener('click', () => {
    openMobile.setAttribute('aria-expanded', 'true');
    openDialog(mobile, openMobile);
  });
  mobile?.querySelectorAll('[data-mobile-link]').forEach((a) => a.addEventListener('click', () => mobile.close()));
}

// ============================================================================
// SCROLL PROGRESS, NAV ACTIVE STATE, MARQUEE & REVEALS
// ============================================================================
function initChromeAndScroll() {
  const header = document.getElementById('siteHeader');
  const fill = document.getElementById('scrollFill');

  const onScroll = () => {
    const y = window.scrollY;
    header?.classList.toggle('is-scrolled', y > 30);
    const max = document.documentElement.scrollHeight - window.innerHeight;
    if (fill && max > 0) fill.style.transform = `scaleX(${Math.min(1, y / max)})`;
    state.stage?.setScrollProgress(y / Math.max(1, window.innerHeight));
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Active nav highlight
  const sections = ['home', 'flavours', 'craft', 'menu', 'outlets']
    .map((id) => document.getElementById(id))
    .filter(Boolean);
  const links = [...document.querySelectorAll('.primary-nav a')];
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          links.forEach((a) => a.classList.toggle('is-current', a.getAttribute('href') === `#${e.target.id}`));
        }
      });
    },
    { rootMargin: '-38% 0px -52% 0px' }
  );
  sections.forEach((s) => io.observe(s));

  // Marquee WCAG pause/play
  const toggle = document.getElementById('marqueeToggle');
  const marquee = document.getElementById('lightboxMarquee');
  toggle?.addEventListener('click', () => {
    const paused = marquee.classList.toggle('is-paused');
    toggle.setAttribute('aria-pressed', String(paused));
    toggle.setAttribute('aria-label', paused ? 'Play specialties marquee' : 'Pause specialties marquee');
  });

  if (!prefersReducedMotion()) {
    gsap.utils.toArray('.reveal-up').forEach((el) => {
      gsap.fromTo(
        el,
        { y: 26, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.62,
          ease: 'power3.out',
          scrollTrigger: { trigger: el, start: 'top 89%', once: true },
        }
      );
    });
  }
}

// ============================================================================
// BOOTSTRAP
// ============================================================================
document.addEventListener('DOMContentLoaded', () => {
  updateLiveClock();
  setInterval(updateLiveClock, 30000);

  initHeroStage();
  initFlavoursDeck();
  initCraft();
  initMenu();
  initOutlets();
  initCommunity();
  initTrayDrawer();
  initDialogs();
  initChromeAndScroll();
});
