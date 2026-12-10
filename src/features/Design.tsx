import { useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowRight, Download, Copy, Save } from "lucide-react";
import { useApp } from "../app/context";
import { area, brl, labelLot, type Lot } from "../data/catalog";
import {
  BudgetEngine,
  checkDesign,
  designFor,
  extras,
  hashDesign,
  models,
  parseDesign,
  verifyDesign,
  type Design,
} from "../domain/design";
import { parts } from "../engine/parts";
import { Back, dl, Title, Viewer, useSceneMode } from "../ui/shared";
export function Configurator() {
  const id = Number(useParams().id),
    { v, loadDraft } = useApp(),
    l = v.lots.find((x) => x.id === id);
  if (!l)
    return (
      <section className="page">
        <Back to="/patrimonio">Meu patrimônio</Back>
        <p>Selecione um terreno do catálogo.</p>
      </section>
    );
  return <Editor key={(v.wallet ?? "") + id} lot={l} initial={loadDraft(id)} />;
}
function Editor({ lot, initial }: { lot: Lot; initial: Design }) {
  const { save, setNotice } = useApp(),
    [d, set] = useState(initial),
    [expected, setExpected] = useState(""),
    [three, setThree] = useSceneMode(),
    canvas = useRef<HTMLCanvasElement | null>(null);
  const navigate = useNavigate(),
    budget = BudgetEngine(d, lot),
    errors = checkDesign(d, lot),
    hash = hashDesign(d);
  function change<K extends keyof Design>(k: K, value: Design[K]) {
    set({ ...d, [k]: value });
  }
  function numeric(
    k:
      | "width"
      | "depth"
      | "floors"
      | "windows"
      | "doors"
      | "garage"
      | "contingency",
    label: string,
    min: number,
    max: number,
    step = 1,
  ) {
    return (
      <label>
        {label}
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={d[k]}
          onChange={(e) => {
            const n = e.target.valueAsNumber;
            if (Number.isFinite(n) && n >= min && n <= max)
              change(
                k,
                Math.round(n / step) * step === n
                  ? n
                  : Number((Math.round(n / step) * step).toFixed(1)),
              );
          }}
        />
      </label>
    );
  }
  function select<K extends "finish" | "roof" | "cladding">(
    k: K,
    label: string,
    options: Design[K][],
  ) {
    return (
      <label>
        {label}
        <select
          value={d[k]}
          onChange={(e) => change(k, e.target.value as Design[K])}
        >
          {options.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
    );
  }
  function keep(copy = false) {
    save(d, copy);
    setNotice(
      copy ? "Cópia do projeto salva." : "Projeto salvo neste navegador.",
    );
  }
  return (
    <section className="page">
      <Back to={"/visita/" + lot.estate}>{labelLot(lot.id)}</Back>
      <Title
        section="Ateliê de arquitetura"
        text="Escolha o modelo e acompanhe como cada alteração afeta a residência e o orçamento."
      >
        Configurar residência
      </Title>
      <div className="design-grid">
        <div className="panel form">
          <label>
            Modelo arquitetônico
            <select
              value={d.template}
              onChange={(e) => set(designFor(lot.id, Number(e.target.value)))}
            >
              {models.map(([n, w, z, f], i) => (
                <option key={n} value={i}>
                  {n} · {area(w * z * f)}
                </option>
              ))}
            </select>
          </label>
          <div className="fields">
            {numeric("width", "Largura (m)", 5, 40, 0.1)}
            {numeric("depth", "Profundidade (m)", 5, 60, 0.1)}
            {numeric("floors", "Pavimentos", 1, d.template === 2 ? 2 : 1)}
            {select("finish", "Acabamento", [
              "Convencional",
              "Superior",
              "Alto padrão",
              "Luxo",
            ])}
            {select("cladding", "Material da fachada", [
              "Reboco",
              "Madeira",
              "Pedra",
            ])}
            <label>
              Cor da fachada
              <input
                type="color"
                value={d.color}
                onChange={(e) => change("color", e.target.value)}
              />
            </label>
            {select("roof", "Cobertura", ["Plana", "Inclinada"])}
            {numeric("garage", "Vagas de garagem", 0, 3)}
            {numeric("doors", "Portas externas", 1, 4)}
            {numeric("windows", "Janelas por piso", 2, 14)}
          </div>
          <fieldset>
            <legend>Equipamentos e áreas externas</legend>
            {(Object.keys(extras) as (keyof typeof extras)[]).map((k) => (
              <label className="check" key={k}>
                <input
                  type="checkbox"
                  checked={d[k]}
                  onChange={(e) => change(k, e.target.checked)}
                />
                {extras[k]}
              </label>
            ))}
          </fieldset>
          {numeric("contingency", "Contingência da obra (%)", 0, 30)}
        </div>
        <div>
          <div className="panel">
            <div className="toolbar">
              <strong>Prévia da residência</strong>
              <div className="seg">
                <button onClick={() => setThree(false)} aria-pressed={!three}>
                  Planta 2D
                </button>
                <button onClick={() => setThree(true)} aria-pressed={three}>
                  3D
                </button>
              </div>
            </div>
            {three ? (
              <div className="canvas">
                <Viewer
                  design={d}
                  onCanvas={(c) => (canvas.current = c)}
                  onFailure={() => setThree(false)}
                />
              </div>
            ) : (
              <svg
                className="floorplan"
                viewBox={[
                  -lot.width / 2 - 2,
                  -lot.depth / 2 - 2,
                  lot.width + 4,
                  lot.depth + 4,
                ].join(" ")}
                role="img"
                aria-label="Planta esquemática dos componentes configurados"
              >
                <rect
                  x={-lot.width / 2}
                  y={-lot.depth / 2}
                  width={lot.width}
                  height={lot.depth}
                  fill="#dce8ce"
                  stroke="#698263"
                  strokeWidth=".14"
                />
                <rect
                  x={-lot.width / 2 + 1.5}
                  y={-lot.depth / 2 + 3}
                  width={lot.width - 3}
                  height={lot.depth - 8}
                  fill="none"
                  stroke="#76916d"
                  strokeWidth=".15"
                  strokeDasharray=".5 .35"
                />
                {parts(d)
                  .filter(
                    (p) => !["Floor", "Foundation", "Roof"].includes(p.kind),
                  )
                  .map((p) => (
                    <rect
                      key={p.id}
                      x={p.at[0] - p.size[0] / 2}
                      y={p.at[2] - p.size[2] / 2}
                      width={p.size[0]}
                      height={p.size[2]}
                      fill={p.color}
                      stroke="#4f594a"
                      strokeWidth=".06"
                    >
                      <title>{p.kind}</title>
                    </rect>
                  ))}
              </svg>
            )}
            <div className="toolbar">
              <span>
                {area(budget.sqm)} · {d.floors} pav.
              </span>
              <b>{brl(budget.total)}</b>
            </div>
          </div>
          {errors.map((e) => (
            <p role="alert" className="warning" key={e}>
              {e}
            </p>
          ))}
          <div className="actions">
            <button disabled={!!errors.length} onClick={() => keep()}>
              <Save size={15} /> Salvar projeto
            </button>
            <button disabled={!!errors.length} onClick={() => keep(true)}>
              <Copy size={15} /> Duplicar
            </button>
            <button onClick={() => set(designFor(lot.id, d.template))}>
              Restaurar modelo
            </button>
            <button
              className="primary"
              disabled={!!errors.length}
              onClick={() => {
                keep();
                navigate("/orcamento/" + lot.id);
              }}
            >
              Ver orçamento <ArrowRight size={16} />
            </button>
          </div>
          <details className="panel">
            <summary>Arquivos e verificação de integridade</summary>
            <div className="form">
              <code>{hash}</code>
              <div className="actions">
                <button
                  onClick={() =>
                    dl(
                      "projeto-" + lot.id + ".json",
                      JSON.stringify(d, null, 2),
                    )
                  }
                >
                  <Download size={15} /> Exportar JSON
                </button>
                {three && (
                  <button
                    onClick={() => {
                      const a = document.createElement("a");
                      if (canvas.current) {
                        a.href = canvas.current.toDataURL("image/png");
                        a.download = "residencia.png";
                        a.click();
                      }
                    }}
                  >
                    Salvar imagem 3D
                  </button>
                )}
              </div>
              <label>
                Importar configuração JSON
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={async (e) => {
                    try {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const imported = parseDesign(await file.text());
                      if (imported.lotId !== lot.id)
                        throw Error("O projeto pertence a outro terreno.");
                      set(imported);
                      setNotice("Arquivo importado.");
                    } catch {
                      setNotice(
                        "Arquivo inválido ou pertencente a outro terreno.",
                      );
                    }
                  }}
                />
              </label>
              <label>
                Hash para conferir
                <input
                  value={expected}
                  onChange={(e) => setExpected(e.target.value)}
                  placeholder="0x…"
                />
              </label>
              {expected && (
                <p>
                  {verifyDesign(d, expected)
                    ? "Integridade confirmada."
                    : "O hash informado difere do projeto."}
                </p>
              )}
              <small>
                Guarde o JSON para recuperar o projeto em outro dispositivo. O
                hash permite verificar o arquivo.
              </small>
            </div>
          </details>
        </div>
      </div>
    </section>
  );
}
export function Budget() {
  const { v, loadDraft, run, busy } = useApp(),
    id = Number(useParams().id),
    l = v.lots.find((x) => x.id === id),
    nav = useNavigate();
  if (!l)
    return (
      <section className="page">
        <Back to="/patrimonio">Meu patrimônio</Back>
        <p>Selecione um projeto.</p>
      </section>
    );
  const d = loadDraft(id),
    b = BudgetEngine(d, l),
    hash = hashDesign(d),
    invalid = checkDesign(d, l);
  const all = [
    ...b.lines,
    {
      item: "Reserva de contingência",
      quantity: d.contingency,
      unit: "%",
      unitCents: null,
      cents: b.reserve,
    },
    {
      item: "Terreno",
      quantity: 1,
      unit: "lote",
      unitCents: l.cents,
      cents: l.cents,
    },
  ];
  function exportCsv() {
    const csv = [
      [
        "Item",
        "Quantidade",
        "Unidade",
        "Preço unitário (centavos)",
        "Total (centavos)",
      ],
      ...all.map((x) => [
        x.item,
        x.quantity,
        x.unit,
        x.unitCents ?? "",
        x.cents,
      ]),
      ["Investimento total", "", "", "", b.total],
    ]
      .map((row) =>
        row
          .map((cell) => '"' + String(cell).replaceAll('"', '""') + '"')
          .join(";"),
      )
      .join("\r\n");
    dl("orcamento.csv", "\ufeff" + csv, "text/csv;charset=utf-8");
  }
  return (
    <section className="page">
      <Back to={"/projeto/" + id}>Configurador</Back>
      <Title
        section={labelLot(id) + " · Simulador financeiro"}
        text={"Modelo " + models[d.template][0] + " · " + area(b.sqm)}
      >
        Orçamento da residência
      </Title>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {["Item", "Quantidade", "Unidade", "Preço unitário", "Total"].map(
                (h) => (
                  <th key={h}>{h}</th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {all.map((x) => (
              <tr key={x.item}>
                <td>{x.item}</td>
                <td>{x.quantity}</td>
                <td>{x.unit}</td>
                <td>{x.unitCents === null ? "—" : brl(x.unitCents)}</td>
                <td>{brl(x.cents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <dl className="facts totals">
        <dt>Subtotal da obra</dt>
        <dd>{brl(b.construction)}</dd>
        <dt>Obra com contingência</dt>
        <dd>{brl(b.service)}</dd>
        <dt>Investimento com terreno</dt>
        <dd>{brl(b.total)}</dd>
      </dl>
      <div className="actions">
        <button
          onClick={() =>
            dl(
              "orcamento.json",
              JSON.stringify({ designHash: hash, ...b }, null, 2),
            )
          }
        >
          Exportar JSON
        </button>
        <button onClick={exportCsv}>Exportar CSV</button>
        <button onClick={() => window.print()}>Imprimir</button>
        <button
          className="primary"
          disabled={
            busy ||
            !v.ready ||
            l.status !== "owned" ||
            !!invalid.length ||
            v.nfts.some((n) => n.kind === "Project" && n.lotId === id)
          }
          onClick={async () => {
            if (
              await run({ type: "request", lotId: id, hash, cents: b.service })
            )
              nav("/construtoras/" + id);
          }}
        >
          Solicitar propostas <ArrowRight size={15} />
        </button>
      </div>
      {l.status !== "owned" && (
        <p>Adquira o terreno na visita para solicitar propostas.</p>
      )}
      <Link to={"/construtoras/" + id}>Consultar propostas deste lote</Link>
    </section>
  );
}
