"""Branch-scoped querysets for owner / warden / admin API access."""

from django.db.models import QuerySet

from .models import Branch


def accessible_branches_queryset(user) -> QuerySet:
    profile = getattr(user, 'profile', None)
    if not user.is_authenticated or not profile:
        return Branch.objects.none()
    if profile.role == 'admin':
        return Branch.objects.all()
    if profile.role == 'owner':
        return Branch.objects.filter(owner=user)
    if profile.role == 'warden':
        return Branch.objects.filter(
            wardens__warden=user,
            wardens__is_active=True,
        ).distinct()
    return Branch.objects.none()


def branch_ids_for_user(user) -> list:
    return list(accessible_branches_queryset(user).values_list('pk', flat=True))