import { Router } from 'express';

// Expose application metrics in Prometheus format.
export function createMetricsRouter({ registry }) {
  const router = Router();

  router.get('/metrics', async (_req, res) => {
    const output = await registry.metrics();

    res.setHeader(
      'Content-Type',
      registry.contentType
    );

    // Monitoring systems should receive current
    // metric values rather than cached responses.
    res.setHeader(
      'Cache-Control',
      'no-store'
    );

    return res.status(200).end(output);
  });

  return router;
}
