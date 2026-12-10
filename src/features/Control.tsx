import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Wallet, Network, Building2 } from "lucide-react";
import { useApp } from "../app/context";
import type { Mode } from "../blockchain/types";
import { brl, date, labelLot } from "../data/catalog";
import { eth, Title, short } from "../ui/shared";
import { History } from "./Market";
const names: Record<Mode, string> = {
  simulation: "Simulação",
  local: "Hardhat local",
  sepolia: "Ethereum Sepolia",
};
export function Web3() {
  const { v, mode, switchMode, wallet, run, busy } = useApp(),
    [reset, setReset] = useState(false);
  return (
    <section className="page">
      <Title
        section="Conexão Ethereum"
        text="Escolha o ambiente da experiência. Cada ambiente mantém seu próprio patrimônio e histórico."
      >
        Central Web3
      </Title>
      <div className="panel form">
        <label>
          Modo de operação
          <select
            value={mode}
            disabled={busy}
            onChange={(e) => {
              setReset(false);
              switchMode(e.target.value as Mode);
            }}
          >
            {Object.entries(names)
              .filter(
                ([m]) =>
                  m === "simulation" ||
                  (m === "local"
                    ? import.meta.env.VITE_ENABLE_LOCAL_CHAIN
                    : import.meta.env.VITE_ENABLE_SEPOLIA) !== "false",
              )
              .map(([k, n]) => (
                <option key={k} value={k}>
                  {n}
                </option>
              ))}
          </select>
        </label>
        <p role="status">{v.message}</p>
        <dl className="facts">
          <dt>Carteira</dt>
          <dd>
            <code>{v.wallet ?? "Desconectada"}</code>
          </dd>
          <dt>Chain ID</dt>
          <dd>{v.chain ?? "Simulação local"}</dd>
          <dt>Saldo {mode === "simulation" ? "simulado" : "de teste"}</dt>
          <dd>{eth(v.balance)}</dd>
        </dl>
        <div className="actions">
          {mode === "simulation" ? (
            reset ? (
              <>
                <button
                  disabled={busy}
                  onClick={async () => {
                    await run({ type: "reset" });
                    setReset(false);
                  }}
                >
                  Confirmar restauração da carteira simulada
                </button>
                <button onClick={() => setReset(false)}>Cancelar</button>
              </>
            ) : (
              <button onClick={() => setReset(true)}>
                Restaurar carteira simulada
              </button>
            )
          ) : (
            <>
              <button
                className="primary"
                disabled={busy}
                onClick={() => wallet(v.wallet ? "disconnect" : "connect")}
              >
                <Wallet size={16} />
                {v.wallet ? "Desconectar carteira" : "Conectar carteira"}
              </button>
              <button disabled={busy} onClick={() => wallet("switchChain")}>
                <Network size={16} /> Mudar para {names[mode]}
              </button>
              {BigInt(v.credit) > 0n && (
                <button
                  disabled={busy}
                  onClick={() => run({ type: "withdraw" })}
                >
                  Retirar crédito de {eth(v.credit)}
                </button>
              )}
            </>
          )}
        </div>
      </div>
      {mode !== "simulation" && (
        <>
          <h2>Contratos</h2>
          <dl className="facts">
            {Object.entries(v.addresses).map(([k, a]) => (
              <div className="fact-pair" key={k}>
                <dt>{k}</dt>
                <dd>
                  {a ? (
                    mode === "sepolia" ? (
                      <a href={"https://sepolia.etherscan.io/address/" + a}>
                        {a}
                      </a>
                    ) : (
                      <code>{a}</code>
                    )
                  ) : (
                    "Implantação pendente"
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </>
      )}
      <h2>Histórico da carteira</h2>
      <History txs={v.txs} sepolia={mode === "sepolia"} />
      <Link className="text-link" to="/administracao">
        Administração demonstrativa
      </Link>
    </section>
  );
}
function data(e: FormEvent<HTMLFormElement>) {
  e.preventDefault();
  return new FormData(e.currentTarget);
}
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const input = (
  name: string,
  label: string,
  type = "text",
  defaultValue?: string | number,
) => (
  <label>
    {label}
    <input
      name={name}
      type={type}
      required
      min={type === "number" ? 1 : undefined}
      defaultValue={defaultValue}
    />
  </label>
);
export function Admin() {
  const { v, mode, run, busy } = useApp();
  const uri = new URL(
    import.meta.env.BASE_URL + "metadata/project.json",
    location.origin,
  ).href;
  return (
    <section className="page">
      <Title
        section="Operação do catálogo"
        text="Na rede Ethereum cada ação é verificada pelo contrato de acordo com os papéis da carteira conectada."
      >
        Administração demonstrativa
      </Title>
      <Link to="/web3">Gerenciar modo de operação</Link>
      <div className="admin-grid">
        <form
          className="panel form"
          onSubmit={(e) => {
            const f = data(e);
            void run({
              type: "lot",
              id: Number(f.get("id")),
              wei: str(f, "wei"),
              cents: mode === "simulation" ? Number(f.get("cents")) : undefined,
              active: f.has("active"),
              uri: str(f, "uri"),
            });
          }}
        >
          <h3>Lotes e preços</h3>
          {input("id", "Identificador do lote", "number", "41")}
          {input("wei", "Preço em wei", "text", "1000000000000000")}
          {mode === "simulation" &&
            input(
              "cents",
              "Preço ilustrativo em centavos",
              "number",
              "55000000",
            )}
          {input(
            "uri",
            "URI dos metadados",
            "url",
            new URL(
              import.meta.env.BASE_URL + "metadata/lot-1.json",
              location.origin,
            ).href,
          )}
          <label className="check">
            <input type="checkbox" name="active" defaultChecked /> Lote ativo
          </label>
          <button disabled={!v.ready || !v.manager || busy}>
            Cadastrar ou atualizar lote
          </button>
        </form>
        <form
          className="panel form"
          onSubmit={(e) => {
            const f = data(e);
            void run({
              type: "builder",
              id: str(f, "id"),
              name: str(f, "name"),
            });
          }}
        >
          <Building2 />
          <h3>Cadastrar construtora</h3>
          {input(
            "id",
            mode === "simulation"
              ? "Identificador único"
              : "Endereço da carteira",
          )}
          {input("name", "Nome de exibição")}
          <button disabled={!v.ready || !v.admin || busy}>
            Registrar construtora
          </button>
        </form>
        <form
          className="panel form"
          onSubmit={(e) => {
            const f = data(e);
            void run({
              type: "quote",
              requestId: Number(f.get("request")),
              builder: str(f, "builder"),
              wei: str(f, "wei"),
              cents: Number(f.get("cents")),
              days: Number(f.get("days")),
              until: Date.now() + Number(f.get("valid")) * 86400000,
              uri: str(f, "uri"),
            });
          }}
        >
          <h3>Emitir proposta</h3>
          <label>
            Solicitação
            <select name="request" required>
              {v.requests
                .filter((r) => r.open)
                .map((r) => (
                  <option value={r.id} key={r.id}>
                    #{r.id} · {labelLot(r.lotId)} · {short(r.hash)}
                  </option>
                ))}
            </select>
          </label>
          {mode === "simulation" ? (
            <label>
              Construtora
              <select name="builder">
                {v.builders.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <small>Emissor {v.wallet ?? "desconectado"}</small>
          )}
          {input("wei", "Valor em wei", "text", "2000000000000000")}
          {input(
            "cents",
            "Orçamento em centavos de real",
            "number",
            "50000000",
          )}
          {input("days", "Prazo da obra em dias", "number", "180")}
          {input("valid", "Validade em dias", "number", "7")}
          {input("uri", "URI do projeto", "url", uri)}
          <button
            disabled={
              !v.ready || !v.builder || busy || !v.requests.some((r) => r.open)
            }
          >
            Emitir proposta
          </button>
        </form>
      </div>
      <details className="panel">
        <summary>Catálogo de terrenos ({v.lots.length})</summary>
        <div className="table-scroll">
          <table>
            <tbody>
              {v.lots.map((l) => (
                <tr key={l.id}>
                  <td>#{l.id}</td>
                  <td>{labelLot(l.id)}</td>
                  <td>{brl(l.cents)}</td>
                  <td>{eth(l.wei)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <small>Consulta em {date(Date.now())}</small>
    </section>
  );
}
