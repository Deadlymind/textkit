/** Common words that say little about a text, by language. Used by the keyword table and by slugs. */
const lists: Record<string, string> = {
  en:
    "a about above after again against all am an and any are aren't as at be because been before being below between " +
    "both but by can can't cannot could couldn't did didn't do does doesn't doing don't down during each few for from " +
    "further had hadn't has hasn't have haven't having he he'd he'll he's her here here's hers herself him himself his " +
    "how how's i i'd i'll i'm i've if in into is isn't it it's its itself let's me more most mustn't my myself no nor " +
    "not of off on once only or other ought our ours ourselves out over own same shan't she she'd she'll she's should " +
    "shouldn't so some such than that that's the their theirs them themselves then there there's these they they'd " +
    "they'll they're they've this those through to too under until up very was wasn't we we'd we'll we're we've were " +
    "weren't what what's when when's where where's which while who who's whom why why's will with won't would wouldn't " +
    "you you'd you'll you're you've your yours yourself yourselves also just get got us",
  fr:
    "à ai au aux avec ce ces cet cette dans de des du elle elles en est et eu il ils je la le les leur leurs lui ma mais me " +
    "même mes moi mon ne nos notre nous on ont ou où par pas plus pour qu que qui sa se sera ses si son sont sur ta te tes " +
    "toi ton tu un une vos votre vous y c'est d'un d'une qu'il qu'elle été être avoir comme donc sans sous très",
  de:
    "aber als am an auch auf aus bei bin bis bist da dann das dass dein deine dem den der des dich die dir doch du durch " +
    "ein eine einem einen einer eines er es euch für hat hatte ich ihm ihn ihr ihre im in ist ja kein keine mein meine mich " +
    "mir mit nach nicht noch nur ob oder ohne sein seine sich sie sind so über um und uns unser unter vom von vor war waren " +
    "was wenn wer wie wir wird zu zum zur",
  es:
    "a al algo como con cual cuando de del desde donde el ella ellas ellos en entre era es esa ese eso esta está este esto " +
    "están fue ha han hasta hay la las le les lo los me mi mis muy más nada ni no nos o os para pero por porque que qué se " +
    "ser si sí sin sobre son su sus también te tiene todo tu tus un una uno unos y ya yo él",
  it:
    "a ad agli ai al alla alle allo anche che chi ci come con cui da dal dalla dei del della delle di e è ed gli ha hanno ho i " +
    "il in io la le lei li lo loro lui ma mi mia mio ne nei nel nella no noi non o per perché più quella quello questa questo " +
    "se sei si sia sono su sua sul sulla suo ti tra tu un una uno vi voi",
  pt:
    "a à ao aos as às até com como da das de dela dele do dos e é ela elas ele eles em entre era essa esse esta está este eu foi " +
    "há isso isto já lhe mais mas me meu minha muito na nas não nem no nos nós o os ou para pela pelo por quando que quem se " +
    "sem ser seu seus só sua suas são também te tem um uma você vocês",
  nl:
    "aan al alles als bij dan dat de der deze die dit doch door dus een en er ge geen had heb hebben heeft hem het hier hij " +
    "hoe hun iets ik in is ja je kan kon maar me meer men met mij mijn moet na naar niet niets nog nu of om omdat onder ons " +
    "ook op over te toch toen tot u uit uw van veel voor want waren was wat we wel werd wie wij worden wordt zal ze zei zelf " +
    "zich zij zijn zo zonder zou",
  pl:
    "a aby ale bez bo by być był była było być co czy dla do gdy gdzie go i ich ich ile im ja jak jako je jego jej jest jeszcze " +
    "już każdy kiedy kto która które który lub ma mi mnie może my na nad nam nas nic nie niż o od on ona one oni ono oraz po " +
    "pod przed przez przy się są ta tak także tam te tego tej ten to tu ty tylko tym u w we więc wszystko z za ze że",
  tr:
    "acaba ama ancak artık bana ben beni benim bir biri birkaç biz bu buna bunu bunun çok çünkü da daha de defa diye en eğer " +
    "gibi hem hep hepsi her hiç için ile ise kez ki kim mı mi mu mü nasıl ne neden nerede niye o ona onlar onu onun sanki " +
    "sen seni siz şey şu tüm ve veya ya yani",
  ru:
    "а без бы был была были было быть в вам вас весь во вот все всё вы где да для до его ее её ей если есть еще ещё же за и " +
    "из или им их к как ко когда кто ли либо мне может мы на над нас не него нее неё нет ни них но ну о об он она они оно от " +
    "очень по под при с со так также там тебя то того тоже только том ты у уже чего чем что чтобы это этого этот я",
  uk:
    "а або але без був була були було бути в вам вас від він вона вони воно все всі ви де для до є ж за з зі і із її їм їх й " +
    "його коли ли ми мені мене на над нам нас не немає ні ну о об по під при про та так також там те ти тільки то " +
    "того тому у це цей ці чи що щоб я як який яка які",
  id:
    "ada adalah agar akan aku anda antara apa atau bagi bahwa bisa dalam dan dapat dari dengan di dia hanya harus ia ini itu " +
    "jika juga kami kamu karena kata ke kepada kita lagi lain lebih mereka namun oleh pada para saat saja sangat saya " +
    "sebagai sebuah secara sedang seperti sudah telah tetapi tidak untuk yang",
  vi:
    "bị bởi các cái cho chưa có của cùng cũng đã đang để đến đi được hay khi không là lại lên mà một này nên nếu như những nhưng " +
    "ở qua ra rất rồi sẽ tại theo thì từ và vào vẫn về với vì",
  ar:
    "إلى إن أن أو أي إذا الذي التي الذين أنا أنت بعد بين ثم حتى حيث ذلك على عن عند غير في فيه قبل قد كان كانت كل كما لا لم لن له " +
    "لها لكن ما مع من منه منها هذا هذه هل هم هنا هو هي و يكون",
  hi:
    "और का की के को में है हैं था थी थे से पर यह वह ये वे कि जो तो भी ही एक हो होता होती होते कर करना करने किया गया गई गए इस उस इन उन ने " +
    "लिए साथ या नहीं तक अब जब मैं हम आप अपने अपनी अपना",
};

/** The languages with a list of their own. */
export const stopWordLanguages: readonly string[] = Object.keys(lists);

const sets = new Map<string, ReadonlySet<string>>();

/** The common words of a language. Unknown languages, and those written without gaps, get an English list. */
export function stopWords(language = "en"): ReadonlySet<string> {
  const code = Object.hasOwn(lists, language) ? language : "en";
  let set = sets.get(code);
  if (!set) {
    set = new Set(lists[code].split(" "));
    sets.set(code, set);
  }
  return set;
}

export function isStopWord(word: string, language = "en"): boolean {
  return stopWords(language).has(word.toLowerCase().replace(/’/g, "'"));
}
