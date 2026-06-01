// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {IRiskOracle} from "./interfaces/IRiskOracle.sol";

// Receives AI risk scores from authorised relayers and exposes them on-chain.
// Scores are keyed by poolId (bytes32 from PoolIdLibrary).
contract RiskOracle is IRiskOracle, Ownable {
    struct RiskData {
        uint8 score;
        uint8 confidence;
        uint256 updatedAt;
    }

    uint256 public maxStaleness = 10 minutes;

    mapping(address => bool) public isRelayer;
    mapping(bytes32 => RiskData) private _risks;

    error NotRelayer();
    error ScoreOutOfRange();
    error ConfidenceOutOfRange();

    modifier onlyRelayer() {
        if (!isRelayer[msg.sender]) revert NotRelayer();
        _;
    }

    constructor(address owner_) Ownable(owner_) {}

    function setRelayer(address relayer, bool active) external onlyOwner {
        isRelayer[relayer] = active;
        emit RelayerSet(relayer, active);
    }

    function setMaxStaleness(uint256 value) external onlyOwner {
        maxStaleness = value;
    }

    function updateRisk(bytes32 poolId, uint8 score, uint8 confidence) external onlyRelayer {
        if (score > 100) revert ScoreOutOfRange();
        if (confidence > 100) revert ConfidenceOutOfRange();
        _risks[poolId] = RiskData(score, confidence, block.timestamp);
        emit RiskUpdated(poolId, score, confidence, block.timestamp);
    }

    function getRisk(bytes32 poolId)
        external
        view
        returns (uint8 score, uint8 confidence, uint256 updatedAt)
    {
        RiskData memory d = _risks[poolId];
        return (d.score, d.confidence, d.updatedAt);
    }

    function isStale(bytes32 poolId) external view returns (bool) {
        uint256 updatedAt = _risks[poolId].updatedAt;
        // A pool that has never been scored is considered stale.
        if (updatedAt == 0) return true;
        return block.timestamp - updatedAt > maxStaleness;
    }
}
