import { PrismaClient, Game, Move, GameStatus, GameResult } from '@prisma/client';
import { SignedMove, CreateGameRequest, GameResponse, MoveResponse } from '../types';
import { SignatureVerifier } from '../utils/crypto';
import { DatabaseService } from './database';

export class GameService {
  private prisma: PrismaClient;

  constructor() {
    this.prisma = DatabaseService.getInstance().getClient();
  }

  async createGame(request: CreateGameRequest): Promise<GameResponse> {
    const { playerAAddress, playerBAddress } = request;

    // Validate addresses
    if (!SignatureVerifier.isValidAddress(playerAAddress)) {
      throw new Error('Invalid playerA address');
    }
    if (!SignatureVerifier.isValidAddress(playerBAddress)) {
      throw new Error('Invalid playerB address');
    }
    if (playerAAddress.toLowerCase() === playerBAddress.toLowerCase()) {
      throw new Error('Players cannot be the same');
    }

    // Ensure users exist in database
    await this.ensureUserExists(playerAAddress);
    await this.ensureUserExists(playerBAddress);

    // Create game
    const game = await this.prisma.game.create({
      data: {
        playerAAddress: SignatureVerifier.normalizeAddress(playerAAddress),
        playerBAddress: SignatureVerifier.normalizeAddress(playerBAddress),
        currentTurn: SignatureVerifier.normalizeAddress(playerAAddress), // White goes first
        status: GameStatus.IN_PROGRESS,
      },
      include: {
        moves: {
          orderBy: { moveNumber: 'asc' },
        },
      },
    });

    return this.mapGameToResponse(game);
  }

  async submitMove(gameId: string, signedMove: SignedMove): Promise<MoveResponse> {
    const { moveCompressed, signer, signature } = signedMove;

    // Get game
    const game = await this.prisma.game.findUnique({
      where: { id: gameId },
      include: { moves: true },
    });

    if (!game) {
      throw new Error('Game not found');
    }

    if (game.status !== GameStatus.IN_PROGRESS) {
      throw new Error('Game is not in progress');
    }

    // Validate it's the correct player's turn
    const normalizedSigner = SignatureVerifier.normalizeAddress(signer);
    if (normalizedSigner !== game.currentTurn) {
      throw new Error('Not your turn');
    }

    // Validate move format (4-5 characters)
    if (moveCompressed.length < 4 || moveCompressed.length > 5) {
      throw new Error('Invalid move format');
    }

    // Verify signature
    const isValidSignature = SignatureVerifier.verifyMoveSignature(
      gameId,
      moveCompressed,
      signature,
      signer
    );

    if (!isValidSignature) {
      throw new Error('Invalid signature');
    }

    // Ensure user exists
    await this.ensureUserExists(signer);

    const nextMoveNumber = game.moveCount + 1;

    // Create move record
    const move = await this.prisma.move.create({
      data: {
        gameId,
        playerAddress: normalizedSigner,
        moveNumber: nextMoveNumber,
        moveCompressed,
        signature,
        signer: normalizedSigner,
        isOnchain: false, // Will be updated by relayer
        onchainTxHash: null, // Will be set by relayer
      },
    });

    // Update game state
    const nextTurn = normalizedSigner === game.playerAAddress ? game.playerBAddress : game.playerAAddress;

    await this.prisma.game.update({
      where: { id: gameId },
      data: {
        currentTurn: nextTurn,
        moveCount: nextMoveNumber,
        updatedAt: new Date(),
      },
    });

    return this.mapMoveToResponse(move);
  }

  async getGame(gameId: string): Promise<GameResponse | null> {
    const game = await this.prisma.game.findUnique({
      where: { id: gameId },
      include: {
        moves: {
          orderBy: { moveNumber: 'asc' },
        },
      },
    });

    if (!game) {
      return null;
    }

    return this.mapGameToResponse(game);
  }

  async getGamesByPlayer(playerAddress: string): Promise<GameResponse[]> {
    const normalizedAddress = SignatureVerifier.normalizeAddress(playerAddress);

    const games = await this.prisma.game.findMany({
      where: {
        OR: [
          { playerAAddress: normalizedAddress },
          { playerBAddress: normalizedAddress },
        ],
      },
      include: {
        moves: {
          orderBy: { moveNumber: 'asc' },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return games.map(game => this.mapGameToResponse(game));
  }

  private async ensureUserExists(walletAddress: string): Promise<void> {
    const normalizedAddress = SignatureVerifier.normalizeAddress(walletAddress);

    await this.prisma.user.upsert({
      where: { walletAddress: normalizedAddress },
      update: {},
      create: {
        walletAddress: normalizedAddress,
      },
    });
  }

  private mapGameToResponse(game: Game & { moves?: Move[] }): GameResponse {
    return {
      id: game.id,
      contractGameId: game.contractGameId || undefined,
      playerAAddress: game.playerAAddress,
      playerBAddress: game.playerBAddress,
      status: game.status,
      result: game.result || undefined,
      currentTurn: game.currentTurn,
      moveCount: game.moveCount,
      movesRoot: game.movesRoot || undefined,
      moves: game.moves?.map(move => this.mapMoveToResponse(move)),
      createdAt: game.createdAt.toISOString(),
      updatedAt: game.updatedAt.toISOString(),
    };
  }

  private mapMoveToResponse(move: Move): MoveResponse {
    return {
      id: move.id,
      gameId: move.gameId,
      playerAddress: move.playerAddress,
      moveNumber: move.moveNumber,
      moveCompressed: move.moveCompressed,
      isOnchain: move.isOnchain,
      onchainTxHash: move.onchainTxHash || undefined,
      createdAt: move.createdAt.toISOString(),
    };
  }
}