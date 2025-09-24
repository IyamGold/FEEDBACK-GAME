import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { BindProfileRequest, ApiResponse } from '../types';
import { SignatureVerifier } from '../utils/crypto';
import { DatabaseService } from '../services/database';

const router = Router();
const prisma = DatabaseService.getInstance().getClient();

// POST /api/v1/profile/bind
router.post('/bind', async (req: Request, res: Response) => {
  try {
    const { walletAddress, xUsername, signature }: BindProfileRequest = req.body;

    // Validate input
    if (!walletAddress || !xUsername) {
      return res.status(400).json({
        success: false,
        error: 'walletAddress and xUsername are required',
      } as ApiResponse);
    }

    // Validate wallet address format
    if (!SignatureVerifier.isValidAddress(walletAddress)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid wallet address format',
      } as ApiResponse);
    }

    // Validate username format (basic validation)
    if (!/^[a-zA-Z0-9_]+$/.test(xUsername) || xUsername.length > 50) {
      return res.status(400).json({
        success: false,
        error: 'Invalid X username format',
      } as ApiResponse);
    }

    const normalizedAddress = SignatureVerifier.normalizeAddress(walletAddress);

    // Check if wallet is already bound to a different username
    const existingUser = await prisma.user.findUnique({
      where: { walletAddress: normalizedAddress },
    });

    if (existingUser && existingUser.xUsername && existingUser.xUsername !== xUsername) {
      return res.status(409).json({
        success: false,
        error: 'Wallet already bound to a different username',
      } as ApiResponse);
    }

    // Check if username is already taken by another wallet
    const existingUsername = await prisma.user.findUnique({
      where: { xUsername },
    });

    if (existingUsername && existingUsername.walletAddress !== normalizedAddress) {
      return res.status(409).json({
        success: false,
        error: 'Username already taken by another wallet',
      } as ApiResponse);
    }

    // TODO: In the future, verify signature here
    // For now, we'll skip signature verification and just bind the profile

    // Upsert user
    const user = await prisma.user.upsert({
      where: { walletAddress: normalizedAddress },
      update: {
        xUsername,
        isVerified: false, // Set to true when signature verification is implemented
        updatedAt: new Date(),
      },
      create: {
        walletAddress: normalizedAddress,
        xUsername,
        isVerified: false,
      },
    });

    res.json({
      success: true,
      message: 'Profile bound successfully',
      data: {
        walletAddress: user.walletAddress,
        xUsername: user.xUsername,
        isVerified: user.isVerified,
      },
    } as ApiResponse);

  } catch (error) {
    console.error('Profile bind error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
    } as ApiResponse);
  }
});

// GET /api/v1/profile/:address
router.get('/:address', async (req: Request, res: Response) => {
  try {
    const { address } = req.params;

    if (!SignatureVerifier.isValidAddress(address)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid wallet address format',
      } as ApiResponse);
    }

    const normalizedAddress = SignatureVerifier.normalizeAddress(address);
    const user = await prisma.user.findUnique({
      where: { walletAddress: normalizedAddress },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'Profile not found',
      } as ApiResponse);
    }

    res.json({
      success: true,
      data: {
        walletAddress: user.walletAddress,
        xUsername: user.xUsername,
        isVerified: user.isVerified,
        createdAt: user.createdAt.toISOString(),
        updatedAt: user.updatedAt.toISOString(),
      },
    } as ApiResponse);

  } catch (error) {
    console.error('Profile get error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
    } as ApiResponse);
  }
});

export default router;