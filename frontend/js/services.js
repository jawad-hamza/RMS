(function () {
  var store = window.RMSStore;
  var enums = window.RMS_ENUMS;

  function asyncResult(factory) {
    return Promise.resolve().then(factory);
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function clone(value) {
    return store.clone(value);
  }

  function sortByName(items) {
    return items.slice().sort(function (a, b) {
      return a.name.localeCompare(b.name);
    });
  }

  function defaultDraft(orderType) {
    return {
      orderId: null,
      orderType: orderType || "TakeAway",
      tableId: null,
      waiterId: null,
      items: []
    };
  }

  function cleanLabel(text) {
    return (text || "")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(function (part) { return part.slice(0, 1).toUpperCase(); })
      .join("");
  }

  function normalizeVariants(variants) {
    return (variants || [])
      .map(function (variant) {
        return {
          id: variant.id,
          title: (variant.title || "").trim(),
          price: Number(variant.price || 0)
        };
      })
      .filter(function (variant) {
        return variant.title && variant.price >= 0;
      });
  }

  function getCategoryById(state, categoryId) {
    return state.categories.find(function (category) { return category.id === Number(categoryId); }) || null;
  }

  function getProductById(state, productId) {
    return state.products.find(function (product) { return product.id === Number(productId); }) || null;
  }

  function getStaffById(state, staffId) {
    return state.staff.find(function (member) { return member.id === Number(staffId); }) || null;
  }

  function getTableById(state, tableId) {
    return state.tables.find(function (table) { return table.id === Number(tableId); }) || null;
  }

  function getOrderById(state, orderId) {
    return state.orders.find(function (order) { return order.id === Number(orderId); }) || null;
  }

  function openOrderForTable(state, tableId) {
    return state.orders.find(function (order) {
      return order.tableId === Number(tableId) && order.status !== "Paid";
    }) || null;
  }

  function sumItems(items) {
    return items.reduce(function (total, item) {
      return total + (item.qty * item.unitPrice);
    }, 0);
  }

  function syncTableAssignments(state) {
    state.tables.forEach(function (table) {
      if (!table.currentOrderId) {
        return;
      }

      var order = getOrderById(state, table.currentOrderId);
      if (!order || order.status === "Paid") {
        table.currentOrderId = null;
      }
    });
  }

  function materializeOrder(state, order) {
    var table = order.tableId ? getTableById(state, order.tableId) : null;
    var waiter = order.waiterId ? getStaffById(state, order.waiterId) : null;

    return Object.assign({}, clone(order), {
      total: sumItems(order.items),
      tableName: table ? table.name : "-",
      waiterName: waiter ? waiter.name : "-",
      statusLabel: enums.orderStatuses[order.status] || order.status
    });
  }

  function materializeTable(state, table) {
    var currentOrder = table.currentOrderId ? getOrderById(state, table.currentOrderId) : null;
    var occupied = Boolean(currentOrder && currentOrder.status !== "Paid");
    return Object.assign({}, clone(table), {
      status: occupied ? "Occupied" : "Available",
      currentOrder: currentOrder ? materializeOrder(state, currentOrder) : null
    });
  }

  function materializeProduct(state, product) {
    var category = getCategoryById(state, product.categoryId);
    return Object.assign({}, clone(product), {
      categoryName: category ? category.name : "Unassigned",
      categoryAccent: category ? category.accent : product.accent
    });
  }

  function buildDraftFromOrder(order) {
    return {
      orderId: order.id,
      orderType: order.orderType,
      tableId: order.tableId,
      waiterId: order.waiterId,
      items: clone(order.items)
    };
  }

  var catalogService = {
    listCategories: function (includeInactive) {
      return asyncResult(function () {
        var state = store.read();
        var items = sortByName(state.categories);
        if (includeInactive) {
          return items;
        }
        return items.filter(function (category) { return category.isActive; });
      });
    },

    createCategory: function (payload) {
      return asyncResult(function () {
        var nextState = store.mutate(function (state) {
          state.categories.push({
            id: state.meta.nextCategoryId++,
            name: (payload.name || "").trim(),
            accent: payload.accent || "#ff6f86",
            visual: cleanLabel(payload.visual || payload.name),
            isActive: payload.isActive !== false,
            updatedAt: nowIso()
          });
        });
        return nextState.categories[nextState.categories.length - 1];
      });
    },

    updateCategory: function (categoryId, payload) {
      return asyncResult(function () {
        return store.mutate(function (state) {
          var category = getCategoryById(state, categoryId);
          category.name = (payload.name || category.name).trim();
          category.accent = payload.accent || category.accent;
          category.visual = cleanLabel(payload.visual || category.visual || category.name);
          category.isActive = payload.isActive !== false;
          category.updatedAt = nowIso();
        });
      });
    },

    toggleCategoryStatus: function (categoryId) {
      return asyncResult(function () {
        return store.mutate(function (state) {
          var category = getCategoryById(state, categoryId);
          category.isActive = !category.isActive;
          category.updatedAt = nowIso();
        });
      });
    },

    listProducts: function (includeInactive) {
      return asyncResult(function () {
        var state = store.read();
        var items = sortByName(state.products).map(function (product) {
          return materializeProduct(state, product);
        });
        if (includeInactive) {
          return items;
        }
        return items.filter(function (product) { return product.isActive; });
      });
    },

    createProduct: function (payload) {
      return asyncResult(function () {
        var nextState = store.mutate(function (state) {
          state.products.push({
            id: state.meta.nextProductId++,
            name: (payload.name || "").trim(),
            barcode: (payload.barcode || "").trim(),
            categoryId: Number(payload.categoryId),
            visual: cleanLabel(payload.visual || payload.name),
            accent: payload.accent || "#ff6f86",
            isActive: payload.isActive !== false,
            variants: normalizeVariants(payload.variants).map(function (variant, index) {
              return Object.assign({}, variant, {
                id: variant.id || [state.meta.nextProductId - 1, cleanLabel(variant.title).toLowerCase(), index + 1].join("-")
              });
            })
          });
        });
        return nextState.products[nextState.products.length - 1];
      });
    },

    updateProduct: function (productId, payload) {
      return asyncResult(function () {
        return store.mutate(function (state) {
          var product = getProductById(state, productId);
          product.name = (payload.name || product.name).trim();
          product.barcode = (payload.barcode || product.barcode || "").trim();
          product.categoryId = Number(payload.categoryId || product.categoryId);
          product.visual = cleanLabel(payload.visual || product.visual || product.name);
          product.accent = payload.accent || product.accent;
          product.isActive = payload.isActive !== false;
          product.variants = normalizeVariants(payload.variants).map(function (variant, index) {
            return Object.assign({}, variant, {
              id: variant.id || [product.id, cleanLabel(variant.title).toLowerCase(), index + 1].join("-")
            });
          });
        });
      });
    },

    toggleProductStatus: function (productId) {
      return asyncResult(function () {
        return store.mutate(function (state) {
          var product = getProductById(state, productId);
          product.isActive = !product.isActive;
        });
      });
    },

    getProductCatalogForPos: function () {
      return asyncResult(function () {
        var state = store.read();
        return {
          categories: state.categories.filter(function (category) { return category.isActive; }),
          products: state.products.filter(function (product) { return product.isActive; }).map(function (product) {
            return materializeProduct(state, product);
          })
        };
      });
    }
  };

  var tableService = {
    listTables: function () {
      return asyncResult(function () {
        var state = store.read();
        syncTableAssignments(state);
        return state.tables.map(function (table) {
          return materializeTable(state, table);
        });
      });
    },

    createTable: function (payload) {
      return asyncResult(function () {
        var nextState = store.mutate(function (state) {
          state.tables.push({
            id: state.meta.nextTableId++,
            name: (payload.name || "").trim(),
            zone: (payload.zone || "Main Hall").trim(),
            seats: Number(payload.seats || 4),
            currentOrderId: null
          });
        });
        return nextState.tables[nextState.tables.length - 1];
      });
    },

    updateTable: function (tableId, payload) {
      return asyncResult(function () {
        return store.mutate(function (state) {
          var table = getTableById(state, tableId);
          table.name = (payload.name || table.name).trim();
          table.zone = (payload.zone || table.zone).trim();
          table.seats = Number(payload.seats || table.seats || 4);
        });
      });
    }
  };

  var staffService = {
    listTypes: function () {
      return asyncResult(function () {
        var state = store.read();
        return sortByName(state.staffTypes);
      });
    },

    createType: function (payload) {
      return asyncResult(function () {
        var nextState = store.mutate(function (state) {
          state.staffTypes.push({
            id: state.meta.nextStaffTypeId++,
            name: (payload.name || "").trim(),
            isActive: payload.isActive !== false
          });
        });
        return nextState.staffTypes[nextState.staffTypes.length - 1];
      });
    },

    updateType: function (typeId, payload) {
      return asyncResult(function () {
        return store.mutate(function (state) {
          var type = state.staffTypes.find(function (item) { return item.id === Number(typeId); });
          type.name = (payload.name || type.name).trim();
          type.isActive = payload.isActive !== false;
        });
      });
    },

    listStaff: function () {
      return asyncResult(function () {
        var state = store.read();
        return sortByName(state.staff).map(function (member) {
          var staffType = state.staffTypes.find(function (type) { return type.id === member.staffTypeId; });
          return Object.assign({}, clone(member), {
            staffTypeName: staffType ? staffType.name : "Unknown"
          });
        });
      });
    },

    listWaiters: function () {
      return asyncResult(function () {
        var state = store.read();
        var waiterType = state.staffTypes.find(function (type) { return type.name.toLowerCase() === "waiter"; });
        return state.staff.filter(function (member) {
          return member.isActive && waiterType && member.staffTypeId === waiterType.id;
        });
      });
    },

    createStaff: function (payload) {
      return asyncResult(function () {
        var nextState = store.mutate(function (state) {
          state.staff.push({
            id: state.meta.nextStaffId++,
            name: (payload.name || "").trim(),
            staffTypeId: Number(payload.staffTypeId),
            phone: (payload.phone || "").trim(),
            address: (payload.address || "").trim(),
            isActive: payload.isActive !== false
          });
        });
        return nextState.staff[nextState.staff.length - 1];
      });
    },

    updateStaff: function (staffId, payload) {
      return asyncResult(function () {
        return store.mutate(function (state) {
          var staff = getStaffById(state, staffId);
          staff.name = (payload.name || staff.name).trim();
          staff.staffTypeId = Number(payload.staffTypeId || staff.staffTypeId);
          staff.phone = (payload.phone || staff.phone || "").trim();
          staff.address = (payload.address || staff.address || "").trim();
          staff.isActive = payload.isActive !== false;
        });
      });
    }
  };

  var orderService = {
    getDraft: function () {
      return asyncResult(function () {
        var state = store.read();
        return clone(state.draft || defaultDraft());
      });
    },

    clearDraft: function () {
      return asyncResult(function () {
        return store.mutate(function (state) {
          state.draft = defaultDraft();
        }).draft;
      });
    },

    setOrderType: function (orderType) {
      return asyncResult(function () {
        return store.mutate(function (state) {
          if (!state.draft) {
            state.draft = defaultDraft(orderType);
            return;
          }
          state.draft.orderType = orderType;
          if (orderType !== "DineIn") {
            state.draft.tableId = null;
            state.draft.waiterId = null;
            if (state.draft.orderId) {
              state.draft.orderId = null;
            }
          }
        }).draft;
      });
    },

    selectTable: function (tableId) {
      return asyncResult(function () {
        var loadedExisting = false;
        var result = store.mutate(function (state) {
          var draft = state.draft || defaultDraft("DineIn");
          draft.orderType = "DineIn";

          var existingOrder = openOrderForTable(state, tableId);
          if (existingOrder) {
            state.draft = buildDraftFromOrder(existingOrder);
            loadedExisting = true;
            return;
          }

          draft.tableId = Number(tableId);
          draft.waiterId = draft.waiterId || null;
          draft.orderId = null;
          state.draft = draft;
        });

        return {
          draft: clone(result.draft),
          loadedExisting: loadedExisting
        };
      });
    },

    selectWaiter: function (waiterId) {
      return asyncResult(function () {
        return store.mutate(function (state) {
          state.draft = state.draft || defaultDraft("DineIn");
          state.draft.waiterId = Number(waiterId);
        }).draft;
      });
    },

    addItem: function (productId, variantId) {
      return asyncResult(function () {
        return store.mutate(function (state) {
          var draft = state.draft || defaultDraft();
          var product = getProductById(state, productId);
          var variant = product.variants.find(function (item) { return item.id === variantId; }) || product.variants[0];
          var lineId = [product.id, variant.id].join(":");
          var existing = draft.items.find(function (item) { return item.lineId === lineId; });

          if (existing) {
            existing.qty += 1;
          } else {
            draft.items.push({
              lineId: lineId,
              productId: product.id,
              variantId: variant.id,
              title: product.name,
              variantTitle: variant.title,
              qty: 1,
              unitPrice: Number(variant.price)
            });
          }

          state.draft = draft;
        }).draft;
      });
    },

    updateItemQty: function (lineId, delta) {
      return asyncResult(function () {
        return store.mutate(function (state) {
          var draft = state.draft || defaultDraft();
          draft.items = draft.items
            .map(function (item) {
              if (item.lineId === lineId) {
                return Object.assign({}, item, { qty: item.qty + delta });
              }
              return item;
            })
            .filter(function (item) { return item.qty > 0; });

          state.draft = draft;
        }).draft;
      });
    },

    removeItem: function (lineId) {
      return asyncResult(function () {
        return store.mutate(function (state) {
          var draft = state.draft || defaultDraft();
          draft.items = draft.items.filter(function (item) { return item.lineId !== lineId; });
          state.draft = draft;
        }).draft;
      });
    },

    submitKOT: function () {
      return asyncResult(function () {
        var submittedOrder = null;

        store.mutate(function (state) {
          syncTableAssignments(state);

          var draft = state.draft || defaultDraft();
          if (!draft.items.length) {
            throw new Error("Add at least one item before sending to kitchen.");
          }

          if (draft.orderType === "DineIn" && !draft.tableId) {
            throw new Error("Select a table for dine-in orders.");
          }

          if (draft.orderType === "DineIn" && !draft.waiterId) {
            throw new Error("Select a waiter for dine-in orders.");
          }

          var order;
          if (draft.orderId) {
            order = getOrderById(state, draft.orderId);
          }

          if (!order) {
            order = {
              id: state.meta.nextOrderId++,
              billNo: state.meta.nextBillNo++,
              createdAt: nowIso()
            };
            state.orders.unshift(order);
          }

          order.orderType = draft.orderType;
          order.tableId = draft.orderType === "DineIn" ? Number(draft.tableId) : null;
          order.waiterId = draft.orderType === "DineIn" ? Number(draft.waiterId) : null;
          order.items = clone(draft.items);
          order.status = "SentToKitchen";
          order.updatedAt = nowIso();
          order.submittedAt = nowIso();

          if (order.tableId) {
            var table = getTableById(state, order.tableId);
            if (table) {
              table.currentOrderId = order.id;
            }
          }

          submittedOrder = clone(order);
          state.draft = defaultDraft();
        });

        return materializeOrder(store.read(), submittedOrder);
      });
    },

    listBills: function () {
      return asyncResult(function () {
        var state = store.read();
        syncTableAssignments(state);
        return state.orders
          .slice()
          .sort(function (a, b) { return b.billNo - a.billNo; })
          .map(function (order) { return materializeOrder(state, order); });
      });
    },

    markPaid: function (orderId) {
      return asyncResult(function () {
        var updated = null;
        store.mutate(function (state) {
          var order = getOrderById(state, orderId);
          if (!order) {
            return;
          }
          order.status = "Paid";
          order.updatedAt = nowIso();
          order.paidAt = nowIso();
          if (order.tableId) {
            var table = getTableById(state, order.tableId);
            if (table && table.currentOrderId === order.id) {
              table.currentOrderId = null;
            }
          }
          updated = clone(order);
        });
        return materializeOrder(store.read(), updated);
      });
    }
  };

  var kitchenService = {
    listQueue: function () {
      return asyncResult(function () {
        var state = store.read();
        return state.orders
          .filter(function (order) { return order.status === "SentToKitchen"; })
          .sort(function (a, b) { return b.billNo - a.billNo; })
          .map(function (order) { return materializeOrder(state, order); });
      });
    },

    printTicket: function (orderId) {
      return asyncResult(function () {
        var state = store.read();
        var order = getOrderById(state, orderId);
        return materializeOrder(state, order);
      });
    },

    markComplete: function (orderId) {
      return asyncResult(function () {
        var updated = null;
        store.mutate(function (state) {
          var order = getOrderById(state, orderId);
          if (!order) {
            return;
          }
          order.status = "KitchenComplete";
          order.updatedAt = nowIso();
          order.completedAt = nowIso();
          updated = clone(order);
        });
        return materializeOrder(store.read(), updated);
      });
    }
  };

  var appService = {
    getSummary: function () {
      return asyncResult(function () {
        var state = store.read();
        var paidOrders = state.orders.filter(function (order) { return order.status === "Paid"; });
        var liveOrders = state.orders.filter(function (order) { return order.status !== "Paid"; });
        return {
          businessName: state.settings.businessName,
          totalCategories: state.categories.filter(function (item) { return item.isActive; }).length,
          totalProducts: state.products.filter(function (item) { return item.isActive; }).length,
          occupiedTables: state.tables.filter(function (table) { return table.currentOrderId; }).length,
          pendingKitchen: state.orders.filter(function (order) { return order.status === "SentToKitchen"; }).length,
          totalStaff: state.staff.filter(function (member) { return member.isActive; }).length,
          paidRevenue: paidOrders.reduce(function (total, order) { return total + sumItems(order.items); }, 0),
          activeOrders: liveOrders.length
        };
      });
    },

    getSettings: function () {
      return asyncResult(function () {
        return store.read().settings;
      });
    },

    updateSettings: function (payload) {
      return asyncResult(function () {
        return store.mutate(function (state) {
          state.settings.businessName = (payload.businessName || state.settings.businessName).trim();
          state.settings.location = (payload.location || state.settings.location).trim();
          state.settings.serviceMode = (payload.serviceMode || state.settings.serviceMode).trim();
          state.settings.kitchenPrinter = (payload.kitchenPrinter || state.settings.kitchenPrinter).trim();
          state.settings.accentMode = (payload.accentMode || state.settings.accentMode).trim();
        }).settings;
      });
    },

    resetDemoData: function () {
      return asyncResult(function () {
        return store.reset();
      });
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
