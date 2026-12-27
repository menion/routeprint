import { findSource, sourceUrl } from '../sources';

interface Props {
  locale: string;
  ids: string[];
}

/** Short names of the sources behind a value, each linking to its entry on the Sources page. */
export default function SourceLinks({ locale, ids }: Props) {
  return (
    <span class="rp-sources">
      {[...new Set(ids)].map((id) => (
        <a key={id} href={sourceUrl(locale, id)} lang="en">{findSource(id)['title-short']}</a>
      ))}
    </span>
  );
}
