// Read-only by default; writes need explicit operator opt-in.
export const BASE_MAINNET = {
  rpcUrl: "https://mainnet.base.org",
  escrow: "0x6a156bb17046cb941b79ac7691b242163f98a472",
  usdc: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
};

export function sicEnv(overrides = {}, env = process.env) {
  const writes = !overrides.readOnly &&
    ["true", "1", "yes"].includes(env.SIC_MCP_ALLOW_WRITES?.trim().toLowerCase());
  return {
    SIC_RPC_URL: overrides.rpcUrl ?? env.SIC_RPC_URL ?? BASE_MAINNET.rpcUrl,
    SIC_ESCROW_ADDRESS: overrides.escrow ?? env.SIC_ESCROW_ADDRESS ?? BASE_MAINNET.escrow,
    SIC_USDC_ADDRESS: overrides.usdc ?? env.SIC_USDC_ADDRESS ?? BASE_MAINNET.usdc,
    SIC_MAINNET: overrides.mainnet ?? env.SIC_MAINNET ?? "true",
    SIC_MCP_ALLOW_WRITES: String(writes),
    SIC_MCP_MAX_TASK_USDC: env.SIC_MCP_MAX_TASK_USDC ?? "5",
    ...(writes && env.SIC_PRIVATE_KEY ? { SIC_PRIVATE_KEY: env.SIC_PRIVATE_KEY } : {}),
  };
}

/** Protocol fee in base units: amount * feeBps / 10000, rounded down. */
export function quoteFee(amountBaseUnits, feeBps) {
  const fee = (BigInt(amountBaseUnits) * BigInt(feeBps)) / 10000n;
  return { fee, workerNet: BigInt(amountBaseUnits) - fee };
}
