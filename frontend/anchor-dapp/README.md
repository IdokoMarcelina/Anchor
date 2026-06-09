What needs to be replaced in your frontend:
Current (fake)Real replacementmintTokens() simulated state updatemint() on MockWETH + MockUSDC contractsupdateProfile() simulatedsetProfile() on AnchorHookclaimProfit() simulatedclaimProfit() on AnchorHook with PoolKeywithdrawVault() simulatedwithdraw() on ProtectionVaultrisk state hardcoded at 25/85getRisk() from RiskOracle on-chain
position state hardcodedgetPositionSummary() from AnchorHookvault state hardcodedallBalances() from ProtectionVaultEvent logs simulatedReal watchContractEvent listeners
