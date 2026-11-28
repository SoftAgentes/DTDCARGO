import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ClientDetailPanel } from "../ClientDetailPanel";
import { ShippingMarkChip } from "../ShippingMarkChip";
import { DrawerShell } from "@/app/studio/_components/ui/drawer/DrawerShell";

const mocks = vi.hoisted(() => ({ back: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ back: mocks.back }) }));
vi.mock("@/lib/i18n", () => ({ useT: () => (key: string) => key }));
vi.mock("../../actions", () => ({ renombrarMarkboxAction: vi.fn() }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it.each([false, true])("Escape cierra la vista interior y restaura foco (editor=%s)", (editor) => {
  render(<ClientDetailPanel><p>Contenido ficticio conservado</p><ShippingMarkChip clientId="ficticio" markbox="DEMO" historial={[]} canEdit /></ClientDetailPanel>);
  const trigger = screen.getByRole("button", { name: /DEMO/ });
  trigger.focus();
  fireEvent.click(trigger);
  const cambiar = screen.getByRole("button", { name: "Cambiar Shipping Mark" });
  cambiar.focus();
  if (editor) fireEvent.click(cambiar);
  fireEvent.keyDown(document.activeElement!, { key: "Escape" });
  expect(mocks.back).not.toHaveBeenCalled();
  expect(screen.queryByRole("dialog", { name: "Shipping Mark" })).toBeNull();
  expect(screen.getByText("Contenido ficticio conservado")).toBeInTheDocument();
  expect(trigger).toHaveFocus();
  fireEvent.keyDown(trigger, { key: "Escape" });
  expect(mocks.back).toHaveBeenCalledOnce();
});

it.each([false, true])("un modal superior conserva su Escape y pending=%s", (pending) => {
  const close = vi.fn();
  const view = (upper: boolean) => <ClientDetailPanel>
    <ShippingMarkChip clientId="ficticio" markbox="DEMO" historial={[]} canEdit />
    {upper && <DrawerShell title="Superior" pending={pending} onClose={close}><p>Control ficticio</p></DrawerShell>}
  </ClientDetailPanel>;
  const mounted = render(view(false));
  fireEvent.click(screen.getByRole("button", { name: /DEMO/ }));
  mounted.rerender(view(true));
  fireEvent.keyDown(screen.getByRole("dialog", { name: "Superior" }), { key: "Escape" });
  expect(close).toHaveBeenCalledTimes(pending ? 0 : 1);
  expect(mocks.back).not.toHaveBeenCalled();
  expect(screen.getByRole("dialog", { name: "Shipping Mark" })).toBeInTheDocument();
});
