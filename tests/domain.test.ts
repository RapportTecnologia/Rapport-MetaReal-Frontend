// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { catalog, makeLot } from "../src/data/catalog";
import {
  BudgetEngine,
  checkDesign,
  designFor,
  hashDesign,
  models,
  parseDesign,
  verifyDesign,
} from "../src/domain/design";
import { parts } from "../src/engine/parts";
import { SimulationAdapter, storageKey } from "../src/blockchain/simulation";
import { describeError, guardNetwork } from "../src/blockchain/guard";
const land = makeLot(1),
  d = designFor(1);
describe("Catálogo e projeto", () => {
  it("mantém IDs globais e vinte lotes por empreendimento", () => {
    expect(new Set(catalog.map((l) => l.id)).size).toBe(40);
    expect(catalog.filter((l) => l.estate === "garden")).toHaveLength(20);
  });
  it("reproduz as cinco áreas de referência e valida o primeiro lote", () => {
    expect(
      models.map((_, i) => BudgetEngine(designFor(1, i), land).sqm),
    ).toEqual([120, 160, 220, 260, 180]);
    for (let i = 0; i < 5; i++)
      expect(checkDesign(designFor(1, i), land)).toEqual([]);
  });
  it("calcula em centavos e aplica a contingência só sobre a obra", () => {
    const b = BudgetEngine(d, land);
    expect(b.sqm).toBe(120);
    expect(b.construction).toBe(120 * 280000 + 1500000 + 1250000);
    expect(b.total).toBe(land.cents + b.construction + b.reserve);
    expect(b.lines.every((x) => Number.isSafeInteger(x.cents))).toBe(true);
  });
  it("muda componentes, materiais e custos de equipamentos", () => {
    const modified = {
      ...d,
      pool: true,
      solar: true,
      smart: true,
      cladding: "Pedra" as const,
    };
    expect(parts(modified).some((p) => p.kind === "SolarPanel")).toBe(true);
    expect(parts(modified).some((p) => p.kind === "Cladding")).toBe(true);
    expect(
      BudgetEngine(modified, land).construction -
        BudgetEngine(d, land).construction,
    ).toBe(11700000);
  });
  it("aplica recuos, garagem, taxa de ocupação e pavimentos", () => {
    expect(
      checkDesign({ ...d, width: 21, depth: 33, floors: 2 }, land).length,
    ).toBeGreaterThan(2);
    expect(checkDesign({ ...d, garage: 3, depth: 10 }, land).join(" ")).toMatch(
      /garagem/,
    );
  });
  it("preserva hash após reordenar e transportar JSON, rejeita schema e extras", () => {
    const j = JSON.stringify(Object.fromEntries(Object.entries(d).reverse()));
    expect(verifyDesign(parseDesign(j), hashDesign(d))).toBe(true);
    expect(verifyDesign({ ...d, pool: true }, hashDesign(d))).toBe(false);
    expect(() => parseDesign(JSON.stringify({ ...d, foo: 1 }))).toThrow();
    expect(() =>
      parseDesign(JSON.stringify({ ...d, schemaVersion: 2 })),
    ).toThrow();
  });
});
describe("Simulação persistente", () => {
  let a: SimulationAdapter;
  beforeEach(() => {
    localStorage.clear();
    a = new SimulationAdapter(localStorage);
  });
  it("compra, emite certificado, debita o valor em wei e persiste", async () => {
    const before = await a.read();
    await a.execute({ type: "buy", lotId: 1 });
    const v = await new SimulationAdapter().read();
    expect(BigInt(before.balance) - BigInt(v.balance)).toBe(BigInt(land.wei));
    expect(v.nfts).toEqual([{ kind: "Land", id: 1, lotId: 1 }]);
    expect(v.txs[0].id).toMatch(/^SIM-/);
    await expect(a.execute({ type: "buy", lotId: 1 })).rejects.toThrow();
  });
  it("mantém o saldo e o NFT se a compra falhar", async () => {
    const v = await a.read();
    v.balance = "0";
    localStorage.setItem(storageKey, JSON.stringify(v));
    await expect(a.execute({ type: "buy", lotId: 1 })).rejects.toThrow(/Saldo/);
    expect((await a.read()).nfts).toHaveLength(0);
  });
  it("exige titular, associa hash a três propostas e permite um único aceite", async () => {
    const action = {
      type: "request" as const,
      lotId: 1,
      hash: hashDesign(d),
      cents: 35000000,
    };
    await expect(a.execute(action)).rejects.toThrow();
    await a.execute({ type: "buy", lotId: 1 });
    await a.execute(action);
    let v = await a.read();
    expect(v.quotes).toHaveLength(3);
    expect(v.quotes.every((q) => q.hash === action.hash)).toBe(true);
    await a.execute({ type: "accept", id: 2 });
    v = await a.read();
    expect(v.nfts[1].hash).toBe(action.hash);
    expect(v.quotes.map((q) => q.state)).toEqual([
      "CANCELLED",
      "ACCEPTED",
      "CANCELLED",
    ]);
    await expect(a.execute({ type: "accept", id: 1 })).rejects.toThrow();
  });
  it("um novo pedido invalida o anterior e a validade é verificada no aceite", async () => {
    await a.execute({ type: "buy", lotId: 1 });
    for (let i = 0; i < 2; i++)
      await a.execute({
        type: "request",
        lotId: 1,
        hash: hashDesign(d),
        cents: 8000,
      });
    const v = await a.read();
    expect(v.requests[0].open).toBe(false);
    v.quotes[3].until = Date.now() - 1;
    localStorage.setItem(storageKey, JSON.stringify(v));
    await expect(a.execute({ type: "accept", id: 4 })).rejects.toThrow();
    expect((await a.read()).quotes[3].state).toBe("EXPIRED");
  });
  it("restaura saldo e certificados sem alterar outro ambiente", async () => {
    localStorage.setItem("metareal:local", "isolado");
    await a.execute({ type: "buy", lotId: 1 });
    await a.execute({ type: "reset" });
    expect((await a.read()).nfts).toEqual([]);
    expect(localStorage.getItem("metareal:local")).toBe("isolado");
  });
});
describe("Carteira e rede", () => {
  it("bloqueia carteira desconectada, rede trocada, Mainnet e manifesto vazio", () => {
    expect(() => guardNetwork(31337, 31337, null)).toThrow(/Conecte/);
    expect(() => guardNetwork(1, 11155111, "0x1")).toThrow(/Rede/);
    expect(() => guardNetwork(1, 1, "0x1")).toThrow();
    expect(() => guardNetwork(31337, 31337, "0x1", false)).toThrow(/Contratos/);
    expect(() => guardNetwork(31337, 31337, "0x1")).not.toThrow();
  });
  it("traduz rejeição da carteira e saldo insuficiente", () => {
    expect(describeError({ code: 4001 })).toMatch(/recusou/);
    expect(describeError({ message: "insufficient funds" })).toMatch(
      /insuficiente/,
    );
  });
});
