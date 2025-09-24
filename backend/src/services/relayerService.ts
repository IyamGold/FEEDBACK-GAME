import { PrismaClient } from '@prisma/client';
import { DatabaseService } from './database';

export class RelayerService {
  private prisma: PrismaClient;

  constructor() {
    this.prisma = DatabaseService.getInstance().getClient();
  }

  /**
   * Simulate broadcasting a move to the blockchain
   * For now, this just marks the move as pending with no actual on-chain transaction
   */
  async simulateBroadcastMove(moveId: string): Promise<void> {
    const move = await this.prisma.move.findUnique({
      where: { id: moveId },
    });

    if (!move) {
      throw new Error('Move not found');
    }

    if (move.isOnchain) {
      throw new Error('Move already on-chain');
    }

    // Simulate the broadcasting process
    console.log(`🔄 Simulating broadcast of move ${moveId}: "${move.moveCompressed}"`);

    // For now, just log and mark as pending (onchainTxHash = null, isOnchain = false)
    // In the future, this would actually call the smart contract

    await this.prisma.move.update({
      where: { id: moveId },
      data: {
        // Keep onchainTxHash as null to indicate pending
        // isOnchain remains false
        updatedAt: new Date(),
      },
    });

    console.log(`✅ Move ${moveId} queued for blockchain submission`);
  }

  /**
   * Simulate successful on-chain confirmation
   * This would normally be called by a blockchain event listener
   */
  async simulateOnchainConfirmation(moveId: string, txHash: string): Promise<void> {
    const move = await this.prisma.move.findUnique({
      where: { id: moveId },
    });

    if (!move) {
      throw new Error('Move not found');
    }

    await this.prisma.move.update({
      where: { id: moveId },
      data: {
        onchainTxHash: txHash,
        isOnchain: true,
        updatedAt: new Date(),
      },
    });

    console.log(`✅ Move ${moveId} confirmed on-chain with tx: ${txHash}`);
  }

  /**
   * Get pending moves that need to be broadcast
   */
  async getPendingMoves(): Promise<any[]> {
    return await this.prisma.move.findMany({
      where: {
        isOnchain: false,
        onchainTxHash: null,
      },
      include: {
        game: true,
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  /**
   * Simulate game creation on-chain
   */
  async simulateGameCreation(gameId: string): Promise<void> {
    const game = await this.prisma.game.findUnique({
      where: { id: gameId },
    });

    if (!game) {
      throw new Error('Game not found');
    }

    if (game.contractGameId !== null) {
      throw new Error('Game already created on-chain');
    }

    // Simulate creating the game on-chain
    const simulatedContractGameId = Math.floor(Math.random() * 1000000);
    const simulatedTxHash = `0x${Math.random().toString(16).substring(2, 66)}`;

    await this.prisma.game.update({
      where: { id: gameId },
      data: {
        contractGameId: simulatedContractGameId,
        onchainTxHash: simulatedTxHash,
        updatedAt: new Date(),
      },
    });

    console.log(`✅ Game ${gameId} created on-chain with contract ID: ${simulatedContractGameId}`);
  }
}