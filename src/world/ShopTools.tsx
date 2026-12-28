import { useEffect, useRef, useState } from "react";
import type { Engine } from "./engine";
import { APP, count, invoice, left, lines, money, PRODUCTS, STEPS, STOCK, type ProductId, type Shop } from "./shopData";

export type ShopToolId = "basket" | "pay" | "stock" | "phone";
/** the most of one product in the demo basket */
const MOST = 9;

interface Props {
  shop: Shop;
  setShop: (change: (s: Shop) => Shop) => void;
  onUse: (id: ShopToolId) => void;
}

const add = (id: ProductId, by: number) => (s: Shop): Shop => ({ ...s, cart: { ...s.cart, [id]: Math.max(0, Math.min(MOST, (s.cart[id] ?? 0) + by)) } });
const fresh = (): Shop => ({ cart: {}, status: null, paid: false, asked: null });

function Basket({ shop, setShop, onUse, picked }: Props & { picked: { item: string } | null }) {
  const change = useRef(setShop);
  const open = !shop.status;
  useEffect(() => {
    change.current = setShop;
  });
  useEffect(() => {
    if (picked) change.current((s) => (s.status ? s : add(picked.item as ProductId, 1)(s)));
  }, [picked]);
  if (!open)
    return (
      <>
        <h2>Your order is placed</h2>
        <p>Pay for it at the counter, or follow it to the door.</p>
        <div className="w-actions">
          <button type="button" className="w-btn main" onClick={() => onUse(shop.paid ? "stock" : "pay")}>{shop.paid ? "Follow the order" : "Go to the counter"}</button>
          <button type="button" className="w-btn" onClick={() => setShop(fresh)}>Start a new basket</button>
        </div>
      </>
    );
  const n = count(shop.cart);
  return (
    <>
      <h2>Fill your basket</h2>
      <p className="w-meta">Click a crate or use the buttons. Names and prices are real ones from the project, which was seeded with 1,000+ products by a Python crawler.</p>
      <ul className="w-goods">
        {PRODUCTS.map((p) => (
          <li key={p.id}>
            <span><b>{p.name}</b><small>{p.unit} · {money(p.price)}</small></span>
            <button type="button" onClick={() => setShop(add(p.id, -1))} disabled={!shop.cart[p.id]} aria-label={`Take out ${p.name}`}>−</button>
            <output>{shop.cart[p.id] ?? 0}</output>
            <button type="button" onClick={() => setShop(add(p.id, 1))} disabled={shop.cart[p.id] === MOST} aria-label={`Add ${p.name}`}>+</button>
          </li>
        ))}
      </ul>
      <div className="w-actions">
        <button type="button" className="w-btn main" disabled={!n} onClick={() => onUse("pay")}>{n ? `Go to the counter · ${money(invoice(shop.cart).subtotal)}` : "Your basket is empty"}</button>
      </div>
    </>
  );
}

function Bill({ shop }: { shop: Shop }) {
  const bill = invoice(shop.cart);
  return (
    <table className="w-bill">
      <tbody>
        {lines(shop.cart).map((l) => <tr key={l.id}><td>{l.qty} × {l.name}</td><td>{money(l.price * l.qty)}</td></tr>)}
        <tr><td>VAT 8%</td><td>{money(bill.tax)}</td></tr>
        <tr><td>Shipping{bill.shipping ? "" : " (free above 500,000₫)"}</td><td>{money(bill.shipping)}</td></tr>
        <tr className="sum"><td>Total</td><td>{money(bill.total)}</td></tr>
      </tbody>
    </table>
  );
}

function Pay({ shop, setShop, onUse }: Props) {
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    if (!waiting) return;
    const id = window.setTimeout(() => {
      setWaiting(false);
      setShop((s) => (s.status === "PENDING" ? { ...s, status: "PROCESSING", paid: true } : s));
    }, 1600);
    return () => window.clearTimeout(id);
  }, [waiting, setShop]);
  if (!count(shop.cart))
    return (
      <>
        <h2>Nothing to pay yet</h2>
        <p>Put some vegetables in your basket first.</p>
        <div className="w-actions"><button type="button" className="w-btn main" onClick={() => onUse("basket")}>Go to the shelf</button></div>
      </>
    );
  if (shop.status === "CANCELLED")
    return (
      <>
        <h2>This order was cancelled</h2>
        <div className="w-actions"><button type="button" className="w-btn main" onClick={() => { setShop(fresh); onUse("basket"); }}>Start a new basket</button></div>
      </>
    );
  return (
    <>
      <h2>{shop.paid ? "Paid" : shop.status ? "Scan to pay" : "Checkout"}</h2>
      <p className="w-meta">Demo: no real money, and the QR code holds no data.</p>
      <Bill shop={shop} />
      {!shop.status && (
        <div className="w-actions">
          <button type="button" className="w-btn main" onClick={() => setShop((s) => ({ ...s, status: "PENDING" }))}>Place the order</button>
          <button type="button" className="w-btn" onClick={() => onUse("basket")}>Change the basket</button>
        </div>
      )}
      {shop.status === "PENDING" && (
        <div className="w-actions"><button type="button" className="w-btn main" disabled={waiting} onClick={() => setWaiting(true)}>{waiting ? "Waiting for the webhook…" : "Scan the QR code"}</button></div>
      )}
      <div role="status">
        {shop.paid && (
          <div className="w-reply">
            <p>payOS called the webhook. The backend checked its signature, then changed three things: payment to <b>SUCCESS</b>, invoice to <b>PAID</b>, order to <b>PROCESSING</b>.</p>
          </div>
        )}
      </div>
      {shop.paid && <div className="w-actions"><button type="button" className="w-btn main" onClick={() => onUse("stock")}>Follow the order</button></div>}
    </>
  );
}

function Stock({ shop, setShop, onUse }: Props) {
  if (!shop.status || shop.status === "PENDING")
    return (
      <>
        <h2>No parcel here yet</h2>
        <p>{shop.status ? "The order waits for its payment." : "Orders are packed here after they are paid."}</p>
        <div className="w-actions"><button type="button" className="w-btn main" onClick={() => onUse(count(shop.cart) ? "pay" : "basket")}>{count(shop.cart) ? "Go to the counter" : "Go to the shelf"}</button></div>
      </>
    );
  const at = STEPS.findIndex((s) => s.status === shop.status);
  const to = (status: Shop["status"]) => setShop((s) => ({ ...s, status }));
  return (
    <>
      <h2>{shop.status === "CANCELLED" ? "Order cancelled" : "Follow the order"}</h2>
      <p className="w-meta">Demo: you play the staff here. The steps are the ones customers see on their order page.</p>
      {at >= 0 && <ol className="w-steps">{STEPS.map((s, i) => <li key={s.status} className={i <= at ? "on" : undefined} aria-current={i === at ? "step" : undefined}>{s.label}</li>)}</ol>}
      <table className="w-bill">
        <thead><tr><th>In stock</th><th>Before</th><th>Now</th></tr></thead>
        <tbody>{lines(shop.cart).map((l) => <tr key={l.id}><td>{l.name}</td><td>{STOCK}</td><td>{left(shop, l.id)}</td></tr>)}</tbody>
      </table>
      {shop.status === "PROCESSING" && (
        <>
          <p>An order takes its products out of stock at once. It can still be cancelled until it ships.</p>
          <div className="w-actions">
            <button type="button" className="w-btn main" onClick={() => to("SHIPPING")}>Hand it to the courier</button>
            <button type="button" className="w-btn" onClick={() => to("CANCELLED")}>Cancel the order</button>
          </div>
        </>
      )}
      {shop.status === "SHIPPING" && (
        <>
          <p>On its way. The backend refuses to cancel an order that is shipping.</p>
          <div className="w-actions"><button type="button" className="w-btn main" onClick={() => to("DELIVERED")}>Mark as delivered</button></div>
        </>
      )}
      {shop.status === "DELIVERED" && !shop.asked && (
        <>
          <p>Delivered, and the customer gets an email. Something wrong with it? They can ask for a return and add up to 10 photos.</p>
          <div className="w-actions">
            <button type="button" className="w-btn main" onClick={() => setShop((s) => ({ ...s, asked: "REFUND" }))}>Ask for a refund</button>
            <button type="button" className="w-btn" onClick={() => setShop((s) => ({ ...s, asked: "EXCHANGE" }))}>Ask for an exchange</button>
          </div>
        </>
      )}
      {shop.asked && <div className="w-reply" role="status"><p>{shop.asked === "REFUND" ? "Refund" : "Exchange"} request sent: <b>PENDING</b>. Staff look at the photos in the admin web, then approve or reject it.</p></div>}
      {shop.status === "CANCELLED" && <p>The products are back in stock.</p>}
      {(shop.asked || shop.status === "CANCELLED") && <div className="w-actions"><button type="button" className="w-btn main" onClick={() => { setShop(fresh); onUse("basket"); }}>Start a new basket</button></div>}
    </>
  );
}

function Phone({ engine, picked }: { engine: Engine; picked: { item: string } | null }) {
  const [at, setAt] = useState(0);
  useEffect(() => {
    engine.shop?.setPage(at);
  }, [engine, at]);
  const seen = useRef(picked);
  useEffect(() => {
    // a click on the phone shows the next screen
    if (picked !== seen.current) setAt((i) => (i + 1) % APP.length);
    seen.current = picked;
  }, [picked]);
  const page = APP[at];
  return (
    <>
      <h2>The mobile app</h2>
      <p className="w-meta">I built the whole app alone. These are real screenshots, {at + 1} of {APP.length}.</p>
      <div role="status">
        <p><b>{page.title}.</b> {page.text}</p>
      </div>
      <div className="w-actions">
        <button type="button" className="w-btn main" onClick={() => setAt((at + 1) % APP.length)}>Next screen</button>
        <button type="button" className="w-btn" onClick={() => setAt((at + APP.length - 1) % APP.length)}>Back</button>
        <a className="w-btn" href="https://github.com/GnasPham1218/Organic_Mobile_App" target="_blank" rel="noopener noreferrer">Code on GitHub</a>
      </div>
    </>
  );
}

/** The panel for whatever the visitor is using inside the Organic Food shop. */
export function ShopTool({ tool, engine, picked, onClose, ...rest }: Props & { tool: ShopToolId; engine: Engine; picked: { item: string } | null; onClose: () => void }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => box.current?.focus(), []);
  return (
    <aside ref={box} className="w-panel at-organic" role="dialog" aria-label={{ basket: "Basket", pay: "Checkout", stock: "Follow the order", phone: "Mobile app" }[tool]} tabIndex={-1}>
      <button type="button" className="w-close" onClick={onClose} aria-label="Stop and keep walking">✕</button>
      {tool === "basket" && <Basket {...rest} picked={picked} />}
      {tool === "pay" && <Pay {...rest} />}
      {tool === "stock" && <Stock {...rest} />}
      {tool === "phone" && <Phone engine={engine} picked={picked} />}
    </aside>
  );
}
