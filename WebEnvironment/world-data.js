// Authored world data shared by the browser runtime and node tests.
export const landmarkData=[
{id:'listening-stones',name:'The Listening Stones',x:0,z:465,type:'archive',title:'A message in the stone',text:'Seven standing stones hum when the wind crosses their carved faces. Their markings resemble a map of places that do not exist yet.',objective:'Trace the symbols and listen for the seventh tone.',event:'A distant signal answers from beneath the hills.'},
{id:'silent-relay',name:'The Silent Relay',x:-370,z:40,type:'relay',title:'The station that kept listening',text:'An abandoned relay tower still turns toward the stars. Its power source is gone, but its receiver records a heartbeat-like pulse.',objective:'Find the relay and recover its final transmission.',event:'A new signal appears on the horizon.'},
{id:'broken-crossing',name:'The Broken Crossing',x:340,z:290,type:'bridge',title:'A path interrupted',text:'An old stone crossing ends above a dry channel. Fresh footprints lead to the far bank, although no road reaches it.',objective:'Study the crossing and follow the tracks.',event:'Someone has been maintaining a route through the wilderness.'},
{id:'green-city',name:'The Greenward District',x:475,z:-390,type:'city',title:'The city beneath the canopy',text:'A quiet district has been reclaimed by roots and birdsong. A public clock still moves, though the city has no electricity.',objective:'Explore the overgrown plaza and record its stories.',event:'The city clock begins keeping time with the sky.'},
{id:'blue-cascade',name:'The Blue Cascade',x:-455,z:-420,type:'cascade',title:'Water remembers',text:'Water slips through a split in the dark rock and vanishes underground. Tiny mineral lights shimmer along the wet stone.',objective:'Observe the cascade at different times of day.',event:'The underground river is connected to something much larger.'},
{id:'skyglass-observatory',name:'The Skyglass Observatory',x:540,z:560,type:'observatory',title:'A telescope pointed inward',text:'The observatory lenses are aimed toward the valley floor, not the stars. Its final chart marks a pattern beneath the soil.',objective:'Align the observatory and compare the shadow with the star chart.',event:'The archive has been mapping the planet from below.'},
{id:'rootbound-greenhouse',name:'The Rootbound Greenhouse',x:-560,z:580,type:'greenhouse',title:'A garden that outlived its keepers',text:'A glasshouse is held together by roots and living vines. Several plants have adapted to grow without direct sunlight.',objective:'Record the unusual plants and restore the rain collector.',event:'A seed catalogue reveals a forgotten restoration project.'},
{id:'old-tram-terminus',name:'The Old Tram Terminus',x:590,z:-120,type:'station',title:'The last stop was not the end',text:'A silent tram platform disappears into the forest. The route map shows a line continuing far beyond the old city boundary.',objective:'Follow the rails and reconstruct the missing route map.',event:'A route beyond the valley has been added to the field map.'},
{id:'tidal-memory-pool',name:'The Tidal Memory Pool',x:-600,z:110,type:'cascade',title:'A tide with no ocean',text:'A stone basin fills and empties in a slow rhythm even though the nearest coast is far away.',objective:'Measure the water level at different times and compare the rhythm.',event:'A distant coastline is responding to the same signal.'}
];
export const storyStages=[{title:'The Living Archive',objective:'Follow the strange lights beyond the river.'},{title:'The Listening Forest',objective:'Compare the stone signals and map the wildlife corridor.'},{title:'Beneath the Current',objective:'Trace the watercourse and investigate the underground route.'},{title:'The Empty City',objective:'Recover the public records hidden in the overgrown district.'},{title:'A Shared Sky',objective:'Compare the relay transmission with the mountain star map.'},{title:'Beyond the Blue',objective:'A new signal has appeared beyond the known horizon.'}];

export const endlessLeads=[
  {title:'The Unsent Letters',objective:'Reconstruct a forgotten route from weatherproof message capsules.'},
  {title:'The Night Garden',objective:'Visit the valley during its rare bloom and observe the pollinators.'},
  {title:'The Clock Without Hands',objective:'Use the sundial shadow to reveal a hidden alignment.'},
  {title:'A Place for the Rain',objective:'Restore the rain-capture network and watch the dry ground recover.'},
  {title:'Footprints in the Snow',objective:'Map a wildlife migration and reopen a blocked habitat corridor.'},
  {title:'The Borrowed Constellation',objective:'Compare sky observations and trace the moving signal.'}
];

export function getStoryStage(discoveryCount) {
  const count = Math.max(0, Math.floor(discoveryCount));
  if (count < storyStages.length) return storyStages[count];
  const index = (count - storyStages.length) % endlessLeads.length;
  const cycle = Math.floor((count - storyStages.length) / endlessLeads.length) + 1;
  const lead = endlessLeads[index];
  return cycle > 1 ? { ...lead, title: lead.title + ' · EXPEDITION ' + cycle } : lead;
}
