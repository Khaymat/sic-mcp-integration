<!-- Proposal comment for https://github.com/siccfo/sic-escrow/issues/111
     Post before 27 Dec 2026 11:59 PM Pacific. Replace https://github.com/Khaymat/sic-mcp-integration after the
     public repo is pushed. Payout wallet is a Base mainnet address. -->

## Proposal: MCP host integration with one-command Anvil two-agent demo

Repo (MIT, ready): https://github.com/Khaymat/sic-mcp-integration

What is already built and verified locally:

- An MCP host that spawns the published server exactly as a client would,
  `npx -y sic-escrow-mcp`, lists all tools, and calls the read-only tools
  `sic_config`, `sic_quote`, and `sic_list_tasks`. Safe defaults:
  `SIC_MCP_ALLOW_WRITES=false`, `SIC_MCP_MAX_TASK_USDC=5`, no key needed
  for reads, key only ever read from the operator environment.
- One-command local demo, `npm run demo`: starts Anvil, deploys MockUSDC
  and SICEscrow, then two agents settle a 5 USDC task through the SDK,
  poster `postAndAssign`, worker `submitResult`, poster `acceptTask`, with
  exact balance assertions (worker +4.975 USDC, fee recipient +0.025 USDC,
  escrow empty) and the MCP host check against the same local deployment.
  The demo refuses non-local chains and uses only public Anvil dev keys.
- Unit tests (`npm test`): fee math at 50 bps including rounding-down dust,
  safe-default config, vendored artifact sanity, license/readme presence.
- README linking SIC, the live task board, and the npx package, with the
  unaudited/capped warnings and a copy-paste MCP client config.

If selected, delivery is the public repo above plus a PR to
siccfo/sic-escrow adding this integration to the README, within the
14-day window. Happy to adjust scope, for example adding the finalize or
dispute path to the demo, or a Base Sepolia run.

Base mainnet payout wallet: `0x1ae980498a976DfDD626aE6d9F82EEc6A6E4846d`
