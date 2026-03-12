from django.shortcuts import render
from django.views.decorators.csrf import ensure_csrf_cookie


@ensure_csrf_cookie
def _screen(request, title, app_name, page_slug, template_name):
    return render(request, template_name, {
        "page_title": title,
        "app_name": app_name,
        "page_slug": page_slug,
    })


@ensure_csrf_cookie
def home(request):
    return render(request, "restaurant/launch.html")


def dashboard(request):
    return _screen(request, "Dashboard", "admin", "dashboard", "restaurant/admin_screen.html")


def categories(request):
    return _screen(request, "Categories", "admin", "categories", "restaurant/admin_screen.html")


def products(request):
    return _screen(request, "Products", "admin", "products", "restaurant/admin_screen.html")


def tables(request):
    return _screen(request, "Tables", "admin", "tables", "restaurant/admin_screen.html")


def staff(request):
    return _screen(request, "Staff", "admin", "staff", "restaurant/admin_screen.html")


def kitchen(request):
    return _screen(request, "Kitchen", "admin", "kitchen", "restaurant/admin_screen.html")


def reports(request):
    return _screen(request, "Reports", "admin", "reports", "restaurant/admin_screen.html")


def settings_page(request):
    return _screen(request, "Settings", "admin", "settings", "restaurant/admin_screen.html")


def pos(request):
    return _screen(request, "POS", "pos", "pos", "restaurant/pos_screen.html")

