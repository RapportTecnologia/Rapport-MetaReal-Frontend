import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import {
  HashRouter,
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { Menu, X, Wallet, ChevronDown } from "lucide-react";
import { Provider, useApp } from "./app/context";
import { Home, Catalog, Estate } from "./features/Home";
import Visit from "./features/Visit";
import { Budget, Configurator } from "./features/Design";
import { Marketplace, Portfolio } from "./features/Market";
import { Admin, Web3 } from "./features/Control";
import { Back } from "./ui/shared";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-500.css";
import "@fontsource/dm-sans/latin-600.css";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./style.css";
function Shell() {
  const { mode, notice, setNotice } = useApp(),
    { pathname } = useLocation(),
    [open, setOpen] = useState(false);
  useEffect(() => {
    window.scrollTo(0, 0);
    setOpen(false);
  }, [pathname]);
  const links = [
    ["/", "Início"],
    ["/empreendimentos", "Empreendimentos"],
    ["/construtoras", "Construtoras"],
    ["/patrimonio", "Meu patrimônio"],
  ];
  return (
    <>
      <a
        className="skip"
        href="#content"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("content")?.focus();
        }}
      >
        Pular para o conteúdo
      </a>
      <header className="top">
        <div className="wrap head">
          <Link to="/" className="brand" aria-label="Rapport MetaReal, início">
            <span className="brand-mark" aria-hidden="true">
              M
            </span>
            <span>
              Rapport <em>MetaReal</em>
            </span>
          </Link>
          <nav aria-label="Principal" className={open ? "open" : ""}>
            {links.map(([to, s]) => (
              <NavLink key={to} to={to} end={to === "/"}>
                {s}
              </NavLink>
            ))}
          </nav>
          <div className="head-tools">
            <Link className="mode" to="/web3">
              <span className="dot" />
              {mode === "simulation"
                ? "Simulação"
                : mode === "local"
                  ? "Hardhat local"
                  : "Sepolia"}
              <ChevronDown size={13} />
            </Link>
            <button
              className="hamb"
              aria-label="Abrir menu"
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              {open ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <main id="content" tabIndex={-1} className="wrap">
        {notice && (
          <div className="toast" role="status">
            {notice}
            <button aria-label="Fechar mensagem" onClick={() => setNotice("")}>
              <X size={15} />
            </button>
          </div>
        )}
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/empreendimentos" element={<Catalog />} />
          <Route path="/empreendimentos/:id" element={<Estate />} />
          <Route path="/visita/:id" element={<Visit />} />
          <Route path="/projeto/:id" element={<Configurator />} />
          <Route path="/orcamento/:id" element={<Budget />} />
          <Route path="/construtoras/:id?" element={<Marketplace />} />
          <Route path="/patrimonio" element={<Portfolio />} />
          <Route path="/web3" element={<Web3 />} />
          <Route path="/administracao" element={<Admin />} />
          <Route
            path="*"
            element={
              <section className="page">
                <h1>Página não encontrada</h1>
                <Back />
              </section>
            }
          />
        </Routes>
      </main>
      <footer>
        <div className="wrap">
          <div className="foot-top">
            <div>
              <strong>Rapport MetaReal</strong>
              <small>Rapport Tecnologia e Inovação</small>
            </div>
            <Link to="/web3">
              <Wallet size={16} /> Central Web3
            </Link>
            <Link to="/administracao">Administração</Link>
          </div>
          <details>
            <summary>
              Demonstração tecnológica · Terrenos fictícios, preços ilustrativos
              e NFTs sem valor de título imobiliário.
            </summary>
            <p>
              Empreendimentos e construtoras fictícios. ETH de teste sem valor
              monetário. As propostas simulam a contratação de uma obra. Os
              modelos requerem revisão de profissional habilitado e as regras
              geométricas são ilustrativas. Os contratos carecem de auditoria
              independente. Utilize apenas Hardhat local ou Sepolia.
            </p>
          </details>
        </div>
      </footer>
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <HashRouter>
    <Provider>
      <Shell />
    </Provider>
  </HashRouter>,
);
