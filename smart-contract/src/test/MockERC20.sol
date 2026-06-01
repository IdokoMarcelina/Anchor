// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

// Simple mintable ERC20 for testnet use.
// Anyone can mint up to MAX_MINT per call so testnet users can self-fund.
contract MockERC20 is ERC20, Ownable {
    uint8 private _decimals;
    uint256 public constant MAX_MINT = 1_000_000e18;

    constructor(string memory name_, string memory symbol_, uint8 decimals_, address owner_)
        ERC20(name_, symbol_)
        Ownable(owner_)
    {
        _decimals = decimals_;
    }

    function decimals() public view override returns (uint8) {
        return _decimals;
    }

    // Public faucet — anyone can mint up to MAX_MINT per call.
    function mint(address to, uint256 amount) external {
        require(amount <= MAX_MINT, "MockERC20: exceeds max mint");
        _mint(to, amount);
    }

    // Owner can mint unlimited (for seeding pool liquidity).
    function ownerMint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }
}
