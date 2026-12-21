import { describe, expect, it } from 'vitest';
import { asCalc, calcProblem, DEFAULT_CALC, simScores } from './priorityCalc';

describe('priority numbers', () => {
  it('reads nothing saved, or anything odd, as the defaults', () => {
    expect(asCalc(null)).toEqual(DEFAULT_CALC);
    expect(asCalc({ tier: [1, 1, 1, 1, 1], heal: 'x' })).toEqual(DEFAULT_CALC);
    expect(asCalc({ roleLines: 'yes' }).roleLines).toBe(false);
    expect(asCalc({ roleLines: true }).roleLines).toBe(true);
  });

  it('only lets shares that add to 100 save', () => {
    expect(calcProblem(DEFAULT_CALC)).toBeNull();
    expect(calcProblem({ ...DEFAULT_CALC, sim: { on: true, share: 10 } })).toMatch('110%');
    expect(calcProblem({ ...DEFAULT_CALC, perf: { on: true, share: -10 }, attend: { on: true, share: 110 } })).toMatch(
      'whole number'
    );
    expect(
      calcProblem({ ...DEFAULT_CALC, perf: { on: true, share: 49.5 }, attend: { on: true, share: 50.5 } })
    ).toMatch('whole number');
    expect(calcProblem({ ...DEFAULT_CALC, tank: 3 })).toMatch('between 0 and 2');
  });

  it('sends each up-to-date gain and leaves out raiders with none', () => {
    expect(
      simScores(
        new Map([
          [1, 2],
          [2, 4],
          [3, null]
        ])
      )
    ).toEqual({ 1: 2, 2: 4 });
  });
});
