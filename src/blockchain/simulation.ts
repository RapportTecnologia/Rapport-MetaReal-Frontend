import { builders, catalog, makeLot } from "../data/catalog";
import type {
  Command,
  IBlockchainAdapter,
  Req,
  View,
  Quote,
  MarketLot,
} from "./types";
const wallet = "SIM-COMPRADOR-001";
export const storageKey = "metareal:v1:simulation";
export function initial(): View {
  return {
    wallet,
    balance: "1000000000000000000",
    ready: true,
    message: "Carteira demonstrativa",
    manager: true,
    builder: true,
    admin: true,
    credit: "0",
    chain: null,
    addresses: {},
    lots: catalog.map((l) => ({
      ...l,
      status:
        l.id % 11 === 0 ? "sold" : l.id % 7 === 0 ? "negotiation" : "available",
    })),
    builders: structuredClone(builders),
    nfts: [],
    requests: [],
    quotes: [],
    txs: [],
  };
}
function must<T>(x: T | null | undefined | false, msg: string): T {
  if (!x) throw Error(msg);
  return x;
}
function boundedWei(value: string) {
  if (!/^\d+$/.test(value) || BigInt(value) <= 0n)
    throw Error("Informe um valor positivo em wei.");
  return BigInt(value);
}
function addQuote(
  v: View,
  r: Req,
  b: string,
  cents: number,
  wei: string,
  days: number,
  until: number,
) {
  must(
    r.open && !v.quotes.some((q) => q.requestId === r.id && q.builder === b),
    "Pedido encerrado ou construtora já cotou.",
  );
  must(
    Number.isSafeInteger(cents) &&
      cents > 0 &&
      Number.isInteger(days) &&
      days > 0 &&
      until > Date.now(),
    "Orçamento, prazo ou validade inválidos.",
  );
  boundedWei(wei);
  v.quotes.push({
    id: v.quotes.length + 1,
    requestId: r.id,
    lotId: r.lotId,
    hash: r.hash,
    buyer: r.buyer,
    builder: b,
    cents,
    wei,
    days,
    until,
    state: "QUOTED",
  });
}
function closeRequest(v: View, r: Req, accepted?: number) {
  r.open = false;
  for (const q of v.quotes.filter(
    (q) => q.requestId === r.id && q.state === "QUOTED",
  ))
    q.state = q.id === accepted ? "ACCEPTED" : "CANCELLED";
}
export class SimulationAdapter implements IBlockchainAdapter {
  readonly mode = "simulation" as const;
  constructor(private storage: Storage = localStorage) {}
  private load() {
    const saved = this.storage.getItem(storageKey);
    return saved ? (JSON.parse(saved) as View) : initial();
  }
  private snapshot() {
    const v = this.load();
    for (const q of v.quotes)
      if (q.state === "QUOTED" && q.until <= Date.now()) q.state = "EXPIRED";
    return v;
  }
  async read() {
    return this.snapshot();
  }
  async connect() {}
  async disconnect() {}
  async switchChain() {}
  async execute(action: Command) {
    const apply = async () => {
      const v = this.snapshot();
      if (action.type === "reset") {
        this.storage.setItem(storageKey, JSON.stringify(initial()));
        return;
      }
      let paid = 0n,
        description = "";
      const lot = (id: number) =>
        must(
          v.lots.find((l) => l.id === id),
          "Lote inexistente.",
        );
      const own = (id: number) =>
        must(lot(id).status === "owned", "Adquira o terreno para continuar.");
      const req = (id: number) =>
        must(
          v.requests.find((r) => r.id === id),
          "Solicitação inexistente.",
        );
      switch (action.type) {
        case "buy": {
          const l = lot(action.lotId);
          must(l.status === "available", "Terreno indisponível.");
          paid = BigInt(l.wei);
          l.status = "owned";
          v.nfts.push({ kind: "Land", id: l.id, lotId: l.id });
          description = "Aquisição do terreno";
          break;
        }
        case "request": {
          own(action.lotId);
          must(
            /^0x[0-9a-f]{64}$/i.test(action.hash) &&
              !/^0x0+$/.test(action.hash),
            "Hash inválido.",
          );
          must(
            !v.nfts.some(
              (n) => n.kind === "Project" && n.lotId === action.lotId,
            ),
            "Este lote já possui contratação.",
          );
          for (const previous of v.requests.filter(
            (r) => r.lotId === action.lotId && r.open,
          ))
            closeRequest(v, previous);
          const r = {
            id: v.requests.length + 1,
            lotId: action.lotId,
            hash: action.hash,
            buyer: wallet,
            open: true,
          };
          v.requests.push(r);
          for (const b of v.builders)
            addQuote(
              v,
              r,
              b.id,
              Math.round((action.cents * b.factor) / 100),
              b.wei,
              b.days,
              Date.now() + 7 * 86400000,
            );
          description = "Solicitação de propostas";
          break;
        }
        case "accept":
        case "reject": {
          const q = must(
            v.quotes.find((q) => q.id === action.id),
            "Proposta inexistente.",
          );
          const r = req(q.requestId);
          must(
            q.buyer === wallet && q.state === "QUOTED" && r.open,
            "A proposta está encerrada.",
          );
          own(q.lotId);
          if (action.type === "reject") {
            q.state = "REJECTED";
            description = "Proposta recusada";
            break;
          }
          paid = BigInt(q.wei);
          closeRequest(v, r, q.id);
          v.nfts.push({
            kind: "Project",
            id: q.id,
            lotId: q.lotId,
            hash: q.hash,
          });
          description = "Contratação de projeto";
          break;
        }
        case "cancel": {
          const r = req(action.id);
          must(r.open && r.buyer === wallet, "Pedido encerrado.");
          closeRequest(v, r);
          description = "Solicitação cancelada";
          break;
        }
        case "lot": {
          must(
            Number.isSafeInteger(action.id) &&
              action.id > 0 &&
              action.id <= 100000,
            "ID inválido.",
          );
          boundedWei(action.wei);
          let l = v.lots.find((x) => x.id === action.id);
          if (l)
            must(!["sold", "owned"].includes(l.status), "Terreno vendido.");
          else {
            l = { ...makeLot(action.id), status: "available" } as MarketLot;
            v.lots.push(l);
          }
          if (action.cents !== undefined) {
            must(
              Number.isSafeInteger(action.cents) && action.cents > 0,
              "Preço em centavos inválido.",
            );
            l.cents = action.cents;
          }
          l.wei = action.wei;
          l.status = action.active ? "available" : "inactive";
          description = "Catálogo atualizado";
          break;
        }
        case "builder": {
          must(
            action.id.trim() &&
              action.name.trim() &&
              !v.builders.some((b) => b.id === action.id),
            "Construtora repetida ou inválida.",
          );
          v.builders.push({
            id: action.id,
            name: action.name,
            specialty: "Construção residencial",
            description: "Construtora demonstrativa cadastrada.",
            factor: 100,
            days: 180,
            wei: "2000000000000000",
          });
          description = "Cadastro de construtora";
          break;
        }
        case "quote": {
          must(
            v.builders.some((b) => b.id === action.builder),
            "Construtora desconhecida.",
          );
          addQuote(
            v,
            req(action.requestId),
            action.builder,
            action.cents,
            action.wei,
            action.days,
            action.until,
          );
          description = "Proposta emitida";
          break;
        }
        case "withdraw":
          throw Error(
            "Esta carteira de comprador não tem créditos para retirada.",
          );
      }
      must(BigInt(v.balance) >= paid, "Saldo demonstrativo insuficiente.");
      v.balance = String(BigInt(v.balance) - paid);
      v.txs.unshift({
        id: "SIM-" + crypto.randomUUID(),
        date: Date.now(),
        label: description,
        wei: paid.toString(),
      });
      this.storage.setItem(storageKey, JSON.stringify(v));
    };
    if (typeof navigator !== "undefined" && navigator.locks)
      await navigator.locks.request(storageKey, apply);
    else await apply();
  }
}
export function activeQuotes(quotes: Quote[], lotId: number) {
  return quotes.filter((q) => q.lotId === lotId);
}
