import React, { useState } from 'react';
import { Bell, Moon, Save, Settings, Sun, Volume2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useSocket } from '../context/SocketContext';
import { Button, Card, InputField, SelectField } from '../components/ui';

export const SettingsPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { soundEnabled, toggleSound, browserNotifEnabled, requestBrowserNotif, pushToast } = useSocket();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [availability, setAvailability] = useState(user?.availability || 'AVAILABLE');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          fullName,
          phone,
          availability,
          ...(newPassword ? { currentPassword, newPassword } : {}),
        }),
      });
      await refreshUser();
      setCurrentPassword('');
      setNewPassword('');
      pushToast({ type: 'success', title: 'Profile settings saved' });
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Save failed', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
          <Settings className="h-6 w-6 text-cyan-600" /> Profile &amp; Platform Preferences
        </h1>
        <p className="text-sm text-slate-500">Manage account security, duty availability, theme, and alert notifications</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
        <Card className="md:col-span-7 p-6">
          <h3 className="text-sm font-bold mb-4">Account Information</h3>
          <form onSubmit={handleSave} className="space-y-4">
            <InputField label="Email Address" value={user?.email || ''} disabled />
            <InputField label="Full Name" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
            <InputField label="Phone Number" value={phone} onChange={(e) => setPhone(e.target.value)} />
            {user?.role !== 'PATIENT' && (
              <SelectField label="Duty Availability" value={availability} onChange={(e) => setAvailability(e.target.value)}>
                <option value="AVAILABLE">Available</option>
                <option value="ON_CALL">On Call</option>
                <option value="BUSY">Busy</option>
                <option value="OFF_DUTY">Off Duty</option>
              </SelectField>
            )}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <p className="text-xs font-bold uppercase text-slate-400">Change Password (Optional)</p>
              <InputField label="Current Password" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
              <InputField label="New Password (min 6 chars)" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            </div>
            <Button type="submit" loading={saving}>
              <Save className="h-4 w-4" /> Save Changes
            </Button>
          </form>
        </Card>

        <Card className="md:col-span-5 p-6 space-y-4 h-fit">
          <h3 className="text-sm font-bold">Workspace &amp; Alert Preferences</h3>

          <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
            <div>
              <p className="text-sm font-semibold">Appearance Theme</p>
              <p className="text-xs text-slate-500">Current: {theme === 'dark' ? 'Dark Mode' : 'Light Mode'}</p>
            </div>
            <Button size="sm" variant="secondary" onClick={toggleTheme}>
              {theme === 'dark' ? <><Sun className="h-4 w-4" /> Light</> : <><Moon className="h-4 w-4" /> Dark</>}
            </Button>
          </div>

          <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
            <div>
              <p className="text-sm font-semibold">Emergency Alert Sound</p>
              <p className="text-xs text-slate-500">Local audio chime on new alerts</p>
            </div>
            <Button size="sm" variant={soundEnabled ? 'primary' : 'secondary'} onClick={toggleSound}>
              <Volume2 className="h-4 w-4" /> {soundEnabled ? 'ON' : 'OFF'}
            </Button>
          </div>

          <div className="flex items-center justify-between py-2">
            <div>
              <p className="text-sm font-semibold">Browser Notifications</p>
              <p className="text-xs text-slate-500">Desktop popups for simulated alerts</p>
            </div>
            <Button size="sm" variant={browserNotifEnabled ? 'teal' : 'secondary'} onClick={() => void requestBrowserNotif()}>
              <Bell className="h-4 w-4" /> {browserNotifEnabled ? 'Active' : 'Enable'}
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
};
