import json
from decimal import Decimal

from django.conf import settings
from django.core.cache import cache
from django.test import Client, TestCase, override_settings
from unittest import mock

from .demo_seed import reset_demo_data
from .models import OrderItem, Product
from .throttles import OrderWriteThrottle


@override_settings(DEBUG=True)
class PosSecurityTests(TestCase):
    def setUp(self):
        cache.clear()
        reset_demo_data()

    def tearDown(self):
        cache.clear()

    def test_order_submission_recalculates_prices_server_side(self):
        product = Product.objects.get(name="Chicken Fajita")
        variant = product.variants.get(title="Large")

        response = Client(HTTP_HOST="localhost").post(
            "/api/v1/orders/",
            data=json.dumps({
                "order_type": "TakeAway",
                "items": [
                    {
                        "line_id": "tampered-line",
                        "product_id": product.id,
                        "variant_id": variant.id,
                        "title": "Tampered title",
                        "variant_title": "Fake size",
                        "qty": 2,
                        "unit_price": "0.01",
                    }
                ],
            }),
            content_type="application/json",
            REMOTE_ADDR="127.0.0.1",
        )

        self.assertEqual(response.status_code, 201)
        payload = response.json()
        self.assertEqual(payload["items"][0]["title"], "Chicken Fajita")
        self.assertEqual(payload["items"][0]["variant_title"], "Large")
        self.assertEqual(Decimal(payload["items"][0]["unit_price"]), variant.price)

        saved_item = OrderItem.objects.get(line_id="tampered-line")
        self.assertEqual(saved_item.title, "Chicken Fajita")
        self.assertEqual(saved_item.variant_title, "Large")
        self.assertEqual(saved_item.unit_price, variant.price)

    def test_api_requires_local_debug_or_authenticated_access(self):
        response = Client(HTTP_HOST="localhost").get("/api/v1/orders/", REMOTE_ADDR="10.10.10.10")
        self.assertEqual(response.status_code, 403)

    def test_order_submission_is_rate_limited(self):
        product = Product.objects.get(name="Double Zinger")
        variant = product.variants.first()
        payload = json.dumps({
            "order_type": "TakeAway",
            "items": [
                {
                    "line_id": "rate-line",
                    "product_id": product.id,
                    "variant_id": variant.id,
                    "qty": 1,
                    "unit_price": str(variant.price),
                }
            ],
        })

        with mock.patch.object(OrderWriteThrottle, "get_rate", return_value="1/minute"):
            first = Client(HTTP_HOST="localhost").post("/api/v1/orders/", data=payload, content_type="application/json", REMOTE_ADDR="127.0.0.1")
            second = Client(HTTP_HOST="localhost").post("/api/v1/orders/", data=payload, content_type="application/json", REMOTE_ADDR="127.0.0.1")

        self.assertEqual(first.status_code, 201)
        self.assertEqual(second.status_code, 429)
