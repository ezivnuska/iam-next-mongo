'use client';

import { useState, useEffect } from 'react';

export function usePokerBalance() {
  const [chipCount, setChipCount] = useState<number | null>(null);

  useEffect(() => {
    fetch('/api/poker/balance')
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data?.chipCount !== undefined) setChipCount(data.chipCount); })
      .catch(() => {});
  }, []);

  return chipCount;
}
