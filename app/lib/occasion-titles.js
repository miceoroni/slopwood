'use strict';
// The programmes the original marked for its Halloween, holiday, Oscar and season-finale cells
// (cel_gridcell_program in the guide database, 2007-2010): "title" or "title|episode", in lower case
// without punctuation. Series marked with no episode name are left out. Used by lib/occasions.js.
(function (root) {
  const titles = {
    christmas: `
12 days of christmas eve
12 days of redneck christmas
12 tiny christmas tales
20 merriest christmas videos
2007 guide to holiday entertainment
24 hour design|yuletide style
25 great holiday ideas
30 rock|christmas special
30 rock|episode 209
3rd rock from the sun|jolly old st dick
6teen|deck the mall
7th heaven|christmas
7th heaven|here comes santa claus
7th heaven|xmas
8 simple rules for dating my teenage daughter|all i want for christmas
a boyfriend for christmas
a carol christmas
a christmas carol
a christmas memory
a christmas proposal
a christmas romance
a christmas story
a christmas story marathon
a christmas visitor
a christmas wedding
a dad for christmas
a different kind of christmas
a divas christmas carol
a grandpa for christmas
a holiday celebration at fords theatre
a holiday to remember
a jetson christmas carol
a mom for christmas
a neely family holiday
a perfect day
a renaissance christmas
a season for miracles
a smoky mountain christmas
a song for the season
a t o m|enter the dragon
a town without christmas
a very brady christmas
a very cool christmas
a very married christmas
a very merry daughter of the bride
ace of cakes|charm city christmas
addams family|christmas with the addams family
adventures of jimmy neutron boy genius|holly jolly jimmy
al rokers christmas in new york
alice|mel magi
alice|mels christmas carol
alice|semi merry christmas
alice|tis the season to be jealous
aliens in america|church
all grown up|the finster who stole christmas
all i want for christmas
all in the family|christmas day at the bunkers
all in the family|ediths christmas story
all in the family|the draft dodger
all of us|who took the merry out of christmas
all she wants for christmas
all star holiday gifts
all star holiday spirit
amen|miracle on 134th street
amen|the twelve songs of christmas
amen|thelma frye dough girl
amen|your christmas show of shows
american chopper|make a wish bike special
american dad|most adequate christmas ever
american dad|the best christmas story never told
american dragon jake long|hairy christmas
an all dogs christmas carol
an italian christmas with mario giada
andy griffith show|the christmas story
andy griffith|the christmas story
angel in the family
annabelles wish
as told by ginger|an even steven holiday special
babes in toyland
bah humduck a looney tunes christmas
batman the animated series|christmas with the joker
batman the brave and the bold|invasion of the secret santas
becker|chris mess
becker|dr angry head
becker|santa on ice
becker|the ghost of christmas presents
ben 10|merry christmas
beverly hillbillies|christmas at the clampetts
beverly hillbillies|christmas in hooterville
beverly hillbillies|christmas present
beverly hillbillies|home for christmas
beverly hillbillies|week before christmas
beverly hills 90210|angels we have heard on high
beverly hills 90210|marathon man
beverly hills 90210|santa knows
blizzard
blues clues|blues big holiday
blues clues|blues first holiday
blues room|holiday wishes
borrowed hearts
boston legal|loose lips
brady bunch|the voice of christmas
brandy mr whiskers|on whiskers on lola on cheryl on meryl
bush christmas
caillou|caillous christmas
call me claus
camp lazlo|camp kringle
carol duvall show|cat fish ornament gingerbread house container
carol duvall show|metal christmas ornaments advent calendar
carol duvalls holiday workshop|air brushed ornaments paper towel roll ornaments
carol duvalls holiday workshop|beaded ornament photo mosaic cards
carol duvalls holiday workshop|coasters pine cone ornaments
carol duvalls holiday workshop|exhausted santa box 3d paper snowflake
carol duvalls holiday workshop|extraordinary glass ornaments hurricane candleholder
carol duvalls holiday workshop|photo key chain woven place mats
carol duvalls holiday workshop|poly clay postcards holiday floral ideas
carol duvalls holiday workshop|pop up holiday card santa scarf
carol duvalls holiday workshop|tiny tannenbaum clay menorah
carol duvalls holiday workshop|velvet garland holiday shoebox viewer call
caspers first christmas
caspers haunted christmas
celtic woman a christmas celebration
chalkzone|when santas collide
chanukah live
charlie brown christmas
charlie lola|christmas special
chasing christmas
cheers|christmas cheers
chowder|hey hey its knishmas
christmas at cadillac jacks
christmas at st olaf where peace and love and hope abide
christmas at the cathedral
christmas at waters edge
christmas child
christmas comes to pac land
christmas comes to willow creek
christmas confidential
christmas eve
christmas eve at st peters basilica in rome
christmas eve from the national shrine of st francis of assisi san francisco
christmas every day
christmas fun in the sun
christmas glory music in the key of love
christmas in america
christmas in boston
christmas in connecticut
christmas in paradise
christmas in rockefeller center
christmas in washington
christmas in wonderland
christmas is here again
christmas list
christmas on chestnut street
christmas out of the box
christmas to the extreme
christmas town
christmas truce
christmas unwrapped
christmas wish
christmas with the kranks
christmas with the mormon tabernacle choir featuring sissel
chuck|chuck versus santa claus
chuck|chuck versus the crown vic
class of 3000|christmas special
classroom|the christmas truce
coach|christmas brains
coach|my true love gave to me
codename kids next door|operation n a u g h t y
cold case files|operation jambalaya footprints in the snow
color splash|a colorful holiday
comfort and joy
corneil bernie|santa paws love me love my dog
cosby show|getting to know you
courage the cowardly dog|nutcracker the snowman cometh
craft lab|holiday paper products
craft lab|polymer clay ornament
cranberry christmas
crazy christmas lights
crazy for christmas
cribs|sucker free edition v
danny phantom|the fright before christmas
davey and goliaths snowboard christmas
dazzling holiday lights
dead zone|a very dead zone christmas
deck the halls
decked for the holidays
decorating cents holiday style
decorating cents|an unforgettable holiday
denis leary christmas special
deserving design|christmas special
design on a dime|retro holiday style
design on a dime|victorian christmas
designers challenge|art studio garage
designers challenge|christmas at the gladstones
designing women|ill be home for christmas
designing women|julia and mary jo get stuck under a bed
dirty jobs|geoduck farmer
disney holiday magic with samantha brown
doctor who the christmas invasion
doodlebops|doodlebops holiday show
dora the explorer|a present for santa
doug|dougs christmas story
dr seuss how the grinch stole christmas
easy entertaining with michael chiarello|christmas tree cutting party
ebbie
ed edd n eddys jingle jingle jangle
elf
ellen|fleas navidad
ellen|the christmas show
eloise at christmastime
emeril|christmas cookies
emeril|happy happy holidays
emeril|hildas holiday classics
emperors new school|a giftmas story
er|all about christmas eve
er|city of mercy
er|do you see what i see
er|how the finch stole christmas
er|ill be home for christmas
er|the high holiday
er|the miracle worker
essence of emeril|christmas
essence of emeril|christmas 2004
essence of emeril|christmas holiday
everybody hates chris|everybody hates kwanzaa
everybody loves raymond|jazz records
everybody loves raymond|seasons greetings
everyday italian|christmas brunch
eves christmas
extras the extra special series finale
extreme makeover home edition|holiday wishes
fairly oddparents|christmas every day
fairly oddparents|merry wishmas
faith hill joy to the world a soundstage special event
family matters|christmas is where the heart is
family matters|deck the malls
family matters|fa la la la laagghhh
family matters|have yourself a very winslow christmas
family matters|it came upon a midnight clear
family matters|its beginning to look a lot like urkel
family matters|miracle on elm street
feed the children an oak ridge boys family christmas
finding john christmas
flintstone family christmas
flintstones christmas
flintstones christmas carol
flip that house|victor
food 911|smells like christmas
foodnation|santa fe nm
fosters home for imaginary friends|a lost claus
fosters home for imaginary friends|christmas special
frank tv|frankincense and myrrh
franklins magic christmas
franklin|franklins christmas gift franklins granny
franklin|franklins school play franklin and the secret club
frannys feet|seasons greetings opening night jitters
frasier|frasier grinch
frasier|high holidays
frasier|mary christmas
frasier|merry christmas mrs moskowitz
frasier|miracle on third or fourth street
frasier|perspectives on christmas
frasier|the fight before christmas
frasier|we two kings
fresh prince of bel air|christmas show
fresh prince of bel air|deck the halls
fresh prince of bel air|i ooh baby baby
fresh prince of bel air|twas the night before christening
friends|the one where rachel quits
friends|the one with phoebes dad
friends|the one with the holiday armadillo
from dusk till dawn
frosty returns
frosty the snowman
frostys winter wonderland
full house|a very tanner christmas
full house|arrest ye merry gentlemen
full house|luck be a lady
full house|our very first christmas show
futurama|xmas story
garfield christmas special
george lopez|christmas punch
george lopez|george is being elfish and christ misses his family
george lopez|meet the cuban parents
george of the jungle|jungle bells the goat of christmas present
ghost whisperer|holiday spirit
gift show 2007
gifts games and gadgets
gifts games gadgets
gilmore girls|forgiveness and stuff
gilmore girls|the bracebridge dinner
girlfriends|deck the halls with bags and folly
girlfriends|ill have a blue line christmas
go diego go|diego saves christmas
golden girls|have yourself a very little christmas
golden girls|twas the nightmare before christmas
good eats|family roast
good eats|its a wonderful cake
good eats|the cookie clause
good times|pennys christmas
good times|the travelling christmas
gossip girl|roman holiday
grace under fire|a holly jolly christmas
grace under fire|emmet we hardly knew ye
grace under fire|keeping faith
grace under fire|mother christmas
grace under fire|the holidays
great things about the holidays
greatest holiday moments songs of the season countdown
greatest holiday moments tv film countdown
green acres|an old fashioned christmas
gremlins
grim adventures of billy and mandy|billy and mandy save christmas
guide to holiday entertainment
gunsmoke|p s murry christmas
handy manny|a very handy holiday
hangin with mr cooper|christmas 95
hangin with mr cooper|christmas show
hangin with mr cooper|miracle in oaktown
hangin with mr cooper|santas got a brand new bag
herbie hancock possibilities
hey arnold|arnolds christmas
higglytown heroes|tis the season to be ducky bingo bongos
higglytown heroes|twinkles star
highway to heaven|another song for christmas
highway to heaven|basingers new york
his and her christmas
hogfather
holiday affair
holiday blunders
holiday extravaganza
holiday in handcuffs
holiday in your heart
holiday switch
holiday windows 2007
holiday windows 2008
holiday wishes
holiday with the stars
holidays at walt disney resort
holidays with the stars
holidaze the christmas that almost didnt happen
hollywood does christmas
home alone
home alone 2 lost in new york
home by christmas
home for the holidays
home improvement|bright christmas
home improvement|home for the holidays
home improvement|im scheming of a white christmas
home improvement|no place like home
home improvement|off sides
home improvement|some like it hot rod
home improvement|twas the blight before christmas
home improvement|twas the flight before christmas
home improvement|twas the night before chaos
home improvement|yule better watch out
homes across america|spanish revival
hope faith|aru bah humbug
hope faith|christmas time
house|damned if you do
how i met your mother|how lily stole christmas
how the grinch stole christmas
i saw mommy kissing santa claus
i want a dog for christmas charlie brown
icarly|ichristmas
if you believe
ill be home for christmas
in search of christmas
in search of santa
invader zim|the most horrible xmas ever
its a wonderful life
jack frost
jag|all ye faithful
jag|ghosts of christmas past
jag|jaggle bells
jeff dunhams very special christmas special
jingle all the way
johnny and the sprites|a very spritely holiday a sprites snowday
johnny bravo christmas
jojos circus|a circus town christmas
just shoot me|christmas christmas
just shoot me|how the finch stole christmas
just shoot me|jesus its christmas
kappa mikey|a christmas mikey
kate allie|the nightmare before christmas
kath kim|friends
kathy griffin everybody can suck it
kenan kel|merry christmas kenan
kim possible|a very possible christmas
king of queens|bakers doesnt
king of queens|mentalo case
king of queens|net prophets
king of queens|noel cowards
king of queens|ovary action
king of queens|santa claustrophobia
king of queens|silent mite
koala brothers outback christmas
krypto the superdog|storybook holiday parts 1 2
l a holiday celebration 2007
l a holiday celebration 2008
larry the cable guys christmas spectacular
larry the cable guys star studded christmas extravaganza
las vegas|a cannon carol
lazytown|lazytowns surprise santa
leprechauns christmas gold
life and adventures of santa claus
life with derek|a very derekus christmas
like father like santa
little bill|merry christmas little bill
little drummer boy
little einsteins|the christmas wish
little house on the prairie|a christmas they never forgot
little house on the prairie|bless all the dear children
little house on the prairie|christmas at plum creek
little spirit christmas in new york
living single|doctor in the house
living single|let it snow let it snow let it snow
living single|living kringle
lost holiday the jim and suzanne shemwell story
loves pure light
m a s h|dear dad
m a s h|dear sis
m a s h|death takes a holiday
m a s h|twas the day after christmas
mad tv|christmas show 99
mad tv|holiday show 06
madtv|best of christmas sketches spectacularly special spectacular
making of four christmases
making of fred claus
malcolm in the middle|christmas
malcolm in the middle|christmas trees
malcolm in the middle|hals christmas gift
mama mirabelles home movies|a savannah kwaanza you must have been a beautiful baby
mamas family|mama gets goosed
mamas family|santa mama
married with children|christmas
married with children|god rest ye merry bundymen
married with children|i cant believe its butter
married with children|its a bundyful life
married with children|the worst noel
married with children|you better watch out
martin mystery|eternal christmas
mary christmas
matlock|santa claus
matlock|the christmas show
max ruby|christmas tree grandmas present snow plow
max ruby|maxs christmas rubys snow queen maxs rocket run
meet the santas
melrose place|a melrose place christmas
merry christmas drake josh
merry thon marathon
mickey mouse clubhouse|mickey saves santa
mickeys christmas carol
mickeys magical christmas snowed in at the house of mouse
mickeys once upon a christmas
mickeys twice upon a christmas
million dollar christmas
miracle on 34th street
miser brothers christmas
mission organization|christmas closet cleanup
mixed nuts
modern marvels|christmas tech
monk|mr monk and the man who shot santa
monk|mr monk and the miracle
monk|mr monk and the secret santa
monk|mr monk meets his dad
moonlight mistletoe
moral orel|the best christmas ever
more crazy christmas lights
most christmasy places in america
most wonderful time of the year
mr christmas
mr st nick
ms scrooge
mucha lucha|the match before christmas pt 1 the match
muppets present santas letters
murder she wrote|murder on the thirtieth floor
murphy brown|jingle hell jingle hell jingle all the way
murphy brown|murphys pony
my family|heart of christmas
my life as a teenage robot|a robot for all seasons
my name is earl|bad earl
my name is earl|orphan earl
my parents house home for the holidays
mythbusters|christmas special
mythbusters|holiday mythbusters
naked brothers band|christmas special
national lampoons christmas vacation
national open house|hot springs princeton and santa fe
nature|christmas in yellowstone
naughty or nice
ncis|silent night
nestor the long eared christmas donkey
nigellas christmas kitchen ginger and spices
nigellas christmas kitchen holiday party
nigellas christmas kitchen holiday roast
night court|santa goes downtown
night court|santa on the lam
night court|the night court before christmas
noel
off season
olive the other reindeer
on the second day of christmas
once upon a christmas
one christmas
one magic christmas
one on one|its beginning to look a lot like venice
one on one|santa baby
our first christmas
p2
papas angels
paulas home cooking|holiday show
paulas party|butter than ever christmas party
paulas party|holiday party
paulas southern christmas
pinky and the brain|pinky and the brain christmas
pinnochios christmas
pinocchios christmas
planet xyz|eco challenger
powerpuff girls|twas the fight before christmas
prancer
proud family|seven days of kwanzaa
psych|christmas joy
psych|gus dad may have killed an old guy
rachael rays holiday feast
radio city christmas spectacular
reba|cookies for santa
recess christmas miracle on third street
recipe for a perfect christmas
remember the night
ren stimpy|a scooter for yaksmas
richie richs christmas wish
roadtrip nation|santa fe new mexico to austin texas
rob big|mini horse road trip
robbie the reindeer
robot chicken|robot chicken half assed christmas special
rocket power|a rocket x mas
rockos modern life|rockos modern christmas
room by room|decorating for the season
roseanne|home for the holidays
roseanne|no place like home for the holidays
roseanne|parenting trap
roseanne|santa claus
roseanne|white trash christmas
rudolph and frosty christmas in july
rudolph the red nosed reindeer
rudolph the red nosed reindeer and the island of misfit toys
rudolphs shiny new year
rugrats|babies in toyland
rugrats|hanukkah
rugrats|the santa experience
sabrina the teenage witch|a girl and her cat
sabrina the teenage witch|christmas amnesia
sabrina the teenage witch|sabrina claus
sabrina the teenage witch|sabrina nipping at your nose
sabrina the teenage witch|sabrinas perfect christmas
samantha brown passport to great weekends|santa fe
sandra lees semi homemade holiday party
sanford and son|ebenezer sanford
santa baby
santa claus is comin to town
santa claus the movie
santa jr
santa who
santas funniest moments
saras secrets|festival of lights hanukkah
saras secrets|holiday cake
saturday night live christmas
saved by the bell|a home for christmas
scooby doo christmas
scrooge
scrooged
scrubs|my own personal jesus
secret life of|christmas
secret of giving
secret santa
secret show|secret santa rise of the floaty heads
seinfeld|the pick
seinfeld|the red dot
semi homemade cooking with sandra lee|christmas
shrek the halls
silent night
silver bells
simply quilts|christmas table runner projects and treats
simply quilts|santa on the go
single santa seeks mrs claus
smurfs christmas
snow
snow 2 brain freeze
snowglobe
south park|a very crappy christmas
south park|merry christmas charlie manson
south park|mr hankey the christmas poo
south park|mr hankeys christmas classics
spin city|miracle near 34th street
spin city|my dinner with caitlin christmas 1999
spin city|toy story
spongebob squarepants|patchy the pirate presents the spongebob squarepants christmas special
stanley|little dog lost
stealing christmas
step by step|christmas story
step by step|fight before christmas
step by step|ill be home for christmas
step by step|too many santas
steve harvey|back to school
steve harvey|big brothers
steve harvey|dead dog walking
steve harvey|loose lips sink friendships
steve harvey|love with interest
steve harvey|mr hightowers opus
steve harvey|papa dont take no mess
steve harvey|thats my momma
steve harvey|the graduates
steve harvey|the plays not the thing
steve harvey|the rock
still standing|still avoiding christmas
still standing|still christmas
story of santa claus
story of the first christmas snow
stroker and hoop|i saw stroker killing santa a k a a cold dead white christmas
suite life of zack cody|christmas at the tipton
sunset tan|employees gone wild
super why|twas the night before christmas
supernatural|a very supernatural christmas
tale spin|jolly molly christmas
taste of america with mark decarlo|olives lobster fest shoo fly pie
that 70s show|an eric forman christmas
that 70s show|best christmas ever
that 70s show|hydes christmas rager
that 70s show|winter
thats clever|holiday snowman holiday star sun catcher holiday lampwork necklace cinnamon tea stirrer
thats clever|holiday theater music box holiday record bowl santa gourd gift box and gift tag
thats so raven|escape claus
the 12 dogs of christmas
the angel doll
the angels sing
the big bang theory|the bath item gift hypothesis
the cheaters
the christmas card
the christmas choir
the christmas clause
the christmas gift
the christmas secret
the christmas shoes
the closer|next of kin part 1 next of kin part 2
the doodlebops|doodlebops holiday show
the family stone
the flight before christmas
the game|the ghost of derwin past
the great american christmas
the hebrew hammer
the jeffersons|all i want for christmas
the jeffersons|father christmas
the jeffersons|george finds a father
the jeffersons|the christmas wedding
the man show|holiday show
the man who saved christmas
the nanny|christmas episode
the nanny|the hanukkah seed
the night they saved christmas
the nightmare before christmas
the note
the o c|the chrismukk huh
the o c|the chrismukkah bar mitz vahkkah
the office|a benihana christmas
the office|christmas party
the office|moroccan christmas
the polar express
the road to christmas
the santa clause
the santa clause 2
the santa clause 3 the escape clause
the santa trap
the sons of mistletoe
the sopranos|to save us all from satans power
the spirit of christmas
the tick|the tick loves santa
the ultimate christmas present
the world is not enough
the year without a santa claus
this christmas
three wise guys
threes company|threes christmas
throwdown with bobby flay|b che de no l
tim burtons the nightmare before christmas
timepiece
tis the season to be smurfy
toby keith classic christmas
together again for the first time
tom and jerry a nutcracker tale
toot puddle ill be home for christmas
top chef holiday special
top chef new york|12 days of christmas
top chef|holiday spirit
town santa forgot
trapped in paradise
true jackson vp|telling amanda
twas the fight before christmas
twas the night
twas the night before christmas
twice upon a christmas
twilight zone|night of the meek
tyler perrys house of payne|the wench who saved christmas
under the mistletoe
undercover christmas
unlikely angel
unwrapped|christmas cookies
unwrapping macys|santaland
venture bros|a very venture christmas
very merry curb appeal
very soapy christmas
voices of christmas
walker texas ranger|a matter of faith
walker texas ranger|a rangers christmas
walker texas ranger|the covenant
waltons|the best christmas
waltons|the childrens carol
watching the detectives|cut to the chase
weird u s|its a wonderful time to be weird
west wing|bartlet for america
whats with that christmas house
whats with that decked out christmas house
when angels come to town
white christmas
white house christmas 2007
whos the boss|a spirited christmas
will grace|a little christmas queer
will grace|all about christmas eve
will grace|jingle balls
will you merry me
wind chill
wings|a terminal christmas
wings|all about christmas eve
wings|happy holidays
wings|the customers usually right
wings|twas the heist before christmas
winnie the pooh and christmas too
wise blood
without a trace|claus and effect
wonder pets|save the nutcracker
wonder pets|save the reindeer
wonderful world of disney the santa clause 2
wordworld|the christmas star a christmas present for dog
worst week|the gift
wow wow wubbzy|a great and grumpy holiday the super special gift
x files|christmas carol
x files|emily
x files|how the ghosts stole christmas
x play|holiday buyers guide
year without a santa claus
yes dear|a complicated plot
yes dear|all i want for christmas is my dead uncles cash
yo gabba gabba|christmas
yogi bears christmas caper
yogis all star comedy christmas caper
yogis first christmas
your travel guide|santa fe
`,
    halloween: `
100 scariest movie moments
106th park top 10|halloween show
25 things you didnt know about supernatural tv
28 days later
30 days of night
30 minute meals|fright du jour
30 minute meals|ghoulish grub
30 minute meals|quicker treats
30 minute meals|sweet and spooky
3rd rock from the sun|scaredy dick
5ive girls
666 searching for satan
7th heaven|halloween
8 simple rules for dating my teenage daughter|trick or treehouse
8 simple rules|halloween
a bucket of blood
a haunting in connecticut
a haunting in georgia
a haunting|a gateway to hell
a haunting|a haunting in florida
a haunting|casa de los muertos
a haunting|dark forest
a haunting|dark wrath
a haunting|echoes of the past
a haunting|fear house
a haunting|ghost hunter
a haunting|lake club horror
a haunting|spellbound
a haunting|spirits of the dead
a haunting|stalked by evil
a haunting|the apartment
a haunting|the attic
a haunting|the awakening
a haunting|the forgotten
a haunting|the possessed
a haunting|where evil lurks
a nightmare on elm street
a nightmare on elm street 5 the dream child
abominable
addams family values
addams family|addams family and the spacemen
addams family|cousin itt and the vocational counselor
addams family|crisis in the addams family
addams family|lurch and his harpsichord
addams family|lurch the teenage idol
addams family|morticia the breadwinner
addams family|morticias favorite charity
addams family|my son the chimp
addams family|progress and the addams family
addams family|thing is missing
addams family|uncle festers toupee
addams family|winning of morticia addams
adventures of jimmy neutron boy genius|nightmare in retroville
alien 3
alien vs predator
america haunts
american dragon jake long|halloween bash
americas haunted hotels
americas haunted houses
americas most haunted places|savannah
americas psychic challenge
americas scariest halloween attractions
americas scariest halloween attractions 2
americas scariest halloween attractions 3
an american haunting
an american werewolf in london
and now the screaming starts
angry beavers|open wide for zombies spooky spoots
arachnid
are you afraid of the dark
are you afraid of the dark|tale of cutters treasure
are you afraid of the dark|tale of the dangerous soup
are you afraid of the dark|tale of the dead mans float
are you afraid of the dark|tale of the night shift
are you afraid of the dark|tale of the silver sight
are you afraid of the dark|tale of the train magic
are you scared
army of darkness
arthur|what scared sue ellen clarissa is cracked
at midnight ill take your soul
avatar the last airbender|the puppetmaster
backstory|halloween
bad moon
barefoot contessa|halloween for grownups
barney friends|guess who sweet treats
batman begins
batman the animated series|beware the gray ghost
bats
beetlejuice
below
beneath still waters
bernie mac show|night of terror
bizarre foods with andrew zimmern|halloween special
blade
blade ii
blessed
bloodlines the dracula family tree
bloodsuckers
bloodsucking cinema
bone snatcher
bones
bones|mummy in the maze
boo
boogeyman
boston legal|trick or treat
boston legal|witches of mass destruction
bram stokers dracula
bram stokers way of the vampire
bride of chucky
bride of frankenstein
brothers sisters|domestic issues
buzz on maggie|scare wars the big score
cabin fever
carnival of souls
carrie
casper
casper meets wendy
caspers scare school
cat people
catdog|catdogula
charmed|a paige from the past
charmed|all halliwells eve
children of the corn
children of the corn ii the final sacrifice
children of the grave
childs play
childs play 3
christinas house
christine
chuck|chuck versus the sandworm
chupacabra
classroom|hauntings
classroom|the unexplained poltergeist
cliffords puppy days|clifford the scary puppy things that go bump
cliffords puppy days|the halloween bandit an honest spin
close your eyes
club dread
cmts most shocking|ghosts
constantine
corneil bernie|moonstroke things that go woof in the night
cosby show|halloween
courage the cowardly dog|evil weevil mcphearson phantom
creepshow
criss angel mindfreak|halloween special
crop circles mysteries in the fields
curse of the talisman
cursed
cyberchase|the halloween howl
dagon
damien omen ii
danny phantom|13
danny phantom|attack of the killer garage sale
danny phantom|bitter reunions
danny phantom|control freaks
danny phantom|fanning the flames
danny phantom|fright night
danny phantom|maternal instincts
danny phantom|my brothers keeper
danny phantom|one of a kind
danny phantom|prisoners of love
danny phantom|public enemies
danny phantom|reign storm
danny phantom|shades of gray
danny phantom|splitting images
danny phantom|what you want
dark prince the true story of dracula
dark ride
dark water
darkness
darkness falls
dave the barbarian|cow says moon that darn ghost
dawn of the dead
dawsons creek|four scary stories
dead and deader
dead birds
dead breakfast
dead men walking
dead silence
dead zone|enigma
dead zone|interred
dead zone|switch
dead zone|unreasonable doubt
death note
degrassi the next generation|degrassi of the dead
dementia 13
demon hunter
deserving design|haunted house
designing women|bernices sanity hearing
designing women|ill see you in court
designing women|just say doe
designing women|payne comes home
designing women|tales out of school
designing women|there she is
dharma greg|a closet full of hell
dharma greg|the very grateful dead
die monster die
different world|the little mister
dirty jobs|special effects artist
disturbing behavior
do you wanna know a secret
dog soldiers
dolly dearest
doom
doppelganger
dora the explorer|boo
dracula 2000
dracula 3000
easy entertaining with michael chiarello|halloween party
easy entertaining with michael chiarello|pumpkin picking party
edgar ellen|trick or twins
embrace of the vampire
emeril|emeril kicks up halloween
emeril|emerils halloween contest
emeril|emerils haunted holiday
emeril|tricks and treats
emperors new school|yzma that stole kuzcoween monster masquerade
end of days
essence of emeril|halloween
essence of emeril|halloween 2004
essence of emeril|spooky vittles
even scarier movie moments
event horizon
everyday italian|candy halloween
everyday italian|happy halloween
exorcist ii the heretic
extreme ghost stories
extreme halloween
fairly oddparents|nega timmy thats life
fairly oddparents|ruled out thats life
fairly oddparents|scary godparents
family matters|dark and stormy night
family matters|dog day halloween
family matters|stevil
family matters|stevil ii this time hes not alone
family matters|whose kid is it anyway
fantastic flesh
faust love of the damned
final destination
final destination 2
food 911|scary treats
food network challenge|haunted gingerbread houses
food network challenge|outrageous pumpkins
food network challenge|spooky cakes and candy cook off
fosters home for imaginary friends|nightmare on wilson way
frank tv|damn frankies
frankenfish
frannys feet|happy halloween snowy jamaica
frasier|halloween
freddy vs jason
freddys dead the final nightmare
fresh prince of bel air|hex and the single guy
fresh prince of bel air|someday your prince will be in effect
friday the 13th part iii
friday the 13th part vii the new blood
from dusk till dawn
from dusk till dawn 2 texas blood money
from dusk till dawn 3 the hangmans daughter
gargoyles
george lopez|halloween cheer
george lopez|no one gets out alive
ghost adventures
ghost hunters
ghost hunters live
ghost hunters|ghostly soldier medium house
ghost hunters|grafton cranson case
ghost hunters|hellfire caves
ghost hunters|lyceum restaurant hawthorne hotel
ghost hunters|old jail
ghost hunters|shadow people
ghost hunters|shawshank prison lizzie borden
ghost hunters|toys of terror
ghost hunters|uss lexington
ghost hunters|whispers and voices
ghost of mae nak
ghost ship
ghost trackers|ireland house
ghost trackers|the ghost of castle kilbride
ghost trackers|the ghost of colborne lodge
ghost trackers|the ghost of harbourfront theatre
ghost trackers|the ghost of herald house
ghost trackers|the ghost of heritage theatre
ghost trackers|the ghost of rouge valley farm
ghost trackers|the ghost of spadina house
ghost trackers|the ghost of valley halla
ghost trackers|the ghost of westfield village
ghost trackers|the ghost of whitby courthouse
ghost trackers|the ghosts of mackenzie house
ghost trackers|the ghosts of the castle coach house
ghost whisperer|no safe place
ghost whisperer|weight of what was
ghostly encounters|father knows best
ghostly encounters|horror in the basement
ghostly encounters|living in a haunted house
ghostly encounters|someone to watch over me
ghostly encounters|the believer and the doubter
ghostly encounters|undying love
ghostly encounters|uninvited housemates
girls next door|ghostbusted
girls next door|scream test
go diego go|freddie the fruit bat saves halloween
goke body snatcher from hell
goof troop|hallow weenies
goosebumps|ghost beach
goosebumps|phantom of the auditorium
goosebumps|piano lessons can be murder
goosebumps|the haunted mask
goosebumps|the haunted mask ii
gothika
greys anatomy|haunt you every day
grindhouse
grounded for life|safety dance
growing up creepie|children of the pumpkin patch night of a thousand legs
growing up creepie|creepie friday the final curtain
growing up creepie|nightmare on locust lane the mummys curse
halloween
halloween 4 the return of michael myers
halloween 5 the revenge of michael myers
halloween h20
halloween ii
halloween iii season of the witch
halloween madness
halloween on ice starring nancy kerrigan
halloween resurrection
halloween the curse of michael myers
halloween unmasked
halloweens most extreme
halloweentown 2 kalabars revenge
halloweentown high
handy manny|halloween squeezes magic show
hangin with mr cooper|halloween
hannah montana|torn between two hannahs
haunted
haunted history of halloween
haunted history|haunted philadelphia
haunted history|new orleans
haunted houses
haunted pumpkin of sleepy hollow
haunting evidence
haunting evidence|haunted in villisca
haunting evidence|wiregrass murders
head trauma
headless horseman
hell girl|the woman in the tall tower
hellbound hellraiser ii
hellraiser
hellraiser deader
hellraiser hellworld
hellraiser inferno
hex marathon
hex|doomed
hex|hole
hex|noir
hex|seven deadly sins
hex|the showdown
hex|where the heart is
hex|with a little help from my friends
hex|you lose
hey arnold|arnolds halloween
hide and seek
higglytown heroes|higgly halloween
hocus pocus
hollow man 2
hollywoods 10 best|ghost stories
hollywoods 10 best|scream queens
home improvement|a night to dismember
home improvement|bewitched
home improvement|crazy for you
home improvement|i was a teenage taylor
home improvement|let them eat cake
home improvement|the haunting of taylor house
hope faith|faith scare field
hope faith|the halloween party
horny halloween totally nude trick or treat
house of 1000 corpses
house of dracula
house of frankenstein
house of the dead
house of the dead 2
house of wax
house on haunted hill
how to boil water|halloween hot picks
i am legend
i know what you did last summer
i still know what you did last summer
icarly|iscream on halloween
idle hands
ill always know what you did last summer
im from rolling stone|are you experienced
in the mouth of madness
incident at loch ness
infanity|ghost hunters
inside area 51
invader zim|halloween spectacular of spooky doom
is it real|bigfoot
is it real|crop circles
is it real|ghost ships
is it real|ghosts
is it real|hauntings
is it real|miracle cures
is it real|ufos
it waits
its the great pumpkin charlie brown
jakers the adventures of piggley winks|the haunted shipwreck
jamie foxx|kiss tell
jane eyre
jason goes to hell the final friday
jason x
jeepers creepers
jeepers creepers 2
jerry springer uncensored naughty nightmares
john carpenters vampires los muertos
john edward cross country|a mothers love patti austin
john edward cross country|always blessings never losses
john edward cross country|brothers and sisters
john edward cross country|hearing the message sheryl lee ralph
john edward cross country|living legacies
john edward cross country|pieces of the puzzle
john edward cross country|ronn moss
jojos circus|the legend of clownfoot
jolly roger massacre at cutters cove
just like heaven
just shoot me|the mask
kappa mikey|night of the werepuff
kate allie|halloween ii
kidspace|halloween special pirate ship backyard
kim possible|october 31st
king of queens|ticker treat
king of the hill|hilloween
king of the lost world
koma
kwaidan
l a forensics|stolen lives
lady in the water
las vegas|when life gives you lemon bars
legend hunters|ghost hunters
legion of the dead
leprechaun
leprechaun 4 in space
life with derek|fright night
lilo stitch|spooky
lisa williams life among the dead
little bear|moon caterpillar goblin
little bill|the halloween costume the haunted halloween party
little einsteins|little einsteins halloween
living single|trick or trust
london after midnight
lord of illusions
loretta lynns haunted plantation
lost|abandoned
m a s h|trick or treatment
magic school bus|magic school bus gets a bright idea
malcolm in the middle|halloween
malcolm in the middle|halloween approximately
married with children|take my wife please
martha speaks|martha gets spooked martha changes her luck
martin mystery|mystery of the hole creature
mary shelleys frankenstein
masters of horror|deer woman
masters of horror|jenifer
max ruby|maxs halloween rubys leaf collection the blue tarantula
max ruby|maxs jack o lantern max rubys perfect pumpkin maxs big boo
max ruby|rubys panda prize rubys rollerskates ghost bunny
medium|still life
mickey mouse clubhouse|mickeys treat
mimic sentinel
minotaur
modern marvels|halloween tech
moms got a date with a vampire
more haunted houses tortured souls spirits
mortuary
most extreme|halloweens most extreme
most haunted live eastern state penitentiary
most haunted live|transylvania
most haunted live|winchester mystery house
most haunted|east riddlesden hall west yorkshire
most haunted|skirrid inn
mr meaty|doug of the dead suburbs of the apes
mr meaty|model employee doug of the dead suburbs of the apes tell tale burger
mr meaty|nosferateens i love lizzy
munsters|country club munsters
munsters|far out munsters
munsters|herman the rookie
munsters|lily munster girl model
munsters|love comes to mockingbird heights
munsters|movie star munster
munsters|mummy munster
munsters|munsters on the move
mxc|hip hop vs horror movies
my family|friday the 31st
my name is earl|little bad voodoo brother
my parents house|the case of the haunted living room
mysterious journeys|alien hot spots
mysterious journeys|prison of horrors eastern state penitentiary
mysterious journeys|the ghosts of gettysburg
mysterious journeys|the ghosts of medieval britain
mysterious journeys|the hunt for dracula
mysterious journeys|the witches of salem
mystery hunters
mystery hunters|alcatraz dungeons cemetery poltergeist
mystery hunters|ambrose small missing princes
mystery hunters|area 51 roswell
mystery hunters|bell witch anne boleyn
mystery hunters|desert mummies remote viewing
mystery hunters|giant squid cannibals
mystery hunters|lockness whooper
mystery hunters|werewolves dracula
nature of the beast
ncis|murder 2 0
ncis|witch hunt
neds declassified school survival guide|halloween vampires ghosts werewolves and zombies
ni hao kai lan|ni hao halloween
night court|halloween too
night of the living dead
night of the tripping dead
night visitors
nip tuck|carly summers
nostradamus 500 years later
omen iii the final conflict
one on one|manic monday
one on one|the phantom menace
one on one|wheres my yemmy
out for blood
out of jimmys head|ghosts
paranormal state|family ties
paranormal state|hide and seek
party line with the hearty boys|grown ups halloween
penny dreadful
perfect strangers|fright night
pet sematary two
phantom force
phantoms
phenomenon
phil of the future|halloween
phil of the future|virtu date
pi ata survival island
pinky dinky doo|tyler dinky doos big boo
pirates of the caribbean dead mans chest
poltergeist
poltergeist ii the other side
poohs heffalump halloween movie
possessed
proud family|a hero for halloween
psychic investigators|a taxing death
psychic investigators|lady killers
psychic investigators|wrong man
pulse
pumpkinhead ii blood wings
puppet master
puppet master vs demonic toys
pushing daisies|girth
queen of the damned
quick fix meals with robin miller|frightful delights
quick fix meals with robin miller|quick fix halloween
raising cain
reaper|leon
reba|the best lil haunted house in texas
rebeccas garden|halloween porch lawn and party decor
reeker
reel homes real scary
reign of the gargoyles
reincarnation
rescue mediums|a ghostly return petrolia
rescue mediums|exit laughing pubnico
rescue mediums|is there a doctor in the house collingwood
rescue mediums|last call barrie ontario
rescue mediums|lions tigers and birdhouses bervie
rescue mediums|love lost and found churchill mansion
rescue mediums|mystery and mythology annex
rescue mediums|possession oshawa
rescue mediums|searching for rhonda kentville
rescue mediums|suburban spirits agincourt
rescue mediums|the colonels portrait port hope
rescue mediums|the happy haunting the secret garden
rescue mediums|the suffering spirit wolfe island
rescue mediums|the top of the stairs st marys
rescue mediums|unraveling the mystery jacksons landing
resident evil
resident evil apocalypse
resident evil extinction
rest stop
return of the living dead necropolis
return of the living dead rave to the grave
return to halloweentown
return to house on haunted hill
ricky sprocket showbiz boy|where wolf ricky spook it
ring of darkness
ritual
rockos modern life|sugar frost fights ed is dead
room 401
room 6
room by room|decorating for halloween
roseanne|boo
roseanne|halloween iv
roseanne|halloween the final chapter
roseanne|halloween v
roseanne|skeleton in the closet
roseanne|trick me up trick me down
roseanne|trick or treat
route 666
roxy hunter and the mystery of the moody ghost
rugrats|candy bar creep show monster in the garage
rugrats|curse of the werewuff
sabrina the teenage witch|a halloween story
sabrina the teenage witch|a river of candy corn runs through it
sabrina the teenage witch|episode lxxxi the phantom menace
sabrina the teenage witch|good will haunting
sabrina the teenage witch|halloween scene
sabrina the teenage witch|murder on the halloween express
santas slay
saras secrets|halloween party
sasquatch mountain
saturday night live|halloween special
save our history|gold rush ghost towns
save the green planet
saw
scare tactics
scare tactics|blood bath
scare tactics|desert cult trailer attack
scariest places on earth
scariest places on earth marathon
scariest places on earth|a house possessed
scariest places on earth|a night in draculas castle the transylvania dare
scariest places on earth|castle of the blood countess
scariest places on earth|chillingham
scariest places on earth|contagion of fear waverly hills sanatorium
scariest places on earth|goldfield ghost hunt
scariest places on earth|legendary haunts
scariest places on earth|return to charleville the haunted irish castle dare
scariest places on earth|return to lucedio the cursed italian monastery dare
scariest places on earth|return to magnolia lane
scariest places on earth|return to romania dare
scariest places on earth|satans dormitory chillingham castle axe murder house hayden bridge exorcism
scariest places on earth|the untold stories
scariest places on earth|woodchester mansion dare
scary godmother halloween spooktakular
scary movie
scary movie 2
scary movie 3
scary movie 4
scooby doo
scooby doo and the ghoul school
scooby doo and the witchs ghost
scooby doo halloween
scooby doo meets the boo brothers
scooby doo on zombie island
scooby doo pirates ahoy
scream
scream 2008
scream 3
scream awards 2007
scream queens
scrubs|my big brother
secret life of|halloween
secret show|lucky leo zombie attack
secret world of close encounters
semi homemade cooking with sandra lee|halloween
semi homemade cooking with sandra lee|sweet and spooky halloween
semi homemade halloween with sandra lee
session 9
shallow ground
shaun of the dead
shriek if you know what i did last friday the 13th
sightings heartland ghost
silent hill
simply quilts|ghost layers
simply quilts|halloween spider web quilt
sister sister|halloween
skeleton man
skyland|the book of worlds
slayer
snakes on a plane
snoop doggs hood of horror
solstice
somebody help me
sometimes they come back for more
soul survivors
south park|hell on earth 2006
south park|korns groovy pirate ghost mystery
south park|pink eye
south park|spookyfish
species
spiders 2
spirits of the dead
spongebob squarepants|born again krabs safety freak i had an accident
spongebob squarepants|scaredy pants i was a teenage gary
spongebob squarepants|shanghaied gary takes a bath
squidbillies|tiniest princess
stanley|grandma griffs mystery
stay alive
step by step|dream lover
step by step|something wild
stephen kings it
stephen kings riding the bullet
stephen kings the stand
stephen kings thinner
steve harvey|nightmare on steves street
stir of echoes
strangeland
subject two
suite life of zack cody|arwinstein
suite life of zack cody|ghost of 613
super why|the ghost who was afraid of halloween
supernatural|bad day at black rock
supernatural|its the great pumpkin sam winchester
supernatural|sin city
surreal life|haunted hospital
sweet dreams|tricks for treats
tales from the crypt presents bordello of blood
tales from the crypt presents demon knight
tales from the darkside
tales from the darkside|a case of the stubborns
tales from the darkside|a new lease on life
tales from the darkside|auld acquaintances
tales from the darkside|florence bravo
tales from the darkside|halloween candy
tales from the darkside|ill give you a million
tales from the darkside|in the cards
tales from the darkside|monsters in my room
tales from the darkside|my ghostwriter vampire
tales from the darkside|my own place
tales from the darkside|parlour floor front
tales from the darkside|snip snip
tales from the darkside|strange love
tales from the darkside|the devils advocate
tales from the darkside|the madness room
tales from the darkside|the spirit photographer
tales from the darkside|the yattering and jack
tales from the darkside|trick or treat
targeted|osama bin laden
teen titans|fear itself
that 70s show|halloween
that 70s show|too old to trick or treat too young to die
thats clever|halloween birdhouse glass halloween platter halloween paper creature spooky ponytail holder
thats so raven|dont have a cow
the 13th warrior
the abandoned
the backyardigans|its great to be a ghost
the beast must die
the beast of bray road
the best years|secrets and lies
the big bang theory|the middle earth paradigm
the blair witch project
the breed
the calling
the covenant
the crow city of angels
the crow salvation
the crow wicked prayer
the curse of el charro
the curse of the mummys tomb
the dark
the dead one
the devils rejects
the exorcist
the eye
the fear halloween night
the fly
the fog
the frighteners
the fury
the gathering
the gravedancers
the great raid
the grudge
the grudge 2
the hamiltons
the haunted mansion
the haunting
the haunting hour dont think about it
the hills have eyes
the hills have eyes ii
the hitcher ii ive been waiting
the hollow
the host
the house next door
the jeffersons|now you see it now you dont
the last sect
the little vampire
the lost voyage
the mummy
the mummys hand
the nightmare before christmas
the ninth gate
the office|employee transfer
the office|halloween
the omen
the plague
the prophecy forsaken
the prophecy uprising
the puppet masters
the replacements|halloween spirits
the return
the rocky horror picture show
the roost
the scream team
the shining
the sixth sense
the terror
the texas chainsaw massacre
the texas chainsaw massacre the beginning
the thing
the unborn
the unexplained|bonds of survival
the unexplained|dangerous obsessions
the unexplained|poltergeist
the unexplained|vampire myth
the watcher
the wicker man
thirteen ghosts
this night i will possess your corpse
tim burtons the nightmare before christmas
trilogy of terror ii
truth or scare
truth or scare|americas haunted houses
truth or scare|bigfoot
truth or scare|castle ghosts of scotland
truth or scare|castle ghosts of wales
truth or scare|crop circles
truth or scare|hollywood haunts
truth or scare|psychic science
truth or scare|the bermuda triangle
truth or scare|the loch ness monster
truth or scare|the true story of halloween
turistas
tutenstein|day of the undead
tutenstein|ghostbusted
twitches
twitches too
ufos over illinois
ufos then and now|aliens and contact
uncovered|haunted houses
under wraps
underworld
underworld evolution
unfabulous|the dark side
unrest
unwrapped|halloween sweets
urban legend
urban legends bloody mary
vacancy
village of the damned
warriors of terra
wayans bros|scared straight
weird travels|alien encounters
weird travels|bigfoot
wendigo
werewolf hunter the legend of romasanta
wes craven presents dracula ii ascension
wes craven presents dracula iii legacy
wes craven presents they
what i like about you|halloween
whats with that really haunted halloween house
when a stranger calls
white noise
wicked little things
wife swap|zemanek brandon
wild thornberrys|blood sisters
will grace|boo humbug
will grace|its the gay pumpkin charlie brown
willard
wolf
wolf lake|excitable boy
wolf lake|four feet under
wolf lake|if these wolves could talk
wolf lake|leader of the pack
wolf lake|legend of lost lenore
wolf lake|soup to nuts
wolf lake|tastes like chicken
wolf lake|the changing
wonder pets|save the black kitten save the yak pig dancing bear
wordworld|a kooky spooky halloween sheeps halloween costume
worlds creepiest destinations
worlds strangest ufo stories|alien vampire chronicles
wow wow wubbzy|the ghost of wuzzleburg march of the pumpkins
wraiths of roanoke
x files|agua mala
x files|alpha
x files|arcadia
x files|born again
x files|dreamland
x files|herrenvolk
x files|home
x files|monday
x files|one son
x files|quagmire
x files|sr 819
x files|talitha cumi
x files|teliko
x files|terms of endearment
x files|the field where i died
x files|the rain king
x files|tithonus
x files|two fathers
x files|unruhe
x files|wetwired
yes dear|halloween
yo gabba gabba|halloween
young frankenstein
zoey 101|haunted house
zombie honeymoon
zombies on broadway
`,
    oscar: `
2001 a space odyssey
8 mile
a beautiful mind
a fish called wanda
a free soul
a river runs through it
all about eve
all the kings men
all the presidents men
almost famous
american beauty
an american in paris
an inconvenient truth
an officer and a gentleman
annie hall
bedknobs and broomsticks
ben hur
born on the fourth of july
bowling for columbine
boys dont cry
boys town
braveheart
breakfast at tiffanys
brokeback mountain
butch cassidy and the sundance kid
camelot
capote
captains courageous
casablanca
chicago
children of a lesser god
cimarron
citizen kane
city slickers
coal miners daughter
cold mountain
cool hand luke
dances with wolves
dead man walking
dead poets society
dick tracy
dreamgirls
educating peter
elmer gantry
erin brockovich
evita
fargo
father goose
forrest gump
from here to eternity
funny girl
gaslight
ghost
gigi
gladiator
glory
gold diggers of 1935
gone with the wind
good will hunting
goodfellas
grand hotel
hamlet
hannah and her sisters
harry and tonto
independence day
iris
it happened one night
jerry maguire
jezebel
johnny belinda
julius caesar
juno
jurassic park
kitty foyle
kramer vs kramer
l a confidential
leaving las vegas
legends of the fall
letters from a killer
letters from iwo jima
lilies of the field
little miss sunshine
little women
lust for life
men in black
michael clayton
mighty aphrodite
mildred pierce
million dollar baby
misery
monster
monsters ball
moonstruck
mr deeds goes to town
mrs miniver
murder on the orient express
my cousin rachel
my cousin vinny
my fair lady
mystic river
nashville
no country for old men
oliver
on golden pond
on the waterfront
ordinary people
out of africa
patton
philadelphia
platoon
pollyanna
pulp fiction
purple rain
raging bull
rain man
ratatouille
ray
rebecca
reds
reversal of fortune
roman holiday
samson and delilah
save the tiger
saving private ryan
scent of a woman
sense and sensibility
sergeant york
she wore a yellow ribbon
sling blade
slumdog millionaire
sophies choice
spellbound
stalag 17
sunset boulevard
sweeney todd the demon barber of fleet street
syriana
tarzan
the accused
the african queen
the apartment
the aviator
the bad and the beautiful
the barbarian invasions
the best years of our lives
the bourne ultimatum
the bridge on the river kwai
the broadway melody
the champ
the constant gardener
the counterfeiters
the country girl
the dark knight
the deer hunter
the departed
the divorcee
the fortune cookie
the french connection
the fugitive
the glenn miller story
the godfather
the godfather part ii
the golden compass
the good earth
the goodbye girl
the graduate
the grapes of wrath
the great lie
the great ziegfeld
the greatest show on earth
the heiress
the incredibles
the joker is wild
the last king of scotland
the life of emile zola
the lion in winter
the lives of others
the lord of the rings the return of the king
the matrix
the merry widow
the official story
the philadelphia story
the pianist
the poseidon adventure
the private life of henry viii
the producers
the queen
the quiet man
the reader
the silence of the lambs
the sin of madelon claudet
the sting
the story of louis pasteur
the sunshine boys
the towering inferno
the treasure of the sierra madre
the untouchables
the usual suspects
the v i p s
the yearling
there will be blood
titanic
tootsie
traffic
training day
true grit
unforgiven
victor victoria
walk the line
west side story
when worlds collide
whos afraid of virginia woolf
wings
working girl
written on the wind
yankee doodle dandy
you cant take it with you
`,
    finale: `
30 rock|hiatus
7th heaven|and away we go
absolutely fabulous|the end
according to jim|jims birthday
ace of cakes|the super cake
all of us|the wedding singers
americas next top model|the girl who becomes americas next top model
bad girls club|happy ending
bones|stargazer in a puddle
bullrun|run for the border
close to home|eminent domain
cold case|stalker
criminal minds|no way out part ii the evilution of frank
crossing jordan|crash
csi crime scene investigation|living doll
csi miami|born to kill
csi ny|snow day
er|the honeymoon is over
everybody hates chris|everybody hates the last day
george lopez|george thinks maxs future is on the line george decides to sta local where its familia
ghost whisperer|the gathering
gilmore girls|bon voyage
girlfriends|to be determined its been determined
greys anatomy|didnt we almost have it all
halfway home|halfway innocent
how i met your mother|something blue
in case of emergency|the picture
instant star|all i want is you
king of queens|china syndrome
law order|the family hour
medium|everything comes to a head
my name is earl|the trial
new adventures of old christine|frasier
numb3rs|the janus list
october road|best friend windows
pussycat dolls present the search for the next doll|the girl who becomes a doll
raines|closure
scrubs|my rabbit my point of no return
shark|waynes world 2 revenge of the shark
silent witness|schism
smallville|phantom
supernatural|all hell breaks loose
the office|the job parts 1 and 2
the unit|paradise lost
this american life|pandoras box
tori dean inn love|lets go have a baby
two and a half men|prostitutes and gelato
ugly betty|east side story
without a trace|the beginning
`,
  };
  if (typeof module !== 'undefined') module.exports = titles;
  else root.OccasionTitles = titles;
})(this);
