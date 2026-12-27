import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { quoteFee, sicEnv } from "../src/config.mjs";
import { callText } from "../src/mcp-host.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("fee math matches SIC 50 bps rounding down", () => {
  assert.deepEqual(quoteFee(5_000000n, 50), { fee: 25000n, workerNet: 4975000n });
  assert.deepEqual(quoteFee(199n, 50), { fee: 0n, workerNet: 199n });
  assert.deepEqual(quoteFee(100_000000n, 50), { fee: 500000n, workerNet: 99500000n });
});

test("safe defaults: writes off, 5 USDC cap, no key leaked", () => {
  const env = sicEnv({}, { SIC_PRIVATE_KEY: "unused" });
  assert.ok(!("SIC_PRIVATE_KEY" in env));
  assert.equal(env.SIC_MCP_ALLOW_WRITES, "false");
  assert.equal(env.SIC_MCP_MAX_TASK_USDC, "5");
  assert.equal(env.SIC_ESCROW_ADDRESS, "0x6a156bb17046cb941b79ac7691b242163f98a472");
});

test("vendored contract artifacts carry abi and bytecode", () => {
  for (const name of ["MockUSDC", "SICEscrow"]) {
    const j = JSON.parse(readFileSync(path.join(root, "contracts", `${name}.json`), "utf8"));
    assert.ok(Array.isArray(j.abi) && j.abi.length > 0, name);
    assert.ok((j.bytecode.object ?? j.bytecode).length > 100, name);
  }
});

test("repo ships MIT license, README, proposal", () => {
  for (const f of ["LICENSE", "README.md", "proposal.md"]) {
    assert.ok(existsSync(path.join(root, f)), f);
  }
  assert.match(readFileSync(path.join(root, "LICENSE"), "utf8"), /MIT License/);
});

test("read-only checks suppress the signer even when writes are enabled", () => {
  const env = { SIC_MCP_ALLOW_WRITES: "true", SIC_PRIVATE_KEY: "test-key" };
  assert.equal(sicEnv({}, env).SIC_PRIVATE_KEY, "test-key");
  const read = sicEnv({ readOnly: true }, env);
  assert.equal(read.SIC_MCP_ALLOW_WRITES, "false");
  assert.ok(!("SIC_PRIVATE_KEY" in read));
});

test("MCP tool errors and empty responses fail the check", async () => {
  const client = { callTool: async () => ({
    isError: true, content: [{ type: "text", text: "RPC unavailable" }],
  }) };
  await assert.rejects(callText(client, "sic_quote"), /sic_quote: RPC unavailable/);
  client.callTool = async () => ({ content: [] });
  await assert.rejects(callText(client, "sic_config"), /sic_config: no text returned/);
});
