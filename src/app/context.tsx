import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
  type ReactNode,
} from "react";
import { SimulationAdapter, initial } from "../blockchain/simulation";
import { describeError } from "../blockchain/guard";
import type {
  Mode,
  IBlockchainAdapter,
  View,
  Command,
} from "../blockchain/types";
import { designFor, hashDesign, schema, type Design } from "../domain/design";
type Draft = { id: string; name: string; design: Design };
type App = {
  mode: Mode;
  switchMode: (m: Mode) => void;
  v: View;
  busy: boolean;
  notice: string;
  setNotice: (s: string) => void;
  run: (a: Command) => Promise<boolean>;
  wallet: (s: "connect" | "disconnect" | "switchChain") => Promise<void>;
  drafts: Draft[];
  save: (d: Design, copy?: boolean) => void;
  loadDraft: (id: number) => Design;
  selectDraft: (d: Draft) => void;
};
const Context = createContext<App | null>(null);
export function Provider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<Mode>(() => {
    const m = localStorage.getItem("metareal:mode");
    return m === "local" || m === "sepolia" ? m : "simulation";
  });
  const [v, setV] = useState<View>(() => ({ ...initial(), ready: false })),
    [busy, setBusy] = useState(true),
    [notice, setNotice] = useState("");
  const adapter = useRef<IBlockchainAdapter | null>(null),
    operation = useRef(false),
    epoch = useRef(0),
    readRevision = useRef(0);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const draftKey = [
    "metareal:v1",
    mode,
    v.wallet ?? "visitante",
    "drafts",
  ].join(":");
  useEffect(() => {
    try {
      const list = JSON.parse(
        localStorage.getItem(draftKey) || "[]",
      ) as Draft[];
      setDrafts(list.filter((x) => schema.safeParse(x.design).success));
    } catch {
      setDrafts([]);
    }
  }, [draftKey]);
  useEffect(() => {
    const phase = ++epoch.current;
    let stale = false;
    let refreshSeq = 0;
    async function refresh() {
      const a = adapter.current;
      const seq = ++refreshSeq,
        rev = readRevision.current;
      if (!a || operation.current) return;
      try {
        const next = await a.read();
        if (!stale && seq === refreshSeq && rev === readRevision.current)
          setV(next);
      } catch (e) {
        if (!stale) setNotice(describeError(e));
      }
    }
    adapter.current = null;
    setBusy(true);
    setNotice("");
    setV({
      ...initial(),
      ready: false,
      wallet: null,
      balance: "0",
      lots: [],
      nfts: [],
      manager: false,
      admin: false,
      builder: false,
      chain: null,
      message: "Carregando ambiente…",
    });
    (async () => {
      const a =
        mode === "simulation"
          ? new SimulationAdapter()
          : (await import("../blockchain/ethereum")).adapterFor(mode);
      if (stale) return;
      adapter.current = a;
      await refresh();
      if (phase === epoch.current) setBusy(false);
    })().catch((e) => {
      if (!stale) {
        setNotice(describeError(e));
        setBusy(false);
      }
    });
    const handler = () => {
      void refresh();
    };
    window.addEventListener("storage", handler);
    window.addEventListener("focus", handler);
    const timer =
      mode === "simulation"
        ? undefined
        : window.setInterval(() => {
            if (document.visibilityState === "visible") handler();
          }, 20000);
    window.ethereum?.on?.("accountsChanged", handler);
    window.ethereum?.on?.("chainChanged", handler);
    return () => {
      stale = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", handler);
      window.removeEventListener("storage", handler);
      window.ethereum?.removeListener?.("accountsChanged", handler);
      window.ethereum?.removeListener?.("chainChanged", handler);
    };
  }, [mode]);
  function switchMode(m: Mode) {
    if (operation.current) return;
    localStorage.setItem("metareal:mode", m);
    setMode(m);
  }
  const action = useCallback(
    async (f: (a: IBlockchainAdapter) => Promise<void>, message: string) => {
      const a = adapter.current;
      if (!a || operation.current) return false;
      operation.current = true;
      readRevision.current++;
      setBusy(true);
      setNotice("");
      try {
        await f(a);
        const next = await a.read();
        setV(next);
        setNotice(message);
        return true;
      } catch (e) {
        setNotice(describeError(e));
        try {
          setV(await a.read());
        } catch {
          /* conserva a última leitura */
        }
        return false;
      } finally {
        setBusy(false);
        operation.current = false;
      }
    },
    [],
  );
  function persist(next: Draft[]) {
    localStorage.setItem(draftKey, JSON.stringify(next));
    setDrafts(next);
  }
  function save(d: Design, copy = false) {
    const prev = copy
      ? undefined
      : drafts.find(
          (x) =>
            x.design.lotId === d.lotId &&
            hashDesign(x.design) === hashDesign(d),
        );
    const item = {
      id: prev?.id ?? crypto.randomUUID(),
      name: copy ? "Cópia do projeto" : "Projeto salvo",
      design: structuredClone(d),
    };
    persist([item, ...drafts.filter((x) => x.id !== item.id)]);
  }
  const loadDraft = (id: number) =>
    drafts.find((x) => x.design.lotId === id)?.design ?? designFor(id);
  return (
    <Context.Provider
      value={{
        mode,
        switchMode,
        v,
        busy,
        notice,
        setNotice,
        run: (a) => action((x) => x.execute(a), "Operação confirmada."),
        wallet: async (s) => {
          await action((x) => x[s](), "Carteira atualizada.");
        },
        drafts,
        save,
        loadDraft,
        selectDraft: (d) =>
          persist([d, ...drafts.filter((x) => x.id !== d.id)]),
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useApp() {
  const app = useContext(Context);
  if (!app) throw Error("Contexto indisponível.");
  return app;
}
