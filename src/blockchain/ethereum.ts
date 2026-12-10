import { connect, createConfig, disconnect, injected } from "@wagmi/core";
import {
  createPublicClient,
  createWalletClient,
  custom,
  decodeEventLog,
  formatEther,
  http,
  isAddress,
  zeroAddress,
  keccak256,
  toHex,
  type Abi,
  type Address,
  type Hex,
  type EIP1193Provider,
} from "viem";
import { hardhat, sepolia } from "viem/chains";
import marketAbi from "./abi/MetaRealMarketplace.json";
import localManifest from "./deployments/local.json";
import sepoliaManifest from "./deployments/sepolia.json";
import { catalog, makeLot } from "../data/catalog";
import { guardNetwork, describeError } from "./guard";
import type {
  Command,
  IBlockchainAdapter,
  Mode,
  Quote,
  Req,
  Tx,
  View,
} from "./types";

declare global {
  interface Window {
    ethereum?: EIP1193Provider & {
      on?: (name: string, handler: () => void) => void;
      removeListener?: (name: string, handler: () => void) => void;
    };
  }
}
const abi = marketAbi as Abi;
const localRpc = import.meta.env.VITE_LOCAL_RPC_URL || "http://127.0.0.1:8545";
const testRpc = import.meta.env.VITE_SEPOLIA_RPC_URL || undefined;
const config = createConfig({
  chains: [hardhat, sepolia],
  connectors: [injected()],
  transports: { [hardhat.id]: http(localRpc), [sepolia.id]: http(testRpc) },
});
type Manifest = {
  deploymentBlock: number | null;
  contracts: Record<string, string | null>;
};
const same = (a: string, b: string | null) =>
  a.toLowerCase() === b?.toLowerCase();
const seq = (n: bigint) => Array.from({ length: Number(n) }, (_, i) => i + 1);
const blank = (m: Manifest, chain: number): View => ({
  wallet: null,
  balance: "0",
  ready: false,
  message: "Conecte sua carteira.",
  lots: catalog.map((l) => ({ ...l, status: "inactive" })),
  nfts: [],
  requests: [],
  quotes: [],
  txs: [],
  builders: [],
  manager: false,
  builder: false,
  admin: false,
  credit: "0",
  addresses: m.contracts,
  chain,
});

export class EthereumAdapter implements IBlockchainAdapter {
  readonly mode: "local" | "sepolia";
  private chain;
  private client;
  private manifest: Manifest;
  constructor(mode: "local" | "sepolia") {
    this.mode = mode;
    this.chain = mode === "local" ? hardhat : sepolia;
    this.manifest = mode === "local" ? localManifest : sepoliaManifest;
    this.client = createPublicClient({
      chain: this.chain,
      transport: http(mode === "local" ? localRpc : testRpc, { retryCount: 1 }),
    });
  }
  private get addr() {
    return this.manifest.contracts.MetaRealMarketplace as Address | null;
  }
  private async providerInfo() {
    const provider = window.ethereum;
    if (!provider) return { provider, wallet: null, chain: 0 };
    const [accounts, chain] = await Promise.all([
      provider.request({ method: "eth_accounts" }),
      provider.request({ method: "eth_chainId" }),
    ]);
    return {
      provider,
      wallet: sessionStorage.getItem("metareal:off:" + this.mode)
        ? null
        : (accounts[0] ?? null),
      chain: Number(chain),
    };
  }
  private readAt<T>(functionName: string, args: readonly unknown[] = []) {
    return this.client.readContract({
      address: this.addr!,
      abi,
      functionName,
      args,
    }) as Promise<T>;
  }
  private journalKey(wallet: string) {
    return [
      "metareal",
      this.mode,
      this.addr,
      wallet.toLowerCase(),
      "transactions",
    ].join(":");
  }
  private journal(wallet: string): Tx[] {
    return JSON.parse(localStorage.getItem(this.journalKey(wallet)) || "[]");
  }
  private keep(wallet: string, tx: Tx) {
    const all = this.journal(wallet).filter((t) => t.id !== tx.id);
    localStorage.setItem(this.journalKey(wallet), JSON.stringify([tx, ...all]));
  }
  async connect() {
    if (!window.ethereum)
      throw Error("Instale ou abra uma carteira EIP-1193, como MetaMask.");
    const connector = config.connectors[0];
    if (config.state.status !== "connected")
      await connect(config, { connector });
    else await window.ethereum.request({ method: "eth_requestAccounts" });
    sessionStorage.removeItem("metareal:off:" + this.mode);
  }
  async disconnect() {
    await disconnect(config);
    sessionStorage.setItem("metareal:off:" + this.mode, "1");
  }
  async switchChain() {
    const p = window.ethereum;
    if (!p) throw Error("Carteira indisponível.");
    const chainId = toHex(this.chain.id);
    try {
      await p.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId }],
      });
    } catch (e) {
      if ((e as { code: number }).code !== 4902) throw e;
      await p.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId,
            chainName: this.chain.name,
            nativeCurrency: this.chain.nativeCurrency,
            rpcUrls: [
              this.mode === "local"
                ? localRpc
                : testRpc || sepolia.rpcUrls.default.http[0],
            ],
          },
        ],
      });
      await p.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId }],
      });
    }
  }
  private async reconcile(wallet: string) {
    for (const t of this.journal(wallet).filter((t) => t.pending)) {
      const r = await this.client
        .getTransactionReceipt({ hash: t.id as Hex })
        .catch(() => null);
      if (r)
        this.keep(wallet, {
          ...t,
          pending: false,
          failed: r.status !== "success",
        });
    }
    return this.journal(wallet);
  }
  /** Reconstitui os eventos comerciais desta carteira, em blocos pequenos, a partir do manifesto. */
  private async recoverHistory(wallet: Address) {
    const key = this.journalKey(wallet) + ":scan";
    const tip = await this.client.getBlockNumber();
    const origin = BigInt(this.manifest.deploymentBlock ?? 0);
    let from = BigInt(localStorage.getItem(key) ?? String(origin));
    if (from > tip + 1n) from = origin;
    const blocks = new Map<bigint, number>();
    // Limite por visita mantém a tela responsiva em redes com um histórico longo.
    const end = from + 4999n < tip ? from + 4999n : tip;
    for (; from <= end; from += 1000n) {
      const to = from + 999n > end ? end : from + 999n;
      const logs = await this.client.getLogs({
        address: this.addr!,
        fromBlock: from,
        toBlock: to,
      });
      for (const log of logs) {
        const decoded = decodeEventLog({
          abi,
          data: log.data,
          topics: log.topics,
          strict: false,
        });
        const args = decoded.args as Record<string, unknown> | undefined;
        if (!args || !decoded.eventName) continue;
        const actor = args.buyer ?? args.builder ?? args.recipient;
        if (typeof actor !== "string" || !same(actor, wallet)) continue;
        const label: Record<string, string> = {
          LandPurchased: "Aquisição do terreno",
          QuoteRequested: "Solicitação de propostas",
          QuoteSubmitted: "Proposta emitida",
          QuoteAccepted: "Contratação do projeto",
          FundsWithdrawn: "Retirada de crédito",
        };
        if (!label[decoded.eventName]) continue;
        const amount = ["LandPurchased", "QuoteAccepted"].includes(
          decoded.eventName,
        )
          ? args.price
          : decoded.eventName === "FundsWithdrawn"
            ? args.amount
            : 0n;
        if (!blocks.has(log.blockNumber))
          blocks.set(
            log.blockNumber,
            Number(
              (await this.client.getBlock({ blockNumber: log.blockNumber }))
                .timestamp,
            ) * 1000,
          );
        this.keep(wallet, {
          id: log.transactionHash,
          label: label[decoded.eventName],
          date: blocks.get(log.blockNumber)!,
          wei: String(amount ?? 0n),
        });
      }
      localStorage.setItem(key, String(to + 1n));
    }
    return this.journal(wallet).sort((a, b) => b.date - a.date);
  }
  async read(): Promise<View> {
    const v = blank(this.manifest, this.chain.id);
    try {
      const { wallet, chain } = await this.providerInfo();
      v.wallet = wallet;
      if (wallet && chain === this.chain.id) {
        v.balance = String(await this.client.getBalance({ address: wallet }));
        v.txs = await this.reconcile(wallet);
      }
      if (!this.addr) {
        v.message = "Contratos ainda não implantados nesta rede.";
        return v;
      }
      guardNetwork(chain, this.chain.id, wallet);
      if (!(await this.client.getCode({ address: this.addr })))
        throw Error(
          "Contrato ausente no endereço do manifesto. Confira a rede local.",
        );
      const [n, rCount, qCount, manager, builder, admin, credit] =
        await Promise.all([
          this.readAt<bigint>("lotCount"),
          this.readAt<bigint>("requestCount"),
          this.readAt<bigint>("quoteCount"),
          ...["LAND_MANAGER_ROLE", "BUILDER_ROLE", "DEFAULT_ADMIN_ROLE"].map(
            (role) =>
              this.readAt<boolean>("hasRole", [
                role === "DEFAULT_ADMIN_ROLE"
                  ? "0x" + "0".repeat(64)
                  : keccak256(toHex(role)),
                wallet,
              ]),
          ),
          this.readAt<bigint>("credits", [wallet]),
        ] as const);
      v.manager = Boolean(manager);
      v.builder = Boolean(builder);
      v.admin = Boolean(admin);
      v.credit = String(credit);
      const ids = await Promise.all(
        seq(n).map((i) => this.readAt<bigint>("lotIds", [BigInt(i - 1)])),
      );
      v.lots = await Promise.all(
        ids.map(async (id) => {
          const [price, active, buyer] = await this.readAt<
            [bigint, boolean, Address, string]
          >("lots", [id]);
          const l = makeLot(Number(id)),
            mine = same(buyer, wallet);
          if (mine) v.nfts.push({ kind: "Land", id: l.id, lotId: l.id });
          return {
            ...l,
            wei: String(price),
            status: mine
              ? "owned"
              : buyer !== zeroAddress
                ? "sold"
                : active
                  ? "available"
                  : "inactive",
          };
        }),
      );
      v.requests = await Promise.all(
        seq(rCount).map(async (id) => {
          const [lotId, buyer, hash, open] = await this.readAt<
            [bigint, Address, Hex, boolean]
          >("requests", [BigInt(id)]);
          return { id, lotId: Number(lotId), buyer, hash, open } satisfies Req;
        }),
      );
      const accepted = new Map(
        await Promise.all(
          [...new Set(v.requests.map((r) => r.lotId))].map(
            async (id) =>
              [
                id,
                Number(
                  await this.readAt<bigint>("acceptedQuote", [BigInt(id)]),
                ),
              ] as const,
          ),
        ),
      );
      v.quotes = await Promise.all(
        seq(qCount).map(async (id) => {
          const [rid, b, price, end, cents, days, rejected] = await this.readAt<
            [bigint, Address, bigint, bigint, bigint, number, boolean, string]
          >("quotes", [BigInt(id)]);
          const r = v.requests[Number(rid) - 1],
            ok = accepted.get(r.lotId) === id;
          if (ok && same(r.buyer, wallet))
            v.nfts.push({ kind: "Project", id, lotId: r.lotId, hash: r.hash });
          return {
            id,
            requestId: r.id,
            lotId: r.lotId,
            buyer: r.buyer,
            hash: r.hash,
            builder: b,
            cents: Number(cents),
            wei: String(price),
            days: Number(days),
            until: Number(end) * 1000,
            state: ok
              ? "ACCEPTED"
              : rejected
                ? "REJECTED"
                : !r.open
                  ? "CANCELLED"
                  : Date.now() >= Number(end) * 1000
                    ? "EXPIRED"
                    : "QUOTED",
          } satisfies Quote;
        }),
      );
      v.ready = true;
      v.message = "Carteira conectada · " + this.chain.name;
      try {
        v.txs = await this.recoverHistory(wallet!);
      } catch {
        v.message += " · índice de eventos temporariamente indisponível";
      }
    } catch (e) {
      v.message = describeError(e);
    }
    return v;
  }
  async execute(a: Command) {
    const { provider, wallet, chain } = await this.providerInfo();
    guardNetwork(chain, this.chain.id, wallet, Boolean(this.addr));
    if (!provider || !wallet || !this.addr)
      throw Error("Carteira ou contrato indisponível.");
    if (!(await this.client.getCode({ address: this.addr })))
      throw Error("Contrato sem bytecode.");
    let fn: string,
      args: readonly unknown[],
      value = 0n;
    switch (a.type) {
      case "buy":
        fn = "buyLot";
        args = [BigInt(a.lotId)];
        [value] = await this.readAt<[bigint]>("lots", args);
        break;
      case "request":
        fn = "requestQuote";
        args = [BigInt(a.lotId), a.hash];
        break;
      case "accept":
        fn = "acceptQuote";
        args = [BigInt(a.id)];
        value = (
          await this.readAt<[bigint, Address, bigint]>("quotes", args)
        )[2];
        break;
      case "reject":
        fn = "rejectQuote";
        args = [BigInt(a.id)];
        break;
      case "cancel":
        fn = "cancelRequest";
        args = [BigInt(a.id)];
        break;
      case "withdraw":
        fn = "withdraw";
        args = [];
        break;
      case "builder":
        if (!isAddress(a.id)) throw Error("Endereço de construtora inválido.");
        fn = "grantRole";
        args = [keccak256(toHex("BUILDER_ROLE")), a.id];
        break;
      case "lot": {
        const [price] = await this.readAt<[bigint]>("lots", [BigInt(a.id)]);
        if (!price && !a.active)
          throw Error("Cadastre o lote ativo antes de desativá-lo.");
        fn = price ? "updateLot" : "registerLot";
        args = [BigInt(a.id), BigInt(a.wei), price ? a.active : a.uri];
        break;
      }
      case "quote":
        fn = "submitQuote";
        args = [
          BigInt(a.requestId),
          BigInt(a.wei),
          BigInt(Math.floor(a.until / 1000)),
          BigInt(a.cents),
          a.days,
          a.uri,
        ];
        break;
      default:
        throw Error("Operação exclusiva da simulação.");
    }
    const call = {
      address: this.addr,
      abi,
      functionName: fn,
      args,
      account: wallet,
      value,
    };
    await this.client.simulateContract(call);
    const gas = await this.client.estimateContractGas(call);
    const accounts = await provider.request({ method: "eth_accounts" });
    guardNetwork(
      Number(await provider.request({ method: "eth_chainId" })),
      this.chain.id,
      accounts[0],
    );
    if (!same(wallet, accounts[0]))
      throw Error("A conta mudou. Revise a operação.");
    const signer = createWalletClient({
      account: wallet,
      chain: this.chain,
      transport: custom(provider),
    });
    const id = await signer.writeContract({ ...call, gas: gas + gas / 5n });
    const tx = {
      id,
      label: fn,
      date: Date.now(),
      wei: String(value),
      pending: true,
    };
    this.keep(wallet, tx);
    const receipt = await this.client.waitForTransactionReceipt({
      hash: id,
      timeout: 90000,
    });
    this.keep(wallet, {
      ...tx,
      pending: false,
      failed: receipt.status !== "success",
    });
    if (receipt.status !== "success") throw Error("A transação foi revertida.");
  }
}
export class LocalEthereumAdapter extends EthereumAdapter {
  constructor() {
    super("local");
  }
}
export class SepoliaEthereumAdapter extends EthereumAdapter {
  constructor() {
    super("sepolia");
  }
}
export const adapterFor = (mode: Exclude<Mode, "simulation">) =>
  mode === "local" ? new LocalEthereumAdapter() : new SepoliaEthereumAdapter();
export { formatEther };
