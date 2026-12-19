export const RULES = {"startCookies":400,"allowance":50,"restartCookies":50,"timeoutFine":10,"timeoutTries":3,"doublesLimit":3,"coal":15,"shopping":20,"stopPrice":60,"fares":[12,25,50,100],"worksPrice":60,"worksRates":[2,5],"fullStreet":2,"houseLevels":[3,7,14,20,26],"maxBuild":5,"buildBack":0.5,"tuckBack":0.5,"digInterest":0.1,"roofHouse":5,"roofHotel":20,"couponShare":0.5,"windowDiscount":10,"lastStandingCap":60};
export const DEFAULT_END = {"end":"rounds","rounds":20,"minutes":30};
export const CLOCK_WARNINGS = [300,60];
export const STREETS = [
  {"name":"Open Mic","color":"#38a8e8","deeds":[0,1]},
  {"name":"Manhattan","color":"#8b5a2b","deeds":[2,3,4]},
  {"name":"The Pier","color":"#239a4c","deeds":[5,6,7]},
  {"name":"After Hours","color":"#8a4fd8","deeds":[8,9,10]},
  {"name":"Downtown","color":"#e4489a","deeds":[11,12,13]},
  {"name":"Austin","color":"#f28a17","deeds":[14,15,16]},
  {"name":"Sunset","color":"#f2c40f","deeds":[17,18,19]},
  {"name":"Broadway","color":"#d3243a","deeds":[20,21]}
];
export const DEEDS = [
  {"name":"The Attic","kind":"place","street":0,"price":30,"fee":4,"house":20},
  {"name":"The Loft","kind":"place","street":0,"price":30,"fee":4,"house":20},
  {"name":"Punch Up","kind":"place","street":1,"price":40,"fee":6,"house":20},
  {"name":"The Cellar","kind":"place","street":1,"price":40,"fee":6,"house":20},
  {"name":"The Stand","kind":"place","street":1,"price":50,"fee":7,"house":20},
  {"name":"Blue Room","kind":"place","street":2,"price":60,"fee":8,"house":30},
  {"name":"No Filter","kind":"place","street":2,"price":60,"fee":8,"house":30},
  {"name":"The Improv","kind":"place","street":2,"price":70,"fee":10,"house":30},
  {"name":"The Roxy","kind":"place","street":3,"price":70,"fee":10,"house":35},
  {"name":"Joke Bar","kind":"place","street":3,"price":70,"fee":10,"house":35},
  {"name":"The Pit","kind":"place","street":3,"price":80,"fee":12,"house":35},
  {"name":"The Creek","kind":"place","street":4,"price":90,"fee":13,"house":45},
  {"name":"Off Script","kind":"place","street":4,"price":90,"fee":13,"house":45},
  {"name":"The Club","kind":"place","street":4,"price":100,"fee":15,"house":45},
  {"name":"Hot Seat","kind":"place","street":5,"price":100,"fee":15,"house":50},
  {"name":"Mothership","kind":"place","street":5,"price":100,"fee":15,"house":50},
  {"name":"The Laugh","kind":"place","street":5,"price":110,"fee":16,"house":50},
  {"name":"Red Light","kind":"place","street":6,"price":120,"fee":18,"house":60},
  {"name":"Comedy Store","kind":"place","street":6,"price":120,"fee":18,"house":60},
  {"name":"The Strip","kind":"place","street":6,"price":130,"fee":20,"house":60},
  {"name":"Marquee","kind":"place","street":7,"price":150,"fee":24,"house":70},
  {"name":"The Palace","kind":"place","street":7,"price":160,"fee":28,"house":70},
  {"name":"East Bus","kind":"stop","street":-1,"price":60,"fee":12,"house":0},
  {"name":"South Bus","kind":"stop","street":-1,"price":60,"fee":12,"house":0},
  {"name":"West Bus","kind":"stop","street":-1,"price":60,"fee":12,"house":0},
  {"name":"North Bus","kind":"stop","street":-1,"price":60,"fee":12,"house":0},
  {"name":"Sound Co.","kind":"works","street":-1,"price":60,"fee":0,"house":0},
  {"name":"Lights Inc.","kind":"works","street":-1,"price":60,"fee":0,"house":0}
];
export const STOP_DEEDS = [22,23,24,25];
export const WORKS_DEEDS = [26,27];
export const SPACE_LIST = [{"type":"porch"},{"type":"place","deed":0},{"type":"mail"},{"type":"place","deed":1},{"type":"stop","deed":22},{"type":"coal"},{"type":"place","deed":2},{"type":"stocking"},{"type":"place","deed":3},{"type":"place","deed":4},{"type":"timeout"},{"type":"place","deed":5},{"type":"place","deed":6},{"type":"works","deed":26},{"type":"place","deed":7},{"type":"mail"},{"type":"stop","deed":23},{"type":"place","deed":8},{"type":"place","deed":9},{"type":"place","deed":10},{"type":"cocoa"},{"type":"place","deed":11},{"type":"stocking"},{"type":"place","deed":12},{"type":"place","deed":13},{"type":"stop","deed":24},{"type":"place","deed":14},{"type":"works","deed":27},{"type":"place","deed":15},{"type":"place","deed":16},{"type":"caught"},{"type":"place","deed":17},{"type":"place","deed":18},{"type":"stocking"},{"type":"place","deed":19},{"type":"shopping"},{"type":"stop","deed":25},{"type":"place","deed":20},{"type":"mail"},{"type":"place","deed":21}];
export const N = 40;
export const PORCH = 0;
export const TIMEOUT = 10;
export const STOP_SPACES = [4,16,25,36];
export const DECKS = {"mail":{"cards":[{"id":"holeinone","title":"Sponsor deal"},{"id":"bakesale","title":"Extra show"},{"id":"shovel","title":"Guest spot"},{"id":"goal","title":"Sold out"},{"id":"carol","title":"Radio spot"},{"id":"snowday","title":"Road trip"},{"id":"sled","title":"Fast track"},{"id":"paper","title":"Tour bus"},{"id":"teleport","title":"Switch sets"},{"id":"stink","title":"Roast battle"},{"id":"pass","keep":"pass","title":"Backstage pass"},{"id":"timeout","title":"Blacklisted"},{"id":"mustard","title":"Clean-up bill"},{"id":"guitar","title":"Bar tab"},{"id":"roofs","title":"Rent due"},{"id":"mitten","title":"Lost mic"},{"id":"plough","title":"Pit stop"}]},"stocking":{"cards":[{"id":"topper","title":"Comedy award"},{"id":"bonus","title":"Podcast gig"},{"id":"express","title":"Ad read"},{"id":"angel","title":"Merch sales"},{"id":"spoiled","title":"VIP party"},{"id":"tips","title":"Tip jar"},{"id":"wrapping","title":"Ticket sales"},{"id":"pass","keep":"pass","title":"Backstage pass"},{"id":"coupon","keep":"coupon","title":"Half off"},{"id":"freehouse","title":"Free upgrade"},{"id":"limo","title":"Encore"},{"id":"window","title":"New venue"},{"id":"santa","title":"Grant"},{"id":"gadget","title":"Bad press"},{"id":"regift","title":"Buy a round"},{"id":"coal","title":"Parking fine"},{"id":"lightshow","title":"Tech check"}]}};
export const cardOf = (deck, id) => DECKS[deck].cards.find(c => c.id === id);
export const isPlace = (d) => d >= 0 && d < 22;
export const isStop = (d) => DEEDS[d]?.kind === 'stop';
export const isWorks = (d) => DEEDS[d]?.kind === 'works';
export const streetOf = d => STREETS[DEEDS[d].street];

export const worksRate = (owned) => (owned >= 2 ? RULES.worksRates[1] : owned === 1 ? RULES.worksRates[0] : 0);

export function placeFee(d, { owned = 1, built = 0 } = {}) {
  const base = DEEDS[d].fee;
  if (built > 0) return base * RULES.houseLevels[built - 1];
  if (owned >= streetOf(d).deeds.length) return base * RULES.fullStreet;
  return base;
}

export const buildCost = (d, level) => DEEDS[d].house * level;
export const HOTEL = 5;
export const housesOf = (level) => (level >= HOTEL ? 0 : level);
export const hotelsOf = (level) => (level >= HOTEL ? 1 : 0);
