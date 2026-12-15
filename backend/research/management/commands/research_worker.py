import time

from django.core.management.base import BaseCommand
from django.db import close_old_connections

from research.worker import run_once
from research.charts import run_chart


class Command(BaseCommand):
    help = "Process chat questions and chart analyses in one worker."

    def add_arguments(self, parser):
        parser.add_argument("--once", action="store_true", help="Process at most one item and exit.")

    def handle(self, *args, **options):
        queues = [("attempt", run_once), ("chart", run_chart)]
        while True:
            close_old_connections()
            for name, process in queues:
                pk = process()
                if pk is not None:
                    self.stdout.write(f"Processed {name} {pk}")
                    if name == queues[0][0]:
                        queues.reverse()
                    break
            if options["once"]:
                return
            if pk is None:
                time.sleep(1)
