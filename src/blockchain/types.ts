import type { Builder, Lot } from "../data/catalog";
export type Mode = "simulation" | "local" | "sepolia";
export type Status =
  | "available"
  | "negotiation"
  | "sold"
  | "owned"
  | "inactive";
export type MarketLot = Lot & { status: Status };
export type QuoteState =
  | "REQUESTED"
  | "QUOTED"
  | "ACCEPTED"
  | "REJECTED"
  | "EXPIRED"
  | "CANCELLED";
export type Req = {
  id: number;
  lotId: number;
  hash: string;
  buyer: string;
  open: boolean;
};
export type Quote = {
  id: number;
  requestId: number;
  lotId: number;
  hash: string;
  buyer: string;
  builder: string;
  cents: number;
  wei: string;
  days: number;
  until: number;
  state: QuoteState;
};
export type NFT = {
  kind: "Land" | "Project";
  id: number;
  lotId: number;
  hash?: string;
};
export type Tx = {
  id: string;
  label: string;
  date: number;
  wei: string;
  pending?: boolean;
  failed?: boolean;
};
export type View = {
  wallet: string | null;
  balance: string;
  ready: boolean;
  message: string;
  lots: MarketLot[];
  requests: Req[];
  quotes: Quote[];
  nfts: NFT[];
  txs: Tx[];
  builders: Builder[];
  manager: boolean;
  builder: boolean;
  admin: boolean;
  credit: string;
  addresses: Record<string, string | null>;
  chain: number | null;
};
export type Command =
  | { type: "buy"; lotId: number }
  | { type: "request"; lotId: number; hash: string; cents: number }
  | { type: "accept" | "reject"; id: number }
  | { type: "cancel"; id: number }
  | { type: "reset" | "withdraw" }
  | {
      type: "lot";
      id: number;
      wei: string;
      cents?: number;
      active: boolean;
      uri: string;
    }
  | { type: "builder"; id: string; name: string }
  | {
      type: "quote";
      requestId: number;
      builder: string;
      wei: string;
      cents: number;
      days: number;
      until: number;
      uri: string;
    };
/** Cada adaptador produz a mesma visão comercial; Ethereum confirma o recibo antes da atualização. */
export interface IBlockchainAdapter {
  readonly mode: Mode;
  read(): Promise<View>;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  switchChain(): Promise<void>;
  execute(action: Command): Promise<void>;
}
export const labels: Record<Status, string> = {
  available: "Disponível",
  negotiation: "Em negociação",
  sold: "Adquirido por outro",
  owned: "Seu terreno",
  inactive: "Indisponível",
};
export const states: Record<QuoteState, string> = {
  REQUESTED: "Solicitada",
  QUOTED: "Em aberto",
  ACCEPTED: "Aceita",
  REJECTED: "Recusada",
  EXPIRED: "Expirada",
  CANCELLED: "Cancelada",
};
