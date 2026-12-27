/* The road: three lanes each way. The roadside of the two new maps (canals, waterfalls, bridges, hanging rock, walls of snow) is written down in metres from the
   middle of a road of half breadth PLAN; laid() turns such a distance into the true one beside this road, planned() turns a true one back. */
export const HALF = 11.4, PLAN = 11.4;
export const laid = (d) => { const a = Math.abs(d); return a > PLAN ? Math.sign(d) * (a - PLAN + HALF) : d * HALF / PLAN; };
export const planned = (d) => { const a = Math.abs(d); return a > HALF ? Math.sign(d) * (a - HALF + PLAN) : d * PLAN / HALF; };
