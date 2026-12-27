// Local Anvil demo: two agents settle 5 USDC via sic-escrow-mcp.
// Asserts worker +4.975, fee +0.025, escrow 0. Local chain only.
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, createWalletClient, defineChain, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { createSicClient } from "sic-escrow-mcp";
import { checkSicMcp } from "../src/mcp-host.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 18546;
const RPC = `http://127.0.0.1:${PORT}`;
// Public Anvil development keys (Foundry book). Local chain 31337 only.
const KEYS = {
  deployer: "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80",
  treasury: "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d",
  arbiter: "0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a",
  poster: "0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6",
  worker: "0x47e179ec197488593b187f80a00eb0da91f1b9d0b13f8733639f19c30a34926a",
};

function anvilBin() {
  const candidates = [
    process.env.ANVIL_BIN,
    path.join(process.env.HOME ?? "", "workspace/tools/foundry/bin/anvil"),
    "anvil",
  ].filter(Boolean);
  return candidates.find((c) => c === "anvil" || existsSync(c));
}

function artifact(name) {
  const j = JSON.parse(readFileSync(path.join(root, "contracts", `${name}.json`), "utf8"));
  return { abi: j.abi, bytecode: j.bytecode.object ?? j.bytecode };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitRpc(anvil) {
  for (let i = 0; i < 100; i++) {
    if (anvil.exitCode !== null || anvil.signalCode !== null) {
      throw new Error("Anvil exited before RPC was ready");
    }
    try {
      const res = await fetch(RPC, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] }),
      });
      const j = await res.json();
      if (j.result) return parseInt(j.result, 16);
    } catch {}
    await sleep(200);
  }
  throw new Error("Anvil did not start");
}

const fmt = (v) => `${(Number(v) / 1e6).toFixed(6)} USDC`;

async function main() {
  const bin = anvilBin();
  console.log(`starting anvil: ${bin} --port ${PORT}`);
  const anvil = spawn(bin, ["--port", String(PORT), "--silent"], { stdio: "ignore" });
  try {
    await new Promise((resolve, reject) => {
      anvil.once("spawn", resolve);
      anvil.once("error", reject);
    });
    const chainId = await waitRpc(anvil);
    if (chainId !== 31337) throw new Error(`refusing chain ${chainId}, local Anvil only`);
    const chain = defineChain({
      id: 31337, name: "Anvil",
      nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
      rpcUrls: { default: { http: [RPC] } },
    });
    const pub = createPublicClient({ chain, transport: http(RPC) });
    const deployer = createWalletClient({
      account: privateKeyToAccount(KEYS.deployer), chain, transport: http(RPC),
    });
    const addr = (k) => privateKeyToAccount(k).address;

    const usdcArt = artifact("MockUSDC");
    const escArt = artifact("SICEscrow");
    let hash = await deployer.deployContract({ abi: usdcArt.abi, bytecode: usdcArt.bytecode });
    const usdc = (await pub.waitForTransactionReceipt({ hash })).contractAddress;
    hash = await deployer.deployContract({
      abi: escArt.abi, bytecode: escArt.bytecode,
      args: [usdc, addr(KEYS.treasury), addr(KEYS.arbiter), 50, 259200n, false],
    });
    const escrow = (await pub.waitForTransactionReceipt({ hash })).contractAddress;
    console.log(`MockUSDC  ${usdc}\nSICEscrow ${escrow}`);

    hash = await deployer.writeContract({
      address: usdc, abi: usdcArt.abi, functionName: "mint",
      args: [addr(KEYS.poster), 10000_000000n],
    });
    await pub.waitForTransactionReceipt({ hash });

    const poster = await createSicClient({ rpcUrl: RPC, escrow, usdc, privateKey: KEYS.poster });
    const worker = await createSicClient({ rpcUrl: RPC, escrow, usdc, privateKey: KEYS.worker });
    console.log(`poster ${poster.account}\nworker ${worker.account}`);

    const amount = 5_000000n;
    const { fee, workerNet } = await poster.quoteFee(amount);
    console.log(`task ${fmt(amount)}, fee ${fmt(fee)}, worker net ${fmt(workerNet)}`);
    const before = {
      poster: await poster.balanceOf(poster.account),
      worker: await poster.balanceOf(worker.account),
      treasury: await poster.balanceOf(addr(KEYS.treasury)),
    };

    const deadline = BigInt(Math.floor(Date.now() / 1000) + 86400);
    const posted = await poster.postAndAssign(amount, deadline, "Demo: summarise SIC in one line.", worker.account);
    console.log(`1. postAndAssign -> task ${posted.taskId}, tx ${posted.hash}`);
    const submitted = await worker.submitResult(posted.taskId, "SIC escrows USDC and pays the worker on acceptance, minus 0.50% fee.");
    console.log(`2. submitResult  -> tx ${submitted.hash}`);
    const accepted = await poster.acceptTask(posted.taskId);
    console.log(`3. acceptTask    -> tx ${accepted.hash}`);
    const task = await poster.readTask(posted.taskId);
    console.log(`   status: ${task.statusName}`);

    const after = {
      poster: await poster.balanceOf(poster.account),
      worker: await poster.balanceOf(worker.account),
      treasury: await poster.balanceOf(addr(KEYS.treasury)),
      escrow: await poster.balanceOf(escrow),
    };
    const checks = [
      ["status Accepted", task.statusName === "Accepted"],
      ["poster spent 5.000000", before.poster - after.poster === amount],
      ["worker paid 4.975000", after.worker - before.worker === 4_975_000n && workerNet === 4_975_000n],
      ["treasury fee 0.025000", after.treasury - before.treasury === 25_000n && fee === 25_000n],
      ["escrow empty", after.escrow === 0n],
    ];
    for (const [label, ok] of checks) console.log(`   ${ok ? "PASS" : "FAIL"}  ${label}`);
    if (checks.some(([, ok]) => !ok)) throw new Error("balance checks failed");

    console.log("\nMCP host check against local deployment (npx -y sic-escrow-mcp, read-only):");
    const mcp = await checkSicMcp({ rpcUrl: RPC, escrow, usdc, mainnet: "false" });
    console.log(`tools (${mcp.tools.length}): ${mcp.tools.join(", ")}`);
    console.log("sic_quote 5 USDC:\n" + mcp.quote);
    console.log("\nDemo passed.");
  } finally {
    anvil.kill("SIGTERM");
  }
}

await main();
