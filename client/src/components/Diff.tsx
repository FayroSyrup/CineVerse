import { show } from '@/lib/format';

type Values = Record<string, unknown> | null | undefined;

// Shows the values before and after a change. Changed fields are highlighted.
export default function Diff({ oldValues, newValues, onlyChanged = false }: {
  oldValues: Values;
  newValues: Values;
  onlyChanged?: boolean;
}) {
  const keys = Array.from(new Set([...Object.keys(oldValues ?? {}), ...Object.keys(newValues ?? {})]));
  const rows = keys
    .map((key) => {
      const before = oldValues?.[key];
      const after = newValues?.[key];
      return { key, before, after, changed: show(before) !== show(after) };
    })
    .filter((r) => !onlyChanged || r.changed);

  if (rows.length === 0) return <p className="muted">No values to show.</p>;

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr><th>Field</th><th>Before</th><th>After</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className={r.changed ? 'changed' : ''}>
              <td>{r.key}</td>
              <td>{oldValues ? show(r.before) : ''}</td>
              <td>{newValues ? show(r.after) : ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}