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
const vocal = document.getElementById("vocal");
const nom = document.getElementById("nom");
const envoyer = document.getElementById("envoyer");
const liste = document.getElementById("liste");
 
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
      if (!vocal.files[0]) return alert("Choisis un fichier audio.");
      if (vocal.files[0].size > TAILLE_MAX_AUDIO) return alert("Audio trop lourd (500 Ko maximum).");
      postit.fichier = await lireFichier(vocal.files[0]);
    }
 
    await base.push(postit);
    formType.reset();
    majZones();
    menu.hidePopover();
  } catch (erreur) {
    console.error(erreur);
    alert("L'envoi n'a pas marché. Essaie un autre fichier ou réessaie.");
  } finally {
    envoyer.disabled = false;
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
  liste.appendChild(ligne);
}
 
// Se lance pour chaque post-it, ancien ou nouveau
base.on("child_added", function (snapshot) {
  ajouterPostIt(snapshot.val());
});
 