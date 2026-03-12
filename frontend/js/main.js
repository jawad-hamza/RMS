(function () {
  var services = window.RMSServices;
  var root = document.getElementById("app");
  var uiState = {
    posCategoryId: null,
    posSearch: "",
    billFilter: "All"
  };

  var adminNavItems = [
    { page: "dashboard", href: "./dashboard.html", label: "Dashboard", icon: "DB" },
    { page: "categories", href: "./categories.html", label: "Categories", icon: "CT" },
    { page: "products", href: "./products.html", label: "Products", icon: "PD" },
    { page: "tables", href: "./tables.html", label: "Tables", icon: "TB" },
    { page: "staff", href: "./staff.html", label: "Staff", icon: "SF" },
    { page: "kitchen", href: "./kitchen.html", label: "Kitchen", icon: "KT" },
    { page: "reports", href: "./reports.html", label: "Reports", icon: "RP" },
    { page: "settings", href: "./settings.html", label: "Settings", icon: "ST" },
    { page: "pos", href: "./pos.html", label: "POS", icon: "PS" }
  ];

  function init() {
    ensureUiRoots();
    if (!root) {
      return;
    }

    if (document.body.dataset.app === "pos") {
      renderPosPage();
      return;
    }

    renderAdminPage(document.body.dataset.page || "dashboard");
  }

  function ensureUiRoots() {
    if (!document.getElementById("modal-root")) {
      var modalRoot = document.createElement("div");
      modalRoot.id = "modal-root";
      modalRoot.className = "modal-root";
      document.body.appendChild(modalRoot);
      modalRoot.addEventListener("click", function (event) {
        if (event.target.dataset.close === "modal" || event.target.classList.contains("modal-backdrop")) {
          closeModal();
        }
      });
    }

    if (!document.getElementById("toast-stack")) {
      var toastStack = document.createElement("div");
      toastStack.id = "toast-stack";
      toastStack.className = "toast-stack";
      document.body.appendChild(toastStack);
    }
  }

  function modalRoot() {
    return document.getElementById("modal-root");
  }

  function toastStack() {
    return document.getElementById("toast-stack");
  }

  function openModal(config) {
    var target = modalRoot();
    target.className = "modal-root is-open";
    target.innerHTML = `
      <div class="modal-backdrop" data-close="modal"></div>
      <section class="modal-card ${config.wide ? "is-wide" : ""}">
        <header class="modal-header">
          <div>
            <h2 class="modal-title">${config.title || "Dialog"}</h2>
            ${config.subtitle ? `<p class="section-copy">${config.subtitle}</p>` : ""}
          </div>
          <button class="icon-button" data-close="modal" aria-label="Close">Close</button>
        </header>
        <div class="modal-body">${config.body || ""}</div>
        ${config.footer ? `<footer class="modal-footer">${config.footer}</footer>` : ""}
      </section>
    `;
    return target;
  }

  function closeModal() {
    var target = modalRoot();
    if (!target) {
      return;
    }
    target.className = "modal-root";
    target.innerHTML = "";
  }

  function showToast(message, isError) {
    var stack = toastStack();
    var toast = document.createElement("div");
    toast.className = isError ? "toast is-error" : "toast";
    toast.textContent = message;
    stack.appendChild(toast);
    window.setTimeout(function () {
      toast.remove();
    }, 2600);
  }

  function formatMoney(value) {
    return "Rs " + Number(value || 0).toLocaleString("en-US");
  }

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function searchable(parts) {
    return parts.join(" ").toLowerCase();
  }

  function statusClass(status) {
    if (status === "Paid" || status === "Available") {
      return "";
    }
    if (status === "SentToKitchen" || status === "Occupied") {
      return "is-warn";
    }
    if (status === "KitchenComplete") {
      return "is-info";
    }
    return "is-muted";
  }

  function statusLabel(status) {
    return (window.RMS_ENUMS.orderStatuses && window.RMS_ENUMS.orderStatuses[status]) || status;
  }

  function orderTypeLabel(orderType) {
    return (window.RMS_ENUMS.orderTypes && window.RMS_ENUMS.orderTypes[orderType]) || orderType;
  }

  function accentBlock(accent, visual) {
    return `<span class="visual-chip" style="background:${accent};">${escapeHtml(visual)}</span>`;
  }

  function sumLineItems(items) {
    return (items || []).reduce(function (total, item) {
      return total + (item.qty * item.unitPrice);
    }, 0);
  }

  function bindSearchFilter(input, rows) {
    if (!input) {
      return;
    }

    input.addEventListener("input", function () {
      var query = input.value.trim().toLowerCase();
      rows.forEach(function (row) {
        row.classList.toggle("hidden", Boolean(query) && !row.dataset.search.includes(query));
      });
    });
  }

  async function renderAdminPage(page) {
    var view = await buildAdminView(page);

    root.innerHTML = `
      <div class="app-shell admin-layout">
        <aside class="sidebar">
          <div class="brand-panel">
            <div class="brand-badge">RMS</div>
            <div class="brand-copy">
              <h1>Fork &amp; Ember</h1>
              <p>Touch-ready restaurant control</p>
            </div>
          </div>
          <nav class="sidebar-nav">
            ${adminNavItems.map(function (item) {
              return `
                <a class="nav-link ${item.page === page ? "is-active" : ""}" href="${item.href}">
                  <span class="nav-icon">${item.icon}</span>
                  <span>${item.label}</span>
                </a>
              `;
            }).join("")}
          </nav>
          <div class="sidebar-footer">
            <div class="sidebar-note">
              <strong>Django-ready seams</strong>
              Pages are static today, but CRUD and order flows already go through shared promise-based services.
            </div>
            <a class="primary-button" href="./pos.html">Launch POS</a>
          </div>
        </aside>
        <section class="main-panel">
          <header class="page-topbar">
            <div class="page-heading">
              <span class="touch-badge">Touchscreen-first interface</span>
              <h1 class="page-title">${view.title}</h1>
              <p class="page-subtitle">${view.subtitle}</p>
            </div>
            <div class="toolbar-actions">
              <a class="ghost-button" href="../index.html">Home</a>
              <a class="primary-button" href="./pos.html">Open POS</a>
            </div>
          </header>
          <div class="panel-stack">${view.content}</div>
        </section>
      </div>
    `;

    if (view.bind) {
      view.bind();
    }
  }

  async function buildAdminView(page) {
    switch (page) {
      case "categories":
        return buildCategoriesView();
      case "products":
        return buildProductsView();
      case "tables":
        return buildTablesView();
      case "staff":
        return buildStaffView();
      case "kitchen":
        return buildKitchenView();
      case "reports":
        return buildReportsView();
      case "settings":
        return buildSettingsView();
      default:
        return buildDashboardView();
    }
  }

  function dashboardMetric(label, value, icon) {
    return `
      <article class="metric-card">
        <span class="stat-icon">${icon}</span>
        <span class="metric-label">${label}</span>
        <strong class="metric-value">${value}</strong>
      </article>
    `;
  }

  function statCard(label, value, note) {
    return `
      <article class="metric-card">
        <span class="metric-label">${label}</span>
        <strong class="metric-value">${value}</strong>
        <p class="muted-line">${note}</p>
      </article>
    `;
  }

  function quickLinkCard(title, copy, icon, href) {
    return `
      <a class="quick-card" href="${href}">
        <span class="quick-icon">${icon}</span>
        <strong>${title}</strong>
        <p>${copy}</p>
      </a>
    `;
  }

  function serializeForm(form) {
    var data = new FormData(form);
    var result = {};
    data.forEach(function (value, key) {
      result[key] = value;
    });
    return result;
  }

  async function buildDashboardView() {
    var summary = await services.appService.getSummary();
    var bills = await services.orderService.listBills();

    return {
      title: "Dashboard",
      subtitle: "Quick visibility across admin, service floor, and kitchen flow.",
      content: `
        <section class="hero-panel">
          <div class="hero-copy">
            <p class="eyebrow">Front desk to kitchen</p>
            <h2 class="hero-title">${escapeHtml(summary.businessName)} control center</h2>
            <p class="hero-summary">
              Manage the restaurant from one touch-first web shell today, then connect the same screens and logic to Django services next.
            </p>
            <div class="hero-actions">
              <a class="primary-button" href="./products.html">Manage Menu</a>
              <a class="secondary-button" href="./pos.html">Take Orders</a>
            </div>
            <div class="hero-feature">
              <span class="hero-icon">UI</span>
              <div>
                <strong>Prototype logic is already connected</strong>
                <p class="muted-line">Categories affect POS, waiter assignments affect dine-in orders, and kitchen updates reflect back into bills.</p>
              </div>
            </div>
          </div>
          <div class="hero-metrics">
            ${dashboardMetric("Active menu groups", summary.totalCategories, "CT")}
            ${dashboardMetric("Live orders", summary.activeOrders, "OD")}
            ${dashboardMetric("Kitchen queue", summary.pendingKitchen, "KT")}
            ${dashboardMetric("Paid revenue", formatMoney(summary.paidRevenue), "RS")}
          </div>
        </section>
        <section class="dashboard-grid">
          <div class="data-panel panel-section">
            <div class="section-header">
              <div>
                <h3 class="section-title">Quick actions</h3>
                <p class="section-copy">Jump into the parts of the system restaurant teams touch most often.</p>
              </div>
            </div>
            <div class="quick-grid">
              ${quickLinkCard("Categories", "Add menu groups and keep the POS rail in sync.", "CT", "./categories.html")}
              ${quickLinkCard("Products", "Manage products, barcodes, and size pricing.", "PD", "./products.html")}
              ${quickLinkCard("Tables", "Track occupied tables and open dine-in bills.", "TB", "./tables.html")}
              ${quickLinkCard("Staff", "Control waiter assignments and back-office staff.", "SF", "./staff.html")}
            </div>
          </div>
          <div class="data-panel panel-section">
            <div class="section-header">
              <div>
                <h3 class="section-title">Service snapshot</h3>
                <p class="section-copy">What the floor team and kitchen need attention on right now.</p>
              </div>
            </div>
            <div class="stats-grid">
              ${statCard("Occupied tables", summary.occupiedTables, "Floor occupancy")}
              ${statCard("Kitchen waiting", summary.pendingKitchen, "Ready for prep")}
              ${statCard("Team online", summary.totalStaff, "Active staff profiles")}
            </div>
          </div>
        </section>
        <section class="data-panel panel-section">
          <div class="section-header">
            <div>
              <h3 class="section-title">Recent bills</h3>
              <p class="section-copy">Open, kitchen-complete, and paid bills from the prototype store.</p>
            </div>
            <a class="ghost-button" href="./reports.html">Open reports</a>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Bill</th>
                  <th>Type</th>
                  <th>Table</th>
                  <th>Waiter</th>
                  <th>Status</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                ${bills.slice(0, 6).map(function (bill) {
                  return `
                    <tr>
                      <td>#${bill.billNo}</td>
                      <td>${orderTypeLabel(bill.orderType)}</td>
                      <td>${escapeHtml(bill.tableName)}</td>
                      <td>${escapeHtml(bill.waiterName)}</td>
                      <td><span class="status-pill ${statusClass(bill.status)}">${bill.statusLabel}</span></td>
                      <td>${formatMoney(bill.total)}</td>
                    </tr>
                  `;
                }).join("")}
              </tbody>
            </table>
          </div>
        </section>
      `
    };
  }

  async function buildCategoriesView() {
    var categories = await services.catalogService.listCategories(true);

    return {
      title: "Categories",
      subtitle: "Manage POS menu groups, accent colors, and active availability.",
      content: `
        <section class="data-panel panel-section">
          <div class="toolbar">
            <div class="search-row">
              <input id="categories-search" class="search-input" type="search" placeholder="Search categories">
            </div>
            <div class="toolbar-actions">
              <button class="primary-button" data-action="add-category">Add Category</button>
            </div>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Visual</th>
                  <th>Name</th>
                  <th>Active</th>
                  <th>Updated</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${categories.map(function (category) {
                  return `
                    <tr data-filter-row data-search="${searchable([category.name, category.visual])}">
                      <td>${accentBlock(category.accent, category.visual)}</td>
                      <td>${escapeHtml(category.name)}</td>
                      <td><span class="status-pill ${category.isActive ? "" : "is-muted"}">${category.isActive ? "Active" : "Inactive"}</span></td>
                      <td>${escapeHtml((category.updatedAt || "").slice(0, 10))}</td>
                      <td>
                        <div class="row-actions">
                          <button class="small-button" data-action="edit-category" data-id="${category.id}">Edit</button>
                          <button class="small-button is-accent" data-action="toggle-category" data-id="${category.id}">${category.isActive ? "Deactivate" : "Activate"}</button>
                        </div>
                      </td>
                    </tr>
                  `;
                }).join("")}
              </tbody>
            </table>
          </div>
        </section>
      `,
      bind: function () {
        bindSearchFilter(root.querySelector("#categories-search"), Array.prototype.slice.call(root.querySelectorAll("[data-filter-row]")));
        root.addEventListener("click", handleCategoryClicks, { once: true });
      }
    };
  }

  async function buildProductsView() {
    var products = await services.catalogService.listProducts(true);
    var categories = await services.catalogService.listCategories(true);

    return {
      title: "Products",
      subtitle: "Touch-friendly menu setup with barcode, category, and size pricing support.",
      content: `
        <section class="data-panel panel-section">
          <div class="toolbar">
            <div class="search-row">
              <input id="products-search" class="search-input" type="search" placeholder="Search products">
              <span class="surface-pill">${products.length} products</span>
            </div>
            <div class="toolbar-actions">
              <button class="primary-button" data-action="add-product">Add Product</button>
            </div>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Visual</th>
                  <th>Name</th>
                  <th>Barcode</th>
                  <th>Category</th>
                  <th>Variants</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${products.map(function (product) {
                  return `
                    <tr data-filter-row data-search="${searchable([product.name, product.barcode, product.categoryName])}">
                      <td>${accentBlock(product.accent, product.visual)}</td>
                      <td>${escapeHtml(product.name)}</td>
                      <td>${escapeHtml(product.barcode)}</td>
                      <td>${escapeHtml(product.categoryName)}</td>
                      <td>${product.variants.map(function (variant) { return `<span class="surface-pill">${escapeHtml(variant.title)} ${formatMoney(variant.price)}</span>`; }).join(" ")}</td>
                      <td><span class="status-pill ${product.isActive ? "" : "is-muted"}">${product.isActive ? "Active" : "Inactive"}</span></td>
                      <td>
                        <div class="row-actions">
                          <button class="small-button" data-action="edit-product" data-id="${product.id}">Edit</button>
                          <button class="small-button is-accent" data-action="toggle-product" data-id="${product.id}">${product.isActive ? "Deactivate" : "Activate"}</button>
                        </div>
                      </td>
                    </tr>
                  `;
                }).join("")}
              </tbody>
            </table>
          </div>
          <div class="button-row" style="margin-top:16px;">
            ${categories.map(function (category) {
              return `<span class="surface-pill">${escapeHtml(category.name)}: ${products.filter(function (product) { return product.categoryId === category.id; }).length}</span>`;
            }).join("")}
          </div>
        </section>
      `,
      bind: function () {
        bindSearchFilter(root.querySelector("#products-search"), Array.prototype.slice.call(root.querySelectorAll("[data-filter-row]")));
        root.addEventListener("click", handleProductClicks, { once: true });
      }
    };
  }

  async function buildTablesView() {
    var tables = await services.tableService.listTables();

    return {
      title: "Tables",
      subtitle: "Track table zones, seat counts, and live dine-in occupancy.",
      content: `
        <section class="data-panel panel-section">
          <div class="toolbar">
            <div class="search-row">
              <span class="surface-pill">${tables.length} tables configured</span>
            </div>
            <div class="toolbar-actions">
              <button class="primary-button" data-action="add-table">Add Table</button>
            </div>
          </div>
          <div class="table-grid">
            ${tables.map(function (table) {
              return `
                <article class="table-card ${table.status === "Occupied" ? "is-occupied" : "is-available"}">
                  <div class="section-header">
                    <div>
                      <strong>${escapeHtml(table.name)}</strong>
                      <p>${escapeHtml(table.zone)} / ${table.seats} seats</p>
                    </div>
                    <span class="status-pill ${statusClass(table.status)}">${table.status}</span>
                  </div>
                  <p>${table.currentOrder ? `Bill #${table.currentOrder.billNo} / ${escapeHtml(table.currentOrder.waiterName)}` : "Ready for a new dine-in order."}</p>
                  <div class="row-actions">
                    <button class="small-button" data-action="edit-table" data-id="${table.id}">Edit</button>
                  </div>
                </article>
              `;
            }).join("")}
          </div>
        </section>
      `,
      bind: function () {
        root.addEventListener("click", handleTableClicks, { once: true });
      }
    };
  }

  async function buildStaffView() {
    var staff = await services.staffService.listStaff();
    var staffTypes = await services.staffService.listTypes();

    return {
      title: "Staff",
      subtitle: "Maintain staff categories and the active roster for dine-in service.",
      content: `
        <section class="staff-grid">
          <article class="data-panel panel-section">
            <div class="section-header">
              <div>
                <h3 class="section-title">Staff members</h3>
                <p class="section-copy">Waiters here feed directly into dine-in order assignment.</p>
              </div>
              <button class="primary-button" data-action="add-staff">Add Staff</button>
            </div>
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Type</th>
                    <th>Phone</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${staff.map(function (member) {
                    return `
                      <tr>
                        <td>${escapeHtml(member.name)}</td>
                        <td>${escapeHtml(member.staffTypeName)}</td>
                        <td>${escapeHtml(member.phone)}</td>
                        <td><span class="status-pill ${member.isActive ? "" : "is-muted"}">${member.isActive ? "Active" : "Inactive"}</span></td>
                        <td><button class="small-button" data-action="edit-staff" data-id="${member.id}">Edit</button></td>
                      </tr>
                    `;
                  }).join("")}
                </tbody>
              </table>
            </div>
          </article>
          <article class="data-panel panel-section">
            <div class="section-header">
              <div>
                <h3 class="section-title">Staff types</h3>
                <p class="section-copy">The prototype keeps role data explicit for the later Django model layer.</p>
              </div>
              <button class="primary-button" data-action="add-staff-type">Add Type</button>
            </div>
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${staffTypes.map(function (type) {
                    return `
                      <tr>
                        <td>${escapeHtml(type.name)}</td>
                        <td><span class="status-pill ${type.isActive ? "" : "is-muted"}">${type.isActive ? "Active" : "Inactive"}</span></td>
                        <td><button class="small-button" data-action="edit-staff-type" data-id="${type.id}">Edit</button></td>
                      </tr>
                    `;
                  }).join("")}
                </tbody>
              </table>
            </div>
          </article>
        </section>
      `,
      bind: function () {
        root.addEventListener("click", handleStaffClicks, { once: true });
      }
    };
  }

  async function buildKitchenView() {
    var queue = await services.kitchenService.listQueue();

    return {
      title: "Kitchen",
      subtitle: "Tickets arrive here after KOT submission and leave once the kitchen marks them complete.",
      content: `
        <section class="data-panel panel-section">
          <div class="section-header">
            <div>
              <h3 class="section-title">Kitchen queue</h3>
              <p class="section-copy">Print previews are simulated now; Django can later connect this to a real KOT print workflow.</p>
            </div>
            <span class="surface-pill">${queue.length} pending ticket(s)</span>
          </div>
          ${queue.length ? `
            <div class="kitchen-grid">
              ${queue.map(function (order) {
                return `
                  <article class="kitchen-card glass-panel">
                    <div class="section-header">
                      <div>
                        <strong>Bill #${order.billNo}</strong>
                        <p>${orderTypeLabel(order.orderType)} / ${escapeHtml(order.tableName)} / ${escapeHtml(order.waiterName)}</p>
                      </div>
                      <span class="status-pill ${statusClass(order.status)}">${order.statusLabel}</span>
                    </div>
                    <div class="ticket-lines">
                      ${order.items.map(function (item) {
                        return `<div class="ticket-line"><span><strong>${escapeHtml(item.title)}</strong> ${escapeHtml(item.variantTitle)}</span><span>x${item.qty}</span></div>`;
                      }).join("")}
                    </div>
                    <div class="row-actions">
                      <button class="small-button" data-action="print-kot" data-id="${order.id}">Print</button>
                      <button class="small-button is-accent" data-action="complete-kot" data-id="${order.id}">Complete</button>
                    </div>
                  </article>
                `;
              }).join("")}
            </div>
          ` : `
            <div class="empty-state">
              <span class="mini-icon">KT</span>
              <strong>No active tickets</strong>
              <p>The kitchen queue will populate after the POS sends a KOT.</p>
            </div>
          `}
        </section>
      `,
      bind: function () {
        root.addEventListener("click", handleKitchenClicks, { once: true });
      }
    };
  }

  async function buildReportsView() {
    var summary = await services.appService.getSummary();
    var bills = await services.orderService.listBills();
    var totals = {
      Draft: bills.filter(function (bill) { return bill.status === "Draft"; }).length,
      SentToKitchen: bills.filter(function (bill) { return bill.status === "SentToKitchen"; }).length,
      KitchenComplete: bills.filter(function (bill) { return bill.status === "KitchenComplete"; }).length,
      Paid: bills.filter(function (bill) { return bill.status === "Paid"; }).length
    };
    var max = Math.max(totals.Draft, totals.SentToKitchen, totals.KitchenComplete, totals.Paid, 1);

    return {
      title: "Reports",
      subtitle: "Representative report styling for the future Django-backed analytics surface.",
      content: `
        <section class="chart-grid">
          ${statCard("Paid revenue", formatMoney(summary.paidRevenue), "From paid prototype bills")}
          ${statCard("Active orders", summary.activeOrders, "Draft + kitchen-connected")}
          ${statCard("Occupied tables", summary.occupiedTables, "Dine-in seats in use")}
        </section>
        <section class="two-column">
          <article class="report-card">
            <div class="section-header">
              <div>
                <h3 class="section-title">Order state mix</h3>
                <p class="section-copy">Prototype-only numbers sourced from the shared local store.</p>
              </div>
            </div>
            <div class="bar-chart">
              ${Object.keys(totals).map(function (status) {
                return `
                  <div class="bar-item">
                    <div class="summary-row"><strong>${statusLabel(status)}</strong><span>${totals[status]}</span></div>
                    <div class="bar-track"><div class="bar-fill" style="width:${(totals[status] / max) * 100}%"></div></div>
                  </div>
                `;
              }).join("")}
            </div>
          </article>
          <article class="report-card">
            <div class="section-header">
              <div>
                <h3 class="section-title">Prototype roadmap fit</h3>
                <p class="section-copy">What this frontend already proves before backend work starts.</p>
              </div>
            </div>
            <div class="report-list">
              <p class="muted-line">Admin CRUD pages are connected to the same menu and staff data the POS uses.</p>
              <p class="muted-line">Dine-in logic already requires table and waiter selection before KOT submission.</p>
              <p class="muted-line">Kitchen completion changes order state and prepares bills for payment handling.</p>
              <p class="muted-line">The next Django phase can replace services without changing the page layouts.</p>
            </div>
          </article>
        </section>
      `
    };
  }

  async function buildSettingsView() {
    var settings = await services.appService.getSettings();

    return {
      title: "Settings",
      subtitle: "Design-complete placeholders for business profile, service mode, and deployment notes.",
      content: `
        <section class="settings-grid">
          <article class="settings-card">
            <div>
              <strong>Business profile</strong>
              <p>These values are stored locally now and can later map directly to Django settings or tenant configuration.</p>
            </div>
            <form id="settings-form" class="form-grid">
              <div class="field">
                <label for="businessName">Business name</label>
                <input id="businessName" class="text-input" name="businessName" value="${escapeHtml(settings.businessName)}">
              </div>
              <div class="field">
                <label for="location">Location</label>
                <input id="location" class="text-input" name="location" value="${escapeHtml(settings.location)}">
              </div>
              <div class="field">
                <label for="serviceMode">Service mode</label>
                <input id="serviceMode" class="text-input" name="serviceMode" value="${escapeHtml(settings.serviceMode)}">
              </div>
              <div class="field">
                <label for="accentMode">Theme note</label>
                <input id="accentMode" class="text-input" name="accentMode" value="${escapeHtml(settings.accentMode)}">
              </div>
              <div class="field is-full">
                <label for="kitchenPrinter">Kitchen printer note</label>
                <textarea id="kitchenPrinter" class="textarea-input" name="kitchenPrinter">${escapeHtml(settings.kitchenPrinter)}</textarea>
              </div>
            </form>
            <div class="form-actions">
              <button class="primary-button" data-action="save-settings">Save Settings</button>
              <button class="secondary-button" data-action="reset-demo">Reset Demo Data</button>
            </div>
          </article>
          <article class="settings-card">
            <div>
              <strong>Phase 2 handoff notes</strong>
              <p>The current UI is intentionally structured so Django can take over data loading and persistence later.</p>
            </div>
            <div class="report-list">
              <p class="muted-line">Swap local services for Django JSON endpoints or template-post handlers.</p>
              <p class="muted-line">Reuse the same entity names for models: Category, Product, ProductVariant, Table, StaffType, Staff, Order, OrderItem, and KOTTicket.</p>
              <p class="muted-line">Keep touchscreen spacing and large hit targets when converting forms into Django templates.</p>
            </div>
          </article>
        </section>
      `,
      bind: function () {
        root.addEventListener("click", handleSettingsClicks, { once: true });
      }
    };
  }

  async function handleCategoryClicks(event) {
    var action = event.target.closest("[data-action]");
    if (!action) {
      root.addEventListener("click", handleCategoryClicks, { once: true });
      return;
    }

    var categories = await services.catalogService.listCategories(true);
    var category = categories.find(function (item) { return item.id === Number(action.dataset.id); });

    if (action.dataset.action === "add-category") {
      openCategoryModal();
    }
    if (action.dataset.action === "edit-category") {
      openCategoryModal(category);
    }
    if (action.dataset.action === "toggle-category") {
      await services.catalogService.toggleCategoryStatus(category.id);
      showToast("Category availability updated.");
      renderAdminPage("categories");
      return;
    }

    root.addEventListener("click", handleCategoryClicks, { once: true });
  }

  async function handleProductClicks(event) {
    var action = event.target.closest("[data-action]");
    if (!action) {
      root.addEventListener("click", handleProductClicks, { once: true });
      return;
    }

    var products = await services.catalogService.listProducts(true);
    var product = products.find(function (item) { return item.id === Number(action.dataset.id); });

    if (action.dataset.action === "add-product") {
      openProductModal();
    }
    if (action.dataset.action === "edit-product") {
      openProductModal(product);
    }
    if (action.dataset.action === "toggle-product") {
      await services.catalogService.toggleProductStatus(product.id);
      showToast("Product availability updated.");
      renderAdminPage("products");
      return;
    }

    root.addEventListener("click", handleProductClicks, { once: true });
  }

  async function handleTableClicks(event) {
    var action = event.target.closest("[data-action]");
    if (!action) {
      root.addEventListener("click", handleTableClicks, { once: true });
      return;
    }

    var tables = await services.tableService.listTables();
    var table = tables.find(function (item) { return item.id === Number(action.dataset.id); });

    if (action.dataset.action === "add-table") {
      openTableModal();
    }
    if (action.dataset.action === "edit-table") {
      openTableModal(table);
    }

    root.addEventListener("click", handleTableClicks, { once: true });
  }

  async function handleStaffClicks(event) {
    var action = event.target.closest("[data-action]");
    if (!action) {
      root.addEventListener("click", handleStaffClicks, { once: true });
      return;
    }

    var staff = await services.staffService.listStaff();
    var staffTypes = await services.staffService.listTypes();
    var member = staff.find(function (item) { return item.id === Number(action.dataset.id); });
    var staffType = staffTypes.find(function (item) { return item.id === Number(action.dataset.id); });

    if (action.dataset.action === "add-staff") {
      openStaffModal();
    }
    if (action.dataset.action === "edit-staff") {
      openStaffModal(member);
    }
    if (action.dataset.action === "add-staff-type") {
      openStaffTypeModal();
    }
    if (action.dataset.action === "edit-staff-type") {
      openStaffTypeModal(staffType);
    }

    root.addEventListener("click", handleStaffClicks, { once: true });
  }

  async function handleKitchenClicks(event) {
    var action = event.target.closest("[data-action]");
    if (!action) {
      root.addEventListener("click", handleKitchenClicks, { once: true });
      return;
    }

    var orderId = Number(action.dataset.id);
    if (action.dataset.action === "print-kot") {
      var order = await services.kitchenService.printTicket(orderId);
      openConfirmPrintModal(order);
    }
    if (action.dataset.action === "complete-kot") {
      await services.kitchenService.markComplete(orderId);
      showToast("Kitchen ticket marked complete.");
      renderAdminPage("kitchen");
      return;
    }

    root.addEventListener("click", handleKitchenClicks, { once: true });
  }

  async function handleSettingsClicks(event) {
    var action = event.target.closest("[data-action]");
    if (!action) {
      root.addEventListener("click", handleSettingsClicks, { once: true });
      return;
    }

    if (action.dataset.action === "save-settings") {
      var form = document.getElementById("settings-form");
      await services.appService.updateSettings(serializeForm(form));
      showToast("Settings saved locally.");
    }

    if (action.dataset.action === "reset-demo") {
      openModal({
        title: "Reset demo data",
        body: "<p class=\"muted-line\">This will restore the seeded categories, products, tables, staff, and order data for the prototype.</p>",
        footer: "<div class=\"form-actions\"><button class=\"secondary-button\" data-close=\"modal\">Cancel</button><button id=\"confirm-reset\" class=\"primary-button\">Reset Demo</button></div>"
      });
      document.getElementById("confirm-reset").addEventListener("click", async function () {
        await services.appService.resetDemoData();
        closeModal();
        showToast("Prototype data reset.");
        var targetPage = document.body.dataset.app === "pos" ? renderPosPage : function () { renderAdminPage(document.body.dataset.page || "dashboard"); };
        targetPage();
      });
    }

    root.addEventListener("click", handleSettingsClicks, { once: true });
  }

  function renderVariantRows(container, variants) {
    container.innerHTML = "";
    (variants || []).forEach(function (variant) {
      appendVariantRow(container, variant);
    });
  }

  function appendVariantRow(container, variant) {
    var row = document.createElement("div");
    row.className = "variant-row";
    row.innerHTML = `
      <input class="text-input" name="variant-title" placeholder="Size or variant" value="${escapeHtml(variant.title || "")}">
      <input class="text-input" name="variant-price" type="number" min="0" step="1" placeholder="Price" value="${escapeHtml(variant.price || 0)}">
      <button class="icon-button" type="button">X</button>
    `;
    row.querySelector("button").addEventListener("click", function () {
      row.remove();
    });
    container.appendChild(row);
  }

  function collectVariants(container) {
    return Array.prototype.slice.call(container.querySelectorAll(".variant-row")).map(function (row) {
      return {
        title: row.querySelector("[name=variant-title]").value,
        price: row.querySelector("[name=variant-price]").value
      };
    }).filter(function (variant) {
      return variant.title.trim();
    });
  }

  function openCategoryModal(category) {
    var item = category || { name: "", accent: "#ff6f86", visual: "", isActive: true };
    openModal({
      title: category ? "Edit category" : "New category",
      body: `
        <form id="category-form" class="form-grid">
          <div class="field">
            <label for="category-name">Name</label>
            <input id="category-name" class="text-input" name="name" value="${escapeHtml(item.name)}" required>
          </div>
          <div class="field">
            <label for="category-visual">Visual code</label>
            <input id="category-visual" class="text-input" name="visual" maxlength="2" value="${escapeHtml(item.visual)}" placeholder="CT">
          </div>
          <div class="field">
            <label for="category-accent">Accent color</label>
            <input id="category-accent" class="text-input" type="color" name="accent" value="${escapeHtml(item.accent)}">
          </div>
          <div class="field switch-field">
            <label class="switch">
              <input type="checkbox" name="isActive" ${item.isActive ? "checked" : ""}>
              <span class="switch-track"></span>
              <span class="switch-thumb"></span>
            </label>
            <span>Active in POS</span>
          </div>
        </form>
      `,
      footer: `<div class="form-actions"><button class="secondary-button" data-close="modal">Cancel</button><button class="primary-button" type="submit" form="category-form">Save</button></div>`
    });

    document.getElementById("category-form").addEventListener("submit", async function (event) {
      event.preventDefault();
      var form = event.currentTarget;
      var payload = serializeForm(form);
      payload.isActive = form.querySelector("[name=isActive]").checked;

      if (category) {
        await services.catalogService.updateCategory(category.id, payload);
      } else {
        await services.catalogService.createCategory(payload);
      }

      closeModal();
      showToast(category ? "Category updated." : "Category added.");
      renderAdminPage("categories");
    });
  }

  async function openProductModal(product) {
    var item = product || {
      name: "",
      barcode: "",
      categoryId: "",
      visual: "",
      accent: "#ff6f86",
      isActive: true,
      variants: [{ title: "Regular", price: 0 }]
    };
    var categories = await services.catalogService.listCategories(true);

    openModal({
      title: product ? "Edit product" : "New product",
      wide: true,
      body: `
        <form id="product-form" class="form-grid">
          <div class="field">
            <label for="product-name">Name</label>
            <input id="product-name" class="text-input" name="name" value="${escapeHtml(item.name)}" required>
          </div>
          <div class="field">
            <label for="product-barcode">Barcode</label>
            <input id="product-barcode" class="text-input" name="barcode" value="${escapeHtml(item.barcode)}">
          </div>
          <div class="field">
            <label for="product-category">Category</label>
            <select id="product-category" class="select-input" name="categoryId" required>
              <option value="">Select category</option>
              ${categories.map(function (category) {
                return `<option value="${category.id}" ${Number(item.categoryId) === category.id ? "selected" : ""}>${escapeHtml(category.name)}</option>`;
              }).join("")}
            </select>
          </div>
          <div class="field">
            <label for="product-visual">Visual code</label>
            <input id="product-visual" class="text-input" name="visual" maxlength="2" value="${escapeHtml(item.visual)}" placeholder="PD">
          </div>
          <div class="field">
            <label for="product-accent">Accent color</label>
            <input id="product-accent" class="text-input" type="color" name="accent" value="${escapeHtml(item.accent)}">
          </div>
          <div class="field switch-field">
            <label class="switch">
              <input type="checkbox" name="isActive" ${item.isActive ? "checked" : ""}>
              <span class="switch-track"></span>
              <span class="switch-thumb"></span>
            </label>
            <span>Visible in POS</span>
          </div>
          <div class="field is-full">
            <div class="section-header">
              <div>
                <h3 class="section-title">Variants and prices</h3>
                <p class="section-copy">Use one row for single-size items, multiple rows for pizzas or drinks.</p>
              </div>
              <button class="ghost-button" type="button" id="add-variant">Add Variant</button>
            </div>
            <div id="variant-list" class="variant-list"></div>
          </div>
        </form>
      `,
      footer: `<div class="form-actions"><button class="secondary-button" data-close="modal">Cancel</button><button class="primary-button" type="submit" form="product-form">Save</button></div>`
    });

    var variantList = document.getElementById("variant-list");
    renderVariantRows(variantList, item.variants);
    document.getElementById("add-variant").addEventListener("click", function () {
      appendVariantRow(variantList, { title: "", price: 0 });
    });

    document.getElementById("product-form").addEventListener("submit", async function (event) {
      event.preventDefault();
      var form = event.currentTarget;
      var payload = serializeForm(form);
      payload.isActive = form.querySelector("[name=isActive]").checked;
      payload.variants = collectVariants(variantList);

      if (!payload.variants.length) {
        showToast("Add at least one size or variant.", true);
        return;
      }

      if (product) {
        await services.catalogService.updateProduct(product.id, payload);
      } else {
        await services.catalogService.createProduct(payload);
      }

      closeModal();
      showToast(product ? "Product updated." : "Product added.");
      renderAdminPage("products");
    });
  }

  function openTableModal(table) {
    var item = table || { name: "", zone: "Main Hall", seats: 4 };
    openModal({
      title: table ? "Edit table" : "New table",
      body: `
        <form id="table-form" class="form-grid">
          <div class="field">
            <label for="table-name">Table name</label>
            <input id="table-name" class="text-input" name="name" value="${escapeHtml(item.name)}" required>
          </div>
          <div class="field">
            <label for="table-zone">Zone</label>
            <input id="table-zone" class="text-input" name="zone" value="${escapeHtml(item.zone)}" required>
          </div>
          <div class="field">
            <label for="table-seats">Seats</label>
            <input id="table-seats" class="text-input" type="number" min="1" name="seats" value="${escapeHtml(item.seats)}" required>
          </div>
        </form>
      `,
      footer: `<div class="form-actions"><button class="secondary-button" data-close="modal">Cancel</button><button class="primary-button" type="submit" form="table-form">Save</button></div>`
    });

    document.getElementById("table-form").addEventListener("submit", async function (event) {
      event.preventDefault();
      var payload = serializeForm(event.currentTarget);
      if (table) {
        await services.tableService.updateTable(table.id, payload);
      } else {
        await services.tableService.createTable(payload);
      }
      closeModal();
      showToast(table ? "Table updated." : "Table added.");
      renderAdminPage("tables");
    });
  }

  async function openStaffModal(member) {
    var staffTypes = await services.staffService.listTypes();
    var item = member || { name: "", staffTypeId: "", phone: "", address: "", isActive: true };
    openModal({
      title: member ? "Edit staff" : "New staff",
      body: `
        <form id="staff-form" class="form-grid">
          <div class="field">
            <label for="staff-name">Name</label>
            <input id="staff-name" class="text-input" name="name" value="${escapeHtml(item.name)}" required>
          </div>
          <div class="field">
            <label for="staff-type">Type</label>
            <select id="staff-type" class="select-input" name="staffTypeId" required>
              <option value="">Select type</option>
              ${staffTypes.map(function (type) {
                return `<option value="${type.id}" ${Number(item.staffTypeId) === type.id ? "selected" : ""}>${escapeHtml(type.name)}</option>`;
              }).join("")}
            </select>
          </div>
          <div class="field">
            <label for="staff-phone">Phone</label>
            <input id="staff-phone" class="text-input" name="phone" value="${escapeHtml(item.phone)}">
          </div>
          <div class="field switch-field">
            <label class="switch">
              <input type="checkbox" name="isActive" ${item.isActive ? "checked" : ""}>
              <span class="switch-track"></span>
              <span class="switch-thumb"></span>
            </label>
            <span>Available in roster</span>
          </div>
          <div class="field is-full">
            <label for="staff-address">Address</label>
            <textarea id="staff-address" class="textarea-input" name="address">${escapeHtml(item.address)}</textarea>
          </div>
        </form>
      `,
      footer: `<div class="form-actions"><button class="secondary-button" data-close="modal">Cancel</button><button class="primary-button" type="submit" form="staff-form">Save</button></div>`
    });

    document.getElementById("staff-form").addEventListener("submit", async function (event) {
      event.preventDefault();
      var form = event.currentTarget;
      var payload = serializeForm(form);
      payload.isActive = form.querySelector("[name=isActive]").checked;
      if (member) {
        await services.staffService.updateStaff(member.id, payload);
      } else {
        await services.staffService.createStaff(payload);
      }
      closeModal();
      showToast(member ? "Staff updated." : "Staff added.");
      renderAdminPage("staff");
    });
  }

  function openStaffTypeModal(type) {
    var item = type || { name: "", isActive: true };
    openModal({
      title: type ? "Edit staff type" : "New staff type",
      body: `
        <form id="staff-type-form" class="form-grid">
          <div class="field">
            <label for="staff-type-name">Type name</label>
            <input id="staff-type-name" class="text-input" name="name" value="${escapeHtml(item.name)}" required>
          </div>
          <div class="field switch-field">
            <label class="switch">
              <input type="checkbox" name="isActive" ${item.isActive ? "checked" : ""}>
              <span class="switch-track"></span>
              <span class="switch-thumb"></span>
            </label>
            <span>Active type</span>
          </div>
        </form>
      `,
      footer: `<div class="form-actions"><button class="secondary-button" data-close="modal">Cancel</button><button class="primary-button" type="submit" form="staff-type-form">Save</button></div>`
    });

    document.getElementById("staff-type-form").addEventListener("submit", async function (event) {
      event.preventDefault();
      var form = event.currentTarget;
      var payload = serializeForm(form);
      payload.isActive = form.querySelector("[name=isActive]").checked;
      if (type) {
        await services.staffService.updateType(type.id, payload);
      } else {
        await services.staffService.createType(payload);
      }
      closeModal();
      showToast(type ? "Staff type updated." : "Staff type added.");
      renderAdminPage("staff");
    });
  }

  function openConfirmPrintModal(order) {
    openModal({
      title: `Print KOT #${order.billNo}`,
      body: `
        <div class="report-list">
          <p class="muted-line">This is a frontend preview of the kitchen ticket. Real printer integration will come in the Django phase.</p>
          <p><strong>Type:</strong> ${orderTypeLabel(order.orderType)}</p>
          <p><strong>Table:</strong> ${escapeHtml(order.tableName)}</p>
          <p><strong>Waiter:</strong> ${escapeHtml(order.waiterName)}</p>
          <div class="ticket-lines">
            ${order.items.map(function (item) {
              return `<div class="ticket-line"><span><strong>${escapeHtml(item.title)}</strong> ${escapeHtml(item.variantTitle)}</span><span>x${item.qty}</span></div>`;
            }).join("")}
          </div>
        </div>
      `,
      footer: `<div class="form-actions"><button class="secondary-button" data-close="modal">Close</button><button id="confirm-print-ticket" class="primary-button">Print Preview</button></div>`
    });

    document.getElementById("confirm-print-ticket").addEventListener("click", function () {
      closeModal();
      showToast("Print preview generated for kitchen team.");
    });
  }

  async function renderPosPage() {
    var catalog = await services.catalogService.getProductCatalogForPos();
    var draft = await services.orderService.getDraft();
    var tables = await services.tableService.listTables();
    var waiters = await services.staffService.listWaiters();

    if (!uiState.posCategoryId && catalog.categories.length) {
      uiState.posCategoryId = catalog.categories[0].id;
    }

    var filteredProducts = catalog.products.filter(function (product) {
      var matchesCategory = !uiState.posCategoryId || product.categoryId === Number(uiState.posCategoryId);
      var matchesQuery = !uiState.posSearch || searchable([product.name, product.categoryName]).includes(uiState.posSearch.toLowerCase());
      return matchesCategory && matchesQuery;
    });

    var selectedTable = tables.find(function (table) { return table.id === Number(draft.tableId); });
    var selectedWaiter = waiters.find(function (waiter) { return waiter.id === Number(draft.waiterId); });
    var total = sumLineItems(draft.items);

    root.innerHTML = `
      <div class="pos-page">
        <div class="pos-shell">
          <header class="pos-topbar">
            <div>
              <span class="touch-badge" style="background:rgba(255,255,255,0.12);color:#fff;">Touch POS</span>
              <h1 class="pos-title">Restaurant POS</h1>
            </div>
            <div class="pos-toolbar">
              <button class="toolbar-button" data-action="new-draft">New</button>
              <button class="toolbar-button" data-action="hold-draft">Hold</button>
              <button class="toolbar-button" data-action="open-bills">Bill List</button>
              <button class="toolbar-button is-primary" data-action="send-kot">KOT</button>
              <button class="toolbar-button ${draft.orderType === "Delivery" ? "is-active" : ""}" data-action="set-order-type" data-type="Delivery">Delivery</button>
              <button class="toolbar-button ${draft.orderType === "TakeAway" ? "is-active" : ""}" data-action="set-order-type" data-type="TakeAway">Take Away</button>
              <button class="toolbar-button ${draft.orderType === "DineIn" ? "is-active" : ""}" data-action="set-order-type" data-type="DineIn">Din In</button>
              <a class="toolbar-button" href="./dashboard.html">Back Office</a>
            </div>
          </header>
          <div class="pos-layout">
            <aside class="pos-panel">
              <div class="section-header">
                <div>
                  <h3 class="section-title">Categories</h3>
                  <p class="section-copy">Tap a menu group to narrow the product grid.</p>
                </div>
              </div>
              <div class="category-rail">
                <button class="category-chip ${!uiState.posCategoryId ? "is-active" : ""}" data-action="filter-category" data-category="">All Categories</button>
                ${catalog.categories.map(function (category) {
                  return `<button class="category-chip ${Number(uiState.posCategoryId) === category.id ? "is-active" : ""}" data-action="filter-category" data-category="${category.id}">${escapeHtml(category.name)}</button>`;
                }).join("")}
              </div>
            </aside>
            <section class="pos-panel">
              <div class="toolbar">
                <div>
                  <h3 class="section-title">Menu</h3>
                  <p class="section-copy">Tap once to add. Multi-size items ask for a variant before they enter the cart.</p>
                </div>
                <input id="pos-search" class="search-input" type="search" value="${escapeHtml(uiState.posSearch)}" placeholder="Search products">
              </div>
              <div class="product-grid">
                ${filteredProducts.map(function (product) {
                  return `
                    <button class="product-card" data-action="select-product" data-id="${product.id}">
                      <div class="product-visual" style="background:linear-gradient(135deg, ${product.accent}, ${product.categoryAccent || product.accent});">${escapeHtml(product.visual)}</div>
                      <div class="product-meta">
                        <strong>${escapeHtml(product.name)}</strong>
                        <span class="muted-line">${escapeHtml(product.categoryName)}</span>
                        <span class="surface-pill">${product.variants.length > 1 ? product.variants.length + " sizes" : formatMoney(product.variants[0].price)}</span>
                      </div>
                    </button>
                  `;
                }).join("") || `<div class="empty-state" style="grid-column:1/-1;"><span class="mini-icon">PD</span><strong>No products match</strong><p>Try another category or clear the search.</p></div>`}
              </div>
            </section>
            <aside class="cart-panel">
              <div class="section-header">
                <div>
                  <h3 class="section-title">Current order</h3>
                  <p class="section-copy">${orderTypeLabel(draft.orderType)} ${selectedTable ? "/ " + escapeHtml(selectedTable.name) : ""} ${selectedWaiter ? "/ " + escapeHtml(selectedWaiter.name) : ""}</p>
                </div>
                <span class="status-pill ${statusClass(draft.orderType === "DineIn" && selectedTable ? "Occupied" : "Available")}">${draft.orderType === "DineIn" ? "Table service" : "Counter flow"}</span>
              </div>
              <div class="button-row">
                <button class="chip-button" data-action="select-table">Select Table</button>
                <button class="chip-button" data-action="select-waiter">Select Waiter</button>
              </div>
              <div class="cart-items">
                ${draft.items.length ? draft.items.map(function (item) {
                  return `
                    <article class="cart-item">
                      <div class="cart-item-row">
                        <div>
                          <strong>${escapeHtml(item.title)}</strong>
                          <div class="muted-line">${escapeHtml(item.variantTitle)}</div>
                        </div>
                        <button class="icon-button" data-action="remove-item" data-line="${item.lineId}">Remove</button>
                      </div>
                      <div class="cart-item-row">
                        <div class="qty-controls">
                          <button class="qty-button" data-action="change-qty" data-line="${item.lineId}" data-delta="-1">-</button>
                          <strong>${item.qty}</strong>
                          <button class="qty-button" data-action="change-qty" data-line="${item.lineId}" data-delta="1">+</button>
                        </div>
                        <strong>${formatMoney(item.qty * item.unitPrice)}</strong>
                      </div>
                    </article>
                  `;
                }).join("") : `<div class="empty-state"><span class="mini-icon">KT</span><strong>No items yet</strong><p>Tap products to start an order.</p></div>`}
              </div>
              <div class="cart-summary">
                <div class="summary-row"><span>Items</span><strong>${draft.items.reduce(function (count, item) { return count + item.qty; }, 0)}</strong></div>
                <div class="summary-row"><span>Subtotal</span><strong>${formatMoney(total)}</strong></div>
                <div class="summary-row"><span>Service mode</span><strong>${orderTypeLabel(draft.orderType)}</strong></div>
              </div>
              <div class="cart-footer-actions">
                <button class="cart-action" data-action="checkout-placeholder">Fast Cash</button>
                <button class="cart-action" data-action="checkout-placeholder">Check Out</button>
                <button class="cart-action is-primary" data-action="send-kot">Send KOT</button>
              </div>
            </aside>
          </div>
        </div>
      </div>
    `;

    bindPosPage(catalog, draft, tables, waiters);
  }

  function openChoiceModal(title, subtitle, cardsHtml) {
    openModal({
      title: title,
      subtitle: subtitle,
      body: `<div class="choice-grid">${cardsHtml}</div>`
    });
  }

  async function openVariantModal(product) {
    openChoiceModal(
      `Select size for ${product.name}`,
      "Choose the price point to add this item to the cart.",
      product.variants.map(function (variant) {
        return `
          <button class="choice-card" data-action="choose-variant" data-product="${product.id}" data-variant="${variant.id}">
            <div class="product-visual" style="background:linear-gradient(135deg, ${product.accent}, ${product.categoryAccent || product.accent}); min-height:100px;">${escapeHtml(product.visual)}</div>
            <strong>${escapeHtml(variant.title)}</strong>
            <span class="surface-pill">${formatMoney(variant.price)}</span>
          </button>
        `;
      }).join("")
    );

    Array.prototype.slice.call(document.querySelectorAll('[data-action="choose-variant"]')).forEach(function (button) {
      button.addEventListener("click", async function () {
        await services.orderService.addItem(Number(button.dataset.product), button.dataset.variant);
        closeModal();
        showToast("Item added to order.");
        renderPosPage();
      });
    });
  }

  async function openTableSelectModal() {
    var tables = await services.tableService.listTables();
    openChoiceModal(
      "Select table",
      "Occupied tables can be reopened to continue an existing dine-in bill.",
      tables.map(function (table) {
        return `
          <button class="choice-card ${table.status === "Occupied" ? "is-occupied" : ""}" data-action="choose-table" data-id="${table.id}">
            <strong>${escapeHtml(table.name)}</strong>
            <span class="status-pill ${statusClass(table.status)}">${table.status}</span>
            <span class="muted-line">${table.currentOrder ? "Bill #" + table.currentOrder.billNo : table.zone + " / " + table.seats + " seats"}</span>
          </button>
        `;
      }).join("")
    );

    Array.prototype.slice.call(document.querySelectorAll('[data-action="choose-table"]')).forEach(function (button) {
      button.addEventListener("click", async function () {
        var result = await services.orderService.selectTable(Number(button.dataset.id));
        closeModal();
        showToast(result.loadedExisting ? "Loaded current bill for that table." : "Table selected for dine-in.");
        renderPosPage();
      });
    });
  }

  async function openWaiterSelectModal() {
    var waiters = await services.staffService.listWaiters();
    openChoiceModal(
      "Select waiter",
      "Waiter assignment is required before sending a dine-in KOT.",
      waiters.map(function (waiter) {
        return `
          <button class="choice-card" data-action="choose-waiter" data-id="${waiter.id}">
            <strong>${escapeHtml(waiter.name)}</strong>
            <span class="surface-pill">Waiter</span>
            <span class="muted-line">${escapeHtml(waiter.phone)}</span>
          </button>
        `;
      }).join("") || `<div class="empty-state"><span class="mini-icon">SF</span><strong>No waiters found</strong><p>Add waiter records in Staff first.</p></div>`
    );

    Array.prototype.slice.call(document.querySelectorAll('[data-action="choose-waiter"]')).forEach(function (button) {
      button.addEventListener("click", async function () {
        await services.orderService.selectWaiter(Number(button.dataset.id));
        closeModal();
        showToast("Waiter assigned.");
        renderPosPage();
      });
    });
  }

  async function openBillListModal() {
    var bills = await services.orderService.listBills();
    openModal({
      title: "Bill list",
      wide: true,
      subtitle: "Kitchen-complete bills can be marked paid from this prototype modal.",
      body: `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Bill</th>
                <th>Type</th>
                <th>Table</th>
                <th>Waiter</th>
                <th>Status</th>
                <th>Total</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${bills.map(function (bill) {
                return `
                  <tr>
                    <td>#${bill.billNo}</td>
                    <td>${orderTypeLabel(bill.orderType)}</td>
                    <td>${escapeHtml(bill.tableName)}</td>
                    <td>${escapeHtml(bill.waiterName)}</td>
                    <td><span class="status-pill ${statusClass(bill.status)}">${bill.statusLabel}</span></td>
                    <td>${formatMoney(bill.total)}</td>
                    <td>
                      ${bill.status === "KitchenComplete" ? `<button class="small-button is-accent" data-action="mark-paid" data-id="${bill.id}">Mark Paid</button>` : `<span class="surface-pill">${bill.status === "Paid" ? "Closed" : "Pending"}</span>`}
                    </td>
                  </tr>
                `;
              }).join("")}
            </tbody>
          </table>
        </div>
      `
    });

    Array.prototype.slice.call(document.querySelectorAll('[data-action="mark-paid"]')).forEach(function (button) {
      button.addEventListener("click", async function () {
        await services.orderService.markPaid(Number(button.dataset.id));
        closeModal();
        showToast("Bill marked paid.");
        renderPosPage();
      });
    });
  }

  function bindPosPage(catalog) {
    var search = document.getElementById("pos-search");
    if (search) {
      search.addEventListener("input", function () {
        uiState.posSearch = search.value;
        renderPosPage();
      });
    }

    root.addEventListener("click", async function handlePosClick(event) {
      var action = event.target.closest("[data-action]");
      if (!action) {
        return;
      }

      var actionName = action.dataset.action;
      if (actionName === "filter-category") {
        uiState.posCategoryId = action.dataset.category || null;
        renderPosPage();
      }

      if (actionName === "set-order-type") {
        await services.orderService.setOrderType(action.dataset.type);
        if (action.dataset.type === "DineIn") {
          showToast("Select a table and waiter for dine-in service.");
        }
        renderPosPage();
      }

      if (actionName === "select-product") {
        var product = catalog.products.find(function (item) { return item.id === Number(action.dataset.id); });
        if (product.variants.length > 1) {
          openVariantModal(product);
          return;
        }
        await services.orderService.addItem(product.id, product.variants[0].id);
        showToast(product.name + " added to cart.");
        renderPosPage();
      }

      if (actionName === "change-qty") {
        await services.orderService.updateItemQty(action.dataset.line, Number(action.dataset.delta));
        renderPosPage();
      }

      if (actionName === "remove-item") {
        await services.orderService.removeItem(action.dataset.line);
        renderPosPage();
      }

      if (actionName === "new-draft") {
        await services.orderService.clearDraft();
        showToast("Started a new order.");
        renderPosPage();
      }

      if (actionName === "hold-draft") {
        showToast("Hold is noted for Django phase checkout flow.");
      }

      if (actionName === "select-table") {
        openTableSelectModal();
      }

      if (actionName === "select-waiter") {
        openWaiterSelectModal();
      }

      if (actionName === "open-bills") {
        openBillListModal();
      }

      if (actionName === "send-kot") {
        try {
          var order = await services.orderService.submitKOT();
          showToast("KOT sent successfully for bill #" + order.billNo + ".");
          renderPosPage();
        } catch (error) {
          showToast(error.message, true);
        }
      }

      if (actionName === "checkout-placeholder") {
        showToast("Checkout and payment UI will be expanded in the Django phase.");
      }
    });


  }

  document.addEventListener("DOMContentLoaded", init);
})();






