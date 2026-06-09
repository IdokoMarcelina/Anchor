// Deployed Contract Addresses on Unichain Sepolia / Testnets
export const HOOK_ADDRESS   = "0x13BD89b43F84331EfEB932b0a39C8BB8c5f305C0";
export const VAULT_ADDRESS  = "0xAdD88a475fF5227D745CB535D0a6B14F5f2e52ea";
export const ORACLE_ADDRESS = "0x723F2cD671D8923d2F9F7FC50606d0751f9A3715";
export const TOKEN0         = "0x6604BE38d89F3198131cFe0AAd18047a679914dD"; // MockUSDC / USDC_ADDRESS
export const TOKEN1         = "0xeBa0DbA653486b946E27869f32c6bCfc0d6D1a79"; // MockWETH
export const POOL_MANAGER   = "0x00B036B58a818B1BC34d502D3fE730Db729e62AC";
export const SENTRY_RSC     = "0x203B377f9a23aA9B18d34eB0047D40d7f37e2674";
export const POOL_ID        = "0xa3f1bc1997569926e8f4298aedca6eeac92ecf11049f359a21df7ed1c42324b2";

// Uniswap v4 Pool Key
export const poolKey = {
  currency0:   TOKEN0,
  currency1:   TOKEN1,
  fee:         3000,
  tickSpacing: 60,
  hooks:       HOOK_ADDRESS,
};
