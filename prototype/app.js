// ---------- Sample data (swap for API later) ----------
const CATEGORIES = [
  { id: "all", name: "All", icon: "🛒" },
  { id: "fruits", name: "Fruits & Vegetables", icon: "🥦" },
  { id: "dairy", name: "Dairy & Breakfast", icon: "🥛" },
  { id: "snacks", name: "Snacks & Munchies", icon: "🍿" },
  { id: "drinks", name: "Cold Drinks & Juices", icon: "🧃" },
  { id: "bakery", name: "Bakery & Biscuits", icon: "🍞" },
  { id: "staples", name: "Atta, Rice & Dal", icon: "🌾" },
  { id: "meat", name: "Chicken, Meat & Fish", icon: "🍗" },
  { id: "care", name: "Personal Care", icon: "🧴" },
  { id: "home", name: "Cleaning Essentials", icon: "🧽" },
];

const PRODUCTS = [
  { id: 1, cat: "fruits", name: "Fresh Banana (Robusta)", qty: "6 pcs", price: 42, mrp: 55, icon: "🍌" },
  { id: 2, cat: "fruits", name: "Shimla Apple", qty: "4 pcs (approx. 600 g)", price: 139, mrp: 180, icon: "🍎" },
  { id: 3, cat: "fruits", name: "Hybrid Tomato", qty: "500 g", price: 24, mrp: 32, icon: "🍅" },
  { id: 4, cat: "fruits", name: "Onion", qty: "1 kg", price: 38, mrp: 49, icon: "🧅" },
  { id: 5, cat: "fruits", name: "Coriander Leaves", qty: "100 g", price: 12, mrp: 15, icon: "🌿" },
  { id: 6, cat: "fruits", name: "Carrot (Ooty)", qty: "500 g", price: 35, mrp: 42, icon: "🥕" },
  { id: 7, cat: "dairy", name: "Toned Fresh Milk", qty: "500 ml", price: 28, mrp: 28, icon: "🥛" },
  { id: 8, cat: "dairy", name: "Farm Eggs", qty: "12 pcs", price: 89, mrp: 99, icon: "🥚" },
  { id: 9, cat: "dairy", name: "Salted Butter", qty: "100 g", price: 58, mrp: 60, icon: "🧈" },
  { id: 10, cat: "dairy", name: "Paneer (Fresh)", qty: "200 g", price: 85, mrp: 95, icon: "🧀" },
  { id: 11, cat: "snacks", name: "Classic Salted Chips", qty: "52 g", price: 20, mrp: 20, icon: "🥔" },
  { id: 12, cat: "snacks", name: "Butter Popcorn", qty: "90 g", price: 45, mrp: 55, icon: "🍿" },
  { id: 13, cat: "snacks", name: "Dark Chocolate Bar", qty: "80 g", price: 99, mrp: 120, icon: "🍫" },
  { id: 14, cat: "drinks", name: "Orange Juice", qty: "1 L", price: 110, mrp: 135, icon: "🧃" },
  { id: 15, cat: "drinks", name: "Tender Coconut Water", qty: "200 ml", price: 40, mrp: 45, icon: "🥥" },
  { id: 16, cat: "drinks", name: "Cold Coffee", qty: "180 ml", price: 35, mrp: 40, icon: "🥤" },
  { id: 17, cat: "bakery", name: "Whole Wheat Bread", qty: "400 g", price: 45, mrp: 50, icon: "🍞" },
  { id: 18, cat: "bakery", name: "Butter Croissant", qty: "2 pcs", price: 79, mrp: 99, icon: "🥐" },
  { id: 19, cat: "staples", name: "Basmati Rice", qty: "1 kg", price: 129, mrp: 165, icon: "🍚" },
  { id: 20, cat: "staples", name: "Whole Wheat Atta", qty: "5 kg", price: 249, mrp: 295, icon: "🌾" },
  { id: 21, cat: "staples", name: "Toor Dal", qty: "1 kg", price: 165, mrp: 189, icon: "🫘" },
  { id: 22, cat: "meat", name: "Chicken Curry Cut", qty: "500 g", price: 179, mrp: 210, icon: "🍗" },
  { id: 23, cat: "meat", name: "Fresh Rohu Fish", qty: "500 g", price: 199, mrp: 240, icon: "🐟" },
  { id: 24, cat: "care", name: "Herbal Shampoo", qty: "180 ml", price: 145, mrp: 175, icon: "🧴" },
  { id: 25, cat: "care", name: "Toothpaste", qty: "150 g", price: 92, mrp: 105, icon: "🪥" },
  { id: 26, cat: "home", name: "Dishwash Liquid", qty: "500 ml", price: 99, mrp: 115, icon: "🧽" },
  { id: 27, cat: "home", name: "Floor Cleaner", qty: "1 L", price: 189, mrp: 219, icon: "🧹" },
];

const DELIVERY_FEE = 25;
const FREE_DELIVERY_ABOVE = 199;
const HANDLING_FEE = 4;

// ---------- State ----------
const state = {
  cat: "all",
  query: "",
  cart: JSON.parse(localStorage.getItem("kart-cart") || "{}"), // { productId: qty }
};

const $ = (s) => document.querySelector(s);
const rupee = (n) => "₹" + n.toLocaleString("en-IN");
const byId = (id) => PRODUCTS.find((p) => p.id === Number(id));

function save() {
  localStorage.setItem("kart-cart", JSON.stringify(state.cart));
}

// ---------- Render: categories ----------
function renderCats() {
  $("#cats").innerHTML = CATEGORIES.map(
    (c) => `<button class="cat ${state.cat === c.id ? "active" : ""}" data-cat="${c.id}">
      <span class="ic">${c.icon}</span>${c.name}</button>`
  ).join("");
}

// ---------- Render: products ----------
function controlFor(p) {
  const q = state.cart[p.id] || 0;
  if (!q) return `<button class="add" data-add="${p.id}">ADD</button>`;
  return `<div class="stepper"><button data-dec="${p.id}" aria-label="Remove one">−</button><span>${q}</span><button data-inc="${p.id}" aria-label="Add one">+</button></div>`;
}

function renderProducts() {
  const q = state.query.trim().toLowerCase();
  const list = PRODUCTS.filter(
    (p) => (state.cat === "all" || p.cat === state.cat) && (!q || p.name.toLowerCase().includes(q))
  );
  const cat = CATEGORIES.find((c) => c.id === state.cat);
  $("#productTitle").textContent = q ? `Results for “${state.query.trim()}”` : cat.id === "all" ? "All products" : cat.name;

  $("#products").innerHTML = list.length
    ? list
        .map((p) => {
          const off = p.mrp > p.price ? Math.round(((p.mrp - p.price) / p.mrp) * 100) : 0;
          return `<article class="card">
            ${off ? `<span class="off">${off}%<br/>OFF</span>` : ""}
            <div class="thumb">${p.icon}</div>
            <span class="eta">⏱ 10 MINS</span>
            <div class="name">${p.name}</div>
            <div class="qty">${p.qty}</div>
            <div class="foot">
              <div class="price"><b>${rupee(p.price)}</b>${off ? `<s>${rupee(p.mrp)}</s>` : ""}</div>
              ${controlFor(p)}
            </div>
          </article>`;
        })
        .join("")
    : `<div class="empty">No products found. Try another search.</div>`;
}

// ---------- Render: cart ----------
function totals() {
  let items = 0, subtotal = 0, mrp = 0;
  for (const [id, q] of Object.entries(state.cart)) {
    const p = byId(id);
    if (!p) continue;
    items += q;
    subtotal += p.price * q;
    mrp += p.mrp * q;
  }
  const delivery = items === 0 || subtotal >= FREE_DELIVERY_ABOVE ? 0 : DELIVERY_FEE;
  const handling = items ? HANDLING_FEE : 0;
  return { items, subtotal, mrp, saved: mrp - subtotal, delivery, handling, grand: subtotal + delivery + handling };
}

function renderCart() {
  const t = totals();

  // Header button + mobile bar
  $("#cartLabel").innerHTML = t.items ? `<small>${t.items} item${t.items > 1 ? "s" : ""}</small><small>${rupee(t.subtotal)}</small>` : "My Cart";
  $("#mobileCartText").textContent = t.items ? `${t.items} item${t.items > 1 ? "s" : ""} · ${rupee(t.grand)}` : "Cart is empty";

  const body = $("#cartBody");
  if (!t.items) {
    body.innerHTML = `<div class="cart-empty"><div class="big">🛒</div><b>Your cart is empty</b>Add fresh groceries to get started.</div>`;
  } else {
    const lines = Object.entries(state.cart)
      .map(([id, q]) => {
        const p = byId(id);
        if (!p) return "";
        return `<div class="line"><div class="thumb">${p.icon}</div>
          <div class="info">${p.name}<small>${p.qty}</small><b>${rupee(p.price * q)}</b></div>
          ${controlFor(p)}</div>`;
      })
      .join("");
    const toFree = FREE_DELIVERY_ABOVE - t.subtotal;
    body.innerHTML = `
      <div class="box eta-box"><span class="ic">⏱</span><div><b>Delivery in 10 minutes</b><span>Shipment of ${t.items} item${t.items > 1 ? "s" : ""}</span></div></div>
      <div class="box">${lines}</div>
      <div class="box bill">
        <h4>Bill details</h4>
        <div class="row"><span>Items total</span><span>${t.saved ? `<s>${rupee(t.mrp)}</s> ` : ""}${rupee(t.subtotal)}</span></div>
        <div class="row"><span>Delivery charge</span><span>${t.delivery ? rupee(t.delivery) : '<span class="free">FREE</span>'}</span></div>
        <div class="row"><span>Handling charge</span><span>${rupee(t.handling)}</span></div>
        <div class="row total"><span>Grand total</span><span>${rupee(t.grand)}</span></div>
        ${t.saved ? `<div class="row"><span class="free">You save ${rupee(t.saved)} on this order</span></div>` : ""}
        ${toFree > 0 ? `<div class="row"><span>Add ${rupee(toFree)} more for free delivery</span></div>` : ""}
      </div>`;
  }

  $("#checkoutTotal").textContent = rupee(t.grand);
  $("#checkout").disabled = !t.items;
}

function renderAll() {
  renderCats();
  renderProducts();
  renderCart();
}

// ---------- Cart actions ----------
function setQty(id, q) {
  if (q <= 0) delete state.cart[id];
  else state.cart[id] = q;
  save();
  renderProducts();
  renderCart();
}

let toastTimer;
function toast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 1600);
}

function openCart(open) {
  $("#drawer").classList.toggle("open", open);
  $("#overlay").classList.toggle("open", open);
}

// ---------- Events ----------
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-add],[data-inc],[data-dec],[data-cat],[data-jump]");
  if (!t) return;
  const d = t.dataset;
  if (d.add) { setQty(d.add, 1); toast(`${byId(d.add).name} added to cart`); }
  else if (d.inc) setQty(d.inc, (state.cart[d.inc] || 0) + 1);
  else if (d.dec) setQty(d.dec, (state.cart[d.dec] || 0) - 1);
  else if (d.cat || d.jump) {
    state.cat = d.cat || d.jump;
    renderCats();
    renderProducts();
    if (d.jump) $("#productSection").scrollIntoView({ behavior: "smooth" });
  }
});

$("#search").addEventListener("input", (e) => {
  state.query = e.target.value;
  if (state.query) state.cat = "all";
  renderCats();
  renderProducts();
});

$("#seeAll").addEventListener("click", (e) => {
  e.preventDefault();
  state.cat = "all";
  state.query = "";
  $("#search").value = "";
  renderAll();
});

$("#openCart").addEventListener("click", () => openCart(true));
$("#mobileCartBtn").addEventListener("click", () => openCart(true));
$("#closeCart").addEventListener("click", () => openCart(false));
$("#overlay").addEventListener("click", () => openCart(false));
document.addEventListener("keydown", (e) => e.key === "Escape" && openCart(false));
$("#checkout").addEventListener("click", () => toast("Checkout is coming next 🚀"));

renderAll();
