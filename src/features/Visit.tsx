import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight, Box, Map, RotateCcw } from "lucide-react";
import { estates, labelLot, area, brl } from "../data/catalog";
import { labels } from "../blockchain/types";
import { useApp } from "../app/context";
import { Back, Viewer, eth, Title, useSceneMode } from "../ui/shared";
import type { CameraMode, Quality } from "../engine/Scene";
export default function Visit() {
  const { id } = useParams();
  const e = estates.find((x) => x.id === id),
    { v, busy, run, mode } = useApp();
  const [pick, setPick] = useState(0),
    [three, setThree] = useSceneMode(),
    [camera, setCamera] = useState<CameraMode>("Isométrica"),
    [quality, setQuality] = useState<Quality>("Low"),
    [reset, setReset] = useState(0),
    [review, setReview] = useState(false),
    [diagnosis, setDiagnosis] = useState(false),
    [fps, setFps] = useState(0);
  if (!e) return <Back to="/empreendimentos">Empreendimentos</Back>;
  const lots = v.lots.filter((l) => l.estate === e.id),
    lot = lots.find((l) => l.id === pick) ?? lots[0];
  function select(n: number) {
    setPick(n);
    setReview(false);
  }
  return (
    <section className="page">
      <Back to={"/empreendimentos/" + e.id}>{e.name}</Back>
      <Title
        section="Visita virtual"
        text="Selecione um terreno para consultar suas medidas, orientação solar e condições de aquisição."
      >
        {e.name}
      </Title>
      <div className="visit-grid">
        <div className="panel">
          <div className="toolbar">
            <div className="seg">
              <button aria-pressed={!three} onClick={() => setThree(false)}>
                <Map size={15} /> Mapa 2D
              </button>
              <button aria-pressed={three} onClick={() => setThree(true)}>
                <Box size={15} /> Maquete 3D
              </button>
            </div>
            {three && (
              <button
                aria-label="Restaurar câmera"
                onClick={() => {
                  setCamera("Isométrica");
                  setReset((x) => x + 1);
                }}
              >
                <RotateCcw size={16} />
              </button>
            )}
          </div>
          {three ? (
            <>
              <div className="canvas">
                <Viewer
                  lots={lots}
                  selected={lot?.id}
                  select={select}
                  mode={camera}
                  quality={quality}
                  reset={reset}
                  onFailure={() => setThree(false)}
                  report={diagnosis ? setFps : undefined}
                />
              </div>
              <div className="toolbar compact">
                <label>
                  Vista
                  <select
                    aria-label="Vista da câmera"
                    value={camera}
                    onChange={(e) => setCamera(e.target.value as CameraMode)}
                  >
                    {["Isométrica", "Aérea", "Aproximação", "Caminhar"].map(
                      (o) => (
                        <option key={o}>{o}</option>
                      ),
                    )}
                  </select>
                </label>
                <label>
                  Qualidade
                  <select
                    aria-label="Qualidade gráfica"
                    value={quality}
                    onChange={(e) => setQuality(e.target.value as Quality)}
                  >
                    {["Low", "Medium", "High"].map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </select>
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.checked)}
                  />{" "}
                  Diagnóstico {diagnosis && fps + " FPS em movimento"}
                </label>
              </div>
              <p className="hint">
                {camera === "Caminhar"
                  ? "Clique na cena. Use WASD ou setas e mova o mouse. Pressione Esc para liberar o ponteiro."
                  : "Arraste para girar. Use a roda para aproximar. Em telas táteis, mova dois dedos para ampliar ou deslocar."}
              </p>
            </>
          ) : (
            <div className="map2d">
              <div className="map-head">
                <span>Planta do loteamento</span>
                <span>↑ N</span>
              </div>
              {[...new Set(lots.map((l) => l.block))].map((block) => (
                <div className="block" key={block}>
                  <small>Quadra {block}</small>
                  <div className="lot-row">
                    {lots
                      .filter((l) => l.block === block)
                      .map((l) => (
                        <button
                          key={l.id}
                          className={
                            "tile " +
                            l.status +
                            (lot?.id === l.id ? " selected" : "")
                          }
                          onClick={() => select(l.id)}
                          aria-pressed={lot?.id === l.id}
                          aria-label={labelLot(l.id) + " · " + labels[l.status]}
                        >
                          <b>
                            {l.id > 40
                              ? l.id
                              : l.block + String(l.number).padStart(2, "0")}
                          </b>
                          <small>{labels[l.status]}</small>
                        </button>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="legend">
            {Object.entries({ ...labels, selected: "Selecionado" }).map(
              ([k, s]) => (
                <span key={k}>
                  <i className={k} />
                  {s}
                </span>
              ),
            )}
          </div>
          {three && lots.length > 0 && (
            <label className="hint">
              Selecionar pelo identificador
              <select
                value={lot.id}
                onChange={(e) => select(Number(e.target.value))}
              >
                {lots.map((l) => (
                  <option value={l.id} key={l.id}>
                    {labelLot(l.id)} · {labels[l.status]}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        <aside className="panel side">
          {lot ? (
            <>
              <span className="kicker">
                <i />
                {labels[lot.status]}
              </span>
              <h2>{labelLot(lot.id)}</h2>
              <dl className="facts">
                <dt>Quadra</dt>
                <dd>{lot.block}</dd>
                <dt>Dimensões</dt>
                <dd>
                  {lot.width} × {lot.depth} m
                </dd>
                <dt>Área</dt>
                <dd>{area(lot.area)}</dd>
                <dt>Orientação</dt>
                <dd>{lot.sun}</dd>
                <dt>Valor ilustrativo</dt>
                <dd>{brl(lot.cents)}</dd>
                <dt>
                  {mode === "simulation" ? "Valor simulado" : "Valor de teste"}
                </dt>
                <dd>{eth(lot.wei)}</dd>
              </dl>
              <p className="hint">
                Recuos de 5 m à frente, 3 m aos fundos e 1,5 m nas laterais.
                Ocupação de até 60% e dois pavimentos.
              </p>
              {lot.status === "owned" ? (
                <>
                  <div className="success">
                    Land NFT #{lot.id} · Terreno adquirido
                  </div>
                  <Link className="button primary" to={"/projeto/" + lot.id}>
                    Configurar residência <ArrowRight size={16} />
                  </Link>
                </>
              ) : review ? (
                <div className="confirm">
                  <b>Confirmar aquisição por {eth(lot.wei)}?</b>
                  <p>
                    O certificado será associado à sua carteira neste ambiente.
                  </p>
                  <button
                    className="primary"
                    disabled={busy || !v.ready}
                    onClick={async () => {
                      if (await run({ type: "buy", lotId: lot.id }))
                        setReview(false);
                    }}
                  >
                    Confirmar aquisição
                  </button>{" "}
                  <button onClick={() => setReview(false)}>Cancelar</button>
                </div>
              ) : (
                <button
                  className="primary"
                  disabled={!v.ready || lot.status !== "available" || busy}
                  onClick={() => setReview(true)}
                >
                  Adquirir terreno
                </button>
              )}
            </>
          ) : (
            <p>{v.message}</p>
          )}
          {!v.ready && <Link to="/web3">Central Web3</Link>}
        </aside>
      </div>
    </section>
  );
}
