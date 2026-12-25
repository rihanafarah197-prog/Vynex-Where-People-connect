import cluster from 'node:cluster';
import os from 'node:os';

const workerCount = Math.max(
  1,
  Number(process.env.WEB_CONCURRENCY) || Math.min(os.cpus().length || 1, 8)
);

if (cluster.isPrimary) {
  console.log(`VYNEX primary ${process.pid} starting ${workerCount} worker(s)…`);

  for (let i = 0; i < workerCount; i++) {
    cluster.fork();
  }

  let shuttingDown = false;

  const stopAll = (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`Primary received ${signal}, forwarding to workers…`);
    for (const worker of Object.values(cluster.workers)) {
      if (worker?.isConnected()) worker.process.kill(signal);
    }
  };

  process.on('SIGTERM', () => stopAll('SIGTERM'));
  process.on('SIGINT', () => stopAll('SIGINT'));

  cluster.on('exit', (worker, code, signal) => {
    if (shuttingDown) return;
    console.warn(`Worker ${worker.process.pid} exited (code=${code}, signal=${signal}). Restarting…`);
    cluster.fork();
  });
} else {
  await import('./server.js');
}
