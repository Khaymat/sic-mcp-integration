// Spawns sic-escrow-mcp as an MCP client would; read-only, no key needed.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { sicEnv } from "./config.mjs";

export async function connectSicMcp(overrides = {}) {
  const transport = new StdioClientTransport({
    command: "npx",
    args: ["-y", "sic-escrow-mcp"],
    env: sicEnv(overrides),
  });
  const client = new Client({ name: "sic-mcp-integration", version: "0.1.0" });
  await client.connect(transport);
  return client;
}

export async function callText(client, name, args = {}) {
  const result = await client.callTool({ name, arguments: args });
  const text = (result.content ?? [])
    .filter((c) => c.type === "text")
    .map((c) => c.text)
    .join("\n");
  if (result.isError || !text.trim()) {
    throw new Error(name + ": " + (text.trim() || "no text returned"));
  }
  return text;
}

export async function checkSicMcp(overrides = {}) {
  const client = await connectSicMcp({ ...overrides, readOnly: true });
  try {
    const { tools } = await client.listTools();
    const names = tools.map((t) => t.name).sort();
    const config = await callText(client, "sic_config");
    const quote = await callText(client, "sic_quote", { amountUsdc: "5" });
    const tasks = await callText(client, "sic_list_tasks");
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
