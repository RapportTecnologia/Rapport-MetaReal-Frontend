import { Link, useParams } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Box,
  MapPin,
  Layers3,
  NotebookPen,
  ScanLine,
} from "lucide-react";
import { asset, brl, estates } from "../data/catalog";
import { Back, CatalogCards, Title } from "../ui/shared";
export function Home() {
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <span className="kicker">
            <i /> Plataforma imobiliária Web3
          </span>
          <h1>
            Do virtual
            <br />
            <em>ao real.</em>
          </h1>
          <p>
            Explore loteamentos no Ceará, personalize sua casa e simule a
            contratação da obra em um só lugar.
          </p>
          <div className="hero-links">
            <Link className="button primary" to="/empreendimentos">
              Explorar empreendimentos <ArrowRight size={18} />
            </Link>
            <a
              className="text-link"
              href="#como-funciona"
              onClick={(e) => {
                e.preventDefault();
                document
                  .getElementById("como-funciona")
                  ?.scrollIntoView({ behavior: "smooth" });
              }}
            >
              Como funciona
            </a>
          </div>
          <div className="hero-loc">
            <MapPin size={15} /> Eusébio e Aquiraz <span>·</span> Ceará, Brasil
          </div>
        </div>
        <figure className="hero-art">
          <img
            src={asset("residencia.webp")}
            fetchPriority="high"
            alt="Maquete de uma casa contemporânea de dois pavimentos com brises, piscina e palmeiras."
          />
          <span className="figure-badge">
            <Box size={14} /> Maquete virtual
          </span>
          <figcaption>
            <div>
              <small>Estudo arquitetônico</small>
              <strong>Residência contemporânea</strong>
            </div>
            <Link to="/visita/garden" aria-label="Visitar o loteamento em 3D">
              <ArrowUpRight size={20} />
            </Link>
          </figcaption>
        </figure>
      </section>
      <section className="collection">
        <div className="section-head">
          <div>
            <span className="kicker">
              <i /> Catálogo
            </span>
            <h2>
              Empreendimentos <em>em destaque</em>
            </h2>
          </div>
          <Link className="text-link" to="/empreendimentos">
            Ver catálogo <ArrowRight size={16} />
          </Link>
        </div>
        <CatalogCards />
      </section>
      <section className="how" id="como-funciona">
        <span className="kicker">
          <i /> A experiência
        </span>
        <h2>Como funciona</h2>
        <div className="three-col">
          {[
            [
              Layers3,
              "Visite o terreno",
              "Navegue pela maquete em 3D ou selecione lotes na planta 2D.",
            ],
            [
              NotebookPen,
              "Desenhe sua casa",
              "Ajuste dimensões, materiais e equipamentos. O orçamento acompanha cada escolha.",
            ],
            [
              ScanLine,
              "Contrate e acompanhe",
              "Compare propostas e consulte os certificados digitais do terreno e do projeto em Meu patrimônio.",
            ],
          ].map(([Icon, title, desc]) => {
            const I = Icon as typeof Box;
            return (
              <article key={String(title)}>
                <I size={25} />
                <h3>{String(title)}</h3>
                <p>{String(desc)}</p>
              </article>
            );
          })}
        </div>
      </section>
    </>
  );
}
export function Catalog() {
  return (
    <section className="page">
      <Title
        section="Portfólio imobiliário"
        text="Escolha um empreendimento fictício para consultar infraestrutura, valores ilustrativos e lotes disponíveis."
      >
        Empreendimentos
      </Title>
      <CatalogCards />
    </section>
  );
}
export function Estate() {
  const { id } = useParams();
  const e = estates.find((x) => x.id === id);
  if (!e) return <Back to="/empreendimentos">Voltar ao catálogo</Back>;
  return (
    <section className="page">
      <Back to="/empreendimentos">Empreendimentos</Back>
      <div className="detail-grid">
        <div>
          <Title section={e.city + " · Ceará"} text={e.description}>
            {e.name}
          </Title>
          <p>
            Localização aproximada e fictícia na região de {e.city}. Residências
            contemporâneas com ventilação natural e integração com áreas
            externas.
          </p>
          <ul className="chips">
            {e.amenities.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
          <dl className="facts">
            <dt>Terrenos iniciais</dt>
            <dd>20 em quatro quadras</dd>
            <dt>Faixa ilustrativa</dt>
            <dd>
              {brl(e.from)} a {brl(e.from + 19 * 750000)}
            </dd>
          </dl>
          <Link className="button primary" to={"/visita/" + e.id}>
            <Box size={17} /> Fazer visita virtual <ArrowRight size={16} />
          </Link>
        </div>
        <img
          className="detail-image"
          src={asset(e.image + ".webp")}
          alt={"Maquete de " + e.name}
        />
      </div>
    </section>
  );
}
