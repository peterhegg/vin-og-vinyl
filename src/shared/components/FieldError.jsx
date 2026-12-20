/** Error line under a form field; its id matches `errorProps(errors, field)`. */
export default function FieldError({ errors, field }) {
  if (!errors[field]) return null;
  return (
    <p id={`${field}-error`} className="error-text" style={{ margin: 0 }}>
      {errors[field]}
    </p>
  );
}
