import { inputClass } from '../scheduler/ui';

/** True when every word in the query appears in one of the fields (case-insensitive). */
export function matchesSearch(query: string, ...fields: string[]): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const text = fields.join(' ').toLowerCase();
  return words.every((word) => text.includes(word));
}

type Props = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** How many items match, and how many there are in total. */
  resultCount: number;
  totalCount: number;
};

export default function SearchBox({
  id,
  label,
  value,
  onChange,
  resultCount,
  totalCount,
}: Props) {
  const searching = value.trim() !== '';
  return (
    <div role="search">
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      <input
        id={id}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Name or dose"
        autoComplete="off"
        className={inputClass}
      />
      {/* Screen readers hear the result count as it changes. */}
      <p aria-live="polite" className="mt-1 min-h-5 text-sm text-slate-700">
        {searching && `Showing ${resultCount} of ${totalCount}`}
      </p>
    </div>
  );
}
