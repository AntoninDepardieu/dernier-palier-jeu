// Lecteur audio du jeu, à la place de celui de Godot 4.6 (version sans fils d'exécution, sans micro).
// Même langage que l'original, plus le compte exact de ce qui est joué : son.js en a besoin.
// Un nouveau Godot peut changer ce langage : outils/web.sh s'arrête si le moteur n'est plus celui attendu.
class LecteurGodot extends AudioWorkletProcessor {
  constructor() {
    super();
    this.tampon = null;
    this.reste = this.lu = this.ecrit = 0;
    this.total = this.vides = this.tours = this.joues = 0;
    this.actif = true;
    this.port.onmessage = e => {
      const { cmd, data } = e.data;
      if (cmd === "start_nothreads") {
        this.tampon = new Float32Array(data[0].length * 4); // large : la réserve peut grandir
        this.reste = this.ecrit = data[0].length;
      } else if (cmd === "chunk" && this.tampon) this.ecrire(data);
      else if (cmd === "stop") this.actif = false;
    };
  }

  ecrire(d) {
    const t = this.tampon, n = Math.min(d.length, t.length - this.reste);
    for (let i = 0; i < n; i++) t[(this.ecrit + i) % t.length] = d[i];
    this.ecrit = (this.ecrit + n) % t.length;
    this.reste += n;
    this.total += d.length - n; // le trop-plein compte comme joué
  }

  process(_entrees, sorties) {
    if (!this.actif) return false;
    const s = sorties[0], canaux = s.length, images = s[0].length, n = canaux * images, t = this.tampon;
    if (!t) return true;
    if (this.reste >= n) {
      for (let i = 0; i < images; i++)
        for (let c = 0; c < canaux; c++) s[c][i] = t[(this.lu + i * canaux + c) % t.length];
      this.lu = (this.lu + n) % t.length;
      this.reste -= n;
      this.total += n;
      this.joues += n;
    } else this.vides++;
    if (++this.tours % 4 === 0) {
      this.port.postMessage({ cmd: "read", data: this.joues, total: this.total, image: currentFrame + images, vides: this.vides, reste: this.reste });
      this.joues = 0;
    }
    return true;
  }
}
registerProcessor("godot-processor", LecteurGodot);
