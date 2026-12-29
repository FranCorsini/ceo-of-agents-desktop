import { describe, expect, it } from 'vitest';
import { parseTodo, parseWaiting, sinceParts } from '../../src/main/hq/parse';
import type { WaitingItem } from '../../src/shared/types';

const state = `## Waiting on the CEO
- ACME-D12 [normal] {decide}: **Second rotation**: decide whether Payments gets one (due 2027-Q1) (since 2027-01-08; stream oncall-load)
- ACME-A14 [low] {ok}: **Pager export**: approve a monthly export (due 2027-01) (since 2027-01-08; by engineering; stream oncall-load)
- ACME-A15 [low] {ok}: **Order**: stream before owner (since 2027-01-09; stream vendors; by cos)
- ACME-A16 [low] {ok}: **Unknown part**: a part the app does not know (due 2027-02) (since 2027-01-10; by engineering; topic something)
- ACME-A17 [low] {ok}: **Bad slug**: not a valid slug (since 2027-01-11; stream On Call)
- ACME-A18 [low] {ok}: **Two streams**: the first one wins (since 2027-01-12; stream first; stream second)
- ACME-A19 [low] {ok}: **Free text**: mentions stream oncall-load in the text (since 2027-01-13)

## Next
`;

const todo = `## Open
- ACME-T3 [normal]: **Book the offsite**: pick a venue. Status: two quotes in (due 2027-02) (since 2027-01-05; stream team-offsite)
- ACME-T4: **Plain task** (since 2027-01-06)

## Done
`;

const items = (md: string, parse: (s: string) => ReturnType<typeof parseWaiting>) =>
  parse(md).filter((i): i is WaitingItem => !('unparsed' in i));

describe('stream part of the since marker', () => {
  const waiting = items(state, parseWaiting);
  const by = (code: string) => waiting.find((i) => i.code === code)!;

  it('reads the stream of a D item and keeps due, since and text', () => {
    expect(by('ACME-D12')).toMatchObject({ stream: 'oncall-load', due: '2027-Q1', since: '2027-01-08', text: 'decide whether Payments gets one' });
  });
  it('reads owner and stream together, in either order', () => {
    expect(by('ACME-A14')).toMatchObject({ owner: 'engineering', stream: 'oncall-load', due: '2027-01', text: 'approve a monthly export' });
    expect(by('ACME-A15')).toMatchObject({ owner: 'cos', stream: 'vendors', text: 'stream before owner' });
  });
  it('ignores a part it does not know without losing the dates or the owner', () => {
    expect(by('ACME-A16')).toMatchObject({ owner: 'engineering', due: '2027-02', since: '2027-01-10', text: 'a part the app does not know' });
    expect('stream' in by('ACME-A16')).toBe(false);
  });
  it('ignores an invalid slug and keeps the dates', () => {
    expect(by('ACME-A17')).toMatchObject({ since: '2027-01-11', text: 'not a valid slug' });
    expect('stream' in by('ACME-A17')).toBe(false);
  });
  it('takes the first stream when a line names two', () => {
    expect(by('ACME-A18').stream).toBe('first');
  });
  it('never reads a stream from free text', () => {
    expect('stream' in by('ACME-A19')).toBe(false);
  });
  it('reads the stream of a T item in todo.md', () => {
    const t = items(todo, parseTodo);
    expect(t[0]).toMatchObject({ code: 'ACME-T3', stream: 'team-offsite', status: 'two quotes in', due: '2027-02', since: '2027-01-05' });
    expect('stream' in t[1]).toBe(false);
  });
});

describe('sinceParts', () => {
  it('reads nothing from an empty rest', () => {
    expect(sinceParts(undefined)).toEqual({ owner: null, stream: null });
    expect(sinceParts('')).toEqual({ owner: null, stream: null });
  });
  it('keeps the first owner and ignores an empty one', () => {
    expect(sinceParts('; by ; by legal')).toEqual({ owner: 'legal', stream: null });
    expect(sinceParts('; by engineering; by legal')).toEqual({ owner: 'engineering', stream: null });
  });
  it('accepts a slug of 60 characters and refuses 61', () => {
    const ok = 'a'.repeat(60);
    expect(sinceParts(`; stream ${ok}`).stream).toBe(ok);
    expect(sinceParts(`; stream ${ok}b`).stream).toBeNull();
  });
  it('refuses a slug with a leading or trailing dash', () => {
    expect(sinceParts('; stream -a').stream).toBeNull();
    expect(sinceParts('; stream a-').stream).toBeNull();
  });
});
