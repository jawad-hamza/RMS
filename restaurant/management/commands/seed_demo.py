from django.core.management.base import BaseCommand

from restaurant.demo_seed import reset_demo_data


class Command(BaseCommand):
    help = "Reset and seed the RMS demo data."

    def handle(self, *args, **options):
        reset_demo_data()
        self.stdout.write(self.style.SUCCESS("Demo data seeded."))
