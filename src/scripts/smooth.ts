import Lenis from 'lenis';

let lenis: Lenis | null = null;

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function getLenis() {
  return lenis;
}

/** Smooth scrolling (Lenis, self-driven rAF) plus scroll reveals. */
export function initSmooth() {
  if (!reducedMotion()) {
    lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1, smoothWheel: true, syncTouch: false, autoRaf: true });

    // In-page anchor links go through Lenis so they glide instead of jumping.
    document.addEventListener('click', (e) => {
      if (e.defaultPrevented) return;
      const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href*="#"]');
      if (!a) return;
      const url = new URL(a.href);
      if (url.pathname !== location.pathname || !url.hash) return;
      const target = document.querySelector(decodeURIComponent(url.hash));
      if (!target) return;
      e.preventDefault();
      lenis?.scrollTo(target as HTMLElement, { offset: -72, duration: 1.6 });
      history.replaceState(null, '', url.hash);
    });
  }

  const io = new IntersectionObserver(
    (entries) => {
      for (const en of entries) {
        if (en.isIntersecting) {
          en.target.classList.add('in');
          io.unobserve(en.target);
        }
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
  );
  document.querySelectorAll('.reveal').forEach((el) => io.observe(el));

  // Fade the progressive bottom blur away at the very end of the page.
  const blur = document.querySelector('.edge-blur');
  if (blur) {
    const onScroll = () => {
      const end = document.documentElement.scrollHeight - window.innerHeight - 40;
      blur.classList.toggle('hide', window.scrollY >= end);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }
}
