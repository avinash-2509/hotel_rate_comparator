import type { HotelRate } from '../../packages/shared/src/types.ts';
import { selectCheapestRate } from '../../packages/workflows/src/rateSelection.ts';

const rate = (supplier: 'A' | 'B', price: number, hotelId = `${supplier}-1`): HotelRate => ({
  hotelId,
  name: `Hotel ${hotelId}`,
  price,
  currency: 'USD',
  supplier,
});

describe('selectCheapestRate', () => {
  it('returns the cheapest rate', () => {
    expect(selectCheapestRate([rate('A', 220), rate('B', 180)]))
      .toMatchObject({ supplier: 'B', price: 180 });
  });

  it('prefers Supplier A when rates are equal', () => {
    expect(selectCheapestRate([rate('B', 180), rate('A', 180)]))
      .toMatchObject({ supplier: 'A' });
  });

  it('returns null for an empty result set', () => {
    expect(selectCheapestRate([])).toBeNull();
  });
});
