import { writeFileSync, mkdirSync } from "node:fs";
const root = "https://rapporttecnologia.github.io/Rapport-MetaReal/";
mkdirSync("public/metadata", { recursive: true });
for (let id = 1; id <= 40; id++) {
  const i = (id - 1) % 20,
    name =
      id <= 20 ? "MetaReal Eusébio Garden" : "MetaReal Aquiraz Ocean Village",
    area = (22 + (i % 4)) * (34 + (i % 5));
  const label =
    String.fromCharCode(65 + Math.floor(i / 5)) +
    String((i % 5) + 1).padStart(2, "0");
  const metadata = {
    name: name + " · Lote " + label,
    description:
      "Certificado digital demonstrativo. Este lote é fictício e o NFT não representa propriedade imobiliária.",
    image: root + "assets/" + (id <= 20 ? "garden" : "ocean") + ".webp",
    attributes: [
      { trait_type: "Empreendimento", value: name },
      { trait_type: "Lote", value: label },
      { trait_type: "Área (m²)", value: area },
      { trait_type: "Ambiente", value: "Demonstração" },
    ],
  };
  writeFileSync(
    "public/metadata/lot-" + id + ".json",
    JSON.stringify(metadata, null, 2) + "\n",
  );
}
writeFileSync(
  "public/metadata/project.json",
  JSON.stringify(
    {
      name: "MetaReal · Projeto arquitetônico",
      description:
        "Certificado de contratação demonstrativa. O hash do projeto e a proposta aceita podem ser consultados no contrato.",
      image: root + "assets/residencia.webp",
      attributes: [{ trait_type: "Ambiente", value: "Demonstração" }],
    },
    null,
    2,
  ) + "\n",
);
