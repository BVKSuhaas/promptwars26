import { workspaceStorage } from "./account/storage";
export interface RadarType {
  id: string;
  label: string;
  description: string;
  whoFor: string;
  color: string;
}
export interface ReminderRecord {
  date: string;
  verifiedByStudent: true;
  savedAt: string;
  opportunityName?: string;
}
const PREFIX = "careeros.radar";
const studentKey = (name: string) =>
  encodeURIComponent(name.trim().toLowerCase());
export const radarReminderKey = (name: string) =>
  `${PREFIX}.reminders.v2:${studentKey(name)}`;
export const radarTypesKey = (name: string) =>
  `${PREFIX}.types.v2:${studentKey(name)}`;
export const stableOpportunityId = (title: string) =>
  `personalized:${encodeURIComponent(title.trim().toLowerCase().replace(/\s+/g, " "))}`;
export function validCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number),
    date = new Date(year, month - 1, day);
  return (
    Number.isFinite(date.getTime()) &&
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}
function remindersAt(key: string): Record<string, ReminderRecord> {
  try {
    const raw = JSON.parse(workspaceStorage.getItem(key) || "null");
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    return Object.fromEntries(
      Object.entries(raw).filter(([, item]) => {
        const r = item as Partial<ReminderRecord> | null;
        return (
          r &&
          typeof r.date === "string" &&
          validCalendarDate(r.date) &&
          r.verifiedByStudent === true &&
          typeof r.savedAt === "string" &&
          (r.opportunityName === undefined ||
            typeof r.opportunityName === "string")
        );
      }),
    ) as Record<string, ReminderRecord>;
  } catch {
    return {};
  }
}
export const loadRadarReminders = (name: string) =>
  remindersAt(radarReminderKey(name));
// Old unscoped dates are never silently assigned to a different student.
export const loadLegacyRadarReminders = () =>
  remindersAt("careeros.exploreOpportunityDates.v1");
export function saveRadarReminders(
  name: string,
  value: Record<string, ReminderRecord>,
): boolean {
  try {
    workspaceStorage.setItem(radarReminderKey(name), JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
export function loadRadarTypes(name: string): RadarType[] {
  try {
    const raw = JSON.parse(workspaceStorage.getItem(radarTypesKey(name)) || "null");
    return Array.isArray(raw)
      ? raw
          .filter(
            (item) =>
              item &&
              ["id", "label", "description", "whoFor", "color"].every(
                (key) => typeof item[key] === "string",
              ),
          )
          .slice(0, 50)
      : [];
  } catch {
    return [];
  }
}
export function saveRadarTypes(name: string, value: RadarType[]): boolean {
  try {
    workspaceStorage.setItem(
      radarTypesKey(name),
      JSON.stringify(value.slice(0, 50)),
    );
    return true;
  } catch {
    return false;
  }
}
