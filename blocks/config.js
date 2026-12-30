// Block world settings. Sizes and prices match the sample data of the main project.
export default {
  brand: 'NC Skyline Blocks',
  whatsapp: '',              // country code + number, digits only
  floors: 14, startFloor: 9,
  home: { carpet: 1830, balcony: 440, priceFrom: 2.9, pricePerFloor: .08 },
  sold: [[2, 'A'], [4, 'B'], [7, 'A'], [7, 'B'], [10, 'A'], [12, 'B']],
  // stand: where you arrive, face: what you look at. Blocks: [across, up, depth from the glass]
  rooms: [
    { id: 'living', name: 'Living room', area: 440, stand: [14, 1, 2], face: [20, 2, 5], pin: [17, 2, 4] },
    { id: 'kitchen', name: 'Kitchen & dining', short: 'Kitchen', area: 360, stand: [13, 1, 8], face: [19, 2, 13], pin: [18, 2, 10] },
    { id: 'primary', name: 'Primary bedroom', short: 'Primary', area: 335, stand: [5, 1, 7], face: [0, 2, 3], pin: [2, 2, 4] },
    { id: 'bath', name: 'Primary bath', short: 'Bath', area: 170, stand: [4, 1, 10], face: [1, 2, 13], pin: [2, 2, 12] },
    { id: 'bed2', name: 'Bedroom 2', area: 240, stand: [10, 1, 5], face: [7, 2, 2], pin: [9, 2, 3] },
    { id: 'foyer', name: 'Foyer & pooja', short: 'Foyer', area: 120, stand: [12, 1, 9], face: [10, 2, 12], pin: [11, 2, 12] },
    { id: 'balcony', name: 'Balcony', area: 440, stand: [11, 1, -2], face: [18, 1.4, -4], pin: [15, 2, -2] },
  ],
};
