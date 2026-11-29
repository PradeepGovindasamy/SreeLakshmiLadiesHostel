import React, { useState, useEffect, useCallback } from 'react';
import {
  Box, Container, Paper, Typography, Button, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Dialog, DialogTitle, DialogContent,
  DialogActions, TextField, IconButton, Chip, Alert, Grid, Card, CardContent,
  MenuItem, CircularProgress,
} from '@mui/material';
import { Add, Edit, Delete, Build, Assessment, Description, Download } from '@mui/icons-material';
import api, { enhancedAPI } from '../api';
import { resolveMediaUrl } from '../utils/mediaUrl';

const asList = (data) => (Array.isArray(data) ? data : data?.results ?? []);

const machineHasInvoice = (machine) =>
  Boolean(machine?.invoice_document || machine?.invoice_document_url);

const emptyForm = {
  name: '',
  branch: '',
  location: '',
  brand: '',
  model_number: '',
  serial_number: '',
  status: 'operational',
  condition: 'good',
  purchase_date: '',
  purchase_price: '',
  warranty_end_date: '',
  notes: '',
};

const STATUS_OPTIONS = [
  { value: 'operational', label: 'Operational' },
  { value: 'under_maintenance', label: 'Under Maintenance' },
  { value: 'out_of_order', label: 'Out of Order' },
  { value: 'retired', label: 'Retired' },
];

const CONDITION_OPTIONS = [
  { value: 'excellent', label: 'Excellent' },
  { value: 'good', label: 'Good' },
  { value: 'fair', label: 'Fair' },
  { value: 'poor', label: 'Poor' },
];

function formatApiError(err, fallback) {
  const data = err.response?.data;
  if (!data) return fallback;
  if (typeof data === 'string') return data;
  if (data.detail) return data.detail;
  if (data.message) return data.message;
  return Object.entries(data)
    .map(([key, val]) => `${key}: ${Array.isArray(val) ? val.join(', ') : val}`)
    .join(' ');
}

function Machines() {
  const [machines, setMachines] = useState([]);
  const [branches, setBranches] = useState([]);
  const [invoiceFile, setInvoiceFile] = useState(null);
  const [hasExistingInvoice, setHasExistingInvoice] = useState(false);
  const [invoiceLoadingId, setInvoiceLoadingId] = useState(null);
  const [maintenanceRecords, setMaintenanceRecords] = useState([]);
  const [openDialog, setOpenDialog] = useState(false);
  const [saving, setSaving] = useState(false);
  const [currentMachine, setCurrentMachine] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [stats, setStats] = useState({ total: 0, active: 0, maintenance: 0, outOfService: 0 });

  const fetchMachines = useCallback(async () => {
    try {
      const response = await api.get('/api/machines/machines/');
      const data = asList(response.data);
      setMachines(data);
      setStats({
        total: data.length,
        active: data.filter((m) => m.status === 'operational').length,
        maintenance: data.filter((m) => m.status === 'under_maintenance').length,
        outOfService: data.filter((m) => m.status === 'out_of_order').length,
      });
    } catch (err) {
      setError(formatApiError(err, 'Error fetching machines'));
    }
  }, []);

  const fetchLookups = useCallback(async () => {
    try {
      const branchRes = await enhancedAPI.branches.list();
      setBranches(asList(branchRes.data));
    } catch (err) {
      setError(formatApiError(err, 'Error loading properties'));
    }
  }, []);

  const fetchMaintenanceRecords = useCallback(async () => {
    try {
      const response = await api.get('/api/machines/maintenance/');
      setMaintenanceRecords(asList(response.data));
    } catch (err) {
      setError(formatApiError(err, 'Error fetching maintenance records'));
    }
  }, []);

  useEffect(() => {
    fetchLookups();
    fetchMachines();
    fetchMaintenanceRecords();
  }, [fetchLookups, fetchMachines, fetchMaintenanceRecords]);

  const openForm = (machine = null) => {
    setCurrentMachine(machine);
    setInvoiceFile(null);
    setHasExistingInvoice(machineHasInvoice(machine));
    if (machine) {
      setForm({
        name: machine.name || '',
        branch: machine.branch != null ? String(machine.branch) : '',
        location: machine.location || '',
        brand: machine.brand || '',
        model_number: machine.model_number || '',
        serial_number: machine.serial_number || '',
        status: machine.status || 'operational',
        condition: machine.condition || 'good',
        purchase_date: machine.purchase_date || '',
        purchase_price: machine.purchase_price != null ? String(machine.purchase_price) : '',
        warranty_end_date: machine.warranty_end_date || '',
        notes: machine.notes || '',
      });
    } else {
      setHasExistingInvoice(false);
      const defaultBranch = branches.length === 1 ? String(branches[0].id) : '';
      setForm({ ...emptyForm, branch: defaultBranch });
    }
    setOpenDialog(true);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleInvoiceFileChange = (e) => {
    const file = e.target.files?.[0] ?? null;
    setInvoiceFile(file);
  };

  const openMachineInvoice = async (machine, { download = false } = {}) => {
    if (!machine?.id || !machineHasInvoice(machine)) {
      setError('No invoice on file for this machine.');
      setSuccess(null);
      return;
    }
    setInvoiceLoadingId(machine.id);
    try {
      const res = await api.get(`/api/machines/machines/${machine.id}/invoice-document/`, {
        responseType: 'blob',
        params: download ? { download: '1' } : {},
      });
      const contentType = res.headers['content-type'] || 'application/octet-stream';
      const blob = new Blob([res.data], { type: contentType });
      const objectUrl = window.URL.createObjectURL(blob);
      if (download) {
        const link = document.createElement('a');
        link.href = objectUrl;
        const ext = contentType.includes('pdf') ? 'pdf' : contentType.includes('png') ? 'png' : 'jpg';
        link.download = `machine-${machine.id}-invoice.${ext}`;
        link.click();
      } else {
        window.open(objectUrl, '_blank', 'noopener,noreferrer');
      }
      setTimeout(() => window.URL.revokeObjectURL(objectUrl), 60_000);
    } catch (err) {
      setSuccess(null);
      const relative = machine.invoice_document_url || resolveMediaUrl(machine.invoice_document);
      if (relative) {
        window.open(relative, '_blank', 'noopener,noreferrer');
      } else {
        setError(formatApiError(err, 'Could not open invoice'));
      }
    } finally {
      setInvoiceLoadingId(null);
    }
  };

  const appendPayloadFields = (body) => {
    body.append('name', form.name.trim());
    body.append('branch', String(Number(form.branch)));
    body.append('location', form.location.trim());
    body.append('brand', form.brand.trim());
    body.append('model_number', form.model_number.trim());
    if (form.serial_number.trim()) {
      body.append('serial_number', form.serial_number.trim());
    } else {
      body.append('serial_number', '');
    }
    body.append('status', form.status);
    body.append('condition', form.condition);
    body.append('notes', form.notes.trim());
    if (currentMachine?.category != null) {
      body.append('category', String(currentMachine.category));
    }
    if (form.purchase_date) body.append('purchase_date', form.purchase_date);
    if (form.purchase_price !== '') body.append('purchase_price', form.purchase_price);
    if (form.warranty_end_date) body.append('warranty_end_date', form.warranty_end_date);
    if (invoiceFile) body.append('invoice_document', invoiceFile);
  };

  const handleSaveMachine = async () => {
    if (!form.name.trim() || !form.branch || !form.location.trim()) {
      setError('Name, property, and location are required.');
      setSuccess(null);
      return;
    }

    const payload = {
      name: form.name.trim(),
      branch: Number(form.branch),
      location: form.location.trim(),
      brand: form.brand.trim(),
      model_number: form.model_number.trim(),
      serial_number: form.serial_number.trim() || null,
      status: form.status,
      condition: form.condition,
      notes: form.notes.trim(),
      category: currentMachine?.category ?? null,
      purchase_date: form.purchase_date || null,
      purchase_price: form.purchase_price !== '' ? form.purchase_price : null,
      warranty_end_date: form.warranty_end_date || null,
    };

    setSaving(true);
    try {
      if (invoiceFile) {
        const multipart = new FormData();
        appendPayloadFields(multipart);
        if (currentMachine?.id) {
          await api.patch(`/api/machines/machines/${currentMachine.id}/`, multipart);
          setSuccess('Machine updated successfully');
        } else {
          await api.post('/api/machines/machines/', multipart);
          setSuccess('Machine added successfully');
        }
      } else if (currentMachine?.id) {
        await api.put(`/api/machines/machines/${currentMachine.id}/`, payload);
        setSuccess('Machine updated successfully');
      } else {
        await api.post('/api/machines/machines/', payload);
        setSuccess('Machine added successfully');
      }
      setError(null);
      setOpenDialog(false);
      fetchMachines();
    } catch (err) {
      setSuccess(null);
      setError(formatApiError(err, 'Error saving machine'));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMachine = async (id) => {
    if (!window.confirm('Are you sure you want to delete this machine?')) return;

    try {
      await api.delete(`/api/machines/machines/${id}/`);
      setSuccess('Machine deleted successfully');
      setError(null);
      fetchMachines();
    } catch (err) {
      setError(formatApiError(err, 'Error deleting machine'));
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'operational': return 'success';
      case 'under_maintenance': return 'warning';
      case 'out_of_order': return 'error';
      case 'retired': return 'default';
      default: return 'default';
    }
  };

  const getMaintenanceTypeColor = (type) => {
    switch (type) {
      case 'routine':
      case 'inspection': return 'info';
      case 'repair': return 'warning';
      case 'emergency': return 'error';
      default: return 'default';
    }
  };

  return (
    <Container maxWidth="xl" sx={{ mt: 4, mb: 4 }}>
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>Total Machines</Typography>
              <Typography variant="h4">{stats.total}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>Operational</Typography>
              <Typography variant="h4" color="success.main">{stats.active}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>Under Maintenance</Typography>
              <Typography variant="h4" color="warning.main">{stats.maintenance}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>Out of Order</Typography>
              <Typography variant="h4" color="error.main">{stats.outOfService}</Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Paper sx={{ p: 3, mb: 3 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
          <Typography variant="h4">Machines & Equipment</Typography>
          <Button
            variant="contained"
            color="primary"
            startIcon={<Add />}
            onClick={() => openForm(null)}
          >
            Add Machine
          </Button>
        </Box>

        {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}
        {success && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess(null)}>{success}</Alert>}

        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Property</TableCell>
                <TableCell>Location</TableCell>
                <TableCell>Serial Number</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Purchase Date</TableCell>
                <TableCell>Warranty Expiry</TableCell>
                <TableCell>Invoice</TableCell>
                <TableCell>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {machines.map((machine) => (
                <TableRow key={machine.id}>
                  <TableCell>{machine.name}</TableCell>
                  <TableCell>{machine.branch_name}</TableCell>
                  <TableCell>{machine.location || '—'}</TableCell>
                  <TableCell>{machine.serial_number || '—'}</TableCell>
                  <TableCell>
                    <Chip
                      label={machine.status_display || (machine.status || '').replace(/_/g, ' ')}
                      color={getStatusColor(machine.status)}
                      size="small"
                    />
                  </TableCell>
                  <TableCell>
                    {machine.purchase_date ? new Date(machine.purchase_date).toLocaleDateString() : 'N/A'}
                  </TableCell>
                  <TableCell>
                    {machine.warranty_end_date ? new Date(machine.warranty_end_date).toLocaleDateString() : 'N/A'}
                  </TableCell>
                  <TableCell>
                    {machineHasInvoice(machine) ? (
                      <>
                        <IconButton
                          size="small"
                          color="primary"
                          title="View invoice"
                          disabled={invoiceLoadingId === machine.id}
                          onClick={() => openMachineInvoice(machine)}
                        >
                          <Description fontSize="small" />
                        </IconButton>
                        <IconButton
                          size="small"
                          title="Download invoice"
                          disabled={invoiceLoadingId === machine.id}
                          onClick={() => openMachineInvoice(machine, { download: true })}
                        >
                          <Download fontSize="small" />
                        </IconButton>
                      </>
                    ) : (
                      '—'
                    )}
                  </TableCell>
                  <TableCell>
                    <IconButton onClick={() => openForm(machine)} size="small">
                      <Edit />
                    </IconButton>
                    <IconButton size="small" color="primary" disabled title="Maintenance logging coming soon">
                      <Build />
                    </IconButton>
                    <IconButton onClick={() => handleDeleteMachine(machine.id)} size="small" color="error">
                      <Delete />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
              {machines.length === 0 && (
                <TableRow>
                  <TableCell colSpan={9} align="center">
                    No machines yet. Click Add Machine to create one.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Paper sx={{ p: 3 }}>
        <Box display="flex" alignItems="center" mb={3}>
          <Assessment sx={{ mr: 1 }} />
          <Typography variant="h5">Recent Maintenance Records</Typography>
        </Box>

        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Machine</TableCell>
                <TableCell>Type</TableCell>
                <TableCell>Date</TableCell>
                <TableCell>Description</TableCell>
                <TableCell>Cost</TableCell>
                <TableCell>Technician</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {maintenanceRecords.slice(0, 10).map((record) => (
                <TableRow key={record.id}>
                  <TableCell>{record.machine_name}</TableCell>
                  <TableCell>
                    <Chip
                      label={record.maintenance_type_display || record.maintenance_type}
                      color={getMaintenanceTypeColor(record.maintenance_type)}
                      size="small"
                    />
                  </TableCell>
                  <TableCell>
                    {record.scheduled_date
                      ? new Date(record.scheduled_date).toLocaleDateString()
                      : 'N/A'}
                  </TableCell>
                  <TableCell>{record.description}</TableCell>
                  <TableCell>₹{record.cost}</TableCell>
                  <TableCell>{record.technician_name || '—'}</TableCell>
                </TableRow>
              ))}
              {maintenanceRecords.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} align="center">No maintenance records yet.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Dialog open={openDialog} onClose={() => !saving && setOpenDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{currentMachine ? 'Edit Machine' : 'Add Machine'}</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid item xs={12}>
              <TextField
                name="name"
                label="Name"
                value={form.name}
                onChange={handleChange}
                fullWidth
                required
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                select
                name="branch"
                label="Property"
                value={form.branch}
                onChange={handleChange}
                fullWidth
                required
              >
                {branches.map((b) => (
                  <MenuItem key={b.id} value={String(b.id)}>{b.name}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12}>
              <TextField
                name="location"
                label="Location"
                placeholder="Room / floor / area"
                value={form.location}
                onChange={handleChange}
                fullWidth
                required
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField name="brand" label="Brand" value={form.brand} onChange={handleChange} fullWidth />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField name="model_number" label="Model number" value={form.model_number} onChange={handleChange} fullWidth />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField name="serial_number" label="Serial number" value={form.serial_number} onChange={handleChange} fullWidth />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                select
                name="status"
                label="Status"
                value={form.status}
                onChange={handleChange}
                fullWidth
              >
                {STATUS_OPTIONS.map((opt) => (
                  <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                select
                name="condition"
                label="Condition"
                value={form.condition}
                onChange={handleChange}
                fullWidth
              >
                {CONDITION_OPTIONS.map((opt) => (
                  <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                name="purchase_date"
                label="Purchase date"
                type="date"
                value={form.purchase_date}
                onChange={handleChange}
                fullWidth
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                name="purchase_price"
                label="Purchase price"
                type="number"
                value={form.purchase_price}
                onChange={handleChange}
                fullWidth
              />
            </Grid>
            <Grid item xs={12}>
              <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                Invoice document
              </Typography>
              <Button variant="outlined" component="label" disabled={saving}>
                {invoiceFile ? invoiceFile.name : 'Choose file'}
                <input
                  type="file"
                  hidden
                  accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/*"
                  onChange={handleInvoiceFileChange}
                />
              </Button>
              {hasExistingInvoice && !invoiceFile && currentMachine && (
                <Box sx={{ mt: 1, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  <Button
                    size="small"
                    variant="text"
                    startIcon={<Description />}
                    onClick={() => openMachineInvoice(currentMachine)}
                  >
                    View
                  </Button>
                  <Button
                    size="small"
                    variant="text"
                    startIcon={<Download />}
                    onClick={() => openMachineInvoice(currentMachine, { download: true })}
                  >
                    Download
                  </Button>
                </Box>
              )}
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                name="warranty_end_date"
                label="Warranty expiry"
                type="date"
                value={form.warranty_end_date}
                onChange={handleChange}
                fullWidth
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                name="notes"
                label="Notes"
                value={form.notes}
                onChange={handleChange}
                fullWidth
                multiline
                minRows={2}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDialog(false)} disabled={saving}>Cancel</Button>
          <Button variant="contained" onClick={handleSaveMachine} disabled={saving}>
            {saving ? <CircularProgress size={20} /> : (currentMachine ? 'Save' : 'Add')}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}

export default Machines;
