from django.contrib import admin, messages
from django.db.models import Avg

from .access import allowed
from .charts import chart_window, request_analysis
from .models import Attempt, ChartReport, MonitoringPolicy, MovementEvent, SolanaAsset, UsageEvent
from .transport import ProviderError
from .usage import totals


@admin.register(SolanaAsset)
class AssetAdmin(admin.ModelAdmin):
    list_display = ("name", "symbol", "coin_id", "mint", "active", "listed", "position")
    list_filter = ("listed", "active")
    search_fields = ("name", "symbol", "coin_id", "mint")
    readonly_fields = ("coin_id", "name", "symbol", "mint", "active")
    ordering = ("-listed", "position", "symbol", "coin_id")
    actions = ("list_assets", "unlist_assets", "analyze_asset")

    def has_analysis_permission(self, request):
        return self.has_change_permission(request) and request.user.has_perm("research.add_chartreport") and allowed(request.user)

    @admin.action(description="Request paid 15-minute analysis with web search for one listed token",
                  permissions=["analysis"])
    def analyze_asset(self, request, queryset):
        selected = list(queryset[:2])
        if len(selected) != 1 or not selected[0].active or not selected[0].listed:
            self.message_user(request, "Select one active, listed token.", messages.ERROR)
            return
        asset = selected[0]
        language = getattr(getattr(request.user, "profile", None), "language", "en")
        try:
            _, summary = chart_window(request.user, asset, 15)
            queued = request_analysis(request.user, asset, 15, language, summary)
        except ProviderError:
            self.message_user(request, "Market data unavailable. No analysis queued.", messages.ERROR)
            return
        self.message_user(request, "Analysis queued." if queued else "Existing analysis reused.")

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    def get_readonly_fields(self, request, obj=None):
        return self.readonly_fields + (("listed",) if obj and not obj.active else ())

    @admin.action(description="Add selected active tokens to Charts", permissions=["change"])
    def list_assets(self, request, queryset):
        count = queryset.filter(active=True).update(listed=True)
        self.message_user(request, f"Listed {count} assets.")

    @admin.action(description="Remove selected tokens from Charts", permissions=["change"])
    def unlist_assets(self, request, queryset):
        count = queryset.update(listed=False)
        self.message_user(request, f"Unlisted {count} assets.")


@admin.register(MonitoringPolicy)
class MonitoringAdmin(admin.ModelAdmin):
    list_display = ("__str__", "detection_enabled", "threshold_pct", "enabled", "daily_event_limit", "next_poll")

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


class TaskAdmin(admin.ModelAdmin):
    list_display_links = None
    ordering = ("-created",)

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    def has_view_permission(self, request, obj=None):
        return obj is None and super().has_view_permission(request)


@admin.register(Attempt)
class AttemptAdmin(TaskAdmin):
    list_display = ("id", "status", "number", "search_mode", "created", "started", "finished", "error_code")
    list_filter = ("status", "search_mode", "created")

    def get_queryset(self, request):
        return super().get_queryset(request).defer("result")


@admin.register(ChartReport)
class ReportAdmin(TaskAdmin):
    list_display = ("id", "symbol", "minutes", "language", "automatic", "status", "created", "started", "error_code")
    list_filter = ("status", "automatic", "created")
    search_fields = ("symbol",)

    @admin.display(description="Error code")
    def error_code(self, obj):
        return obj.evidence.get("error_code")


@admin.register(MovementEvent)
class MovementAdmin(admin.ModelAdmin):
    list_display = ("asset", "direction", "change_pct", "start", "end", "threshold_pct")
    list_filter = ("direction", "end")
    search_fields = ("asset__symbol", "asset__coin_id")
    ordering = ("-end",)
    list_select_related = ("asset",)

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(UsageEvent)
class UsageAdmin(admin.ModelAdmin):
    list_display = ("created", "area", "job", "kind", "model", "input_tokens",
                    "cached_tokens", "output_tokens", "searches", "failed", "estimated_usd")
    list_filter = ("area", "kind", "failed", "created")
    ordering = ("-created",)
    change_list_template = "admin/research/usage.html"

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    @admin.display(description="Estimated USD")
    def estimated_usd(self, obj):
        return None if obj.cost_nano_usd is None else f"{obj.cost_nano_usd / 1e9:.9f}"

    def changelist_view(self, request, extra_context=None):
        response = super().changelist_view(request, extra_context)
        context = getattr(response, "context_data", None)
        if context and "cl" in context:
            events = context["cl"].queryset
            usage = events.aggregate(**totals())
            context["usage"] = usage
            context["usd"] = f"{usage['nano_usd'] / 1e9:.9f}"
            mean = events.filter(area__in=["charts", "monitoring"], kind="openai",
                                 failed=False).aggregate(cost=Avg("cost_nano_usd"))["cost"]
            if mean is not None:
                context["busy_day"] = f"{10 * mean / 1e9:.6f}"
        return response
