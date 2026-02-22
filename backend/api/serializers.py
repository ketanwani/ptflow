from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from django.db.models import Sum, Max, F
from .models import User, Session, SessionExercise, Set, ClientInvite


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['role'] = user.role
        token['name'] = user.get_full_name() or user.username
        return token

    def validate(self, attrs):
        # Allow login with email: resolve email → username before JWT auth
        login_value = attrs.get('username', '')
        if '@' in login_value:
            try:
                user = User.objects.get(email__iexact=login_value)
                attrs['username'] = user.username
            except User.DoesNotExist:
                pass  # let super().validate() raise the standard error
        data = super().validate(attrs)
        data['role'] = self.user.role
        data['name'] = self.user.get_full_name() or self.user.username
        data['id'] = self.user.id
        return data


class UserSerializer(serializers.ModelSerializer):
    name = serializers.SerializerMethodField()
    avatar = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'first_name', 'last_name', 'name', 'role', 'trainer_id', 'phone', 'avatar']

    def get_name(self, obj):
        return obj.get_full_name() or obj.username

    def get_avatar(self, obj):
        if obj.avatar:
            request = self.context.get('request')
            if request:
                return request.build_absolute_uri(obj.avatar.url)
            return obj.avatar.url
        return None


class TrainerRegSerializer(serializers.Serializer):
    first_name = serializers.CharField(max_length=150)
    last_name = serializers.CharField(max_length=150, required=False, default='')
    email = serializers.EmailField()
    phone = serializers.CharField(max_length=20, required=False, default='')
    password = serializers.CharField(min_length=8, write_only=True)

    def validate_email(self, value):
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError('An account with this email already exists.')
        return value.lower()


class ClientInviteSerializer(serializers.ModelSerializer):
    class Meta:
        model = ClientInvite
        fields = ['id', 'client_name', 'client_email', 'token', 'used', 'created_at']
        read_only_fields = ['id', 'token', 'used', 'created_at']


class AcceptInviteSerializer(serializers.Serializer):
    token = serializers.CharField()
    password = serializers.CharField(min_length=8, write_only=True)


class ClientSerializer(serializers.ModelSerializer):
    name = serializers.SerializerMethodField()
    total_sessions = serializers.SerializerMethodField()
    last_session = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'name', 'total_sessions', 'last_session']

    def get_name(self, obj):
        return obj.get_full_name() or obj.username

    def get_total_sessions(self, obj):
        return obj.sessions_as_client.count()

    def get_last_session(self, obj):
        session = obj.sessions_as_client.first()
        if session:
            return session.start_time.isoformat()
        return None


class SetSerializer(serializers.ModelSerializer):
    class Meta:
        model = Set
        fields = ['id', 'weight', 'reps', 'tempo', 'set_order']


class SetWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Set
        fields = ['weight', 'reps', 'tempo', 'set_order']


class SessionExerciseSerializer(serializers.ModelSerializer):
    sets = SetSerializer(many=True, read_only=True)
    last_session_sets = serializers.SerializerMethodField()

    class Meta:
        model = SessionExercise
        fields = ['id', 'exercise_name', 'order', 'sets', 'last_session_sets']

    def get_last_session_sets(self, obj):
        client = obj.session.client
        # Find the previous session with this exercise (not the current session)
        prev = (
            SessionExercise.objects
            .filter(
                session__client=client,
                exercise_name__iexact=obj.exercise_name,
            )
            .exclude(session_id=obj.session_id)
            .order_by('-session__start_time')
            .prefetch_related('sets')
            .first()
        )
        if prev:
            return SetSerializer(prev.sets.all(), many=True).data
        return []


class SessionExerciseWriteSerializer(serializers.ModelSerializer):
    sets = SetWriteSerializer(many=True, required=False)

    class Meta:
        model = SessionExercise
        fields = ['id', 'exercise_name', 'order', 'sets']

    def create(self, validated_data):
        sets_data = validated_data.pop('sets', [])
        exercise = SessionExercise.objects.create(**validated_data)
        for i, set_data in enumerate(sets_data, 1):
            set_data.setdefault('set_order', i)
            Set.objects.create(session_exercise=exercise, **set_data)
        return exercise


class SessionSerializer(serializers.ModelSerializer):
    exercises = SessionExerciseSerializer(many=True, read_only=True)
    client_name = serializers.SerializerMethodField()
    volume = serializers.SerializerMethodField()
    duration_minutes = serializers.SerializerMethodField()

    class Meta:
        model = Session
        fields = [
            'id', 'client', 'client_name', 'trainer', 'start_time', 'end_time',
            'confirmed', 'notes', 'signature', 'exercises', 'volume', 'duration_minutes'
        ]

    def get_client_name(self, obj):
        return obj.client.get_full_name() or obj.client.username

    def get_volume(self, obj):
        total = 0
        for ex in obj.exercises.all():
            for s in ex.sets.all():
                total += float(s.weight) * s.reps
        return round(total, 1)

    def get_duration_minutes(self, obj):
        if obj.end_time and obj.start_time:
            delta = obj.end_time - obj.start_time
            return round(delta.total_seconds() / 60)
        return None


class SessionCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Session
        fields = ['client']

    def create(self, validated_data):
        trainer = self.context['request'].user
        return Session.objects.create(trainer=trainer, **validated_data)


class SessionListSerializer(serializers.ModelSerializer):
    client_name = serializers.SerializerMethodField()
    volume = serializers.SerializerMethodField()
    exercise_count = serializers.SerializerMethodField()
    duration_minutes = serializers.SerializerMethodField()

    class Meta:
        model = Session
        fields = [
            'id', 'client', 'client_name', 'start_time', 'end_time',
            'confirmed', 'volume', 'exercise_count', 'duration_minutes'
        ]

    def get_client_name(self, obj):
        return obj.client.get_full_name() or obj.client.username

    def get_volume(self, obj):
        total = 0
        for ex in obj.exercises.prefetch_related('sets').all():
            for s in ex.sets.all():
                total += float(s.weight) * s.reps
        return round(total, 1)

    def get_exercise_count(self, obj):
        return obj.exercises.count()

    def get_duration_minutes(self, obj):
        if obj.end_time and obj.start_time:
            return round((obj.end_time - obj.start_time).total_seconds() / 60)
        return None
