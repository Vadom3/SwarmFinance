from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.forms import UserCreationForm
from django.db import IntegrityError, transaction
from django.middleware.csrf import get_token
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_protect
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response


class Credentials(serializers.Serializer):
    username = serializers.CharField(max_length=150)
    password = serializers.CharField(trim_whitespace=False, max_length=1024, write_only=True)


def session_response(request, status=200):
    username = request.user.get_username() if request.user.is_authenticated else None
    return Response({"username": username, "csrfToken": get_token(request)}, status=status)


@never_cache
@api_view(["GET"])
@permission_classes([AllowAny])
def session(request):
    return session_response(request)


@never_cache
@api_view(["POST"])
@permission_classes([AllowAny])
@csrf_protect
def register(request):
    credentials = Credentials(data=request.data)
    credentials.is_valid(raise_exception=True)
    data = credentials.validated_data
    form = UserCreationForm({
        "username": data["username"],
        "password1": data["password"],
        "password2": data["password"],
    })
    if not form.is_valid():
        return Response({"detail": next(iter(form.errors.values()))[0]}, status=400)
    try:
        with transaction.atomic():
            user = form.save()
    except IntegrityError:
        return Response({"detail": "This username is already taken."}, status=400)
    login(request, user)
    return session_response(request, status=201)


@never_cache
@api_view(["POST"])
@permission_classes([AllowAny])
@csrf_protect
def sign_in(request):
    credentials = Credentials(data=request.data)
    credentials.is_valid(raise_exception=True)
    user = authenticate(request, **credentials.validated_data)
    if user is None:
        return Response({"detail": "Incorrect username or password."}, status=400)
    login(request, user)
    return session_response(request)


@never_cache
@api_view(["POST"])
def sign_out(request):
    logout(request)
    return session_response(request)
