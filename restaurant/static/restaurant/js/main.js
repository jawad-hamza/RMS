(function () {
  var services = window.RMSServices;
  var root = document.getElementById("app");
  var uiState = {
    posCategoryId: null,
    posSearch: "",
    billFilter: "All"
  };

  var kitchenQueueWatcher = null;
  var kitchenQueueSignature = "";
  var kitchenKnownOrderIds = [];
  var kitchenKnownOrderTokens = {};

  var adminNavItems = [
    { page: "dashboard", href: "/dashboard/", label: "Dashboard", icon: "DB" },
    { page: "categories", href: "/categories/", label: "Categories", icon: "CT" },
    { page: "products", href: "/products/", label: "Products", icon: "PD" },
    { page: "tables", href: "/tables/", label: "Tables", icon: "TB" },
    { page: "staff", href: "/staff/", label: "Staff", icon: "SF" },
    { page: "kitchen", href: "/kitchen/", label: "Kitchen", icon: "KT" },
    { page: "reports", href: "/reports/", label: "Reports", icon: "RP" },
    { page: "settings", href: "/settings/", label: "Settings", icon: "ST" },
    { page: "pos", href: "/pos/", label: "POS", icon: "PS" }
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

  function queueSignature(queue) {
    return (queue || []).map(function (order) {
      return [order.id, order.updatedAt || "", order.status].join(":");
    }).sort().join("|");
  }

  function queueOrderIds(queue) {
    return (queue || []).map(function (order) {
      return Number(order.id);
    }).sort(function (left, right) {
      return left - right;
    });
  }

  function queueOrderTokens(queue) {
    return (queue || []).reduce(function (tokens, order) {
      tokens[String(order.id)] = [order.updatedAt || "", order.status, (order.items || []).length].join(":");
      return tokens;
    }, {});
  }

  function stopKitchenQueueWatcher() {
    if (kitchenQueueWatcher) {
      window.clearInterval(kitchenQueueWatcher);
      kitchenQueueWatcher = null;
    }
  }

  function ensureKitchenAudioContext() {
    var AudioContextCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextCtor) {
      return null;
    }

    try {
      if (!window.__rmsKitchenAudioContext) {
        window.__rmsKitchenAudioContext = new AudioContextCtor();
      }
      return window.__rmsKitchenAudioContext;
    } catch (error) {
      return null;
    }
  }

  function primeKitchenAlertAudio() {
    var context = ensureKitchenAudioContext();
    if (!context) {
      return;
    }

    if (!window.__rmsKitchenAudioPrimed) {
      window.__rmsKitchenAudioPrimed = true;
      ["pointerdown", "touchstart", "keydown"].forEach(function (eventName) {
        document.addEventListener(eventName, function () {
          var nextContext = ensureKitchenAudioContext();
          if (nextContext && nextContext.state === "suspended") {
            nextContext.resume().catch(function () {
              return null;
            });
          }
        }, { once: true });
      });
    }

    if (context.state === "suspended") {
      context.resume().catch(function () {
        return null;
      });
    }
  }

  function playKitchenAlertBeep() {
    var context = ensureKitchenAudioContext();
    if (!context) {
      return;
    }

    try {
      if (context.state === "suspended") {
        context.resume().catch(function () {
          return null;
        });
      }

      [0, 0.22].forEach(function (offset) {
        var oscillator = context.createOscillator();
        var gain = context.createGain();
        oscillator.type = "square";
        oscillator.frequency.value = 880;
        gain.gain.setValueAtTime(0.001, context.currentTime + offset);
        gain.gain.exponentialRampToValueAtTime(0.12, context.currentTime + offset + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + offset + 0.17);
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.start(context.currentTime + offset);
        oscillator.stop(context.currentTime + offset + 0.19);
      });
    } catch (error) {
      return;
    }
  }
  function startKitchenQueueWatcher(initialQueue) {
    stopKitchenQueueWatcher();
    kitchenKnownOrderIds = queueOrderIds(initialQueue);
    kitchenKnownOrderTokens = queueOrderTokens(initialQueue);
    kitchenQueueSignature = queueSignature(initialQueue);

    kitchenQueueWatcher = window.setInterval(async function () {
      if (document.body.dataset.page !== "kitchen") {
        stopKitchenQueueWatcher();
        return;
      }

      try {
        var queue = await services.kitchenService.listQueue();
        var nextSignature = queueSignature(queue);
        if (nextSignature === kitchenQueueSignature) {
          return;
        }

        var nextIds = queueOrderIds(queue);
        var nextTokens = queueOrderTokens(queue);
        var changedOrders = queue.filter(function (order) {
          var key = String(order.id);
          return kitchenKnownOrderTokens[key] !== nextTokens[key];
        });

        kitchenKnownOrderIds = nextIds;
        kitchenKnownOrderTokens = nextTokens;
        kitchenQueueSignature = nextSignature;

        if (changedOrders.length) {
          playKitchenAlertBeep();
          showToast(changedOrders.length === 1 ? "Kitchen queue updated: Bill #" + changedOrders[0].billNo + "." : changedOrders.length + " kitchen tickets updated.");
        }

        renderAdminPage("kitchen");
      } catch (error) {
        return;
      }
    }, 5000);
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
    if (status === "Cancelled") {
      return "is-danger";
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

  function productMediaBadge(product) {
    if (product.imageUrl) {
      return `<span class="product-thumb" style="background:${product.accent};"><img src="${escapeHtml(product.imageUrl)}" alt="${escapeHtml(product.name)}" loading="lazy"></span>`;
    }
    return accentBlock(product.accent, product.visual);
  }

  function productVisualMarkup(product, compact) {
    var classes = compact ? "product-visual is-compact" : "product-visual";
    if (product.imageUrl) {
      return `<div class="${classes} has-image" style="background:linear-gradient(135deg, ${product.accent}, ${product.categoryAccent || product.accent});"><img class="product-photo" src="${escapeHtml(product.imageUrl)}" alt="${escapeHtml(product.name)}" loading="lazy"></div>`;
    }
    return `<div class="${classes}" style="background:linear-gradient(135deg, ${product.accent}, ${product.categoryAccent || product.accent});">${escapeHtml(product.visual)}</div>`;
  }

  function actionIcon(iconName) {
    if (iconName === "edit") {
      return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l4.2-1 9.6-9.6-3.2-3.2L5 15.8 4 20z"></path><path d="M13.8 5.2l3.2 3.2"></path></svg>';
    }
    if (iconName === "paid") {
      return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4 4L19 7"></path></svg>';
    }
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 8l8 8"></path><path d="M16 8l-8 8"></path></svg>';
  }

  function billActionMarkup(bill) {
    if (bill.status === "Paid" || bill.status === "Cancelled") {
      return '<span class="surface-pill">Closed</span>';
    }

    var actions = [
      `<button class="action-icon-button" data-action="edit-bill" data-id="${bill.id}" data-bill="${bill.billNo}" aria-label="Edit bill #${bill.billNo}" title="Edit bill">${actionIcon("edit")}</button>`
    ];

    if (bill.status === "KitchenComplete") {
      actions.push(`<button class="action-icon-button is-success" data-action="mark-paid" data-id="${bill.id}" aria-label="Mark bill #${bill.billNo} paid" title="Mark paid">${actionIcon("paid")}</button>`);
    }

    actions.push(`<button class="action-icon-button is-danger" data-action="cancel-bill" data-id="${bill.id}" data-bill="${bill.billNo}" aria-label="Cancel bill #${bill.billNo}" title="Cancel bill">${actionIcon("cancel")}</button>`);
    return `<div class="row-actions row-actions--icons">${actions.join("")}</div>`;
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

  function setRootClickHandler(handler) {
    root.onclick = handler || null;
  }

  function updatePosCategoryButtons() {
    Array.prototype.slice.call(root.querySelectorAll('[data-action="filter-category"]')).forEach(function (button) {
      var categoryValue = String(button.dataset.category || "");
      var activeValue = String(uiState.posCategoryId || "");
      button.classList.toggle("is-active", categoryValue === activeValue);
    });
  }

  function applyPosCatalogFilters() {
    var cards = Array.prototype.slice.call(root.querySelectorAll("[data-pos-product]"));
    var emptyState = root.querySelector("[data-empty-products]");
    var query = String(uiState.posSearch || "").trim().toLowerCase();
    var hasVisible = false;

    cards.forEach(function (card) {
      var matchesCategory = !uiState.posCategoryId || Number(card.dataset.categoryId) === Number(uiState.posCategoryId);
      var matchesQuery = !query || card.dataset.search.includes(query);
      var isVisible = matchesCategory && matchesQuery;
      card.classList.toggle("hidden", !isVisible);
      if (isVisible) {
        hasVisible = true;
      }
    });

    if (emptyState) {
      emptyState.classList.toggle("hidden", hasVisible);
    }
  }

  async function renderAdminPage(page) {
    stopKitchenQueueWatcher();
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
            <a class="primary-button" href="/pos/">Launch POS</a>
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
              <a class="ghost-button" href="/">Home</a>
              <a class="primary-button" href="/pos/">Open POS</a>
            </div>
          </header>
          <div class="panel-stack">${view.content}</div>
        </section>
      </div>
    `;

    setRootClickHandler(null);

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
              <a class="primary-button" href="/products/">Manage Menu</a>
              <a class="secondary-button" href="/pos/">Take Orders</a>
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
              ${quickLinkCard("Categories", "Add menu groups and keep the POS rail in sync.", "CT", "/categories/")}
              ${quickLinkCard("Products", "Manage products, barcodes, and size pricing.", "PD", "/products/")}
              ${quickLinkCard("Tables", "Track occupied tables and open dine-in bills.", "TB", "/tables/")}
              ${quickLinkCard("Staff", "Control waiter assignments and back-office staff.", "SF", "/staff/")}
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
            <a class="ghost-button" href="/reports/">Open reports</a>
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
        setRootClickHandler(handleCategoryClicks);
      }
    };
  }

  async function buildProductsView() {
    var products = await services.catalogService.listProducts(true);
    var categories = await services.catalogService.listCategories(true);

    return {
      title: "Products",
      subtitle: "Touch-friendly menu setup with barcode, product imagery, category, and size pricing support.",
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
                  <th>Media</th>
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
                      <td>${productMediaBadge(product)}</td>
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
        setRootClickHandler(handleProductClicks);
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
        setRootClickHandler(handleTableClicks);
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
        setRootClickHandler(handleStaffClicks);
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
                        <p>${orderTypeLabel(order.orderType)} / ${escapeHtml(orderDetailsLabel(order))}</p>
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
        primeKitchenAlertAudio();
        startKitchenQueueWatcher(queue);
        setRootClickHandler(handleKitchenClicks);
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
        setRootClickHandler(handleSettingsClicks);
      }
    };
  }

  async function handleCategoryClicks(event) {
    var action = event.target.closest("[data-action]");
    if (!action) {
      return;
    }

    var actionName = action.dataset.action;
    if (actionName === "add-category") {
      openCategoryModal();
      return;
    }

    var categories = await services.catalogService.listCategories(true);
    var category = categories.find(function (item) { return item.id === Number(action.dataset.id); });
    if (!category) {
      return;
    }

    if (actionName === "edit-category") {
      openCategoryModal(category);
      return;
    }

    if (actionName === "toggle-category") {
      await services.catalogService.toggleCategoryStatus(category.id);
      showToast("Category availability updated.");
      renderAdminPage("categories");
    }
  }

  async function handleProductClicks(event) {
    var action = event.target.closest("[data-action]");
    if (!action) {
      return;
    }

    var actionName = action.dataset.action;
    if (actionName === "add-product") {
      openProductModal();
      return;
    }

    var products = await services.catalogService.listProducts(true);
    var product = products.find(function (item) { return item.id === Number(action.dataset.id); });
    if (!product) {
      return;
    }

    if (actionName === "edit-product") {
      openProductModal(product);
      return;
    }

    if (actionName === "toggle-product") {
      await services.catalogService.toggleProductStatus(product.id);
      showToast("Product availability updated.");
      renderAdminPage("products");
    }
  }

  async function handleTableClicks(event) {
    var action = event.target.closest("[data-action]");
    if (!action) {
      return;
    }

    if (action.dataset.action === "add-table") {
      openTableModal();
      return;
    }

    if (action.dataset.action === "edit-table") {
      var tables = await services.tableService.listTables();
      var table = tables.find(function (item) { return item.id === Number(action.dataset.id); });
      if (table) {
        openTableModal(table);
      }
    }
  }

  async function handleStaffClicks(event) {
    var action = event.target.closest("[data-action]");
    if (!action) {
      return;
    }

    var actionName = action.dataset.action;
    if (actionName === "add-staff") {
      openStaffModal();
      return;
    }

    if (actionName === "add-staff-type") {
      openStaffTypeModal();
      return;
    }

    if (actionName === "edit-staff") {
      var staff = await services.staffService.listStaff();
      var member = staff.find(function (item) { return item.id === Number(action.dataset.id); });
      if (member) {
        openStaffModal(member);
      }
      return;
    }

    if (actionName === "edit-staff-type") {
      var staffTypes = await services.staffService.listTypes();
      var staffType = staffTypes.find(function (item) { return item.id === Number(action.dataset.id); });
      if (staffType) {
        openStaffTypeModal(staffType);
      }
    }
  }

  async function handleKitchenClicks(event) {
    var action = event.target.closest("[data-action]");
    if (!action) {
      return;
    }

    var orderId = Number(action.dataset.id);
    if (action.dataset.action === "print-kot") {
      var order = await services.kitchenService.printTicket(orderId);
      openConfirmPrintModal(order);
      return;
    }

    if (action.dataset.action === "complete-kot") {
      await services.kitchenService.markComplete(orderId);
      showToast("Kitchen ticket marked complete.");
      renderAdminPage("kitchen");
    }
  }

  async function handleSettingsClicks(event) {
    var action = event.target.closest("[data-action]");
    if (!action) {
      return;
    }

    if (action.dataset.action === "save-settings") {
      var form = document.getElementById("settings-form");
      await services.appService.updateSettings(serializeForm(form));
      showToast("Settings saved locally.");
      return;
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
      imageUrl: "",
      imageSourceUrl: "",
      uploadedImageUrl: "",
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
          <div class="field is-full">
            <label for="product-image-url">Product image URL</label>
            <input id="product-image-url" class="text-input" name="imageSourceUrl" value="${escapeHtml(item.imageSourceUrl || "")}" placeholder="https://... or data:image/svg+xml,...">
            <p class="muted-line">Used when no uploaded file is attached.</p>
          </div>
          <div class="field is-full">
            <label for="product-image-file">Upload image</label>
            <input id="product-image-file" class="text-input" type="file" name="imageFile" accept="image/*">
            <p class="muted-line">Uploading a file will override the image URL on POS cards.</p>
            ${item.uploadedImageUrl ? `<label class="checkbox-line"><input type="checkbox" name="clearImageFile"> Remove current uploaded image</label><p class="muted-line">Current upload is active for this product.</p>` : ""}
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
      payload.imageFile = form.querySelector("[name=imageFile]").files[0] || null;
      payload.clearImageFile = Boolean(form.querySelector("[name=clearImageFile]") && form.querySelector("[name=clearImageFile]").checked);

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

  function orderDetailsLabel(order) {
    if (order.orderType === "DineIn") {
      return [order.tableName, order.waiterName].filter(function (value) {
        return value && value !== "-";
      }).join(" / ") || "Table details pending";
    }
    if (order.orderType === "Delivery") {
      return [order.deliveryLocation, order.riderName].filter(function (value) {
        return value && value !== "-";
      }).join(" / ") || "Delivery details pending";
    }
    return "Counter pickup";
  }

  function openConfirmPrintModal(order) {
    var detailsMarkup = order.orderType === "DineIn"
      ? `
        <p><strong>Table:</strong> ${escapeHtml(order.tableName)}</p>
        <p><strong>Waiter:</strong> ${escapeHtml(order.waiterName)}</p>
      `
      : order.orderType === "Delivery"
        ? `
          <p><strong>Location:</strong> ${escapeHtml(order.deliveryLocation)}</p>
          <p><strong>Rider:</strong> ${escapeHtml(order.riderName)}</p>
        `
        : `<p><strong>Pickup:</strong> Counter collection</p>`;

    openModal({
      title: `Print KOT #${order.billNo}`,
      body: `
        <div class="report-list">
          <p class="muted-line">This is a frontend preview of the kitchen ticket. Real printer integration will come in the Django phase.</p>
          <p><strong>Type:</strong> ${orderTypeLabel(order.orderType)}</p>
          ${detailsMarkup}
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
    var riders = await services.staffService.listRiders();

    if (uiState.posCategoryId && !catalog.categories.some(function (category) { return String(category.id) === String(uiState.posCategoryId); })) {
      uiState.posCategoryId = null;
    }

    var selectedTable = tables.find(function (table) { return table.id === Number(draft.tableId); });
    var selectedWaiter = waiters.find(function (waiter) { return waiter.id === Number(draft.waiterId); });
    var selectedRider = riders.find(function (rider) { return rider.id === Number(draft.riderId); });
    var selectedCategory = catalog.categories.find(function (category) { return String(category.id) === String(uiState.posCategoryId); });
    var total = sumLineItems(draft.items);
    var itemCount = draft.items.reduce(function (count, item) { return count + item.qty; }, 0);
    var isDineIn = draft.orderType === "DineIn";
    var isDelivery = draft.orderType === "Delivery";
    var canSubmitKOT = Boolean(
      draft.items.length && (
        isDineIn ? (selectedTable && selectedWaiter) :
        isDelivery ? (draft.deliveryLocation && selectedRider) :
        true
      )
    );

    var cartHeaderCopy = draft.billNo
      ? "Editing bill #" + draft.billNo + " / " + itemCount + " item(s) in cart"
      : itemCount
        ? itemCount + " item(s) in cart"
        : "Tap products to start a ticket.";

    var cartMetaLabel = draft.billNo ? "Bill #" + draft.billNo : itemCount ? "Live draft" : "New ticket";
    var menuCopy = selectedCategory
      ? "Showing " + selectedCategory.name + " items. Multi-size products ask for a variant before they enter the cart."
      : "Tap once to add. Multi-size items ask for a variant before they enter the cart.";

    var serviceDetailMarkup = "";

    if (isDineIn) {
      serviceDetailMarkup = `
        <div class="service-detail-grid">
          <button class="service-detail-card ${selectedTable ? "" : "is-empty"}" data-action="edit-service-details">
            <strong class="service-detail-card-value">${escapeHtml(selectedTable ? selectedTable.name : "Choose table")}</strong>
          </button>
          <button class="service-detail-card ${selectedWaiter ? "" : "is-empty"}" data-action="edit-service-details">
            <strong class="service-detail-card-value">${escapeHtml(selectedWaiter ? selectedWaiter.name : "Assign waiter")}</strong>
          </button>
        </div>
      `;
    } else if (isDelivery) {
      serviceDetailMarkup = `
        <div class="service-detail-grid">
          <button class="service-detail-card ${draft.deliveryLocation ? "" : "is-empty"}" data-action="edit-service-details">
            <strong class="service-detail-card-value">${escapeHtml(draft.deliveryLocation || "Add address")}</strong>
          </button>
          <button class="service-detail-card ${selectedRider ? "" : "is-empty"}" data-action="edit-service-details">
            <strong class="service-detail-card-value">${escapeHtml(selectedRider ? selectedRider.name : "Assign rider")}</strong>
          </button>
        </div>
      `;
    }

    var cartItemsMarkup = draft.items.length ? draft.items.map(function (item) {
      return `
        <article class="cart-item">
          <div class="cart-item-row">
            <div class="cart-item-copy">
              <strong>${escapeHtml(item.title)}</strong>
              <div class="muted-line">${escapeHtml(item.variantTitle)}</div>
            </div>
            <button class="icon-button" data-action="remove-item" data-line="${item.lineId}">Remove</button>
          </div>
          <div class="cart-item-row cart-item-row--footer">
            <div class="qty-controls">
              <button class="qty-button" data-action="change-qty" data-line="${item.lineId}" data-delta="-1">-</button>
              <strong>${item.qty}</strong>
              <button class="qty-button" data-action="change-qty" data-line="${item.lineId}" data-delta="1">+</button>
            </div>
            <strong>${formatMoney(item.qty * item.unitPrice)}</strong>
          </div>
        </article>
      `;
    }).join("") : `
      <div class="empty-state cart-empty-state">
        <span class="mini-icon">KT</span>
        <strong>No items yet</strong>
        <p>Tap products to build the order.</p>
      </div>
    `;

    root.innerHTML = `
      <div class="pos-page">
        <div class="pos-shell">
          <header class="pos-topbar">
            <div class="pos-brand">
              <span class="touch-badge pos-touch-badge">Touch POS</span>
            </div>
            <div class="pos-toolbar">
              <div class="pos-toolbar-row pos-toolbar-row--main">
                <button class="toolbar-button" data-action="new-order">New Order</button>
                <button class="toolbar-button" data-action="open-bills">Bill List</button>
                <button class="toolbar-button" data-action="open-kitchen-queue">Kitchen Queue</button>
                <button class="toolbar-button ${draft.orderType === "Delivery" ? "is-active" : ""}" data-action="set-order-type" data-type="Delivery">Delivery</button>
                <button class="toolbar-button ${draft.orderType === "TakeAway" ? "is-active" : ""}" data-action="set-order-type" data-type="TakeAway">Take Away</button>
                <button class="toolbar-button ${draft.orderType === "DineIn" ? "is-active" : ""}" data-action="set-order-type" data-type="DineIn">Dine In</button>
                <a class="toolbar-button" href="/dashboard/">Back Office</a>
              </div>
            </div>
          </header>
          <div class="pos-layout">
            <aside class="pos-panel pos-panel--categories">
              <div class="section-header section-header--compact">
                <div class="section-title-inline">
                  <h3 class="section-title">Categories</h3>
                  <span class="surface-pill">${catalog.categories.length}</span>
                </div>
              </div>
              <div class="category-rail">
                <button class="category-chip" data-action="filter-category" data-category="">All Categories</button>
                ${catalog.categories.map(function (category) {
                  return `<button class="category-chip" data-action="filter-category" data-category="${category.id}">${escapeHtml(category.name)}</button>`;
                }).join("")}
              </div>
            </aside>
            <section class="pos-panel pos-panel--menu">
              <div class="menu-toolbar">
                <div class="menu-toolbar-top">
                  <h3 class="section-title">Menu</h3>
                  <input id="pos-search" class="search-input search-input--pos" type="search" value="${escapeHtml(uiState.posSearch)}" placeholder="Search products">
                  <span class="surface-pill">${catalog.products.length} items</span>
                </div>
                <p class="section-copy section-copy--menu">${escapeHtml(menuCopy)}</p>
              </div>
              <div class="product-grid">
                ${catalog.products.map(function (product) {
                  return `
                    <button class="product-card" data-pos-product="true" data-search="${searchable([product.name, product.categoryName])}" data-category-id="${product.categoryId}" data-action="select-product" data-id="${product.id}">
                      ${productVisualMarkup(product)}
                      <div class="product-meta">
                        <strong>${escapeHtml(product.name)}</strong>
                        <span class="muted-line">${escapeHtml(product.categoryName)}</span>
                        <span class="surface-pill">${product.variants.length > 1 ? product.variants.length + " sizes" : formatMoney(product.variants[0].price)}</span>
                      </div>
                    </button>
                  `;
                }).join("")}
                <div class="empty-state hidden" data-empty-products style="grid-column:1/-1;">
                  <span class="mini-icon">PD</span>
                  <strong>No products match</strong>
                  <p>Try another category or clear the search.</p>
                </div>
              </div>
            </section>
            <aside class="cart-panel pos-panel--cart">
              <div class="cart-heading">
                <div>
                  <h3 class="section-title">Current order</h3>
                  <p class="section-copy">${cartHeaderCopy}</p>
                </div>
                <span class="surface-pill cart-meta-pill">${cartMetaLabel}</span>
              </div>
              <div class="cart-scroll-area">
                ${serviceDetailMarkup}
                <div class="cart-items">${cartItemsMarkup}</div>
              </div>
              <div class="cart-summary">
                <div class="summary-row"><span>Items</span><strong>${itemCount}</strong></div>
                <div class="summary-row"><span>Subtotal</span><strong>${formatMoney(total)}</strong></div>
                <div class="summary-row"><span>Service mode</span><strong>${orderTypeLabel(draft.orderType)}</strong></div>
              </div>
              <div class="cart-footer-actions">
                <button class="cart-action" data-action="checkout-placeholder" ${draft.items.length ? "" : "disabled"}>Fast Cash</button>
                <button class="cart-action" data-action="checkout-placeholder" ${draft.items.length ? "" : "disabled"}>Check Out</button>
                <button class="cart-action is-primary" data-action="send-kot" ${canSubmitKOT ? "" : "disabled"}>Send KOT</button>
              </div>
            </aside>
          </div>
        </div>
      </div>
    `;

    bindPosPage(catalog);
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
            ${productVisualMarkup(product, true)}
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

  async function openDineInDetailsModal(draft) {
    var tables = await services.tableService.listTables();
    var waiters = await services.staffService.listWaiters();
    openModal({
      title: "Dine-in details",
      subtitle: "Choose the table and waiter from one place. Selecting an occupied table reopens its current bill.",
      body: `
        <form id="dinein-details-form" class="form-grid">
          <div class="field is-full">
            <label for="service-table-id">Table</label>
            <select id="service-table-id" class="select-input" name="tableId" required>
              <option value="">Select a table</option>
              ${tables.map(function (table) {
                return `<option value="${table.id}" ${Number(draft.tableId) === table.id ? "selected" : ""}>${escapeHtml(table.name)}${table.currentOrder ? " - Open bill #" + table.currentOrder.billNo : " - " + escapeHtml(table.zone)}</option>`;
              }).join("")}
            </select>
          </div>
          <div class="field is-full">
            <label for="service-waiter-id">Waiter</label>
            <select id="service-waiter-id" class="select-input" name="waiterId" required>
              <option value="">Select a waiter</option>
              ${waiters.map(function (waiter) {
                return `<option value="${waiter.id}" ${Number(draft.waiterId) === waiter.id ? "selected" : ""}>${escapeHtml(waiter.name)}</option>`;
              }).join("")}
            </select>
          </div>
        </form>
      `,
      footer: `<div class="form-actions"><button class="secondary-button" data-close="modal">Cancel</button><button class="primary-button" type="submit" form="dinein-details-form">Save</button></div>`
    });

    document.getElementById("dinein-details-form").addEventListener("submit", async function (event) {
      event.preventDefault();
      var form = event.currentTarget;
      var result = await services.orderService.setDineInDetails({
        tableId: Number(form.tableId.value),
        waiterId: Number(form.waiterId.value)
      });
      closeModal();
      showToast(result.loadedExisting ? "Loaded current bill for that table." : "Dine-in details saved.");
      renderPosPage();
    });
  }

  async function openDeliveryDetailsModal(draft) {
    var riders = await services.staffService.listRiders();
    var hasRiders = Boolean(riders.length);
    openModal({
      title: "Delivery details",
      subtitle: "Assign the rider and delivery location before sending the order to the kitchen.",
      body: `
        <form id="delivery-details-form" class="form-grid">
          <div class="field is-full">
            <label for="delivery-location">Delivery location</label>
            <textarea id="delivery-location" class="textarea-input" name="deliveryLocation" placeholder="House, block, area, landmark" required>${escapeHtml(draft.deliveryLocation || "")}</textarea>
          </div>
          <div class="field is-full">
            <label for="delivery-rider-id">Rider</label>
            <select id="delivery-rider-id" class="select-input" name="riderId" ${hasRiders ? "required" : "disabled"}>
              <option value="">${hasRiders ? "Select a rider" : "No riders available"}</option>
              ${riders.map(function (rider) {
                return `<option value="${rider.id}" ${Number(draft.riderId) === rider.id ? "selected" : ""}>${escapeHtml(rider.name)}</option>`;
              }).join("")}
            </select>
            ${hasRiders ? "" : '<p class="muted-line">Add riders from Staff before using delivery orders.</p>'}
          </div>
        </form>
      `,
      footer: `<div class="form-actions"><button class="secondary-button" data-close="modal">Cancel</button><button class="primary-button" type="submit" form="delivery-details-form" ${hasRiders ? "" : "disabled"}>Save</button></div>`
    });

    document.getElementById("delivery-details-form").addEventListener("submit", async function (event) {
      event.preventDefault();
      var form = event.currentTarget;
      await services.orderService.setDeliveryDetails({
        deliveryLocation: form.deliveryLocation.value,
        riderId: Number(form.riderId.value)
      });
      closeModal();
      showToast("Delivery details saved.");
      renderPosPage();
    });
  }

  async function openKitchenQueueModal() {
    var queue = await services.kitchenService.listQueue();
    openModal({
      title: "Kitchen queue",
      wide: true,
      subtitle: "Orders that are already on the kitchen side from the POS.",
      body: queue.length ? `
        <div class="kitchen-grid">
          ${queue.map(function (order) {
            return `
              <article class="kitchen-card glass-panel">
                <div class="section-header">
                  <div>
                    <strong>Bill #${order.billNo}</strong>
                    <p>${orderTypeLabel(order.orderType)} / ${escapeHtml(orderDetailsLabel(order))}</p>
                  </div>
                  <span class="status-pill ${statusClass(order.status)}">${order.statusLabel}</span>
                </div>
                <div class="ticket-lines">
                  ${order.items.map(function (item) {
                    return `<div class="ticket-line"><span><strong>${escapeHtml(item.title)}</strong> ${escapeHtml(item.variantTitle)}</span><span>x${item.qty}</span></div>`;
                  }).join("")}
                </div>
              </article>
            `;
          }).join("")}
        </div>
      ` : `
        <div class="empty-state">
          <span class="mini-icon">KT</span>
          <strong>No active tickets</strong>
          <p>The queue will appear here after a KOT is sent.</p>
        </div>
      `,
      footer: `<div class="form-actions"><button class="secondary-button" data-close="modal">Close</button><a class="primary-button" href="/kitchen/">Open Kitchen Page</a></div>`
    });
  }

  function openCancelBillModal(bill) {
    openModal({
      title: `Cancel bill #${bill.billNo}`,
      subtitle: "A cancellation reason is required and will be saved in the order logs.",
      body: `
        <form id="cancel-bill-form" class="form-grid">
          <div class="field is-full">
            <label for="cancel-reason">Reason for cancellation</label>
            <textarea id="cancel-reason" class="textarea-input" name="reason" placeholder="Why is this bill being cancelled?" required></textarea>
          </div>
        </form>
      `,
      footer: `<div class="form-actions"><button class="secondary-button" data-close="modal">Back</button><button class="primary-button" type="submit" form="cancel-bill-form">Cancel Bill</button></div>`
    });

    document.getElementById("cancel-bill-form").addEventListener("submit", async function (event) {
      event.preventDefault();
      var form = event.currentTarget;
      var reason = form.reason.value.trim();
      if (!reason) {
        showToast("Enter a cancellation reason.", true);
        return;
      }

      try {
        await services.orderService.cancelOrder(bill.id, reason);
        closeModal();
        showToast("Bill #" + bill.billNo + " cancelled.");
        await renderPosPage();
        openBillListModal();
      } catch (error) {
        showToast(error.message, true);
      }
    });
  }

  async function openBillListModal() {
    var bills = await services.orderService.listBills();
    openModal({
      title: "Bill list",
      wide: true,
      subtitle: "Use the action icons to edit, settle, or cancel a bill. Cancellation reasons are saved in the order logs.",
      body: `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Bill</th>
                <th>Type</th>
                <th>Details</th>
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
                    <td>${escapeHtml(orderDetailsLabel(bill))}</td>
                    <td><span class="status-pill ${statusClass(bill.status)}">${bill.statusLabel}</span></td>
                    <td>${formatMoney(bill.total)}</td>
                    <td>
                      ${billActionMarkup(bill)}
                    </td>
                  </tr>
                `;
              }).join("")}
            </tbody>
          </table>
        </div>
      `
    });

    Array.prototype.slice.call(document.querySelectorAll('[data-action="edit-bill"]')).forEach(function (button) {
      button.addEventListener("click", async function () {
        try {
          var draft = await services.orderService.loadBill(Number(button.dataset.id));
          closeModal();
          showToast("Bill #" + draft.billNo + " loaded for editing.");
          renderPosPage();
        } catch (error) {
          showToast(error.message, true);
        }
      });
    });

    Array.prototype.slice.call(document.querySelectorAll('[data-action="cancel-bill"]')).forEach(function (button) {
      button.addEventListener("click", function () {
        var bill = bills.find(function (item) {
          return item.id === Number(button.dataset.id);
        });
        if (bill) {
          openCancelBillModal(bill);
        }
      });
    });

    Array.prototype.slice.call(document.querySelectorAll('[data-action="mark-paid"]')).forEach(function (button) {
      button.addEventListener("click", async function () {
        try {
          await services.orderService.markPaid(Number(button.dataset.id));
          showToast("Bill marked paid.");
          await renderPosPage();
          openBillListModal();
        } catch (error) {
          showToast(error.message, true);
        }
      });
    });
  }

  function bindPosPage(catalog) {
    var search = document.getElementById("pos-search");
    if (search) {
      search.oninput = function () {
        uiState.posSearch = search.value;
        applyPosCatalogFilters();
      };
    }

    updatePosCategoryButtons();
    applyPosCatalogFilters();

    setRootClickHandler(async function handlePosClick(event) {
      var action = event.target.closest("[data-action]");
      if (!action) {
        return;
      }

      var actionName = action.dataset.action;
      if (actionName === "filter-category") {
        uiState.posCategoryId = action.dataset.category || null;
        updatePosCategoryButtons();
        applyPosCatalogFilters();
        return;
      }

      if (actionName === "set-order-type") {
        await services.orderService.setOrderType(action.dataset.type);
        renderPosPage();
        return;
      }

      if (actionName === "select-product") {
        var product = catalog.products.find(function (item) { return item.id === Number(action.dataset.id); });
        if (!product) {
          return;
        }
        if (product.variants.length > 1) {
          openVariantModal(product);
          return;
        }
        await services.orderService.addItem(product.id, product.variants[0].id);
        showToast(product.name + " added to cart.");
        renderPosPage();
        return;
      }

      if (actionName === "change-qty") {
        await services.orderService.updateItemQty(action.dataset.line, Number(action.dataset.delta));
        renderPosPage();
        return;
      }

      if (actionName === "remove-item") {
        await services.orderService.removeItem(action.dataset.line);
        renderPosPage();
        return;
      }

      if (actionName === "new-order") {
        var draft = await services.orderService.getDraft();
        if (!draft.items.length) {
          await services.orderService.clearDraft(draft.orderType);
          showToast("Ready for a new order.");
          renderPosPage();
          return;
        }

        openModal({
          title: "Start a new order",
          body: "<p class=\"muted-line\">This clears the current cart and starts fresh in the same service mode.</p>",
          footer: "<div class=\"form-actions\"><button class=\"secondary-button\" data-close=\"modal\">Cancel</button><button id=\"confirm-new-order\" class=\"primary-button\">Start New Order</button></div>"
        });

        document.getElementById("confirm-new-order").addEventListener("click", async function () {
          var latestDraft = await services.orderService.getDraft();
          await services.orderService.clearDraft(latestDraft.orderType);
          closeModal();
          showToast("Started a new order.");
          renderPosPage();
        });
        return;
      }

      if (actionName === "edit-service-details") {
        var currentDraft = await services.orderService.getDraft();
        if (currentDraft.orderType === "DineIn") {
          openDineInDetailsModal(currentDraft);
          return;
        }
        if (currentDraft.orderType === "Delivery") {
          openDeliveryDetailsModal(currentDraft);
          return;
        }
        showToast("Take away orders do not need extra service details.");
        return;
      }

      if (actionName === "open-bills") {
        openBillListModal();
        return;
      }

      if (actionName === "open-kitchen-queue") {
        openKitchenQueueModal();
        return;
      }

      if (actionName === "send-kot") {
        try {
          var order = await services.orderService.submitKOT();
          showToast("KOT sent successfully for bill #" + order.billNo + ".");
          renderPosPage();
        } catch (error) {
          showToast(error.message, true);
        }
        return;
      }

      if (actionName === "checkout-placeholder") {
        var checkoutDraft = await services.orderService.getDraft();
        if (!checkoutDraft.items.length) {
          showToast("Add items before opening checkout.", true);
          return;
        }
        showToast("Checkout and payment UI will be expanded in the Django phase.");
      }
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();











