/** A rating as a number in a thin frame. Renders nothing when there is none. */
export default function Rating({ value, max = 10 }) {
  if (value == null) return null;
  return (
    <span className="rating" role="img" aria-label={`Vurdering ${value} av ${max}`}>
      {value}
    </span>
  );
}
