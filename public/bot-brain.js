// Written by tools/sim/build-brain.mjs from the simulator training results. Don't edit by hand.
// calib: straight-ball calibration (x at the head pin = a × aim + b)
// strike: the learned first-ball throw. leaves: learned throws for spares (pin indices 0–9 = pins 1–10).
export const BRAIN = {
 "calib": {
  "a": 0.409,
  "b": 0
 },
 "medium": {
  "leaves": {
   "3": {
    "aim": 0.029,
    "power": 0.574,
    "hook": -0.316
   }
  },
  "strike": {
   "aim": -0.642,
   "power": 0.598,
   "hook": 0.335
  }
 },
 "hard": {
  "leaves": {},
  "strike": {
   "aim": -0.645,
   "power": 0.449,
   "hook": 0.278
  }
 }
};
