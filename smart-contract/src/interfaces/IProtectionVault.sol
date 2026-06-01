// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

interface IProtectionVault {
    enum Strategy { Stable, Growth, Recursive }

    event ProfitSecured(address indexed lp, uint256 amount, address token, Strategy strategy);
    event ProfitWithdrawn(address indexed lp, uint256 amount);
    event StrategyChanged(address indexed lp, Strategy oldStrategy, Strategy newStrategy);

    // Called only by AnchorHook. Pulls `amount` of `token` from caller and credits `lp`.
    function deposit(address lp, uint256 amount, address token, Strategy strategy)
        external
        returns (uint256 shares);

    // Called by the LP themselves to claim their secured profits.
    function withdraw(uint256 shares) external returns (uint256 amount);

    function balanceOf(address lp) external view returns (uint256 shares);

    // Returns the USD-denominated value of secured profits (best-effort approximation).
    function totalSecured(address lp) external view returns (uint256 value);

    function setStrategy(Strategy strategy) external;
}
