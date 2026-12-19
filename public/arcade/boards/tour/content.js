export const RULES = {"startCookies":10,"starPrice":20,"shopPrice":10,"cookieSpace":3,"coalSpace":3,"maxItems":2,"dieMax":10,"smallDieMax":5,"underdogCookies":5,"defaultPayout":[10,6,3,1],"roundChoices":[5,10,15]};
export const stretchRounds = rounds => rounds <= 5 ? 2 : 3;
export const ITEMS = {"dice":{"name":"Double dice","desc":"Roll two dice on this turn","weight":5},"sled":{"name":"Tour bus +4","desc":"Add four to your next roll","weight":5},"hook":{"name":"Take $5","desc":"Take $5 from a rival","target":"player","weight":4},"swap":{"name":"Swap dates","desc":"Swap spots with a rival","target":"player","weight":3},"heckle":{"name":"Short set","desc":"Limit a rival to five steps","target":"player","weight":4},"limo":{"name":"VIP limo","desc":"Jump to one stop before the star","weight":2}};
export const ITEM_IDS = Object.keys(ITEMS);
export const GLOBE_IDS = ["snowday","sledrace","ambush","mitten","cocoa","roofsnow","carolers","sweater","gift","wind","snowman","exchange"];
export const BONUS_STARS = {"minigame":{"stat":"minigameCookies","title":"Minigame champ"},"travel":{"stat":"travelled","title":"Road warrior"},"globe":{"stat":"globes","title":"Wild card"},"coal":{"stat":"coal","title":"Tough crowd"},"presents":{"stat":"itemsUsed","title":"Big spender"},"venue":{"stat":"venue","title":"Club regular"}};
export const BONUS_IDS = Object.keys(BONUS_STARS);
