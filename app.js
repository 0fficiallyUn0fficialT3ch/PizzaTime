const $ = (sel) => document.querySelector(sel);
function fmt(n){ return '$' + n.toFixed(2); }
function load(key, fallback){ try{ return JSON.parse(localStorage.getItem(key)) ?? fallback; }catch(e){ return fallback; } }
function save(key, value){ localStorage.setItem(key, JSON.stringify(value)); }

const DEFAULT_MENU = [
  { id:'p1', name:'Cheese Pizza', prices:{S:8.00, M:12.00, L:15.00}, toppings:['cheese'] },
  { id:'p2', name:'Pepperoni Pizza', prices:{S:9.50, M:13.50, L:16.50}, toppings:['pepperoni','cheese'] },
  { id:'p3', name:'Sausage Pizza', prices:{S:9.50, M:13.50, L:16.50}, toppings:['sausage','cheese'] }
];
const TOPPING_PRICE = 1.50;
const TAX_RATE = 0.08;

let MENU = load('MENU', DEFAULT_MENU);
let CART = load('CART', []);

function updateCartBadge(){
  const count = CART.reduce((a,i)=>a+i.qty,0);
  const el = document.getElementById('cartCount');
  if(el) el.textContent = count;
}

function renderMenu(){
  MENU = load('MENU', DEFAULT_MENU);
  const list = document.getElementById('menuList');
  if(!list) return;
  list.innerHTML = '';
  MENU.forEach(item => {
    const card = document.createElement('div');
    card.className = 'card';
    card.style.gridColumn = 'span 6';
    card.innerHTML = `
      <h3>${item.name}</h3>
      <div class="small">Default toppings: ${item.toppings.join(', ') || 'none'}</div>
      <div class="row" style="margin-top:6px;">
        <label style="width:120px;">Size</label>
        <select id="size-${item.id}">
          <option value="S">Small (${fmt(item.prices.S)})</option>
          <option value="M">Medium (${fmt(item.prices.M)})</option>
          <option value="L">Large (${fmt(item.prices.L)})</option>
        </select>
      </div>
      <label style="margin-top:8px;">Add/Remove Toppings</label>
      <div class="row" style="gap:6px;">
        ${['pepperoni','sausage','mushroom','onion','olive','cheese'].map(t => {
          const checked = item.toppings.includes(t) ? 'checked' : '';
          return `<label style="font-size:13px;"><input type="checkbox" data-topping="${t}" ${checked}> ${t}</label>`;
        }).join('')}
      </div>
      <button class="btn" style="margin-top:10px;" onclick="addToCart('${item.id}', this)">Add to Cart</button>
    `;
    list.appendChild(card);
  });
  updateCartBadge();
}

function addToCart(id, btn){
  const sizeSel = document.getElementById('size-'+id);
  const size = sizeSel ? sizeSel.value : 'M';
  const toppings = Array.from(btn.parentElement.querySelectorAll('input[type=checkbox][data-topping]'))
                    .filter(c => c.checked).map(c => c.getAttribute('data-topping'));
  const item = MENU.find(m => m.id===id);
  if(!item) return;
  const base = item.prices[size];
  const defaultSet = new Set(item.toppings);
  const added = toppings.filter(t => !defaultSet.has(t));
  const removed = item.toppings.filter(t => !toppings.includes(t));
  const toppingTotal = added.length * TOPPING_PRICE;
  const lineTotal = base + toppingTotal;

  const cartItem = { id, name:item.name, size, toppings, added, removed, base, toppingTotal, price:lineTotal, qty:1 };
  CART.push(cartItem);
  save('CART', CART);
  updateCartBadge();
  alert('Added to cart!');
}

function renderCart(){
  CART = load('CART', []);
  const wrap = document.getElementById('cartItems');
  if(!wrap) return;
  if(CART.length===0){
    wrap.innerHTML = '<p class="small">Your cart is empty.</p>';
    return;
  }
  wrap.innerHTML = '';
  CART.forEach((it, idx) => {
    const div = document.createElement('div');
    div.className='card';
    div.innerHTML = `
      <div class="kv"><b>${it.name} (${it.size})</b><span>${fmt(it.price * it.qty)}</span></div>
      <div class="small">Toppings: ${it.toppings.join(', ') || 'none'}</div>
      <div class="row">
        <label style="width:80px;">Qty</label>
        <select onchange="changeQty(${idx}, this.value)">
          ${[1,2,3,4,5].map(n => `<option ${n===it.qty?'selected':''}>${n}</option>`).join('')}
        </select>
        <button class="btn link" onclick="removeItem(${idx})">Remove</button>
      </div>
    `;
    wrap.appendChild(div);
  });
}

function changeQty(i, v){
  CART[i].qty = parseInt(v,10);
  save('CART', CART);
  recalc();
  renderCart();
}

function removeItem(i){
  CART.splice(i,1);
  save('CART', CART);
  recalc();
  renderCart();
}

function recalc(){
  CART = load('CART', []);
  const promo = (document.getElementById('promo')?.value || '').trim().toUpperCase();
  const subtotal = CART.reduce((a,i)=> a + i.price * i.qty, 0);
  let discount = 0;
  if(promo === 'PIZZA10' && subtotal >= 25){ discount = subtotal * 0.10; }
  const taxed = (subtotal - discount) * TAX_RATE;
  const total = subtotal - discount + taxed;
  const subEl = document.getElementById('subtotal');
  const disEl = document.getElementById('discount');
  const taxEl = document.getElementById('tax');
  const totEl = document.getElementById('total');
  if(subEl) subEl.textContent = fmt(subtotal);
  if(disEl) disEl.textContent = '-' + fmt(discount);
  if(taxEl) taxEl.textContent = fmt(taxed);
  if(totEl) totEl.textContent = fmt(total);
  updateCartBadge();
  save('SUMMARY', { subtotal, discount, taxed, total });
}

function validCard(num){
  const digits = num.replace(/\s+/g,'').split('').map(Number);
  if(digits.length < 13 || digits.length > 19) return false;
  let sum=0, alt=false;
  for(let i=digits.length-1;i>=0;i--){
    let d = digits[i];
    if(alt){ d*=2; if(d>9)d-=9; }
    sum += d; alt = !alt;
  }
  return sum % 10 === 0;
}

function placeOrder(){
  CART = load('CART', []);
  if(CART.length===0){ alert('Your cart is empty.'); return; }
  const name = document.getElementById('name').value.trim();
  const email = document.getElementById('email').value.trim();
  const card = document.getElementById('card').value.trim();
  const exp = document.getElementById('exp').value.trim();
  const cvc = document.getElementById('cvc').value.trim();
  if(!name || !email || !card || !exp || !cvc){ alert('Please complete payment fields.'); return; }
  if(!validCard(card)){ alert('Demo: please use a Luhn-valid test number like 4111 1111 1111 1111.'); return; }
  const order = {
    id: 'PT-' + Math.floor(Math.random()*1e6),
    items: CART,
    summary: load('SUMMARY', {}),
    customer: { name, email }
  };
  save('LAST_ORDER', order);
  save('CART', []);
  window.location.href = 'confirmation.html';
}

function renderConfirmation(){
  const order = load('LAST_ORDER', null);
  const div = document.getElementById('orderSummary');
  if(!div || !order){ if(div) div.innerHTML = '<p class="small">No recent order found.</p>'; return; }
  const itemsHtml = order.items.map(i => `<li>${i.qty} × ${i.name} (${i.size}) — ${fmt(i.price*i.qty)}</li>`).join('');
  div.innerHTML = `
    <p><b>Order #</b> ${order.id}</p>
    <ul>${itemsHtml}</ul>
    <p class="small">Subtotal: ${fmt(order.summary.subtotal)} · Discount: ${fmt(order.summary.discount)} · Tax: ${fmt(order.summary.taxed)} · Total: ${fmt(order.summary.total)}</p>
  `;
  updateCartBadge();
}

function auth(){
  const pwd = document.getElementById('adminPass').value;
  if(pwd === 'admin'){
    document.getElementById('adminPanel').style.display='block';
    renderAdminList();
  } else {
    alert('Incorrect password (hint: admin)');
  }
}

function renderAdminList(){
  MENU = load('MENU', DEFAULT_MENU);
  const list = document.getElementById('adminMenuList');
  if(!list) return;
  list.innerHTML = '';
  MENU.forEach((item, idx) => {
    const c = document.createElement('div');
    c.className='card';
    c.style.gridColumn='span 6';
    c.innerHTML = `
      <h3>${item.name}</h3>
      <div class="row">
        <div style="flex:1;"><label>Small</label><input value="${item.prices.S}" onchange="updatePrice(${idx}, 'S', this.value)" type="number" step="0.01"></div>
        <div style="flex:1;"><label>Medium</label><input value="${item.prices.M}" onchange="updatePrice(${idx}, 'M', this.value)" type="number" step="0.01"></div>
        <div style="flex:1;"><label>Large</label><input value="${item.prices.L}" onchange="updatePrice(${idx}, 'L', this.value)" type="number" step="0.01"></div>
      </div>
      <label style="margin-top:8px;">Default Toppings</label>
      <input value="${item.toppings.join(', ')}" onchange="updateToppings(${idx}, this.value)">
      <div class="row" style="margin-top:8px;">
        <button class="btn" onclick="removeMenuItem(${idx})">Remove Item</button>
      </div>
    `;
    list.appendChild(c);
  });
}

function updatePrice(idx, size, val){
  MENU[idx].prices[size] = parseFloat(val || 0);
  save('MENU', MENU);
  alert('Price updated. Customers will see changes immediately.');
}

function updateToppings(idx, csv){
  MENU[idx].toppings = csv.split(',').map(s => s.trim()).filter(Boolean);
  save('MENU', MENU);
  alert('Toppings updated.');
}

function removeMenuItem(idx){
  if(!confirm('Remove this item?')) return;
  MENU.splice(idx,1);
  save('MENU', MENU);
  renderAdminList();
}

function addItem(){
  const name = document.getElementById('newName').value.trim();
  const ps = parseFloat(document.getElementById('newPriceS').value || 0);
  const pm = parseFloat(document.getElementById('newPriceM').value || 0);
  const pl = parseFloat(document.getElementById('newPriceL').value || 0);
  const toppings = document.getElementById('newToppings').value.split(',').map(s => s.trim()).filter(Boolean);
  if(!name || !ps || !pm || !pl){ alert('Please complete name and all size prices.'); return; }
  const id = 'p' + Math.floor(Math.random()*1e6);
  MENU.push({ id, name, prices:{S:ps,M:pm,L:pl}, toppings });
  save('MENU', MENU);
  document.getElementById('newName').value='';
  document.getElementById('newPriceS').value='';
  document.getElementById('newPriceM').value='';
  document.getElementById('newPriceL').value='';
  document.getElementById('newToppings').value='';
  renderAdminList();
  alert('Item added. Customers will see it on the menu now.');
}

document.addEventListener('DOMContentLoaded', updateCartBadge);
