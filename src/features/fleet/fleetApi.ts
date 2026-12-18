import api from '../../lib/api';

export interface FleetVehicle {
  _id: string;
  plateNumber: string;
  make: string;
  modelName?: string;
  model?: string;
  vehicleType: string;
  year?: number;
  color?: string;
  vin?: string;
  status: string;
  assignedSiteId?: { _id: string; siteName: string; siteCode?: string } | null;
  currentOdometer?: number;
  tankCapacity?: number;
  baselineKmPerL?: number;
  notes?: string;
}

export interface FleetDriver {
  _id: string;
  employeeId: { _id: string; employeeCode: string; firstName: string; lastName: string; status?: string } | string;
  licenseNumber: string;
  licenseType?: string;
  licenseExpiry?: string | null;
  isAvailable: boolean;
  notes?: string;
}

export interface FleetAssignment {
  _id: string;
  vehicleId: { _id: string; plateNumber: string; make?: string; modelName?: string; vehicleType?: string } | string;
  driverId: { _id: string; employeeId?: { employeeCode: string; firstName: string; lastName: string } } | string;
  purpose?: string;
  effectiveFrom: string;
  effectiveTo?: string | null;
  isCurrent: boolean;
}

export interface FleetMaintenance {
  _id: string;
  vehicleId: { _id: string; plateNumber: string; make?: string; modelName?: string } | string;
  maintenanceType: string;
  status: string;
  scheduledDate?: string | null;
  completedDate?: string | null;
  odometerAtService?: number;
  description?: string;
  serviceCenter?: string;
}

export interface FleetDocument {
  _id: string;
  vehicleId: { _id: string; plateNumber: string } | string;
  documentType: string;
  fileName: string;
  fileUrl: string;
  issuedDate?: string | null;
  expiryDate?: string | null;
}

export interface FleetFuelAnomaly {
  code: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH';
  message: string;
  details?: Record<string, unknown>;
  status: 'OPEN' | 'CONFIRMED' | 'DISMISSED';
  note?: string;
  reviewedBy?: { _id: string; firstName?: string; lastName?: string } | string;
  reviewedAt?: string;
}

export interface FleetFuelLog {
  _id: string;
  vehicleId: { _id: string; plateNumber: string; make?: string; modelName?: string; vehicleType?: string; status?: string; currentOdometer?: number; tankCapacity?: number; baselineKmPerL?: number } | string;
  driverId?: { _id: string; employeeId?: { employeeCode: string; firstName: string; lastName: string } } | string | null;
  date: string;
  time?: string;
  fuelType: string;
  liters: number;
  pricePerLiter: number;
  total: number;
  odometer: number;
  fullTank: boolean;
  station?: string;
  receiptNumber?: string;
  paymentMethod: string;
  receiptPhotoUrl?: string;
  receiptPhotoName?: string;
  remark?: string;
  status: 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED';
  rejectionReason?: string;
  approvedBy?: { _id: string; firstName?: string; lastName?: string } | string;
  approvedAt?: string;
  submittedBy?: { _id: string; firstName?: string; lastName?: string } | string;
  submittedAt?: string;
  createdBy?: { _id: string; firstName?: string; lastName?: string } | string;
  distanceSincePrevious?: number | null;
  consumptionDistance?: number | null;
  consumptionLiters?: number | null;
  kmPerL?: number | null;
  lPer100km?: number | null;
  costPerKm?: number | null;
  anomalies: FleetFuelAnomaly[];
}

export interface FleetFuelPrice {
  _id: string;
  fuelType: string;
  pricePerLiter: number;
  effectiveFrom: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface FleetSettings {
  _id?: string;
  consumptionDisplay: 'BOTH' | 'KM_PER_L' | 'L_PER_100KM';
  fuelTypes: string[];
  paymentMethods: string[];
  totalToleranceAmount: number;
  totalTolerancePercent: number;
  receiptRequiredAbove: number;
  duplicateFillWindowHours: number;
  baselineWorsePercent: number;
  nearZeroDistanceKm: number;
  workingHoursStart: string;
  workingHoursEnd: string;
}

export const fleetApi = {
  vehicles: (params: Record<string, string> = {}) => api.get('/v2/fleet/vehicles', { params }),
  vehicle: (id: string) => api.get(`/v2/fleet/vehicles/${id}`),
  createVehicle: (body: Record<string, unknown>) => api.post('/v2/fleet/vehicles', body),
  updateVehicle: (id: string, body: Record<string, unknown>) => api.put(`/v2/fleet/vehicles/${id}`, body),
  setVehicleStatus: (id: string, status: string) => api.patch(`/v2/fleet/vehicles/${id}/status`, { status }),
  drivers: (params: Record<string, string> = {}) => api.get('/v2/fleet/drivers', { params }),
  createDriver: (body: Record<string, unknown>) => api.post('/v2/fleet/drivers', body),
  updateDriver: (id: string, body: Record<string, unknown>) => api.put(`/v2/fleet/drivers/${id}`, body),
  assignments: (params: Record<string, string> = {}) => api.get('/v2/fleet/assignments', { params }),
  createAssignment: (body: Record<string, unknown>) => api.post('/v2/fleet/assignments', body),
  endAssignment: (id: string) => api.post(`/v2/fleet/assignments/${id}/end`, {}),
  maintenance: (params: Record<string, string> = {}) => api.get('/v2/fleet/maintenance', { params }),
  createMaintenance: (body: Record<string, unknown>) => api.post('/v2/fleet/maintenance', body),
  updateMaintenance: (id: string, body: Record<string, unknown>) => api.put(`/v2/fleet/maintenance/${id}`, body),
  documents: (vehicleId: string) => api.get(`/v2/fleet/vehicles/${vehicleId}/documents`),
  createDocument: (body: Record<string, unknown>) => api.post('/v2/fleet/documents', body),
  deleteDocument: (id: string) => api.delete(`/v2/fleet/documents/${id}`),
  scanExpiry: () => api.post('/v2/fleet/documents/scan-expiry', {}),

  // Fuel
  fuelLogs: (params: Record<string, string | number> = {}) => api.get('/v2/fleet/fuel/logs', { params }),
  fuelLog: (id: string) => api.get(`/v2/fleet/fuel/logs/${id}`),
  createFuelLog: (body: Record<string, unknown>) => api.post('/v2/fleet/fuel/logs', body),
  updateFuelLog: (id: string, body: Record<string, unknown>) => api.put(`/v2/fleet/fuel/logs/${id}`, body),
  deleteFuelLog: (id: string) => api.delete(`/v2/fleet/fuel/logs/${id}`),
  submitFuelLog: (id: string) => api.post(`/v2/fleet/fuel/logs/${id}/submit`, {}),
  approveFuelLog: (id: string) => api.post(`/v2/fleet/fuel/logs/${id}/approve`, {}),
  rejectFuelLog: (id: string, reason: string) => api.post(`/v2/fleet/fuel/logs/${id}/reject`, { reason }),
  uploadReceipt: (file: File) => {
    const form = new FormData();
    form.append('receipt', file);
    return api.post('/v2/fleet/fuel/upload-receipt', form, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
  anomalies: (params: Record<string, string> = {}) => api.get('/v2/fleet/fuel/anomalies', { params }),
  reviewAnomaly: (fuelLogId: string, code: string, body: { action: string; note: string }) =>
    api.post(`/v2/fleet/fuel/logs/${fuelLogId}/anomalies/${code}/review`, body),

  // Settings and price master
  settings: () => api.get('/v2/fleet/settings'),
  updateSettings: (body: Record<string, unknown>) => api.put('/v2/fleet/settings', body),
  resetSettings: () => api.post('/v2/fleet/settings/reset', {}),
  prices: (params: Record<string, string> = {}) => api.get('/v2/fleet/fuel/prices', { params }),
  resolvePrice: (fuelType: string, date?: string) => api.get('/v2/fleet/fuel/price', { params: { fuelType, ...(date ? { date } : {}) } }),
  createPrice: (body: Record<string, unknown>) => api.post('/v2/fleet/fuel/prices', body),
  updatePrice: (id: string, body: Record<string, unknown>) => api.put(`/v2/fleet/fuel/prices/${id}`, body),
  deletePrice: (id: string) => api.delete(`/v2/fleet/fuel/prices/${id}`),
};

/** Unwrap AxiosAPIv2 `data` payload with a safe fallback. */
export const unwrap = (d: any) => d?.data?.data ?? d?.data ?? d;

export const errOf = (e: any, fallback: string) => e?.response?.data?.message || e?.message || fallback;
