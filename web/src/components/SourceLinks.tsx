import bibliography from '../../../sources/bibliography.json';

/** Short names of the sources behind a value, each linking to the source itself. */
export default function SourceLinks({ ids }: { ids: string[] }) {
  const sources = [...new Set(ids)].map((id) => bibliography.find((entry) => entry.id === id)!);
  return (
    <span class="rp-sources">
      {sources.map((source) => (
        <a key={source.id} href={source.URL}>{source['title-short']}</a>
      ))}
    </span>
  );
}
