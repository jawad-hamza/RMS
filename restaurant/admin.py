from django.contrib import admin
from .models import Category, KOTTicket, Order, OrderItem, Product, ProductVariant, RestaurantProfile, Staff, StaffType, Table

admin.site.register(RestaurantProfile)
admin.site.register(Category)
admin.site.register(Product)
admin.site.register(ProductVariant)
admin.site.register(Table)
admin.site.register(StaffType)
admin.site.register(Staff)
admin.site.register(Order)
admin.site.register(OrderItem)
admin.site.register(KOTTicket)
