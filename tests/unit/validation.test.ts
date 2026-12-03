import { validateSearchInput } from '../../apps/api/src/validation.ts';

describe('validateSearchInput', () => {
  it('accepts a valid search and trims the city', () => {
    expect(validateSearchInput({ city: '  Goa  ', checkIn: '2027-01-10', checkOut: '2027-01-12' }))
      .toEqual({ success: true, data: { city: 'Goa', checkIn: '2027-01-10', checkOut: '2027-01-12' } });
  });

  it('rejects an invalid date range', () => {
    const result = validateSearchInput({ city: 'Goa', checkIn: '2027-01-12', checkOut: '2027-01-10' });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.errors.checkOut).toContain('later');
  });

  it('rejects a missing city', () => {
    expect(validateSearchInput({ city: '', checkIn: '2027-01-10', checkOut: '2027-01-12' }).success)
      .toBe(false);
  });
});
