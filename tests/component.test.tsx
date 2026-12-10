// @vitest-environment jsdom
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { afterEach, it, expect } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { Provider } from "../src/app/context";
import { Web3 } from "../src/features/Control";
import { CatalogCards } from "../src/ui/shared";
afterEach(() => {
  cleanup();
  localStorage.clear();
});
it("oferece os dois empreendimentos por links acessíveis", () => {
  render(
    <MemoryRouter>
      <CatalogCards />
    </MemoryRouter>,
  );
  expect(screen.getAllByRole("link")).toHaveLength(2);
  expect(
    screen.getByRole("link", { name: /Eusébio Garden/ }).getAttribute("href"),
  ).toBe("/empreendimentos/garden");
});
it("troca de simulação para Sepolia sem carteira ou implantação", async () => {
  render(
    <MemoryRouter>
      <Provider>
        <Web3 />
      </Provider>
    </MemoryRouter>,
  );
  await screen.findByText("SIM-COMPRADOR-001");
  fireEvent.change(screen.getByLabelText("Modo de operação"), {
    target: { value: "sepolia" },
  });
  expect(
    await screen.findByText(/Contratos ainda não implantados/),
  ).toBeTruthy();
  expect(screen.queryByText("SIM-COMPRADOR-001")).toBeNull();
});
