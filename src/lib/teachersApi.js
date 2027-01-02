import { supabase } from './supabase.js';

async function call(name, args) {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return data;
}
export const listTeachers = () => call('admin_list_teachers');
export const getSettings = () => call('admin_get_settings');
export const setGlobalLimit = (n) => call('admin_set_private_lesson_limit', { p_limit: n });
export const addTeacher = (email) => call('admin_add_teacher', { p_email: email });
export const removeTeacher = (id) => call('admin_remove_teacher', { p_user: id });
export const setDefault = (id) => call('admin_set_default_teacher', { p_user: id });
export const setLimits = (id, students, grades, lessons) =>
  call('admin_set_teacher_limits', { p_user: id, p_max_students: students, p_grades: grades, p_lesson_limit: lessons });
