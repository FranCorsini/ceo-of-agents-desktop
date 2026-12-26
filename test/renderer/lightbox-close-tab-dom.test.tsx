// @vitest-environment jsdom
// Cmd+W with an enlarged picture over the window, in App, a department's chat selected: the picture is left, never the chat behind it.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/renderer/App';
import { resetPictures } from '../../src/renderer/picture-store';
import { resetResultContents } from '../../src/renderer/result-content-store';
import { revealLabel } from '../../src/renderer/result-logic';
import { resetResults } from '../../src/renderer/result-store';
import { resetResultPictures } from '../../src/renderer/ResultSide';
import { t } from '../../src/shared/strings';
import type { AppEvent, OrgChart, OrgSummary, OrgView, PictureView, ResultContent, ResultView, ThreadEntry } from '../../src/shared/types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const org: OrgSummary = { id: 'o1', path: '/o1', name: 'Acme', cosName: 'Ada', waitingCount: 0, lastOpened: null, available: true, iconStamp: null };
const orgView: OrgView = { org, departments: [], waiting: [], scheduledProblems: [], frameworkVersion: null, codePrefix: 'ACM' };
const tabInfo = { tabId: 'd', orgId: 'o1', agent: 'max', persona: 'Max', role: 'Design', status: 'open', openedAt: '2026-01-05T09:00:00Z', closedAt: null, notePath: null, pendingWork: false };
const PNG = 'data:image/png;base64,cGlj';
const entry = (id: string, kind: ThreadEntry['kind'], text: string, patch: Partial<ThreadEntry> = {}): ThreadEntry => ({ id, kind, author: kind === 'user' ? 'You' : 'Max', text, time: '2026-01-05T10:00:00Z', ...patch });
const picture: PictureView = { n: 1, number: 1, src: '1.png', alt: 'Green sign, described', title: 'Green sign', name: 'Green sign', block: true, status: 'ready', width: 40, height: 30, scalable: false, backing: null, hasFile: true };
const answerPicture = entry('r', 'assistant', '![Green sign, described](1.png "Green sign")', { pictures: true });

let flag: boolean;
let entries: ThreadEntry[];
let results: ResultView[];
let content: ResultContent | null;
let calls: unknown[][];
let listeners: Array<(e: AppEvent) => void>;
let host: HTMLDivElement;
let root: Root;

const settle = (ms = 30) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
const q = <T extends Element = HTMLElement>(sel: string) => document.querySelector<T>(sel);
const all = <T extends Element = HTMLElement>(sel: string) => [...document.querySelectorAll<T>(sel)];
const click = async (el: Element) => {
  await act(async () => void el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })));
  await settle();
};
/** One press of Cmd+W, with no time to fade after it. */
const closeTabPress = () => act(async () => listeners.forEach((l) => l({ type: 'menu', command: 'close-tab' })));
const faded = async () => {
  await settle(450);
  await settle(60);
  await settle(60);
};
/** Holds the timers back during `run`, so a slow machine ends no fade early; then lets the time pass. */
const midFade = async (run: () => Promise<void>) => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  try {
    await run();
    await act(async () => void (await vi.advanceTimersByTimeAsync(500)));
    // What the removal of the layer queued is on the held clock too.
    await act(async () => void (await vi.runOnlyPendingTimersAsync()));
  } finally {
    vi.useRealTimers();
  }
};
const closed = () => calls.filter((c) => c[0] === 'closeTab');
const lightbox = () => q('.ds-lightbox');
const chatTab = () => all('[role="tab"]').find((e) => e.textContent!.includes('Max'));
const enlarge = () => q<HTMLButtonElement>(`.ds-result-preview__actions button[aria-label="${t('pictures.enlarge')}"]`)!;
const openChat = async () => {
  await act(async () => root.render(<App />));
  await settle(60);
  await click(chatTab()!);
  await settle(60);
};

beforeEach(() => {
  resetPictures();
  resetResults();
  resetResultContents();
  resetResultPictures();
  flag = true;
  entries = [];
  results = [];
  content = null;
  calls = [];
  listeners = [];
  const answers: Record<string, (...a: never[]) => unknown> = {
    listOrgs: () => ({ orgs: [org], activeOrgId: 'o1' }),
    activateOrg: () => orgView,
    getSettings: () => ({ timelineOpen: false }),
    listTabs: () => [tabInfo],
    getDispatches: () => [],
    getAbout: () => (flag ? { resultPreview: true, resultPages: false } : {}),
    getOrgChart: (): { chart: Partial<OrgChart> } => ({ chart: { ceo: { roleId: 'ceo', displayName: 'CEO' }, cos: { displayName: 'Ada', model: null }, departments: [], workers: { rule: null, types: [] }, tiers: [], problems: [], error: null, staleError: null } }),
    getThread: (orgId: string, threadId: string) => ({ orgId, threadId, busy: false, handoffsWaiting: 0, title: 'Max', speaker: 'Max', entries: threadId === 'cos' ? [] : entries, streaming: '' }),
    getResults: () => results,
    readResult: () => content,
    watchResult: () => true,
    getPictures: () => [picture],
    getPicture: () => PNG,
    getImage: () => PNG,
    getModels: () => ({ models: null, loading: false, reason: null }),
  };
  (window as unknown as { coa: unknown }).coa = new Proxy({} as Record<string, unknown>, {
    get: (_t, name: string) => {
      if (name === 'onEvent') return (l: (e: AppEvent) => void) => (listeners.push(l), () => void listeners.splice(listeners.indexOf(l), 1));
      return async (...args: unknown[]) => {
        calls.push([name, ...args]);
        return (answers[name] as ((...a: unknown[]) => unknown) | undefined)?.(...args) ?? null;
      };
    },
  });
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k), clear: () => store.clear() });
  (window as { innerWidth: number }).innerWidth = 1280;
  window.matchMedia = (() => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined })) as never;
  Element.prototype.scrollTo ??= (() => undefined) as never;
  Element.prototype.scrollIntoView ??= (() => undefined) as never;
  vi.stubGlobal('CSS', { escape: (s: string) => s });
  vi.stubGlobal('ResizeObserver', class {
    constructor(private callback: ResizeObserverCallback) {}
    observe(target: Element) {
      if (target.classList.contains('ds-app-shell__body')) this.callback([{ target, contentRect: { width: window.innerWidth - 72 } } as unknown as ResizeObserverEntry], this as unknown as ResizeObserver);
    }
    unobserve() {}
    disconnect() {}
  });
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

const ways: Array<[string, () => Promise<void>]> = [
  [
    'an answer’s picture, enlarged from beside the chat',
    async () => {
      entries = [answerPicture];
      await openChat();
      await click(q('button.ds-picture__stage')!);
      await click(enlarge());
    },
  ],
  [
    'a picture result, enlarged from beside the chat',
    async () => {
      entries = [entry('r', 'assistant', 'Ready: [Shop front](coa:result/front.png).')];
      results = [{ n: 1, title: 'Shop front', fileName: 'front.png', kind: 'picture', state: 'ok', size: 100, changedAt: '2026-01-05T09:00:00Z', opens: 'panel', canOpen: true }];
      content = { kind: 'picture', dataUrl: PNG, width: 40, height: 30, version: '1' };
      await openChat();
      await click(q('button.ds-result-card__open')!);
      await click(enlarge());
    },
  ],
  [
    'a photo the person sent, opened from the message',
    async () => {
      entries = [entry('s', 'user', 'Look', { images: [{ id: 'img1', mediaType: 'image/png' }] })];
      await openChat();
      await click(q(`button[aria-label="${t('images.open', { name: t('images.attached', { n: 1 }) })}"]`)!);
    },
  ],
  [
    'an answer’s picture opened in the chat, the preview off',
    async () => {
      flag = false;
      entries = [answerPicture];
      await openChat();
      await click(q('button.ds-picture__stage')!);
    },
  ],
];

describe('Cmd+W over an enlarged picture', () => {
  it('closes the department chat when nothing covers it', async () => {
    await openChat();
    await closeTabPress();
    await faded();
    expect(closed()).toHaveLength(1);
  });

  it.each(ways)('%s: leaves the picture, not the chat', async (_name, open) => {
    await open();
    await faded();
    expect(lightbox()).not.toBeNull();
    await closeTabPress();
    await faded();
    expect(closed()).toEqual([]);
    expect(lightbox()).toBeNull();
    expect(chatTab()).toBeDefined();
  });

  it.each(ways)('%s: a press while it fades does nothing, the next one closes the chat', async (_name, open) => {
    await open();
    await faded();
    await midFade(async () => {
      await closeTabPress();
      expect(lightbox()).not.toBeNull();
      await closeTabPress();
      await closeTabPress();
      expect(closed()).toEqual([]);
    });
    await faded();
    expect(lightbox()).toBeNull();
    await closeTabPress();
    await faded();
    expect(closed()).toHaveLength(1);
  });

  it('a document in full screen: a press while it fades leaves the chat', async () => {
    entries = [entry('r', 'assistant', 'Ready: [Plan](coa:result/plan.md).')];
    results = [{ n: 1, title: 'Plan', fileName: 'plan.md', kind: 'document', state: 'ok', size: 100, changedAt: '2026-01-05T09:00:00Z', opens: 'panel', canOpen: true }];
    content = { kind: 'document', text: 'We open in March.', version: '1', pictures: [] };
    await openChat();
    await click(q('button.ds-result-card__open')!);
    await click(enlarge());
    await faded();
    await midFade(async () => {
      await closeTabPress();
      expect(q('.ds-result-full-view')).not.toBeNull();
      await closeTabPress();
      expect(closed()).toEqual([]);
    });
    await faded();
    expect(q('.ds-result-full-view')).toBeNull();
    expect(closed()).toEqual([]);
  });
});

describe('a result’s picture enlarged from beside the chat', () => {
  const buttons = () => all('.ds-lightbox button').map((b) => b.getAttribute('aria-label'));
  const button = (label: string) => q<HTMLButtonElement>(`.ds-lightbox button[aria-label="${label}"]`)!;
  const preview = () => q('.ds-app-shell__side')!.classList.contains('ds-app-shell__side--preview');
  const escape = () => act(async () => void document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })));
  const results_ = ways.slice(0, 2);
  const opened = () => (q('button.ds-result-card__open') ?? q('button.ds-picture__stage'))!;

  it.each(results_)('%s: Exit full screen first, the X last and named for the result', async (name, open) => {
    await open();
    await faded();
    expect(buttons()[0]).toBe(t('result.exitFull'));
    expect(buttons().at(-1)).toBe(t('result.close'));
    if (name.startsWith('an answer')) expect(buttons().slice(1, -1)).toEqual(expect.arrayContaining([t('pictures.save'), expect.stringMatching(/^Show in /)]));
    expect(document.activeElement).toBe(button(t('result.exitFull')));
    expect(q('.ds-lightbox')!.classList.contains('result-lightbox')).toBe(true);
  });

  it('a picture result: Exit full screen, zoom, show in folder, X; show in folder reveals the file', async () => {
    await results_[1]![1]();
    await faded();
    const reveal = revealLabel(false);
    expect(buttons()).toEqual([t('result.exitFull'), t('pictures.zoomIn'), reveal, t('result.close')]);
    await click(button(reveal));
    expect(calls.filter((c) => c[0] === 'revealResult')).toHaveLength(1);
  });

  const exits: Array<[string, () => Promise<unknown>]> = [
    ['Exit full screen', () => click(button(t('result.exitFull')))],
    ['Escape', escape],
    ['Close tab', closeTabPress],
  ];
  describe.each(exits)('%s', (_how, leave) => {
    it.each(results_)('%s: back beside the chat, the focus on Enlarge', async (_name, open) => {
      await open();
      await faded();
      await leave();
      await faded();
      expect(lightbox()).toBeNull();
      expect(preview()).toBe(true);
      expect(document.activeElement).toBe(enlarge());
      expect(closed()).toEqual([]);
    });
  });

  it.each(results_)('%s: the X closes the result, fading out, the focus back on what opened it once it is gone', async (_name, open) => {
    await open();
    await faded();
    await midFade(async () => {
      await act(async () => void button(t('result.close')).click());
      expect(preview()).toBe(false);
      expect(lightbox()!.classList.contains('is-leaving')).toBe(true);
      expect(lightbox()!.querySelector('img')).not.toBeNull();
    });
    await faded();
    expect(lightbox()).toBeNull();
    expect(document.activeElement).toBe(opened());
    // Opened again: beside the chat, not enlarged.
    await click(opened());
    await faded();
    expect(preview()).toBe(true);
    expect(lightbox()).toBeNull();
  });

  it('a picture that stops being one is not enlarged any more', async () => {
    await results_[1][1]();
    await faded();
    content = { kind: 'none', state: 'unreadable' } as ResultContent;
    await act(async () => listeners.forEach((l) => l({ type: 'result-changed', orgId: 'o1', threadId: 'tab:d', entryId: 'r', n: 1, state: 'ok' })));
    await faded();
    expect(lightbox()).toBeNull();
    content = { kind: 'picture', dataUrl: PNG, width: 40, height: 30, version: '2' };
    await act(async () => listeners.forEach((l) => l({ type: 'result-changed', orgId: 'o1', threadId: 'tab:d', entryId: 'r', n: 1, state: 'ok' })));
    await faded();
    expect(lightbox()).toBeNull();
  });

  it.each(ways.slice(2))('%s keeps its own X and no exit button', async (_name, open) => {
    await open();
    await faded();
    expect(buttons()).not.toContain(t('result.exitFull'));
    expect(buttons()).toContain(t('images.lightbox.close'));
    expect(q('.result-lightbox')).toBeNull();
  });
});
