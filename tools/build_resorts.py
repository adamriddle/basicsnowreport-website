"""Builds resorts.json: every US ski area that is running lifts, and the ones in CLOSED, whose lifts are shut for the winter.
The 202 biggest by size (vertical feet x skiable acres) come from resort-sources.json, which holds one record
per ski area with every published coordinate matched to it. The rest are in more-areas.json, ready to use.
websites.json holds each ski area's own website, where one is known.
Run it with: python3 tools/build_resorts.py tools/resort-sources.json tools/map-positions.json resorts.json"""
import json,sys,os,statistics as st
R=json.load(open(sys.argv[1]));PROJ=json.load(open(sys.argv[2])) if len(sys.argv)>3 else {}
# dataset name -> nearest town. A resort without a town here is left out of the list.
T={}
for l in '''Silverton Mountain:Silverton
Big Sky Resort:Big Sky
Park City:Park City
Powder Mountain:Eden
Vail:Vail
Heavenly Mountain Resort:South Lake Tahoe
Mt. Bachelor:Bend
Steamboat:Steamboat Springs
Mammoth Mountain Ski Area:Mammoth Lakes
Jackson Hole:Teton Village
Breckenridge:Breckenridge
Keystone:Keystone
Winter Park Resort:Winter Park
Telluride:Telluride
Snowbasin:Huntsville
Snowbird:Sandy
Crystal Mountain|Washington:Enumclaw
Northstar California:Truckee
Big Mountain Resort:Whitefish
Sun Valley:Ketchum
Schweitzer:Sandpoint
Copper Mountain Resort:Frisco
Alta Ski Area:Alta
Beaver Creek:Avon
Deer Valley Resort:Park City
Mt. Hood Meadows:Mount Hood
Grand Targhee Resort:Alta
Discovery Ski Area:Philipsburg
Timberline Lodge:Government Camp
Bridger Bowl:Bozeman
Crested Butte Mountain Resort:Crested Butte
Bogus Basin:Boise
Killington Resort:Killington
Kirkwood:Kirkwood
Mission Ridge:Wenatchee
Sierra-at-Tahoe:Twin Bridges
49 Degrees North:Chewelah
Taos Ski Valley:Taos Ski Valley
Alyeska Resort:Girdwood
Loveland:Georgetown
Red Lodge Mountain:Red Lodge
June Mountain:June Lake
Arapahoe Basin Ski Area:Keystone
Silver Mountain:Kellogg
Sugarloaf:Carrabassett Valley
Brundage Mountain Resort:McCall
Mt. Spokane Ski and Snowboard Park:Mead
Purgatory:Durango
Lost Trail - Powder Mtn:Sula
Bear Valley:Bear Valley
Solitude Mountain Resort:Solitude
White Pass:Naches
Tamarack Resort:Donnelly
Powderhorn:Mesa
Smugglers' Notch Resort:Jeffersonville
Wolf Creek Ski Area:Pagosa Springs
Great Divide:Marysville
Sugar Bowl Resort:Norden
Montana Snowbowl:Missoula
Pebble Creek Ski Area:Inkom
Ski China Peak:Lakeshore
Mt. Rose - Ski Tahoe:Reno
The Summit at Snoqualmie:Snoqualmie Pass
Sunday River:Newry
Stevens Pass Resort:Skykomish
Alpental:Snoqualmie Pass
Brighton Resort:Brighton
Arizona Snowbowl:Flagstaff
Soldier Mountain Ski Area:Fairfield
Sugarbush:Warren
Mt. Baker:Glacier
Okemo Mountain Resort:Ludlow
Sunrise Park Resort:Greer
Blacktail Mountain Ski Area:Lakeside
Mt. Hood Skibowl:Government Camp
Ski Apache:Ruidoso
Dodge Ridge:Pinecrest
Sunlight Mountain Resort:Glenwood Springs
Stratton Mountain:Stratton
Diamond Peak:Incline Village
Angel Fire Resort:Angel Fire
Stowe Mountain Resort:Stowe
Ski Santa Fe:Santa Fe
Gore Mountain:North Creek
Pajarito Mountain Ski Area:Los Alamos
Mount Snow:West Dover
Brian Head Resort:Brian Head
Anthony Lakes Mountain Resort:North Powder
Whiteface Mountain Resort:Wilmington
Eaglecrest Ski Area:Juneau
Sundance:Sundance
Eldora Mountain Resort:Nederland
Monarch Mountain:Salida
Showdown Montana:Neihart
Willamette Pass:Crescent Lake
Mt. Baldy:Mount Baldy
Hoodoo Ski Area:Sisters
Jay Peak:Jay
Loon Mountain:Lincoln
Beaver Mountain:Garden City
Kelly Canyon Ski Area:Ririe
Mt. Abram Ski Resort:Greenwood
Bretton Woods:Bretton Woods
Snow King Resort:Jackson
Cannon Mountain:Franconia
Lookout Pass Ski Area:Mullan
Mt. Shasta Ski Park:McCloud
Attitash:Bartlett
Waterville Valley:Waterville Valley
Mount Bohemia:Mohawk
Hunter Mountain:Hunter
Pico Mountain:Killington
Bolton Valley:Bolton
Pomerelle Mountain Resort:Albion
Terry Peak Ski Area:Lead
Cooper:Leadville
Wildcat Mountain:Jackson
Mountain High:Wrightwood
Windham Mountain:Windham
White Pine Ski Area:Pinedale
Ski Granby Ranch:Granby
Bluewood:Dayton
Snowshoe Mountain Resort:Snowshoe
Kissing Bridge:Glenwood
Donner Ski Ranch:Norden
Burke Mountain:East Burke
Mount Sunapee:Newbury
Sandia Peak:Albuquerque
Red River:Red River
Teton Pass Ski Resort:Choteau
Hunt Hollow Ski Club:Naples
Bear Mountain:Big Bear Lake
Lutsen Mountains:Lutsen
Shawnee Peak:Bridgton
Gunstock:Gilford
Ragged Mountain Resort:Danbury
Magic Mountain:Londonderry
Meadowlark Ski Lodge:Ten Sleep
Snow Summit:Big Bear Lake
Mt. Ashland:Ashland
Snow Valley:Running Springs
Belleayre:Highmount
Boyne Highlands:Harbor Springs
Cranmore Mountain Resort:North Conway
Titus Mountain:Malone
Bromley Mountain:Peru
Mad River Glen:Fayston
Holiday Valley:Ellicottville
Seven Springs:Seven Springs
Berkshire East:Charlemont
Sipapu Ski Resort:Vadito
Greek Peak:Cortland
Boyne Mountain Resort:Boyne Falls
Magic Mountain Ski Area:Kimberly
Jiminy Peak:Hancock
Bristol Mountain:Canandaigua
Boreal Mountain Resort:Soda Springs
Elk Mountain Ski Resort:Union Dale
Blue Mountain Resort:Palmerton
Labrador Mt.:Truxton
Mountain Creek Resort:Vernon
Lee Canyon:Las Vegas
Whitecap Mountain:Upson
Black Mountain:Jackson
Granite Peak Ski Area:Wausau
Big Snow Resort - Indianhead Mountain:Wakefield
Big Powderhorn Mountain:Bessemer
Bousquet Ski Area:Pittsfield
Sugar Mountain Resort:Sugar Mountain
Montage Mountain:Scranton
Nordic Valley Resort:Eden
Catamount:Hillsdale
Camelback Mountain Resort:Tannersville
Soda Springs:Soda Springs
Devils Head:Merrimac
Wintergreen Resort:Wintergreen
West Mountain:Queensbury
Spirit Mountain:Duluth
Plattekill Mountain:Roxbury
Wisp:McHenry
Whitetail Resort:Mercersburg
Wachusett Mountain Ski Area:Princeton
Ski Butternut:Great Barrington
Blue Knob:Claysburg
Nubs Nob Ski Area:Harbor Springs
Dartmouth Skiway:Lyme
Crotched Mountain:Bennington
Marquette Mountain:Marquette
Giants Ridge Resort:Biwabik
Timberline Four Seasons:Davis
Caberfae Peaks:Cadillac
Norway Mountain:Norway
Pats Peak:Henniker
Afton Alps:Hastings
Shawnee Mountain Ski Area:East Stroudsburg
Camden Snow Bowl:Camden
Snow Ridge:Turin
Swain:Swain
Canaan Valley Resort:Davis
Cascade Mountain:Portage
Pine Mountain:Iron Mountain
Beech Mountain Resort:Beech Mountain
Massanutten:McGaheysville
Ski Brule:Iron River
Snowy Range Ski & Recreation Area:Centennial
Tahoe Donner:Truckee
Mohawk Mountain:Cornwall
Chestnut Mountain Resort:Galena
Song Mountain:Tully
Suicide Six:Woodstock
Maverick Mountain:Polaris
Eagle Point:Beaver'''.split('\n'):
    k,v=l.rsplit(':',1);T[k]=v
NAME={'Silverton Mountain':'Silverton Mountain','Big Mountain Resort':'Whitefish Mountain Resort','Big Sky Resort':'Big Sky','Heavenly Mountain Resort':'Heavenly','Mammoth Mountain Ski Area':'Mammoth Mountain','Winter Park Resort':'Winter Park','Copper Mountain Resort':'Copper Mountain','Alta Ski Area':'Alta','Deer Valley Resort':'Deer Valley','Grand Targhee Resort':'Grand Targhee','Discovery Ski Area':'Discovery','Crested Butte Mountain Resort':'Crested Butte','Killington Resort':'Killington','Northstar California':'Northstar','Alyeska Resort':'Alyeska','Arapahoe Basin Ski Area':'Arapahoe Basin','Brundage Mountain Resort':'Brundage Mountain','Mt. Spokane Ski and Snowboard Park':'Mt. Spokane','Lost Trail - Powder Mtn':'Lost Trail Powder Mountain','Solitude Mountain Resort':'Solitude','Tamarack Resort':'Tamarack',"Smugglers' Notch Resort":"Smugglers' Notch",'Wolf Creek Ski Area':'Wolf Creek','Sugar Bowl Resort':'Sugar Bowl','Pebble Creek Ski Area':'Pebble Creek','Ski China Peak':'China Peak','Mt. Rose - Ski Tahoe':'Mt. Rose','The Summit at Snoqualmie':'Summit at Snoqualmie','Stevens Pass Resort':'Stevens Pass','Brighton Resort':'Brighton','Soldier Mountain Ski Area':'Soldier Mountain','Okemo Mountain Resort':'Okemo','Sunrise Park Resort':'Sunrise Park','Blacktail Mountain Ski Area':'Blacktail Mountain','Sunlight Mountain Resort':'Sunlight Mountain','Angel Fire Resort':'Angel Fire','Stowe Mountain Resort':'Stowe','Pajarito Mountain Ski Area':'Pajarito Mountain','Brian Head Resort':'Brian Head','Anthony Lakes Mountain Resort':'Anthony Lakes','Whiteface Mountain Resort':'Whiteface','Eaglecrest Ski Area':'Eaglecrest','Eldora Mountain Resort':'Eldora','Hoodoo Ski Area':'Hoodoo','Kelly Canyon Ski Area':'Kelly Canyon','Mt. Abram Ski Resort':'Mt. Abram','Snow King Resort':'Snow King','Lookout Pass Ski Area':'Lookout Pass','Pomerelle Mountain Resort':'Pomerelle','Terry Peak Ski Area':'Terry Peak','Cooper':'Ski Cooper','White Pine Ski Area':'White Pine','Ski Granby Ranch':'Granby Ranch','Snowshoe Mountain Resort':'Snowshoe','Teton Pass Ski Resort':'Teton Pass','Hunt Hollow Ski Club':'Hunt Hollow','Shawnee Peak':'Pleasant Mountain','Ragged Mountain Resort':'Ragged Mountain','Boyne Highlands':'The Highlands','Cranmore Mountain Resort':'Cranmore','Sipapu Ski Resort':'Sipapu','Boyne Mountain Resort':'Boyne Mountain','Boreal Mountain Resort':'Boreal','Elk Mountain Ski Resort':'Elk Mountain','Labrador Mt.':'Labrador Mountain','Mountain Creek Resort':'Mountain Creek','Granite Peak Ski Area':'Granite Peak','Big Snow Resort - Indianhead Mountain':'Snowriver','Bousquet Ski Area':'Bousquet','Sugar Mountain Resort':'Sugar Mountain','Nordic Valley Resort':'Nordic Valley','Camelback Mountain Resort':'Camelback','Devils Head':"Devil's Head",'Wintergreen Resort':'Wintergreen','Whitetail Resort':'Whitetail','Wachusett Mountain Ski Area':'Wachusett Mountain','Nubs Nob Ski Area':"Nub's Nob",'Giants Ridge Resort':'Giants Ridge','Timberline Four Seasons':'Timberline Mountain','Shawnee Mountain Ski Area':'Shawnee Mountain','Canaan Valley Resort':'Canaan Valley','Beech Mountain Resort':'Beech Mountain','Snowy Range Ski & Recreation Area':'Snowy Range','Chestnut Mountain Resort':'Chestnut Mountain','Suicide Six':'Saskadena Six','Magic Mountain Ski Area':'Magic Mountain','Taos Ski Valley':'Taos'}
# coordinates that the matched lists got wrong or that point at an office in town
LL={'Bear Mountain':(34.227,-116.861),'Mt. Bachelor':(43.985,-121.688),'Mt. Baker':(48.857,-121.665),'Sandia Peak':(35.208,-106.414)}
FIX={'Silverton Mountain':dict(a=1819),'Powder Mountain':dict(a=5000),'Big Sky Resort':dict(a=5850),'Deer Valley Resort':dict(a=4500)}
UNSURE={'Kissing Bridge','Hunt Hollow Ski Club'} # published acreage looks like property size, so it isn't shown
# name: (the label beside its name on the site, a sentence for its own page). Take one out once its lifts run again
CLOSED={'Maverick Mountain':('Chairlift closed','The only chairlift was destroyed by a wildfire in August 2026, so it isn\'t running this winter. A new one is planned. Check with the ski area about skiing uphill.'),
 'Eagle Point':('Resort closed','A wildfire in the summer of 2026 damaged four of the five chairlifts, and floods then washed out parts of the main road. The resort is closed for the 2026-27 winter and hopes to reopen in November 2027.')}
BIG=202
REG={'Rockies':['Colorado','Utah','Wyoming','Montana','Idaho'],'Sierra & California':['California','Nevada'],'Pacific Northwest':['Washington','Oregon'],'Alaska':['Alaska'],'Southwest':['Arizona','New Mexico'],'Midwest':['Michigan','Wisconsin','Minnesota','Illinois','South Dakota','Iowa','Ohio','Indiana','Missouri','North Dakota'],'New England':['Vermont','New Hampshire','Maine','Massachusetts','Connecticut','Rhode Island'],'New York & Mid-Atlantic':['New York','Pennsylvania','New Jersey','Maryland'],'South':['Virginia','West Virginia','North Carolina','Tennessee','Alabama']}
region={s:r for r,l in REG.items() for s in l}
def slug(n):
    import re;return re.sub(r'[^a-z0-9]+','-',n.lower().replace("'",'').replace('.','')).strip('-')
O=[];used=set()
for r in R:
    k=r['n'] if r['n'] in T else r['n']+'|'+r['s']
    if k not in T:continue
    if r['n']=='Magic Mountain' and r['s']!='Vermont' or r['n']=='Bear Mountain' and r['s']!='California' or r['n']=='Black Mountain' and r['s']!='New Hampshire':continue
    used.add(k)
    f=FIX.get(r['n'],{});a=f.get('a',r['a']);v=r['v']
    la,lo=LL.get(r['n']) or (st.median(m[2] for m in r['m']),st.median(m[3] for m in r['m']))
    O.append(dict(name=NAME.get(r['n'],r['n']),town=T[k],state=r['s'],lat=round(la,4),lon=round(lo,4),summit=int(float(r['sm'])),vert=int(v),acres=None if r['n'] in UNSURE else int(a),k=v*a))
print('no match in data:',set(T)-used)
def add(name,town,state,lat,lon,summit,vert,acres):O.append(dict(name=name,town=town,state=state,lat=lat,lon=lon,summit=summit,vert=vert,acres=acres,k=vert*acres))
add('Palisades Tahoe','Olympic Valley','California',39.1912,-120.2558,9050,2850,6000)
add('Snowmass','Snowmass Village','Colorado',39.1893,-106.9486,12510,4400,3342)
add('Aspen Mountain','Aspen','Colorado',39.1693,-106.8176,11212,3267,828)
add('Aspen Highlands','Aspen','Colorado',39.1665,-106.8651,11675,3635,1024)
add('Buttermilk','Aspen','Colorado',39.2005,-106.8637,9900,2030,454)
add('Saddleback','Rangeley','Maine',44.9465,-70.5276,4120,2000,600)
add('Homewood','Homewood','California',39.0817,-120.1713,7881,1658,1260)
add('Loup Loup','Twisp','Washington',48.3947,-119.9120,5280,1240,550)
O.sort(key=lambda x:-x['k']);print(len(O),'candidates; dropped:',[o['name'] for o in O[BIG:]]);O=O[:BIG]
# The rest, biggest first. Many publish no acreage: those are ordered by their vertical drop and a typical acreage for it.
MORE=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'more-areas.json')))
MORE.sort(key=lambda x:-x['vert']*(x['acres'] or x['vert']*.15));O+=[dict(x,k=0) for x in MORE]
SITES=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'websites.json')))
ids=set()
for i,o in enumerate(O):
    s=slug(o['name'])
    if s in ids or sum(slug(x['name'])==s for x in (O if i>=BIG else O[:BIG]))>1:s=slug(o['name']+' '+o['state'])
    assert s not in ids;ids.add(s);del o['k'];o.update(id=s,rank=i+1,region=region[o['state']])
    if s in PROJ:o['x'],o['y']=PROJ[s]
    else:print('no map position:',s)
    if s in SITES:o['site']=SITES[s]
    if o['name'] in CLOSED:o['closed'],o['why']=CLOSED[o['name']]
print('website without a ski area:',set(SITES)-ids)
json.dump(O,open(sys.argv[-1],'w'),indent=0,ensure_ascii=False)
