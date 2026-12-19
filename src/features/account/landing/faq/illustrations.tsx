'use client';
import { useEffect, useRef } from 'react';
import './illustrations.css';

export type ObjectName =
  | 'lock'
  | 'agreement'
  | 'masked'
  | 'no-mail'
  | 'bin'
  | 'star'
  | 'cancel'
  | 'search'
  | 'no-ticket'
  | 'calendar'
  | 'wait'
  | 'train'
  | 'refund'
  | 'passport'
  | 'watch'
  | 'ticket'
  | 'mail'
  | 'card';
export function Painting({ name, className }: { name: ObjectName; className: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- pre-sized transparent WebP
    <img
      src={`/brand/faq/${name === 'wait' ? 'wait-v2' : name}.webp`}
      alt=""
      width={192}
      height={192}
      loading="lazy"
      decoding="async"
      className={className}
    />
  );
}

// Enhance native disclosures. All text is readable before JS, on a failed
// image request and when the visitor prefers no motion.
export function Reveal({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const links = root.closest('#faq')?.querySelectorAll('nav a');
    const sections = Array.from(root.children);
    if (!links?.length) return;
    let active = -1;
    const update = () => {
      const current = sections.findLastIndex(section => section.getBoundingClientRect().top <= 112);
      if (active === Math.max(0, current)) return;
      active = Math.max(0, current);
      links.forEach((link, index) => {
        if (index === active) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    root.addEventListener('toggle', update, true);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      root.removeEventListener('toggle', update, true);
    };
  }, []);
  useEffect(() => {
    if (!ref.current || !('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches)
      return;
    const root = ref.current;
    // Closing a native disclosure removes the animation from the rendering
    // tree. Clear the trigger too, so reopening never replays the journey.
    const clear = (event: AnimationEvent) => {
      if (event.animationName !== 'faq-arrive' || !(event.target instanceof HTMLElement)) return;
      if (!event.target.nextElementSibling) event.target.parentElement?.removeAttribute('data-seen');
    };
    root.addEventListener('animationend', clear);
    root.addEventListener('animationcancel', clear);
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries)
        if (entry.isIntersecting && entry.intersectionRect.height > 0) {
          observer.unobserve(entry.target);
          entry.target.setAttribute('data-seen', '');
        }
    });
    root.querySelectorAll('[data-sequence]').forEach(sequence => observer.observe(sequence));
    return () => {
      observer.disconnect();
      root.removeEventListener('animationend', clear);
      root.removeEventListener('animationcancel', clear);
    };
  }, []);
  return (
    <div ref={ref} className="grid min-w-0 gap-12 md:gap-14">
      {children}
    </div>
  );
}
