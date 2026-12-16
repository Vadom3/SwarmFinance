from django.contrib import admin
from django.conf import settings
from django.http import FileResponse, HttpResponse
from django.urls import include, path
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_safe

from research.views import status
from research.charts import chart
from research.catalog import assets
from research.usage import profile_usage
from research.monitoring import monitoring

@never_cache
@require_safe
def homepage(request, filename="index.html"):
    try:
        page = (settings.FRONTEND_DIST / filename).open("rb")
    except FileNotFoundError:
        return HttpResponse("Frontend build unavailable", status=503, content_type="text/plain")
    return FileResponse(page, content_type="text/html; charset=utf-8")


urlpatterns = [
    path("", homepage),
    path("demo/", homepage, {"filename": "demo.html"}),
    path("admin/", admin.site.urls),
    path("api/assets/", assets),
    path("api/monitoring/", monitoring),
    path("api/charts/by-id/<slug:coin_id>/<int:minutes>/", chart),
    path("api/profile/usage/", profile_usage),
    path("api/charts/<str:symbol>/<int:minutes>/", chart),
    path("api/auth/", include("accounts.urls")),
    path("api/research/<int:pk>/", status),
    path("api/", include("workspace.urls")),
]
