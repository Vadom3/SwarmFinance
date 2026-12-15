from django.urls import include, path

from research.views import status
from research.charts import chart

urlpatterns = [
    path("api/charts/<str:symbol>/<int:minutes>/", chart),
    path("api/auth/", include("accounts.urls")),
    path("api/research/<int:pk>/", status),
    path("api/", include("workspace.urls")),
]
