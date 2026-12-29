import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { LatLon } from '@routeprint/engine';
import { download } from '../download';
import { withTimeLimit } from '../fetchJson';
import { useTranslations } from '../i18n';
import { loadMap } from '../map/load';
import type { PictureTexts } from '../picture';

interface Props {
  locale: string;
  /** Link to the shown result, without the host. */
  link: string;
  /** Codes in travel order, the way there only. */
  codes: string[];
  airports: Record<string, LatLon>;
  texts: PictureTexts;
}

interface Picture {
  file: File;
  url: string;
}

/** Whether to use the share menu of the system: on touch devices whose browser can send this. */
function canSend(data: ShareData): boolean {
  return matchMedia('(pointer: coarse)').matches && 'share' in navigator
    && (!data.files || Boolean(navigator.canShare?.(data)));
}

/** Runs the share menu of the system; false when it is not there or does not work. */
async function openShareMenu(data: ShareData): Promise<boolean> {
  if (!canSend(data)) {
    return false;
  }
  try {
    await navigator.share(data);
    return true;
  } catch (error) {
    // Closing the menu or a second tap while it opens is no reason for something else.
    return error instanceof DOMException && ['AbortError', 'InvalidStateError'].includes(error.name);
  }
}

/** Shares a result as a picture or as a link: in the share menu of the system, else as a file or a copy. */
export default function Share({ locale, link, codes, airports, texts }: Props) {
  const { t } = useTranslations(locale);
  const dialog = useRef<HTMLDialogElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [picture, setPicture] = useState<Picture>();
  const [hasFailed, setHasFailed] = useState(false);
  /** Belongs to one link: a copy that finishes after the trip changed shows nothing. */
  const [message, setMessage] = useState({ link, text: '' });

  // Coming back to the same link must not repeat the message.
  useLayoutEffect(() => setMessage({ link, text: '' }), [link, isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    let isCurrent = true;
    let url: string | undefined;
    setHasFailed(false);
    withTimeLimit(Promise.all([loadMap(), import('../picture')]))
      .then(([{ code, outlines }, { drawPicture }]) => {
        return drawPicture(texts, code.drawRoute(outlines, codes.map((airport) => airports[airport]!)), codes);
      })
      .then((blob) => {
        if (isCurrent) {
          url = URL.createObjectURL(blob);
          setPicture({ file: new File([blob], `routeprint-${codes.join('-')}.png`, { type: 'image/png' }), url });
        }
      })
      .catch(() => isCurrent && setHasFailed(true));
    return () => {
      isCurrent = false;
      setPicture(undefined);
      if (url) {
        URL.revokeObjectURL(url);
      }
    };
    // The names of the cities can come after the window is open.
  }, [isOpen, link, texts.route]);

  const address = (): string => location.origin + link;

  async function sharePicture({ file }: Picture): Promise<void> {
    setMessage({ link, text: '' });
    if (!await openShareMenu({ files: [file], text: address() })) {
      download(file, file.name);
    }
  }

  async function shareLink(): Promise<void> {
    setMessage({ link, text: '' });
    if (await openShareMenu({ title: document.title, url: address() })) {
      return;
    }
    try {
      await navigator.clipboard.writeText(address());
      setMessage({ link, text: t('share.copied') });
    } catch {
      setMessage({ link, text: t('share.failed') });
    }
  }

  return (
    <>
      <button
        class="rp-btn"
        type="button"
        onClick={() => {
          setIsOpen(true);
          dialog.current!.showModal();
        }}
      >
        {t('share.button')}
      </button>
      <dialog ref={dialog} class="rp-dialog" aria-labelledby="share-title" onClose={() => setIsOpen(false)}>
        <div class="rp-dialog-head">
          <h2 id="share-title">{t('share.title')}</h2>
          <button class="rp-icon-btn" type="button" aria-label={t('share.close')} onClick={() => dialog.current!.close()}>×</button>
        </div>
        <div class="rp-picture">
          {picture
            ? <img src={picture.url} width="1080" height="1350" alt={t('share.alt', { ...texts })} />
            : <p role="status">{t(hasFailed ? 'share.noPicture' : 'share.drawing')}</p>}
        </div>
        <div class="rp-share">
          <span role="status">{message.link === link ? message.text : ''}</span>
          <button class="rp-btn rp-btn-ghost" type="button" onClick={() => void shareLink()}>
            {t(isOpen && canSend({}) ? 'share.sendLink' : 'share.copyLink')}
          </button>
          <button class="rp-btn" type="button" disabled={!picture} onClick={() => void sharePicture(picture!)}>
            {t(picture && canSend({ files: [picture.file] }) ? 'share.sendPicture' : 'share.savePicture')}
          </button>
        </div>
      </dialog>
    </>
  );
}
