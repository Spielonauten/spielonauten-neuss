/*
 * Publikumspreis 2.0 – lokal ausgeführte, kontrollierte GitHub-Übernahme.
 * Keine Tokens, Excel-Dateien oder Einzelbewertungen werden persistiert.
 * Ausschließlich src/content/publikumspreis-final/YYYY.json wird geschrieben.
 * Diese Datei benötigt keinen GitHub-Backendserver und keine Fremdskripte.
 */
(function (scope) {
  'use strict';
  const REPO = 'Spielonauten/spielonauten-neuss';
  const BRANCH = 'main';
  const API = `https://api.github.com/repos/${REPO}/contents/`;
  const BASIS = 'src/content/publikumspreis-final/';
  const META = Object.freeze(['cover','autor','verlag','erscheinungsjahr','spielerMin','spielerMax','spieldauerMin','spieldauerMax','alterMin','beschreibung']);
  const kopie = o => JSON.parse(JSON.stringify(o));
  const yearValid = j => Number.isSafeInteger(j) && j >= 1945 && j <= 2500;
  const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const encode = s => {
    const bytes = new TextEncoder().encode(s);
    let binary = '';
    for (let i=0; i<bytes.length; i+=8192) binary += String.fromCharCode(...bytes.subarray(i,i+8192));
    return btoa(binary);
  };
  const decode = s => new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(s.replace(/\s/g,'')), c => c.charCodeAt(0)));
  const dateipfad = jahr => {
    if (!yearValid(jahr)) throw new Error('Das Bewertungsjahr ist ungültig.');
    return BASIS + jahr + '.json';
  };
  const fileApi = pfad => API + pfad.split('/').map(encodeURIComponent).join('/');
  const key = s => String(s ?? '').normalize('NFC').trim().toLocaleLowerCase('de-DE');

  function merge(importJson, bereits) {
    if (!object(importJson) || !yearValid(importJson.jahr) || importJson.status !== 'entwurf' ||
        importJson.datenquelle !== 'einzelbewertungen-import' || !object(importJson.statistik) ||
        !Array.isArray(importJson.spiele) || !importJson.spiele.length) {
      throw new Error('Nur vollständige, ungeprüft veröffentlichte Excel-Auswertungen sind zur Übernahme zugelassen.');
    }
    if (bereits && (!object(bereits) || bereits.jahr !== importJson.jahr || bereits.status !== 'entwurf' || !Array.isArray(bereits.spiele))) {
      throw new Error('Vorhandener Jahresdatensatz ist kein Entwurf oder enthält ein anderes Jahr. Keine Überschreibung.');
    }
    const byId = new Map((bereits?.spiele ?? []).map(s => [s.id,s]));
    const byName = new Map((bereits?.spiele ?? []).map(s => [key(s.titel),s]));
    let erhalten = 0;
    const merged = kopie(importJson);
    merged.status = 'entwurf';
    merged.spiele = importJson.spiele.map(s => {
      const out = kopie(s);
      const alt = byId.get(s.id) ?? byName.get(key(s.titel));
      if (alt) {
        let irgendeinFeld = false;
        for (const feld of META) {
          const wert = alt[feld];
          if (wert !== undefined && wert !== null && wert !== '' &&
              (typeof wert === 'string' || (Number.isSafeInteger(wert) && wert >= 1))) {
            if (feld === 'cover' && !/^\/bilder\/publikumspreis\/spiele\/[^\\?#%]+\.(?:png|jpe?g|webp)$/i.test(wert)) continue;
            out[feld] = wert;
            irgendeinFeld = true;
          }
        }
        if (irgendeinFeld) erhalten++;
      }
      return out;
    });
    return { json:merged, bearbeiteteSpiele:erhalten, bisher:bereits ?? null };
  }

  async function githubAnfrage(fetchFn, token, pfad, opt={}) {
    if (typeof token !== 'string' || token.trim().length < 15) throw new Error('Bitte einen gültigen GitHub-Zugriffstoken eingeben.');
    if (typeof fetchFn !== 'function') throw new Error('Browser-Zugriff auf GitHub fehlt.');
    const headers = {
      Accept:'application/vnd.github+json',
      Authorization:`Bearer ${token.trim()}`
    };
    if (opt.method === 'PUT') headers['Content-Type'] = 'application/json';
    let response;
    try {
      response = await fetchFn(fileApi(pfad)+(opt.method === 'PUT' ? '' : '?ref=main'), {
        method:opt.method || 'GET',headers,body:opt.body,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'
      });
    } catch { throw new Error('GitHub ist nicht erreichbar. Bitte Internetverbindung/CORS und Token prüfen.'); }
    if (response.status === 404 && opt.erlaubt404) return null;
    let data;
    try { data = await response.json(); } catch { throw new Error(`GitHub-Antwort konnte nicht gelesen werden (HTTP ${response.status}).`); }
    if (!response.ok) {
      const hint = response.status === 401 ? 'Token ungültig oder abgelaufen.' :
        response.status === 403 ? 'Keine Schreibberechtigung auf dieses Repository oder API-Zugriff begrenzt.' :
        response.status === 404 ? 'Datei oder Repository nicht gefunden bzw. nicht zugänglich.' :
        response.status === 409 || response.status === 422 ? 'GitHub-Konflikt: Datei wurde möglicherweise zwischenzeitlich geändert.' :
        `GitHub hat den Vorgang abgelehnt (HTTP ${response.status}).`;
      throw new Error(hint);
    }
    return data;
  }

  async function leseJson(fetchFn, token, pfad, erlaubt404=false) {
    const a=await githubAnfrage(fetchFn,token,pfad,{erlaubt404});
    if (!a) return null;
    if (a.type !== 'file' || typeof a.sha !== 'string' || !a.content) throw new Error('GitHub liefert für '+pfad+' keine lesbare Datei.');
    let json;
    try { json=JSON.parse(decode(a.content)); } catch { throw new Error('JSON auf GitHub ist beschädigt: '+pfad); }
    return {sha:a.sha,json};
  }

  async function stand(fetchFn,token,jahr) {
    dateipfad(jahr);
    const c=await leseJson(fetchFn,token,BASIS+'freigaben.json');
    if (!c || !object(c.json) || !Array.isArray(c.json.veroeffentlichteJahre) ||
        !c.json.veroeffentlichteJahre.every(yearValid)) throw new Error('Freigabeliste ist unvollständig – Vorgang abgebrochen.');
    if (c.json.veroeffentlichteJahre.includes(jahr)) throw new Error(`Jahr ${jahr} ist bereits zur Veröffentlichung freigegeben und darf nicht überschrieben werden.`);
    const file=await leseJson(fetchFn,token,dateipfad(jahr),true);
    if (file && file.json.status !== 'entwurf') throw new Error(`Jahr ${jahr} ist kein Entwurf. Keine Überschreibung.`);
    return {year:jahr,configSha:c.sha,fileSha:file?.sha ?? null,existing:file?.json ?? null};
  }

  async function vorbereiten(fetchFn,token,importJson) {
    if (!object(importJson) || !yearValid(importJson.jahr)) throw new Error('Ein gültiges Importjahr fehlt.');
    const state=await stand(fetchFn,token,importJson.jahr);
    const m=merge(importJson,state.existing);
    return { ...state,...m,identisch:state.existing ? JSON.stringify(state.existing)===JSON.stringify(m.json) : false };
  }

  async function uebernehmen(fetchFn,token,vorbereitung) {
    if (!object(vorbereitung) || !object(vorbereitung.json) ||
        vorbereitung.year !== vorbereitung.json.jahr || vorbereitung.identisch) {
      throw new Error('Kein neuer, geprüfter Import zur Übernahme vorhanden.');
    }
    // Konflikte nach der Vorabkontrolle und Veröffentlichungen zwischenzeitlich blockieren.
    const frisch=await stand(fetchFn,token,vorbereitung.year);
    if (frisch.configSha !== vorbereitung.configSha || frisch.fileSha !== vorbereitung.fileSha)
      throw new Error('GitHub-Daten haben sich seit der Prüfung geändert. Bitte erneut prüfen; es wurde nichts geschrieben.');
    const p=dateipfad(vorbereitung.year);
    const body={branch:BRANCH,message:`Publikumspreis ${vorbereitung.year}: aggregierte Excel-Auswertung als Entwurf ${frisch.fileSha?'aktualisieren':'anlegen'}`,
      content:encode(JSON.stringify(vorbereitung.json,null,2)+'\n')};
    if (frisch.fileSha) body.sha=frisch.fileSha;
    const response=await githubAnfrage(fetchFn,token,p,{method:'PUT',body:JSON.stringify(body)});
    if (!response?.commit?.sha || !response?.content?.sha) throw new Error('GitHub hat keine gültige Commit-Bestätigung geliefert. Bitte Repository prüfen.');
    return {commit:response.commit.sha,url:`https://github.com/${REPO}/commit/${response.commit.sha}`,
      datei:`https://github.com/${REPO}/blob/${BRANCH}/${p}`,jahr:vorbereitung.year};
  }

  scope.PPTransfer=Object.freeze({REPO,BRANCH,merge,vorbereiten,uebernehmen,dateipfad});
})(globalThis);
