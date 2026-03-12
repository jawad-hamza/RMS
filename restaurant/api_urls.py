from django.conf import settings
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .api_views import CategoryViewSet, DashboardSummaryView, KitchenQueueView, OrderViewSet, PosCatalogView, ProductViewSet, ResetDemoView, SettingsCurrentView, StaffTypeViewSet, StaffViewSet, TableViewSet

router = DefaultRouter()
router.register("categories", CategoryViewSet, basename="category")
router.register("products", ProductViewSet, basename="product")
router.register("tables", TableViewSet, basename="table")
router.register("staff-types", StaffTypeViewSet, basename="staff-type")
router.register("staff", StaffViewSet, basename="staff")
router.register("orders", OrderViewSet, basename="order")

urlpatterns = [
    path("dashboard/summary/", DashboardSummaryView.as_view(), name="dashboard-summary"),
    path("catalog/pos/", PosCatalogView.as_view(), name="catalog-pos"),
    path("kitchen/queue/", KitchenQueueView.as_view(), name="kitchen-queue"),
    path("settings/current/", SettingsCurrentView.as_view(), name="settings-current"),
    path("", include(router.urls)),
]

if settings.DEBUG:
    urlpatterns.append(path("settings/reset-demo/", ResetDemoView.as_view(), name="settings-reset-demo"))
