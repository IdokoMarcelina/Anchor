// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

// Utility library for mining CREATE2 salts that produce hook addresses
// whose lower 14 bits match a required flag mask.
//
// Usage in deploy scripts:
//   (address hookAddr, bytes32 salt) = HookMiner.find(
//       deployer,        // CREATE2 deployer (msg.sender / factory address)
//       flags,           // required lower-bit mask, e.g. 0x05C0
//       type(AnchorHook).creationCode,
//       abi.encode(constructorArgs...)
//   );
library HookMiner {
    // The deterministic CREATE2 factory deployed at the same address on all EVM chains.
    // EIP-2470 singleton factory.
    address internal constant FACTORY = 0x4e59b44847b379578588920cA78FbF26c0B4956C;

    uint160 internal constant FLAG_MASK = 0x3FFF; // lower 14 bits

    // Mines a CREATE2 salt that produces an address whose lower 14 bits equal `flags`.
    // Starts from `startSalt` and increments. Reverts if none found within `maxIter`.
    function find(
        address deployer,
        uint160 flags,
        bytes memory creationCode,
        bytes memory constructorArgs
    ) internal pure returns (address hookAddress, bytes32 salt) {
        bytes memory initCode = abi.encodePacked(creationCode, constructorArgs);
        bytes32 initCodeHash = keccak256(initCode);

        for (uint256 i; i < 200_000; ) {
            salt = bytes32(abi.encodePacked(deployer, uint96(i)));
            hookAddress = _computeAddress(salt, initCodeHash);
            if (uint160(hookAddress) & FLAG_MASK == flags) return (hookAddress, salt);
            unchecked { ++i; }
        }
        revert("HookMiner: salt not found in 200k iterations");
    }

    function _computeAddress(bytes32 salt, bytes32 initCodeHash)
        private
        pure
        returns (address)
    {
        return address(uint160(uint256(keccak256(abi.encodePacked(
            bytes1(0xff),
            FACTORY,
            salt,
            initCodeHash
        )))));
    }
}
