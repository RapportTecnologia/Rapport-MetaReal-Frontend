export function guardNetwork(
  chain: number,
  expected: number,
  wallet?: string | null,
  deployed = true,
) {
  if (!wallet) throw Error("Conecte uma carteira compatível com MetaMask.");
  if (![31337, 11155111].includes(expected) || chain !== expected)
    throw Error("Rede incorreta. Selecione a rede de teste indicada.");
  if (!deployed)
    throw Error(
      "Contratos indisponíveis nesta rede. Confira o manifesto de implantação.",
    );
}
export function describeError(e: unknown): string {
  const obj = e as {
    code?: number;
    message?: string;
    shortMessage?: string;
    cause?: { code?: number };
  };
  if (
    obj?.code === 4001 ||
    obj?.cause?.code === 4001 ||
    /denied|rejected/i.test(obj?.shortMessage ?? obj?.message ?? "")
  )
    return "A carteira recusou a transação. Você pode tentar novamente.";
  if (/insufficient funds/i.test(obj?.message ?? ""))
    return "Saldo de teste insuficiente para o valor e o gás.";
  return (
    obj?.shortMessage ?? obj?.message ?? "Não foi possível concluir a operação."
  );
}
