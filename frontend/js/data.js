(function () {
  var now = "2026-03-11T20:00:00";

  window.RMS_SEED_STATE = {
    meta: {
      nextCategoryId: 6,
      nextProductId: 11,
      nextStaffTypeId: 5,
      nextStaffId: 6,
      nextTableId: 17,
      nextOrderId: 6,
      nextBillNo: 1301
    },
    settings: {
      businessName: "Fork & Ember",
      location: "Clifton Block 5, Karachi",
      serviceMode: "Touchscreen-first web",
      kitchenPrinter: "KOT thermal layout pending Django phase",
      accentMode: "Coral + navy"
    },
    categories: [
      { id: 1, name: "Drinks", accent: "#11b4aa", visual: "DR", isActive: true, updatedAt: now },
      { id: 2, name: "Burger", accent: "#ff6f86", visual: "BG", isActive: true, updatedAt: now },
      { id: 3, name: "Pizza", accent: "#ffb14d", visual: "PZ", isActive: true, updatedAt: now },
      { id: 4, name: "Bar BQ", accent: "#7b8cff", visual: "BB", isActive: true, updatedAt: now },
      { id: 5, name: "Sides", accent: "#66c7ff", visual: "SD", isActive: true, updatedAt: now }
    ],
    products: [
      {
        id: 1,
        name: "Sprite",
        barcode: "DR-001",
        categoryId: 1,
        visual: "SP",
        accent: "#11b4aa",
        isActive: true,
        variants: [
          { id: "1-regular", title: "Regular", price: 90 },
          { id: "1-half", title: "Half Liter", price: 150 },
          { id: "1-large", title: "1.5 Liter", price: 240 }
        ]
      },
      {
        id: 2,
        name: "Double Zinger",
        barcode: "BG-101",
        categoryId: 2,
        visual: "DZ",
        accent: "#ff6f86",
        isActive: true,
        variants: [
          { id: "2-regular", title: "Regular", price: 480 }
        ]
      },
      {
        id: 3,
        name: "Chicken Burger",
        barcode: "BG-102",
        categoryId: 2,
        visual: "CB",
        accent: "#ff7e67",
        isActive: true,
        variants: [
          { id: "3-regular", title: "Regular", price: 350 }
        ]
      },
      {
        id: 4,
        name: "Beef Burger",
        barcode: "BG-103",
        categoryId: 2,
        visual: "BF",
        accent: "#ff9a69",
        isActive: true,
        variants: [
          { id: "4-regular", title: "Regular", price: 390 }
        ]
      },
      {
        id: 5,
        name: "Chicken Fajita",
        barcode: "PZ-201",
        categoryId: 3,
        visual: "CF",
        accent: "#ffb14d",
        isActive: true,
        variants: [
          { id: "5-small", title: "Small", price: 640 },
          { id: "5-medium", title: "Medium", price: 800 },
          { id: "5-large", title: "Large", price: 1040 }
        ]
      },
      {
        id: 6,
        name: "Chicken Tikka",
        barcode: "PZ-202",
        categoryId: 3,
        visual: "CT",
        accent: "#f7933d",
        isActive: true,
        variants: [
          { id: "6-small", title: "Small", price: 620 },
          { id: "6-medium", title: "Medium", price: 780 },
          { id: "6-large", title: "Large", price: 980 }
        ]
      },
      {
        id: 7,
        name: "Beef Kabab",
        barcode: "BB-301",
        categoryId: 4,
        visual: "BK",
        accent: "#7b8cff",
        isActive: true,
        variants: [
          { id: "7-piece", title: "1 Pcs", price: 210 },
          { id: "7-platter", title: "Platter", price: 620 }
        ]
      },
      {
        id: 8,
        name: "Chicken Malai Boti",
        barcode: "BB-302",
        categoryId: 4,
        visual: "MB",
        accent: "#8e7dff",
        isActive: true,
        variants: [
          { id: "8-plate", title: "Plate", price: 590 }
        ]
      },
      {
        id: 9,
        name: "Chicken Wings",
        barcode: "SD-401",
        categoryId: 5,
        visual: "CW",
        accent: "#66c7ff",
        isActive: true,
        variants: [
          { id: "9-6pc", title: "6 Pcs", price: 320 }
        ]
      },
      {
        id: 10,
        name: "Samosa",
        barcode: "SD-402",
        categoryId: 5,
        visual: "SM",
        accent: "#5ab5ff",
        isActive: true,
        variants: [
          { id: "10-1pc", title: "1 Pcs", price: 80 },
          { id: "10-2pc", title: "2 Pcs", price: 150 }
        ]
      }
    ],
    tables: [
      { id: 1, name: "Table 1", zone: "Main Hall", seats: 4, currentOrderId: 1 },
      { id: 2, name: "Table 2", zone: "Main Hall", seats: 4, currentOrderId: null },
      { id: 3, name: "Table 3", zone: "Main Hall", seats: 4, currentOrderId: null },
      { id: 4, name: "Table 4", zone: "Main Hall", seats: 4, currentOrderId: null },
      { id: 5, name: "Table 5", zone: "Terrace", seats: 6, currentOrderId: null },
      { id: 6, name: "Table 6", zone: "Terrace", seats: 6, currentOrderId: null },
      { id: 7, name: "Table 7", zone: "Family", seats: 4, currentOrderId: null },
      { id: 8, name: "Table 8", zone: "Family", seats: 4, currentOrderId: null },
      { id: 9, name: "Table 9", zone: "Family", seats: 4, currentOrderId: null },
      { id: 10, name: "Table 10", zone: "Family", seats: 4, currentOrderId: null },
      { id: 11, name: "Table 11", zone: "Outdoor", seats: 2, currentOrderId: null },
      { id: 12, name: "Table 12", zone: "Outdoor", seats: 2, currentOrderId: null },
      { id: 13, name: "Table 13", zone: "Outdoor", seats: 2, currentOrderId: null },
      { id: 14, name: "Table 14", zone: "Outdoor", seats: 2, currentOrderId: null },
      { id: 15, name: "Table 15", zone: "VIP", seats: 8, currentOrderId: null },
      { id: 16, name: "Table 16", zone: "VIP", seats: 8, currentOrderId: null }
    ],
    staffTypes: [
      { id: 1, name: "Waiter", isActive: true },
      { id: 2, name: "Cashier", isActive: true },
      { id: 3, name: "Kitchen", isActive: true },
      { id: 4, name: "Manager", isActive: true }
    ],
    staff: [
      { id: 1, name: "Bilal", staffTypeId: 1, phone: "0300-0001111", address: "Phase 6", isActive: true },
      { id: 2, name: "Raza", staffTypeId: 1, phone: "0300-0001112", address: "PECHS", isActive: true },
      { id: 3, name: "ABC", staffTypeId: 1, phone: "0300-0001113", address: "Defence", isActive: true },
      { id: 4, name: "Waqas", staffTypeId: 2, phone: "0300-0001114", address: "Gulshan", isActive: true },
      { id: 5, name: "Maham", staffTypeId: 4, phone: "0300-0001115", address: "Clifton", isActive: true }
    ],
    orders: [
      {
        id: 1,
        billNo: 1300,
        orderType: "DineIn",
        tableId: 1,
        waiterId: 1,
        status: "Draft",
        items: [
          { lineId: "2:2-regular", productId: 2, variantId: "2-regular", title: "Double Zinger", variantTitle: "Regular", qty: 1, unitPrice: 480 },
          { lineId: "1:1-half", productId: 1, variantId: "1-half", title: "Sprite", variantTitle: "Half Liter", qty: 1, unitPrice: 150 }
        ],
        createdAt: now,
        updatedAt: now
      },
      {
        id: 2,
        billNo: 1299,
        orderType: "TakeAway",
        tableId: null,
        waiterId: null,
        status: "SentToKitchen",
        items: [
          { lineId: "5:5-medium", productId: 5, variantId: "5-medium", title: "Chicken Fajita", variantTitle: "Medium", qty: 1, unitPrice: 800 },
          { lineId: "10:10-2pc", productId: 10, variantId: "10-2pc", title: "Samosa", variantTitle: "2 Pcs", qty: 1, unitPrice: 150 }
        ],
        createdAt: now,
        updatedAt: now,
        submittedAt: now
      },
      {
        id: 3,
        billNo: 1298,
        orderType: "DineIn",
        tableId: 3,
        waiterId: 2,
        status: "KitchenComplete",
        items: [
          { lineId: "7:7-piece", productId: 7, variantId: "7-piece", title: "Beef Kabab", variantTitle: "1 Pcs", qty: 2, unitPrice: 210 },
          { lineId: "1:1-regular", productId: 1, variantId: "1-regular", title: "Sprite", variantTitle: "Regular", qty: 1, unitPrice: 90 }
        ],
        createdAt: now,
        updatedAt: now,
        submittedAt: now,
        completedAt: now
      },
      {
        id: 4,
        billNo: 1297,
        orderType: "DineIn",
        tableId: 5,
        waiterId: 1,
        status: "Paid",
        items: [
          { lineId: "6:6-medium", productId: 6, variantId: "6-medium", title: "Chicken Tikka", variantTitle: "Medium", qty: 1, unitPrice: 780 },
          { lineId: "1:1-large", productId: 1, variantId: "1-large", title: "Sprite", variantTitle: "1.5 Liter", qty: 1, unitPrice: 240 }
        ],
        createdAt: now,
        updatedAt: now,
        submittedAt: now,
        completedAt: now,
        paidAt: now
      },
      {
        id: 5,
        billNo: 1296,
        orderType: "Delivery",
        tableId: null,
        waiterId: null,
        status: "SentToKitchen",
        items: [
          { lineId: "3:3-regular", productId: 3, variantId: "3-regular", title: "Chicken Burger", variantTitle: "Regular", qty: 2, unitPrice: 350 },
          { lineId: "9:9-6pc", productId: 9, variantId: "9-6pc", title: "Chicken Wings", variantTitle: "6 Pcs", qty: 1, unitPrice: 320 }
        ],
        createdAt: now,
        updatedAt: now,
        submittedAt: now
      }
    ],
    draft: {
      orderId: null,
      orderType: "TakeAway",
      tableId: null,
      waiterId: null,
      items: []
    }
  };

  window.RMS_ENUMS = {
    orderTypes: {
      DineIn: "Din In",
      TakeAway: "Take Away",
      Delivery: "Delivery"
    },
    orderStatuses: {
      Draft: "Draft",
      SentToKitchen: "Sent To Kitchen",
      KitchenComplete: "Kitchen Complete",
      Paid: "Paid"
    }
  };
})();
