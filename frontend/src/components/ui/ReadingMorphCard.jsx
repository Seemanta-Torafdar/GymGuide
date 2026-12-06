import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * ReadingMorphCard — Two-face critically-damped spring morphing card.
 *
 * Rest face (dark full-bleed):
 *   Full-bleed dark media frame with top/bottom contrast scrims,
 *   light-ink title & subtitle at top-left, optional top-right control,
 *   and stats/footer along the bottom.
 *
 * Open face (hover / keyboard focus / tap):
 *   The media smoothly insets into a rounded top frame, the title & subtitle
 *   travel down beneath the frame while growing and seamlessly flipping from
 *   light ink to dark ink right at the frame's bottom edge via clip-path,
 *   and extra pills/synopsis/footer settle smoothly onto the light card surface.
 */

// #region motion
export const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a, b, t) => a + (b - a) * t;

/** Progress of x through [a, b], eased in and out. */
export function seg(x, a, b) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

/** One exact step of a critically damped spring: no overshoot, reversible mid-flight. */
export function springStep(x, v, target, omega, dt) {
  const d = x - target;
  const c = v + omega * d;
  const e = Math.exp(-omega * dt);
  return [target + (d + c * dt) * e, (c - omega * (d + c * dt)) * e];
}

/** Offset, in slide widths, of slide j from the carousel position s on a ring of n slides. */
export function ringOffset(j, s, n) {
  const k = j + n * Math.round((s - j) / n);
  return k - s;
}

/** Leading curve: reaches its end before p does (power 1.5 - 3). */
export const lead = (p, k) => 1 - Math.pow(1 - clamp01(p), k);

/** Clip insets for a box (top y, height h) split at the frame edge fb: [light ink bottom inset, dark ink top inset]. */
export function inkCut(y, h, fb) {
  const cut = Math.min(Math.max(fb - y, 0), h);
  return [h - cut, cut];
}
// #endregion motion

const R_OUT = 20;
const INSET = 7;
const R_IN = R_OUT - INSET;
const OMEGA = 6;

const STYLE_ID = 'rmc-morph-card-styles';

const css =
  '.rmc-card{position:relative;flex:none;max-width:100%;overflow:hidden;border-radius:20px;contain:layout paint;isolation:isolate;background:#F1F2E8;-webkit-tap-highlight-color:transparent;outline:none;box-shadow:0 14px 32px -18px rgba(23,63,53,.35),0 0 0 1px #D2D9C5;transition:box-shadow .25s ease}' +
  '.rmc-card:hover,.rmc-card[data-open=true]{box-shadow:0 22px 44px -20px rgba(23,63,53,.42),0 0 0 1px #789575}' +
  '.rmc-card *,.rmc-card *::before,.rmc-card *::after{box-sizing:border-box}' +
  '.rmc-card:focus-visible{box-shadow:0 22px 44px -20px rgba(23,63,53,.42),0 0 0 2px #173F35}' +
  '.rmc-ghost{position:absolute;inset:0;visibility:hidden;pointer-events:none;display:flex;flex-direction:column}' +
  '.rmc-ghost-flow{position:relative;inset:auto;width:100%}' +
  '.rmc-ghost-a{padding:14px 14px 12px;container-type:inline-size}' +
  '.rmc-ghost-a .rmc-head{display:flex;align-items:flex-start;gap:10px;padding-right:38px}' +
  '.rmc-ghost-a .rmc-headtxt{flex:1;min-width:0}' +
  '.rmc-ghost-a .rmc-gfoot-a{margin-top:auto;width:100%}' +
  '.rmc-ghost-a .rmc-gstats{margin-top:auto;display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}' +
  '.rmc-ghost-a .rmc-gstat{padding:0 8px 0 10px}' +
  '.rmc-ghost-a .rmc-gstat:first-child{padding-left:0}' +
  '.rmc-ghost-b{padding:7px;container-type:inline-size}' +
  '.rmc-ghost-b .rmc-gframe{flex:1 1 auto;min-height:146px;width:100%}' +
  '.rmc-ghost-b .rmc-gframe-ratio{flex:0 0 auto;min-height:0;width:100%}' +
  '.rmc-ghost-b .rmc-body{flex:none;padding:10px 8px 6px 8px}' +
  '.rmc-ghost-b .rmc-extra-box{margin-top:7px}' +
  '.rmc-ghost-b .rmc-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:10px;width:100%}' +
  '.rmc-ghost-b .rmc-gstats{display:flex;gap:14px}' +
  '.rmc-ghost-b .rmc-gbtn{margin-left:auto}' +
  '.rmc-t{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:800;letter-spacing:-.015em;line-height:1.22}' +
  '.rmc-a{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px;font-weight:600;line-height:1.3;margin-top:2px}' +
  '.rmc-syn{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;font-size:12px;line-height:1.42;margin:6px 0 0;color:#657565;font-weight:500}' +
  '.rmc-gs{display:inline-block;vertical-align:top}' +
  '.rmc-sv{display:block;font-size:13.5px;font-weight:700;line-height:1.2;letter-spacing:-.01em;white-space:nowrap}' +
  '.rmc-sl{display:block;font-size:10.5px;font-weight:600;line-height:1.25;margin-top:2px;white-space:nowrap}' +
  '.rmc-gbtn{flex:none;display:inline-flex;align-items:center;justify-content:center;border-radius:999px;font-size:12px;line-height:1;white-space:nowrap;height:34px;padding:0 16px}' +
  '.rmc-live{position:absolute;left:0;top:0;will-change:transform}' +
  '.rmc-ink>span{display:block}' +
  '.rmc-ink>.rmc-inkd{position:absolute;left:0;top:0;width:100%}' +
  '.rmc-inkl .rmc-t,.rmc-inkl .rmc-sv{color:#F6F4F0}.rmc-inkd .rmc-t,.rmc-inkd .rmc-sv{color:#263B2D}' +
  '.rmc-inkl .rmc-a{color:rgba(246,244,240,.82)}.rmc-inkd .rmc-a{color:#173F35}' +
  '.rmc-inkl .rmc-sl{color:rgba(246,244,240,.65)}.rmc-inkd .rmc-sl{color:#657565}' +
  '.rmc-div{background:rgba(255,255,255,.28)}' +
  '.rmc-frame{position:absolute;left:0;top:0;overflow:hidden;background:#0D1318;z-index:0}' +
  '.rmc-backdrop{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:blur(18px) brightness(.42) saturate(1.2);transform:scale(1.14);pointer-events:none;user-select:none}' +
  '.rmc-slide{position:absolute;inset:0;width:100%;height:100%;display:block;user-select:none;-webkit-user-drag:none}' +
  '.rmc-scrim{position:absolute;inset:0;pointer-events:none;background:linear-gradient(180deg,rgba(8,13,18,.82) 0%,rgba(8,13,18,.32) 22%,rgba(8,13,18,0) 42%,rgba(8,13,18,0) 64%,rgba(8,13,18,.84) 100%)}' +
  '.rmc-ctl{position:absolute;inset:0;pointer-events:none}' +
  '.rmc-arrow{position:absolute;top:50%;width:28px;height:28px;margin-top:-14px;border-radius:999px;border:1px solid rgba(255,255,255,.34);background:rgba(20,20,24,.36);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);color:#fff;display:grid;place-items:center;cursor:pointer;padding:0;transition:background-color .2s}' +
  '.rmc-arrow:hover{background:rgba(20,20,24,.6)}' +
  '.rmc-dots{position:absolute;left:50%;bottom:8px;transform:translateX(-50%);display:flex;gap:2px}' +
  '.rmc-dot{width:14px;height:14px;padding:0;border:0;background:none;cursor:pointer;display:grid;place-items:center}' +
  '.rmc-dot::before{content:"";width:5px;height:5px;border-radius:999px;background:rgba(255,255,255,.45);transition:background-color .3s}' +
  '.rmc-dot[aria-current=true]::before{background:#fff}' +
  '.rmc-btn{position:absolute;left:0;top:0;border:0;padding:0;border-radius:999px;cursor:pointer;font:inherit;font-size:12px;font-weight:700;line-height:1;white-space:nowrap;display:grid;place-items:center;overflow:hidden;background:none;z-index:3}' +
  '.rmc-btn>.rmc-glass{position:absolute;inset:0;border-radius:inherit;background:rgba(255,255,255,.14);box-shadow:inset 0 0 0 1px rgba(255,255,255,.34),inset 0 1px 0 rgba(255,255,255,.3);-webkit-backdrop-filter:blur(12px) saturate(1.2);backdrop-filter:blur(12px) saturate(1.2)}' +
  '.rmc-btn>.rmc-solid{position:absolute;inset:0;border-radius:inherit;background:linear-gradient(180deg,#173F35 0%,#102E27 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.15)}' +
  '.rmc-btn>.rmc-bl{position:absolute;inset:0;display:grid;place-items:center}.rmc-btn>.rmc-bl-l{color:#fbfaf8}.rmc-btn>.rmc-bl-d{color:#F1F2E8}' +
  '.rmc-btnshadow{position:absolute;left:0;top:0;border-radius:999px;pointer-events:none;box-shadow:0 10px 22px -8px rgba(0,0,0,.35);z-index:2}';

function ensureStylesInjected() {
  if (typeof document === 'undefined') return;
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = css;
  document.head.appendChild(style);
}

export default function ReadingMorphCard({
  title = '',
  subtitle = '',
  synopsis = '',
  stats = [],
  scenes = [],
  mediaContent = null,
  imageFit = 'contain',
  frameAspectRatio = null,
  topLeftBadge = null,
  topRightAction = null,
  bodyExtra = null,
  footerContent = null,
  resumeLabel = 'View Details',
  onResume,
  onCardClick,
  open,
  width = '100%',
  height = 'auto',
  titleSizeRest = 16,
  titleSizeOpen = 17,
  className = '',
  ariaLabel,
}) {
  ensureStylesInjected();

  const isAutoHeight = height === 'auto';
  const cardRef = React.useRef(null);
  const ghostA = React.useRef(null);
  const ghostB = React.useRef(null);
  const live = React.useRef({
    frame: null,
    backdrop: null,
    scrim: null,
    ctl: null,
    badge: null,
    title: null,
    author: null,
    btn: null,
    btnShadow: null,
    glass: null,
    solid: null,
    labelL: null,
    labelD: null,
    extra: null,
    syn: null,
    footer: null,
    slides: [],
    stats: [],
    dividers: [],
  });
  const geo = React.useRef(null);
  const anim = React.useRef({ m: 0, mv: 0, s: 0, sv: 0, raf: 0, last: 0, reduced: false });
  const target = React.useRef({ m: 0, s: 0 });

  const [hovered, setHovered] = React.useState(false);
  const [focusOpen, setFocusOpen] = React.useState(false);
  const [tapped, setTapped] = React.useState(false);
  const [index, setIndex] = React.useState(0);

  const isOpen = open ?? (hovered || focusOpen || tapped);
  const n = Math.max(scenes.length, 1);
  const hasCarousel = scenes.length > 1;
  const hasCustomFooter = Boolean(footerContent);
  const shownStats = stats.filter((s) => !s.restOnly);

  const draw = React.useCallback(() => {
    const g = geo.current;
    const L = live.current;
    const card = cardRef.current;
    if (!g || !card) return;
    const { s } = anim.current;

    const m = seg(anim.current.m, 0, 1);
    const mf = lead(m, 1.5);
    const mt = lead(m, 2.3);
    const mb = lead(m, 2.8);

    const at = (p, k) => ({
      x: lerp(p[0].x, p[1].x, k),
      y: lerp(p[0].y, p[1].y, k),
      w: lerp(p[0].w, p[1].w, k),
      h: lerp(p[0].h, p[1].h, k),
    });

    const place = (el, b) => {
      el.style.transform = `translate3d(${b.x}px,${b.y}px,0)`;
    };

    const ink = (el, b, fb) => {
      const c = inkCut(b.y, b.h, fb);
      const l = el.children[0];
      const d = el.children[1];
      if (l) l.style.clipPath = `inset(0 -24px ${c[0]}px -24px)`;
      if (d) d.style.clipPath = `inset(${c[1]}px -24px 0 -24px)`;
    };

    const f = at(g.frame, mf);
    const fb = f.y + f.h;
    if (L.frame) {
      place(L.frame, f);
      L.frame.style.width = `${f.w}px`;
      L.frame.style.height = `${f.h}px`;
      L.frame.style.borderRadius = `${lerp(R_OUT + 1, R_IN, mf)}px`;
    }

    if (L.scrim) {
      L.scrim.style.opacity = String(1 - seg(m, 0, 0.55));
    }

    if (L.backdrop) {
      L.backdrop.style.opacity = String(1 - seg(m, 0.15, 0.85));
    }

    if (L.badge) {
      const badgeAlpha = seg(m, 0.55, 0.95);
      L.badge.style.opacity = String(badgeAlpha);
      L.badge.style.transform = `translate3d(0,${(1 - badgeAlpha) * -4}px,0)`;
    }

    if (hasCarousel) {
      const ctl = seg(m, 0.85, 1);
      if (L.ctl) {
        L.ctl.style.opacity = String(ctl);
        L.ctl.style.pointerEvents = ctl > 0.6 ? 'auto' : 'none';
      }
      L.slides.forEach((img, j) => {
        if (!img) return;
        const o = ringOffset(j, s, n);
        const near = Math.abs(o) < 0.999;
        img.style.transform = `translate3d(${near ? o * f.w : 2 * f.w}px,0,0)`;
        img.style.visibility = near ? 'visible' : 'hidden';
      });
    }

    const t = at(g.title, mt);
    if (L.title) {
      place(L.title, t);
      L.title.style.width = `${t.w + 1}px`;
      L.title.style.fontSize = `${lerp(titleSizeRest, titleSizeOpen, mt)}px`;
      ink(L.title, t, fb);
    }

    if (subtitle && L.author && g.author) {
      const a = at(g.author, mt);
      place(L.author, a);
      L.author.style.width = `${a.w + 1}px`;
      ink(L.author, a, fb);
    }

    if (hasCustomFooter && L.footer && g.footer) {
      const ft = at(g.footer, mb);
      place(L.footer, ft);
      L.footer.style.width = `${ft.w}px`;
    } else if (g.btn && L.btn) {
      const b = at(g.btn, mb);
      const cut = inkCut(b.y, b.h, fb);
      place(L.btn, b);
      L.btn.style.width = `${b.w}px`;
      L.btn.style.height = `${b.h}px`;
      if (L.btnShadow) {
        place(L.btnShadow, b);
        L.btnShadow.style.width = `${b.w}px`;
        L.btnShadow.style.height = `${b.h}px`;
        L.btnShadow.style.opacity = String(cut[1] / Math.max(b.h, 1));
      }
      const top = `inset(0 0 ${cut[0]}px 0)`;
      const bottom = `inset(${cut[1]}px 0 0 0)`;
      if (L.glass) L.glass.style.clipPath = top;
      if (L.labelL) L.labelL.style.clipPath = top;
      if (L.solid) L.solid.style.clipPath = bottom;
      if (L.labelD) L.labelD.style.clipPath = bottom;
    }

    g.stats.forEach((p, i) => {
      const el = L.stats[i];
      if (!el) return;
      const r = at(p, m);
      place(el, r);
      el.style.opacity = String(stats[i] && stats[i].restOnly ? 1 - seg(m, 0, 0.25) : 1);
      ink(el, r, fb);
    });

    g.dividers.forEach((d, i) => {
      const el = L.dividers[i];
      if (!el) return;
      place(el, d);
      el.style.height = `${d.h}px`;
      el.style.opacity = String(1 - seg(m, 0, 0.2));
    });

    const reveal = seg(m, 0.68, 1);
    if (bodyExtra && L.extra && g.extra) {
      L.extra.style.transform = `translate3d(${g.extra.x}px,${g.extra.y + (1 - reveal) * 7}px,0)`;
      L.extra.style.width = `${g.extra.w}px`;
      L.extra.style.opacity = String(reveal);
      L.extra.style.pointerEvents = reveal > 0.5 ? 'auto' : 'none';
    }

    const synAlpha = seg(m, 0.78, 1);
    if (synopsis && L.syn && g.synopsis) {
      L.syn.style.transform = `translate3d(${g.synopsis.x}px,${g.synopsis.y + (1 - synAlpha) * 8}px,0)`;
      L.syn.style.width = `${g.synopsis.w}px`;
      L.syn.style.opacity = String(synAlpha);
    }
  }, [
    n,
    stats,
    subtitle,
    synopsis,
    bodyExtra,
    hasCarousel,
    hasCustomFooter,
    titleSizeRest,
    titleSizeOpen,
  ]);

  const measure = React.useCallback(() => {
    const card = cardRef.current;
    const A = ghostA.current;
    const B = ghostB.current;
    if (!card || !A || !B) return;

    const cr = card.getBoundingClientRect();
    if (!cr.width || !cr.height) return;

    const r = (el) => {
      if (!el) return { x: 0, y: 0, w: 0, h: 0 };
      const q = el.getBoundingClientRect();
      return { x: q.left - cr.left, y: q.top - cr.top, w: q.width, h: q.height };
    };
    const q = (root, sel) => root.querySelector(sel);
    const qa = (root, sel) => Array.prototype.slice.call(root.querySelectorAll(sel));

    const statsA = qa(A, '.rmc-gs').map(r);
    const statsBEls = qa(B, '.rmc-gs').map(r);
    let bi = 0;
    const pairs = statsA.map((sa, i) => {
      if (stats[i] && stats[i].restOnly) {
        const prev = statsBEls[Math.max(bi - 1, 0)] || sa;
        const prevA = statsA[Math.max(i - 1, 0)];
        return [sa, { x: prev.x + (sa.x - prevA.x), y: prev.y, w: sa.w, h: sa.h }];
      }
      const sb = statsBEls[bi++] || sa;
      return [sa, sb];
    });

    const dividers = qa(A, '.rmc-gdiv').map(r);

    geo.current = {
      frame: [{ x: -1, y: -1, w: cr.width + 2, h: cr.height + 2 }, r(q(B, '.rmc-gframe'))],
      title: [r(q(A, '.rmc-t')), r(q(B, '.rmc-t'))],
      author: subtitle ? [r(q(A, '.rmc-a')), r(q(B, '.rmc-a'))] : null,
      btn: !hasCustomFooter ? [r(q(A, '.rmc-gbtn')), r(q(B, '.rmc-gbtn'))] : null,
      footer: hasCustomFooter ? [r(q(A, '.rmc-gfoot-a')), r(q(B, '.rmc-foot'))] : null,
      extra: bodyExtra ? r(q(B, '.rmc-extra-box')) : null,
      stats: pairs,
      dividers,
      synopsis: synopsis ? r(q(B, '.rmc-syn')) : null,
    };

    draw();
  }, [draw, stats, subtitle, synopsis, bodyExtra, hasCustomFooter]);

  const kick = React.useCallback(() => {
    const st = anim.current;
    if (st.raf) return;
    st.last = 0;
    const step = (now) => {
      const dt = st.last ? Math.min((now - st.last) / 1000, 1 / 30) : 1 / 60;
      st.last = now;
      const tg = target.current;
      if (st.reduced) {
        st.m = tg.m;
        st.mv = 0;
        st.s = tg.s;
        st.sv = 0;
      } else {
        const mm = springStep(st.m, st.mv, tg.m, OMEGA, dt);
        st.m = mm[0];
        st.mv = mm[1];
        const ss = springStep(st.s, st.sv, tg.s, 7.5, dt);
        st.s = ss[0];
        st.sv = ss[1];
      }
      const settled =
        Math.abs(st.m - tg.m) < 5e-4 &&
        Math.abs(st.mv) < 5e-3 &&
        Math.abs(st.s - tg.s) < 5e-4 &&
        Math.abs(st.sv) < 5e-3;
      if (settled) {
        st.m = tg.m;
        st.mv = 0;
        st.s = tg.s;
        st.sv = 0;
      }
      draw();
      st.raf = settled ? 0 : requestAnimationFrame(step);
    };
    st.raf = requestAnimationFrame(step);
  }, [draw]);

  React.useEffect(() => {
    target.current.m = isOpen ? 1 : 0;
    kick();
  }, [isOpen, kick]);

  React.useEffect(() => {
    target.current.s = index;
    kick();
  }, [index, kick]);

  React.useLayoutEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMq = () => {
      anim.current.reduced = mq.matches;
    };
    onMq();
    mq.addEventListener('change', onMq);

    if (open) {
      anim.current.m = 1;
      target.current.m = 1;
    }
    measure();

    const ro = new ResizeObserver(() => measure());
    if (cardRef.current) ro.observe(cardRef.current);
    for (const gh of [ghostA.current, ghostB.current]) {
      if (gh) {
        gh.querySelectorAll(
          '.rmc-t,.rmc-a,.rmc-gbtn,.rmc-gs,.rmc-syn,.rmc-gframe,.rmc-gfoot-a,.rmc-foot,.rmc-extra-box'
        ).forEach((el) => ro.observe(el));
      }
    }

    let alive = true;
    const onFonts = () => {
      if (alive) measure();
    };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(onFonts);
    if (document.fonts) document.fonts.addEventListener('loadingdone', onFonts);

    const st = anim.current;
    return () => {
      alive = false;
      ro.disconnect();
      if (document.fonts) document.fonts.removeEventListener('loadingdone', onFonts);
      mq.removeEventListener('change', onMq);
      if (st.raf) cancelAnimationFrame(st.raf);
      st.raf = 0;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measure]);

  React.useEffect(() => {
    if (!tapped) return;
    const onDown = (e) => {
      if (cardRef.current && !cardRef.current.contains(e.target)) {
        setTapped(false);
      }
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [tapped]);

  const go = (d) => setIndex((i) => i + d);
  const goTo = (j) =>
    setIndex((i) => {
      const cur = ((i % n) + n) % n;
      let d = j - cur;
      if (d > n / 2) d -= n;
      if (d < -n / 2) d += n;
      return i + d;
    });
  const current = ((index % n) + n) % n;
  const stop = (e) => e.stopPropagation();

  const L = live.current;
  const statBlock = (s) => (
    <>
      <span className="rmc-sv">{s.value}</span>
      <span className="rmc-sl">{s.label}</span>
    </>
  );

  return (
    <article
      ref={cardRef}
      className={`rmc-card group ${className}`}
      style={{ width, ...(isAutoHeight ? {} : { height }) }}
      tabIndex={0}
      aria-label={ariaLabel || `${title}${subtitle ? `, ${subtitle}` : ''}`}
      data-open={isOpen ? 'true' : 'false'}
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') setHovered(true);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse') setHovered(false);
      }}
      onPointerUp={(e) => {
        if (e.pointerType === 'mouse') return;
        if (e.target.closest('button, a')) return;
        setTapped((v) => !v);
      }}
      onFocus={(e) => {
        let visible = false;
        try {
          visible = e.target.matches(':focus-visible');
        } catch {
          visible = true;
        }
        if (visible) setFocusOpen(true);
      }}
      onBlur={(e) => {
        if (!cardRef.current || !cardRef.current.contains(e.relatedTarget)) {
          setFocusOpen(false);
        }
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          setFocusOpen(false);
          setTapped(false);
          return;
        }
        if (!isOpen || !hasCarousel) return;
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          go(1);
        }
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          go(-1);
        }
      }}
    >
      {/* Ghost Face A (Rest: Dark Full-Bleed) */}
      <div ref={ghostA} className="rmc-ghost rmc-ghost-a" aria-hidden="true">
        <div className="rmc-head">
          <div className="rmc-headtxt">
            <span className="rmc-t" style={{ fontSize: titleSizeRest }}>
              {title}
            </span>
            {subtitle ? <span className="rmc-a">{subtitle}</span> : null}
          </div>
          {!hasCustomFooter && !topRightAction ? (
            <span className="rmc-gbtn">{resumeLabel}</span>
          ) : null}
        </div>

        {stats.length > 0 ? (
          <div className="rmc-gstats">
            {stats.map((s, i) => (
              <div key={i} style={{ position: 'relative' }}>
                {i > 0 ? (
                  <span
                    className="rmc-gdiv"
                    style={{ position: 'absolute', left: 0, top: 2, bottom: 2, width: 1 }}
                  />
                ) : null}
                <div className="rmc-gstat">
                  <span className="rmc-gs">{statBlock(s)}</span>
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {hasCustomFooter ? <div className="rmc-gfoot-a">{footerContent}</div> : null}
      </div>

      {/* Ghost Face B (Open: Light Inset Frame + Details) */}
      <div
        ref={ghostB}
        className={`rmc-ghost rmc-ghost-b ${isAutoHeight ? 'rmc-ghost-flow' : ''}`}
        aria-hidden="true"
      >
        <div
          className={`rmc-gframe ${frameAspectRatio ? 'rmc-gframe-ratio' : ''}`}
          style={frameAspectRatio ? { aspectRatio: frameAspectRatio } : undefined}
        />
        <div className="rmc-body">
          <span className="rmc-t" style={{ fontSize: titleSizeOpen }}>
            {title}
          </span>
          {subtitle ? <span className="rmc-a">{subtitle}</span> : null}
          {bodyExtra ? <div className="rmc-extra-box">{bodyExtra}</div> : null}
          {synopsis ? <p className="rmc-syn">{synopsis}</p> : null}
          {hasCustomFooter ? (
            <div className="rmc-foot">{footerContent}</div>
          ) : (
            <div className="rmc-foot">
              <div className="rmc-gstats">
                {shownStats.map((s, i) => (
                  <div key={i} className="rmc-gstat">
                    <span className="rmc-gs">{statBlock(s)}</span>
                  </div>
                ))}
              </div>
              <span className="rmc-gbtn">{resumeLabel}</span>
            </div>
          )}
        </div>
      </div>

      {/* Live Layer: Morphing Image / Media Frame */}
      <div
        className={`rmc-frame ${onCardClick ? 'cursor-pointer' : ''}`}
        ref={(el) => {
          L.frame = el;
        }}
        onClick={(e) => {
          if (!onCardClick) return;
          if (e.target.closest('button, a')) return;
          onCardClick();
        }}
      >
        {mediaContent ? (
          <div className="w-full h-full">{mediaContent}</div>
        ) : (
          <>
            {imageFit === 'contain' && scenes[current]?.src ? (
              <img
                ref={(el) => {
                  L.backdrop = el;
                }}
                src={scenes[current].src}
                alt=""
                aria-hidden="true"
                className="rmc-backdrop"
                loading="lazy"
                decoding="async"
                draggable={false}
              />
            ) : null}
            {scenes.map((sc, j) => (
              <img
                key={`${sc.src}-${j}`}
                ref={(el) => {
                  L.slides[j] = el;
                }}
                className="rmc-slide"
                src={sc.src}
                alt={j === current ? sc.alt : ''}
                aria-hidden={j === current ? undefined : true}
                loading="lazy"
                decoding="async"
                draggable={false}
                style={{
                  maxWidth: 'none',
                  width: '100%',
                  height: '100%',
                  objectFit: imageFit,
                  objectPosition: 'center center',
                }}
              />
            ))}
          </>
        )}

        <div
          className="rmc-scrim"
          ref={(el) => {
            L.scrim = el;
          }}
        />

        {topLeftBadge ? (
          <div
            ref={(el) => {
              L.badge = el;
            }}
            className="absolute top-2.5 left-2.5 z-20 pointer-events-none"
            style={{ opacity: 0 }}
          >
            {topLeftBadge}
          </div>
        ) : null}

        {hasCarousel ? (
          <div
            className="rmc-ctl"
            ref={(el) => {
              L.ctl = el;
            }}
            style={{ opacity: 0 }}
          >
            <button
              type="button"
              className="rmc-arrow"
              style={{ left: 8 }}
              aria-label="Previous view"
              onClick={(e) => {
                e.stopPropagation();
                go(-1);
              }}
              onPointerUp={stop}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              className="rmc-arrow"
              style={{ right: 8 }}
              aria-label="Next view"
              onClick={(e) => {
                e.stopPropagation();
                go(1);
              }}
              onPointerUp={stop}
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <div className="rmc-dots">
              {scenes.map((_, j) => (
                <button
                  key={j}
                  type="button"
                  className="rmc-dot"
                  aria-label={`Show view ${j + 1} of ${n}`}
                  aria-current={j === current ? 'true' : 'false'}
                  onClick={(e) => {
                    e.stopPropagation();
                    goTo(j);
                  }}
                  onPointerUp={stop}
                />
              ))}
            </div>
          </div>
        ) : null}
      </div>

      {/* Persistent Top-Right Action (e.g. Save Heart Button) */}
      {topRightAction ? (
        <div className="absolute top-3 right-3 z-30" onPointerUp={stop}>
          {topRightAction}
        </div>
      ) : null}

      {/* Live Layer: Dual-Ink Morphing Title */}
      <div
        className={`rmc-live rmc-ink font-display ${onCardClick ? 'cursor-pointer' : ''}`}
        ref={(el) => {
          L.title = el;
        }}
        style={{ zIndex: 2 }}
        onClick={() => {
          if (onCardClick) onCardClick();
        }}
      >
        <span className="rmc-inkl">
          <span className="rmc-t" style={{ fontSize: 'inherit' }}>
            {title}
          </span>
        </span>
        <span className="rmc-inkd" aria-hidden="true">
          <span className="rmc-t" style={{ fontSize: 'inherit' }}>
            {title}
          </span>
        </span>
      </div>

      {/* Live Layer: Dual-Ink Morphing Subtitle */}
      {subtitle ? (
        <div
          className="rmc-live rmc-ink pointer-events-none"
          ref={(el) => {
            L.author = el;
          }}
          style={{ zIndex: 2 }}
        >
          <span className="rmc-inkl">
            <span className="rmc-a" style={{ marginTop: 0 }}>
              {subtitle}
            </span>
          </span>
          <span className="rmc-inkd" aria-hidden="true">
            <span className="rmc-a" style={{ marginTop: 0 }}>
              {subtitle}
            </span>
          </span>
        </div>
      ) : null}

      {/* Live Layer: Extra Body Pills (revealed on open face) */}
      {bodyExtra ? (
        <div
          className="rmc-live"
          ref={(el) => {
            L.extra = el;
          }}
          style={{ opacity: 0, zIndex: 2 }}
        >
          {bodyExtra}
        </div>
      ) : null}

      {/* Live Layer: Synopsis (revealed on open face) */}
      {synopsis ? (
        <p
          className="rmc-live rmc-syn pointer-events-none"
          ref={(el) => {
            L.syn = el;
          }}
          style={{ margin: 0, opacity: 0, zIndex: 1 }}
        >
          {synopsis}
        </p>
      ) : null}

      {/* Live Layer: Stats */}
      {stats.map((s, i) => (
        <div
          key={i}
          className="rmc-live rmc-ink pointer-events-none"
          ref={(el) => {
            L.stats[i] = el;
          }}
          style={{ zIndex: 2 }}
        >
          <span className="rmc-inkl">{statBlock(s)}</span>
          <span className="rmc-inkd" aria-hidden="true">
            {statBlock(s)}
          </span>
        </div>
      ))}
      {stats.slice(1).map((_, i) => (
        <div
          key={i}
          className="rmc-live rmc-div pointer-events-none"
          ref={(el) => {
            L.dividers[i] = el;
          }}
          style={{ width: 1, zIndex: 2 }}
          aria-hidden="true"
        />
      ))}

      {/* Live Layer: Custom Footer (exact existing ExerciseCard buttons) OR Default Morphing Button */}
      {hasCustomFooter ? (
        <div
          className="rmc-live"
          ref={(el) => {
            L.footer = el;
          }}
          style={{ zIndex: 4 }}
          onPointerUp={stop}
        >
          {footerContent}
        </div>
      ) : (
        <>
          <div
            className="rmc-btnshadow"
            ref={(el) => {
              L.btnShadow = el;
            }}
            aria-hidden="true"
          />
          <button
            type="button"
            className="rmc-btn"
            ref={(el) => {
              L.btn = el;
            }}
            onClick={() => {
              if (onResume) onResume();
            }}
            onPointerUp={stop}
          >
            <span
              className="rmc-glass"
              ref={(el) => {
                L.glass = el;
              }}
            />
            <span
              className="rmc-solid"
              ref={(el) => {
                L.solid = el;
              }}
            />
            <span
              className="rmc-bl rmc-bl-l"
              ref={(el) => {
                L.labelL = el;
              }}
            >
              {resumeLabel}
            </span>
            <span
              className="rmc-bl rmc-bl-d"
              ref={(el) => {
                L.labelD = el;
              }}
              aria-hidden="true"
            >
              {resumeLabel}
            </span>
          </button>
        </>
      )}
    </article>
  );
}
