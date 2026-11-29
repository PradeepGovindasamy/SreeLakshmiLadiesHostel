from rest_framework import viewsets, filters, permissions
from django_filters.rest_framework import DjangoFilterBackend

from core.api_permissions import IsStaffOperationsUser
from core.branch_access import branch_ids_for_user
from core.permissions import IsBranchOwnerOrWarden
from .models import Worker, WorkerAttendance, WorkerSalary, WorkerLeave
from .serializers import (
    WorkerSerializer, WorkerAttendanceSerializer,
    WorkerSalarySerializer, WorkerLeaveSerializer
)


class BranchScopedWorkerQuerysetMixin:
    branch_field = 'branch'

    def get_queryset(self):
        qs = super().get_queryset()
        branch_ids = branch_ids_for_user(self.request.user)
        if not branch_ids:
            return qs.none()
        return qs.filter(**{f'{self.branch_field}__in': branch_ids})


class WorkerViewSet(BranchScopedWorkerQuerysetMixin, viewsets.ModelViewSet):
    """
    API endpoint for managing workers
    """
    queryset = Worker.objects.all()
    serializer_class = WorkerSerializer
    permission_classes = [permissions.IsAuthenticated, IsStaffOperationsUser, IsBranchOwnerOrWarden]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['branch', 'worker_type', 'status', 'employment_type']
    search_fields = ['name', 'phone_number', 'email']
    ordering_fields = ['name', 'joining_date', 'created_at']
    ordering = ['-created_at']


class WorkerAttendanceViewSet(BranchScopedWorkerQuerysetMixin, viewsets.ModelViewSet):
    """
    API endpoint for managing worker attendance
    """
    queryset = WorkerAttendance.objects.all()
    serializer_class = WorkerAttendanceSerializer
    permission_classes = [permissions.IsAuthenticated, IsStaffOperationsUser, IsBranchOwnerOrWarden]
    branch_field = 'worker__branch'
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_fields = ['worker', 'date', 'status']
    ordering_fields = ['date', 'created_at']
    ordering = ['-date']


class WorkerSalaryViewSet(BranchScopedWorkerQuerysetMixin, viewsets.ModelViewSet):
    """
    API endpoint for managing worker salaries
    """
    queryset = WorkerSalary.objects.all()
    serializer_class = WorkerSalarySerializer
    permission_classes = [permissions.IsAuthenticated, IsStaffOperationsUser, IsBranchOwnerOrWarden]
    branch_field = 'worker__branch'
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_fields = ['worker', 'month', 'payment_status']
    ordering_fields = ['month', 'created_at']
    ordering = ['-month']


class WorkerLeaveViewSet(BranchScopedWorkerQuerysetMixin, viewsets.ModelViewSet):
    """
    API endpoint for managing worker leave requests
    """
    queryset = WorkerLeave.objects.all()
    serializer_class = WorkerLeaveSerializer
    permission_classes = [permissions.IsAuthenticated, IsStaffOperationsUser, IsBranchOwnerOrWarden]
    branch_field = 'worker__branch'
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_fields = ['worker', 'status', 'leave_type']
    ordering_fields = ['start_date', 'created_at']
    ordering = ['-start_date']