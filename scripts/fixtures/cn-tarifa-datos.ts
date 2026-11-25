import type {RateSnapshot} from '@/lib/studio/rate-snapshots/types';
import type {RateDrawerData} from '@/app/studio/(app)/cn/rate-snapshot-actions';
import type {ShipmentService} from '@/lib/studio/shipment-types';
const DDP:ShipmentService='puerta_a_puerta_DDP',RID='r-ficticia',Q1='q1',Q2='q2';
export const snapshotFactory = (per = 850, service: ShipmentService = DDP, receiptId = RID): RateSnapshot => ({
  id: "snapshot", receipt_id: receiptId, shipment_id: null, client_id: "client", client_markbox: "DTD-0001",
  service, destination: "Valencia", source: "casa", rate_origin: null, rate_id: `rate-${service}`,
  price_book_id: "house", quote_id: null, discount_pct: null, per_cbm: per, min_charge: 0,
  cbm: 2, weight_kg: null, included_kg_per_cbm: 500, amount_to_invoice: 2 * per, excess_weight_kg: 0,
  reason: null, frozen_at: "", frozen_by: null, superseded_at: null, superseded_by_id: null,
});
const drawerData = (per = 850, service: ShipmentService = DDP, receiptId = RID): RateDrawerData => ({
  ok: true, receiptCode: receiptId === RID ? "WR-1" : "WR-2", currentCbm: 2, live: null, history: [],
  propuesta: { kind: "tarifario", rateId: `rate-${service}`, origen: "casa", bookName: "Casa", service },
  preview: snapshotFactory(per, service, receiptId), previewErrorKey: null, canElevate: true, canFreeze: true,
  acceptedQuotes: [
    { id: Q1, quote_code: "EST-1", rate_per_cbm: 800, service: DDP },
    { id: Q2, quote_code: "EST-2", rate_per_cbm: 900, service: DDP },
  ],
});

export const snapshot=snapshotFactory();export const data=drawerData();