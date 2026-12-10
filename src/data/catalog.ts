export const estates = [
  {
    id: "garden",
    name: "Eusébio Garden",
    full: "MetaReal Eusébio Garden",
    city: "Eusébio",
    landscape: "Jardins e praças",
    short: "Viver entre jardins",
    description:
      "Alamedas arborizadas, praças de convivência e lotes generosos para casas que se abrem ao jardim.",
    amenities: ["Praça central", "Portaria", "Pista de caminhada"],
    image: "garden",
    from: 54000000,
  },
  {
    id: "ocean",
    name: "Aquiraz Ocean Village",
    full: "MetaReal Aquiraz Ocean Village",
    city: "Aquiraz",
    landscape: "Paisagem litorânea",
    short: "Morar perto do mar",
    description:
      "Varandas abertas, brisa do litoral e uma vila residencial inspirada na paisagem costeira do Ceará.",
    amenities: ["Clube de lazer", "Ciclovia", "Jardim costeiro"],
    image: "ocean",
    from: 62000000,
  },
] as const;
export type EstateId = (typeof estates)[number]["id"];
export type Lot = {
  id: number;
  estate: EstateId;
  block: string;
  number: number;
  width: number;
  depth: number;
  area: number;
  cents: number;
  wei: string;
  sun: string;
  x: number;
  z: number;
};
export function makeLot(id: number): Lot {
  const index = id <= 20 ? id - 1 : id - 21,
    col = index % 5,
    row = Math.floor(index / 5),
    estate = estates[id > 20 ? 1 : 0];
  const width = 22 + (index % 4),
    depth = 34 + (index % 5);
  return {
    id,
    estate: estate.id,
    block: row < 26 ? String.fromCharCode(65 + row) : "Q" + (row + 1),
    number: (index % 5) + 1,
    width,
    depth,
    area: width * depth,
    cents: estate.from + index * 750000,
    wei: String(BigInt(1 + ((id - 1) % 3)) * 10n ** 15n),
    sun: ["Nascente", "Norte", "Poente", "Sul"][index % 4],
    x: (col - 2) * 30,
    z: (row - 1.5) * 44,
  };
}
export const catalog = Array.from({ length: 40 }, (_, i) => makeLot(i + 1));
export const labelLot = (id: number) => {
  const l = makeLot(id);
  return id > 40
    ? "Lote " + id
    : "Lote " + l.block + String(l.number).padStart(2, "0");
};
export const brl = (cents: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    cents / 100,
  );
export const area = (m: number) =>
  new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(m) +
  " m²";
export const asset = (file: string) =>
  import.meta.env.BASE_URL + "assets/" + file;
export const date = (time: number) =>
  new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(time);
export const builders = [
  {
    id: "prime",
    name: "MetaReal Prime Engenharia",
    specialty: "Alto padrão",
    description: "Projetos de alto padrão com acompanhamento de acabamentos.",
    factor: 108,
    days: 240,
    wei: "3000000000000000",
  },
  {
    id: "eco",
    name: "MetaReal Eco Construções",
    specialty: "Construção sustentável",
    description: "Paisagismo, conforto térmico e soluções fotovoltaicas.",
    factor: 103,
    days: 210,
    wei: "2000000000000000",
  },
  {
    id: "modular",
    name: "MetaReal Modular Design",
    specialty: "Construção modular",
    description: "Sistemas modulares e execução em etapas.",
    factor: 97,
    days: 165,
    wei: "1000000000000000",
  },
];
export type Builder = (typeof builders)[number];
