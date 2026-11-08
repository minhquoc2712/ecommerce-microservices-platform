# Design & Diagram Source Proofs Index (`ecomut` — CO3103 Group 4)

This index maps **every single diagram, wireframe, and high-fidelity UI mockup figure** in the project report (`docs/overleaf-report/` & `docs/ecomut-overleaf-project.zip`) to its **100% editable vector source file** inside `docs/` for **Draw.io** and **Figma** inspection.

---

## Quick Instructions for Live Grading / Inspection

### 1. Opening UML, Workflow, ER & Architecture Diagrams in **Draw.io**
- **Fastest way (All 22 diagrams in 1 file):** Open `docs/diagrams/all-21-report-diagrams.drawio` in **Draw.io Desktop** (`C:\Program Files\draw.io\draw.io.exe` or `https://app.diagrams.net`). All **22 report diagrams** appear as clickable tabs along the bottom bar (`Fig 1.1 Use Case` → `Fig 4.1 MVP & Tests`). Every actor, class, lifeline, swimlane, connector, and label is a native editable `mxCell`.
- **Individual files:** Open any individual `.drawio` file in `docs/diagrams/academic/`.

### 2. Opening Wireframes & High-Fidelity Mockups in **Figma** (or **Draw.io**)
- **Live Cloud Figma Design File (MinhQuoc's Team):** `https://www.figma.com/design/0sIibK9XVmEfTnrpyXuqkn?node-id=4-2`
- **In Figma Desktop / Figma Web:**
  1. Open `https://www.figma.com/design/0sIibK9XVmEfTnrpyXuqkn` (or create a `New design file`), then **drag & drop** (or `File → Place image...` / `Ctrl+Shift+K`) either:
     - **Master High-Fidelity Board (All 14 Mockups + Design Tokens):** `docs/figma-mockups/00_ECOMUT_ALL_14_MOCKUPS_FIGMA_CANVAS.svg`
     - **Master Structural Wireframes Board (All 13 Wireframe Figures):** `docs/wireframes/figma-svg/00_ALL_13_WIREFRAMES_FIGMA_CANVAS.svg`
     - Or any individual screen `.svg` in `docs/figma-mockups/` and `docs/wireframes/figma-svg/`.
  2. Figma imports `.svg` vector artboards natively as **editable Figma Frames, Groups, Vector Shapes, Buttons, Badges, and `<text>` layers** (zero flat PNG screenshots).
  3. **Native `.fig` local copies:** For Authentication & Checkout wireframes, you can also import `docs/wireframes/wireframe-auth.fig` and `docs/wireframes/wireframe-checkout.fig` directly via `Figma Home → Import file`.
- **In Draw.io Desktop (Alternative):**
  - Open `docs/figma-mockups/ecomut-mockups-all-14-screens.drawio` (14 tabs) or `docs/wireframes/wireframes-all-13-figures.drawio` (13 tabs) directly in Draw.io Desktop.

### 3. Overleaf LaTeX Report & Website Product Images
- **Overleaf Cloud Project:** `https://www.overleaf.com/project/6adf00f998e1731c214fd698`
- **Local LaTeX Source Tree:** `docs/overleaf-report/` (`main.tex`, `chapters/task1.tex`–`task4.tex`, `figures/`)
- **1-Click Overleaf Upload Archive:** `docs/ecomut-overleaf-project.zip`
- **Website Product Gallery Images (273 Local Studio Photos across 7 Categories):** `frontend/public/images/products/` (mapped in `backend/migrations/catalogData.js`)

---

## Complete 1-to-1 Mapping Table (Report Figures → Editable Source Files)

### Part A — Task 1, Task 2, Task 3 & Task 4 Technical Diagrams (22 Draw.io Diagrams)

| Report Section | Report Figure File (`figures/diagrams/`) | Caption in Report | Editable Draw.io Source (`docs/diagrams/academic/`) | Tab in `all-21-report-diagrams.drawio` |
|---|---|---|---|---|
| **Task 1** | `fig1_1_use_case.png` | Whole-System UML 2.5 Use-Case Diagram for the *ecomut* Platform | `docs/diagrams/academic/fig1_1_use_case.drawio` | `Fig 1.1 Use Case` |
| **Task 1** | `fig1_2_order_lifecycle.png` | Order Status Lifecycle State Machine with Inventory Guards | `docs/diagrams/academic/fig1_2_order_lifecycle.drawio` | `Fig 1.2 Order Lifecycle` |
| **Task 1** | `fig1_3_workflow_customer.png` | Customer End-to-End Shopping and Order Tracking Activity Workflow | `docs/diagrams/academic/fig1_3_workflow_customer.drawio` | `Fig 1.3 Customer Workflow` |
| **Task 1** | `fig1_4_workflow_admin.png` | Seller / Admin Catalog Management and Order Fulfillment Workflow | `docs/diagrams/academic/fig1_4_workflow_admin.drawio` | `Fig 1.4 Admin Workflow` |
| **Task 1** | `fig1_5_workflow_devops.png` | Cloud-Native Automated CI/CD and Container Release Workflow (Track 6a) | `docs/diagrams/academic/fig1_5_workflow_devops.drawio` | `Fig 1.5 CI-CD Workflow` |
| **Task 2** | `fig2_1_activity_auth.png` | UML Activity Diagram for User Authentication and Account Creation (UC1) | `docs/diagrams/academic/fig2_1_activity_auth.drawio` | `Fig 2.1 Act Auth` |
| **Task 2** | `fig2_2_activity_browse_cart.png` | UML Activity Diagram for Browsing and Stock-Capped Cart Operations (UC2–UC4) | `docs/diagrams/academic/fig2_2_activity_browse_cart.drawio` | `Fig 2.2 Act Browse Cart` |
| **Task 2** | `fig2_3_activity_checkout.png` | UML Activity Diagram for Checkout, Payment, and Stock Deduction (UC5, UC10, UC11) | `docs/diagrams/academic/fig2_3_activity_checkout.drawio` | `Fig 2.3 Act Checkout` |
| **Task 2** | `fig2_4_activity_order_processing.png` | UML Activity Diagram for Order Status Progression and Cancellation (UC6, UC9, UC11) | `docs/diagrams/academic/fig2_4_activity_order_processing.drawio` | `Fig 2.4 Act Order Status` |
| **Task 2** | `fig2_5_sequence_auth.png` | UML Sequence Diagram for User Registration and Authentication (UC1) | `docs/diagrams/academic/fig2_5_sequence_auth.drawio` | `Fig 2.5 Seq Auth` |
| **Task 2** | `fig2_6_sequence_browse_cart.png` | UML Sequence Diagram for Catalog Browsing and Cart Operations (UC2–UC4) | `docs/diagrams/academic/fig2_6_sequence_browse_cart.drawio` | `Fig 2.6 Seq Browse Cart` |
| **Task 2** | `fig2_7_sequence_order_history_cancel.png` | UML Sequence Diagram for Customer Order History and Cancellation (UC6, UC11) | `docs/diagrams/academic/fig2_7_sequence_order_history_cancel.drawio` | `Fig 2.7 Seq Order Cancel` |
| **Task 2** | `fig2_8_sequence_checkout.png` | UML Sequence Diagram for Idempotent Checkout and ACID Transaction (UC5, UC10, UC11) | `docs/diagrams/academic/fig2_8_sequence_checkout.drawio` | `Fig 2.8 Seq Checkout` |
| **Task 2** | `fig2_9_sequence_admin_catalog.png` | UML Sequence Diagram for Admin Catalog Management and Safe Deletion (UC8) | `docs/diagrams/academic/fig2_9_sequence_admin_catalog.drawio` | `Fig 2.9 Seq Admin Catalog` |
| **Task 2** | `fig2_10_sequence_admin_orders.png` | UML Sequence Diagram for Admin Order Fulfillment and Restocking (UC9, UC11) | `docs/diagrams/academic/fig2_10_sequence_admin_orders.drawio` | `Fig 2.10 Seq Admin Orders` |
| **Task 2** | `fig2_11_class_diagram.png` | Implementation-Oriented UML Class Diagram of the *ecomut* Monolith | `docs/diagrams/academic/fig2_11_class_diagram.drawio` | `Fig 2.11 Class Diagram` |
| **Task 3** | `fig3_1_er_diagram.png` | Conceptual Entity-Relationship Diagram in Chen Notation | `docs/diagrams/academic/fig3_1_er_diagram.drawio` | `Fig 3.1 ER Diagram` |
| **Task 3** | `fig3_2_mongodb_schema.png` | Physical MongoDB Collection and Reference Schema Diagram | `docs/diagrams/academic/fig3_2_mongodb_schema.drawio` | `Fig 3.2 MongoDB Schema` |
| **Task 3** | `fig3_3_architecture_diagram.png` | System Architecture Diagram for the *ecomut* Platform | `docs/diagrams/academic/fig3_3_architecture_diagram.drawio` | `Fig 3.3 Architecture` |
| **Task 3** | `fig3_4_component_diagram.png` | UML 2.5 Component Diagram of the *ecomut* Monolith | `docs/diagrams/academic/fig3_4_component_diagram.drawio` | `Fig 3.4 Component Diagram` |
| **Task 3** | `fig3_5_deployment_diagram.png` | UML 2.5 Deployment Diagram for the Containerized *ecomut* Platform | `docs/diagrams/academic/fig3_5_deployment_diagram.drawio` | `Fig 3.5 Deployment Diagram` |
| **Task 4** | `fig4_1_mvp_workflow_verification.png` | Implemented *ecomut* Sprint 1 MVP Architecture and Automated Test Harness | `docs/diagrams/academic/fig4_1_mvp_workflow_verification.drawio` | `Fig 4.1 MVP & Tests` |

---

### Part B — Task 2 Structural Wireframes (13 Wireframe Figures)

- **Master Figma Vector Canvas:** `docs/wireframes/figma-svg/00_ALL_13_WIREFRAMES_FIGMA_CANVAS.svg`
- **Master Multi-Tab Draw.io Workbook:** `docs/wireframes/wireframes-all-13-figures.drawio`
- **Original Binary Figma Archives:** `docs/wireframes/wireframe-auth.fig`, `docs/wireframes/wireframe-checkout.fig`

| Use Case | Report Figure (`figures/mockups/`) | Editable Figma Vector Artboard (`docs/wireframes/figma-svg/`) | Additional `.fig` / Draw.io Tab |
|---|---|---|---|
| **UC1** | `wf_auth_overview.png` | `wf_01_auth_overview.svg` | `wireframe-auth.fig` / Tab `01 WF Auth Overview` |
| **UC1** | `wf_auth_validation.png` | `wf_02_auth_validation.svg` | `wireframe-auth.fig` / Tab `02 WF Auth Validation` |
| **UC2–UC4** | `wf_shop_s1_s6.svg` / `.png` | `wf_03_shop_s1_s6.svg` | Tab `03 WF Shop S1-S6` |
| **UC5, UC10** | `wf_checkout_screens1_3.png` | `wf_04_checkout_screens1_3.svg` | `wireframe-checkout.fig` / Tab `04 WF Checkout 1-3` |
| **UC5, UC10** | `wf_checkout_screens4_5.png` | `wf_05_checkout_screens4_5.svg` | `wireframe-checkout.fig` / Tab `05 WF Checkout 4-5` |
| **UC6** | `wf_orders_history_detail.png` | `wf_06_orders_history_detail.svg` | Tab `06 WF Orders List` |
| **UC6, UC11** | `wf_orders_cancelled_flow.png` | `wf_07_orders_cancelled_flow.svg` | Tab `07 WF Orders Cancel` |
| **UC8** | `wf_admin_a1_products.png` | `wf_08_admin_a1_products.svg` | Tab `08 WF Admin A1` |
| **UC8** | `wf_admin_a2_product_form.png` | `wf_09_admin_a2_product_form.svg` | Tab `09 WF Admin A2` |
| **UC8** | `wf_admin_a3_variants_stock.png` | `wf_10_admin_a3_variants_stock.svg` | Tab `10 WF Admin A3` |
| **UC9** | `wf_admin_a4_orders.png` | `wf_11_admin_a4_orders.svg` | Tab `11 WF Admin A4` |
| **UC9** | `wf_admin_a5_order_detail.png` | `wf_12_admin_a5_order_detail.svg` | Tab `12 WF Admin A5` |
| **UC9, UC11** | `wf_admin_a6_cancel_modal.png` | `wf_13_admin_a6_cancel_modal.svg` | Tab `13 WF Admin A6` |

---

### Part C — Task 2 High-Fidelity `ecomut` Visual Mockups & Brand Identity (14 Mockups)

- **Master Figma Design System & 14-Screen Canvas:** `docs/figma-mockups/00_ECOMUT_ALL_14_MOCKUPS_FIGMA_CANVAS.svg`
- **Master Multi-Tab Draw.io Workbook:** `docs/figma-mockups/ecomut-mockups-all-14-screens.drawio`

| Use Case | Report Figure (`figures/mockups/`) | Screen Description | Editable Figma Vector Frame (`docs/figma-mockups/`) | Draw.io Tab |
|---|---|---|---|---|
| **Brand** | `mockup_ecomut_logo.png` | Official `ecomut` Logo (Light & Dark Variants) | `01_mockup_ecomut_logo.svg` | `01 Logo Brand` |
| **UC1** | `mockup_auth_login.png` | Customer Login View (Error & Eye Toggle) | `02_mockup_auth_login.svg` | `02 Auth Login` |
| **UC1** | `mockup_auth_signup.png` | Customer Registration View (Validation States) | `03_mockup_auth_signup.svg` | `03 Auth Signup` |
| **UC2** | `mockup_s1_catalog.png` | S1: 7-Category Pro Gear Catalog, Facet Sidebar & AJAX Search | `04_mockup_s1_catalog.svg` | `04 S1 Catalog` |
| **UC3** | `mockup_s2_detail_instock.png` | S2: Product Detail (Multi-Angle Gallery, Specs & In-Stock SKUs) | `05_mockup_s2_detail_instock.svg` | `05 S2 Detail InStock` |
| **UC3** | `mockup_s3_detail_outofstock.png` | S3: Product Detail (Out-of-Stock Disabled Guard State) | `06_mockup_s3_detail_outofstock.svg` | `06 S3 OutOfStock` |
| **UC4** | `mockup_s4_cart.png` | S4: Shopping Cart with Thumbnails, Live Stock Cap & Subtotal | `07_mockup_s4_cart.svg` | `07 S4 Cart` |
| **UC5** | `mockup_checkout_delivery.png` | Checkout Delivery Information & Itemized Gear Summary | `08_mockup_checkout_delivery.svg` | `08 Checkout Delivery` |
| **UC10** | `mockup_checkout_gateway.png` | Simulated Payment Gateway Modal (`#ORD-9183`) | `09_mockup_checkout_gateway.svg` | `09 Payment Gateway` |
| **UC5, UC10** | `mockup_checkout_outcomes.png` | Order Confirmation (`#ORD-1005`) & Rollback Failure (`402`) | `10_mockup_checkout_outcomes.svg` | `10 Payment Outcomes` |
| **UC6** | `mockup_orders_list.png` | Customer Order History Listing with Product Thumbnails | `11_mockup_orders_list.svg` | `11 Orders List` |
| **UC6** | `mockup_orders_detail.png` | Order Detail Snapshot (`#ORD-1005`) with Active `Cancel Order` | `12_mockup_orders_detail.svg` | `12 Order Detail` |
| **UC8** | `mockup_admin_a1_products.png` | Seller/Admin 70-Item Catalog & Stock Overview (A1) | `13_mockup_admin_a1_products.svg` | `13 Admin A1 Products` |
| **UC9** | `mockup_admin_a5_order_detail.png` | Seller/Admin Order Fulfillment & Status Actions (A5) | `14_mockup_admin_a5_order_detail.svg` | `14 Admin A5 Order` |
