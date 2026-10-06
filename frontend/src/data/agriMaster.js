/**
 * Agricultural Master Data
 * Fully data-driven and configurable: new crops, states, districts, and seasons
 * can be registered dynamically without modifying core business or UI logic.
 */

export const CROPS_MASTER = [
  {
    id: 'crop_paddy',
    name: 'Paddy (Rice)',
    scientificName: 'Oryza sativa',
    category: 'Cereal',
    typicalYieldRange: [3.0, 6.5], // tonnes/ha
    unit: 'tonnes/ha',
    icon: '🌾',
    supportedSeasons: ['Kharif', 'Rabi', 'Kuruvai', 'Samba', 'Navarai'],
  },
  {
    id: 'crop_maize',
    name: 'Maize (Corn)',
    scientificName: 'Zea mays',
    category: 'Cereal',
    typicalYieldRange: [2.5, 7.0],
    unit: 'tonnes/ha',
    icon: '🌽',
    supportedSeasons: ['Kharif', 'Rabi'],
  },
  {
    id: 'crop_groundnut',
    name: 'Groundnut (Peanut)',
    scientificName: 'Arachis hypogaea',
    category: 'Oilseed',
    typicalYieldRange: [1.2, 3.2],
    unit: 'tonnes/ha',
    icon: '🥜',
    supportedSeasons: ['Kharif', 'Rabi'],
  },
  {
    id: 'crop_blackgram',
    name: 'Blackgram (Urad)',
    scientificName: 'Vigna mungo',
    category: 'Pulse',
    typicalYieldRange: [0.5, 1.4],
    unit: 'tonnes/ha',
    icon: '🌱',
    supportedSeasons: ['Kharif', 'Rabi', 'Summer'],
  },
  {
    id: 'crop_greengram',
    name: 'Greengram (Moong)',
    scientificName: 'Vigna radiata',
    category: 'Pulse',
    typicalYieldRange: [0.4, 1.2],
    unit: 'tonnes/ha',
    icon: '🌿',
    supportedSeasons: ['Kharif', 'Rabi', 'Summer'],
  },
  {
    id: 'crop_cotton',
    name: 'Cotton',
    scientificName: 'Gossypium hirsutum',
    category: 'Fiber/Commercial',
    typicalYieldRange: [1.0, 3.0],
    unit: 'tonnes/ha',
    icon: '☁️',
    supportedSeasons: ['Kharif'],
  },
];

export const STATES_MASTER = [
  {
    id: 'state_tn',
    name: 'Tamil Nadu',
    districts: [
      'Thanjavur',
      'Tiruvarur',
      'Nagapattinam',
      'Madurai',
      'Coimbatore',
      'Tiruchirappalli',
      'Cuddalore',
      'Salem',
      'Erode',
      'Tirunelveli',
    ],
  },
  {
    id: 'state_ap',
    name: 'Andhra Pradesh',
    districts: [
      'East Godavari',
      'West Godavari',
      'Krishna',
      'Guntur',
      'Kurnool',
      'Anantapur',
    ],
  },
  {
    id: 'state_ka',
    name: 'Karnataka',
    districts: [
      'Belagavi',
      'Dharwad',
      'Mandya',
      'Mysuru',
      'Raichur',
      'Shimoga',
    ],
  },
];

export const SEASONS_MASTER = [
  'Kharif',
  'Rabi',
  'Summer',
  'Kuruvai',
  'Samba',
  'Navarai',
];
