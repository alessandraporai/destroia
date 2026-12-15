// DestroIA -> Google Agenda. Cole em script.google.com (logada em aquelavilela@gmail.com).
// Troque o TOKEN por uma senha longa sua; o mesmo valor vai na variável AGENDA_TOKEN da Vercel.
var TOKEN = "TROQUE-POR-UM-TOKEN-LONGO";

function doPost(e) {
  try {
    var b = JSON.parse(e.postData.contents);
    if (b.token !== TOKEN) return saida({ ok: false, erro: "token" });
    var cal = CalendarApp.getDefaultCalendar();
    var q = String(b.quando), ev;
    if (q.length > 10) {
      var ini = new Date(q + ":00-03:00"), fim = new Date(ini.getTime() + 30 * 60000);
      ev = cal.createEvent(b.titulo, ini, fim, { description: "Criado pelo DestroIA" });
      ev.addPopupReminder(30); ev.addPopupReminder(0);
    } else {
      var p = q.split("-");
      ev = cal.createAllDayEvent(b.titulo, new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2])), { description: "Criado pelo DestroIA" });
      ev.addPopupReminder(15 * 60); // dia inteiro: aviso às 9h do próprio dia
    }
    return saida({ ok: true, id: ev.getId() });
  } catch (err) {
    return saida({ ok: false, erro: String(err) });
  }
}
function saida(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
// Rode "testar" uma vez para dar a permissão da Agenda.
function testar() { CalendarApp.getDefaultCalendar().getName(); }
