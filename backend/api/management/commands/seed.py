"""
Management command: python manage.py seed

Creates sample data:
  - 1 trainer  (trainer@ptflow.com / trainer123)
  - 3 clients  (alice@ptflow.com, bob@ptflow.com, carol@ptflow.com / client123)
  - 6 sessions per client with realistic exercise/set data
"""
import random
from datetime import timedelta
from django.core.management.base import BaseCommand
from django.utils import timezone
from api.models import User, Session, SessionExercise, Set


EXERCISES = [
    'Bench Press', 'Squat', 'Deadlift', 'Overhead Press',
    'Pull-up', 'Barbell Row', 'Leg Press', 'Dumbbell Curl',
    'Tricep Pushdown', 'Romanian Deadlift',
]

CLIENTS = [
    {'first_name': 'Alice', 'last_name': 'Johnson', 'email': 'alice@ptflow.com'},
    {'first_name': 'Bob',   'last_name': 'Smith',   'email': 'bob@ptflow.com'},
    {'first_name': 'Carol', 'last_name': 'Davis',   'email': 'carol@ptflow.com'},
]


def make_session(trainer, client, days_ago, base_weights):
    start = timezone.now() - timedelta(days=days_ago, hours=random.randint(0, 4))
    session = Session.objects.create(
        trainer=trainer,
        client=client,
        start_time=start,
        end_time=start + timedelta(minutes=random.randint(45, 75)),
        confirmed=True,
    )
    selected = random.sample(EXERCISES, k=4)
    for order, ex_name in enumerate(selected):
        se = SessionExercise.objects.create(session=session, exercise_name=ex_name, order=order)
        base = base_weights.get(ex_name, 60.0)
        # slight progression each session
        weight = round(base + random.uniform(-2.5, 5.0), 1)
        base_weights[ex_name] = weight
        for set_num in range(1, random.randint(3, 5)):
            Set.objects.create(
                session_exercise=se,
                weight=weight,
                reps=random.choice([5, 6, 8, 10, 12]),
                set_order=set_num,
            )
    return session


class Command(BaseCommand):
    help = 'Seed database with sample trainer, clients, and sessions'

    def handle(self, *args, **kwargs):
        self.stdout.write('Seeding PTFlow...')

        # Trainer
        trainer, created = User.objects.get_or_create(
            username='trainer',
            defaults={
                'email': 'trainer@ptflow.com',
                'first_name': 'Mike',
                'last_name': 'Coach',
                'role': 'trainer',
            }
        )
        if created:
            trainer.set_password('trainer123')
            trainer.save()
            self.stdout.write(f'  Created trainer: trainer@ptflow.com / trainer123')
        else:
            self.stdout.write(f'  Trainer already exists')

        # Clients + Sessions
        for c_data in CLIENTS:
            username = c_data['first_name'].lower()
            client, created = User.objects.get_or_create(
                username=username,
                defaults={
                    **c_data,
                    'role': 'client',
                    'trainer': trainer,
                }
            )
            if created:
                client.set_password('client123')
                client.save()
                self.stdout.write(f"  Created client: {c_data['email']} / client123")
            else:
                self.stdout.write(f"  Client {username} already exists")

            # Only seed sessions if this client has none
            if client.sessions_as_client.count() == 0:
                base_weights = {ex: random.uniform(40, 100) for ex in EXERCISES}
                for i, days_ago in enumerate([42, 35, 28, 21, 14, 7]):
                    make_session(trainer, client, days_ago, base_weights)
                self.stdout.write(f"    Created 6 sessions for {username}")

        self.stdout.write(self.style.SUCCESS('\nDone! Login credentials:'))
        self.stdout.write('  Trainer: trainer@ptflow.com / trainer123')
        self.stdout.write('  Clients: alice@ptflow.com, bob@ptflow.com, carol@ptflow.com / client123')
