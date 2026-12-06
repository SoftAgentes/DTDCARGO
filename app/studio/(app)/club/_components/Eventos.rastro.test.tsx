import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ClubEvent } from "@/lib/studio/club/club-event-types";
import type { EventRegistration } from "@/lib/studio/club/club-event-registration-types";
const mocks = vi.hoisted(() => ({
 push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), createReg: vi.fn(), updateReg: vi.fn(),
 attendance: vi.fn(), createEvent: vi.fn(), updateEvent: vi.fn(), success: vi.fn(), error: vi.fn(),
}));
let query = new URLSearchParams();
const router = { push: mocks.push, replace: mocks.replace, refresh: mocks.refresh };
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/studio/club", useSearchParams: () => query }));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({ useToast: () => ({ success: mocks.success, error: mocks.error }) }));
vi.mock("@/lib/i18n", () => ({ useT: () => (key: string) => key }));
vi.mock("../actions", () => ({
 registerMemberToEventAction: mocks.createReg, updateEventRegistrationAction: mocks.updateReg,
 setRegistrationAttendanceAction: mocks.attendance, createClubEventAction: mocks.createEvent,
 updateClubEventAction: mocks.updateEvent, softDeleteClubEventAction: vi.fn(), removeEventRegistrationAction: vi.fn(),
}));
import { EventsView } from "./EventsView";
import { EventRegistrationDrawer } from "./EventRegistrationDrawer";
import { ClubEventDrawer } from "./ClubEventDrawer";
const event: ClubEvent = { id: "evento-A", name: "Encuentro ficticio", summary: null, modality: "presencial", place: null, startsAt: null, facilitatorName: null, status: "proximamente" } as ClubEvent;
const reg: EventRegistration = { id: "inscripcion-A", eventId: event.id, memberId: "miembro-A", memberName: "Fixture A", memberNationalId: null, status: "inscrito", note: null };
const eligible = [{ member_id: "miembro-A", person_name: "Fixture A", national_id: null, plan: "fixture" }];
const close = vi.fn();
function drawer(edit = false) {
 return render(<EventRegistrationDrawer eventId={event.id} eventName={event.name} registration={edit ? reg : null} eligibleMembers={eligible} takenMemberIds={[]} onClose={close} />);
}
function submitReg(edit = false) {
 if (!edit) fireEvent.change(screen.getAllByRole("combobox")[0], { target: { value: "miembro-A" } });
 fireEvent.submit(document.getElementById("event-registration-form")!);
}
function expectUrl(id: string, tone: string) {
 const url = new URL(mocks.push.mock.calls[0][0], "http://fixture.local");
 expect(url.pathname).toBe("/studio/club");
 expect(Object.fromEntries(url.searchParams)).toMatchObject({ q: "filtro ficticio", status: "proximamente", extra: "conservar", tab: "eventos", highlight: id, "hl-tone": tone });
 expect(mocks.push.mock.calls[0][1]).toEqual({ scroll: false });
}
beforeEach(() => {
 vi.clearAllMocks(); close.mockClear();
 query = new URLSearchParams("q=filtro+ficticio&status=proximamente&extra=conservar&highlight=anterior&hl-tone=warm");
 mocks.createReg.mockResolvedValue({ ok: true, registrationId: reg.id });
 mocks.updateReg.mockResolvedValue({ ok: true }); mocks.attendance.mockResolvedValue({ ok: true });
 mocks.createEvent.mockResolvedValue({ ok: true, createdId: event.id }); mocks.updateEvent.mockResolvedValue({ ok: true });
 vi.stubGlobal("CSS", { escape: (value: string) => value });
 vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => setTimeout(() => callback(0), 0));
 vi.stubGlobal("cancelAnimationFrame", clearTimeout);
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });
describe("Mutaciones de Eventos con acciones en memoria", () => {
 it.each([false, true])("inscripcion edit=%s publica solo su ID y tono", async (edit) => {
  drawer(edit); submitReg(edit);
  await waitFor(() => expect(mocks.push).toHaveBeenCalledTimes(1));
  expectUrl(reg.id, edit ? "success" : "warm");
  expect(edit ? mocks.updateReg : mocks.createReg).toHaveBeenCalledWith(edit ? reg.id : event.id, { memberId: reg.memberId, status: "inscrito", note: null });
  expect(close).toHaveBeenCalledTimes(1); expect(mocks.refresh).toHaveBeenCalledTimes(1);
 });
 it.each([{ error: "Error ficticio" }, { fieldErrors: { memberId: "Campo ficticio" } }])("error conserva formulario sin rastro %j", async (result) => {
  mocks.createReg.mockResolvedValue(result); drawer(); submitReg();
  await waitFor(() => expect(screen.getByText(result.error ?? "Campo ficticio")).toBeInTheDocument());
  expect(mocks.push).not.toHaveBeenCalled(); expect(mocks.refresh).not.toHaveBeenCalled(); expect(close).not.toHaveBeenCalled();
  expect(screen.getAllByRole("combobox")[0]).toHaveValue(reg.memberId);
 });
 it("alta sin identificador retira el rastro previo sin senalar otra fila", async () => {
  mocks.createReg.mockResolvedValue({ ok: true }); drawer(); submitReg();
  await waitFor(() => expect(mocks.push).toHaveBeenCalled());
  const params = new URL(mocks.push.mock.calls[0][0], "http://fixture.local").searchParams;
  expect(params.has("highlight")).toBe(false); expect(params.has("hl-tone")).toBe(false);
  expect(params.get("tab")).toBe("eventos"); expect(params.get("q")).toBe("filtro ficticio");
 });
 it("pendiente bloquea cierre y cancelar no publica", async () => {
  let finish!: (result: object) => void;
  mocks.createReg.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
  drawer(); submitReg();
  expect(screen.getByRole("button", { name: /Guardando/ })).toBeDisabled();
  fireEvent.keyDown(document, { key: "Escape" }); expect(close).not.toHaveBeenCalled();
  await act(async () => finish({ error: "Error ficticio" }));
  fireEvent.keyDown(document, { key: "Escape" }); expect(close).toHaveBeenCalledTimes(1);
  expect(mocks.push).not.toHaveBeenCalled();
 });
 it.each([false, true])("evento edit=%s conserva filtro y publica identidad exacta", async (edit) => {
  render(<ClubEventDrawer event={edit ? event : null} onClose={close} />);
  if (!edit) fireEvent.change(screen.getByPlaceholderText(/Feria de importadores/), { target: { value: event.name } });
  fireEvent.submit(document.getElementById("club-event-form")!);
  await waitFor(() => expect(mocks.push).toHaveBeenCalledTimes(1)); expectUrl(event.id, edit ? "success" : "warm");
 });
 it("error de evento conserva borrador y no emite rastro", async () => {
  mocks.updateEvent.mockResolvedValue({ error: "Error ficticio" });
  render(<ClubEventDrawer event={event} onClose={close} />);
  fireEvent.change(screen.getByPlaceholderText(/Feria de importadores/), { target: { value: "Borrador ficticio" } });
  fireEvent.submit(document.getElementById("club-event-form")!);
  await waitFor(() => expect(screen.getByText("Error ficticio")).toBeInTheDocument());
  expect(screen.getByPlaceholderText(/Feria de importadores/)).toHaveValue("Borrador ficticio");
  expect(mocks.push).not.toHaveBeenCalled(); expect(close).not.toHaveBeenCalled();
 });
 it("cancelar devuelve foco al disparador sin emitir rastro", async () => {
  render(<EventsView stats={{ total: 1, proximos: 1 }} events={[event]} registrationsByEvent={{ [event.id]: [reg] }} eligibleMembers={eligible} />);
  const trigger = screen.getByRole("button", { name: "+ Inscribir miembro" });
  trigger.focus(); fireEvent.click(trigger);
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  fireEvent.keyDown(document, { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(document.activeElement).toBe(trigger); expect(mocks.push).not.toHaveBeenCalled(); expect(mocks.createReg).not.toHaveBeenCalled();
 });
 it.each([false, true])("asistencia con error=%s respeta retorno void y solo exito emite rastro", async (error) => {
  if (error) mocks.attendance.mockResolvedValue({ error: "Error ficticio" });
  render(<EventsView stats={{ total: 1, proximos: 1 }} events={[event]} registrationsByEvent={{ [event.id]: [reg] }} eligibleMembers={eligible} />);
  fireEvent.change(screen.getByRole("combobox", { name: "Asistencia de Fixture A" }), { target: { value: "asistio" } });
  await waitFor(() => expect(mocks.attendance).toHaveBeenCalledWith(reg.id, "asistio"));
  if (error) { await waitFor(() => expect(mocks.error).toHaveBeenCalled()); expect(mocks.push).not.toHaveBeenCalled(); expect(mocks.refresh).not.toHaveBeenCalled(); }
  else { await waitFor(() => expect(mocks.push).toHaveBeenCalled()); expectUrl(reg.id, "success"); }
 });
});
describe("Hook real en filas de Eventos", () => {
 it.each([reg.id, event.id, "ausente"])("%s solo marca la identidad exacta", (id) => {
  query = new URLSearchParams({ highlight: id, "hl-tone": "warm" });
  const view = render(<EventsView stats={{ total: 1, proximos: 1 }} events={[event]} registrationsByEvent={{ [event.id]: [reg, { ...reg, id: "inscripcion-B" }] }} eligibleMembers={eligible} />);
  const rows = Array.from(view.container.querySelectorAll("[data-row-id]"));
  expect(rows.length).toBe(3);
  expect(rows.filter((row) => row.classList.contains("studio-row-flash-warm")).map((row) => row.getAttribute("data-row-id"))).toEqual(id === "ausente" ? [] : [id]);
 });
 it("expira, conserva filtro y respeta reduced-motion sin cambiar el foco", async () => {
  vi.useFakeTimers(); query = new URLSearchParams("highlight=inscripcion-A&hl-tone=success&tab=eventos&q=fixture");
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  const scroll = vi.fn(); Element.prototype.scrollIntoView = scroll;
  const bounds = vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ top: 1000, bottom: 1100 } as DOMRect);
  const origin = document.createElement("button"); document.body.append(origin); origin.focus();
  const view = render(<EventsView stats={{ total: 1, proximos: 1 }} events={[event]} registrationsByEvent={{ [event.id]: [reg] }} eligibleMembers={eligible} />);
  await act(async () => { await vi.advanceTimersByTimeAsync(20); });
  expect(scroll).toHaveBeenCalledWith({ behavior: "auto", block: "center" }); expect(document.activeElement).toBe(origin);
  await act(async () => { await vi.advanceTimersByTimeAsync(4500); });
  expect(mocks.replace).toHaveBeenCalledWith("/studio/club?tab=eventos&q=fixture", { scroll: false });
  expect(view.container.querySelector(".studio-row-flash-success")).toBeNull();
  bounds.mockRestore(); origin.remove();
 });
});
