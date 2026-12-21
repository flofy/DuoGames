import { describe, expect, it } from 'vitest';
import { eliminationTitle } from './loveLetter.js';

describe('Love Letter elimination wording', () => {
  it('addresses the local player directly', () => {
    expect(eliminationTitle('Toi')).toBe('Tu es éliminé');
  });

  it('keeps named opponents in the third person', () => {
    expect(eliminationTitle('Alice')).toBe('Alice est éliminé');
  });
});
