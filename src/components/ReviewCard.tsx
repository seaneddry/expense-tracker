import { Link } from 'react-router-dom';
import { Icon } from './Icon';
import { countNeedsReview } from '../api';
import { listNeedsReview } from '../reviewApi';
import { useQuery } from '../lib/useQuery';
import { rm } from '../lib/format';
import '../review.css';

/**
 * One-line card at the top of Home: entries waiting for a category (Apple Pay taps and flagged rows).
 * Opens the Needs review screen. Shows nothing when there is nothing to review, and stays quiet while
 * loading or if it fails, so the dashboard is never affected.
 */
export function ReviewCard() {
  const count = useQuery(countNeedsReview, []);
  const latest = useQuery(() => listNeedsReview(1), []);
  const n = count.data ?? 0;
  if (n === 0) return null;

  const first = latest.data?.[0];
  const sub = first ? `${first.description} · ${rm(first.amount)}${n > 1 ? ` and ${n - 1} more` : ''}` : 'Tap to choose a category';

  return (
    <div className="group-body">
      <Link to="/review" viewTransition className="row review-card">
        <span className="row-icon">
          <Icon name="tag" size={18} />
        </span>
        <span className="row-label">
          <strong>{n === 1 ? '1 entry needs review' : `${n} entries need review`}</strong>
          <span className="row-sub">{sub}</span>
        </span>
        <Icon name="chevron-right" size={18} />
      </Link>
    </div>
  );
}
