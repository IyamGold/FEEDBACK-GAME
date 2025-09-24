const { PrismaClient } = require('@prisma/client');
const { execSync } = require('child_process');

async function initDatabase() {
  console.log('🔄 Initializing database...');

  try {
    // Force create the database with raw SQL
    const prisma = new PrismaClient();

    console.log('📋 Creating tables...');

    // Create tables manually to avoid migration issues
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "users" (
        "id" TEXT PRIMARY KEY,
        "walletAddress" TEXT UNIQUE NOT NULL,
        "xUsername" TEXT UNIQUE,
        "isVerified" BOOLEAN DEFAULT FALSE,
        "createdAt" DATETIME DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "games" (
        "id" TEXT PRIMARY KEY,
        "contractGameId" INTEGER,
        "playerAAddress" TEXT NOT NULL,
        "playerBAddress" TEXT NOT NULL,
        "status" TEXT DEFAULT 'IN_PROGRESS',
        "result" TEXT,
        "currentTurn" TEXT NOT NULL,
        "moveCount" INTEGER DEFAULT 0,
        "movesRoot" TEXT,
        "onchainTxHash" TEXT,
        "createdAt" DATETIME DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY ("playerAAddress") REFERENCES "users"("walletAddress"),
        FOREIGN KEY ("playerBAddress") REFERENCES "users"("walletAddress")
      );
    `);

    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "moves" (
        "id" TEXT PRIMARY KEY,
        "gameId" TEXT NOT NULL,
        "playerAddress" TEXT NOT NULL,
        "moveNumber" INTEGER NOT NULL,
        "moveCompressed" TEXT NOT NULL,
        "signature" TEXT NOT NULL,
        "signer" TEXT NOT NULL,
        "onchainTxHash" TEXT,
        "isOnchain" BOOLEAN DEFAULT FALSE,
        "createdAt" DATETIME DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY ("gameId") REFERENCES "games"("id"),
        FOREIGN KEY ("playerAddress") REFERENCES "users"("walletAddress"),
        UNIQUE("gameId", "moveNumber")
      );
    `);

    console.log('✅ Tables created successfully');

    // Test the connection
    const userCount = await prisma.user.count();
    console.log(`📊 Database initialized with ${userCount} users`);

    await prisma.$disconnect();
    console.log('🎉 Database initialization complete!');

    return true;
  } catch (error) {
    console.error('❌ Database initialization failed:', error);
    return false;
  }
}

if (require.main === module) {
  initDatabase().then(success => {
    process.exit(success ? 0 : 1);
  });
}

module.exports = { initDatabase };