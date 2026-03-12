from django.urls import path
from . import views

urlpatterns = [
    path("", views.home, name="home"),
    path("dashboard/", views.dashboard, name="dashboard"),
    path("categories/", views.categories, name="categories"),
    path("products/", views.products, name="products"),
    path("tables/", views.tables, name="tables"),
    path("staff/", views.staff, name="staff"),
    path("kitchen/", views.kitchen, name="kitchen"),
    path("reports/", views.reports, name="reports"),
    path("settings/", views.settings_page, name="settings"),
    path("pos/", views.pos, name="pos"),
]
