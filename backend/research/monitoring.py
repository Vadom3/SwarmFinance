"""Personal opt-in for the shared price feed."""
from django.views.decorators.cache import never_cache
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .access import allowed, require_access
from .models import MonitoringPolicy, PriceSubscription


@never_cache
@api_view(["GET", "PATCH"])
def monitoring(request):
    mine = PriceSubscription.objects.filter(user=request.user)
    if request.method == "PATCH":
        data = request.data
        if not isinstance(data, dict) or set(data) != {"active"} or type(data["active"]) is not bool:
            return Response({"detail": "expected_boolean_active"}, status=400)
        if data["active"]:
            require_access(request.user)
            PriceSubscription.objects.get_or_create(user=request.user)
        else:
            mine.delete()
    current = MonitoringPolicy.objects.get(pk=1)
    return Response({
        "active": mine.exists(),
        "available": current.detection_enabled and allowed(request.user),
        "threshold_pct": float(current.threshold_pct),
        "ai_limit": current.daily_event_limit if current.enabled else 0,
    })
