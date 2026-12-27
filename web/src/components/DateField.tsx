import { FIRST_DATE, LAST_DATE } from '../flights';

interface Props {
  id: string;
  label: string;
  value: string;
  min?: string;
  onChange: (date: string) => void;
}

/** The date of a flight; the browser checks it when its form is submitted. */
export default function DateField({ id, label, value, min = FIRST_DATE, onChange }: Props) {
  return (
    <div class="rp-field">
      <label for={id}>{label}</label>
      <input
        id={id}
        class="rp-input"
        type="date"
        required
        min={min}
        max={LAST_DATE}
        value={value}
        onInput={(event) => onChange(event.currentTarget.value)}
      />
    </div>
  );
}
