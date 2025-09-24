# Chess Contracts

## Move Encoding

Moves are encoded as simple ASCII chess notation compressed to bytes.

### Format
- Standard algebraic notation (e.g., "e2e4", "e7e5", "e1g1" for castling)
- 4-5 characters for regular moves: `[source_square][destination_square]`
- Promotion moves: 5 characters `[source_square][destination_square][promotion_piece]` (e.g., "e7e8q")
- Castling: king moves (e.g., "e1g1" for white kingside, "e1c1" for white queenside)

### Encoding Process
1. Move string (e.g., "e2e4") is converted to bytes
2. Packed efficiently for on-chain storage
3. Used in append-hash pattern for move history verification

### Examples
- `"e2e4"` → `0x6532654` (hex representation of ASCII bytes)
- `"e7e8q"` → `0x653765387`
- `"e1g1"` → `0x653167310` (kingside castling)

### Validation
- Move length must be 4-5 characters
- Source and destination squares must be valid (a1-h8)
- Promotion piece must be one of: q, r, b, n

This encoding allows efficient on-chain storage while maintaining human readability for debugging and verification.