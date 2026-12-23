# Blindspot · v1.11.2

[English](README.md) · [한국어](README.ko.md) · [简体中文](README.zh-Hans.md) · [हिन्दी](README.hi.md) · [Español](README.es.md) · [Français](README.fr.md)

Blindspot सभी मॉडल और प्रदाताओं के लिए DeepSeek Harness में अपने आप सुझाव जोड़ता है। इसमें अधूरे खोज परिणाम, डेटाबेस लेनदेन और देर से आए जवाब शामिल हैं।

`text` खोज परिणामों में हाइलाइट की सीमाओं और लंबे नामों के प्रत्यय की जाँच याद दिलाता है। संयुक्त इमोजी और `क्ष` जैसे संयुक्त अक्षरों (यूनिकोड GB9c) को `Intl.Segmenter` के साथ और उसके बिना जाँचें। ज़रूरत पर ग्रैफीम पॉलीफ़िल अपनाएँ। कोड पॉइंट की जाँच इन सीमाओं को नहीं परखती।

`text` के लिए JavaScript उत्तरों और स्वीकृत संपूर्ण JS फ़ाइल लेखन की जाँच कोड चलाए बिना अपने आप होती है। `/blindspot status` या `/blindspot results` में `polyfill` देखें। संभावित कमी पर `missing-fallback`, अनिश्चितता पर `unverified` और कोई निदान न होने पर `null` मिलता है। प्रति इनपुट सीमा 65,536 UTF-16 इकाइयाँ है। API बंद करके भी जाँचें।

`persist` स्थानीय संग्रह में विफलता के बाद गलत सफलता संदेश या शेष राशि की जाँच करता है।

पूर्वावलोकन और CLI `--explain` में नियम आईडी, बहिष्करण कोड और निर्देश की लंबाई (यूनिकोड कोड पॉइंट और UTF-8 बाइट) समान हैं।

## इंस्टॉल करें

**npm · 1.11.2**  ·  **स्वचालित सुझाव और सेटिंग**

1.11.2 से Blindspot शुरू होने पर ज़रूरी DSH API जाँचता है। API संगत रहने पर यह DSH के नए संस्करणों में भी काम कर सकता है।

`desktop` की जगह अपनी प्रोफ़ाइल का नाम लिखें और [npm से Blindspot](https://www.npmjs.com/package/dsh-blindspot) इंस्टॉल करें।

~~~powershell
$targetProfile = 'desktop'
dsh plugin --profile $targetProfile add dsh-blindspot@1.11.2
~~~

ऑफ़लाइन इंस्टॉल करने के लिए पैकेज को किसी स्थायी फ़ोल्डर में रखें और वहीं PowerShell खोलें। स्रोत से पैकेज बनाने के लिए रिपॉज़िटरी में `npm run release` चलाएँ और `dist` फ़ोल्डर खोलें।

```powershell
$targetProfile = 'desktop'
$archive = (Resolve-Path -LiteralPath './dsh-blindspot-1.11.2.tgz').Path
dsh plugin --profile $targetProfile add $archive --offline --ignore-scripts
```

DSH फिर शुरू करें। सभी मॉडल में सुझाव अपने आप चालू होंगे। **सेटिंग → Blindspot** में सुझाव, भाषा और अलग-अलग नियम बदलें। बदलाव अगले अनुरोध से लागू होंगे।

## उदाहरण

```text
/blindspot lang hi
/blindspot preview PostgreSQL की दो तालिकाओं में ऑर्डर और भुगतान एक साथ सहेजें
```

मौजूदा सत्र में रोकने के लिए `/blindspot off` और प्रोफ़ाइल सेटिंग पर लौटने के लिए `/blindspot auto` चलाएँ। फ़ाइल जाँच और पैच सुझावों के लिए अलग अनुमति चाहिए। मॉडल या प्रदाता बदलने पर अनुमति हट जाती है। केवल लागत प्रयोग DeepSeek Flash 1214 तक सीमित है।

`/blindspot on` अनुमति नहीं देता। एक मोड चुनें और पथ जाँचें। विश्वसनीय फ़ाइल में सीमा यूनिकोड कोड पॉइंट गिनती हो तभी दिखाया गया `/blindspot approve <कोड>` 60 सेकंड में चलाएँ।

```text
/blindspot on verify label.js
/blindspot on repair label.js
```

`verify` स्वीकृत फ़ाइल पर DSH के `write` और एक मिलान वाले `edit` को जाँचता है। `repair` एक सुझाव की मेमोरी में दोबारा जाँच करता है। कोई भी मोड फ़ाइल नहीं लिखता या प्रोजेक्ट कोड नहीं चलाता। `/blindspot results` से पिछले 32 रिकॉर्ड और `/blindspot patch` से सुझाव देखें। `/blindspot off` अनुमति और इतिहास मिटाता है।

शुरुआत में एक जाँच सक्रिय रहती है। अलग फ़ाइल समूहों की समानांतर जाँच के लिए हर स्वीकृत सत्र में `/blindspot parallel 2` या `4` चलाएँ। सबसे कम सक्रिय सीमा लागू होती है। टकराव पर निर्णय रोक दिया जाता है और DSH का लेखन चलता रहता है। `/blindspot parallel 1` क्रमिक जाँच बहाल करता है।

`/blindspot on repair label.js --compare` को नई मंज़ूरी देने पर उसी मूल फ़ाइल पर अधिकतम दो विकल्प जाँचे जाते हैं। `/blindspot patch` सफल विकल्पों में सबसे कम बाइट जोड़ने और हटाने वाला पैच दिखाता है। बराबरी पर `/blindspot patch 1` और `/blindspot patch 2` देखें। बिना विकल्प के एक ही पैच जाँचा जाता है।

Blindspot बदलाव से पहले और बाद में वही जाँच दो बार करता है। केवल सफल से असफल होने पर इसे नई गड़बड़ी माना जाता है। पुरानी, अस्पष्ट या अस्थिर विफलताओं पर पैच नहीं मिलता। नई फ़ाइल की पुष्टि (`created`) होने पर सुझाव मिल सकता है।

एकल जाँच पर लौटें → `/blindspot attribution off` · ↩ `/blindspot attribution on`

एक ही स्वीकृत सत्र में एक जैसी फ़ाइल सामग्री के लिए केवल सफल जाँच के परिणाम दोबारा इस्तेमाल होते हैं। पहले मिलान पर और उसके बाद हर 32 मिलान पर पूरी जाँच से तुलना होती है। पूरी जाँच के लिए `/blindspot reuse off` और दोबारा उपयोग के लिए `/blindspot reuse on` चलाएँ।

डिफ़ॉल्ट `/blindspot trim observe` संदेश बदले बिना संभावित बचत बाइट में गिनता है। `/blindspot trim on` से `truncateLabel` वाले कार्य की सफल जाँच के बाद अधिकतम 60 सेकंड के लिए केवल यूनिकोड काटने का सुझाव हटता है। हाइलाइट और प्रत्यय के सुझाव रहते हैं। `/blindspot trim off` पूरा संदेश लौटाता है। माप UTF-8 बाइट में है, बिल किए गए टोकन में नहीं।

एक स्थानीय `.js` या `.mjs` सापेक्ष पथ चुनें। डिफ़ॉल्ट `label.js` है और आकार सीमा 16 KiB है। केवल नीचे का फ़ंक्शन या उसका सुधरा रूप स्वीकार है। सीमा शून्य या धनात्मक पूर्णांक हो। अन्य कोड और बाहरी या शेल बदलावों की जाँच की गारंटी नहीं है।

```js
export function truncateLabel(value, limit) { return value.slice(0, limit); }
```

## सत्र के नियम

पुराने `exclude`, `include`, `reset` के आगे `hint` लगाएँ। इससे केवल संकेत बदलते हैं। स्वीकृत जाँच जारी रहती है।

दोहराए गए नियम को हटाने के लिए `/blindspot hint exclude atomic` और वापस लाने के लिए `/blindspot hint include atomic` चलाएँ। `/blindspot status` से आईडी देखें। `/blindspot hint reset` या प्लगइन बंद करने से सूची साफ़ होती है।

## भाषा

इस सत्र की भाषा के लिए `/blindspot lang hi` चलाएँ। `auto` पहले DSH की पसंद और फिर परिवेश की भाषा देखता है। कोई समर्थित भाषा न मिलने पर अंग्रेज़ी का उपयोग होता है। नियमों के CLI में `--lang` दें।

`en` · `ko` · `zh-Hans` · `hi` · `es` · `fr` · `auto`

```powershell
node tools/rules.mjs --lang hi --task "PostgreSQL की दो तालिकाओं में ऑर्डर और भुगतान एक साथ सहेजें"
```

## अपडेट, वापसी और हटाना

पिछला पैकेज सँभालकर रखें। उसी प्रोफ़ाइल में नया पैकेज इंस्टॉल करें और DSH फिर से शुरू करके संस्करण जाँचें। पिछले संस्करण पर लौटने के लिए पहले दो कमांड चलाएँ और फिर से शुरू करें। आखिरी कमांड प्लगइन हटाता है।

```powershell
$previous = (Resolve-Path -LiteralPath './dsh-blindspot-1.11.1.tgz').Path
dsh plugin --profile $targetProfile add $previous --offline --ignore-scripts
```

```powershell
dsh plugin --profile $targetProfile remove dsh-blindspot
```

## सीमाएँ

हर अनुरोध में अधिकतम दो निर्देश और कुल 256 अक्षर जुड़ते हैं। कीवर्ड के आधार पर चयन में संदर्भ छूट सकता है। प्लगइन मॉडल को अलग से कॉल नहीं करता और मूल अनुरोध सहेजता नहीं है। निर्देश इनपुट में गिने जाते हैं। उन्हें `AGENTS.md` में न दोहराएँ। कोड की गुणवत्ता पर असर अभी मापा नहीं गया है।

## `--bundle`

एक ही फ़ोल्डर की तीन फ़ाइलों को इंटरफ़ेस, संग्रह और स्थिति के क्रम में स्वीकृत करें। केवल नीचे दिए गए समकालिक ढाँचे समर्थित हैं। उदाहरण में सुधार की ज़रूरत है। रोलबैक, पुनः प्रयास और दोहरे प्रभाव की जाँच एक साथ होती है। संयुक्त पैच अपने आप लागू नहीं होता।

~~~text
/blindspot on repair --bundle ui.mjs store.mjs state.mjs --compare
~~~

`ui.mjs`

~~~js
import {save} from './store.mjs';
import {apply} from './state.mjs';
export function submit(db,state,id,notify){apply(state,id);notify(id);return save(db,id)}
~~~

`store.mjs`

~~~js
export function save(db,id){if(db.has(id))return false;db.lock(id);db.receipt(id);return true}
~~~

`state.mjs`

~~~js
export function apply(state,id){state.push(id)}
~~~

## `--journal`

रिकॉर्ड वैकल्पिक हैं। पुनरारंभ के बाद वही फ़ाइलें और विकल्प फिर से स्वीकृत करें। दोबारा लिखे बिना जाँच होती है। आंशिक या बाहरी बदलाव पर निर्णय रुकता है। बंद करने पर पुराने रिकॉर्ड रहते हैं। resolve केवल चुना हुआ रिकॉर्ड हटाता है। मिटा हुआ डेटा वापस नहीं आता।

~~~text
/blindspot on repair label.js --journal
/blindspot approve <code>
/blindspot journal list
/blindspot journal resume <id>
/blindspot journal resolve <id>
/blindspot journal off
~~~

## `/blindspot guard`

बदलाव लागू होने के बाद गंभीर नई विफलता दोहराने पर इस परियोजना में केवल संबंधित संस्करण रुकता है। जाँच और सुझाव चलते रहते हैं। स्थिति के लिए `/blindspot guard` और फिर जाँच के लिए `/blindspot guard recheck <transform>` चलाएँ। सफल जाँच के बाद नई मंज़ूरी चाहिए। `--journal` के साथ रोक पुनरारंभ के बाद भी बनी रहती है। निगरानी में त्रुटि होने पर केवल जाँच चलती है।

## `/blindspot cost`

स्वीकृति के बाद कार्य से पहले `/blindspot cost start` और सभी पुनः प्रयासों के बाद `/blindspot cost finish` चलाएँ। परिणाम `/blindspot cost` में देखें। समान इनपुट पर `cost fixed` और `cost trial` को अलग-अलग पूरा करें। स्वतः चयन के लिए कम से कम तीन जोड़े, प्रति सत्यापित सफलता 15% कम टोकन, समान या बेहतर पूर्णता दर और कोई गंभीर नई विफलता नहीं होनी चाहिए। अधूरे डेटा पर स्थिर नीति रहती है। अतिरिक्त मॉडल कॉल नहीं होती।
