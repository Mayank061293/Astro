/* ================= ULTRA STABLE AUDIO SYSTEM ================= */

let mediaRecorder = null;
let audioChunks = [];
let timerInterval = null;
let seconds = 0;
let currentStream = null;

let audioContext = null;
let analyser = null;
let source = null;
let dataArray = null;
let animationId = null;
let pendingAudioBlob = null;
let pendingAudioUrl = null;

let recordingState = "idle"; // idle | recording | paused
const AUDIO_RECORDER_STANDARD_FOLDERS = ["Horoscope", "MatchMaking"];

function renderAudioRecorderFolderOptions(selectedFolderName = ""){
  const folderSelect = document.getElementById("audioLinkedFolderSelect");
  if(!folderSelect){
    return;
  }

  folderSelect.innerHTML = `<option value="">Select folder</option>` + AUDIO_RECORDER_STANDARD_FOLDERS.map(folderName => `
    <option value="${escapeHtmlAttribute(folderName)}">${escapeHtmlText(folderName)}</option>
  `).join("");

  if(selectedFolderName && AUDIO_RECORDER_STANDARD_FOLDERS.includes(selectedFolderName)){
    folderSelect.value = selectedFolderName;
  }
}

async function getAudioRecorderFolderPath(folderName){
  if(!folderName || !currentClientName){
    return "";
  }
  const resolvedClientFolderName = typeof resolveClientStorageFolderName === "function"
    ? await resolveClientStorageFolderName(currentClientName)
    : currentClientName;
  return `clients/${resolvedClientFolderName}/${folderName}`;
}

function setAudioRecorderMessage(message){
  const empty = document.getElementById("audioLinkedFilePreviewEmpty");
  if(empty) empty.textContent = message;
}

function updateRecorderButtons(){
  const startBtn = document.getElementById("audioStartBtn");
  const pauseBtn = document.getElementById("audioPauseBtn");
  const resumeBtn = document.getElementById("audioResumeBtn");
  const stopBtn = document.getElementById("audioStopBtn");

  if(startBtn) startBtn.disabled = recordingState === "recording";
  if(pauseBtn) pauseBtn.disabled = recordingState !== "recording";
  if(resumeBtn) resumeBtn.disabled = recordingState !== "paused";
  if(stopBtn) stopBtn.disabled = recordingState === "idle";
}

async function loadAudioRecorderTargetOptions(){
  const folderSelect = document.getElementById("audioLinkedFolderSelect");
  const fileSelect = document.getElementById("audioLinkedFileSelect");
  if(!folderSelect || !fileSelect){
    return;
  }

  let preferredFolderName = "Horoscope";
  if(currentSubFolder){
    preferredFolderName = AUDIO_RECORDER_STANDARD_FOLDERS.find(folderName => currentSubFolder.includes("/" + folderName)) || preferredFolderName;
  }
  renderAudioRecorderFolderOptions(preferredFolderName);

  if(!currentClientName){
    fileSelect.innerHTML = `<option value="">Select client first</option>`;
    setAudioRecorderMessage("Select client first to load PDF preview.");
    previewSelectedAudioTarget();
    return;
  }

  try{
    const folderName = folderSelect.value || preferredFolderName;
    const folderPath = await getAudioRecorderFolderPath(folderName);
    await loadAudioRecorderFilesForFolder(folderPath);
  }catch(error){
    console.error("Unable to load recorder preview files", error);
    fileSelect.innerHTML = `<option value="">Unable to load PDF files</option>`;
    setAudioRecorderMessage("PDF preview load nahi ho paya.");
    previewSelectedAudioTarget();
  }
}

async function loadAudioRecorderFilesForFolder(folderPath, preferredFilePath = ""){
  const fileSelect = document.getElementById("audioLinkedFileSelect");
  if(!fileSelect){
    return;
  }

  if(!folderPath){
    fileSelect.innerHTML = `<option value="">Select folder first</option>`;
    previewSelectedAudioTarget();
    return;
  }

  try{
    const files = await listAudioRecorderPdfFiles(storage.ref(folderPath));

    if(!files.length){
      fileSelect.innerHTML = `<option value="">No PDF files in selected folder</option>`;
      setAudioRecorderMessage("Selected folder me preview ke liye PDF file nahi mili.");
      previewSelectedAudioTarget();
      return;
    }

    fileSelect.innerHTML = `<option value="">Select file</option>` + files.map(file => `
      <option value="${escapeHtmlAttribute(file.fullPath)}">${escapeHtmlText(formatAudioRecorderFileLabel(file.fullPath, folderPath))}</option>
    `).join("");

    const hasPreferredFile = preferredFilePath && files.some(file => file.fullPath === preferredFilePath);
    fileSelect.value = hasPreferredFile ? preferredFilePath : "";
    await previewSelectedAudioTarget();
  }catch(error){
    console.error("Unable to load recorder folder files", error);
    fileSelect.innerHTML = `<option value="">Unable to load PDF files</option>`;
    setAudioRecorderMessage("Selected folder ki files load nahi ho pa rahi.");
    previewSelectedAudioTarget();
  }
}

async function listAudioRecorderPdfFiles(folderRef, bucket = []){
  const result = await folderRef.listAll();
  bucket.push(...result.items.filter(file => file.name !== ".keep" && file.name.toLowerCase().endsWith(".pdf")));
  for(const prefix of result.prefixes){
    await listAudioRecorderPdfFiles(prefix, bucket);
  }
  return bucket.sort((a, b) => a.fullPath.localeCompare(b.fullPath));
}

function formatAudioRecorderFileLabel(filePath, folderPath){
  const relativePath = String(filePath || "").replace(String(folderPath || "") + "/", "");
  return relativePath || (filePath.split("/").pop() || "PDF");
}

async function handleAudioRecorderFolderChange(){
  const folderSelect = document.getElementById("audioLinkedFolderSelect");
  if(!folderSelect){
    return;
  }
  const folderPath = await getAudioRecorderFolderPath(folderSelect.value);
  await loadAudioRecorderFilesForFolder(folderPath);
}

function getAudioRecorderSelectedFilePath(){
  return document.getElementById("audioLinkedFileSelect")?.value || "";
}

async function previewSelectedAudioTarget(){
  const select = document.getElementById("audioLinkedFileSelect");
  const frame = document.getElementById("audioLinkedFilePreview");
  const empty = document.getElementById("audioLinkedFilePreviewEmpty");
  const stage = document.querySelector(".audio-preview-stage");
  if(!select || !frame || !empty){
    return;
  }

  const filePath = getAudioRecorderSelectedFilePath();
  if(!filePath){
    if(stage){
      stage.classList.add("audio-preview-stage-empty");
    }
    frame.classList.add("hidden");
    frame.removeAttribute("src");
    empty.classList.remove("hidden");
    return;
  }

  try{
    const url = await storage.ref(filePath).getDownloadURL();
    if(stage){
      stage.classList.remove("audio-preview-stage-empty");
    }
    frame.src = url;
    frame.classList.remove("hidden");
    empty.classList.add("hidden");
  }catch(error){
    console.error("Unable to preview selected PDF", error);
    frame.classList.add("hidden");
    frame.removeAttribute("src");
    empty.classList.remove("hidden");
    setAudioRecorderMessage("Selected PDF preview nahi ho pa raha.");
    if(stage){
      stage.classList.add("audio-preview-stage-empty");
    }
  }
}

function playRecordingPreview(){
  const preview = document.getElementById("pendingAudioPreview") || document.querySelector("#audioList audio");
  if(preview){
    preview.currentTime = 0;
    preview.play().catch(error => console.error("Audio preview play failed", error));
    return;
  }
  if(pendingAudioUrl){
    const audio = new Audio(pendingAudioUrl);
    audio.play().catch(error => console.error("Pending audio play failed", error));
  }
}

async function toggleAudioRecorderFullscreen(){
  const section = document.getElementById("audioSection");
  if(!section){
    return;
  }

  try{
    if(document.fullscreenElement === section){
      await document.exitFullscreen();
      return;
    }

    if(document.fullscreenElement){
      await document.exitFullscreen();
    }

    await section.requestFullscreen();
  }catch(error){
    console.error("Audio recorder fullscreen toggle failed", error);
  }
}

/* ================= START ================= */

async function startRecording(){

  if(!currentClientId){
    alert("Select client first");
    return;
  }

  if(recordingState === "recording") return;

  try {

    currentStream = await navigator.mediaDevices.getUserMedia({ audio: true });

    mediaRecorder = new MediaRecorder(currentStream);
    audioChunks = [];
    seconds = 0;

    mediaRecorder.ondataavailable = e => {
      if(e.data.size > 0){
        audioChunks.push(e.data);
      }
    };

    mediaRecorder.onstop = handleRecordingStop;

    mediaRecorder.start();

    recordingState = "recording";

    startTimer();
    setupWaveform(currentStream);
    updateRecorderButtons();

  } catch(err){
    alert("Microphone permission denied");
  }
}

/* ================= PAUSE ================= */

function pauseRecording(){

  if(mediaRecorder && recordingState === "recording"){

    mediaRecorder.pause();
    recordingState = "paused";

    stopTimer();
    stopWave();
    updateRecorderButtons();

  }

}

/* ================= RESUME ================= */

function resumeRecording(){

  if(mediaRecorder && recordingState === "paused"){

    mediaRecorder.resume();
    recordingState = "recording";

    startTimer();
    drawWave();
    updateRecorderButtons();

  }

}

/* ================= STOP ================= */

function stopRecording(){

  if(!mediaRecorder || recordingState === "idle") return;

  mediaRecorder.stop();
  recordingState = "idle";

  stopTimer();
  stopWave();

  if(currentStream){
    currentStream.getTracks().forEach(track => track.stop());
  }

  updateRecorderButtons();

}

/* ================= HANDLE STOP ================= */

function handleRecordingStop(){

  if(audioChunks.length === 0) return;

  pendingAudioBlob = new Blob(audioChunks, { type: "audio/webm" });
  if(pendingAudioUrl){
    URL.revokeObjectURL(pendingAudioUrl);
  }
  pendingAudioUrl = URL.createObjectURL(pendingAudioBlob);
  showAudioEditorPanel(pendingAudioBlob, pendingAudioUrl);
  updateRecorderButtons();

}

function showAudioEditorPanel(blob, url){
const panel = document.getElementById("audioEditorPanel");
if(!panel) return;
const selectedFilePath = getAudioRecorderSelectedFilePath();
const selectedFileName = (selectedFilePath.split("/").pop() || "").replace(/\.[^/.]+$/, "");
const suggestedAudioName = selectedFileName ? `${selectedFileName}.webm` : `audio_${Date.now()}.webm`;
panel.classList.remove("hidden");
panel.innerHTML = `
  <h4>Audio Preview & Editor</h4>
  <audio id="pendingAudioPreview" controls src="${url}"></audio>
  <div class="audio-editor-grid">
    <label>File Name
      <input id="pendingAudioName" value="${escapeHtmlAttribute(suggestedAudioName)}">
    </label>
  </div>
  <p class="audio-editor-note">Selected PDF ke naam se audio save hoga, selected file ke saath attach hoga, aur opening page automatically update ho jayega.</p>
  <div class="file-action-group">
    <button type="button" onclick="savePendingAudio(false)">Save</button>
    <button type="button" onclick="discardPendingAudio()">Discard</button>
  </div>
`;
updateRecorderButtons();
}

function discardPendingAudio(){
pendingAudioBlob = null;
if(pendingAudioUrl){
URL.revokeObjectURL(pendingAudioUrl);
pendingAudioUrl = null;
}
const panel = document.getElementById("audioEditorPanel");
if(panel){
panel.classList.add("hidden");
panel.innerHTML = "";
}
updateRecorderButtons();
}

function resetAudioRecorderState(){
pendingAudioBlob = null;
if(pendingAudioUrl){
URL.revokeObjectURL(pendingAudioUrl);
pendingAudioUrl = null;
}
audioChunks = [];
seconds = 0;
recordingState = "idle";
stopTimer();
stopWave();
const frame = document.getElementById("audioLinkedFilePreview");
const empty = document.getElementById("audioLinkedFilePreviewEmpty");
const fileSelect = document.getElementById("audioLinkedFileSelect");
const folderSelect = document.getElementById("audioLinkedFolderSelect");
const panel = document.getElementById("audioEditorPanel");
const timer = document.getElementById("timer");
if(timer) timer.innerText = "00:00";
if(frame){
frame.classList.add("hidden");
frame.removeAttribute("src");
}
if(empty){
empty.classList.remove("hidden");
empty.textContent = currentClientId ? "Select file kijiye, preview yahin dikhega." : "Select client first to load PDF preview.";
}
if(fileSelect){
fileSelect.innerHTML = `<option value="">Select PDF to preview</option>`;
}
if(folderSelect){
renderAudioRecorderFolderOptions("");
folderSelect.value = "";
}
if(panel){
panel.classList.add("hidden");
panel.innerHTML = "";
}
updateRecorderButtons();
}

async function savePendingAudio(trimAudio){
if(!pendingAudioBlob || !currentClientId){
alert("No pending audio to save");
return;
}

const targetFilePath = getAudioRecorderSelectedFilePath();

let blobToSave = pendingAudioBlob;
let fileName = (document.getElementById("pendingAudioName")?.value || `audio_${Date.now()}.webm`)
.replace(/[<>:"/\\|?*\u0000-\u001F]/g, " ")
.replace(/\s+/g, " ")
.trim();

if(!fileName){
fileName = `audio_${Date.now()}.webm`;
}

try{
if(trimAudio){
const start = Number(document.getElementById("audioTrimStart")?.value || 0);
const endRaw = document.getElementById("audioTrimEnd")?.value;
const end = endRaw ? Number(endRaw) : null;
blobToSave = await trimAudioBlob(pendingAudioBlob, start, end);
fileName = fileName.replace(/\.[^/.]+$/, "") + ".wav";
}

const doc = await db.collection("clients").doc(currentClientId).get();
const clientName = doc.data().fullName;
const resolvedClientFolderName = typeof resolveClientStorageFolderName === "function"
? await resolveClientStorageFolderName(clientName)
: clientName;
const fileBaseName = (targetFilePath.split("/").pop() || "audio").replace(/\.[^/.]+$/, "");
const finalExtension = fileName.match(/\.[^/.]+$/)?.[0] || ".webm";
fileName = `${fileBaseName}${finalExtension}`;
const path = "clients/" + resolvedClientFolderName + "/Audio/" + fileName;
const savedRef = storage.ref(path);
await savedRef.put(blobToSave, {
contentType: blobToSave.type || "audio/webm"
});
const savedUrl = await savedRef.getDownloadURL();

if(targetFilePath && typeof createFileAudioLink === "function"){
await createFileAudioLink(targetFilePath, savedRef, savedUrl, {
  audioName: fileName,
  extension: finalExtension,
  replaceExisting: true
});
}

discardPendingAudio();
if(targetFilePath && typeof renderAttachedAudioLinks === "function"){
renderAttachedAudioLinks(targetFilePath);
}
if(targetFilePath){
alert("Audio saved, attached, and opening page updated successfully");
}else{
alert("Audio file saved in Audio folder.");
}
}catch(error){
console.error("Audio save error", error);
alert("Unable to save audio. Trim may not be supported for this browser/audio format.");
}
}

function escapeHtmlAttribute(value){
return String(value || "")
.replace(/&/g, "&amp;")
.replace(/</g, "&lt;")
.replace(/>/g, "&gt;")
.replace(/"/g, "&quot;")
.replace(/'/g, "&#39;");
}

function escapeHtmlText(value){
return String(value || "")
.replace(/&/g, "&amp;")
.replace(/</g, "&lt;")
.replace(/>/g, "&gt;");
}

async function trimAudioBlob(blob, startSeconds, endSeconds){
const arrayBuffer = await blob.arrayBuffer();
const context = new (window.AudioContext || window.webkitAudioContext)();
const audioBuffer = await context.decodeAudioData(arrayBuffer.slice(0));
const start = Math.max(0, Number(startSeconds) || 0);
const end = endSeconds ? Math.min(audioBuffer.duration, Number(endSeconds)) : audioBuffer.duration;
const duration = Math.max(0.1, end - start);
const sampleRate = audioBuffer.sampleRate;
const frameCount = Math.floor(duration * sampleRate);
const offline = new OfflineAudioContext(audioBuffer.numberOfChannels, frameCount, sampleRate);
const sourceNode = offline.createBufferSource();
sourceNode.buffer = audioBuffer;
sourceNode.connect(offline.destination);
sourceNode.start(0, start, duration);
const rendered = await offline.startRendering();
return audioBufferToWavBlob(rendered);
}

function audioBufferToWavBlob(buffer){
const channels = buffer.numberOfChannels;
const sampleRate = buffer.sampleRate;
const length = buffer.length * channels * 2 + 44;
const arrayBuffer = new ArrayBuffer(length);
const view = new DataView(arrayBuffer);
let offset = 0;

function writeString(value){
for(let i = 0; i < value.length; i++){
view.setUint8(offset++, value.charCodeAt(i));
}
}

writeString("RIFF");
view.setUint32(offset, length - 8, true); offset += 4;
writeString("WAVE");
writeString("fmt ");
view.setUint32(offset, 16, true); offset += 4;
view.setUint16(offset, 1, true); offset += 2;
view.setUint16(offset, channels, true); offset += 2;
view.setUint32(offset, sampleRate, true); offset += 4;
view.setUint32(offset, sampleRate * channels * 2, true); offset += 4;
view.setUint16(offset, channels * 2, true); offset += 2;
view.setUint16(offset, 16, true); offset += 2;
writeString("data");
view.setUint32(offset, length - offset - 4, true); offset += 4;

for(let i = 0; i < buffer.length; i++){
for(let channel = 0; channel < channels; channel++){
const sample = Math.max(-1, Math.min(1, buffer.getChannelData(channel)[i]));
view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
offset += 2;
}
}

return new Blob([arrayBuffer], { type: "audio/wav" });
}

/* ================= TIMER ================= */

function startTimer(){

  if(timerInterval) return;

  timerInterval = setInterval(()=>{
    seconds++;

    let m = Math.floor(seconds/60);
    let s = seconds%60;

    document.getElementById("timer").innerText =
      ("0"+m).slice(-2) + ":" + ("0"+s).slice(-2);

  },1000);

}

function stopTimer(){

  if(timerInterval){
    clearInterval(timerInterval);
    timerInterval = null;
  }

}

/* ================= WAVEFORM ================= */

function setupWaveform(stream){

  audioContext = new (window.AudioContext || window.webkitAudioContext)();
  analyser = audioContext.createAnalyser();
  source = audioContext.createMediaStreamSource(stream);

  source.connect(analyser);
  analyser.fftSize = 2048;

  dataArray = new Uint8Array(analyser.frequencyBinCount);

  drawWave();

}

function drawWave(){

  if(!analyser || recordingState !== "recording") return;

  const canvas = document.getElementById("waveCanvas");
  const ctx = canvas.getContext("2d");

  analyser.getByteTimeDomainData(dataArray);

  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0,0,canvas.width,canvas.height);

  ctx.lineWidth = 2;
  ctx.strokeStyle = "#38bdf8";

  ctx.beginPath();

  let sliceWidth = canvas.width / dataArray.length;
  let x = 0;

  for(let i=0;i<dataArray.length;i++){
    let v = dataArray[i]/128.0;
    let y = v * canvas.height/2;

    if(i===0){
      ctx.moveTo(x,y);
    } else {
      ctx.lineTo(x,y);
    }

    x += sliceWidth;
  }

  ctx.lineTo(canvas.width, canvas.height/2);
  ctx.stroke();

  animationId = requestAnimationFrame(drawWave);

}

function stopWave(){
  if(animationId){
    cancelAnimationFrame(animationId);
    animationId = null;
  }
}

/* ================= LOAD AUDIO ================= */

function loadAudioList(){

  if(!currentClientId) return;

  db.collection("clients").doc(currentClientId).get().then(async doc=>{

    let clientName = doc.data().fullName;
    const resolvedClientFolderName = typeof resolveClientStorageFolderName === "function"
      ? await resolveClientStorageFolderName(clientName)
      : clientName;
    let path = "clients/" + resolvedClientFolderName + "/Audio";

    let list = document.getElementById("audioList");
    list.innerHTML = "Loading...";

    storage.ref(path).listAll().then(res=>{

      list.innerHTML = "";

      if(res.items.length === 0){
        list.innerHTML = "No audio files";
        updateRecorderButtons();
        return;
      }

      res.items.forEach(file=>{

        file.getDownloadURL().then(url=>{
          list.innerHTML += `
            <div class="file-item">
              <div class="audio-file-row">
                <strong>${file.name}</strong>
                <audio controls src="${url}"></audio>
              </div>
              <div class="file-action-group">
                <a href="${url}" download>Download</a>
                <button type="button" onclick="renameStorageEntry('${encodeURIComponent(file.fullPath)}')">Edit Name</button>
                <button type="button" onclick="deleteAudio('${file.fullPath}')">Delete</button>
              </div>
            </div>
          `;
          updateRecorderButtons();

        });

      });

    });

  });

  loadAudioRecorderTargetOptions();

}

function deleteAudio(path){
  if(!confirm("Delete this audio?")) return;
  storage.ref(path).delete().then(()=>{
    loadAudioList();
  });
}

window.loadAudioRecorderTargetOptions = loadAudioRecorderTargetOptions;
window.handleAudioRecorderFolderChange = handleAudioRecorderFolderChange;
window.previewSelectedAudioTarget = previewSelectedAudioTarget;
window.playRecordingPreview = playRecordingPreview;
window.toggleAudioRecorderFullscreen = toggleAudioRecorderFullscreen;
window.resetAudioRecorderState = resetAudioRecorderState;
updateRecorderButtons();



