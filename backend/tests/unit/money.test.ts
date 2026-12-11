import { describe, expect, it } from 'vitest';
import { multiplyMoney, toMoneyDecimal, toMoneyNumber } from '../../src/utils/money';

describe('Money Decimal utilities', () => {
  it('performs exact decimal multiplication without IEEE-754 float drift', () => {
    const unit = toMoneyDecimal(19.99);
    const total = multiplyMoney(unit, 3);
    expect(total.toFixed(2)).toBe('59.97');
    expect(toMoneyNumber(total)).toBe(59.97);

    const tricky = multiplyMoney(0.1, 3);
    expect(tricky.toFixed(2)).toBe('0.30');
    expect(toMoneyNumber(tricky)).toBe(0.3);
  });
});
