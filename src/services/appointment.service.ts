import api from './api';

export type ApiPayload = Record<string, unknown>;

export const appointmentService = {
  async getAppointments() {
    const response = await api.get<{ data: Record<string, unknown>[] }>('/doctor/appointments');
    return response.data;
  },

  async updateStatus(id: string, status: string) {
    const response = await api.patch<{ data: Record<string, unknown>[] }>(`/doctor/appointments/${id}/status`, { status });
    return response.data;
  },
};