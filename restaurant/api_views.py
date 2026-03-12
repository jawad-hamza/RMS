from decimal import Decimal
import json

from django.db import transaction
from django.db.models import Sum
from django.utils import timezone
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from .demo_seed import ensure_demo_data, reset_demo_data
from .models import Category, KOTTicket, Order, OrderItem, OrderLog, Product, ProductVariant, RestaurantProfile, Staff, StaffType, Table
from .serializers import CategorySerializer, OrderSerializer, ProductSerializer, RestaurantProfileSerializer, StaffSerializer, StaffTypeSerializer, TableSerializer


class DemoDataMixin:
    def initial(self, request, *args, **kwargs):
        ensure_demo_data()
        return super().initial(request, *args, **kwargs)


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


class CategoryViewSet(DemoDataMixin, viewsets.ModelViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer

    @action(detail=True, methods=["post"])
    def toggle(self, request, pk=None):
        category = self.get_object()
        category.is_active = not category.is_active
        category.save(update_fields=["is_active", "updated_at"])
        return Response(CategorySerializer(category).data)


class ProductViewSet(DemoDataMixin, viewsets.ModelViewSet):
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


class TableViewSet(DemoDataMixin, viewsets.ModelViewSet):
    queryset = Table.objects.all()
    serializer_class = TableSerializer


class StaffTypeViewSet(DemoDataMixin, viewsets.ModelViewSet):
    queryset = StaffType.objects.all()
    serializer_class = StaffTypeSerializer


class StaffViewSet(DemoDataMixin, viewsets.ModelViewSet):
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


class PosCatalogView(DemoDataMixin, APIView):
    def get(self, request):
        categories = Category.objects.filter(is_active=True)
        products = Product.objects.filter(is_active=True).select_related("category").prefetch_related("variants")
        return Response({
            "categories": CategorySerializer(categories, many=True).data,
            "products": ProductSerializer(products, many=True).data,
        })


class DashboardSummaryView(DemoDataMixin, APIView):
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


class SettingsCurrentView(DemoDataMixin, APIView):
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
    def post(self, request):
        reset_demo_data()
        return Response({"detail": "Demo data reset."})


class OrderViewSet(DemoDataMixin, mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    queryset = Order.objects.select_related("table", "waiter", "rider").prefetch_related("items", "logs")
    serializer_class = OrderSerializer

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        payload = request.data
        order_id = payload.get("order_id")
        items = payload.get("items", [])
        order_type = payload.get("order_type", Order.OrderType.TAKE_AWAY)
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

        if order_id:
            order = Order.objects.get(pk=order_id)
            if order.status == Order.Status.PAID:
                return Response({"detail": "Paid bills cannot be edited."}, status=status.HTTP_400_BAD_REQUEST)
            if order.status == Order.Status.CANCELLED:
                return Response({"detail": "Cancelled bills cannot be edited."}, status=status.HTTP_400_BAD_REQUEST)
            order.items.all().delete()
        else:
            order = Order.objects.create(bill_no=Order.next_bill_no())

        order.order_type = order_type
        order.table_id = table_id if order_type == Order.OrderType.DINE_IN else None
        order.waiter_id = waiter_id if order_type == Order.OrderType.DINE_IN else None
        order.rider_id = rider_id if order_type == Order.OrderType.DELIVERY else None
        order.delivery_location = delivery_location if order_type == Order.OrderType.DELIVERY else ""
        order.status = Order.Status.SENT_TO_KITCHEN
        order.submitted_at = timezone.now()
        order.save()

        for item in items:
            OrderItem.objects.create(
                order=order,
                product_id=item.get("product_id") or None,
                variant_id=item.get("variant_id") or None,
                line_id=item.get("line_id", ""),
                title=item.get("title", ""),
                variant_title=item.get("variant_title", ""),
                qty=int(item.get("qty", 1)),
                unit_price=Decimal(str(item.get("unit_price", 0))),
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


class KitchenQueueView(DemoDataMixin, APIView):
    def get(self, request):
        tickets = KOTTicket.objects.filter(status=KOTTicket.Status.PENDING).select_related("order", "order__table", "order__waiter", "order__rider").prefetch_related("order__items")
        return Response(OrderSerializer([ticket.order for ticket in tickets], many=True).data)
