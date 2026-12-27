// Spawns sic-escrow-mcp as an MCP client would; read-only, no key needed.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { sicEnv } from "./config.mjs";

export async function connectSicMcp(overrides = {}) {
  const transport = new StdioClientTransport({
    command: "npx",
    args: ["-y", "sic-escrow-mcp"],
    env: { ...process.env, ...sicEnv(overrides) },
    stderr: "pipe",
  });
  const client = new Client({ name: "sic-mcp-integration", version: "0.1.0" });
  await client.connect(transport);
  return client;
}

function textOf(result) {
  return (result.content ?? [])
    .filter((c) => c.type === "text")
    .map((c) => c.text)
    .join("\n");
}

export async function checkSicMcp(overrides = {}) {
  const client = await connectSicMcp(overrides);
  try {
    const { tools } = await client.listTools();
    const names = tools.map((t) => t.name).sort();
    const config = textOf(await client.callTool({ name: "sic_config", arguments: {} }));
    const quote = textOf(
      await client.callTool({ name: "sic_quote", arguments: { amountUsdc: "5" } }),
    );
    const tasks = textOf(await client.callTool({ name: "sic_list_tasks", arguments: {} }));
    return { tools: names, config, quote, tasks };
  } finally {
    await client.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const out = await checkSicMcp();
  console.log(`tools (${out.tools.length}): ${out.tools.join(", ")}`);
  console.log("\nsic_config:\n" + out.config);
  console.log("\nsic_quote 5 USDC:\n" + out.quote);
  console.log("\nsic_list_tasks:\n" + out.tasks.slice(0, 1000));
}
