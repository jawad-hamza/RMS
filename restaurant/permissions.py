from django.conf import settings
from rest_framework.permissions import BasePermission


LOCAL_IPS = {"127.0.0.1", "::1", "localhost"}


def is_local_request(request):
    forwarded_for = str(request.META.get("HTTP_X_FORWARDED_FOR", "")).split(",")[0].strip()
    remote_addr = str(request.META.get("REMOTE_ADDR", "")).strip()
    return forwarded_for in LOCAL_IPS or remote_addr in LOCAL_IPS


class PrototypeOperatorPermission(BasePermission):
    message = "Authentication is required outside local development."

    def has_permission(self, request, view):
        user = getattr(request, "user", None)
        if user and user.is_authenticated:
            return True
        return settings.DEBUG and is_local_request(request)


class DemoResetPermission(BasePermission):
    message = "Demo reset is available only from localhost while DEBUG is enabled."

    def has_permission(self, request, view):
        return settings.DEBUG and is_local_request(request)
