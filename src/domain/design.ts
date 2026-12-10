import { z } from "zod";
import { keccak256, toHex } from "viem";
import prices from "../data/prices.json";
import type { Lot } from "../data/catalog";
const integer = (lo: number, hi: number) => z.number().int().min(lo).max(hi);
export const schema = z
  .object({
    schemaVersion: z.literal(1),
    lotId: integer(1, 100000),
    template: integer(0, 4),
    width: z.number().min(5).max(40).multipleOf(0.1),
    depth: z.number().min(5).max(60).multipleOf(0.1),
    floors: integer(1, 2),
    finish: z.enum(["Convencional", "Superior", "Alto padrão", "Luxo"]),
    cladding: z.enum(["Reboco", "Madeira", "Pedra"]),
    color: z.string().regex(/^#[a-fA-F0-9]{6}$/),
    roof: z.enum(["Plana", "Inclinada"]),
    windows: integer(2, 14),
    doors: integer(1, 4),
    garage: integer(0, 3),
    pool: z.boolean(),
    garden: z.boolean(),
    gourmet: z.boolean(),
    solar: z.boolean(),
    smart: z.boolean(),
    charger: z.boolean(),
    balcony: z.boolean(),
    contingency: integer(0, 30),
  })
  .strict();
export type Design = z.infer<typeof schema>;
export const models = [
  ["Térrea contemporânea", 10, 12, 1],
  ["Térrea premium", 10, 16, 1],
  ["Duplex contemporâneo", 10, 11, 2],
  ["Tropical com piscina", 13, 20, 1],
  ["Residência minimalista", 12, 15, 1],
] as const;
export const extras = {
  pool: "Piscina",
  solar: "Energia fotovoltaica",
  smart: "Automação residencial",
  garden: "Paisagismo",
  gourmet: "Área gourmet",
  charger: "Recarga veicular",
  balcony: "Varanda",
} as const;
export function designFor(lotId: number, template = 0): Design {
  const [, width, depth, floors] = models[template];
  return {
    schemaVersion: 1,
    lotId,
    template,
    width,
    depth,
    floors,
    finish: "Superior",
    cladding: "Reboco",
    color: "#ded3bc",
    roof: "Plana",
    windows: 4,
    doors: 1,
    garage: 1,
    pool: template === 3,
    garden: true,
    gourmet: false,
    solar: false,
    smart: false,
    charger: false,
    balcony: template === 2,
    contingency: 10,
  };
}
/** Frente de 5 m, fundos de 3 m e laterais de 1,5 m. Anexos ocupam faixas distintas. */
export function checkDesign(d: Design, l: Lot): string[] {
  const errors: string[] = [];
  const left = d.garage ? 3 : 0,
    right = d.gourmet ? 3.5 : 0,
    back = d.pool ? 5 : 0,
    front = d.balcony ? 1.5 : 0;
  if (d.width + left + right > l.width - 3)
    errors.push(
      "A largura com os anexos ultrapassa os recuos laterais de 1,5 m.",
    );
  if (d.depth + back + front > l.depth - 8)
    errors.push(
      "A profundidade com os anexos ultrapassa os recuos de 5 m na frente e 3 m nos fundos.",
    );
  if (d.garage * 5 > d.depth)
    errors.push("A garagem em fila excede a profundidade da residência.");
  if (
    d.width * d.depth +
      d.garage * 15 +
      (d.gourmet ? 12.25 : 0) +
      (d.balcony ? d.width * 1.5 : 0) >
    l.area * 0.6
  )
    errors.push("A área coberta excede a ocupação máxima fictícia de 60%.");
  if (d.template !== 2 && d.floors > 1)
    errors.push("Este modelo permite apenas um pavimento.");
  return errors;
}
export function parseDesign(text: string): Design {
  return schema.parse(JSON.parse(text));
}
function canonical(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(canonical);
  if (v !== null && typeof v === "object")
    return Object.fromEntries(
      Object.entries(v)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([k, x]) => [k, canonical(x)]),
    );
  return v;
}
/** UTF-8, chaves ordenadas e schema explícito. Os identificadores de rascunho ficam fora do hash. */
export const hashDesign = (d: Design) =>
  keccak256(toHex(JSON.stringify(canonical(schema.parse(d)))));
export const verifyDesign = (d: Design, expected: string) =>
  hashDesign(d).toLowerCase() === expected.trim().toLowerCase();
export type Line = {
  item: string;
  quantity: number;
  unit: string;
  unitCents: number;
  cents: number;
};
export function BudgetEngine(d: Design, l: Lot) {
  const lines: Line[] = [];
  function add(
    item: string,
    quantity: number,
    unit: string,
    unitCents: number,
  ) {
    if (quantity)
      lines.push({
        item,
        quantity,
        unit,
        unitCents,
        cents: Math.round(quantity * unitCents),
      });
  }
  const sqm = Math.round(d.width * d.depth * d.floors * 100) / 100;
  add("Construção convencional", sqm, "m²", prices.finish.Convencional);
  if (d.finish !== "Convencional")
    add(
      "Acréscimo de acabamento " + d.finish,
      sqm,
      "m²",
      prices.finish[d.finish] - prices.finish.Convencional,
    );
  for (const [key, label] of Object.entries(extras) as [
    keyof typeof extras,
    string,
  ][])
    if (d[key]) add(label, 1, "conj.", prices.extra[key]);
  add("Garagem", d.garage, "vaga", prices.extra.garage);
  if (prices.cladding[d.cladding])
    add("Fachada em " + d.cladding, 1, "conj.", prices.cladding[d.cladding]);
  if (prices.roof[d.roof])
    add("Cobertura inclinada", 1, "conj.", prices.roof[d.roof]);
  const construction = lines.reduce((s, x) => s + x.cents, 0),
    reserve = Math.round((construction * d.contingency) / 100);
  return {
    lines,
    land: l.cents,
    construction,
    reserve,
    service: construction + reserve,
    total: l.cents + construction + reserve,
    sqm,
  };
}
