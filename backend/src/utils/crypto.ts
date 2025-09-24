import { ethers } from 'ethers';

export class SignatureVerifier {
  /**
   * Verify EIP-191 personal sign message
   * This is the most common wallet signature format
   */
  static verifyPersonalSign(
    message: string,
    signature: string,
    expectedSigner: string
  ): boolean {
    try {
      // Create personal sign message hash
      const messageHash = ethers.hashMessage(message);

      // Recover signer address from signature
      const recoveredAddress = ethers.recoverAddress(messageHash, signature);

      // Compare addresses (case insensitive)
      return recoveredAddress.toLowerCase() === expectedSigner.toLowerCase();
    } catch (error) {
      console.error('Signature verification failed:', error);
      return false;
    }
  }

  /**
   * Verify EIP-712 structured data signature (for future use)
   */
  static verifyEIP712(
    domain: any,
    types: any,
    value: any,
    signature: string,
    expectedSigner: string
  ): boolean {
    try {
      // Create EIP-712 typed data hash
      const digest = ethers.TypedDataEncoder.hash(domain, types, value);

      // Recover signer address
      const recoveredAddress = ethers.recoverAddress(digest, signature);

      return recoveredAddress.toLowerCase() === expectedSigner.toLowerCase();
    } catch (error) {
      console.error('EIP-712 signature verification failed:', error);
      return false;
    }
  }

  /**
   * Create a message to sign for a chess move
   * Format: "Chess move: {moveCompressed} for game {gameId} at {timestamp}"
   */
  static createMoveMessage(gameId: string, moveCompressed: string, timestamp?: number): string {
    const ts = timestamp || Math.floor(Date.now() / 1000);
    return `Chess move: ${moveCompressed} for game ${gameId} at ${ts}`;
  }

  /**
   * Verify a signed chess move
   */
  static verifyMoveSignature(
    gameId: string,
    moveCompressed: string,
    signature: string,
    expectedSigner: string,
    timestamp?: number
  ): boolean {
    const message = this.createMoveMessage(gameId, moveCompressed, timestamp);
    return this.verifyPersonalSign(message, signature, expectedSigner);
  }

  /**
   * Validate Ethereum address format
   */
  static isValidAddress(address: string): boolean {
    try {
      return ethers.isAddress(address);
    } catch {
      return false;
    }
  }

  /**
   * Normalize address to lowercase
   */
  static normalizeAddress(address: string): string {
    if (!this.isValidAddress(address)) {
      throw new Error('Invalid Ethereum address');
    }
    return address.toLowerCase();
  }
}