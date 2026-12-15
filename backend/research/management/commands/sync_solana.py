from django.core.management.base import BaseCommand, CommandError

from research.catalog import sync_catalog
from research.transport import ProviderError


class Command(BaseCommand):
    help = "Refresh Solana identities from CoinGecko without expanding the shared Charts list."

    def handle(self, *args, **options):
        try:
            count = sync_catalog()
        except ProviderError as error:
            raise CommandError(f"Catalog refresh failed ({error}). Previous assets retained.") from error
        self.stdout.write(f"Active Solana assets: {count}")
