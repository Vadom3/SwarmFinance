from django.urls import path

from . import views

urlpatterns = [
    path("profile/", views.profile),
    path("profile/password/", views.password),
    path("chats/", views.chats),
    path("chats/<int:pk>/", views.chat),
    path("chats/<int:pk>/messages/", views.append_message),
]
