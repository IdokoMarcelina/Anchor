// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {IERC4626} from "@openzeppelin/contracts/interfaces/IERC4626.sol";
import {IProtectionVault} from "./interfaces/IProtectionVault.sol";

// Holds and routes profits secured by the AnchorHook.
// Only the registered hook can deposit; LPs withdraw directly.
contract ProtectionVault is IProtectionVault, ReentrancyGuard, Ownable {
    using SafeERC20 for IERC20;

    address public hook;
    address public stableToken;
    address public yieldVault; // ERC-4626, used for Strategy.Growth

    // Per-LP balances split by strategy to avoid accounting conflicts.
    mapping(address => uint256) private _stableBalances;
    mapping(address => uint256) private _growthShares;
    mapping(address => Strategy) public strategy;

    error NotHook();
    error NotLP();
    error InsufficientBalance();
    error ZeroAmount();
    error YieldVaultNotSet();

    modifier onlyHook() {
        if (msg.sender != hook) revert NotHook();
        _;
    }

    constructor(address owner_, address stableToken_, address yieldVault_) Ownable(owner_) {
        stableToken = stableToken_;
        yieldVault = yieldVault_;
    }

    // ── Admin ──────────────────────────────────────────────────────────────────

    function setHook(address hook_) external onlyOwner {
        hook = hook_;
    }

    function setStableToken(address token) external onlyOwner {
        stableToken = token;
    }

    function setYieldVault(address vault) external onlyOwner {
        yieldVault = vault;
    }

    // ── User config ────────────────────────────────────────────────────────────

    function setStrategy(Strategy s) external {
        emit StrategyChanged(msg.sender, strategy[msg.sender], s);
        strategy[msg.sender] = s;
    }

    // ── Deposit (hook only) ────────────────────────────────────────────────────

    function deposit(address lp, uint256 amount, address token, Strategy s)
        external
        nonReentrant
        onlyHook
        returns (uint256 shares)
    {
        if (amount == 0) revert ZeroAmount();
        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);

        if (s == Strategy.Growth) {
            if (yieldVault == address(0)) revert YieldVaultNotSet();
            IERC20(token).forceApprove(yieldVault, amount);
            shares = IERC4626(yieldVault).deposit(amount, address(this));
            _growthShares[lp] += shares;
        } else {
            // Stable and Recursive both hold raw tokens for MVP.
            // Recursive redeployment is handled off-chain via events for v1.
            _stableBalances[lp] += amount;
            shares = amount;
        }

        emit ProfitSecured(lp, amount, token, s);
    }

    // ── Withdraw (LP only) ────────────────────────────────────────────────────

    function withdraw(uint256 shares) external nonReentrant returns (uint256 amount) {
        if (shares == 0) revert ZeroAmount();
        address lp = msg.sender;
        Strategy s = strategy[lp];

        if (s == Strategy.Growth) {
            if (_growthShares[lp] < shares) revert InsufficientBalance();
            _growthShares[lp] -= shares;
            amount = IERC4626(yieldVault).redeem(shares, lp, address(this));
        } else {
            if (_stableBalances[lp] < shares) revert InsufficientBalance();
            _stableBalances[lp] -= shares;
            IERC20(stableToken).safeTransfer(lp, shares);
            amount = shares;
        }

        emit ProfitWithdrawn(lp, amount);
    }

    // ── Views ──────────────────────────────────────────────────────────────────

    function balanceOf(address lp) external view returns (uint256 shares) {
        if (strategy[lp] == Strategy.Growth) return _growthShares[lp];
        return _stableBalances[lp];
    }

    function totalSecured(address lp) external view returns (uint256 value) {
        if (strategy[lp] == Strategy.Growth && _growthShares[lp] > 0) {
            return IERC4626(yieldVault).previewRedeem(_growthShares[lp]);
        }
        return _stableBalances[lp];
    }

    // Both balances exposed for frontend dashboards.
    function allBalances(address lp)
        external
        view
        returns (uint256 stableBalance, uint256 growthShares)
    {
        return (_stableBalances[lp], _growthShares[lp]);
    }
}
