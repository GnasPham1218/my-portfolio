// Names, prices and rules come from the Organic Food project: its seeded products and its checkout code.
export type ProductId = "carrots" | "squash" | "apples" | "tomatoes" | "oranges" | "peppers" | "romaine" | "cabbage" | "kale";

/** In the order of the shelf: top row first, from the door to the back. */
export const PRODUCTS: { id: ProductId; name: string; vi: string; unit: string; price: number }[] = [
  { id: "carrots", name: "Carrots", vi: "Cà rốt hữu cơ", unit: "300 g", price: 67_200 },
  { id: "squash", name: "Butternut squash", vi: "Bí đỏ hạt đậu hữu cơ", unit: "1 kg", price: 98_000 },
  { id: "apples", name: "Juliet apples", vi: "Táo hữu cơ Juliet", unit: "1 kg", price: 90_000 },
  { id: "tomatoes", name: "Beef tomatoes", vi: "Cà chua beef hữu cơ", unit: "300 g", price: 41_400 },
  { id: "oranges", name: "Green oranges", vi: "Cam sành hữu cơ", unit: "1 kg", price: 37_500 },
  { id: "peppers", name: "Green peppers", vi: "Ớt chuông xanh", unit: "300 g", price: 50_400 },
  { id: "romaine", name: "Romaine lettuce", vi: "Xà lách romaine hữu cơ", unit: "300 g", price: 59_000 },
  { id: "cabbage", name: "White cabbage", vi: "Bắp cải trắng hữu cơ", unit: "700 g", price: 86_800 },
  { id: "kale", name: "Kale", vi: "Cải kale hữu cơ", unit: "250 g", price: 65_750 },
];
/** every seeded product starts with this many */
export const STOCK = 100;
const VAT = 0.08;
const SHIPPING = 25_000;
const FREE_FROM = 500_000;

export type Cart = Partial<Record<ProductId, number>>;
export type OrderStatus = "PENDING" | "PROCESSING" | "SHIPPING" | "DELIVERED" | "CANCELLED";
export interface Shop {
  cart: Cart;
  /** null until the order is placed */
  status: OrderStatus | null;
  paid: boolean;
  asked: "REFUND" | "EXCHANGE" | null;
}
export const EMPTY_SHOP: Shop = { cart: {}, status: null, paid: false, asked: null };

export const count = (cart: Cart) => Object.values(cart).reduce((n, q) => n + q, 0);
export const lines = (cart: Cart) => PRODUCTS.filter((p) => cart[p.id]).map((p) => ({ ...p, qty: cart[p.id]! }));
export function invoice(cart: Cart) {
  const subtotal = lines(cart).reduce((n, l) => n + l.price * l.qty, 0);
  const tax = Math.round(subtotal * VAT);
  const shipping = subtotal > FREE_FROM ? 0 : SHIPPING;
  return { subtotal, tax, shipping, total: subtotal + tax + shipping };
}
/** What is left on the shelf: an order takes its products at once, and cancelling it puts them back. */
export const left = (shop: Shop, id: ProductId) => STOCK - (shop.status && shop.status !== "CANCELLED" ? (shop.cart[id] ?? 0) : 0);
export const money = (n: number) => `${n.toLocaleString("en-US")}₫`;

/** The four steps on the order page of the customer site. */
export const STEPS: { status: OrderStatus; label: string }[] = [
  { status: "PENDING", label: "Placed" },
  { status: "PROCESSING", label: "Processing" },
  { status: "SHIPPING", label: "Shipping" },
  { status: "DELIVERED", label: "Delivered" },
];

/** Screenshots in the README of the mobile app, read from its public repo. */
const SHOTS = "https://raw.githubusercontent.com/GnasPham1218/Organic_Mobile_App/main/docs/screenshots/";
export const APP: { src: string; title: string; text: string }[] = [
  { src: `${SHOTS}home.jpg`, title: "Home", text: "Built with React Native and Expo. It uses the same Spring Boot API as the customer and admin websites." },
  { src: `${SHOTS}category-products.jpg`, title: "Filter and sort", text: "Search, browse by category, filter and sort the products." },
  { src: `${SHOTS}product-detail.jpg`, title: "Product detail", text: "Photos, description and certificates. Buyers can write and edit reviews." },
  { src: `${SHOTS}checkout.jpg`, title: "Checkout", text: "Choose an address and a voucher. VAT and the shipping fee are shown before paying." },
  { src: `${SHOTS}qr-payment.jpg`, title: "Pay by QR", text: "A payOS code with a 10-minute countdown. The app checks the payment every 5 seconds." },
  { src: `${SHOTS}order-success.jpg`, title: "Order placed", text: "This page opens by itself once the payment is confirmed." },
  { src: `${SHOTS}current-orders.jpg`, title: "Current orders", text: "Follow the status, cancel an order, or buy the same items again." },
];
