import React from 'react';
import { Link } from 'react-router-dom';
import { Check, LoaderCircle } from 'lucide-react';

const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';
const EASE_IN = 'cubic-bezier(0.55, 0, 0.8, 0.4)';

export const WORDMARK_TIMING = {
  lead: 180,
  stagger: 65,
  letter: 620,
  reflection: 400,
  drop: 400,
  statusAfter: 360,
  clocksAfter: 240,
};

const BASE_FONT = 'clamp(44px, 9.5vw, 128px)';

const TONE = {
  ok: 'bg-[#35E68A]',
  warn: 'bg-amber-400',
  down: 'bg-rose-500',
};

function useReducedMotion() {
  const [reduced, setReduced] = React.useState(false);
  React.useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return reduced;
}

export function formatOfficeTime(date, timeZone) {
  try {
    return new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZone,
    }).format(date);
  } catch {
    return '--:--';
  }
}

function canAnimate(node) {
  return Boolean(node && typeof node.animate === 'function');
}

function FooterNavLink({ link, className }) {
  const isInternal =
    typeof link.href === 'string' &&
    link.href.startsWith('/') &&
    !link.external;

  if (isInternal) {
    return (
      <Link
        to={link.href}
        onClick={link.onClick}
        aria-label={link.ariaLabel}
        title={link.ariaLabel}
        className={className}
      >
        {link.label}
      </Link>
    );
  }

  return (
    <a
      href={link.href}
      onClick={link.onClick}
      aria-label={link.ariaLabel}
      title={link.ariaLabel}
      target={link.external ? '_blank' : undefined}
      rel={link.external ? 'noopener noreferrer' : undefined}
      className={className}
    >
      {link.label}
    </a>
  );
}

export function WordmarkRevealFooter({
  wordmark = 'GYMGUIDE',
  brand,
  columns = [],
  status,
  offices,
  highlights,
  newsletter,
  socials,
  legal,
  showCopyright = false,
  reflection = true,
  reveal = 'inView',
  revealed,
  defaultRevealed = false,
  onRevealEnd,
  className = '',
  ...rest
}) {
  const reduced = useReducedMotion();
  const baseId = React.useId();
  const [localRevealed, setLocalRevealed] = React.useState(defaultRevealed);
  const isRevealed = revealed ?? localRevealed;
  const controlled = revealed !== undefined;
  const [lit, setLit] = React.useState(false);
  const [hover, setHover] = React.useState(-1);
  const [metrics, setMetrics] = React.useState({ descent: 0, fit: 0 });
  const [now, setNow] = React.useState(0);
  const [mailStatus, setMailStatus] = React.useState('idle');

  const rootRef = React.useRef(null);
  const wordmarkRef = React.useRef(null);
  const rowRef = React.useRef(null);
  const probeRef = React.useRef(null);
  const reflectionRef = React.useRef(null);
  const letterRefs = React.useRef([]);
  const dotRef = React.useRef(null);
  const haloRef = React.useRef(null);
  const labelRef = React.useRef(null);
  const officeRefs = React.useRef([]);
  const emailRef = React.useRef(null);
  const animations = React.useRef([]);
  const timers = React.useRef([]);
  const wasRevealed = React.useRef(null);
  const onRevealEndRef = React.useRef(onRevealEnd);
  onRevealEndRef.current = onRevealEnd;

  const letters = React.useMemo(() => [...wordmark], [wordmark]);
  const lettersEnd =
    WORDMARK_TIMING.lead +
    Math.max(0, letters.length - 1) * WORDMARK_TIMING.stagger +
    WORDMARK_TIMING.letter;

  React.useEffect(() => {
    if (controlled || reveal === 'manual') return undefined;
    if (reveal === 'mount') {
      setLocalRevealed(true);
      return undefined;
    }
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') {
      setLocalRevealed(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const viewport = entry.rootBounds?.height ?? window.innerHeight;
          if (
            entry.isIntersecting &&
            (entry.intersectionRatio >= 0.2 || entry.intersectionRect.height >= viewport * 0.25)
          ) {
            setLocalRevealed(true);
            observer.disconnect();
          }
        }
      },
      { threshold: [0, 0.15, 0.25, 0.5, 0.75, 1] }
    );
    observer.observe(root);
    return () => observer.disconnect();
  }, [controlled, reveal]);

  // Fit long wordmarks cleanly to container width & measure baseline descent for floor/reflection alignment
  React.useLayoutEffect(() => {
    const wrapper = wordmarkRef.current;
    const row = rowRef.current;
    const probe = probeRef.current;
    if (!wrapper || !row || !probe) return undefined;

    const measure = () => {
      wrapper.style.fontSize = BASE_FONT;
      const available = wrapper.clientWidth;
      const needed = row.scrollWidth;
      const basePx = Number.parseFloat(getComputedStyle(wrapper).fontSize) || 64;
      const fit =
        available > 0 && needed > available
          ? Math.max(24, Math.floor(basePx * (available / needed) * 10) / 10)
          : 0;
      if (fit) wrapper.style.fontSize = `${fit}px`;
      const rowBox = row.getBoundingClientRect();
      const probeBox = probe.getBoundingClientRect();
      const descent = Math.max(0, Math.round((rowBox.bottom - probeBox.top) * 10) / 10);
      setMetrics((previous) =>
        previous.descent === descent && previous.fit === fit
          ? previous
          : { descent, fit }
      );
    };

    measure();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(measure);
    }
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => measure());
    observer.observe(wrapper, { box: 'border-box' });
    return () => observer.disconnect();
  }, [wordmark]);

  // Reveal choreography: letters rise through the floor line -> reflection appears -> status & highlights light up
  React.useLayoutEffect(() => {
    const previous = wasRevealed.current;
    wasRevealed.current = isRevealed;
    if (previous === isRevealed) return;

    for (const animation of animations.current) animation.cancel();
    animations.current = [];
    for (const timer of timers.current) window.clearTimeout(timer);
    timers.current = [];

    const nodes = letterRefs.current.slice(0, letters.length);
    const mirror = reflectionRef.current;
    const motion = !reduced && nodes.every((node) => canAnimate(node));

    if (isRevealed) {
      if (!motion) {
        setLit(true);
        timers.current.push(window.setTimeout(() => onRevealEndRef.current?.(), 0));
        return;
      }

      const risers = nodes.map((node, i) =>
        node.animate(
          [{ transform: 'translateY(110%)' }, { transform: 'translateY(0%)' }],
          {
            duration: WORDMARK_TIMING.letter,
            delay: WORDMARK_TIMING.lead + i * WORDMARK_TIMING.stagger,
            easing: EASE,
            fill: 'backwards',
          }
        )
      );
      animations.current.push(...risers);

      if (canAnimate(mirror)) {
        const target = getComputedStyle(mirror).opacity;
        animations.current.push(
          mirror.animate([{ opacity: 0 }, { opacity: target }], {
            duration: WORDMARK_TIMING.reflection,
            delay: lettersEnd + 80,
            easing: 'ease-out',
            fill: 'backwards',
          })
        );
      }

      Promise.all(risers.map((animation) => animation.finished)).then(
        () => onRevealEndRef.current?.(),
        () => undefined
      );
      timers.current.push(
        window.setTimeout(() => setLit(true), lettersEnd + WORDMARK_TIMING.statusAfter)
      );
      return;
    }

    if (previous === null || !motion) return;
    const last = nodes.length - 1;
    nodes.forEach((node, i) => {
      animations.current.push(
        node.animate(
          [{ transform: 'translateY(0%)' }, { transform: 'translateY(110%)' }],
          {
            duration: WORDMARK_TIMING.drop,
            delay: (last - i) * 20,
            easing: EASE_IN,
            fill: 'backwards',
          }
        )
      );
    });
    if (canAnimate(mirror)) {
      const from = mirror.getAnimations().length ? '0' : getComputedStyle(mirror).opacity;
      animations.current.push(
        mirror.animate([{ opacity: from === '0' ? 0 : from }, { opacity: 0 }], {
          duration: 200,
          easing: 'ease-out',
          fill: 'backwards',
        })
      );
    }
  }, [isRevealed, reduced, letters.length, lettersEnd]);

  // Status dot pop, pulsing halo, and sliding highlight items
  React.useLayoutEffect(() => {
    if (!lit) return undefined;
    const dot = dotRef.current;
    const halo = haloRef.current;
    const label = labelRef.current;
    const items = officeRefs.current.filter(Boolean);
    if (reduced || !canAnimate(dot)) return undefined;

    const local = [];
    local.push(
      dot.animate([{ transform: 'scale(0)' }, { transform: 'scale(1)' }], {
        duration: 220,
        easing: EASE,
        fill: 'backwards',
      })
    );
    if (canAnimate(label)) {
      local.push(
        label.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 320,
          delay: 110,
          easing: 'ease-out',
          fill: 'backwards',
        })
      );
    }
    items.forEach((item, i) => {
      if (!canAnimate(item)) return;
      local.push(
        item.animate([{ transform: 'translateY(100%)' }, { transform: 'translateY(0%)' }], {
          duration: 380,
          delay: WORDMARK_TIMING.clocksAfter + i * 110,
          easing: EASE,
          fill: 'backwards',
        })
      );
    });
    if (canAnimate(halo)) {
      local.push(
        halo.animate(
          [
            { transform: 'scale(1)', opacity: 0.6 },
            { transform: 'scale(2.2)', opacity: 0 },
          ],
          {
            duration: 2400,
            delay: 400,
            iterations: Number.POSITIVE_INFINITY,
            easing: 'ease-out',
          }
        )
      );
    }
    return () => {
      for (const animation of local) animation.cancel();
    };
  }, [lit, reduced]);

  const officeKey = (offices ?? []).map((office) => office.timeZone).join('|');
  React.useEffect(() => {
    if (!officeKey) return undefined;
    let timer = 0;
    const tick = () => {
      setNow(Date.now());
      timer = window.setTimeout(tick, 60_000 - (Date.now() % 60_000) + 20);
    };
    tick();
    return () => window.clearTimeout(timer);
  }, [officeKey]);

  React.useEffect(
    () => () => {
      for (const animation of animations.current) animation.cancel();
      for (const timer of timers.current) window.clearTimeout(timer);
    },
    []
  );

  const glint = (index) => {
    setHover(index);
    const glyph = letterRefs.current[index]?.firstElementChild ?? null;
    if (reduced || !canAnimate(glyph) || glyph.getAnimations().length) return;
    glyph.animate(
      [{ backgroundPosition: '0% 0%' }, { backgroundPosition: '100% 0%' }],
      { duration: 640, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' }
    );
  };

  const subscribe = async (event) => {
    event.preventDefault();
    if (!newsletter || mailStatus === 'sending' || mailStatus === 'done') return;
    const input = emailRef.current;
    const email = input?.value.trim() ?? '';
    if (!input || !input.checkValidity() || !email) {
      setMailStatus('invalid');
      return;
    }
    setMailStatus('sending');
    try {
      await newsletter.onSubscribe(email);
      setMailStatus('done');
    } catch {
      setMailStatus('idle');
    }
  };

  const tone = status?.tone ?? 'ok';
  const descent = metrics.descent;
  const fontSize = metrics.fit ? `${metrics.fit}px` : BASE_FONT;
  const date = now ? new Date(now) : null;
  const hasBottomLegalRow =
    showCopyright || (legal && legal.length > 0) || (socials && socials.length > 0);

  return (
    <footer
      {...rest}
      ref={rootRef}
      data-slot="wordmark-reveal-footer"
      data-revealed={isRevealed ? 'true' : 'false'}
      data-lit={lit ? 'true' : 'false'}
      data-reveal={reveal}
      className={`relative flex w-full flex-col bg-[#173F35] text-[#F1F2E8] mt-10 border-t border-white/10 ${className}`}
    >
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 sm:px-6 pt-7 sm:pt-8 pb-4">
        {/* Top Section: Brand + Newsletter & Navigation Columns */}
        <div className="grid gap-6 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-8">
          {brand && (
            <div data-brand className="max-w-[340px]">
              <Link to="/" className="inline-flex items-center gap-2 group">
                {brand.mark && (
                  <span
                    aria-hidden="true"
                    className="inline-flex w-7 h-7 items-center justify-center rounded-lg bg-[#789575] text-white shadow-sm group-hover:scale-105 transition-transform"
                  >
                    {brand.mark}
                  </span>
                )}
                <span className="text-base font-extrabold font-display tracking-tight text-white">
                  {brand.name}
                </span>
              </Link>
              <p className="mt-2 text-xs leading-relaxed text-[#D2D9C5]/90">
                {brand.blurb}
              </p>

              {newsletter && (
                <form
                  data-newsletter
                  data-status={mailStatus}
                  noValidate
                  onSubmit={subscribe}
                  className="mt-3.5 flex items-stretch gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <label htmlFor={`${baseId}-email`} className="sr-only">
                      {newsletter.label ?? 'Email address'}
                    </label>
                    <input
                      ref={emailRef}
                      id={`${baseId}-email`}
                      name="email"
                      type="email"
                      required
                      autoComplete="email"
                      placeholder={newsletter.placeholder ?? 'you@example.com'}
                      aria-invalid={mailStatus === 'invalid' ? 'true' : undefined}
                      aria-describedby={
                        mailStatus === 'invalid' ? `${baseId}-email-error` : undefined
                      }
                      disabled={mailStatus === 'done' || mailStatus === 'sending'}
                      onChange={() => {
                        if (mailStatus === 'invalid') setMailStatus('idle');
                      }}
                      className={`h-8 w-full min-w-0 rounded-lg border bg-[#102E27] px-2.5 text-xs text-[#F1F2E8] outline-none transition-colors placeholder:text-[#D2D9C5]/55 focus-visible:ring-2 focus-visible:ring-[#789575] disabled:opacity-70 ${
                        mailStatus === 'invalid' ? 'border-rose-400' : 'border-white/15'
                      }`}
                    />
                    {mailStatus === 'invalid' && (
                      <p id={`${baseId}-email-error`} className="mt-1 text-xs text-rose-300">
                        Enter a valid email address.
                      </p>
                    )}
                  </div>
                  <button
                    type="submit"
                    data-subscribe
                    aria-label={
                      mailStatus === 'done'
                        ? newsletter.doneLabel ?? 'Subscribed'
                        : undefined
                    }
                    className={`inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg px-3.5 text-xs font-bold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#E5E8CE] ${
                      mailStatus === 'done'
                        ? 'bg-[#102E27] text-[#35E68A] border border-[#35E68A]/40'
                        : 'bg-[#F1F2E8] text-[#173F35] hover:bg-[#E5E8CE]'
                    }`}
                  >
                    {mailStatus === 'sending' && (
                      <LoaderCircle className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    )}
                    {mailStatus === 'done' && (
                      <Check className="w-3.5 h-3.5 text-[#35E68A]" aria-hidden="true" />
                    )}
                    <span>
                      {mailStatus === 'done'
                        ? newsletter.doneLabel ?? 'Subscribed'
                        : newsletter.buttonLabel ?? 'Subscribe'}
                    </span>
                  </button>
                  <p className="sr-only" aria-live="polite">
                    {mailStatus === 'done' ? newsletter.doneLabel ?? 'Subscribed' : ''}
                  </p>
                </form>
              )}
            </div>
          )}

          <div
            className={`grid gap-6 ${
              columns.length >= 3
                ? 'grid-cols-2 sm:grid-cols-3'
                : columns.length === 2
                ? 'grid-cols-2'
                : 'grid-cols-1'
            }`}
          >
            {columns.map((column) => (
              <nav key={column.title} aria-label={column.title} data-column>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#9BB797]">
                  {column.title}
                </p>
                <ul className="mt-2 space-y-1.5">
                  {column.links.map((link) => (
                    <li key={link.label}>
                      <FooterNavLink
                        link={link}
                        className="inline-block rounded-sm text-[13px] font-medium text-[#D2D9C5] outline-none transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-[#789575]"
                      />
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        {/* Status & Live Highlights / Clocks Band */}
        {(status || (offices && offices.length > 0) || (highlights && highlights.length > 0)) && (
          <div
            data-band
            className="mt-5 sm:mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-white/15 py-2.5 text-xs"
          >
            {status && (
              <p
                role="status"
                data-status-indicator
                data-tone={tone}
                className="flex items-center gap-2.5 text-[#E5E8CE] font-medium"
              >
                <span className="relative inline-flex w-2.5 h-2.5 items-center justify-center">
                  <span
                    ref={haloRef}
                    aria-hidden="true"
                    data-halo
                    className={`absolute inset-0 rounded-full ${TONE[tone]} ${
                      lit && !reduced ? '' : 'opacity-0'
                    }`}
                  />
                  <span
                    ref={dotRef}
                    data-dot
                    className={`relative w-2.5 h-2.5 rounded-full ${TONE[tone]}`}
                    style={{ transform: lit ? 'scale(1)' : 'scale(0)' }}
                  />
                </span>
                <span ref={labelRef} style={{ opacity: lit ? 1 : 0 }}>
                  {lit ? status.label : ''}
                </span>
              </p>
            )}

            {offices && offices.length > 0 ? (
              <ul
                data-offices
                aria-label="Global training timezones"
                className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums text-[#D2D9C5]/80"
              >
                {offices.map((office, i) => (
                  <li
                    key={office.timeZone + office.city}
                    data-office={office.timeZone}
                    className="overflow-hidden leading-5"
                  >
                    <span
                      ref={(node) => {
                        officeRefs.current[i] = node;
                      }}
                      className="inline-flex items-baseline gap-1.5 will-change-transform"
                      style={{ transform: lit ? 'translateY(0%)' : 'translateY(100%)' }}
                    >
                      <span>{office.city}</span>
                      <span data-office-time className="font-semibold text-[#F1F2E8]">
                        {date ? formatOfficeTime(date, office.timeZone) : ''}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : highlights && highlights.length > 0 ? (
              <ul
                aria-label="Platform highlights"
                className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[#D2D9C5]/80"
              >
                {highlights.map((item, i) => (
                  <li key={item.label} className="overflow-hidden leading-5">
                    <span
                      ref={(node) => {
                        officeRefs.current[i] = node;
                      }}
                      className="inline-flex items-baseline gap-1.5 will-change-transform"
                      style={{ transform: lit ? 'translateY(0%)' : 'translateY(100%)' }}
                    >
                      <span className="font-bold text-[#F1F2E8]">{item.value}</span>
                      <span>{item.label}</span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        )}

        {/* Animated Rising Giant Wordmark + Mirror Reflection */}
        <div
          ref={wordmarkRef}
          data-wordmark
          role="img"
          aria-label={wordmark}
          onPointerLeave={() => setHover(-1)}
          className="relative mt-auto select-none pt-4 sm:pt-5 font-extrabold font-display leading-none tracking-[-0.04em]"
          style={{ fontSize }}
        >
          <div
            ref={rowRef}
            data-row
            className="relative whitespace-nowrap text-center"
            style={{
              clipPath: `inset(-100% 0 ${descent}px 0)`,
              marginBottom: `${-descent}px`,
            }}
          >
            {letters.map((letter, i) => (
              <span
                key={`${i}-${letter}`}
                ref={(node) => {
                  letterRefs.current[i] = node;
                }}
                data-letter={i}
                aria-hidden="true"
                onPointerEnter={() => glint(i)}
                className="inline-block will-change-transform cursor-default"
                style={{
                  transform: isRevealed ? 'translateY(0%)' : 'translateY(110%)',
                }}
              >
                <span
                  data-glyph
                  className="inline-block transition-transform duration-150 ease-out will-change-transform motion-reduce:transition-none"
                  style={{
                    transform: hover === i ? 'translateY(-6px)' : 'translateY(0px)',
                    color: '#F1F2E8',
                    backgroundImage:
                      'linear-gradient(105deg, #F1F2E8 0%, #F1F2E8 45%, #35E68A 50%, #F1F2E8 55%, #F1F2E8 100%)',
                    backgroundSize: '250% 100%',
                    backgroundPosition: '0% 0%',
                    backgroundClip: 'text',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                  }}
                >
                  {letter === ' ' ? '\u00A0' : letter}
                </span>
              </span>
            ))}
            <span
              ref={probeRef}
              aria-hidden="true"
              data-baseline
              className="inline-block h-0 w-0 align-baseline"
            />
          </div>

          <div data-floor aria-hidden="true" className="relative h-px w-full bg-white/20" />

          {reflection && (
            <div
              ref={reflectionRef}
              data-reflection
              aria-hidden="true"
              className="relative overflow-hidden opacity-[0.18]"
              style={{
                height: '0.32em',
                maskImage: 'linear-gradient(to bottom, black 0%, transparent 92%)',
                WebkitMaskImage: 'linear-gradient(to bottom, black 0%, transparent 92%)',
                opacity: isRevealed ? undefined : 0,
              }}
            >
              <div
                data-mirror-row
                className="whitespace-nowrap text-center"
                style={{
                  transform: 'scaleY(-1)',
                  marginTop: `${-descent - 1}px`,
                }}
              >
                {letters.map((letter, i) => (
                  <span
                    key={`${i}-${letter}`}
                    data-mirror={i}
                    className="inline-block transition-transform duration-150 ease-out will-change-transform motion-reduce:transition-none"
                    style={{
                      transform: hover === i ? 'translateY(-6px)' : 'translateY(0px)',
                      color: '#F1F2E8',
                      filter: 'blur(1px)',
                    }}
                  >
                    {letter === ' ' ? '\u00A0' : letter}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Optional Minimal Legal & Social Row */}
        {hasBottomLegalRow && (
          <div
            data-legal
            className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 pt-3 text-xs text-[#D2D9C5]/80"
          >
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              {showCopyright && brand && (
                <span>
                  © {new Date().getFullYear()} {brand.name}
                </span>
              )}
              {legal?.map((link) => (
                <FooterNavLink
                  key={link.label}
                  link={link}
                  className="rounded-sm outline-none transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-[#789575]"
                />
              ))}
            </div>
            {socials && socials.length > 0 && (
              <ul aria-label="Quick links" className="flex items-center gap-1.5">
                {socials.map((social) => (
                  <li key={social.label}>
                    <FooterNavLink
                      link={{ ...social, ariaLabel: social.label, label: social.icon }}
                      className="inline-flex w-8 h-8 items-center justify-center rounded-lg text-[#D2D9C5] outline-none transition-colors hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-[#789575]"
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </footer>
  );
}

export default WordmarkRevealFooter;
