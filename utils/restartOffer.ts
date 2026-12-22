export type RestartSlot = 'comeback' | 'freshStart';

export type RestartSlotInput = {
  comebackAllowed: boolean;
  comebackRunning: boolean;
  freshStartVisible: boolean;
};

export function pickRestartSlot(input: RestartSlotInput): RestartSlot | null {
  if (input.freshStartVisible && !input.comebackRunning) {
    return 'freshStart';
  }

  return input.comebackAllowed ? 'comeback' : null;
}
