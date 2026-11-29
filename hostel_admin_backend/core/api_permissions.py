from rest_framework.permissions import BasePermission


class IsStaffOperationsUser(BasePermission):
    """Owner, warden, or admin — operational modules (machines, workers, groceries UI)."""

    def has_permission(self, request, view):
        if not request.user.is_authenticated:
            return False
        profile = getattr(request.user, 'profile', None)
        if not profile:
            return False
        return profile.role in ('admin', 'owner', 'warden')