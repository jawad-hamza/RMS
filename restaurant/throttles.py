from rest_framework.throttling import SimpleRateThrottle


class IdentRateThrottle(SimpleRateThrottle):
    def get_cache_key(self, request, view):
        user = getattr(request, "user", None)
        ident = f"user-{user.pk}" if user and user.is_authenticated else self.get_ident(request)
        if not ident:
            return None
        return self.cache_format % {"scope": self.scope, "ident": ident}


class ApiRequestThrottle(IdentRateThrottle):
    scope = "api"


class WriteActionThrottle(IdentRateThrottle):
    scope = "api_write"


class OrderWriteThrottle(IdentRateThrottle):
    scope = "order_write"


class DemoResetThrottle(IdentRateThrottle):
    scope = "demo_reset"
