/* Geschichtsverein Helsa – lädt Meldungen, Termine und Galerie aus dem Ordner "daten". */
(function () {
  'use strict';

  // ---------- Menü auf kleinen Bildschirmen ----------
  var knopf = document.querySelector('.menue-knopf');
  var nav = document.getElementById('hauptmenue');
  if (knopf && nav) {
    knopf.addEventListener('click', function () {
      var offen = nav.classList.toggle('offen');
      knopf.setAttribute('aria-expanded', offen ? 'true' : 'false');
    });
  }

  // ---------- Hilfen ----------
  var MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  var MON_KURZ = ['Jan', 'Feb', 'März', 'Apr', 'Mai', 'Juni', 'Juli', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
  var TAGE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

  function teile(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    return m ? { j: +m[1], m: +m[2], t: +m[3] } : null;
  }
  function datumLang(iso, mitTag) {
    var d = teile(iso);
    if (!d) return iso || '';
    var s = d.t + '. ' + MONATE[d.m - 1] + ' ' + d.j;
    if (mitTag) s = TAGE[new Date(d.j, d.m - 1, d.t).getDay()] + ', ' + s;
    return s;
  }
  function heute() {
    var n = new Date();
    return n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0');
  }
  function el(tag, klasse, text) {
    var e = document.createElement(tag);
    if (klasse) e.className = klasse;
    if (text != null) e.textContent = text;
    return e;
  }
  // Text mit Absätzen; Internetadressen werden anklickbar. Es wird nie HTML aus den Daten übernommen.
  function absaetze(ziel, text, maxZeichen) {
    text = String(text || '').replace(/\r/g, '').trim();
    var gekuerzt = false;
    if (maxZeichen && text.length > maxZeichen) {
      text = text.slice(0, maxZeichen).replace(/\s+\S*$/, '') + ' …';
      gekuerzt = true;
    }
    text.split(/\n\s*\n/).forEach(function (block) {
      if (!block.trim()) return;
      var p = el('p');
      block.split('\n').forEach(function (zeile, i) {
        if (i) p.appendChild(document.createElement('br'));
        zeile.split(/(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)])/).forEach(function (stueck, k) {
          if (k % 2) {
            var a = el('a', null, stueck.replace(/^https?:\/\//, ''));
            a.href = stueck;
            a.rel = 'noopener';
            p.appendChild(a);
          } else if (stueck) {
            p.appendChild(document.createTextNode(stueck));
          }
        });
      });
      ziel.appendChild(p);
    });
    return gekuerzt;
  }
  function lade(name) {
    return fetch('daten/' + name + '.json', { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    }).then(function (d) { return Array.isArray(d) ? d : []; });
  }
  function fehler(ziel) {
    ziel.textContent = '';
    ziel.appendChild(el('p', 'leer', 'Die Einträge konnten gerade nicht geladen werden. Bitte versuchen Sie es später noch einmal.'));
  }
  function leer(ziel, text) {
    ziel.textContent = '';
    ziel.appendChild(el('p', 'leer', text));
  }

  // ---------- Aktuelles ----------
  function zeigeNews(ziel) {
    var max = +ziel.getAttribute('data-max') || 0;
    lade('news').then(function (liste) {
      liste.sort(function (a, b) { return String(b.datum).localeCompare(String(a.datum)); });
      if (max) liste = liste.slice(0, max);
      if (!liste.length) return leer(ziel, 'Zurzeit gibt es keine Meldungen.');
      ziel.textContent = '';
      var ul = el('ul', 'liste');
      liste.forEach(function (n) {
        var li = el('li', 'meldung' + (max ? ' kurz' : ''));
        li.id = 'meldung-' + n.id;
        var zeit = el('time', null, datumLang(n.datum));
        zeit.dateTime = n.datum || '';
        li.appendChild(zeit);
        li.appendChild(el('h3', null, n.titel));
        if (n.bild && !max) {
          var img = el('img');
          img.src = n.bild;
          img.alt = '';
          img.loading = 'lazy';
          li.appendChild(img);
        }
        var gekuerzt = absaetze(li, n.text, max ? 220 : 0);
        if (max && (gekuerzt || n.bild)) {
          var p = el('p');
          var a = el('a', null, 'Weiterlesen');
          a.href = 'aktuelles.html#meldung-' + n.id;
          a.setAttribute('aria-label', 'Weiterlesen: ' + n.titel);
          p.appendChild(a);
          li.appendChild(p);
        }
        ul.appendChild(li);
      });
      ziel.appendChild(ul);
      if (location.hash) {
        var marke = document.getElementById(location.hash.slice(1));
        if (marke) marke.scrollIntoView();
      }
    }).catch(function () { fehler(ziel); });
  }

  // ---------- Termine ----------
  function terminEintrag(t, vorbei) {
    var li = el('li', 'termin' + (vorbei ? ' vorbei' : ''));
    var d = teile(t.datum);
    var tag = el('div', 'tag');
    tag.appendChild(el('b', null, d ? String(d.t) : '?'));
    tag.appendChild(el('span', null, d ? MON_KURZ[d.m - 1] + ' ' + d.j : ''));
    tag.setAttribute('aria-hidden', 'true');
    li.appendChild(tag);
    var rechts = el('div');
    rechts.appendChild(el('h3', null, t.titel));
    var wann = [datumLang(t.datum, true)];
    if (t.uhrzeit) wann.push(t.uhrzeit);
    if (t.ort) wann.push(t.ort);
    rechts.appendChild(el('p', 'wann', wann.join(' · ')));
    absaetze(rechts, t.text);
    li.appendChild(rechts);
    return li;
  }
  function zeigeTermine(ziel) {
    var max = +ziel.getAttribute('data-max') || 0;
    var vergangen = ziel.getAttribute('data-liste') === 'termine-vergangen';
    lade('termine').then(function (liste) {
      var h = heute();
      liste = liste.filter(function (t) { return vergangen ? String(t.datum) < h : String(t.datum) >= h; });
      liste.sort(function (a, b) {
        var c = String(a.datum).localeCompare(String(b.datum));
        return vergangen ? -c : c;
      });
      if (max) liste = liste.slice(0, max);
      if (!liste.length) {
        return leer(ziel, vergangen ? 'Noch keine vergangenen Termine.' : 'Zurzeit sind keine weiteren Termine eingetragen.');
      }
      ziel.textContent = '';
      var ul = el('ul', 'liste');
      liste.forEach(function (t) { ul.appendChild(terminEintrag(t, vergangen)); });
      ziel.appendChild(ul);
    }).catch(function () { fehler(ziel); });
  }

  // ---------- Galerie ----------
  function zeigeGalerie(ziel) {
    lade('galerie').then(function (liste) {
      if (!liste.length) return leer(ziel, 'Noch keine Bilder vorhanden.');
      ziel.textContent = '';
      var ul = el('ul', 'galerie');
      var dlg = el('dialog', 'lichtkasten');
      var gross = el('img');
      var text = el('div', 'text');
      var titel = el('h2');
      var beschr = el('p');
      text.appendChild(titel);
      text.appendChild(beschr);
      var leiste = el('div', 'leiste');
      var zurueck = el('button', null, '‹ Zurück');
      var schliessen = el('button', null, 'Schließen');
      var weiter = el('button', null, 'Weiter ›');
      [zurueck, schliessen, weiter].forEach(function (b) { b.type = 'button'; leiste.appendChild(b); });
      dlg.appendChild(gross);
      dlg.appendChild(text);
      dlg.appendChild(leiste);
      var pos = 0;
      function zeige(i) {
        pos = (i + liste.length) % liste.length;
        var g = liste[pos];
        gross.src = g.bild;
        gross.alt = g.titel || '';
        titel.textContent = (g.jahr ? g.jahr + ' · ' : '') + (g.titel || '');
        beschr.textContent = g.text || '';
      }
      zurueck.addEventListener('click', function () { zeige(pos - 1); });
      weiter.addEventListener('click', function () { zeige(pos + 1); });
      schliessen.addEventListener('click', function () { dlg.close(); });
      dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
      dlg.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft') zeige(pos - 1);
        if (e.key === 'ArrowRight') zeige(pos + 1);
      });
      liste.forEach(function (g, i) {
        var li = el('li');
        var b = el('button');
        b.type = 'button';
        var img = el('img');
        img.src = g.vorschau || g.bild;
        img.alt = '';
        img.loading = 'lazy';
        b.appendChild(img);
        var s = el('span');
        if (g.jahr) s.appendChild(el('small', null, g.jahr));
        s.appendChild(document.createTextNode(g.titel || 'Bild ansehen'));
        b.appendChild(s);
        b.addEventListener('click', function () {
          zeige(i);
          if (dlg.showModal) dlg.showModal(); else window.open(g.bild, '_blank');
        });
        li.appendChild(b);
        ul.appendChild(li);
      });
      ziel.appendChild(ul);
      ziel.appendChild(dlg);
    }).catch(function () { fehler(ziel); });
  }

  document.querySelectorAll('[data-liste]').forEach(function (ziel) {
    var art = ziel.getAttribute('data-liste');
    if (art === 'news') zeigeNews(ziel);
    else if (art === 'termine' || art === 'termine-vergangen') zeigeTermine(ziel);
    else if (art === 'galerie') zeigeGalerie(ziel);
  });
})();
