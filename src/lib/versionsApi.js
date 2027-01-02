import { supabase } from './supabase.js';
import { linksObject } from './versionsView.js';

// دوال المعلمين لإدارة الإصدارات (supabase/app-versions-v2.sql)
async function call(name, args) {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return data;
}
export const listVersions = () => call('teacher_app_versions');
export const saveVersion = (form) =>
  call('teacher_save_app_version', { p_name: form.name.trim(), p_links: linksObject(form.links), p_notes: form.notes.trim() });
// الحجب فقط (p_mandatory يبقى فارغاً حتى لا يضبط الطرفين معاً)
export const setAllowed = (code, allowed) => call('teacher_set_app_flags', { p_code: code, p_allowed: allowed, p_mandatory: null });
// null يُبقي القيمة
export const setMandatory = (code, { students = null, teachers = null }) =>
  call('admin_set_version_mandatory', { p_code: code, p_students: students, p_teachers: teachers });
export const deleteVersion = (code) => call('teacher_delete_app_version', { p_code: code });
export const versionStats = () => call('admin_version_stats');
