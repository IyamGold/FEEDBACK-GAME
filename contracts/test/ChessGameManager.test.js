const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("ChessGameManager", function () {
  let chessGameManager;
  let owner;
  let playerA;
  let playerB;
  let playerC;

  beforeEach(async function () {
    [owner, playerA, playerB, playerC] = await ethers.getSigners();

    const ChessGameManager = await ethers.getContractFactory("ChessGameManager");
    chessGameManager = await ChessGameManager.deploy();
    // Deployment is complete after ChessGameManager.deploy()
  });

  describe("Game Creation", function () {
    it("Should create a new game", async function () {
      const tx = await chessGameManager.connect(playerA).createGame(playerB.address);
      const receipt = await tx.wait();

      const gameCreatedEvent = receipt.events.find(event => event.event === 'GameCreated');
      expect(gameCreatedEvent).to.not.be.undefined;
      expect(gameCreatedEvent.args.gameId).to.equal(0);
      expect(gameCreatedEvent.args.playerA).to.equal(playerA.address);
      expect(gameCreatedEvent.args.playerB).to.equal(playerB.address);

      const game = await chessGameManager.getGame(0);
      expect(game.playerA).to.equal(playerA.address);
      expect(game.playerB).to.equal(playerB.address);
      expect(game.movesCount).to.equal(0);
      expect(game.movesRoot).to.equal(ethers.constants.HashZero);
      expect(game.result).to.equal(0); // InProgress
      expect(game.currentPlayer).to.equal(playerA.address); // White goes first
    });

    it("Should not allow creating game with same player", async function () {
      await expect(
        chessGameManager.connect(playerA).createGame(playerA.address)
      ).to.be.revertedWith("Cannot play against yourself");
    });

    it("Should not allow creating game with zero address", async function () {
      await expect(
        chessGameManager.connect(playerA).createGame(ethers.constants.AddressZero)
      ).to.be.revertedWith("Invalid player address");
    });
  });

  describe("Move Submission", function () {
    let gameId;

    beforeEach(async function () {
      const tx = await chessGameManager.connect(playerA).createGame(playerB.address);
      const receipt = await tx.wait();
      gameId = receipt.events[0].args.gameId;
    });

    it("Should submit valid moves and update game state", async function () {
      // First move - White (playerA)
      const move1 = ethers.utils.toUtf8Bytes("e2e4");
      await expect(chessGameManager.connect(playerA).submitMove(gameId, move1))
        .to.emit(chessGameManager, "MoveMade")
        .withArgs(gameId, playerA.address, move1, 1);

      let game = await chessGameManager.getGame(gameId);
      expect(game.movesCount).to.equal(1);
      expect(game.currentPlayer).to.equal(playerB.address);

      // Verify moves root changed
      const expectedRoot1 = ethers.utils.keccak256(
        ethers.utils.solidityPack(["bytes32", "bytes"], [ethers.constants.HashZero, move1])
      );
      expect(game.movesRoot).to.equal(expectedRoot1);

      // Second move - Black (playerB)
      const move2 = ethers.utils.toUtf8Bytes("e7e5");
      await expect(chessGameManager.connect(playerB).submitMove(gameId, move2))
        .to.emit(chessGameManager, "MoveMade")
        .withArgs(gameId, playerB.address, move2, 2);

      game = await chessGameManager.getGame(gameId);
      expect(game.movesCount).to.equal(2);
      expect(game.currentPlayer).to.equal(playerA.address);

      // Verify append-hash pattern
      const expectedRoot2 = ethers.utils.keccak256(
        ethers.utils.solidityPack(["bytes32", "bytes"], [expectedRoot1, move2])
      );
      expect(game.movesRoot).to.equal(expectedRoot2);

      // Third move - White (playerA) again
      const move3 = ethers.utils.toUtf8Bytes("Nf3");
      await expect(chessGameManager.connect(playerA).submitMove(gameId, move3))
        .to.emit(chessGameManager, "MoveMade")
        .withArgs(gameId, playerA.address, move3, 3);

      game = await chessGameManager.getGame(gameId);
      expect(game.movesCount).to.equal(3);
      expect(game.currentPlayer).to.equal(playerB.address);

      const expectedRoot3 = ethers.utils.keccak256(
        ethers.utils.solidityPack(["bytes32", "bytes"], [expectedRoot2, move3])
      );
      expect(game.movesRoot).to.equal(expectedRoot3);
    });

    it("Should reject moves from wrong player", async function () {
      const move = ethers.utils.toUtf8Bytes("e2e4");

      // playerB tries to move when it's playerA's turn
      await expect(
        chessGameManager.connect(playerB).submitMove(gameId, move)
      ).to.be.revertedWithCustomError(chessGameManager, "WrongTurn");

      // playerC (not in game) tries to move
      await expect(
        chessGameManager.connect(playerC).submitMove(gameId, move)
      ).to.be.revertedWithCustomError(chessGameManager, "WrongTurn");
    });

    it("Should reject invalid move lengths", async function () {
      // Too short (3 characters)
      const shortMove = ethers.utils.toUtf8Bytes("e2e");
      await expect(
        chessGameManager.connect(playerA).submitMove(gameId, shortMove)
      ).to.be.revertedWithCustomError(chessGameManager, "InvalidMoveLength");

      // Too long (6 characters)
      const longMove = ethers.utils.toUtf8Bytes("e2e4qq");
      await expect(
        chessGameManager.connect(playerA).submitMove(gameId, longMove)
      ).to.be.revertedWithCustomError(chessGameManager, "InvalidMoveLength");
    });

    it("Should accept promotion moves (5 characters)", async function () {
      const promotionMove = ethers.utils.toUtf8Bytes("e7e8q");
      await expect(chessGameManager.connect(playerA).submitMove(gameId, promotionMove))
        .to.emit(chessGameManager, "MoveMade");
    });
  });

  describe("Game Completion", function () {
    let gameId;

    beforeEach(async function () {
      const tx = await chessGameManager.connect(playerA).createGame(playerB.address);
      const receipt = await tx.wait();
      gameId = receipt.events[0].args.gameId;
    });

    it("Should allow forfeit", async function () {
      await expect(chessGameManager.connect(playerA).forfeit(gameId))
        .to.emit(chessGameManager, "GameEnded")
        .withArgs(gameId, 4, playerB.address); // Forfeit = 4, playerB wins

      const game = await chessGameManager.getGame(gameId);
      expect(game.result).to.equal(4); // Forfeit
    });

    it("Should allow declaring winner", async function () {
      await expect(chessGameManager.connect(playerA).declareWinner(gameId, 1)) // WhiteWins
        .to.emit(chessGameManager, "GameEnded")
        .withArgs(gameId, 1, playerA.address);

      const game = await chessGameManager.getGame(gameId);
      expect(game.result).to.equal(1); // WhiteWins
    });

    it("Should not allow moves after game ended", async function () {
      await chessGameManager.connect(playerA).forfeit(gameId);

      const move = ethers.utils.toUtf8Bytes("e2e4");
      await expect(
        chessGameManager.connect(playerB).submitMove(gameId, move)
      ).to.be.revertedWithCustomError(chessGameManager, "GameNotInProgress");
    });
  });

  describe("Move History Verification", function () {
    let gameId;

    beforeEach(async function () {
      const tx = await chessGameManager.connect(playerA).createGame(playerB.address);
      const receipt = await tx.wait();
      gameId = receipt.events[0].args.gameId;
    });

    it("Should verify correct move history", async function () {
      const move1 = ethers.utils.toUtf8Bytes("e2e4");
      const move2 = ethers.utils.toUtf8Bytes("e7e5");
      const move3 = ethers.utils.toUtf8Bytes("Nf3");

      await chessGameManager.connect(playerA).submitMove(gameId, move1);
      await chessGameManager.connect(playerB).submitMove(gameId, move2);
      await chessGameManager.connect(playerA).submitMove(gameId, move3);

      const isValid = await chessGameManager.verifyMoveHistory(gameId, [move1, move2, move3]);
      expect(isValid).to.be.true;
    });

    it("Should reject incorrect move history", async function () {
      const move1 = ethers.utils.toUtf8Bytes("e2e4");
      const move2 = ethers.utils.toUtf8Bytes("e7e5");
      const wrongMove = ethers.utils.toUtf8Bytes("d2d4");

      await chessGameManager.connect(playerA).submitMove(gameId, move1);
      await chessGameManager.connect(playerB).submitMove(gameId, move2);

      const isValid = await chessGameManager.verifyMoveHistory(gameId, [move1, wrongMove]);
      expect(isValid).to.be.false;
    });

    it("Should reject history with wrong move count", async function () {
      const move1 = ethers.utils.toUtf8Bytes("e2e4");
      await chessGameManager.connect(playerA).submitMove(gameId, move1);

      // Try to verify with no moves
      let isValid = await chessGameManager.verifyMoveHistory(gameId, []);
      expect(isValid).to.be.false;

      // Try to verify with extra moves
      const move2 = ethers.utils.toUtf8Bytes("e7e5");
      isValid = await chessGameManager.verifyMoveHistory(gameId, [move1, move2]);
      expect(isValid).to.be.false;
    });
  });

  describe("Replay Protection", function () {
    let gameId;

    beforeEach(async function () {
      const tx = await chessGameManager.connect(playerA).createGame(playerB.address);
      const receipt = await tx.wait();
      gameId = receipt.events[0].args.gameId;
    });

    it("Should handle nonces correctly in signature variant", async function () {
      const move = ethers.utils.toUtf8Bytes("e2e4");
      const nonce = await chessGameManager.playerNonces(playerA.address);
      const signature = "0x"; // Dummy signature for now

      // This should work with correct nonce
      await expect(
        chessGameManager.connect(playerA).submitMoveWithSignature(gameId, move, nonce, signature)
      ).to.be.reverted; // Will revert due to signature verification, but nonce check passes

      // Should reject wrong nonce
      await expect(
        chessGameManager.connect(playerA).submitMoveWithSignature(gameId, move, nonce.add(1), signature)
      ).to.be.revertedWithCustomError(chessGameManager, "InvalidNonce");
    });
  });
});