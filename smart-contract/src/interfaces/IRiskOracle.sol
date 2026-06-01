// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

interface IRiskOracle {
    event RiskUpdated(bytes32 indexed poolId, uint8 score, uint8 confidence, uint256 timestamp);
    event RelayerSet(address indexed relayer, bool active);

    function updateRisk(bytes32 poolId, uint8 score, uint8 confidence) external;

    function getRisk(bytes32 poolId)
        external
        view
        returns (uint8 score, uint8 confidence, uint256 updatedAt);

    function isStale(bytes32 poolId) external view returns (bool);
}
