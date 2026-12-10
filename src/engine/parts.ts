import type { Design } from "../domain/design";
type Triple = [number, number, number];
export type Part = {
  id: string;
  kind: string;
  size: Triple;
  at: Triple;
  color: string;
  angle?: number;
  unit: string;
  costGroup: string;
};
/** Dimensões em metros, Y vertical. Piso e cobertura integram o preço-base por m². */
export function parts(d: Design): Part[] {
  const out: Part[] = [];
  const w = d.width,
    z = d.depth,
    h = 3 * d.floors;
  function add(
    kind: string,
    size: Triple,
    at: Triple,
    color: string,
    group = "base",
    unit = "conj.",
    angle?: number,
  ) {
    out.push({
      id: kind + "-" + out.length,
      kind,
      size,
      at,
      color,
      angle,
      unit,
      costGroup: group,
    });
  }
  add("Foundation", [w + 0.5, 0.35, z + 0.5], [0, 0.16, 0], "#a8a49a");
  for (let f = 0; f < d.floors; f++) {
    add("Floor", [w + 0.24, 0.17, z + 0.24], [0, f * 3 + 0.35, 0], "#d6c9aa");
    add("Wall", [w, 2.85, z], [0, f * 3 + 1.82, 0], d.color);
    for (let j = 0; j < d.windows; j++) {
      const back = j % 2 === 1,
        count = Math.ceil(d.windows / 2),
        x = ((Math.floor(j / 2) + 0.5) / count - 0.5) * w;
      add(
        "Window",
        [Math.min((w / count) * 0.72, 2), 1.25, 0.12],
        [x, f * 3 + 2.22, back ? -z / 2 - 0.07 : z / 2 + 0.07],
        "#52777b",
      );
    }
  }
  for (let j = 0; j < d.doors; j++)
    add(
      "Door",
      [0.13, 2.1, 0.93],
      [w / 2 + 0.07, 1.39, -z / 2 + ((j + 0.5) * z) / d.doors],
      "#78573b",
    );
  if (d.cladding !== "Reboco")
    add(
      "Cladding",
      [0.16, h, z * 0.45],
      [-w / 2 - 0.09, h / 2 + 0.33, 0],
      d.cladding === "Madeira" ? "#986a45" : "#a6a18b",
      "cladding",
    );
  add(
    "Roof",
    [w + 0.65, 0.38, z + 0.65],
    [0, h + 0.46, 0],
    "#e9e4d6",
    "roof",
    "conj.",
    d.roof === "Inclinada" ? 0.09 : 0,
  );
  if (d.garage) {
    add(
      "Garage",
      [3, 0.18, d.garage * 5],
      [-w / 2 - 1.5, 2.8, 0],
      "#a6a18f",
      "garage",
      "vaga",
    );
    for (const s of [-1, 1])
      add(
        "Pillar",
        [0.18, 2.7, 0.18],
        [-w / 2 - 2.85, 1.45, s * (d.garage * 2.5 - 0.2)],
        "#766854",
        "garage",
      );
  }
  if (d.pool) {
    add(
      "Pool",
      [Math.min(w, 7), 0.23, 3.8],
      [0, 0.16, -z / 2 - 2.55],
      "#5dadae",
      "pool",
    );
  }
  if (d.garden) {
    for (let i = 0; i < 4; i++)
      add(
        "Garden",
        [0.8, 0.6, 0.8],
        [-w / 2 + (i * w) / 4, 0.32, z / 2 + 2.4],
        "#5f8057",
        "garden",
      );
  }
  if (d.solar)
    for (let i = 0; i < 3; i++)
      add(
        "SolarPanel",
        [w * 0.22, 0.15, z * 0.3],
        [(i - 1) * w * 0.25, h + 0.76, -z * 0.16],
        "#284b66",
        "solar",
      );
  if (d.balcony) {
    add(
      "Balcony",
      [w, 0.18, 1.5],
      [0, d.floors === 2 ? 3.3 : 0.4, z / 2 + 0.75],
      "#b78f63",
      "balcony",
    );
    add(
      "Fence",
      [w, 0.72, 0.09],
      [0, d.floors === 2 ? 3.74 : 0.83, z / 2 + 1.46],
      "#8b978b",
      "balcony",
    );
  }
  if (d.gourmet) {
    add(
      "GourmetArea",
      [3.5, 0.18, 3.5],
      [w / 2 + 1.75, 0.15, 0],
      "#c6b398",
      "gourmet",
    );
    for (let i = 0; i < 6; i++)
      add(
        "Pergola",
        [0.17, 0.18, 3.5],
        [w / 2 + 0.22 + i * 0.57, 2.9, 0],
        "#875c3f",
        "gourmet",
      );
  }
  const xOffset = ((d.garage ? 3 : 0) - (d.gourmet ? 3.5 : 0)) / 2;
  const zOffset = -1 + ((d.pool ? 5 : 0) - (d.balcony ? 1.5 : 0)) / 2;
  for (const part of out) {
    part.at[0] += xOffset;
    part.at[2] += zOffset;
  }
  return out;
}
