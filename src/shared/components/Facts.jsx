/**
 * Label/value table on a detail screen. `rows: [[label, value], …]`; rows with
 * no value are left out, and nothing renders when all are empty.
 */
export default function Facts({ rows }) {
  const shown = rows.filter(([, value]) => value != null && value !== "");
  if (!shown.length) return null;
  return (
    <dl className="facts">
      {shown.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
