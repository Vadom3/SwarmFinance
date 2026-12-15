import time

from django.core.management.base import BaseCommand, CommandError
from django.db import close_old_connections

from research.detection import poll
from research.transport import ProviderError


class Command(BaseCommand):
    help = "Detect listed Solana price movements without starting AI jobs."

    def add_arguments(self, parser):
        parser.add_argument("--once", action="store_true", help="Check once if enabled and due.")

    def handle(self, *args, **options):
        while True:
            close_old_connections()
            try:
                count = poll()
            except ProviderError as error:
                if options["once"]:
                    raise CommandError(f"Price feed unavailable ({error})") from error
                self.stderr.write(f"Price feed unavailable ({error})")
            else:
                if count or options["once"]:
                    self.stdout.write(f"New movement events: {count}")
            if options["once"]:
                return
            time.sleep(2)
