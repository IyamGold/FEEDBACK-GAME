const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("ChessGameManager - Edge Cases", function () {
  let chessGameManager;
  let playerA;
  let playerB;
  let playerC;

  beforeEach(async function () {
    [, playerA, playerB, playerC] = await ethers.getSigners();

    const ChessGameManager = await ethers.getContractFactory("ChessGameManager");
    chessGameManager = await ChessGameManager.deploy();
  });

  describe("Game Creation Edge Cases", function () {
    it("Should reject creating game with same player", async function () {
      try {
        await chessGameManager.connect(playerA).createGame(playerA.address);
        expect.fail("Should have thrown error");
      } catch (error) {
        expect(error.message).to.include("Cannot play against yourself");
        console.log("✅ Self-play correctly rejected");
      }
    });

    it("Should reject creating game with zero address", async function () {
      try {
        await chessGameManager.connect(playerA).createGame(ethers.constants.AddressZero);
        expect.fail("Should have thrown error");
      } catch (error) {
        expect(error.message).to.include("Invalid player address");
        console.log("✅ Zero address correctly rejected");
      }
    });
  });

  describe("Move Submission Edge Cases", function () {
    let gameId;

    beforeEach(async function () {
      const tx = await chessGameManager.connect(playerA).createGame(playerB.address);
      const receipt = await tx.wait();
      gameId = receipt.events[0].args.gameId;
    });

    it("Should reject wrong player trying to move", async function () {
      const move = ethers.utils.toUtf8Bytes("e2e4");

      // playerB tries to move when it's playerA's turn
      try {
        await chessGameManager.connect(playerB).submitMove(gameId, move);
        expect.fail("Should have thrown WrongTurn error");
      } catch (error) {
        expect(error.message).to.include("WrongTurn");
      }

      // playerC (not in game) tries to move
      try {
        await chessGameManager.connect(playerC).submitMove(gameId, move);
        expect.fail("Should have thrown WrongTurn error");
      } catch (error) {
        expect(error.message).to.include("WrongTurn");
        console.log("✅ Wrong player correctly rejected");
      }
    });

    it("Should reject invalid move lengths", async function () {
      // Test short move (3 characters)
      const shortMove = ethers.utils.toUtf8Bytes("e2e");
      try {
        await chessGameManager.connect(playerA).submitMove(gameId, shortMove);
        expect.fail("Should have thrown InvalidMoveLength error");
      } catch (error) {
        expect(error.message).to.include("InvalidMoveLength");
      }

      // Test long move (6 characters)
      const longMove = ethers.utils.toUtf8Bytes("e2e4qq");
      try {
        await chessGameManager.connect(playerA).submitMove(gameId, longMove);
        expect.fail("Should have thrown InvalidMoveLength error");
      } catch (error) {
        expect(error.message).to.include("InvalidMoveLength");
        console.log("✅ Invalid move lengths correctly rejected");
      }
    });

    it("Should accept valid move lengths (4-5 characters)", async function () {
      // 4 character move
      const move4 = ethers.utils.toUtf8Bytes("e2e4");
      await chessGameManager.connect(playerA).submitMove(gameId, move4);

      // 5 character promotion move
      const move5 = ethers.utils.toUtf8Bytes("e7e8q");
      await chessGameManager.connect(playerB).submitMove(gameId, move5);

      console.log("✅ Valid move lengths (4-5 chars) accepted");
    });
  });

  describe("Game End Edge Cases", function () {
    let gameId;

    beforeEach(async function () {
      const tx = await chessGameManager.connect(playerA).createGame(playerB.address);
      const receipt = await tx.wait();
      gameId = receipt.events[0].args.gameId;
    });

    it("Should not allow moves after forfeit", async function () {
      // PlayerA forfeits
      await chessGameManager.connect(playerA).forfeit(gameId);

      // Try to make a move after forfeit
      const move = ethers.utils.toUtf8Bytes("e2e4");
      try {
        await chessGameManager.connect(playerB).submitMove(gameId, move);
        expect.fail("Should have thrown GameNotInProgress error");
      } catch (error) {
        expect(error.message).to.include("GameNotInProgress");
        console.log("✅ Moves correctly blocked after forfeit");
      }
    });

    it("Should reject invalid nonce for signature variant", async function () {
      const move = ethers.utils.toUtf8Bytes("e2e4");
      const correctNonce = await chessGameManager.playerNonces(playerA.address);
      const wrongNonce = correctNonce.add(1);
      const signature = "0x"; // Dummy signature

      try {
        await chessGameManager.connect(playerA).submitMoveWithSignature(gameId, move, wrongNonce, signature);
        expect.fail("Should have thrown InvalidNonce error");
      } catch (error) {
        expect(error.message).to.include("InvalidNonce");
        console.log("✅ Replay protection (nonce check) working");
      }
    });
  });

  describe("Move History Edge Cases", function () {
    it("Should reject history with wrong move count", async function () {
      const tx = await chessGameManager.connect(playerA).createGame(playerB.address);
      const receipt = await tx.wait();
      const gameId = receipt.events[0].args.gameId;

      const move1 = ethers.utils.toUtf8Bytes("e2e4");
      await chessGameManager.connect(playerA).submitMove(gameId, move1);

      // Try to verify with no moves
      let isValid = await chessGameManager.verifyMoveHistory(gameId, []);
      expect(isValid).to.be.false;

      // Try to verify with extra moves
      const move2 = ethers.utils.toUtf8Bytes("e7e5");
      isValid = await chessGameManager.verifyMoveHistory(gameId, [move1, move2]);
      expect(isValid).to.be.false;

      console.log("✅ Move count validation working");
    });
  });
});