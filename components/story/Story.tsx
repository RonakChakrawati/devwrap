'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { StoryView } from '@/lib/story-cards';
import { Card } from './Card';
import { CardContent } from './CardContent';
import { useReducedMotion } from './useReducedMotion';

const PREVIOUS_ZONE = 0.3;

export function Story({ view }: { view: StoryView }) {
  const [index, setIndex] = useState(0);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const count = view.cards.length;

  const goTo = useCallback(
    (next: number) => {
      const target = Math.max(0, Math.min(count - 1, next));
      setIndex(target);
      const card = scrollerRef.current?.querySelector<HTMLElement>(`[data-index="${target}"]`);
      card?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    },
    [count, reduced],
  );

  // The observer is the source of truth for the current card: swipe, wheel and
  // keyboard all end up here, so the progress bar can never drift from the view.
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const cards = Array.from(scroller.querySelectorAll<HTMLElement>('[data-index]'));
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const next = Number(entry.target.getAttribute('data-index'));
          if (Number.isInteger(next)) setIndex(next);
        }
      },
      { root: scroller, threshold: 0.6 },
    );
    cards.forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, [count]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (target instanceof HTMLElement) {
        if (target.isContentEditable) return;
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      }
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown' || event.key === ' ') {
        event.preventDefault();
        goTo(index + 1);
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        event.preventDefault();
        goTo(index - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goTo, index]);

  return (
    <main className="relative bg-[var(--story-void)]">
      <div
        ref={scrollerRef}
        data-story-scroller=""
        className={`h-[100dvh] overflow-y-auto overscroll-contain bg-[var(--story-void)] ${
          reduced ? '' : 'snap-y snap-mandatory'
        }`}
      >
        {view.cards.map((spec, cardIndex) => (
          <Card
            key={spec.kind}
            spec={spec}
            index={cardIndex}
            year={view.year}
            handle={view.handle}
            avatarUrl={view.avatarUrl}
            active={cardIndex === index}
          >
            <CardContent spec={spec} view={view} active={cardIndex === index} />
          </Card>
        ))}
      </div>

      {/* The meter is fixed chrome, so it must track the card rather than the
          window: on a phone it overlays the card's top edge, on a laptop it sits
          in the gutter just above the bounded card. */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 z-20 flex justify-center pt-[max(12px,env(safe-area-inset-top))] story:top-[calc((100dvh-var(--story-height))/2-16px)] story:pt-0"
        aria-hidden="true"
      >
        <div className="story-progress flex w-full gap-1.5 px-4 pb-2 story:w-[var(--story-width)] story:px-0 story:pb-0">
          {view.cards.map((spec, cardIndex) => (
            <span
              key={spec.kind}
              data-progress-segment={cardIndex <= index ? 'done' : 'todo'}
              className="h-[3px] flex-1 rounded-full"
              style={{
                backgroundColor: cardIndex === index
                  ? 'var(--spotify-green)'
                  : cardIndex < index
                    ? 'color-mix(in srgb, var(--spotify-green) 48%, transparent)'
                    : 'color-mix(in srgb, var(--text) 18%, transparent)',
              }}
            />
          ))}
        </div>
      </div>

      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        onClick={() => goTo(index - 1)}
        className="fixed inset-y-0 left-0 z-10 w-[30%] cursor-default bg-transparent"
      />
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        onClick={() => goTo(index + 1)}
        className="fixed inset-y-0 right-0 z-10 cursor-default bg-transparent"
        style={{ width: `${(1 - PREVIOUS_ZONE) * 100}%` }}
      />
    </main>
  );
}
