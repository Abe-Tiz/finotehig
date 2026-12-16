export function ValuesGrid({ values = [] }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {values.map((v) => (
        <div key={v} className="card card-body text-center">
          <div className="font-semibold text-navy-900">{v}</div>
        </div>
      ))}
    </div>
  );
}