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
const base = firebase.database().ref("postits");
 
// Les éléments de la page
const menu = document.getElementById("menu");
const formType = document.getElementById("formType");
const zoneTexte = document.getElementById("zoneTexte");
const zoneImage = document.getElementById("zoneImage");
const zoneVocal = document.getElementById("zoneVocal");
const texte = document.getElementById("texte");
const image = document.getElementById("image");
const enregistrer = document.getElementById("enregistrer");
const apercu = document.getElementById("apercu");
const nom = document.getElementById("nom");
const envoyer = document.getElementById("envoyer");
const liste = document.getElementById("liste");
 
let enAttente = null; // post-it prêt, en attente d'un emplacement
 
const TAILLE_MAX_AUDIO = 500000; // environ 500 Ko
 
function choixActuel() {
  return formType.querySelector("input[name='type']:checked").value;
}
 
// Affiche seulement la zone choisie
function majZones() {
  const choix = choixActuel();
  zoneTexte.hidden = choix !== "texte";
  zoneImage.hidden = choix !== "image";
  zoneVocal.hidden = choix !== "vocal";
}
formType.addEventListener("change", majZones);
 
// Transforme un fichier en texte (data URL)
function lireFichier(fichier) {
  return new Promise(function (resolve, reject) {
    const lecteur = new FileReader();
    lecteur.onload = function () { resolve(lecteur.result); };
    lecteur.onerror = reject;
    lecteur.readAsDataURL(fichier);
  });
}
 
// Réduit une photo à 800 px maximum pour qu'elle soit légère
async function reduireImage(fichier) {
  const photo = new Image();
  photo.src = await lireFichier(fichier);
  await photo.decode();
  const echelle = Math.min(1, 800 / Math.max(photo.width, photo.height));
  const toile = document.createElement("canvas");
  toile.width = Math.round(photo.width * echelle);
  toile.height = Math.round(photo.height * echelle);
  const dessin = toile.getContext("2d");
  dessin.fillStyle = "white";
  dessin.fillRect(0, 0, toile.width, toile.height);
  dessin.drawImage(photo, 0, 0, toile.width, toile.height);
  return toile.toDataURL("image/jpeg", 0.7);
}
 
// Enregistrement au micro (30 secondes maximum)
let micro = null;        // l'enregistreur
let enregistrement = null; // le son enregistré
 
enregistrer.addEventListener("click", async function () {
  if (micro && micro.state === "recording") {
    micro.stop();
    return;
  }
  enregistrer.disabled = true;
  try {
    const flux = await navigator.mediaDevices.getUserMedia({ audio: true });
    const morceaux = [];
    micro = new MediaRecorder(flux, { audioBitsPerSecond: 32000 });
    micro.ondataavailable = function (event) { morceaux.push(event.data); };
    const arret = setTimeout(function () {
      if (micro.state === "recording") micro.stop();
    }, 30000);
    micro.onstop = function () {
      clearTimeout(arret);
      flux.getTracks().forEach(function (piste) { piste.stop(); }); // coupe le micro
      enregistrement = new Blob(morceaux, { type: micro.mimeType });
      apercu.src = URL.createObjectURL(enregistrement);
      apercu.hidden = false;
      enregistrer.textContent = "Recommencer";
    };
    enregistrement = null;
    apercu.hidden = true;
    micro.start();
    enregistrer.textContent = "Arrêter";
  } catch (erreur) {
    console.error(erreur);
    alert("Impossible d'utiliser le micro. Vérifie l'autorisation du navigateur.");
  } finally {
    enregistrer.disabled = false;
  }
});
 
// Efface l'enregistrement quand le formulaire est vidé
formType.addEventListener("reset", function () {
  enregistrement = null;
  apercu.removeAttribute("src");
  apercu.hidden = true;
  enregistrer.textContent = "Enregistrer";
});
 
// Envoi du formulaire
formType.addEventListener("submit", async function (event) {
  event.preventDefault();
  const choix = choixActuel();
  const postit = { nom: nom.value.trim(), type: choix };
  if (postit.nom === "") return alert("Écris ton prénom.");
 
  envoyer.disabled = true; // évite le double envoi
  try {
    if (choix === "texte") {
      postit.message = texte.value.trim();
      if (postit.message === "") return alert("Écris un message.");
    } else if (choix === "image") {
      if (!image.files[0]) return alert("Choisis une image.");
      postit.fichier = await reduireImage(image.files[0]);
    } else {
      if (!enregistrement) return alert("Enregistre un message et clique sur Arrêter.");
      if (enregistrement.size > TAILLE_MAX_AUDIO) return alert("Message trop long, recommence.");
      postit.fichier = await lireFichier(enregistrement);
    }
 
    enAttente = postit;
    menu.hidePopover();
    alert("Clique sur le bureau pour poser ton post-it.");
  } catch (erreur) {
    console.error(erreur);
    alert("L'envoi n'a pas marché. Essaie un autre fichier ou réessaie.");
  } finally {
    envoyer.disabled = false;
  }
});
 
// Un clic sur le bureau pose le post-it en attente
liste.addEventListener("click", async function (event) {
  if (!enAttente) return;
  const cadre = liste.getBoundingClientRect();
  const postit = enAttente;
  enAttente = null;
  postit.x = Math.round((event.clientX - cadre.left) / cadre.width * 100);
  postit.y = Math.round((event.clientY - cadre.top) / cadre.height * 100);
  postit.x = Math.min(100, Math.max(0, postit.x));
  postit.y = Math.min(100, Math.max(0, postit.y));
  try {
    await base.push(postit);
    formType.reset();
    majZones();
  } catch (erreur) {
    console.error(erreur);
    enAttente = postit;
    alert("L'envoi n'a pas marché, reclique sur le bureau.");
  }
});
 
// Fabrique un post-it et le pose sur le bureau
function ajouterPostIt(postit) {
  const ligne = document.createElement("li");
  ligne.className = "postit";
 
  if (postit.type === "texte") {
    const message = document.createElement("p");
    message.textContent = postit.message;
    ligne.appendChild(message);
  } else if (postit.type === "image") {
    const img = document.createElement("img");
    img.src = postit.fichier;
    img.alt = "Image de " + postit.nom;
    ligne.appendChild(img);
  } else {
    const audio = document.createElement("audio");
    audio.controls = true;
    audio.src = postit.fichier;
    ligne.appendChild(audio);
  }
 
  const signature = document.createElement("strong");
  signature.textContent = postit.nom;
  ligne.appendChild(signature);
  const x = postit.x || 0;
  const y = postit.y || 0;
  ligne.style.left = x + "%";
  ligne.style.top = y + "%";
  ligne.style.transform = "translate(-" + x + "%, -" + y + "%)";
  liste.appendChild(ligne);
}
 
// Se lance pour chaque post-it, ancien ou nouveau
base.on("child_added", function (snapshot) {
  ajouterPostIt(snapshot.val());
});
 