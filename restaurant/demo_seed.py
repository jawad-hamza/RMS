from decimal import Decimal
from urllib.parse import quote

from django.db import transaction
from django.utils import timezone

from .models import Category, KOTTicket, Order, OrderItem, OrderLog, Product, ProductVariant, RestaurantProfile, Staff, StaffType, Table


CATEGORY_SEED = [
    {"name": "Drinks", "accent": "#11b4aa", "visual": "DR"},
    {"name": "Burger", "accent": "#ff6f86", "visual": "BG"},
    {"name": "Pizza", "accent": "#ffb14d", "visual": "PZ"},
    {"name": "Bar BQ", "accent": "#7b8cff", "visual": "BB"},
    {"name": "Sides", "accent": "#66c7ff", "visual": "SD"},
]

def demo_product_image(emoji: str, start: str, end: str) -> str:
    svg = f"""
    <svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 320 240'>
      <defs>
        <linearGradient id='g' x1='0' y1='0' x2='1' y2='1'>
          <stop offset='0%' stop-color='{start}' />
          <stop offset='100%' stop-color='{end}' />
        </linearGradient>
      </defs>
      <rect width='320' height='240' rx='38' fill='url(#g)' />
      <circle cx='256' cy='58' r='44' fill='{end}' fill-opacity='0.24' />
      <ellipse cx='160' cy='196' rx='70' ry='16' fill='#102040' fill-opacity='0.12' />
      <text x='160' y='152' text-anchor='middle' font-size='108'>{emoji}</text>
    </svg>
    """.strip()
    return "data:image/svg+xml;charset=UTF-8," + quote(svg)


PRODUCT_SEED = [
    {"name": "Sprite", "barcode": "DR-001", "category": "Drinks", "image_url": demo_product_image("&#x1F964;", "#d7fff5", "#11b4aa"), "visual": "SP", "accent": "#11b4aa", "variants": [("Regular", 90), ("Half Liter", 150), ("1.5 Liter", 240)]},
    {"name": "Double Zinger", "barcode": "BG-101", "category": "Burger", "image_url": demo_product_image("&#x1F354;", "#ffe2e8", "#ff6f86"), "visual": "DZ", "accent": "#ff6f86", "variants": [("Regular", 480)]},
    {"name": "Chicken Burger", "barcode": "BG-102", "category": "Burger", "image_url": demo_product_image("&#x1F354;", "#ffe7dc", "#ff7e67"), "visual": "CB", "accent": "#ff7e67", "variants": [("Regular", 350)]},
    {"name": "Beef Burger", "barcode": "BG-103", "category": "Burger", "image_url": demo_product_image("&#x1F354;", "#ffe8d9", "#ff9a69"), "visual": "BF", "accent": "#ff9a69", "variants": [("Regular", 390)]},
    {"name": "Chicken Fajita", "barcode": "PZ-201", "category": "Pizza", "image_url": demo_product_image("&#x1F355;", "#fff1d7", "#ffb14d"), "visual": "CF", "accent": "#ffb14d", "variants": [("Small", 640), ("Medium", 800), ("Large", 1040)]},
    {"name": "Chicken Tikka", "barcode": "PZ-202", "category": "Pizza", "image_url": demo_product_image("&#x1F355;", "#fff0d8", "#f7933d"), "visual": "CT", "accent": "#f7933d", "variants": [("Small", 620), ("Medium", 780), ("Large", 980)]},
    {"name": "Beef Kabab", "barcode": "BB-301", "category": "Bar BQ", "image_url": demo_product_image("&#x1F362;", "#ecebff", "#7b8cff"), "visual": "BK", "accent": "#7b8cff", "variants": [("1 Pcs", 210), ("Platter", 620)]},
    {"name": "Chicken Malai Boti", "barcode": "BB-302", "category": "Bar BQ", "image_url": demo_product_image("&#x1F362;", "#efe9ff", "#8e7dff"), "visual": "MB", "accent": "#8e7dff", "variants": [("Plate", 590)]},
    {"name": "Chicken Wings", "barcode": "SD-401", "category": "Sides", "image_url": demo_product_image("&#x1F357;", "#def4ff", "#66c7ff"), "visual": "CW", "accent": "#66c7ff", "variants": [("6 Pcs", 320)]},
    {"name": "Samosa", "barcode": "SD-402", "category": "Sides", "image_url": demo_product_image("&#x1F95F;", "#ddf1ff", "#5ab5ff"), "visual": "SM", "accent": "#5ab5ff", "variants": [("1 Pcs", 80), ("2 Pcs", 150)]},
]

TABLE_SEED = [
    ("Table 1", "Main Hall", 4), ("Table 2", "Main Hall", 4), ("Table 3", "Main Hall", 4), ("Table 4", "Main Hall", 4),
    ("Table 5", "Terrace", 6), ("Table 6", "Terrace", 6), ("Table 7", "Family", 4), ("Table 8", "Family", 4),
    ("Table 9", "Family", 4), ("Table 10", "Family", 4), ("Table 11", "Outdoor", 2), ("Table 12", "Outdoor", 2),
    ("Table 13", "Outdoor", 2), ("Table 14", "Outdoor", 2), ("Table 15", "VIP", 8), ("Table 16", "VIP", 8),
]

STAFF_TYPE_SEED = ["Waiter", "Cashier", "Kitchen", "Manager", "Rider"]
STAFF_SEED = [
    {"name": "Bilal", "staff_type": "Waiter", "phone": "0300-0001111", "address": "Phase 6"},
    {"name": "Raza", "staff_type": "Waiter", "phone": "0300-0001112", "address": "PECHS"},
    {"name": "ABC", "staff_type": "Waiter", "phone": "0300-0001113", "address": "Defence"},
    {"name": "Waqas", "staff_type": "Cashier", "phone": "0300-0001114", "address": "Gulshan"},
    {"name": "Maham", "staff_type": "Manager", "phone": "0300-0001115", "address": "Clifton"},
    {"name": "Daniyal", "staff_type": "Rider", "phone": "0300-0001116", "address": "Garden"},
    {"name": "Hassan", "staff_type": "Rider", "phone": "0300-0001117", "address": "Nazimabad"},
]


@transaction.atomic
def reset_demo_data():
    KOTTicket.objects.all().delete()
    OrderLog.objects.all().delete()
    OrderItem.objects.all().delete()
    Order.objects.all().delete()
    ProductVariant.objects.all().delete()
    Product.objects.all().delete()
    Category.objects.all().delete()
    Staff.objects.all().delete()
    StaffType.objects.all().delete()
    Table.objects.all().delete()
    RestaurantProfile.objects.all().delete()

    profile = RestaurantProfile.objects.create(
        business_name="Fork & Ember",
        location="Clifton Block 5, Karachi",
        service_mode="Touchscreen-first web",
        kitchen_printer="KOT thermal layout pending Django phase",
        accent_mode="Coral + navy",
    )

    categories = {}
    for item in CATEGORY_SEED:
        categories[item["name"]] = Category.objects.create(**item)

    products = {}
    for seed_entry in PRODUCT_SEED:
        product_data = seed_entry.copy()
        category_name = product_data.pop("category")
        variants = product_data.pop("variants")
        product = Product.objects.create(category=categories[category_name], **product_data)
        products[product.name] = product
        for index, (title, price) in enumerate(variants, start=1):
            ProductVariant.objects.create(product=product, title=title, price=Decimal(str(price)), display_order=index)

    tables = {}
    for name, zone, seats in TABLE_SEED:
        tables[name] = Table.objects.create(name=name, zone=zone, seats=seats)

    staff_types = {}
    for name in STAFF_TYPE_SEED:
        staff_types[name] = StaffType.objects.create(name=name)

    staff_map = {}
    for seed_entry in STAFF_SEED:
        entry = seed_entry.copy()
        staff_type_name = entry.pop("staff_type")
        member = Staff.objects.create(staff_type=staff_types[staff_type_name], **entry)
        staff_map[member.name] = member

    draft_order = Order.objects.create(
        bill_no=1300,
        order_type=Order.OrderType.DINE_IN,
        table=tables["Table 1"],
        waiter=staff_map["Bilal"],
        status=Order.Status.DRAFT,
    )
    OrderItem.objects.create(order=draft_order, product=products["Double Zinger"], variant=products["Double Zinger"].variants.first(), line_id="2:2-regular", title="Double Zinger", variant_title="Regular", qty=1, unit_price=Decimal("480"))
    OrderItem.objects.create(order=draft_order, product=products["Sprite"], variant=products["Sprite"].variants.get(title="Half Liter"), line_id="1:1-half", title="Sprite", variant_title="Half Liter", qty=1, unit_price=Decimal("150"))

    takeaway = Order.objects.create(bill_no=1299, order_type=Order.OrderType.TAKE_AWAY, status=Order.Status.SENT_TO_KITCHEN, submitted_at=timezone.now())
    OrderItem.objects.create(order=takeaway, product=products["Chicken Fajita"], variant=products["Chicken Fajita"].variants.get(title="Medium"), line_id="5:5-medium", title="Chicken Fajita", variant_title="Medium", qty=1, unit_price=Decimal("800"))
    OrderItem.objects.create(order=takeaway, product=products["Samosa"], variant=products["Samosa"].variants.get(title="2 Pcs"), line_id="10:10-2pc", title="Samosa", variant_title="2 Pcs", qty=1, unit_price=Decimal("150"))
    KOTTicket.objects.create(order=takeaway, status=KOTTicket.Status.PENDING)

    complete = Order.objects.create(bill_no=1298, order_type=Order.OrderType.DINE_IN, table=tables["Table 3"], waiter=staff_map["Raza"], status=Order.Status.KITCHEN_COMPLETE, submitted_at=timezone.now(), completed_at=timezone.now())
    OrderItem.objects.create(order=complete, product=products["Beef Kabab"], variant=products["Beef Kabab"].variants.get(title="1 Pcs"), line_id="7:7-piece", title="Beef Kabab", variant_title="1 Pcs", qty=2, unit_price=Decimal("210"))
    OrderItem.objects.create(order=complete, product=products["Sprite"], variant=products["Sprite"].variants.get(title="Regular"), line_id="1:1-regular", title="Sprite", variant_title="Regular", qty=1, unit_price=Decimal("90"))
    KOTTicket.objects.create(order=complete, status=KOTTicket.Status.COMPLETE, completed_at=timezone.now())

    paid = Order.objects.create(bill_no=1297, order_type=Order.OrderType.DINE_IN, table=tables["Table 5"], waiter=staff_map["Bilal"], status=Order.Status.PAID, submitted_at=timezone.now(), completed_at=timezone.now(), paid_at=timezone.now())
    OrderItem.objects.create(order=paid, product=products["Chicken Tikka"], variant=products["Chicken Tikka"].variants.get(title="Medium"), line_id="6:6-medium", title="Chicken Tikka", variant_title="Medium", qty=1, unit_price=Decimal("780"))
    OrderItem.objects.create(order=paid, product=products["Sprite"], variant=products["Sprite"].variants.get(title="1.5 Liter"), line_id="1:1-large", title="Sprite", variant_title="1.5 Liter", qty=1, unit_price=Decimal("240"))

    delivery = Order.objects.create(
        bill_no=1296,
        order_type=Order.OrderType.DELIVERY,
        rider=staff_map["Daniyal"],
        delivery_location="Clifton Block 2, near Teen Talwar",
        status=Order.Status.SENT_TO_KITCHEN,
        submitted_at=timezone.now(),
    )
    OrderItem.objects.create(order=delivery, product=products["Chicken Burger"], variant=products["Chicken Burger"].variants.first(), line_id="3:3-regular", title="Chicken Burger", variant_title="Regular", qty=2, unit_price=Decimal("350"))
    OrderItem.objects.create(order=delivery, product=products["Chicken Wings"], variant=products["Chicken Wings"].variants.first(), line_id="9:9-6pc", title="Chicken Wings", variant_title="6 Pcs", qty=1, unit_price=Decimal("320"))
    KOTTicket.objects.create(order=delivery, status=KOTTicket.Status.PENDING)

    return profile


def ensure_demo_data():
    if not Category.objects.exists():
        reset_demo_data()
        return

    rider_type, _ = StaffType.objects.get_or_create(name="Rider", defaults={"is_active": True})
    Staff.objects.get_or_create(name="Daniyal", defaults={"staff_type": rider_type, "phone": "0300-0001116", "address": "Garden", "is_active": True})
    Staff.objects.get_or_create(name="Hassan", defaults={"staff_type": rider_type, "phone": "0300-0001117", "address": "Nazimabad", "is_active": True})
