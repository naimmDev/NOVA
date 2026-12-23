const http = require('http');
const env = require('./config/env');
const prisma = require('./config/prisma');
const app = require('./app');

const server = http.createServer(app);

server.listen(env.PORT, () => {
  console.log(`NOVA backend running on http://localhost:${env.PORT} (${env.NODE_ENV})`);
});

async function shutdown(signal) {
  console.log(`${signal} received, shutting down gracefully...`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
