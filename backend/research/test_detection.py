from datetime import datetime, timedelta, timezone
from io import StringIO
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import TestCase

from .detection import monitoring_status, poll
from .models import ChartReport, DetectionState, MonitoringPolicy, MovementEvent, PriceSubscription, SolanaAsset, UsageEvent
from .providers import ProviderConfig
from .transport import ProviderError


class FeedTests(TestCase):
    def setUp(self):
        self.base = datetime(2026, 1, 1, tzinfo=timezone.utc)
        self.clock = self.enterContext(patch("research.detection.now", return_value=self.base))
        self.enterContext(patch("research.detection.ProviderConfig.load",
                                return_value=ProviderConfig("pro", "test", "", "")))
        self.http = self.enterContext(patch("research.transport._send"))
        self.policy = MonitoringPolicy.objects.filter(pk=1)
        self.policy.update(detection_enabled=True)

        self.subscriber = get_user_model().objects.create_user("subscriber")
        PriceSubscription.objects.create(user=self.subscriber)

    def test_shared_polling_stops_at_last_active_subscriber(self):
        other = get_user_model().objects.create_user("other")
        PriceSubscription.objects.create(user=other)
        self.tick(0)
        self.http.assert_called_once()
        PriceSubscription.objects.filter(user=other).delete()
        self.tick(1)
        self.assertEqual(self.http.call_count, 2)
        self.subscriber.is_active = False
        self.subscriber.save()
        self.tick(2)
        PriceSubscription.objects.all().delete()
        self.tick(3)
        self.assertEqual(self.http.call_count, 2)

    def tick(self, minute, sol=100, bonk=100, age=0):
        self.clock.return_value = self.base + timedelta(minutes=minute)
        stamp = int(self.clock.return_value.timestamp()) - age
        self.http.return_value = {
            coin: {"last_updated_at": stamp, "usd": price}
            for coin, price in (("solana", sol), ("bonk", bonk), ("dogwifcoin", 10))
        }
        return poll()

    def test_bonk_warmup_and_stale_feed_without_analysis(self):
        coin = SolanaAsset.objects.get(pk="bonk")
        self.assertEqual(monitoring_status(coin)["state"], "waiting")
        for i in range(5):
            self.tick(i)
        self.assertEqual(monitoring_status(coin), {
            "state": "collecting", "covered_seconds": 240, "window_seconds": 900, "threshold_pct": 3,
        })
        for i in range(5, 16):
            self.tick(i)
        status = monitoring_status(coin)
        self.assertEqual(status["state"], "watching")
        self.assertFalse(status["reading"]["reached"])
        self.assertEqual(status["reading"]["change_pct"], 0)
        self.assertFalse(ChartReport.objects.exists())
        self.clock.return_value += timedelta(minutes=3)
        self.assertEqual(monitoring_status(coin)["state"], "waiting")
        self.policy.update(detection_enabled=False)
        self.assertEqual(monitoring_status(coin), {"state": "off"})

    def test_browserless_replay_and_restart(self):
        for minute in range(15):
            self.assertEqual(self.tick(minute), 0)
        self.assertEqual(self.tick(15, 103), 1)
        reading = monitoring_status(SolanaAsset.objects.get(pk="solana"))["reading"]
        self.assertTrue(reading["reached"])
        self.assertEqual(reading["change_pct"], 3)
        self.assertEqual(reading["end_ms"] - reading["start_ms"], 900000)
        self.assertEqual((reading["low"], reading["high"]), (100, 103))
        self.assertEqual(self.tick(15, 103), 0)
        self.assertEqual(self.tick(16, 104, 97), 1)
        # Fresh command invocation after the previous run persisted the samples.
        self.clock.return_value += timedelta(minutes=1)
        call_command("monitor_prices", once=True, stdout=StringIO())
        for minute in range(18, 36):
            self.assertEqual(self.tick(minute, 104, 97), 0)
        events = MovementEvent.objects.order_by("end")
        self.assertEqual(list(events.values_list("asset_id", "direction", "change_pct")),
                         [("solana", "rise", 3), ("bonk", "fall", -3)])
        self.assertEqual(events.first().start, self.base)
        self.assertEqual(len(events.first().samples), 16)
        self.assertEqual(self.http.call_count, 36)
        for args, _ in self.http.call_args_list:
            self.assertEqual(args[0], "pro-api.coingecko.com")
            self.assertEqual(parse_qs(urlsplit(args[1]).query)["precision"], ["full"])
            self.assertIsNone(args[3])
            self.assertEqual(set(parse_qs(urlsplit(args[1]).query)["ids"][0].split(",")),
                             {"solana", "bonk", "dogwifcoin"})
        self.assertEqual(UsageEvent.objects.filter(kind="gecko", area="monitoring", owner=None).count(), 36)
        self.assertFalse(ChartReport.objects.exists())
        self.assertFalse(UsageEvent.objects.filter(kind="openai").exists())

    def test_invalid_stale_duplicate_and_gapped_data(self):
        for minute in range(15):
            self.tick(minute)
        for minute, value, age in [(15, 200, 60), (16, 200, 150), (17, 200, 151),
                                   (18, 200, -1), (19, False, 0), (20, 0, 0),
                                   (21, float("nan"), 0), (22, 200, 0)]:
            self.assertEqual(self.tick(minute, value, age=age), 0)
        self.assertEqual(len(DetectionState.objects.get(asset_id="solana").samples), 1)
        self.assertFalse(MovementEvent.objects.exists())

    def test_cooldown_reversal_and_rearming(self):
        for minute in range(15):
            self.tick(minute)
        for minute, price, count in [(15, 104, 1), (16, 101, 0), (17, 104, 0), (18, 95, 1)]:
            self.assertEqual(self.tick(minute, price), count)
        for minute in range(19, 35):
            self.tick(minute, 95)
        self.assertEqual(self.tick(35, 90), 1)
        self.assertEqual(MovementEvent.objects.count(), 3)

    def test_sustained_rise_is_one_event_even_after_cooldown(self):
        for minute in range(50):
            self.tick(minute, 100 + minute)
        event = MovementEvent.objects.get()
        self.assertEqual(event.end, self.base + timedelta(minutes=15))
        self.assertEqual(event.change_pct, 15)
        self.assertLessEqual(len(DetectionState.objects.get(asset_id="solana").samples), 18)

    def test_switch_off_during_poll_discards_quotes(self):
        def disable(*args):
            self.policy.update(detection_enabled=False)
            return self.http.return_value
        self.http.side_effect = disable
        self.tick(0)
        self.tick(1)
        self.http.assert_called_once()
        self.assertFalse(DetectionState.objects.exists())

    def test_disabled_unlisted_and_inactive_assets(self):
        self.policy.update(detection_enabled=False, enabled=True)
        self.tick(0)
        self.http.assert_not_called()
        self.policy.update(detection_enabled=True, threshold_pct=5)
        SolanaAsset.objects.filter(pk="bonk").update(listed=False)
        SolanaAsset.objects.filter(pk="dogwifcoin").update(active=False)
        for minute in range(16):
            self.tick(minute, 104 if minute == 15 else 100)
        self.assertEqual(DetectionState.objects.count(), 1)
        self.assertIn("ids=solana&", self.http.call_args.args[1])
        self.assertFalse(MovementEvent.objects.exists())
        self.assertEqual(self.tick(16, 105), 1)
        SolanaAsset.objects.update(listed=False)
        self.tick(17)
        self.assertEqual(self.http.call_count, 17)

    def test_unlisting_during_request(self):
        def remove(*args):
            SolanaAsset.objects.filter(pk="solana").update(listed=False)
            return self.http.return_value
        self.http.side_effect = remove
        self.tick(0)
        self.assertFalse(DetectionState.objects.filter(asset_id="solana").exists())

    def test_provider_failure_does_not_retry_until_due(self):
        self.http.side_effect = ProviderError("quota")
        with self.assertRaises(ProviderError):
            self.tick(0)
        self.tick(0)
        self.http.assert_called_once()
        self.assertTrue(UsageEvent.objects.get().failed)
        self.http.side_effect = None
        self.tick(1)
        self.assertEqual(self.http.call_count, 2)
