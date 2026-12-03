import { ApplicationFailure } from '@temporalio/common';
import { proxyActivities } from '@temporalio/workflow';
import type {
  HotelRate,
  HotelSearchInput,
  HotelSearchResult,
  SupplierActivities,
} from '../../shared/src/types.ts';
import { selectCheapestRate } from './rateSelection.ts';

const { fetchSupplierRates } = proxyActivities<SupplierActivities>({
  startToCloseTimeout: '5 seconds',
  cancellationType: 'WAIT_CANCELLATION_COMPLETED',
  retry: {
    initialInterval: '250 milliseconds',
    backoffCoefficient: 2,
    maximumInterval: '2 seconds',
    maximumAttempts: 3,
  },
});

export async function hotelSearchWorkflow(
  search: HotelSearchInput,
): Promise<HotelSearchResult> {
  const settled = await Promise.allSettled([
    fetchSupplierRates({ search, supplier: 'A' }),
    fetchSupplierRates({ search, supplier: 'B' }),
  ]);

  const successfulResponses = settled.filter(
    (result): result is PromiseFulfilledResult<HotelRate[]> => result.status === 'fulfilled',
  );

  if (successfulResponses.length === 0) {
    throw ApplicationFailure.nonRetryable(
      'Both hotel suppliers failed',
      'SUPPLIERS_UNAVAILABLE',
    );
  }

  const hotel = selectCheapestRate(successfulResponses.flatMap((result) => result.value));
  if (!hotel) return { hotel: null, message: 'No hotels found' };

  return { hotel };
}
