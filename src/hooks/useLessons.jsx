import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { validateCatalog } from '../lib/catalog.js';

const Ctx = createContext(null);

// اللوحة تحتاج قائمة الصفوف والكتب فقط. لا تنزّل محتوى الدروس ولا تخزّنه.
export function LessonsProvider({ children }) {
  const [catalog, setCatalog] = useState({ grades: [], books: [] });
  const reload = useCallback(async () => {
    const { data, error } = await supabase.rpc('get_catalog');
    const c = !error && validateCatalog(data);
    if (c) setCatalog(c);
  }, []);
  useEffect(() => {
    try {
      // ما خزّنته النسخ السابقة
      Object.keys(localStorage)
        .filter((k) => k.startsWith('kalima:v2:'))
        .forEach((k) => localStorage.removeItem(k));
    } catch {}
    reload();
  }, [reload]);
  const value = useMemo(() => ({ catalog, grades: catalog.grades, reload }), [catalog, reload]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useLessons = () => useContext(Ctx);
