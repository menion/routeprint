import { useState } from 'preact/hooks';
import { useTranslations } from '../i18n';

interface Props {
  locale: string;
  /** Link to the shown result, without the host. */
  link: string;
}

/** Shares the link to the result: the system's share menu on touch devices, else a copy. */
export default function Share({ locale, link }: Props) {
  const { t } = useTranslations(locale);
  /** Belongs to one link, so it is gone when the trip changes. */
  const [message, setMessage] = useState({ link, text: '' });

  async function share(): Promise<void> {
    const url = location.origin + link;
    setMessage({ link, text: '' });
    if ('share' in navigator && matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title: document.title, url });
        return;
      } catch (error) {
        // Closing the menu or a second tap while it opens is no reason to copy.
        if (error instanceof DOMException && ['AbortError', 'InvalidStateError'].includes(error.name)) {
          return;
        }
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setMessage({ link, text: t('share.copied') });
    } catch {
      setMessage({ link, text: t('share.failed') });
    }
  }

  return (
    <div class="rp-share">
      <button class="rp-btn" type="button" onClick={() => void share()}>{t('share.button')}</button>
      <span role="status">{message.link === link ? message.text : ''}</span>
    </div>
  );
}
