import { useState } from 'react';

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
  let generation = 0;
  let initialInFlight = false;
  let moreInFlight = false;
  let offset = 0;

  const ticketFor = (kind: 'initial' | 'more'): RequestTicket => {
    const issued = generation;
    const isCurrent = () => issued === generation;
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
      generation += 1;
      initialInFlight = true;
      moreInFlight = false;
      offset = 0;
      return ticketFor('initial');
    },
    startMore: () => {
      if (initialInFlight || moreInFlight) {
        return null;
      }

      moreInFlight = true;
      return ticketFor('more');
    },
    cancel: () => {
      generation += 1;
      initialInFlight = false;
      moreInFlight = false;
    },
  };
}

export function useRequestSequence(): RequestSequence {
  const [sequence] = useState(createRequestSequence);
  return sequence;
}
