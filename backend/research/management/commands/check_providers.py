from django.core.management.base import BaseCommand, CommandError

from research.providers import ProviderConfig, access_checks


class Command(BaseCommand):
    help = "Check server configuration locally. --live makes read-only provider requests."

    def add_arguments(self, parser):
        parser.add_argument("--live", action="store_true", help="Use two CoinGecko calls and an OpenAI model lookup.")

    def handle(self, *args, **options):
        config = ProviderConfig.load()
        self.stdout.write("X: direct token configured (unverified)." if config.x_token else "X: indexed web fallback.")
        issues = list(config.issues())
        self.stdout.write("Generation, billing and web search are not tested.")
        if issues:
            raise CommandError(" ".join(issues))
        self.stdout.write(f"Configured: CoinGecko {config.plan}, OpenAI model ID set.")
        if not options["live"]:
            self.stdout.write("Offline validation only. Provider access unverified.")
            return
        failed = False
        for label, status in access_checks(config):
            self.stdout.write(f"{label}: {status}")
            failed |= status != "OK"
        if failed:
            raise CommandError("One or more provider checks failed.")
