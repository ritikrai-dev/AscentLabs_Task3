export const events = [
  {
    id: 'aurora', title: 'Aurora Fest 2026', category: 'CULTURE', date: 'NOV 28', time: '6:30 PM',
    venue: 'Central Amphitheatre', price: 499, capacity: 1200, registered: 846,
    description: 'One campus. One night. A little bit of everything. Join us for a celebration of music, art and the people who make our campus feel like home.',
    palette: 'aurora', initials: 'AF', featured: true,
  },
  {
    id: 'build-day', title: 'Build Day: Make it real', category: 'TECH', date: 'DEC 04', time: '10:00 AM',
    venue: 'Innovation Hub · Block C', price: 0, capacity: 180, registered: 112,
    description: 'A full day to learn by making. Find a team, bring a half-formed idea and leave with a working prototype.',
    palette: 'build', initials: 'BD', featured: false,
  },
  {
    id: 'open-mic', title: 'After Hours Open Mic', category: 'COMMUNITY', date: 'DEC 08', time: '7:00 PM',
    venue: 'The Courtyard', price: 149, capacity: 120, registered: 94,
    description: 'Songs, stories, jokes and everything in between. The mic is yours for five minutes.',
    palette: 'mic', initials: 'AM', featured: false,
  },
];

export const registrations = [
  { name: 'Aarav Mehta', email: 'aarav.m@campus.edu', event: 'Aurora Fest 2026', status: 'Confirmed', initials: 'AM', color: 'peach' },
  { name: 'Zoya Khan', email: 'zoya.k@campus.edu', event: 'Build Day: Make it real', status: 'Confirmed', initials: 'ZK', color: 'lavender' },
  { name: 'Ishaan Rao', email: 'ishaan.r@campus.edu', event: 'Aurora Fest 2026', status: 'Pending', initials: 'IR', color: 'mint' },
  { name: 'Mira Shah', email: 'mira.s@campus.edu', event: 'After Hours Open Mic', status: 'Confirmed', initials: 'MS', color: 'blue' },
  { name: 'Kabir Das', email: 'kabir.d@campus.edu', event: 'Aurora Fest 2026', status: 'Refunded', initials: 'KD', color: 'lemon' },
  { name: 'Anya Bose', email: 'anya.b@campus.edu', event: 'Build Day: Make it real', status: 'Confirmed', initials: 'AB', color: 'pink' },
];

export const money = (amount) => amount === 0 ? 'Free' : `₹${amount.toLocaleString('en-IN')}`;
