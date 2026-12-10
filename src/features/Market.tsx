import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowUpRight, Building2, FileBadge, LandPlot } from "lucide-react";
import { useApp } from "../app/context";
import { brl, date, labelLot } from "../data/catalog";
import { models } from "../domain/design";
import { states, type Tx } from "../blockchain/types";
import { eth, short, Title } from "../ui/shared";
export function History({ txs, sepolia }: { txs: Tx[]; sepolia: boolean }) {
  return txs.length ? (
    <div className="list">
      {txs.map((t) => (
        <article key={t.id}>
          <div>
            <b>{t.label}</b>
            <small>
              {date(t.date)} ·{" "}
              {t.pending ? "Pendente" : t.failed ? "Revertida" : "Confirmada"}
            </small>
          </div>
          <div>
            <b>{eth(t.wei)}</b>
            {sepolia && /^0x[0-9a-f]{64}$/i.test(t.id) ? (
              <a
                href={"https://sepolia.etherscan.io/tx/" + t.id}
                target="_blank"
                rel="noreferrer"
              >
                {short(t.id)} ↗
              </a>
            ) : (
              <small>{short(t.id)}</small>
            )}
          </div>
        </article>
      ))}
    </div>
  ) : (
    <p className="muted">Nenhuma transação neste navegador e ambiente.</p>
  );
}
export function Marketplace() {
  const { v, busy, run, mode } = useApp(),
    filter = Number(useParams().id),
    [review, setReview] = useState(0);
  const requests = v.requests.filter(
    (r) =>
      (!filter || r.lotId === filter) &&
      r.buyer.toLowerCase() === v.wallet?.toLowerCase(),
  );
  const quotes = v.quotes.filter((q) =>
    requests.some((r) => r.id === q.requestId),
  );
  return (
    <section className="page">
      <Title
        section="Marketplace"
        text="Compare o orçamento, o valor de teste e o prazo de execução antes de aceitar uma proposta."
      >
        Construtoras
      </Title>
      {mode === "simulation" && (
        <div className="three-col builders">
          {v.builders.map((b) => (
            <article key={b.id}>
              <Building2 size={25} />
              <small>{b.specialty}</small>
              <h3>{b.name}</h3>
              <p>{b.description}</p>
              <b>{b.days} dias estimados</b>
            </article>
          ))}
        </div>
      )}
      <h2>{filter ? "Propostas · " + labelLot(filter) : "Minhas propostas"}</h2>
      {!requests.length && (
        <p>
          Abra o orçamento de um terreno adquirido e escolha{" "}
          <b>Solicitar propostas</b>.{" "}
          <Link to="/patrimonio">Meu patrimônio</Link>
        </p>
      )}
      {requests
        .slice()
        .reverse()
        .map((r) => (
          <article className="panel request" key={r.id}>
            <div className="section-head">
              <div>
                <span className="kicker">Pedido #{r.id}</span>
                <h3>{labelLot(r.lotId)}</h3>
                <small>
                  Projeto <code title={r.hash}>{short(r.hash)}</code>
                </small>
              </div>
              {r.open && (
                <button
                  disabled={busy}
                  onClick={() => run({ type: "cancel", id: r.id })}
                >
                  Cancelar solicitação
                </button>
              )}
            </div>
            {!quotes.some((q) => q.requestId === r.id) && (
              <p>
                {r.open
                  ? "Aguardando uma proposta de construtora autorizada."
                  : "Solicitação encerrada."}
              </p>
            )}
            {quotes
              .filter((q) => q.requestId === r.id)
              .map((q) => (
                <div className="quote" key={q.id}>
                  <div>
                    <b>
                      {v.builders.find((b) => b.id === q.builder)?.name ??
                        short(q.builder)}
                    </b>
                    <p>
                      {brl(q.cents)} · {q.days} dias · Validade {date(q.until)}
                    </p>
                    <small>
                      Proposta #{q.id} · {states[q.state]}
                    </small>
                  </div>
                  <div>
                    <strong>{eth(q.wei)}</strong>
                    {q.state === "QUOTED" && r.open && (
                      <div className="actions">
                        {review === q.id ? (
                          <>
                            <button
                              className="primary"
                              disabled={busy}
                              onClick={async () => {
                                await run({ type: "accept", id: q.id });
                                setReview(0);
                              }}
                            >
                              Confirmar contratação
                            </button>
                            <button onClick={() => setReview(0)}>Voltar</button>
                          </>
                        ) : (
                          <>
                            <button
                              disabled={busy}
                              onClick={() => setReview(q.id)}
                            >
                              Aceitar proposta
                            </button>
                            <button
                              disabled={busy}
                              onClick={() => run({ type: "reject", id: q.id })}
                            >
                              Recusar
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
          </article>
        ))}
      <Link className="text-link" to="/patrimonio">
        Consultar meu patrimônio <ArrowUpRight size={15} />
      </Link>
    </section>
  );
}
export function Portfolio() {
  const { v, drafts, mode, selectDraft } = useApp();
  const owned = v.lots.filter((l) => l.status === "owned");
  return (
    <section className="page">
      <Title
        section={
          mode === "simulation" ? "Carteira demonstrativa" : "Carteira de teste"
        }
        text="Terrenos, certificados e projetos associados ao ambiente selecionado."
      >
        Meu patrimônio
      </Title>
      <div className="metrics">
        {[
          [owned.length, "Terrenos adquiridos"],
          [v.nfts.length, "Certificados NFT"],
          [drafts.length, "Projetos salvos"],
        ].map(([n, s]) => (
          <div key={s}>
            <strong>{n}</strong>
            <span>{s}</span>
          </div>
        ))}
      </div>
      <h2>Meus terrenos</h2>
      {!owned.length && (
        <p>
          A sua carteira ainda não possui terrenos.{" "}
          <Link to="/empreendimentos">Explorar empreendimentos</Link>
        </p>
      )}
      <div className="list">
        {owned.map((l) => (
          <article key={l.id}>
            <div>
              <LandPlot />
              <b>{labelLot(l.id)}</b>
              <small>
                {l.estate === "garden"
                  ? "Eusébio Garden"
                  : "Aquiraz Ocean Village"}{" "}
                · {l.area} m²
              </small>
            </div>
            <div>
              <Link to={"/projeto/" + l.id}>Configurar residência</Link>
              <Link to={"/orcamento/" + l.id}>Orçamento</Link>
              <Link to={"/construtoras/" + l.id}>Propostas e contratação</Link>
            </div>
          </article>
        ))}
      </div>
      <h2>Certificados digitais</h2>
      {!v.nfts.length && <p>Nenhum certificado emitido.</p>}
      <div className="cert-grid">
        {v.nfts.map((n) => (
          <article className="certificate" key={n.kind + n.id}>
            <FileBadge />
            <small>
              {mode === "simulation"
                ? "NFT demonstrativo"
                : "ERC-721 · rede de teste"}
            </small>
            <h3>
              {n.kind} NFT #{n.id}
            </h3>
            <p>{labelLot(n.lotId)}</p>
            {n.hash && <code title={n.hash}>{short(n.hash)}</code>}
          </article>
        ))}
      </div>
      <h2>Projetos salvos</h2>
      {!drafts.length && (
        <p>Os rascunhos salvos neste navegador aparecem aqui.</p>
      )}
      <div className="list">
        {drafts.map((d) => (
          <article key={d.id}>
            <div>
              <b>
                {d.name} · {labelLot(d.design.lotId)}
              </b>
              <small>{models[d.design.template][0]}</small>
            </div>
            <Link
              to={"/projeto/" + d.design.lotId}
              onClick={() => selectDraft(d)}
            >
              Abrir projeto
            </Link>
          </article>
        ))}
      </div>
      <h2>Histórico de transações</h2>
      <History txs={v.txs} sepolia={mode === "sepolia"} />
    </section>
  );
}
