// Made-up example data for the Today page. Never put real patient data here.

export type TodayMedicine = {
  id: string;
  name: string;
  dose: string;
  time: string; // "HH:MM", 24-hour
  taken: boolean;
};

export const mockMedicines: TodayMedicine[] = [
  { id: 'm1', name: 'Vitamin D', dose: '1 tablet', time: '08:00', taken: true },
  {
    id: 'm2',
    name: 'Example Med A',
    dose: '5 ml',
    time: '13:00',
    taken: false,
  },
  {
    id: 'm3',
    name: 'Fish oil',
    dose: '2 capsules',
    time: '09:30',
    taken: false,
  },
  {
    id: 'm4',
    name: 'Example Med B',
    dose: '1 tablet',
    time: '21:00',
    taken: false,
  },
];
