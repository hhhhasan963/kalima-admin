import { createContext, useCallback, useContext, useRef, useState } from 'react';

// رسائل قصيرة أسفل الشاشة
const FxContext = createContext(null);

export function FxProvider({ children }) {
  const [items, setItems] = useState([]);
  const idRef = useRef(0);
  const toast = useCallback((text, ms = 2000) => {
    const id = ++idRef.current;
    setItems((a) => [...a, { id, text }]);
    setTimeout(() => setItems((a) => a.filter((x) => x.id !== id)), ms);
  }, []);
  return (
    <FxContext.Provider value={{ toast }}>
      {children}
      {items.map((it) => (
        <div key={it.id} className="toast">{it.text}</div>
      ))}
    </FxContext.Provider>
  );
}

export const useFx = () => useContext(FxContext);
