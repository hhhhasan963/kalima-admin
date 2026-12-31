// فحص كتالوج الصفوف والكتب القادم من الخادم
const isStr = (x) => typeof x === 'string' && x.length > 0;
export function validateCatalog(raw) {
  const ACCESS = ['open', 'members', 'closed'];
  // قفل الصف: open للجميع · members للمسجّلين فقط · closed «قريباً» (وأي قيمة غير معروفة تُعامل كـ closed)
  const grades = (raw && Array.isArray(raw.grades) ? raw.grades : []).filter(
    (g) => g && isStr(g.id) && isStr(g.title)
  ).map((g) => {
    const access = ACCESS.includes(g.access) ? g.access : 'closed';
    return { ...g, access, available: access !== 'closed', order: Number.isFinite(g.order) ? g.order : 0 };
  });
  const books = (raw && Array.isArray(raw.books) ? raw.books : []).filter(
    (b) => b && isStr(b.id) && isStr(b.grade) && isStr(b.code) && isStr(b.title)
  ).map((b) => ({ ...b, titleAr: b.titleAr || b.title, subtitle: b.subtitle || '', listTitle: b.listTitle || 'الدروس', order: Number.isFinite(b.order) ? b.order : 0 }));
  grades.sort((a, b) => a.order - b.order);
  books.sort((a, b) => a.order - b.order);
  return grades.length ? { grades, books } : null;
}
