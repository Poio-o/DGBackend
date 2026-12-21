import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env';
import { requestLogger } from './middleware/requestLogger';
import { errorHandler } from './middleware/error';
import healthRoutes from './modules/health/health.routes';
import authRoutes from './modules/auth/auth.routes';
import digimonRoutes from './modules/digimon/digimon.routes';
import raisingRoutes from './modules/raising/raising.routes';
import inventoryRoutes from './modules/inventory/inventory.routes';
import evolutionRoutes from './modules/evolution/evolution.routes';
import encyclopediaRoutes from './modules/encyclopedia/encyclopedia.routes';
import { shopRouter, userBalanceRouter } from './modules/shop/shop.routes';
import syncRoutes from './modules/sync/sync.routes';
import tradesRoutes from './modules/trades/trades.routes';
import incubatorRoutes from './modules/incubator/incubator.routes';
import friendsRoutes from './modules/friends/friends.routes';
import chatRoutes from './modules/chat/chat.routes';

const app = express();

app.use(
  helmet({
    contentSecurityPolicy: false,
  })
);
app.use(cors({ origin: env.CORS_ORIGIN }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(requestLogger);

app.get('/', (_req, res) => {
  res.json({
    status: 'ok',
    message: 'DGBackend API funcionando correctamente en Vercel',
    version: '1.0.0',
    endpoints: {
      health: `${env.API_PREFIX}/health`,
      auth: `${env.API_PREFIX}/auth`,
      digimons: `${env.API_PREFIX}/digimons`,
      inventory: `${env.API_PREFIX}/inventory`,
      shop: `${env.API_PREFIX}/shop`,
      balance: `${env.API_PREFIX}/users/balance`,
      sync: '/api/sync/walker',
      trades: `${env.API_PREFIX}/trades`,
      friends: `${env.API_PREFIX}/friends`,
      chat: `${env.API_PREFIX}/chat`,
    },
  });
});

app.get('/health', (_req, res) => res.json({ ok: true }));

app.use(env.API_PREFIX, healthRoutes);
app.use(`${env.API_PREFIX}/auth`, authRoutes);
app.use(`${env.API_PREFIX}/digimons`, digimonRoutes);
app.use(`${env.API_PREFIX}/digimons`, raisingRoutes);
app.use(`${env.API_PREFIX}/digimons`, evolutionRoutes);
app.use(`${env.API_PREFIX}/inventory`, inventoryRoutes);
app.use(`${env.API_PREFIX}/encyclopedia`, encyclopediaRoutes);
app.use(`${env.API_PREFIX}/shop`, shopRouter);
app.use(`${env.API_PREFIX}/users`, userBalanceRouter);
app.use(`${env.API_PREFIX}/sync`, syncRoutes);
app.use(`${env.API_PREFIX}/trades`, tradesRoutes);
app.use(`${env.API_PREFIX}/incubator`, incubatorRoutes);
app.use(`${env.API_PREFIX}/friends`, friendsRoutes);
app.use(`${env.API_PREFIX}/chat`, chatRoutes);

if (env.API_PREFIX !== '/api') {
  app.use('/api', healthRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/digimons', digimonRoutes);
  app.use('/api/digimons', raisingRoutes);
  app.use('/api/digimons', evolutionRoutes);
  app.use('/api/inventory', inventoryRoutes);
  app.use('/api/encyclopedia', encyclopediaRoutes);
  app.use('/api/shop', shopRouter);
  app.use('/api/users', userBalanceRouter);
  app.use('/api/sync', syncRoutes);
  app.use('/api/trades', tradesRoutes);
  app.use('/api/incubator', incubatorRoutes);
  app.use('/api/friends', friendsRoutes);
  app.use('/api/chat', chatRoutes);
}

app.use('/digimons', digimonRoutes);
app.use('/digimons', raisingRoutes);
app.use('/digimons', evolutionRoutes);
app.use('/inventory', inventoryRoutes);
app.use('/encyclopedia', encyclopediaRoutes);
app.use('/shop', shopRouter);
app.use('/users', userBalanceRouter);
app.use('/sync', syncRoutes);
app.use('/trades', tradesRoutes);
app.use('/incubator', incubatorRoutes);
app.use('/friends', friendsRoutes);
app.use('/chat', chatRoutes);

app.use((req, res) => {
  res.status(404).json({
    status: 'error',
    message: `Ruta no encontrada: ${req.method} ${req.path}`,
  });
});

app.use(errorHandler);

export default app;
