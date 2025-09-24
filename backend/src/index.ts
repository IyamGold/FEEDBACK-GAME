import express from 'express';
import { config } from 'dotenv';
import { DatabaseService } from './services/database';
import profileRoutes from './routes/profile';
import gameRoutes from './routes/game';
import { ApiResponse } from './types';

// Load environment variables
config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(express.json());

// CORS middleware
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.sendStatus(200);
  } else {
    next();
  }
});

// Request logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Health check endpoint
app.get('/health', async (req, res) => {
  try {
    const dbHealth = await DatabaseService.getInstance().healthCheck();

    res.json({
      success: true,
      data: {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        database: dbHealth ? 'connected' : 'disconnected',
        version: '1.0.0',
      },
    } as ApiResponse);
  } catch (error) {
    res.status(503).json({
      success: false,
      error: 'Service unavailable',
      data: {
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
      },
    } as ApiResponse);
  }
});

// API Routes
app.use('/api/v1/profile', profileRoutes);
app.use('/api/v1/game', gameRoutes);

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Chess Backend API v1.0.0',
    data: {
      endpoints: [
        'GET /health - Health check',
        'POST /api/v1/profile/bind - Bind wallet to X username',
        'GET /api/v1/profile/:address - Get profile by wallet address',
        'POST /api/v1/game - Create new game',
        'GET /api/v1/game/:id - Get game by ID',
        'POST /api/v1/game/:id/move - Submit signed move',
        'GET /api/v1/game/player/:address - Get games by player',
      ],
    },
  } as ApiResponse);
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Endpoint not found',
  } as ApiResponse);
});

// Global error handler
app.use((error: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled error:', error);
  res.status(500).json({
    success: false,
    error: 'Internal server error',
  } as ApiResponse);
});

// Graceful shutdown
const gracefulShutdown = async () => {
  console.log('\n🛑 Received shutdown signal, closing server...');

  try {
    await DatabaseService.getInstance().disconnect();
    process.exit(0);
  } catch (error) {
    console.error('Error during shutdown:', error);
    process.exit(1);
  }
};

process.on('SIGINT', gracefulShutdown);
process.on('SIGTERM', gracefulShutdown);

// Start server
async function startServer() {
  try {
    // Connect to database
    await DatabaseService.getInstance().connect();

    // Start HTTP server
    app.listen(PORT, () => {
      console.log(`🚀 Chess Backend Server running on port ${PORT}`);
      console.log(`📝 API Documentation available at http://localhost:${PORT}/`);
      console.log(`🏥 Health check: http://localhost:${PORT}/health`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

export default app;