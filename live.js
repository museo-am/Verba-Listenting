/* Verba School online lessons, on Cloudflare Realtime.
   VerbaLive.join({root, room, jwt, name, role:"student"|"tutor", lang, onLeave(reason)})
   Media goes straight between the browser and Cloudflare. The Worker (worker/src/index.js) holds the
   secret app token, checks the lesson pass and runs the room (waiting room, chat, tutor's buttons).

   Each browser has: one "send" connection (mic + camera), one more while sharing a screen, and one
   "receive" connection that pulls everyone else's tracks. */
(function(){
"use strict";
const API_DEFAULT = "https://verba-live.ashotharutyunyan665.workers.dev";
const API = (() => { try{ return localStorage.getItem("vs-live-api") || API_DEFAULT; }catch(e){ return API_DEFAULT; } })();

const STR = {
  hy:{replaced:"Այս դասը բացվեց այլ ներդիրում կամ պատուհանում, ուստի այստեղ փակվեց։",notHearYou:n=>`${n}-ը չի լսում ձեզ`,micDead:"Ձեր խոսափողը ձայն չի փոխանցում։ Փորձում ենք նորից միացնել…",hearOk:"լսում է",hearNo:"չի լսում",bg:"Ֆոն",bgNone:"Առանց էֆեկտի",bgBlur:"Լղոզել",bgBlur2:"Ուժեղ լղոզել",bgUpload:"Ձեր նկարը",bgSlow:"Ձեր սարքը չի հասցնում ֆոնի մշակմանը, էֆեկտն անջատվեց։",bgFail:"Ֆոնի էֆեկտը չհաջողվեց միացնել։",bgNeedCam:"Միացրեք տեսախցիկը։",listen:"Լսողություն",nowPlaying:"Հնչում է",stopAudio:"Դադարեցնել",noListen:"Ձայնագրված լսողություններ չկան։",loading:"Բեռնվում է…",pen:"Գրիչ",text:"Տեքստ",undo:"Հետարկել",clearInk:"Մաքրել նշումները",typeHere:"Գրեք և սեղմեք Enter",listenFail:"Չհաջողվեց բացել լսողությունը։",headphones:"Խորհուրդ՝ օգտագործեք ականջակալներ, որ ձայնը կրկնակի չհնչի։",mic:"Խոսափող",cam:"Տեսախցիկ",share:"Ցուցադրել էկրանը",stopShare:"Դադարեցնել ցուցադրումը",chat:"Զրույց",people:"Մասնակիցներ",leave:"Դուրս գալ",
      hand:"Բարձրացնել ձեռքը",waitT:"Սպասեք մի փոքր",waitTutor:"Ուսուցիչը շուտով ձեզ կթողնի դաս։",waitNoTutor:"Ուսուցիչը դեռ չի սկսել դասը։ Էջը բաց թողեք, դուք ինքնաբերաբար կմտնեք։",
      admit:"Թողնել",deny:"Մերժել",admitAll:"Թողնել բոլորին",muteAll:"Անջատել բոլորի ձայնը",mute:"Անջատել ձայնը",remove:"Հեռացնել",lobby:"Սպասասրահ",
      waiting:"Սպասում են",inLesson:"Դասին",isWaiting:n=>`${n}-ը սպասում է`,sharingYou:"Դուք ցուցադրում եք ձեր էկրանը",tapSound:"Սեղմեք՝ ձայնը միացնելու համար",
      reconnecting:"Կապը կորավ, վերամիացում…",kicked:"Ուսուցիչը ձեզ հեռացրեց դասից։",denied:"Ուսուցիչը ձեզ չթողեց դաս։",noMedia:"Տեսախցիկը կամ խոսափողը հասանելի չէ։ Թույլատրեք դրանք դիտարկիչի կարգավորումներում։",
      msgPh:"Գրեք հաղորդագրություն…",send:"Ուղարկել",teacher:"ուսուցիչ",you:"դուք",mutedByTutor:"Ուսուցիչն անջատեց ձեր խոսափողը։",shareNoAudio:"Էկրանը ցուցադրվում է առանց ձայնի։ Ձայնով ցուցադրելու համար Chrome-ում ընտրեք ներդիր (Tab) և նշեք «Share tab audio»։",
      shareFail:"Էկրանի ցուցադրումը չհաջողվեց։",failed:"Չհաջողվեց միանալ դասին։ Ստուգեք կապը և փորձեք նորից։",zoomHint:"Երկու մատով մեծացրեք",empty:"Դեռ ոչ ոք չկա։ Ուղարկեք դասի հղումը աշակերտներին։"},
  en:{replaced:"This lesson was opened in another tab or window, so it closed here.",notHearYou:n=>`${n} can't hear you`,micDead:"Your microphone isn't sending sound. Trying to reconnect it…",hearOk:"hears you",hearNo:"can't hear you",bg:"Background",bgNone:"No effect",bgBlur:"Blur",bgBlur2:"Strong blur",bgUpload:"Your picture",bgSlow:"Your device can't keep up with the background effect, so it was turned off.",bgFail:"Couldn't turn on the background effect.",bgNeedCam:"Turn on your camera.",listen:"Listening",nowPlaying:"Now playing",stopAudio:"Stop",noListen:"No recorded listenings.",loading:"Loading…",pen:"Pen",text:"Text",undo:"Undo",clearInk:"Clear marks",typeHere:"Type and press Enter",listenFail:"Couldn't open the listening.",headphones:"Tip: use headphones so the sound doesn't come back twice.",mic:"Microphone",cam:"Camera",share:"Share screen",stopShare:"Stop sharing",chat:"Chat",people:"People",leave:"Leave",
      hand:"Raise hand",waitT:"Please wait",waitTutor:"Your teacher will let you in shortly.",waitNoTutor:"Your teacher hasn't started the lesson yet. Keep this page open and you'll get in automatically.",
      admit:"Let in",deny:"Deny",admitAll:"Let everyone in",muteAll:"Mute everyone",mute:"Mute",remove:"Remove",lobby:"Waiting room",
      waiting:"Waiting",inLesson:"In the lesson",isWaiting:n=>`${n} is waiting`,sharingYou:"You are sharing your screen",tapSound:"Tap to turn on sound",
      reconnecting:"Connection lost, reconnecting…",kicked:"The teacher removed you from the lesson.",denied:"The teacher didn't let you in.",noMedia:"Camera or microphone isn't available. Allow them in your browser settings.",
      msgPh:"Type a message…",send:"Send",teacher:"teacher",you:"you",mutedByTutor:"The teacher muted your microphone.",shareNoAudio:"Your screen is shared without sound. To share sound in Chrome, pick a Tab and tick “Share tab audio”.",
      shareFail:"Screen sharing didn't work.",failed:"Couldn't join the lesson. Check your connection and try again.",zoomHint:"Pinch to zoom",empty:"Nobody here yet. Send the lesson link to your students."},
  es:{replaced:"Esta clase se abrió en otra pestaña o ventana, así que aquí se ha cerrado.",notHearYou:n=>`${n} no te oye`,micDead:"Tu micrófono no envía sonido. Intentando reconectarlo…",hearOk:"te oye",hearNo:"no te oye",bg:"Fondo",bgNone:"Sin efecto",bgBlur:"Desenfocar",bgBlur2:"Desenfoque fuerte",bgUpload:"Tu imagen",bgSlow:"Tu dispositivo no puede con el efecto de fondo y se ha desactivado.",bgFail:"No se pudo activar el efecto de fondo.",bgNeedCam:"Enciende la cámara.",listen:"Audición",nowPlaying:"Suena",stopAudio:"Parar",noListen:"No hay audiciones grabadas.",loading:"Cargando…",pen:"Lápiz",text:"Texto",undo:"Deshacer",clearInk:"Borrar marcas",typeHere:"Escribe y pulsa Enter",listenFail:"No se pudo abrir la audición.",headphones:"Consejo: usa auriculares para que el sonido no se oiga dos veces.",mic:"Micrófono",cam:"Cámara",share:"Compartir pantalla",stopShare:"Dejar de compartir",chat:"Chat",people:"Participantes",leave:"Salir",
      hand:"Levantar la mano",waitT:"Espera un momento",waitTutor:"Tu profesor/a te dejará pasar enseguida.",waitNoTutor:"Tu profesor/a aún no ha empezado la clase. Deja esta página abierta y entrarás automáticamente.",
      admit:"Dejar pasar",deny:"Rechazar",admitAll:"Dejar pasar a todos",muteAll:"Silenciar a todos",mute:"Silenciar",remove:"Expulsar",lobby:"Sala de espera",
      waiting:"Esperando",inLesson:"En la clase",isWaiting:n=>`${n} está esperando`,sharingYou:"Estás compartiendo tu pantalla",tapSound:"Toca para activar el sonido",
      reconnecting:"Se perdió la conexión, reconectando…",kicked:"El profesor/a te ha sacado de la clase.",denied:"El profesor/a no te dejó pasar.",noMedia:"La cámara o el micrófono no están disponibles. Permítelos en la configuración del navegador.",
      msgPh:"Escribe un mensaje…",send:"Enviar",teacher:"profesor/a",you:"tú",mutedByTutor:"El profesor/a ha silenciado tu micrófono.",shareNoAudio:"Compartes la pantalla sin sonido. Para compartir el sonido en Chrome, elige una pestaña y marca «Compartir audio de la pestaña».",
      shareFail:"No se pudo compartir la pantalla.",failed:"No se pudo entrar en la clase. Revisa tu conexión e inténtalo de nuevo.",zoomHint:"Pellizca para ampliar",empty:"Aún no hay nadie. Envía el enlace de la clase a tus alumnos."},
  fr:{replaced:"Ce cours a été ouvert dans un autre onglet ou une autre fenêtre, il a donc été fermé ici.",notHearYou:n=>`${n} ne vous entend pas`,micDead:"Votre micro n'envoie pas de son. Nouvelle tentative…",hearOk:"vous entend",hearNo:"ne vous entend pas",bg:"Arrière-plan",bgNone:"Aucun effet",bgBlur:"Flou",bgBlur2:"Flou fort",bgUpload:"Votre image",bgSlow:"Votre appareil n'arrive pas à suivre l'effet d'arrière-plan, il a été désactivé.",bgFail:"Impossible d'activer l'effet d'arrière-plan.",bgNeedCam:"Allumez votre caméra.",listen:"Écoute",nowPlaying:"En cours",stopAudio:"Arrêter",noListen:"Aucune écoute enregistrée.",loading:"Chargement…",pen:"Stylo",text:"Texte",undo:"Annuler",clearInk:"Effacer les marques",typeHere:"Écrivez puis Entrée",listenFail:"Impossible d'ouvrir l'écoute.",headphones:"Conseil : utilisez un casque pour éviter l'écho.",mic:"Micro",cam:"Caméra",share:"Partager l'écran",stopShare:"Arrêter le partage",chat:"Chat",people:"Participants",leave:"Quitter",
      hand:"Lever la main",waitT:"Un instant",waitTutor:"Votre professeur va vous faire entrer.",waitNoTutor:"Votre professeur n'a pas encore commencé le cours. Gardez cette page ouverte, vous entrerez automatiquement.",
      admit:"Faire entrer",deny:"Refuser",admitAll:"Faire entrer tout le monde",muteAll:"Couper le micro de tous",mute:"Couper le micro",remove:"Retirer",lobby:"Salle d'attente",
      waiting:"En attente",inLesson:"Dans le cours",isWaiting:n=>`${n} attend`,sharingYou:"Vous partagez votre écran",tapSound:"Touchez pour activer le son",
      reconnecting:"Connexion perdue, reconnexion…",kicked:"Le professeur vous a retiré du cours.",denied:"Le professeur ne vous a pas fait entrer.",noMedia:"La caméra ou le micro n'est pas disponible. Autorisez-les dans les réglages du navigateur.",
      msgPh:"Écrivez un message…",send:"Envoyer",teacher:"professeur",you:"vous",mutedByTutor:"Le professeur a coupé votre micro.",shareNoAudio:"Votre écran est partagé sans le son. Pour partager le son dans Chrome, choisissez un onglet et cochez « Partager l'audio de l'onglet ».",
      shareFail:"Le partage d'écran a échoué.",failed:"Impossible de rejoindre le cours. Vérifiez votre connexion et réessayez.",zoomHint:"Pincez pour zoomer",empty:"Personne pour l'instant. Envoyez le lien du cours à vos élèves."},
  ru:{replaced:"Этот урок открыли в другой вкладке или окне, поэтому здесь он закрылся.",notHearYou:n=>`${n} вас не слышит`,micDead:"Ваш микрофон не передаёт звук. Пробуем переподключить…",hearOk:"слышит",hearNo:"не слышит",bg:"Фон",bgNone:"Без эффекта",bgBlur:"Размыть",bgBlur2:"Сильно размыть",bgUpload:"Своя картинка",bgSlow:"Устройство не справляется с эффектом фона, он выключен.",bgFail:"Не удалось включить эффект фона.",bgNeedCam:"Включите камеру.",listen:"Аудирование",nowPlaying:"Играет",stopAudio:"Стоп",noListen:"Нет записанных аудирований.",loading:"Загрузка…",pen:"Ручка",text:"Текст",undo:"Отменить",clearInk:"Стереть пометки",typeHere:"Напишите и нажмите Enter",listenFail:"Не удалось открыть аудирование.",headphones:"Совет: используйте наушники, чтобы звук не повторялся.",mic:"Микрофон",cam:"Камера",share:"Показать экран",stopShare:"Остановить показ",chat:"Чат",people:"Участники",leave:"Выйти",
      hand:"Поднять руку",waitT:"Подождите немного",waitTutor:"Учитель скоро впустит вас на урок.",waitNoTutor:"Учитель ещё не начал урок. Не закрывайте страницу — вы войдёте автоматически.",
      admit:"Впустить",deny:"Отклонить",admitAll:"Впустить всех",muteAll:"Выключить всем звук",mute:"Выключить звук",remove:"Удалить",lobby:"Зал ожидания",
      waiting:"Ждут",inLesson:"На уроке",isWaiting:n=>`${n} ждёт`,sharingYou:"Вы показываете свой экран",tapSound:"Нажмите, чтобы включить звук",
      reconnecting:"Связь потеряна, переподключение…",kicked:"Учитель удалил вас с урока.",denied:"Учитель не впустил вас.",noMedia:"Камера или микрофон недоступны. Разрешите их в настройках браузера.",
      msgPh:"Напишите сообщение…",send:"Отправить",teacher:"учитель",you:"вы",mutedByTutor:"Учитель выключил ваш микрофон.",shareNoAudio:"Экран показывается без звука. Чтобы показать со звуком, в Chrome выберите вкладку и отметьте «Поделиться аудио вкладки».",
      shareFail:"Не удалось показать экран.",failed:"Не удалось войти на урок. Проверьте связь и попробуйте снова.",zoomHint:"Увеличивайте двумя пальцами",empty:"Пока никого нет. Отправьте ученикам ссылку на урок."},
};

const ICON = {
  mic:'<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z"/><path d="M19 11a7 7 0 0 1-14 0M12 18v3"/>',
  micOff:'<path d="M3 3l18 18M9 9v3a3 3 0 0 0 5.1 2.1M15 9.3V6a3 3 0 0 0-5.7-1.3"/><path d="M19 11a7 7 0 0 1-1.2 3.9M5 11a7 7 0 0 0 10.7 5.9M12 18v3"/>',
  cam:'<rect x="2" y="6" width="14" height="12" rx="2"/><path d="m16 10 6-3v10l-6-3z"/>',
  camOff:'<path d="M3 3l18 18M16 16v0a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h2M10 6h4a2 2 0 0 1 2 2v3l6-3v10"/>',
  share:'<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4M12 14V8M9 11l3-3 3 3"/>',
  chat:'<path d="M21 12a8 8 0 0 1-11.7 7.1L3 21l1.9-6.3A8 8 0 1 1 21 12z"/>',
  people:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  hand:'<path d="M18 11V6a2 2 0 0 0-4 0v5M14 10V4a2 2 0 0 0-4 0v6M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 0 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-5.9-2.3L2.7 16.3a2 2 0 0 1 2.8-2.8L7 15"/>',
  leave:'<path d="M10.7 13.3a16 16 0 0 0 3.4 2.6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.4 2.1L8.1 9.9" transform="rotate(135 12 12)"/>',
  close:'<path d="M18 6 6 18M6 6l12 12"/>',
  listen:'<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1v-6h3zM3 19a2 2 0 0 0 2 2h1v-6H3z"/>',
  pen:'<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  text:'<path d="M4 7V4h16v3M9 20h6M12 4v16"/>',
  undo:'<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  trash:'<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
  play:'<path d="M7 4v16l13-8z"/>',
  pause:'<path d="M7 4h4v16H7zM14 4h4v16h-4z"/>',
  stop:'<rect x="5" y="5" width="14" height="14" rx="2"/>',
  bg:'<circle cx="12" cy="9" r="3.5"/><path d="M5.5 20a6.5 6.5 0 0 1 13 0"/><path d="M3 3h4M3 3v4M21 3h-4M21 3v4M3 21v-4M21 21v-4"/>',
};
const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const isPhone = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));

const CSS = `
.vl{position:absolute;inset:0;display:flex;flex-direction:column;background:#121010;color:#f4ece4;font:15px/1.35 system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans Armenian",sans-serif;overflow:hidden}
.vl *{box-sizing:border-box}
.vl [hidden]{display:none!important}
.vl button{font:inherit;color:inherit}
.vl-body{flex:1;display:flex;min-height:0}
.vl-main{flex:1;display:flex;min-width:0;min-height:0;padding:8px;gap:8px}
.vl.has-stage .vl-main{flex-direction:column}
@media (min-width:900px){.vl.has-stage .vl-main{flex-direction:row}}
.vl-stage{position:relative;flex:1;min-height:0;min-width:0;background:#000;border-radius:12px;overflow:hidden;touch-action:none}
.vl-stage video{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:contain;transform-origin:0 0}
.vl-stage .vl-own{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center;padding:20px}
.vl-stage .vl-zoomv{position:absolute;right:10px;top:10px;background:#000a;border-radius:999px;padding:4px 10px;font-size:13px;pointer-events:none}
.vl-grid{flex:1;display:grid;gap:8px;min-height:0;min-width:0;align-content:center;justify-content:center;grid-template-columns:repeat(var(--cols,1),var(--tw,1fr))}
.vl.has-stage .vl-grid{flex:0 0 auto;display:flex;gap:8px;overflow:auto}
.vl.has-stage .vl-grid .vl-tile{flex:0 0 150px;aspect-ratio:4/3;height:auto}
@media (min-width:900px){.vl.has-stage .vl-grid{flex-direction:column;width:220px}.vl.has-stage .vl-grid .vl-tile{flex:0 0 auto;width:100%}}
.vl-tile{position:relative;background:#231e1c;border-radius:12px;overflow:hidden;aspect-ratio:4/3;max-height:100%;min-height:0;outline:3px solid transparent;outline-offset:-3px;transition:outline-color .15s}
.vl-tile.talk{outline-color:#F1B93C}
.vl-tile video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#231e1c}
.vl-tile.me video{transform:scaleX(-1)}
.vl-tile .av{position:absolute;inset:0;display:flex;align-items:center;justify-content:center}
.vl-tile .av span{width:30%;aspect-ratio:1;max-width:96px;border-radius:50%;background:#B62827;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:clamp(18px,4vw,36px)}
.vl-tile .nm{position:absolute;left:6px;bottom:6px;max-width:calc(100% - 12px);display:flex;align-items:center;gap:5px;background:#000a;border-radius:8px;padding:3px 8px;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vl-tile .nm svg{width:14px;height:14px;flex:none;stroke:#F06A5F}
.vl-tile .hd{position:absolute;right:6px;top:6px;background:#F1B93C;color:#121010;border-radius:999px;padding:4px 7px;font-size:16px;line-height:1}
.vl-tile .tb{color:#F1B93C;font-size:11px;text-transform:uppercase;letter-spacing:.05em}
.vl-empty{grid-column:1/-1;text-align:center;color:#b9ada6;padding:20px}
.vl-bar{flex:none;display:flex;justify-content:center;align-items:center;gap:8px;padding:10px 10px calc(10px + env(safe-area-inset-bottom,0px));background:#1b1716;flex-wrap:wrap}
.vl-b{position:relative;display:inline-flex;align-items:center;justify-content:center;width:52px;height:52px;border-radius:50%;border:0;background:#2e2725;cursor:pointer;transition:background .15s}
.vl-b:hover{background:#3b3331}
.vl-b svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.vl-b.off{background:#F06A5F;color:#121010}
.vl-b.on{background:#F1B93C;color:#121010}
.vl-b.red{background:#B62827;width:64px;border-radius:26px;color:#fff}
@media (max-width:480px){.vl-bar{gap:4px;padding-left:6px;padding-right:6px}.vl-b{width:42px;height:42px}.vl-b svg{width:20px;height:20px}.vl-b.red{width:52px}}
.vl-b .bd{position:absolute;top:2px;right:2px;min-width:18px;height:18px;border-radius:9px;background:#F1B93C;color:#121010;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;padding:0 4px}
.vl-b .bd[hidden]{display:none}
.vl-side{width:min(340px,100%);flex:none;display:flex;flex-direction:column;background:#1b1716;border-left:1px solid #2e2725;min-height:0}
@media (max-width:700px){.vl-side{position:absolute;inset:0 0 auto 0;bottom:calc(72px + env(safe-area-inset-bottom,0px));width:100%;z-index:5}}
.vl-side header{display:flex;align-items:center;justify-content:space-between;padding:12px 14px;border-bottom:1px solid #2e2725;font-weight:700}
.vl-side header button{background:none;border:0;cursor:pointer;padding:4px;display:flex}
.vl-side header svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2}
.vl-scroll{flex:1;overflow:auto;padding:10px 14px}
.vl-msg{margin:0 0 10px}.vl-msg b{color:#F1B93C;font-size:13px}.vl-msg p{margin:2px 0 0;white-space:pre-wrap;word-wrap:break-word}
.vl-form{display:flex;gap:6px;padding:10px;border-top:1px solid #2e2725}
.vl-form input{flex:1;min-width:0;background:#2e2725;border:0;border-radius:10px;padding:10px 12px;color:inherit;font:inherit}
.vl-form button,.vl-sb{background:#F1B93C;color:#121010;border:0;border-radius:10px;padding:8px 12px;font-weight:700;cursor:pointer}
.vl-sb.ghost{background:#2e2725;color:#f4ece4}
.vl-h{font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:#b9ada6;margin:12px 0 6px}
.vl-row{display:flex;align-items:center;gap:8px;padding:6px 0}
.vl-row span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.vl-row .vl-sb{padding:6px 10px;font-size:13px}
.vl-tog{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:6px}
.vl-tog input{width:20px;height:20px;accent-color:#F1B93C}
.vl-toast{position:absolute;left:50%;top:14px;transform:translateX(-50%);z-index:20;display:flex;flex-direction:column;gap:8px;align-items:center;width:min(92%,460px);pointer-events:none}
.vl-toast div{pointer-events:auto;background:#2e2725;border-radius:12px;padding:10px 14px;box-shadow:0 8px 24px #0008;display:flex;align-items:center;gap:10px}
.vl-toast div span{flex:1}
.vl-wait{position:absolute;inset:0;z-index:10;background:#121010;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;text-align:center}
.vl-wait video{width:min(360px,80vw);aspect-ratio:4/3;object-fit:cover;border-radius:14px;background:#231e1c;transform:scaleX(-1)}
.vl-wait h2{margin:0;font-size:22px}.vl-wait p{margin:0;max-width:420px;color:#d8ccc4}
.vl-dots::after{content:"";display:inline-block;width:1.2em;text-align:left;animation:vldots 1.4s steps(4) infinite}
@keyframes vldots{0%{content:""}25%{content:"."}50%{content:".."}75%{content:"..."}}
.vl-ink{position:absolute;inset:0;z-index:2;pointer-events:none}
.vl-tools{position:absolute;left:8px;top:50%;transform:translateY(-50%);z-index:4;display:flex;flex-direction:column;gap:6px;background:#1b1716e6;border-radius:14px;padding:6px}
.vl-tools button{width:40px;height:40px;border:0;border-radius:10px;background:transparent;display:flex;align-items:center;justify-content:center;cursor:pointer}
.vl-tools button.on{background:#F1B93C;color:#121010}
.vl-tools svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.vl-tools .dot{width:20px;height:20px;border-radius:50%;border:2px solid #fff}
@media (max-width:700px){.vl-tools{left:4px;padding:4px;gap:2px}.vl-tools button{width:34px;height:34px}.vl-tools svg{width:18px;height:18px}.vl-tools .dot{width:16px;height:16px}}
.vl-tin{position:absolute;z-index:5;box-sizing:border-box;background:#121010d9;color:#fff;border:0;outline:1px dashed #ffffff80;outline-offset:2px;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;font-weight:600;margin:0}
.vl-tin::placeholder{color:#ffffff80}
.vl-own-stop{position:absolute;right:10px;bottom:10px;z-index:4}
.vl-player{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(82px + env(safe-area-inset-bottom,0px));z-index:6;display:flex;align-items:center;gap:8px;background:#2e2725;border-radius:999px;padding:6px 10px 6px 6px;box-shadow:0 8px 24px #0008;max-width:calc(100% - 20px)}
.vl-player button{width:36px;height:36px;border:0;border-radius:50%;background:#F1B93C;color:#121010;display:flex;align-items:center;justify-content:center;cursor:pointer;flex:none}
.vl-player button.g{background:#3b3331;color:#f4ece4}
.vl-player svg{width:16px;height:16px;fill:currentColor;stroke:none}
.vl-player span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px}
.vl-player input{width:min(240px,30vw);accent-color:#F1B93C}
.vl-player time{font:12px ui-monospace,monospace;color:#d8ccc4;flex:none}
.vl-li{display:flex;align-items:center;gap:8px;width:100%;text-align:left;background:#2e2725;border:0;border-radius:10px;padding:10px 12px;margin:0 0 6px;cursor:pointer}
.vl-li b{flex:none;font-size:11px;background:#B62827;color:#fff;border-radius:6px;padding:2px 6px}
.vl-li span{flex:1;min-width:0}
.vl-bgs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.vl-bgt{position:relative;aspect-ratio:16/9;border:2px solid transparent;border-radius:10px;overflow:hidden;background:#2e2725 center/cover no-repeat;cursor:pointer;display:flex;align-items:flex-end;padding:0;color:#fff}
.vl-bgt.on{border-color:#F1B93C}
.vl-bgt span{display:block;width:100%;background:#000a;font-size:12px;padding:4px 6px;text-align:left}
.vl-bgt.blur{background:linear-gradient(135deg,#6b5a52,#2e2725)}.vl-bgt.blur i{position:absolute;inset:18% 30%;border-radius:50% 50% 10px 10px;background:#cdbdb3;filter:blur(1px)}
.vl-bgt.blur2 i{filter:blur(0);box-shadow:0 0 0 30px #00000040}
.vl-bgt input{display:none}
.vl-sound{position:absolute;inset:0;z-index:15;margin:auto;width:min(86%,360px);height:max-content;background:#F1B93C;color:#121010;border:0;border-radius:20px;padding:22px 20px;font-weight:800;font-size:19px;cursor:pointer;box-shadow:0 0 0 100vmax #000a,0 8px 24px #0008}
`;

let active = null;     // one lesson per page: joining again closes the previous one
function join(o){
  if(active){ try{ active.leave(); }catch(e){} active = null; }
  const T = STR[o.lang] || STR.en;
  const root = o.root, isTutor = o.role === "tutor";
  if(!document.getElementById("vl-css")){ const st = document.createElement("style"); st.id = "vl-css"; st.textContent = CSS; document.head.appendChild(st); }
  const el = document.createElement("div"); el.className = "vl";
  el.innerHTML = `
    <div class="vl-body"><div class="vl-main"><div class="vl-stage" hidden></div><div class="vl-grid"></div></div><aside class="vl-side" hidden></aside></div>
    <div class="vl-bar">
      <button type="button" class="vl-b" data-a="mic" title="${esc(T.mic)}" aria-label="${esc(T.mic)}">${svg("mic")}</button>
      <button type="button" class="vl-b" data-a="cam" title="${esc(T.cam)}" aria-label="${esc(T.cam)}">${svg("cam")}</button>
      <button type="button" class="vl-b" data-a="bg" title="${esc(T.bg)}" aria-label="${esc(T.bg)}">${svg("bg")}</button>
      ${navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia && !isPhone() ? `<button type="button" class="vl-b" data-a="share" title="${esc(T.share)}" aria-label="${esc(T.share)}">${svg("share")}</button>` : ""}
      ${isTutor && o.listenings && o.listenings.length ? `<button type="button" class="vl-b" data-a="listen" title="${esc(T.listen)}" aria-label="${esc(T.listen)}">${svg("listen")}</button>` : ""}
      ${isTutor ? "" : `<button type="button" class="vl-b" data-a="hand" title="${esc(T.hand)}" aria-label="${esc(T.hand)}">${svg("hand")}</button>`}
      <button type="button" class="vl-b" data-a="chat" title="${esc(T.chat)}" aria-label="${esc(T.chat)}">${svg("chat")}<i class="bd" hidden></i></button>
      ${isTutor ? `<button type="button" class="vl-b" data-a="people" title="${esc(T.people)}" aria-label="${esc(T.people)}">${svg("people")}<i class="bd" hidden></i></button>` : ""}
      <button type="button" class="vl-b red" data-a="leave" title="${esc(T.leave)}" aria-label="${esc(T.leave)}">${svg("leave")}</button>
    </div>
    <div class="vl-toast"></div><div class="vl-audio" hidden></div>`;
  root.appendChild(el);
  const $ = s => el.querySelector(s);
  const grid = $(".vl-grid"), stage = $(".vl-stage"), side = $(".vl-side"), toasts = $(".vl-toast"), audioBox = $(".vl-audio");

  let ws = null, me = null, admitted = isTutor, closed = false, wsTries = 0, hand = false;
  let people = [], waiting = [], lobby = true, panel = null, unread = 0, chatLog = [];
  const hearMap = new Map();
  let mic = null, camTrack = null, micOn = true, camOn = true;
  let pub = null, scr = null, cons = null, aud = null;
  const tiles = new Map();          // pid -> {el, video, audio, data}
  const sfuJSON = async (path, method, body) => {
    const r = await fetch(`${API}/sfu/${path}`, {method, headers:{Authorization:"Bearer " + o.jwt, "content-type":"application/json"}, body: body ? JSON.stringify(body) : undefined});
    const j = await r.json().catch(() => ({}));
    if(!r.ok || j.errorCode) throw new Error(j.errorDescription || j.errorCode || j.error || ("HTTP " + r.status));
    return j;
  };
  const newPC = () => new RTCPeerConnection({bundlePolicy:"max-bundle", iceServers:[{urls:"stun:stun.cloudflare.com:3478"}]});
  const send = m => { if(ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };
  const t0 = Date.now(), logQ = [];
  const ua = (() => { const u = navigator.userAgent; const os = /iPhone|iPad/.test(u) ? "iOS" : /Android/.test(u) ? "Android" : /Mac/.test(u) ? "Mac" : /Windows/.test(u) ? "Windows" : "other";
    const br = /Edg\//.test(u) ? "Edge" : /OPR\//.test(u) ? "Opera" : /CriOS|Chrome\//.test(u) ? "Chrome" : /FxiOS|Firefox\//.test(u) ? "Firefox" : /Safari\//.test(u) ? "Safari" : "other";
    const inapp = /Instagram|FBAN|FBAV|Telegram|WhatsApp|Line\//.test(u) ? " in-app" : ""; return os + " " + br + inapp; })();
  function logEv(ev, extra){
    const m = {ev, s: Math.round((Date.now() - t0) / 1000), ...(extra || {})};
    if(ws && ws.readyState === 1) send({t:"log", e:m}); else if(logQ.length < 30) logQ.push(m);
  }
  const sendState = () => send({t:"st", mic: !!(mic && micOn), cam: !!(camTrack && camOn), hand});
  function toast(html, ms = 5000, key){
    if(key){ const old = toasts.querySelector(`[data-k="${key}"]`); if(old) old.remove(); }
    const d = document.createElement("div"); if(key) d.dataset.k = key; d.innerHTML = html; toasts.appendChild(d);
    if(ms) setTimeout(() => d.remove(), ms);
    return d;
  }

  /* ---------- local media ---------- */
  const AUDIO_C = {echoCancellation:true, noiseSuppression:true, autoGainControl:true};
  const VIDEO_C = {width:{ideal:640}, height:{ideal:480}, frameRate:{ideal:24, max:24}, facingMode:"user"};
  async function getMic(){
    try{ const s = await navigator.mediaDevices.getUserMedia({audio:AUDIO_C}); return s.getAudioTracks()[0]; }catch(e){ return null; }
  }
  async function getCam(){
    try{ const s = await navigator.mediaDevices.getUserMedia({video:VIDEO_C}); return s.getVideoTracks()[0]; }catch(e){ return null; }
  }
  async function startLocal(){
    // one request for both (some browsers refuse one of two parallel requests); then each alone
    try{
      const s = await navigator.mediaDevices.getUserMedia({audio:AUDIO_C, video:VIDEO_C});
      mic = s.getAudioTracks()[0] || null; camTrack = s.getVideoTracks()[0] || null;
    }catch(e){ mic = await getMic(); camTrack = await getCam(); }
    if(!mic && !camTrack) toast(esc(T.noMedia), 9000);
    micOn = !!mic; camOn = !!camTrack;
    paintButtons();
    if(camTrack && bgMode !== "none") fxStart();
  }

  /* ---------- sending: mic + camera ---------- */
  async function publish(){
    const pc = newPC();
    const { sessionId } = await sfuJSON("sessions/new", "POST");
    const aTx = pc.addTransceiver(mic || "audio", {direction:"sendonly"});
    const vTx = pc.addTransceiver(outCam() || "video", {direction:"sendonly", sendEncodings:[{maxBitrate:450000, maxFramerate:24}]});
    const offer = await pc.createOffer(); await pc.setLocalDescription(offer);
    const r = await sfuJSON(`sessions/${sessionId}/tracks/new`, "POST", {sessionDescription:{type:"offer", sdp:pc.localDescription.sdp},
      tracks:[{location:"local", mid:aTx.mid, trackName:sessionId + "-mic"}, {location:"local", mid:vTx.mid, trackName:sessionId + "-cam"}]});
    await pc.setRemoteDescription(r.sessionDescription);
    watchPC(pc, "send");
    pub = {pc, sid:sessionId, aTx, vTx};
    send({t:"pub", sid:sessionId});
  }

  /* ---------- sending: shared screen ---------- */
  async function startShare(){
    let ds;
    try{
      ds = await navigator.mediaDevices.getDisplayMedia({video:{frameRate:{ideal:15, max:30}},
        audio:{echoCancellation:false, noiseSuppression:false, autoGainControl:false}, systemAudio:"include", selfBrowserSurface:"exclude", surfaceSwitching:"include"});
    }catch(e){
      if(e && e.name === "NotAllowedError") return;
      try{ ds = await navigator.mediaDevices.getDisplayMedia({video:true}); }catch(e2){ if(!(e2 && e2.name === "NotAllowedError")) toast(esc(T.shareFail)); return; }
    }
    const v = ds.getVideoTracks()[0], a = ds.getAudioTracks()[0];
    try{ v.contentHint = "detail"; if(a) a.contentHint = "music"; }catch(e){}
    try{
      const pc = newPC();
      const { sessionId } = await sfuJSON("sessions/new", "POST");
      const vTx = pc.addTransceiver(v, {direction:"sendonly", sendEncodings:[{maxBitrate:1500000}]});
      const aTx = a ? pc.addTransceiver(a, {direction:"sendonly"}) : null;
      const offer = await pc.createOffer(); await pc.setLocalDescription(offer);
      const tracks = [{location:"local", mid:vTx.mid, trackName:sessionId + "-scr"}];
      if(aTx) tracks.push({location:"local", mid:aTx.mid, trackName:sessionId + "-sca"});
      const r = await sfuJSON(`sessions/${sessionId}/tracks/new`, "POST", {sessionDescription:{type:"offer", sdp:pc.localDescription.sdp}, tracks});
      await pc.setRemoteDescription(r.sessionDescription);
      scr = {pc, sid:sessionId, stream:ds};
      v.addEventListener("ended", stopShare);
      send({t:"scr", sid:sessionId, audio:!!a});
      if(!a) toast(esc(T.shareNoAudio), 12000);
    }catch(e){ ds.getTracks().forEach(t => t.stop()); toast(esc(T.shareFail)); }
    paintButtons(); layout();
  }
  function stopShare(){
    if(!scr) return;
    const s = scr; scr = null;
    s.stream.getTracks().forEach(t => t.stop()); try{ s.pc.close(); }catch(e){}
    send({t:"scr", sid:null});
    paintButtons(); layout();
  }

  /* ---------- receiving: everyone else's tracks ---------- */
  let syncing = false, again = false;
  function wanted(){
    const out = [];
    for(const p of people){
      if(p.pid === me) continue;
      if(p.pub){ out.push({key:`${p.pub}/mic`, sid:p.pub, name:p.pub + "-mic", pid:p.pid, kind:"mic"}); out.push({key:`${p.pub}/cam`, sid:p.pub, name:p.pub + "-cam", pid:p.pid, kind:"cam"}); }
      if(p.aud) out.push({key:`${p.aud}/aud`, sid:p.aud, name:p.aud + "-aud", pid:p.pid, kind:"aud"});
      if(p.scr){ out.push({key:`${p.scr}/scr`, sid:p.scr, name:p.scr + "-scr", pid:p.pid, kind:"scr"}); if(p.scrA) out.push({key:`${p.scr}/sca`, sid:p.scr, name:p.scr + "-sca", pid:p.pid, kind:"sca"}); }
    }
    return out;
  }
  async function negotiate(r){
    if(!r.requiresImmediateRenegotiation || !r.sessionDescription) return;
    await cons.pc.setRemoteDescription(r.sessionDescription);
    const ans = await cons.pc.createAnswer(); await cons.pc.setLocalDescription(ans);
    await sfuJSON(`sessions/${cons.sid}/renegotiate`, "PUT", {sessionDescription:{type:"answer", sdp:cons.pc.localDescription.sdp}});
  }
  const badSubs = new Set();   // keys the sound check found silent: closed and pulled again by sync
  function dropCons(){
    if(!cons) return;
    for(const sub of cons.subs.values()) detach(sub);
    try{ cons.pc.close(); }catch(e){}
    cons = null; meters.clear();
  }
  async function sync(){
    if(closed || !admitted) return;
    if(syncing){ again = true; return; }
    syncing = true;
    try{
      do{
        again = false;
        if(cons && badSubs.size){
          const bad = [...badSubs].map(k => cons.subs.get(k)).filter(Boolean); badSubs.clear();
          for(const b of bad){ cons.subs.delete(b.key); cons.byMid.delete(b.mid); detach(b); }
          if(bad.length) try{ await negotiate(await sfuJSON(`sessions/${cons.sid}/tracks/close`, "PUT", {tracks:bad.map(b => ({mid:b.mid})), force:true})); }catch(e){}
        }
        if(!cons){
          const pc = newPC();
          const { sessionId } = await sfuJSON("sessions/new", "POST");
          cons = {pc, sid:sessionId, subs:new Map(), byMid:new Map()};
          pc.addEventListener("track", e => { const s = cons && cons.byMid.get(e.transceiver.mid); if(s) attach(s, e.track); });
          watchPC(pc, "receive");
        }
        const want = wanted(), keys = new Set(want.map(w => w.key));
        const drop = [...cons.subs.values()].filter(s => !keys.has(s.key));
        if(drop.length){
          for(const s of drop){ cons.subs.delete(s.key); cons.byMid.delete(s.mid); detach(s); }
          try{ await negotiate(await sfuJSON(`sessions/${cons.sid}/tracks/close`, "PUT", {tracks:drop.map(s => ({mid:s.mid})), force:true})); }catch(e){}
        }
        const add = want.filter(w => !cons.subs.has(w.key));
        if(add.length){
          const r = await sfuJSON(`sessions/${cons.sid}/tracks/new`, "POST", {tracks:add.map(w => ({location:"remote", sessionId:w.sid, trackName:w.name}))});
          let failed = false;
          for(const t of (r.tracks || [])){
            const w = add.find(x => x.name === t.trackName) || add[(r.tracks || []).indexOf(t)];
            if(!w) continue;
            if(t.errorCode || !t.mid){ failed = true; continue; }
            const s = {...w, mid:t.mid, at:Date.now()}; cons.subs.set(w.key, s); cons.byMid.set(t.mid, s);
          }
          await negotiate(r);
          if(failed) setTimeout(sync, 3000);     // a track that isn't ready yet: try again shortly
        }
      }while(again && !closed);
    }catch(e){
      // half-done changes leave tracks that never play: start the receiving side again from scratch
      logEv("sync-error", {msg: String(e && e.message || e).slice(0, 120)});
      dropCons();
      if(!closed) setTimeout(sync, 1500);
    }
    syncing = false;
    bindTracks();
  }

  /* ---------- sound check: is sound really flowing? ----------
     Every 4 s: are the teacher's (and everyone's) microphone packets arriving, is my own mic sending?
     Nothing arriving for ~12 s from someone whose mic is on: pull their sound again, then rebuild the
     connection. The result goes to the teacher, who sees in the people panel who can't hear them. */
  const health = {rx: new Map(), tx: 0, txStill: 0, tries: new Map(), lastRestart: 0};
  const healthTimer = setInterval(async () => {
    if(closed || !admitted) return;
    const report = {};
    try{
      if(cons && cons.pc.connectionState === "connected" && !syncing){
        for(const sub of [...cons.subs.values()]){
          if(sub.kind !== "mic") continue;
          const who = people.find(x => x.pid === sub.pid); if(!who) continue;
          const tr = cons.pc.getTransceivers().find(x => x.mid === sub.mid); if(!tr) continue;
          let b = 0; (await tr.receiver.getStats()).forEach(r => { if(r.type === "inbound-rtp") b = Math.max(b, r.bytesReceived || 0); });
          if(Date.now() - (sub.at || 0) < 15000){ const h0 = health.rx.get(sub.key) || {b: 0, still: 0}; if(!h0.first && b > 0){ h0.first = true; logEv("first-audio", {from: who.role, after: Math.round((Date.now() - (sub.at || t0)) / 1000)}); } h0.b = b; health.rx.set(sub.key, h0); report[sub.pid] = true; continue; }   // give a new track time to start
          const h = health.rx.get(sub.key) || {b: 0, still: 0};
          if(!h.first && b > 0){ h.first = true; logEv("first-audio", {from: who.role, after: Math.round((Date.now() - (sub.at || t0)) / 1000)}); }
          h.still = (b > h.b) ? 0 : h.still + 1; h.b = b; health.rx.set(sub.key, h);
          const ok = !who.mic || h.still < 3;
          report[sub.pid] = ok;
          if(ok){ health.tries.delete(sub.key); continue; }
          h.still = 0;
          const n = (health.tries.get(sub.key) || 0) + 1; health.tries.set(sub.key, n);
          logEv("no-audio", {from: who.role, try: n});
          if(n <= 2){ badSubs.add(sub.key); sync(); }
          else if(Date.now() - health.lastRestart > 60000){ health.tries.clear(); health.lastRestart = Date.now(); restartMedia(); }
        }
      }
      // my own mic: is it sending?
      if(pub && mic && micOn && pub.pc.connectionState === "connected"){
        if(mic.readyState === "ended"){ const m2 = await getMic(); if(m2){ mic = m2; await pub.aTx.sender.replaceTrack(mic); } }
        let b = 0; (await pub.aTx.sender.getStats()).forEach(r => { if(r.type === "outbound-rtp") b = Math.max(b, r.bytesSent || 0); });
        health.txStill = b > health.tx ? 0 : health.txStill + 1; health.tx = b;
        if(health.txStill === 3){ logEv("mic-not-sending"); toast(esc(T.micDead), 6000, "mic"); const m2 = await getMic(); if(m2){ try{ mic.stop(); }catch(e){} mic = m2; await pub.aTx.sender.replaceTrack(mic); } }
        if(health.txStill >= 6 && Date.now() - health.lastRestart > 60000){ health.txStill = 0; health.lastRestart = Date.now(); restartMedia(); }
      }
    }catch(e){}
    send({t:"hp", rx: report, blocked: !!soundBtn});
  }, 4000);

  /* ---------- tiles ---------- */
  function tileFor(pid){
    let t = tiles.get(pid);
    if(!t){
      const d = document.createElement("div"); d.className = "vl-tile";
      d.innerHTML = `<video autoplay playsinline muted></video><div class="av"><span></span></div><div class="nm"></div>`;
      t = {el:d, video:d.querySelector("video"), audio:null, saudio:null, data:null};
      tiles.set(pid, t);
    }
    return t;
  }
  let stageVideo = null, stageOwner = null;
  function attach(s, track){
    s.track = track;
    if(s.kind === "cam"){ bindTracks(); }
    else if(s.kind === "mic" || s.kind === "sca" || s.kind === "aud"){
      const a = document.createElement("audio"); a.autoplay = true; a.srcObject = new MediaStream([track]); a.dataset.k = s.key;
      audioBox.appendChild(a); playAudio(a);
      bindTracks();
    } else if(s.kind === "scr"){
      layout();
    }
  }
  // put every received camera on the tile of whoever owns it now. A person who reconnects gets a new
  // number but keeps the same tracks, so the owner is found by the track's session, not stored once.
  function bindTracks(){
    if(!cons) return;
    for(const sub of cons.subs.values()){
      const owner = people.find(p => p.pub === sub.sid || p.scr === sub.sid || p.aud === sub.sid);
      if(!owner) continue;
      sub.pid = owner.pid;
      if(sub.kind === "cam" && sub.track){
        const t = tiles.get(owner.pid);
        if(t && t.video.srcObject?.getVideoTracks()[0] !== sub.track){ t.video.srcObject = new MediaStream([sub.track]); t.video.play().catch(() => {}); }
      }
      if(sub.kind === "mic"){ const tr = cons.pc.getTransceivers().find(x => x.mid === sub.mid); if(tr) meters.set(owner.pid, tr.receiver); }
    }
  }
  function detach(s){
    audioBox.querySelectorAll("audio").forEach(a => { if(a.dataset.k === s.key){ a.srcObject = null; a.remove(); } });
    if(s.kind === "scr") layout();
  }
  let soundBtn = null;
  function playAudio(a){
    const p = a.play();
    if(p && p.catch) p.catch(() => {
      if(soundBtn) return;
      logEv("autoplay-blocked");
      soundBtn = document.createElement("button"); soundBtn.type = "button"; soundBtn.className = "vl-sound"; soundBtn.textContent = "🔊 " + T.tapSound;
      soundBtn.onclick = () => { audioBox.querySelectorAll("audio").forEach(x => x.play().catch(() => {})); try{ actx && actx.resume(); }catch(e){} soundBtn.remove(); soundBtn = null; };
      el.appendChild(soundBtn);
    });
  }
  // a yellow frame around whoever is talking
  let actx = null; const meters = new Map();
  // (no Web Audio on incoming sound: on iPhones that can silence the playback)
  const talkTimer = setInterval(() => {
    for(const [pid, rcv] of meters){
      const t = tiles.get(pid); if(!t){ meters.delete(pid); continue; }
      let lvl = 0; try{ const ss = rcv.getSynchronizationSources(); if(ss && ss[0] && Date.now() - ss[0].timestamp < 1000) lvl = ss[0].audioLevel || 0; }catch(e){}
      t.el.classList.toggle("talk", lvl > 0.03 && !(t.data && !t.data.mic));
    }
  }, 250);

  function paintTiles(){
    const list = admitted ? people : [];
    const seen = new Set();
    for(const p of list){
      const t = tileFor(p.pid); t.data = p; seen.add(p.pid);
      const self = p.pid === me;
      t.el.classList.toggle("me", self);
      const mine = self ? outCam() : null;
      if(self && mine && t.video.srcObject?.getVideoTracks()[0] !== mine) t.video.srcObject = new MediaStream([mine]);
      const camVisible = self ? !!(camTrack && camOn) : p.cam;
      t.video.style.visibility = camVisible ? "visible" : "hidden";
      t.el.querySelector(".av").style.display = camVisible ? "none" : "flex";
      t.el.querySelector(".av span").textContent = (p.name || "?").trim().charAt(0).toUpperCase();
      t.el.querySelector(".nm").innerHTML = `${p.mic ? "" : svg("micOff")}<span>${esc(p.name)}${self ? ` (${esc(T.you)})` : ""}</span>${p.role === "tutor" ? ` <span class="tb">${esc(T.teacher)}</span>` : ""}`;
      let hd = t.el.querySelector(".hd");
      if(p.hand && !hd){ hd = document.createElement("div"); hd.className = "hd"; hd.textContent = "✋"; t.el.appendChild(hd); }
      if(!p.hand && hd) hd.remove();
    }
    for(const [pid, t] of tiles) if(!seen.has(pid)){ t.el.remove(); t.video.srcObject = null; tiles.delete(pid); meters.delete(pid); }
    // tutor first, then the others in the order they came
    const order = [...list].sort((a, b) => (b.role === "tutor") - (a.role === "tutor"));
    order.forEach(p => grid.appendChild(tiles.get(p.pid).el));
    bindTracks();
    let em = grid.querySelector(".vl-empty");
    if(isTutor && list.length <= 1){ if(!em){ em = document.createElement("p"); em.className = "vl-empty"; em.textContent = T.empty; grid.appendChild(em); } }
    else if(em) em.remove();
    layout();
  }
  function layout(){
    // big stage: someone's shared screen (yours shows a note instead of a mirror of itself)
    const sharer = people.find(p => p.scr && p.pid !== me);
    const sub = sharer && cons && [...cons.subs.values()].find(s => s.kind === "scr" && s.pid === sharer.pid && s.track);
    const showStage = !!(sub || scr);
    el.classList.toggle("has-stage", showStage);
    root.classList.toggle("sharing", showStage);
    stage.hidden = !showStage;
    if(sub){
      if(stageOwner !== sub.key){
        stage.innerHTML = `<video autoplay playsinline muted></video><div class="vl-zoomv" hidden></div>`;
        stageVideo = stage.querySelector("video"); stageVideo.srcObject = new MediaStream([sub.track]); stageOwner = sub.key; zoomReset();
      }
    } else if(scr){
      if(stageOwner !== "own"){
        stage.innerHTML = `<video autoplay playsinline muted></video><div class="vl-zoomv" hidden></div><button type="button" class="vl-sb vl-own-stop">${esc(T.stopShare)}</button>`;
        stageVideo = stage.querySelector("video"); stageVideo.srcObject = new MediaStream(scr.stream.getVideoTracks()); stageOwner = "own"; zoomReset();
        stage.querySelector(".vl-own-stop").onclick = stopShare; e2stop(stage.querySelector(".vl-own-stop"));
      }
    } else if(stageOwner){ stage.innerHTML = ""; stageOwner = null; stageVideo = null; canvas = null; tools = null; }
    if(stageVideo){ if(!stageVideo.dataset.ink){ stageVideo.dataset.ink = "1"; stageVideo.addEventListener("resize", inkDraw); stageVideo.addEventListener("loadedmetadata", inkDraw); } inkTools(true); }
    else inkTools(false);
    const n = grid.querySelectorAll(".vl-tile").length;
    const w = grid.clientWidth || el.clientWidth, h = grid.clientHeight || el.clientHeight;
    let best = 1, bestSize = 0;
    for(let c = 1; c <= Math.max(1, n); c++){
      const rows = Math.ceil(n / c), tw = (w - (c - 1) * 8) / c, th = (h - (rows - 1) * 8) / rows;
      const size = Math.min(tw, th * 4 / 3); if(size > bestSize){ bestSize = size; best = c; }
    }
    grid.style.setProperty("--cols", best);
    grid.style.setProperty("--tw", Math.max(120, Math.floor(bestSize)) + "px");
  }
  window.addEventListener("resize", layout);

  /* ---------- zoom on the shared screen (pinch / drag / double tap / wheel) ---------- */
  let z = 1, zx = 0, zy = 0;
  function zoomApply(){
    if(!stageVideo) return;
    const W = stage.clientWidth, H = stage.clientHeight;
    z = Math.max(1, Math.min(5, z)); zx = Math.min(0, Math.max(W - W * z, zx)); zy = Math.min(0, Math.max(H - H * z, zy));
    stageVideo.style.transform = z > 1.01 ? `translate(${zx}px,${zy}px) scale(${z})` : "";
    inkDraw();
    const lab = stage.querySelector(".vl-zoomv"); if(lab){ lab.hidden = z <= 1.01; lab.textContent = (Math.round(z * 10) / 10) + "×"; }
  }
  function zoomAt(nz, fx, fy){ const cx = (fx - zx) / z, cy = (fy - zy) / z; z = Math.max(1, Math.min(5, nz)); zx = fx - cx * z; zy = fy - cy * z; zoomApply(); }
  function zoomReset(){ z = 1; zx = 0; zy = 0; zoomApply(); }
  const pts = new Map(); let pinch = null, lastTap = 0;
  stage.addEventListener("pointerdown", e => { if(!stageVideo) return; stage.setPointerCapture(e.pointerId); pts.set(e.pointerId, {x:e.clientX, y:e.clientY});
    if(tool === "pen" && pts.size === 1){ const q = toPic(e.clientX, e.clientY); if(q){ curStroke = {id:myId(), c:color, pending:[q]}; inkApply({k:"s", id:curStroke.id, by:me, c:color, p:q}); curStroke.timer = setInterval(() => flushStroke(false), 80); } return; }
    if(tool === "text" && pts.size === 1){ pts.delete(e.pointerId); textAt(e.clientX, e.clientY); return; }
    if(curStroke && pts.size === 2) flushStroke(true);   // a second finger: zoom instead of drawing
    if(pts.size === 2){ const [a, b] = [...pts.values()]; pinch = {d:Math.hypot(a.x - b.x, a.y - b.y), z}; }
    if(pts.size === 1 && !tool){ const now = Date.now(); if(now - lastTap < 300){ const r = stage.getBoundingClientRect(); if(z > 1.2) zoomReset(); else zoomAt(2.5, e.clientX - r.left, e.clientY - r.top); } lastTap = now; } });
  stage.addEventListener("pointermove", e => { const p = pts.get(e.pointerId); if(!p || !stageVideo) return;
    if(curStroke && pts.size === 1){ const q = toPic(e.clientX, e.clientY); if(q){ curStroke.pending.push(q); inkApply({k:"s", id:curStroke.id, by:me, c:curStroke.c, p:q}); } pts.set(e.pointerId, {x:e.clientX, y:e.clientY}); return; }
    if(pts.size === 1 && z > 1){ zx += e.clientX - p.x; zy += e.clientY - p.y; zoomApply(); }
    pts.set(e.pointerId, {x:e.clientX, y:e.clientY});
    if(pts.size === 2 && pinch){ const [a, b] = [...pts.values()], r = stage.getBoundingClientRect();
      zoomAt(pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top); } });
  const up = e => { pts.delete(e.pointerId); if(pts.size < 2) pinch = null; if(curStroke && !pts.size) flushStroke(true); };
  stage.addEventListener("pointerup", up); stage.addEventListener("pointercancel", up);
  stage.addEventListener("wheel", e => { if(!stageVideo) return; e.preventDefault(); const r = stage.getBoundingClientRect(); zoomAt(z * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX - r.left, e.clientY - r.top); }, {passive:false});

  /* ---------- a listening played into the lesson (tutor) ----------
     The file plays here (the tutor hears it) and its sound goes to everyone as its own track,
     without the echo cancelling and noise filters a microphone gets. */
  async function startAudio(item){
    stopAudio();
    let blob;
    try{ blob = await item.load(); }catch(e){ toast(esc(T.listenFail)); return; }
    const url = URL.createObjectURL(blob), el = new Audio(url);
    el.preload = "auto";
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    try{ await actx.resume(); }catch(e){}
    const src = actx.createMediaElementSource(el), dest = actx.createMediaStreamDestination(), local = actx.createGain();
    local.gain.value = 0.8; src.connect(dest); src.connect(local); local.connect(actx.destination);
    const track = dest.stream.getAudioTracks()[0];
    const a = {el, url, src, track, title:item.title, pc:null, sid:null, ui:null};
    aud = a;
    try{
      const pc = newPC();
      const { sessionId } = await sfuJSON("sessions/new", "POST");
      const tx = pc.addTransceiver(track, {direction:"sendonly", sendEncodings:[{maxBitrate:96000}]});
      const offer = await pc.createOffer(); await pc.setLocalDescription(offer);
      const r = await sfuJSON(`sessions/${sessionId}/tracks/new`, "POST", {sessionDescription:{type:"offer", sdp:pc.localDescription.sdp}, tracks:[{location:"local", mid:tx.mid, trackName:sessionId + "-aud"}]});
      await pc.setRemoteDescription(r.sessionDescription);
      if(aud !== a){ pc.close(); return; }
      a.pc = pc; a.sid = sessionId;
      send({t:"aud", sid:sessionId, title:item.title});
    }catch(e){ if(aud === a) stopAudio(); toast(esc(T.listenFail)); return; }
    playerUI(a);
    el.play().catch(() => {});
    if(mic && micOn) toast(esc(T.headphones), 7000, "hp");
  }
  function stopAudio(){
    if(!aud) return;
    const a = aud; aud = null;
    try{ a.el.pause(); }catch(e){} try{ a.src.disconnect(); }catch(e){} try{ a.track.stop(); }catch(e){}
    if(a.pc) try{ a.pc.close(); }catch(e){}
    URL.revokeObjectURL(a.url);
    if(a.ui) a.ui.remove();
    if(a.sid) send({t:"aud", sid:null});
  }
  function playerUI(a){
    const d = document.createElement("div"); d.className = "vl-player";
    d.innerHTML = `<button type="button" data-p="play" aria-label="Play">${svg("pause")}</button><span></span><input type="range" min="0" max="1000" value="0" aria-label="${esc(a.title)}"><time>0:00</time><button type="button" class="g" data-p="stop" aria-label="${esc(T.stopAudio)}">${svg("stop")}</button>`;
    d.querySelector("span").textContent = a.title;
    const pb = d.querySelector('[data-p="play"]'), rg = d.querySelector("input"), tm = d.querySelector("time");
    const fmt = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
    const paint = () => { pb.innerHTML = svg(a.el.paused ? "play" : "pause"); };
    a.el.addEventListener("play", paint); a.el.addEventListener("pause", paint);
    a.el.addEventListener("timeupdate", () => { if(a.el.duration){ rg.value = Math.round(1000 * a.el.currentTime / a.el.duration); } tm.textContent = fmt(a.el.currentTime) + (a.el.duration ? " / " + fmt(a.el.duration) : ""); });
    rg.oninput = () => { if(a.el.duration) a.el.currentTime = a.el.duration * rg.value / 1000; };
    pb.onclick = () => { if(a.el.paused){ actx.resume().catch(() => {}); a.el.play().catch(() => {}); } else a.el.pause(); };
    d.querySelector('[data-p="stop"]').onclick = stopAudio;
    el.appendChild(d); a.ui = d;
  }
  // students: a small note while the tutor plays a listening
  function audioNote(){
    const p = people.find(x => x.aud && x.pid !== me);
    if(p) toast(`<span>🎧 ${esc(T.nowPlaying)}: <b>${esc(p.audT || "")}</b></span>`, 0, "aud");
    else toasts.querySelector('[data-k="aud"]')?.remove();
  }

  /* ---------- marks on the shared screen: pen and text, seen by everyone ----------
     Points are kept as fractions of the shared picture (0..1), so they land in the same place on
     every screen, whatever its size or zoom. */
  const COLORS = ["#F1B93C", "#F06A5F", "#4ADE80", "#60A5FA", "#FFFFFF"];
  let tool = null, color = COLORS[isTutor ? 1 : 0], inkOps = new Map(), inkSeq = 0, curStroke = null, canvas = null, tools = null, raf = 0;
  const myId = () => (me || "x") + "-" + (++inkSeq);
  function picRect(){
    const v = stageVideo; if(!v || !v.videoWidth) return null;
    const r = v.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    const k = Math.min(r.width / v.videoWidth, r.height / v.videoHeight), w = v.videoWidth * k, h = v.videoHeight * k;
    return {x: r.left - sr.left + (r.width - w) / 2, y: r.top - sr.top + (r.height - h) / 2, w, h};
  }
  function toPic(cx, cy){ const p = picRect(); if(!p) return null; const sr = stage.getBoundingClientRect(); return [(cx - sr.left - p.x) / p.w, (cy - sr.top - p.y) / p.h]; }
  // text labels: size follows the shared picture, so a label covers the same spot on every screen
  const labelGeom = p => { const fs = Math.round(Math.min(26, Math.max(13, p.h * 0.032))); return {fs, padX: Math.round(fs * 0.55), padY: Math.round(fs * 0.32), maxW: Math.max(120, p.w * 0.42), lh: Math.round(fs * 1.25)}; };
  function wrapLines(g, txt, maxW){
    const out = []; let line = "";
    for(const w of txt.split(/\s+/)){
      const t = line ? line + " " + w : w;
      if(g.measureText(t).width <= maxW || !line) line = t; else { out.push(line); line = w; }
      while(g.measureText(line).width > maxW && line.length > 1){ let k = line.length - 1; while(k > 1 && g.measureText(line.slice(0, k)).width > maxW) k--; out.push(line.slice(0, k)); line = line.slice(k); }
    }
    if(line) out.push(line);
    return out.slice(0, 6);
  }
  function inkApply(op){
    if(op.k === "x"){ inkOps.clear(); }
    else if(op.k === "u"){ inkOps.delete(op.by + "|" + op.id); }
    else if(op.k === "s"){
      const key = op.by + "|" + op.id; let st = inkOps.get(key);
      if(!st){ st = {k:"s", c:op.c, pts:[]}; inkOps.set(key, st); }
      for(let i = 0; i + 1 < op.p.length; i += 2) st.pts.push([op.p[i], op.p[i + 1]]);
    } else if(op.k === "t"){ inkOps.set(op.by + "|" + op.id, {k:"t", by:op.by, c:op.c, x:op.x, y:op.y, txt:op.txt}); }
    inkDraw();
  }
  function inkDraw(){
    if(raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0; if(!canvas) return;
      const dpr = window.devicePixelRatio || 1, W = stage.clientWidth, H = stage.clientHeight;
      if(canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)){ canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
      const g = canvas.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      const p = picRect(); if(!p) return;
      g.lineCap = "round"; g.lineJoin = "round";
      for(const o of inkOps.values()){
        if(o.k === "s" && o.pts.length){
          g.strokeStyle = o.c; g.lineWidth = Math.max(2, p.w * 0.004); g.beginPath();
          o.pts.forEach(([x, y], i) => { const X = p.x + x * p.w, Y = p.y + y * p.h; if(i) g.lineTo(X, Y); else g.moveTo(X, Y); });
          if(o.pts.length === 1) g.lineTo(p.x + o.pts[0][0] * p.w + 0.1, p.y + o.pts[0][1] * p.h);
          g.stroke();
        } else if(o.k === "t"){
          const L = labelGeom(p); g.font = `600 ${L.fs}px system-ui,-apple-system,"Segoe UI",sans-serif`; g.textBaseline = "top";
          const lines = wrapLines(g, o.txt, L.maxW - 2 * L.padX);
          const w = Math.max(...lines.map(l => g.measureText(l).width)) + 2 * L.padX, h = lines.length * L.lh + 2 * L.padY;
          let X = p.x + o.x * p.w, Y = p.y + o.y * p.h;
          X = Math.min(X, p.x + p.w - w); X = Math.max(X, p.x); Y = Math.min(Y, p.y + p.h - h); Y = Math.max(Y, p.y);
          // who wrote it, small, just above the label
          const who = (people.find(q => q.pid === o.by) || {}).name;
          if(who){ g.font = `600 ${Math.round(L.fs * 0.62)}px system-ui,sans-serif`; g.fillStyle = "#000000a0"; const nw = g.measureText(who).width + 10, nh = Math.round(L.fs * 0.62) + 6;
            const ny = Y - nh - 2 >= p.y ? Y - nh - 2 : Y + h + 2; g.beginPath(); rrect(g, X, ny, nw, nh, 4); g.fill(); g.fillStyle = "#ffffffd0"; g.fillText(who, X + 5, ny + 3); }
          g.font = `600 ${L.fs}px system-ui,-apple-system,"Segoe UI",sans-serif`;
          g.fillStyle = "#121010d9"; g.beginPath(); rrect(g, X, Y, w, h, Math.round(L.fs * 0.45)); g.fill();
          g.fillStyle = o.c; g.fillRect(X, Y + 4, 3, h - 8);
          lines.forEach((l, i) => g.fillText(l, X + L.padX, Y + L.padY + i * L.lh + Math.round(L.fs * 0.1)));
        }
      }
    });
  }
  function rrect(g, x, y, w, h, r){ g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function inkSend(op){ inkApply({...op, by: me}); send({t:"ink", op}); }
  function flushStroke(end){
    if(!curStroke) return;
    const pts = curStroke.pending.splice(0);
    if(pts.length || end) send({t:"ink", op:{k:"s", id:curStroke.id, c:curStroke.c, p:pts.flat().map(v => Math.round(v * 10000) / 10000), e:!!end}});
    if(end){ clearInterval(curStroke.timer); curStroke = null; }
  }
  function inkTools(on){
    if(!on){ if(tools){ tools.remove(); tools = null; } if(canvas){ canvas.remove(); canvas = null; } tool = null; stage.style.cursor = ""; return; }
    if(!canvas){ canvas = document.createElement("canvas"); canvas.className = "vl-ink"; stage.appendChild(canvas); }
    else stage.appendChild(canvas);
    if(!tools){
      tools = document.createElement("div"); tools.className = "vl-tools";
      tools.innerHTML = `<button type="button" data-t="pen" title="${esc(T.pen)}" aria-label="${esc(T.pen)}">${svg("pen")}</button>
        <button type="button" data-t="text" title="${esc(T.text)}" aria-label="${esc(T.text)}">${svg("text")}</button>
        <button type="button" data-t="color" aria-label="color"><i class="dot"></i></button>
        <button type="button" data-t="undo" title="${esc(T.undo)}" aria-label="${esc(T.undo)}">${svg("undo")}</button>
        ${isTutor || scr ? `<button type="button" data-t="clear" title="${esc(T.clearInk)}" aria-label="${esc(T.clearInk)}">${svg("trash")}</button>` : ""}`;
      tools.onclick = e => {
        const b = e.target.closest("[data-t]"); if(!b) return; const t = b.dataset.t;
        if(t === "pen" || t === "text") tool = tool === t ? null : t;
        if(t === "color") color = COLORS[(COLORS.indexOf(color) + 1) % COLORS.length];
        if(t === "undo"){ const mine = [...inkOps.keys()].filter(k => k.startsWith(me + "|")).pop(); if(mine) inkSend({k:"u", id: mine.slice(me.length + 1)}); }
        if(t === "clear") inkSend({k:"x"});
        paintTools();
      };
      e2stop(tools);
    }
    stage.appendChild(tools); paintTools(); inkDraw();
  }
  function paintTools(){
    if(!tools) return;
    tools.querySelectorAll("[data-t]").forEach(b => b.classList.toggle("on", b.dataset.t === tool));
    tools.querySelector(".dot").style.background = color;
    stage.style.cursor = tool === "pen" ? "crosshair" : tool === "text" ? "text" : "";
  }
  function e2stop(x){ for(const ev of ["pointerdown", "pointermove", "pointerup", "wheel"]) x.addEventListener(ev, e => e.stopPropagation()); }
  function textAt(cx, cy){
    const q = toPic(cx, cy), p = picRect(); if(!q || !p) return;
    const L = labelGeom(p), inp = document.createElement("input");
    // keep the box inside the picture, and store the place where the box really is
    q[0] = Math.min(Math.max(0, q[0]), Math.max(0, 1 - L.maxW / p.w)); q[1] = Math.min(Math.max(0, q[1]), Math.max(0, 1 - (L.lh + 2 * L.padY) / p.h));
    inp.className = "vl-tin"; inp.maxLength = 200; inp.placeholder = T.typeHere; inp.style.color = color;
    // the box follows the picture: on phones the keyboard shrinks the screen and moves the picture while you type
    const place = () => { const r = picRect(); if(!r) return; const G = labelGeom(r);
      inp.style.cssText = `color:${color};left:${r.x + q[0] * r.w}px;top:${r.y + q[1] * r.h}px;width:${G.maxW}px;font-size:${G.fs}px;line-height:${G.lh}px;padding:${G.padY}px ${G.padX}px;border-left:3px solid ${color};border-radius:${Math.round(G.fs * 0.45)}px`; };
    place();
    const vv = window.visualViewport, ro = window.ResizeObserver ? new ResizeObserver(place) : null;
    if(ro) ro.observe(stage); window.addEventListener("resize", place); if(vv) vv.addEventListener("resize", place);
    e2stop(inp); stage.appendChild(inp); setTimeout(() => inp.focus({preventScroll: true}), 0);
    let done = false;
    const finish = ok => { if(done) return; done = true;
      if(ro) ro.disconnect(); window.removeEventListener("resize", place); if(vv) vv.removeEventListener("resize", place);
      const v = inp.value.trim(); inp.remove(); if(ok && v) inkSend({k:"t", id:myId(), c:color, x:q[0], y:q[1], txt:v}); };
    inp.onkeydown = e => { if(e.key === "Enter") finish(true); if(e.key === "Escape") finish(false); };
    inp.onblur = () => finish(true);
  }

  /* ---------- camera background: blur or a picture behind you ----------
     MediaPipe Selfie Segmentation (hosted on our own site, /vendor/selfie/) finds the person in each frame;
     we draw the person over a blurred copy of the frame or over a picture, on a canvas, and send that
     canvas instead of the raw camera. Frames are driven by a small worker timer, so the picture keeps
     moving when the lesson tab is in the background (e.g. while the tutor shares another tab). */
  const BG_BASE = new URL("/vendor/selfie/", location.href).href;
  const BGS = [
    {id:"none", label:T.bgNone, cls:"none"},
    {id:"blur", label:T.bgBlur, cls:"blur"},
    {id:"blur2", label:T.bgBlur2, cls:"blur blur2"},
    {id:"img:/img/bg/verba.jpg", thumb:"/img/bg/verba-s.jpg", label:"Verba"},
    {id:"img:/img/bg/library.jpg", thumb:"/img/bg/library-s.jpg", label:"Biblioteca"},
    {id:"img:/img/bg/warm.jpg", thumb:"/img/bg/warm-s.jpg", label:"Luz"},
    {id:"img:/img/bg/evening.jpg", thumb:"/img/bg/evening-s.jpg", label:"Noche"},
  ];
  const store = {get:(k, d) => { try{ const v = localStorage.getItem(k); return v === null ? d : v; }catch(e){ return d; } },
                 set:(k, v) => { try{ v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); }catch(e){} }};
  let bgMode = store.get("vs-live-bg", "none");
  let fx = null;            // {seg, video, canvas, ctx, small, track, ticker, busy, img, slow}
  let segLib = null;
  function loadSeg(){
    if(segLib) return segLib;
    segLib = new Promise((ok, bad) => {
      if(window.SelfieSegmentation) return ok();
      const sc = document.createElement("script"); sc.src = BG_BASE + "selfie_segmentation.js"; sc.onload = ok; sc.onerror = bad; document.head.appendChild(sc);
    }).catch(e => { segLib = null; throw e; });
    return segLib;
  }
  const loadImg = src => new Promise((ok, bad) => { const im = new Image(); im.onload = () => ok(im); im.onerror = bad; im.src = src; });
  const outCam = () => (fx && fx.track && fx.ready) ? fx.track : camTrack;
  async function applyCam(){
    if(pub) try{ await pub.vTx.sender.replaceTrack(camTrack && camOn ? outCam() : null); }catch(e){}
    paintTiles();
    if(waitEl){ const v = waitEl.querySelector("video"); const t = outCam(); if(t){ v.srcObject = new MediaStream([t]); v.hidden = false; } }
  }
  async function fxStart(){
    if(bgMode === "none" || !camTrack){ fxStop(); return; }
    try{
      await loadSeg();
      if(!fx){
        const video = document.createElement("video"); video.muted = true; video.playsInline = true;
        const canvas = document.createElement("canvas"), small = document.createElement("canvas");
        const seg = new window.SelfieSegmentation({locateFile: f => BG_BASE + f});
        seg.setOptions({modelSelection: 1, selfieMode: false});
        fx = {seg, video, canvas, ctx: canvas.getContext("2d"), small, sctx: small.getContext("2d"), track: null, ready: false, busy: false, img: null, times: []};
        seg.onResults(fxDraw);
        const w = new Worker(URL.createObjectURL(new Blob(["setInterval(() => postMessage(0), 42)"], {type:"text/javascript"})));
        w.onmessage = fxTick; fx.ticker = w;
      }
      fx.img = bgMode.startsWith("img:") ? await loadImg(bgMode.slice(4)) : null;
      if(fx.video.srcObject?.getVideoTracks()[0] !== camTrack){ fx.video.srcObject = new MediaStream([camTrack]); await fx.video.play().catch(() => {}); }
    }catch(e){ toast(esc(T.bgFail)); bgMode = "none"; store.set("vs-live-bg", "none"); fxStop(); }
  }
  async function fxTick(){
    if(!fx || fx.busy || !camTrack || !camOn) return;
    const v = fx.video; if(!v.videoWidth) return;
    fx.busy = true; const t0 = performance.now();
    try{ await fx.seg.send({image: v}); }catch(e){}
    fx.busy = false;
    // too slow for this device? turn the effect off rather than freeze the camera
    fx.times.push(performance.now() - t0); if(fx.times.length > 40) fx.times.shift();
    if(fx.times.length === 40 && !window.VL_NO_SLOW && fx.times.reduce((a, b) => a + b) / 40 > 160){ toast(esc(T.bgSlow), 8000); setBg("none"); }
  }
  function fxDraw(r){
    if(!fx) return;
    const v = fx.video, W = v.videoWidth, H = v.videoHeight, c = fx.canvas, g = fx.ctx;
    if(!W) return;
    if(c.width !== W || c.height !== H){ c.width = W; c.height = H; }
    g.save(); g.clearRect(0, 0, W, H);
    g.globalCompositeOperation = "copy"; g.drawImage(r.segmentationMask, 0, 0, W, H);   // where the person is
    g.globalCompositeOperation = "source-in"; g.drawImage(r.image, 0, 0, W, H);        // the person
    g.globalCompositeOperation = "destination-over";                                   // and behind them:
    if(fx.img){
      const im = fx.img, k = Math.max(W / im.width, H / im.height), iw = im.width * k, ih = im.height * k;
      g.drawImage(im, (W - iw) / 2, (H - ih) / 2, iw, ih);
    } else {
      // blur by shrinking and stretching (works in every browser, unlike canvas filters)
      const f = bgMode === "blur2" ? 28 : 12, sw = Math.max(8, Math.round(W / f)), sh = Math.max(6, Math.round(H / f));
      if(fx.small.width !== sw || fx.small.height !== sh){ fx.small.width = sw; fx.small.height = sh; }
      fx.sctx.imageSmoothingQuality = "high"; fx.sctx.drawImage(r.image, 0, 0, sw, sh);
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(fx.small, 0, 0, W, H);
    }
    g.restore();
    if(!fx.track){ fx.track = c.captureStream(24).getVideoTracks()[0]; }
    if(!fx.ready){ fx.ready = true; applyCam(); }
  }
  function fxStop(){
    if(!fx) return;
    const f = fx; fx = null;
    try{ f.ticker.terminate(); }catch(e){} try{ f.track && f.track.stop(); }catch(e){} try{ f.seg.close(); }catch(e){}
    f.video.srcObject = null;
    applyCam();
  }
  async function setBg(mode){
    bgMode = mode; store.set("vs-live-bg", mode === "img:custom" ? "none" : mode);
    if(mode === "none"){ fxStop(); }
    else if(!camTrack){ toast(esc(T.bgNeedCam)); }
    else { if(fx){ fx.ready = !!fx.track; } await fxStart(); }
    if(panel === "bg") paintPanel();
  }
  function pickOwnPicture(file){
    const r = new FileReader();
    r.onload = async () => {
      try{
        // keep it small: 1280px wide is plenty for a background
        const im = await loadImg(r.result), k = Math.min(1, 1280 / im.width), cv = document.createElement("canvas");
        cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k); cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height);
        const url = cv.toDataURL("image/jpeg", 0.85);
        store.set("vs-live-bg-own", url);
        await setBg("img:" + url);
        store.set("vs-live-bg", "own");
      }catch(e){ toast(esc(T.bgFail)); }
    };
    r.readAsDataURL(file);
  }
  if(bgMode === "own"){ const u = store.get("vs-live-bg-own", ""); bgMode = u ? "img:" + u : "none"; }

  /* ---------- buttons ---------- */
  function paintButtons(){
    const b = a => el.querySelector(`[data-a="${a}"]`);
    const m = b("mic"); m.classList.toggle("off", !(mic && micOn)); m.innerHTML = svg(mic && micOn ? "mic" : "micOff");
    const c = b("cam"); c.classList.toggle("off", !(camTrack && camOn)); c.innerHTML = svg(camTrack && camOn ? "cam" : "camOff");
    const s = b("share"); if(s){ s.classList.toggle("on", !!scr); s.title = scr ? T.stopShare : T.share; }
    const h = b("hand"); if(h) h.classList.toggle("on", hand);
    const cb = b("chat").querySelector(".bd"); cb.hidden = !unread || panel === "chat"; cb.textContent = unread;
    const pb = b("people"); if(pb){ const bd = pb.querySelector(".bd"); bd.hidden = !waiting.length; bd.textContent = waiting.length; }
  }
  el.querySelector(".vl-bar").addEventListener("click", async e => {
    const btn = e.target.closest("[data-a]"); if(!btn) return;
    const a = btn.dataset.a;
    if(a === "mic"){
      if(!mic){ mic = await getMic(); if(!mic){ toast(esc(T.noMedia)); return; } micOn = true; if(pub) await pub.aTx.sender.replaceTrack(mic); }
      else { micOn = !micOn; mic.enabled = micOn; }
      sendState();
    }
    if(a === "cam"){
      if(camTrack && camOn){ camOn = false; if(pub) await pub.vTx.sender.replaceTrack(null); fxStop(); camTrack.stop(); camTrack = null; }
      else { camTrack = await getCam(); if(!camTrack){ toast(esc(T.noMedia)); return; } camOn = true; await applyCam(); if(bgMode !== "none") fxStart(); }
      sendState(); paintTiles();
    }
    if(a === "share"){ if(scr) stopShare(); else await startShare(); }
    if(a === "hand"){ hand = !hand; sendState(); }
    if(a === "chat" || a === "people" || a === "listen" || a === "bg"){ panel = panel === a ? null : a; if(panel === "chat") unread = 0; paintPanel(); }
    if(a === "leave") return leave("left");
    paintButtons();
  });

  /* ---------- side panel: chat, people ---------- */
  function paintPanel(){
    side.hidden = !panel;
    if(!panel){ layout(); paintButtons(); return; }
    if(panel === "chat"){
      if(!side.querySelector(".vl-form")){
        side.innerHTML = `<header>${esc(T.chat)}<button type="button" aria-label="×">${svg("close")}</button></header><div class="vl-scroll"></div>
          <form class="vl-form"><input maxlength="500" placeholder="${esc(T.msgPh)}" aria-label="${esc(T.msgPh)}"><button type="submit">${esc(T.send)}</button></form>`;
        side.querySelector("header button").onclick = () => { panel = null; paintPanel(); };
        side.querySelector("form").onsubmit = ev => { ev.preventDefault(); const i = side.querySelector("input"); if(i.value.trim()){ send({t:"chat", text:i.value}); i.value = ""; } };
      }
      const sc = side.querySelector(".vl-scroll");
      sc.innerHTML = chatLog.map(m => `<div class="vl-msg"><b>${esc(m.from)}${m.role === "tutor" ? " · " + esc(T.teacher) : ""}</b><p>${esc(m.text)}</p></div>`).join("");
      sc.scrollTop = sc.scrollHeight;
    } else if(panel === "bg"){
      const own = store.get("vs-live-bg-own", "");
      const items = [...BGS, ...(own ? [{id:"img:" + own, thumb:own, label:T.bgUpload}] : [])];
      side.innerHTML = `<header>${esc(T.bg)}<button type="button" aria-label="×">${svg("close")}</button></header><div class="vl-scroll"><div class="vl-bgs">
        ${items.map(b => `<button type="button" class="vl-bgt ${b.cls || ""} ${bgMode === b.id ? "on" : ""}" data-bg="${esc(b.id)}" ${b.thumb ? `style="background-image:url('${b.thumb.replace(/'/g, "%27")}')"` : ""}>${b.cls && b.cls.includes("blur") ? "<i></i>" : ""}<span>${esc(b.label)}</span></button>`).join("")}
        <label class="vl-bgt" style="justify-content:center;align-items:center;border:2px dashed #5a4f4b"><input type="file" accept="image/*"><span style="background:none;text-align:center">+ ${esc(T.bgUpload)}</span></label>
      </div></div>`;
      side.querySelector("header button").onclick = () => { panel = null; paintPanel(); };
      side.querySelector(".vl-bgs").onclick = ev => { const b = ev.target.closest("[data-bg]"); if(b) setBg(b.dataset.bg); };
      side.querySelector("input[type=file]").onchange = ev => { const f = ev.target.files[0]; if(f) pickOwnPicture(f); };
    } else if(panel === "listen"){
      side.innerHTML = `<header>${esc(T.listen)}<button type="button" aria-label="×">${svg("close")}</button></header><div class="vl-scroll">
        ${(o.listenings || []).map((l, i) => `<button type="button" class="vl-li" data-i="${i}">${l.level ? `<b>${esc(l.level)}</b>` : ""}<span>${esc(l.title)}</span></button>`).join("") || `<p>${esc(T.noListen)}</p>`}</div>`;
      side.querySelector("header button").onclick = () => { panel = null; paintPanel(); };
      side.querySelector(".vl-scroll").onclick = async ev => {
        const b = ev.target.closest("[data-i]"); if(!b) return;
        const item = o.listenings[+b.dataset.i]; const sp = b.querySelector("span"), was = sp.textContent;
        sp.textContent = T.loading; await startAudio(item); sp.textContent = was;
        if(window.innerWidth < 700){ panel = null; paintPanel(); }
      };
    } else {
      side.innerHTML = `<header>${esc(T.people)}<button type="button" aria-label="×">${svg("close")}</button></header><div class="vl-scroll">
        ${waiting.length ? `<div class="vl-h">${esc(T.waiting)} (${waiting.length})</div>
          ${waiting.map(w => `<div class="vl-row"><span>${esc(w.name)}</span><button type="button" class="vl-sb" data-admit="${esc(w.pid)}">${esc(T.admit)}</button><button type="button" class="vl-sb ghost" data-deny="${esc(w.pid)}">${esc(T.deny)}</button></div>`).join("")}
          ${waiting.length > 1 ? `<button type="button" class="vl-sb" data-admit="*">${esc(T.admitAll)}</button>` : ""}` : ""}
        <div class="vl-h">${esc(T.inLesson)} (${people.length})</div>
        ${people.map(p => `<div class="vl-row"><span>${p.hand ? "✋ " : ""}${esc(p.name)}${p.pid === me ? ` (${esc(T.you)})` : ""}${p.pid !== me && hearMap.has(p.pid) ? ` <small style="color:${hearMap.get(p.pid) ? "#4ADE80" : "#F06A5F"}">${hearMap.get(p.pid) ? "🔊 " + esc(T.hearOk) : "🔇 " + esc(T.hearNo)}</small>` : ""}</span>${p.role === "tutor" ? "" :
          `${p.mic ? `<button type="button" class="vl-sb ghost" data-mute="${esc(p.pid)}">${esc(T.mute)}</button>` : ""}<button type="button" class="vl-sb ghost" data-kick="${esc(p.pid)}">${esc(T.remove)}</button>`}</div>`).join("")}
        <div class="vl-h"></div>
        <button type="button" class="vl-sb ghost" data-mute="*">${esc(T.muteAll)}</button>
        <label class="vl-tog"><span>${esc(T.lobby)}</span><input type="checkbox" ${lobby ? "checked" : ""}></label>
      </div>`;
      side.querySelector("header button").onclick = () => { panel = null; paintPanel(); };
      side.querySelector(".vl-scroll").onclick = ev => {
        const b = ev.target.closest("button"); if(!b) return;
        if(b.dataset.admit) send({t:"admit", pid:b.dataset.admit});
        if(b.dataset.deny) send({t:"deny", pid:b.dataset.deny});
        if(b.dataset.kick) send({t:"kick", pid:b.dataset.kick});
        if(b.dataset.mute) send({t:"mute", pid:b.dataset.mute});
      };
      side.querySelector("input[type=checkbox]").onchange = ev => send({t:"lobby", on:ev.target.checked});
    }
    layout(); paintButtons();
  }

  /* ---------- waiting screen (students) ---------- */
  let waitEl = null;
  function showWait(tutorHere){
    if(!waitEl){
      waitEl = document.createElement("div"); waitEl.className = "vl-wait";
      waitEl.innerHTML = `<video autoplay playsinline muted></video><h2 class="vl-dots"></h2><p></p><button type="button" class="vl-sb ghost">${esc(T.leave)}</button>`;
      waitEl.querySelector("button").onclick = () => leave("left");
      el.appendChild(waitEl);
    }
    const v = waitEl.querySelector("video");
    const ct = outCam(); if(ct){ v.srcObject = new MediaStream([ct]); v.hidden = false; } else v.hidden = true;
    waitEl.querySelector("h2").textContent = T.waitT;
    waitEl.querySelector("p").textContent = tutorHere ? T.waitTutor : T.waitNoTutor;
  }
  function hideWait(){ if(waitEl){ waitEl.remove(); waitEl = null; } }

  /* ---------- the room connection ---------- */
  let cid = ""; try{ cid = localStorage.getItem("vs-live-cid") || ""; if(!cid){ cid = crypto.randomUUID(); localStorage.setItem("vs-live-cid", cid); } }catch(e){ cid = crypto.randomUUID(); }
  let knownWaiting = new Set();
  function connect(){
    ws = new WebSocket(`${API.replace(/^http/, "ws")}/room/${encodeURIComponent(o.room)}?t=${encodeURIComponent(o.jwt)}`);
    let ping = 0;
    ws.onopen = () => { wsTries = 0; ws.send(JSON.stringify({t:"hello", name:o.name, cid, pub: pub ? pub.sid : null, scr: scr ? scr.sid : null, scrA: !!(scr && scr.stream.getAudioTracks().length), aud: aud && aud.sid ? aud.sid : null, audT: aud ? aud.title : "", mic: !!(mic && micOn), cam: !!(camTrack && camOn), hand})); ping = setInterval(() => { try{ ws.send("ping"); }catch(e){} }, 20000); toasts.querySelector('[data-k="net"]')?.remove(); };
    ws.onmessage = async ev => {
      if(ev.data === "pong") return;
      let m; try{ m = JSON.parse(ev.data); }catch(e){ return; }
      if(m.t === "you"){
        me = m.pid;
        if(!o._logged){ o._logged = true; logEv("join", {role: o.role, ua, mic: !!mic, cam: !!camTrack}); }
        while(logQ.length) send({t:"log", e:logQ.shift()});
        const was = admitted; admitted = !!m.admitted;
        if(admitted){
          hideWait();
          if(!pub){ try{ await publish(); }catch(e){ toast(esc(T.failed), 8000); } }
          else send({t:"pub", sid:pub.sid});
          if(scr) send({t:"scr", sid:scr.sid, audio:scr.stream.getAudioTracks().length > 0});
          if(aud && aud.sid) send({t:"aud", sid:aud.sid, title:aud.title});
          sendState();
          if(!was) sync();
        } else showWait(false);
      }
      if(m.t === "wait"){ admitted = false; showWait(m.tutorHere); }
      if(m.t === "roster"){
        people = m.people || []; me = m.you || me;
        if(isTutor){
          const w = m.waiting || []; lobby = m.lobby !== false;
          for(const x of w) if(!knownWaiting.has(x.pid)){
            const d = toast(`<span>${esc(T.isWaiting(x.name))}</span><button type="button" class="vl-sb">${esc(T.admit)}</button>`, 20000, "w" + x.pid);
            d.querySelector("button").onclick = () => { send({t:"admit", pid:x.pid}); d.remove(); };
          }
          knownWaiting = new Set(w.map(x => x.pid));
          toasts.querySelectorAll('[data-k^="w"]').forEach(d => { if(!knownWaiting.has(d.dataset.k.slice(1))) d.remove(); });
          waiting = w;
        }
        paintTiles(); if(panel === "people") paintPanel(); paintButtons(); audioNote(); inkDraw();
        sync();
      }
      if(m.t === "hp" && isTutor){
        const hears = m.rx && m.rx[me] !== false && !m.blocked;
        const was = hearMap.get(m.pid); hearMap.set(m.pid, hears);
        if(was !== false && hears === false){ const who = (people.find(x => x.pid === m.pid) || {}).name || "?"; toast(`<span>🔇 ${esc(T.notHearYou(who))}</span>`, 8000, "hp" + m.pid); }
        if(panel === "people") paintPanel();
      }
      if(m.t === "ink" && m.op) inkApply(m.op);
      if(m.t === "inklog"){ inkOps.clear(); for(const op of m.ops || []) inkApply(op); }
      if(m.t === "chat"){
        chatLog.push(m); if(chatLog.length > 200) chatLog.shift();
        if(panel === "chat") paintPanel();
        else { unread++; paintButtons(); toast(`<span><b>${esc(m.from)}:</b> ${esc(m.text.slice(0, 120))}</span>`, 5000); }
      }
      if(m.t === "mute" && mic && micOn){ micOn = false; mic.enabled = false; sendState(); paintButtons(); toast(esc(T.mutedByTutor)); }
      if(m.t === "kicked") leave("kicked");
      if(m.t === "replaced") leave("replaced");
      if(m.t === "denied") leave("denied");
    };
    let opened = false; ws.addEventListener("open", () => { opened = true; });
    ws.onclose = (ev) => {
      clearInterval(ping);
      if(closed) return;
      if(logQ.length < 30) logQ.push({ev: "room-reconnect", s: Math.round((Date.now() - t0) / 1000), code: ev && ev.code});
      if(ev && ev.code === 4001) return leave("replaced");   // this lesson is open somewhere newer: don't fight it
      if(!opened && wsTries === 0) diagnose();
      toast(`<span class="vl-dots">${esc(T.reconnecting)}</span>`, 0, "net");
      setTimeout(connect, Math.min(8000, 500 * 2 ** wsTries++));
    };
  }
  // the room refused us: ask the server why and show it (helps when setting things up)
  async function diagnose(){
    try{
      const r = await fetch(`${API}/check?t=${encodeURIComponent(o.jwt)}`).then(x => x.json());
      const msg = r.ok ? (r.originOk ? (r.rooms ? "" : "server: rooms not set up") : "server: this site's address isn't allowed (" + r.origin + ")") : "server: pass refused (" + r.why + ")";
      if(msg){
        console.warn("VerbaLive:", msg, r);
        const d = toast(`<span>${esc(msg)}</span>${r.why === "signature" && o.setupKey ? `<button type="button" class="vl-sb">Copy key</button>` : ""}`, 0, "diag");
        const b = d.querySelector("button");
        if(b) b.onclick = async () => {
          try{ await navigator.clipboard.writeText(o.setupKey); b.textContent = "✓ Copied"; }
          catch(e){ const ta = document.createElement("textarea"); ta.value = o.setupKey; ta.style.cssText = "width:100%;height:120px;font-size:11px"; d.appendChild(ta); ta.select(); }
        };
      }
    }catch(e){ console.warn("VerbaLive: server unreachable", e); toast("<span>server unreachable</span>", 0, "diag"); }
  }
  // a broken media connection: start the media part again (room connection stays)
  let restarting = false;
  function watchPC(pc, kind){
    let t = 0;
    pc.addEventListener("connectionstatechange", () => {
      if(closed) return;
      if(pc.connectionState !== "new" && pc.connectionState !== "connecting") logEv("pc", {kind: kind || "?", state: pc.connectionState});
      if(pc.connectionState === "failed") restartMedia();
      if(pc.connectionState === "disconnected"){ clearTimeout(t); t = setTimeout(() => { if(pc.connectionState === "disconnected") restartMedia(); }, 6000); }
    });
  }
  async function restartMedia(){
    if(restarting || closed) return; restarting = true;
    logEv("restart");
    toast(`<span class="vl-dots">${esc(T.reconnecting)}</span>`, 0, "net");
    try{
      if(pub){ try{ pub.pc.close(); }catch(e){} pub = null; }
      dropCons();
      if(scr) stopShare();
      stopAudio();
      audioBox.innerHTML = ""; meters.clear();
      await sleep(500);
      await publish(); sendState(); await sync();
      toasts.querySelector('[data-k="net"]')?.remove();
    }catch(e){ setTimeout(() => { restarting = false; restartMedia(); }, 3000); return; }
    restarting = false;
  }

  function leave(reason){
    if(closed) return; closed = true;
    if(active === ctlObj) active = null;
    clearInterval(talkTimer); clearInterval(healthTimer); window.removeEventListener("resize", layout);
    try{ ws && ws.close(1000); }catch(e){}
    for(const x of [pub, scr, cons]) if(x) try{ x.pc.close(); }catch(e){}
    if(scr) scr.stream.getTracks().forEach(t => t.stop());
    stopAudio();
    fxStop();
    if(mic) mic.stop(); if(camTrack) camTrack.stop();
    try{ actx && actx.close(); }catch(e){}
    el.remove();
    o.onLeave && o.onLeave(reason);
  }

  (async () => {
    await startLocal();
    if(!isTutor) showWait(true);
    connect();
  })();

  const ctlObj = {
    leave: () => leave("left"),
    chat: text => send({t:"chat", text}),
    _debug: () => ({pub, scr, cons, aud, inkOps, fx, bgMode, ws}),
  };
  active = ctlObj;
  return ctlObj;
}

window.VerbaLive = { join, API, text: (lang, k) => (STR[lang] || STR.en)[k] || "" };
})();
