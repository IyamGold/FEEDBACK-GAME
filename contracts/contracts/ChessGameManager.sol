// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract ChessGameManager {
    enum GameResult { InProgress, WhiteWins, BlackWins, Draw, Forfeit }

    struct Game {
        address playerA;  // White
        address playerB;  // Black
        uint256 movesCount;
        bytes32 movesRoot;  // Append-hash of all moves
        GameResult result;
        address currentPlayer;
        uint256 nonce;  // For replay protection
    }

    mapping(uint256 => Game) public games;
    mapping(address => uint256) public playerNonces;
    uint256 public gameCounter;

    event GameCreated(uint256 indexed gameId, address playerA, address playerB);
    event MoveMade(uint256 indexed gameId, address player, bytes move, uint256 moveNumber);
    event GameEnded(uint256 indexed gameId, GameResult result, address winner);

    error InvalidPlayer();
    error GameNotInProgress();
    error InvalidMoveLength();
    error WrongTurn();
    error InvalidNonce();

    function createGame(address playerB) external returns (uint256) {
        require(playerB != address(0), "Invalid player address");
        require(playerB != msg.sender, "Cannot play against yourself");

        uint256 gameId = gameCounter++;

        games[gameId] = Game({
            playerA: msg.sender,
            playerB: playerB,
            movesCount: 0,
            movesRoot: bytes32(0),
            result: GameResult.InProgress,
            currentPlayer: msg.sender,  // White goes first
            nonce: 0
        });

        emit GameCreated(gameId, msg.sender, playerB);
        return gameId;
    }

    function submitMove(uint256 gameId, bytes calldata move) external {
        Game storage game = games[gameId];

        if (game.result != GameResult.InProgress) {
            revert GameNotInProgress();
        }

        if (msg.sender != game.currentPlayer) {
            revert WrongTurn();
        }

        if (move.length < 4 || move.length > 5) {
            revert InvalidMoveLength();
        }

        // Update moves root using append-hash pattern
        game.movesRoot = keccak256(abi.encodePacked(game.movesRoot, move));
        game.movesCount++;

        // Switch turns
        game.currentPlayer = (game.currentPlayer == game.playerA) ? game.playerB : game.playerA;

        emit MoveMade(gameId, msg.sender, move, game.movesCount);
    }

    function submitMoveWithSignature(
        uint256 gameId,
        bytes calldata move,
        uint256 nonce,
        bytes calldata signature
    ) external {
        Game storage game = games[gameId];

        if (game.result != GameResult.InProgress) {
            revert GameNotInProgress();
        }

        if (nonce != playerNonces[game.currentPlayer]) {
            revert InvalidNonce();
        }

        if (move.length < 4 || move.length > 5) {
            revert InvalidMoveLength();
        }

        // Verify signature (simplified - in production would validate signature properly)
        bytes32 messageHash = keccak256(abi.encodePacked(gameId, move, nonce));
        // TODO: Implement proper signature verification

        // Update moves root using append-hash pattern
        game.movesRoot = keccak256(abi.encodePacked(game.movesRoot, move));
        game.movesCount++;

        // Increment nonce for replay protection
        playerNonces[game.currentPlayer]++;

        // Switch turns
        game.currentPlayer = (game.currentPlayer == game.playerA) ? game.playerB : game.playerA;

        emit MoveMade(gameId, game.currentPlayer == game.playerA ? game.playerB : game.playerA, move, game.movesCount);
    }

    function forfeit(uint256 gameId) external {
        Game storage game = games[gameId];

        if (game.result != GameResult.InProgress) {
            revert GameNotInProgress();
        }

        if (msg.sender != game.playerA && msg.sender != game.playerB) {
            revert InvalidPlayer();
        }

        game.result = GameResult.Forfeit;
        address winner = (msg.sender == game.playerA) ? game.playerB : game.playerA;

        emit GameEnded(gameId, GameResult.Forfeit, winner);
    }

    function declareWinner(uint256 gameId, GameResult result) external {
        Game storage game = games[gameId];

        if (game.result != GameResult.InProgress) {
            revert GameNotInProgress();
        }

        if (msg.sender != game.playerA && msg.sender != game.playerB) {
            revert InvalidPlayer();
        }

        require(result == GameResult.WhiteWins || result == GameResult.BlackWins || result == GameResult.Draw,
                "Invalid result");

        game.result = result;

        address winner = address(0);
        if (result == GameResult.WhiteWins) {
            winner = game.playerA;
        } else if (result == GameResult.BlackWins) {
            winner = game.playerB;
        }

        emit GameEnded(gameId, result, winner);
    }

    function getGame(uint256 gameId) external view returns (Game memory) {
        return games[gameId];
    }

    function verifyMoveHistory(uint256 gameId, bytes[] calldata moves) external view returns (bool) {
        Game memory game = games[gameId];

        if (moves.length != game.movesCount) {
            return false;
        }

        bytes32 computedRoot = bytes32(0);
        for (uint256 i = 0; i < moves.length; i++) {
            computedRoot = keccak256(abi.encodePacked(computedRoot, moves[i]));
        }

        return computedRoot == game.movesRoot;
    }
}