/**
 * SDD-0688 · PublishModal: el resultado de `publishPost` y el de `onPublished`
 * se presentan por separado. Un error de publicación se muestra y deja el modal
 * usable; un fallo del padre después de publicar NO se presenta como
 * «No se pudo publicar» (la noticia ya está en /noticias).
 *
 * Datos sintéticos: ningún titular, slug ni firma es real.
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ preview: vi.fn(), publicar: vi.fn() }));
vi.mock("../actions", () => ({ getPublishPreview: m.preview, publishPost: m.publicar }));

const { PublishModal } = await import("../_components/PublishModal");

const PUBLICADO = { ok: true, slug: "titular-sintetico", postId: "post-sintetico-1", authorName: "Firma Sintética" };

function montar(onPublished = vi.fn()) {
  render(
    <PublishModal
      tipo="informativo"
      categoria="importa-sin-perder-plata"
      headline="Titular sintético"
      articleMarkdown="Cuerpo sintético del artículo de prueba."
      focusKeyword=""
      secondaryKeywords={[]}
      painPoints={[]}
      onClose={vi.fn()}
      onPublished={onPublished}
    />,
  );
  return onPublished;
}

/** Espera a que cargue la firma (el botón queda habilitado) y publica. */
async function publicar() {
  const boton = screen.getByRole("button", { name: /Publicar artículo/ });
  await waitFor(() => expect(boton).toBeEnabled());
  fireEvent.click(boton);
}

beforeEach(() => {
  m.preview.mockReset().mockResolvedValue({
    ok: true,
    proposed: { name: "Firma Sintética", role: null },
    options: [],
    disclaimerPreview: null,
  });
  m.publicar.mockReset();
});
afterEach(cleanup);

describe("PublishModal · publicar (SDD-0688)", () => {
  it("res.ok=false muestra el error y no llama a onPublished", async () => {
    m.publicar.mockResolvedValue({ ok: false, error: "El slug sintético ya existe" });
    const onPublished = montar();

    await publicar();

    expect(await screen.findByText("El slug sintético ya existe")).toBeInTheDocument();
    expect(m.publicar).toHaveBeenCalledTimes(1);
    expect(onPublished).not.toHaveBeenCalled();
  });

  it("si publishPost lanza, muestra el error y Cancelar vuelve a estar habilitado", async () => {
    m.publicar.mockRejectedValue(new Error("Red sintética caída"));
    const onPublished = montar();

    await publicar();

    expect(await screen.findByText("Red sintética caída")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Cancelar" })).toBeEnabled());
    expect(onPublished).not.toHaveBeenCalled();
  });

  it("el éxito llama a onPublished exactamente una vez con el resultado", async () => {
    m.publicar.mockResolvedValue(PUBLICADO);
    const onPublished = montar();

    await publicar();

    await waitFor(() => expect(onPublished).toHaveBeenCalledTimes(1));
    expect(onPublished).toHaveBeenCalledWith({
      slug: "titular-sintetico",
      postId: "post-sintetico-1",
      authorName: "Firma Sintética",
    });
    expect(screen.queryByText(/No se pudo publicar/)).toBeNull();
  });

  it("un fallo de onPublished no se presenta como «No se pudo publicar»", async () => {
    const consola = vi.spyOn(console, "error").mockImplementation(() => {});
    m.publicar.mockResolvedValue(PUBLICADO);
    const onPublished = montar(
      vi.fn(() => {
        throw new Error("Fallo sintético del padre");
      }),
    );

    await publicar();

    await waitFor(() => expect(onPublished).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(consola).toHaveBeenCalled());
    expect(screen.queryByText(/No se pudo publicar/)).toBeNull();
    expect(screen.queryByText("Fallo sintético del padre")).toBeNull();
    consola.mockRestore();
  });
});
