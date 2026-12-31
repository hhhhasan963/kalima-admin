import { createContext, useCallback, useContext, useState } from 'react';
import { readJSON, writeJSON } from '../lib/storage.js';

// إعدادات الواجهة على هذا الجهاز فقط (المظهر، الاسم، عرض الشريط الجانبي)
const KEY = 'u1s';
const Ctx = createContext(null);

export function StoreProvider({ children }) {
  const [S, setS] = useState(() => readJSON(KEY, {}));
  const patch = useCallback((p) => {
    setS((old) => {
      const next = { ...old, ...p };
      writeJSON(KEY, next);
      return next;
    });
  }, []);
  return <Ctx.Provider value={{ S, patch }}>{children}</Ctx.Provider>;
}

export const useStore = () => useContext(Ctx);
