/*
 * Lokaler XLSX-Import ohne externe Abhängigkeit/Netzwerkanfrage beim Lesen.
 * Direkter Gebrauch mit file:// ist beabsichtigt; Daten verlassen den Rechner nicht.
 * Die .xlsx-Formatunterstützung setzt moderne Browser mit DecompressionStream('deflate-raw') voraus.
 */
(function (scope) {
  'use strict';
  const MIND = 10;
  const decoder = new TextDecoder('utf-8', { fatal: true });
  const xmlparser = text => {
    if (!scope.DOMParser) throw new Error('Der Browser unterstützt das Lesen von Excel-XML nicht.');
    const xml = new scope.DOMParser().parseFromString(text, 'application/xml');
    if (xml.getElementsByTagName('parsererror').length) throw new Error('Die Excel-Datei enthält fehlerhaftes XML.');
    return xml;
  };
  const elems = (element, localName) => [...element.getElementsByTagName('*')].filter(e => e.localName === localName);
  const directChild = (element, localName) => [...element.children].find(e => e.localName === localName);
  const bytesToText = bytes => decoder.decode(bytes);

  function eintraegeZip(buffer) {
    const data = new DataView(buffer);
    const bytes = new Uint8Array(buffer);
    if (data.byteLength < 22) throw new Error('Keine gültige XLSX-ZIP-Datei.');
    let eocd = -1;
    for (let i = data.byteLength - 22; i >= Math.max(0, data.byteLength - 65557); i--) {
      if (data.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('Excel-Datei: ZIP-Endverzeichnis fehlt.');
    const anzahl = data.getUint16(eocd + 10, true);
    const offset = data.getUint32(eocd + 16, true);
    if (anzahl > 1500 || offset >= data.byteLength) throw new Error('Excel-Datei zu groß oder ungültig.');
    const files = new Map();
    let pos = offset;
    for (let i = 0; i < anzahl; i++) {
      if (pos + 46 > data.byteLength || data.getUint32(pos, true) !== 0x02014b50) throw new Error('Fehler im ZIP-Dateiverzeichnis.');
      const methode = data.getUint16(pos + 10, true);
      const komprimiert = data.getUint32(pos + 20, true);
      const unkomprimiert = data.getUint32(pos + 24, true);
      const namenslaenge = data.getUint16(pos + 28, true);
      const extralaenge = data.getUint16(pos + 30, true);
      const kommentarlaenge = data.getUint16(pos + 32, true);
      const lokal = data.getUint32(pos + 42, true);
      const name = bytesToText(bytes.subarray(pos + 46, pos + 46 + namenslaenge));
      if (lokal + 30 > data.byteLength || data.getUint32(lokal, true) !== 0x04034b50) throw new Error('Beschädigter ZIP-Eintrag: ' + name);
      const beginn = lokal + 30 + data.getUint16(lokal + 26, true) + data.getUint16(lokal + 28, true);
      if (beginn + komprimiert > data.byteLength) throw new Error('Beschädigter Inhalt: ' + name);
      files.set(name, { methode, komprimiert, unkomprimiert, start: beginn });
      pos += 46 + namenslaenge + extralaenge + kommentarlaenge;
    }
    return { bytes, files };
  }

  async function dateiXml(zip, name, optional = false) {
    const e = zip.files.get(name);
    if (!e) {
      if (optional) return null;
      throw new Error('Excel-Komponente fehlt: ' + name);
    }
    if (e.unkomprimiert > 40 * 1024 * 1024 || e.komprimiert > 20 * 1024 * 1024) throw new Error('Excel-Datei überschreitet das Größenlimit.');
    const komprimiert = zip.bytes.slice(e.start, e.start + e.komprimiert);
    let ausgabe;
    if (e.methode === 0) ausgabe = komprimiert;
    else if (e.methode === 8) {
      if (!scope.DecompressionStream) throw new Error('Dieser Browser unterstützt den lokalen XLSX-Import nicht. Bitte aktuellen Firefox/Chrome verwenden.');
      const stream = new Blob([komprimiert]).stream().pipeThrough(new scope.DecompressionStream('deflate-raw'));
      ausgabe = new Uint8Array(await new Response(stream).arrayBuffer());
    } else throw new Error('Nicht unterstützte Excel-Komprimierung.');
    if (ausgabe.byteLength > 40 * 1024 * 1024) throw new Error('Entpackte Excel-Datei zu groß.');
    return xmlparser(bytesToText(ausgabe));
  }

  async function leseExcel(arrayBuffer) {
    const zip = eintraegeZip(arrayBuffer);
    const workbook = await dateiXml(zip, 'xl/workbook.xml');
    const tabellen = elems(workbook, 'sheet');
    if (tabellen.length !== 1) throw new Error('Die Excel-Datei muss genau ein Tabellenblatt enthalten.');
    if (tabellen[0].getAttribute('name') !== 'Bewertungen') throw new Error('Das Tabellenblatt muss „Bewertungen“ heißen.');
    const rid = tabellen[0].getAttribute('r:id') ?? tabellen[0].getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');
    const rels = await dateiXml(zip, 'xl/_rels/workbook.xml.rels');
    const rel = elems(rels, 'Relationship').find(r => r.getAttribute('Id') === rid);
    if (!rel || !rel.getAttribute('Target')) throw new Error('Das Excel-Tabellenblatt konnte nicht gefunden werden.');
    const target = rel.getAttribute('Target');
    const pfad = target.startsWith('/') ? target.slice(1) : 'xl/' + target.replace(/^\.\//, '');
    if (!/^xl\/worksheets\/[^/]+\.xml$/.test(pfad)) throw new Error('Unerwarteter Tabellenblattpfad.');
    const worksheet = await dateiXml(zip, pfad);
    const stringsXml = await dateiXml(zip, 'xl/sharedStrings.xml', true);
    const strings = stringsXml ? elems(stringsXml, 'si').map(si => elems(si, 't').map(t => t.textContent).join('')) : [];
    const daten = [];
    let kopfA = null, kopfB = null;
    for (const zeile of elems(worksheet, 'row')) {
      const nr = Number(zeile.getAttribute('r'));
      if (!Number.isSafeInteger(nr) || nr < 1) throw new Error('Ungültige Excel-Zeilennummer.');
      const werte = {};
      for (const zelle of [...zeile.children].filter(c => c.localName === 'c')) {
        const adresse = zelle.getAttribute('r') || '';
        const col = adresse.match(/^[A-Z]+/i)?.[0]?.toUpperCase();
        if (!col) throw new Error(`Excel-Zeile ${nr}: ungültige Spaltenadresse.`);
        if (directChild(zelle,'f')) throw new Error(`Excel-Zeile ${nr}: Formeln sind nicht erlaubt.`);
        const typ = zelle.getAttribute('t');
        let wert = '';
        if (typ === 'inlineStr') wert = elems(zelle,'t').map(x=>x.textContent).join('');
        else {
          const roh = directChild(zelle,'v')?.textContent ?? '';
          if (typ === 's') {
            if (!/^\d+$/.test(roh) || !strings[Number(roh)] && strings[Number(roh)] !== '') throw new Error(`Excel-Zeile ${nr}: ungültiger Textindex.`);
            wert = strings[Number(roh)];
          } else wert = roh;
        }
        if (wert !== '' && !['A','B'].includes(col)) throw new Error(`Excel-Zeile ${nr}: Spalte ${col} ist nicht erlaubt.`);
        if (['A','B'].includes(col)) werte[col] = String(wert);
      }
      if (nr === 1) { kopfA = werte.A?.trim(); kopfB = werte.B?.trim(); continue; }
      if (Object.keys(werte).length && (werte.A?.trim() || werte.B?.trim())) {
        daten.push({zeile:nr,name:werte.A ?? '',bewertung:werte.B ?? ''});
        if (daten.length > 100000) throw new Error('Maximal 100.000 Bewertungszeilen erlaubt.');
      }
    }
    if (kopfA !== 'Spielname' || kopfB !== 'Bewertung') throw new Error('Zeile 1 muss exakt „Spielname“ und „Bewertung“ enthalten.');
    return daten;
  }

  function slugify(titel) {
    return titel.toLocaleLowerCase('de-DE').normalize('NFKD').replace(/[\u0300-\u036f]/g,'')
      .replace(/ß/g,'ss').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'') || 'spiel';
  }
  function sort(a,b) {
    const diff = b.summe*a.anzahl - a.summe*b.anzahl;
    return diff || b.anzahl - a.anzahl || a.name.localeCompare(b.name,'de');
  }
  function gleiche(a,b) { return a.summe*b.anzahl === b.summe*a.anzahl && a.anzahl === b.anzahl; }

  function auswerten(jahr, zeilen) {
    const fehler = [];
    if (!Number.isSafeInteger(Number(jahr)) || Number(jahr) < 1945 || Number(jahr) > 2500) fehler.push('Bewertungsjahr fehlt oder ist ungültig.');
    if (!Array.isArray(zeilen) || zeilen.length === 0) fehler.push('Keine Bewertungen in der Excel-Datei.');
    const spiele = new Map();
    const namensformen = new Map();
    let gesamt = 0;
    for (const row of zeilen ?? []) {
      const zeile = row.zeile ?? '?';
      const name = String(row.name ?? '').trim().normalize('NFC');
      const wert = String(row.bewertung ?? '').trim();
      if (!name || name.length > 180) { fehler.push(`Zeile ${zeile}: Spielname fehlt oder zu lang.`); continue; }
      if (!/^[1-5]$/.test(wert)) { fehler.push(`Zeile ${zeile}: Bewertung muss eine ganze Zahl von 1 bis 5 sein.`); continue; }
      // Unterschiedliche Schreibweisen nicht unbemerkt als getrennte Spiele zählen.
      const pruefschluessel = name.toLocaleLowerCase('de-DE').normalize('NFKD')
        .replace(/[\u0300-\u036f]/g,'').replace(/ß/g,'ss')
        .replace(/[^a-z0-9]/g,'');
      const vorherigerName = namensformen.get(pruefschluessel);
      if (vorherigerName && vorherigerName !== name) {
        fehler.push(`Zeile ${zeile}: mögliche Doppel-Schreibweise „${name}“ / „${vorherigerName}“. Bitte in Excel vereinheitlichen.`);
        continue;
      }
      namensformen.set(pruefschluessel,name);
      const alt = spiele.get(name) || { name, anzahl:0, summe:0 };
      alt.anzahl += 1; alt.summe += Number(wert); spiele.set(name,alt);
      gesamt += 1;
    }
    if (fehler.length) return { ok:false,fehler:fehler.slice(0,50),weitereFehler:Math.max(fehler.length-50,0) };
    const berechtigt = [...spiele.values()].filter(s=>s.anzahl >= MIND).sort(sort);
    if (!berechtigt.length) return {ok:false,fehler:['Kein Spiel erreicht mindestens 10 gültige Bewertungen.'],weitereFehler:0};
    let vorher = null;
    const rangliste = berechtigt.map((s,index)=>{
      const rang = vorher && gleiche(vorher.spiel,s) ? vorher.rang : index + 1;
      vorher = { rang, spiel:s };
      return { ...s, rang };
    }).filter(s=>s.rang <= 10);
    const ids = new Set();
    const eintraege = rangliste.map(s => {
      const slug = slugify(s.name);
      let id = slug; let suffix = 2;
      while (ids.has(id)) id = `${slug}-${suffix++}`;
      ids.add(id);
      return { id,titel:s.name,anzahlBewertungen:s.anzahl,bewertungssumme:s.summe };
    });
    const json = {
      schemaVersion:'2.0',jahr:Number(jahr),status:'entwurf',datenquelle:'einzelbewertungen-import',
      statistik:{abgegebeneBewertungen:gesamt,auswertbareBewertungen:gesamt,bewerteteSpiele:spiele.size},
      spiele:eintraege
    };
    return {ok:true,json,rangliste,berechtigt:berechtigt.length};
  }

  scope.PPImport = Object.freeze({ leseExcel, auswerten, MINDESTBEWERTUNGEN:MIND });
})(globalThis);
