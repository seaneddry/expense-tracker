import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Screen } from '../components/Screen';
import { Icon } from '../components/Icon';
import { ReviewSheet } from '../components/ReviewSheet';
import { Empty, ErrorNotice, Loading } from '../components/States';
import { useToast } from '../components/Toast';
import { listCategories } from '../api';
import { categorizeTransaction, listNeedsReview } from '../reviewApi';
import { errorMessage, useBump, useQuery } from '../lib/useQuery';
import { rm, shortDate } from '../lib/format';

/**
 * Needs review. Not a tab: opened from the card on Home, or from the "tap to choose a category"
 * notification (which adds ?open=1 so the newest entry's category sheet opens straight away).
 */
export function Review() {
  const [params, setParams] = useSearchParams();
  const toast = useToast();
  const bump = useBump();
  const list = useQuery(() => listNeedsReview(), []);
  const cats = useQuery(listCategories, []);
  const [openId, setOpenId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | undefined>();
  // Read once: whether we arrived from the notification.
  const autoOpen = useRef(params.get('open') === '1');

  const items = list.data ?? [];
  const names = useMemo(() => new Map((cats.data ?? []).map((c) => [c.id, c.name])), [cats.data]);
  const active = useMemo(() => (cats.data ?? []).filter((c) => c.is_active), [cats.data]);

  const index = openId ? items.findIndex((t) => t.id === openId) : -1;
  const current = index >= 0 ? items[index] : null;

  // Arrived from the notification: open the newest entry once it has loaded.
  useEffect(() => {
    if (!autoOpen.current || !list.data) return;
    autoOpen.current = false;
    if (list.data.length > 0) setOpenId(list.data[0].id);
  }, [list.data]);

  // Drop ?open=1 once read, so going back or refreshing doesn't reopen the sheet.
  useEffect(() => {
    if (params.has('open')) setParams({}, { replace: true });
  }, [params, setParams]);

  // The open entry is gone (e.g. categorised on another device): close the sheet.
  useEffect(() => {
    if (openId && list.data && !list.data.some((t) => t.id === openId)) setOpenId(null);
  }, [openId, list.data]);

  async function pick(categoryId: string) {
    if (!current || saving) return;
    const tx = current;
    const nextId = items[index + 1]?.id ?? null; // the entry after this one, if any
    setSaving(true);
    setError(undefined);
    try {
      await categorizeTransaction(tx.id, categoryId);
      toast(`${tx.description} → ${names.get(categoryId) ?? 'saved'}`);
      setOpenId(nextId);
      bump(); // refresh this list, and Home's card the next time it is shown
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  function skip() {
    setError(undefined);
    setOpenId(items[index + 1]?.id ?? null);
  }

  const back = (
    <Link to="/" viewTransition className="nav-button">
      <Icon name="chevron-left" size={22} /> Home
    </Link>
  );
  const loadError = list.error ?? cats.error;

  return (
    <Screen
      title="Needs review"
      sub={items.length > 0 ? `${items.length} waiting for a category` : undefined}
      left={back}
    >
      <main className="page stack">
        {loadError ? (
          <ErrorNotice
            message={loadError}
            onRetry={() => {
              list.reload();
              cats.reload();
            }}
          />
        ) : null}
        {!list.data && !list.error ? <Loading /> : null}

        {list.data && items.length === 0 ? (
          <Empty
            icon="check"
            title="All caught up"
            text="Apple Pay purchases and flagged expenses wait here until they have a category."
            action={
              <Link to="/" className="button button-primary">
                Back to Home
              </Link>
            }
          />
        ) : null}

        {items.length > 0 ? (
          <section className="group">
            <div className="group-header">Tap one to choose a category</div>
            <div className="group-body">
              {items.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className="tx-row"
                  onClick={() => {
                    setError(undefined);
                    setOpenId(t.id);
                  }}
                >
                  <div className="tx-main">
                    <span className="tx-title">{t.description}</span>
                    <span className="tx-sub">
                      {shortDate(t.occurred_on)} · {names.get(t.category_id) ?? 'No category'}
                    </span>
                  </div>
                  <span className="tx-amount num">{rm(t.amount)}</span>
                </button>
              ))}
            </div>
          </section>
        ) : null}
      </main>

      {current ? (
        <ReviewSheet
          tx={current}
          categories={active}
          currentName={names.get(current.category_id)}
          position={index + 1}
          total={items.length}
          saving={saving}
          error={error}
          onPick={(id) => void pick(id)}
          onSkip={skip}
          onClose={() => {
            setError(undefined);
            setOpenId(null);
          }}
        />
      ) : null}
    </Screen>
  );
}
