import type { HotelRate } from '../../shared/src/types.ts';

export function selectCheapestRate(rates: HotelRate[]): HotelRate | null {
  if (rates.length === 0) return null;

  return [...rates].sort((left, right) => {
    if (left.price !== right.price) return left.price - right.price;
    if (left.supplier !== right.supplier) return left.supplier === 'A' ? -1 : 1;
    return left.hotelId.localeCompare(right.hotelId);
  })[0] ?? null;
}
