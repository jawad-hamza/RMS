from decimal import Decimal
import json

from django.db import transaction
from django.db.models import Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import SAFE_METHODS
from rest_framework.response import Response
from rest_framework.views import APIView

from .demo_seed import ensure_demo_data, reset_demo_data
from .models import Category, KOTTicket, Order, OrderItem, OrderLog, Product, ProductVariant, RestaurantProfile, Staff, StaffType, Table
from .permissions import DemoResetPermission, PrototypeOperatorPermission
from .serializers import CategorySerializer, OrderSerializer, ProductSerializer, RestaurantProfileSerializer, StaffSerializer, StaffTypeSerializer, TableSerializer
from .throttles import ApiRequestThrottle, DemoResetThrottle, OrderWriteThrottle, WriteActionThrottle


class DemoDataMixin:
    def initial(self, request, *args, **kwargs):
        response = super().initial(request, *args, **kwargs)
        ensure_demo_data()
        return response


class ProtectedApiMixin:
    permission_classes = [PrototypeOperatorPermission]
    throttle_classes = [ApiRequestThrottle]


class WriteThrottledMixin:
    write_throttle_classes = [WriteActionThrottle]

    def get_throttles(self):
        throttle_classes = list(getattr(self, "throttle_classes", []))
        request_method = getattr(self.request, "method", "GET").upper()
        if request_method not in SAFE_METHODS:
            throttle_classes.extend(getattr(self, "write_throttle_classes", []))
        return [throttle() for throttle in throttle_classes]


def sync_product_variants(product, variants):
    product.variants.all().delete()
    for index, variant in enumerate(variants, start=1):
        ProductVariant.objects.create(
            product=product,
            title=variant.get("title", "").strip(),
            price=Decimal(str(variant.get("price", 0))),
            display_order=index,
        )


def parse_variants_payload(raw_variants):
    if isinstance(raw_variants, str):
        try:
            raw_variants = json.loads(raw_variants)
        except json.JSONDecodeError:
            return []
    return raw_variants if isinstance(raw_variants, list) else []


def is_truthy(value):
    return str(value).strip().lower() in {"1", "true", "yes", "on"}


def normalize_order_type(order_type):
    value = str(order_type or Order.OrderType.TAKE_AWAY).strip()
    valid_types = {choice for choice, _ in Order.OrderType.choices}
    if value not in valid_types:
        raise ValueError("Unsupported order type.")
    return value


def resolve_table(table_id):
    table = Table.objects.filter(pk=table_id).first()
    if not table:
        raise ValueError("Selected table was not found.")
    return table


def resolve_staff_member(staff_id, role_name):
    member = Staff.objects.filter(pk=staff_id, is_active=True, staff_type__name__iexact=role_name).first()
    if not member:
        raise ValueError(f"Selected {role_name.lower()} was not found.")
    return member


def normalize_order_items(raw_items):
    if not isinstance(raw_items, list):
        raise ValueError("Invalid order items payload.")

    normalized = []
    for index, raw_item in enumerate(raw_items, start=1):
        if not isinstance(raw_item, dict):
            raise ValueError("Each order item must be an object.")

        product_id = raw_item.get("product_id")
        variant_id = raw_item.get("variant_id")
        if not product_id or not variant_id:
            raise ValueError("Each order item must include both a product and a variant.")

        try:
            qty = int(raw_item.get("qty", 1))
        except (TypeError, ValueError):
            raise ValueError("Each order item quantity must be a whole number.")

        if qty < 1 or qty > 100:
            raise ValueError("Each order item quantity must be between 1 and 100.")

        product = Product.objects.filter(pk=product_id, is_active=True).first()
        if not product:
            raise ValueError("One or more selected products are unavailable.")

        variant = ProductVariant.objects.filter(pk=variant_id, product_id=product.id).first()
        if not variant:
            raise ValueError("One or more selected variants are unavailable.")

        line_id = str(raw_item.get("line_id", "")).strip() or f"{product.id}:{variant.id}:{index}"
        normalized.append({
            "line_id": line_id,
            "product": product,
            "variant": variant,
            "title": product.name,
            "variant_title": variant.title,
            "qty": qty,
            "unit_price": variant.price,
        })

    return normalized


class CategoryViewSet(DemoDataMixin, WriteThrottledMixin, ProtectedApiMixin, viewsets.ModelViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer

    @action(detail=True, methods=["post"])
    def toggle(self, request, pk=None):
        category = self.get_object()
        category.is_active = not category.is_active
        category.save(update_fields=["is_active", "updated_at"])
        return Response(CategorySerializer(category).data)


class ProductViewSet(DemoDataMixin, WriteThrottledMixin, ProtectedApiMixin, viewsets.ModelViewSet):
    queryset = Product.objects.select_related("category").prefetch_related("variants")
    serializer_class = ProductSerializer

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        variants = parse_variants_payload(request.data.get("variants", []))
        serializer_payload = request.data.copy()
        serializer_payload.pop("variants", None)
        serializer_payload.pop("clear_image_file", None)
        serializer = self.get_serializer(data=serializer_payload)
        serializer.is_valid(raise_exception=True)
        product = Product.objects.create(
            category=serializer.validated_data["category"],
            name=serializer.validated_data["name"],
            barcode=serializer.validated_data.get("barcode", ""),
            image_url=serializer.validated_data.get("image_url", ""),
            image_file=serializer.validated_data.get("image_file"),
            visual=serializer.validated_data.get("visual", "PD"),
            accent=serializer.validated_data.get("accent", "#ff6f86"),
            is_active=serializer.validated_data.get("is_active", True),
        )
        sync_product_variants(product, variants)
        return Response(self.get_serializer(product).data, status=status.HTTP_201_CREATED)

    @transaction.atomic
    def update(self, request, *args, **kwargs):
        product = self.get_object()
        variants = parse_variants_payload(request.data.get("variants", []))
        serializer_payload = request.data.copy()
        serializer_payload.pop("variants", None)
        serializer_payload.pop("clear_image_file", None)
        serializer = self.get_serializer(product, data=serializer_payload)
        serializer.is_valid(raise_exception=True)
        clear_image_file = is_truthy(request.data.get("clear_image_file"))

        for field in ["category", "name", "barcode", "image_url", "visual", "accent", "is_active"]:
            setattr(product, field, serializer.validated_data.get(field, getattr(product, field)))

        if clear_image_file and product.image_file and "image_file" not in serializer.validated_data:
            product.image_file.delete(save=False)
            product.image_file = None

        if "image_file" in serializer.validated_data:
            if product.image_file:
                product.image_file.delete(save=False)
            product.image_file = serializer.validated_data.get("image_file")

        product.save()
        sync_product_variants(product, variants)
        return Response(self.get_serializer(product).data)

    @action(detail=True, methods=["post"])
    def toggle(self, request, pk=None):
        product = self.get_object()
        product.is_active = not product.is_active
        product.save(update_fields=["is_active", "updated_at"])
        return Response(self.get_serializer(product).data)


class TableViewSet(DemoDataMixin, WriteThrottledMixin, ProtectedApiMixin, viewsets.ModelViewSet):
    queryset = Table.objects.all()
    serializer_class = TableSerializer


class StaffTypeViewSet(DemoDataMixin, WriteThrottledMixin, ProtectedApiMixin, viewsets.ModelViewSet):
    queryset = StaffType.objects.all()
    serializer_class = StaffTypeSerializer


class StaffViewSet(DemoDataMixin, WriteThrottledMixin, ProtectedApiMixin, viewsets.ModelViewSet):
    queryset = Staff.objects.select_related("staff_type")
    serializer_class = StaffSerializer

    def get_queryset(self):
        queryset = super().get_queryset()
        role = self.request.query_params.get("role")
        if role == "waiter":
            queryset = queryset.filter(staff_type__name__iexact="Waiter", is_active=True)
        if role == "rider":
            queryset = queryset.filter(staff_type__name__iexact="Rider", is_active=True)
        return queryset


class PosCatalogView(DemoDataMixin, ProtectedApiMixin, APIView):
    def get(self, request):
        categories = Category.objects.filter(is_active=True)
        products = Product.objects.filter(is_active=True).select_related("category").prefetch_related("variants")
        return Response({
            "categories": CategorySerializer(categories, many=True).data,
            "products": ProductSerializer(products, many=True, context={"request": request}).data,
        })


class DashboardSummaryView(DemoDataMixin, ProtectedApiMixin, APIView):
    def get(self, request):
        profile = RestaurantProfile.objects.first()
        paid_orders = Order.objects.filter(status=Order.Status.PAID)
        paid_total = paid_orders.aggregate(total=Sum("items__unit_price"))["total"] or Decimal("0")
        paid_total = sum((order.total for order in paid_orders), Decimal("0.00"))
        return Response({
            "business_name": profile.business_name if profile else "Fork & Ember",
            "total_categories": Category.objects.filter(is_active=True).count(),
            "total_products": Product.objects.filter(is_active=True).count(),
            "occupied_tables": sum(1 for table in Table.objects.all() if table.current_order),
            "pending_kitchen": Order.objects.filter(status=Order.Status.SENT_TO_KITCHEN).count(),
            "total_staff": Staff.objects.filter(is_active=True).count(),
            "paid_revenue": paid_total,
            "active_orders": Order.objects.exclude(status__in=[Order.Status.PAID, Order.Status.CANCELLED]).count(),
        })


class SettingsCurrentView(DemoDataMixin, WriteThrottledMixin, ProtectedApiMixin, APIView):
    def get_object(self):
        profile = RestaurantProfile.objects.first()
        if profile:
            return profile
        return RestaurantProfile.objects.create(business_name="Fork & Ember")

    def get(self, request):
        return Response(RestaurantProfileSerializer(self.get_object()).data)

    def patch(self, request):
        serializer = RestaurantProfileSerializer(self.get_object(), data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class ResetDemoView(DemoDataMixin, APIView):
    permission_classes = [DemoResetPermission]
    throttle_classes = [ApiRequestThrottle, DemoResetThrottle]

    def post(self, request):
        reset_demo_data()
        return Response({"detail": "Demo data reset."})


class OrderViewSet(DemoDataMixin, WriteThrottledMixin, ProtectedApiMixin, mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    queryset = Order.objects.select_related("table", "waiter", "rider").prefetch_related("items", "logs")
    serializer_class = OrderSerializer
    write_throttle_classes = [OrderWriteThrottle]

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        payload = request.data
        order_id = payload.get("order_id")
        raw_items = payload.get("items", [])

        try:
            order_type = normalize_order_type(payload.get("order_type", Order.OrderType.TAKE_AWAY))
            items = normalize_order_items(raw_items)
        except ValueError as error:
            return Response({"detail": str(error)}, status=status.HTTP_400_BAD_REQUEST)

        table_id = payload.get("table_id")
        waiter_id = payload.get("waiter_id")
        rider_id = payload.get("rider_id")
        delivery_location = str(payload.get("delivery_location", "")).strip()

        if not items:
            return Response({"detail": "Add at least one item before sending to kitchen."}, status=status.HTTP_400_BAD_REQUEST)
        if order_type == Order.OrderType.DINE_IN and not table_id:
            return Response({"detail": "Select a table for dine-in orders."}, status=status.HTTP_400_BAD_REQUEST)
        if order_type == Order.OrderType.DINE_IN and not waiter_id:
            return Response({"detail": "Select a waiter for dine-in orders."}, status=status.HTTP_400_BAD_REQUEST)
        if order_type == Order.OrderType.DELIVERY and not delivery_location:
            return Response({"detail": "Add a delivery location before sending to kitchen."}, status=status.HTTP_400_BAD_REQUEST)
        if order_type == Order.OrderType.DELIVERY and not rider_id:
            return Response({"detail": "Select a rider before sending a delivery order."}, status=status.HTTP_400_BAD_REQUEST)

        try:
            table = resolve_table(table_id) if order_type == Order.OrderType.DINE_IN else None
            waiter = resolve_staff_member(waiter_id, "Waiter") if order_type == Order.OrderType.DINE_IN else None
            rider = resolve_staff_member(rider_id, "Rider") if order_type == Order.OrderType.DELIVERY else None
        except ValueError as error:
            return Response({"detail": str(error)}, status=status.HTTP_400_BAD_REQUEST)

        if order_id:
            order = get_object_or_404(Order.objects.select_for_update(), pk=order_id)
            if order.status == Order.Status.PAID:
                return Response({"detail": "Paid bills cannot be edited."}, status=status.HTTP_400_BAD_REQUEST)
            if order.status == Order.Status.CANCELLED:
                return Response({"detail": "Cancelled bills cannot be edited."}, status=status.HTTP_400_BAD_REQUEST)
            order.items.all().delete()
        else:
            order = Order.objects.create(bill_no=Order.next_bill_no())

        order.order_type = order_type
        order.table = table
        order.waiter = waiter
        order.rider = rider
        order.delivery_location = delivery_location if order_type == Order.OrderType.DELIVERY else ""
        order.status = Order.Status.SENT_TO_KITCHEN
        order.submitted_at = timezone.now()
        order.save()

        for item in items:
            OrderItem.objects.create(
                order=order,
                product=item["product"],
                variant=item["variant"],
                line_id=item["line_id"],
                title=item["title"],
                variant_title=item["variant_title"],
                qty=item["qty"],
                unit_price=item["unit_price"],
            )

        KOTTicket.objects.update_or_create(order=order, defaults={"status": KOTTicket.Status.PENDING})
        return Response(self.get_serializer(order).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def mark_complete(self, request, pk=None):
        order = self.get_object()
        if order.status == Order.Status.CANCELLED:
            return Response({"detail": "Cancelled bills cannot be completed."}, status=status.HTTP_400_BAD_REQUEST)
        order.status = Order.Status.KITCHEN_COMPLETE
        order.completed_at = timezone.now()
        order.save(update_fields=["status", "completed_at", "updated_at"])
        KOTTicket.objects.update_or_create(order=order, defaults={"status": KOTTicket.Status.COMPLETE, "completed_at": timezone.now()})
        return Response(self.get_serializer(order).data)

    @action(detail=True, methods=["post"])
    def mark_paid(self, request, pk=None):
        order = self.get_object()
        if order.status == Order.Status.CANCELLED:
            return Response({"detail": "Cancelled bills cannot be marked paid."}, status=status.HTTP_400_BAD_REQUEST)
        order.status = Order.Status.PAID
        order.paid_at = timezone.now()
        order.save(update_fields=["status", "paid_at", "updated_at"])
        return Response(self.get_serializer(order).data)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def cancel(self, request, pk=None):
        order = self.get_object()
        reason = str(request.data.get("reason", "")).strip()

        if not reason:
            return Response({"detail": "Enter a cancellation reason."}, status=status.HTTP_400_BAD_REQUEST)
        if order.status == Order.Status.PAID:
            return Response({"detail": "Paid bills cannot be cancelled."}, status=status.HTTP_400_BAD_REQUEST)
        if order.status == Order.Status.CANCELLED:
            return Response({"detail": "Bill is already cancelled."}, status=status.HTTP_400_BAD_REQUEST)

        order.status = Order.Status.CANCELLED
        order.cancelled_at = timezone.now()
        order.save(update_fields=["status", "cancelled_at", "updated_at"])
        KOTTicket.objects.update_or_create(
            order=order,
            defaults={"status": KOTTicket.Status.COMPLETE, "completed_at": timezone.now()},
        )
        OrderLog.objects.create(order=order, action=OrderLog.Action.CANCELLED, reason=reason)
        order.refresh_from_db()
        return Response(self.get_serializer(order).data)


class KitchenQueueView(DemoDataMixin, ProtectedApiMixin, APIView):
    def get(self, request):
        tickets = KOTTicket.objects.filter(status=KOTTicket.Status.PENDING).select_related("order", "order__table", "order__waiter", "order__rider").prefetch_related("order__items")
        return Response(OrderSerializer([ticket.order for ticket in tickets], many=True).data)
