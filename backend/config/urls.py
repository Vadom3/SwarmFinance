from django.contrib import admin
from django.urls import include, path

from research.views import status
from research.charts import chart
from research.catalog import assets
from research.usage import profile_usage
from research.monitoring import monitoring

urlpatterns = [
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
