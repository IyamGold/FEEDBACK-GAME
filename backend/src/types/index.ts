export interface SignedMove {
  moveCompressed: string;  // e.g., "e2e4"
  signer: string;         // Wallet address
  signature: string;      // Hex signature
}

export interface CreateGameRequest {
  playerAAddress: string;
  playerBAddress: string;
}

export interface BindProfileRequest {
  walletAddress: string;
  xUsername: string;
  signature?: string;  // For future wallet signature verification
}

export interface GameResponse {
  id: string;
  contractGameId?: number;
  playerAAddress: string;
  playerBAddress: string;
  status: string;
  result?: string;
  currentTurn: string;
  moveCount: number;
  movesRoot?: string;
  moves?: MoveResponse[];
  createdAt: string;
  updatedAt: string;
}

export interface MoveResponse {
  id: string;
  gameId: string;
  playerAddress: string;
  moveNumber: number;
  moveCompressed: string;
  isOnchain: boolean;
  onchainTxHash?: string;
  createdAt: string;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}