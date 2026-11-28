
(() => {
  if (window.__shopNowAppLoaded) return;
  window.__shopNowAppLoaded = true;

  const SUPABASE_URL = "https://rsqpkngtskywblxmekqy.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_CqTJ_Pw8fxtLu4lFe8JJpg_5At7Ms2c";

  const shopSupabaseClient = window.supabase?.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
  ) ?? null;

  window.shopSupabaseClient = shopSupabaseClient;

  const fallbackProducts = [
    { id: 1, name: "Tree House", category: "Tree", price: 350, stock: 10, image: "images/tree.webp" },
    { id: 2, name: "Tree House - S", category: "Tree", price: 99, stock: 25, image: "images/tree2.jpeg" },
    { id: 3, name: "Wave Scratch Board", category: "Scratch Board", price: 15, stock: 50, image: "images/sc1.jpeg" },
    { id: 4, name: "L Shape Scratch Board", category: "Scratch Board", price: 45, stock: 50, image: "images/sc2.jpeg" },
    { id: 5, name: "Donut Bed", category: "Bed", price: 40, stock: 50, image: "images/b1.jpeg" },
    { id: 6, name: "Cave Bed", category: "Bed", price: 40, stock: 50, image: "images/b2.jpeg" }
  ];

  const localProductImages = Object.fromEntries(
    fallbackProducts.map((product) => [product.name, product.image])
  );

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "\"": "&quot;",
      "'": "&#39;"
    })[character]);
  }

  function safeImageUrl(value) {
    const url = String(value ?? "").trim();
    return /^https:\/\//i.test(url) || /^(?:\.\/)?images\/[A-Za-z0-9._/-]+$/i.test(url)
      ? url
      : "";
  }

  const state = {
    category: "All",
    search: "",
    sort: ""
  };

  let catalogProducts = [...fallbackProducts];

  function scoreProduct(product, queryWords) {
    const text = `${product.name} ${product.description || ""} ${product.category || ""}`.toLowerCase();
    let score = 0;

    queryWords.forEach((word) => {
      if (text.includes(word)) score += 1;
    });

    return score;
  }

  function extractMaxPrice(query) {
    const match = query.match(/(?:under|below)\s+(?:aed\s*)?(\d+(?:\.\d+)?)\b/i);
    return match ? Number(match[1]) : null;
  }

  function smartSearch(query, products) {
    const maxPrice = extractMaxPrice(query);
    const candidates = maxPrice === null
      ? products
      : products.filter((product) => Number(product.price) <= maxPrice);

    const queryWords = query
      .toLowerCase()
      .split(/\s+/)
      .filter((word) => word.length > 2)
      .filter((word) => !/^\d+(?:\.\d+)?$/.test(word))
      .filter((word) => !["under", "below", "aed"].includes(word));

    return candidates
      .map((product) => ({ product, score: scoreProduct(product, queryWords) }))
      .filter((result) => result.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map((result) => result.product);
  }

  window.scoreProduct = scoreProduct;
  window.extractMaxPrice = extractMaxPrice;
  window.smartSearch = smartSearch;

  function normalizeProduct(product) {
    return {
      id: product.product_id ?? product.id,
      name: product.name,
      category: product.category?.category_name ?? product.category ?? "General",
      price: Number(product.price ?? 0),
      stock: Number(product.stock ?? 0),
      image: product.image_url ?? product.image ?? "images/tree.webp",
      description: product.description ?? ""
    };
  }

  function getCart() {
    try {
      return JSON.parse(localStorage.getItem("shopnow_cart") || "[]");
    } catch (error) {
      console.error("Could not read cart:", error);
      return [];
    }
  }

  function saveCart(cart) {
    localStorage.setItem("shopnow_cart", JSON.stringify(cart));
    updateCartBadge();
  }

  function addToCart(product) {
    const cart = getCart();
    const productId = Number(product.id ?? product.product_id ?? 0);
    const existingItem = cart.find((item) => Number(item.id ?? item.product_id ?? 0) === productId);

    if (existingItem) {
      existingItem.quantity = Number(existingItem.quantity || 1) + 1;
    } else {
      cart.push({
        id: product.id ?? product.product_id,
        product_id: product.product_id ?? product.id,
        name: product.name,
        price: Number(product.price ?? 0),
        image: product.image ?? product.image_url ?? "",
        quantity: 1
      });
    }

    saveCart(cart);
    alert(`${product.name} added to cart.`);
  }

  function removeFromCart(productId) {
    saveCart(getCart().filter((item) => Number(item.product_id ?? item.id ?? 0) !== Number(productId)));
  }

  function updateQuantity(productId, quantity) {
    const newQuantity = Number(quantity);

    if (!Number.isFinite(newQuantity) || newQuantity <= 0) {
      removeFromCart(productId);
      return;
    }

    const cart = getCart().map((item) => {
      const currentProductId = Number(item.product_id ?? item.id ?? 0);
      return currentProductId === Number(productId) ? { ...item, quantity: newQuantity } : item;
    });

    saveCart(cart);
  }

  function clearCart() {
    saveCart([]);
  }

  function getCartSubtotal() {
    return getCart().reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1), 0);
  }

  function getCartCount() {
    return getCart().reduce((total, item) => total + Number(item.quantity || 0), 0);
  }

  function updateCartBadge() {
    const cartBadge = document.getElementById("cart-count");
    if (cartBadge) {
      cartBadge.textContent = String(getCartCount());
    }
  }

  async function updateNavForAuth() {
    const navSlot = document.getElementById("auth-nav-slot");
    const cartBadge = document.getElementById("cart-count");

    updateCartBadge();

    if (!navSlot) return;

    if (!shopSupabaseClient) {
      navSlot.innerHTML = '<a href="login.html">Login</a>';
      return;
    }

    try {
      const { data: { user } } = await shopSupabaseClient.auth.getUser();

      if (user) {
        navSlot.innerHTML = `<span class="auth-user">Hi, ${escapeHTML(user.email)}</span><a href="#" onclick="logout(); return false;">Log out</a>`;
      } else {
        navSlot.innerHTML = '<a href="login.html">Login</a>';
      }
    } catch (error) {
      console.error("Could not resolve auth state:", error);
      navSlot.innerHTML = '<a href="login.html">Login</a>';
    }

    if (cartBadge) {
      cartBadge.textContent = String(getCartCount());
    }
  }

  async function logout() {
    if (shopSupabaseClient) {
      await shopSupabaseClient.auth.signOut();
    }
    window.location.href = "index.html";
  }

  async function requireLogin() {
    if (!shopSupabaseClient) {
      window.location.href = "login.html";
      return null;
    }

    const { data: { user } } = await shopSupabaseClient.auth.getUser();

    if (!user) {
      window.location.href = "login.html";
      return null;
    }

    return user;
  }

  function attachProductActions() {
    document.querySelectorAll(".add-to-cart-btn").forEach((button) => {
      button.addEventListener("click", () => {
        const productId = Number(button.dataset.productId);
        const product = catalogProducts.find((item) => Number(item.id) === productId);

        if (!product) return;
        addToCart(product);
      });
    });
  }

  function renderProductCard(product) {
    const stock = Number(product.stock ?? 0);
    const stockLabel = stock === 0
      ? "Out of Stock"
      : stock <= 5
        ? "Low Stock"
        : "In Stock";

    const imageUrl = safeImageUrl(product.image);
    const imageMarkup = imageUrl
      ? `<img src="${escapeHTML(imageUrl)}" alt="${escapeHTML(product.name)}">`
      : "";

    return `
      <article class="product">
        ${imageMarkup}
        <h3>${escapeHTML(product.name)}</h3>
        <p>AED ${Number(product.price).toLocaleString()}</p>
        <p class="stock">${stockLabel}</p>
        <a href="product-detail.html?id=${encodeURIComponent(String(product.id))}" class="details-link" data-product-details="${escapeHTML(product.id)}">View details</a>
        <button type="button" class="add-to-cart-btn" data-product-id="${escapeHTML(product.id)}" ${stock === 0 ? "disabled" : ""}>Add to Cart</button>
      </article>
    `;
  }

  function renderProducts(list) {
    const container = document.getElementById("product-list");
    if (!container) return;

    if (list.length === 0) {
      container.innerHTML = "<p>No products match your search.</p>";
      return;
    }

    container.innerHTML = list.map(renderProductCard).join("");
    attachProductActions();
  }

  function showProductDetails(product) {
    const panel = document.getElementById("product-detail-panel");
    if (!panel) return;

    const imageUrl = safeImageUrl(product.image);
    const imageMarkup = imageUrl
      ? `<img src="${escapeHTML(imageUrl)}" alt="${escapeHTML(product.name)}">`
      : "";

    panel.hidden = false;
    panel.innerHTML = `
      <button type="button" class="product-detail-close" aria-label="Close product details">Close</button>
      <article>
        ${imageMarkup}
        <div>
          <h3>${escapeHTML(product.name)}</h3>
          <p>${escapeHTML(product.description || "A practical pet product designed for comfort and daily use.")}</p>
          <p><strong>AED ${Number(product.price).toLocaleString()}</strong></p>
          <p><strong>Category:</strong> ${escapeHTML(product.category || "General")}</p>
          <p><strong>Stock:</strong> ${Number(product.stock ?? 0)}</p>
          <button type="button" class="product-detail-add" ${Number(product.stock ?? 0) === 0 ? "disabled" : ""}>Add to Cart</button>
        </div>
      </article>
    `;

    panel.querySelector(".product-detail-close").addEventListener("click", () => {
      panel.hidden = true;
      panel.innerHTML = "";
    });

    panel.querySelector(".product-detail-add").addEventListener("click", () => {
      addToCart(product);
    });

    panel.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function renderFeaturedProducts() {
    const container = document.getElementById("featured-products");
    if (!container) return;

    const featured = catalogProducts.slice(0, 6);
    container.innerHTML = featured.map(renderProductCard).join("");
    attachProductActions();
  }

  function getVisibleProducts() {
    let filtered = [...catalogProducts];

    if (state.category !== "All") {
      filtered = filtered.filter((product) => product.category === state.category);
    }

    if (state.search) {
      filtered = filtered.filter((product) =>
        product.name.toLowerCase().includes(state.search.toLowerCase())
      );
    }

    if (state.sort === "low-high") {
      filtered.sort((a, b) => a.price - b.price);
    }

    if (state.sort === "high-low") {
      filtered.sort((a, b) => b.price - a.price);
    }

    return filtered;
  }

  function syncCatalog() {
    renderProducts(getVisibleProducts());
  }

  async function loadProducts() {
    const productList = document.getElementById("product-list");

    if (!shopSupabaseClient) {
      if (productList) {
        productList.innerHTML = "<p>Could not initialize the product connection.</p>";
      }
      return;
    }

    const { data: products, error } = await shopSupabaseClient
      .from("product")
      .select("product_id, name, description, price, stock, category_id, is_active, category(category_name)")
      .eq("is_active", true)
      .order("name");

    if (error) {
      console.error("Product query failed:", error);
      if (productList) {
        productList.innerHTML = `<p>Could not load products: ${escapeHTML(error.message)}</p>`;
      }
      return;
    }

    catalogProducts = (products ?? []).map((product) => ({
      id: product.product_id,
      name: product.name,
      description: product.description ?? "",
      price: Number(product.price),
      stock: Number(product.stock ?? 0),
      category_id: product.category_id,
      category: product.category?.category_name ?? "",
      image: product.image_url ?? localProductImages[product.name] ?? ""
    }));

    renderFeaturedProducts();
    syncCatalog();
  }

  window.getCart = getCart;
  window.saveCart = saveCart;
  window.getCartCount = getCartCount;
  window.getCartSubtotal = getCartSubtotal;
  window.addToCart = addToCart;
  window.removeFromCart = removeFromCart;
  window.updateQuantity = updateQuantity;
  window.logout = logout;
  window.requireLogin = requireLogin;
  window.updateNavForAuth = updateNavForAuth;
  window.clearCart = clearCart;
  window.updateCartBadge = updateCartBadge;
  window.escapeHTML = escapeHTML;
  window.shopNowSafeImageUrl = safeImageUrl;

  window.placeOrder = async function placeOrder(name, address, phone) {
    const client = window.shopSupabaseClient;

    if (!client) {
      alert("Supabase client is not available.");
      return;
    }

    const { data: { user }, error: authError } = await client.auth.getUser();

    if (authError) {
      console.error("Could not verify the current user:", authError);
      alert("Could not verify your session. Please try again.");
      return;
    }

    if (!user) {
      window.location.href = "login.html";
      return;
    }

    const cart = getCart();

    if (!Array.isArray(cart) || cart.length === 0) {
      alert("Your cart is empty.");
      return;
    }

    const shippingName = String(name ?? "").trim();
    const shippingAddress = String(address ?? "").trim();
    const shippingPhone = String(phone ?? "").trim();

    if (shippingName.length < 1 || shippingName.length > 100) {
      alert("Name must be between 1 and 100 characters.");
      return;
    }

    if (shippingAddress.length < 5 || shippingAddress.length > 500) {
      alert("Address must be between 5 and 500 characters.");
      return;
    }

    if (!/^[0-9+ ]{7,15}$/.test(shippingPhone)) {
      alert("Enter a valid phone number.");
      return;
    }

    if (cart.length > 50) {
      alert("An order cannot contain more than 50 items.");
      return;
    }

    const items = [];
    for (const item of cart) {
      const productId = Number(item?.product_id ?? item?.id);
      const quantity = Number(item?.quantity);
      if (!Number.isSafeInteger(productId) || productId <= 0 ||
          !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99) {
        alert("Your cart contains invalid item details. Please update your cart and try again.");
        return;
      }
      items.push({ product_id: productId, quantity });
    }

    try {
      const { data, error } = await client.rpc("place_order", {
        p_shipping_name: shippingName,
        p_shipping_address: shippingAddress,
        p_shipping_phone: shippingPhone,
        p_items: items
      });

      if (error) {
        alert("Could not place order: " + error.message);
        return;
      }

      const orderId = data?.order_id;
      if (orderId == null || String(orderId).trim() === "") {
        throw new Error("Order service returned no order ID.");
      }

      clearCart();
      window.location.href = `order-confirmation.html?id=${encodeURIComponent(String(orderId))}`;
    } catch (error) {
      console.error("Could not place order:", error);
      alert("Could not place order. Please try again.");
    }
  };

  const searchBox = document.getElementById("search-box");
  if (searchBox) {
    searchBox.addEventListener("input", (event) => {
      state.search = event.target.value;
      syncCatalog();
    });
  }

  const smartSearchBox = document.getElementById("smart-search");
  const smartResults = document.getElementById("smart-results");
  if (smartSearchBox && smartResults) {
    smartSearchBox.addEventListener("input", (event) => {
      const query = event.target.value.trim();

      if (query.length < 3) {
        smartResults.innerHTML = "";
        smartResults.classList.remove("has-results");
        return;
      }

      const matches = smartSearch(query, catalogProducts);
      smartResults.classList.add("has-results");
      smartResults.innerHTML = matches.length
        ? `<h3>Smart matches</h3>${matches.map((product) =>
          `<a class="smart-result" href="product-detail.html?id=${encodeURIComponent(String(product.id))}" data-product-details="${escapeHTML(product.id)}">
            ${escapeHTML(product.name)} - AED ${Number(product.price).toLocaleString()}
          </a>`
        ).join("")}`
        : "<h3>Smart matches</h3><p>No matches. Try different words.</p>";
    });
  }

  document.addEventListener("click", (event) => {
    const detailsLink = event.target.closest("[data-product-details]");
    if (!detailsLink || !document.getElementById("product-detail-panel")) return;

    event.preventDefault();
    const productId = Number(detailsLink.dataset.productDetails);
    const product = catalogProducts.find((item) => Number(item.id) === productId);

    if (product) {
      showProductDetails(product);
    }
  });

  document.querySelectorAll(".category-btn").forEach((button) => {
    button.addEventListener("click", () => {
      state.category = button.dataset.category;

      document.querySelectorAll(".category-btn").forEach((btn) => {
        btn.classList.toggle("active", btn === button);
      });

      syncCatalog();
    });
  });

  const sortSelect = document.getElementById("sort-select");
  if (sortSelect) {
    sortSelect.addEventListener("change", (event) => {
      state.sort = event.target.value;
      syncCatalog();
    });
  }

  updateNavForAuth();
  renderFeaturedProducts();
  loadProducts();
})();
