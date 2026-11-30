import {
  ArrowsOutLineHorizontal,
  CaretLeft,
  CaretRight,
  CornersIn,
  CornersOut,
  DownloadSimple,
  MagnifyingGlass,
  Minus,
  Plus,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import { TextLayer } from 'pdfjs-dist';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Skeleton } from '../services/Skeleton.jsx';
import { loadPdf } from './pdf.js';
import './style.css';

const pluralize = (count, one, few, many) => {
  const lastTwo = count % 100;
  const last = count % 10;
  return lastTwo >= 11 && lastTwo <= 14 ? many : last === 1 ? one : last >= 2 && last <= 4 ? few : many;
};

const ZOOM_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3];
const PAGE_GAP = 16;

function PdfPage({ pdf, number, scale, size, rootRef, query, registerRef }) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const textRef = useRef(null);
  const [near, setNear] = useState(false);
  const [rendered, setRendered] = useState(false);

  useEffect(() => registerRef(number, wrapRef.current), [number, registerRef]);

  // Рендерим страницу, только когда она подъезжает к области просмотра
  useEffect(() => {
    if (near) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), {
      root: rootRef.current,
      rootMargin: '800px 0px',
    });
    io.observe(wrapRef.current);
    return () => io.disconnect();
  }, [near, rootRef]);

  useEffect(() => {
    if (!near) return;
    let cancelled = false;
    let renderTask;
    let textLayer;
    (async () => {
      const page = await pdf.getPage(number);
      if (cancelled) return;
      const viewport = page.getViewport({ scale });
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const canvas = canvasRef.current;
      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      renderTask = page.render({
        canvasContext: canvas.getContext('2d'),
        viewport,
        transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null,
      });
      await renderTask.promise;
      if (cancelled) return;
      // Текстовый слой: выделение, копирование и поиск по тексту документа
      textRef.current.replaceChildren();
      textLayer = new TextLayer({
        textContentSource: page.streamTextContent(),
        container: textRef.current,
        viewport,
      });
      await textLayer.render();
      if (!cancelled) setRendered(true);
    })().catch((err) => {
      if (err?.name !== 'RenderingCancelledException') console.error(err);
    });
    return () => {
      cancelled = true;
      renderTask?.cancel();
      textLayer?.cancel();
    };
  }, [near, pdf, number, scale]);

  // Подсветка найденного текста
  useEffect(() => {
    if (!rendered) return;
    const needle = query.trim().toLowerCase();
    for (const span of textRef.current.querySelectorAll('span')) {
      span.classList.toggle('is-match', !!needle && span.textContent.toLowerCase().includes(needle));
    }
  }, [rendered, query, scale]);

  return (
    <div
      ref={wrapRef}
      className="pdf-page"
      data-page={number}
      style={{ width: size.width * scale, height: size.height * scale, '--total-scale-factor': scale }}
    >
      {!rendered && <Skeleton className="pdf-page__skeleton" width="100%" height="100%" radius="0" />}
      <canvas ref={canvasRef} className="pdf-page__canvas" aria-hidden="true" />
      <div ref={textRef} className="textLayer" />
      <span className="pdf-page__num caption-4">{number}</span>
    </div>
  );
}

export default function PdfViewer({ url, title, fileName }) {
  const shellRef = useRef(null);
  const scrollRef = useRef(null);
  const pageEls = useRef(new Map());
  const [pdf, setPdf] = useState(null);
  const [size, setSize] = useState(null);
  const [error, setError] = useState(null);
  const [zoom, setZoom] = useState(null); // null - по ширине
  const [width, setWidth] = useState(0);
  const [current, setCurrent] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const [fullscreen, setFullscreen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const textCache = useRef(null);

  useEffect(() => {
    let alive = true;
    textCache.current = null;
    loadPdf(url)
      .then(async (doc) => {
        const first = await doc.getPage(1);
        const vp = first.getViewport({ scale: 1 });
        if (!alive) return;
        setSize({ width: vp.width, height: vp.height });
        setPdf(doc);
      })
      .catch((err) => alive && setError(err));
    return () => {
      alive = false;
    };
  }, [url]);

  useEffect(() => {
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(scrollRef.current);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const onFs = () => setFullscreen(document.fullscreenElement === shellRef.current);
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const fitScale = size && width ? Math.max(0.3, Math.min((width - 32) / size.width, 2)) : 1;
  const scale = zoom ?? fitScale;
  const total = pdf?.numPages ?? 0;

  const registerRef = useCallback((n, el) => {
    if (el) pageEls.current.set(n, el);
    else pageEls.current.delete(n);
  }, []);

  // Текущая страница по прокрутке (троттлинг через requestAnimationFrame)
  useEffect(() => {
    const el = scrollRef.current;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const line = el.scrollTop + el.clientHeight * 0.35;
        let n = 1;
        for (const [num, page] of pageEls.current) if (page.offsetTop <= line && num > n) n = num;
        setCurrent(n);
        setPageInput(String(n));
      });
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      el.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  const goTo = useCallback(
    (n) => {
      const target = Math.max(1, Math.min(total, n));
      const el = pageEls.current.get(target);
      if (el) scrollRef.current.scrollTo({ top: el.offsetTop - PAGE_GAP, behavior: 'smooth' });
    },
    [total],
  );

  const zoomBy = (dir) => {
    const next =
      dir > 0 ? ZOOM_STEPS.find((z) => z > scale + 0.01) : [...ZOOM_STEPS].reverse().find((z) => z < scale - 0.01);
    if (next) setZoom(next);
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else shellRef.current.requestFullscreen?.();
  };

  const runSearch = async (e) => {
    e?.preventDefault();
    const needle = query.trim().toLowerCase();
    if (!needle || !pdf) {
      setResults(null);
      return;
    }
    if (!textCache.current) {
      textCache.current = await Promise.all(
        Array.from({ length: pdf.numPages }, (_, i) =>
          pdf
            .getPage(i + 1)
            .then((p) => p.getTextContent())
            .then((tc) => tc.items.map((it) => it.str).join(' ')),
        ),
      );
    }
    const found = [];
    textCache.current.forEach((text, i) => {
      const lower = text.toLowerCase();
      let idx = lower.indexOf(needle);
      while (idx !== -1 && found.length < 50) {
        const from = Math.max(0, idx - 40);
        found.push({
          page: i + 1,
          before: (from > 0 ? '…' : '') + text.slice(from, idx),
          match: text.slice(idx, idx + needle.length),
          after: text.slice(idx + needle.length, idx + needle.length + 60) + '…',
        });
        idx = lower.indexOf(needle, idx + needle.length);
      }
    });
    setResults(found);
    if (found[0]) goTo(found[0].page);
  };

  const pages = useMemo(() => Array.from({ length: total }, (_, i) => i + 1), [total]);

  return (
    <div ref={shellRef} className={`pdf${fullscreen ? ' is-fullscreen' : ''}`}>
      <div className="pdf__toolbar" role="toolbar" aria-label="Управление просмотром документа">
        <div className="pdf__group">
          <button className="icon-btn" onClick={() => goTo(current - 1)} disabled={current <= 1} aria-label="Предыдущая страница">
            <CaretLeft />
          </button>
          <form
            className="pdf__pager caption-1"
            onSubmit={(e) => {
              e.preventDefault();
              goTo(Number(pageInput) || 1);
            }}
          >
            <input
              className="pdf__page-input"
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value.replace(/\D/g, ''))}
              aria-label="Номер страницы"
              inputMode="numeric"
            />
            <span className="muted">из {total || '…'}</span>
          </form>
          <button className="icon-btn" onClick={() => goTo(current + 1)} disabled={current >= total} aria-label="Следующая страница">
            <CaretRight />
          </button>
        </div>

        <div className="pdf__group">
          <button className="icon-btn" onClick={() => zoomBy(-1)} aria-label="Уменьшить">
            <Minus />
          </button>
          <button className="pdf__zoom caption-3" onClick={() => setZoom(null)} title="По ширине">
            {Math.round(scale * 100)}%
          </button>
          <button className="icon-btn" onClick={() => zoomBy(1)} aria-label="Увеличить">
            <Plus />
          </button>
          <button
            className={`icon-btn${zoom === null ? ' is-active' : ''}`}
            onClick={() => setZoom(null)}
            aria-label="По ширине"
            title="По ширине"
          >
            <ArrowsOutLineHorizontal />
          </button>
        </div>

        <div className="pdf__group pdf__group--end">
          <button
            className={`icon-btn${searchOpen ? ' is-active' : ''}`}
            onClick={() => setSearchOpen((v) => !v)}
            aria-expanded={searchOpen}
            aria-label="Поиск по документу"
          >
            <MagnifyingGlass />
          </button>
          <a className="icon-btn" href={url} download={fileName} aria-label="Скачать PDF" title="Скачать PDF">
            <DownloadSimple />
          </a>
          <button className="icon-btn" onClick={toggleFullscreen} aria-label={fullscreen ? 'Выйти из полноэкранного режима' : 'На весь экран'}>
            {fullscreen ? <CornersIn /> : <CornersOut />}
          </button>
        </div>
      </div>

      {searchOpen && (
        <div className="pdf__search">
          <form onSubmit={runSearch} className="pdf__search-form">
            <MagnifyingGlass size={18} />
            <input
              autoFocus
              type="search"
              className="body-6"
              placeholder="Найти в документе"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (!e.target.value) setResults(null);
              }}
              aria-label="Текст для поиска"
            />
            <button className="public-button">Найти</button>
            <button
              type="button"
              className="icon-btn"
              aria-label="Закрыть поиск"
              onClick={() => {
                setSearchOpen(false);
                setQuery('');
                setResults(null);
              }}
            >
              <X size={16} />
            </button>
          </form>
          {results && (
            <div className="pdf__results">
              <p className="caption-3 muted">
                {results.length
                  ? `${results.length} ${pluralize(results.length, 'совпадение', 'совпадения', 'совпадений')}`
                  : 'Ничего не найдено'}
              </p>
              {results.map((r, i) => (
                <button key={i} className="pdf__result caption-2" onClick={() => goTo(r.page)}>
                  <span className="pdf__result-page caption-3">стр. {r.page}</span>
                  <span>
                    {r.before}
                    <mark>{r.match}</mark>
                    {r.after}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div ref={scrollRef} className="pdf__scroll" tabIndex={0} aria-label={`Документ: ${title}`}>
        {error ? (
          <div className="pdf__error">
            <WarningCircle size={40} />
            <p className="title-2">Не удалось открыть документ</p>
            <p className="body-6 muted">Файл недоступен или повреждён. Попробуйте скачать его напрямую.</p>
            <a className="public-button public-button--ghost" href={url} download={fileName}>
              Скачать PDF
            </a>
          </div>
        ) : !pdf || !size ? (
          <div className="pdf__pages">
            <Skeleton className="pdf-page" width={Math.min(width - 32, 760) || 600} height={((Math.min(width - 32, 760) || 600) * 297) / 210} radius="0" />
          </div>
        ) : (
          <div className="pdf__pages">
            {pages.map((n) => (
              <PdfPage
                key={n}
                pdf={pdf}
                number={n}
                scale={scale}
                size={size}
                rootRef={scrollRef}
                query={query}
                registerRef={registerRef}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
