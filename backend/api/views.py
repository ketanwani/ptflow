from django.utils import timezone
from django.db.models import Max, Sum, F
from django.core.mail import send_mail
from django.conf import settings
from rest_framework import generics, status, permissions
from rest_framework.decorators import api_view, permission_classes, parser_classes
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView

from rest_framework_simplejwt.tokens import RefreshToken

from .models import User, Session, SessionExercise, Set, ClientInvite, PasswordResetOTP
from .exercise_library import EXERCISE_LIBRARY
from .serializers import (
    CustomTokenObtainPairSerializer,
    ClientSerializer,
    SessionSerializer,
    SessionListSerializer,
    SessionCreateSerializer,
    SessionExerciseSerializer,
    SessionExerciseWriteSerializer,
    SetSerializer,
    SetWriteSerializer,
    UserSerializer,
    TrainerRegSerializer,
    ClientInviteSerializer,
    AcceptInviteSerializer,
)


class CustomTokenObtainPairView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer


class IsTrainer(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.is_trainer()


# ── Trainer: Clients ─────────────────────────────────────────────────────────

class ClientListView(generics.ListAPIView):
    """GET /api/clients/ — trainer's client list"""
    serializer_class = ClientSerializer
    permission_classes = [IsTrainer]

    def get_queryset(self):
        return User.objects.filter(role='client', trainer=self.request.user).order_by('first_name', 'last_name')


class ClientCreateView(generics.CreateAPIView):
    """POST /api/clients/ — create a new client"""
    permission_classes = [IsTrainer]

    def post(self, request):
        data = request.data
        username = data.get('username') or data.get('email', '').split('@')[0]
        if User.objects.filter(username=username).exists():
            return Response({'error': 'Username already exists'}, status=status.HTTP_400_BAD_REQUEST)

        client = User.objects.create_user(
            username=username,
            email=data.get('email', ''),
            password=data.get('password', 'changeme123'),
            first_name=data.get('first_name', ''),
            last_name=data.get('last_name', ''),
            role='client',
            trainer=request.user,
        )
        return Response(ClientSerializer(client).data, status=status.HTTP_201_CREATED)


# ── Sessions ──────────────────────────────────────────────────────────────────

class SessionListCreateView(APIView):
    """GET /api/sessions/ — list sessions; POST — create"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        client_id = request.query_params.get('client_id')

        if user.is_trainer():
            qs = Session.objects.filter(trainer=user).select_related('client').prefetch_related('exercises__sets')
            if client_id:
                qs = qs.filter(client_id=client_id)
        else:
            qs = Session.objects.filter(client=user).select_related('trainer').prefetch_related('exercises__sets')

        return Response(SessionListSerializer(qs[:50], many=True).data)

    def post(self, request):
        if not request.user.is_trainer():
            return Response({'error': 'Only trainers can create sessions'}, status=status.HTTP_403_FORBIDDEN)
        serializer = SessionCreateSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        session = serializer.save()
        return Response(SessionSerializer(session).data, status=status.HTTP_201_CREATED)


class SessionDetailView(APIView):
    """GET/PATCH /api/sessions/<id>/"""
    permission_classes = [permissions.IsAuthenticated]

    def _get_session(self, pk, user):
        try:
            if user.is_trainer():
                return Session.objects.prefetch_related('exercises__sets').get(pk=pk, trainer=user)
            return Session.objects.prefetch_related('exercises__sets').get(pk=pk, client=user)
        except Session.DoesNotExist:
            return None

    def get(self, request, pk):
        session = self._get_session(pk, request.user)
        if not session:
            return Response({'error': 'Not found'}, status=status.HTTP_404_NOT_FOUND)
        return Response(SessionSerializer(session).data)

    def patch(self, request, pk):
        if not request.user.is_trainer():
            return Response({'error': 'Forbidden'}, status=status.HTTP_403_FORBIDDEN)
        session = self._get_session(pk, request.user)
        if not session:
            return Response({'error': 'Not found'}, status=status.HTTP_404_NOT_FOUND)

        if 'end_time' in request.data or request.data.get('end'):
            session.end_time = timezone.now()
        if 'notes' in request.data:
            session.notes = request.data['notes']
        if 'confirmed' in request.data:
            session.confirmed = request.data['confirmed']
        if 'signature' in request.data:
            session.signature = request.data['signature']
        session.save()
        return Response(SessionSerializer(session).data)


class EndSessionView(APIView):
    """POST /api/sessions/<id>/end/"""
    permission_classes = [IsTrainer]

    def post(self, request, pk):
        try:
            session = Session.objects.get(pk=pk, trainer=request.user)
        except Session.DoesNotExist:
            return Response({'error': 'Not found'}, status=status.HTTP_404_NOT_FOUND)
        session.end_time = timezone.now()
        session.save()
        return Response({'status': 'ended', 'end_time': session.end_time})


# ── Exercises ─────────────────────────────────────────────────────────────────

class ExerciseListCreateView(APIView):
    """GET/POST /api/sessions/<session_id>/exercises/"""
    permission_classes = [IsTrainer]

    def get(self, request, session_id):
        try:
            session = Session.objects.get(pk=session_id, trainer=request.user)
        except Session.DoesNotExist:
            return Response({'error': 'Not found'}, status=status.HTTP_404_NOT_FOUND)
        exercises = session.exercises.prefetch_related('sets').all()
        return Response(SessionExerciseSerializer(exercises, many=True).data)

    def post(self, request, session_id):
        try:
            session = Session.objects.get(pk=session_id, trainer=request.user)
        except Session.DoesNotExist:
            return Response({'error': 'Not found'}, status=status.HTTP_404_NOT_FOUND)

        # Auto-determine order
        order = session.exercises.count()
        serializer = SessionExerciseWriteSerializer(data={**request.data, 'order': order})
        serializer.is_valid(raise_exception=True)
        exercise = serializer.save(session=session)
        return Response(SessionExerciseSerializer(exercise).data, status=status.HTTP_201_CREATED)


class ExerciseDetailView(APIView):
    """DELETE /api/exercises/<id>/"""
    permission_classes = [IsTrainer]

    def delete(self, request, pk):
        try:
            ex = SessionExercise.objects.get(pk=pk, session__trainer=request.user)
            ex.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)
        except SessionExercise.DoesNotExist:
            return Response({'error': 'Not found'}, status=status.HTTP_404_NOT_FOUND)


# ── Sets ──────────────────────────────────────────────────────────────────────

class SetListCreateView(APIView):
    """GET/POST /api/exercises/<exercise_id>/sets/"""
    permission_classes = [IsTrainer]

    def get(self, request, exercise_id):
        try:
            ex = SessionExercise.objects.get(pk=exercise_id, session__trainer=request.user)
        except SessionExercise.DoesNotExist:
            return Response({'error': 'Not found'}, status=status.HTTP_404_NOT_FOUND)
        return Response(SetSerializer(ex.sets.all(), many=True).data)

    def post(self, request, exercise_id):
        try:
            ex = SessionExercise.objects.get(pk=exercise_id, session__trainer=request.user)
        except SessionExercise.DoesNotExist:
            return Response({'error': 'Not found'}, status=status.HTTP_404_NOT_FOUND)

        set_order = ex.sets.count() + 1
        serializer = SetWriteSerializer(data={**request.data, 'set_order': set_order})
        serializer.is_valid(raise_exception=True)
        s = serializer.save(session_exercise=ex)
        return Response(SetSerializer(s).data, status=status.HTTP_201_CREATED)


class SetDetailView(APIView):
    """PATCH/DELETE /api/sets/<id>/"""
    permission_classes = [IsTrainer]

    def patch(self, request, pk):
        try:
            s = Set.objects.get(pk=pk, session_exercise__session__trainer=request.user)
        except Set.DoesNotExist:
            return Response({'error': 'Not found'}, status=status.HTTP_404_NOT_FOUND)
        serializer = SetWriteSerializer(s, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(SetSerializer(s).data)

    def delete(self, request, pk):
        try:
            s = Set.objects.get(pk=pk, session_exercise__session__trainer=request.user)
            s.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)
        except Set.DoesNotExist:
            return Response({'error': 'Not found'}, status=status.HTTP_404_NOT_FOUND)


# ── Analytics ─────────────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def client_analytics(request, client_id):
    """
    GET /api/analytics/client/<client_id>/
    Returns: total_sessions, prs (per exercise), volume_per_session,
             max_weight_over_time (per exercise)
    """
    user = request.user

    # Trainers can view any of their clients; clients can only view themselves
    if user.is_trainer():
        try:
            client = User.objects.get(pk=client_id, trainer=user, role='client')
        except User.DoesNotExist:
            return Response({'error': 'Not found'}, status=status.HTTP_404_NOT_FOUND)
    else:
        if user.id != int(client_id):
            return Response({'error': 'Forbidden'}, status=status.HTTP_403_FORBIDDEN)
        client = user

    sessions = Session.objects.filter(client=client).prefetch_related('exercises__sets').order_by('start_time')

    total_sessions = sessions.count()

    # Build per-session volume + per-exercise max weight over time
    volume_per_session = []
    exercise_max_weight = {}  # {exercise_name: [{date, weight}]}
    exercise_all_time_max = {}  # {exercise_name: max_weight}

    for session in sessions:
        session_volume = 0
        date_str = session.start_time.strftime('%Y-%m-%d')
        for ex in session.exercises.all():
            ex_name = ex.exercise_name.lower()
            for s in ex.sets.all():
                session_volume += float(s.weight) * s.reps
                w = float(s.weight)
                if ex_name not in exercise_max_weight:
                    exercise_max_weight[ex_name] = []
                # Only append if weight is higher than previous for this session
                current_max = exercise_all_time_max.get(ex_name, 0)
                if w > current_max:
                    exercise_all_time_max[ex_name] = w
                    exercise_max_weight[ex_name].append({'date': date_str, 'weight': w, 'exercise': ex.exercise_name})

        volume_per_session.append({
            'date': date_str,
            'session_id': session.id,
            'volume': round(session_volume, 1),
        })

    # PRs: exercises where the client has a clear max weight
    prs = []
    for ex_name_lower, max_w in exercise_all_time_max.items():
        # Get display name from last record
        display_name = ex_name_lower
        if exercise_max_weight[ex_name_lower]:
            display_name = exercise_max_weight[ex_name_lower][-1]['exercise']
        prs.append({'exercise': display_name, 'weight': max_w})

    prs.sort(key=lambda x: x['weight'], reverse=True)

    # Last session summary
    last_session = sessions.last()
    last_session_data = None
    if last_session:
        last_session_data = {
            'date': last_session.start_time.strftime('%Y-%m-%d'),
            'volume': sum(
                float(s.weight) * s.reps
                for ex in last_session.exercises.all()
                for s in ex.sets.all()
            ),
        }

    return Response({
        'total_sessions': total_sessions,
        'prs': prs,
        'volume_per_session': volume_per_session,
        'max_weight_over_time': exercise_max_weight,
        'last_session': last_session_data,
    })


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def exercise_suggestions(request):
    """GET /api/exercises/suggestions/?q=bench — autocomplete from history"""
    user = request.user
    q = request.query_params.get('q', '').strip()

    if user.is_trainer():
        qs = SessionExercise.objects.filter(session__trainer=user)
    else:
        qs = SessionExercise.objects.filter(session__client=user)

    # Collect history names (case-insensitive dedup)
    history_names: dict[str, str] = {}
    for name in qs.values_list('exercise_name', flat=True):
        key = name.strip().lower()
        if key not in history_names:
            history_names[key] = name.strip()

    # Merge with static library: history casing wins over library casing
    merged: dict[str, str] = {ex.lower(): ex for ex in EXERCISE_LIBRARY}
    merged.update(history_names)

    if q:
        q_lower = q.lower()
        # Prioritise: starts-with matches first, then contains
        starts = [v for k, v in merged.items() if k.startswith(q_lower)]
        contains = [v for k, v in merged.items() if q_lower in k and not k.startswith(q_lower)]
        results = sorted(starts, key=str.lower) + sorted(contains, key=str.lower)
    else:
        # No query — return full library + history, alphabetically
        results = sorted(merged.values(), key=str.lower)

    return Response(results[:50])


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def me(request):
    """GET /api/auth/me/ — current user info"""
    return Response(UserSerializer(request.user, context={'request': request}).data)


@api_view(['PATCH'])
@permission_classes([permissions.IsAuthenticated])
def update_profile(request):
    """PATCH /api/auth/profile/ — update name, email, phone; optionally change password"""
    user = request.user
    d = request.data

    # Update basic fields if provided
    for field in ('first_name', 'last_name', 'phone'):
        if field in d:
            setattr(user, field, d[field])

    if 'email' in d:
        new_email = d['email'].strip().lower()
        if new_email != user.email:
            if User.objects.filter(email__iexact=new_email).exclude(pk=user.pk).exists():
                return Response({'error': 'That email is already in use.'}, status=status.HTTP_400_BAD_REQUEST)
            user.email = new_email

    # Password change (optional — only if current_password is supplied)
    if 'current_password' in d or 'new_password' in d:
        current_pw = d.get('current_password', '')
        new_pw = d.get('new_password', '')
        if not user.check_password(current_pw):
            return Response({'error': 'Current password is incorrect.'}, status=status.HTTP_400_BAD_REQUEST)
        if len(new_pw) < 8:
            return Response({'error': 'New password must be at least 8 characters.'}, status=status.HTTP_400_BAD_REQUEST)
        user.set_password(new_pw)

    user.save()
    return Response(UserSerializer(user, context={'request': request}).data)


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
@parser_classes([MultiPartParser])
def upload_avatar(request):
    """POST /api/auth/avatar/ — upload profile photo"""
    file = request.FILES.get('avatar')
    if not file:
        return Response({'error': 'No file provided.'}, status=status.HTTP_400_BAD_REQUEST)
    if not file.content_type.startswith('image/'):
        return Response({'error': 'File must be an image.'}, status=status.HTTP_400_BAD_REQUEST)
    if file.size > 5 * 1024 * 1024:
        return Response({'error': 'Image must be under 5 MB.'}, status=status.HTTP_400_BAD_REQUEST)
    # Delete old avatar file to avoid orphaned files
    if request.user.avatar:
        request.user.avatar.delete(save=False)
    request.user.avatar = file
    request.user.save()
    return Response(UserSerializer(request.user, context={'request': request}).data)


# ── Trainer Registration ──────────────────────────────────────────────────────

@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def register_trainer(request):
    """POST /api/auth/register/ — self-service trainer sign-up"""
    serializer = TrainerRegSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    d = serializer.validated_data

    # Build a unique username from email local part
    base = d['email'].split('@')[0].lower().replace('.', '_')
    username = base
    counter = 1
    while User.objects.filter(username=username).exists():
        username = f"{base}{counter}"
        counter += 1

    user = User.objects.create_user(
        username=username,
        email=d['email'],
        password=d['password'],
        first_name=d['first_name'],
        last_name=d.get('last_name', ''),
        phone=d.get('phone', ''),
        role='trainer',
    )

    # Return JWT tokens so the frontend can log in immediately
    refresh = RefreshToken.for_user(user)
    refresh['role'] = user.role
    refresh['name'] = user.get_full_name() or user.username
    return Response({
        'access': str(refresh.access_token),
        'refresh': str(refresh),
        'role': user.role,
        'name': user.get_full_name() or user.username,
        'id': user.id,
    }, status=status.HTTP_201_CREATED)


# ── Client Invites ────────────────────────────────────────────────────────────

class InviteListCreateView(APIView):
    """GET/POST /api/invites/"""
    permission_classes = [IsTrainer]

    def get(self, request):
        invites = ClientInvite.objects.filter(trainer=request.user, used=False)
        return Response(ClientInviteSerializer(invites, many=True).data)

    def post(self, request):
        serializer = ClientInviteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data.get('client_email', '')

        # Block if this client is already linked to this trainer
        existing = User.objects.filter(email__iexact=email, trainer=request.user).first()
        if existing:
            return Response(
                {'error': f'{existing.get_full_name() or email} is already in your client list.'},
                status=status.HTTP_409_CONFLICT,
            )

        invite = serializer.save(
            trainer=request.user,
            token=ClientInvite.generate_token(),
        )
        return Response(ClientInviteSerializer(invite).data, status=status.HTTP_201_CREATED)


class InviteDeleteView(APIView):
    """DELETE /api/invites/<id>/"""
    permission_classes = [IsTrainer]

    def delete(self, request, pk):
        try:
            invite = ClientInvite.objects.get(pk=pk, trainer=request.user, used=False)
            invite.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)
        except ClientInvite.DoesNotExist:
            return Response({'error': 'Not found'}, status=status.HTTP_404_NOT_FOUND)


@api_view(['GET'])
@permission_classes([permissions.AllowAny])
def invite_info(request, token):
    """GET /api/auth/invite/<token>/ — public: get invite details for the accept page"""
    try:
        invite = ClientInvite.objects.select_related('trainer').get(token=token)
    except ClientInvite.DoesNotExist:
        return Response({'error': 'Invalid invite link'}, status=status.HTTP_404_NOT_FOUND)
    if invite.used:
        return Response({'error': 'This invite has already been used'}, status=status.HTTP_410_GONE)
    existing_user = User.objects.filter(email__iexact=invite.client_email).exists()
    return Response({
        'client_name': invite.client_name,
        'trainer_name': invite.trainer.get_full_name() or invite.trainer.username,
        'existing_user': existing_user,
    })


@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def accept_invite(request):
    """POST /api/auth/accept-invite/ — activate invite (new or existing user)"""
    serializer = AcceptInviteSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    token = serializer.validated_data['token']
    password = serializer.validated_data['password']

    try:
        invite = ClientInvite.objects.select_related('trainer').get(token=token)
    except ClientInvite.DoesNotExist:
        return Response({'error': 'Invalid invite link'}, status=status.HTTP_404_NOT_FOUND)
    if invite.used:
        return Response({'error': 'This invite has already been used'}, status=status.HTTP_410_GONE)

    existing = User.objects.filter(email__iexact=invite.client_email).first()

    if existing:
        # Existing user: verify password, then link to trainer
        if not existing.check_password(password):
            return Response({'error': 'Incorrect password. Please try again.'}, status=status.HTTP_400_BAD_REQUEST)
        existing.trainer = invite.trainer
        existing.save(update_fields=['trainer'])
        client = existing
        created_status = status.HTTP_200_OK
    else:
        # New user: create account and link
        base = invite.client_email.split('@')[0].lower().replace('.', '_')
        username = base
        counter = 1
        while User.objects.filter(username=username).exists():
            username = f"{base}{counter}"
            counter += 1

        parts = invite.client_name.strip().split(' ', 1)
        client = User.objects.create_user(
            username=username,
            email=invite.client_email,
            password=password,
            first_name=parts[0],
            last_name=parts[1] if len(parts) > 1 else '',
            role='client',
            trainer=invite.trainer,
        )
        created_status = status.HTTP_201_CREATED

    invite.used = True
    invite.save()

    refresh = RefreshToken.for_user(client)
    refresh['role'] = client.role
    refresh['name'] = client.get_full_name() or client.username
    return Response({
        'access': str(refresh.access_token),
        'refresh': str(refresh),
        'role': client.role,
        'name': client.get_full_name() or client.username,
        'id': client.id,
    }, status=created_status)


# ── Password Reset (OTP via email) ────────────────────────────────────────────

@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def forgot_password(request):
    """
    POST /api/auth/forgot-password/
    Body: { email }
    Generates a 6-digit OTP and sends it to the user's email.
    Always returns 200 (no email enumeration).
    """
    email = request.data.get('email', '').strip().lower()
    if not email:
        return Response({'error': 'Email is required'}, status=status.HTTP_400_BAD_REQUEST)

    # Invalidate any previous unused OTPs for this email
    PasswordResetOTP.objects.filter(email=email, used=False).update(used=True)

    user = User.objects.filter(email__iexact=email).first()
    if user:
        otp = PasswordResetOTP.generate_otp()
        PasswordResetOTP.objects.create(
            email=email,
            otp=otp,
            expires_at=PasswordResetOTP.make_expiry(),
        )
        try:
            send_mail(
                subject='Your PTFlow password reset code',
                message=(
                    f"Hi {user.get_full_name() or user.username},\n\n"
                    f"Your password reset code is:\n\n"
                    f"    {otp}\n\n"
                    f"This code expires in 10 minutes.\n\n"
                    f"If you didn't request this, you can ignore this email.\n\n"
                    f"— PTFlow"
                ),
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[email],
                fail_silently=True,
            )
        except Exception:
            pass  # Never fail the request due to email errors

    # Always return 200 to avoid email enumeration
    return Response({'detail': 'If an account exists for that email, a reset code has been sent.'})


@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def reset_password(request):
    """
    POST /api/auth/reset-password/
    Body: { email, otp, new_password }
    Validates OTP and resets the user's password.
    """
    email = request.data.get('email', '').strip().lower()
    otp = request.data.get('otp', '').strip()
    new_password = request.data.get('new_password', '')

    if not all([email, otp, new_password]):
        return Response({'error': 'email, otp and new_password are required'}, status=status.HTTP_400_BAD_REQUEST)

    if len(new_password) < 8:
        return Response({'error': 'Password must be at least 8 characters'}, status=status.HTTP_400_BAD_REQUEST)

    record = (
        PasswordResetOTP.objects
        .filter(email=email, otp=otp, used=False)
        .order_by('-created_at')
        .first()
    )

    if not record or not record.is_valid():
        return Response({'error': 'Invalid or expired code. Please request a new one.'}, status=status.HTTP_400_BAD_REQUEST)

    user = User.objects.filter(email__iexact=email).first()
    if not user:
        return Response({'error': 'No account found for this email.'}, status=status.HTTP_404_NOT_FOUND)

    user.set_password(new_password)
    user.save()

    record.used = True
    record.save()

    return Response({'detail': 'Password reset successfully. You can now log in.'})
