// A small coloured label, for example INSERT, UPDATE, DELETE or CASCADE.
export function Badge({ text }: { text: string }) {
  return <span className={`badge ${text.toLowerCase()}`}>{text}</span>;
}