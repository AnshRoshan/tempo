// Optional Firebase preview is loaded only when actually used.
export const CLOUD_SYNC_ENABLED = import.meta.env.VITE_ENABLE_CLOUD_SYNC === 'true';
const loadCloud = () => CLOUD_SYNC_ENABLED
  ? import('./cloudStore')
  : Promise.reject(new Error('Cloud sync disabled'));
export const deleteCloudActivity: typeof import("./cloudStore").deleteCloudActivity = (...args) => loadCloud().then(m => m.deleteCloudActivity(...args));
export const deleteCloudExercise: typeof import("./cloudStore").deleteCloudExercise = (...args) => loadCloud().then(m => m.deleteCloudExercise(...args));
export const deleteCloudProfile: typeof import("./cloudStore").deleteCloudProfile = (...args) => loadCloud().then(m => m.deleteCloudProfile(...args));
export const deleteCloudYearGoal: typeof import("./cloudStore").deleteCloudYearGoal = (...args) => loadCloud().then(m => m.deleteCloudYearGoal(...args));
export const fetchCloudExtras: typeof import("./cloudStore").fetchCloudExtras = (...args) => loadCloud().then(m => m.fetchCloudExtras(...args));
export const fetchCloudPlanner: typeof import("./cloudStore").fetchCloudPlanner = (...args) => loadCloud().then(m => m.fetchCloudPlanner(...args));
export const fetchUserWorkspace: typeof import("./cloudStore").fetchUserWorkspace = (...args) => loadCloud().then(m => m.fetchUserWorkspace(...args));
export const saveCloudActivity: typeof import("./cloudStore").saveCloudActivity = (...args) => loadCloud().then(m => m.saveCloudActivity(...args));
export const saveCloudDayLog: typeof import("./cloudStore").saveCloudDayLog = (...args) => loadCloud().then(m => m.saveCloudDayLog(...args));
export const saveCloudExercise: typeof import("./cloudStore").saveCloudExercise = (...args) => loadCloud().then(m => m.saveCloudExercise(...args));
export const saveCloudPlannerDay: typeof import("./cloudStore").saveCloudPlannerDay = (...args) => loadCloud().then(m => m.saveCloudPlannerDay(...args));
export const saveCloudProfile: typeof import("./cloudStore").saveCloudProfile = (...args) => loadCloud().then(m => m.saveCloudProfile(...args));
export const saveCloudWellness: typeof import("./cloudStore").saveCloudWellness = (...args) => loadCloud().then(m => m.saveCloudWellness(...args));
export const saveCloudYearGoal: typeof import("./cloudStore").saveCloudYearGoal = (...args) => loadCloud().then(m => m.saveCloudYearGoal(...args));
export const saveUserPreferences: typeof import("./cloudStore").saveUserPreferences = (...args) => loadCloud().then(m => m.saveUserPreferences(...args));
export const uploadProfileBundleToCloud: typeof import("./cloudStore").uploadProfileBundleToCloud = (...args) => loadCloud().then(m => m.uploadProfileBundleToCloud(...args));
export const upsertUserAccount: typeof import("./cloudStore").upsertUserAccount = (...args) => loadCloud().then(m => m.upsertUserAccount(...args));
