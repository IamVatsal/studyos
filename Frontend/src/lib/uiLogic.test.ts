import { describe, expect, it } from 'vitest';
import {
  clientPointToConceptCanvas,
  formatQuizTimeLimit,
  splitSearchExcerpt,
} from './uiLogic.js';

describe('uiLogic', () => {
  it('scales CSS pixels into concept-map viewBox coordinates and clamps', () => {
    expect(
      clientPointToConceptCanvas(150, 100, { left: 50, top: 20, width: 270, height: 230 })
    ).toEqual({ x: 200, y: 160 });

    expect(
      clientPointToConceptCanvas(-500, 10000, { left: 0, top: 0, width: 270, height: 230 })
    ).toEqual({ x: 20, y: 440 });

    expect(
      clientPointToConceptCanvas(10, 10, { left: 0, top: 0, width: 0, height: 0 })
    ).toEqual({ x: 20, y: 20 });
  });

  it('formats quiz time limits from seconds', () => {
    expect(formatQuizTimeLimit(300)).toBe('5 Minutes');
    expect(formatQuizTimeLimit(60)).toBe('1 Minute');
    expect(formatQuizTimeLimit(45)).toBe('45 Seconds');
    expect(formatQuizTimeLimit(150)).toBe('2m 30s');
  });

  it('splits an excerpt around the first case-insensitive highlight', () => {
    expect(
      splitSearchExcerpt('A Deadlock occurs when processes wait', 'deadlock')
    ).toEqual(['A ', 'Deadlock', ' occurs when processes wait']);

    expect(splitSearchExcerpt('No match here', 'deadlock')).toEqual([
      'No match here',
      '',
      '',
    ]);
    expect(splitSearchExcerpt('Some text', '')).toEqual(['Some text', '', '']);
  });
});
