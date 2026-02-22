from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import User, Session, SessionExercise, Set


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    list_display = ['username', 'email', 'role', 'trainer', 'is_active']
    list_filter = ['role']
    fieldsets = UserAdmin.fieldsets + (
        ('PTFlow', {'fields': ('role', 'trainer')}),
    )


@admin.register(Session)
class SessionAdmin(admin.ModelAdmin):
    list_display = ['id', 'client', 'trainer', 'start_time', 'end_time', 'confirmed']
    list_filter = ['confirmed', 'trainer']


@admin.register(SessionExercise)
class SessionExerciseAdmin(admin.ModelAdmin):
    list_display = ['id', 'exercise_name', 'session', 'order']


@admin.register(Set)
class SetAdmin(admin.ModelAdmin):
    list_display = ['id', 'session_exercise', 'weight', 'reps', 'set_order']
