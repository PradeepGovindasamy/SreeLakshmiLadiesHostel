import mimetypes

from django.http import FileResponse
from rest_framework import viewsets, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend
from .models import MachineCategory, Machine, MaintenanceRecord, MachineIssue, MachineUsageLog
from .serializers import (
    MachineCategorySerializer, MachineSerializer, MaintenanceRecordSerializer,
    MachineIssueSerializer, MachineUsageLogSerializer
)


class MachineCategoryViewSet(viewsets.ModelViewSet):
    """
    API endpoint for managing machine categories
    """
    queryset = MachineCategory.objects.all()
    serializer_class = MachineCategorySerializer
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['name', 'description']
    ordering = ['name']


class MachineViewSet(viewsets.ModelViewSet):
    """
    API endpoint for managing machines and equipment
    """
    queryset = Machine.objects.all()
    serializer_class = MachineSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['branch', 'category', 'status', 'condition']
    search_fields = ['name', 'brand', 'model_number', 'serial_number', 'location']
    ordering_fields = ['name', 'purchase_date', 'next_service_date', 'created_at']
    ordering = ['-created_at']

    def perform_create(self, serializer):
        user = self.request.user if self.request.user.is_authenticated else None
        serializer.save(created_by=user)

    @action(detail=True, methods=['get'], url_path='invoice-document')
    def invoice_document(self, request, pk=None):
        """Stream purchase invoice with auth (JWT) so the SPA can view/download it."""
        machine = self.get_object()
        if not machine.invoice_document:
            return Response({'detail': 'No invoice on file for this machine.'}, status=status.HTTP_404_NOT_FOUND)

        filename = machine.invoice_document.name.rsplit('/', 1)[-1]
        content_type, _ = mimetypes.guess_type(filename)
        if not content_type:
            content_type = 'application/octet-stream'

        as_attachment = request.query_params.get('download', '').lower() in ('1', 'true', 'yes')
        return FileResponse(
            machine.invoice_document.open('rb'),
            as_attachment=as_attachment,
            filename=filename,
            content_type=content_type,
        )


class MaintenanceRecordViewSet(viewsets.ModelViewSet):
    """
    API endpoint for managing maintenance records
    """
    queryset = MaintenanceRecord.objects.all()
    serializer_class = MaintenanceRecordSerializer
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_fields = ['machine', 'maintenance_type', 'status', 'scheduled_date']
    ordering_fields = ['scheduled_date', 'completed_date', 'created_at']
    ordering = ['-scheduled_date']


class MachineIssueViewSet(viewsets.ModelViewSet):
    """
    API endpoint for managing machine issues
    """
    queryset = MachineIssue.objects.all()
    serializer_class = MachineIssueSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['machine', 'status', 'severity', 'assigned_to']
    search_fields = ['title', 'description']
    ordering_fields = ['reported_date', 'severity']
    ordering = ['-reported_date']


class MachineUsageLogViewSet(viewsets.ModelViewSet):
    """
    API endpoint for tracking machine usage
    """
    queryset = MachineUsageLog.objects.all()
    serializer_class = MachineUsageLogSerializer
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_fields = ['machine', 'used_by', 'start_time']
    ordering_fields = ['start_time', 'created_at']
    ordering = ['-start_time']
