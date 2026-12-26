// @vitest-environment jsdom
// The reading place of a document whose box changes size: many sizes one after the other do not move it.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { keepHeading } from '../../src/renderer/result-reading';

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

const setup = () => {
  let resized = (): void => undefined;
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: () => void) {
      resized = callback;
    }
    observe() {}
    disconnect() {
      resized = () => undefined;
    }
  });
  // Where each heading is in the content; lines rewrap as the box changes.
  let tops = [0, 300, 600];
  const box = document.createElement('div');
  box.innerHTML = '<h1>One</h1><h2>Two</h2><h2>Three</h2>';
  document.body.appendChild(box);
  box.getBoundingClientRect = () => ({ top: 0 }) as DOMRect;
  box.querySelectorAll<HTMLElement>('h1, h2').forEach((h, i) => (h.getBoundingClientRect = () => ({ top: tops[i] - box.scrollTop }) as DOMRect));
  const scroll = (to: number) => {
    box.scrollTop = to;
    box.dispatchEvent(new Event('scroll'));
  };
  const resize = (next: number[]) => {
    tops = next;
    resized();
    box.dispatchEvent(new Event('scroll'));
  };
  return { box, scroll, resize };
};

describe('keeping the heading on a resize', () => {
  it('keeps the heading at or above the top where it was, with no drift over many sizes', () => {
    const { box, scroll, resize } = setup();
    const keep = keepHeading(box);
    scroll(340);
    for (let i = 1; i <= 30; i++) resize([0, 300 + i * 7, 600 + i * 11]);
    expect(box.scrollTop).toBe(300 + 30 * 7 + 40);
    resize([0, 300, 600]);
    expect(box.scrollTop).toBe(340);
    keep.stop();
  });

  it('takes the place from the person’s scrolling and from new content', () => {
    const { box, scroll, resize } = setup();
    const keep = keepHeading(box);
    scroll(640);
    resize([0, 500, 900]);
    expect(box.scrollTop).toBe(940);
    box.scrollTop = 510;
    keep.note();
    resize([0, 300, 600]);
    expect(box.scrollTop).toBe(310);
    keep.stop();
  });
});
