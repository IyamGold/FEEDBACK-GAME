import { Router, Request, Response } from 'express';
import { CreateGameRequest, SignedMove, ApiResponse } from '../types';
import { GameService } from '../services/gameService';
import { RelayerService } from '../services/relayerService';

const router = Router();
const gameService = new GameService();
const relayerService = new RelayerService();

// POST /api/v1/game - Create new game
router.post('/', async (req: Request, res: Response) => {
  try {
    const createGameRequest: CreateGameRequest = req.body;

    const { playerAAddress, playerBAddress } = createGameRequest;

    if (!playerAAddress || !playerBAddress) {
      return res.status(400).json({
        success: false,
        error: 'playerAAddress and playerBAddress are required',
      } as ApiResponse);
    }

    const game = await gameService.createGame(createGameRequest);

    // Simulate game creation on blockchain (async)
    relayerService.simulateGameCreation(game.id).catch(error => {
      console.error('Failed to simulate game creation on-chain:', error);
    });

    res.status(201).json({
      success: true,
      message: 'Game created successfully',
      data: game,
    } as ApiResponse);

  } catch (error: any) {
    console.error('Game creation error:', error);
    res.status(400).json({
      success: false,
      error: error.message || 'Failed to create game',
    } as ApiResponse);
  }
});

// GET /api/v1/game/:id - Get game by ID
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const game = await gameService.getGame(id);

    if (!game) {
      return res.status(404).json({
        success: false,
        error: 'Game not found',
      } as ApiResponse);
    }

    res.json({
      success: true,
      data: game,
    } as ApiResponse);

  } catch (error: any) {
    console.error('Get game error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
    } as ApiResponse);
  }
});

// POST /api/v1/game/:id/move - Submit move
router.post('/:id/move', async (req: Request, res: Response) => {
  try {
    const gameId = req.params.id;
    const signedMove: SignedMove = req.body;

    const { moveCompressed, signer, signature } = signedMove;

    // Validate input
    if (!moveCompressed || !signer || !signature) {
      return res.status(400).json({
        success: false,
        error: 'moveCompressed, signer, and signature are required',
      } as ApiResponse);
    }

    const move = await gameService.submitMove(gameId, signedMove);

    // Simulate broadcasting to blockchain (async)
    relayerService.simulateBroadcastMove(move.id).catch(error => {
      console.error('Failed to simulate move broadcast:', error);
    });

    res.status(201).json({
      success: true,
      message: 'Move submitted successfully',
      data: move,
    } as ApiResponse);

  } catch (error: any) {
    console.error('Submit move error:', error);

    // Return appropriate status codes for different error types
    const status = error.message.includes('not found') ? 404 :
                  error.message.includes('Not your turn') ||
                  error.message.includes('Invalid signature') ||
                  error.message.includes('not in progress') ? 403 : 400;

    res.status(status).json({
      success: false,
      error: error.message || 'Failed to submit move',
    } as ApiResponse);
  }
});

// GET /api/v1/game/player/:address - Get games by player
router.get('/player/:address', async (req: Request, res: Response) => {
  try {
    const { address } = req.params;

    const games = await gameService.getGamesByPlayer(address);

    res.json({
      success: true,
      data: games,
    } as ApiResponse);

  } catch (error: any) {
    console.error('Get games by player error:', error);

    const status = error.message.includes('Invalid') ? 400 : 500;
    res.status(status).json({
      success: false,
      error: error.message || 'Failed to get games',
    } as ApiResponse);
  }
});

export default router;