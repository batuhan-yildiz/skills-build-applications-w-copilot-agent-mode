import { useEffect, useState, type ReactNode } from 'react';
import { getJson } from '../api/client.js';

type ApiRecord = Record<string, unknown>;
type Props = {
  title: string;
  description: string;
  endpoint: string;
  itemsKey: string;
  emptyMessage: string;
  renderItem: (item: ApiRecord) => ReactNode;
};

function isRecord(value: unknown): value is ApiRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function CapabilityCard({ title, description, endpoint, itemsKey, emptyMessage, renderItem }: Props) {
  const [items, setItems] = useState<ApiRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    void getJson<unknown>(endpoint)
      .then((response) => {
        if (!isRecord(response) || !Array.isArray(response[itemsKey]) || !response[itemsKey].every(isRecord)) {
          throw new Error('The server returned an invalid response.');
        }
        setItems(response[itemsKey]);
      })
      .catch((cause: unknown) => {
        setError(cause instanceof Error ? cause.message : 'Unknown error');
      })
      .finally(() => setLoading(false));
  }, [endpoint, itemsKey]);

  return (
    <section className="card h-100">
      <div className="card-body">
        <h2 className="h4">{title}</h2>
        <p>{description}</p>
        {loading ? <p role="status">Loading {title.toLowerCase()}...</p> : null}
        {!loading && error ? <p role="alert">Unable to load {title.toLowerCase()}: {error}</p> : null}
        {!loading && !error && items.length === 0 ? <p>{emptyMessage}</p> : null}
        {!loading && !error && items.length > 0 ? (
          <ul className="list-group">
            {items.map((item, index) => (
              <li className="list-group-item" key={String(item._id ?? index)}>{renderItem(item)}</li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
