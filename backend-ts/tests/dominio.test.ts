// Lógica pura de postas/borradores/voz (sin DB).
// TYPE: Functional — tests deterministas del motor (lector, zona, estilo, idempotencia, borradores, wav).
import { describe, test, expect } from "bun:test";
import { leerMensaje } from "../src/modules/postas/services/lector.ts";
import { contiene, decidirZona } from "../src/modules/postas/services/zona.ts";
import { normalizarEstilo } from "../src/modules/postas/services/estilo.ts";
import { claveIdempotente, idemBuscar, idemGuardar, _resetIdem } from "../src/modules/postas/services/idempotencia.ts";
import { detectarCategoria, juntarSlots, faltante } from "../src/modules/borradores/services/borradores.ts";
import { _parsearWavParaTest } from "../src/modules/voz/services/voz.ts";

describe("lector", () => {
  test("acuerdo básico con tildes y mayúsculas", () => {
    const d = leerMensaje("NOS VEMOS MAÑANA, ¿TE PARECE?");
    expect(d.some((x) => x.tipo === "acuerdo" && x.accion === "fijar_encuentro")).toBe(true);
  });
  test("charla común no detecta nada", () => {
    expect(leerMensaje("che, ¿cómo andás?")).toEqual([]);
  });
  test("entrega y cancelación", () => {
    expect(leerMensaje("Gracias, me llegó todo bien").some((x) => x.tipo === "entrega")).toBe(true);
    expect(leerMensaje("al final no puedo, cancelo").some((x) => x.tipo === "cancelacion")).toBe(true);
  });
});

describe("zona", () => {
  const cuadrado = [[0, 0], [0, 10], [10, 10], [10, 0]];
  test("cuadrado contiene y excluye", () => {
    expect(contiene(cuadrado, 5, 5)).toBe(true);
    expect(contiene(cuadrado, 20, 5)).toBe(false);
  });
  test("malformado no contiene", () => {
    expect(contiene({ a: 1 }, 0, 0)).toBe(false);
    expect(contiene([[0, 0]], 0, 0)).toBe(false);
  });
  test("decidir respeta la escrita y resuelve por punto", () => {
    const b = [{ name: "centro", boundary: cuadrado }];
    expect(decidirZona(null, 5, 5, b)).toBe("centro");
    expect(decidirZona(null, 20, 20, b)).toBeNull();
    expect(decidirZona("vecina", 5, 5, b)).toBe("vecina");
    expect(decidirZona(null, null, null, b)).toBeNull();
  });
});

describe("estilo", () => {
  test("defaults sin campo", () => {
    const v = normalizarEstilo(null);
    expect(v).toEqual({ borde: "recto", intensidad: 1, textura: "papel", fuente: "texto", tinta: "auto" });
  });
  test("fuera de lista es 400 VALIDATION", () => {
    for (const e of [{ borde: "nube" }, { intensidad: 9 }, { textura: "marmol" }, { fuente: "comic" }, { tinta: "neon" }]) {
      let code = "";
      try {
        normalizarEstilo(e);
      } catch (err) {
        code = (err as { code: string }).code;
      }
      expect(code).toBe("VALIDATION");
    }
  });
});

describe("idempotencia", () => {
  test("key inválida es 400 y uuid v4 pasa", () => {
    expect(claveIdempotente(null)).toBeNull();
    const k = crypto.randomUUID();
    expect(claveIdempotente(k)).toBe(k);
    let code = "";
    try {
      claveIdempotente("no-uuid");
    } catch (err) {
      code = (err as { code: string }).code;
    }
    expect(code).toBe("VALIDATION");
  });
  test("guardar y reusar no crea otra", () => {
    _resetIdem();
    const k = crypto.randomUUID();
    expect(idemBuscar("u1", k)).toBeNull();
    idemGuardar("u1", k, '{"id":1}', "/postas/1");
    expect(idemBuscar("u1", k)).toEqual({ cuerpo: '{"id":1}', location: "/postas/1" });
    expect(idemBuscar("otro", k)).toBeNull();
  });
});

describe("borradores (motor)", () => {
  test("detecta categorías", () => {
    expect(detectarCategoria("Vendo bici rodado 29")).toBe("venta_oferta");
    expect(detectarCategoria("Encontré llaves en la plaza")).toBe("objetos_perdidos");
    expect(detectarCategoria("Hola vecinos")).toBe("propuesta");
  });
  test("no corrige al vecino y junta zona verbatim", () => {
    const estado = { categoria: "venta_oferta", titulo: "Vendo bisi con detayes en Villa Luján", cuerpo: "x", slots: {} as Record<string, string> };
    juntarSlots(estado, "Vendo bisi con detayes en Villa Luján");
    expect(estado.slots["zona"]).toBe("Villa Luján");
  });
  test("extrae precio, moneda, contacto y foto", () => {
    const estado = { categoria: "venta_oferta", titulo: "t", cuerpo: "c", slots: {} as Record<string, string> };
    juntarSlots(estado, "Vendo bici a $150000 pesos, me ubican al 3815551234 https://ejemplo.com/foto.jpg");
    expect(estado.slots["precio"]).toBe("150000");
    expect(estado.slots["moneda"]).toBe("ARS");
    expect(estado.slots["contacto"]).toBe("3815551234");
    expect(estado.slots["foto"]).toBe("https://ejemplo.com/foto.jpg");
  });
  test("faltante pide zona en venta", () => {
    expect(faltante({ categoria: "venta_oferta", titulo: "Vendo bici", cuerpo: "", slots: {} }, [])).toContain("zona");
  });
});

describe("voz (parser wav)", () => {
  function wavBytes(canales: number, rate: number, muestras: number[]): Uint8Array {
    const buf = new ArrayBuffer(44 + muestras.length * 2);
    const dv = new DataView(buf);
    const txt = (o: number, s: string) => {
      for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i));
    };
    txt(0, "RIFF");
    dv.setUint32(4, 36 + muestras.length * 2, true);
    txt(8, "WAVE");
    txt(12, "fmt ");
    dv.setUint32(16, 16, true);
    dv.setUint16(20, 1, true);
    dv.setUint16(22, canales, true);
    dv.setUint32(24, rate, true);
    dv.setUint32(28, rate * canales * 2, true);
    dv.setUint16(32, canales * 2, true);
    dv.setUint16(34, 16, true);
    txt(36, "data");
    dv.setUint32(40, muestras.length * 2, true);
    muestras.forEach((m, i) => dv.setInt16(44 + i * 2, m, true));
    return new Uint8Array(buf);
  }
  test("mono 16k mide duración", () => {
    const dur = _parsearWavParaTest(wavBytes(1, 16000, new Array(16000).fill(0)));
    expect(Math.abs(dur - 1)).toBeLessThan(1e-6);
  });
  test("bytes que no son wav fallan", () => {
    expect(() => _parsearWavParaTest(new TextEncoder().encode("esto no es audio"))).toThrow();
    expect(() => _parsearWavParaTest(new Uint8Array(0))).toThrow();
  });
});
