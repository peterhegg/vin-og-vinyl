/** The headline numbers, three across, framed like the strip on a detail screen. */
export default function Figures({ items }) {
  return (
    <dl className="stats figures">
      {items.map(({ label, value }) => (
        <div className="stat" key={label}>
          <dt className="t-small soft">{label}</dt>
          <dd className="t-num">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
