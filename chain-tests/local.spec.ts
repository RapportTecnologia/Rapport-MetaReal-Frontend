import { test, expect } from "@playwright/test";
import { createPublicClient, http, type Address } from "viem";
import { hardhat } from "viem/chains";
type Input = { method: string; params?: unknown[] };
test("carteira injetada opera os três contratos no nó Hardhat real", async ({
  page,
}) => {
  const url = "http://127.0.0.1:8545";
  async function rpc({ method, params = [] }: Input) {
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ method, params, id: 1, jsonrpc: "2.0" }),
    });
    const j = await r.json();
    if (j.error) throw Error(j.error.message);
    return j.result;
  }
  if (Number(await rpc({ method: "eth_chainId" })) !== 31337)
    throw Error("Este teste exige um Hardhat local descartável.");
  const accounts = (await rpc({ method: "eth_accounts" })) as Address[];
  let current = accounts[2];
  await page.exposeFunction("localWalletRPC", async (input: Input) => {
    if (
      input.method === "eth_accounts" ||
      input.method === "eth_requestAccounts"
    )
      return [current];
    if (
      input.method === "wallet_requestPermissions" ||
      input.method === "wallet_getPermissions"
    )
      return [{ parentCapability: "eth_accounts" }];
    if (
      ![
        "eth_chainId",
        "eth_sendTransaction",
        "eth_getTransactionByHash",
        "eth_getTransactionReceipt",
        "eth_blockNumber",
        "eth_estimateGas",
        "eth_getBalance",
        "eth_call",
        "eth_getBlockByNumber",
        "eth_gasPrice",
        "eth_maxPriorityFeePerGas",
        "eth_feeHistory",
        "wallet_getCapabilities",
      ].includes(input.method)
    )
      throw Error(
        "Método indisponível nesta carteira de teste: " + input.method,
      );
    if (input.method === "wallet_getCapabilities") return {};
    return rpc(input);
  });
  await page.addInitScript(() => {
    localStorage.setItem("metareal:view", "2d");
    localStorage.setItem("metareal:mode", "local");
    const w = window as unknown as {
      localWalletRPC: (i: Input) => Promise<unknown>;
      ethereum: unknown;
    };
    w.ethereum = {
      isMetaMask: true,
      request: (i: Input) => w.localWalletRPC(i),
      on: () => {},
      removeListener: () => {},
    };
  });
  await page.goto("./#/web3");
  await expect(page.getByText(/Carteira conectada/)).toBeVisible();
  await page.goto("./#/visita/garden");
  await page.getByRole("button", { name: "Lote A01 · Disponível" }).click();
  await page.getByRole("button", { name: "Adquirir terreno" }).click();
  await page.getByRole("button", { name: "Confirmar aquisição" }).click();
  await page.getByRole("link", { name: "Configurar residência" }).click();
  await page.getByRole("button", { name: "Ver orçamento" }).click();
  await page.getByRole("button", { name: "Solicitar propostas" }).click();
  await expect(page.getByText(/Aguardando uma proposta/)).toBeVisible();
  current = accounts[3];
  await page.goto("./#/administracao");
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Emitir proposta", exact: true }),
  ).toBeEnabled();
  await page
    .getByRole("button", { name: "Emitir proposta", exact: true })
    .click();
  await expect(page.getByText("Operação confirmada.")).toBeVisible();
  current = accounts[2];
  await page.goto("./#/construtoras/1");
  await page.reload();
  await page.getByRole("button", { name: "Aceitar proposta" }).click();
  await page.getByRole("button", { name: "Confirmar contratação" }).click();
  await expect(page.getByText(/Proposta #1 · Aceita/)).toBeVisible();
  await page.getByRole("link", { name: "Consultar meu patrimônio" }).click();
  await expect(
    page.getByRole("heading", { name: "Project NFT #1" }),
  ).toBeVisible();
  const client = createPublicClient({ chain: hardhat, transport: http(url) });
  const receipt = await client.getBlockNumber();
  expect(receipt > 5n).toBe(true);
});
