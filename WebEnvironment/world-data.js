// Authored world data shared by the browser runtime and node tests.
export const landmarkData=[
{id:'listening-stones',name:'The Listening Stones',x:0,z:465,type:'archive',title:'A message in the stone',text:'Seven standing stones hum when the wind crosses their carved faces. Their markings resemble a map of places that do not exist yet.',objective:'Trace the symbols and listen for the seventh tone.',event:'A distant signal answers from beneath the hills.'},
{id:'silent-relay',name:'The Silent Relay',x:-370,z:40,type:'relay',title:'The station that kept listening',text:'An abandoned relay tower still turns toward the stars. Its power source is gone, but its receiver records a heartbeat-like pulse.',objective:'Find the relay and recover its final transmission.',event:'A new signal appears on the horizon.'},
{id:'broken-crossing',name:'The Broken Crossing',x:340,z:290,type:'bridge',title:'A path interrupted',text:'An old stone crossing ends above a dry channel. Fresh footprints lead to the far bank, although no road reaches it.',objective:'Study the crossing and follow the tracks.',event:'Someone has been maintaining a route through the wilderness.'},
{id:'green-city',name:'The Greenward District',x:475,z:-390,type:'city',title:'The city beneath the canopy',text:'A quiet district has been reclaimed by roots and birdsong. A public clock still moves, though the city has no electricity.',objective:'Explore the overgrown plaza and record its stories.',event:'The city clock begins keeping time with the sky.'},
{id:'blue-cascade',name:'The Blue Cascade',x:-455,z:-420,type:'cascade',title:'Water remembers',text:'Water slips through a split in the dark rock and vanishes underground. Tiny mineral lights shimmer along the wet stone.',objective:'Observe the cascade at different times of day.',event:'The underground river is connected to something much larger.'}
];
export const storyStages=[{title:'The Living Archive',objective:'Follow the strange lights beyond the river.'},{title:'The Listening Forest',objective:'Compare the stone signals and map the wildlife corridor.'},{title:'Beneath the Current',objective:'Trace the watercourse and investigate the underground route.'},{title:'The Empty City',objective:'Recover the public records hidden in the overgrown district.'},{title:'A Shared Sky',objective:'Compare the relay transmission with the mountain star map.'},{title:'Beyond the Blue',objective:'A new signal has appeared beyond the known horizon.'}];

export function getStoryStage(discoveryCount) {
  const index = Math.max(0, Math.min(Math.floor(discoveryCount), storyStages.length - 1));
  return storyStages[index];
}
