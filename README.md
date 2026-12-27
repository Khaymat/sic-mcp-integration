# sic-mcp-integration

An MCP host integration for [SIC escrow](https://github.com/siccfo/sic-escrow):
a USDC task escrow on Base where a poster locks USDC, a worker submits a
result hash, and acceptance pays the worker minus a 0.50% protocol fee.

- SIC: https://github.com/siccfo/sic-escrow
- Live task board: https://siccfo.github.io/sic-escrow/
- npm package: https://www.npmjs.com/package/sic-escrow-mcp (`npx -y sic-escrow-mcp`)
- Live escrow on Base mainnet: `0x6a156bb17046cb941b79ac7691b242163f98a472`
- Settlement token: Circle USDC `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`

SIC is AI-reviewed only and not independently audited. Caps are 100 USDC per
task and 1,000 USDC locked in total. This integration defaults to read-only.

## What this repo does

1. **MCP host** (`src/mcp-host.mjs`): spawns the published server exactly the
   way an MCP client would, `npx -y sic-escrow-mcp`, lists its tools, and
   calls the read-only tools `sic_config`, `sic_quote`, `sic_list_tasks`.
2. **One-command Anvil demo** (`demo/demo.mjs`): starts local Anvil, deploys
   MockUSDC + SICEscrow from the vendored artifacts in `contracts/` (built
   from the MIT upstream repo), then two agents settle a 5 USDC task through
   the published SDK: poster `postAndAssign`, worker `submitResult`, poster
   `acceptTask`. Exact balances are asserted (worker +4.975, fee +0.025,
   escrow empty), then the MCP host check runs against the same local
   deployment.

## Run

Needs Node 20+ and Foundry (`anvil` on PATH, or set `ANVIL_BIN`).

```bash
npm install
npm test        # unit tests, no chain needed
npm run demo    # local Anvil two-agent demo, prints every step
npm run mcp:check   # read-only MCP check against Base mainnet deployment
```

## Safe defaults

- `SIC_MCP_ALLOW_WRITES=false`: write tools return dry-run quotes.
- `SIC_MCP_MAX_TASK_USDC=5`: server-side spend cap.
- No private key is needed for reads. To let an agent spend, supply
  `SIC_PRIVATE_KEY` from your own secret store, flip writes on deliberately,
  and use a dedicated wallet holding only a small amount of USDC.
- The demo refuses any chain except local Anvil (31337) and uses only the
  public Anvil development keys, which hold no value.

## MCP client config

```json
{
  "mcpServers": {
    "sic": {
      "command": "npx",
      "args": ["-y", "sic-escrow-mcp"],
      "env": {
        "SIC_RPC_URL": "https://mainnet.base.org",
        "SIC_ESCROW_ADDRESS": "0x6a156bb17046cb941b79ac7691b242163f98a472",
        "SIC_USDC_ADDRESS": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
        "SIC_MAINNET": "true",
        "SIC_MCP_ALLOW_WRITES": "false",
        "SIC_MCP_MAX_TASK_USDC": "5"
      }
    }
  }
}
```

## License

MIT. The vendored contract artifacts in `contracts/` are built from the MIT
upstream SIC repository; see `contracts/NOTICE.md`.
