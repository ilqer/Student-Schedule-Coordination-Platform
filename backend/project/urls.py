from django.contrib import admin
from django.urls import path
from core.views import (
    create_group,
    decide_join_request,
    group_availability,
    leave_group,
    login_student,
    list_group_members,
    list_groups,
    list_pending_join_requests,
    register_student,
    remove_member,
    send_join_request,
    promote_member,
    demote_self,
    group_report,
)
from core.views.chat import fetch_messages

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/auth/register', register_student),
    path('api/auth/login', login_student),
    path('api/groups', list_groups),
    path('api/groups/create', create_group),
    path('api/groups/<str:group_id>/join-requests', send_join_request),
    path('api/groups/<str:group_id>/join-requests/pending', list_pending_join_requests),
    path('api/groups/<str:group_id>/join-requests/<str:request_id>/decide', decide_join_request),
    path('api/groups/<str:group_id>/members', list_group_members),
    path('api/groups/<str:group_id>/leave', leave_group),
    path('api/groups/<str:group_id>/remove-member', remove_member),
    path('api/groups/<str:group_id>/promote-member', promote_member),
    path('api/groups/<str:group_id>/demote-self', demote_self),
    path('api/groups/<str:group_id>/availability', group_availability),
    path('api/groups/report', group_report),
    path('api/chat/<str:group_id>/messages', fetch_messages),
]
