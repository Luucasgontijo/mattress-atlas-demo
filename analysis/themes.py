"""Theme list for Mattress Atlas.

Each theme was grouped from the labels the AI answers give their own sections
(headings, bold lead-ins, "Label:" bullets). build.py prints which discovered
labels fall under each theme, so the grouping can be checked against the data.

A theme matches an answer when one of its patterns appears in the answer text
(word boundaries, case-insensitive). It counts once per engine answer.
"""

THEMES = [
    {
        "id": "position", "name": "Sleeping position",
        "plain": "Side, back, stomach or combination sleeping, and how it changes the right mattress.",
        "patterns": [
            r"(?:side|back|stomach|combination|combo)[- ]sleep(?:er|ers|ing)",
            r"sleep(?:ing)? (?:position|style)s?",
            r"sleep (?:on|in) (?:your|my|their|his|her) (?:side|back|stomach)",
            r"how do you (?:usually |normally |primarily |typically )?sleep",
        ],
    },
    {
        "id": "firmness", "name": "Firmness and feel",
        "plain": "How firm or soft the mattress should feel, from plush to extra firm.",
        "patterns": [
            r"(?<!mattress )firm(?:ness|er|est)?(?! (?:budget|deadline|rules?|limit|commitment|answer|price|spending|grip))", r"plush(?:er)?", r"medium[- ]firm",
            r"(?:too|very|extra|ultra) soft", r"soft(?:er)? (?:mattress|mattresses|bed|surface|feel|side|option)",
            r"(?:mattress|preferred|overall) feel", r"feel do you prefer",
        ],
    },
    {
        "id": "materials", "name": "Materials and construction",
        "plain": "Memory foam, latex, hybrid or innerspring, and the layers and coils inside.",
        "patterns": [
            r"memory[- ]foam", r"latex", r"hybrids?", r"innerspring", r"all[- ]foam", r"poly[- ]?foam",
            r"pocket(?:ed)? coils?", r"(?:individually )?wrapped coils?", r"coils?", r"(?<!box )springs?",
            r"comfort layers?", r"support (?:core|layer)s?", r"transition layers?",
            r"(?:gel|copper|graphite|charcoal)[- ]infused", r"(?:type|kind) of mattress", r"mattress types?", r"foams?", r"materials?", r"(?:pillow|euro)[- ]tops?", r"coil counts?",
        ],
    },
    {
        "id": "weight", "name": "Body weight",
        "plain": "How much the sleeper weighs, and why heavier or lighter people need different support. General talk of a mattress spreading body weight does not count.",
        "patterns": [
            r"(?:depending on|based on|consider|considering|for|match(?:es|ing)?|relative to|and) (?:your|their|the sleeper's|a sleeper's) (?:body )?weight", r"(?:higher|lower|heavier|lighter|average|combined|total) body weight",
            r"body weight (?:of|over|under|above|below|class\w*|categor\w*|range|groups?|matters|plays)", r"body types?", r"weight (?:class\w*|categor\w*|range)s?",
            r"(?:heavier|lighter|heavy|petite|plus[- ]size[d]?|larger|bigger) (?:sleeper|person|people|individual|bodies|adult)s?", r"combined weight", r"weight of (?:the )?(?:sleepers?|people|person|occupants)",
            r"(?:over|under|above|below|more than|less than|between|around) \d{2,3}\s?(?:lbs?|pounds)", r"\d{2,3}\+?\s?(?:lbs?|pounds) (?:or more|and up|or less|or under|sleepers?|people|person|individuals?|adults?)",
            r"how much do you weigh", r"(?:you|they) weigh (?:\d|more|less|over|under|around|about|roughly)",
        ],
    },
    {
        "id": "price", "name": "Budget and price",
        "plain": "What a mattress costs, what to spend and what counts as good value.",
        "patterns": [
            r"budget(?:s|ing)?", r"price[sd]?", r"pricing", r"pricier", r"costs?", r"costly", r"afford\w*",
            r"expensive", r"inexpensive", r"cheap(?:er|est|ly)?", r"\$\s?\d", r"value for (?:the )?money", r"(?:best|good|great|better) value", r"worth the (?:money|price|extra|investment|splurge)", r"spend(?:ing)? (?:\$|more|less|around|about|between|at least|up to|on)", r"how much (?:to|should (?:you|i)) spend",
        ],
    },
    {
        "id": "pain", "name": "Pain and health",
        "plain": "Back, hip, shoulder or joint pain, and conditions such as arthritis or sleep apnea.",
        "patterns": [
            r"pains?", r"painful", r"aches?", r"aching", r"sore(?:ness)?", r"(?:neck|back|joint|muscle|morning|shoulder|hip) stiffness", r"stiff (?:neck|back|joints?|shoulders?|hips?)", r"wake up stiff", r"arthritis",
            r"sciatica", r"numb(?:ness)?", r"tingling", r"fibromyalgia", r"chiropract\w*", r"physical therap\w*",
            r"sleep apnea", r"acid reflux", r"pregnan\w*", r"scoliosis", r"injur(?:y|ies)",
        ],
    },
    {
        "id": "pressure", "name": "Pressure relief",
        "plain": "Cushioning that takes pressure off shoulders and hips.",
        "patterns": [r"pressure[- ](?:relief|reliev\w*|points?|buildup|build-up)", r"reliev\w* pressure", r"contour\w*"],
    },
    {
        "id": "spine", "name": "Spinal alignment and support",
        "plain": "Keeping the spine aligned, and back, lumbar and zoned support for the body.",
        "patterns": [r"spinal", r"spines?", r"lumbar", r"zoned (?:support|lumbar|coils?|design)", r"(?:spinal|spine|body|neutral|proper|natural|healthy|hip|shoulder|poor) alignment", r"alignment (?:of|for) (?:your|the) (?:spine|body|hips|back)", r"align(?:s|ed|ing)? (?:your|the) (?:spine|body|hips|back)", r"keep(?:s|ing)? (?:your |the )?(?:spine|body|back) (?:aligned|straight|neutral)", r"(?:back|lower[- ]back|hip|spinal|spine) support", r"(?:proper|good|adequate|enough|better|more) support for (?:your|the) (?:back|body|spine|hips)", r"supportive enough", r"(?:hips?|midsection|lower back) (?:sinks?|sags?)"],
    },
    {
        "id": "heat", "name": "Sleeping hot and cooling",
        "plain": "Heat retention, breathable materials and cooling features.",
        "patterns": [
            r"sleep(?:s|ing)? hot", r"hot sleepers?", r"cooling", r"cooler", r"(?:body|sleep|sleeping|surface) temperature", r"temperature[- ](?:regulat\w*|control\w*|neutral|sensitive)", r"regulat\w* (?:your |body |sleep )?temperature", r"heat[- ]?(?:retention|retaining|trapping|buildup|build-up|dissipat\w*)", r"(?:trap|traps|trapping|retain|retains|retaining|hold|holds|holding|absorb\w*) (?:body )?heat",
            r"breathab\w*", r"(?:improves?|better|more|promotes?|allows?|increases?|good|great) airflow", r"airflow (?:through|between|within|in the)", r"night sweats?", r"sweaty", r"wake up (?:sweating|sweaty|hot)", r"overheat\w*", r"run(?:s|ning)? (?:hot|warm)",
        ],
    },
    {
        "id": "partner", "name": "Couples and motion",
        "plain": "Sharing the bed: motion transfer, a partner's different needs, split firmness.",
        "patterns": [
            r"motion (?:isolation|transfer|disturbance)", r"isolat\w* motion", r"(?:your|a|my|bed|sleep|sleeping|their) partners?(?:'s)?", r"partner's", r"couples?(?! of)",
            r"share (?:a|the|your) bed", r"bed[- ]?mates?", r"(?:dual|split) (?:firmness|comfort|king|queen)",
        ],
    },
    {
        "id": "edge", "name": "Edge support",
        "plain": "How sturdy the mattress edge is for sitting and sleeping near it.",
        "patterns": [r"edge support", r"reinforced (?:edges?|perimeter)", r"perimeter (?:support|coils?)", r"edge (?:collapse|sag\w*|stability|reinforcement)", r"(?:sturdy|strong|firm|weak|soft|solid|stable) edges?", r"edges? (?:collapse|sag|sink|hold up)", r"roll(?:ing)? off"],
    },
    {
        "id": "lifespan", "name": "Durability and when to replace",
        "plain": "How long a mattress lasts, sagging and wear, and when it is time for a new one.",
        "patterns": [
            r"durab\w*", r"lifespan", r"life span", r"(?<!spine )(?<!hips )(?<!back )(?<!body )(?<!to )sag(?:s|ging|ged)?", r"body impressions?", r"indentations?",
            r"(?:loss of|lose|loses|losing) support", r"wear(?:s|ing)? out", r"worn[- ]out", r"how old",
            r"replace (?:your|a|the|their) mattress", r"replac\w* (?:every|after)", r"\d+\s?(?:to|-|–)\s?\d+ years",
            r"last(?:s|ed)? (?:about |around |roughly )?(?:\d+|seven|eight|ten|longer)",
        ],
    },
    {
        "id": "trial", "name": "Trial, returns and warranty",
        "plain": "Sleep trials, return rules and fees, refunds and warranties.",
        "patterns": [
            r"(?:sleep|home|in-home|risk-free) trials?", r"trial periods?", r"\d+[- ]night", r"return(?:s|ed|ing)? (?:polic\w*|fees?|window|process|it)",
            r"refund\w*", r"warrant(?:y|ies)", r"money[- ]back", r"return (?:the|a|your) mattress", r"(?:non[- ])?returnable", r"(?:trial|return) window", r"exchange polic\w*",
        ],
    },
    {
        "id": "safety", "name": "Certifications and chemicals",
        "plain": "CertiPUR-US, Greenguard, GOLS and OEKO-TEX labels, off-gassing, fiberglass and organic materials.",
        "patterns": [
            r"certipur(?:-us)?", r"greenguard", r"gols", r"gots", r"oeko[- ]tex", r"made safe", r"fiberglass",
            r"off[- ]?gass\w*", r"chemicals?", r"toxic\w*", r"non[- ]toxic", r"\bvocs?\b", r"organic", r"flame[- ]retardants?", r"fire barriers?",
        ],
    },
    {
        "id": "size", "name": "Mattress size",
        "plain": "Choosing a size from twin to California king, dimensions, and room for the sleepers. A size named only as a price or spec reference does not count.",
        "patterns": [
            r"what size", r"which size", r"right size", r"size (?:up|down)", r"(?:bigger|larger|smaller|wider|longer) (?:bed|mattress)",
            r"(?:twin|full|queen|king|twin xl|cal(?:ifornia)? king)(?:[- ]size)? (?:vs\.?|versus) (?:a |an )?(?:twin|full|queen|king|cal|california|split)",
            r"(?:choos|pick|decid|select)\w* (?:a |the |between |on )?(?:\w+ )?(?:sizes?|queen|king|twin|full)(?! (?:mattress|bed)es? (?:that|with))", r"split kings?", r"twin xl", r"\d{2}\s?(?:″|\"|in\.?|inches)?\s?(?:x|×|by)\s?\d{2}",
            r"room to stretch", r"upgrad\w* (?:to|from) a (?:queen|king|full|twin)", r"(?:fit|fits) (?:in )?(?:your|the|a small) (?:room|bedroom)", r"size (?:guide|chart|comparison)s?", r"(?:enough|more) (?:room|space) for (?:two|both|you|a partner|kids|pets)",
        ],
    },
    {
        "id": "base", "name": "Bed base and foundation",
        "plain": "Box springs, slats, platform and adjustable bases under the mattress.",
        "patterns": [
            r"box springs?", r"(?<!sleep )(?<!supportive )(?<!structural )foundations?(?! of )", r"bed frames?", r"(?:adjustable|platform) (?:bases?|beds?|frames?)",
            r"slats?", r"bunkie boards?", r"bed bases?",
        ],
    },
    {
        "id": "breakin", "name": "Break-in and adjustment",
        "plain": "The weeks a new mattress needs to soften and the body needs to adjust.",
        "patterns": [r"break[- ]in", r"breaking (?:it )?in", r"adjustment period", r"(?:adjust|adjusting|get used|getting used) to (?:a|the|your) new mattress", r"give it time"],
    },
    {
        "id": "toppers", "name": "Toppers, protectors and care",
        "plain": "Toppers to change the feel, protectors, rotating and cleaning.",
        "patterns": [r"toppers?", r"mattress pads?", r"protectors?", r"rotat(?:e|ing|ion)", r"flip(?:ping|pable)?", r"(?:clean|cleaning|spot[- ]clean\w*) (?:your|a|the|my) mattress", r"stain[- ]?(?:resistant|removal|remover)", r"(?:remove|removing|clean|cleaning) (?:a |the )?stains?", r"(?:removable|washable|machine[- ]washable) covers?"],
    },
    {
        "id": "trust", "name": "Reviews and testing",
        "plain": "Whether review sites can be trusted, affiliate money, independent lab testing.",
        "patterns": [
            r"(?:customer|user|owner|verified|online|independent|expert|professional|third[- ]party|unbiased|mattress|product|amazon|reddit|honest|fake|paid|sponsored|negative|positive|long[- ]term|real|editorial) reviews?", r"reviews? (?:sites?|websites?|from|by|on|say|mention|praise|complain)", r"reviewers?", r"read(?:ing)? (?:the |through )?reviews", r"star ratings?", r"(?:test|tests|tested|testing) mattresses", r"affiliate\w*", r"sponsored", r"unbiased", r"independent(?:ly)? test\w*",
            r"lab[- ]test\w*", r"consumer reports", r"wirecutter",
        ],
    },
    {
        "id": "buying", "name": "Where and when to buy",
        "plain": "Stores versus online brands, trying in person, sales and discounts.",
        "patterns": [
            r"in[- ]store", r"(?:visit|visiting|go to|going to|in|at|walk into) (?:a |the |your local )?(?:showroom|mattress store|retail store|local store)s?", r"(?:local|brick[- ]and[- ]mortar|furniture|department|big[- ]box|physical) (?:stores?|retailers?|showrooms?)",
            r"try (?:it|them|one|mattresses|a mattress) (?:out )?in (?:person|a store|store)", r"online (?:brands?|retailers?|stores?|only|shopping|purchases?)", r"(?:buy|bought|order|ordered|purchas\w*) (?:\w+ ){0,3}online", r"direct[- ]to[- ]consumer",
            r"black friday", r"memorial day", r"labor day", r"presidents'? day", r"holiday (?:sales?|weekends?)", r"discount\w*", r"coupons?", r"promo(?:tion|tional)? codes?",
            r"negotiat\w* (?:the |a |on )?(?:price|deal|discount)", r"(?:you can|try to|room to|able to) negotiate", r"haggl\w*",
            r"(?:where|when) to buy", r"best time to buy", r"(?:on|goes on|go on) sale", r"(?:seasonal|clearance|floor[- ]model|big) sales?", r"(?:best|good|great|better) deals?", r"price[- ]match\w*",
        ],
    },
    {
        "id": "delivery", "name": "Delivery and setup",
        "plain": "White-glove delivery, unboxing a compressed mattress, old mattress removal.",
        "patterns": [
            r"deliver(?:y|ies) (?:options?|fees?|windows?|dates?|times?|service|teams?|crew|appointment|charges?|costs?|delays?)", r"(?:free|white[- ]glove|in[- ]home|curbside|threshold) (?:delivery|shipping)", r"white[- ]glove", r"unbox\w*",
            r"(?:arrives?|ships?|shipped|comes?|delivered) (?:\w+ ){0,2}(?:compressed|rolled|in a box|boxed|vacuum[- ]sealed)", r"compressed (?:and |in(?:to)? (?:a )?|for )(?:box|boxed|shipping|rolled)",
            r"(?:to|will|can|needs? to) (?:fully )?expand", r"expansion time", r"set[- ]?up (?:service|fees?)", r"(?:bed|frame|base) assembly", r"assembl(?:e|ing) (?:the |your )?(?:bed|frame|base)",
            r"old mattress removal", r"(?:remove|removal of|haul(?:s|ed|ing)? away) (?:your |the )?old mattress", r"shipping (?:costs?|fees?|times?|delays?)", r"delivered to your (?:door|home|room)",
        ],
    },
    {
        "id": "age", "name": "Age and older sleepers",
        "plain": "How needs change with age, and mattresses for seniors.",
        "patterns": [r"older (?:adults?|sleepers?|people|individuals|bodies)", r"seniors?", r"elderly", r"as (?:you|we|people) (?:age|get older|grow older)", r"older (?:person|man|woman|men|women)", r"(?:over|after|past) (?:50|55|60|65|70)(?! (?:lbs?|pounds|nights|days|inches|%))"],
    },
    {
        "id": "allergy", "name": "Allergies and hygiene",
        "plain": "Dust mites, allergens, mold and bed bugs.",
        "patterns": [r"allerg\w*", r"dust mites?", r"hypoallergenic", r"mold(?:y)?(?! (?:to|around|itself|your|the))", r"mildew", r"bed ?bugs?", r"(?<!for )(?<!due to )hygien\w*(?! (?:laws?|reasons?|regulations?|rules?))"],
    },
]

# Brands and products named in answers. Retailers are kept apart from mattress brands.
# Short words a model uses to name a theme, which the passage rules would only catch inside a sentence.
# Used to sort model-named subjects (the n8n run and the Mac mini pass) into themes.
SUBJECT_ALIASES = {
    "position": r"position", "firmness": r"firm|soft|feel|bounce|responsive", "materials": r"material|foam|latex|coil|hybrid|spring|construction|layer|mattress type",
    "weight": r"weight|heavy|heavier|body type", "price": r"price|cost|budget|value|afford", "pain": r"pain|ache|health|medical", "pressure": r"pressure", "spine": r"spine|spinal|alignment|support",
    "heat": r"heat|cool|temperature|hot|breath", "partner": r"partner|couple|motion", "edge": r"edge", "lifespan": r"durab|lifespan|sag|replace|longevity|wear",
    "trial": r"trial|return|warrant|refund", "safety": r"certif|chemical|toxic|off-?gas|organic|fiberglass|flame", "size": r"size|dimension",
    "base": r"base|frame|foundation|box spring|slat", "breakin": r"break-?in|adjust", "toppers": r"topper|protector|cleaning|rotat|flip|care|maintenance",
    "trust": r"review|rating|test|trust|conflicts? of interest|financial|independen|disclos|editorial|bias|affiliate|sponsor|survey|feedback|satisfaction|ranking", "buying": r"store|online|shop|sale|deal|discount|buy|retail|purchas", "delivery": r"deliver|unbox|setup|set-up|shipping|expan",
    "age": r"\bage\b|senior|elder|older", "allergy": r"allerg|dust|mold|hygien|bed ?bug",
}

BRANDS = [
    ("Casper", r"casper"), ("Saatva", r"saatva"), ("Helix", r"helix"), ("Tempur-Pedic", r"tempur[- ]?pedic|tempurpedic|tempur"),
    ("Purple", r"Purple(?! (?:Heart|color|colour|hue|light|flowers?))"),
    ("Nectar", r"nectar"), ("DreamCloud", r"dream ?cloud"), ("Sealy", r"sealy|posturepedic"), ("Serta", r"serta|icomfort|perfect sleeper"),
    ("Beautyrest", r"beautyrest|simmons"), ("Stearns & Foster", r"stearns (?:&|and) foster"), ("Avocado", r"avocado"),
    ("Brooklyn Bedding", r"brooklyn bedding"), ("Leesa", r"leesa"), ("WinkBed", r"winkbeds?"), ("Bear", r"Bear(?! (?:in mind|with))"),
    ("Nolah", r"nolah"), ("Tuft & Needle", r"tuft (?:&|and) needle"), ("Puffy", r"puffy"), ("Sleep Number", r"sleep number"),
    ("Zinus", r"zinus"), ("Amerisleep", r"amerisleep"), ("Birch", r"birch (?:natural|luxe|mattress)|birch by"), ("PlushBeds", r"plushbeds?"),
    ("Awara", r"awara"), ("Layla", r"layla"), ("GhostBed", r"ghost ?bed"), ("Naturepedic", r"naturepedic"), ("Owl", r"owl (?:natural|latex|mattress)"),
    ("Emma", r"emma (?:mattress|original|hybrid)"), ("Silk & Snow", r"silk (?:&|and) snow"), ("Novosbed", r"novosbed"), ("Titan", r"titan (?:plus|mattress|luxe)"),
    ("Big Fig", r"big fig"), ("Siena", r"siena (?:mattress|memory)"), ("Allswell", r"allswell"), ("Linenspa", r"linenspa"), ("Lull", r"\blull\b"),
    ("Vaya", r"vaya"), ("Cocoon", r"cocoon by sealy|cocoon chill"), ("Plank", r"plank (?:firm|mattress)"), ("Spindle", r"spindle"),
    ("Westin Heavenly", r"westin heavenly|heavenly bed"), ("IKEA", r"ikea"),
]
# Brand names that are also ordinary words are matched with their capital letter only.
CASE_SENSITIVE = {"Purple", "Bear"}

RETAILERS = [("Mattress Firm", r"mattress firm(?! comparison)"), ("Costco", r"costco"), ("Amazon", r"amazon"), ("Walmart", r"walmart"), ("Wayfair", r"wayfair")]

# Words that place an answer inside the mattress conversation at all.
CONTEXT = r"mattress(?:es)?|beds?|bedding|sleep(?:er|ers|ing)?|foam|innerspring|latex|box springs?|pillows?|topper"

# Each brand's own website, to compare "cited as a source" with "named in the answer".
BRAND_SITES = {
    "Casper": "casper.com", "Saatva": "saatva.com", "Tempur-Pedic": "tempurpedic.com", "Helix": "helixsleep.com",
    "Nectar": "nectarsleep.com", "Sealy": "sealy.com", "Purple": "purple.com", "Sleep Number": "sleepnumber.com",
    "Brooklyn Bedding": "brooklynbedding.com", "DreamCloud": "dreamcloudsleep.com", "Avocado": "avocadogreenmattress.com",
    "Serta": "serta.com", "Beautyrest": "beautyrest.com", "Leesa": "leesa.com", "WinkBed": "winkbeds.com", "Zinus": "zinus.com",
    "Stearns & Foster": "stearnsandfoster.com", "Amerisleep": "amerisleep.com", "Nolah": "nolahmattress.com", "Bear": "bearmattress.com",
}
