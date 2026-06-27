const STORAGE_KEY = 'gpr_products';

let products = [];

const CATEGORIES = [
  { id: 'thumbs-up', label: 'Thumbs Up' },
  { id: 'campa', label: 'campa' },
  { id: 'water', label: 'water' },
  { id: 'soda', label: 'soda' },
  { id: 'others', label: 'Others' },
];

let selectedReceiptCategory = 'all';
let selectedProductCategory = CATEGORIES[0].id;

const itemTableBody = document.getElementById('itemTableBody');
const grandTotalValue = document.getElementById('grandTotalValue');
const totalQtyValue = document.getElementById('totalQtyValue');
const printButton = document.getElementById('printReceiptBtn');
const printStatus = document.getElementById('printStatus');
const productForm = document.getElementById('productForm');
const productNameInput = document.getElementById('productName');
const productPriceInput = document.getElementById('productPrice');
const productQtyInput = document.getElementById('productQty');
const productCategorySelect = document.getElementById('productCategory');
const productGstInput = document.getElementById('productGst');
const productList = document.getElementById('productList');
const tabButtons = document.querySelectorAll('.tab-button');
const tabPanels = document.querySelectorAll('.tab-panel');
const receiptCategoryBar = document.getElementById('receiptCategoryBar');
const productCategoryBar = document.getElementById('productCategoryBar');
const cgstValue = document.getElementById('cgstValue');
const sgstValue = document.getElementById('sgstValue');
const taxValue = document.getElementById('taxValue');

function loadProducts() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) {
        products = parsed.map((item) => ({
          ...item,
          availableQty: Number(item.availableQty ?? item.quantity ?? 0),
          orderQty: Number(item.orderQty ?? 0),
          price: Number(item.price ?? 0),
          gstPercent: Number(item.gstPercent ?? 0),
          category: item.category || CATEGORIES[0].id,
        }));
        return;
      }
    }
  } catch (error) {
    console.warn('Failed to load products from localStorage:', error);
  }

  products = [
    { id: 'campa', name: 'Campa 200 ml', price: 230, availableQty: 10, orderQty: 0, category: 'campa', gstPercent: 0 },
  ];
}

function saveProducts() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(products));
  } catch (error) {
    console.warn('Failed to save products to localStorage:', error);
  }
}

function getVisibleProducts() {
  if (selectedReceiptCategory === 'all') {
    return products.filter((item) => item.orderQty > 0);
  }

  return products.filter((item) => item.category === selectedReceiptCategory);
}

function getGrandTotal() {
  const list = getVisibleProducts();
  return list.reduce((sum, item) => sum + item.price * item.orderQty, 0);
}

function getTotalQty() {
  const list = getVisibleProducts();
  return list.reduce((sum, item) => sum + item.orderQty, 0);
}

function getTaxSummary() {
  const list = getVisibleProducts();

  const subtotal = list.reduce((sum, item) => sum + (item.price * item.orderQty), 0);
  const totalTax = list.reduce((sum, item) => sum + ((item.price * item.orderQty * (item.gstPercent || 0)) / 100), 0);
  const cgst = totalTax / 2;
  const sgst = totalTax / 2;

  return { subtotal, cgst, sgst, totalTax };
}

function renderOrderTable() {
  itemTableBody.innerHTML = '';

  const list = getVisibleProducts();

  for (const item of list) {
    const rowTotal = item.price * item.orderQty;
    const rowWrapper = document.createElement('div');
    rowWrapper.className = 'order-row';
    if (item.orderQty === 0) {
      rowWrapper.classList.add('zero-qty');
    }

    const card = document.createElement('div');
    card.className = 'item-card';
    card.innerHTML = `
      <button type="button" class="quantity-control-button minus-button" data-id="${item.id}">−</button>
      <div class="item-info">
        <p class="item-name">${item.name}</p>
        <p class="item-qty">Qty: ${item.orderQty}</p>
        <p class="item-price">₹${item.price}</p>
        <p class="item-total">₹${rowTotal}</p>
        <p class="item-available">Avl: ${item.availableQty}</p>
      </div>
      <button type="button" class="quantity-control-button plus-button" data-id="${item.id}">+</button>
    `;

    rowWrapper.appendChild(card);
    itemTableBody.appendChild(rowWrapper);
  }

  const taxSummary = getTaxSummary();
  grandTotalValue.textContent = `₹${getGrandTotal()}`;
  if (totalQtyValue) {
    totalQtyValue.textContent = getTotalQty();
  }
  if (cgstValue) {
    cgstValue.textContent = `₹${taxSummary.cgst.toFixed(2)}`;
  }
  if (sgstValue) {
    sgstValue.textContent = `₹${taxSummary.sgst.toFixed(2)}`;
  }
  if (taxValue) {
    taxValue.textContent = `₹${taxSummary.totalTax.toFixed(2)}`;
  }
}

function renderProductList() {
  productList.innerHTML = '';

  const list = products.filter((p) => p.category === selectedProductCategory);

  if (list.length === 0) {
    productList.innerHTML = '<p class="empty-state">No products in this category.</p>';
    return;
  }

  for (const item of list) {
    const row = document.createElement('div');
    row.className = 'product-item';
    row.innerHTML = `
      <div class="product-details">
        <strong>${item.name}</strong>
        <label>
          Price
          <input class="edit-price" type="number" data-id="${item.id}" min="0" step="1" value="${item.price}">
        </label>
        <label>
          Available
          <input class="edit-available" type="number" data-id="${item.id}" min="0" step="1" value="${item.availableQty}">
        </label>
      </div>
      <button type="button" class="delete-button" data-delete-id="${item.id}">🗑</button>
    `;
    productList.appendChild(row);
  }
}

function toggleTab(tabId) {
  tabPanels.forEach((panel) => {
    panel.classList.toggle('active', panel.id === tabId);
  });
  tabButtons.forEach((button) => {
    button.classList.toggle('active', button.dataset.tab === tabId);
  });
}

function addProduct(event) {
  event.preventDefault();

  const name = productNameInput.value.trim();
  const price = Number(productPriceInput.value);
  const availableQty = Number(productQtyInput.value);
  const category = (productCategorySelect && productCategorySelect.value) || CATEGORIES[0].id;
  const gstPercent = Number(productGstInput.value);

  console.log('Adding product', { name, price, availableQty, category, gstPercent });

  if (!name || Number.isNaN(price) || Number.isNaN(availableQty) || Number.isNaN(gstPercent) || price < 0 || availableQty < 0 || gstPercent < 0) {
    console.warn('Invalid product values, skipping add');
    return;
  }

  const id = `${name.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`;
  products.push({ id, name, price, availableQty, orderQty: 0, category, gstPercent });

  productNameInput.value = '';
  productPriceInput.value = '';
  productQtyInput.value = '';
  if (productGstInput) productGstInput.value = '';
  if (productCategorySelect) productCategorySelect.selectedIndex = 0;

  saveProducts();
  renderProductList();
  renderOrderTable();
}

function deleteProduct(id) {
  products = products.filter((item) => item.id !== id);
  saveProducts();
  renderProductList();
  renderOrderTable();
}

function updateQuantity(id, delta) {
  const item = products.find((entry) => entry.id === id);
  if (!item) return;
  item.orderQty = Math.max(0, Math.min(item.availableQty, item.orderQty + delta));
  saveProducts();
  renderOrderTable();
  renderProductList();
}

function updateProductPrice(id, value) {
  const item = products.find((entry) => entry.id === id);
  if (!item) return;
  item.price = Math.max(0, Number(value) || 0);
  saveProducts();
  renderOrderTable();
}

function updateProductAvailable(id, value) {
  const item = products.find((entry) => entry.id === id);
  if (!item) return;
  item.availableQty = Math.max(0, Number(value) || 0);
  if (item.orderQty > item.availableQty) {
    item.orderQty = item.availableQty;
  }
  saveProducts();
  renderOrderTable();
  renderProductList();
}

function handleAfterPrint() {
  let changed = false;
  products.forEach((item) => {
    if (item.orderQty > 0) {
      item.availableQty = Math.max(0, item.availableQty - item.orderQty);
      item.orderQty = 0;
      changed = true;
    }
  });

  if (changed) {
    saveProducts();
    renderOrderTable();
    renderProductList();
    if (printStatus) {
      printStatus.textContent = 'Printed. Receipt quantities reset to zero.';
    }
  }
}

document.addEventListener('click', (event) => {
  const quantityButton = event.target.closest('button[data-id]');
  if (quantityButton) {
    const id = quantityButton.dataset.id;
    if (quantityButton.classList.contains('minus-button')) {
      updateQuantity(id, -1);
    } else if (quantityButton.classList.contains('plus-button')) {
      updateQuantity(id, 1);
    }
    return;
  }

  const deleteButton = event.target.closest('button[data-delete-id]');
  if (deleteButton) {
    deleteProduct(deleteButton.dataset.deleteId);
    return;
  }

  const tabButton = event.target.closest('.tab-button');
  if (tabButton) {
    toggleTab(tabButton.dataset.tab);
    return;
  }

  const rCat = event.target.closest('.receipt-cat-button');
  if (rCat) {
    selectedReceiptCategory = rCat.dataset.cat;
    // update active states
    receiptCategoryBar.querySelectorAll('.receipt-cat-button').forEach((b) => b.classList.toggle('active', b === rCat));
    renderOrderTable();
    return;
  }

  const pCat = event.target.closest('.product-cat-button');
  if (pCat) {
    selectedProductCategory = pCat.dataset.cat;
    productCategoryBar.querySelectorAll('.product-cat-button').forEach((b) => b.classList.toggle('active', b === pCat));
    renderProductList();
    return;
  }
});

document.addEventListener('change', (event) => {
  const priceInput = event.target.closest('input.edit-price');
  if (priceInput) {
    updateProductPrice(priceInput.dataset.id, priceInput.value);
    return;
  }

  const availableInput = event.target.closest('input.edit-available');
  if (availableInput) {
    updateProductAvailable(availableInput.dataset.id, availableInput.value);
  }
});

if (printButton) {
  printButton.addEventListener('click', () => {
    if (printStatus) {
      printStatus.textContent = 'Opening print preview...';
    }
    window.print();
  });
}

window.addEventListener('afterprint', handleAfterPrint);

if (productForm) {
  productForm.addEventListener('submit', addProduct);
}
// fallback: ensure add button also triggers addProduct
const addProductBtn = document.getElementById('addProductBtn');
if (addProductBtn) {
  addProductBtn.addEventListener('click', (e) => {
    e.preventDefault();
    addProduct(e);
  });
}

loadProducts();
// ensure category bars exist before first render
if (receiptCategoryBar) {
  receiptCategoryBar.querySelectorAll('.receipt-cat-button').forEach((b) => b.classList.toggle('active', b.dataset.cat === selectedReceiptCategory));
}
if (productCategoryBar) {
  productCategoryBar.querySelectorAll('.product-cat-button').forEach((b) => b.classList.toggle('active', b.dataset.cat === selectedProductCategory));
}

renderOrderTable();
renderProductList();
