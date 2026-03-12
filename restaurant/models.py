from decimal import Decimal

from django.db import models
from django.db.models import Max, Sum


class RestaurantProfile(models.Model):
    business_name = models.CharField(max_length=120, default="Fork & Ember")
    location = models.CharField(max_length=200, blank=True)
    service_mode = models.CharField(max_length=120, default="Touchscreen-first web")
    kitchen_printer = models.TextField(blank=True)
    accent_mode = models.CharField(max_length=120, default="Coral + navy")
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.business_name


class Category(models.Model):
    name = models.CharField(max_length=120)
    accent = models.CharField(max_length=32, default="#ff6f86")
    visual = models.CharField(max_length=8, default="CT")
    is_active = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Product(models.Model):
    category = models.ForeignKey(Category, on_delete=models.CASCADE, related_name="products")
    name = models.CharField(max_length=120)
    barcode = models.CharField(max_length=60, blank=True)
    image_url = models.TextField(blank=True)
    image_file = models.FileField(upload_to="products/", blank=True)
    visual = models.CharField(max_length=8, default="PD")
    accent = models.CharField(max_length=32, default="#ff6f86")
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class ProductVariant(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="variants")
    title = models.CharField(max_length=120)
    price = models.DecimalField(max_digits=10, decimal_places=2)
    display_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["display_order", "id"]

    def __str__(self):
        return f"{self.product.name} - {self.title}"


class Table(models.Model):
    name = models.CharField(max_length=120)
    zone = models.CharField(max_length=120, default="Main Hall")
    seats = models.PositiveIntegerField(default=4)

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return self.name

    @property
    def current_order(self):
        return self.orders.exclude(status__in=[Order.Status.PAID, Order.Status.CANCELLED]).order_by("-updated_at").first()


class StaffType(models.Model):
    name = models.CharField(max_length=120)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Staff(models.Model):
    staff_type = models.ForeignKey(StaffType, on_delete=models.PROTECT, related_name="staff")
    name = models.CharField(max_length=120)
    phone = models.CharField(max_length=50, blank=True)
    address = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Order(models.Model):
    class OrderType(models.TextChoices):
        DINE_IN = "DineIn", "Dine In"
        TAKE_AWAY = "TakeAway", "Take Away"
        DELIVERY = "Delivery", "Delivery"

    class Status(models.TextChoices):
        DRAFT = "Draft", "Draft"
        SENT_TO_KITCHEN = "SentToKitchen", "Sent To Kitchen"
        KITCHEN_COMPLETE = "KitchenComplete", "Kitchen Complete"
        PAID = "Paid", "Paid"
        CANCELLED = "Cancelled", "Cancelled"

    bill_no = models.PositiveIntegerField(unique=True)
    order_type = models.CharField(max_length=20, choices=OrderType.choices, default=OrderType.TAKE_AWAY)
    table = models.ForeignKey(Table, on_delete=models.SET_NULL, null=True, blank=True, related_name="orders")
    waiter = models.ForeignKey(Staff, on_delete=models.SET_NULL, null=True, blank=True, related_name="orders")
    rider = models.ForeignKey(Staff, on_delete=models.SET_NULL, null=True, blank=True, related_name="delivery_orders")
    delivery_location = models.CharField(max_length=240, blank=True)
    status = models.CharField(max_length=24, choices=Status.choices, default=Status.DRAFT)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    submitted_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    paid_at = models.DateTimeField(null=True, blank=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-bill_no"]

    def __str__(self):
        return f"Bill #{self.bill_no}"

    @property
    def total(self):
        total = self.items.aggregate(total=Sum(models.F("qty") * models.F("unit_price"), output_field=models.DecimalField(max_digits=12, decimal_places=2)))["total"]
        return total or Decimal("0.00")

    @classmethod
    def next_bill_no(cls):
        return (cls.objects.aggregate(max_bill=Max("bill_no"))["max_bill"] or 1295) + 1


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey(Product, on_delete=models.SET_NULL, null=True, blank=True, related_name="order_items")
    variant = models.ForeignKey(ProductVariant, on_delete=models.SET_NULL, null=True, blank=True, related_name="order_items")
    line_id = models.CharField(max_length=120)
    title = models.CharField(max_length=120)
    variant_title = models.CharField(max_length=120, blank=True)
    qty = models.PositiveIntegerField(default=1)
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return f"{self.title} x{self.qty}"


class OrderLog(models.Model):
    class Action(models.TextChoices):
        CANCELLED = "Cancelled", "Cancelled"

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="logs")
    action = models.CharField(max_length=40, choices=Action.choices)
    reason = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return f"{self.order} - {self.action}"


class KOTTicket(models.Model):
    class Status(models.TextChoices):
        PENDING = "Pending", "Pending"
        COMPLETE = "Complete", "Complete"

    order = models.OneToOneField(Order, on_delete=models.CASCADE, related_name="kot_ticket")
    status = models.CharField(max_length=24, choices=Status.choices, default=Status.PENDING)
    printed_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f"KOT {self.order.bill_no}"
