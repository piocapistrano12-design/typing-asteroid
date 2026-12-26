/* Typing Asteroid: levels and the texts that fall on the asteroids. */
(function () {
  'use strict';

  const list = s => [...new Set(s.trim().split(/\s+/))];

  // ---------- Words ----------

  const HOME_DRILLS = list('a s d f j k l a s d f j k l fj dk sl jf kd fd jk as df kl sd lk');
  const HOME_TINY = list('as ad all add ask sad dad lad fad fall ads asks adds dads lads falls');
  const HOME_WORDS = list(`ash all add ask sad dad had has gas lad sag lag jag flag flags glad gala hall halls fall falls
    half hash dash flash slash glass salad salads flask flasks shall sash dads lads asks adds jags lags gaff
    haha alfalfa ah aha fads saga sagas`);
  const TOP_WORDS = list(`we up it to top pot pop pie tie toy try you your our out put wet pet yet two tow row rip tip
    ripe type wire tire tower power write quiet quite route outer pretty poetry pepper puppy poppy trip trot true
    tree quit pipe rope root port pour pure rower writer tiptoe equip query upper twirl`).filter(w => /^[qwertyuiop]+$/.test(w));
  const BOTTOM_WORDS = list(`van box zoo mix cab can man zip bee nut cube vine moon zoom comb bacon cabin cobra zebra venom
    mama banana cannon common canvas become number member bamboo beacon combine nice mice voice cozy zone zinc ox next
    exam oxen melon lemon bone cave move mouse music magic minnow vacuum xylem cinema movie vanilla window
    bronze blizzard cobweb maze jazz fizz buzz buzzing nickname mixing boxing climb crumb`)
    .filter(w => /[zxcvbnm].*[zxcvbnm]|^[zxcvbnm]/.test(w) && w.length <= 6);

  const WORDS = list(`
    ace act aim air ant ape arc arm art axe bag bat bay bed bee big bow box boy bug bus cab cap car cat cow cub cup dad day
    den dew dig dog dot dry ear eat egg elf elk elm end eye fan far fig fin fir fit fix fly fog fox fun fur gap gem get
    gum hat hay hen hid hip hop hot hug hut ice ink ivy jam jar jaw jet jog joy jug key kit lab lap leg let lid lip lit
    log low map mat mix mom mop mud mug nap net new nod now nut oak oar oat oil old one orb our out owl own pad pan paw
    pay pea pen pet pie pig pin pit pod pop pot pup put ram ran ray red rib rid rim rip rob row rug run sad sap saw sea
    see set shy sip sit six sky sly son spa spy sum sun tab tag tan tap tea ten tie tin tip toe top toy try tub tug two
    use van vet wag wax way web wet wig win yak yam yes yet you zip zoo

    acid army atom aunt away baby back bake ball band bank bark barn base bath beak beam bean bear beat bell belt bend
    best bike bird blue boat bold bolt bone book boot born bowl bulb bush busy cake call calm camp card care cart cave
    chin chip city clap claw clay clip club clue coal coat code coin cold cook cool copy core corn cozy crab crew crow
    cube dark dart dash data dawn deck deep deer desk dice dish dive dock door dove down draw drip drop drum duck dune
    dusk dust earn east easy echo edge epic even ever exit face fact fair farm fast fern film find fire fish flag flap
    flat flip flow foam foil fold food foot fork form fort four free frog fuel full gale game gate gear gift give glad
    glow glue goal goat gold good grab gray grin grip grow gulf hail hair half hall hand harp hawk heat help herb hero
    hill hive hold hole home hood hoop hope horn huge hunt idea inch iris iron isle item jazz join joke jump just keen
    keep kelp kind king kite kiwi knee knot lace lake lamb lamp land lane last lava lawn lazy lead leaf lens lift like
    lily lime line link lion list load loaf lock logo long look loop loud love luck lung made mail main make mango many mark
    mars mask maze meal melt menu mild milk mill mind mine mint mist moon more moss moth move much myth nail name neat
    neck need nest news next nice nine node noon nose note oath obey only open oval oven over pace pack page palm park
    part path peak pear pine pink pipe plan play plot plow plum plus poem pond pony pool port pull pump pure push quiz
    race raft rail rain ramp read real reef rest rice ride ring rise road roar robe rock roll roof room root rope rose
    ruby rule rush safe sail salt sand save scan seal seat seed ship shoe shop show sign silk sing sink size skip slab
    sled slow snow soap sock soft soil song soon soup spin spot star stay stem step stop surf swan swim tail take talk
    tall tank task team tent test tide tile time tiny toad tool town trap tree trek trip true tube tuna tune turn twig
    twin unit vase vast very view vine volt wait wake walk wall warm warp wash wave week well west whale wide wild wind
    wing wink wire wise wish wolf wood wool word work yard yarn year yoga zero zone zoom

    above acorn actor adapt agent alarm album alert alien alive amber angel angle apple april apron arena arrow aspen atlas
    attic audio award awake bacon badge bagel baker beach begin bench berry birch bison blaze blink block bloom board boost
    booth brain brave bread brick bride brief bring broom brown brush build bunny cabin cable cactus camel candy canoe
    canyon cargo carry catch cedar chain chair chalk charm chart chase cheer chess chest chief child chime civic clean
    clear cliff climb clock close cloth cloud coach coast cobra cocoa color comet comic coral couch count court cover crane
    crash crater cream creek crisp cross crowd crown crust curve cycle daily daisy dance delta depth diver dodge dough
    dozen draft dream dress drift drill drink drive drone eager eagle early earth eight elbow elder ember empty enjoy enter
    equal event exact extra fable faint fairy faith fancy feast fence ferry fever fiber field final first flame flash fleet
    float flock floor flour flute focus force forest forge found frame fresh front frost fruit fudge funny galaxy giant
    glass gleam glide globe glove grace grade grain grand grape graph grass great green greet group guard guess guest
    guide habit happy harbor heart hello honey horse hotel house human humor igloo image index inner jelly jewel jolly
    judge juice jumbo karma kayak knock koala label large laser laugh layer learn lemon level light limit llama lobby
    local logic lucky lunar lunch magic major maple march marsh match maybe medal melon merry metal meter might minor
    model money month moose motor mount mouse mouth movie music nerve never night noble noise north novel ocean offer
    olive onion orbit order other otter outer owner paint panda panel paper party pasta patch pause peace peach pearl
    pedal penny petal phone photo piano pilot pizza place plain plane planet plant plate plaza polar porch power press
    price pride prize probe proud pulse puppy queen quest quick quiet quilt radar radio ranch range rapid raven reach
    ready relax reply rider ridge right river roast robin robot rocky rover royal ruler salad sauce scale scarf scene
    scent scoop scope score scout sense seven shade shape share shark sharp sheep shelf shell shine shirt shore short
    siren skate skill sleep slice slide small smart smile smoke snack snail snake solar solid sonic sound south space
    spark speak speed spell spice spike spoon sport spray squad stack staff stage stair stamp stand start steam steel
    steep stone store storm story stove straw stream sugar sunny super surge swamp sweet swift swing sword table taste
    teach thank theme think three throw thumb tiger tight timer toast today token tooth topic torch total touch tower
    track trade trail train treat trend tribe trick truck trunk trust truth tulip tunnel turbo twist ultra uncle under
    unity upper urban usual valley value vapor video visit vital vivid voice wagon watch water wheat wheel where white
    whole wider windy woods world worth write yacht young zebra

    acorns action active advice almond always amount anchor animal answer anthem antler aqua arctic artist astral atomic
    autumn badger bakery ballet bamboo banana banner barrel basket battery beacon beaver before better beyond bicycle
    binary biscuit blanket blossom blue border bottle bottom bounce branch breeze bridge bright bronze bubble bucket
    buffalo builder burrow butter button cabbage camera candle cannon canvas captain caramel carbon career caring carpet
    carrot castle cavern celery center century ceramic certain chapter charge cheese cherry chicken chimney chorus cinema
    circle circuit citizen citrus classic clever climate clover cluster cobalt coconut coffee collect college comfort
    command common compass compete concert connect contest control cookie copper corner cosmic cosmos cottage cotton
    country courage cousin coyote crayon create cricket crimson crystal culture curious current curtain custom daring
    dazzle decide defend degree deliver desert design detail device diamond digital dinner distant doctor dolphin domain
    donkey double dragon drawer driver easily eclipse editor effect effort emerald empire energy engine enough escape
    evening example expert explore fabric factory falcon family famous farmer father feather fellow fiction finger finish
    flight flower folder follow forever formula fossil freedom freight frozen future gadget gallery gallop garden garlic
    gather gentle geyser giraffe glacier glider glitter global goblin golden gravel gravity guitar hammer hamster handle
    harvest hazel healthy heavens height helium helmet helper hidden history holiday hollow honest horizon humble hungry
    hunter iceberg igloos imagine impact improve inside insect island jacket jaguar jigsaw jingle journal journey jungle
    junior justice kernel kettle keyboard kingdom kitchen kitten ladder lagoon lantern laptop launch leader leather
    legend leopard lesson letter liberty library lighter linen liquid listen little lively lizard lobster locket lumber
    machine magnet mammal mammoth manual marble margin marine market marvel master meadow measure melody member memory
    mentor message meteor method middle million mineral minute mirror mission mitten mixture modern module moment monkey
    monster morning mosaic mother motion muffin museum mustard mystery napkin narrow nation nature navy nearby nebula
    needle neptune neutron nickel nimble notice number nutmeg object office online orange orchard orchid origin ostrich
    outside oxygen oyster package paddle palace pancake panther parade parent parrot partner passage patient pattern
    peanut pebble pelican pencil penguin people pepper perfect person phoenix picnic picture pigeon pillow pirate pistachio
    planner plasma plastic player pocket poetry polish popcorn portal potato powder prairie present pretty primary printer
    prism problem process program project protect proton provide pumpkin purple puzzle pyramid quality quarter quartz
    rabbit raccoon rainbow raisin rattle reactor reason record recycle reflect region remark remind repair report rescue
    respect result return ribbon riddle ripple rocket roller rotate rubber runner saddle safety sailor salmon sample
    sandal satin saturn saucer science scooter season second secret section shadow shelter shield shimmer signal silent
    silver simple singer sister sketch slipper smooth snorkel soccer soldier spider spiral spirit splash sponge spring
    sprout square squid stadium station statue steady stellar sticker strong student studio subway success summer summit
    sunbeam sunrise sunset supper supply surface surfer switch symbol system tablet talent teacher temple tender tennis
    terrace texture theater thunder ticket timber tomato tornado toward tractor traffic travel treasure triple trophy
    tropic trumpet tundra turkey turtle twelve twenty umbrella uniform unique universe uranus useful vacuum vanilla
    velvet venture venus vessel victory village violet violin visible visitor volcano voyage waffle walnut walrus wander
    warmth weather weaver weekend welcome western whisper whistle wildcat willow window winner winter wisdom wizard
    wonder wooden worker yellow yogurt zipper

    absolute activity airplane alphabet altitude anteater antelope applause aquarium asteroid astronaut athletic audience
    autumnal avalanche backpack backyard bacteria balanced ballpark baseball basement beautiful birthday blizzard
    blueberry bookcase bookmark boundary bracelet brilliant broccoli building bulldozer butterfly calendar campfire
    capsules cardinal carefully carnival catalyst cauliflower ceremony champion chemical chipmunk chocolate cinnamon
    classroom clockwork coastline colorful complete compound computer condition constant continue cookbook corridor
    costume countdown courtyard creative creature crescent crocodile cucumber curiosity cyclone daughter daylight
    daydream decision delicate delicious delivery describe detective developer dialogue dinosaur direction discover
    distance document dragonfly driftwood duckling dynamite earphone earthling earthquake education electric electron
    elephant elevator emergency encourage engineer enormous envelope equipment evergreen everybody everyone evidence
    exercise expedition experience explorer fabulous factories fantastic favorite festival fireplace firefly firework
    fisherman flamingo flashlight floating football forecast forever fountain fragment friendly frontier furniture
    galactic gardener gathering generate generous geography geometry gigantic gingerbread goldfish grapefruit grateful
    graphite greenhouse guardian gymnastic handmade happiness hardware harmonica harmony headlight headphone hedgehog
    hemisphere heritage highland highway hillside homework honeybee honeycomb horseshoe hospital hourglass household
    hummingbird hurricane hydrogen identity imaginary important incredible infinite inspire instrument internet
    interview invention invisible jellyfish journalist kangaroo landmark landscape language laughter lavender lemonade
    lifeboat lighthouse lightning limestone listener location luminous machinery magazine magnetic magnitude marathon
    marigold marshmallow masterpiece material mechanic medicine meteorite microchip midnight milestone molecule momentum
    moonbeam moonlight mountain multiply mushroom musician mysterious national navigator necklace neighbor nightfall
    nitrogen northern notebook nutrition observer obstacle ocean operator opposite optimist orbiting orchestra ordinary
    organize original outdoors overcome overhead painting parachute paradise particle passenger passport patience
    peaceful peninsula peppermint periscope personal physical pineapple pinwheel planetary platform playground pleasant
    polished porcupine position positive possible postcard powerful practice precious prepared present princess
    professor promise propeller proposal protector punctual question radiation raincoat raindrop rainfall raspberry
    reaction reliable remember research restaurant rosemary sailboat sandcastle sandwich satellite scarecrow schedule
    scientist sculpture seahorse seashell seasonal separate shipyard shoelace shoulder signature skateboard skeleton
    skyscraper snowball snowflake snowstorm softball software solution somebody somewhere southern spacecraft spaceship
    spacesuit spaghetti sparkling spectrum spotlight squirrel stardust starfish starlight starship stopwatch strategy
    strawberry structure submarine sunflower sunglasses sunlight supernova surprise surround swimming swordfish symphony
    teammate teamwork telephone telescope television thousand threshold thunderbolt thunderstorm together tomorrow
    tortoise tradition trampoline transport traveler treasure triangle tropical twilight underwater universal vacation
    vegetable vehicle velocity vertical victorious violinist vitamins volcanic volleyball volunteer waterfall
    watermelon wavelength weekend wheelbarrow whirlpool whirlwind wilderness wildlife windmill wonderful woodland
    woodpecker workshop yesterday

    accelerate accomplish adventure adventurous agriculture anniversary apprentice archaeology architecture arrangement
    astronomy astronomer atmosphere atmospheric attraction basketball biodiversity caterpillar celebration championship
    chandelier civilization collaborate collection combination comfortable communicate communication community compassion
    competition concentrate confidence congratulate connection conservation constellation construction continental
    conversation cooperation coordinate countryside craftsmanship crystalline declaration decoration dedication
    demonstrate destination determined development dictionary discovery documentary earthbound effortless electricity
    electromagnet encyclopedia engineering entertainment enthusiasm environment equilibrium evaporation everlasting
    exceptional exploration extraordinary extraterrestrial fascinating firefighter flourishing foundation friendship
    generation generosity grandfather grandmother gravitational handwriting headquarters helicopter helpfulness
    illumination illustration imagination imaginative improvement independent information ingredient inspiration
    intelligent interesting international interplanetary interstellar investigate kaleidoscope kindergarten knowledge
    laboratory leadership magnificent magnificence mathematics measurement mechanical meteorology metropolitan
    microscope miniature motorcycle mountaineer multiplication navigation neighborhood observation observatory
    opportunity optimistic orchestral organization outstanding overflowing perseverance perspective phenomenal
    philosopher photograph photographer photosynthesis planetarium possibility preparation presentation professional
    programmer prosperity questionnaire quicksilver radioactive reflection refreshing refrigerator relationship
    remarkable renaissance resourceful responsible revolution rollercoaster schoolhouse scholarship spectacular
    springboard stratosphere strengthen subterranean sustainable synchronize synthesizer technician technology
    temperature thermometer thermosphere thoughtful traditional trailblazer transformation transmission transparent
    transportation triumphant turbulence unbelievable understand understanding undiscovered unforgettable universally
    unstoppable ventilation versatile vocabulary waterproof weathervane weightless wholesome windsurfing
    worldwide xylophone zoologist aerodynamic afternoon alligator ambitious algorithm afterglow barometer binoculars
    blacksmith blueprint boomerang breakfast briefcase broadcast candlelight cartwheel centipede chameleon clarinet
    cloudburst crossroads cyberspace dandelion dashboard deepwater dreamcatcher eyewitness fingerprint floodlight
    foresight freestyle frostbite gemstone goosebumps gyroscope horsepower hyperspace icebreaker jackrabbit keyboards
    launchpad loudspeaker microphone moonstone nightingale northwest oceanfront overdrive pathfinder
    pendulum quicksand rainforest riverbank salamander seaworthy shipwreck shockwave snowboard songwriter southeast
    stagecoach starfighter stronghold sundial tangerine terrarium toothbrush typewriter ultraviolet upstream
    valentine vibration watchtower wheelhouse wintertime workbench wristwatch zeppelin

    also alto area bib blob boil bony brew buoy byte cafe calf cape chef chew chop clam cog coil cone coot cord cork crib crop cuff curd curl dab dale
    damp deal dear dial dine dip disk doll dome duet duke duo duty dye eel emu fawn feed feel feta firm fizz flax flea foal fry fuzz gas glee golf
    gong gown grid gull gust gym halo halt hare hash hear hem herd hike hint hoax hoot hose host howl hub hue hull hum hush ibex ibis icy idol inn
    jeep jest judo jute kale kid kiln kilt knit know lady lark leap leek lobe loon lush lute lynx lyre maid malt mane mast mend mesa mime mold mole
    mule musk neon newt noun oars oats oboe odd okay okra opal paid pair peek peel peg pier pint plug poet pour puff pulp purr quay rare rind rink
    roam roe role rook rosy rye sack sage sake sash seam silo soak soar soda sofa solo sort spry stew stir suit swap taco tape tarp taxi tick tidy
    tofu tray trim trio trot tuba user veil verb vibe wavy waxy wok won wrap yawn yep yolk yurt zany zap zeal zest ziti

    abbey adult again agree ahead aisle algae alike alley allow alone along aloud amigo among ample amuse ankle apply argue aware azure balsa banjo
    baron basic basil baton bayou beads beard below beret blimp bongo bonus boxer braid brass bravo brisk broth bugle bumpy canal carol carve cello
    chant cheek chick chirp chive choir chord cider click cloak clown comfy comma conga cough could craft crate crawl creak crepe crest curly dairy
    dandy dates debut delay derby diary diner dingo ditch ditty doily dolls donut drama dried dryer dusty dwarf easel elite entry essay exist fauna
    fetch fifty finch fizzy fjord flair flake flask flick flint floss fluid flyer foamy focal foggy folks forty forum foxes friar fried frill furry
    fuzzy gable gecko genie genre geode giddy given giver glade glory glued gnome goose gravy grill grits groom grove growl grown gruel guava guild
    guppy gusty haiku handy hatch haven heron hiker hilly hinge hippo hobby hoist holly homey honor hover humid hurry husky hyena icing ideal inbox
    inlet ivory jazzy jeans jiffy joint juicy kabob kazoo kebab kiosk kitty kiwis knead knoll krill kudos ladle lanky larva lasso latte leafy leash
    ledge lemur lever lilac liter lodge lofty loose lotus loyal lucid lyric macaw maker manor mayor metro milky mimic mince minus mixer moist molar
    moped motel muddy munch mural muted nanny nifty nitro noisy nomad nylon oaken oasis occur often okapi opera organ ounce owlet oxbow parka patio
    patty pecan peony perky pesto piece piles pinto pivot pixel plaid plume plump plush poach poppy pouch print proof prune puffy punch pupil purse
    quack quail quill quota quote racer rainy raise rally ramen ratio razor relay renew retro reuse rhyme rinse ripen riser rodeo rough round rugby
    ruins rumba rural rusty salsa salty samba sandy savvy scrub scuba sedan shady shawl shiny shoal shrub shrug sieve sigma signs silky silly since
    sixty skier skirt skunk slime slimy slope sloth slurp slush smock smoky sniff snout snowy soapy socks solve soupy spade spicy spine split spool
    steak stick stomp stool stout strum stuck study stuff stump style suede sushi swirl swish syrup tabby taffy tango tasty teddy tempo tenor tepee
    thing thyme tiara tidal timid titan title tones topaz towel trace trout truly tuner tunic tutor tweed twice twirl unify unite until usher vault
    venue verse vigor visor vocal voter vowel waltz weigh wharf whirl whisk width witty would woven wrist xenon yearn yeast yield yodel youth yummy
    zesty

    aboard abroad accent accept access across admire advise aerial affair afford alcove alpaca alpine angler annual anyone appear arcade archer around
    arrive ascend assist attend auburn author avenue aviary awning babble baboon ballad barley batter bazaar beagle beaker beanie beaten beetle behave
    behind belong beluga beside billow binder bitter blouse bobcat bonbon bonnet bonsai borrow botany bother bouncy bowtie boxcar boxing breath breezy
    brunch bubbly buckle budget buffet bumper bundle burger bushel buzzer bygone cabana cackle caddie calmly campus canary candid canine canopy cardio
    carton cashew casual catnip caviar cellar cement cereal chaise chance change chatty cheesy chilly choice choose choral chrome chunky cicada circus
    classy client closet cloudy clumsy collar collie colony colors column comedy costly cougar county couple coupon course cowboy cozily cradle creamy
    credit crispy cruise crunch cuckoo cuddle cuddly cursor curtsy cymbal dahlia dancer dapper debate decade decent deduce deeply define deluxe demand
    depart depend deputy detect dimple dinghy direct divide diving dollar donate doodle dreamy duffel dugout during dynamo eatery eating echoes eclair
    eighty elapse elated eleven embark emblem emerge employ enamel encore engage entire eraser errand evolve except excite exhale exotic expand expect
    export extend eyelid facial fajita fallen feline fennel ferret fiddle fidget figure finale finite fizzle flavor fleece floral fluent fluffy flurry
    fondue forage forget formal format freely fridge friend frisky froggy frolic frosty fruity frying funnel fusion gaggle galley gallon gander garage
    gazebo gelato genius gerbil giggle ginger gladly glance glassy glossy goalie golfer gopher graham grassy grater groove groovy grouse growth gutter
    hairdo hangar hanger happen hardly header health hearth hearty heater heaven herbal herder heroic hiccup hiking hockey holder hooray hotdog hourly
    hummus hunger hurdle hurrah hyphen icicle iguana impala import income indeed indigo indoor inhale invest invite iodine jackal jaunty jersey jester
    jockey jogger jostle jovial joyful joyous juggle juicer jumper justly karate kennel keypad kimchi kimono kindly knight latter laurel lavish layout
    league legume length lentil lichen likely litter locker logger loosen loquat lotion lounge lovely lupine luxury magpie makeup mallet manage manner
    mantis mantle maraca marker marlin marmot maroon mascot matrix mature medley mellow mental midday midway mighty millet minnow mirage mixing mobile
    modest morale mortar mousse mumble muscle mussel mutual muzzle mystic nachos native nearly neatly nectar nephew nestle newest nibble ninety noodle
    normal notion nougat novice nozzle nugget nuzzle oblong occupy ocelot octave olives omelet onward oodles opaque opener option orator ornate osprey
    outfit outing output oxford oxtail pantry papaya pastel pastry patrol patron paused pebbly pectin permit petite pewter photon phrase picker pickle
    pickup piglet pigpen pillar pixels pizzas placid plains plaque please plenty plucky plunge plural podium poetic poised police pollen pompom ponder
    poodle porter postal poster potion pounce praise prance prefer prefix prince profit prompt proper puddle puffin pulley pumice puppet purify purity
    putter python quaint quarry quench quiche quince quirky quiver quokka racing racket radish radius raffle rafter ramble random ranger rarely rather
    ravine reader really recall recent recipe recite refill refine refuge refund regain regard reggae relate relief relish remedy remote remove replay
    resort retail reveal revere review revise revive reward rhythm richly riding robust rookie roster rowing rudder ruffle rugged rumble runway rustic
    rustle safari safely salary salute savory scenic school screen scribe script scroll scurry search seeker seesaw seldom select senior sequel sequin
    serene series sesame settle shaggy should shovel shower shrimp siesta simmer simply single sitcom sitter sizzle skater skiing slalom sleepy sleeve
    sleigh slogan slowly sneeze snooze social softly sonata sonnet soothe sorbet speech speedy sphere sphinx sporty sprint spruce squash squeak squirt
    stable stanza staple starry stereo sticky stilts stitch strand streak stride string stripe stroll sturdy subtle suburb suffix summon sundae sunken
    sunlit suntan superb survey swirly swivel syntax tailor tandem tangle target tassel teacup teapot temper tenant thanks thatch theory thirty thread
    thrill thrive throne tickle timely tinker tinsel tiptoe tissue toffee tomcat tongue toucan trader treaty trendy tricky trifle tripod trivia trowel
    tryout tubing tulips tumble turnip tuxedo typing typist umpire unfold unlike unlock unveil unwind unwrap upbeat update uphill upland uplift upload
    upside uptown upward urchin utmost vacant vanish verify vertex victor videos viewer virtue vision visual volume vortex waddle waiter wallet warmer
    warmly washer watery wealth weasel weekly weight wicker widget wiggle wiggly wintry wobble wobbly wombat wooded woolen woolly worthy wreath wrench
    writer yearly yippee yonder zebras zenith zephyr zigzag zinnia zodiac

    ability account achieve acrobat actress adapter address advance aerobic already anchovy ancient anemone animate another antique anybody apricot
    aquatic archery archway arrange arrival article artwork asphalt athlete average aviator avocado awesome axolotl baggage bagpipe balance balcony
    balloon banquet baroque barrier bassoon bathtub beanbag bedroom bedtime beehive beeswax believe beneath biggest billion biology blender blubber
    boating bobsled bonfire bookend bouquet bowling boyhood bracket bramble bravery breathe breezes brittle brother brownie burrito cabinet caboose
    cadence calypso camping canteen capable capital caption capture caravan caraway careful caribou cartoon cascade cashier catalog catcher catfish
    catwalk caution cayenne ceiling central channel charity charmer chatter checkup cheddar cheetah chemist chowder clarity clatter cleaner clearly
    climber clothes coastal coaster cobbler cockpit codfish comment company compose compost comrade concept consult contain content cooking cookout
    coolest correct counter courier cowbell cowgirl cracker crackle craving creator crinkle critter crochet croquet crouton cruiser crumble crumbly
    crumpet crunchy cupcake curator currant cursive cushion custard cutlery cyclist cypress dancing darling dashing daytime dazzled decimal delight
    dentist deposit deserve desktop dessert develop devoted dewdrop diagram diploma discuss display dogsled dogwood doormat doorway drawing dreamer
    dresser drifter drizzle drizzly droplet drummer duchess durable dynamic earbuds eardrum earnest earring earshot eastern ecology economy educate
    elastic elegant element elevate ellipse embrace emotion emperor empower enchant endless enlarge episode equator errands essence estuary eternal
    exactly examine excited exclaim exhibit explain express extreme eyebrow eyelash faculty falafel fanfare farming farther fashion fastest feature
    fertile festive fiddler fielder fifteen figment finance fireman fishing fitness fixture flannel flicker flipper florist flutist flutter foghorn
    foliage foreign forgive fortune forward founder fragile frazzle freckle freezer freshly frisbee fulfill funfair further garland garment garnish
    gateway gazelle gazette gearbox gelatin general genuine geology gesture getaway gherkin giggles glamour gliding glimmer glimpse glisten glowing
    goggles gondola goodbye gorilla gourmet gradual grammar granary grandma grandpa granite granola graphic grapple grazing griddle grilled grinder
    grizzly grocery gumball gumdrop gymnast habitat haircut hairpin halfway halibut hallway hammock handbag handful happily harness harpist headset
    headway healing heather hectare helpful helping heroine herring hexagon hideout highest hilltop hopeful hostess hotcake however hundred hurdler
    hydrant hydrate hygiene imagery imitate immense impress include indoors inflate initial inquire inquiry insight install instant instead involve
    jackdaw jackets jackpot jaguars jasmine jaywalk jigsaws jogging jubilee juggler jukebox jumping jungles juniper karaoke kayaker ketchup keyhole
    keynote kickoff kinetic knuckle kumquat ladybug landing lasagna lasting lattice laundry learner lecture legible leisure lemming leotard lettuce
    lexicon license lioness located logbook logical longest lookout loyalty luckily luggage lullaby lyrical macrame magenta magical magnify mailbox
    mailman majesty mallard mammals manager manatee mansion maracas mariner marquee masonry massive mastery matinee maximum meander meaning medical
    meerkat meeting melodic mention mermaid merrily microbe migrate mileage milkman mindful minibus minimal minimum minivan miracle mittens monitor
    monocle monsoon monthly mooring muffler musical mustang mystify narrate narwhal natural nervous network newborn nonstop noodles notable notepad
    nothing nourish novelty nozzles numeral nursery oatmeal obelisk observe obvious oceanic octagon octopus odyssey offbeat olympic onstage opening
    operate opinion opossum optical oration orbital orchids oregano organic origami ottoman outback outcome outdoor outline outlook outpost outward
    ovation oversee paddock pageant painter pajamas palette paprika papyrus parable paradox paragon parasol parking parkway parsley parsnip pastime
    pasture pathway patriot peaches peanuts peasant pendant pennant percent perform perfume perhaps petunia phoneme physics pianist piccolo picnics
    pigment pigtail pilgrim pinball pioneer pipette pitcher planned planter plaster plateau platter playful playpen plumage plumber plywood podcast
    pointer polygon pontoon popover popular portion postage postman posture pothole potluck pottery poultry powdery precise predict preface prelude
    premier pretend pretzel prevent preview prickly private proceed produce product profile pronoun prosper proudly proverb pudding purpose pursuit
    puzzled puzzles qualify quantum quartet queenly quetzal quibble quickly quietly quintet quizzes rabbits racecar radiant radical rafting rancher
    ranking rapidly rapport ravioli reading reality realize rebound rebuild receipt receive recital recover redbird redhead redwood refresh regalia
    regatta regular rejoice relaxed release replace replant replica reptile request require reserve resolve respond restful restore reunion reverse
    revolve rewrite rhombus rhubarb ribbons riddles roadway roaring robotic rocking romaine rooster rosebud roundup routine rowboat royalty rubbery
    saffron saguaro sailing sandbar sandbox sapling sardine satchel satisfy saunter sausage savanna sawdust sawmill scallop scamper scarlet scatter
    scenery scented scholar seabird seafood seagull seaport seasick seaside seaweed segment seminar senator sequoia serious service serving session
    settler seventy several shallot shallow shampoo sherbet sheriff shoebox shopper shorten shuffle shutter shuttle sibling sidecar silence similar
    sincere singing sixteen skating sketchy skillet skipper skylark skyline skyward slender slumber smiling snapper sneaker snicker snoring snowman
    snuggle society soloist somehow someone soprano soybean spaniel sparkle sparrow speaker special speckle spinach spinner sponsor spotted squeaky
    squeeze stapler starter startup steamer stencil steward stomach storage stretch striped stripes strudel stumble stylish stylist subject sublime
    succeed suggest sunfish sunroof supreme surfing surgeon surpass suspend sustain sweater sweeper swiftly swimmer synonym tableau tadpole taffeta
    takeoff takeout tangelo tapioca taxicab terrain terrier textile theorem thermal thicket thimble thinker thirsty thistle thrifty toaster tonight
    toolbox toolkit topical topping topsoil totally touring tourism tourist tracker trailer trainer transit trapeze trawler treetop trellis tribute
    trilogy trinket triumph trolley trooper tropics trouble truffle tugboat tuition turbine twinkle twister typhoon typical ukulele unknown unravel
    unusual upgrade upright usually utensil utility vaccine valiant variety various velvety vending veranda verdant version veteran vibrant vibrate
    vinegar vintage violets virtual vitamin vividly voltage voyager vulture waffles walkway wallaby warning waxwing weaving website weekday wetland
    whippet whittle willing winning wishful without witness workout wrapper wrestle wriggle wrinkle writing yodeler zealous zestful zigzags zillion
    zoology zooming

    ambition announce anteroom anything anywhere appetite approach armchair artistic assemble assembly aviation backbone backflip backhand backward
    bakeware ballroom barbecue barefoot barnacle baseline bathrobe bathroom beautify beetroot beginner beverage bicycles birdbath birdsong blooming
    bluebell bluebird blustery bookshop bookworm botanist brighten brightly bulletin bungalow business busybody calculus campsite capybara cardigan
    carousel carriage cassette cautious changing charcoal charisma charming checkers checkout cheerful chestnut chickpea choosing citizens clearing
    cleverly climbing clothing coconuts coleslaw comedian composer concerto concrete confetti consider convince coverage coworker crayfish creation
    crossbow crossing crystals cupboard customer cylinder daffodil database daybreak dazzling decimals decipher deckhand decorate decrease definite
    delegate designer diagonal diameter diligent diplomat director discount disguise distinct district dividend division donation doorbell doorknob
    doorstep doughnut downhill download downpour downtown downward dramatic drumroll dumpling earmuffs educator eggplant eggshell eighteen elegance
    eligible eloquent employee endeavor energize ensemble entrance envision epilogue equality equation espresso estimate evaluate everyday exchange
    exciting exterior eyesight fairness faithful familiar farewell farmhand farmland farmyard feathery figurine finalist firewood fishbowl fishpond
    flagpole flamenco flapjack flexible flippers flotilla flounder flourish flywheel folklore foosball foothill footpath footstep footwear forehead
    forestry fortress fourteen foxglove fraction fragrant frequent frittata frosting fruitful function galoshes gazpacho geranium gigabyte giraffes
    girlhood gleaming glossary glowworm goalpost goodness gossamer governor graceful gracious graduate granddad grandson gravelly greatest greenery
    greeting guidance handball handbook handsome haystack hazelnut headband headline heirloom hesitate hibiscus hideaway historic holidays homeland
    homemade homeroom hometown homeward honeydew hornbill horseman humanity hyacinth identify illusion inchworm increase industry informal innovate
    instinct instruct interact interest interior internal interval inventor inviting irrigate islander jalapeno jamboree joyfully jubilant juggling
    jumpsuit kayaking keepsake keychain kickball kilobyte kilogram kindness knapsack knitting ladybird lakeside laminate lamppost landlord larkspur
    latitude laughing launcher laureate leapfrog learning levitate liberate licorice lifelong lifetime lightest likeable limerick linguini literacy
    littlest lollipop longboat longhorn lukewarm luminary lunchbox lyricist macaroni macaroon mackerel magician magnolia mainland majestic majority
    mandarin mandolin mangrove mariachi marinade marinate matchbox mattress maximize mealtime meatball meatloaf meditate memorial memorize merchant
    meridian meringue metallic meteoric military minstrel misplace moccasin moderate moisture molasses mongoose monogram monorail monument moreover
    mosquito motivate motorist mouthful movement mulberry multiple mustache mystical narrator nautical nautilus navigate newcomer newsroom nickname
    nightcap nineteen nonsense notation novelist numerous nuthatch nutshell obedient obsidian occasion odometer official offshore omelette omnivore
    oncoming onlooker opponent optimism optional organism organist ornament outburst outfield outgoing outreach outsider overalls overcoat overhear
    overlook overpass overtime overture pamphlet pancakes panorama parakeet parallel pavement pavilion paycheck pentagon perceive periodic persuade
    petition pharmacy pheasant pinecone placemat plantain platypus playlist playmate playroom playtime pleasure politely polliwog ponytail popsicle
    porridge portable porthole portrait postpone prairies preserve previous primrose priority probably producer profound prologue property prospect
    province pullover puncture purchase puzzling pyramids quadrant quantity quickest quilting quotient radiance radiator rational readable recorder
    register rehearse reindeer relation relative relaxing reminder renovate reporter resident resource response retrieve reusable rhapsody rhythmic
    rickshaw rigatoni roadside robotics romantic roommate rotation rucksack sapphire scallion scenario schooner scissors scramble scribble sculptor
    seacoast seafarer seafront seaplane seashore seatbelt seedling selfless semester semolina sensible sentence sequence serenade serenity shamrock
    sheepdog shelving shepherd shipmate shipment shopping shortcut shortest showboat showcase showroom siblings sidekick sidewalk sideways signpost
    silently simplify simulate sizzling skillful skipping skydiver skylight smoothie smoothly snapshot sneakers snowbank snowfall snowplow snowshoe
    sociable softness solitude solstice songbird songbook soothing sorcerer spacious sparkler specific specimen speeding speedway spelling spinning
    splendid splendor spotless sprinkle sprinter spyglass squiggle stairway stallion stampede standard stirring stocking stovetop straight strainer
    stranger streamer strength stroller stubborn studious stunning subtract suddenly suitable suitcase sunblock sunshade sunshine superior suspense
    sweeping swimsuit swinging sycamore syllable symbolic symmetry sympathy synopsis tabletop talented tapestry teaching teaspoon teenager telegram
    tempting tendency tentacle terrific textbook textures thankful thirteen thorough threaten timeless tiramisu titanium toboggan tomatoes tortilla
    township toymaker tractors training tranquil transfer tricycle trillion trombone trousers truthful turnpike tutorial tweezers twenties ultimate
    unafraid uncommon undersea unfrozen unicycle untangle upstairs valuable variable vicinity vigorous villager vineyard virtuoso visiting vitality
    vocalist waitress waltzing wanderer wardrobe watchdog watchful waterway wellness westward whenever whiskers windsock wingspan wishbone wisteria
    wizardry wondrous woodpile woodshed woodwind woodwork wordplay workbook wrangler yachting yearbook youngest yourself youthful zucchini

    ambulance amphibian amusement animation anthology apartment appetizer armadillo artichoke asparagus assistant attention aubergine autograph
    automatic backstage backwards badminton ballerina beachball bedspread beginning bicyclist billboard biography biologist birdhouse blackbird
    blizzards bluegrass boardwalk bodyguard bookshelf bookstore buckwheat bumblebee buttercup butternut cafeteria calculate camcorder cameraman
    cardboard caretaker carnation carpenter carpentry casserole catalogue celebrate celebrity celestial cellphone challenge chamomile character
    checklist chemistry chickadee chopstick chronicle circulate classical classmate classwork cliffside clipboard clockwise cloudless clownfish
    clubhouse colleague commander companion component concourse conductor confident connected connector consonant construct container cookbooks
    copyright corkscrew cornbread cornfield cosmology cosmonaut counselor countless courteous crabapple craftsman cranberry croissant crosswalk
    crossword cultivate decorator deodorant departure determine different difficult dimension directory disappear dishcloth dreamland dromedary
    drumstick dungarees duplicate earthworm easygoing ecosystem effective efficient elevation elsewhere enchanted enchilada encounter endurance
    energetic enjoyable enjoyment enlighten entertain escalator essential establish evolution excavator excellent excursion expansion expensive
    expertise explorers extension fairytale farmhouse fascinate fingertip firehouse flashback flashcard flavorful flowerbed flowerpot foolproof
    footprint footstool formation formulate fortunate fragrance framework frequency generator gentleman geologist geometric gladiolus glassware
    goldfinch goodnight grandkids grapevine grassland gratitude gravitate greatness greetings greyhound groceries guacamole guarantee guidebook
    guideline guitarist gymnasium hailstone hairbrush hamburger handcraft handlebar handshake handstand hardcover harmonize harvester hatchling
    headdress headlines headstand heartbeat heartfelt hexagonal hibernate highchair highlight hilarious historian homegrown homestead honeymoon
    hopefully hopscotch horseback houseboat housework hydrangea identical immediate improvise influence ingenious ingenuity inspector intellect
    interpret introduce intuition inventive jackfruit jellybean kilometer lampshade landmarks languages lawnmower legendary leisurely letterbox
    lettering librarian lifeguard lifestyle lightbulb lightness limitless limousine livestock locksmith longitude lunchroom lunchtime luxurious
    magnesium magnetism marmalade marshland meanwhile mechanism medallion megaphone melodious memorable mesmerize messenger metronome microwave
    midsummer migration milkshake moderator momentous monologue motorbike motorboat multitude municipal musically mythology narration narrative
    naturally nectarine newspaper newsstand nightgown nighttime northeast northward nostalgia notebooks numerical objective observant offspring
    operation orangutan organizer originate otherwise ourselves outrigger outskirts overboard overgrown overjoyed overnight oversized panoramic
    paperback paperclip paragraph paramedic parchment partridge patchwork pepperoni percolate perennial performer perimeter permanent persimmon
    petticoat physicist pictorial pinstripe pitchfork playfully playhouse plaything plentiful policeman pollinate porcelain portfolio potential
    powerboat practical precision preschool presenter president priceless principal principle privilege procedure projector prominent pronounce
    provolone puppeteer quickstep quizzical quotation racetrack raincloud rainmaker rainstorm rainwater readiness realistic rearrange recognize
    recommend recording rectangle recycling reflector rehearsal reinforce remainder removable renewable represent reservoir residence resilient
    retriever riceberry riverboat riverside sailboats saltwater sandpaper sandpiper sandstone sandstorm sassafras satisfied saxophone schoolbag
    schoolboy scorecard scrapbook searching seasoning secretary selection sensation sensitive sentiment seventeen shoreline shortcake shortstop
    simulator sincerely sincerity situation skydiving sleepover solitaire something sometimes sourdough spacewalk spearmint specialty spectacle
    spectator speedboat spelunker spherical sprinkler stagehand staircase starboard stargazer statistic steadfast steamboat steamship stockpile
    storybook strategic stringent subscribe substance succulent sugarcane suitcases sunscreen superhero superstar supervise supporter surfboard
    symphonic tableware talkative teakettle technical technique telegraph territory testimony therapist therefore thesaurus threefold thrilling
    tightrope timetable toadstool toothpick tornadoes touchdown trademark trainload transform translate trapezoid traveling treadmill treatment
    treehouse triathlon trumpeter turnstile turquoise twinkling underline undertake unfolding unlimited uplifting variation vermilion viewpoint
    visionary visualize vivacious volcanoes waistcoat wallpaper warehouse washcloth waterfowl waterline welcoming whichever whimsical whistling
    windswept wolverine woodchuck workplace workspace yardstick youngster

    background backstroke birdwatcher birthstone blackberry blackboard breadstick brightness butterfish buttermilk buttonhole calculation calculator
    calligraphy campground candlestick cartoonist centimeter certificate challenger cheerleader cheesecake chimpanzee chinchilla circulation
    citizenship clockmaker cloudberry cobblestone coincidence colorfully commentary commentator comparison complicated compliment composition
    conditioner considerate contestant contribute convertible coordinator cornflower correction correspond cottontail courageous courthouse creativity
    definition delightful department dependable description difference dinnertime discussion dishwasher downstairs downstream dragonfruit drawbridge
    efficiency electrical electrician electronic electronics elementary embroidery enchanting enormously entertainer equestrian especially eucalyptus
    eventually everything everywhere examination excellence excitement exhibition expectation experiment explanation expression expressive eyeglasses
    fairground fashionable fellowship fertilizer fluorescent fluttering footbridge forgiveness forthcoming freshwater fundamental fundraiser
    gentleness geographer geographic gingersnap girlfriend glistening goalkeeper gooseberry graduation grandchild grandparent grandstand grapefruits
    grasshopper gymnastics hairdresser handicraft handwritten harmonious harpsichord helicopters hibernation highlighter honeysuckle horizontal
    horseradish hospitality houseplant hovercraft huckleberry hydroplane illuminate illustrate illustrator impeccable impression impressive individual
    industrial inflatable informative innovation innovative inquisitive insightful instruction instructor interaction interactive interpreter
    invitation irrigation jawbreaker jellybeans journalism kettledrum kindhearted kingfisher kitchenette kookaburra landscaper lemongrass leprechaun
    lightweight linguistics literature locomotion locomotive lumberjack mainstream manufacture marathoner marionette marketplace mastermind meadowlark
    meaningful meditation membership merchandise microchips midfielder millennium millimeter millionaire mindfulness mineralogy miraculous mockingbird
    monumental motivation mountaintop mozzarella multimedia nasturtium nationwide naturalist needlework neighborly newsletter nightlight nightstand
    nonfiction noteworthy nourishment nutcracker nutritious occasional occupation orchestrate originality outdoorsman paddleboard papercraft
    parachutist paraphrase participant participate partnership pasteboard pedestrian penmanship percentage perception percussion perfection
    performance periodical permission persistent personality personalize persuasive pharmacist philosophy picturesque pillowcase pistachios playwright
    pleasantly poinsettia pollination polynomial pomegranate popularity population positivity powerhouse prediction prehistoric procession production
    productive profession proficient progression proportion prosperous protection protective protractor quesadilla quintuplet ratatouille reasonable
    recognition recreation rectangular refreshment relaxation remarkably renovation replacement requirement reschedule researcher resilience
    respectful rhinoceros ringleader ringmaster roadrunner rocketship roundabout salamanders saxophonist scholastic schoolbook schoolgirl schoolmate
    schoolroom schoolwork schoolyard scientific scientists scoreboard scorekeeper screwdriver scrumptious searchlight semicircle sensational
    sensitivity sentimental settlement shopkeeper shortbread sightseeing silhouette silversmith silverware similarity simplicity simulation sketchbook
    smartphone snapdragon snorkeling snowboarder snowmobile somersault soundtrack specialist spellbound spontaneous standstill stargazing stationary
    stationery statistics stegosaurus stepladder storefront storyteller straighten streamline streetlight stretching subtraction successful sufficient
    suggestion summertime superhuman supermarket supersonic supervisor supportive surprising surrounding suspension sweatshirt sweetheart symmetrical
    systematic tablecloth tablespoon tambourine tangerines telescopic thankfully themselves thermostat throughout thunderous tiddlywinks timekeeper
    toothpaste tournament tranquility transformer transistor transition translation translator transplant tremendous trombonist trustworthy tumbleweed
    typography underbrush undercover underground undertaking unforeseen university vegetarian vegetation velocities versatility volleyballs
    warmhearted watchmaker watercolor watercress waterfront waterwheel wheelchair whiteboard wildebeest wildflower wildflowers windbreaker windowpane
    windowsill windscreen windshield windsurfer winterberry wintergreen wonderfully wonderland woodcarving woodcutter woodworking worthwhile
    xylophonist yellowtail yesteryear zoological

    astronautics blackcurrant breathtaking butterscotch checkerboard cheerfulness choreographer choreography chrysanthemum circumference
    congratulation contribution encouragement enthusiastic environmental experimental freestanding friendliness globetrotter granddaughter
    grandparents handkerchief heartwarming hippopotamus instrumental intellectual intelligence intermission introduction investigation investigator
    lighthearted mathematical mathematician measurements metamorphosis meteorologist mountainside multicolored nevertheless oceanographer oceanography
    opportunities participation pediatrician percussionist perpendicular philharmonic preparations productivity pronunciation pumpernickel
    quadrilateral receptionist recommendation representative responsibility revolutionary rhododendron satisfaction schoolteacher shuffleboard
    skateboarder spokesperson sportsmanship storytelling strawberries surprisingly synchronized technological technologist thoughtfulness thundercloud
    traditionally unmistakable velociraptor ventriloquist veterinarian wholehearted
  `);

  const NAMES = list(`Ada Alex Amy Ana Anna Asia Ben Bella Bob Cara Chad China Clara Cody Cuba Dan Dana Dora Earth Eli Ella Emma
    Eva Finn Fiji Gina Grace Greg Hana Hugo India Iris Italy Ivan Jack Jade Jake Japan Jill Juan Kai Kate Kenya Kim Kofi
    Leah Leo Lily Lima Lucy Luna Mars Mary Maya Max Mia Milo Nina Noah Nora Oman Omar Otto Oscar Paris Paul Peru Pluto
    Quinn Rio Rosa Ruby Rome Sam Sara Seth Spain Tara Texas Tim Tina Tom Uma Umar Utah Vera Venus Victor Wade Wendy Will
    Xena Yara Yuki Zane Zara Zoe`);

  // Every adjective reads well with every noun.
  const ADJ = list('red blue green gold silver dark bright cold warm fast slow tiny giant quiet loud old new lost brave calm wild lucky happy icy misty rapid super royal ultra vivid zippy jolly kind noble purple electric yellow orange');
  const NOUN = list('moon star ship comet rocket planet orbit galaxy robot pilot rover laser engine meteor nebula signal beacon eagle tiger falcon wolf dragon river island castle forest valley storm cloud ocean tower garden bridge captain hero unicorn kite jet dog cat fox owl quest zebra yeti');

  const HYPHENATED = list(`well-known high-tech low-tide deep-sea full-moon half-moon red-hot ice-cold warm-up lift-off take-off blast-off
    re-entry zero-g anti-gravity light-year long-range short-term one-way two-way non-stop round-trip part-time full-time
    old-school brand-new top-secret first-class second-hand self-made quick-fix sky-high star-lit sun-dried snow-white
    jet-black dark-blue bright-red sea-green mid-air mid-day all-star up-to-date easy-going hard-working good-natured
    kind-hearted open-minded life-size king-size x-ray t-shirt e-book check-in fly-by stand-by back-up built-in add-on
    voice-over user-friendly water-tight wide-open world-class twenty-one thirty-two forty-five ninety-nine never-ending
    under-sea ultra-light vice-captain wind-up yo-yo zig-zag quarter-final jump-start north-east south-west left-handed`);
  const CONTRACTIONS = list(`don't can't won't isn't aren't wasn't weren't didn't doesn't hasn't haven't hadn't couldn't shouldn't wouldn't
    I'm I'll I've I'd you're you'll you've he's she's it's it'll we're we'll we've they're they'll they've that's there's
    here's what's who's where's how's let's everyone's mustn't needn't today's moon's Earth's nobody's when's`);
  const AFTER = list('here ready late safe home fast early warm close near bright alone calm');

  const SENTENCES = `Stay calm and keep typing.
Launch in 5, 4, 3, 2, 1!
The ice is cracking!
Is anyone out there?
We're running out of time!
Warning: 99% power used.
Send 12 ships to Sector 7.
Your code is Blue-42.
Look up! It's huge.
Hold the line, Captain.
Don't look back now.
Shields are down to 30%.
Fire the plasma cannon!
Can you hear us, Earth?
The moon turned black.
Aim well, then breathe.
Only 3 minutes left!
Turn left at Jupiter.
Meet me at 10:45 tonight.
One more shot, Pilot!
Keep your eyes on the sky.
Nobody types this fast!
What a wild night, team!
Every key counts today.
Our city is safe & warm.
Comet #8 is coming fast.
Quick, zip up your suit!
Jump to warp speed 9!
Great job! Try 2 more.
Under the ice, a light glows.
Very good, but it's not over.
Zoom in on Quadrant X-4.
Good pilots never give up.
Has the storm passed yet?
I can see the sunrise!
Reload, relax, repeat.
Bring 6 maps, 2 ropes, and tea.
Ask Mia: she knows the way.
Low fuel? Use the reserve tank.
The final asteroid is here!
Who left a sock in space?
Mind the gap, tiny rock!
My robot loves pizza & jazz.
Please feed the space cat.
Hot soup at 7:30, OK?
Beep! You have 3 messages.
Wow, that was close!
Open door #4, please.
Penguins can't fly, but you can.
Let's go home by moonlight.
Did you hear that crack?
Add 2 spoons of stardust.
Polar bears say: "Hello!"
Frost on the window: -40 C.
Save 50% of the hot cocoa.
Under 10 seconds to go...
Radio check: 1, 2, 3!
Nice shot! Do it again?
Your scarf is on fire... Joke!
Try the blue key (not the red).
The sun will be back soon.
E-mail the Moon + say hi.
Dance first, think later!
Room 101 is full of snow.
Up, up, and away we go!
Eleven stars = one wish.
Just 1 more; you're so close!
Ice cream? Yes, 2 scoops!
Zero mistakes? Amazing!
Fix the engine @ Dock 5.
Now breathe in... and out.
Every ending is a new start.
Listen: the ice is singing.
Victory tastes like mango!
Knock, knock! Who's there?`.split('\n');

  // ---------- Generators: each takes a context {r} (random 0..1) and gives one text ----------

  const pick = (r, a) => a[Math.floor(r() * a.length)];
  const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  const cap = w => w[0].toUpperCase() + w.slice(1);
  const pad2 = n => String(n).padStart(2, '0');

  const from = arr => r => pick(r, arr);
  const words = (lo, hi) => from(WORDS.filter(w => w.length >= lo && w.length <= hi));
  const map = (gen, f) => r => f(gen(r), r);
  const any = (...gens) => r => pick(r, gens)(r);

  // No vowels and no look-alikes (0 O o, 1 l I), so random text is readable and never spells a word.
  const RND_LETTERS = 'bcdfghjkmnpqrtvwxz';
  const RND_DIGITS = '2345679';
  const RND_SYMBOLS = '@#$%&*!?+=_';
  const BAD = /f[ck]*k|fck|fuk|wtf|stfu|kkk|cnt|cvnt|dck|dkk|btch|bch|sht|shjt|ngr|nggr|fgt|fag|kys|xxx|prn|pnz|ntzi|nzi|cck|cum|kms|gtfo|thc|jzz|tts|ttz|wh0r|69|88|666|420|911/i;
  const chars = (r, set, n) => Array.from({ length: n }, () => pick(r, set)).join('');
  const clean = make => r => { let s; do s = make(r); while (BAD.test(s)); return s; };

  const letterSet = 'abdefghjkmnpqrtuy'; // big and small forms look clearly different
  const bigSmall = r => {
    if (r() < 0.55) { const c = pick(r, letterSet); return r() < 0.5 ? c : c.toUpperCase(); }
    const c = pick(r, 'abcdefghijkmnopqrstuvwxyz'), C = c.toUpperCase();
    return pick(r, [c + C, C + c]);
  };
  const digits = (lo, hi) => clean(r => { const n = int(r, lo, hi); return int(r, 1, 9) + chars(r, '0123456789', n - 1); });
  const oneTwoDigits = any(r => String(int(r, 0, 9)), digits(2, 2));

  const wordNumber = clean(r => pick(r, wordNumberBase) + digits(1, 2)(r));
  const wordNumberBase = WORDS.filter(w => w.length >= 3 && w.length <= 6);
  const camel = r => pick(r, ADJ) + cap(pick(r, NOUN));
  const twoWords = r => pick(r, ADJ) + ' ' + pick(r, NOUN);
  const punctuate = map(words(4, 7), (w, r) => (r() < 0.4 ? cap(w) : w) + pick(r, '.,!?'));

  const zigzag = (w, r) => {
    const odd = r() < 0.5 ? 1 : 0;
    return [...w].map((c, i) => (i % 2 === odd ? c.toUpperCase() : c)).join('');
  };
  const mixedCase = map(words(5, 8), zigzag);
  const year = r => String(int(r, 1900, 2099));
  const date = r => int(r, 1, 12) + '/' + int(r, 1, 28);
  const fullDate = r => int(r, 2000, 2099) + '-' + pad2(int(r, 1, 12)) + '-' + pad2(int(r, 1, 28));
  const time = r => int(r, 1, 23) + ':' + pad2(int(r, 0, 59));
  const decimal = clean(r => int(r, 0, 99) + '.' + int(r, 1, 99));
  const datesTimes = any(year, date, fullDate, time, decimal);
  const contraction = any(from(CONTRACTIONS), r => {
    const c = pick(r, CONTRACTIONS.filter(x => /^(isn't|aren't|wasn't|weren't|I'm|you're|he's|she's|it's|we're|they're|that's)$/.test(x)));
    return c + ' ' + pick(r, AFTER);
  });
  const code = clean(r => chars(r, RND_LETTERS.toUpperCase(), int(r, 1, 3)) + '-' + chars(r, RND_DIGITS, int(r, 2, 3)));

  const randomCase = clean(r => {
    let s;
    do s = [...chars(r, RND_LETTERS, int(r, 5, 8))].map(c => (r() < 0.5 ? c.toUpperCase() : c)).join('');
    while (s === s.toLowerCase() || s === s.toUpperCase());
    return s;
  });
  const sums = r => {
    const a = int(r, 2, 12), b = int(r, 2, 12);
    return r() < 0.5 ? `${a}+${b}=${a + b}` : `${a}*${b}=${a * b}`;
  };
  const symbols = any(
    map(words(4, 7), (w, r) => pick(r, '#@$*_&') + w),
    map(words(4, 7), (w, r) => w + pick(r, ['!', '?', '*', '!!', '?!', '#', '%', '_'])),
    r => '$' + digits(2, 3)(r), r => digits(2, 2)(r) + '%',
    r => pick(r, NOUN) + pick(r, '&+=_*') + pick(r, NOUN),
    sums);
  const password = clean(r => {
    if (r() < 0.5) return cap(pick(r, NOUN)) + pick(r, RND_SYMBOLS) + digits(2, 3)(r);
    // One of each kind, then shuffled.
    const a = [...pick(r, RND_LETTERS).toUpperCase() + pick(r, RND_LETTERS) + pick(r, RND_DIGITS) + pick(r, RND_SYMBOLS),
      ...chars(r, RND_LETTERS + RND_LETTERS.toUpperCase() + RND_DIGITS, int(r, 3, 5))];
    for (let i = a.length - 1; i > 0; i--) { const j = int(r, 0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a.join('');
  });
  // The endings are not real internet domains, so no real address can appear.
  const email = r => {
    const n = pick(r, NOUN), user = pick(r, [() => pick(r, ADJ) + '.' + n, () => pick(r, ADJ) + '_' + n, () => n + digits(1, 2)(r)])();
    return user + '@' + pick(r, list('moon mars luna base orbit comet nova saturn')) + '.' + pick(r, list('ship crew rover planet'));
  };
  const longSentenceWords = map(words(9, 14), (w, r) => pick(r, [cap(w), w.toUpperCase(), cap(w) + pick(r, '!?'), w + '_' + digits(2, 2)(r)]));

  const easyMix = any(words(3, 5), from(NAMES), oneTwoDigits);
  const mediumMix = any(words(5, 7), map(words(4, 7), w => w.toUpperCase()), wordNumber, camel, punctuate, digits(3, 4));
  const hardMix = any(words(7, 10), mixedCase, datesTimes, twoWords, from(HYPHENATED), contraction, code);
  const insaneMix = any(words(9, 14), randomCase, symbols, password, email, longSentenceWords);

  // ---------- Levels ----------

  // name, teaches, tip, generator, wpm, count, max, fall
  const L = (name, teaches, tip, gen, wpm, count, max, fall) => ({ name, teaches, tip, gen, wpm, count, max, fall, boss: null });

  const table = [
    ['easy', 'Easy', 'First Light Coast', { name: 'Old One-Eye', phrases: 5 }, [
      L('First Spark', 'Home keys: a s d f and j k l', 'Rest your fingers on A S D F and J K L. Feel the small bumps on F and J.', any(from(HOME_DRILLS), from(HOME_TINY)), 7, 10, 1, 24),
      L('Calm Shore', 'Home row words', 'After each key, bring your finger back to its home key.', from(HOME_WORDS), 8, 11, 1, 23.5),
      L('High Tide', 'Top row words', 'Reach up with one finger. Keep the other fingers at home.', from(TOP_WORDS), 9, 12, 2, 23),
      L('Low Tide', 'Bottom row letters', 'Curl your fingers down to reach Z X C V B N M.', from(BOTTOM_WORDS), 10, 13, 2, 22),
      L('Gull Song', 'Short everyday words', 'Look at the screen, not at your hands.', words(3, 4), 11, 14, 2, 21),
      L('Hello, Captain', 'Names with a capital letter', 'Hold Shift with one hand and press the letter with the other hand.', from(NAMES), 12, 15, 2, 20),
      L('Giants and Ants', 'BIG and small letters', 'Look closely: BIG letters need Shift, small letters do not.', bigSmall, 13, 16, 2, 19.5),
      L('Star Count', 'Numbers 0 to 9', 'Use the same finger for a number as for the letters below it.', oneTwoDigits, 14, 17, 3, 19),
      L('Beach Patrol', 'Words and numbers', 'Go slowly and get it right. Speed comes later.', any(words(3, 5), words(3, 5), oneTwoDigits), 16, 18, 3, 18),
      L('Dawn Breaker', 'Everything so far', 'Breathe out, relax your shoulders, and keep a steady beat.', easyMix, 18, 20, 3, 17)]],
    ['medium', 'Medium', 'Red Mesa', { name: 'Hornhead', phrases: 6 }, [
      L('Dust Trail', 'Words with 5 or 6 letters', 'Read the whole word first, then type it.', words(5, 6), 18, 16, 2, 18),
      L('Canyon Run', 'Words with 5 to 7 letters', 'Press the keys lightly. Soft fingers move faster.', words(5, 7), 20, 17, 2, 17.5),
      L('Mesa Watch', 'Words that start with a capital', 'Let go of Shift before you type the second letter.', map(words(4, 7), cap), 21, 18, 2, 17),
      L('Loud Thunder', 'ALL CAPITALS', 'Press Caps Lock once to turn it on. Press it again when you finish.', map(words(4, 7), w => w.toUpperCase()), 23, 19, 3, 16.5),
      L('Mile Markers', 'Numbers with 2 to 4 digits', 'Say each number in your head as you type it.', digits(2, 4), 24, 20, 3, 16),
      L('Rover Codes', 'A word joined to a number', 'After the number, bring your hands back to F and J.', wordNumber, 26, 21, 3, 15.5),
      L('Camel Caravan', 'Two words joined, like redMoon', 'Press Shift only for the capital letter in the middle.', camel, 27, 22, 3, 15),
      L('Echo Point', 'Words with . , ! and ?', 'Use your right ring finger for the . key. Press Shift + 1 for "!".', punctuate, 29, 23, 4, 14.5),
      L('Red Storm', 'A mix of all Medium skills', 'If you miss a key, stay calm and look at the next letter.', mediumMix, 30, 25, 4, 14.2),
      L('Mesa Falls', 'Everything in Medium', 'Try to keep the same speed from the first letter to the last.', mediumMix, 32, 26, 4, 14)]],
    ['hard', 'Hard', 'Storm City', { name: 'The Rust Machine', phrases: 7 }, [
      L('Skyline', 'Words with 7 or 8 letters', 'Split a long word into small parts, like rain-bow.', words(7, 8), 30, 20, 3, 15),
      L('Neon Bridge', 'Two words with a space', 'Tap the space bar with your thumb.', twoWords, 32, 21, 3, 14.7),
      L("Don't Blink", "Short forms, like don't", "Your right little finger types the ' key.", contraction, 34, 22, 3, 14.4),
      L('Power Lines', 'Words joined with a hyphen', 'Use your right little finger for the - key, next to 0.', from(HYPHENATED), 36, 24, 4, 14),
      L('Clock Tower', 'Years, dates, times and decimals', 'Keep your wrists still and reach up with your fingers.', datesTimes, 38, 25, 4, 13.7),
      L('Radio Tower', 'Codes like RX-78', 'Hold Shift for all the letters, then let go for the - and numbers.', code, 40, 26, 4, 13.4),
      L('Long Boulevard', 'Words with 8 to 10 letters', 'Look one word ahead while your fingers finish this one.', words(8, 10), 42, 28, 4, 13),
      L('Flicker', 'MiXeD cAsE wOrDs', 'Slow down a little. Use the Shift key on the other side from the letter.', mixedCase, 44, 29, 5, 12.7),
      L('Eye of the Storm', 'A mix of all Hard skills', 'Aim for no mistakes. Fixing a mistake costs more time than going slow.', hardMix, 46, 31, 5, 12.3),
      L('Blackout', 'Everything in Hard', 'Shoot the lowest asteroid first.', hardMix, 48, 32, 5, 12)]],
    ['insane', 'Insane', 'Eclipse Ice', { name: 'The Last Eclipse', phrases: 8 }, [
      L('Thin Ice', 'Long words, 9 to 11 letters', 'Type in small groups of letters, like syl-la-bles.', words(9, 11), 45, 26, 4, 13),
      L('Deep Freeze', 'Very long words, up to 14 letters', 'Keep a steady beat. Do not rush the easy parts.', words(10, 14), 48, 27, 4, 12.7),
      L('Strange Signs', 'Symbols: @ # $ % & * ! ? + = _', 'Most symbols are Shift plus a number. Learn two or three each day.', symbols, 51, 29, 4, 12.3),
      L('White Noise', 'Random letters, big and small', 'You cannot guess the next letter, so read each one.', randomCase, 54, 30, 5, 12),
      L('Loud Glacier', 'Long words with capitals and symbols', 'Use Caps Lock for whole words and Shift for single letters.', longSentenceWords, 57, 32, 5, 11.6),
      L('Frozen Vault', 'Password texts', 'Look for the word or pattern inside, then type each part.', password, 61, 33, 5, 11.3),
      L('Aurora Mail', 'Email addresses', 'The @ sign is Shift + 2. The _ sign is Shift + the - key.', email, 64, 35, 5, 11),
      L('Shatter', 'Codes, times and symbols', 'Rest your hands for a moment between rounds. Shake them out.', any(symbols, password, datesTimes, code, randomCase), 68, 37, 6, 10.7),
      L('Totality', 'A mix of all Insane skills', 'Trust your fingers. They know the keys now.', insaneMix, 71, 38, 6, 10.3),
      L('Last Light', 'Everything you know', 'Read the next word while you type this one.', insaneMix, 75, 40, 6, 10)]],
  ];

  const bossGen = [
    any(words(4, 5), from(NAMES), digits(2, 2)),
    any(map(words(5, 7), w => w.toUpperCase()), wordNumber, camel, map(words(6, 7), cap), punctuate),
    any(twoWords, r => pick(r, ADJ) + ' ' + twoWords(r), r => cap(twoWords(r)) + ' ' + code(r), r => contraction(r) + '!', r => pick(r, HYPHENATED) + ' ' + pick(r, NOUN), mixedCase),
    from(SENTENCES),
  ];

  const gens = table.map(t => t[4].map(l => l.gen));
  const sectors = table.map(([id, name, place, boss, levels]) => {
    levels.forEach(l => delete l.gen);
    levels[9].boss = boss;
    return { id, name, place, levels };
  });

  // ---------- Public ----------

  function weakness(text, weak) {
    let sum = 0;
    for (const c of text) sum += weak[c] ?? weak[c.toLowerCase()] ?? 0;
    return sum / text.length;
  }

  // Up to `want` new texts whose first letter is free. `repeat` is a free one that was used lately.
  function draw(gen, avoid, recent, rng, want, tries = 20000) {
    const used = new Set(recent), good = [];
    let repeat, last;
    // Rare first letters can need many tries; normal play needs only 4 to 10.
    for (let i = 0; i < tries && good.length < want; i++) {
      last = gen(rng);
      if (avoid.has(last[0].toLowerCase())) continue;
      if (used.has(last)) repeat = repeat || last; else good.push(last);
      if (i > 300 && good.length) break;
    }
    return { good, repeat, last };
  }

  function next(sector, level, opts = {}) {
    const { avoid = new Set(), recent = [], weak = {}, progress = 0.5, rng = Math.random } = opts;
    const { good, repeat, last } = draw(gens[sector][level], avoid, recent, rng, 4);
    if (!good.length) return repeat || last;
    const helpWeak = rng() < 0.6 ? 3 : 0;
    const longest = Math.max(...good.map(t => t.length));
    let best, bestScore = -Infinity;
    for (const t of good) {
      const score = rng() + 1.2 * (progress - 0.5) * (t.length / longest) + helpWeak * weakness(t, weak);
      if (score > bestScore) { best = t; bestScore = score; }
    }
    return best;
  }

  const effort = t => [...t].reduce((n, c) => n + (/[a-z ]/.test(c) ? 1 : 1.7), 0);

  // The last phrases of each sector, so the next boss brings new ones.
  const lastPhrases = [[], [], [], []];
  function bossPhrases(sector, rng = Math.random) {
    const n = sectors[sector].levels[9].boss.phrases, out = new Set(), old = lastPhrases[sector];
    for (let i = 0; out.size < n; i++) { const p = bossGen[sector](rng); if (i > 2000 || !old.includes(p)) out.add(p); }
    lastPhrases[sector] = [...old, ...out].slice(-32);
    return [...out].sort((a, b) => effort(a) - effort(b));
  }

  // ---------- Practice: texts full of the keys the player asked for ----------

  const PAIRS = { '(': '()', ')': '()', '[': '[]', ']': '[]', '{': '{}', '}': '{}', '<': '<>', '>': '<>', '"': '""' };
  const BEFORE = '#@$&~^\\|'; // these signs come before a word, the others after it
  const short36 = words(3, 6), spaced = clean(r => { let t; do t = twoWords(r); while (t.length > 12); return t; });

  // The words with the biggest share of the keys, best first, only the good ones.
  function richest(pool, has, long) {
    const scored = pool.map(w => [w, [...w].filter(c => has.has(c)).length / w.length + long * Math.min(w.length, 8)]);
    return scored.sort((a, b) => b[1] - a[1]).slice(0, 40).map(x => x[0]);
  }

  function practice(opts) {
    const o = opts || {}, avoid = new Set(o.avoid || []), recent = [...(o.recent || [])], rng = o.rng || Math.random;
    const progress = Number.isFinite(o.progress) ? o.progress : 0.5, early = progress < 0.3;
    const keys = [...new Set(o.keys || [])].filter(k => /^[ -~]$/.test(k));
    const has = new Set(keys), digitKeys = keys.filter(k => /\d/.test(k));
    const free = w => !avoid.has(w[0].toLowerCase()) && !recent.includes(w);
    const some = a => (a.length ? pick(rng, a) : null);

    // One text for key k, or null.
    function forKey(k) {
      if (early && k !== ' ' && rng() < 0.35) {
        const o2 = pick(rng, [...keys, ...'fjdk'].filter(c => c !== k && c !== ' '));
        const t = pick(rng, [k + o2 + k, o2 + k + o2, k + k + o2, k + o2 + k + o2]);
        return BAD.test(t) ? null : t;
      }
      if (k === ' ') return spaced(rng);
      if (/[a-z]/.test(k)) {
        const pool = WORDS.filter(w => w.includes(k) && w.length <= 12 && free(w)), easy = early ? pool.filter(w => w.length <= 5) : [];
        return some(richest(easy.length ? easy : pool, has, 0.04 * progress));
      }
      if (/[A-Z]/.test(k)) {
        const low = k.toLowerCase(), names = [...NAMES, ...WORDS.filter(w => w[0] === low && w.length <= (early ? 6 : 10)).map(cap)].filter(w => w[0] === k && free(w));
        // The first letter is taken by another rock: the capital goes inside a word in capitals.
        return some(names) || some(WORDS.filter(w => w.includes(low) && w.length <= 7).map(w => w.toUpperCase()).filter(free));
      }
      if (/\d/.test(k)) {
        const a = [k, ...Array.from({ length: int(rng, 1, 3) }, () => (rng() < 0.7 ? pick(rng, digitKeys) : String(int(rng, 0, 9))))];
        for (let i = a.length - 1; i > 0; i--) { const j = int(rng, 0, i); [a[i], a[j]] = [a[j], a[i]]; }
        const t = rng() < 0.5 ? a.join('') : short36(rng) + a.slice(0, 2).join('');
        return t.includes(k) && !BAD.test(t) ? t : null;
      }
      if (k === "'") return some(CONTRACTIONS);
      if (k === '-' && rng() < 0.7) return some(HYPHENATED.filter(w => w.length <= 12));
      const w = short36(rng), p = PAIRS[k];
      // Another rock may start with this sign already: then the sign goes last.
      if (avoid.has(p ? p[0] : k)) return w + (p || k);
      return p ? p[0] + w + p[1] : BEFORE.includes(k) ? k + w : w + k;
    }

    let repeat;
    for (let i = 0; keys.length && i < 60; i++) {
      const t = forKey(pick(rng, keys));
      if (!t || avoid.has(t[0].toLowerCase())) continue;
      if (!recent.includes(t)) return t;
      repeat = repeat || t;
    }
    if (repeat) return repeat;
    const { good, repeat: again, last } = draw(words(3, 7), avoid, recent, rng, 1, 3000);
    return good[0] || again || last;
  }

  // ---------- Minions: 3 to 5 characters in the style of the sector ----------

  const w35 = words(3, 5), w34 = words(3, 4), dig1 = r => String(int(r, 1, 9));
  const zig45 = map(words(4, 5), zigzag);
  const wordDigit = map(w34, (w, r) => w + dig1(r));
  const small = [
    w35,
    any(w35, w35, map(w35, cap), digits(3, 4), wordDigit),
    any(zig45, wordDigit, map(w35, cap), map(w35, w => w.toUpperCase()), clean(r => chars(r, RND_LETTERS.toUpperCase(), int(r, 1, 2)) + '-' + chars(r, RND_DIGITS, int(r, 1, 2))), time),
    any(map(w34, (w, r) => w + pick(r, '!?*#%_')), map(w34, (w, r) => pick(r, '#@$*_&') + w), r => '$' + digits(2, 3)(r), r => digits(2, 2)(r) + '%',
      r => { const a = int(r, 1, 4), b = int(r, 1, 5); return `${a}+${b}=${a + b}`; },
      clean(r => chars(r, RND_LETTERS, 2) + pick(r, RND_LETTERS).toUpperCase() + pick(r, RND_DIGITS) + pick(r, RND_SYMBOLS)), zig45),
  ];
  function minion(sectorIndex, opts) {
    const o = opts || {}, s = Math.min(3, Math.max(0, Math.floor(sectorIndex) || 0));
    const { good, repeat, last } = draw(small[s], new Set(o.avoid || []), [...(o.recent || [])], o.rng || Math.random, 1, 4000);
    return good[0] || repeat || last;
  }

  // ---------- Story ----------

  // Two sentences when a sector opens for the first time.
  const story = [
    ['Rocks are falling on the quiet beach, and the gulls are very upset about their lunch.', 'Type the words you see, and your plasma cannon will turn the rocks into shiny dust.'],
    ['Welcome to Red Mesa, where the sand is warm and the camels are never in a hurry.', 'The rocks are bigger here, so take a deep breath and watch for capital letters.'],
    ['It always rains in Storm City, but the lights are pretty and the noodles are great.', 'The rocks like to hide in the clouds, so keep your eyes open and your socks dry.'],
    ['Far in the north, the moon has covered the sun, and even the snowmen wear scarves.', 'Only the best typists come this far, so warm up your fingers and bring back the light.'],
  ];
  const ending = ['The last rock is gone, the sun is back, and the whole planet is dancing in its pajamas.', 'You did it with only ten fingers, so give each one a big thank you!'];

  const Content = { sectors, next, bossPhrases, practice, minion, story, ending, words: WORDS };
  if (typeof window !== 'undefined') window.Content = Content;
  if (typeof module !== 'undefined') module.exports = Content;
})();
