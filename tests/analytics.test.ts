import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const script = html.match(/<script>(\s*window\.dataLayer[\s\S]*?)<\/script>/)?.[1];

describe("GA-01: Google Analytics institucional", () => {
  it("carrega uma única tag assíncrona no head", () => {
    const head = html.split("</head>")[0];
    expect(head.match(/https:\/\/www\.googletagmanager\.com\/gtag\/js\?id=G-MRDTQXT5RY/g)).toHaveLength(1);
    expect(head).toContain('<script async src="https://www.googletagmanager.com/gtag/js?id=G-MRDTQXT5RY"');
  });

  it.each([false, true])("inicializa sem rede e preserva fila existente: %s", (existing) => {
    const queue: unknown[] = existing ? [["event", "existing"]] : [];
    const context = {
      window: { dataLayer: existing ? queue : undefined as unknown[] | undefined },
      get dataLayer() { return this.window.dataLayer; },
    };
    expect(script).toBeDefined();
    runInNewContext(script!, context);
    const result = context.window.dataLayer as IArguments[];
    expect(Array.from(result.at(-2)!)[0]).toBe("js");
    expect(Array.from(result.at(-1)!)).toEqual(["config", "G-MRDTQXT5RY"]);
    if (existing) {
      expect(result).toBe(queue);
      expect(result[0]).toEqual(["event", "existing"]);
    }
  });
});
