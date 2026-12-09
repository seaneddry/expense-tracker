import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from './Icon';
import { rm, shortDate } from '../lib/format';
import type { Category, Transaction } from '../types';
import '../review.css';

interface ReviewSheetProps {
  tx: Transaction;
  /** Active categories, already in display order. */
  categories: Category[];
  /** Name of the category the entry has now. */
  currentName: string | undefined;
  /** 1-based place in the list, and how many are waiting. */
  position: number;
  total: number;
  saving: boolean;
  error?: string;
  onPick: (categoryId: string) => void;
  onSkip: () => void;
  onClose: () => void;
}

/**
 * Bottom sheet for giving one entry a category. One tap on a category saves it, clears the review flag
 * and moves on to the next entry.
 */
export function ReviewSheet({
  tx,
  categories,
  currentName,
  position,
  total,
  saving,
  error,
  onPick,
  onSkip,
  onClose,
}: ReviewSheetProps) {
  const body = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  // A new entry starts at the top of the category list.
  useEffect(() => {
    body.current?.scrollTo({ top: 0 });
  }, [tx.id]);

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section
        className="review-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={`Choose a category for ${tx.description}`}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="review-head">
          <div className="review-grab" aria-hidden="true" />
          <div className="review-head-row">
            <div className="review-title">
              <strong>{tx.description}</strong>
              <span className="review-meta">
                {shortDate(tx.occurred_on)} · <span className="num">{rm(tx.amount)}</span>
                {total > 1 ? ` · ${position} of ${total}` : ''}
              </span>
            </div>
            <button type="button" className="icon-button" aria-label="Close" onClick={onClose}>
              <Icon name="x" size={20} />
            </button>
          </div>
        </header>

        <div className="review-body" ref={body}>
          <p className="review-hint">
            Now in <strong>{currentName ?? 'no category'}</strong>. Tap a category to save it.
          </p>
          <div className="chips" role="group" aria-label="Categories">
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`chip review-chip ${c.id === tx.category_id ? 'chip-on' : ''}`}
                disabled={saving}
                onClick={() => onPick(c.id)}
              >
                {c.name}
              </button>
            ))}
          </div>
          {error ? (
            <div className="notice notice-error" role="alert">
              {error}
            </div>
          ) : null}
        </div>

        <footer className="review-foot">
          <Link to={`/edit/${tx.id}`} viewTransition className="button button-secondary button-small">
            Edit details
          </Link>
          <button type="button" className="button button-quiet button-small" disabled={saving} onClick={onSkip}>
            {total > 1 && position < total ? 'Skip' : 'Not now'}
          </button>
        </footer>
      </section>
    </div>
  );
}
