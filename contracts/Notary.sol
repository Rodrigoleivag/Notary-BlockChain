// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

contract Notary {
    struct Doc {
        address issuer;
        uint256 timestamp;
    }

    mapping(bytes32 => Doc) private docs;

    event DocumentRegistered(bytes32 indexed hash, address indexed issuer, uint256 timestamp);

    function registerDocument(bytes32 hash) external {
        require(docs[hash].issuer == address(0), "Document already registered");
        docs[hash] = Doc(msg.sender, block.timestamp);
        emit DocumentRegistered(hash, msg.sender, block.timestamp);
    }

    function verifyDocument(bytes32 hash) external view returns (bool) {
        return docs[hash].issuer != address(0);
    }

    function getDocumentInfo(bytes32 hash) external view returns (address issuer, uint256 timestamp) {
        Doc memory d = docs[hash];
        return (d.issuer, d.timestamp);
    }
}
