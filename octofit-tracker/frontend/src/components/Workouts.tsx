import { getJson } from '../api/client.js';
import { CapabilityCard } from './CapabilityCard.js';

export default function Workouts() {
  return (
    <CapabilityCard
      title="Workout suggestions"
      description="Recommend workouts from activity patterns."
      loadItems={() => getJson<unknown>(`/api/workouts/suggestions/${encodeURIComponent('mona@example.com')}`)}
      itemsKey="suggestions"
      emptyMessage="No workout suggestions yet."
      renderItem={(workout) => (
        <>
          <strong>{String(workout.title)}</strong> · {String(workout.focus)}
          {workout.minutes !== undefined ? ` · ${String(workout.minutes)} min` : ''}
          {workout.reason !== undefined ? ` · ${String(workout.reason)}` : ''}
        </>
      )}
    />
  );
}
