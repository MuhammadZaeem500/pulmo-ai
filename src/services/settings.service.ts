import axios from 'axios';
import api from './api';

function extractSettingsError(error: unknown, fallbackMessage: string) {
  const err = axios.isAxiosError(error) ? error : null;
  const dataMessage = (err?.response?.data as { message?: string } | undefined)?.message;
  return {
    message: dataMessage || fallbackMessage,
    statusCode: err?.response?.status || 500,
  };
}

export const settingsService = {
  async getPreferences() {
    try {
      const response = await api.get('/patient/settings/preferences');
      return response.data.data;
    } catch (error: unknown) {
      console.error('Failed to fetch preferences:', error);
      throw extractSettingsError(error, 'Failed to load preferences');
    }
  },

  async updatePreferences(prefs: {
    emailNotifications?: boolean;
    appointmentReminders?: boolean;
    healthTips?: boolean;
    language?: string;
    timeZone?: string;
    darkMode?: boolean;
    theme?: string;
  }) {
    try {
      const response = await api.patch('/patient/settings/preferences', prefs);
      return response.data;
    } catch (error: unknown) {
      console.error('Failed to update preferences:', error);
      throw extractSettingsError(error, 'Failed to save preferences');
    }
  },

  async changePassword(currentPassword: string, newPassword: string) {
    try {
      const response = await api.post('/patient/settings/change-password', {
        currentPassword,
        newPassword,
      });
      return response.data;
    } catch (error: unknown) {
      console.error('Failed to change password:', error);
      throw extractSettingsError(error, 'Failed to change password');
    }
  },

  async deleteAccount() {
    try {
      const response = await api.delete('/patient/settings/account');
      return response.data;
    } catch (error: unknown) {
      console.error('Failed to delete account:', error);
      throw extractSettingsError(error, 'Failed to delete account');
    }
  },
};
