/**
 * Integration tests for the chess backend API
 * Tests signed move submission and signature verification
 */

const { ethers } = require('ethers');
const fetch = require('node-fetch');

const BASE_URL = 'http://localhost:3001';

// Test wallet (DO NOT use in production - private key exposed!)
const TEST_PRIVATE_KEY = '0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d';
const wallet = new ethers.Wallet(TEST_PRIVATE_KEY);

console.log('Test wallet address:', wallet.address);

async function waitForServer() {
  console.log('⏳ Waiting for server to be ready...');
  for (let i = 0; i < 30; i++) {
    try {
      const response = await fetch(`${BASE_URL}/health`);
      if (response.ok) {
        console.log('✅ Server is ready');
        return;
      }
    } catch (error) {
      // Server not ready yet
    }
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  throw new Error('Server failed to start within 30 seconds');
}

async function testCreateGame() {
  console.log('\n📋 Test 1: Create Game');

  const playerA = wallet.address;
  const playerB = '0x8ba1f109551bd432803012645heff96e63b9f8';

  const response = await fetch(`${BASE_URL}/api/v1/game`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      playerAAddress: playerA,
      playerBAddress: playerB,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(`Game creation failed: ${data.error}`);
  }

  console.log('✅ Game created successfully');
  console.log('  Game ID:', data.data.id);
  console.log('  Player A:', data.data.playerAAddress);
  console.log('  Player B:', data.data.playerBAddress);
  console.log('  Current turn:', data.data.currentTurn);
  console.log('  Status:', data.data.status);

  return data.data;
}

async function testSignedMove(game) {
  console.log('\n✍️ Test 2: Submit Signed Move');

  const gameId = game.id;
  const moveCompressed = 'e2e4';

  // Create message to sign
  const timestamp = Math.floor(Date.now() / 1000);
  const message = `Chess move: ${moveCompressed} for game ${gameId} at ${timestamp}`;

  console.log('  Message to sign:', message);

  // Sign the message
  const signature = await wallet.signMessage(message);
  console.log('  Signature:', signature.substring(0, 20) + '...');

  // Submit the move
  const response = await fetch(`${BASE_URL}/api/v1/game/${gameId}/move`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      moveCompressed,
      signer: wallet.address,
      signature,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(`Move submission failed: ${data.error}`);
  }

  console.log('✅ Move submitted successfully');
  console.log('  Move ID:', data.data.id);
  console.log('  Move:', data.data.moveCompressed);
  console.log('  Player:', data.data.playerAddress);
  console.log('  Move number:', data.data.moveNumber);
  console.log('  On-chain status:', data.data.isOnchain);

  return data.data;
}

async function testGetGame(gameId) {
  console.log('\n🔍 Test 3: Get Game');

  const response = await fetch(`${BASE_URL}/api/v1/game/${gameId}`);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(`Get game failed: ${data.error}`);
  }

  console.log('✅ Game retrieved successfully');
  console.log('  Game ID:', data.data.id);
  console.log('  Move count:', data.data.moveCount);
  console.log('  Current turn:', data.data.currentTurn);
  console.log('  Number of moves:', data.data.moves?.length || 0);

  if (data.data.moves && data.data.moves.length > 0) {
    console.log('  Latest move:', data.data.moves[data.data.moves.length - 1].moveCompressed);
  }

  return data.data;
}

async function testInvalidSignature(gameId) {
  console.log('\n❌ Test 4: Invalid Signature (should fail)');

  const moveCompressed = 'e7e5';
  const invalidSignature = '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef12';

  const response = await fetch(`${BASE_URL}/api/v1/game/${gameId}/move`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      moveCompressed,
      signer: wallet.address,
      signature: invalidSignature,
    }),
  });

  const data = await response.json();

  if (response.ok) {
    throw new Error('Expected invalid signature to be rejected, but it was accepted');
  }

  console.log('✅ Invalid signature correctly rejected');
  console.log('  Error:', data.error);
}

async function testProfileBinding() {
  console.log('\n👤 Test 5: Profile Binding');

  const response = await fetch(`${BASE_URL}/api/v1/profile/bind`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      walletAddress: wallet.address,
      xUsername: 'test_chess_player',
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(`Profile binding failed: ${data.error}`);
  }

  console.log('✅ Profile bound successfully');
  console.log('  Wallet:', data.data.walletAddress);
  console.log('  Username:', data.data.xUsername);
  console.log('  Verified:', data.data.isVerified);
}

async function runIntegrationTests() {
  console.log('🧪 Starting Chess Backend Integration Tests');
  console.log('='.repeat(50));

  try {
    await waitForServer();

    // Test profile binding
    await testProfileBinding();

    // Test game creation
    const game = await testCreateGame();

    // Test signed move submission
    const move = await testSignedMove(game);

    // Test game retrieval
    await testGetGame(game.id);

    // Test invalid signature rejection
    await testInvalidSignature(game.id);

    console.log('\n🎉 All integration tests passed!');
    console.log('✅ Game creation working');
    console.log('✅ Signature verification working');
    console.log('✅ Move submission working');
    console.log('✅ Invalid signatures rejected');
    console.log('✅ Profile binding working');

    return true;
  } catch (error) {
    console.error('\n❌ Integration test failed:', error.message);
    return false;
  }
}

// Run tests if called directly
if (require.main === module) {
  runIntegrationTests().then(success => {
    process.exit(success ? 0 : 1);
  });
}

module.exports = { runIntegrationTests };