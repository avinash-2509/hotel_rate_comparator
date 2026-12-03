import { Context } from '@temporalio/activity';
import type {
  HotelRate,
  Supplier,
  SupplierActivities,
} from '../../shared/src/types.ts';

const defaultEndpoints: Record<Supplier, string> = {
  A: 'http://localhost:4000/supplierA/hotels',
  B: 'http://localhost:4000/supplierB/hotels',
};

function getEndpoint(supplier: Supplier): string {
  return (
    process.env[`SUPPLIER_${supplier}_URL`] ?? defaultEndpoints[supplier]
  );
}

function getBehavior(supplier: Supplier): string {
  return process.env[`SUPPLIER_${supplier}_BEHAVIOR`] ?? 'normal';
}

export const supplierActivities: SupplierActivities = {
  async fetchSupplierRates({ search, supplier }): Promise<HotelRate[]> {
    const url = new URL(getEndpoint(supplier));
    url.searchParams.set('city', search.city);
    url.searchParams.set('checkIn', search.checkIn);
    url.searchParams.set('checkOut', search.checkOut);
    url.searchParams.set('behavior', getBehavior(supplier));

    const response = await fetch(url, {
      signal: Context.current().cancellationSignal,
      headers: { accept: 'application/json' },
    });

    if (!response.ok) {
      throw new Error(`Supplier ${supplier} returned HTTP ${response.status}`);
    }

    const payload = (await response.json()) as { hotels?: HotelRate[] };
    if (!Array.isArray(payload.hotels)) {
      throw new Error(`Supplier ${supplier} returned an invalid payload`);
    }

    return payload.hotels;
  },
};
