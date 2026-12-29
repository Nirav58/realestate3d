// Everything a sales team would change lives in this file.
export default {
  brand: 'NC Skyline',
  tagline: 'Riverfront homes',
  // Country code + number, digits only, e.g. '919800000000'. Site-visit requests open WhatsApp to this number.
  whatsapp: '',

  floors: 32,
  startFloor: 22,
  floorHeight: 3.4,        // metres, must match tools/site.py
  baseHeight: 8.6,

  home: {
    beds: 2, baths: 2, carpet: 1830, balcony: 440,
    finish: 'Teak, pale stone and indigo interior',
    priceFrom: 2.9,        // crore, floor 1
    pricePerFloor: 0.035,  // crore added per floor
  },
  // Sample availability: [floor, home]
  sold: [[3,'A'],[5,'B'],[8,'A'],[8,'B'],[11,'B'],[14,'A'],[17,'B'],[19,'A'],[20,'B'],[25,'A'],[26,'B'],[29,'A'],[32,'B']],
  disclaimer: 'Sample project. Sizes, prices and availability are placeholders.',

  // look = where the eye rests, at = where you stand. Metres from the river-side corner: [across, height, depth].
  rooms: [
    { id: 'living',  name: 'Living room', short: 'Living',      area: 440, at: [10.25, 1.5, 1.0],  look: [15.4, 1.05, 3.55], pin: [13.4, .7, 2.9] },
    { id: 'kitchen', name: 'Kitchen & dining', short: 'Kitchen', area: 360, at: [9.95, 1.52, 5.7],   look: [14.9, 1.0, 8.75],  pin: [13.6, 1.1, 7.9] },
    { id: 'primary', name: 'Primary bedroom', short: 'Primary',  area: 335, at: [4.1, 1.5, 5.75],   look: [.5, .9, 2.3],     pin: [1.7, .9, 3.0] },
    { id: 'bath',    name: 'Primary bath', short: 'Bath',     area: 170, at: [3.75, 1.5, 7.0],    look: [1.9, .98, 9.7],   pin: [2.2, 1.1, 8.6] },
    { id: 'bed2',    name: 'Bedroom 2',        area: 240, at: [8.6, 1.5, 4.45],   look: [5.6, .92, 1.9],   pin: [6.3, .9, 3.0] },
    { id: 'foyer',   name: 'Foyer & pooja', short: 'Foyer',    area: 120, at: [10.3, 1.5, 6.35],  look: [7.3, 1.25, 8.3],  pin: [7.9, 1.2, 8.3] },
    { id: 'balcony', name: 'Balcony',          area: 440, at: [9.35, 1.5, -.75],  look: [15.4, 1.15, -2.9], pin: [12.9, .8, -1.25] },
  ],
};
