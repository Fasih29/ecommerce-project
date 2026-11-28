# Lab 7: REST APIs in Practice

## Project and endpoint

The storefront uses the Supabase project configured in `js/app.js`. Its REST endpoint is `/rest/v1/product`. The product columns used by the app include `product_id`, `name`, `description`, `price`, `stock`, `category_id`, and `is_active`. Requests used the project's browser-facing publishable key; the key is intentionally not repeated in this report.

## Requests and observed results

All three GET requests returned HTTP `200` with JSON arrays:

- `GET /rest/v1/product?select=product_id,name,price` returned 26 products.
- `GET /rest/v1/product?select=product_id,name,price&price=lt.1000` returned 17 products. `lt.1000` filters prices below 1000.
- `GET /rest/v1/product?select=name,price&order=name.asc` returned 26 products in ascending name order.

Example response item: `{"product_id":31,"name":"Power Bank","price":149.00}`.

The POST used the lab's sample payload (`USB-C Hub`, price 149, stock 20, category 2). The GET response listed product IDs 31-50 and 91-96, so IDs 1 and 21 did not appear in the rows returned. PATCH and DELETE used the lab's sample selectors for those IDs. Both returned `204` with no response body; that status alone does not report how many rows were affected or prove write permission.

| Request | Observed result |
| --- | --- |
| POST temporary product | HTTP `401`; JSON error code `42501`, `new row violates row-level security policy for table "product"` |
| PATCH `product_id=1` | HTTP `204 No Content` |
| DELETE `product_id=21` | HTTP `204 No Content` |

The POST response is a 4xx authorization/policy failure: the request reached the API, but the row-level security policy rejected insertion. PATCH and DELETE returned `204` with no body. The GET output did not include IDs 1 or 21, and `204` does not report an affected-row count, so these responses do not prove that updates or deletes are allowed.

## Explanation

REST exposes resources through HTTP methods: GET reads a resource, POST attempts to create one, PATCH attempts a partial update, and DELETE attempts removal. Supabase returns JSON for the successful GET requests. The `price=lt.1000` and `order=name.asc` query parameters show how PostgREST filtering and sorting work. In this project the read requests succeeded, while POST was rejected by row-level security with HTTP 401 and database error `42501`. PATCH for ID 1 and DELETE for ID 21 returned 204 with no body; since neither ID appeared in the GET response, those results do not establish write permission. HTTP status and response body must be interpreted together with the row selector and RLS policy.

## DevTools evidence

The browser DevTools screenshot still needs to be captured locally; this workspace session cannot capture the browser's Network panel. Open `products.html`, open DevTools **Network**, reload, select the request to the Supabase host, and capture its method, URL, and response. Redact the `apikey` request header before sharing or submitting the screenshot.

Do not include the publishable key in screenshots or submission files, and never use a service-role key in the browser.