const lessons = {
  words: [
    ["comfortable","舒适的；自在的","注意中间音节弱读，不要把每个字母都读得一样重。"],
    ["usually","通常","注意开头的 /juː/，后面保持自然连贯。"],
    ["beautiful","美丽的","重音在第一个音节，后面两个音节轻一些。"],
    ["thought","想法；认为","注意 th 是舌尖轻触上下齿之间的摩擦音。"],
    ["world","世界","注意词尾辅音群，不要额外添加元音。"],
    ["vegetable","蔬菜","美式口语中通常是三个音节，避免逐字母拼读。"]
  ],
  sentences: [
    ["How are you doing today?","你今天过得怎么样？","注意 how 的元音，并把 are you 自然连读。"],
    ["I'd like a cup of coffee, please.","我想要一杯咖啡。","I'd like 语气自然，coffee 的重音在第一个音节。"],
    ["Could you say that again?","你可以再说一遍吗？","注意 could you 的连读，句尾语调保持礼貌。"],
    ["I'm still learning English.","我还在学习英语。","still 的词尾 /l/ 要清楚，learning 的重音在第一个音节。"],
    ["What do you recommend?","你有什么推荐？","注意 what do you 在自然语速中的连读。"]
  ],
  conversation: [
    ["Tell me about your day.","跟我说说你今天过得怎么样。","先完整朗读，再尝试用自己的话回答。"],
    ["What do you usually do on weekends?","你周末通常做什么？","注意 usually 的重音和 weekends 的词尾。"],
    ["I'm looking for a good place to eat.","我正在找一家好吃的餐厅。","注意 looking 的 /ʊ/，并保持整句节奏。"]
  ]
};
let mode = "words", index = 0, recorder = null, chunks = [], stream = null, startedAt = 0;
const $ = id => document.getElementById(id);
const target = $("target"), translation = $("translation"), transcript = $("transcript");
const recognitionAvailable = !!(window.SpeechRecognition || window.webkitSpeechRecognition);
let recognition = null;

let vocabulary = [];
let filteredVocabulary = [];

function current(){
  if(mode === "words"){
    if(filteredVocabulary.length === 0){
      return ["没有找到匹配单词", "请更换搜索内容或学习阶段", "暂无练习内容"];
    }
    const item = filteredVocabulary[index % filteredVocabulary.length];
    return [
      item.word,
      (item.phonetic ? item.phonetic + " · " : "") + item.meaning,
      (item.note || "") + (item.example ? " 例句：" + item.example + "（" + item.translation + "）" : "")
    ];
  }
  return lessons[mode][index % lessons[mode].length];
}

function filterVocabulary(){
  const stage = $("stageSelect").value;
  const keyword = $("vocabSearch").value.trim().toLowerCase();

  filteredVocabulary = vocabulary.filter(item =>
    item.stage === stage &&
    (!keyword ||
      item.word.toLowerCase().includes(keyword) ||
      item.meaning.includes(keyword))
  );

  index = 0;
  $("vocabCount").textContent = "当前阶段找到 " + filteredVocabulary.length + " 个单词";
  renderLesson();
}

async function loadVocabulary(){
  try{
    const response = await fetch("./data/vocabulary.json");
    if(!response.ok) throw new Error("词库文件读取失败");

    vocabulary = await response.json();
    filterVocabulary();
  }catch(error){
    $("vocabCount").textContent = "词库加载失败，请检查网络或文件路径。";
    console.error(error);
  }
}

function renderLesson(){
  const item = current();

  target.textContent = item[0];
  translation.textContent = item[1];
  $("feedbackText").textContent = item[2];

  $("modeLabel").textContent = mode==="words"?"WORD PRACTICE":mode==="sentences"?"DAILY SENTENCES":"FREE SPEAKING";
  $("lessonTitle").textContent = mode==="words"?"单词发音":mode==="sentences"?"日常句子":"自由表达";

  $("vocab-tools")?.hidden = mode !== "words";
  transcript.value="";
  $("comparison").innerHTML="";
  $("playback").hidden=true;
}

$("stageSelect").addEventListener("change", filterVocabulary);
$("vocabSearch").addEventListener("input", filterVocabulary);
function speak(text){
  if(!("speechSynthesis" in window)){alert("当前浏览器暂不支持语音合成。");return;}
  speechSynthesis.cancel();
  const u=new SpeechSynthesisUtterance(text);u.lang="en-US";u.rate=.88;
  const voices=speechSynthesis.getVoices();
  const american=voices.find(v=>v.lang==="en-US" && /Samantha|Ava|Alex|Google US English/i.test(v.name)) || voices.find(v=>v.lang==="en-US");
  if(american)u.voice=american;
  speechSynthesis.speak(u);
}
$("speakBtn").addEventListener("click",()=>speak(current()[0]));
$("nextBtn").addEventListener("click",()=>{index++;renderLesson();});
document.querySelectorAll(".tab").forEach(btn=>btn.addEventListener("click",()=>{
  document.querySelectorAll(".tab").forEach(x=>x.classList.remove("active"));btn.classList.add("active");
  const tab=btn.dataset.tab;
  $("practice").hidden=tab==="history";$("historyPanel").hidden=tab!=="history";
  if(tab!=="history"){mode=tab;index=0;renderLesson();}else renderHistory();
}));
function compare(){
  const expected=current()[0].toLowerCase().replace(/[^\w\s']/g,"").trim();
  const actual=transcript.value.toLowerCase().replace(/[^\w\s']/g,"").trim();
  if(!actual){$("comparison").textContent="请先输入语音识别结果，或听自己的录音后手动填写。";return;}
  const exact=expected===actual;
  const wordsA=expected.split(/\s+/),wordsB=actual.split(/\s+/);
  const missing=wordsA.filter(w=>!wordsB.includes(w));
  const extra=wordsB.filter(w=>!wordsA.includes(w));
  $("comparison").innerHTML=exact
    ? '<span class="good">✓ 文本一致！</span> 这说明识别出的文字与目标内容一致，但不代表每个音素都已标准。'
    : '<span class="bad">需要再练习</span><br>目标内容：'+escapeHtml(current()[0])+'<br>识别/听写内容：'+escapeHtml(transcript.value)+'<br>'+(missing.length?'可能漏读或识别不同：'+escapeHtml(missing.join(", "))+'<br>':'')+(extra.length?'多出的词：'+escapeHtml(extra.join(", ")):'')+'<br>请回放录音，重点检查这些词。';
  saveSession(exact);
}
function escapeHtml(s){return s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
$("checkBtn").addEventListener("click",compare);

async function startRecording(){
  if(!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder){
    $("recordStatus").textContent="此浏览器不支持网页录音，请尝试更新 iOS 和 Safari。";return;
  }
  try{
    stream=await navigator.mediaDevices.getUserMedia({audio:true});
    chunks=[];recorder=new MediaRecorder(stream);recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
    recorder.onstop=()=>{
      const blob=new Blob(chunks,{type:recorder.mimeType||"audio/mp4"});
      const url=URL.createObjectURL(blob);$("playback").src=url;$("playback").hidden=false;
      stream.getTracks().forEach(t=>t.stop());stream=null;
      $("recordStatus").textContent="录音完成。点击下方播放，听听自己的发音。";
      $("recordBtn").classList.remove("recording");$("recordText").textContent="重新录音";
    };
    recorder.start();startedAt=Date.now();$("recordBtn").classList.add("recording");
    $("recordText").textContent="结束录音";$("recordStatus").textContent="正在录音，请清晰朗读……";
  }catch(e){$("recordStatus").textContent="无法使用麦克风："+e.message+"。请在 Safari 中允许麦克风权限。";}
}
function stopRecording(){if(recorder&&recorder.state==="recording")recorder.stop();}
$("recordBtn").addEventListener("click",()=>{if(recorder&&recorder.state==="recording")stopRecording();else startRecording();});

function getHistory(){try{return JSON.parse(localStorage.getItem("mec_history")||"[]")}catch{return []}}
function saveSession(exact){
  const h=getHistory();h.unshift({date:new Date().toLocaleString(),mode,target:current()[0],exact});
  localStorage.setItem("mec_history",JSON.stringify(h.slice(0,100)));updateStats();
}
function updateStats(){
  const h=getHistory();$("sessions").textContent=h.length;$("minutes").textContent=h.length;
  const days=[...new Set(h.map(x=>x.date.split(",")[0]))];$("streak").textContent=days.length;
}
function renderHistory(){
  const h=getHistory();$("historyList").innerHTML=h.length?h.map(x=>`<div class="history-item"><strong>${escapeHtml(x.target)}</strong><small>${escapeHtml(x.date)} · ${x.exact?"文本一致":"需要复习"}</small></div>`).join(""):'<p class="muted">还没有练习记录。完成第一次练习后，这里会显示你的进步。</p>';
}
$("clearBtn").addEventListener("click",()=>{if(confirm("确定清空本机所有练习记录吗？")){localStorage.removeItem("mec_history");updateStats();renderHistory();}});
updateStats();renderLesson();
loadVocabulary();
// ===== 语音识别功能 =====
const recognitionButton = $("recognitionBtn");
const recognitionStatus = $("recognitionStatus");
let recognitionActive = false;

if (recognitionAvailable) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  try {
    recognition = new SR();
    recognition.lang = "en-US";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      recognitionActive = true;
      recognitionButton.textContent = "🎤 正在识别……";
      recognitionStatus.textContent = "正在听你朗读，请开始说英语。";
    };

    recognition.onresult = (event) => {
      const result = event.results[0][0].transcript;
      transcript.value = result;
      recognitionStatus.textContent = "识别成功！请点击「对照练习内容」查看结果。";
    };

    recognition.onerror = (event) => {
      const messages = {
        "not-allowed": "麦克风权限被拒绝，请允许浏览器使用麦克风。",
        "no-speech": "没有检测到语音，请靠近麦克风再试一次。",
        "audio-capture": "没有找到可用麦克风，请检查设备。",
        "network": "语音识别网络服务连接失败，请检查网络。",
        "service-not-allowed": "浏览器或系统未允许语音识别服务。"
      };

      recognitionStatus.textContent =
        messages[event.error] || "识别失败：" + event.error;
    };

    recognition.onend = () => {
      recognitionActive = false;
      recognitionButton.textContent = "🎤 开始语音识别";

      if (recognitionStatus.textContent.includes("正在听")) {
        recognitionStatus.textContent = "识别已结束。如果没有文字，请再试一次。";
      }
    };

    recognitionButton.addEventListener("click", () => {
      if (recognitionActive) {
        recognition.stop();
        return;
      }

      transcript.value = "";
      recognitionStatus.textContent = "正在启动麦克风……";

      try {
        recognition.start();
      } catch (error) {
        recognitionStatus.textContent =
          "启动失败：" + error.message + "。请稍后重试。";
      }
    });

  } catch (error) {
    recognitionStatus.textContent = "语音识别初始化失败：" + error.message;
  }

} else {
  recognitionStatus.textContent =
    "当前浏览器不支持语音识别，请更换支持该功能的浏览器。";
}
if("serviceWorker" in navigator && location.protocol.startsWith("http"))window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
