import { ErrorApi, TIEMPO_MAXIMO_MS, pedirJson } from "./cliente.js";

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

test("si el servidor no responde, tras el tiempo máximo falla con TIEMPO_AGOTADO (y cuenta como error de red)", async () => {
  vi.useFakeTimers();
  globalThis.fetch = vi.fn((_u, init) => new Promise((_ok, no) => init.signal.addEventListener("abort", () => no(Object.assign(new Error("abort"), { name: "AbortError" })))));
  const espera = pedirJson("/productos").catch((e) => e);
  await vi.advanceTimersByTimeAsync(TIEMPO_MAXIMO_MS + 10);
  const e = await espera;
  expect(e).toBeInstanceOf(ErrorApi);
  expect(e.codigo).toBe("TIEMPO_AGOTADO");
  expect(e.esRed).toBe(true);
  expect(e.esTiempoAgotado).toBe(true);
});

test("si el llamador cancela (cambio de pantalla) se propaga AbortError, no un error de red", async () => {
  globalThis.fetch = vi.fn((_u, init) => new Promise((_ok, no) => init.signal.addEventListener("abort", () => no(Object.assign(new Error("abort"), { name: "AbortError" })))));
  const control = new AbortController();
  const espera = pedirJson("/productos", { signal: control.signal }).catch((e) => e);
  control.abort();
  expect((await espera).name).toBe("AbortError");
});

test("sin internet el mensaje lo dice con claridad", async () => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  globalThis.fetch = vi.fn(async () => { throw new TypeError("Failed to fetch"); });
  const e = await pedirJson("/productos").catch((x) => x);
  expect(e.esRed).toBe(true);
  expect(e.message).toMatch(/no tienes conexión a internet/);
});

test("una respuesta normal no se ve afectada por el temporizador", async () => {
  globalThis.fetch = vi.fn(async () => ({ ok: true, status: 200, json: async () => [1, 2] }));
  expect(await pedirJson("/productos")).toEqual([1, 2]);
});
