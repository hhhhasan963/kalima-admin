export default function Badges({ ver }) {
  return (
  <>
    {ver.mandatory_students && <span className="nf-st failed">إجباري للطلاب</span>}
    {ver.mandatory_teachers && <span className="nf-st failed">إجباري للمعلمين</span>}
    {!ver.allowed && <span className="nf-st failed">محجوب</span>}
  </>
  );
}
