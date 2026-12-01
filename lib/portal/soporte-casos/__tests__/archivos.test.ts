/**
 * SDD-0719 §4.3 · Tipos y topes de los archivos de un caso (S-1 a S-3).
 */
import { describe, expect, it } from "vitest";
import {
  ACCEPT_ARCHIVOS,
  MAX_ARCHIVOS,
  MAX_VIDEOS,
  MB,
  TIPOS_PERMITIDOS,
  TOPE_FOTO_Y_PDF,
  TOPE_VIDEO,
  cabeEnElMensaje,
  claseDe,
  nombreSeguro,
  pesoLegible,
  revisarArchivo,
  tipoDeclarado,
  type ClaseArchivo,
} from "../archivos";

describe("la tabla de la spec", () => {
  it("son nueve tipos: cinco de foto, PDF y tres de video", () => {
    expect(Object.keys(TIPOS_PERMITIDOS).sort()).toEqual(
      [
        "application/pdf",
        "image/heic",
        "image/heif",
        "image/jpeg",
        "image/png",
        "image/webp",
        "video/mp4",
        "video/quicktime",
        "video/webm",
      ].sort(),
    );
    expect(claseDe("image/heic")).toBe("foto");
    expect(claseDe("application/pdf")).toBe("documento");
    expect(claseDe("video/quicktime")).toBe("video");
    expect(claseDe("image/gif")).toBeNull();
  });

  it("los topes son los de la base: 10 MB foto y PDF, 50 MB video, 5 archivos, 1 video", () => {
    expect(TOPE_FOTO_Y_PDF).toBe(10485760);
    expect(TOPE_VIDEO).toBe(52428800);
    expect(MAX_ARCHIVOS).toBe(5);
    expect(MAX_VIDEOS).toBe(1);
  });

  it("el selector ofrece los tipos y también las extensiones, sin nombrar HEIC ni HEIF", () => {
    // Sin HEIC en `accept`, Safari de iOS entrega JPEG, y al JPEG se le quita el GPS.
    expect(ACCEPT_ARCHIVOS.toLowerCase()).not.toMatch(/heic|heif/);
    expect(ACCEPT_ARCHIVOS).toContain("image/jpeg");
    expect(ACCEPT_ARCHIVOS).toContain(".jpg");
    expect(ACCEPT_ARCHIVOS).toContain("video/quicktime");
    expect(ACCEPT_ARCHIVOS).not.toContain("image/gif");
  });
});

describe("revisarArchivo", () => {
  it("acepta cada tipo en su tope justo y dice con qué extensión se guarda", () => {
    expect(revisarArchivo({ tipo: "image/jpeg", peso: 10 * MB })).toEqual({ ok: true, clase: "foto", ext: "jpg" });
    expect(revisarArchivo({ tipo: "application/pdf", peso: 10 * MB })).toEqual({ ok: true, clase: "documento", ext: "pdf" });
    expect(revisarArchivo({ tipo: "video/mp4", peso: 50 * MB })).toEqual({ ok: true, clase: "video", ext: "mp4" });
    expect(revisarArchivo({ tipo: "video/quicktime", peso: 1 })).toEqual({ ok: true, clase: "video", ext: "mov" });
  });

  it("un byte por encima del tope no entra, y el motivo dice cuál tope", () => {
    expect(revisarArchivo({ tipo: "image/png", peso: 10 * MB + 1 })).toEqual({ ok: false, motivo: "peso_foto" });
    expect(revisarArchivo({ tipo: "application/pdf", peso: 10 * MB + 1 })).toEqual({ ok: false, motivo: "peso_foto" });
    expect(revisarArchivo({ tipo: "video/webm", peso: 50 * MB + 1 })).toEqual({ ok: false, motivo: "peso_video" });
  });

  it("un video de 11 MB entra: el tope de 10 MB es de fotos y PDF", () => {
    expect(revisarArchivo({ tipo: "video/mp4", peso: 11 * MB }).ok).toBe(true);
  });

  it("un tipo fuera de la lista no entra, pese lo que pese", () => {
    for (const tipo of [
      "image/gif",
      "application/zip",
      "application/x-msdownload",
      "text/html",
      "image/svg+xml",
      "video/x-matroska",
      "",
    ]) {
      expect(revisarArchivo({ tipo, peso: 100 })).toEqual({ ok: false, motivo: "tipo" });
    }
  });

  it("un archivo vacío o con un peso que no es un número no entra", () => {
    expect(revisarArchivo({ tipo: "image/jpeg", peso: 0 })).toEqual({ ok: false, motivo: "vacio" });
    expect(revisarArchivo({ tipo: "image/jpeg", peso: Number.NaN })).toEqual({ ok: false, motivo: "vacio" });
    expect(revisarArchivo({ tipo: "image/jpeg", peso: -5 })).toEqual({ ok: false, motivo: "vacio" });
  });
});

describe("cabeEnElMensaje · 5 archivos y a lo sumo 1 video", () => {
  const fotos = (n: number): ClaseArchivo[] => Array.from({ length: n }, () => "foto");

  it("el quinto archivo entra y el sexto no", () => {
    expect(cabeEnElMensaje(fotos(4), "foto")).toBeNull();
    expect(cabeEnElMensaje(fotos(5), "foto")).toBe("demasiados");
    expect(cabeEnElMensaje(fotos(5), "documento")).toBe("demasiados");
  });

  it("el primer video entra y el segundo no, aunque haya lugar", () => {
    expect(cabeEnElMensaje(["foto", "documento"], "video")).toBeNull();
    expect(cabeEnElMensaje(["foto", "video"], "video")).toBe("videos");
    expect(cabeEnElMensaje(["video"], "foto")).toBeNull();
  });

  it("cuatro fotos y un video son cinco: no cabe nada más", () => {
    expect(cabeEnElMensaje([...fotos(4), "video"], "foto")).toBe("demasiados");
  });
});

describe("lo que dice el navegador", () => {
  it("usa su tipo si es de la lista y, si viene vacío (HEIC), la extensión", () => {
    expect(tipoDeclarado({ type: "image/jpeg", name: "foto.jpg" })).toBe("image/jpeg");
    expect(tipoDeclarado({ type: "", name: "IMG_0001.HEIC" })).toBe("image/heic");
    expect(tipoDeclarado({ type: "", name: "video.MOV" })).toBe("video/quicktime");
    expect(tipoDeclarado({ type: "application/octet-stream", name: "factura.pdf" })).toBe("application/pdf");
  });

  it("lo que no reconoce se queda como vino, y la revisión lo rechaza", () => {
    expect(tipoDeclarado({ type: "image/gif", name: "animacion.gif" })).toBe("image/gif");
    expect(revisarArchivo({ tipo: tipoDeclarado({ type: "", name: "sin-extension" }), peso: 10 }).ok).toBe(false);
  });
});

describe("nombre y peso para mostrar", () => {
  it("el nombre queda sin carpetas ni caracteres de control, y nunca vacío", () => {
    expect(nombreSeguro("C:\\Users\\alguien\\foto.jpg", "jpg")).toBe("foto.jpg");
    expect(nombreSeguro("../../etc/passwd", "bin")).toBe("passwd");
    expect(nombreSeguro("fo\u0000to\n.jpg", "jpg")).toBe("foto.jpg");
    expect(nombreSeguro("   ", "pdf")).toBe("archivo.pdf");
    expect(nombreSeguro(42, "png")).toBe("archivo.png");
    expect(nombreSeguro("a".repeat(300), "jpg")).toHaveLength(200);
  });

  it("el peso se lee con coma decimal", () => {
    expect(pesoLegible(2.4 * MB)).toBe("2,4 MB");
    expect(pesoLegible(50 * MB)).toBe("50,0 MB");
    expect(pesoLegible(300 * 1024)).toBe("300 KB");
    expect(pesoLegible(10)).toBe("1 KB");
    expect(pesoLegible(0)).toBe("");
  });
});
