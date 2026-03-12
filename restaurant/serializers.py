from rest_framework import serializers

from .models import Category, KOTTicket, Order, OrderItem, OrderLog, Product, ProductVariant, RestaurantProfile, Staff, StaffType, Table


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ["id", "name", "accent", "visual", "is_active", "updated_at"]


class ProductVariantSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductVariant
        fields = ["id", "title", "price", "display_order"]


class ProductSerializer(serializers.ModelSerializer):
    variants = ProductVariantSerializer(many=True, required=False)
    category_name = serializers.CharField(source="category.name", read_only=True)
    category_accent = serializers.CharField(source="category.accent", read_only=True)
    category_id = serializers.PrimaryKeyRelatedField(source="category", queryset=Category.objects.all())
    display_image_url = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = ["id", "name", "barcode", "image_url", "image_file", "display_image_url", "category_id", "category_name", "category_accent", "visual", "accent", "is_active", "variants"]

    def get_display_image_url(self, obj):
        request = self.context.get("request")
        if obj.image_file:
            url = obj.image_file.url
            return request.build_absolute_uri(url) if request else url
        return obj.image_url


class TableCurrentOrderSerializer(serializers.ModelSerializer):
    total = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    waiter_name = serializers.CharField(source="waiter.name", read_only=True)

    class Meta:
        model = Order
        fields = ["id", "bill_no", "status", "waiter_name", "total"]


class TableSerializer(serializers.ModelSerializer):
    current_order = serializers.SerializerMethodField()
    status = serializers.SerializerMethodField()

    class Meta:
        model = Table
        fields = ["id", "name", "zone", "seats", "status", "current_order"]

    def get_current_order(self, obj):
        order = obj.current_order
        return TableCurrentOrderSerializer(order).data if order else None

    def get_status(self, obj):
        return "Occupied" if obj.current_order else "Available"


class StaffTypeSerializer(serializers.ModelSerializer):
    class Meta:
        model = StaffType
        fields = ["id", "name", "is_active"]


class StaffSerializer(serializers.ModelSerializer):
    staff_type_name = serializers.CharField(source="staff_type.name", read_only=True)
    staff_type_id = serializers.PrimaryKeyRelatedField(source="staff_type", queryset=StaffType.objects.all())

    class Meta:
        model = Staff
        fields = ["id", "name", "staff_type_id", "staff_type_name", "phone", "address", "is_active"]


class OrderItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderItem
        fields = ["id", "line_id", "product", "variant", "title", "variant_title", "qty", "unit_price"]


class OrderLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderLog
        fields = ["id", "action", "reason", "created_at"]


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True)
    logs = OrderLogSerializer(many=True, read_only=True)
    total = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    table_name = serializers.CharField(source="table.name", read_only=True)
    waiter_name = serializers.CharField(source="waiter.name", read_only=True)
    rider_name = serializers.CharField(source="rider.name", read_only=True)

    class Meta:
        model = Order
        fields = [
            "id", "bill_no", "order_type", "table", "table_name", "waiter", "waiter_name", "rider", "rider_name",
            "delivery_location", "status", "created_at", "updated_at", "submitted_at", "completed_at", "paid_at", "cancelled_at", "items", "total", "logs",
        ]


class KOTTicketSerializer(serializers.ModelSerializer):
    order = OrderSerializer(read_only=True)

    class Meta:
        model = KOTTicket
        fields = ["id", "order", "status", "printed_at", "completed_at"]


class RestaurantProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = RestaurantProfile
        fields = ["id", "business_name", "location", "service_mode", "kitchen_printer", "accent_mode", "updated_at"]
