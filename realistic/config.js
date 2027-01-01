// Realistic version. Project data comes from the main config; only the camera points live here.
import base from '../config.js';
export default {
  ...base,
  viewFloor: 22,
  // at / look: metres across, up, deep. next: points you can step to from here.
  spots: [
    { id: 'living', name: 'Living room', area: 440, at: [10.2, 1.0], look: [15.6, 3.6, 1.05], next: ['living2', 'kitchen', 'balcony'], pin: [13.4, 2.6] },
    { id: 'living2', of: 'living', name: 'Living room', at: [15.1, 5.35], look: [10.0, 1.2, 1.15], next: ['living', 'kitchen', 'balcony'] },
    { id: 'kitchen', name: 'Kitchen & dining', short: 'Kitchen', area: 360, at: [10.0, 5.2], look: [15.2, 9.2, 1.0], next: ['living', 'living2', 'foyer', 'bed2', 'primary'], pin: [13.4, 7.9] },
    { id: 'primary', name: 'Primary bedroom', short: 'Primary', area: 335, at: [4.1, 5.75], look: [.5, 2.3, .9], next: ['bath', 'kitchen'], pin: [1.8, 3.0] },
    { id: 'bath', name: 'Primary bath', short: 'Bath', area: 170, at: [3.75, 7.0], look: [1.9, 9.7, .98], next: ['primary'], pin: [2.3, 8.6] },
    { id: 'bed2', name: 'Bedroom 2', area: 240, at: [8.6, 4.45], look: [5.6, 1.9, .92], next: ['kitchen'], pin: [6.4, 2.6] },
    { id: 'foyer', name: 'Foyer & pooja', short: 'Foyer', area: 120, at: [10.3, 6.35], look: [7.3, 8.3, 1.25], next: ['kitchen', 'living'], pin: [8.4, 8.6], upTo: 10 },
    { id: 'balcony', name: 'Balcony', area: 440, at: [9.35, -.75], look: [15.4, -2.9, 1.15], next: ['living'], pin: [12.9, -1.25], leash: .55 },
  ],
  baseHeight: 13.6,
  // where the tower was photographed from: degrees around it, then metres. Must match tools/shoot.py
  orbit: { views: [-64, -48, -32, -16, 0, 16, 32, 48, 64], radius: 318, eye: 40, aim: 47, fov: 57, start: 6, fine: 2 },
  plan: { eye: [8.5, -10.6, 21.5], aim: [8.5, 3.35, 0], fov: 40, ratio: .72 },
};
