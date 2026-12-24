const BAD=/\b(f+u+c*k\w*|fck|shit|bitch\w*|asshole|bastard|dick|pussy|porn\w*|sex|sexy|sexchat|nudes?|slut|whore|chod\w*|chud\w*|cudi|khanki\w*|magi|magir|bal|baal|sala|shala|kutt?a|kuttar|madarchod|bainchod|bokachoda|haramjada|harami|shuorer)\b/;
const SOCIAL=/\b(fb|facebook|insta|instagram|whats ?app|imo|telegram|snap|snapchat|tiktok|messenger|discord|phone (number|no)|mobile (number|no)|(your|ur) (id|number)|(number|id) (dao|daw|den|de))\b/;
const BN=['চোদ','চুদ','খানকি','মাদারচ','হারামি','হারামজাদা','কুত্তা','শুয়োরের'],BNW=['বাল','মাগি','মাগী','শালা'];
const BNS=['ফেসবুক','ইনস্টা','হোয়াটসঅ্যাপ','টেলিগ্রাম','নাম্বার','নম্বর','আইডি'];
module.exports=text=>{
 const t=text.normalize('NFC').toLowerCase().replace(/[\u200b-\u200d]/g,'').replace(/@/g,'a').replace(/\$/g,'s').replace(/(.)\1{2,}/g,'$1').replace(/\b([a-z])[\s.\-_*]+(?=[a-z]\b)/g,'$1');
 const w=t.split(/[\s.,!?।]+/),has=a=>a.some(x=>t.includes(x.normalize('NFC')));
 if(BAD.test(t)||has(BN)||w.some(x=>BNW.includes(x)))return 'bad';
 const d=t.replace(/[০-৯]/g,c=>'০১২৩৪৫৬৭৮৯'.indexOf(c));
 if(SOCIAL.test(t)||has(BNS)||w.includes('ইমো')||/(\d[\s\-]*){8,}/.test(d))return 'social';
 return null};
