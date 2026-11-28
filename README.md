# ecommerce-project

## Lab 9: Smart Product Search

The storefront includes a client-side smart-search box on `products.html`.
It scores products by matching query words against name, description, and
category, and it supports `under` and `below` price limits.

### Manual test evidence

| Query | Expected/observed result |
| --- | --- |
| `scratch board` | Scratch board products such as the Wave and L Shape boards, ranked above unrelated products |
| `bed under 100` | Bed products priced at or below AED 100 |
| `tree house under 200` | The Tree House - S result, priced at AED 99 |
| `notebook` (intentional failure) | No match if the catalogue only uses laptop/other product names |

The intentional `notebook` failure occurs because this implementation only
compares literal text; it does not know that “notebook” can be a synonym for
“laptop.” A real embeddings system could compare semantic vector similarity,
while an LLM-based search could interpret intent and synonyms. Both could also
handle loose phrases such as “cheap” or “budget-friendly,” while this version
only understands explicitly coded rules such as `under 500` or `below 500`.

## Lab 10: Deployment, Networking, and Security

### GitHub Pages deployment

This is a static site with no build step. Enable GitHub Pages in the repository
settings using **Deploy from a branch**, branch `main`, folder `/ (root)`. The
expected public address is
<https://fasih29.github.io/ecommerce-project/>.

The storefront files are served by GitHub Pages. Browser data and authentication
requests go directly to the configured Supabase project; the Supabase
publishable key in `js/app.js` is intended for browser use and is not a
service-role key. The Supabase function and policies in
`supabase/lab10_order_security.sql` must be applied in the Supabase SQL Editor
before checkout can create orders. No real payment is processed; new orders are
created with `Pending` status.

### Security review and mitigations

| Risk in this project | Mitigation |
| --- | --- |
| Browser storage can be edited to change cart prices and totals. | Checkout sends only product IDs and quantities to the `place_order` database function, which locks products, reads current prices and stock, and computes the order total. |
| A customer could guess another order's ID. | The SQL setup enables RLS and restricts order and order-item reads to rows belonging to `auth.uid()`. The confirmation page also filters by the signed-in user; this client filter is not a substitute for RLS. |
| Database values rendered as HTML could cause XSS. | Dynamic text is escaped before HTML rendering or assigned with `textContent`; image URLs are restricted to HTTPS or local image paths. |
| Extremely long or malformed shipping fields and quantities could reach checkout. | The form and client validate input lengths and formats; the database function validates them again and limits orders to 50 items and 99 units per item. |
| RLS settings can drift or be incomplete in the Supabase dashboard. | Apply the SQL setup, then verify anonymous product reads, authenticated own-order reads, and denied cross-customer reads in Supabase. RLS behavior cannot be confirmed from repository files alone. |
| Client-side values cannot prove payment. | The database creates orders as `Pending`; this demo has no payment gateway and must not represent an order as paid. |

### Network inspection notes

Before a request, DNS resolves the GitHub Pages or Supabase hostname to an IP
address. The browser then establishes an HTTPS/TLS connection before sending the
HTTP request. A single page uses separate domains: GitHub Pages serves static
HTML, CSS, JavaScript, and images, while Supabase serves database and
authentication responses.

Capture live request URLs, methods, status codes, response content types, and
timings in the browser's Network panel after deployment. The exact results vary
by session and cannot be recorded accurately from source code alone.
