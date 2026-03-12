(function () {
  var DRAFT_KEY = "rms-django-draft-v1";
  var API_ROOT = "/api/v1";

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function defaultDraft(orderType) {
    return {
      orderId: null,
      billNo: null,
      status: "Draft",
      orderType: orderType || "TakeAway",
      tableId: null,
      waiterId: null,
      riderId: null,
      deliveryLocation: "",
      items: []
    };
  }

  function getCookie(name) {
    var cookieValue = null;
    if (document.cookie && document.cookie !== "") {
      document.cookie.split(";").forEach(function (cookie) {
        var trimmed = cookie.trim();
        if (trimmed.substring(0, name.length + 1) === name + "=") {
          cookieValue = decodeURIComponent(trimmed.substring(name.length + 1));
        }
      });
    }
    return cookieValue;
  }

  async function fetchJson(url, options) {
    var config = Object.assign({
      headers: {
        "Accept": "application/json"
      },
      credentials: "same-origin"
    }, options || {});

    config.headers = Object.assign({ "Accept": "application/json" }, config.headers || {});

    if (config.body && !(config.body instanceof FormData)) {
      config.headers["Content-Type"] = "application/json";
      config.body = JSON.stringify(config.body);
    }

    if (config.method && config.method !== "GET") {
      config.headers["X-CSRFToken"] = getCookie("csrftoken") || "";
    }

    var response = await fetch(url, config);
    var data = null;
    try {
      data = await response.json();
    } catch (error) {
      data = null;
    }

    if (!response.ok) {
      throw new Error((data && (data.detail || data.error)) || "Request failed.");
    }

    return data;
  }

  function readDraft() {
    try {
      var raw = window.localStorage.getItem(DRAFT_KEY);
      if (!raw) {
        return defaultDraft();
      }
      var parsed = JSON.parse(raw);
      return Object.assign(defaultDraft(parsed.orderType), parsed, {
        items: Array.isArray(parsed.items) ? parsed.items : []
      });
    } catch (error) {
      return defaultDraft();
    }
  }

  function saveDraft(draft) {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    return clone(draft);
  }

  function mapCategory(item) {
    return {
      id: item.id,
      name: item.name,
      accent: item.accent,
      visual: item.visual,
      isActive: item.is_active,
      updatedAt: item.updated_at
    };
  }

  function mapVariant(item) {
    return {
      id: item.id,
      title: item.title,
      price: Number(item.price),
      displayOrder: item.display_order
    };
  }

  function mapProduct(item) {
    return {
      id: item.id,
      name: item.name,
      barcode: item.barcode,
      imageUrl: item.display_image_url || item.image_file || item.image_url || "",
      imageSourceUrl: item.image_url || "",
      uploadedImageUrl: item.image_file || "",
      categoryId: item.category_id,
      categoryName: item.category_name,
      categoryAccent: item.category_accent,
      visual: item.visual,
      accent: item.accent,
      isActive: item.is_active,
      variants: (item.variants || []).map(mapVariant)
    };
  }

  function mapStaffType(item) {
    return {
      id: item.id,
      name: item.name,
      isActive: item.is_active
    };
  }

  function mapStaff(item) {
    return {
      id: item.id,
      name: item.name,
      staffTypeId: item.staff_type_id,
      staffTypeName: item.staff_type_name,
      phone: item.phone,
      address: item.address,
      isActive: item.is_active
    };
  }

  function mapOrderItem(item) {
    return {
      id: item.id,
      lineId: item.line_id,
      productId: item.product,
      variantId: item.variant,
      title: item.title,
      variantTitle: item.variant_title,
      qty: item.qty,
      unitPrice: Number(item.unit_price)
    };
  }

  function mapOrder(item) {
    return {
      id: item.id,
      billNo: item.bill_no,
      orderType: item.order_type,
      tableId: item.table,
      tableName: item.table_name || "-",
      waiterId: item.waiter,
      waiterName: item.waiter_name || "-",
      riderId: item.rider,
      riderName: item.rider_name || "-",
      deliveryLocation: item.delivery_location || "",
      status: item.status,
      statusLabel: (window.RMS_ENUMS.orderStatuses && window.RMS_ENUMS.orderStatuses[item.status]) || item.status,
      createdAt: item.created_at,
      updatedAt: item.updated_at,
      submittedAt: item.submitted_at,
      completedAt: item.completed_at,
      paidAt: item.paid_at,
      cancelledAt: item.cancelled_at,
      logs: item.logs || [],
      items: (item.items || []).map(mapOrderItem),
      total: Number(item.total || 0)
    };
  }

  function mapTable(item) {
    return {
      id: item.id,
      name: item.name,
      zone: item.zone,
      seats: item.seats,
      status: item.status,
      currentOrder: item.current_order ? {
        id: item.current_order.id,
        billNo: item.current_order.bill_no,
        status: item.current_order.status,
        waiterName: item.current_order.waiter_name || "-",
        total: Number(item.current_order.total || 0)
      } : null
    };
  }

  function mapSettings(item) {
    return {
      id: item.id,
      businessName: item.business_name,
      location: item.location,
      serviceMode: item.service_mode,
      kitchenPrinter: item.kitchen_printer,
      accentMode: item.accent_mode,
      updatedAt: item.updated_at
    };
  }

  function syncDraftFromOrder(order) {
    return saveDraft({
      orderId: order.id,
      billNo: order.billNo,
      status: order.status,
      orderType: order.orderType,
      tableId: order.tableId,
      waiterId: order.waiterId,
      riderId: order.riderId,
      deliveryLocation: order.deliveryLocation,
      items: clone(order.items)
    });
  }

  function buildProductBody(payload) {
    var hasImageFile = payload.imageFile && payload.imageFile.name;
    var shouldClearImageFile = Boolean(payload.clearImageFile);

    if (hasImageFile || shouldClearImageFile) {
      var form = new FormData();
      form.append("name", payload.name);
      form.append("barcode", payload.barcode || "");
      form.append("image_url", payload.imageSourceUrl || "");
      form.append("category_id", String(Number(payload.categoryId)));
      form.append("visual", payload.visual || "");
      form.append("accent", payload.accent || "");
      form.append("is_active", payload.isActive ? "true" : "false");
      form.append("variants", JSON.stringify(payload.variants || []));
      if (hasImageFile) {
        form.append("image_file", payload.imageFile);
      }
      if (shouldClearImageFile) {
        form.append("clear_image_file", "true");
      }
      return form;
    }

    return {
      name: payload.name,
      barcode: payload.barcode,
      image_url: payload.imageSourceUrl,
      category_id: Number(payload.categoryId),
      visual: payload.visual,
      accent: payload.accent,
      is_active: payload.isActive,
      variants: payload.variants
    };
  }

  var catalogService = {
    listCategories: async function (includeInactive) {
      var items = await fetchJson(API_ROOT + "/categories/");
      var mapped = items.map(mapCategory);
      return includeInactive ? mapped : mapped.filter(function (item) { return item.isActive; });
    },
    createCategory: async function (payload) {
      var item = await fetchJson(API_ROOT + "/categories/", { method: "POST", body: { name: payload.name, accent: payload.accent, visual: payload.visual, is_active: payload.isActive } });
      return mapCategory(item);
    },
    updateCategory: async function (id, payload) {
      return mapCategory(await fetchJson(API_ROOT + "/categories/" + id + "/", { method: "PUT", body: { name: payload.name, accent: payload.accent, visual: payload.visual, is_active: payload.isActive } }));
    },
    toggleCategoryStatus: async function (id) {
      return mapCategory(await fetchJson(API_ROOT + "/categories/" + id + "/toggle/", { method: "POST" }));
    },
    listProducts: async function (includeInactive) {
      var items = await fetchJson(API_ROOT + "/products/");
      var mapped = items.map(mapProduct);
      return includeInactive ? mapped : mapped.filter(function (item) { return item.isActive; });
    },
    createProduct: async function (payload) {
      return mapProduct(await fetchJson(API_ROOT + "/products/", { method: "POST", body: buildProductBody(payload) }));
    },
    updateProduct: async function (id, payload) {
      return mapProduct(await fetchJson(API_ROOT + "/products/" + id + "/", { method: "PUT", body: buildProductBody(payload) }));
    },
    toggleProductStatus: async function (id) {
      return mapProduct(await fetchJson(API_ROOT + "/products/" + id + "/toggle/", { method: "POST" }));
    },
    getProductCatalogForPos: async function () {
      var data = await fetchJson(API_ROOT + "/catalog/pos/");
      return {
        categories: (data.categories || []).map(mapCategory),
        products: (data.products || []).map(mapProduct)
      };
    }
  };

  var tableService = {
    listTables: async function () {
      var items = await fetchJson(API_ROOT + "/tables/");
      return items.map(mapTable);
    },
    createTable: async function (payload) {
      return mapTable(await fetchJson(API_ROOT + "/tables/", { method: "POST", body: { name: payload.name, zone: payload.zone, seats: Number(payload.seats) } }));
    },
    updateTable: async function (id, payload) {
      return mapTable(await fetchJson(API_ROOT + "/tables/" + id + "/", { method: "PUT", body: { name: payload.name, zone: payload.zone, seats: Number(payload.seats) } }));
    }
  };

  var staffService = {
    listTypes: async function () {
      var items = await fetchJson(API_ROOT + "/staff-types/");
      return items.map(mapStaffType);
    },
    createType: async function (payload) {
      return mapStaffType(await fetchJson(API_ROOT + "/staff-types/", { method: "POST", body: { name: payload.name, is_active: payload.isActive } }));
    },
    updateType: async function (id, payload) {
      return mapStaffType(await fetchJson(API_ROOT + "/staff-types/" + id + "/", { method: "PUT", body: { name: payload.name, is_active: payload.isActive } }));
    },
    listStaff: async function () {
      var items = await fetchJson(API_ROOT + "/staff/");
      return items.map(mapStaff);
    },
    listWaiters: async function () {
      var items = await fetchJson(API_ROOT + "/staff/?role=waiter");
      return items.map(mapStaff);
    },
    listRiders: async function () {
      var items = await fetchJson(API_ROOT + "/staff/?role=rider");
      return items.map(mapStaff);
    },
    createStaff: async function (payload) {
      return mapStaff(await fetchJson(API_ROOT + "/staff/", { method: "POST", body: { name: payload.name, staff_type_id: Number(payload.staffTypeId), phone: payload.phone, address: payload.address, is_active: payload.isActive } }));
    },
    updateStaff: async function (id, payload) {
      return mapStaff(await fetchJson(API_ROOT + "/staff/" + id + "/", { method: "PUT", body: { name: payload.name, staff_type_id: Number(payload.staffTypeId), phone: payload.phone, address: payload.address, is_active: payload.isActive } }));
    }
  };

  var orderService = {
    getDraft: async function () {
      return clone(readDraft());
    },
    clearDraft: async function (orderType) {
      return saveDraft(defaultDraft(orderType || readDraft().orderType));
    },
    loadBill: async function (id) {
      var order = mapOrder(await fetchJson(API_ROOT + "/orders/" + id + "/"));
      if (order.status === "Paid") {
        throw new Error("Paid bills can no longer be edited.");
      }
      if (order.status === "Cancelled") {
        throw new Error("Cancelled bills can no longer be edited.");
      }
      return syncDraftFromOrder(order);
    },
    setOrderType: async function (orderType) {
      var draft = readDraft();
      draft.orderType = orderType;
      if (orderType !== "DineIn") {
        draft.tableId = null;
        draft.waiterId = null;
        draft.orderId = null;
      }
      if (orderType !== "Delivery") {
        draft.riderId = null;
        draft.deliveryLocation = "";
      }
      return saveDraft(draft);
    },
    selectTable: async function (tableId) {
      var tables = await tableService.listTables();
      var table = tables.find(function (item) { return item.id === Number(tableId); });
      if (table && table.currentOrder) {
        var existingOrder = mapOrder(await fetchJson(API_ROOT + "/orders/" + table.currentOrder.id + "/"));
        return { draft: syncDraftFromOrder(existingOrder), loadedExisting: true };
      }
      var draft = readDraft();
      draft.orderType = "DineIn";
      draft.tableId = Number(tableId);
      draft.waiterId = draft.waiterId || null;
      draft.riderId = null;
      draft.deliveryLocation = "";
      draft.orderId = null;
      return { draft: saveDraft(draft), loadedExisting: false };
    },
    selectWaiter: async function (waiterId) {
      var draft = readDraft();
      if (draft.orderType !== "DineIn") {
        throw new Error("Waiter assignment is only available for dine-in orders.");
      }
      draft.waiterId = Number(waiterId);
      return saveDraft(draft);
    },
    setDineInDetails: async function (payload) {
      if (!payload.tableId || !payload.waiterId) {
        throw new Error("Select both a table and a waiter.");
      }
      var result = await this.selectTable(payload.tableId);
      var draft = readDraft();
      draft.orderType = "DineIn";
      draft.waiterId = Number(payload.waiterId);
      draft.riderId = null;
      draft.deliveryLocation = "";
      return { draft: saveDraft(draft), loadedExisting: result.loadedExisting };
    },
    setDeliveryDetails: async function (payload) {
      var draft = readDraft();
      draft.orderType = "Delivery";
      draft.tableId = null;
      draft.waiterId = null;
      draft.orderId = null;
      draft.riderId = payload.riderId ? Number(payload.riderId) : null;
      draft.deliveryLocation = String(payload.deliveryLocation || "").trim();
      return saveDraft(draft);
    },
    addItem: async function (productId, variantId) {
      var catalog = await catalogService.getProductCatalogForPos();
      var product = catalog.products.find(function (item) { return item.id === Number(productId); });
      var variant = product.variants.find(function (item) { return String(item.id) === String(variantId); }) || product.variants[0];
      var draft = readDraft();
      var lineId = product.id + ":" + variant.id;
      var existing = draft.items.find(function (item) { return item.lineId === lineId; });
      if (existing) {
        existing.qty += 1;
      } else {
        draft.items.push({ lineId: lineId, productId: product.id, variantId: variant.id, title: product.name, variantTitle: variant.title, qty: 1, unitPrice: Number(variant.price) });
      }
      return saveDraft(draft);
    },
    updateItemQty: async function (lineId, delta) {
      var draft = readDraft();
      draft.items = draft.items.map(function (item) {
        return item.lineId === lineId ? Object.assign({}, item, { qty: item.qty + Number(delta) }) : item;
      }).filter(function (item) { return item.qty > 0; });
      return saveDraft(draft);
    },
    removeItem: async function (lineId) {
      var draft = readDraft();
      draft.items = draft.items.filter(function (item) { return item.lineId !== lineId; });
      return saveDraft(draft);
    },
    submitKOT: async function () {
      var currentOrderType = readDraft().orderType;
      var draft = readDraft();
      if (!draft.items.length) {
        throw new Error("Add at least one item before sending a KOT.");
      }
      if (draft.orderType === "DineIn" && (!draft.tableId || !draft.waiterId)) {
        throw new Error("Select both table and waiter before sending a dine-in KOT.");
      }
      if (draft.orderType === "Delivery" && !draft.deliveryLocation) {
        throw new Error("Add a delivery location before sending this order.");
      }
      if (draft.orderType === "Delivery" && !draft.riderId) {
        throw new Error("Select a rider before sending this delivery order.");
      }
      var order = await fetchJson(API_ROOT + "/orders/", {
        method: "POST",
        body: {
          order_id: draft.orderId,
          order_type: draft.orderType,
          table_id: draft.tableId,
          waiter_id: draft.waiterId,
          rider_id: draft.riderId,
          delivery_location: draft.deliveryLocation,
          items: draft.items.map(function (item) {
            return {
              line_id: item.lineId,
              product_id: item.productId,
              variant_id: item.variantId,
              title: item.title,
              variant_title: item.variantTitle,
              qty: item.qty,
              unit_price: item.unitPrice
            };
          })
        }
      });
      saveDraft(defaultDraft(currentOrderType));
      return mapOrder(order);
    },
    listBills: async function () {
      var items = await fetchJson(API_ROOT + "/orders/");
      return items.map(mapOrder);
    },
    markPaid: async function (id) {
      return mapOrder(await fetchJson(API_ROOT + "/orders/" + id + "/mark_paid/", { method: "POST" }));
    },
    cancelOrder: async function (id, reason) {
      var order = mapOrder(await fetchJson(API_ROOT + "/orders/" + id + "/cancel/", { method: "POST", body: { reason: reason } }));
      var draft = readDraft();
      if (Number(draft.orderId) === Number(id)) {
        saveDraft(defaultDraft(draft.orderType));
      }
      return order;
    }
  };

  var kitchenService = {
    listQueue: async function () {
      var items = await fetchJson(API_ROOT + "/kitchen/queue/");
      return items.map(mapOrder);
    },
    printTicket: async function (id) {
      return mapOrder(await fetchJson(API_ROOT + "/orders/" + id + "/"));
    },
    markComplete: async function (id) {
      return mapOrder(await fetchJson(API_ROOT + "/orders/" + id + "/mark_complete/", { method: "POST" }));
    }
  };

  var appService = {
    getSummary: async function () {
      var data = await fetchJson(API_ROOT + "/dashboard/summary/");
      return {
        businessName: data.business_name,
        totalCategories: data.total_categories,
        totalProducts: data.total_products,
        occupiedTables: data.occupied_tables,
        pendingKitchen: data.pending_kitchen,
        totalStaff: data.total_staff,
        paidRevenue: Number(data.paid_revenue || 0),
        activeOrders: data.active_orders
      };
    },
    getSettings: async function () {
      return mapSettings(await fetchJson(API_ROOT + "/settings/current/"));
    },
    updateSettings: async function (payload) {
      return mapSettings(await fetchJson(API_ROOT + "/settings/current/", { method: "PATCH", body: { business_name: payload.businessName, location: payload.location, service_mode: payload.serviceMode, kitchen_printer: payload.kitchenPrinter, accent_mode: payload.accentMode } }));
    },
    resetDemoData: async function () {
      await fetchJson(API_ROOT + "/settings/reset-demo/", { method: "POST" });
      saveDraft(defaultDraft());
    }
  };

  window.RMSServices = {
    catalogService: catalogService,
    tableService: tableService,
    staffService: staffService,
    orderService: orderService,
    kitchenService: kitchenService,
    appService: appService
  };
})();
