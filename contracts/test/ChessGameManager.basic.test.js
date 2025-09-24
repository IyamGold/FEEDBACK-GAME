const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("ChessGameManager - Basic Tests", function () {
  let chessGameManager;
  let playerA;
  let playerB;

  beforeEach(async function () {
    [, playerA, playerB] = await ethers.getSigners();

    const ChessGameManager = await ethers.getContractFactory("ChessGameManager");
    chessGameManager = await ChessGameManager.deploy();
  });

  it("Should create game and submit 3 moves successfully", async function () {
    // Create game
    const tx = await chessGameManager.connect(playerA).createGame(playerB.address);
    const receipt = await tx.wait();

    // Find gameId from events
    const gameCreatedEvent = receipt.events.find(event => event.event === 'GameCreated');
    const gameId = gameCreatedEvent.args.gameId;

    console.log("Game created with ID:", gameId.toString());

    // Verify initial game state
    let game = await chessGameManager.getGame(gameId);
    console.log("PlayerA:", game.playerA);
    console.log("PlayerB:", game.playerB);
    console.log("Initial movesCount:", game.movesCount.toString());
    console.log("Initial movesRoot:", game.movesRoot);

    expect(game.playerA.toLowerCase()).to.equal(playerA.address.toLowerCase());
    expect(game.playerB.toLowerCase()).to.equal(playerB.address.toLowerCase());
    expect(game.movesCount.toString()).to.equal("0");
    expect(game.currentPlayer.toLowerCase()).to.equal(playerA.address.toLowerCase());

    // Move 1: White (playerA) - e2e4
    const move1 = ethers.utils.toUtf8Bytes("e2e4");
    await chessGameManager.connect(playerA).submitMove(gameId, move1);

    game = await chessGameManager.getGame(gameId);
    console.log("After move 1 - movesCount:", game.movesCount.toString());
    console.log("After move 1 - currentPlayer:", game.currentPlayer);
    console.log("After move 1 - movesRoot:", game.movesRoot);

    expect(game.movesCount.toString()).to.equal("1");
    expect(game.currentPlayer.toLowerCase()).to.equal(playerB.address.toLowerCase());

    // Verify moves root changed from zero
    expect(game.movesRoot).to.not.equal(ethers.constants.HashZero);
    const rootAfterMove1 = game.movesRoot;

    // Move 2: Black (playerB) - e7e5
    const move2 = ethers.utils.toUtf8Bytes("e7e5");
    await chessGameManager.connect(playerB).submitMove(gameId, move2);

    game = await chessGameManager.getGame(gameId);
    console.log("After move 2 - movesCount:", game.movesCount.toString());
    console.log("After move 2 - currentPlayer:", game.currentPlayer);
    console.log("After move 2 - movesRoot:", game.movesRoot);

    expect(game.movesCount.toString()).to.equal("2");
    expect(game.currentPlayer.toLowerCase()).to.equal(playerA.address.toLowerCase());

    // Verify append-hash pattern: root changed
    expect(game.movesRoot).to.not.equal(rootAfterMove1);
    const rootAfterMove2 = game.movesRoot;

    // Move 3: White (playerA) - g1f3
    const move3 = ethers.utils.toUtf8Bytes("g1f3");
    await chessGameManager.connect(playerA).submitMove(gameId, move3);

    game = await chessGameManager.getGame(gameId);
    console.log("After move 3 - movesCount:", game.movesCount.toString());
    console.log("After move 3 - currentPlayer:", game.currentPlayer);
    console.log("After move 3 - movesRoot:", game.movesRoot);

    expect(game.movesCount.toString()).to.equal("3");
    expect(game.currentPlayer.toLowerCase()).to.equal(playerB.address.toLowerCase());

    // Verify append-hash pattern: root changed again
    expect(game.movesRoot).to.not.equal(rootAfterMove2);

    console.log("✅ SUCCESS: Game created and 3 moves submitted successfully");
    console.log("✅ movesCount incremented correctly: 0 → 1 → 2 → 3");
    console.log("✅ movesRoot changed after each move (append-hash working)");
    console.log("✅ Players alternate turns correctly");
  });

  it("Should verify move history correctly", async function () {
    // Create game and make moves
    const tx = await chessGameManager.connect(playerA).createGame(playerB.address);
    const receipt = await tx.wait();
    const gameId = receipt.events[0].args.gameId;

    const move1 = ethers.utils.toUtf8Bytes("e2e4");
    const move2 = ethers.utils.toUtf8Bytes("e7e5");
    const move3 = ethers.utils.toUtf8Bytes("g1f3");

    await chessGameManager.connect(playerA).submitMove(gameId, move1);
    await chessGameManager.connect(playerB).submitMove(gameId, move2);
    await chessGameManager.connect(playerA).submitMove(gameId, move3);

    // Verify correct history
    const isValidCorrect = await chessGameManager.verifyMoveHistory(gameId, [move1, move2, move3]);
    expect(isValidCorrect).to.be.true;

    // Verify incorrect history fails
    const wrongMove = ethers.utils.toUtf8Bytes("d2d4");
    const isValidIncorrect = await chessGameManager.verifyMoveHistory(gameId, [move1, wrongMove, move3]);
    expect(isValidIncorrect).to.be.false;

    console.log("✅ SUCCESS: Move history verification works correctly");
  });
});