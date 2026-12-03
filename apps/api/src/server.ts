import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { Client, Connection } from '@temporalio/client';
import cors from 'cors';
import express, { type Request, type Response } from 'express';
import type { HotelRate, Supplier } from '../../../packages/shared/src/types.ts';
import { validateSearchInput } from './validation.ts';

const app = express();
const port = Number(process.env.API_PORT ?? 4000);
const taskQueue = process.env.TEMPORAL_TASK_QUEUE ?? 'hotel-rate-comparator';
const namespace = process.env.TEMPORAL_NAMESPACE ?? 'default';
const flakyAttempts = new Map<string, number>();

app.use(cors());
app.use(express.json({ limit: '100kb' }));

const delay = (milliseconds: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

function cityLabel(city: string): string {
  return city
    .trim()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

function ratesFor(supplier: Supplier, city: string): HotelRate[] {
  const label = cityLabel(city || 'Your City');
  return supplier === 'A'
    ? [
        { hotelId: 'A-101', name: `${label} Garden Hotel`, price: 168, currency: 'USD', supplier },
        { hotelId: 'A-202', name: `${label} Central Suites`, price: 219, currency: 'USD', supplier },
      ]
    : [
        { hotelId: 'B-301', name: `${label} Riverside Inn`, price: 184, currency: 'USD', supplier },
        { hotelId: 'B-404', name: `${label} Grand`, price: 235, currency: 'USD', supplier },
      ];
}

async function mockSupplier(req: Request, res: Response, supplier: Supplier): Promise<void> {
  const city = typeof req.query.city === 'string' ? req.query.city : '';
  const behavior = typeof req.query.behavior === 'string' ? req.query.behavior : 'normal';
  const key = `${supplier}:${city}:${behavior}`;

  if (behavior === 'slow') await delay(2_500);
  if (behavior === 'timeout') await delay(6_500);
  if (behavior === 'error') {
    res.status(503).json({ error: `Supplier ${supplier} is unavailable` });
    return;
  }
  if (behavior === 'flaky') {
    const attempts = (flakyAttempts.get(key) ?? 0) + 1;
    flakyAttempts.set(key, attempts);
    if (attempts <= 2) {
      res.status(503).json({ error: `Supplier ${supplier} transient failure`, attempt: attempts });
      return;
    }
  }
  if (behavior === 'empty') {
    res.json({ hotels: [] });
    return;
  }

  res.json({ hotels: ratesFor(supplier, city) });
}

app.get('/supplierA/hotels', (req, res) => void mockSupplier(req, res, 'A'));
app.get('/supplierB/hotels', (req, res) => void mockSupplier(req, res, 'B'));

let clientPromise: Promise<Client> | undefined;
function getTemporalClient(): Promise<Client> {
  clientPromise ??= Connection.connect({
    address: process.env.TEMPORAL_ADDRESS ?? 'localhost:7233',
  }).then((connection) => new Client({ connection, namespace }));
  return clientPromise;
}

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'hotel-rate-comparator-api' });
});

app.post('/api/search-hotels', async (req, res) => {
  const validation = validateSearchInput(req.body);
  if (!validation.success) {
    res.status(400).json({ error: 'Invalid search request', fields: validation.errors });
    return;
  }

  try {
    const client = await getTemporalClient();
    const handle = await client.workflow.start('hotelSearchWorkflow', {
      taskQueue,
      workflowId: `hotel-search-${Date.now()}-${randomUUID()}`,
      args: [validation.data],
    });

    const cancelIfDisconnected = () => {
      if (!res.writableEnded) void handle.cancel().catch(() => undefined);
    };
    req.once('aborted', cancelIfDisconnected);
    res.once('close', cancelIfDisconnected);

    const result = await handle.result();
    res.status(200).json(result);
  } catch (error) {
    const failureType = (error as { cause?: { type?: string } }).cause?.type;
    if (failureType === 'SUPPLIERS_UNAVAILABLE') {
      res.status(502).json({ error: 'Unable to retrieve hotel rates' });
      return;
    }

    console.error('Hotel search failed', error);
    res.status(503).json({
      error: 'Hotel search is temporarily unavailable',
      hint: 'Confirm that Temporal and the worker are running.',
    });
  }
});

app.listen(port, () => {
  console.log(`API and mock suppliers listening at http://localhost:${port}`);
});
