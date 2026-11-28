const params = new URLSearchParams(window.location.search);
const productId = params.get("id");
const detailContainer = document.getElementById("detail");
const supabase = window.shopSupabaseClient;
const localProductImages = {
  "Tree House": "images/tree.webp",
  "Tree House - S": "images/tree2.jpeg",
  "Wave Scratch Board": "images/sc1.jpeg",
  "L Shape Scratch Board": "images/sc2.jpeg",
  "Donut Bed": "images/b1.jpeg",
  "Cave Bed": "images/b2.jpeg"
};

async function loadProduct() {
  if (!detailContainer) return;

  detailContainer.innerHTML = "<p>Loading product...</p>";

  if (!productId) {
    detailContainer.innerHTML = "<p>Product not found.</p>";
    return;
  }

  if (!supabase) {
    detailContainer.innerHTML = "<p>Could not connect to the product catalogue.</p>";
    return;
  }

  try {
    const { data: product, error } = await supabase
      .from("product")
      .select("*, category(category_name)")
      .eq("product_id", productId)
      .eq("is_active", true)
      .single();

    if (error) {
      console.error("Product detail query failed:", error);
      detailContainer.innerHTML = `<p>Could not load this product: ${window.escapeHTML(error.message)}</p>`;
      return;
    }

    if (!product) {
      detailContainer.innerHTML = "<p>Product not found.</p>";
      return;
    }

    const categoryName = product.category?.category_name ?? "General";
    const image = window.shopNowSafeImageUrl?.(
      product.image_url ?? localProductImages[product.name] ?? "images/tree.webp"
    ) ?? "";
    const escapeHTML = window.escapeHTML;
    if (typeof escapeHTML !== "function") {
      detailContainer.textContent = "Could not safely render this product.";
      return;
    }

    detailContainer.innerHTML = `
      <article class="product" style="max-width: 500px; margin: 0 auto;">
        ${image ? `<img src="${escapeHTML(image)}" alt="${escapeHTML(product.name)}" style="max-width: 100%; height: 260px; object-fit: cover; border-radius: 8px; margin-bottom: 1rem;">` : ""}
        <h2>${escapeHTML(product.name)}</h2>
        <p>${escapeHTML(product.description || "A practical pet product designed for comfort and daily use.")}</p>
        <p><strong>AED ${Number(product.price ?? 0).toLocaleString()}</strong></p>
        <p><strong>Category:</strong> ${escapeHTML(categoryName)}</p>
        <p><strong>Stock:</strong> ${Number(product.stock ?? 0)}</p>
        <button id="add-to-cart-button" type="button">Add to Cart</button>
        <a href="products.html" class="details-link" style="display: inline-block; margin-left: 0.75rem;">Continue shopping</a>
      </article>
    `;

    const addToCartButton = document.getElementById("add-to-cart-button");
    if (addToCartButton) {
      addToCartButton.addEventListener("click", () => {
        window.addToCart({
          id: product.product_id,
          product_id: product.product_id,
          name: product.name,
          price: Number(product.price ?? 0),
          image: image || "images/tree.webp"
        });
      });
    }

    if (typeof window.updateNavForAuth === "function") {
      window.updateNavForAuth();
    }
  } catch (error) {
    console.error("Could not load product details:", error);
    detailContainer.innerHTML = "<p>Could not load this product. Please try again.</p>";
  }
}

loadProduct();
