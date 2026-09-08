import {
  store,
  addAlert,
  dismissAlert,
  clearExpiredAlerts,
  updateSettings,
  startContinuousAlarm,
  stopContinuousAlarm,
  selectActiveAlerts,
  selectAlarmSettings,
  selectIsAlarmPlaying,
  playAlarmSound,
  ALARM_SOUNDS,
  type AlarmSettings,
  type ActiveAlert,
} from "@/store";
import type { Detection } from "./api";

export type { AlarmSettings, ActiveAlert };
export { playAlarmSound, ALARM_SOUNDS };

export const alarmStore = {
  subscribe(cb: () => void): () => void {
    return store.subscribe(cb);
  },

  getAlerts(): ActiveAlert[] {
    return selectActiveAlerts(store.getState());
  },

  getSettings(): AlarmSettings {
    return selectAlarmSettings(store.getState());
  },

  isAlarmPlaying(): boolean {
    return selectIsAlarmPlaying(store.getState());
  },

  addAlert(detection: Detection): boolean {
    const current = selectActiveAlerts(store.getState());
    if (current.some((a) => a.detection.id === detection.id)) return false;
    store.dispatch(addAlert(detection));
    return true;
  },

  dismissAlert(id: string) {
    store.dispatch(dismissAlert(id));
  },

  clearExpiredAlerts() {
    store.dispatch(clearExpiredAlerts());
  },

  updateSettings(s: Partial<AlarmSettings>) {
    store.dispatch(updateSettings(s));
  },

  startAlarm() {
    const settings = selectAlarmSettings(store.getState());
    startContinuousAlarm(store.dispatch, settings);
  },

  stopAlarm() {
    stopContinuousAlarm(store.dispatch);
  },
};
