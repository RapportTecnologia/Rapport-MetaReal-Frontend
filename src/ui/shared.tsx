import { Component, lazy, Suspense, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowUpRight, MapPin, Box } from "lucide-react";
import { asset, brl, estates } from "../data/catalog";
import { formatEther } from "viem";
import type SceneType from "../engine/Scene";
import type { ComponentProps } from "react";
export const eth = (v: string) => formatEther(BigInt(v)) + " ETH";
export const short = (s: string) =>
  s.length > 20 ? s.slice(0, 10) + "…" + s.slice(-6) : s;
export function Title({
  section,
  children,
  text,
}: {
  section: string;
  children: ReactNode;
  text?: string;
}) {
  return (
    <div className="page-title">
      <span className="kicker">
        <i />
        {section}
      </span>
      <h1>{children}</h1>
      {text && <p>{text}</p>}
    </div>
  );
}
export function Back({
  to = "/",
  children = "Início",
}: {
  to?: string;
  children?: ReactNode;
}) {
  return (
    <Link className="back" to={to}>
      <ArrowLeft size={15} />
      {children}
    </Link>
  );
}
export function CatalogCards() {
  return (
    <div className="estate-grid">
      {estates.map((e, i) => (
        <Link
          to={"/empreendimentos/" + e.id}
          className="estate-card"
          key={e.id}
        >
          <div className="estate-img">
            <img
              src={asset(e.image + ".webp")}
              alt={"Maquete arquitetônica de " + e.name}
              loading="lazy"
            />
            <span className="img-tag">
              <MapPin size={13} />
              {e.city}, CE
            </span>
          </div>
          <div className="card-footer">
            <div>
              <span className="muted small">
                {e.landscape} · 20 lotes iniciais
              </span>
              <h3>{e.name}</h3>
              <span className="price">A partir de {brl(e.from)}</span>
            </div>
            <span
              className="circle-arrow"
              aria-label={"Visitar empreendimento " + (i + 1)}
            >
              <ArrowUpRight size={20} />
            </span>
          </div>
        </Link>
      ))}
    </div>
  );
}
export function dl(file: string, text: string, mime = "application/json") {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const Scene = lazy(() => import("../engine/Scene"));
export function hasGL() {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2");
    if (gl) gl.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}
class SceneBoundary extends Component<
  { onFailure: () => void; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFailure();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
export function Viewer(p: ComponentProps<typeof SceneType>) {
  return (
    <SceneBoundary onFailure={p.onFailure}>
      <Suspense
        fallback={
          <div className="loading">
            <Box /> Carregando a maquete…
          </div>
        }
      >
        <Scene {...p} />
      </Suspense>
    </SceneBoundary>
  );
}
export function useSceneMode() {
  const [three, setThree] = useState(
    () => localStorage.getItem("metareal:view") !== "2d" && hasGL(),
  );
  function change(n: boolean) {
    if (n && !hasGL()) {
      setThree(false);
      return;
    }
    setThree(n);
    localStorage.setItem("metareal:view", n ? "3d" : "2d");
  }
  return [three, change] as const;
}
