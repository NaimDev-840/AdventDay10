const firebaseConfig = {
  apiKey: "AIzaSyAKIvQZIhxMJ9MdEcyxN5-WQWXHo5EMySw",
  authDomain: "desk-8d09a.firebaseapp.com",
  databaseURL: "https://desk-8d09a-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "desk-8d09a",
  storageBucket: "desk-8d09a.firebasestorage.app",
  messagingSenderId: "676402247212",
  appId: "1:676402247212:web:d0b1960bcaeb25919cc389"
};
 
firebase.initializeApp(firebaseConfig);
 
const base = firebase.database().ref("notes");
 
const menu = document.getElementById("menu");
const noteForm = document.getElementById("noteForm");
const textZone = document.getElementById("textZone");
const imageZone = document.getElementById("imageZone");
const voiceZone = document.getElementById("voiceZone");
const textInput = document.getElementById("textInput");
const imageInput = document.getElementById("imageInput");
const recordButton = document.getElementById("recordButton");
const preview = document.getElementById("preview");
const nameInput = document.getElementById("nameInput");
const sendButton = document.getElementById("sendButton");
const board = document.getElementById("board");
 
let pendingNote = null;
 
const MAX_AUDIO_SIZE = 500000;
 
function getChoice() {
  return noteForm.querySelector("input[name='type']:checked").value;
}
 
function updateZones() {
  const choice = getChoice();
  textZone.hidden = choice !== "text";
  imageZone.hidden = choice !== "image";
  voiceZone.hidden = choice !== "voice";
}
 
noteForm.addEventListener("change", updateZones);
 
function readFile(file) {
  return new Promise(function (resolve, reject) {
    const reader = new FileReader();
    reader.onload = function () { resolve(reader.result); };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
 
async function shrinkImage(file) {
  const photo = new Image();
  photo.src = await readFile(file);
  await photo.decode();
  const scale = Math.min(1, 800 / Math.max(photo.width, photo.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(photo.width * scale);
  canvas.height = Math.round(photo.height * scale);
  const context = canvas.getContext("2d");
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(photo, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.7);
}
 
let recorder = null;
 
let recording = null;
 
recordButton.addEventListener("click", async function () {
  if (recorder && recorder.state === "recording") {
    recorder.stop();
    return;
  }
  recordButton.disabled = true;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const chunks = [];
    recorder = new MediaRecorder(stream, { audioBitsPerSecond: 32000 });
    recorder.ondataavailable = function (event) { chunks.push(event.data); };
    const timeout = setTimeout(function () {
      if (recorder.state === "recording") recorder.stop();
    }, 30000);
    recorder.onstop = function () {
      clearTimeout(timeout);
      stream.getTracks().forEach(function (track) { track.stop(); });
      recording = new Blob(chunks, { type: recorder.mimeType });
      preview.src = URL.createObjectURL(recording);
      preview.hidden = false;
      recordButton.textContent = "Recommencer";
    };
    recording = null;
    preview.hidden = true;
    recorder.start();
    recordButton.textContent = "Arrêter";
  } catch (error) {
    console.error(error);
    alert("Impossible d'utiliser le micro. Vérifie l'autorisation du navigateur.");
  } finally {
    recordButton.disabled = false;
  }
});
 
noteForm.addEventListener("reset", function () {
  recording = null;
  preview.removeAttribute("src");
  preview.hidden = true;
  recordButton.textContent = "Enregistrer";
});
 
noteForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  const choice = getChoice();
  const note = { name: nameInput.value.trim(), type: choice };
  if (note.name === "") return alert("Écris ton prénom.");
 
  sendButton.disabled = true;
  try {
    if (choice === "text") {
      note.message = textInput.value.trim();
      if (note.message === "") return alert("Écris un message.");
    } else if (choice === "image") {
      if (!imageInput.files[0]) return alert("Choisis une image.");
      note.file = await shrinkImage(imageInput.files[0]);
    } else {
      if (!recording) return alert("Enregistre un message et clique sur Arrêter.");
      if (recording.size > MAX_AUDIO_SIZE) return alert("Message trop long, recommence.");
      note.file = await readFile(recording);
    }
 
    pendingNote = note;
    menu.hidePopover();
    alert("Clique sur le bureau pour poser ton post-it.");
  } catch (error) {
    console.error(error);
    alert("L'envoi n'a pas marché. Essaie un autre fichier ou réessaie.");
  } finally {
    sendButton.disabled = false;
  }
});
 
board.addEventListener("click", async function (event) {
  if (!pendingNote) return;
  const box = board.getBoundingClientRect();
  const note = pendingNote;
  pendingNote = null;
  note.x = Math.round((event.clientX - box.left) / box.width * 100);
  note.y = Math.round((event.clientY - box.top) / box.height * 100);
  note.x = Math.min(100, Math.max(0, note.x));
  note.y = Math.min(100, Math.max(0, note.y));
  try {
    await base.push(note);
    noteForm.reset();
    updateZones();
  } catch (error) {
    console.error(error);
    pendingNote = note;
    alert("L'envoi n'a pas marché, reclique sur le bureau.");
  }
});
 
function addNote(note) {
  const item = document.createElement("li");
  item.className = "note";
 
  if (note.type === "text") {
    const message = document.createElement("p");
    message.textContent = note.message;
    item.appendChild(message);
  } else if (note.type === "image") {
    const img = document.createElement("img");
    img.src = note.file;
    img.alt = "Image de " + note.name;
    item.appendChild(img);
  } else {
    const audio = document.createElement("audio");
    audio.controls = true;
    audio.src = note.file;
    item.appendChild(audio);
  }
 
  const author = document.createElement("strong");
  author.textContent = note.name;
  item.appendChild(author);
  const x = note.x || 0;
  const y = note.y || 0;
  item.style.left = x + "%";
  item.style.top = y + "%";
  item.style.transform = "translate(-" + x + "%, -" + y + "%)";
  board.appendChild(item);
}
 
base.on("child_added", function (snapshot) {
  addNote(snapshot.val());
});
 