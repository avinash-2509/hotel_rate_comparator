import 'dotenv/config';
import { fileURLToPath } from 'node:url';
import { NativeConnection, Worker } from '@temporalio/worker';
import { supplierActivities } from '../../../packages/activities/src/supplierActivities.ts';

const address = process.env.TEMPORAL_ADDRESS ?? 'localhost:7233';
const namespace = process.env.TEMPORAL_NAMESPACE ?? 'default';
const taskQueue = process.env.TEMPORAL_TASK_QUEUE ?? 'hotel-rate-comparator';

async function run(): Promise<void> {
  const connection = await NativeConnection.connect({ address });
  const worker = await Worker.create({
    connection,
    namespace,
    taskQueue,
    workflowsPath: fileURLToPath(
      new URL('../../../packages/workflows/src/hotelSearch.workflow.ts', import.meta.url),
    ),
    activities: supplierActivities,
  });

  console.log(`Temporal worker listening on task queue "${taskQueue}"`);
  await worker.run();
}

run().catch((error) => {
  console.error('Worker failed to start', error);
  process.exitCode = 1;
});
