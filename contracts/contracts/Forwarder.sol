// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";

contract Forwarder {
    using ECDSA for bytes32;

    struct ForwardRequest {
        address from;
        address to;
        uint256 value;
        uint256 gas;
        uint256 nonce;
        bytes data;
    }

    mapping(address => uint256) public nonces;

    event MetaTransactionExecuted(
        address indexed from,
        address indexed to,
        uint256 value,
        uint256 gas,
        uint256 nonce,
        bool success,
        bytes returnData
    );

    error InvalidSignature();
    error InvalidNonce();
    error ExecutionFailed();

    function verify(
        ForwardRequest calldata req,
        bytes calldata signature
    ) public view returns (bool) {
        address signer = keccak256(
            abi.encodePacked(
                "\x19\x01",
                _domainSeparator(),
                keccak256(
                    abi.encode(
                        keccak256("ForwardRequest(address from,address to,uint256 value,uint256 gas,uint256 nonce,bytes data)"),
                        req.from,
                        req.to,
                        req.value,
                        req.gas,
                        req.nonce,
                        keccak256(req.data)
                    )
                )
            )
        ).recover(signature);

        return signer == req.from && nonces[req.from] == req.nonce;
    }

    function execute(
        ForwardRequest calldata req,
        bytes calldata signature
    ) public payable returns (bool success, bytes memory returnData) {
        if (!verify(req, signature)) {
            revert InvalidSignature();
        }

        if (nonces[req.from] != req.nonce) {
            revert InvalidNonce();
        }

        nonces[req.from]++;

        (success, returnData) = req.to.call{value: req.value, gas: req.gas}(
            abi.encodePacked(req.data, req.from)
        );

        if (!success) {
            revert ExecutionFailed();
        }

        emit MetaTransactionExecuted(
            req.from,
            req.to,
            req.value,
            req.gas,
            req.nonce,
            success,
            returnData
        );
    }

    function getNonce(address from) external view returns (uint256) {
        return nonces[from];
    }

    function _domainSeparator() internal view returns (bytes32) {
        return keccak256(
            abi.encode(
                keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
                keccak256(bytes("Forwarder")),
                keccak256(bytes("1")),
                block.chainid,
                address(this)
            )
        );
    }

    function _msgSender() internal view returns (address sender) {
        if (msg.data.length >= 20 && msg.sender == address(this)) {
            assembly {
                sender := shr(96, calldataload(sub(calldatasize(), 20)))
            }
        } else {
            sender = msg.sender;
        }
    }
}