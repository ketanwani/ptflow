import django.contrib.auth.models
import django.contrib.auth.validators
import django.db.models.deletion
import django.utils.timezone
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        ('auth', '0012_alter_user_first_name_max_length'),
    ]

    operations = [
        migrations.CreateModel(
            name='User',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('password', models.CharField(max_length=128, verbose_name='password')),
                ('last_login', models.DateTimeField(blank=True, null=True, verbose_name='last login')),
                ('is_superuser', models.BooleanField(default=False)),
                ('username', models.CharField(
                    error_messages={'unique': 'A user with that username already exists.'},
                    max_length=150,
                    unique=True,
                    validators=[django.contrib.auth.validators.UnicodeUsernameValidator()],
                    verbose_name='username',
                )),
                ('first_name', models.CharField(blank=True, max_length=150, verbose_name='first name')),
                ('last_name', models.CharField(blank=True, max_length=150, verbose_name='last name')),
                ('email', models.EmailField(blank=True, max_length=254, verbose_name='email address')),
                ('is_staff', models.BooleanField(default=False)),
                ('is_active', models.BooleanField(default=True)),
                ('date_joined', models.DateTimeField(default=django.utils.timezone.now, verbose_name='date joined')),
                ('role', models.CharField(
                    choices=[('trainer', 'Trainer'), ('client', 'Client')],
                    default='trainer',
                    max_length=10,
                )),
                ('groups', models.ManyToManyField(
                    blank=True,
                    related_name='user_set',
                    related_query_name='user',
                    to='auth.group',
                    verbose_name='groups',
                )),
                ('user_permissions', models.ManyToManyField(
                    blank=True,
                    related_name='user_set',
                    related_query_name='user',
                    to='auth.permission',
                    verbose_name='user permissions',
                )),
                ('trainer', models.ForeignKey(
                    blank=True,
                    null=True,
                    on_delete=django.db.models.deletion.SET_NULL,
                    related_name='clients',
                    to=settings.AUTH_USER_MODEL,
                    limit_choices_to={'role': 'trainer'},
                )),
            ],
            options={
                'db_table': 'users',
                'indexes': [
                    models.Index(fields=['role'], name='users_role_idx'),
                    models.Index(fields=['trainer'], name='users_trainer_idx'),
                ],
            },
            managers=[
                ('objects', django.contrib.auth.models.UserManager()),
            ],
        ),
        migrations.CreateModel(
            name='Session',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('start_time', models.DateTimeField(auto_now_add=True)),
                ('end_time', models.DateTimeField(blank=True, null=True)),
                ('confirmed', models.BooleanField(default=False)),
                ('notes', models.TextField(blank=True, default='')),
                ('client', models.ForeignKey(
                    limit_choices_to={'role': 'client'},
                    on_delete=django.db.models.deletion.CASCADE,
                    related_name='sessions_as_client',
                    to=settings.AUTH_USER_MODEL,
                )),
                ('trainer', models.ForeignKey(
                    limit_choices_to={'role': 'trainer'},
                    on_delete=django.db.models.deletion.CASCADE,
                    related_name='sessions_as_trainer',
                    to=settings.AUTH_USER_MODEL,
                )),
            ],
            options={
                'db_table': 'sessions',
                'ordering': ['-start_time'],
                'indexes': [
                    models.Index(fields=['client', '-start_time'], name='sessions_client_time_idx'),
                    models.Index(fields=['trainer', '-start_time'], name='sessions_trainer_time_idx'),
                ],
            },
        ),
        migrations.CreateModel(
            name='SessionExercise',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('exercise_name', models.CharField(max_length=200)),
                ('order', models.PositiveSmallIntegerField(default=0)),
                ('session', models.ForeignKey(
                    on_delete=django.db.models.deletion.CASCADE,
                    related_name='exercises',
                    to='api.session',
                )),
            ],
            options={
                'db_table': 'session_exercises',
                'ordering': ['order'],
                'indexes': [
                    models.Index(fields=['session', 'order'], name='session_exercises_idx'),
                ],
            },
        ),
        migrations.CreateModel(
            name='Set',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('weight', models.DecimalField(decimal_places=2, max_digits=6)),
                ('reps', models.PositiveSmallIntegerField()),
                ('tempo', models.CharField(blank=True, default='', max_length=20)),
                ('set_order', models.PositiveSmallIntegerField(default=1)),
                ('session_exercise', models.ForeignKey(
                    on_delete=django.db.models.deletion.CASCADE,
                    related_name='sets',
                    to='api.sessionexercise',
                )),
            ],
            options={
                'db_table': 'sets',
                'ordering': ['set_order'],
                'indexes': [
                    models.Index(fields=['session_exercise', 'set_order'], name='sets_exercise_order_idx'),
                ],
            },
        ),
    ]
