import { type Model } from '@nozbe/watermelondb';
import { ProgressIndicator } from 'platework/src/components/ProgressIndicator';
import { type ReactNode, useEffect, useState } from 'react';
import { Text } from 'react-native';

import { database } from '@/database/database-instance';

// Used only with the catalogue's in-memory adapter and seeded record IDs.
export function ModalRecord<T extends Model>({
  table,
  id,
  children,
}: {
  table: string;
  id: string;
  children: (record: T) => ReactNode;
}) {
  const [record, setRecord] = useState<T | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    database
      .get<T>(table)
      .find(id)
      .then(
        (value) => {
          if (active) {
            setRecord(value);
          }
        },
        () => {
          if (active) {
            setError(true);
          }
        }
      );
    return () => {
      active = false;
    };
  }, [table, id]);
  if (error) {
    return <Text className="text-text-secondary">The synthetic record is unavailable: {id}</Text>;
  }

  return record ? children(record) : <ProgressIndicator message="Loading synthetic record…" />;
}
