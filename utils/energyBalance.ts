export type EnergyDirection = 'deficit' | 'surplus' | 'even';

export type EnergyBalance = {
  balance: number;
  burned: number;
  eaten: number;
  direction: EnergyDirection;
};

export function computeEnergyBalance({
  burnedKcal,
  consumedKcal,
}: {
  burnedKcal: number;
  consumedKcal: number;
}): EnergyBalance {
  let direction: EnergyDirection = 'even';
  if (burnedKcal > consumedKcal) {
    direction = 'deficit';
  } else if (burnedKcal < consumedKcal) {
    direction = 'surplus';
  }

  return {
    balance: Math.abs(burnedKcal - consumedKcal),
    burned: burnedKcal,
    direction,
    eaten: consumedKcal,
  };
}
