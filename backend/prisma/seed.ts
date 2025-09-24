import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Create test users
  const user1 = await prisma.user.upsert({
    where: { walletAddress: '0x742d35cc6bc5bff4e9fc3be69d34e1b0a8e58b42' },
    update: {},
    create: {
      walletAddress: '0x742d35cc6bc5bff4e9fc3be69d34e1b0a8e58b42',
      xUsername: 'chess_master_1',
      isVerified: true,
    },
  });

  const user2 = await prisma.user.upsert({
    where: { walletAddress: '0x8ba1f109551bd432803012645heff96e63b9f8' },
    update: {},
    create: {
      walletAddress: '0x8ba1f109551bd432803012645heff96e63b9f8',
      xUsername: 'crypto_chess_pro',
      isVerified: true,
    },
  });

  console.log('✅ Created test users:', { user1: user1.xUsername, user2: user2.xUsername });

  // Create test game
  const testGame = await prisma.game.create({
    data: {
      playerAAddress: user1.walletAddress,
      playerBAddress: user2.walletAddress,
      currentTurn: user1.walletAddress,
      contractGameId: 123,
      onchainTxHash: '0xabc123...',
    },
  });

  console.log('✅ Created test game:', testGame.id);

  // Create some test moves
  const move1 = await prisma.move.create({
    data: {
      gameId: testGame.id,
      playerAddress: user1.walletAddress,
      moveNumber: 1,
      moveCompressed: 'e2e4',
      signature: '0x123...',
      signer: user1.walletAddress,
      isOnchain: true,
      onchainTxHash: '0xmove1...',
    },
  });

  const move2 = await prisma.move.create({
    data: {
      gameId: testGame.id,
      playerAddress: user2.walletAddress,
      moveNumber: 2,
      moveCompressed: 'e7e5',
      signature: '0x456...',
      signer: user2.walletAddress,
      isOnchain: false, // Pending move for testing relayer
    },
  });

  console.log('✅ Created test moves:', [move1.moveCompressed, move2.moveCompressed]);

  // Create test leaderboard snapshot
  await prisma.leaderboardSnapshot.create({
    data: {
      walletAddress: user1.walletAddress,
      xUsername: user1.xUsername,
      inGameScore: 100,
      feedbackMindshare: 50,
      combinedScore: 150,
      rank: 1,
    },
  });

  console.log('✅ Created test leaderboard snapshot');

  console.log('🎉 Database seeded successfully!');
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error('❌ Seeding failed:', e);
    await prisma.$disconnect();
    process.exit(1);
  });