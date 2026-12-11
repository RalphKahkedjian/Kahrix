// Appliances the user can check. Watts are typical running power.
// Durations are multiples of the 15-minute simulation step.

export interface Appliance {
  id: string;
  name: string;
  watts: number;
  durationMin: number;
}

export const appliances: Appliance[] = [
  { id: 'water-heater', name: 'Water heater', watts: 2000, durationMin: 60 },
  { id: 'washing-machine', name: 'Washing machine', watts: 800, durationMin: 90 },
  { id: 'air-conditioner', name: 'Air conditioner', watts: 1200, durationMin: 120 },
  { id: 'iron', name: 'Iron', watts: 1200, durationMin: 30 },
  { id: 'kettle', name: 'Kettle', watts: 2200, durationMin: 15 },
  { id: 'microwave', name: 'Microwave', watts: 1000, durationMin: 15 },
];
