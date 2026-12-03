import { fileURLToPath } from 'node:url';
import { ApplicationFailure } from '@temporalio/common';
import { TestWorkflowEnvironment } from '@temporalio/testing';
import { Worker } from '@temporalio/worker';
import type {
  HotelRate,
  SupplierActivities,
} from '../../packages/shared/src/types.ts';

const taskQueue = 'hotel-search-tests';
let environment: TestWorkflowEnvironment;
let worker: Worker;
let workerRun: Promise<void>;
let retryAttempts = 0;

const makeRate = (supplier: 'A' | 'B', price: number): HotelRate => ({
  hotelId: `${supplier}-${price}`,
  name: `Supplier ${supplier} Hotel`,
  price,
  currency: 'USD',
  supplier,
});

const activities: SupplierActivities = {
  async fetchSupplierRates({ search, supplier }) {
    switch (search.city) {
      case 'a-cheaper':
        return [makeRate(supplier, supplier === 'A' ? 100 : 120)];
      case 'b-cheaper':
        return [makeRate(supplier, supplier === 'B' ? 90 : 130)];
      case 'a-fails':
        if (supplier === 'A') throw ApplicationFailure.retryable('A failed', 'UPSTREAM');
        return [makeRate('B', 125)];
      case 'empty':
        return [];
      case 'both-fail':
        throw ApplicationFailure.retryable('Failed', 'UPSTREAM');
      case 'retry':
        if (supplier === 'A' && ++retryAttempts < 3) {
          throw ApplicationFailure.retryable('Transient', 'UPSTREAM');
        }
        return [makeRate(supplier, supplier === 'A' ? 80 : 100)];
      default:
        return [makeRate(supplier, 100)];
    }
  },
};

beforeAll(async () => {
  environment = await TestWorkflowEnvironment.createTimeSkipping({
    server: { startupTimeout: '30 seconds' },
  });
  worker = await Worker.create({
    connection: environment.nativeConnection,
    taskQueue,
    workflowsPath: fileURLToPath(
      new URL('../../packages/workflows/src/hotelSearch.workflow.ts', import.meta.url),
    ),
    activities,
  });
  workerRun = worker.run();
});

afterAll(async () => {
  worker?.shutdown();
  await workerRun;
  await environment?.teardown();
});

async function execute(city: string) {
  return environment.client.workflow.execute('hotelSearchWorkflow', {
    taskQueue,
    workflowId: `test-${city}-${crypto.randomUUID()}`,
    args: [{ city, checkIn: '2027-01-10', checkOut: '2027-01-12' }],
  });
}

describe('hotelSearchWorkflow', () => {
  it('returns Supplier A when A is cheaper', async () => {
    await expect(execute('a-cheaper')).resolves.toMatchObject({ hotel: { supplier: 'A', price: 100 } });
  });

  it('returns Supplier B when B is cheaper', async () => {
    await expect(execute('b-cheaper')).resolves.toMatchObject({ hotel: { supplier: 'B', price: 90 } });
  });

  it('uses the available supplier when one fails', async () => {
    await expect(execute('a-fails')).resolves.toMatchObject({ hotel: { supplier: 'B' } });
  });

  it('returns a clear no-results response when both suppliers are empty', async () => {
    await expect(execute('empty')).resolves.toEqual({ hotel: null, message: 'No hotels found' });
  });

  it('fails when both suppliers fail', async () => {
    await expect(execute('both-fail')).rejects.toMatchObject({
      cause: { message: 'Both hotel suppliers failed', type: 'SUPPLIERS_UNAVAILABLE' },
    });
  });

  it('succeeds when a supplier recovers within the retry policy', async () => {
    retryAttempts = 0;
    await expect(execute('retry')).resolves.toMatchObject({ hotel: { supplier: 'A', price: 80 } });
    expect(retryAttempts).toBe(3);
  });
});
