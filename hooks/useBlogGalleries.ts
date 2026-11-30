import { useEffect } from 'react';

const EDGE_TOLERANCE_PX = 2;
const FALLBACK_STEP_SHARE = 0.8;

export function galleryEdges(scrollLeft: number, clientWidth: number, scrollWidth: number) {
  return {
    atStart: scrollLeft <= EDGE_TOLERANCE_PX,
    atEnd: scrollLeft + clientWidth >= scrollWidth - EDGE_TOLERANCE_PX,
  };
}

export function galleryStep(firstTwoOffsets: number[], clientWidth: number): number {
  const pitch = firstTwoOffsets.length > 1 ? firstTwoOffsets[1] - firstTwoOffsets[0] : 0;

  return pitch > 0 ? pitch : Math.round(clientWidth * FALLBACK_STEP_SHARE);
}

function wireGallery(gallery: HTMLElement): () => void {
  const track = gallery.querySelector<HTMLElement>('.blog-gallery-track');
  const nav = gallery.querySelector<HTMLElement>('.blog-gallery-nav');
  const buttons = Array.from(gallery.querySelectorAll<HTMLButtonElement>('[data-gallery-step]'));
  const previous = buttons.find((button) => Number(button.dataset.galleryStep) < 0);
  const next = buttons.find((button) => Number(button.dataset.galleryStep) > 0);
  if (!track || !nav || !previous || !next) {
    return () => undefined;
  }

  const update = () => {
    const { atStart, atEnd } = galleryEdges(track.scrollLeft, track.clientWidth, track.scrollWidth);
    nav.hidden = atStart && atEnd;
    previous.disabled = atStart;
    next.disabled = atEnd;
  };

  const scrollBy = (direction: number) => {
    const offsets = Array.from(track.querySelectorAll<HTMLElement>('.blog-gallery-item'))
      .slice(0, 2)
      .map((item) => item.offsetLeft);
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    track.scrollBy({
      behavior: reduceMotion ? 'auto' : 'smooth',
      left: direction * galleryStep(offsets, track.clientWidth),
    });
  };

  const onPrevious = () => scrollBy(-1);
  const onNext = () => scrollBy(1);

  previous.addEventListener('click', onPrevious);
  next.addEventListener('click', onNext);
  track.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();

  return () => {
    previous.removeEventListener('click', onPrevious);
    next.removeEventListener('click', onNext);
    track.removeEventListener('scroll', update);
    window.removeEventListener('resize', update);
  };
}

export function useBlogGalleries(containerId: string, contentKey: string): void {
  useEffect(() => {
    const container = document.getElementById(containerId);
    const galleries = container
      ? Array.from(container.querySelectorAll<HTMLElement>('.blog-gallery'))
      : [];
    const cleanups = galleries.map(wireGallery);

    return () => {
      cleanups.forEach((cleanup) => cleanup());
    };
  }, [containerId, contentKey]);
}
