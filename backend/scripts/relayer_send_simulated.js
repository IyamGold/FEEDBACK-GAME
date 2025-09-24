#!/usr/bin/env node

/**
 * Simulate relayer broadcasting moves to the blockchain
 * This script finds pending moves and simulates their on-chain confirmation
 */

const { PrismaClient } = require('@prisma/client');
const { config } = require('dotenv');

// Load environment variables
config();

const prisma = new PrismaClient();

async function simulateRelayerBroadcast() {
  console.log('🚀 Starting simulated relayer broadcast...\n');

  try {
    // Find pending moves
    const pendingMoves = await prisma.move.findMany({
      where: {
        isOnchain: false,
        onchainTxHash: null,
      },
      include: {
        game: true,
      },
      orderBy: { createdAt: 'asc' },
    });

    if (pendingMoves.length === 0) {
      console.log('✅ No pending moves found');
      return;
    }

    console.log(`📋 Found ${pendingMoves.length} pending moves to broadcast\n`);

    // Process each move
    for (const move of pendingMoves) {
      const gameInfo = `Game ${move.game.id.substring(0, 8)}...`;
      const moveInfo = `Move ${move.moveNumber}: "${move.moveCompressed}"`;
      const playerInfo = `Player ${move.playerAddress.substring(0, 8)}...`;

      console.log(`🔄 Broadcasting ${moveInfo} (${gameInfo}, ${playerInfo})`);

      // Simulate transaction hash
      const simulatedTxHash = `0x${Math.random().toString(16).substring(2, 66)}`;

      // Wait a bit to simulate network delay
      await new Promise(resolve => setTimeout(resolve, Math.random() * 1000 + 500));

      // Update move as confirmed
      await prisma.move.update({
        where: { id: move.id },
        data: {
          onchainTxHash: simulatedTxHash,
          isOnchain: true,
          updatedAt: new Date(),
        },
      });

      console.log(`✅ Confirmed with tx: ${simulatedTxHash.substring(0, 12)}...\n`);
    }

    console.log(`🎉 Successfully broadcast ${pendingMoves.length} moves to blockchain!`);

  } catch (error) {
    console.error('❌ Relayer simulation failed:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

// Run if called directly
if (require.main === module) {
  simulateRelayerBroadcast().then(() => {
    console.log('\n✨ Relayer simulation complete');
    process.exit(0);
  });
}

module.exports = { simulateRelayerBroadcast };