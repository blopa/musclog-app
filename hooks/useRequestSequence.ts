import { useState } from 'react';

import { createGeneration } from '@/utils/generation';

export class StaleRequestError extends Error {
  constructor() {
    super('Request superseded');
    this.name = 'StaleRequestError';
  }
}

export function isStaleRequest(error: unknown): boolean {
  return error instanceof StaleRequestError;
}

export type RequestTicket = {
  isCurrent: () => boolean;
  check: () => void;
  ensure: <T>(value: T) => T;
  done: () => void;
};

export type RequestSequence = {
  offset: () => number;
  setOffset: (offset: number) => void;
  startInitial: () => RequestTicket;
  startMore: () => RequestTicket | null;
  cancel: () => void;
};

export function createRequestSequence(): RequestSequence {
  const generation = createGeneration();
  let initialInFlight = false;
  let moreInFlight = false;
  let offset = 0;

  const ticketFor = (kind: 'initial' | 'more', issued: number): RequestTicket => {
    const isCurrent = () => generation.isCurrent(issued);
    const check = () => {
      if (!isCurrent()) {
        throw new StaleRequestError();
      }
    };

    return {
      isCurrent,
      check,
      ensure: (value) => {
        check();
        return value;
      },
      done: () => {
        if (!isCurrent()) {
          return;
        }

        if (kind === 'initial') {
          initialInFlight = false;
        } else {
          moreInFlight = false;
        }
      },
    };
  };

  return {
    offset: () => offset,
    setOffset: (next) => {
      offset = next;
    },
    startInitial: () => {
      const issued = generation.begin();
      initialInFlight = true;
      moreInFlight = false;
      offset = 0;
      return ticketFor('initial', issued);
    },
    startMore: () => {
      if (initialInFlight || moreInFlight) {
        return null;
      }

      moreInFlight = true;
      return ticketFor('more', generation.current());
    },
    cancel: () => {
      generation.invalidate();
      initialInFlight = false;
      moreInFlight = false;
    },
  };
}

export function useRequestSequence(): RequestSequence {
  const [sequence] = useState(createRequestSequence);
  return sequence;
}
