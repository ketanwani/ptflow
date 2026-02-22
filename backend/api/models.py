import secrets
from django.contrib.auth.models import AbstractUser
from django.db import models
from django.utils import timezone
from datetime import timedelta


class User(AbstractUser):
    ROLE_TRAINER = 'trainer'
    ROLE_CLIENT = 'client'
    ROLE_CHOICES = [(ROLE_TRAINER, 'Trainer'), (ROLE_CLIENT, 'Client')]

    role = models.CharField(max_length=10, choices=ROLE_CHOICES, default=ROLE_TRAINER)
    phone = models.CharField(max_length=20, blank=True, default='')
    avatar = models.ImageField(upload_to='avatars/', blank=True, null=True)
    trainer = models.ForeignKey(
        'self',
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='clients',
        limit_choices_to={'role': ROLE_TRAINER},
    )

    class Meta:
        db_table = 'users'
        indexes = [models.Index(fields=['role']), models.Index(fields=['trainer'])]

    def is_trainer(self):
        return self.role == self.ROLE_TRAINER

    def is_client(self):
        return self.role == self.ROLE_CLIENT


class Session(models.Model):
    client = models.ForeignKey(User, on_delete=models.CASCADE, related_name='sessions_as_client', limit_choices_to={'role': 'client'})
    trainer = models.ForeignKey(User, on_delete=models.CASCADE, related_name='sessions_as_trainer', limit_choices_to={'role': 'trainer'})
    start_time = models.DateTimeField(auto_now_add=True)
    end_time = models.DateTimeField(null=True, blank=True)
    confirmed = models.BooleanField(default=False)
    notes = models.TextField(blank=True, default='')
    signature = models.TextField(blank=True, null=True)  # base64 PNG data URL

    class Meta:
        db_table = 'sessions'
        ordering = ['-start_time']
        indexes = [
            models.Index(fields=['client', '-start_time']),
            models.Index(fields=['trainer', '-start_time']),
        ]

    def __str__(self):
        return f"Session {self.id} - {self.client.get_full_name()} ({self.start_time.date()})"


class SessionExercise(models.Model):
    session = models.ForeignKey(Session, on_delete=models.CASCADE, related_name='exercises')
    exercise_name = models.CharField(max_length=200)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        db_table = 'session_exercises'
        ordering = ['order']
        indexes = [models.Index(fields=['session', 'order'])]

    def __str__(self):
        return f"{self.exercise_name} (Session {self.session_id})"


class Set(models.Model):
    session_exercise = models.ForeignKey(SessionExercise, on_delete=models.CASCADE, related_name='sets')
    weight = models.DecimalField(max_digits=6, decimal_places=2)
    reps = models.PositiveSmallIntegerField()
    tempo = models.CharField(max_length=20, blank=True, default='')
    set_order = models.PositiveSmallIntegerField(default=1)

    class Meta:
        db_table = 'sets'
        ordering = ['set_order']
        indexes = [models.Index(fields=['session_exercise', 'set_order'])]

    def volume(self):
        return float(self.weight) * self.reps

    def __str__(self):
        return f"{self.weight}kg x {self.reps} reps"


class ClientInvite(models.Model):
    token = models.CharField(max_length=64, unique=True, db_index=True)
    trainer = models.ForeignKey(User, on_delete=models.CASCADE, related_name='invites')
    client_name = models.CharField(max_length=200)
    client_email = models.EmailField()
    used = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'client_invites'
        ordering = ['-created_at']

    @staticmethod
    def generate_token():
        return secrets.token_urlsafe(32)

    def __str__(self):
        return f"Invite for {self.client_name} ({self.client_email})"


class PasswordResetOTP(models.Model):
    email = models.EmailField(db_index=True)
    otp = models.CharField(max_length=6)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    used = models.BooleanField(default=False)

    class Meta:
        db_table = 'password_reset_otps'
        ordering = ['-created_at']

    @staticmethod
    def generate_otp():
        return f"{secrets.randbelow(1_000_000):06d}"

    @staticmethod
    def make_expiry():
        return timezone.now() + timedelta(minutes=10)

    def is_valid(self):
        return not self.used and timezone.now() < self.expires_at

    def __str__(self):
        return f"OTP for {self.email}"
