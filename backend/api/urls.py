from django.urls import path
from . import views

urlpatterns = [
    # Auth
    path('auth/me/', views.me, name='me'),
    path('auth/profile/', views.update_profile, name='update-profile'),
    path('auth/avatar/', views.upload_avatar, name='upload-avatar'),
    path('auth/register/', views.register_trainer, name='register-trainer'),
    path('auth/invite/<str:token>/', views.invite_info, name='invite-info'),
    path('auth/accept-invite/', views.accept_invite, name='accept-invite'),
    path('auth/forgot-password/', views.forgot_password, name='forgot-password'),
    path('auth/reset-password/', views.reset_password, name='reset-password'),

    # Invites
    path('invites/', views.InviteListCreateView.as_view(), name='invite-list-create'),
    path('invites/<int:pk>/', views.InviteDeleteView.as_view(), name='invite-delete'),

    # Trainer: clients
    path('clients/', views.ClientListView.as_view(), name='client-list'),
    path('clients/create/', views.ClientCreateView.as_view(), name='client-create'),

    # Sessions
    path('sessions/', views.SessionListCreateView.as_view(), name='session-list-create'),
    path('sessions/<int:pk>/', views.SessionDetailView.as_view(), name='session-detail'),
    path('sessions/<int:pk>/end/', views.EndSessionView.as_view(), name='session-end'),

    # Exercises (within a session)
    path('sessions/<int:session_id>/exercises/', views.ExerciseListCreateView.as_view(), name='exercise-list-create'),
    path('exercises/<int:pk>/', views.ExerciseDetailView.as_view(), name='exercise-detail'),

    # Sets (within an exercise)
    path('exercises/<int:exercise_id>/sets/', views.SetListCreateView.as_view(), name='set-list-create'),
    path('sets/<int:pk>/', views.SetDetailView.as_view(), name='set-detail'),

    # Analytics
    path('analytics/client/<int:client_id>/', views.client_analytics, name='client-analytics'),

    # Exercise autocomplete
    path('exercises/suggestions/', views.exercise_suggestions, name='exercise-suggestions'),
]
