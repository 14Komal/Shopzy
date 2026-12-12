# SHOPZY

SHOPZY uses React and standard CSS, Spring Boot 3.5, Spring Security, JPA and MySQL. The seeded store has seven departments, 30 department and subcategory combinations, 64 products, two local views per product, three rotating campaigns, three promotional cards and two coupons. The imagery is generated commercial-style photography. Reviews, ratings, popularity counts, prices and product specifications are demo data.

## Quick start with Docker Compose

Use Docker Desktop or Docker Engine with Compose v2, a POSIX shell and OpenSSL. Start Docker and run these commands in the project root. The first build requires internet access.

```sh
test -f .env || sh setup-env.sh
docker compose up --build -d
docker compose logs -f api
```

Once Spring finishes starting, open [SHOPZY](http://127.0.0.1:5173). Press Ctrl+C to stop following logs. The web container proxies requests to Spring. MySQL data persists in the shopzy-data volume. Use `docker compose down` to stop the stack.

The setup script generates random local credentials in a private, ignored .env file. Keep this file for subsequent starts. Changing its database passwords after MySQL initializes does not reset the database users.

### Demo accounts

Read the shared demo password locally with `grep '^DEMO_PASSWORD=' .env`.

| Role | Email | Try |
| --- | --- | --- |
| Customer | customer@shopzy.test | Save a product, add a delivery address and place an order |
| Seller | seller@shopzy.test | Edit inventory and advance orders from Placed to Packed, Shipped and Delivered |
| Administrator | admin@shopzy.test | Manage users, products, orders, promotions and support requests |

Registration creates a customer. The admin can promote an account under Dashboard → Users. Promotion changes the account's role and revokes existing sessions. Use separate accounts for buying and selling. Disable a seller to hide their listings. After reactivation, edit each product to list it again. Uncheck Listed to withdraw a product while preserving past purchases.

Keep the shared demo accounts local. The seed requires DEMO_PASSWORD of at least 12 characters. The initial accounts are created only when there are no accounts. On an existing demo database, the upgrade looks for the enabled seller@shopzy.test account and an empty Campaign table. It enriches recognised legacy demo products, preserving IDs, stock and prices, adds the rest of the catalog and seeds the promotions. Existing custom products remain in place. Back up a populated database before upgrading. Keep the previous .env and volume and rebuild with the same Compose command.

## Shopping and store management

- Browse Men, Women, Kids, Electronics, Beauty, Home & Living and Sports & Fitness. Hover a department or expand the mobile menu to browse subcategories. Search history is local to this browser and can be cleared in the search menu.
- The React catalog applies facets and sorts to active products fetched from MySQL. Search matches words across brand, name, category, subcategory, colour and description. Filters can be cleared individually or together.
- Choose optional gender and interests in Profile. The discovery service scores category, subcategory and brand matches from recent views, cart, wishlist and orders. It also uses ratings and stock. It never hides departments based on gender. Guest history stays in the browser. Signed-in customer history retains 20 products.
- Best sellers use units sold with seeded popularity as a tie-breaker. Deals rank by percentage reduction. Frequently Bought Together uses purchase lines sharing an order reference. Until there are matching orders the page shows complementary suggestions under Pair it with. Recently Viewed appears after the first view.
- Each cart listing holds one selected size and colour. Changing the choice updates that line. Buy now sets its quantity to one and checks out just that listing. Other cart products stay saved. All variants share product-level stock and pricing.
- The demo checks six-digit PIN codes beginning with 1–8 and excludes codes ending in five zeroes. Supported metro prefixes get two-day estimates, others five days. This rule does not query a postal or courier database.
- Choose an address, review the order, apply one coupon and select payment. SUMMER10 discounts orders of ₹999 or more by 10%. BIG15 discounts orders of ₹4,999 or more by 15%. The API recalculates totals, rounds the discount down to whole rupees and allocates savings across lines. Each line has an independent status and a downloadable text invoice.
- The footer links to delivery, returns, privacy, payments and the in-app support inbox. Sign in to submit a request or read an admin reply. Administrators reply from Dashboard → Support inbox. Social links share the current page. Localhost links are only accessible on the same machine.
- In Inventory, edit product metadata, available stock and visibility. Enter sizes, colours and gallery URLs as comma-separated lists. Images can use HTTPS or an existing local path such as `/photos/0.jpg`. The primary image is separate from gallery URLs. A product's category and subcategory drive navigation.
- Dashboard → Storefront lets administrators add, edit or deactivate categories, campaigns, ads and coupons. A category controls navigation visibility. Renaming one updates associated products, promotions and saved interests. Assign products to a new category before linking a campaign. Hiding a navigation category keeps its products searchable. Unlist individual products to remove them from sale.

## Payments

Simulated UPI, simulated card and cash on delivery work without external keys. They never request real payment credentials. COD remains due until all purchase lines are delivered.

For the optional Razorpay checkout, use a test account configured for automatic capture. Follow the [Razorpay Standard Checkout integration guide](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/). Put RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in the root .env file, then recreate the API and web services.

```sh
docker compose up -d --build --force-recreate api web
```

Only the API container receives the credentials. The Razorpay button is available when the key ID starts with `rzp_test_` and a secret is present. The API creates the provider order in paise and sends the public key ID and order details to Checkout. It checks the callback signature using HMAC-SHA256 against the saved provider order ID. It confirms captured status, order ID, INR and amount using the authenticated provider API before fulfilling the order.

Checkout reserves stock and saves a pending payment with the selected lines. For interrupted checkout use Orders → Check payment or Cancel payment. Failed and cancelled payments release stock after checking the provider. Every five minutes the server reconciles pending attempts over 30 minutes old. Captured payments become purchases and unpaid reservations are released. Unreachable or still-processing provider attempts stay pending for retry. Keep test keys configured until pending attempts are resolved. These flows are for sandbox use only.

## Native installation

Use JDK 21, Maven 3.9, MySQL 8.4 and Node.js 22 or 24 with npm. Run from the root with a fresh local MySQL installation. The SQL assumes the generated hexadecimal password and a new database user.

```sh
test -f .env || sh setup-env.sh
set -a
. ./.env
set +a
mysql -u root -p <<SQL
CREATE DATABASE shopzy CHARACTER SET utf8mb4;
CREATE USER 'shopzy'@'localhost' IDENTIFIED BY '${DB_PASSWORD}';
GRANT ALL PRIVILEGES ON shopzy.* TO 'shopzy'@'localhost';
SQL
cd backend
mvn spring-boot:run
```

For an existing database, set DB_URL, DB_USER and DB_PASSWORD before starting Maven. Defaults are jdbc:mysql://localhost:3306/shopzy and shopzy. JWT_SECRET must contain at least 32 bytes. Hibernate creates and updates the demo tables. The API listens on port 8080.

In another terminal from the root run

```sh
cd frontend
npm install
npm run dev
```

Open http://127.0.0.1:5173. The Node server serves the build and proxies /api to 127.0.0.1:8080. Rebuild after edits with `npm run build`. Run only one installation at a time on port 5173.

## Testing

```sh
(cd frontend && npm install && npm test && npm run build)
(cd backend && mvn test)
docker compose config --quiet
```

React tests use Node's test runner, server rendering, mocked fetch and Razorpay callbacks. They also check all 131 bundled images against the catalog. Spring tests use MockMvc and an in-memory H2 database in MySQL compatibility mode. The backend Docker build also runs Maven tests.

To run the dependency-free Java checks without Maven from the root, use JDK 21.

```sh
javac -d backend/target/rules backend/src/main/java/shopzy/ShopRules.java backend/src/test/java/shopzy/RulesCheck.java
java -cp backend/target/rules shopzy.RulesCheck
```

For an end-to-end API check, start the seeded stack, wait for the catalog to load and run the following on a disposable demo database. It verifies discovery, local images, PIN estimates and views, creates a customer, address and discounted simulated order, consumes one unit of stock, advances the shipment and checks token revocation.

```sh
set -a
. ./.env
set +a
node smoke.mjs
```

To check the UI, use a customer session and a separate private window for the seller. Place an order, match its reference in the seller dashboard, update its status, then use Refresh on the customer's Orders screen. Check the same flow at mobile and desktop widths. Add two different products to one checkout and revisit either item to check purchase pairing. In Razorpay test mode exercise success, failure and closing the modal. Check stock and order history after each attempt. No live payments should be used.

## Structure and behavior

- frontend/src contains the app and hash navigation, shared form controls, catalog, management views, API client and CSS. Search, sorting and filters run on the public catalog in memory.
- backend/src/main/java/shopzy contains the controller and validated request records, transactional service, Spring Data repositories, entities, security configuration and demo seeder.
- GET /api/products, /api/discover and /api/delivery plus POST /api/register and /api/login are public. Protected requests use a bearer JWT from session storage. Passwords use BCrypt. Tokens expire after eight hours. Logout revokes all sessions for that account.
- GET /api/me returns role-specific data. Writes use /api/lists, /api/addresses, /api/checkout, /api/payments, /api/orders, /api/products, /api/users, /api/preferences, /api/views, /api/support and /api/campaigns. The service checks role and ownership on the server.
- Checkout locks product rows in ID order, verifies availability and total, and commits order snapshots and cart removal together. Razorpay reserves inventory before opening its widget. Each product line has its own tracking status and shares the checkout reference. Shipping is free. Prices use whole rupees.

## Deploy the storefront on Vercel

The existing **14komals-projects/shopzy** project is linked to the repository root on disk. Keep its Vercel **Root Directory** set to `frontend`. Vercel runs the following settings inside that directory. The root `vercel.ts` re-exports the same configuration for CLI uploads.

| Setting | Value |
| --- | --- |
| Framework preset | Other (static esbuild) |
| Node.js | 24.x (npm 11) |
| Install | `npm ci --include=dev` |
| Build without Railway | `npm run build:preview` |
| Build with Railway | `npm run build` |
| Output directory | `dist` |

Use the committed frontend lockfile. Adding `--prefix frontend` here would resolve the manifest at `frontend/frontend/package.json`. Only the generated static files are published. There are no Vercel functions.

With SHOPZY_API_ORIGIN unset, the preview embeds 64 demo products and uses 131 local images. Sign-in, purchases and other server actions stay hidden. If the seed changes, run `cp backend/src/main/resources/catalog.psv frontend/catalog.psv` and commit both files. Tests check the two catalogs agree when the backend is present.

From the linked repository root run `sh deploy-vercel.sh` for a production release. It checks the existing project identity, tests the frontend, builds it, and verifies the resulting deployment including the HTML, JS, CSS and each preview image. For automatic Git deployments ensure the Vercel Git connection uses 14Komal/Shopzy on main.

After Railway is ready, set SHOPZY_API_ORIGIN to the HTTPS Spring origin without /api in Vercel and redeploy. For CLI releases export that value locally before running the script so the CLI sees the same build configuration. The script then validates the backend URL, updates the production variable, and checks the deployed API. Database and payment secrets stay on Railway. The normal Docker build still runs `npm run build` and Nginx proxies to the local Spring Boot service.
